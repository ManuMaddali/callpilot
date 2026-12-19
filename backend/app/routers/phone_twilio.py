from __future__ import annotations

import uuid
from urllib.parse import urlencode, urlsplit, urlunsplit
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import SessionLocal, get_db
from app.logger import get_logger
from app.models import Business, PhoneAgentConfig, PhoneCall
from app.services.plumber_safe_fields import extract_plumber_safe_fields
from app.services.plumber_sms_templates import build_owner_call_summary_sms
from app.services.plumber_activation import evaluate_activation
from app.services.plumber_alerts import record_plumber_alert
from app.services.sms_service import send_sms
from app.services.redis_rate_limiter import get_client_ip, get_rate_limiter
from app.services.twilio_phone import (
    build_twilio_log_fields,
    get_business_and_agent_for_twilio_number,
    mask_e164_number,
    normalize_phone_number,
    validate_twilio_request,
)
from app.services.phone_realtime_auth import create_realtime_ws_token

logger = get_logger(__name__)
router = APIRouter(prefix="/phone/twilio", tags=["phone:twilio"])
TERMINAL_CALL_STATUSES = {"completed", "missed", "failed", "cancelled"}


def _twiml_message(message: str) -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        f'<Say voice="alice">{message}</Say>'
        "<Hangup/>"
        "</Response>"
    )


def _twiml_forward(message: str, forward_to: str) -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        f'<Say voice="alice">{message}</Say>'
        f"<Dial>{forward_to}</Dial>"
        "</Response>"
    )


def _stream_twiml(
    stream_url: str,
    call_id: uuid.UUID,
    business_name: str | None = None,
    include_greeting: bool = True,
) -> str:
    greeting = "One moment while I connect you."
    greeting_markup = f'  <Say voice="Polly.Joanna">{greeting}</Say>' if include_greeting else ""
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        f"{greeting_markup}"
        "  <Connect>"
        "    <!-- Stream inbound audio (Twilio will call our WS) -->"
        f'    <Stream url="{stream_url}" track="inbound_track">'
        '      <Parameter name="audioFormat" value="audio/x-mulaw;rate=8000" />'
        f'      <Parameter name="call_id" value="{call_id}" />'
        "    </Stream>"
        "  </Connect>"
        "  <Hangup/>"
        "</Response>"
    )


def _normalize_ws_base_url(base_url: str) -> str:
    normalized = (base_url or "").rstrip("/")
    if not normalized:
        raise ValueError("BACKEND_PUBLIC_URL is not configured.")

    if normalized.startswith("https://"):
        ws_base = "wss://" + normalized[len("https://") :]
    elif normalized.startswith("http://"):
        ws_base = "ws://" + normalized[len("http://") :]
    elif normalized.startswith("ws://") or normalized.startswith("wss://"):
        ws_base = normalized
    else:
        ws_base = f"wss://{normalized}"

    return ws_base.rstrip("/")


def _build_stream_url(base_url: str, call_id: uuid.UUID, token: str | None = None) -> str:
    ws_base = _normalize_ws_base_url(base_url)
    stream_url = f"{ws_base}/api/phone/realtime/ws/{call_id}"
    if not token:
        return stream_url
    # Twilio Media Streams may drop query params on websocket URLs.
    # Carry auth token in the path to ensure delivery.
    return f"{stream_url}/{token}"


def _map_call_status(twilio_status: str | None) -> str:
    mapping = {
        "queued": "queued",
        "ringing": "in_progress",
        "in-progress": "in_progress",
        "completed": "completed",
        "busy": "failed",
        "failed": "failed",
        "no-answer": "missed",
        "canceled": "cancelled",
    }
    if not twilio_status:
        return "pending"
    return mapping.get(twilio_status.lower(), twilio_status.lower())


def _parse_duration_seconds(value: Any) -> Optional[int]:
    if value is None:
        return None
    try:
        duration = int(float(value))
    except (TypeError, ValueError):
        return None
    if duration < 0:
        return None
    return duration


