from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_business, get_current_user
from app.models import PhoneAgentConfig, PhoneCall, PhoneOrder, PhoneOrderItem
from app.schemas.phone_usage import PhoneUsageResponse
from app.services.phone_usage import build_usage_snapshot
from app.schemas import (
    CallTraceCallDetailOut,
    CallTraceCallListItemOut,
    PhoneAgentConfigCreate,
    PhoneAgentConfigOut,
    PhoneAgentHoursUpdate,
    PhoneAgentKnowledge,
    PhoneAgentActivationUpdate,
  PhoneAnalyticsOverviewResponse,
    PhoneCallOut,
    PhoneCallWithTranscriptOut,
    PhoneDebugSimulateCallRequest,
    PhoneKnowledgeEntryCreate,
    PhoneKnowledgeEntryOut,
    PhoneOrderCreate,
    PhoneTranscriptOut,
    PhoneSimulateRequest,
    PhoneSimulateResponse,
)
from app.schemas.phone_orders import PhoneOrderOut, serialize_phone_order
from app.services.phone_agent import (
    create_phone_knowledge_entry,
    debug_simulate_phone_call,
    delete_phone_knowledge_entry,
    get_phone_agent_config,
    get_or_create_phone_agent_config,
    export_calltrace_call_text_for_business,
    get_calltrace_call_detail_for_business,
    get_phone_call_with_transcript,
    list_phone_calls_for_business,
    list_calltrace_calls_for_business,
    list_phone_knowledge_entries,
    simulate_phone_answer,
    upsert_phone_agent_config,
)
from app.services.plumber_safe_fields import extract_plumber_safe_fields
from app.services.twilio_phone import normalize_phone_number

# NOTE: The plumber funnel is phone-first. We do not gate phone APIs behind
# legacy subscription/Stripe feature flags.
router = APIRouter(prefix="/phone", tags=["phone"])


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


@router.patch("/agent/activation", response_model=PhoneAgentConfigOut)
def update_phone_agent_activation(
    payload: PhoneAgentActivationUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneAgentConfigOut:
    _ = current_user
    config = get_or_create_phone_agent_config(db, current_business)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one activation field must be provided.",
        )
    if "activation_status" in updates:
        activation_status = (updates.get("activation_status") or "").strip().lower()
        if activation_status not in {"paused", "test", "active"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="activation_status must be paused, test, or active.",
            )
        config.activation_status = activation_status
    if "test_allowlist" in updates:
        raw_allowlist = updates.get("test_allowlist") or []
        if not isinstance(raw_allowlist, list):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="test_allowlist must be a list.")
        normalized_allowlist = []
        for raw in raw_allowlist:
            normalized = normalize_phone_number(raw)
            if not normalized:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="test_allowlist must contain valid E.164 numbers.",
                )
            normalized_allowlist.append(normalized)
        config.test_allowlist_json = normalized_allowlist
    if "forward_to_number" in updates:
        forward_to = updates.get("forward_to_number")
        if forward_to:
            normalized_forward = normalize_phone_number(forward_to)
            if not normalized_forward:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="forward_to_number must be a valid E.164 number.",
                )
            config.forward_to_number = normalized_forward
        else:
            config.forward_to_number = None
    if "not_active_message" in updates:
        config.not_active_message = updates.get("not_active_message")
    if "is_disabled" in updates:
        config.is_disabled = bool(updates.get("is_disabled"))
    db.add(config)
    db.commit()
    db.refresh(config)
    return _serialize_config(config)


@router.patch("/agent/hours", response_model=PhoneAgentConfigOut)
def update_phone_agent_hours(
    payload: PhoneAgentHoursUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneAgentConfigOut:
    _ = current_user
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one hours field must be provided.",
        )
    config = get_or_create_phone_agent_config(db, current_business)
    for field, value in updates.items():
        if value is not None:
            setattr(config, field, value)
    db.add(config)
    db.commit()
    db.refresh(config)
    return _serialize_config(config)


