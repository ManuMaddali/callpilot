"""The call must end when the caller is done, even if intake is incomplete.

Live staging calls kept going after the agent asked "anything else?" and the
caller said "no" or "thank you, bye": with the call graph on, the model has no
end_call tool, and the background check only accepted hard goodbyes and only
when every required field was captured.
"""

from __future__ import annotations

import asyncio
import sys
import time
from pathlib import Path

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services import openai_realtime_phone as bridge_module  # noqa: E402
from app.services.call_graph import PlumberCallGraph  # noqa: E402
from app.services.openai_realtime_phone import PhoneRealtimeBridge  # noqa: E402

ANYTHING_ELSE = "Got it, we'll call you back shortly. Is there anything else I can help with today?"


@pytest.fixture(autouse=True)
def _no_event_log(monkeypatch):
    monkeypatch.setattr(bridge_module, "log_call_event", lambda *args, **kwargs: None)


def _bridge(last_agent_text: str | None = ANYTHING_ELSE) -> PhoneRealtimeBridge:
    bridge = object.__new__(PhoneRealtimeBridge)
    bridge.call_id = "test-call"
    bridge._call_graph = PlumberCallGraph(llm_enabled=False)
    bridge._end_call_triggered = False
    bridge._last_agent_text = last_agent_text
    return bridge


@pytest.mark.parametrize(
    "caller_says",
    [
        "No.",
        "Nope, that's it.",
        "Nothing else, thank you.",
        "No thanks",
        "That's all, thank you, bye.",
    ],
)
def test_declining_anything_else_ends_call(caller_says: str) -> None:
    bridge = _bridge()
    assert bridge._should_end_call_after_turn(caller_says, [], graph_requested_end=False) is True


def test_declining_anything_else_ends_call_even_with_missing_fields() -> None:
    bridge = _bridge()
    assert (
        bridge._should_end_call_after_turn(
            "No, that's it.", ["caller_name"], graph_requested_end=False
        )
        is True
    )


@pytest.mark.parametrize(
    "caller_says", ["Okay bye.", "Goodbye", "Thanks, have a good day", "Can you end the call?"]
)
def test_explicit_goodbye_ends_call_at_any_point(caller_says: str) -> None:
    bridge = _bridge(last_agent_text="What's the address for the service?")
    assert (
        bridge._should_end_call_after_turn(
            caller_says, ["service_address"], graph_requested_end=False
        )
        is True
    )


@pytest.mark.parametrize(
    "caller_says", ["No.", "Okay thank you.", "Yes that's right", "It's 123 Main Street"]
)
def test_mid_intake_answers_do_not_end_call(caller_says: str) -> None:
    # "No" to "is that the right address?" or a polite "thank you" must not hang up.
    bridge = _bridge(last_agent_text="Is the address 123 Main Street?")
    assert (
        bridge._should_end_call_after_turn(
            caller_says, ["service_address"], graph_requested_end=False
        )
        is False
    )


def test_end_call_only_triggers_once() -> None:
    bridge = _bridge()
    bridge._end_call_triggered = True
    assert bridge._should_end_call_after_turn("No.", [], graph_requested_end=True) is False


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Thanks for calling, have a great day. Goodbye.", True),
        ("Perfect. Take care!", True),
        ("Is there anything else I can help with?", False),
        (None, False),
    ],
)
def test_farewell_detection(text, expected) -> None:
    assert PhoneRealtimeBridge._is_farewell_text(text) is expected


def test_wait_for_audio_covers_remaining_playback() -> None:
    bridge = object.__new__(PhoneRealtimeBridge)
    bridge._model_response_in_flight = False
    bridge._elevenlabs_task = None
    bridge._tts_playback_ends_at = time.monotonic() + 0.5
    start = time.monotonic()
    asyncio.run(bridge._wait_for_agent_audio_to_finish(timeout_s=3.0))
    # remaining playback (~0.5 s) plus the 0.4 s Twilio buffer
    assert time.monotonic() - start >= 0.8


def test_farewell_speech_bypasses_caller_speech_gate(monkeypatch) -> None:
    started: list[str] = []
    bridge = object.__new__(PhoneRealtimeBridge)
    bridge.call_id = "test-call"
    bridge._use_elevenlabs_tts = True
    bridge._fallback_to_openai_audio = False
    # The model's own goodbye was the last thing said; the caller has not spoken since.
    bridge._last_meaningful_transcript_at = 10.0
    bridge._last_speech_stopped_at = 10.0
    bridge._last_agent_response_at = 12.0
    bridge._last_agent_text = "Is there anything else?"
    bridge._last_agent_text_at = time.monotonic()
    bridge._elevenlabs_response_ids = set()
    bridge._elevenlabs = object()
    bridge._elevenlabs_lock = asyncio.Lock()
    bridge._elevenlabs_task = None
    bridge._elevenlabs_cancel_event = None

    async def fake_run(text, response_id, cancel_event):
        started.append(response_id)

    async def fake_cancel(reason):
        return None

    bridge._run_elevenlabs_tts = fake_run
    bridge._cancel_elevenlabs_tts = fake_cancel

    async def scenario():
        await bridge._start_elevenlabs_tts("Thanks for calling. Goodbye.", "farewell_abc")
        await bridge._start_elevenlabs_tts("A model reply nobody asked for", "resp_123")
        await asyncio.sleep(0)

    asyncio.run(scenario())
    assert started == ["farewell_abc"]


@pytest.mark.parametrize(
    "caller_says",
    [
        "Can someone come take care of my water heater?",
        "I'll see you guys tomorrow then?",
        "My neighbor said to call you, see your site?",
    ],
)
def test_plumbing_requests_that_sound_like_goodbyes_do_not_end_call(caller_says: str) -> None:
    bridge = _bridge(last_agent_text="What's going on with the plumbing today?")
    assert (
        bridge._should_end_call_after_turn(
            caller_says, ["issue_summary"], graph_requested_end=False
        )
        is False
    )


def test_no_to_an_intake_anything_else_question_does_not_end_call() -> None:
    bridge = _bridge(last_agent_text="Is there anything else going on with the leak, like a smell?")
    assert (
        bridge._should_end_call_after_turn(
            "No, it's just dripping.", ["service_address"], graph_requested_end=False
        )
        is False
    )


def test_still_here_reprompt_waits_for_new_caller_speech() -> None:
    started: list[str] = []
    bridge = object.__new__(PhoneRealtimeBridge)
    bridge.call_id = "test-call"
    bridge._use_elevenlabs_tts = True
    bridge._fallback_to_openai_audio = False
    bridge._last_meaningful_transcript_at = 10.0
    bridge._last_speech_stopped_at = 10.0
    bridge._last_agent_response_at = 12.0
    bridge._last_agent_text = "What's the address?"
    bridge._last_agent_text_at = time.monotonic()
    bridge._elevenlabs_response_ids = set()
    bridge._elevenlabs = object()
    bridge._elevenlabs_lock = asyncio.Lock()
    bridge._elevenlabs_task = None

    async def fake_run(text, response_id, cancel_event):
        started.append(response_id)

    async def fake_cancel(reason):
        return None

    bridge._run_elevenlabs_tts = fake_run
    bridge._cancel_elevenlabs_tts = fake_cancel
    asyncio.run(bridge._start_elevenlabs_tts("I'm still here with you.", "call_graph_abc"))
    assert started == []
