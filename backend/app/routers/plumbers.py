from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_business, get_current_user
from app.models import Business
from app.schemas import PlumberOnboardingRequest, PlumberOnboardingResponse
from app.services.phone_agent import get_or_create_phone_agent_config

router = APIRouter(
    prefix="/plumbers",
    tags=["plumbers"],
    dependencies=[Depends(get_current_user)],
)


@router.put("/onboarding", response_model=PlumberOnboardingResponse, status_code=status.HTTP_200_OK)
def upsert_plumber_onboarding(
    payload: PlumberOnboardingRequest,
    db: Session = Depends(get_db),
    current_business: Business = Depends(get_current_business),
) -> PlumberOnboardingResponse:
    config = get_or_create_phone_agent_config(db, current_business)

    current_business.name = payload.business_name
    current_business.phone = payload.business_phone
    current_business.category = "plumber"
    current_business.onboarding_complete = True

    config.vertical_type = "plumber"
    if payload.opening_hour is not None:
        config.opening_hour = payload.opening_hour
    if payload.closing_hour is not None:
        config.closing_hour = payload.closing_hour

    existing_config = config.vertical_config_json if isinstance(config.vertical_config_json, dict) else {}
    existing_config.update(
        {
            "service_zip": payload.service_zip,
            "after_hours": payload.after_hours,
            "preferred_contact": payload.preferred_contact,
        }
    )
    config.vertical_config_json = existing_config

    db.add(current_business)
    db.add(config)
    db.commit()
    db.refresh(config)
    db.refresh(current_business)

    return PlumberOnboardingResponse(
        ok=True,
        business_id=current_business.id,
        phone_agent_config_id=config.id,
    )
