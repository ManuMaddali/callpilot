from __future__ import annotations

from datetime import datetime, timedelta, timezone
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
from jose import jwt
from starlette.websockets import WebSocketDisconnect

from app.config import get_settings
from app.db import get_db
from app.main import create_app
from app.models import Business, PhoneAgentConfig, PhoneCall
from app.security import ALGORITHM
from app.services.phone_realtime_auth import create_realtime_ws_token


def _configure_env(monkeypatch) -> None:
    monkeypatch.setenv("SECRET_KEY", "test-secret")
    monkeypatch.setenv("PHONE_REALTIME_WS_TOKEN_TTL_SECONDS", "120")
    monkeypatch.setenv("ENV", "local")
    get_settings.cache_clear()


def _expired_token(call_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "call_id": call_id,
        "iat": int((now - timedelta(seconds=120)).timestamp()),
        "exp": int((now - timedelta(seconds=60)).timestamp()),
        "nonce": "expired",
    }
    return jwt.encode(payload, get_settings().SECRET_KEY, algorithm=ALGORITHM)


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
    def __init__(self, call: PhoneCall, business: Business, agent_config: PhoneAgentConfig) -> None:
        self._call = call
        self._business = business
        self._agent_config = agent_config

    def get(self, model, key):
        if model is PhoneCall and key == self._call.id:
            return self._call
        if model is Business and key == self._business.id:
            return self._business
        if model is PhoneAgentConfig and key == self._agent_config.id:
            return self._agent_config
        return None

    def query(self, _model):
        return FakeQuery()


def test_ws_missing_token_rejects(monkeypatch) -> None:
    _configure_env(monkeypatch)
    client = TestClient(create_app())
    call_id = uuid4()

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}"):
            pass


def test_ws_invalid_token_rejects(monkeypatch) -> None:
    _configure_env(monkeypatch)
    client = TestClient(create_app())
    call_id = uuid4()

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}?token=bad-token"):
            pass


def test_ws_expired_token_rejects(monkeypatch) -> None:
    _configure_env(monkeypatch)
    client = TestClient(create_app())
    call_id = uuid4()
    token = _expired_token(str(call_id))

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}?token={token}"):
            pass


def test_ws_call_id_mismatch_rejects(monkeypatch) -> None:
    _configure_env(monkeypatch)
    client = TestClient(create_app())
    call_id = uuid4()
    token = create_realtime_ws_token(str(uuid4()))

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}?token={token}"):
            pass


def test_ws_valid_token_allows(monkeypatch) -> None:
    _configure_env(monkeypatch)
    call_id = uuid4()
    business = Business(id=1, name="Test Biz")
    agent_config = PhoneAgentConfig(id=2, business_id=business.id, vertical_type="plumber", activation_status="active")
    call = PhoneCall(id=call_id, business_id=business.id, phone_agent_config_id=agent_config.id)
    call.metadata_json = {"authorized": True}
    call.caller_phone = "+15550002222"
    fake_session = FakeSession(call, business, agent_config)

    async def fake_run(self, _websocket):
        return None

    def override_get_db():
        yield fake_session

    monkeypatch.setattr("app.routers.phone_realtime_ws.PhoneRealtimeBridge.run", fake_run)
    monkeypatch.setattr("app.routers.phone_realtime_ws.build_system_prompt_for_call", lambda **_: "test")

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    token = create_realtime_ws_token(str(call_id))
    with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}?token={token}") as websocket:
        websocket.close()


def test_ws_rate_limit_blocks_before_token(monkeypatch) -> None:
    _configure_env(monkeypatch)
    monkeypatch.setenv("ENABLE_RATE_LIMITING", "true")
    get_settings.cache_clear()
    call_id = uuid4()

    class FakeLimiter:
        async def hit(self, *_args, **_kwargs):
            return False

    def fake_get_rate_limiter(_app, _settings):
        return FakeLimiter()

    def fail_verify(*_args, **_kwargs):
        raise AssertionError("token verification should not run after rate limit failure")

    app = create_app()

    def override_get_db():
        yield None

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr("app.routers.phone_realtime_ws.get_rate_limiter", fake_get_rate_limiter)
    monkeypatch.setattr("app.routers.phone_realtime_ws.verify_realtime_ws_token", fail_verify)
    client = TestClient(app)
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}?token=bad"):
            pass
