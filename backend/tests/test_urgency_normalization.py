from app.services.call_state import CallState, merge_state, normalize_urgency
from app.services.verticals.plumber import PlumberProfile


def test_normalize_urgency_maps_legacy_values() -> None:
    assert normalize_urgency("urgent") == "same_day"
    assert normalize_urgency("normal") == "routine"
    assert normalize_urgency("standard") == "routine"
    assert normalize_urgency("same_day") == "same_day"


def test_sanitize_job_intake_normalizes_urgency() -> None:
    profile = PlumberProfile()
    cleaned = profile._sanitize_job_intake(
        {
            "issue": "leak",
            "urgency": "urgent",
            "callback_number": "555-555-1212",
            "address_line1": "123 Main St",
            "city": "Austin",
            "state": "TX",
            "postal_code": "78701",
        }
    )
    assert cleaned.get("urgency") == "same_day"


def test_merge_state_accepts_legacy_urgency() -> None:
    base = CallState()
    merged = merge_state(base, {"urgency": "normal"})
    assert merged.urgency == "routine"
