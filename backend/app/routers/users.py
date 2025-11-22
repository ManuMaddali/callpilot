from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.dependencies import (
    ADMIN_ROLES,
    OWNER_ROLES,
    get_current_business,
    get_current_user,
    get_db,
    require_business_role,
)
from app.models import Business, User
from app.schemas import BusinessResponse, MeResponse, UserResponse
from app.schemas.admin import BusinessUserListResponse, BusinessUserSummary
from app.services import admin_service

router = APIRouter(tags=["users"])


@router.get("/me", response_model=MeResponse)
def read_me(
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> MeResponse:
    """Return the authenticated user's profile and primary business."""
    return MeResponse(
        user=UserResponse.model_validate(current_user),
        business=BusinessResponse.model_validate(current_business),
    )


@router.get("/business/users", response_model=BusinessUserListResponse)
def list_current_business_users(
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
    db: Session = Depends(get_db),
) -> BusinessUserListResponse:
    """Return the roster for the authenticated business."""
    if current_user.role not in ADMIN_ROLES:
        guard = require_business_role(OWNER_ROLES)
        guard(
            current_user=current_user,
            current_business=current_business,
            db=db,
        )

    items = [
        BusinessUserSummary(**payload)
        for payload in admin_service.list_business_users(db, current_business.id)
    ]
    return BusinessUserListResponse(items=items)


