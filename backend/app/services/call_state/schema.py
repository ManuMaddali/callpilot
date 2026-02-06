from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

CallUrgency = Literal["emergency", "same_day", "routine"]


class ServiceAddress(BaseModel):
    model_config = ConfigDict(extra="forbid")

    street: Optional[str] = None
    unit: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip: Optional[str] = None


class ToolEvent(BaseModel):
    model_config = ConfigDict(extra="allow")

    name: str
    payload: dict = Field(default_factory=dict)
    status: Optional[str] = None
    created_at: Optional[str] = None


class CallState(BaseModel):
    model_config = ConfigDict(extra="allow")

    caller_name: Optional[str] = None
    callback_number: Optional[str] = None
    service_address: ServiceAddress = Field(default_factory=ServiceAddress)
    address_freeform: Optional[str] = None
    address_confirmed: bool = False
    pending_address_confirmation: Optional[str] = None
    issue_summary: Optional[str] = None
    issue_details: Optional[str] = None
    symptoms_tags: List[str] = Field(default_factory=list)
    urgency: Optional[CallUrgency] = None
    emergency_triggers_detected: List[str] = Field(default_factory=list)
    mitigation_given: List[str] = Field(default_factory=list)
    availability_window: Optional[str] = None
    access_notes: Optional[str] = None
    dispatch_ready: bool = False
    missing_fields: List[str] = Field(default_factory=list)
    tool_events: List[ToolEvent] = Field(default_factory=list)
    last_confirmed_summary: Optional[str] = None
    transcript_ref: Optional[str] = None


def normalize_urgency(value: Optional[str]) -> Optional[CallUrgency]:
    if value is None:
        return None
    normalized = str(value).strip().lower()
    if not normalized:
        return None
    mapping = {
        "emergency": "emergency",
        "same_day": "same_day",
        "routine": "routine",
        "urgent": "same_day",
        "normal": "routine",
        "standard": "routine",
    }
    return mapping.get(normalized)
