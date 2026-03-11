from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_business, get_current_user
from app.models import Business, PhoneAgentConfig
from app.schemas import PlumberOnboardingRequest, PlumberOnboardingResponse
from app.services.phone_agent import get_or_create_phone_agent_config
from app.services.plumber_sms_templates import build_opt_in_confirmation_sms
from app.services.sms_service import send_sms
from app.services.twilio_phone import normalize_phone_number
from app.logger import get_logger

logger = get_logger(__name__)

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
    normalized_business_phone = normalize_phone_number(payload.business_phone)
    if not normalized_business_phone:
        raise HTTPException(status_code=400, detail="business_phone must be a valid phone number.")
    current_business.phone = normalized_business_phone
    current_business.category = "plumber"
    current_business.onboarding_complete = True

    config.vertical_type = "plumber"
    if payload.opening_hour is not None:
        config.opening_hour = payload.opening_hour
    if payload.closing_hour is not None:
        config.closing_hour = payload.closing_hour

    if payload.twilio_phone_number is not None:
        raw_twilio = (payload.twilio_phone_number or "").strip()
        if raw_twilio:
            normalized_twilio = normalize_phone_number(raw_twilio)
            if not normalized_twilio:
                raise HTTPException(
                    status_code=400,
                    detail="twilio_phone_number must be a valid phone number (E.164 preferred, e.g. +15551234567).",
                )
            existing = (
                db.query(PhoneAgentConfig)
                .filter(PhoneAgentConfig.twilio_phone_number == normalized_twilio, PhoneAgentConfig.business_id != current_business.id)
                .first()
            )
            if existing is not None:
                raise HTTPException(status_code=409, detail="That Twilio number is already assigned to another business.")
            config.twilio_phone_number = normalized_twilio
        else:
            config.twilio_phone_number = None

    existing_config = config.vertical_config_json if isinstance(config.vertical_config_json, dict) else {}
    existing_config.update(
        {
            "service_zip": payload.service_zip,
            "after_hours": payload.after_hours,
            "preferred_contact": payload.preferred_contact,
        }
    )
    # Store owner SMS destination in the nested sms config so the call-summary sender can find it.
    if payload.owner_sms_phone is not None:
        raw_owner_sms = (payload.owner_sms_phone or "").strip()
        sms_dict = existing_config.get("sms") if isinstance(existing_config.get("sms"), dict) else {}
        if raw_owner_sms:
            normalized_owner_sms = normalize_phone_number(raw_owner_sms)
            if not normalized_owner_sms:
                raise HTTPException(
                    status_code=400,
                    detail="owner_sms_phone must be a valid phone number (E.164 preferred, e.g. +15551234567).",
                )
            sms_dict = {**sms_dict, "owner_phone": normalized_owner_sms}
        else:
            # Allow clearing; downstream falls back to business.phone if needed.
            sms_dict = {k: v for k, v in sms_dict.items() if k != "owner_phone"}
        existing_config["sms"] = sms_dict
    config.vertical_config_json = existing_config

    db.add(current_business)
    db.add(config)
    db.commit()
    db.refresh(config)
    db.refresh(current_business)

    # ── A2P 10DLC opt-in confirmation SMS ──────────────────────────
    # Send once on first activation so the owner knows they're enrolled
    # and carriers see a compliant opt-in message.
    sms_dest = None
    sms_config = config.vertical_config_json if isinstance(config.vertical_config_json, dict) else {}
    sms_section = sms_config.get("sms") if isinstance(sms_config.get("sms"), dict) else {}
    sms_dest = sms_section.get("owner_phone") or current_business.phone
    if sms_dest and not sms_section.get("opt_in_sent"):
        try:
            body = build_opt_in_confirmation_sms(current_business.name or "Your Business")
            sid = send_sms(sms_dest, body)
            if sid:
                sms_section["opt_in_sent"] = True
                sms_section["opt_in_sid"] = sid
                sms_config["sms"] = sms_section
                config.vertical_config_json = sms_config
                db.add(config)
                db.commit()
                logger.info("Plumber opt-in SMS sent", extra={"business_id": current_business.id, "sid": sid})
        except Exception:
            logger.exception("Failed to send plumber opt-in SMS", extra={"business_id": current_business.id})

    return PlumberOnboardingResponse(
        ok=True,
        business_id=current_business.id,
        phone_agent_config_id=config.id,
    )
