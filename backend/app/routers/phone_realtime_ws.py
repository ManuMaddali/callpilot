from __future__ import annotations

import contextlib
from uuid import UUID

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.logger import get_logger
from app.models import Business, PhoneAgentConfig, PhoneCall, PhoneKnowledgeEntry
from app.services.openai_realtime_phone import PhoneRealtimeBridge
from app.services.phone_realtime import build_system_prompt_for_call
from app.services.phone_realtime_auth import verify_realtime_ws_token
from app.services.plumber_activation import evaluate_activation
from app.services.plumber_alerts import record_plumber_alert
from app.services.redis_rate_limiter import get_client_ip_from_ws, get_rate_limiter

router = APIRouter(prefix="/phone/realtime", tags=["phone_realtime"])
logger = get_logger(__name__)


@router.websocket("/ws/{call_id}")
async def phone_realtime_ws(
    websocket: WebSocket,
    call_id: UUID,
    db: Session = Depends(get_db),
) -> None:
    await _phone_realtime_ws_impl(websocket=websocket, call_id=call_id, db=db, path_token=None)


@router.websocket("/ws/{call_id}/{path_token}")
async def phone_realtime_ws_with_path_token(
    websocket: WebSocket,
    call_id: UUID,
    path_token: str,
    db: Session = Depends(get_db),
) -> None:
    await _phone_realtime_ws_impl(websocket=websocket, call_id=call_id, db=db, path_token=path_token)


async def _phone_realtime_ws_impl(
    *,
    websocket: WebSocket,
    call_id: UUID,
    db: Session,
    path_token: str | None,
) -> None:
    """
    WebSocket bridge for a single phone call's live AI session.

    Twilio Media Streams connect here and are proxied to OpenAI Realtime via
    the PhoneRealtimeBridge service. The `call_id` will eventually map to DB
    context (business, agent config, etc.).
    """

    settings = get_settings()
    if settings.ENABLE_RATE_LIMITING:
        limiter = get_rate_limiter(websocket.app, settings)
        client_ip = get_client_ip_from_ws(settings, websocket)
        try:
            allowed_ip = await limiter.hit(
                f"ws:ip:{websocket.url.path}:{client_ip}",
                settings.RATE_LIMIT_WS_PER_MIN,
                60,
            )
            allowed_call = await limiter.hit(
                f"ws:call:{call_id}",
                settings.RATE_LIMIT_WS_PER_CALL_PER_MIN,
                60,
            )
            allowed = allowed_ip and allowed_call
        except Exception:
            allowed = not settings.is_production
        if not allowed:
            await websocket.close(code=1008)
            return

    token = path_token or websocket.query_params.get("token") or websocket.headers.get("x-realtime-token")
    if not verify_realtime_ws_token(token, str(call_id), settings):
        logger.warning("Realtime WS auth failed", extra={"call_id": str(call_id)})
        await record_plumber_alert("ws_auth_failed", settings=settings, tags={"call_id": str(call_id)})
        await websocket.close(code=1008)
        return

    call = db.get(PhoneCall, call_id)
    if call is None:
        logger.warning("Phone call not found for realtime WS", extra={"call_id": str(call_id)})
        await websocket.close(code=1011, reason="call context missing")
        return

    business = db.get(Business, call.business_id)
    agent_config = db.get(PhoneAgentConfig, call.phone_agent_config_id)

    if business is None or agent_config is None:
        logger.warning(
            "Missing business or agent config for call",
            extra={
                "call_id": str(call_id),
                "business_id": call.business_id,
                "agent_config_id": call.phone_agent_config_id,
            },
        )
        await websocket.close(code=1011, reason="call context missing")
        return

    metadata = call.metadata_json if isinstance(call.metadata_json, dict) else {}
    if metadata.get("authorized") is False:
        await websocket.close(code=1008)
        return

    allowed, _activation_status = evaluate_activation(
        agent_config,
        caller_number=call.caller_phone,
        kill_switch=settings.PLUMBER_AI_KILL_SWITCH,
    )
    if not allowed:
        if settings.PLUMBER_AI_KILL_SWITCH or agent_config.is_disabled:
            await record_plumber_alert(
                "plumber_kill_switch_enabled",
                settings=settings,
                tags={"business_id": str(business.id)},
            )
        await websocket.close(code=1008)
        return

    headers = {key.lower(): value for key, value in websocket.headers.items()}
    await websocket.accept()
    logger.info(
        "Twilio WS connected",
        extra={
            "call_id": str(call_id),
            "user_agent": headers.get("user-agent"),
            "x_forwarded_for": headers.get("x-forwarded-for"),
            "x_real_ip": headers.get("x-real-ip"),
            "cf_connecting_ip": headers.get("cf-connecting-ip"),
            "origin": headers.get("origin"),
        },
    )

    kb_entries = (
        db.query(PhoneKnowledgeEntry)
        .filter(
            PhoneKnowledgeEntry.business_id == business.id,
            PhoneKnowledgeEntry.is_active.is_(True),
        )
        .order_by(PhoneKnowledgeEntry.updated_at.desc())
        .limit(25)
        .all()
    )

    system_prompt = build_system_prompt_for_call(
        business=business,
        agent_config=agent_config,
        kb_entries=kb_entries,
    )

    logger.info(
        "Realtime WS hydrated call context",
        extra={
            "call_id": str(call_id),
            "business_id": business.id,
            "phone_agent_config_id": agent_config.id,
        },
    )

    bridge = PhoneRealtimeBridge(
        call_id=str(call_id),
        system_prompt=system_prompt,
        business_id=business.id,
        phone_agent_config_id=agent_config.id,
    )

    try:
        await bridge.run(websocket)
    except WebSocketDisconnect:
        logger.info("Twilio WS disconnected", extra={"call_id": str(call_id)})
    except Exception:
        logger.exception("phone_realtime_ws error", extra={"call_id": str(call_id)})
        with contextlib.suppress(Exception):
            await websocket.close()
    finally:
        logger.info("phone_realtime_ws complete", extra={"call_id": str(call_id)})
