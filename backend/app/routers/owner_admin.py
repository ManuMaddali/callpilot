from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_user, require_platform_owner_email
from app.models import Business, Membership, PhoneAgentConfig, PhoneCall, User
from app.schemas.phone_usage import PlumberUsageAdminResponse, PlumberUsageAdminRow
from app.services.phone_usage import build_usage_snapshot

router = APIRouter(prefix="/owner", tags=["owner"], dependencies=[Depends(get_current_user)])


@router.get("/plumbers/usage", response_model=PlumberUsageAdminResponse, dependencies=[Depends(require_platform_owner_email)])
def list_plumber_usage(db: Session = Depends(get_db)) -> PlumberUsageAdminResponse:
    snapshot = build_usage_snapshot(used_seconds=0)

    # Owner email: best-effort first membership with role=owner.
    owner_email_sq = (
        select(User.email)
        .select_from(Membership)
        .join(User, User.id == Membership.user_id)
        .where(Membership.business_id == Business.id, Membership.role == "owner")
        .limit(1)
        .scalar_subquery()
    )

    used_seconds_sq = (
        select(func.coalesce(func.sum(PhoneCall.duration_seconds), 0))
        .where(
            PhoneCall.business_id == Business.id,
            PhoneCall.direction == "inbound",
            PhoneCall.started_at >= snapshot.period_start,
            PhoneCall.started_at < snapshot.period_end,
        )
        .scalar_subquery()
    )

    stmt = (
        select(
            Business.id,
            Business.name,
            owner_email_sq.label("owner_email"),
            PhoneAgentConfig.twilio_phone_number,
            used_seconds_sq.label("used_seconds"),
        )
        .select_from(Business)
        .join(PhoneAgentConfig, PhoneAgentConfig.business_id == Business.id, isouter=True)
        .where(Business.category == "plumber")
        .order_by(Business.created_at.desc())
    )

    items: list[PlumberUsageAdminRow] = []
    for row in db.execute(stmt).all():
        used_seconds = int(getattr(row, "used_seconds") or 0)
        usage = build_usage_snapshot(used_seconds=used_seconds)
        items.append(
            PlumberUsageAdminRow(
                business_id=int(row.id),
                business_name=str(row.name or ""),
                owner_email=row.owner_email,
                twilio_phone_number=row.twilio_phone_number,
                period_start=usage.period_start,
                period_end=usage.period_end,
                included_minutes=usage.included_minutes,
                used_minutes=usage.used_minutes,
                remaining_included_minutes=usage.remaining_included_minutes,
                overage_minutes=usage.overage_minutes,
                projected_overage_cost=usage.projected_overage_cost,
                percent_included_used=usage.percent_included_used,
            )
        )

    return PlumberUsageAdminResponse(items=items)

