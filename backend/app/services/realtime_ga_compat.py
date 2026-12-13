"""Translate between the bridge's original (beta) Realtime shapes and the GA API.

OpenAI removed the Realtime API beta interface (``OpenAI-Beta: realtime=v1``)
on May 12, 2026. The phone bridge was written against the beta event and
session shapes, so rather than rewrite every call site, outgoing client events
are converted to the GA shape just before sending, and incoming GA event names
are mapped back to the names the bridge already handles.
"""

from __future__ import annotations

import copy
from typing import Any

# GA server event name -> beta name the bridge's handlers already understand.
GA_TO_LEGACY_EVENT_TYPES: dict[str, str] = {
    "response.output_audio.delta": "response.audio.delta",
    "response.output_audio.done": "response.audio.done",
    "response.output_audio_transcript.delta": "response.audio_transcript.delta",
    "response.output_audio_transcript.done": "response.audio_transcript.done",
    "conversation.item.added": "conversation.item.created",
}

_PCM_RATE_HZ = 24000


def legacy_event_type(event_type: str | None) -> str | None:
    """Return the beta-era name for a GA server event (unchanged if not renamed)."""
    if not event_type:
        return event_type
    return GA_TO_LEGACY_EVENT_TYPES.get(event_type, event_type)


def _ga_output_modalities(modalities: Any) -> list[str]:
    # GA accepts a single output modality; audio output still streams a transcript.
    if isinstance(modalities, (list, tuple)) and "audio" in modalities:
        return ["audio"]
    return ["text"]


def _ga_audio_format(legacy_format: Any) -> dict[str, Any] | None:
    value = str(legacy_format or "").strip().lower()
    if value in {"g711_ulaw", "pcmu", "audio/pcmu"}:
        return {"type": "audio/pcmu"}
    if value in {"g711_alaw", "pcma", "audio/pcma"}:
        return {"type": "audio/pcma"}
    if value in {"pcm16", "pcm", "audio/pcm"}:
        return {"type": "audio/pcm", "rate": _PCM_RATE_HZ}
    return None


def _ga_session(session: dict[str, Any]) -> dict[str, Any]:
    ga: dict[str, Any] = {"type": "realtime"}
    for key in ("model", "instructions", "tools", "tool_choice", "max_output_tokens", "tracing", "prompt"):
        if key in session:
            ga[key] = session[key]
    if "modalities" in session or "output_modalities" in session:
        ga["output_modalities"] = _ga_output_modalities(
            session.get("output_modalities") or session.get("modalities")
        )

    audio: dict[str, Any] = copy.deepcopy(session.get("audio") or {})
    audio_input: dict[str, Any] = audio.get("input") or {}
    audio_output: dict[str, Any] = audio.get("output") or {}

    input_format = _ga_audio_format(session.get("input_audio_format"))
    if input_format:
        audio_input["format"] = input_format
    if "turn_detection" in session:
        audio_input["turn_detection"] = session["turn_detection"]
    if "input_audio_transcription" in session:
        audio_input["transcription"] = session["input_audio_transcription"]
    if "input_audio_noise_reduction" in session:
        audio_input["noise_reduction"] = session["input_audio_noise_reduction"]

    output_format = _ga_audio_format(session.get("output_audio_format"))
    if output_format:
        audio_output["format"] = output_format
    if "voice" in session:
        audio_output["voice"] = session["voice"]

    if audio_input:
        audio["input"] = audio_input
    if audio_output:
        audio["output"] = audio_output
    if audio:
        ga["audio"] = audio
    # Beta-only knobs (e.g. "temperature") are intentionally dropped: GA rejects
    # unknown session parameters.
    return ga


def _ga_response(response: dict[str, Any]) -> dict[str, Any]:
    ga = {
        key: value
        for key, value in response.items()
        if key not in {"modalities", "temperature", "voice", "output_audio_format"}
    }
    if "modalities" in response or "output_modalities" in response:
        ga["output_modalities"] = _ga_output_modalities(
            response.get("output_modalities") or response.get("modalities")
        )
    return ga


def to_ga_client_event(payload: dict[str, Any]) -> dict[str, Any]:
    """Return a GA-shaped copy of a beta-shaped client event (others pass through)."""
    event_type = payload.get("type")
    if event_type == "session.update" and isinstance(payload.get("session"), dict):
        converted = dict(payload)
        converted["session"] = _ga_session(payload["session"])
        return converted
    if event_type == "response.create" and isinstance(payload.get("response"), dict):
        converted = dict(payload)
        converted["response"] = _ga_response(payload["response"])
        return converted
    return payload
