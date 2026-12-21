from __future__ import annotations

import audioop  # type: ignore[import]
import re
from dataclasses import dataclass
from typing import AsyncIterator, Optional

import httpx

from app.config import Settings, get_settings
from app.logger import get_logger

logger = get_logger(__name__)

TWILIO_SAMPLE_RATE = 8000
PCM_SAMPLE_WIDTH = 2  # bytes (16-bit)


_DIGIT_WORDS = {
    "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four",
    "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine",
}
# US phone numbers: +1 (555) 123-4567, 555.123.4567, 5551234567, ...
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?!\d)")
# Standalone 5-digit numbers (ZIP codes), optionally ZIP+4.
_ZIP_RE = re.compile(r"(?<![\d-])(\d{5})(?:-(\d{4}))?(?![\d-])")


_US_STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California",
    "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "DC": "D.C.", "FL": "Florida",
    "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois", "IN": "Indiana",
    "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine",
    "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota",
    "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada",
    "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
    "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma",
    "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina",
    "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont",
    "VA": "Virginia", "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
}
# Two-letter state code right before a ZIP code: "Lilburn, GA 30047".
_STATE_BEFORE_ZIP_RE = re.compile(r"\b([A-Z]{2})(?=,?\s+\d{5}\b)")
_STREET_SUFFIXES = {
    "St": "Street", "Rd": "Road", "Ave": "Avenue", "Ln": "Lane", "Dr": "Drive",
    "Blvd": "Boulevard", "Ct": "Court", "Pkwy": "Parkway", "Hwy": "Highway", "Cir": "Circle",
}
# Suffix after a street name and before a comma or the end: "12 Peachtree St, Atlanta".
_STREET_SUFFIX_RE = re.compile(r"(?<=[A-Za-z] )(" + "|".join(_STREET_SUFFIXES) + r")\.?(?=,|$|\s*$)")


def _spell_digits(digits: str) -> str:
    return " ".join(_DIGIT_WORDS[d] for d in digits)


_ASAP_PHRASE_PATTERN = re.compile(
    r"\b(?:we'?ll |we will |i'?ll |i will )?(?:treat|mark|handle|flag|log) (?:this|it) as (?:an? )?(?:ASAP|A\.S\.A\.P\.)",
    re.IGNORECASE,
)
_ASAP_PATTERN = re.compile(r"\bA\.S\.A\.P\.|\bASAP\b", re.IGNORECASE)


def _replace_asap(match: re.Match[str]) -> str:
    return "as soon as possible"


def speech_friendly_text(text: str) -> str:
    """Rewrite numbers so TTS reads them clearly and at a natural pace.

    Fast TTS models rush or garble long digit strings ("one two three four...").
    Phone numbers become three spoken groups separated by pauses, and ZIP codes
    are read digit by digit. Street numbers and other short numbers are left alone.
    """
    if not text:
        return text
    # Never say "ASAP" on a call, whatever the model generated.
    text = _ASAP_PHRASE_PATTERN.sub("we'll get someone out as soon as possible", text)
    text = _ASAP_PATTERN.sub(_replace_asap, text)

    def _phone(match: re.Match[str]) -> str:
        area, prefix, line = match.groups()
        return f"{_spell_digits(area)}, {_spell_digits(prefix)}, {_spell_digits(line)}"

    def _zip(match: re.Match[str]) -> str:
        spoken = _spell_digits(match.group(1))
        if match.group(2):
            spoken += ", " + _spell_digits(match.group(2))
        return spoken

    text = _PHONE_RE.sub(_phone, text)
    text = _STATE_BEFORE_ZIP_RE.sub(lambda m: _US_STATES.get(m.group(1), m.group(1)), text)
    text = _STREET_SUFFIX_RE.sub(lambda m: _STREET_SUFFIXES[m.group(1)], text)
    return _ZIP_RE.sub(_zip, text)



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
        self._stored_voice_settings: Optional[dict] = None

    @classmethod
    def from_settings(cls, settings: Settings | None = None) -> "ElevenLabsTTS":
        resolved = settings or get_settings()
        return cls(
            api_key=resolved.ELEVENLABS_API_KEY or "",
            voice_id=resolved.ELEVENLABS_VOICE_ID or "",
            model_id=resolved.ELEVENLABS_MODEL_ID,
            output_format=resolved.ELEVENLABS_OUTPUT_FORMAT,
        )

    async def _voice_settings_with_speed(self, speed: float) -> Optional[dict]:
        """The voice's saved settings with a different speed.

        voice_settings on a request replaces the saved settings, so sending only
        speed could change how the voice sounds. Fetch the saved ones once and
        override just the speed; if that fails, leave the voice untouched.
        """
        if self._stored_voice_settings is None:
            try:
                async with httpx.AsyncClient(timeout=httpx.Timeout(5.0)) as client:
                    response = await client.get(
                        f"{self.base_url}/voices/{self.voice_id}/settings",
                        headers={"xi-api-key": self.api_key},
                    )
                    response.raise_for_status()
                    data = response.json()
                    self._stored_voice_settings = data if isinstance(data, dict) else {}
            except Exception:
                return None
        settings = dict(self._stored_voice_settings or {})
        settings["speed"] = max(0.7, min(1.2, float(speed)))
        return settings

    async def stream(self, text: str, *, speed: Optional[float] = None) -> AsyncIterator[bytes]:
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
            "text": speech_friendly_text(text),
        }
        if self.model_id:
            payload["model_id"] = self.model_id
        if speed is not None and abs(float(speed) - 1.0) > 1e-6:
            voice_settings = await self._voice_settings_with_speed(speed)
            if voice_settings:
                payload["voice_settings"] = voice_settings

        timeout = httpx.Timeout(20.0, connect=10.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream("POST", url, headers=headers, params=params, json=payload) as response:
                response.raise_for_status()
                async for chunk in response.aiter_bytes():
                    if chunk:
                        yield chunk
