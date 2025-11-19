from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.dependencies import get_current_business, get_current_user, get_db
from app.models import Business
from app.schemas import BrandSettingsResponse, BrandSettingsUpdate

router = APIRouter(
    prefix="/api/business",
    tags=["business"],
    dependencies=[Depends(get_current_user)],
)


@router.get("/brand-settings", response_model=BrandSettingsResponse, status_code=status.HTTP_200_OK)
def get_brand_settings(
    current_business: Business = Depends(get_current_business),
) -> BrandSettingsResponse:
    """Return brand settings for the authenticated business."""
    return BrandSettingsResponse.model_validate(current_business)


@router.put("/brand-settings", response_model=BrandSettingsResponse, status_code=status.HTTP_200_OK)
def update_brand_settings(
    payload: BrandSettingsUpdate,
    db: Session = Depends(get_db),
    current_business: Business = Depends(get_current_business),
) -> BrandSettingsResponse:
    """Update brand settings for the authenticated business."""
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if value is not None:
            setattr(current_business, field, value)

    db.add(current_business)
    db.commit()
    db.refresh(current_business)

    return BrandSettingsResponse.model_validate(current_business)

