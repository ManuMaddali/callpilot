from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services import elevenlabs_tts as tts_module  # noqa: E402
from app.services.elevenlabs_tts import ElevenLabsTTS  # noqa: E402


def _client_with(handler):
    real = httpx.AsyncClient

    def factory(*args, **kwargs):
        kwargs["transport"] = httpx.MockTransport(handler)
        return real(*args, **kwargs)

    return factory


def _run(monkeypatch, speed, settings_status=200):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "GET":
            seen["settings_calls"] = seen.get("settings_calls", 0) + 1
            if settings_status != 200:
                return httpx.Response(settings_status)
            return httpx.Response(200, json={"stability": 0.4, "similarity_boost": 0.8, "speed": 1.0})
        import json

        seen["payload"] = json.loads(request.content)
        return httpx.Response(200, content=b"audio")

    monkeypatch.setattr(tts_module.httpx, "AsyncClient", _client_with(handler))
    tts = ElevenLabsTTS(api_key="k", voice_id="v", model_id="eleven_flash_v2_5", output_format="ulaw_8000")

    async def go():
        return [chunk async for chunk in tts.stream("Hi, thanks for calling.", speed=speed)]

    chunks = asyncio.run(go())
    return seen, chunks


def test_greeting_speed_keeps_saved_voice_settings(monkeypatch) -> None:
    seen, chunks = _run(monkeypatch, 0.9)
    assert chunks == [b"audio"]
    assert seen["payload"]["voice_settings"] == {"stability": 0.4, "similarity_boost": 0.8, "speed": 0.9}


def test_normal_speech_sends_no_voice_settings(monkeypatch) -> None:
    seen, _ = _run(monkeypatch, None)
    assert "voice_settings" not in seen["payload"]
    assert "settings_calls" not in seen


def test_settings_lookup_failure_leaves_voice_untouched(monkeypatch) -> None:
    seen, chunks = _run(monkeypatch, 0.9, settings_status=500)
    assert chunks == [b"audio"]
    assert "voice_settings" not in seen["payload"]
