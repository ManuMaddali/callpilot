from __future__ import annotations

import logging

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.stripe_client import get_stripe
from app.db import get_db
from app.services import billing_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/stripe", tags=["stripe"])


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

    return {"received": True, "handled": handled}


