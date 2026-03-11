from __future__ import annotations

from typing import Any, Dict, Optional

from app.models import PhoneCall


def _format_duration_minutes(duration_seconds: Optional[int]) -> str:
    if duration_seconds is None:
        return "—"
    try:
        minutes = round(int(duration_seconds) / 60)
    except (TypeError, ValueError):
        return "—"
    return f"{minutes} min"


def build_owner_call_summary_sms(
    call: PhoneCall,
    derived: Dict[str, Any],
    business_name: str,
    dashboard_url: str,
) -> str:
    status = (call.status or "unknown").lower()
    urgency = (derived.get("urgency") or "").strip().lower()

    if urgency == "emergency":
        header = "🚨 EMERGENCY CALL"
    elif status == "missed":
        header = "⚠️ MISSED CALL"
    else:
        header = f"[{business_name}] New call summary"

    issue = (
        (derived.get("issue_summary") or "")
        or (call.issue_summary or "")
        or (call.summary or "")
        or "Not provided"
    )
    issue = issue.strip() or "Not provided"

    caller = (call.caller_name or "").strip() or (call.caller_phone or "").strip() or "Unknown"
    address = (
        (derived.get("service_address") or "")
        or (call.service_address_freeform or "")
        or "Not provided"
    )
    address = str(address).strip() or "Not provided"

    urgency_display = urgency.capitalize() if urgency else "Routine"

    lines = [
        header,
        "",
        f"Status: {call.status}",
        f"Issue: {issue}",
        f"Urgency: {urgency_display}",
        f"Caller: {caller}",
        f"Address: {address}",
        f"Duration: {_format_duration_minutes(call.duration_seconds)}",
    ]

    if dashboard_url:
        lines.extend(["", f"Review: {dashboard_url}"])

    lines.extend(["", "Reply STOP to opt out. HELP for info."])

    return "\n".join(lines).strip()


def build_opt_in_confirmation_sms(business_name: str) -> str:
    """First-time opt-in message sent when a plumber activates their account.

    This satisfies A2P 10DLC compliance by confirming consent, stating
    message frequency, and including STOP / HELP keywords.
    """
    return (
        f"[{business_name}] CallPilot AI Call Alerts: "
        "You're now receiving call summaries from your AI receptionist. "
        "Msg frequency varies. Msg & data rates may apply. "
        "Reply STOP to opt out, HELP for info."
    )
