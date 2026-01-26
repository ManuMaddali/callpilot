from __future__ import annotations

import re
from typing import Any, Dict, Tuple

from fastapi import Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.logger import get_logger
from app.models import Business, PhoneAgentConfig

logger = get_logger(__name__)
PHONE_CLEANER = re.compile(r"[^\d+]")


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
    WARNING:
    Signature validation disabled for development.
    DO NOT USE IN PRODUCTION.
    """
    _ = settings or get_settings()

    if request.method.upper() == "POST":
        form = await request.form()
        return dict(form)
    return dict(request.query_params)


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


