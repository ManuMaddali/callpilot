from __future__ import annotations

import argparse
import sys

import stripe
from sqlalchemy import select

from app.config import get_settings
from app.db import SessionLocal
from app.models import SubscriptionPlan


def main() -> None:
    parser = argparse.ArgumentParser(description="Sync plan metadata from Stripe into the database.")
    parser.add_argument("--dry-run", action="store_true", help="Print proposed changes without persisting.")
    args = parser.parse_args()

    settings = get_settings()
    if not settings.STRIPE_API_KEY:
        print("Missing STRIPE_API_KEY. Set it before running this script.", file=sys.stderr)
        sys.exit(1)

    stripe.api_key = settings.STRIPE_API_KEY

    prices = stripe.Price.list(active=True, expand=["data.product"], limit=100)
    session = SessionLocal()
    updated = 0
    try:
        for price in prices.auto_paging_iter():
            product = price.product
            plan = session.execute(select(SubscriptionPlan).where(SubscriptionPlan.name == product["name"])).scalar_one_or_none()
            if not plan:
                continue

            dirty = False
            amount = int(price["unit_amount"] or 0)
            currency = price["currency"]
            if plan.price_monthly != amount // 100:
                dirty = True
                plan.price_monthly = amount // 100
            if plan.currency != currency:
                dirty = True
                plan.currency = currency
            if plan.stripe_price_id != price["id"]:
                dirty = True
                plan.stripe_price_id = price["id"]
            if plan.stripe_product_id != product["id"]:
                dirty = True
                plan.stripe_product_id = product["id"]
            if product.get("description") and plan.description != product["description"]:
                plan.description = product["description"]
                dirty = True

            if dirty:
                updated += 1
                if args.dry_run:
                    print(f"[DRY RUN] Would update plan '{plan.name}' with Stripe data.")
                else:
                    session.add(plan)

        if not args.dry_run:
            session.commit()
    finally:
        session.close()

    if args.dry_run:
        print(f"Dry run finished. {updated} plan(s) would be updated.")
    else:
        print(f"Updated {updated} plan(s) from Stripe.")


if __name__ == "__main__":
    main()

