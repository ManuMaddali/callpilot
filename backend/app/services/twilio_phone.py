from __future__ import annotations

import base64
import hashlib
import hmac
import re
from urllib.parse import urlsplit
from typing import Any, Dict, Iterable, List, Tuple

from fastapi import HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.logger import get_logger
from app.models import Business, PhoneAgentConfig

logger = get_logger(__name__)
PHONE_CLEANER = re.compile(r"[^\d+]")
_TWILIO_SIGNATURE_HEADER = "x-twilio-signature"


def normalize_phone_number(raw: str | None) -> str | None:
    """Normalize inbound phone numbers into E.164 strings."""
    if not raw:
        return None
    cleaned = PHONE_CLEANER.sub("", raw)
    if not cleaned:
        return None
    if cleaned.startswith("+"):
        return cleaned
    if cleaned.startswith("00"):
        return f"+{cleaned[2:]}"
    if len(cleaned) == 11 and cleaned.startswith("1"):
        return f"+{cleaned}"
    if len(cleaned) == 10:
        return f"+1{cleaned}"
    return f"+{cleaned}"


async def validate_twilio_request(
    request: Request,
    settings: Settings | None = None,
) -> Dict[str, Any]:
    """
    Validate Twilio webhook signatures and return parsed parameters.
    """
    resolved_settings = settings or get_settings()
    params_multi = await _collect_twilio_params(request)
    params_simple = {key: values[-1] if values else "" for key, values in params_multi.items()}

    if not _should_validate_twilio_signature(resolved_settings):
        return params_simple

    if not resolved_settings.TWILIO_AUTH_TOKEN:
        logger.error("Twilio signature validation failed: missing auth token")
        raise HTTPException(status_code=403, detail="Forbidden")

    signature = request.headers.get(_TWILIO_SIGNATURE_HEADER)
    if not signature:
        logger.warning("Twilio signature validation failed: missing signature header")
        raise HTTPException(status_code=403, detail="Forbidden")

    full_url = _build_twilio_validation_url(request, resolved_settings)
    expected = _compute_twilio_signature(resolved_settings.TWILIO_AUTH_TOKEN, full_url, params_multi)
    if not hmac.compare_digest(expected, signature):
        logger.warning("Twilio signature validation failed: invalid signature")
        raise HTTPException(status_code=403, detail="Forbidden")

    return params_simple


def get_business_and_agent_for_twilio_number(
    db: Session,
    phone_number: str | None,
) -> Tuple[Business | None, PhoneAgentConfig | None]:
    """Return the Business + PhoneAgentConfig mapped to a Twilio number."""
    normalized = normalize_phone_number(phone_number)
    if not normalized:
        return None, None

    stmt = (
        select(PhoneAgentConfig)
        .join(Business)
        .where(PhoneAgentConfig.twilio_phone_number == normalized)
    )
    agent_config = db.scalar(stmt)
    if agent_config is None:
        return None, None
    _ensure_trades_vertical_type(db, agent_config)
    return agent_config.business, agent_config


def mask_e164_number(raw: str | None) -> str | None:
    """Mask E.164 phone numbers for logs, preserving prefix and last 4."""
    if not raw:
        return None
    value = str(raw).strip()
    if not value:
        return None
    prefix = value[:2] if value.startswith("+") and len(value) > 2 else value[:1]
    rest = value[len(prefix) :]
    if len(rest) <= 4:
        return f"{prefix}{'*' * len(rest)}"
    masked_len = len(rest) - 4
    return f"{prefix}{'*' * masked_len}{rest[-4:]}"


def build_twilio_log_fields(
    *,
    request: Request,
    settings: Settings,
    params: Dict[str, Any],
    endpoint: str,
) -> Dict[str, Any]:
    """Return safe, structured metadata for Twilio webhook logs."""
    request_id_header = settings.REQUEST_ID_HEADER
    return {
        "endpoint": endpoint,
        "request_id": request.headers.get(request_id_header),
        "call_sid": params.get("CallSid") or params.get("call_sid"),
        "message_sid": params.get("MessageSid") or params.get("message_sid"),
        "from_number": mask_e164_number(params.get("From") or params.get("from")),
        "to_number": mask_e164_number(params.get("To") or params.get("to")),
        "call_status": params.get("CallStatus") or params.get("call_status") or params.get("SmsStatus"),
        "direction": params.get("Direction") or params.get("direction"),
    }


