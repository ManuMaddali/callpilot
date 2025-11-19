from __future__ import annotations

from typing import List, Optional

from sqlalchemy.orm import Session

from app.models import Business, Plan, Subscription


def get_all_plans(db: Session) -> List[Plan]:
    return db.query(Plan).order_by(Plan.price_monthly.asc()).all()


def get_subscription_for_business(
    db: Session,
    business: Business,
) -> Optional[Subscription]:
    return (
        db.query(Subscription)
        .filter(Subscription.business_id == business.id)
        .one_or_none()
    )


def select_plan_for_business(
    db: Session,
    business: Business,
    plan_id: int,
) -> Subscription:
    plan = db.query(Plan).filter(Plan.id == plan_id).one_or_none()
    if plan is None:
        raise ValueError("Selected plan does not exist.")

    subscription = (
        db.query(Subscription)
        .filter(Subscription.business_id == business.id)
        .one_or_none()
    )

    if subscription is None:
        subscription = Subscription(
            business_id=business.id,
            plan_id=plan.id,
            active=True,
        )
        db.add(subscription)
    else:
        subscription.plan_id = plan.id
        subscription.active = True

    db.commit()
    db.refresh(subscription)
    return subscription

