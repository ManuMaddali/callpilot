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
