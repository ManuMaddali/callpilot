from __future__ import annotations

import base64
import hashlib
import hmac
import os
from datetime import datetime, timezone
from pathlib import Path
import sys
import types
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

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

from app.config import get_settings
from app.db import Base, engine, SessionLocal
from app.dependencies import get_db as dependencies_get_db
from app.main_plumber import create_plumber_app
from app.models import AuthInvite, Business, BusinessProfile, Membership, PhoneAgentConfig, PhoneCall, User
from app.routers import phone_realtime_ws, phone_twilio
from app.services.phone_realtime_auth import create_realtime_ws_token

from smoke_helpers import auth_headers, call_json, create_auth_invite, plumber_onboarding_payload


_PREPARED = False


def _configure_env(monkeypatch, *, validate_twilio_signatures: bool = False, enable_rate_limiting: bool = False) -> None:
    monkeypatch.setenv("ENV", "local")
    monkeypatch.setenv("USE_SQLITE_FOR_LOCAL", "true")
    monkeypatch.setenv("SQLITE_PATH", ":memory:")
    monkeypatch.setenv("PLUMBER_ALLOWLIST_ENABLED", "true")
    monkeypatch.setenv("ENABLE_RATE_LIMITING", "true" if enable_rate_limiting else "false")
    monkeypatch.setenv("TWILIO_VALIDATE_SIGNATURES", "true" if validate_twilio_signatures else "false")
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "test-token")
    monkeypatch.setenv("TWILIO_PUBLIC_BASE_URL", "http://testserver")
    monkeypatch.setenv("BACKEND_PUBLIC_URL", "http://testserver")
    monkeypatch.setenv("SECRET_KEY", "test-secret")
    get_settings.cache_clear()


def _prepare_db() -> None:
    global _PREPARED
    if _PREPARED:
        return
    Base.metadata.create_all(
        bind=engine,
        tables=[
            User.__table__,
            Business.__table__,
            Membership.__table__,
            AuthInvite.__table__,
            PhoneAgentConfig.__table__,
            BusinessProfile.__table__,
        ],
        checkfirst=True,
    )
    _PREPARED = True


def _client_for_session(db_session) -> TestClient:
    app = create_plumber_app()

    def override_get_db():
        yield db_session

    app.dependency_overrides[dependencies_get_db] = override_get_db
    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    return TestClient(app)


def _bootstrap_invited_owner(client: TestClient, db_session, *, email: str = "owner.smoke@example.com"):
    local, domain = email.split("@", 1)
    unique_email = f"{local}+{uuid4().hex[:8]}@{domain}"
    business = Business(name="Smoke Plumber", category="plumber")
    db_session.add(business)
    db_session.commit()
    db_session.refresh(business)
    raw_token, _invite = create_auth_invite(db_session, email=unique_email, business_id=business.id)

    accept_resp, accept_body = call_json(
        client,
        "POST",
        "/api/v1/auth/invite/accept",
        json={"token": raw_token, "password": "verystrongpassword", "name": "Smoke Owner"},
    )
    assert accept_resp.status_code == 200
    assert isinstance(accept_body, dict)
    return business, accept_body["access_token"], unique_email


def _compute_twilio_signature(url: str, params: dict[str, str], auth_token: str) -> str:
    message = url + "".join(f"{key}{params[key]}" for key in sorted(params))
    digest = hmac.new(auth_token.encode("utf-8"), message.encode("utf-8"), hashlib.sha1).digest()
    return base64.b64encode(digest).decode("utf-8")


