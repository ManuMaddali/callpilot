from __future__ import annotations

from fastapi import APIRouter, Depends

from app.dependencies import get_current_business, get_current_user
from app.models import Business, User
from app.schemas import BusinessResponse, MeResponse, UserResponse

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


