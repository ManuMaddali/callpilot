from __future__ import annotations

import os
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
from app.main_plumber import create_plumber_app


def _configure_allowlist_env(monkeypatch) -> None:
    monkeypatch.setenv("PLUMBER_ALLOWLIST_ENABLED", "true")
    monkeypatch.setenv("TWILIO_VALIDATE_SIGNATURES", "false")
    get_settings.cache_clear()


def test_onboarding_put_allowed_post_blocked(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
    client = TestClient(create_plumber_app())
    put_response = client.put("/api/v1/plumbers/onboarding", json={})
    assert put_response.status_code != 404
    post_response = client.post("/api/v1/plumbers/onboarding", json={})
    assert post_response.status_code in {404, 405}


def test_debug_simulate_blocked(monkeypatch) -> None:
    _configure_allowlist_env(monkeypatch)
    client = TestClient(create_plumber_app())
    response = client.post("/api/v1/phone/calls/debug-simulate", json={})
    assert response.status_code == 404
