from __future__ import annotations

import audioop  # type: ignore[import]
import re
from dataclasses import dataclass
from typing import AsyncIterator, Optional, Tuple

import httpx

from app.config import Settings, get_settings
from app.logger import get_logger

logger = get_logger(__name__)

TWILIO_SAMPLE_RATE = 8000
PCM_SAMPLE_WIDTH = 2  # bytes (16-bit)


class ElevenLabsTTSConfigError(RuntimeError):
    pass


@dataclass
class ElevenLabsAudioFormat:
    encoding: str
    sample_rate: int


def _extract_sample_rate(format_value: str, default_rate: int) -> int:
    match = re.search(r"(\d{4,6})", format_value)
    if match:
        try:
            return int(match.group(1))
        except ValueError:
            return default_rate
    return default_rate


def parse_output_format(format_value: str) -> ElevenLabsAudioFormat:
    normalized = (format_value or "").lower()
    if "ulaw" in normalized or "mulaw" in normalized or "mu-law" in normalized:
        rate = _extract_sample_rate(normalized, TWILIO_SAMPLE_RATE)
        if rate != TWILIO_SAMPLE_RATE:
            raise ElevenLabsTTSConfigError(
                f"Unsupported ulaw sample rate {rate}; expected {TWILIO_SAMPLE_RATE}."
            )
        return ElevenLabsAudioFormat(encoding="ulaw", sample_rate=rate)

    if "pcm" in normalized:
        rate = _extract_sample_rate(normalized, 16000)
        return ElevenLabsAudioFormat(encoding="pcm", sample_rate=rate)

    raise ElevenLabsTTSConfigError(
        "Unsupported ElevenLabs output format. Use ulaw_8000 or pcm_<rate>."
    )


class ElevenLabsAudioConverter:
    def __init__(self, output_format: str) -> None:
        self.output_format = output_format
        self.audio_format = parse_output_format(output_format)
        self._resample_state: Optional[bytes] = None
        self._pcm_carry = b""

    def convert_to_ulaw(self, chunk: bytes) -> bytes:
        if not chunk:
            return b""

        if self.audio_format.encoding == "ulaw":
            return chunk

        if self.audio_format.encoding != "pcm":
            raise ElevenLabsTTSConfigError("Unsupported ElevenLabs output encoding.")

        data = self._pcm_carry + chunk
        if len(data) % PCM_SAMPLE_WIDTH != 0:
            self._pcm_carry = data[-1:]
            data = data[:-1]
        else:
            self._pcm_carry = b""

        if not data:
            return b""

        try:
            pcm16_8k, self._resample_state = audioop.ratecv(
                data,
                PCM_SAMPLE_WIDTH,
                1,
                self.audio_format.sample_rate,
                TWILIO_SAMPLE_RATE,
                self._resample_state,
            )
            return audioop.lin2ulaw(pcm16_8k, PCM_SAMPLE_WIDTH)
        except audioop.error as exc:
            raise ElevenLabsTTSConfigError("Failed to resample ElevenLabs PCM audio.") from exc


class ElevenLabsTTS:
    def __init__(
        self,
        api_key: str,
        voice_id: str,
        model_id: Optional[str],
        output_format: str,
        base_url: str = "https://api.elevenlabs.io/v1",
    ) -> None:
        if not api_key or not voice_id:
            raise ElevenLabsTTSConfigError("Missing ElevenLabs API key or voice ID.")
        self.api_key = api_key
        self.voice_id = voice_id
        self.model_id = model_id
        self.output_format = output_format
        self.base_url = base_url.rstrip("/")

    @classmethod
    def from_settings(cls, settings: Settings | None = None) -> "ElevenLabsTTS":
        resolved = settings or get_settings()
        return cls(
            api_key=resolved.ELEVENLABS_API_KEY or "",
            voice_id=resolved.ELEVENLABS_VOICE_ID or "",
            model_id=resolved.ELEVENLABS_MODEL_ID,
            output_format=resolved.ELEVENLABS_OUTPUT_FORMAT,
        )

    async def stream(self, text: str) -> AsyncIterator[bytes]:
        if not text:
            return
        url = f"{self.base_url}/text-to-speech/{self.voice_id}/stream"
        headers = {
            "xi-api-key": self.api_key,
            "accept": "audio/*",
            "content-type": "application/json",
        }
        params = {}
        if self.output_format:
            params["output_format"] = self.output_format
        payload = {
            "text": text,
        }
        if self.model_id:
            payload["model_id"] = self.model_id

        timeout = httpx.Timeout(20.0, connect=10.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream("POST", url, headers=headers, params=params, json=payload) as response:
                response.raise_for_status()
                async for chunk in response.aiter_bytes():
                    if chunk:
                        yield chunk
