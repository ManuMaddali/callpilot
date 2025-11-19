from __future__ import annotations

import sys
from typing import Dict

from sqlalchemy import select

from app.config import get_settings
from app.db import SessionLocal
from app.models import SubscriptionPlan


PLAN_ENV_MAP: Dict[str, str] = {
    "Basic Reviews": "STRIPE_PRICE_BASIC_REVIEWS",
    "Social Pro": "STRIPE_PRICE_SOCIAL_PRO",
    "Call Agent": "STRIPE_PRICE_CALL_AGENT",
    "Full Suite": "STRIPE_PRICE_FULL_SUITE",
}


def _build_price_map() -> Dict[str, str | None]:
    """Map plan names to the configured Stripe price IDs."""
    settings = get_settings()
    return {
        "Basic Reviews": settings.STRIPE_PRICE_BASIC_REVIEWS,
        "Social Pro": settings.STRIPE_PRICE_SOCIAL_PRO,
        "Call Agent": settings.STRIPE_PRICE_CALL_AGENT,
        "Full Suite": settings.STRIPE_PRICE_FULL_SUITE,
    }


def main() -> None:
    """
    Populate SubscriptionPlan.stripe_price_id using environment configuration.

    Usage:
        uv run python -m scripts.seed_stripe_prices
        # or
        python -m scripts.seed_stripe_prices
    """

    price_map = _build_price_map()
    missing = [name for name, price in price_map.items() if not price]
    if missing:
        message = ", ".join(f"{plan} ({PLAN_ENV_MAP[plan]})" for plan in missing)
        print(f"WARNING: Missing STRIPE price IDs for plans: {message}", file=sys.stderr)

    session = SessionLocal()
    updated = 0
    try:
        plans = session.scalars(select(SubscriptionPlan)).all()
        for plan in plans:
            price_id = price_map.get(plan.name)
            if not price_id:
                continue
            if plan.stripe_price_id == price_id:
                continue
            plan.stripe_price_id = price_id
            session.add(plan)
            updated += 1

        session.commit()
    finally:
        session.close()

    print(f"Updated stripe_price_id for {updated} plan(s).")


if __name__ == "__main__":
    main()