def _should_validate_twilio_signature(settings: Settings) -> bool:
    if settings.is_production:
        return True
    return settings.TWILIO_VALIDATE_SIGNATURES


async def _collect_twilio_params(request: Request) -> Dict[str, List[str]]:
    if request.method.upper() == "POST":
        form = await request.form()
        return _params_to_multidict(form.multi_items())
    return _params_to_multidict(request.query_params.multi_items())


def _params_to_multidict(items: Iterable[Tuple[str, Any]]) -> Dict[str, List[str]]:
    params: Dict[str, List[str]] = {}
    for key, value in items:
        if value is None:
            continue
        params.setdefault(key, []).append(str(value))
    return params


def _build_twilio_validation_url(request: Request, settings: Settings) -> str:
    base_override = (settings.TWILIO_PUBLIC_BASE_URL or "").strip()
    if base_override:
        # Allow operators to set TWILIO_PUBLIC_BASE_URL as either:
        # - https://host
        # - https://host/api
        # Without accidentally producing https://host/api/api/... in signature validation.
        parsed = urlsplit(base_override if "://" in base_override else f"https://{base_override}")
        if parsed.scheme and parsed.netloc:
            base = f"{parsed.scheme}://{parsed.netloc}"
        else:
            base = base_override.rstrip("/")
    else:
        forwarded_proto = _first_forwarded_value(request.headers.get("x-forwarded-proto"))
        forwarded_host = _first_forwarded_value(request.headers.get("x-forwarded-host"))
        forwarded_port = _first_forwarded_value(request.headers.get("x-forwarded-port"))

        proto = forwarded_proto or request.url.scheme
        host = forwarded_host or request.headers.get("host") or request.url.netloc

        if host and forwarded_port and ":" not in host:
            if (proto == "http" and forwarded_port != "80") or (proto == "https" and forwarded_port != "443"):
                host = f"{host}:{forwarded_port}"

        if host:
            base = f"{proto}://{host}"
        else:
            base = str(request.base_url).rstrip("/")

        if not forwarded_host and settings.BACKEND_PUBLIC_URL:
            # Same idea as TWILIO_PUBLIC_BASE_URL: ignore any path segment to avoid `/api/api/...`.
            public = (settings.BACKEND_PUBLIC_URL or "").strip()
            parsed = urlsplit(public if "://" in public else f"https://{public}")
            if parsed.scheme and parsed.netloc:
                base = f"{parsed.scheme}://{parsed.netloc}"
            else:
                base = public.rstrip("/")

    path = request.url.path
    query = request.url.query
    if query:
        return f"{base}{path}?{query}"
    return f"{base}{path}"


def _first_forwarded_value(value: str | None) -> str | None:
    if not value:
        return None
    return value.split(",")[0].strip()


def _compute_twilio_signature(
    auth_token: str,
    url: str,
    params: Dict[str, List[str]],
) -> str:
    message = url
    for key in sorted(params.keys()):
        for value in params[key]:
            message += f"{key}{value}"
    digest = hmac.new(auth_token.encode("utf-8"), message.encode("utf-8"), hashlib.sha1).digest()
    return base64.b64encode(digest).decode("utf-8")


def _ensure_trades_vertical_type(db: Session, agent_config: PhoneAgentConfig) -> None:
    current = (agent_config.vertical_type or "").strip().lower()
    category = (agent_config.business.category or "").strip().lower() if agent_config.business else ""
    trades = {"plumber", "hvac", "electrician"}

    desired = current
    if current in {"", "restaurant"}:
        if category in trades:
            desired = category
        else:
            desired = "plumber"

    if desired and desired != current:
        agent_config.vertical_type = desired
        db.commit()
        db.refresh(agent_config)


