from app.services.call_graph import plumber_graph
from app.services.call_graph.plumber_graph import PlumberCallGraph
from app.services.call_state.schema import CallState, ServiceAddress


def test_emergency_call_path_triggers_tools() -> None:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(
        caller_name="Alex Rivera",
        callback_number="+15551234567",
        issue_summary="burst pipe with flooding",
        urgency="emergency",
        address_confirmed=True,
        service_address=ServiceAddress(
            street="123 Main St",
            city="Austin",
            state="TX",
            zip="78701",
        ),
    )

    result = graph.step("yes", state, business_open=True, timezone="America/Chicago")
    tool_names = [action.name for action in result.tool_actions]

    assert "save_job_intake" in tool_names
    assert "create_service_request" in tool_names


def test_pricing_question_deflects_and_avoids_duplicate_capture() -> None:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(
        caller_name="Jamie Park",
        callback_number="+15551234567",
        issue_summary="clogged drain",
        urgency="routine",
        address_confirmed=True,
        service_address=ServiceAddress(
            street="55 Oak St",
            city="Denver",
            state="CO",
            zip="80202",
        ),
    )

    capture_payload = graph._build_capture_lead_payload(state)
    state.tool_events = [
        {
            "name": "capture_lead",
            "payload_hash": plumber_graph._payload_hash(capture_payload or {}),
        }
    ]

    result = graph.step("How much will this cost?", state, business_open=True, timezone="America/Denver")
    tool_names = [action.name for action in result.tool_actions]

    assert "capture_lead" not in tool_names
    assert "create_service_request" not in tool_names
    assert "can't give exact pricing" in result.agent_text.lower()


def test_address_flow_requires_postal_code() -> None:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(
        caller_name="Riley Tran",
        callback_number="+15551234567",
        issue_summary="slow drain",
        service_address=ServiceAddress(street="99 Elm St"),
    )

    result = graph.step("", state, business_open=True, timezone="America/Chicago")
    assert result.next_question
    assert "city, state, and zip" in result.next_question.lower()


def test_address_flow_requires_confirmation() -> None:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(
        caller_name="Riley Tran",
        callback_number="+15551234567",
        issue_summary="slow drain",
        service_address=ServiceAddress(
            street="99 Elm St",
            city="Chicago",
            state="IL",
            zip="60601",
        ),
    )

    result = graph.step("", state, business_open=True, timezone="America/Chicago")
    assert result.next_question
    assert "confirm" in result.next_question.lower()


def test_end_intent_detects_polite_short_goodbye() -> None:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(
        caller_name="Riley Tran",
        callback_number="+15551234567",
        issue_summary="slow drain",
        urgency="routine",
        address_confirmed=True,
        service_address=ServiceAddress(
            street="99 Elm St",
            city="Chicago",
            state="IL",
            zip="60601",
        ),
    )

    result = graph.step("Okay, thank you.", state, business_open=True, timezone="America/Chicago")
    tool_names = [action.name for action in result.tool_actions]
    assert "end_call" in tool_names
    assert "thanks for calling" in result.agent_text.lower()


def test_does_not_reask_address_when_already_captured_by_tools() -> None:
    graph = PlumberCallGraph(llm_enabled=False)
    state = CallState(
        caller_name=None,
        callback_number="+15551234567",
        issue_summary="burst pipe with flooding",
        urgency="emergency",
        address_confirmed=False,
        service_address=ServiceAddress(),
        address_freeform=None,
        mitigation_given=["shut off water"],
        after_hours_notified=True,
        tool_events=[
            {
                "name": "save_job_intake",
                "status": "success",
                "payload": {
                    "service_address": "123 Boggs Lane, Lilburn, Georgia 30047",
                    "address_line1": "123 Boggs Lane",
                    "city": "Lilburn",
                    "state": "Georgia",
                    "postal_code": "30047",
                },
            }
        ],
    )

    result = graph.step("Yes", state, business_open=False, timezone="America/New_York")
    assert result.next_question
    assert "service address" not in result.next_question.lower()
