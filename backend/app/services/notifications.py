from __future__ import annotations

from typing import Any

from app.logger import notify_external_error


def notify_stripe_error(context: dict[str, Any]) -> None:
    """Send a structured Stripe failure notification."""
    notify_external_error("stripe", context)


def notify_google_error(context: dict[str, Any]) -> None:
    """Send a structured Google failure notification."""
    notify_external_error("google", context)

