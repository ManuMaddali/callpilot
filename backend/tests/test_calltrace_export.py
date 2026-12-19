from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.calltrace_export import (  # noqa: E402
    build_calltrace_export_text,
    load_all_call_events,
    mask_phone_numbers,
)

START = datetime(2026, 12, 18, 23, 40, 0, tzinfo=timezone.utc)


def _ts(seconds: float) -> str:
    return datetime.fromtimestamp(START.timestamp() + seconds, tz=timezone.utc).isoformat()


def _export(events, turns=None, redact=True) -> str:
    call = SimpleNamespace(
        id="0f90dc07-aaaa-bbbb-cccc-000000000000",
        started_at=START,
        ended_at=None,
        duration_seconds=42,
        status="completed",
        outcome="lead_captured",
        caller_phone="+14045550182",
    )
    business = SimpleNamespace(name="Alio Plumbing")
    return build_calltrace_export_text(
        call,
        business,
        None,
        transcript_turns=turns or [],
        runtime_events=events,
        extraction={"callback_number": "+14045550182", "issue_summary": "Leaking water heater"},
        eval_summary={"overall_score": 80, "task_completed": True, "failure_tags": ["long_silence"]},
        redact_phone_numbers=redact,
    )


def test_export_puts_conversation_and_key_events_on_one_clock() -> None:
    events = [
        {"ts": _ts(1.0), "event_type": "elevenlabs_tts_start", "payload": {"response_id": "greeting"}},
        {"ts": _ts(1.5), "event_type": "twilio_media", "payload": {"media_count": 25}},
        {
            "ts": _ts(2.2),
            "event_type": "caller_speech_started",
            "payload": {"interrupted_agent": True, "during_greeting": True},
        },
        {"ts": _ts(2.3), "event_type": "elevenlabs_tts_cancelled", "payload": {"reason": "barge_in"}},
    ]
    turns = [{"role": "caller", "text": "Hello?", "timestamp": _ts(2.9)}]
    text = _export(events, turns)

    assert "   1.00s  elevenlabs_tts_start" in text and "response_id=greeting" in text
    assert "   2.20s  caller_speech_started" in text and "interrupted_agent=True" in text
    assert "reason=barge_in" in text
    assert "   2.90s  CALLER  Hello?" in text
    # noise is counted, not listed
    assert "twilio_media                     1" in text
    assert "media_count" not in text
    assert "failure_tags:  long_silence" in text


def test_export_masks_phone_numbers_by_default() -> None:
    turns = [{"role": "caller", "text": "Call me back at 404-555-0182.", "timestamp": _ts(5)}]
    redacted = _export([], turns)
    assert "0182" in redacted and "555-0182" not in redacted and "4045550182" not in redacted
    assert "555-0182" in _export([], turns, redact=False)


def test_export_explains_missing_event_log() -> None:
    assert "server restarted or redeployed" in _export([])


def test_mask_phone_numbers_formats() -> None:
    for raw in ("+14045550182", "(404) 555-0182", "404.555.0182", "1 404 555 0182"):
        assert mask_phone_numbers(raw) == "***-***-0182", raw


def test_load_all_call_events_reads_past_500_lines(tmp_path) -> None:
    path = tmp_path / "call.jsonl"
    with path.open("w", encoding="utf-8") as handle:
        for index in range(1200):
            handle.write(json.dumps({"ts": _ts(index / 10), "event_type": "twilio_media"}) + "\n")
        handle.write(json.dumps({"ts": _ts(130), "event_type": "end_call_hangup"}) + "\n")
        handle.write("not json\n")
    events = load_all_call_events(path)
    assert len(events) == 1201
    assert events[-1]["event_type"] == "end_call_hangup"
    assert load_all_call_events(None) == []


def test_export_endpoint_downloads_text_file(monkeypatch) -> None:
    import os
    from uuid import uuid4

    os.environ.setdefault("ENV", "local")
    os.environ.setdefault("USE_SQLITE_FOR_LOCAL", "true")
    from fastapi.testclient import TestClient

    from app.db import get_db
    from app.dependencies import get_current_business, get_current_user
    from app.main_plumber import create_plumber_app
    from app.routers import phone as phone_router

    business = SimpleNamespace(id=1, name="Alio Plumbing")
    seen = {}

    def fake_export(db, current_business, call_id, *, redact_phone_numbers=True):
        seen["business"] = current_business
        seen["redact"] = redact_phone_numbers
        return "CALLTRACE EXPORT\n"

    monkeypatch.setattr(phone_router, "export_calltrace_call_text_for_business", fake_export)
    app = create_plumber_app()
    app.dependency_overrides[get_db] = lambda: iter([None])
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=1)
    app.dependency_overrides[get_current_business] = lambda: business
    client = TestClient(app)

    call_id = uuid4()
    response = client.get(f"/api/v1/phone/calltrace/calls/{call_id}/export")
    assert response.status_code == 200
    assert response.text == "CALLTRACE EXPORT\n"
    assert response.headers["content-type"].startswith("text/plain")
    assert f'filename="calltrace-{str(call_id)[:8]}.txt"' in response.headers["content-disposition"]
    assert seen == {"business": business, "redact": True}

    monkeypatch.setattr(phone_router, "export_calltrace_call_text_for_business", lambda *a, **k: None)
    assert client.get(f"/api/v1/phone/calltrace/calls/{call_id}/export").status_code == 404


def test_call_event_log_dir_is_configurable(monkeypatch, tmp_path) -> None:
    from app.services import openai_realtime_phone as bridge

    monkeypatch.delenv("CALL_EVENT_LOG_DIR", raising=False)
    assert bridge.call_event_log_dir() == "logs/phone_calls"
    monkeypatch.setenv("CALL_EVENT_LOG_DIR", str(tmp_path / "events"))
    bridge.log_call_event("abc", "caller_speech_started", {"interrupted_agent": True})
    written = (tmp_path / "events" / "abc.jsonl").read_text(encoding="utf-8")
    assert "caller_speech_started" in written
