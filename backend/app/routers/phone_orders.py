from __future__ import annotations

from datetime import date, datetime, time, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from zoneinfo import ZoneInfo

from app.db import get_db
from app.dependencies import get_current_business, get_current_user
from app.logger import get_logger
from app.models import Business, PhoneOrder, PhoneOrderItem
from app.schemas.phone_orders import PhoneOrderOut, PhoneOrderUpdate, serialize_phone_order

# Legacy subscription/Stripe feature gating removed for plumber funnel.
router = APIRouter(prefix="/phone/orders", tags=["phone_orders"])
logger = get_logger(__name__)

STAFF_MUTABLE_STATUSES = {"new", "in_progress", "ready", "completed", "cancelled"}
PHONE_ORDER_STATUS_TRANSITIONS = {
    "pending": {"new", "in_progress", "cancelled"},
    "new": {"in_progress", "ready", "cancelled"},
    "confirmed": {"in_progress", "ready", "cancelled"},
    "in_progress": {"ready", "completed", "cancelled"},
    "ready": {"completed", "cancelled"},
    "completed": set(),
    "cancelled": set(),
    "sent_to_pos": set(),
}


def _business_timezone(business: Business) -> ZoneInfo:
    tz_name = getattr(business, "time_zone", None) or "UTC"
    try:
        return ZoneInfo(tz_name)
    except Exception:  # pragma: no cover - fallback to UTC
        return ZoneInfo("UTC")


def _resolve_date_range(
    business: Business,
    from_date: Optional[date],
    to_date: Optional[date],
) -> tuple[Optional[datetime], Optional[datetime]]:
    tzinfo = _business_timezone(business)
    if from_date is None and to_date is None:
        today = datetime.now(tzinfo).date()
        from_date = today
        to_date = today

    start_dt: Optional[datetime] = None
    end_dt: Optional[datetime] = None

    if from_date is not None:
        start_dt = datetime.combine(from_date, time.min, tzinfo=tzinfo).astimezone(timezone.utc)
    if to_date is not None:
        end_dt = datetime.combine(to_date, time.max, tzinfo=tzinfo).astimezone(timezone.utc)

    return start_dt, end_dt


def _normalize_status_value(value: Optional[str]) -> Optional[str]:
    if value in (None, ""):
        return None
    normalized = value.lower()
    return normalized


def _validate_status_transition(current_status: Optional[str], requested_status: str) -> str:
    normalized_current = _normalize_status_value(current_status) or "new"
    normalized_requested = requested_status.lower()

    if normalized_requested not in STAFF_MUTABLE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Status '{requested_status}' is not editable via the staff dashboard.",
        )

    allowed_targets = PHONE_ORDER_STATUS_TRANSITIONS.get(
        normalized_current,
        STAFF_MUTABLE_STATUSES,
    )
    if normalized_requested not in allowed_targets:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot move order from '{normalized_current}' to '{normalized_requested}'.",
        )

    return normalized_requested


@router.get("", response_model=List[PhoneOrderOut])
def list_phone_orders(
    status: Optional[str] = None,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> List[PhoneOrderOut]:
    _ = current_user
    start_dt, end_dt = _resolve_date_range(current_business, from_date, to_date)

    stmt = (
        select(PhoneOrder)
        .where(PhoneOrder.business_id == current_business.id)
        .order_by(PhoneOrder.created_at.desc())
        .options(selectinload(PhoneOrder.items).selectinload(PhoneOrderItem.menu_item))
    )
    status_filter = _normalize_status_value(status)
    if status_filter:
        stmt = stmt.where(PhoneOrder.status == status_filter)
    if start_dt:
        stmt = stmt.where(PhoneOrder.created_at >= start_dt)
    if end_dt:
        stmt = stmt.where(PhoneOrder.created_at <= end_dt)

    orders = list(db.scalars(stmt))
    return [serialize_phone_order(order) for order in orders]


@router.get("/{order_id}", response_model=PhoneOrderOut)
def get_phone_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneOrderOut:
    _ = current_user
    order = (
        db.query(PhoneOrder)
        .options(selectinload(PhoneOrder.items).selectinload(PhoneOrderItem.menu_item))
        .filter(
            PhoneOrder.id == order_id,
            PhoneOrder.business_id == current_business.id,
        )
        .first()
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Phone order not found.",
        )
    return serialize_phone_order(order)


@router.patch("/{order_id}", response_model=PhoneOrderOut)
def update_phone_order(
    order_id: int,
    payload: PhoneOrderUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneOrderOut:
    _ = current_user
    order = (
        db.query(PhoneOrder)
        .options(selectinload(PhoneOrder.items).selectinload(PhoneOrderItem.menu_item))
        .filter(
            PhoneOrder.id == order_id,
            PhoneOrder.business_id == current_business.id,
        )
        .first()
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Phone order not found.",
        )

    if payload.status is not None:
        order.status = _validate_status_transition(order.status, payload.status)
    if payload.scheduled_for is not None:
        order.scheduled_for = payload.scheduled_for

    db.add(order)
    db.commit()
    db.refresh(order)

    logger.info(
        "Phone order updated",
        extra={
            "order_id": order.id,
            "business_id": current_business.id,
            "new_status": order.status,
        },
    )

    return serialize_phone_order(order)


