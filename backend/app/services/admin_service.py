from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.exceptions import not_found
from app.models import AuditLog, Business, Membership, Subscription, SubscriptionPlan, User, WebhookLog
from app.services.audit import record_audit_event
from app.services.usage_metrics import get_usage_summary

ALLOWED_MEMBERSHIP_ROLES = {"owner", "staff"}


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


def list_business_users(db: Session, business_id: int) -> List[Dict[str, Any]]:
    """Return all memberships + users for the specified business."""
    business = db.get(Business, business_id)
    if business is None:
        raise not_found("Business not found.")

    rows = (
        db.query(Membership, User)
        .join(User, Membership.user_id == User.id)
        .filter(Membership.business_id == business_id)
        .order_by(Membership.created_at.asc())
        .all()
    )
    if not rows:
        raise not_found("No users found for this business.")

    return [_serialize_membership_user(membership, user) for membership, user in rows]


def update_membership_role(
    db: Session,
    *,
    business_id: int,
    user_id: int,
    new_role: str,
    actor_user_id: int,
) -> Dict[str, Any]:
    """Update the membership role for a user within a business."""
    if new_role not in ALLOWED_MEMBERSHIP_ROLES:
        raise ValueError("Invalid membership role.")

    business = db.get(Business, business_id)
    if business is None:
        raise not_found("Business not found.")

    membership_row = (
        db.query(Membership, User)
        .join(User, Membership.user_id == User.id)
        .filter(Membership.business_id == business_id, Membership.user_id == user_id)
        .one_or_none()
    )
    if membership_row is None:
        raise not_found("Membership not found.")

    membership, user = membership_row
    if membership.role == new_role:
        return _serialize_membership_user(membership, user)

    previous_role = membership.role
    membership.role = new_role
    db.add(membership)
    db.flush()

    record_audit_event(
        db,
        business_id=business.id,
        user_id=actor_user_id,
        event_type="membership.role_updated",
        metadata={
            "target_user_id": user.id,
            "old_role": previous_role,
            "new_role": new_role,
        },
    )

    db.commit()
    db.refresh(membership)
    return _serialize_membership_user(membership, user)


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


def _serialize_membership_user(membership: Membership, user: User) -> Dict[str, Any]:
    return {
        "user_id": user.id,
        "email": user.email,
        "name": user.name,
        "membership_role": membership.role,
        "global_role": user.role,
        "user_created_at": user.created_at,
        "membership_created_at": membership.created_at,
    }

