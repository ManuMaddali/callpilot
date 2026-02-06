from app.models import PhoneCall
from app.services.call_repository import _apply_call_state_columns


def test_apply_call_state_columns_mirrors_values() -> None:
    call = PhoneCall(
        business_id=1,
        phone_agent_config_id=1,
        direction="inbound",
        status="pending",
    )
    state = {
        "caller_name": "Sam Lee",
        "callback_number": "+15551234567",
        "service_address": {
            "street": "123 Main St",
            "unit": "Apt 4",
            "city": "Austin",
            "state": "TX",
            "zip": "78701",
        },
        "issue_summary": "Burst pipe",
        "urgency": "urgent",
        "dispatch_ready": True,
        "missing_fields": [],
        "tool_events": [{"name": "capture_lead"}],
        "last_confirmed_summary": "Burst pipe at 123 Main St",
        "transcript_ref": "logs/phone_calls/123.jsonl",
    }

    _apply_call_state_columns(call, state)

    assert call.caller_name == "Sam Lee"
    assert call.callback_number == "+15551234567"
    assert call.service_address_line1 == "123 Main St"
    assert call.service_address_unit == "Apt 4"
    assert call.service_address_city == "Austin"
    assert call.service_address_state == "TX"
    assert call.service_address_postal_code == "78701"
    assert call.issue_summary == "Burst pipe"
    assert call.urgency == "same_day"
    assert call.dispatch_ready is True
    assert call.missing_fields == []
    assert call.tool_events == [{"name": "capture_lead"}]
    assert call.last_confirmed_summary == "Burst pipe at 123 Main St"
    assert call.transcript_ref == "logs/phone_calls/123.jsonl"
