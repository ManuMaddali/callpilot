from __future__ import annotations

import logging
from datetime import datetime, timezone
from functools import lru_cache
from typing import Dict, Optional, Set

import stripe
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Environment, get_settings
from app.core.stripe_client import get_stripe
from app.models import Business, Subscription, SubscriptionPlan

logger = logging.getLogger(__name__)

ACTIVE_STATUSES = {"trialing", "active", "past_due"}

PLAN_TIER_ORDER = {
    "basic_reviews": 1,
    "social_pro": 2,
    "call_agent": 3,
    "full_suite": 4,
}

_PLAN_NAME_TO_KEY = {
    "basic reviews": "basic_reviews",
    "social pro": "social_pro",
    "call agent": "call_agent",
    "full suite": "full_suite",
}


def get_available_plans(db: Session) -> list[SubscriptionPlan]:
    """Return all publicly selectable plans ordered by price."""
    stmt = select(SubscriptionPlan).order_by(SubscriptionPlan.price_monthly.asc())
    return db.scalars(stmt).all()


def get_feature_flags_for_plan(
    plan: Optional[SubscriptionPlan],
    price_id: Optional[str] = None,
) -> Dict[str, bool]:
    """Return feature flags for the provided plan or price identifier."""
    plan_key = _derive_plan_key(plan, price_id)
    flags = get_feature_flags_for_plan_key(plan_key)
    if plan:
        flags["has_reviews"] = flags["has_reviews"] or bool(getattr(plan, "has_reviews", False))
        flags["has_social"] = flags["has_social"] or bool(getattr(plan, "has_social", False))
        flags["has_phone"] = flags["has_phone"] or bool(getattr(plan, "has_phone", False))
    settings = get_settings()
    if settings.ENV == Environment.LOCAL and settings.LOCAL_FORCE_ALL_FEATURES:
        return {"has_reviews": True, "has_social": True, "has_phone": True}
    return flags


def get_feature_flags_for_plan_key(plan_key: Optional[str]) -> Dict[str, bool]:
    """Return feature flags derived from a canonical plan key."""
    settings = get_settings()
    if not plan_key:
        if settings.ENV == Environment.LOCAL and settings.LOCAL_FORCE_ALL_FEATURES:
            return {"has_reviews": True, "has_social": True, "has_phone": True}
        return {"has_reviews": False, "has_social": False, "has_phone": False}

    tier = PLAN_TIER_ORDER.get(plan_key, 0)
    return {
        "has_reviews": tier >= PLAN_TIER_ORDER["basic_reviews"],
        "has_social": tier >= PLAN_TIER_ORDER["social_pro"],
        "has_phone": tier >= PLAN_TIER_ORDER["call_agent"],
    }


def _plan_tier(plan_key: Optional[str]) -> int:
    if not plan_key:
        return 0
    return PLAN_TIER_ORDER.get(plan_key, 0)


def _is_upgrade(current_plan_key: Optional[str], target_plan_key: Optional[str]) -> bool:
    return _plan_tier(target_plan_key) > _plan_tier(current_plan_key)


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
    """
    Ensure the business is subscribed to the requested plan.

    Returns a Checkout URL when a new subscription is required. When the business
    already has an active Stripe subscription we modify it in place, reuse the
    saved payment method, and return None (no redirect needed).
    """

    existing_subscription = (
        db.query(Subscription)
        .filter(Subscription.business_id == business.id)
        .order_by(Subscription.id.asc())
        .first()
    )

    if (
        existing_subscription
        and existing_subscription.stripe_subscription_id
        and existing_subscription.is_active
        and plan.stripe_price_id
    ):
        updated = _update_existing_subscription(
            db=db,
            business=business,
            plan=plan,
            subscription_record=existing_subscription,
        )
        if updated:
            return None

    return _create_checkout_session(db, business, plan, contact_email)


def _create_checkout_session(
    db: Session,
    business: Business,
    plan: SubscriptionPlan,
    contact_email: Optional[str],
) -> str:
    """Create a Stripe Checkout session for new subscriptions or missing customers."""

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


