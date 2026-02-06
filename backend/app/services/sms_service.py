from __future__ import annotations

import os
from typing import Optional

from twilio.rest import Client as TwilioClient

from app.logger import get_logger

logger = get_logger(__name__)

MAX_SMS_BODY_CHARS = 1200


def _trim_body(body: str) -> str:
    cleaned = (body or "").strip()
    if len(cleaned) <= MAX_SMS_BODY_CHARS:
        return cleaned
    trimmed = cleaned[: MAX_SMS_BODY_CHARS - 3].rstrip()
    return f"{trimmed}..."


def send_sms(to_number: str, body: str) -> Optional[str]:
    try:
        account_sid = os.getenv("TWILIO_ACCOUNT_SID")
        auth_token = os.getenv("TWILIO_AUTH_TOKEN")
        from_number = os.getenv("TWILIO_SMS_FROM_NUMBER")
        if not account_sid or not auth_token or not from_number:
            logger.warning(
                "Twilio SMS not configured",
                extra={"has_account_sid": bool(account_sid), "has_auth_token": bool(auth_token)},
            )
            return None
        if not to_number:
            logger.warning("Twilio SMS skipped: missing to_number")
            return None

        trimmed_body = _trim_body(body)
        if not trimmed_body:
            logger.warning("Twilio SMS skipped: empty body")
            return None

        client = TwilioClient(account_sid, auth_token)
        message = client.messages.create(to=to_number, from_=from_number, body=trimmed_body)
        sid = getattr(message, "sid", None)
        logger.info("Twilio SMS sent", extra={"to_number": to_number, "sid": sid})
        return sid
    except Exception:
        logger.exception("Twilio SMS send failed", extra={"to_number": to_number})
        return None
