"""Don't ask "ASAP or a specific time?" when the problem obviously means ASAP."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.call_state import CallState, compute_missing_fields, implies_asap  # noqa: E402


@pytest.mark.parametrize(
    "issue",
    [
        "My water heater is broke",
        "Water heater broken, no hot water",
        "Kitchen sink is leaking under the cabinet",
        "Toilet is clogged and won't flush",
        "Main line is backed up",
        "Garbage disposal stopped working",
    ],
)
def test_breakdowns_assume_asap_and_skip_timing(issue: str) -> None:
    state = CallState(issue_summary=issue, urgency="routine")
    assert implies_asap(state) is True
    assert "availability_window" not in compute_missing_fields(state, "routine")


@pytest.mark.parametrize(
    "issue",
    [
        "I'd like a quote to install a tankless water heater",
        "Looking to get my water heater flushed for maintenance",
        "Want to remodel my bathroom plumbing",
    ],
)
def test_scheduled_work_still_asks_for_timing(issue: str) -> None:
    state = CallState(issue_summary=issue, urgency="routine")
    assert implies_asap(state) is False
    assert "availability_window" in compute_missing_fields(state, "routine")


def test_same_day_and_emergency_never_ask_timing() -> None:
    for urgency in ("same_day", "emergency"):
        state = CallState(issue_summary="Need a plumber", urgency=urgency)
        assert "availability_window" not in compute_missing_fields(state, urgency)


def test_graph_fills_asap_for_broken_water_heater() -> None:
    from app.services.call_graph import PlumberCallGraph

    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(issue_summary="Water heater is broke", urgency="routine")
    missing = graph.required_missing_fields(state)
    assert "availability_window" not in missing
