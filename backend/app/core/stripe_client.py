from __future__ import annotations

import stripe

from app.config import get_settings


def get_stripe() -> stripe:
    """
    Return the pre-configured Stripe module.

    Raises:
        RuntimeError: If no Stripe API key has been configured.
    """

    settings = get_settings()
    if not settings.STRIPE_API_KEY:
        raise RuntimeError("STRIPE_API_KEY is not configured. Set it before calling Stripe APIs.")

    stripe.api_key = settings.STRIPE_API_KEY
    stripe.max_network_retries = 2
    return stripe


__all__ = ["get_stripe"]


