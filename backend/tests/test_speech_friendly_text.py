from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.elevenlabs_tts import speech_friendly_text  # noqa: E402


def test_phone_numbers_are_read_in_three_groups() -> None:
    for raw in ("123-456-7890", "(123) 456-7890", "+11234567890", "123.456.7890"):
        assert speech_friendly_text(f"call {raw} now") == (
            "call one two three, four five six, seven eight nine zero now"
        )


def test_address_readback_expands_state_suffix_and_zip() -> None:
    assert speech_friendly_text("at 12 Peachtree St, Atlanta, GA 30303.") == (
        "at 12 Peachtree Street, Atlanta, Georgia three zero three zero three."
    )


def test_ordinary_text_and_street_numbers_are_unchanged() -> None:
    for text in ("I am at the store", "St. Louis is nice", "500 gallons", "Unit 4"):
        assert speech_friendly_text(text) == text