def _load_sms_config(agent_config: PhoneAgentConfig) -> Dict[str, Any]:
    vertical_config = agent_config.vertical_config_json if isinstance(agent_config.vertical_config_json, dict) else {}
    sms_config = vertical_config.get("sms") if isinstance(vertical_config.get("sms"), dict) else {}
    enabled = sms_config.get("enabled", True) is True
    mode = sms_config.get("mode") or "all"
    if mode not in {"all", "important_only"}:
        mode = "all"
    include_link = sms_config.get("include_link", True) is True
    throttle_minutes = sms_config.get("throttle_minutes", 0) or 0
    return {
        "enabled": enabled,
        "mode": mode,
        "include_link": include_link,
        "throttle_minutes": throttle_minutes,
        # Prefer the nested SMS config; keep legacy top-level key as fallback.
        "owner_phone": sms_config.get("owner_phone") or vertical_config.get("owner_phone"),
    }


def _send_plumber_owner_sms(call_id: uuid.UUID) -> None:
    session = SessionLocal()
    try:
        call = session.get(PhoneCall, call_id)
        if call is None:
            return

        agent_config = session.get(PhoneAgentConfig, call.phone_agent_config_id)
        business = session.get(Business, call.business_id)
        if agent_config is None or business is None:
            return

        if call.direction != "inbound":
            return
        if (agent_config.vertical_type or "").lower() != "plumber":
            return

        sms_config = _load_sms_config(agent_config)
        if not sms_config["enabled"]:
            return

        metadata = call.metadata_json if isinstance(call.metadata_json, dict) else {}
        sms_notifications = metadata.get("sms_notifications") if isinstance(metadata.get("sms_notifications"), dict) else {}
        owner_summary = sms_notifications.get("owner_summary") if isinstance(sms_notifications.get("owner_summary"), dict) else {}
        if owner_summary.get("sent") is True:
            return

        derived = extract_plumber_safe_fields(call)
        urgency = (derived.get("urgency") or "").strip().lower()
        mode = sms_config["mode"]
        if mode == "important_only" and not (call.status == "missed" or urgency == "emergency"):
            return

        # Prefer the explicit SMS destination. If unset, fall back to the business phone.
        owner_phone = sms_config.get("owner_phone") or business.phone
        if not owner_phone:
            return

        dashboard_url = ""
        if sms_config["include_link"]:
            settings = get_settings()
            base_url = (settings.FRONTEND_URL or "").rstrip("/")
            if base_url:
                dashboard_url = f"{base_url}/plumbers/app/calls"

        body = build_owner_call_summary_sms(
            call=call,
            derived=derived,
            business_name=business.name or "Business",
            dashboard_url=dashboard_url,
        )
        twilio_sid = send_sms(owner_phone, body)
        if not twilio_sid:
            return

        sms_notifications["owner_summary"] = {
            "sent": True,
            "sent_at": datetime.now(timezone.utc).isoformat(),
            "twilio_sid": twilio_sid,
            "status_at_send": call.status,
            "mode": mode,
        }
        metadata["sms_notifications"] = sms_notifications
        call.metadata_json = metadata
        session.add(call)
        session.commit()
    except Exception:
        session.rollback()
        logger.exception("Failed to send plumber owner SMS", extra={"call_id": str(call_id)})
    finally:
        session.close()


