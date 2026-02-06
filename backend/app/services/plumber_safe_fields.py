from __future__ import annotations

from typing import Any, Dict, Optional

from app.models import PhoneCall


def extract_plumber_safe_fields(call: PhoneCall) -> Dict[str, Optional[Any]]:
    def normalize_address(value: Any) -> Optional[str]:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        if isinstance(value, dict):
            for key in ("formatted", "full", "address"):
                candidate = value.get(key)
                if isinstance(candidate, str) and candidate.strip():
                    return candidate.strip()
            parts = [
                value.get("line1") or value.get("street"),
                value.get("line2") or value.get("unit"),
                value.get("city"),
                value.get("state"),
                value.get("postal_code") or value.get("zip") or value.get("zip_code"),
            ]
            cleaned_parts = [str(part).strip() for part in parts if part and str(part).strip()]
            return ", ".join(cleaned_parts) if cleaned_parts else None
        return None

    def normalize_bool(value: Any) -> Optional[bool]:
        if isinstance(value, bool):
            return value
        if isinstance(value, str):
            lowered = value.strip().lower()
            if lowered in {"true", "yes", "1"}:
                return True
            if lowered in {"false", "no", "0"}:
                return False
        return None

    safe: Dict[str, Optional[Any]] = {
        "service_address": None,
        "issue_summary": None,
        "urgency": None,
        "after_hours": None,
    }
    metadata = call.metadata_json
    if not isinstance(metadata, dict):
        safe["issue_summary"] = call.summary
        return safe

    candidate = None
    for key in ("service_request", "job_intake"):
        value = metadata.get(key)
        if isinstance(value, dict):
            candidate = value
            break

    if not isinstance(candidate, dict):
        safe["issue_summary"] = call.summary
        return safe

    address_value = (
        candidate.get("service_address")
        or candidate.get("address")
        or candidate.get("location")
        or candidate.get("service_location")
    )
    safe["service_address"] = normalize_address(address_value)

    issue_value = (
        candidate.get("issue")
        or candidate.get("issue_summary")
        or candidate.get("summary")
        or candidate.get("problem")
        or candidate.get("service_issue")
    )
    if isinstance(issue_value, str) and issue_value.strip():
        safe["issue_summary"] = issue_value.strip()
    else:
        safe["issue_summary"] = call.summary

    urgency_value = candidate.get("urgency") or candidate.get("priority")
    if isinstance(urgency_value, str) and urgency_value.strip():
        safe["urgency"] = urgency_value.strip()

    after_hours_value = (
        candidate.get("after_hours")
        or candidate.get("afterHours")
        or candidate.get("afterhours")
        or candidate.get("is_after_hours")
        or candidate.get("after_hours_request")
        or candidate.get("after_hours_call")
    )
    safe["after_hours"] = normalize_bool(after_hours_value)
    return safe