def _update_existing_subscription(
    db: Session,
    business: Business,
    plan: SubscriptionPlan,
    subscription_record: Subscription,
) -> bool:
    if not plan.stripe_price_id:
        raise ValueError("This plan is not yet configured with a Stripe price ID.")

    stripe_client = get_stripe()

    try:
        subscription = stripe_client.Subscription.retrieve(
            subscription_record.stripe_subscription_id,
            expand=["items.data.price"],
        )
    except stripe.error.StripeError as exc:
        logger.exception(
            "Unable to retrieve Stripe subscription %s for business_id=%s",
            subscription_record.stripe_subscription_id,
            business.id,
        )
        raise RuntimeError("Unable to modify Stripe subscription.") from exc

    items = subscription.get("items", {}).get("data") if isinstance(subscription.get("items"), dict) else None
    if items is None and hasattr(subscription.get("items"), "data"):
        items = subscription["items"].data
    items = items or []
    if not items:
        raise RuntimeError("Stripe subscription has no items to modify.")

    primary_item = items[0]
    current_price = primary_item.get("price") or {}
    current_price_id = current_price.get("id")

    if current_price_id == plan.stripe_price_id:
        # Already on the requested plan.
        return True

    current_plan_key = _get_plan_key_from_price(current_price_id)
    target_plan_key = _derive_plan_key(plan, plan.stripe_price_id)
    is_upgrade = _is_upgrade(current_plan_key, target_plan_key)
    proration_behavior = "create_prorations" if is_upgrade else "none"
    payment_behavior = "default_incomplete" if is_upgrade else "allow_incomplete"

    try:
        updated_subscription = stripe_client.Subscription.modify(
            subscription["id"],
            items=[
                {
                    "id": primary_item["id"],
                    "price": plan.stripe_price_id,
                }
            ],
            proration_behavior=proration_behavior,
            payment_behavior=payment_behavior,
        )
    except stripe.error.StripeError as exc:
        logger.exception(
            "Stripe subscription update failed for business_id=%s plan_id=%s",
            business.id,
            plan.id,
        )
        raise RuntimeError("Unable to update Stripe subscription.") from exc

    sync_subscription_from_stripe(db, updated_subscription)
    return True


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

    subscription = (
        db.query(Subscription)
        .filter(Subscription.business_id == business.id)
        .order_by(Subscription.id.asc())
        .first()
    )
    if subscription is None:
        subscription = Subscription(business_id=business.id)

    incoming_status = (data.get("status") or "incomplete").lower()
    if (
        subscription.stripe_subscription_id
        and subscription.stripe_subscription_id != subscription_id
        and incoming_status not in ACTIVE_STATUSES
    ):
        logger.info(
            "Ignoring stale Stripe subscription event for business_id=%s subscription_id=%s",
            business.id,
            subscription_id,
        )
        return

    previous_stripe_subscription_id = subscription.stripe_subscription_id
    subscription.stripe_subscription_id = subscription_id
    subscription.stripe_status = incoming_status
    subscription.cancel_at_period_end = bool(data.get("cancel_at_period_end"))
    subscription.is_active = subscription.stripe_status in ACTIVE_STATUSES

    period_end_ts = data.get("current_period_end")
    subscription.current_period_end = (
        datetime.fromtimestamp(period_end_ts, tz=timezone.utc) if period_end_ts else None
    )

    if subscription_plan is not None:
        subscription.plan_id = subscription_plan.id

    db.add(subscription)
    db.flush()

    if subscription.is_active:
        _deactivate_other_subscriptions(
            db=db,
            business=business,
            keep_subscription=subscription,
            previous_subscription_id=previous_stripe_subscription_id,
        )

    db.commit()
    db.refresh(subscription)


def _deactivate_other_subscriptions(
    db: Session,
    business: Business,
    keep_subscription: Subscription,
    previous_subscription_id: Optional[str],
) -> None:
    """Cancel and mark inactive any other subscriptions tied to this business."""
    stripe_client = get_stripe()
    cancel_ids: Set[str] = set()

    if previous_subscription_id and previous_subscription_id != keep_subscription.stripe_subscription_id:
        cancel_ids.add(previous_subscription_id)

    other_subscriptions = (
        db.query(Subscription)
        .filter(Subscription.business_id == business.id, Subscription.id != keep_subscription.id)
        .all()
    )

    for other in other_subscriptions:
        if other.stripe_subscription_id and other.stripe_subscription_id != keep_subscription.stripe_subscription_id:
            cancel_ids.add(other.stripe_subscription_id)
        other.is_active = False
        other.stripe_status = "canceled"
        other.cancel_at_period_end = False
        if not other.current_period_end:
            other.current_period_end = datetime.now(timezone.utc)

    db.flush()

    if business.stripe_customer_id:
        try:
            remote_subscriptions = stripe_client.Subscription.list(
                customer=business.stripe_customer_id,
                status="all",
                limit=100,
            )
            for remote in remote_subscriptions.auto_paging_iter():
                remote_id = remote.get("id")
                if not remote_id or remote_id == keep_subscription.stripe_subscription_id:
                    continue
                if remote.get("status") in ACTIVE_STATUSES:
                    cancel_ids.add(remote_id)
        except stripe.error.StripeError:
            logger.warning(
                "Unable to enumerate Stripe subscriptions for customer_id=%s",
                business.stripe_customer_id,
                exc_info=True,
            )

    for sub_id in cancel_ids:
        _cancel_stripe_subscription(stripe_client, sub_id)


def _cancel_stripe_subscription(stripe_client, subscription_id: str) -> None:
    """Best-effort cancellation of a Stripe subscription."""
    try:
        stripe_client.Subscription.delete(subscription_id)
        logger.info("Canceled legacy Stripe subscription %s", subscription_id)
    except stripe.error.InvalidRequestError as exc:
        # Ignore missing subscriptions
        if getattr(exc, "code", "") != "resource_missing":
            logger.warning("Failed to cancel Stripe subscription %s", subscription_id, exc_info=True)
    except stripe.error.StripeError:
        logger.warning("Stripe API error while canceling subscription %s", subscription_id, exc_info=True)


def _derive_plan_key(plan: Optional[SubscriptionPlan], price_id: Optional[str]) -> Optional[str]:
    if plan:
        name_key = _PLAN_NAME_TO_KEY.get(plan.name.strip().lower())
        if name_key:
            return name_key
        if plan.stripe_price_id:
            key = _get_plan_key_from_price(plan.stripe_price_id)
            if key:
                return key
    if price_id:
        return _get_plan_key_from_price(price_id)
    return None


@lru_cache
def _price_id_map() -> Dict[str, str]:
    settings = get_settings()
    mapping = {
        getattr(settings, "STRIPE_PRICE_BASIC_REVIEWS", None): "basic_reviews",
        getattr(settings, "STRIPE_PRICE_SOCIAL_PRO", None): "social_pro",
        getattr(settings, "STRIPE_PRICE_CALL_AGENT", None): "call_agent",
        getattr(settings, "STRIPE_PRICE_FULL_SUITE", None): "full_suite",
    }
    return {price_id: key for price_id, key in mapping.items() if price_id}


def _get_plan_key_from_price(price_id: Optional[str]) -> Optional[str]:
    if not price_id:
        return None
    return _price_id_map().get(price_id)
