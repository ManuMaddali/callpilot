from app.services.call_state import CallState, merge_state


def test_merge_state_handles_bool_emergency_triggers() -> None:
    base = CallState()
    merged = merge_state(base, {"emergency_triggers_detected": True})
    assert merged.emergency_triggers_detected == []
