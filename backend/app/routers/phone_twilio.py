from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import SessionLocal, get_db
from app.logger import get_logger
from app.models import Business, PhoneAgentConfig, PhoneCall
from app.services.plumber_safe_fields import extract_plumber_safe_fields
from app.services.plumber_sms_templates import build_owner_call_summary_sms
from app.services.sms_service import send_sms
from app.services.twilio_phone import (
    get_business_and_agent_for_twilio_number,
    normalize_phone_number,
    validate_twilio_request,
)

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


def _stream_twiml(stream_url: str, call_id: uuid.UUID, business_name: str | None = None) -> str:
    greeting = "One moment while I connect you."
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        "<Response>"
        f'  <Say voice="Polly.Joanna">{greeting}</Say>'
        "  <Connect>"
        "    <!-- Stream inbound audio (Twilio will call our WS) -->"
        f'    <Stream url="{stream_url}" track="inbound_track">'
        '      <Parameter name="audioFormat" value="audio/x-mulaw;rate=8000" />'
        f'      <Parameter name="call_id" value="{call_id}" />'
        "    </Stream>"
        "  </Connect>"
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


def _build_stream_url(base_url: str, call_id: uuid.UUID) -> str:
    ws_base = _normalize_ws_base_url(base_url)
    return f"{ws_base}/api/phone/realtime/ws/{call_id}"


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
        "owner_phone": vertical_config.get("owner_phone"),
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

        owner_phone = business.phone or sms_config.get("owner_phone")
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
    params = await validate_twilio_request(request, settings)

    to_number = params.get("To")
    from_number = params.get("From")
    call_sid = params.get("CallSid")
    caller_name = params.get("CallerName")

    business, agent_config = get_business_and_agent_for_twilio_number(db, to_number)
    if business is None or agent_config is None:
        logger.warning("Inbound call received for unmapped Twilio number.", extra={"to_number": to_number})
        return Response(
            content=_twiml_message("This number is not configured for the AI agent yet. Please contact support."),
            media_type="text/xml",
        )

    stmt = select(PhoneCall).where(PhoneCall.provider_call_id == call_sid)
    call = db.scalar(stmt)

    normalized_from = normalize_phone_number(from_number)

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
        db.add(call)
    else:
        call.status = "in_progress"
        call.caller_phone = normalized_from or call.caller_phone
        call.caller_name = caller_name or call.caller_name
        call.provider_call_id = call_sid

    db.commit()
    db.refresh(call)

    logger.info(
        "Inbound Twilio call mapped to agent config",
        extra={
            "call_id": str(call.id),
            "to_number": to_number,
            "business_id": business.id,
            "config_id": agent_config.id,
            "vertical_type": agent_config.vertical_type,
        },
    )

    try:
        stream_url = _build_stream_url(settings.BACKEND_PUBLIC_URL, call.id)
    except ValueError:
        message = (
            f"Thanks for calling {business.name}. "
            "Our AI assistant is unavailable right now. Please try again later."
        )
        return Response(content=_twiml_message(message), media_type="text/xml")

    return Response(content=_stream_twiml(stream_url, call.id, business.name), media_type="text/xml")


@router.api_route("/status", methods=["GET", "POST"])
async def twilio_status_callback(
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> Response:
    """
    Twilio status callback endpoint.
    Temporarily bypasses signature validation to unblock local dev.
    """
    if request.method.upper() == "POST":
        data = dict(await request.form())
    else:
        data = dict(request.query_params)

    logger.info(
        "Twilio status callback",
        extra={"data": data, "url": str(request.url), "method": request.method},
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


