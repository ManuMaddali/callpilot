from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import sys
import textwrap
from typing import List, Tuple

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.call_graph.plumber_graph import PlumberCallGraph
from app.services.call_state.schema import CallState


@dataclass
class Scenario:
    name: str
    turns: List[str]


def _run_scenario(scenario: Scenario) -> Tuple[List[str], CallState]:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState()
    transcript: List[str] = []

    for turn in scenario.turns:
        transcript.append(f"CALLER: {turn}")
        result = graph.step(turn, state, business_open=True, timezone="America/New_York")
        transcript.append(f"AGENT: {result.agent_text}")
        state = result.state
        end_actions = [action for action in result.tool_actions if action.name == "end_call"]
        if end_actions:
            # The realtime bridge speaks the goodbye when the graph hasn't
            # (see PhoneRealtimeBridge._handle_end_call); mirror that here.
            if not (end_actions[0].payload or {}).get("farewell_already_spoken"):
                transcript.append(
                    "AGENT: Thanks for calling. If you need anything else, call us back. Goodbye."
                )
            break

    print(f"\n--- {scenario.name} ---")
    for line in transcript:
        prefix = None
        text = line
        if line.startswith("CALLER: "):
            prefix = "CALLER"
            text = line[len("CALLER: ") :]
        elif line.startswith("AGENT: "):
            prefix = "AGENT"
            text = line[len("AGENT: ") :]
        if not prefix:
            print(line)
            continue
        wrapped = textwrap.wrap(text, width=96) or [""]
        print(f"{prefix}: {wrapped[0]}")
        indent = " " * (len(prefix) + 2)
        for part in wrapped[1:]:
            print(f"{indent}{part}")
    return transcript, state


def test_emergency_address_capture_and_confirmation() -> None:
    scenario = Scenario(
        name="emergency address capture",
        turns=[
            "My bathroom sink exploded and there's water everywhere.",
            "123 Boggs Lane, Lilburn, GA 30047",
            "Yes",
        ],
    )
    transcript, state = _run_scenario(scenario)

    assert any("When you're ready" in line for line in transcript)
    assert any("confirm" in line.lower() for line in transcript)
    assert state.service_address.city == "Lilburn"
    assert state.service_address.zip == "30047"


def test_full_intake_and_end_on_thats_it() -> None:
    scenario = Scenario(
        name="full intake with hard end",
        turns=[
            "My bathroom sink exploded and there's water everywhere.",
            "The service address is 123 Boggs Lane, Lilburn, GA 30047.",
            "Yes",
            "My number is 404-555-0182.",
            "This is Alex.",
            "That's it",
        ],
    )
    transcript, state = _run_scenario(scenario)

    assert any("Just to confirm" in line for line in transcript)
    assert any("anything else" in line.lower() for line in transcript)
    assert any("Thanks for calling" in line for line in transcript)
    assert state.callback_number == "+14045550182"


