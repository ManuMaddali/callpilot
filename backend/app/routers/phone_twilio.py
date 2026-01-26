from __future__ import annotations

import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.logger import get_logger
from app.models import PhoneCall
from app.services.twilio_phone import (
    get_business_and_agent_for_twilio_number,
    normalize_phone_number,
    validate_twilio_request,
)

logger = get_logger(__name__)
router = APIRouter(prefix="/phone/twilio", tags=["phone:twilio"])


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
    settings=Depends(get_settings),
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
    return PlainTextResponse("OK", status_code=200)


