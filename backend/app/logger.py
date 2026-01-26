from __future__ import annotations

import logging
import logging.config
import sys
from pathlib import Path
from typing import Any

import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration
from sentry_sdk.integrations.logging import LoggingIntegration

from app.config import Settings, get_settings

LOGGING_CONFIG_PATH = Path(__file__).resolve().parent.parent / "logging.ini"


def configure_logging(settings: Settings | None = None) -> None:
    """Configure application-wide logging."""
    settings = settings or get_settings()

    if LOGGING_CONFIG_PATH.exists():
        logging.config.fileConfig(
            LOGGING_CONFIG_PATH,
            disable_existing_loggers=False,
            defaults={"sys": sys},
        )

    logging.captureWarnings(True)
    logging.getLogger("app").setLevel(settings.LOG_LEVEL)


def init_sentry(settings: Settings | None = None) -> None:
    """Initialize Sentry SDK if configured."""
    settings = settings or get_settings()
    if not settings.SENTRY_DSN:
        return

    logging_integration = LoggingIntegration(
        level=logging.INFO,
        event_level=logging.ERROR,
    )

    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        environment=settings.SENTRY_ENVIRONMENT or settings.ENV.value,
        traces_sample_rate=settings.SENTRY_TRACES_SAMPLE_RATE,
        integrations=[FastApiIntegration(transaction_style="endpoint"), logging_integration],
        send_default_pii=False,
    )


def configure_observability(settings: Settings | None = None) -> None:
    """Bootstrap logging and Sentry."""
    settings = settings or get_settings()
    configure_logging(settings)
    init_sentry(settings)


def get_logger(name: str = "app") -> logging.Logger:
    """Return an application logger scoped by name."""
    return logging.getLogger(name)


def notify_external_error(provider: str, payload: dict[str, Any]) -> None:
    """Send a structured error to Sentry (or logs) for a third-party failure."""
    message = f"{provider} integration failure"
    logger = get_logger("app.external")

    if sentry_sdk.Hub.current.client:
        sentry_sdk.capture_message(message, level="error")
        sentry_sdk.set_context("external_payload", payload)

    logger.error(message, extra={"provider": provider, "payload": payload})

