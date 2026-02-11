from __future__ import annotations

import os
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("ENV", "local")

import pytest

from app.config import get_settings
from app.services.plumber_alerts import record_plumber_alert


class FakeRedis:
    def __init__(self):
        self.store = {}

    async def incr(self, key: str) -> int:
        self.store[key] = self.store.get(key, 0) + 1
        return self.store[key]

    async def expire(self, key: str, _seconds: int) -> bool:
        return True

    async def set(self, key: str, value: str, nx: bool = False, ex: int | None = None):
        if nx and key in self.store:
            return None
        self.store[key] = value
        return True


@pytest.mark.asyncio
async def test_alert_dedup(monkeypatch) -> None:
    settings = get_settings()
    fake_redis = FakeRedis()
    captured = []

    def fake_capture_message(message, level=None):
        captured.append((message, level))

    monkeypatch.setattr("app.services.plumber_alerts.sentry_sdk.capture_message", fake_capture_message)

    settings.PLUMBER_ALERT_THRESHOLD = 2
    await record_plumber_alert("ws_auth_failed", settings=settings, redis_client=fake_redis)
    await record_plumber_alert("ws_auth_failed", settings=settings, redis_client=fake_redis)
    await record_plumber_alert("ws_auth_failed", settings=settings, redis_client=fake_redis)
    assert len(captured) == 1


@pytest.mark.asyncio
async def test_alert_redis_failure_best_effort(monkeypatch) -> None:
    settings = get_settings()
    captured = []

    def fake_capture_message(message, level=None):
        captured.append((message, level))

    class ExplodingRedis:
        async def incr(self, _key):
            raise RuntimeError("redis down")

    monkeypatch.setattr("app.services.plumber_alerts.sentry_sdk.capture_message", fake_capture_message)
    await record_plumber_alert("twilio_inbound_error", settings=settings, redis_client=ExplodingRedis())
    assert len(captured) == 1