def test_allowlist_404_by_default(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()
    client = _client_for_session(session)
    try:
        assert client.get("/api/v1/admin").status_code == 404
        assert client.get("/api/v1/reviews").status_code == 404
        assert client.post("/api/v1/auth/signup", json={}).status_code == 404
        assert client.get("/docs").status_code == 404
        assert client.get("/openapi.json").status_code == 404
    finally:
        session.close()


def test_invite_accept_login_and_me(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()
    client = _client_for_session(session)
    try:
        _, token, invited_email = _bootstrap_invited_owner(client, session, email="owner.authflow@example.com")
        me_resp, me_body = call_json(client, "GET", "/api/v1/me", headers=auth_headers(token))
        assert me_resp.status_code == 200
        assert me_body["user"]["email"] == invited_email
        assert me_body["business"]["id"] > 0

        login_resp, login_body = call_json(
            client,
            "POST",
            "/api/v1/auth/login",
            json={"email": invited_email, "password": "verystrongpassword"},
        )
        assert login_resp.status_code == 200
        assert "access_token" in login_body
    finally:
        session.close()


def test_onboarding_success_and_status(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()
    client = _client_for_session(session)
    try:
        _, token, _ = _bootstrap_invited_owner(client, session, email="owner.onboarding@example.com")
        onboard_resp, onboard_body = call_json(
            client,
            "PUT",
            "/api/v1/plumbers/onboarding",
            json=plumber_onboarding_payload(),
            headers=auth_headers(token),
        )
        assert onboard_resp.status_code == 200
        assert onboard_body["ok"] is True
        assert onboard_body["business_id"] > 0

        status_resp, status_body = call_json(
            client,
            "GET",
            "/api/v1/onboarding/status",
            headers=auth_headers(token),
        )
        assert status_resp.status_code == 200
        assert status_body["onboarding_complete"] is True
    finally:
        session.close()


def test_activation_endpoint_rules_and_fields(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()
    client = _client_for_session(session)
    try:
        _, token, _ = _bootstrap_invited_owner(client, session, email="owner.activation@example.com")
        call_json(
            client,
            "PUT",
            "/api/v1/plumbers/onboarding",
            json=plumber_onboarding_payload(),
            headers=auth_headers(token),
        )

        paused_resp, paused_body = call_json(
            client,
            "PATCH",
            "/api/v1/phone/agent/activation",
            json={"activation_status": "paused", "test_allowlist": []},
            headers=auth_headers(token),
        )
        assert paused_resp.status_code == 200
        assert paused_body["activation_status"] == "paused"
        assert paused_body["test_allowlist"] == []

        test_empty_resp, test_empty_body = call_json(
            client,
            "PATCH",
            "/api/v1/phone/agent/activation",
            json={"activation_status": "test", "test_allowlist": []},
            headers=auth_headers(token),
        )
        assert test_empty_resp.status_code == 200
        assert test_empty_body["activation_status"] == "test"
        assert test_empty_body["test_allowlist"] == []

        test_resp, test_body = call_json(
            client,
            "PATCH",
            "/api/v1/phone/agent/activation",
            json={"activation_status": "test", "test_allowlist": ["+15550002222"]},
            headers=auth_headers(token),
        )
        assert test_resp.status_code == 200
        assert test_body["activation_status"] == "test"
        assert test_body["test_allowlist"] == ["+15550002222"]

        active_resp, active_body = call_json(
            client,
            "PATCH",
            "/api/v1/phone/agent/activation",
            json={"activation_status": "active"},
            headers=auth_headers(token),
        )
        assert active_resp.status_code == 200
        assert active_body["activation_status"] == "active"
        assert "test_allowlist" in active_body
        assert "forward_to_number" in active_body
    finally:
        session.close()


def test_twilio_inbound_activation_gating(monkeypatch) -> None:
    _configure_env(monkeypatch)

    business = Business(id=1, name="Twilio Biz", category="plumber")
    config = PhoneAgentConfig(
        id=2,
        business_id=business.id,
        twilio_phone_number="+15550001111",
        activation_status="paused",
        vertical_type="plumber",
        created_at=datetime.now(timezone.utc),
    )

    class FakeSession:
        def scalar(self, _stmt):
            return None

        def add(self, _obj):
            return None

        def commit(self):
            return None

        def refresh(self, _obj):
            return None

    fake_db = FakeSession()
    app = create_plumber_app()

    def override_get_db():
        yield fake_db

    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = TestClient(app)

    blocked = client.post(
        "/api/phone/twilio/inbound",
        data={"To": "+15550001111", "From": "+15550002222", "CallSid": "CA-SMOKE-BLOCKED"},
    )
    assert blocked.status_code == 200
    assert "<Stream" not in blocked.text

    config.activation_status = "active"
    allowed = client.post(
        "/api/phone/twilio/inbound",
        data={"To": "+15550001111", "From": "+15550002222", "CallSid": "CA-SMOKE-ALLOWED"},
    )
    assert allowed.status_code == 200
    assert "<Stream" in allowed.text


def test_twilio_inbound_rejects_invalid_signature_when_enabled(monkeypatch) -> None:
    _configure_env(monkeypatch, validate_twilio_signatures=True)

    business = Business(id=1, name="Twilio Sig Biz", category="plumber")
    config = PhoneAgentConfig(
        id=2,
        business_id=business.id,
        twilio_phone_number="+15550001111",
        activation_status="paused",
        vertical_type="plumber",
        created_at=datetime.now(timezone.utc),
    )

    class FakeSession:
        def scalar(self, _stmt):
            return None

        def add(self, _obj):
            return None

        def commit(self):
            return None

        def refresh(self, _obj):
            return None

    fake_db = FakeSession()
    app = create_plumber_app()

    def override_get_db():
        yield fake_db

    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = TestClient(app)
    params = {"To": "+15550001111", "From": "+15550002222", "CallSid": "CA-SMOKE-BAD-SIG"}
    response = client.post(
        "/api/phone/twilio/inbound",
        data=params,
        headers={"X-Twilio-Signature": "bad"},
    )
    # Rejected calls get graceful TwiML (so callers don't hear Twilio's
    # "application error"), but must never be connected to the AI stream.
    assert response.status_code == 200
    assert "<Stream" not in response.text
    assert "unable to take your call" in response.text


def test_twilio_inbound_accepts_valid_signature_when_enabled(monkeypatch) -> None:
    _configure_env(monkeypatch, validate_twilio_signatures=True)

    business = Business(id=1, name="Twilio Sig Biz", category="plumber")
    config = PhoneAgentConfig(
        id=2,
        business_id=business.id,
        twilio_phone_number="+15550001111",
        activation_status="paused",
        vertical_type="plumber",
        created_at=datetime.now(timezone.utc),
    )

    class FakeSession:
        def scalar(self, _stmt):
            return None

        def add(self, _obj):
            return None

        def commit(self):
            return None

        def refresh(self, _obj):
            return None

    fake_db = FakeSession()
    app = create_plumber_app()

    def override_get_db():
        yield fake_db

    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = TestClient(app)
    params = {"To": "+15550001111", "From": "+15550002222", "CallSid": "CA-SMOKE-GOOD-SIG"}
    signature = _compute_twilio_signature("http://testserver/api/phone/twilio/inbound", params, "test-token")
    response = client.post(
        "/api/phone/twilio/inbound",
        data=params,
        headers={"X-Twilio-Signature": signature},
    )
    assert response.status_code == 200
    assert "<Stream" not in response.text


def test_twilio_webhooks_require_signature_when_enabled(monkeypatch) -> None:
    _configure_env(monkeypatch, validate_twilio_signatures=True)

    class DummySession:
        def scalar(self, _stmt):
            return None

    client = _client_for_session(DummySession())

    inbound = client.post("/api/phone/twilio/inbound", data={"CallSid": "CA1", "To": "+15550001111"})
    status = client.post("/api/phone/twilio/status", data={"CallSid": "CA1", "CallStatus": "completed"})
    # Inbound answers with a graceful TwiML refusal and never opens a stream.
    assert inbound.status_code == 200
    assert "<Stream" not in inbound.text
    assert "unable to take your call" in inbound.text
    assert status.status_code == 403


def test_invite_accept_handles_naive_expiry_without_500(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()
    client = _client_for_session(session)
    try:
        business = Business(name="Invite Expiry Biz", category="plumber")
        session.add(business)
        session.commit()
        session.refresh(business)

        future_token, _ = create_auth_invite(
            session,
            email=f"future+{uuid4().hex[:8]}@example.com",
            business_id=business.id,
            expires_in_minutes=30,
        )
        future_resp, future_body = call_json(
            client,
            "POST",
            "/api/v1/auth/invite/accept",
            json={"token": future_token, "password": "verystrongpassword", "name": "Future User"},
        )
        assert future_resp.status_code == 200
        assert "access_token" in future_body

        past_token, _ = create_auth_invite(
            session,
            email=f"past+{uuid4().hex[:8]}@example.com",
            business_id=business.id,
            expires_in_minutes=-1,
        )
        past_resp, past_body = call_json(
            client,
            "POST",
            "/api/v1/auth/invite/accept",
            json={"token": past_token, "password": "verystrongpassword", "name": "Past User"},
        )
        assert past_resp.status_code == 400
        assert past_body.get("detail") == "Invalid invite link."
    finally:
        session.close()


def test_twilio_status_unauthorized_call_is_ignored(monkeypatch) -> None:
    _configure_env(monkeypatch)
    call = PhoneCall(id=uuid4(), business_id=1, phone_agent_config_id=1, status="in_progress")
    call.provider_call_id = "CA-UNAUTH-1"
    call.metadata_json = {"authorized": False}

    class FakeSession:
        def __init__(self) -> None:
            self.commit_count = 0

        def scalar(self, _stmt):
            return call

        def add(self, _obj):
            return None

        def commit(self):
            self.commit_count += 1

        def refresh(self, _obj):
            return None

    fake_db = FakeSession()
    client = _client_for_session(fake_db)
    response = client.post("/api/phone/twilio/status", data={"CallSid": "CA-UNAUTH-1", "CallStatus": "completed"})
    assert response.status_code == 200
    assert call.status == "in_progress"
    assert fake_db.commit_count == 0


def test_ws_gate_order_and_activation_block(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()
    client = _client_for_session(session)
    try:
        call_id = uuid4()
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}"):
                pass

        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}?token=bad-token"):
                pass
    finally:
        session.close()

    _configure_env(monkeypatch, enable_rate_limiting=True)
    app = create_plumber_app()

    class FakeLimiter:
        async def hit(self, *_args, **_kwargs):
            return False

    def fake_get_db():
        yield None

    def fake_get_rate_limiter(_app, _settings):
        return FakeLimiter()

    def fail_verify(*_args, **_kwargs):
        raise AssertionError("token verification should not run when rate limiter denies")

    app.dependency_overrides[dependencies_get_db] = fake_get_db
    with monkeypatch.context() as ws_patch:
        ws_patch.setattr("app.routers.phone_realtime_ws.get_rate_limiter", fake_get_rate_limiter)
        ws_patch.setattr("app.routers.phone_realtime_ws.verify_realtime_ws_token", fail_verify)
        rate_limit_client = TestClient(app)
        with pytest.raises(WebSocketDisconnect):
            with rate_limit_client.websocket_connect(f"/api/phone/realtime/ws/{uuid4()}?token=bad-token"):
                pass

    _configure_env(monkeypatch)
    blocked_call_id = uuid4()
    business = Business(id=1, name="WS Biz", category="plumber")
    config = PhoneAgentConfig(
        id=2,
        business_id=business.id,
        activation_status="paused",
        vertical_type="plumber",
        created_at=datetime.now(timezone.utc),
    )
    call = PhoneCall(id=blocked_call_id, business_id=business.id, phone_agent_config_id=config.id)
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

    class FakeWsSession:
        def get(self, model, key):
            if model is PhoneCall and key == blocked_call_id:
                return call
            if model is Business and key == business.id:
                return business
            if model is PhoneAgentConfig and key == config.id:
                return config
            return None

        def query(self, _model):
            return FakeQuery()

    def ws_override_get_db():
        yield FakeWsSession()

    ws_app = create_plumber_app()
    ws_app.dependency_overrides[dependencies_get_db] = ws_override_get_db
    ws_client = TestClient(ws_app)
    token = create_realtime_ws_token(str(blocked_call_id))
    with pytest.raises(WebSocketDisconnect):
        with ws_client.websocket_connect(f"/api/phone/realtime/ws/{blocked_call_id}?token={token}"):
            pass
