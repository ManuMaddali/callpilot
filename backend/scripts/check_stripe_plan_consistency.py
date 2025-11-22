from __future__ import annotations

import sys
from typing import List

import stripe
from sqlalchemy import select

from app.config import get_settings
from app.db import SessionLocal
from app.models import SubscriptionPlan


def main() -> None:
    """
    Compare SubscriptionPlan records against Stripe price metadata.

    Usage:
        python -m scripts.check_stripe_plan_consistency
    """

    settings = get_settings()
    if not settings.STRIPE_API_KEY:
        print("Missing STRIPE_API_KEY. Set it before running this script.", file=sys.stderr)
        sys.exit(1)

    stripe.api_key = settings.STRIPE_API_KEY

    session = SessionLocal()
    mismatches: List[str] = []
    try:
        plans = session.scalars(select(SubscriptionPlan)).all()
        for plan in plans:
            if not plan.stripe_price_id:
                mismatches.append(f"{plan.name}: missing stripe_price_id in database.")
                continue

            try:
                price = stripe.Price.retrieve(plan.stripe_price_id)
            except stripe.error.InvalidRequestError:
                mismatches.append(f"{plan.name}: Stripe price {plan.stripe_price_id} does not exist.")
                continue

            product = stripe.Product.retrieve(price.product)
            amount = int(price.unit_amount or 0)
            if amount != plan.price_monthly * 100:
                mismatches.append(
                    f"{plan.name}: price mismatch (DB ${plan.price_monthly} vs Stripe ${amount/100:.2f})."
                )
            if product.name != plan.name:
                mismatches.append(f"{plan.name}: product name mismatch (Stripe '{product.name}').")

        if mismatches:
            print("Found Stripe ↔ DB differences:")
            for item in mismatches:
                print(f"- {item}")
            sys.exit(1)
    finally:
        session.close()

    print("Stripe plan configuration is consistent.")


if __name__ == "__main__":
    main()

