from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from app.models import Business, PhoneCall, PhoneTranscript

SLOW_FIRST_RESPONSE_SECONDS = 8.0
LONG_SILENCE_SECONDS = 45.0
MAX_LIST_TAGS = 2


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
    required_checklist = {
        "callback_number": bool(extraction.get("callback_number")),
        "issue_summary": bool(extraction.get("issue_summary")),
        "urgency": bool(extraction.get("urgency")),
        "service_address": bool(extraction.get("service_address")),
    }
    total_required = len(required_checklist)
    captured_count = sum(1 for captured in required_checklist.values() if captured)
    all_captured = captured_count == total_required

    status_value = (call.status or "").strip().lower()
    has_outcome = bool(extraction.get("outcome"))
    task_completed = status_value == "completed" and (captured_count >= 3 or has_outcome)

    tool_usage = _evaluate_tool_usage(call)
    latency = _evaluate_latency(call, timeline, runtime_events)

    failure_tags: List[str] = []
    notes: List[str] = []

    if not required_checklist["issue_summary"]:
        failure_tags.append("missing_issue_summary")
        notes.append("Missing issue summary.")
    if not required_checklist["service_address"]:
        failure_tags.append("missing_address")
        notes.append("No service address captured.")
    if not required_checklist["urgency"]:
        failure_tags.append("missing_urgency")
        notes.append("Urgency not captured.")
    if not required_checklist["callback_number"]:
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
    if captured_count < 3:
        failure_tags.append("incomplete_capture")
        notes.append("Key intake capture is incomplete.")
    if not has_outcome and status_value in {"completed", "in_progress", "pending"}:
        failure_tags.append("unclear_outcome")
        notes.append("Outcome/disposition is unclear.")

    # Deterministic, transparent scoring for quick triage.
    score = 100
    if not task_completed:
        score -= 25
    score -= (total_required - captured_count) * 10
    if tool_usage["tool_invoked"] and not tool_usage["successful"]:
        score -= 15
    if latency["slow_first_response"]:
        score -= 10
    if latency["long_silence"]:
        score -= 10
    if not has_outcome:
        score -= 5
    score = max(0, min(100, score))

    return {
        "overall_score": score,
        "task_completed": task_completed,
        "required_data": {
            "checklist": required_checklist,
            "captured_count": captured_count,
            "total_required": total_required,
            "all_captured": all_captured,
        },
        "tool_usage": tool_usage,
        "latency": latency,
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
