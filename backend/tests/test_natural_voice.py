"""The agent should sound like a receptionist, not a ticketing system."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.call_graph import PlumberCallGraph  # noqa: E402
from app.services.call_state import CallState, ServiceAddress  # noqa: E402
from app.services.elevenlabs_tts import speech_friendly_text  # noqa: E402
from app.services.openai_realtime_phone import VOICE_RULES  # noqa: E402


@pytest.mark.parametrize(
    "text",
    [
        "Since it's flooding, we'll treat this as ASAP.",
        "I'll mark it as ASAP, but we're closed.",
        "Need it asap!",
        "A.S.A.P. please",
    ],
)
def test_asap_is_never_spoken(text: str) -> None:
    spoken = speech_friendly_text(text)
    assert "asap" not in spoken.lower().replace(".", "")
    assert "as soon as possible" in spoken


def test_asap_filter_leaves_other_words_alone() -> None:
    assert speech_friendly_text("WASAPI driver") == "WASAPI driver"


def test_voice_rules_ban_robotic_phrases() -> None:
    lowered = VOICE_RULES.lower()
    for banned in ("asap", "queued", "service request", "finalize", "contact number", "treat this as"):
        assert banned in lowered


def test_readback_is_one_natural_sentence_without_asap() -> None:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(
        issue_summary="Burst kitchen pipe",
        callback_number="+14045550182",
        availability_window="As soon as possible",
        service_address=ServiceAddress(street="123 Main St", city="Atlanta", state="GA", zip="30309"),
    )
    text = graph._spoken_confirmation(state)
    assert "Burst kitchen pipe, at 123 Main St" in text
    assert "preferred time" not in text.lower()
    assert "as soon as possible" not in text.lower()
    assert text.endswith("Did I get that right?")


def test_readback_turns_my_into_your() -> None:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(
        issue_summary="My kitchen faucet is dripping",
        service_address=ServiceAddress(street="123 Main St", city="Denver", state="CO", zip="80202"),
    )
    assert graph._spoken_confirmation(state).startswith(
        "Okay, let me make sure I have this right. Your kitchen faucet is dripping, at 123 Main St"
    )
