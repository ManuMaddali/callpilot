from __future__ import annotations

from typing import Any, Dict

from app.services.call_state.schema import CallState, ServiceAddress, ToolEvent, normalize_urgency


def merge_state(existing: CallState, patch: Dict[str, Any] | CallState) -> CallState:
    base = existing.model_dump()
    patch_data = patch.model_dump() if isinstance(patch, CallState) else dict(patch or {})

    base["service_address"] = _merge_service_address(
        base.get("service_address") or {},
        patch_data.get("service_address"),
    )

    _merge_str_field(base, patch_data, "caller_name")
    _merge_str_field(base, patch_data, "callback_number")
    _merge_str_field(base, patch_data, "address_freeform")
    _merge_str_field(base, patch_data, "issue_summary")
    _merge_str_field(base, patch_data, "issue_details")
    _merge_str_field(base, patch_data, "availability_window")
    _merge_str_field(base, patch_data, "access_notes")
    _merge_str_field(base, patch_data, "last_confirmed_summary")
    _merge_str_field(base, patch_data, "transcript_ref")

    if "urgency" in patch_data:
        base["urgency"] = patch_data.get("urgency")

    base["symptoms_tags"] = _merge_list_unique(
        base.get("symptoms_tags") or [],
        patch_data.get("symptoms_tags") or [],
    )
    base["emergency_triggers_detected"] = _merge_list_unique(
        base.get("emergency_triggers_detected") or [],
        patch_data.get("emergency_triggers_detected") or [],
    )
    base["mitigation_given"] = _merge_list_unique(
        base.get("mitigation_given") or [],
        patch_data.get("mitigation_given") or [],
    )

    if "dispatch_ready" in patch_data:
        base["dispatch_ready"] = bool(patch_data.get("dispatch_ready"))
    if "missing_fields" in patch_data:
        base["missing_fields"] = list(patch_data.get("missing_fields") or [])

    if "tool_events" in patch_data and patch_data.get("tool_events") is not None:
        base_events = list(base.get("tool_events") or [])
        incoming = patch_data.get("tool_events") or []
        base_events.extend(_coerce_tool_events(incoming))
        base["tool_events"] = base_events

    handled = {
        "service_address",
        "caller_name",
        "callback_number",
        "address_freeform",
        "issue_summary",
        "issue_details",
        "availability_window",
        "access_notes",
        "last_confirmed_summary",
        "transcript_ref",
        "urgency",
        "symptoms_tags",
        "emergency_triggers_detected",
        "mitigation_given",
        "dispatch_ready",
        "missing_fields",
        "tool_events",
    }
    for key, value in patch_data.items():
        if key in handled:
            continue
        if value is None:
            continue
        base[key] = value

    if "urgency" in base:
        base["urgency"] = normalize_urgency(base.get("urgency"))
    return CallState.model_validate(base)


def _merge_service_address(existing: Dict[str, Any], patch: Any) -> Dict[str, Any]:
    merged = dict(existing or {})
    if isinstance(patch, ServiceAddress):
        patch = patch.model_dump()
    if not isinstance(patch, dict):
        return merged
    for key in ("street", "unit", "city", "state", "zip"):
        value = patch.get(key)
        if value not in (None, ""):
            merged[key] = value
    return merged


def _merge_str_field(base: Dict[str, Any], patch: Dict[str, Any], key: str) -> None:
    value = patch.get(key)
    if value not in (None, ""):
        base[key] = value


def _merge_list_unique(existing: list, incoming: list) -> list:
    def _coerce(value: Any) -> list:
        if value is None:
            return []
        if isinstance(value, bool):
            return []
        if isinstance(value, list):
            return value
        if isinstance(value, str):
            return [value]
        return []

    merged = list(_coerce(existing))
    seen = set()
    for item in merged:
        if isinstance(item, str):
            seen.add(item)
    for item in _coerce(incoming):
        if not isinstance(item, str):
            merged.append(item)
            continue
        if item in seen:
            continue
        seen.add(item)
        merged.append(item)
    return merged


def _coerce_tool_events(events: list) -> list:
    cleaned = []
    for event in events or []:
        if isinstance(event, ToolEvent):
            cleaned.append(event.model_dump())
        elif isinstance(event, dict):
            cleaned.append(event)
    return cleaned
