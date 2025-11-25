from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.dependencies import (
    OWNER_ROLES,
    STAFF_ROLES,
    get_current_business,
    get_current_user,
    get_db,
    require_business_role,
)
from app.models import Business, BusinessProfile
from app.schemas import (
    BusinessProfileResponse,
    BusinessProfileUpsert,
    BusinessVerticalType,
    OnboardingStatusResponse,
    OnboardingTaglineRequest,
    OnboardingTaglineResponse,
)
from app.services.onboarding_ai import generate_onboarding_tagline

router = APIRouter(
    prefix="/onboarding",
    tags=["onboarding"],
    dependencies=[Depends(get_current_user)],
)


def _coerce_vertical(value: str | None) -> BusinessVerticalType | None:
    if not value:
        return None
    try:
        return BusinessVerticalType(value)
    except ValueError:
        return BusinessVerticalType.other


def _serialize_profile(profile: BusinessProfile | None, business_id: int) -> BusinessProfileResponse:
    if not profile:
        return BusinessProfileResponse(business_id=business_id)
    return BusinessProfileResponse.model_validate(profile)


@router.get("/status", response_model=OnboardingStatusResponse, status_code=status.HTTP_200_OK)
def get_onboarding_status(
    current_business: Business = Depends(get_current_business),
    db: Session = Depends(get_db),
) -> OnboardingStatusResponse:
    profile = (
        db.query(BusinessProfile)
        .filter(BusinessProfile.business_id == current_business.id)
        .first()
    )
    return OnboardingStatusResponse(
        onboarding_complete=current_business.onboarding_complete,
        vertical_type=_coerce_vertical(profile.vertical_type) if profile else None,
        city=profile.city if profile else None,
        has_profile=profile is not None,
    )


@router.get("/profile", response_model=BusinessProfileResponse, status_code=status.HTTP_200_OK)
def get_onboarding_profile(
    _: object = Depends(require_business_role(STAFF_ROLES)),
    db: Session = Depends(get_db),
    current_business: Business = Depends(get_current_business),
) -> BusinessProfileResponse:
    profile = (
        db.query(BusinessProfile)
        .filter(BusinessProfile.business_id == current_business.id)
        .first()
    )
    return _serialize_profile(profile, current_business.id)


@router.post("/profile", response_model=BusinessProfileResponse, status_code=status.HTTP_200_OK)
def upsert_onboarding_profile(
    payload: BusinessProfileUpsert,
    db: Session = Depends(get_db),
    current_business: Business = Depends(get_current_business),
    _: object = Depends(require_business_role(OWNER_ROLES)),
) -> BusinessProfileResponse:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one profile field must be provided.",
        )

    profile = (
        db.query(BusinessProfile)
        .filter(BusinessProfile.business_id == current_business.id)
        .first()
    )

    if not profile:
        profile = BusinessProfile(business_id=current_business.id)

    for field, value in updates.items():
        if isinstance(value, BusinessVerticalType):
            value = value.value
        setattr(profile, field, value)

    db.add(profile)
    if not current_business.onboarding_complete:
        current_business.onboarding_complete = True
        db.add(current_business)

    db.commit()
    db.refresh(profile)
    db.refresh(current_business)

    return _serialize_profile(profile, current_business.id)


@router.post(
    "/tagline",
    response_model=OnboardingTaglineResponse,
    status_code=status.HTTP_200_OK,
)
def create_tagline(
    payload: OnboardingTaglineRequest,
    current_business: Business = Depends(get_current_business),
    _: object = Depends(require_business_role(STAFF_ROLES)),
) -> OnboardingTaglineResponse:
    try:
        tagline = generate_onboarding_tagline(
            business=current_business,
            payload=payload,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return OnboardingTaglineResponse(tagline=tagline)



