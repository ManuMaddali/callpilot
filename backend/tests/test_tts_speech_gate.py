from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.openai_realtime_phone import PhoneRealtimeBridge  # noqa: E402


def _bridge(*, transcript_at=None, speech_stopped_at=None, agent_at=None) -> PhoneRealtimeBridge:
    bridge = object.__new__(PhoneRealtimeBridge)
    bridge._last_meaningful_transcript_at = transcript_at
    bridge._last_speech_stopped_at = speech_stopped_at
    bridge._last_agent_response_at = agent_at
    return bridge


def test_reply_allowed_when_speech_stopped_before_transcript_arrives() -> None:
    # Live call 0f90dc07: agent spoke at 16.0, caller stopped talking at 23.5,
    # model reply ready at 24.8, transcript only landed at 25.2. The reply
    # must be spoken even though the newest transcript is still the old one.
    bridge = _bridge(transcript_at=15.0, speech_stopped_at=23.5, agent_at=16.0)
    assert bridge._has_caller_input_since_last_response() is True


def test_reply_blocked_without_new_caller_input() -> None:
    bridge = _bridge(transcript_at=15.0, speech_stopped_at=14.8, agent_at=16.0)
    assert bridge._has_caller_input_since_last_response() is False


def test_reply_blocked_before_caller_has_spoken_at_all() -> None:
    assert _bridge()._has_caller_input_since_last_response() is False


def test_first_reply_allowed_once_caller_spoke() -> None:
    assert _bridge(speech_stopped_at=3.0)._has_caller_input_since_last_response() is True
