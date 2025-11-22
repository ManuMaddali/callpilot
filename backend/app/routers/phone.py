from __future__ import annotations

import json
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_business, get_current_user, require_phone_feature
from app.models import PhoneAgentConfig
from app.schemas import (
    PhoneAgentConfigCreate,
    PhoneAgentConfigOut,
    PhoneAgentKnowledge,
    PhoneSimulateRequest,
    PhoneSimulateResponse,
)
from app.services.phone_agent import (
    get_phone_agent_config,
    simulate_phone_answer,
    upsert_phone_agent_config,
)

router = APIRouter(prefix="/phone", tags=["phone"], dependencies=[Depends(require_phone_feature)])


@router.post("/context", response_model=PhoneAgentConfigOut)
def set_phone_agent_context(
    payload: PhoneAgentConfigCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneAgentConfigOut:
    _ = current_user
    config = upsert_phone_agent_config(db, current_business, payload)
    return PhoneAgentConfigOut.model_validate(
        {
            "id": config.id,
            "language": config.language,
            "voice_style": config.voice_style,
            "greeting": config.greeting,
            "closing": config.closing,
            "fallback_message": config.fallback_message,
            "instructions": config.instructions,
            "knowledge": _parse_knowledge(config),
            "created_at": config.created_at,
            "updated_at": config.updated_at,
        }
    )


@router.get("/context", response_model=PhoneAgentConfigOut)
def get_phone_agent_context(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneAgentConfigOut:
    _ = current_user
    config = get_phone_agent_config(db, current_business)
    if config is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Phone agent configuration not found for this business.",
        )

    return PhoneAgentConfigOut.model_validate(
        {
            "id": config.id,
            "language": config.language,
            "voice_style": config.voice_style,
            "greeting": config.greeting,
            "closing": config.closing,
            "fallback_message": config.fallback_message,
            "instructions": config.instructions,
            "knowledge": _parse_knowledge(config),
            "created_at": config.created_at,
            "updated_at": config.updated_at,
        }
    )


@router.post("/simulate", response_model=PhoneSimulateResponse)
def simulate_phone(
    payload: PhoneSimulateRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneSimulateResponse:
    _ = current_user
    try:
        answer = simulate_phone_answer(db, current_business, payload)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    return PhoneSimulateResponse(answer=answer)


def _parse_knowledge(config: PhoneAgentConfig) -> Optional[PhoneAgentKnowledge]:
    if not config.knowledge_json:
        return None
    try:
        raw: Dict[str, Any] = json.loads(config.knowledge_json)
        if isinstance(raw, dict):
            return PhoneAgentKnowledge(**raw)
    except json.JSONDecodeError:
        return None
    return None



