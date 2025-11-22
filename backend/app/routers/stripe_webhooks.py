from __future__ import annotations

import logging

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.stripe_client import get_stripe
from app.db import get_db
from app.models import Business, Subscription, WebhookLog
from app.services import billing_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/stripe", tags=["stripe"])


@router.post("/webhook", status_code=status.HTTP_200_OK)
async def handle_stripe_webhook(request: Request, db: Session = Depends(get_db)) -> dict[str, bool]:
    """Handle incoming Stripe webhook events."""
    settings = get_settings()
    if not settings.STRIPE_WEBHOOK_SECRET:
        logger.error("STRIPE_WEBHOOK_SECRET is not set; refusing to accept webhooks.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Stripe webhook secret is not configured.",
        )

    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    if not sig_header:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing Stripe signature header.")

    try:
        event = stripe.Webhook.construct_event(
            payload=payload,
            sig_header=sig_header,
            secret=settings.STRIPE_WEBHOOK_SECRET,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid webhook payload.") from exc
    except stripe.error.SignatureVerificationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Stripe signature.") from exc

    stripe_client = get_stripe()
    event_payload = (
        event.to_dict_recursive() if hasattr(event, "to_dict_recursive") else event
    )
    business_id = _find_business_id(db, event_payload)
    webhook_log = _record_webhook(
        db,
        provider="stripe",
        event_id=event.get("id"),
        payload=event_payload,
        business_id=business_id,
    )
    event_type = event["type"]
    handled = False

    if event_type == "checkout.session.completed":
        session_obj = event["data"]["object"]
        subscription_id = session_obj.get("subscription")
        if subscription_id:
            subscription = stripe_client.Subscription.retrieve(subscription_id)
            billing_service.sync_subscription_from_stripe(db, subscription)
            handled = True
    elif event_type in {
        "customer.subscription.created",
        "customer.subscription.updated",
        "customer.subscription.deleted",
    }:
        subscription_obj = event["data"]["object"]
        billing_service.sync_subscription_from_stripe(db, subscription_obj)
        handled = True
    elif event_type == "invoice.payment_failed":
        invoice_obj = event["data"]["object"]
        subscription_id = invoice_obj.get("subscription")
        if subscription_id:
            subscription = stripe_client.Subscription.retrieve(subscription_id)
            billing_service.sync_subscription_from_stripe(db, subscription)
            handled = True
    else:
        logger.info("Unhandled Stripe webhook event type: %s", event_type)

    webhook_log.status = "handled" if handled else "ignored"
    db.add(webhook_log)
    db.commit()

    return {"received": True, "handled": handled}


def _record_webhook(db: Session, provider: str, event_id: str, payload: dict, business_id: int | None) -> WebhookLog:
    log = WebhookLog(
        provider=provider,
        event_id=event_id,
        payload=payload,
        business_id=business_id,
        status="received",
    )
    db.add(log)
    db.flush()
    return log


def _find_business_id(db: Session, payload: dict) -> int | None:
    data_object = (payload.get("data") or {}).get("object") or {}
    stripe_subscription_id = data_object.get("id") if data_object.get("object") == "subscription" else data_object.get("subscription")
    stripe_customer_id = data_object.get("customer")

    if stripe_subscription_id:
        subscription = (
            db.query(Subscription)
            .filter(Subscription.stripe_subscription_id == stripe_subscription_id)
            .one_or_none()
        )
        if subscription:
            return subscription.business_id

    if stripe_customer_id:
        business = db.query(Business).filter(Business.stripe_customer_id == stripe_customer_id).one_or_none()
        if business:
            return business.id

    return None


