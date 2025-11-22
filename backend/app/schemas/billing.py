from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class PlanResponse(BaseModel):
    """Serializable plan details exposed to the UI."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    price_monthly: int = Field(..., description="Monthly price in USD dollars by default.")
    currency: str = Field(..., description="ISO currency code for the plan price.")
    has_reviews: bool
    has_social: bool
    has_phone: bool
    stripe_price_id: Optional[str] = Field(None, description="Stripe price identifier used for Checkout.")


class CreateCheckoutSessionRequest(BaseModel):
    """Payload for creating a Stripe Checkout session."""

    plan_id: int = Field(..., description="ID of the plan the business would like to purchase.")


class CreateCheckoutSessionResponse(BaseModel):
    """Response indicating whether a redirect is required for checkout."""

    checkout_url: Optional[str] = None


class CreatePortalSessionResponse(BaseModel):
    """Response with a Stripe Billing Portal URL."""

    portal_url: str


class SubscriptionFeatureFlags(BaseModel):
    """Feature flags derived from the current subscription plan."""

    has_reviews: bool
    has_social: bool
    has_phone: bool


class SubscriptionSummaryResponse(BaseModel):
    """Summary of the current subscription for a business."""

    plan_id: Optional[int] = None
    plan_name: Optional[str] = None
    stripe_status: Optional[str] = None
    is_active: bool = False
    current_period_end: Optional[datetime] = None
    cancel_at_period_end: bool = False
    feature_flags: SubscriptionFeatureFlags


