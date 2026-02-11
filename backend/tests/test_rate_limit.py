from __future__ import annotations

import os
from pathlib import Path
import sys
import types
from uuid import uuid4

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("ENV", "local")
os.environ.setdefault("USE_SQLITE_FOR_LOCAL", "true")
os.environ.setdefault("SQLITE_PATH", ":memory:")

if "audioop" not in sys.modules:
    audioop_stub = types.ModuleType("audioop")

    class AudioopError(Exception):
        pass

    def _unavailable(*_args, **_kwargs):
        raise AudioopError("audioop unavailable in test environment")

    audioop_stub.error = AudioopError
    audioop_stub.ulaw2lin = _unavailable
    audioop_stub.rms = _unavailable
    audioop_stub.ratecv = _unavailable
    audioop_stub.lin2ulaw = _unavailable
    sys.modules["audioop"] = audioop_stub

import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.db import get_db
from app.main import create_app
from app.routers import phone_twilio
from app.models import Business, PhoneAgentConfig, PhoneCall
from app.services.phone_realtime_auth import create_realtime_ws_token
from app.services.redis_rate_limiter import RedisRateLimiter


class FakeRedis:
    def __init__(self) -> None:
        self.store: dict[str, int] = {}

    async def incr(self, key: str) -> int:
        self.store[key] = self.store.get(key, 0) + 1
        return self.store[key]

    async def expire(self, key: str, _seconds: int) -> bool:
        return True


def _configure_rate_limit_env(monkeypatch) -> None:
    monkeypatch.setenv("ENABLE_RATE_LIMITING", "true")
    monkeypatch.setenv("RATE_LIMIT_TWILIO_INBOUND_PER_MIN", "1")
    monkeypatch.setenv("RATE_LIMIT_TWILIO_STATUS_PER_MIN", "1")
    monkeypatch.setenv("RATE_LIMIT_TWILIO_STATUS_GLOBAL_PER_MIN", "10")
    monkeypatch.setenv("RATE_LIMIT_WS_PER_MIN", "1")
    monkeypatch.setenv("RATE_LIMIT_WS_PER_CALL_PER_MIN", "1")
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "true")
    monkeypatch.setenv("TWILIO_VALIDATE_SIGNATURES", "false")
    get_settings.cache_clear()


def _client_with_limiter(monkeypatch) -> TestClient:
    _configure_rate_limit_env(monkeypatch)
    app = create_app()
    app.state.rate_limiter = RedisRateLimiter(get_settings(), redis_client=FakeRedis())

    class FakeSession:
        def scalar(self, _stmt):
            return None

    def override_get_db():
        yield FakeSession()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    return TestClient(app)


def test_twilio_inbound_rate_limit_429(monkeypatch) -> None:
    client = _client_with_limiter(monkeypatch)
    payload = {"CallSid": "CA111", "To": "+15550001111", "From": "+15550002222"}
    response1 = client.post("/api/phone/twilio/inbound", data=payload, headers={"X-Forwarded-For": "1.2.3.4"})
    response2 = client.post("/api/phone/twilio/inbound", data=payload, headers={"X-Forwarded-For": "1.2.3.4"})
    assert response1.status_code in {200, 404}
    assert response2.status_code == 429


def test_twilio_status_call_sid_bucket(monkeypatch) -> None:
    client = _client_with_limiter(monkeypatch)
    payload_a = {"CallSid": "CA111", "CallStatus": "completed"}
    payload_b = {"CallSid": "CA222", "CallStatus": "completed"}
    response1 = client.post("/api/phone/twilio/status", data=payload_a, headers={"X-Forwarded-For": "5.6.7.8"})
    response2 = client.post("/api/phone/twilio/status", data=payload_b, headers={"X-Forwarded-For": "5.6.7.8"})
    assert response1.status_code in {200, 404}
    assert response2.status_code in {200, 404}


def test_ws_rate_limit(monkeypatch) -> None:
    _configure_rate_limit_env(monkeypatch)
    call_id = uuid4()
    business = Business(id=1, name="Test Biz")
    agent_config = PhoneAgentConfig(id=2, business_id=business.id, vertical_type="plumber", activation_status="active")
    call = PhoneCall(id=call_id, business_id=business.id, phone_agent_config_id=agent_config.id)
    call.metadata_json = {"authorized": True}
    call.caller_phone = "+15550002222"

    class FakeQuery:
        def filter(self, *args, **kwargs):
            return self

        def order_by(self, *args, **kwargs):
            return self

        def limit(self, *args, **kwargs):
            return self

        def all(self):
            return []

    class FakeSession:
        def get(self, model, key):
            if model is PhoneCall and key == call.id:
                return call
            if model is Business and key == business.id:
                return business
            if model is PhoneAgentConfig and key == agent_config.id:
                return agent_config
            return None

        def query(self, _model):
            return FakeQuery()

    async def fake_run(self, _websocket):
        return None

    def override_get_db():
        yield FakeSession()

    app = create_app()
    app.state.rate_limiter = RedisRateLimiter(get_settings(), redis_client=FakeRedis())
    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr("app.routers.phone_realtime_ws.PhoneRealtimeBridge.run", fake_run)
    monkeypatch.setattr("app.routers.phone_realtime_ws.build_system_prompt_for_call", lambda **_: "test")
    client = TestClient(app)

    token = create_realtime_ws_token(str(call_id))
    with client.websocket_connect(
        f"/api/phone/realtime/ws/{call_id}?token={token}",
        headers={"X-Forwarded-For": "9.9.9.9"},
    ) as websocket:
        websocket.close()

    with pytest.raises(Exception):
        with client.websocket_connect(
            f"/api/phone/realtime/ws/{call_id}?token={token}",
            headers={"X-Forwarded-For": "9.9.9.9"},
        ):
            pass
