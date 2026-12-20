"""Don't answer line noise: a reply triggered only by voice detection on a
first or very short turn waits for the transcript."""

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
from app.services.openai_realtime_phone import PhoneRealtimeBridge  # noqa: E402


@pytest.fixture(autouse=True)
def _fast(monkeypatch):
    monkeypatch.setattr(bridge_module, "log_call_event", lambda *a, **k: None)
    monkeypatch.setattr(bridge_module, "NOISE_CHECK_WAIT_S", 0.3)


def _bridge(*, first_turn: bool, speech_ms: int):
    b = object.__new__(PhoneRealtimeBridge)
    b.call_id = "t"
    b._use_elevenlabs_tts = True
    b._fallback_to_openai_audio = False
    now = time.monotonic()
    b._last_agent_response_at = now - 2.0  # the greeting
    b._last_speech_stopped_at = now  # VAD "heard" something
    b._last_meaningful_transcript_at = None
    b._last_speech_duration_ms = speech_ms
    b._awaiting_first_user_turn = first_turn
    b._last_agent_text = "Thanks for calling. How can I help?"
    b._last_agent_text_at = now - 2.0
    b._elevenlabs_response_ids = set()
    b._elevenlabs = object()
    b._elevenlabs_lock = asyncio.Lock()
    b._elevenlabs_task = None
    b._transcript_done_event = asyncio.Event()
    b._last_transcript_done_at = None
    b._last_transcript_done_meaningful = False
    b._caller_speech_count = 0
    b._end_call_triggered = True  # keep farewell scheduling out of these tests
    spoken: list[str] = []

    async def fake_run(text, response_id, cancel_event):
        spoken.append(response_id)

    async def fake_cancel(reason):
        return None

    b._run_elevenlabs_tts = fake_run
    b._cancel_elevenlabs_tts = fake_cancel
    return b, spoken


async def _transcript_arrives(b, text: str, delay: float) -> None:
    await asyncio.sleep(delay)
    b._last_transcript_done_at = time.monotonic()
    b._last_transcript_done_meaningful = PhoneRealtimeBridge._is_meaningful_transcript(text)
    if b._last_transcript_done_meaningful:
        b._last_meaningful_transcript_at = time.monotonic()
    b._transcript_done_event.set()


def test_reply_to_noise_on_first_turn_is_dropped() -> None:
    b, spoken = _bridge(first_turn=True, speech_ms=300)

    async def scenario():
        await b._start_elevenlabs_tts("Hi there! I can help get a plumber out.", "resp_1")
        await _transcript_arrives(b, "", 0.05)
        await asyncio.sleep(0.15)

    asyncio.run(scenario())
    assert spoken == []


def test_reply_to_real_first_words_is_spoken() -> None:
    b, spoken = _bridge(first_turn=True, speech_ms=900)

    async def scenario():
        await b._start_elevenlabs_tts("Oh no, I'm sorry. What's the address?", "resp_2")
        await _transcript_arrives(b, "My pipe burst", 0.05)
        await asyncio.sleep(0.15)

    asyncio.run(scenario())
    assert spoken == ["resp_2"]


def test_slow_transcript_still_speaks_instead_of_silence() -> None:
    b, spoken = _bridge(first_turn=True, speech_ms=900)

    async def scenario():
        await b._start_elevenlabs_tts("Got it.", "resp_3")
        await asyncio.sleep(0.5)  # past NOISE_CHECK_WAIT_S with no transcript

    asyncio.run(scenario())
    assert spoken == ["resp_3"]


def test_long_mid_call_turn_speaks_immediately() -> None:
    b, spoken = _bridge(first_turn=False, speech_ms=2500)

    async def scenario():
        await b._start_elevenlabs_tts("Thanks. And who am I speaking with?", "resp_4")
        await asyncio.sleep(0)

    asyncio.run(scenario())
    assert spoken == ["resp_4"]
