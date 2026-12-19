"""Plain-text CallTrace export for debugging a single call.

One file per call: summary, eval, the conversation, and the key runtime events
on a single clock (seconds since the call started), with high-volume noise
(audio frame samples, raw OpenAI event probes, text deltas) counted rather than
listed. Phone numbers are masked to their last four digits by default so the
file can be shared safely.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from collections.abc import Iterable
from datetime import datetime
from pathlib import Path
from typing import Any

from app.models import Business, PhoneCall, PhoneTranscript

# High-volume events that drown out what matters. Counted, not listed.
NOISE_EVENT_TYPES = frozenset(
    {
        "twilio_media",
        "model_audio_chunk",
        "openai_raw_event",
        "model_response_text",
        "call_state_persist",
        "call_tool_event_persist",
    }
)

# Payload keys worth showing inline for key events, in display order.
INLINE_PAYLOAD_KEYS = (
    "response_id",
    "reason",
    "interrupted_agent",
    "during_greeting",
    "duration_ms",
    "latency_ms",
    "turn",
    "tool_name",
    "status",
    "required_missing_fields",
    "missing_fields",
    "farewell_already_spoken",
    "has_call_sid",
    "graph_step_ms",
    "transcription_ready_ms",
    "path",
    "error",
)

_PHONE_PATTERN = re.compile(r"(?<!\d)(\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?!\d)")
MAX_EVENT_LINES = 50_000
MAX_VALUE_CHARS = 160


def mask_phone_numbers(text: str) -> str:
    return _PHONE_PATTERN.sub(lambda match: f"***-***-{match.group(4)}", text or "")


def load_all_call_events(path: Path | None) -> list[dict[str, Any]]:
    if path is None:
        return []
    events: list[dict[str, Any]] = []
    try:
        with path.open("r", encoding="utf-8") as handle:
            for line_number, raw in enumerate(handle, start=1):
                if line_number > MAX_EVENT_LINES:
                    break
                line = raw.strip()
                if not line:
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if isinstance(record, dict):
                    events.append(record)
    except OSError:
        return []
    return events


def _parse_ts(value: Any) -> datetime | None:
    if isinstance(value, datetime):
        return value
    if isinstance(value, str) and value:
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    return None


def _offset(ts: datetime | None, origin: datetime | None) -> str:
    if ts is None or origin is None:
        return "    ?   "
    try:
        seconds = (ts - origin).total_seconds()
    except TypeError:
        # naive vs aware timestamps
        seconds = (ts.replace(tzinfo=None) - origin.replace(tzinfo=None)).total_seconds()
    return f"{seconds:7.2f}s"


def _short(value: Any) -> str:
    if isinstance(value, (list, tuple)):
        text = "[" + ", ".join(str(item) for item in value) + "]"
    elif isinstance(value, dict):
        text = json.dumps(value, ensure_ascii=False, default=str)
    else:
        text = str(value)
    text = " ".join(text.split())
    if len(text) > MAX_VALUE_CHARS:
        text = text[: MAX_VALUE_CHARS - 3] + "..."
    return text


def _event_details(event_type: str, payload: Any) -> str:
    if not isinstance(payload, dict):
        return ""
    if event_type == "tool_call":
        args = payload.get("arguments")
        return f"tool_name={payload.get('tool_name')} args={_short(args)}"
    if event_type in {"twilio_media_start", "twilio_media_stop"}:
        return ""
    parts = [f"{key}={_short(payload[key])}" for key in INLINE_PAYLOAD_KEYS if key in payload]
    if not parts and payload:
        parts = [f"{key}={_short(value)}" for key, value in list(payload.items())[:4]]
    return " ".join(parts)


def _section(title: str) -> list[str]:
    return ["", f"== {title} " + "=" * max(4, 60 - len(title))]


def build_calltrace_export_text(
    call: PhoneCall,
    business: Business,
    transcript: PhoneTranscript | None,
    *,
    transcript_turns: Iterable[dict[str, Any]],
    runtime_events: list[dict[str, Any]],
    extraction: dict[str, Any],
    eval_summary: dict[str, Any],
    redact_phone_numbers: bool = True,
) -> str:
    origin = _parse_ts(call.started_at) or _parse_ts(getattr(call, "created_at", None))
    lines: list[str] = [
        "CALLTRACE EXPORT",
        f"call_id:       {call.id}",
        f"business:      {business.name}",
        f"started_at:    {call.started_at}",
        f"ended_at:      {call.ended_at}",
        f"duration:      {call.duration_seconds}s",
        f"status:        {call.status}",
        f"outcome:       {call.outcome}",
        f"caller:        {call.caller_phone}",
        "times below are seconds since started_at",
    ]

    lines += _section("EVAL")
    required = eval_summary.get("required_data") or {}
    lines.append(f"score:         {eval_summary.get('overall_score')}")
    lines.append(f"completed:     {eval_summary.get('task_completed')}")
    lines.append(f"failure_tags:  {', '.join(eval_summary.get('failure_tags') or []) or 'none'}")
    if required.get("field_states") is not None:
        lines.append(f"field_states:  {_short(required.get('field_states'))}")
    if eval_summary.get("latency") is not None:
        lines.append(f"latency:       {_short(eval_summary.get('latency'))}")

    lines += _section("CAPTURED FIELDS")
    for key in (
        "caller_name",
        "callback_number",
        "issue_summary",
        "urgency",
        "service_address",
        "appointment_intent",
        "outcome",
    ):
        lines.append(f"{key + ':':<20}{extraction.get(key) or '-'}")

    lines += _section("CONVERSATION")
    turn_count = 0
    for turn in transcript_turns:
        role = "AGENT " if str(turn.get("role")) == "assistant" else "CALLER"
        text = " ".join(str(turn.get("text") or "").split())
        lines.append(f"{_offset(_parse_ts(turn.get('timestamp')), origin)}  {role}  {text}")
        turn_count += 1
    if turn_count == 0:
        lines.append("(no transcript)")

    noise_counts: Counter[str] = Counter()
    lines += _section("KEY EVENTS")
    key_events = 0
    for event in runtime_events:
        event_type = str(event.get("event_type") or "event")
        if event_type in NOISE_EVENT_TYPES:
            noise_counts[event_type] += 1
            continue
        details = _event_details(event_type, event.get("payload"))
        lines.append(f"{_offset(_parse_ts(event.get('ts')), origin)}  {event_type:<32} {details}".rstrip())
        key_events += 1
    if key_events == 0:
        lines.append(
            "(no runtime events: the event log for this call is missing, "
            "usually because the server restarted or redeployed after the call)"
        )

    if noise_counts:
        lines += _section("HIDDEN HIGH-VOLUME EVENTS")
        for event_type, count in noise_counts.most_common():
            lines.append(f"{event_type:<32} {count}")

    text = "\n".join(lines) + "\n"
    return mask_phone_numbers(text) if redact_phone_numbers else text
