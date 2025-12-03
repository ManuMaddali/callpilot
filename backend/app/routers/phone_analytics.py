from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_business, require_phone_feature
from app.models import Business, PhoneCall, PhoneOrder, PhoneTranscript

router = APIRouter(
    prefix="/phone/analytics",
    tags=["phone_analytics"],
    dependencies=[Depends(require_phone_feature)],
)


class PhoneCallSummary(BaseModel):
    id: UUID
    started_at: datetime
    ended_at: Optional[datetime] = None
    duration_seconds: Optional[int] = None
    status: str
    direction: str
    caller_number_masked: str
    has_order: bool


class PhoneCallSummaryList(BaseModel):
    items: List[PhoneCallSummary]


def _mask_caller_number(value: Optional[str]) -> str:
    if not value:
        return "Unknown"
    number = value.strip()
    digits = "".join(ch for ch in number if ch.isdigit())
    if not digits:
        return "Unknown"
    last_four = digits[-4:]
    masked_len = max(len(digits) - 4, 0)
    stars = "*" * masked_len
    if number.startswith("+1"):
        return f"+1{stars or '***'}{last_four}"
    return f"{stars or '***'}{last_four}"


def _load_related_ids(
    db: Session,
    business_id: int,
    call_ids: List[UUID],
) -> tuple[set[UUID], set[UUID]]:
    if not call_ids:
        return set(), set()
    order_ids = set(
        db.scalars(
            select(PhoneOrder.phone_call_id).where(
                PhoneOrder.business_id == business_id,
                PhoneOrder.phone_call_id.in_(call_ids),
            )
        )
    )
    transcript_ids = set(
        db.scalars(
            select(PhoneTranscript.phone_call_id).where(
                PhoneTranscript.business_id == business_id,
                PhoneTranscript.phone_call_id.in_(call_ids),
            )
        )
    )
    return order_ids, transcript_ids


def _serialize_call_summary(
    call: PhoneCall,
    has_order: bool,
) -> PhoneCallSummary:
    return PhoneCallSummary(
        id=call.id,
        started_at=call.started_at,
        ended_at=call.ended_at,
        duration_seconds=call.duration_seconds,
        status=call.status,
        direction=call.direction,
        caller_number_masked=_mask_caller_number(call.caller_phone or call.caller_name),
        has_order=has_order,
    )


@router.get("/calls", response_model=PhoneCallSummaryList)
def list_recent_calls(
    limit: int = Query(50, ge=1, le=200),
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_business: Business = Depends(get_current_business),
) -> PhoneCallSummaryList:
    stmt = (
        select(PhoneCall)
        .where(PhoneCall.business_id == current_business.id)
        .order_by(desc(PhoneCall.started_at))
        .limit(limit)
    )
    if status:
        stmt = stmt.where(PhoneCall.status == status)
    calls = list(db.scalars(stmt))
    call_ids = [call.id for call in calls]
    order_ids, _ = _load_related_ids(db, current_business.id, call_ids)
    summaries = [
        _serialize_call_summary(call, call.id in order_ids)
        for call in calls
    ]
    return PhoneCallSummaryList(items=summaries)


@router.get("/problem-calls", response_model=PhoneCallSummaryList)
def list_problem_calls(
    limit: int = Query(25, ge=1, le=200),
    db: Session = Depends(get_db),
    current_business: Business = Depends(get_current_business),
) -> PhoneCallSummaryList:
    recent_stmt = (
        select(PhoneCall)
        .where(PhoneCall.business_id == current_business.id)
        .order_by(desc(PhoneCall.started_at))
        .limit(200)
    )
    recent_calls = list(db.scalars(recent_stmt))
    call_ids = [call.id for call in recent_calls]
    order_ids, transcript_ids = _load_related_ids(db, current_business.id, call_ids)

    now = datetime.now(timezone.utc)
    stale_threshold = timedelta(minutes=5)
    problem_statuses = {"failed", "no-answer", "no_answer", "cancelled", "busy", "missed"}

    summaries: List[PhoneCallSummary] = []
    for call in recent_calls:
        if len(summaries) >= limit:
            break
        status_value = (call.status or "").lower()
        has_order = call.id in order_ids
        has_transcript = call.id in transcript_ids
        duration_short = call.duration_seconds is not None and call.duration_seconds < 10
        conversation_ended = call.ended_at or call.started_at
        is_stale = (
            conversation_ended is not None
            and now - conversation_ended > stale_threshold
            and not has_order
            and not has_transcript
        )

        if status_value in problem_statuses or duration_short or is_stale:
            summaries.append(_serialize_call_summary(call, has_order))

    return PhoneCallSummaryList(items=summaries)

