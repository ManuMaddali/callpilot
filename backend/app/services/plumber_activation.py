from __future__ import annotations

from typing import Iterable, Optional

from app.models import PhoneAgentConfig
from app.services.twilio_phone import normalize_phone_number

ALLOWED_STATUSES = {"paused", "test", "active"}


def normalize_allowlist(entries: Iterable[str] | None) -> list[str]:
    normalized: list[str] = []
    if not entries:
        return normalized
    for raw in entries:
        cleaned = normalize_phone_number(raw)
        if cleaned:
            normalized.append(cleaned)
    return normalized


def evaluate_activation(
    config: PhoneAgentConfig,
    *,
    caller_number: Optional[str],
    kill_switch: bool,
) -> tuple[bool, str]:
    if kill_switch or config.is_disabled:
        return False, "paused"
    status = (config.activation_status or "paused").strip().lower()
    if status not in ALLOWED_STATUSES:
        status = "paused"
    if status == "active":
        return True, status
    if status == "paused":
        return False, status
    allowlist = normalize_allowlist(config.test_allowlist_json)
    normalized_caller = normalize_phone_number(caller_number)
    if normalized_caller and normalized_caller in allowlist:
        return True, status
    return False, status