@router.get("/usage", response_model=PhoneUsageResponse)
def get_phone_usage(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneUsageResponse:
    _ = current_user

    snapshot = build_usage_snapshot(used_seconds=0)
    stmt = (
        select(func.coalesce(func.sum(PhoneCall.duration_seconds), 0))
        .where(
            PhoneCall.business_id == current_business.id,
            PhoneCall.direction == "inbound",
            PhoneCall.started_at >= snapshot.period_start,
            PhoneCall.started_at < snapshot.period_end,
        )
    )
    used_seconds = int(db.scalar(stmt) or 0)
    snapshot = build_usage_snapshot(used_seconds=used_seconds)
    return PhoneUsageResponse(
        period_start=snapshot.period_start,
        period_end=snapshot.period_end,
        included_minutes=snapshot.included_minutes,
        used_minutes=snapshot.used_minutes,
        remaining_included_minutes=snapshot.remaining_included_minutes,
        overage_minutes=snapshot.overage_minutes,
        projected_overage_cost=snapshot.projected_overage_cost,
        percent_included_used=snapshot.percent_included_used,
    )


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


@router.get("/calltrace/calls", response_model=List[CallTraceCallListItemOut])
def list_calltrace_calls(
    limit: int = 50,
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> List[CallTraceCallListItemOut]:
    _ = current_user
    rows = list_calltrace_calls_for_business(
        db,
        current_business,
        limit=limit,
        status=status,
        search=search,
    )
    return [CallTraceCallListItemOut.model_validate(row) for row in rows]


@router.get("/calltrace/calls/{call_id}", response_model=CallTraceCallDetailOut)
def get_calltrace_call_detail(
    call_id: UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> CallTraceCallDetailOut:
    _ = current_user
    payload = get_calltrace_call_detail_for_business(db, current_business, call_id)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Phone call not found.",
        )
    return CallTraceCallDetailOut.model_validate(payload)


@router.get("/calltrace/calls/{call_id}/export")
def export_calltrace_call(
    call_id: UUID,
    redact: bool = True,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> Response:
    """Download one call as a readable text file for debugging."""
    _ = current_user
    text = export_calltrace_call_text_for_business(
        db,
        current_business,
        call_id,
        redact_phone_numbers=redact,
    )
    if text is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Phone call not found.",
        )
    filename = f"calltrace-{str(call_id)[:8]}.txt"
    return Response(
        content=text,
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/analytics/overview", response_model=PhoneAnalyticsOverviewResponse)
def get_phone_analytics_overview(
    range: str = "7d",
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    current_business=Depends(get_current_business),
) -> PhoneAnalyticsOverviewResponse:
    _ = current_user
    if range not in {"7d", "30d"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="range must be '7d' or '30d'.",
        )
    days = 7 if range == "7d" else 30
    now = datetime.now(tz=timezone.utc)
    since = now - timedelta(days=days)

    calls_stmt = (
        select(PhoneCall)
        .where(
            PhoneCall.business_id == current_business.id,
            PhoneCall.created_at >= since,
        )
        .order_by(PhoneCall.created_at.desc())
    )
    calls = list(db.scalars(calls_stmt))

    total_calls = len(calls)
    missed_calls = sum(1 for call in calls if call.status == "missed")
    completed_calls = sum(1 for call in calls if call.status == "completed")
    emergency_calls = 0
    durations: List[int] = []
    for call in calls:
        derived = _extract_plumber_safe_fields(call)
        urgency = derived.get("urgency")
        if isinstance(urgency, str) and urgency.strip().lower() == "emergency":
            emergency_calls += 1
        elif not urgency:
            intent_text = (call.intent or "") + " " + (call.outcome or "")
            if any(keyword in intent_text.lower() for keyword in ("emergency", "urgent")):
                emergency_calls += 1
        if call.duration_seconds is not None:
            durations.append(call.duration_seconds)

    avg_duration_seconds = (sum(durations) / len(durations)) if durations else None

    recent_calls = [_serialize_call(call) for call in calls[:5]]

    return PhoneAnalyticsOverviewResponse.model_validate(
        {
            "range": range,
            "total_calls": total_calls,
            "missed_calls": missed_calls,
            "completed_calls": completed_calls,
            "emergency_calls": emergency_calls,
            "avg_duration_seconds": avg_duration_seconds,
            "recent_calls": [call.model_dump() for call in recent_calls],
        }
    )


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
            "vertical_type": config.vertical_type,
            "vertical_config_json": config.vertical_config_json,
            "twilio_phone_number": config.twilio_phone_number,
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
            "activation_status": config.activation_status,
            "test_allowlist": config.test_allowlist_json,
            "forward_to_number": config.forward_to_number,
            "not_active_message": config.not_active_message,
            "is_disabled": config.is_disabled,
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
    safe_fields = extract_plumber_safe_fields(call)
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
            "service_address": safe_fields.get("service_address"),
            "issue_summary": safe_fields.get("issue_summary"),
            "urgency": safe_fields.get("urgency"),
            "after_hours": safe_fields.get("after_hours"),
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
    return serialize_phone_order(order)


def _serialize_call_with_transcript(
    call,
    transcript,
    orders,
) -> PhoneCallWithTranscriptOut:
    serialized_transcript = _serialize_transcript(transcript)
    if serialized_transcript is None and isinstance(call.metadata_json, dict):
        metadata = call.metadata_json
        transcript_text = metadata.get("transcript_text")
        transcript_segments = metadata.get("transcript")
        if isinstance(transcript_text, str) or isinstance(transcript_segments, list):
            synthesized_segments = None
            if isinstance(transcript_segments, list):
                synthesized_segments = []
                for segment in transcript_segments:
                    if isinstance(segment, dict):
                        role = segment.get("role")
                        text = segment.get("text")
                        if isinstance(role, str) or isinstance(text, str):
                            synthesized_segments.append(
                                {
                                    "speaker": role if isinstance(role, str) else "agent",
                                    "text": text if isinstance(text, str) else "",
                                }
                            )
            serialized_transcript = PhoneTranscriptOut.model_validate(
                {
                    "id": 0,
                    "phone_call_id": call.id,
                    "transcript_text": transcript_text if isinstance(transcript_text, str) else None,
                    "segments": synthesized_segments,
                    "analysis": metadata.get("analysis") if isinstance(metadata.get("analysis"), dict) else None,
                    "ai_summary": call.summary,
                    "sentiment": None,
                    "created_at": call.created_at,
                    "updated_at": call.updated_at,
                }
            )

    call_payload = _serialize_call(call).model_dump()
    call_payload.update(
        {
            "transcript": serialized_transcript,
            "orders": [_serialize_order(order) for order in orders],
        }
    )
    return PhoneCallWithTranscriptOut.model_validate(call_payload)


