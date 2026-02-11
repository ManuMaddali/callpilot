from __future__ import annotations

import os
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import get_settings, validate_production_settings


def _reset_settings():
    get_settings.cache_clear()


def test_production_default_secret_key_fails(monkeypatch) -> None:
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("SECRET_KEY", "change-me-in-production")
    monkeypatch.setenv("TWILIO_ACCOUNT_SID", "AC123")
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "token")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    monkeypatch.setenv("TWILIO_PUBLIC_BASE_URL", "https://example.com")
    monkeypatch.setenv("RATE_LIMIT_REDIS_URL", "redis://localhost:6379/0")
    monkeypatch.setenv("ENABLE_RATE_LIMITING", "true")
    _reset_settings()
    settings = get_settings()
    try:
        validate_production_settings(settings)
        assert False, "Expected failure for default SECRET_KEY"
    except RuntimeError as exc:
        assert "SECRET_KEY" in str(exc)


def test_production_missing_twilio_auth_token_fails(monkeypatch) -> None:
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("SECRET_KEY", "x" * 40)
    monkeypatch.setenv("TWILIO_ACCOUNT_SID", "AC123")
    monkeypatch.setenv("TWILIO_AUTH_TOKEN", "")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    monkeypatch.setenv("TWILIO_PUBLIC_BASE_URL", "https://example.com")
    monkeypatch.setenv("RATE_LIMIT_REDIS_URL", "redis://localhost:6379/0")
    monkeypatch.setenv("ENABLE_RATE_LIMITING", "true")
    _reset_settings()
    settings = get_settings()
    try:
        validate_production_settings(settings)
        assert False, "Expected failure for missing TWILIO_AUTH_TOKEN"
    except RuntimeError as exc:
        assert "TWILIO_AUTH_TOKEN" in str(exc)


def test_dev_missing_secrets_ok(monkeypatch) -> None:
    monkeypatch.setenv("ENV", "local")
    monkeypatch.setenv("SECRET_KEY", "change-me-in-production")
    monkeypatch.delenv("TWILIO_AUTH_TOKEN", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("TWILIO_PUBLIC_BASE_URL", raising=False)
    monkeypatch.delenv("RATE_LIMIT_REDIS_URL", raising=False)
    monkeypatch.setenv("ENABLE_RATE_LIMITING", "false")
    _reset_settings()
    settings = get_settings()
    validate_production_settings(settings)