@router.api_route("/inbound", methods=["POST", "GET"])
async def handle_twilio_inbound(
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> Response:
    """
    Production Twilio handler.

    Uses the full DB-backed logic so that:
      - A PhoneCall row is created/updated.
      - The WS stream URL embeds the database call_id.
      - The realtime WS can look up Business + PhoneAgentConfig.
    """
    settings = get_settings()
    if settings.is_production and request.method.upper() != "POST":
        return PlainTextResponse("Not Found", status_code=404)
    return await _handle_twilio_inbound_full_logic(request, background_tasks, db)


async def _handle_twilio_inbound_full_logic(
    request: Request,
    _background_tasks: BackgroundTasks,
    db: Session,
) -> Response:
    """
    Original realtime voice bridge logic retained for restoration after testing.
    """
    settings = get_settings()
    try:
        params = await validate_twilio_request(request, settings)
    except HTTPException as exc:
        # Twilio will play a generic "application error" if we return JSON/403.
        # Return valid TwiML so the caller gets a graceful failure instead.
        logger.warning(
            "Twilio inbound webhook rejected",
            extra={
                "endpoint": "phone_twilio_inbound",
                "status_code": getattr(exc, "status_code", None),
            },
        )
        await record_plumber_alert(
            "twilio_inbound_rejected",
            settings=settings,
            tags={"endpoint": "phone_twilio_inbound"},
        )
        return Response(content=_twiml_message("We are unable to take your call right now."), media_type="text/xml")
    except Exception:
        await record_plumber_alert(
            "twilio_inbound_error",
            settings=settings,
            tags={"endpoint": "phone_twilio_inbound"},
        )
        return Response(content=_twiml_message("We are unable to take your call right now."), media_type="text/xml")
    if settings.ENABLE_RATE_LIMITING:
        limiter = get_rate_limiter(request.app, settings)
        client_ip = get_client_ip(settings, request, {k.lower(): v for k, v in request.headers.items()})
        call_sid = params.get("CallSid") or "unknown"
        inbound_key = f"twilio:inbound:{request.url.path}:{client_ip}:{call_sid}"
        try:
            allowed = await limiter.hit(inbound_key, settings.RATE_LIMIT_TWILIO_INBOUND_PER_MIN, 60)
        except Exception:
            allowed = True
        if not allowed:
            return PlainTextResponse("Too Many Requests", status_code=429)

    to_number = params.get("To")
    from_number = params.get("From")
    call_sid = params.get("CallSid")
    caller_name = params.get("CallerName")

    logger.info(
        "Twilio inbound webhook received",
        extra=build_twilio_log_fields(
            request=request,
            settings=settings,
            params=params,
            endpoint="phone_twilio_inbound",
        ),
    )

    business, agent_config = get_business_and_agent_for_twilio_number(db, to_number)
    if business is None or agent_config is None:
        logger.warning(
            "Inbound call received for unmapped Twilio number.",
            extra={
                "to_number": mask_e164_number(to_number),
                "call_sid": call_sid,
            },
        )
        return Response(
            content=_twiml_message("This number is not configured for the AI agent yet. Please contact support."),
            media_type="text/xml",
        )

    normalized_from = normalize_phone_number(from_number)
    allowed, activation_status = evaluate_activation(
        agent_config,
        caller_number=normalized_from,
        kill_switch=settings.PLUMBER_AI_KILL_SWITCH,
    )
    if not allowed:
        message = agent_config.not_active_message or "This line is not active yet. Please call back soon."
        if settings.PLUMBER_AI_KILL_SWITCH:
            await record_plumber_alert(
                "plumber_kill_switch_enabled",
                settings=settings,
                tags={"business_id": str(business.id)},
            )
        if activation_status == "test":
            logger.info(
                "Twilio inbound blocked in test mode",
                extra={
                    "call_sid": call_sid,
                    "business_id": business.id,
                    "from_number": mask_e164_number(from_number),
                },
            )
            return Response(content=_twiml_message(message), media_type="text/xml")
        if agent_config.forward_to_number:
            return Response(content=_twiml_forward(message, agent_config.forward_to_number), media_type="text/xml")
        return Response(content=_twiml_message(message), media_type="text/xml")

    stmt = select(PhoneCall).where(PhoneCall.provider_call_id == call_sid)
    call = db.scalar(stmt)

    if call is None:
        call = PhoneCall(
            business_id=business.id,
            phone_agent_config_id=agent_config.id,
            direction="inbound",
            status="in_progress",
            caller_phone=normalized_from,
            caller_name=caller_name,
            provider_call_id=call_sid,
            external_call_id=call_sid,
        )
        call.metadata_json = {
            "authorized": True,
            "activation_status": activation_status,
        }
        db.add(call)
    else:
        call.status = "in_progress"
        call.caller_phone = normalized_from or call.caller_phone
        call.caller_name = caller_name or call.caller_name
        call.provider_call_id = call_sid
        metadata = call.metadata_json if isinstance(call.metadata_json, dict) else {}
        metadata["authorized"] = True
        metadata["activation_status"] = activation_status
        call.metadata_json = metadata

    db.commit()
    db.refresh(call)

    logger.info(
        "Inbound Twilio call mapped to agent config",
        extra={
            "call_id": str(call.id),
            "to_number": mask_e164_number(to_number),
            "from_number": mask_e164_number(from_number),
            "business_id": business.id,
            "config_id": agent_config.id,
            "vertical_type": agent_config.vertical_type,
        },
    )

    try:
        token = create_realtime_ws_token(str(call.id), settings)
        stream_url = _build_stream_url(settings.BACKEND_PUBLIC_URL, call.id, token)
    except ValueError:
        message = (
            f"Thanks for calling {business.name}. "
            "Our AI assistant is unavailable right now. Please try again later."
        )
        return Response(content=_twiml_message(message), media_type="text/xml")

    settings = get_settings()
    include_greeting = not settings.USE_ELEVENLABS_TTS
    return Response(
        content=_stream_twiml(stream_url, call.id, business.name, include_greeting=include_greeting),
        media_type="text/xml",
    )


@router.api_route("/status", methods=["GET", "POST"])
async def twilio_status_callback(
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> Response:
    """
    Twilio status callback endpoint.
    """
    settings = get_settings()
    if settings.is_production and request.method.upper() != "POST":
        return PlainTextResponse("Not Found", status_code=404)
    try:
        data = await validate_twilio_request(request, settings)
    except HTTPException:
        raise
    except Exception:
        await record_plumber_alert(
            "twilio_status_error",
            settings=settings,
            tags={"endpoint": "phone_twilio_status"},
        )
        return PlainTextResponse("OK", status_code=200)
    if settings.ENABLE_RATE_LIMITING:
        limiter = get_rate_limiter(request.app, settings)
        client_ip = get_client_ip(settings, request, {k.lower(): v for k, v in request.headers.items()})
        call_sid = data.get("CallSid") or "unknown"
        status_key = f"twilio:status:{request.url.path}:{client_ip}:{call_sid}"
        global_key = "twilio:status:global"
        try:
            allowed_ip = await limiter.hit(status_key, settings.RATE_LIMIT_TWILIO_STATUS_PER_MIN, 60)
            allowed_global = await limiter.hit(global_key, settings.RATE_LIMIT_TWILIO_STATUS_GLOBAL_PER_MIN, 60)
            allowed = allowed_ip and allowed_global
        except Exception:
            allowed = not settings.is_production
        if not allowed:
            return PlainTextResponse("Too Many Requests", status_code=429)

    logger.info(
        "Twilio status callback",
        extra=build_twilio_log_fields(
            request=request,
            settings=settings,
            params=data,
            endpoint="phone_twilio_status",
        ),
    )

    call_sid = data.get("CallSid")
    if not call_sid:
        return PlainTextResponse("OK", status_code=200)

    stmt = select(PhoneCall).where(
        or_(PhoneCall.provider_call_id == call_sid, PhoneCall.external_call_id == call_sid)
    )
    call = db.scalar(stmt)
    if call is None:
        logger.warning("Twilio status callback: call not found", extra={"call_sid": call_sid})
        return PlainTextResponse("OK", status_code=200)
    metadata = call.metadata_json if isinstance(call.metadata_json, dict) else {}
    if metadata.get("authorized") is False:
        logger.info("Twilio status ignored for unauthorized call", extra={"call_sid": call_sid})
        return PlainTextResponse("OK", status_code=200)

    incoming_status = data.get("CallStatus") or data.get("call_status")
    new_status = _map_call_status(incoming_status)
    previous_status = (call.status or "").lower()
    new_status_normalized = (new_status or "").lower()

    if new_status_normalized and previous_status != new_status_normalized:
        call.status = new_status_normalized
        if new_status_normalized in TERMINAL_CALL_STATUSES:
            call.ended_at = call.ended_at or datetime.now(timezone.utc)
            duration = _parse_duration_seconds(data.get("CallDuration"))
            if duration is not None:
                call.duration_seconds = duration
        db.add(call)
        db.commit()
        db.refresh(call)

    if previous_status != new_status_normalized and new_status_normalized in TERMINAL_CALL_STATUSES:
        background_tasks.add_task(_send_plumber_owner_sms, call.id)
    return PlainTextResponse("OK", status_code=200)


