from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.exceptions import not_found
from app.models import AuditLog, Business, Membership, Subscription, SubscriptionPlan, User, WebhookLog
from app.services.audit import record_audit_event
from app.services.usage_metrics import get_usage_summary


def list_businesses(db: Session) -> List[Dict[str, Any]]:
    """Return all businesses with subscription metadata."""
    stmt = (
        select(Business, Subscription, SubscriptionPlan)
        .outerjoin(Subscription, Subscription.business_id == Business.id)
        .outerjoin(SubscriptionPlan, Subscription.plan_id == SubscriptionPlan.id)
        .order_by(Business.created_at.desc())
    )
    rows = db.execute(stmt).all()
    business_ids = [row[0].id for row in rows]
    owner_map = _fetch_owner_emails(db, business_ids)

    items: List[Dict[str, Any]] = []
    for business, subscription, plan in rows:
        items.append(
            {
                "business": business,
                "plan": plan,
                "subscription": subscription,
                "owner_email": owner_map.get(business.id),
            }
        )

    return items


def get_business_detail(db: Session, business_id: int) -> Dict[str, Any]:
    """Return a detailed snapshot for a single business."""
    business = db.get(Business, business_id)
    if business is None:
        raise not_found("Business not found.")

    subscription = (
        db.query(Subscription).filter(Subscription.business_id == business.id).one_or_none()
    )
    plan = db.get(SubscriptionPlan, subscription.plan_id) if subscription and subscription.plan_id else None
    owner_email = _fetch_owner_emails(db, [business.id]).get(business.id)

    audit_logs = (
        db.query(AuditLog)
        .filter(AuditLog.business_id == business.id)
        .order_by(AuditLog.created_at.desc())
        .limit(25)
        .all()
    )
    webhook_logs = (
        db.query(WebhookLog)
        .filter(WebhookLog.business_id == business.id)
        .order_by(WebhookLog.created_at.desc())
        .limit(25)
        .all()
    )

    usage_summary = get_usage_summary(db, business.id)

    return {
        "business": business,
        "subscription": subscription,
        "plan": plan,
        "owner_email": owner_email,
        "audit_logs": audit_logs,
        "webhook_logs": webhook_logs,
        "usage_summary": usage_summary,
    }


def set_business_status(
    db: Session,
    *,
    business_id: int,
    active: bool,
    actor_user_id: int,
    reason: str | None = None,
) -> Business:
    """Activate or deactivate a business."""
    business = db.get(Business, business_id)
    if business is None:
        raise not_found("Business not found.")

    business.is_active = active
    business.deactivated_at = None if active else datetime.now(tz=timezone.utc)

    db.add(business)
    db.flush()

    record_audit_event(
        db,
        business_id=business.id,
        user_id=actor_user_id,
        event_type="business.active" if active else "business.deactivated",
        description=reason,
        metadata={"active": active},
    )
    db.commit()
    db.refresh(business)
    return business


def force_plan_assignment(
    db: Session,
    *,
    business_id: int,
    plan_id: int | None,
    actor_user_id: int,
) -> Subscription:
    """Force assign a subscription plan without going through Stripe."""
    business = db.get(Business, business_id)
    if business is None:
        raise not_found("Business not found.")

    plan = db.get(SubscriptionPlan, plan_id) if plan_id else None
    if plan_id and plan is None:
        raise not_found("Subscription plan not found.")

    subscription = (
        db.query(Subscription).filter(Subscription.business_id == business.id).one_or_none()
    )

    if subscription is None:
        subscription = Subscription(business_id=business.id)

    subscription.plan_id = plan.id if plan else None
    subscription.is_active = bool(plan)
    subscription.stripe_status = "active" if plan else "incomplete"

    db.add(subscription)
    db.flush()

    record_audit_event(
        db,
        business_id=business.id,
        user_id=actor_user_id,
        event_type="subscription.force_plan",
        metadata={
            "plan_id": plan.id if plan else None,
            "plan_name": plan.name if plan else None,
        },
    )

    db.commit()
    db.refresh(subscription)
    return subscription


def _fetch_owner_emails(db: Session, business_ids: list[int]) -> dict[int, str]:
    if not business_ids:
        return {}

    rows = (
        db.query(Membership.business_id, User.email)
        .join(User, Membership.user_id == User.id)
        .filter(Membership.business_id.in_(business_ids), Membership.role == "owner")
        .all()
    )
    return {business_id: email for business_id, email in rows}

