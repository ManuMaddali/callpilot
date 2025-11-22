from __future__ import annotations

from contextlib import suppress
from typing import Iterable

from app.db import SessionLocal
from app.models import Business, Membership, Subscription, SubscriptionPlan, User
from app.security import get_password_hash

ADMIN_EMAIL = "admin@test.com"
OWNER_EMAIL = "owner@test.com"
STAFF_EMAILS = ["staff1@test.com", "staff2@test.com", "staff3@test.com"]
BUSINESS_NAME = "Test Barber Shop"
BUSINESS_CATEGORY = "barber"
SEED_PASSWORD = "password123"
FULL_SUITE_PLAN_NAME = "Full Suite Test Plan"


def ensure_business(session: SessionLocal) -> Business:
    business = session.query(Business).filter(Business.name == BUSINESS_NAME).first()
    if business:
        return business

    business = Business(name=BUSINESS_NAME, category=BUSINESS_CATEGORY, is_active=True)
    session.add(business)
    session.flush()
    return business


def ensure_user(session: SessionLocal, *, email: str, role: str, name: str | None = None) -> User:
    user = session.query(User).filter(User.email == email).first()
    if user:
        updated = False
        if user.role != role:
            user.role = role
            updated = True
        if name and user.name != name:
            user.name = name
            updated = True
        if updated:
            session.add(user)
        return user

    user = User(
        email=email,
        name=name,
        role=role,
        hashed_password=get_password_hash(SEED_PASSWORD),
    )
    session.add(user)
    session.flush()
    return user


def ensure_membership(
    session: SessionLocal,
    *,
    user: User,
    business: Business,
    role: str,
) -> Membership:
    membership = (
        session.query(Membership)
        .filter(Membership.user_id == user.id, Membership.business_id == business.id)
        .first()
    )
    if membership:
        if membership.role != role:
            membership.role = role
            session.add(membership)
        return membership

    membership = Membership(user_id=user.id, business_id=business.id, role=role)
    session.add(membership)
    session.flush()
    return membership


def ensure_full_suite_plan(session: SessionLocal) -> SubscriptionPlan:
    plan = session.query(SubscriptionPlan).filter(SubscriptionPlan.name == FULL_SUITE_PLAN_NAME).first()
    if plan:
        updated = False
        if not plan.has_reviews:
            plan.has_reviews = True
            updated = True
        if not plan.has_social:
            plan.has_social = True
            updated = True
        if not plan.has_phone:
            plan.has_phone = True
            updated = True
        if updated:
            session.add(plan)
        return plan

    plan = SubscriptionPlan(
        name=FULL_SUITE_PLAN_NAME,
        description="Seeded plan granting all features.",
        price_monthly=0,
        currency="usd",
        has_reviews=True,
        has_social=True,
        has_phone=True,
    )
    session.add(plan)
    session.flush()
    return plan


def ensure_subscription(
    session: SessionLocal,
    *,
    business: Business,
    plan: SubscriptionPlan,
) -> Subscription:
    subscription = session.query(Subscription).filter(Subscription.business_id == business.id).one_or_none()
    if subscription is None:
        subscription = Subscription(business_id=business.id)

    subscription.plan_id = plan.id
    subscription.is_active = True
    subscription.stripe_status = "active"
    session.add(subscription)
    session.flush()
    return subscription


def refresh_all(session: SessionLocal, records: Iterable[object]) -> None:
    for record in records:
        with suppress(Exception):
            session.refresh(record)


def main() -> None:
    with SessionLocal() as session:
        try:
            business = ensure_business(session)
            plan = ensure_full_suite_plan(session)

            admin_user = ensure_user(session, email=ADMIN_EMAIL, role="admin", name="Platform Admin")
            owner_user = ensure_user(session, email=OWNER_EMAIL, role="owner", name="Business Owner")
            staff_users = [
                ensure_user(session, email=email, role="staff", name=email.split("@")[0].title())
                for email in STAFF_EMAILS
            ]

            ensure_membership(session, user=admin_user, business=business, role="owner")
            ensure_membership(session, user=owner_user, business=business, role="owner")
            for staff_user in staff_users:
                ensure_membership(session, user=staff_user, business=business, role="staff")

            ensure_subscription(session, business=business, plan=plan)

            session.commit()
            refresh_all(session, [business, plan, admin_user, owner_user, *staff_users])
        except Exception:
            session.rollback()
            raise

    print("Seeded admin, business, owner, and 3 staff users successfully.")
    print(f"Business #{business.id}: {business.name}")
    print(f"Plan #{plan.id}: {plan.name} (full suite)")
    for user in [admin_user, owner_user, *staff_users]:
        print(f"- User #{user.id}: {user.email} (role: {user.role})")


if __name__ == "__main__":
    main()

