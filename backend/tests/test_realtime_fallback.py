import asyncio

from app.services.openai_realtime_phone import PhoneRealtimeBridge


class DummyWS:
    pass


def test_plumber_turn_fallback_on_exception() -> None:
    bridge = PhoneRealtimeBridge(call_id="00000000-0000-0000-0000-000000000000")
    bridge._call_graph_enabled = True

    captured = {}

    async def fake_send_agent_text(_ws, text: str) -> None:
        captured["text"] = text

    async def fake_handle(_ws, _text: str, _turn: int) -> None:
        raise RuntimeError("boom")

    bridge._send_agent_text = fake_send_agent_text  # type: ignore[assignment]
    bridge._handle_plumber_turn = fake_handle  # type: ignore[assignment]

    asyncio.run(bridge._handle_plumber_turn_safe(DummyWS(), "hello", 1))

    assert "service address" in captured["text"].lower()