def test_bye_ends_immediately() -> None:
    scenario = Scenario(
        name="bye ends",
        turns=["Bye"],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("Thanks for calling" in line for line in transcript)


def test_pricing_deflection_keeps_intake_moving() -> None:
    scenario = Scenario(
        name="pricing deflection",
        turns=[
            "How much does a drain clean cost?",
            "The service address is 44 Pine St, Denver, CO 80202.",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("can't give exact pricing" in line.lower() for line in transcript)
    assert any(
        "what's going on" in line.lower() or "service address" in line.lower()
        for line in transcript
    )


def test_address_correction_flow() -> None:
    scenario = Scenario(
        name="address correction",
        turns=[
            "Issue: sink is leaking.",
            "The service address is 10 Oak St, Austin, TX 78701.",
            "No",
            "It is 22 Cedar Ave, Austin, TX 78702.",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("confirm" in line.lower() for line in transcript)
    assert any("correct city and zip" in line.lower() for line in transcript)
    assert any("22 cedar" in line.lower() for line in transcript)


def test_zip_only_prompts_for_street() -> None:
    scenario = Scenario(
        name="zip only",
        turns=["Issue: toilet is clogged.", "30047"],
    )
    transcript, _state = _run_scenario(scenario)

    # After a bare ZIP, the agent should ask for the street part of the address.
    assert any("street address" in line.lower() for line in transcript[-1:])


def test_scheduled_work_requires_availability() -> None:
    scenario = Scenario(
        name="scheduled work asks for availability",
        turns=[
            "Issue: I'd like a quote to install a new tankless water heater.",
            "123 Main St, Denver, CO 80202",
            "Yes",
            "My number is 555-222-3344",
            "This is Jamie",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("time window" in line.lower() or "availability" in line.lower() for line in transcript)


def test_broken_fixture_does_not_ask_for_availability() -> None:
    scenario = Scenario(
        name="dripping faucet assumes asap",
        turns=[
            "Issue: My kitchen faucet is dripping.",
            "123 Main St, Denver, CO 80202",
            "Yes",
            "My number is 555-222-3344",
            "This is Jamie",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    agent_lines = [line.lower() for line in transcript if line.startswith("AGENT")]
    assert not any("time window" in line for line in agent_lines)
    assert any("as soon as possible" in line for line in agent_lines)


def test_long_conversation_stress_case() -> None:
    scenario = Scenario(
        name="long multi-turn conversation",
        turns=[
            "Hey, I'm not sure if this is an emergency or not.",
            "My basement smells musty and there was a small leak last week.",
            "How much do you charge for inspections?",
            "The service address is 77 Lakeview Dr, Atlanta, GA 30309.",
            "Actually that's wrong.",
            "No",
            "It is 88 Lakeview Dr, Atlanta, GA 30309.",
            "Yes",
            "My number is 404-555-7788.",
            "This is Morgan.",
            "Is next Tuesday morning okay?",
            "Yes",
            "Also there might be mold near the baseboard.",
            "That's it",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert len(transcript) >= 12
    assert any("can't give exact pricing" in line.lower() for line in transcript)
    assert any("confirm" in line.lower() for line in transcript)
    assert any("Thanks for calling" in line for line in transcript)


def test_after_hours_emergency_flow() -> None:
    scenario = Scenario(
        name="after hours emergency",
        turns=[
            "It's 2am and there's water spraying from a pipe.",
            "The address is 500 River Rd, Savannah, GA 31401.",
            "Yes",
            "My number is 912-555-0101.",
            "Thanks, bye.",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("shut off the main water valve" in line.lower() for line in transcript)
    assert any("confirm" in line.lower() for line in transcript)
    assert any("Thanks for calling" in line for line in transcript)


def test_price_first_then_intake() -> None:
    scenario = Scenario(
        name="price first then intake",
        turns=[
            "What's your price to unclog a drain?",
            "It's in my kitchen.",
            "The service address is 12 Peachtree St, Atlanta, GA 30303.",
            "Yes",
            "My number is 678-555-1234.",
            "This is Priya.",
            "Tomorrow morning.",
            "Yes",
            "That's all",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("can't give exact pricing" in line.lower() for line in transcript)
    assert any("service address" in line.lower() for line in transcript)
    assert any("Thanks for calling" in line for line in transcript)


def test_third_party_caller() -> None:
    scenario = Scenario(
        name="third party caller",
        turns=[
            "Issue: my tenant's sink drains slowly.",
            "Service address is 900 Market St, San Francisco, CA 94103.",
            "Yes",
            "My number is 415-555-9988.",
            "This is Jordan.",
            "They can do Wednesday afternoon.",
            "Yes",
            "Nothing else",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("confirm" in line.lower() for line in transcript)
    assert any("time window" in line.lower() or "availability" in line.lower() for line in transcript)


def test_multiple_issues_single_call() -> None:
    scenario = Scenario(
        name="multiple issues",
        turns=[
            "We have a leak under the sink and the toilet is clogged.",
            "The address is 410 Oak Ave, Tampa, FL 33602.",
            "Yes",
            "My number is 813-555-2222.",
            "This is Chris.",
            "Friday afternoon.",
            "Yes",
            "Bye",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("confirm" in line.lower() for line in transcript)
    assert any("Thanks for calling" in line for line in transcript)


def test_conflicting_callback_number() -> None:
    scenario = Scenario(
        name="callback number updated",
        turns=[
            "Issue: water heater leaking.",
            "Service address is 33 Willow Ln, Raleigh, NC 27601.",
            "Yes",
            "My number is 919-555-1111.",
            "Actually use 919-555-2222.",
            "This is Sam.",
            "Tomorrow afternoon.",
            "Yes",
            "That's it",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("confirm" in line.lower() for line in transcript)
    assert any("Thanks for calling" in line for line in transcript)


def test_short_answers_and_uh_huhs() -> None:
    scenario = Scenario(
        name="short answers",
        turns=[
            "Issue: sink drains slowly.",
            "123 Main St, Orlando, FL 32801",
            "Yeah",
            "555-444-3333",
            "Taylor",
            "No",
            "Bye",
        ],
    )
    transcript, _state = _run_scenario(scenario)

    assert any("confirm" in line.lower() for line in transcript)
    assert any("Thanks for calling" in line for line in transcript)
