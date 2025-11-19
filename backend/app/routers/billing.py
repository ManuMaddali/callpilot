from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.dependencies import get_current_business, get_current_user, get_db
from app.models import Business, Subscription, SubscriptionPlan, User
from app.schemas.billing import (
    CreateCheckoutSessionRequest,
    CreateCheckoutSessionResponse,
    CreatePortalSessionResponse,
    PlanResponse,
    SubscriptionFeatureFlags,
    SubscriptionSummaryResponse,
)
from app.services import billing_service

router = APIRouter(prefix="/api/billing", tags=["billing"])


@router.get("/plans", response_model=list[PlanResponse])
def list_plans(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> list[PlanResponse]:
    """Return all available subscription plans."""
    _ = current_user
    _ = current_business
    plans = billing_service.get_available_plans(db)
    return [PlanResponse.model_validate(plan) for plan in plans]


@router.post("/checkout-session", response_model=CreateCheckoutSessionResponse, status_code=status.HTTP_201_CREATED)
def create_checkout_session_endpoint(
    payload: CreateCheckoutSessionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> CreateCheckoutSessionResponse:
    """Create a Stripe Checkout session for the current business."""

    plan_stmt = select(SubscriptionPlan).where(SubscriptionPlan.id == payload.plan_id)
    plan = db.scalar(plan_stmt)
    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plan not found.",
        )

    try:
        checkout_url = billing_service.create_checkout_session(
            db=db,
            business=current_business,
            plan=plan,
            contact_email=current_user.email,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return CreateCheckoutSessionResponse(checkout_url=checkout_url)


@router.post("/portal-session", response_model=CreatePortalSessionResponse)
def create_billing_portal_session_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> CreatePortalSessionResponse:
    """Create a Stripe Billing Portal session for the business."""
    _ = db
    _ = current_user

    try:
        portal_url = billing_service.create_billing_portal_session(current_business)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return CreatePortalSessionResponse(portal_url=portal_url)


@router.get("/subscription", response_model=SubscriptionSummaryResponse)
def get_subscription_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SubscriptionSummaryResponse:
    """Return the current subscription summary for the authenticated business."""
    _ = current_user

    subscription_stmt = select(Subscription).where(Subscription.business_id == current_business.id)
    subscription = db.scalar(subscription_stmt)

    if subscription is None or subscription.plan is None:
        return SubscriptionSummaryResponse(
            stripe_status=subscription.stripe_status if subscription else None,
            is_active=bool(subscription.is_active) if subscription else False,
            current_period_end=subscription.current_period_end if subscription else None,
            cancel_at_period_end=subscription.cancel_at_period_end if subscription else False,
            feature_flags=SubscriptionFeatureFlags(has_reviews=False, has_social=False, has_phone=False),
        )

    plan = subscription.plan
    return SubscriptionSummaryResponse(
        plan_id=plan.id,
        plan_name=plan.name,
        stripe_status=subscription.stripe_status,
        is_active=subscription.is_active,
        current_period_end=subscription.current_period_end,
        cancel_at_period_end=subscription.cancel_at_period_end,
        feature_flags=SubscriptionFeatureFlags(
            has_reviews=plan.has_reviews,
            has_social=plan.has_social,
            has_phone=plan.has_phone,
        ),
    )


