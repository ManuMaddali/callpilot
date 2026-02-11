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

from fastapi.testclient import TestClient

from app.config import get_settings
from app.db import get_db
from app.main_plumber import create_plumber_app
from app.routers import phone_twilio
from app.models import Business, PhoneAgentConfig, PhoneCall
from app.services.phone_realtime_auth import create_realtime_ws_token


def _configure_allowlist_env(monkeypatch) -> None:
    monkeypatch.setenv("PLUMBER_ALLOWLIST_ENABLED", "true")
    monkeypatch.setenv("TWILIO_VALIDATE_SIGNATURES", "false")
    get_settings.cache_clear()


def test_allowlist_blocks_admin(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
    client = TestClient(create_plumber_app())
    response = client.get("/api/v1/admin/businesses")
    assert response.status_code == 404


def test_allowlist_blocks_random(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
    client = TestClient(create_plumber_app())
    response = client.get("/api/v1/reviews")
    assert response.status_code == 404


def test_allowlist_blocks_phone_analytics(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
    client = TestClient(create_plumber_app())
    response = client.get("/api/v1/phone/analytics/overview")
    assert response.status_code == 404


def test_allowlist_blocks_signup_allows_invite_accept(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
    client = TestClient(create_plumber_app())
    signup = client.post(
        "/api/v1/auth/signup",
        json={
            "email": "owner@example.com",
            "password": "strongpassword",
            "business_name": "Plumber Co",
            "business_category": "plumber",
        },
    )
    assert signup.status_code == 404

    invite_accept = client.post(
        "/api/v1/auth/invite/accept",
        json={"token": "nope", "password": "strongpassword"},
    )
    assert invite_accept.status_code != 404


def test_onboarding_method_is_put_only(monkeypatch) -> None:
    """Allowlist is path-based; enforce PUT only for onboarding (POST must be rejected)."""
    _configure_allowlist_env(monkeypatch)
    client = TestClient(create_plumber_app())
    # PUT without auth: expect 401 (reaches auth check)
    put_resp = client.put(
        "/api/v1/plumbers/onboarding",
        json={
            "business_name": "Test",
            "business_phone": "+15551234567",
            "service_zip": "94110",
            "after_hours": True,
            "preferred_contact": "sms",
        },
    )
    assert put_resp.status_code == 401
    # POST must be rejected (405 Method Not Allowed or 404)
    post_resp = client.post(
        "/api/v1/plumbers/onboarding",
        json={
            "business_name": "Test",
            "business_phone": "+15551234567",
            "service_zip": "94110",
            "after_hours": True,
            "preferred_contact": "sms",
        },
    )
    assert post_resp.status_code in (404, 405)


def test_invite_accept_method_is_post_only(monkeypatch) -> None:
    """Allowlist is path-based; enforce POST only for invite accept (GET must be rejected)."""
    _configure_allowlist_env(monkeypatch)
    client = TestClient(create_plumber_app())
    # POST reaches endpoint (200 or 4xx)
    post_resp = client.post(
        "/api/v1/auth/invite/accept",
        json={"token": "x", "password": "longenoughpassword"},
    )
    assert post_resp.status_code != 404
    # GET must be rejected (405 or 404)
    get_resp = client.get("/api/v1/auth/invite/accept")
    assert get_resp.status_code in (404, 405)


def test_allowlist_allows_activation(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
    app = create_plumber_app()

    class FakeSession:
        def scalar(self, _stmt):
            return None

    def override_get_db():
        yield FakeSession()

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    response = client.patch("/api/v1/phone/agent/activation", json={"activation_status": "paused"})
    assert response.status_code != 404


def test_allowlist_allows_twilio(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
    app = create_plumber_app()

    class FakeSession:
        def scalar(self, _stmt):
            return None

    def override_get_db():
        yield FakeSession()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    client = TestClient(app)
    response = client.post("/api/phone/twilio/status", data={"CallSid": "CA123"})
    assert response.status_code != 404


def test_allowlist_allows_ws(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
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

    app = create_plumber_app()
    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr("app.routers.phone_realtime_ws.PhoneRealtimeBridge.run", fake_run)
    monkeypatch.setattr("app.routers.phone_realtime_ws.build_system_prompt_for_call", lambda **_: "test")
    client = TestClient(app)

    token = create_realtime_ws_token(str(call_id))
    with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}?token={token}") as websocket:
        websocket.close()
