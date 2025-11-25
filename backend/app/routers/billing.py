from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Environment, get_settings
from app.dependencies import get_current_business, get_current_user, get_db
from app.models import Business, Subscription, SubscriptionPlan, User
from app.exceptions import external_service_error
from app.schemas.billing import (
    CreateCheckoutSessionRequest,
    CreateCheckoutSessionResponse,
    CreatePortalSessionResponse,
    PlanResponse,
    SubscriptionFeatureFlags,
    SubscriptionSummaryResponse,
)
from app.services import billing_service
from app.services.billing_service import get_feature_flags_for_plan
from app.services.audit import record_audit_event
from app.services.notifications import notify_stripe_error

router = APIRouter(prefix="/billing", tags=["billing"])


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
    responses: list[PlanResponse] = []
    for plan in plans:
        flags = get_feature_flags_for_plan(plan)
        responses.append(
            PlanResponse(
                id=plan.id,
                name=plan.name,
                description=plan.description,
                price_monthly=plan.price_monthly,
                currency=plan.currency,
                has_reviews=flags["has_reviews"],
                has_social=flags["has_social"],
                has_phone=flags["has_phone"],
                stripe_price_id=plan.stripe_price_id,
            )
        )
    return responses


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
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This plan is not currently available for checkout.",
        ) from exc
    except RuntimeError as exc:
        notify_stripe_error({"business_id": current_business.id, "plan_id": plan.id, "error": str(exc)})
        raise external_service_error("Stripe") from exc

    record_audit_event(
        db,
        business_id=current_business.id,
        user_id=current_user.id,
        event_type="billing.checkout_session.created",
        metadata={"plan_id": plan.id, "plan_name": plan.name},
    )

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
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Billing portal is unavailable until a subscription exists.",
        ) from exc
    except RuntimeError as exc:
        notify_stripe_error({"business_id": current_business.id, "error": str(exc)})
        raise external_service_error("Stripe") from exc

    record_audit_event(
        db,
        business_id=current_business.id,
        user_id=current_user.id,
        event_type="billing.portal_session.created",
        metadata={"business_id": current_business.id},
    )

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

    settings = get_settings()
    if subscription is None or subscription.plan is None:
        return SubscriptionSummaryResponse(
            stripe_status=subscription.stripe_status if subscription else None,
            is_active=bool(subscription.is_active) if subscription else False,
            current_period_end=subscription.current_period_end if subscription else None,
            cancel_at_period_end=subscription.cancel_at_period_end if subscription else False,
            feature_flags=SubscriptionFeatureFlags(
                has_reviews=bool(settings.LOCAL_FORCE_ALL_FEATURES and settings.ENV == Environment.LOCAL),
                has_social=bool(settings.LOCAL_FORCE_ALL_FEATURES and settings.ENV == Environment.LOCAL),
                has_phone=bool(settings.LOCAL_FORCE_ALL_FEATURES and settings.ENV == Environment.LOCAL),
            ),
        )

    plan = subscription.plan
    flags = get_feature_flags_for_plan(plan)
    if settings.ENV == Environment.LOCAL and settings.LOCAL_FORCE_ALL_FEATURES:
        flags = {"has_reviews": True, "has_social": True, "has_phone": True}
    return SubscriptionSummaryResponse(
        plan_id=plan.id,
        plan_name=plan.name,
        stripe_status=subscription.stripe_status,
        is_active=subscription.is_active,
        current_period_end=subscription.current_period_end,
        cancel_at_period_end=subscription.cancel_at_period_end,
        feature_flags=SubscriptionFeatureFlags(
            has_reviews=flags["has_reviews"],
            has_social=flags["has_social"],
            has_phone=flags["has_phone"],
        ),
    )


