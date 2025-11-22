from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class AuditLogEntry(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_type: str
    description: str | None = None
    metadata_json: dict | None = None
    created_at: datetime
    user_id: int | None = None


class WebhookLogEntry(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    provider: str
    event_id: str | None = None
    status: str
    created_at: datetime


class BusinessAdminSummary(BaseModel):
    id: int
    name: str
    category: str
    is_active: bool
    created_at: datetime
    owner_email: str | None = None
    plan_name: str | None = None
    plan_id: int | None = None
    stripe_status: str | None = None


class BusinessAdminDetail(BusinessAdminSummary):
    brand_tone: str | None = None
    brand_voice: str | None = None
    brand_description: str | None = None
    usage_summary: dict[str, int] = Field(default_factory=dict)
    audit_logs: list[AuditLogEntry] = Field(default_factory=list)
    webhook_logs: list[WebhookLogEntry] = Field(default_factory=list)


class BusinessListResponse(BaseModel):
    items: list[BusinessAdminSummary]


class ForcePlanRequest(BaseModel):
    business_id: int
    plan_id: Optional[int] = Field(
        default=None,
        description="Optional database ID of the plan to assign. If omitted, subscription will be cleared.",
    )


class ForcePlanResponse(BaseModel):
    success: bool
    business_id: int
    subscription_id: int | None = None
    plan_id: int | None = None


class BusinessStatusRequest(BaseModel):
    active: bool
    reason: str | None = Field(default=None, max_length=500)


class BusinessUserSummary(BaseModel):
    user_id: int
    email: str
    name: str | None = None
    membership_role: str
    global_role: str
    user_created_at: datetime
    membership_created_at: datetime


class BusinessUserListResponse(BaseModel):
    items: list[BusinessUserSummary]


class MembershipRoleUpdateRequest(BaseModel):
    role: Literal["owner", "staff"]

