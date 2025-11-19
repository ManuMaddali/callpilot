from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.dependencies import get_current_business, get_current_user, get_db
from app.models import Business, User
from app.schemas import PlanOut, SubscriptionOut, SubscriptionSelectRequest
from app.services.subscription import (
    get_all_plans,
    get_subscription_for_business,
    select_plan_for_business,
)

router = APIRouter()


@router.get("/plans", response_model=List[PlanOut])
def list_plans(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[PlanOut]:
    _ = current_user  # ensures auth
    return get_all_plans(db)


@router.get("/subscription", response_model=SubscriptionOut)
def get_current_subscription(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SubscriptionOut:
    _ = current_user  # ensures auth
    subscription = get_subscription_for_business(db, current_business)
    if subscription is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No subscription found for this business.",
        )
    return SubscriptionOut.model_validate(subscription)


@router.post("/subscription/select", response_model=SubscriptionOut)
def select_subscription_plan(
    payload: SubscriptionSelectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SubscriptionOut:
    _ = current_user  # ensures auth
    try:
        subscription = select_plan_for_business(db, current_business, payload.plan_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    return SubscriptionOut.model_validate(subscription)

