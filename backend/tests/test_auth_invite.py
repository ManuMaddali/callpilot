from __future__ import annotations

import hashlib
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
import types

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
from app.db import Base, SessionLocal, engine
from app.dependencies import get_db
from app.main_plumber import create_plumber_app
from app.models import AuthInvite, Business, Membership, User
from app.services.redis_rate_limiter import RedisRateLimiter


class FakeRedis:
    def __init__(self) -> None:
        self.store: dict[str, int] = {}

    async def incr(self, key: str) -> int:
        self.store[key] = self.store.get(key, 0) + 1
        return self.store[key]

    async def expire(self, key: str, _seconds: int) -> bool:
        return True


def _configure_env(monkeypatch) -> None:
    monkeypatch.setenv("PLUMBER_ALLOWLIST_ENABLED", "true")
    monkeypatch.setenv("ENABLE_RATE_LIMITING", "true")
    monkeypatch.setenv("TWILIO_VALIDATE_SIGNATURES", "false")
    get_settings.cache_clear()


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


_prepare_db_done = False


def _prepare_db() -> None:
    """Create only tables needed for invite tests (avoids JSONB/Postgres-only types on SQLite)."""
    global _prepare_db_done
    if not _prepare_db_done:
        for model in (User, Business, AuthInvite, Membership):
            model.__table__.create(engine, checkfirst=True)
        _prepare_db_done = True


def test_invite_accept_success_returns_token_marks_used_creates_user(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()

    business = Business(name="Plumber Co", category="plumber")
    session.add(business)
    session.commit()
    session.refresh(business)

    raw_token = "test-token"
    invite = AuthInvite(
        token_hash=_hash_token(raw_token),
        email="owner@example.com",
        business_id=business.id,
        role="owner",
        vertical_type="plumber",
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    session.add(invite)
    session.commit()

    app = create_plumber_app()

    def override_get_db():
        yield session

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    response = client.post(
        "/api/v1/auth/invite/accept",
        json={"token": raw_token, "password": "strongpassword", "name": "Alex"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert "access_token" in payload

    session.refresh(invite)
    assert invite.used_at is not None

    user = session.query(User).filter(User.email == "owner@example.com").first()
    assert user is not None
    membership = session.query(Membership).filter(Membership.user_id == user.id, Membership.business_id == business.id).first()
    assert membership is not None
    session.close()


def test_invite_accept_invalid_token_generic(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()

    business = Business(name="Plumber Co", category="plumber")
    session.add(business)
    session.commit()
    session.refresh(business)

    raw_token = "valid-token"
    invite = AuthInvite(
        token_hash=_hash_token(raw_token),
        email="owner@example.com",
        business_id=business.id,
        role="owner",
        vertical_type="plumber",
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    session.add(invite)
    session.commit()

    app = create_plumber_app()

    def override_get_db():
        yield session

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    not_found = client.post("/api/v1/auth/invite/accept", json={"token": "nope", "password": "strongpassword"})
    invite.used_at = datetime.now(timezone.utc)
    session.add(invite)
    session.commit()
    used = client.post("/api/v1/auth/invite/accept", json={"token": raw_token, "password": "strongpassword"})
    invite.used_at = None
    invite.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    session.add(invite)
    session.commit()
    expired = client.post("/api/v1/auth/invite/accept", json={"token": raw_token, "password": "strongpassword"})

    assert not_found.status_code == 400
    assert used.status_code == 400
    assert expired.status_code == 400
    assert not_found.json().get("detail") == used.json().get("detail") == expired.json().get("detail")
    session.close()


def test_invite_accept_rate_limited(monkeypatch) -> None:
    _configure_env(monkeypatch)
    _prepare_db()
    session = SessionLocal()

    business = Business(name="Plumber Co", category="plumber")
    session.add(business)
    session.commit()

    app = create_plumber_app()
    app.state.rate_limiter = RedisRateLimiter(get_settings(), redis_client=FakeRedis())

    def override_get_db():
        yield session

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    headers = {"X-Forwarded-For": "1.2.3.4"}

    for _ in range(10):
        response = client.post(
            "/api/v1/auth/invite/accept",
            json={"token": "nope", "password": "strongpassword"},
            headers=headers,
        )
        assert response.status_code in {400, 429}

    response = client.post(
        "/api/v1/auth/invite/accept",
        json={"token": "nope", "password": "strongpassword"},
        headers=headers,
    )
    assert response.status_code == 429
    session.close()
