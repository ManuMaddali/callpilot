from __future__ import annotations

import contextlib
from uuid import UUID

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.db import get_db
from app.logger import get_logger
from app.models import Business, PhoneAgentConfig, PhoneCall, PhoneKnowledgeEntry
from app.services.openai_realtime_phone import PhoneRealtimeBridge
from app.services.phone_realtime import build_system_prompt_for_call

router = APIRouter(prefix="/phone/realtime", tags=["phone_realtime"])
logger = get_logger(__name__)


@router.websocket("/ws/{call_id}")
async def phone_realtime_ws(
    websocket: WebSocket,
    call_id: UUID,
    db: Session = Depends(get_db),
) -> None:
    """
    WebSocket bridge for a single phone call's live AI session.

    Twilio Media Streams connect here and are proxied to OpenAI Realtime via
    the PhoneRealtimeBridge service. The `call_id` will eventually map to DB
    context (business, agent config, etc.).
    """

    await websocket.accept()
    logger.info("Twilio WS connected", extra={"call_id": str(call_id)})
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
        business_name=business.name,
        business_timezone=business.time_zone,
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
