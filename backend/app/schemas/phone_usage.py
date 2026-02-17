from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class PhoneUsageResponse(BaseModel):
    """Usage snapshot for the current billing period (calendar month for now)."""

    period_start: datetime
    period_end: datetime

    included_minutes: int = Field(..., ge=0)
    used_minutes: float = Field(..., ge=0)
    remaining_included_minutes: float = Field(..., ge=0)
    overage_minutes: float = Field(..., ge=0)
    projected_overage_cost: float = Field(..., ge=0)
    percent_included_used: float = Field(..., ge=0)


class PlumberUsageAdminRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    business_id: int
    business_name: str
    owner_email: Optional[str] = None
    twilio_phone_number: Optional[str] = None

    period_start: datetime
    period_end: datetime

    included_minutes: int
    used_minutes: float
    remaining_included_minutes: float
    overage_minutes: float
    projected_overage_cost: float
    percent_included_used: float


class PlumberUsageAdminResponse(BaseModel):
    items: list[PlumberUsageAdminRow]

