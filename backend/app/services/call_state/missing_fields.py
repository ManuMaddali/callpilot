from __future__ import annotations

import re
from typing import List, Optional

from app.services.call_state.schema import CallState, CallUrgency

ZIP_RE = re.compile(r"\b\d{5}\b")


def compute_missing_fields(state: CallState, urgency: Optional[CallUrgency]) -> List[str]:
    missing: List[str] = []

    if not _has_issue_summary(state):
        missing.append("issue_summary")
    if not _has_address_line1(state):
        missing.append("service_address_line1")
    elif not _has_postal_code(state):
        missing.append("service_address_postal_code")
    elif not state.address_confirmed:
        missing.append("service_address_confirm")
    if not _has_callback_number(state):
        missing.append("callback_number")
    if not _has_caller_name(state):
        missing.append("caller_name")

    # Only ask about timing for work people actually schedule (quotes, installs,
    # maintenance). Anything broken, leaking or not working is assumed ASAP.
    if urgency == "routine" and not state.availability_window and not implies_asap(state):
        missing.append("availability_window")

    return missing


ASAP_AVAILABILITY = "As soon as possible"

_BREAKDOWN_PATTERN = re.compile(
    r"\b("
    r"broke|broken|break|not working|isn'?t working|doesn'?t work|won'?t (work|turn on|start|stop|drain|flush)|"
    r"stopped working|went out|died|dead|out of order|"
    r"no (hot )?water|no heat|cold water only|"
    r"leak(s|ing|y)?|dripping|burst|flood(ed|ing)?|overflow(ing)?|water everywhere|"
    r"clog(ged)?|backed up|backing up|blocked|sewage|sewer|smell(s)? (like )?(gas|sewage)|"
    r"emergency|urgent|asap|right away|right now|today|tonight"
    r")\b",
    re.IGNORECASE,
)


def implies_asap(state: CallState) -> bool:
    """True when the problem itself means the caller wants someone as soon as possible."""
    if state.urgency in ("emergency", "same_day"):
        return True
    text = " ".join(filter(None, [state.issue_summary, " ".join(state.symptoms_tags or [])]))
    return bool(_BREAKDOWN_PATTERN.search(text))


def has_service_address(state: CallState) -> bool:
    return _has_address_line1(state) and _has_postal_code(state)


def _has_address_line1(state: CallState) -> bool:
    if state.service_address.street:
        return True
    return bool(state.address_freeform)


def _has_postal_code(state: CallState) -> bool:
    if state.service_address.zip:
        return True
    if not state.address_freeform:
        return False
    return bool(_extract_zip(state.address_freeform))


def _extract_zip(value: str) -> Optional[str]:
    if not value:
        return None
    match = ZIP_RE.search(value)
    return match.group(0) if match else None


def _has_issue_summary(state: CallState) -> bool:
    return bool(state.issue_summary)


def _has_callback_number(state: CallState) -> bool:
    return bool(state.callback_number)


def _has_caller_name(state: CallState) -> bool:
    return bool(state.caller_name)
