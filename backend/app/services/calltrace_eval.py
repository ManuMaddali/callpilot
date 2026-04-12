from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from app.models import Business, PhoneCall, PhoneTranscript

SLOW_FIRST_RESPONSE_SECONDS = 8.0
LONG_SILENCE_SECONDS = 45.0
MAX_LIST_TAGS = 2
SHORT_CALL_DURATION_SECONDS = 30
SHORT_CALL_TURN_COUNT = 2
SHORT_CALL_TRANSCRIPT_CHARS = 120
INSUFFICIENT_DATA_TRANSCRIPT_CHARS = 80


def build_calltrace_extraction(
    call: PhoneCall,
    business: Business,
    transcript: Optional[PhoneTranscript],
) -> Dict[str, Any]:
    call_state = call.call_state if isinstance(call.call_state, dict) else {}
    metadata = call.metadata_json if isinstance(call.metadata_json, dict) else {}
    transcript_analysis = transcript.analysis_json if transcript and isinstance(transcript.analysis_json, dict) else {}

    callback_number = _first_string(
        call_state.get("callback_number"),
        getattr(call, "callback_number", None),
        call.caller_phone,
    )
    issue_summary = _first_string(
        call.issue_summary,
        call_state.get("issue_summary"),
        call.summary,
        transcript_analysis.get("issue_summary"),
        transcript_analysis.get("issue"),
    )
    urgency = _first_string(
        call.urgency,
        call_state.get("urgency"),
        transcript_analysis.get("urgency"),
    )
    service_address = _first_string(
        _format_service_address(call_state.get("service_address")),
        call.service_address_freeform,
        _format_service_address(
            {
                "street": call.service_address_line1,
                "unit": call.service_address_unit,
                "city": call.service_address_city,
                "state": call.service_address_state,
                "zip": call.service_address_postal_code,
            }
        ),
        transcript_analysis.get("service_address"),
        transcript_analysis.get("address"),
    )
    language = _first_string(
        metadata.get("language"),
        call_state.get("language"),
        transcript_analysis.get("language"),
    )
    appointment_intent = _derive_appointment_intent(call, transcript_analysis)

    return {
        "caller_name": _first_string(call.caller_name, call_state.get("caller_name")),
        "callback_number": callback_number,
        "caller_number": _first_string(call.caller_phone, callback_number),
        "issue_summary": issue_summary,
        "urgency": urgency,
        "service_address": service_address,
        "appointment_intent": appointment_intent,
        "outcome": _first_string(call.outcome, transcript_analysis.get("outcome")),
        "disposition": _first_string(call.outcome, call.status),
        "business_name": business.name,
        "language": language,
        "status": call.status,
    }


