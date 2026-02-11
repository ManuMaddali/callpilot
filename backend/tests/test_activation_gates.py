from __future__ import annotations

import os
from pathlib import Path
import sys
import types
from datetime import datetime, timezone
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
from app.dependencies import get_current_business, get_current_user
from app.models import Business, PhoneAgentConfig, PhoneCall
from app.routers import phone_twilio
from app.routers import phone_realtime_ws
from app.services.phone_realtime_auth import create_realtime_ws_token
from app.main import create_app


class FakeSession:
    def __init__(self):
        self.calls: list[PhoneCall] = []
        self.config = None
        self.business = None

    def scalar(self, _stmt):
        return None

    def add(self, obj):
        if isinstance(obj, PhoneCall):
            self.calls.append(obj)

    def commit(self):
        return None

    def refresh(self, _obj):
        return None

    def get(self, model, key):
        if model is PhoneCall:
            for call in self.calls:
                if call.id == key:
                    return call
        if model is Business:
            return self.business
        if model is PhoneAgentConfig:
            return self.config
        return None

    def query(self, _model):
        class _Q:
            def filter(self, *args, **kwargs):
                return self

            def order_by(self, *args, **kwargs):
                return self

            def limit(self, *args, **kwargs):
                return self

            def all(self):
                return []

        return _Q()


def _configure_env(monkeypatch) -> None:
    monkeypatch.setenv("TWILIO_VALIDATE_SIGNATURES", "false")
    monkeypatch.setenv("PLUMBER_AI_KILL_SWITCH", "false")
    get_settings.cache_clear()


def _make_app(fake_db: FakeSession) -> TestClient:
    app = create_app()

    def override_get_db():
        yield fake_db

    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    return TestClient(app)


