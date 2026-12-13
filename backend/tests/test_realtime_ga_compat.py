from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.realtime_ga_compat import legacy_event_type, to_ga_client_event


def test_session_update_is_converted_to_ga_shape() -> None:
    beta = {
        "type": "session.update",
        "session": {
            "model": "gpt-realtime",
            "instructions": "Be helpful.",
            "input_audio_format": "pcm16",
            "output_audio_format": "g711_ulaw",
            "voice": "shimmer",
            "turn_detection": {"type": "server_vad", "create_response": False},
            "modalities": ["text", "audio"],
            "tools": [],
            "input_audio_transcription": {"model": "gpt-4o-mini-transcribe", "language": "en"},
            "temperature": 0.7,
        },
    }

    session = to_ga_client_event(beta)["session"]

    assert session["type"] == "realtime"
    assert session["output_modalities"] == ["audio"]
    assert session["audio"]["input"]["format"] == {"type": "audio/pcm", "rate": 24000}
    assert session["audio"]["output"]["format"] == {"type": "audio/pcmu"}
    assert session["audio"]["output"]["voice"] == "shimmer"
    assert session["audio"]["input"]["turn_detection"]["type"] == "server_vad"
    assert session["audio"]["input"]["transcription"]["model"] == "gpt-4o-mini-transcribe"
    for beta_only in ("input_audio_format", "output_audio_format", "voice", "modalities", "temperature"):
        assert beta_only not in session
    # The caller's dict is not mutated (it is reused for logging and VAD checks).
    assert "turn_detection" in beta["session"]


def test_response_create_uses_output_modalities() -> None:
    event = to_ga_client_event(
        {
            "type": "response.create",
            "response": {"modalities": ["text"], "instructions": "Hi", "temperature": 0.7},
        }
    )
    assert event["response"] == {"instructions": "Hi", "output_modalities": ["text"]}


def test_other_events_pass_through_unchanged() -> None:
    event = {"type": "input_audio_buffer.append", "audio": "AAAA"}
    assert to_ga_client_event(event) is event


def test_ga_server_events_map_to_legacy_names() -> None:
    assert legacy_event_type("response.output_audio.delta") == "response.audio.delta"
    assert legacy_event_type("response.output_audio_transcript.done") == "response.audio_transcript.done"
    assert legacy_event_type("conversation.item.added") == "conversation.item.created"
    assert legacy_event_type("input_audio_buffer.speech_started") == "input_audio_buffer.speech_started"
