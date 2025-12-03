from __future__ import annotations

import json
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_business, get_current_user, require_phone_feature
from app.models import PhoneAgentConfig
from app.schemas import (
    PhoneAgentConfigCreate,
    PhoneAgentConfigOut,
    PhoneAgentKnowledge,
    PhoneCallOut,
    PhoneCallWithTranscriptOut,
    PhoneDebugSimulateCallRequest,
    PhoneKnowledgeEntryCreate,
    PhoneKnowledgeEntryOut,
    PhoneOrderCreate,
    PhoneOrderOut,
    PhoneTranscriptOut,
    PhoneSimulateRequest,
    PhoneSimulateResponse,
)
from app.services.phone_agent import (
    create_phone_knowledge_entry,
    create_phone_order,
    debug_simulate_phone_call,
    delete_phone_knowledge_entry,
    get_phone_agent_config,
    get_phone_call_with_transcript,
    list_phone_calls_for_business,
    list_phone_knowledge_entries,
    list_phone_orders_for_business,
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
    return _serialize_config(config)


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

    return _serialize_config(config)


@router.get("/agent", response_model=PhoneAgentConfigOut)
def get_phone_agent(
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
    return _serialize_config(config)


@router.put("/agent", response_model=PhoneAgentConfigOut)
def update_phone_agent(
    payload: PhoneAgentConfigCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneAgentConfigOut:
    _ = current_user
    config = upsert_phone_agent_config(db, current_business, payload)
    return _serialize_config(config)


@router.get("/knowledge", response_model=List[PhoneKnowledgeEntryOut])
def list_phone_knowledge(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> List[PhoneKnowledgeEntryOut]:
    _ = current_user
    entries = list_phone_knowledge_entries(db, current_business)
    return [_serialize_knowledge_entry(entry) for entry in entries]


@router.post("/knowledge", response_model=PhoneKnowledgeEntryOut, status_code=status.HTTP_201_CREATED)
def create_phone_knowledge(
    payload: PhoneKnowledgeEntryCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneKnowledgeEntryOut:
    _ = current_user
    entry = create_phone_knowledge_entry(db, current_business, payload)
    return _serialize_knowledge_entry(entry)


@router.delete(
    "/knowledge/{entry_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_phone_knowledge(
    entry_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> Response:
    _ = current_user
    entry = delete_phone_knowledge_entry(db, current_business, entry_id)
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Knowledge entry not found.",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/calls", response_model=List[PhoneCallOut])
def list_phone_calls(
    limit: int = 50,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> List[PhoneCallOut]:
    _ = current_user
    calls = list_phone_calls_for_business(db, current_business, limit=limit, status=status)
    return [_serialize_call(call) for call in calls]


@router.get("/calls/{call_id}", response_model=PhoneCallWithTranscriptOut)
def get_phone_call(
    call_id: UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneCallWithTranscriptOut:
    _ = current_user
    call, transcript, orders = get_phone_call_with_transcript(db, current_business, call_id)
    if call is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Phone call not found.",
        )
    return _serialize_call_with_transcript(call, transcript, orders)


@router.post(
    "/calls/debug-simulate",
    response_model=PhoneCallWithTranscriptOut,
    status_code=status.HTTP_201_CREATED,
)
def debug_simulate_call(
    payload: PhoneDebugSimulateCallRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneCallWithTranscriptOut:
    _ = current_user
    try:
        call, transcript, order = debug_simulate_phone_call(db, current_business, payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    orders = [order] if order is not None else []
    return _serialize_call_with_transcript(call, transcript, orders)


@router.post("/orders", response_model=PhoneOrderOut, status_code=status.HTTP_201_CREATED)
def create_phone_order_endpoint(
    payload: PhoneOrderCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneOrderOut:
    _ = current_user
    try:
        order = create_phone_order(db, current_business, payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    return _serialize_order(order)


@router.get("/orders", response_model=List[PhoneOrderOut])
def list_phone_orders(
    limit: int = 50,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> List[PhoneOrderOut]:
    _ = current_user
    orders = list_phone_orders_for_business(db, current_business, limit=limit, status=status)
    return [_serialize_order(order) for order in orders]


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


def _serialize_config(config: PhoneAgentConfig) -> PhoneAgentConfigOut:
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
            "opening_hour": config.opening_hour,
            "closing_hour": config.closing_hour,
            "timezone": config.timezone,
            "order_notification_email": config.order_notification_email,
            "order_webhook_url": config.order_webhook_url,
            "created_at": config.created_at,
            "updated_at": config.updated_at,
        }
    )


def _serialize_knowledge_entry(entry) -> PhoneKnowledgeEntryOut:
    return PhoneKnowledgeEntryOut.model_validate(
        {
            "id": entry.id,
            "title": entry.title,
            "content": entry.content,
            "category": entry.category,
            "source": entry.source,
            "metadata": entry.metadata_json,
            "is_active": entry.is_active,
            "created_at": entry.created_at,
            "updated_at": getattr(entry, "updated_at", None),
        }
    )


def _serialize_call(call) -> PhoneCallOut:
    return PhoneCallOut.model_validate(
        {
            "id": call.id,
            "status": call.status,
            "direction": call.direction,
            "caller_name": call.caller_name,
            "caller_phone": call.caller_phone,
            "intent": call.intent,
            "outcome": call.outcome,
            "summary": call.summary,
            "notes": call.notes,
            "recording_url": call.recording_url,
            "started_at": call.started_at,
            "ended_at": call.ended_at,
            "duration_seconds": call.duration_seconds,
            "created_at": call.created_at,
            "updated_at": call.updated_at,
        }
    )


def _serialize_transcript(transcript) -> Optional[PhoneTranscriptOut]:
    if transcript is None:
        return None
    return PhoneTranscriptOut.model_validate(
        {
            "id": transcript.id,
            "phone_call_id": transcript.phone_call_id,
            "transcript_text": transcript.transcript_text,
            "segments": transcript.segments_json,
            "analysis": transcript.analysis_json,
            "ai_summary": transcript.ai_summary,
            "sentiment": transcript.sentiment,
            "created_at": transcript.created_at,
            "updated_at": transcript.updated_at,
        }
    )


def _serialize_order(order) -> PhoneOrderOut:
    return PhoneOrderOut.model_validate(
        {
            "id": order.id,
            "phone_call_id": order.phone_call_id,
            "order_number": order.order_number,
            "customer_name": order.customer_name,
            "customer_phone": order.customer_phone,
            "customer_email": order.customer_email,
            "status": order.status,
            "order_source": order.order_source,
            "items": order.items_json,
            "metadata": order.metadata_json,
            "total_amount_cents": order.total_amount_cents,
            "currency": order.currency,
            "notification_status": order.notification_status,
            "webhook_status": order.webhook_status,
            "scheduled_at": order.scheduled_at,
            "notes": order.notes,
            "created_at": order.created_at,
            "updated_at": order.updated_at,
        }
    )


def _serialize_call_with_transcript(
    call,
    transcript,
    orders,
) -> PhoneCallWithTranscriptOut:
    call_payload = _serialize_call(call).model_dump()
    call_payload.update(
        {
            "transcript": _serialize_transcript(transcript),
            "orders": [_serialize_order(order) for order in orders],
        }
    )
    return PhoneCallWithTranscriptOut.model_validate(call_payload)