def test_paused_inbound_blocks(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    business = Business(id=1, name="Test Biz")
    config = PhoneAgentConfig(id=2, business_id=business.id, activation_status="paused")
    fake_db.business = business
    fake_db.config = config

    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = _make_app(fake_db)
    response = client.post("/api/phone/twilio/inbound", data={"CallSid": "CA1", "To": "+15550001111"})
    assert "<Stream" not in response.text


def test_test_mode_blocks_non_allowlist(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    business = Business(id=1, name="Test Biz")
    config = PhoneAgentConfig(
        id=2,
        business_id=business.id,
        activation_status="test",
        test_allowlist_json=["+15550009999"],
    )
    fake_db.business = business
    fake_db.config = config

    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = _make_app(fake_db)
    response = client.post(
        "/api/phone/twilio/inbound",
        data={"CallSid": "CA1", "To": "+15550001111", "From": "+15550002222"},
    )
    assert "<Stream" not in response.text
    assert "<Dial>" not in response.text


def test_test_mode_allows_allowlist(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    business = Business(id=1, name="Test Biz")
    config = PhoneAgentConfig(
        id=2,
        business_id=business.id,
        activation_status="test",
        test_allowlist_json=["+15550002222"],
    )
    fake_db.business = business
    fake_db.config = config

    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = _make_app(fake_db)
    response = client.post(
        "/api/phone/twilio/inbound",
        data={"CallSid": "CA1", "To": "+15550001111", "From": "+15550002222"},
    )
    assert "<Stream" in response.text


def test_active_allows(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    business = Business(id=1, name="Test Biz")
    config = PhoneAgentConfig(id=2, business_id=business.id, activation_status="active")
    fake_db.business = business
    fake_db.config = config

    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = _make_app(fake_db)
    response = client.post("/api/phone/twilio/inbound", data={"CallSid": "CA1", "To": "+15550001111"})
    assert "<Stream" in response.text


def test_inbound_marks_authorized(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    business = Business(id=1, name="Test Biz")
    config = PhoneAgentConfig(id=2, business_id=business.id, activation_status="active")
    fake_db.business = business
    fake_db.config = config

    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = _make_app(fake_db)
    response = client.post("/api/phone/twilio/inbound", data={"CallSid": "CA9", "To": "+15550001111"})
    assert response.status_code == 200
    assert fake_db.calls
    assert fake_db.calls[0].metadata_json.get("authorized") is True


def test_paused_forwarding(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    business = Business(id=1, name="Test Biz")
    config = PhoneAgentConfig(
        id=2,
        business_id=business.id,
        activation_status="paused",
        forward_to_number="+15550009999",
    )
    fake_db.business = business
    fake_db.config = config

    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = _make_app(fake_db)
    response = client.post("/api/phone/twilio/inbound", data={"CallSid": "CA1", "To": "+15550001111"})
    assert "<Dial>" in response.text
    assert "<Stream" not in response.text


def test_kill_switch_blocks(monkeypatch) -> None:
    _configure_env(monkeypatch)
    monkeypatch.setenv("PLUMBER_AI_KILL_SWITCH", "true")
    get_settings.cache_clear()
    fake_db = FakeSession()
    business = Business(id=1, name="Test Biz")
    config = PhoneAgentConfig(id=2, business_id=business.id, activation_status="active")
    fake_db.business = business
    fake_db.config = config

    monkeypatch.setattr(
        "app.routers.phone_twilio.get_business_and_agent_for_twilio_number",
        lambda _db, _to: (business, config),
    )
    client = _make_app(fake_db)
    response = client.post("/api/phone/twilio/inbound", data={"CallSid": "CA1", "To": "+15550001111"})
    assert "<Stream" not in response.text


def test_status_ignored_when_unauthorized(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    call = PhoneCall(id=uuid4(), business_id=1, phone_agent_config_id=2, status="in_progress")
    call.provider_call_id = "CA123"
    call.metadata_json = {"authorized": False}

    def scalar(_stmt):
        return call

    fake_db.scalar = scalar  # type: ignore[assignment]

    app = create_app()

    def override_get_db():
        yield fake_db

    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    client = TestClient(app)
    response = client.post("/api/phone/twilio/status", data={"CallSid": "CA123", "CallStatus": "completed"})
    assert response.status_code == 200
    assert call.status == "in_progress"


def test_status_processed_when_authorized(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    call = PhoneCall(id=uuid4(), business_id=1, phone_agent_config_id=2, status="in_progress")
    call.provider_call_id = "CA555"
    call.metadata_json = {"authorized": True}

    def scalar(_stmt):
        return call

    fake_db.scalar = scalar  # type: ignore[assignment]

    app = create_app()

    def override_get_db():
        yield fake_db

    app.dependency_overrides[phone_twilio.get_db] = override_get_db
    client = TestClient(app)
    response = client.post("/api/phone/twilio/status", data={"CallSid": "CA555", "CallStatus": "completed"})
    assert response.status_code == 200
    assert call.status == "completed"


def test_ws_blocked_when_disabled(monkeypatch) -> None:
    _configure_env(monkeypatch)
    fake_db = FakeSession()
    business = Business(id=1, name="Test Biz")
    config = PhoneAgentConfig(id=2, business_id=business.id, activation_status="paused", is_disabled=True)
    call_id = uuid4()
    call = PhoneCall(id=call_id, business_id=business.id, phone_agent_config_id=config.id)
    call.caller_phone = "+15550002222"
    call.metadata_json = {"authorized": True}
    fake_db.business = business
    fake_db.config = config
    fake_db.calls.append(call)

    app = create_app()

    def override_get_db():
        yield fake_db

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    token = create_realtime_ws_token(str(call_id))
    with pytest.raises(Exception):
        with client.websocket_connect(f"/api/phone/realtime/ws/{call_id}?token={token}"):
            pass


def test_activation_rejects_invalid_status(monkeypatch) -> None:
    _configure_env(monkeypatch)
    app = create_app()

    def override_user():
        return object()

    def override_business():
        return Business(id=1, name="Biz A")

    def fake_get_or_create(_db, _business):
        return PhoneAgentConfig(id=1, business_id=1, activation_status="paused")

    def override_get_db():
        yield FakeSession()

    app.dependency_overrides[get_current_user] = override_user
    app.dependency_overrides[get_current_business] = override_business
    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr("app.routers.phone.get_or_create_phone_agent_config", fake_get_or_create)
    client = TestClient(app)
    response = client.patch("/api/v1/phone/agent/activation", json={"activation_status": "nope"})
    assert response.status_code == 400


def test_activation_scoped_to_current_business(monkeypatch) -> None:
    _configure_env(monkeypatch)
    business_a = Business(id=1, name="Biz A")
    business_b = Business(id=2, name="Biz B")
    now = datetime.now(timezone.utc)
    config_a = PhoneAgentConfig(
        id=1,
        business_id=business_a.id,
        activation_status="paused",
        language="en",
        vertical_type="plumber",
        created_at=now,
    )
    config_b = PhoneAgentConfig(
        id=2,
        business_id=business_b.id,
        activation_status="paused",
        language="en",
        vertical_type="plumber",
        created_at=now,
    )

    app = create_app()

    def override_user():
        return object()

    def override_business():
        return business_a

    def fake_get_or_create(_db, business):
        if business.id == business_a.id:
            return config_a
        return config_b

    def override_get_db():
        yield FakeSession()

    app.dependency_overrides[get_current_user] = override_user
    app.dependency_overrides[get_current_business] = override_business
    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr("app.routers.phone.get_or_create_phone_agent_config", fake_get_or_create)
    client = TestClient(app)
    response = client.patch("/api/v1/phone/agent/activation", json={"activation_status": "active"})
    assert response.status_code == 200
    assert config_a.activation_status == "active"
    assert config_b.activation_status == "paused"