def evaluate_calltrace(
    call: PhoneCall,
    extraction: Dict[str, Any],
    timeline: List[Dict[str, Any]],
    runtime_events: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    runtime_events = runtime_events or []
    service_address_value = _canonical_service_address(call, extraction)
    transcript_stats = _build_transcript_stats(call, timeline)
    short_call = _is_short_call(call, transcript_stats)

    address_expected = _is_address_expected(call, extraction, service_address_value)
    urgency_expected = _is_urgency_expected(call, extraction)
    insufficient_data = _is_insufficient_data(extraction, transcript_stats, short_call)

    field_expectation = {
        "callback_number": "required",
        "issue_summary": "required",
        "urgency": "required" if urgency_expected else "optional",
        "service_address": "required" if address_expected else "not_expected",
    }
    field_present = {
        "callback_number": bool(extraction.get("callback_number")),
        "issue_summary": bool(extraction.get("issue_summary")),
        "urgency": bool(extraction.get("urgency")),
        # Keep eval aligned with structured extraction service-address semantics.
        "service_address": service_address_value is not None,
    }
    field_states = {
        key: _resolve_field_state(field_expectation[key], field_present[key], short_call, insufficient_data)
        for key in field_expectation
    }
    required_checklist = {key: state in {"captured", "not_expected"} for key, state in field_states.items()}

    total_required = sum(1 for expectation in field_expectation.values() if expectation == "required")
    captured_count = sum(1 for key, state in field_states.items() if field_expectation[key] == "required" and state == "captured")
    all_captured = captured_count == total_required

    status_value = (call.status or "").strip().lower()
    has_outcome = bool(extraction.get("outcome"))
    task_completed = status_value == "completed" and (
        captured_count >= max(total_required - 1, 1) or has_outcome or not insufficient_data
    )

    tool_usage = _evaluate_tool_usage(call)
    latency = _evaluate_latency(call, timeline, runtime_events)

    failure_tags: List[str] = []
    notes: List[str] = []

    if short_call:
        failure_tags.append("short_call")
        notes.append("Call appears very short; full intake was likely not expected.")
    if insufficient_data:
        failure_tags.append("insufficient_data")
        notes.append("Call has limited usable data for full quality judgment.")

    if field_states["issue_summary"] == "required_missing":
        failure_tags.append("missing_issue_summary")
        notes.append("Missing issue summary.")
    if field_states["service_address"] == "required_missing":
        failure_tags.append("missing_address")
        notes.append("No service address captured.")
    if field_states["urgency"] == "required_missing":
        failure_tags.append("missing_urgency")
        notes.append("Urgency not captured.")
    if field_states["callback_number"] == "required_missing":
        failure_tags.append("missing_callback_number")
        notes.append("Callback number not captured.")
    if latency["slow_first_response"]:
        failure_tags.append("slow_first_response")
        notes.append("Slow first assistant response.")
    if latency["long_silence"]:
        failure_tags.append("long_silence")
        notes.append("Long silence gap detected.")
    if tool_usage["tool_invoked"] and tool_usage["failure_count"] > 0:
        failure_tags.append("tool_failure")
        notes.append("Tool call failure recorded.")
    if total_required > 0 and captured_count < total_required and not short_call and not insufficient_data:
        failure_tags.append("incomplete_capture")
        notes.append("Key intake capture is incomplete.")
    if _should_flag_unclear_outcome(
        status_value=status_value,
        has_outcome=has_outcome,
        short_call=short_call,
        insufficient_data=insufficient_data,
        callback_present=field_present["callback_number"],
        issue_present=field_present["issue_summary"],
        transcript_stats=transcript_stats,
    ):
        failure_tags.append("unclear_outcome")
        notes.append("Outcome/disposition is unclear.")

    # Deterministic, transparent scoring for quick triage.
    score = 100
    if short_call:
        score -= 8
    if insufficient_data:
        score -= 10
    if not task_completed and not short_call:
        score -= 18

    for field, state in field_states.items():
        if state != "required_missing":
            continue
        if field in {"issue_summary", "callback_number"}:
            score -= 14
        elif field == "urgency":
            score -= 7
        elif field == "service_address":
            score -= 8

    if tool_usage["tool_invoked"] and not tool_usage["successful"]:
        score -= 15
    if latency["slow_first_response"]:
        score -= 10
    if latency["long_silence"]:
        score -= 10
    if "unclear_outcome" in failure_tags:
        score -= 4
    score = max(0, min(100, score))

    return {
        "overall_score": score,
        "task_completed": task_completed,
        "required_data": {
            "checklist": required_checklist,
            "captured_count": captured_count,
            "total_required": total_required,
            "all_captured": all_captured,
            "field_states": field_states,
            "expected_fields": [field for field, expectation in field_expectation.items() if expectation == "required"],
            "short_call": short_call,
            "insufficient_data": insufficient_data,
        },
        "tool_usage": tool_usage,
        "latency": latency,
        "context": {
            "address_expected": address_expected,
            "urgency_expected": urgency_expected,
            "transcript_turn_count": transcript_stats["turn_count"],
            "transcript_char_count": transcript_stats["char_count"],
        },
        "notes": notes,
        "failure_tags": failure_tags,
        "top_failure_tags": failure_tags[:MAX_LIST_TAGS],
    }


def _evaluate_tool_usage(call: PhoneCall) -> Dict[str, Any]:
    events: List[Dict[str, Any]] = []
    if isinstance(call.tool_events, list):
        events.extend([event for event in call.tool_events if isinstance(event, dict)])
    if isinstance(call.call_state, dict) and isinstance(call.call_state.get("tool_events"), list):
        events.extend([event for event in call.call_state["tool_events"] if isinstance(event, dict)])

    success_count = 0
    failure_count = 0
    for event in events:
        status_value = str(event.get("status") or "").strip().lower()
        result = event.get("result") if isinstance(event.get("result"), dict) else {}
        if status_value in {"success", "ok", "completed"}:
            success_count += 1
            continue
        if status_value in {"error", "failed", "timeout"}:
            failure_count += 1
            continue
        if result.get("ok") is True and not result.get("error"):
            success_count += 1
        elif result.get("ok") is False or result.get("error"):
            failure_count += 1

    tool_invoked = len(events) > 0
    successful = True if not tool_invoked else (failure_count == 0 and success_count > 0)
    return {
        "tool_invoked": tool_invoked,
        "success_count": success_count,
        "failure_count": failure_count,
        "successful": successful,
    }


def _evaluate_latency(
    call: PhoneCall,
    timeline: List[Dict[str, Any]],
    runtime_events: List[Dict[str, Any]],
) -> Dict[str, Any]:
    first_response_seconds = _extract_first_response_seconds(runtime_events)
    if first_response_seconds is None and call.started_at:
        assistant_timestamps = [
            _as_datetime(event.get("timestamp"))
            for event in timeline
            if event.get("event_type") == "assistant_spoke"
        ]
        assistant_timestamps = [timestamp for timestamp in assistant_timestamps if timestamp is not None]
        if assistant_timestamps:
            first_assistant = min(assistant_timestamps)
            if first_assistant and call.started_at:
                first_response_seconds = (first_assistant - call.started_at).total_seconds()

    event_timestamps = [
        _as_datetime(event.get("timestamp"))
        for event in timeline
    ]
    sorted_timestamps = sorted(ts for ts in event_timestamps if ts is not None)
    max_silence_seconds = 0.0
    for previous, current in zip(sorted_timestamps, sorted_timestamps[1:]):
        gap = (current - previous).total_seconds()
        if gap > max_silence_seconds:
            max_silence_seconds = gap

    slow_first_response = bool(
        first_response_seconds is not None and first_response_seconds > SLOW_FIRST_RESPONSE_SECONDS
    )
    long_silence = max_silence_seconds > LONG_SILENCE_SECONDS

    return {
        "first_response_seconds": round(first_response_seconds, 2) if first_response_seconds is not None else None,
        "slow_first_response": slow_first_response,
        "max_silence_seconds": round(max_silence_seconds, 2),
        "long_silence": long_silence,
    }


def _extract_first_response_seconds(runtime_events: List[Dict[str, Any]]) -> Optional[float]:
    candidates: List[float] = []
    for event in runtime_events:
        event_type = str(event.get("event_type") or "")
        if event_type not in {"call_graph_turn_metrics", "call_graph_background_metrics"}:
            continue
        payload = event.get("payload") if isinstance(event.get("payload"), dict) else {}
        time_to_first_audio_ms = payload.get("time_to_first_audio_ms")
        if isinstance(time_to_first_audio_ms, (int, float)) and time_to_first_audio_ms >= 0:
            candidates.append(float(time_to_first_audio_ms) / 1000.0)
    return min(candidates) if candidates else None


def _first_string(*values: Any) -> Optional[str]:
    for value in values:
        if isinstance(value, str):
            cleaned = value.strip()
            if cleaned:
                return cleaned
    return None


def _format_service_address(raw: Any) -> Optional[str]:
    if isinstance(raw, str):
        cleaned = raw.strip()
        return cleaned or None
    if not isinstance(raw, dict):
        return None
    parts = [
        raw.get("street"),
        raw.get("unit"),
        raw.get("city"),
        raw.get("state"),
        raw.get("zip"),
    ]
    normalized = [str(part).strip() for part in parts if isinstance(part, str) and str(part).strip()]
    if not normalized:
        return None
    return ", ".join(normalized)


def _derive_appointment_intent(call: PhoneCall, transcript_analysis: Dict[str, Any]) -> str:
    if isinstance(transcript_analysis.get("appointment_intent"), str) and transcript_analysis.get("appointment_intent").strip():
        return str(transcript_analysis.get("appointment_intent")).strip()

    intent_text = " ".join(
        value for value in [call.intent or "", call.outcome or "", call.summary or ""] if isinstance(value, str)
    ).lower()
    if any(keyword in intent_text for keyword in ("book", "schedule", "appointment", "dispatch")):
        return "Likely yes"
    return "Not captured"


def _as_datetime(value: Any) -> Optional[datetime]:
    if isinstance(value, datetime):
        return value
    return None


def _build_transcript_stats(call: PhoneCall, timeline: List[Dict[str, Any]]) -> Dict[str, int]:
    turns = [event for event in timeline if event.get("event_type") in {"assistant_spoke", "caller_spoke"}]
    char_count = 0
    for event in turns:
        summary = event.get("summary")
        if isinstance(summary, str):
            char_count += len(summary.strip())
    if not turns and isinstance(call.summary, str):
        char_count += len(call.summary.strip())
    return {
        "turn_count": len(turns),
        "char_count": char_count,
        "has_turn_signals": 1 if len(turns) > 0 else 0,
    }


def _is_short_call(call: PhoneCall, transcript_stats: Dict[str, int]) -> bool:
    duration = call.duration_seconds if isinstance(call.duration_seconds, int) else None
    if duration is not None and duration <= SHORT_CALL_DURATION_SECONDS:
        return True
    if (
        transcript_stats.get("has_turn_signals", 0) == 1
        and transcript_stats["turn_count"] <= SHORT_CALL_TURN_COUNT
        and transcript_stats["char_count"] < SHORT_CALL_TRANSCRIPT_CHARS
    ):
        return True
    return False


def _is_insufficient_data(
    extraction: Dict[str, Any],
    transcript_stats: Dict[str, int],
    short_call: bool,
) -> bool:
    captured_key_fields = sum(
        1
        for field in ("callback_number", "issue_summary", "urgency", "service_address", "outcome")
        if isinstance(extraction.get(field), str) and str(extraction.get(field)).strip()
    )
    if short_call and captured_key_fields <= 1:
        return True
    if (
        transcript_stats.get("has_turn_signals", 0) == 1
        and transcript_stats["char_count"] < INSUFFICIENT_DATA_TRANSCRIPT_CHARS
        and captured_key_fields <= 1
    ):
        return True
    if transcript_stats.get("has_turn_signals", 0) == 1 and transcript_stats["turn_count"] <= 1 and captured_key_fields <= 1:
        return True
    return False


def _is_address_expected(
    call: PhoneCall,
    extraction: Dict[str, Any],
    service_address_value: Optional[str],
) -> bool:
    urgency = str(extraction.get("urgency") or "").lower()
    appointment_intent = str(extraction.get("appointment_intent") or "").lower()
    service_address_present = service_address_value is not None
    text = " ".join(
        value
        for value in [
            call.intent or "",
            call.outcome or "",
            call.summary or "",
            call.issue_summary or "",
            str(extraction.get("issue_summary") or ""),
        ]
        if isinstance(value, str)
    ).lower()

    service_keywords = (
        "dispatch",
        "technician",
        "book",
        "schedule",
        "appointment",
        "visit",
        "onsite",
        "on-site",
        "leak",
        "burst",
        "overflow",
        "no water",
        "water heater",
        "clog",
        "drain",
        "pipe",
    )
    inquiry_keywords = (
        "price",
        "pricing",
        "quote",
        "hours",
        "service area",
        "availability question",
        "general question",
    )
    service_signal = any(keyword in text for keyword in service_keywords)
    inquiry_signal = any(keyword in text for keyword in inquiry_keywords)

    if service_address_present:
        return True
    if urgency in {"emergency", "same_day"}:
        return True
    if "likely yes" in appointment_intent:
        return True
    if service_signal and not inquiry_signal:
        return True
    return False


def _canonical_service_address(call: PhoneCall, extraction: Dict[str, Any]) -> Optional[str]:
    extracted = extraction.get("service_address")
    if isinstance(extracted, str) and extracted.strip():
        return extracted.strip()
    call_state = call.call_state if isinstance(call.call_state, dict) else {}
    from_state = _format_service_address(call_state.get("service_address"))
    if from_state:
        return from_state
    if isinstance(call.service_address_freeform, str) and call.service_address_freeform.strip():
        return call.service_address_freeform.strip()
    from_columns = _format_service_address(
        {
            "street": call.service_address_line1,
            "unit": call.service_address_unit,
            "city": call.service_address_city,
            "state": call.service_address_state,
            "zip": call.service_address_postal_code,
        }
    )
    return from_columns


def _is_urgency_expected(call: PhoneCall, extraction: Dict[str, Any]) -> bool:
    urgency_present = bool(extraction.get("urgency"))
    if urgency_present:
        return True
    text = " ".join(
        value
        for value in [
            call.intent or "",
            call.outcome or "",
            call.summary or "",
            call.issue_summary or "",
            str(extraction.get("issue_summary") or ""),
        ]
        if isinstance(value, str)
    ).lower()
    urgency_keywords = ("urgent", "emergency", "asap", "today", "now", "flood", "burst")
    return any(keyword in text for keyword in urgency_keywords)


def _resolve_field_state(
    expectation: str,
    present: bool,
    short_call: bool,
    insufficient_data: bool,
) -> str:
    if expectation == "not_expected":
        return "not_expected"
    if present:
        return "captured"
    if short_call or insufficient_data:
        return "not_expected"
    if expectation == "required":
        return "required_missing"
    return "optional_missing"


def _should_flag_unclear_outcome(
    *,
    status_value: str,
    has_outcome: bool,
    short_call: bool,
    insufficient_data: bool,
    callback_present: bool,
    issue_present: bool,
    transcript_stats: Dict[str, int],
) -> bool:
    if has_outcome:
        return False
    if status_value not in {"completed", "in_progress"}:
        return False
    if short_call or insufficient_data:
        return False
    if callback_present and issue_present and transcript_stats["turn_count"] >= 3:
        return False
    return transcript_stats["char_count"] >= 120
