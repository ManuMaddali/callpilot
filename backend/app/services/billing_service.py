from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Optional

import stripe
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.stripe_client import get_stripe
from app.models import Business, Subscription, SubscriptionPlan

logger = logging.getLogger(__name__)

ACTIVE_STATUSES = {"trialing", "active", "past_due"}


def get_available_plans(db: Session) -> list[SubscriptionPlan]:
    """Return all publicly selectable plans ordered by price."""
    stmt = select(SubscriptionPlan).order_by(SubscriptionPlan.price_monthly.asc())
    return db.scalars(stmt).all()


def ensure_stripe_customer(db: Session, business: Business, contact_email: Optional[str]) -> str:
    """
    Ensure the business has an associated Stripe customer.

    Args:
        db: Database session.
        business: The business that is subscribing.
        contact_email: Email used when creating the Stripe customer.

    Returns:
        Stripe customer ID.
    """

    if business.stripe_customer_id:
        return business.stripe_customer_id

    stripe_client = get_stripe()
    metadata = {"business_id": str(business.id)}
    try:
        customer = stripe_client.Customer.create(
            email=contact_email,
            name=business.name,
            metadata=metadata,
        )
    except stripe.error.StripeError as exc:
        logger.exception("Unable to create Stripe customer for business_id=%s", business.id)
        raise RuntimeError("Unable to create a Stripe customer.") from exc

    business.stripe_customer_id = customer["id"]
    db.add(business)
    db.commit()
    db.refresh(business)
    return business.stripe_customer_id


def create_checkout_session(
    db: Session,
    business: Business,
    plan: SubscriptionPlan,
    contact_email: Optional[str],
) -> str:
    """Create a Stripe Checkout session for the given plan selection."""

    if not plan.stripe_price_id:
        raise ValueError("This plan is not yet configured with a Stripe price ID.")

    stripe_client = get_stripe()
    settings = get_settings()
    customer_id = ensure_stripe_customer(db, business, contact_email)
    metadata = {
        "business_id": str(business.id),
        "target_plan_id": str(plan.id),
    }

    try:
        session = stripe_client.checkout.Session.create(
            mode="subscription",
            customer=customer_id,
            line_items=[
                {
                    "price": plan.stripe_price_id,
                    "quantity": 1,
                }
            ],
            success_url=f"{settings.STRIPE_CHECKOUT_SUCCESS_URL}?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=settings.STRIPE_CHECKOUT_CANCEL_URL,
            subscription_data={"metadata": metadata},
            metadata=metadata,
        )
    except stripe.error.StripeError as exc:
        logger.exception(
            "Stripe Checkout session creation failed for business_id=%s plan_id=%s",
            business.id,
            plan.id,
        )
        raise RuntimeError("Unable to create Stripe Checkout session.") from exc

    return session["url"]


def create_billing_portal_session(business: Business) -> str:
    """Create a Stripe Billing Portal session for an existing customer."""

    if not business.stripe_customer_id:
        raise ValueError("Stripe customer ID missing; start a subscription before opening the portal.")

    stripe_client = get_stripe()
    settings = get_settings()
    return_url = settings.STRIPE_PORTAL_RETURN_URL or settings.STRIPE_CHECKOUT_SUCCESS_URL

    try:
        portal_session = stripe_client.billing_portal.Session.create(
            customer=business.stripe_customer_id,
            return_url=return_url,
        )
    except stripe.error.StripeError as exc:
        logger.exception(
            "Stripe Billing Portal session failed for business_id=%s",
            business.id,
        )
        raise RuntimeError("Unable to create Stripe Billing Portal session.") from exc

    return portal_session["url"]


def sync_subscription_from_stripe(db: Session, stripe_subscription: dict) -> None:
    """
    Sync subscription details from Stripe into the local database.

    Args:
        db: Database session.
        stripe_subscription: Stripe subscription object (dict-like).
    """

    data = (
        stripe_subscription.to_dict_recursive()
        if hasattr(stripe_subscription, "to_dict_recursive")
        else stripe_subscription
    )

    subscription_id = data.get("id")
    customer_id = data.get("customer")
    if not customer_id:
        logger.warning("Stripe subscription %s missing customer reference; skipping sync.", subscription_id)
        return

    business_stmt = select(Business).where(Business.stripe_customer_id == customer_id)
    business = db.scalar(business_stmt)
    if business is None:
        logger.warning(
            "No business found for stripe_customer_id=%s during subscription sync.",
            customer_id,
        )
        return

    price_id = None
    items_payload = data.get("items")
    items_data = []
    if isinstance(items_payload, dict):
        items_data = items_payload.get("data") or []
    elif hasattr(items_payload, "data"):
        items_data = items_payload.data or []

    if items_data:
        first_item = items_data[0]
        if isinstance(first_item, dict):
            price = first_item.get("price")
        else:
            price = getattr(first_item, "price", None)
        if price:
            if isinstance(price, dict):
                price_id = price.get("id")
            else:
                price_id = getattr(price, "id", None)

    subscription_plan: Optional[SubscriptionPlan] = None
    if price_id:
        plan_stmt = select(SubscriptionPlan).where(SubscriptionPlan.stripe_price_id == price_id)
        subscription_plan = db.scalar(plan_stmt)
        if subscription_plan is None:
            logger.warning(
                "No plan configured for stripe_price_id=%s; subscription will remain without a mapped plan.",
                price_id,
            )

    subscription_stmt = select(Subscription).where(Subscription.business_id == business.id)
    subscription = db.scalar(subscription_stmt)
    if subscription is None:
        subscription = Subscription(business_id=business.id)

    subscription.stripe_subscription_id = subscription_id
    subscription.stripe_status = (data.get("status") or "incomplete").lower()
    subscription.cancel_at_period_end = bool(data.get("cancel_at_period_end"))
    subscription.is_active = subscription.stripe_status in ACTIVE_STATUSES

    period_end_ts = data.get("current_period_end")
    subscription.current_period_end = (
        datetime.fromtimestamp(period_end_ts, tz=timezone.utc) if period_end_ts else None
    )

    if subscription_plan is not None:
        subscription.plan_id = subscription_plan.id

    db.add(subscription)
    db.commit()
    db.refresh(subscription)


