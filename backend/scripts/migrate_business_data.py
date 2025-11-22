from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any, Dict, List

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Business, Membership, Subscription, User


def export_businesses(path: Path) -> None:
    session = SessionLocal()
    payload: List[Dict[str, Any]] = []
    try:
        businesses = session.scalars(select(Business)).all()
        for business in businesses:
            payload.append(
                {
                    "business": {
                        "id": business.id,
                        "name": business.name,
                        "category": business.category,
                        "address": business.address,
                        "phone": business.phone,
                        "time_zone": business.time_zone,
                        "stripe_customer_id": business.stripe_customer_id,
                        "is_active": business.is_active,
                    },
                    "subscription": {
                        "plan_id": business.subscription.plan_id if business.subscription else None,
                        "stripe_subscription_id": business.subscription.stripe_subscription_id
                        if business.subscription
                        else None,
                        "stripe_status": business.subscription.stripe_status if business.subscription else None,
                    },
                    "memberships": [
                        {"email": membership.user.email, "role": membership.role}
                        for membership in business.memberships
                    ],
                }
            )
    finally:
        session.close()

    path.write_text(json.dumps(payload, indent=2))
    print(f"Exported {len(payload)} businesses to {path}")


def import_businesses(path: Path, upsert: bool = False) -> None:
    data = json.loads(path.read_text())
    session = SessionLocal()
    created = 0
    try:
        for entry in data:
            business_data = entry["business"]
            business = session.execute(
                select(Business).where(Business.name == business_data["name"])
            ).scalar_one_or_none()
            if business and not upsert:
                continue
            if not business:
                business = Business(
                    name=business_data["name"],
                    category=business_data["category"],
                    address=business_data.get("address"),
                    phone=business_data.get("phone"),
                    time_zone=business_data.get("time_zone") or "UTC",
                    stripe_customer_id=business_data.get("stripe_customer_id"),
                    is_active=business_data.get("is_active", True),
                )
                session.add(business)
                session.flush()
                created += 1
            else:
                business.category = business_data["category"]
                business.address = business_data.get("address")
                business.phone = business_data.get("phone")
                business.time_zone = business_data.get("time_zone") or business.time_zone
                business.is_active = business_data.get("is_active", business.is_active)

            membership_definitions = entry.get("memberships") or []
            for definition in membership_definitions:
                user = session.execute(select(User).where(User.email == definition["email"].lower())).scalar_one_or_none()
                if not user:
                    continue
                membership = (
                    session.query(Membership)
                    .filter(Membership.user_id == user.id, Membership.business_id == business.id)
                    .first()
                )
                if not membership:
                    membership = Membership(user_id=user.id, business_id=business.id, role=definition["role"])
                    session.add(membership)

            subscription_data = entry.get("subscription")
            if subscription_data and subscription_data.get("plan_id"):
                subscription = session.query(Subscription).filter(Subscription.business_id == business.id).first()
                if not subscription:
                    subscription = Subscription(business_id=business.id)
                    session.add(subscription)
                subscription.plan_id = subscription_data["plan_id"]
                subscription.stripe_subscription_id = subscription_data.get("stripe_subscription_id")
                subscription.stripe_status = subscription_data.get("stripe_status") or subscription.stripe_status

        session.commit()
    finally:
        session.close()

    print(f"Imported {created} new businesses from {path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Export or import business metadata.")
    parser.add_argument("--export", type=Path, help="Path to write exported JSON payload.")
    parser.add_argument("--import-path", type=Path, help="Path to read JSON payload for import.")
    parser.add_argument("--upsert", action="store_true", help="Update existing businesses during import.")
    args = parser.parse_args()

    if args.export:
        export_businesses(args.export)
    if args.import_path:
        import_businesses(args.import_path, upsert=args.upsert)
    if not args.export and not args.import_path:
        parser.error("Provide --export or --import-path")


if __name__ == "__main__":
    main()

