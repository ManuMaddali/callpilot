import base64
import hashlib
import hmac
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
from app.main import create_app


def _compute_signature(token: str, url: str, params: dict[str, str]) -> str:
    message = url
    for key in sorted(params.keys()):
        message += f"{key}{params[key]}"
    digest = hmac.new(token.encode("utf-8"), message.encode("utf-8"), hashlib.sha1).digest()
    return base64.b64encode(digest).decode("utf-8")


def _configure_env(monkeypatch) -> None:
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "test-token")
    monkeypatch.setenv("TWILIO_VALIDATE_SIGNATURES", "true")
    monkeypatch.setenv("TWILIO_PUBLIC_BASE_URL", "http://testserver")
    monkeypatch.setenv("ENV", "local")
    get_settings.cache_clear()


def test_twilio_status_missing_signature_forbidden(monkeypatch) -> None:
    _configure_env(monkeypatch)
    client = TestClient(create_app())

    response = client.post("/api/phone/twilio/status", data={"From": "+12223334444"})
    assert response.status_code == 403


def test_twilio_status_invalid_signature_forbidden(monkeypatch) -> None:
    _configure_env(monkeypatch)
    client = TestClient(create_app())

    response = client.post(
        "/api/phone/twilio/status",
        data={"From": "+12223334444"},
        headers={"X-Twilio-Signature": "not-valid"},
    )
    assert response.status_code == 403


def test_twilio_status_valid_signature_ok(monkeypatch) -> None:
    _configure_env(monkeypatch)
    client = TestClient(create_app())

    params = {"From": "+12223334444", "To": "+15556667777", "CallStatus": "completed"}
    url = "http://testserver/api/phone/twilio/status"
    signature = _compute_signature("test-token", url, params)

    response = client.post(
        "/api/phone/twilio/status",
        data=params,
        headers={"X-Twilio-Signature": signature},
    )
    assert response.status_code == 200
