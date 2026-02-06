from __future__ import annotations

from typing import Any, Dict, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models import PhoneCall
from app.services.call_state import normalize_urgency


def get_call(db: Session, call_id: UUID) -> Optional[PhoneCall]:
    return db.get(PhoneCall, call_id)


def update_call_state(
    db: Session,
    call_id: UUID,
    state_patch: Dict[str, Any],
) -> Optional[PhoneCall]:
    state_patch = state_patch or {}
    call = db.get(PhoneCall, call_id)
    if call is None:
        return None

    base = _build_state_seed(call)
    merged = _merge_dict(base, state_patch)
    if "urgency" in merged:
        merged["urgency"] = normalize_urgency(merged.get("urgency")) or merged.get("urgency")
    call.call_state = merged
    _apply_call_state_columns(call, merged)
    db.add(call)
    db.commit()
    db.refresh(call)
    return call


def append_tool_event(
    db: Session,
    call_id: UUID,
    event: Dict[str, Any],
) -> Optional[PhoneCall]:
    call = db.get(PhoneCall, call_id)
    if call is None:
        return None

    events = list(call.tool_events or [])
    events.append(event)
    call.tool_events = events

    existing_state = _build_state_seed(call)
    existing_state["tool_events"] = events
    call.call_state = existing_state

    db.add(call)
    db.commit()
    db.refresh(call)
    return call


def _merge_dict(existing: Dict[str, Any], patch: Dict[str, Any]) -> Dict[str, Any]:
    for key, value in patch.items():
        if isinstance(value, dict) and isinstance(existing.get(key), dict):
            existing[key] = _merge_dict(existing[key], value)
        else:
            existing[key] = value
    return existing


def _apply_call_state_columns(call: PhoneCall, state: Dict[str, Any]) -> None:
    call.caller_name = state.get("caller_name")
    callback_number = state.get("callback_number")
    call.callback_number = callback_number
    if callback_number and not call.caller_phone:
        call.caller_phone = callback_number

    address = state.get("service_address") or {}
    if isinstance(address, dict):
        call.service_address_line1 = address.get("street")
        call.service_address_unit = address.get("unit")
        call.service_address_city = address.get("city")
        call.service_address_state = address.get("state")
        call.service_address_postal_code = address.get("zip")

    call.service_address_freeform = state.get("address_freeform")

    call.issue_summary = state.get("issue_summary")
    call.issue_details = state.get("issue_details")
    if "symptoms_tags" in state:
        call.symptoms_tags = state.get("symptoms_tags")
    if "urgency" in state:
        call.urgency = normalize_urgency(state.get("urgency")) or state.get("urgency")
    if "emergency_triggers_detected" in state:
        call.emergency_triggers_detected = state.get("emergency_triggers_detected")
    if "mitigation_given" in state:
        call.mitigation_given = state.get("mitigation_given")
    call.availability_window = state.get("availability_window")
    call.access_notes = state.get("access_notes")

    call.dispatch_ready = bool(state.get("dispatch_ready"))
    call.missing_fields = state.get("missing_fields")
    call.tool_events = state.get("tool_events")
    call.last_confirmed_summary = state.get("last_confirmed_summary")
    call.transcript_ref = state.get("transcript_ref")


def _build_state_seed(call: PhoneCall) -> Dict[str, Any]:
    seed: Dict[str, Any] = dict(call.call_state or {}) if isinstance(call.call_state, dict) else {}
    seed.setdefault("caller_name", call.caller_name)
    seed.setdefault("callback_number", call.callback_number or call.caller_phone)
    seed.setdefault(
        "service_address",
        {
            "street": call.service_address_line1,
            "unit": call.service_address_unit,
            "city": call.service_address_city,
            "state": call.service_address_state,
            "zip": call.service_address_postal_code,
        },
    )
    seed.setdefault("address_freeform", call.service_address_freeform)
    seed.setdefault("address_confirmed", False)
    seed.setdefault("pending_address_confirmation", None)
    seed.setdefault("issue_summary", call.issue_summary)
    seed.setdefault("issue_details", call.issue_details)
    seed.setdefault("symptoms_tags", call.symptoms_tags)
    seed.setdefault("urgency", call.urgency)
    seed.setdefault("emergency_triggers_detected", call.emergency_triggers_detected)
    seed.setdefault("mitigation_given", call.mitigation_given)
    seed.setdefault("availability_window", call.availability_window)
    seed.setdefault("access_notes", call.access_notes)
    seed.setdefault("dispatch_ready", call.dispatch_ready)
    seed.setdefault("missing_fields", call.missing_fields or [])
    seed.setdefault("tool_events", call.tool_events or [])
    seed.setdefault("last_confirmed_summary", call.last_confirmed_summary)
    seed.setdefault("transcript_ref", call.transcript_ref)
    return seed
