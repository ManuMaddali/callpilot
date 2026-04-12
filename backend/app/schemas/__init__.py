from __future__ import annotations

from datetime import datetime, time
from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.phone_orders import PhoneOrderItemOut, PhoneOrderOut

from app.schemas.social import (
    CampaignGoalsRequest,
    CampaignGoalsResponse,
    SocialMediaAnalyzeRequest,
    SocialMediaAnalyzeResponse,
    SocialVideoCreate,
    SocialVideoRead,
)


class SignupRequest(BaseModel):
    """Request body for creating a new user and business."""

    email: str = Field(..., description="User email address")
    password: str = Field(..., min_length=8, description="Plaintext password to be hashed")
    name: Optional[str] = Field(None, description="User display name")
    business_name: str = Field(..., description="Business name")
    business_category: str = Field(..., description="Business category label")


class LoginRequest(BaseModel):
    """Request body for authenticating an existing user."""

    email: str = Field(..., description="User email address")
    password: str = Field(..., description="Plaintext password")


class InviteAcceptRequest(BaseModel):
    """Request body for accepting an invite-only signup."""

    token: str = Field(..., description="Opaque invite token")
    password: str = Field(..., min_length=10, description="Plaintext password")
    name: Optional[str] = Field(None, description="Optional display name")


class ResetPasswordRequest(BaseModel):
    """Request body for resetting a user password."""

    email: str = Field(..., description="User email address")
    new_password: str = Field(..., min_length=8, description="New plaintext password")


class UserResponse(BaseModel):
    """Basic user details exposed via the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: Optional[str]
    role: str
    created_at: datetime


class BusinessResponse(BaseModel):
    """Business details exposed via the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str
    is_active: bool
    onboarding_complete: bool
    brand_tone: Optional[str]
    brand_description: Optional[str]
    brand_voice: Optional[str]
    reply_length_preference: Optional[str]
    default_reply_signature: Optional[str]


class BusinessVerticalType(str, Enum):
    restaurant = "restaurant"
    barbershop = "barbershop"
    nail_salon = "nail_salon"
    other = "other"


class BrandSettingsUpdate(BaseModel):
    """Payload for updating business brand settings."""

    brand_tone: Optional[str] = None
    brand_description: Optional[str] = None
    brand_voice: Optional[str] = None
    reply_length_preference: Optional[str] = None
    default_reply_signature: Optional[str] = None


class BrandSettingsResponse(BaseModel):
    """Representation of a business with its brand settings."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: Optional[str] = None
    brand_tone: Optional[str] = None
    brand_description: Optional[str] = None
    brand_voice: Optional[str] = None
    reply_length_preference: Optional[str] = None
    default_reply_signature: Optional[str] = None


class BusinessProfileResponse(BaseModel):
    """Structured onboarding profile for a business."""

    model_config = ConfigDict(from_attributes=True)

    id: Optional[int] = None
    business_id: int
    vertical_type: BusinessVerticalType = BusinessVerticalType.other
    target_audience: Optional[str] = None
    price_level: Optional[str] = None
    city: Optional[str] = None
    tagline: Optional[str] = None
    voice_casual_to_formal: Optional[int] = Field(None, ge=0, le=10)
    voice_playful_to_serious: Optional[int] = Field(None, ge=0, le=10)
    voice_luxury_to_budget: Optional[int] = Field(None, ge=0, le=10)
    voice_guardrails: Optional[str] = None
    cuisine_types: Optional[List[str]] = None
    top_dishes: Optional[List[str]] = None
    signature_dish: Optional[str] = None
    supports_dine_in: Optional[bool] = None
    supports_takeout: Optional[bool] = None
    supports_delivery: Optional[bool] = None
    core_services_barber: Optional[List[str]] = None
    vibe: Optional[str] = None
    core_services_nail: Optional[List[str]] = None
    style_keywords: Optional[List[str]] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class BusinessProfileUpsert(BaseModel):
    """Payload for creating or updating the onboarding profile."""

    vertical_type: Optional[BusinessVerticalType] = None
    target_audience: Optional[str] = None
    price_level: Optional[str] = None
    city: Optional[str] = None
    tagline: Optional[str] = None
    voice_casual_to_formal: Optional[int] = Field(None, ge=0, le=10)
    voice_playful_to_serious: Optional[int] = Field(None, ge=0, le=10)
    voice_luxury_to_budget: Optional[int] = Field(None, ge=0, le=10)
    voice_guardrails: Optional[str] = None
    cuisine_types: Optional[List[str]] = None
    top_dishes: Optional[List[str]] = None
    signature_dish: Optional[str] = None
    supports_dine_in: Optional[bool] = None
    supports_takeout: Optional[bool] = None
    supports_delivery: Optional[bool] = None
    core_services_barber: Optional[List[str]] = None
    vibe: Optional[str] = None
    core_services_nail: Optional[List[str]] = None
    style_keywords: Optional[List[str]] = None


class OnboardingStatusResponse(BaseModel):
    """Lightweight onboarding flag used to guard navigation."""

    onboarding_complete: bool
    vertical_type: Optional[BusinessVerticalType] = None
    city: Optional[str] = None
    has_profile: bool


class OnboardingTaglineRequest(BaseModel):
    vertical_type: BusinessVerticalType
    business_name: Optional[str] = None
    target_audience: Optional[str] = None
    city: Optional[str] = None
    price_level: Optional[str] = None
    vibe: Optional[str] = None


class OnboardingTaglineResponse(BaseModel):
    tagline: str


class AuthResponse(BaseModel):
    """Payload returned after successful signup or login."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse
    business: BusinessResponse


class MeResponse(BaseModel):
    """Response returned from the /me endpoint."""

    user: UserResponse
    business: BusinessResponse


class ReviewCreate(BaseModel):
    """Payload for creating a manual review entry."""

    rating: int = Field(..., ge=1, le=5, description="Review rating between 1 and 5 stars.")
    author_name: Optional[str] = Field(None, description="Name of the review author.")
    content: str = Field(..., description="Full review text content.")
    source: Optional[str] = Field("manual", description="Origin of the review content.")


class ReviewAIReplyRequest(BaseModel):
    """Customization options for generating an AI reply."""

    tone: Optional[str] = Field(None, description="Desired tone for the reply, e.g. friendly or formal.")
    instructions: Optional[str] = Field(None, description="Additional guidance for the AI when drafting the reply.")


class ReviewReplySelectRequest(BaseModel):
    """Request body to select a preferred reply."""

    reply_id: int = Field(..., description="Identifier of the reply to mark as selected.")


class ReviewResponse(BaseModel):
    """Serialized representation of a review."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    rating: int
    author_name: Optional[str]
    content: str
    source: str
    created_at: datetime
    imported_at: datetime
    external_id: Optional[str] = None


class ReviewReplyResponse(BaseModel):
    """Serialized representation of a review reply suggestion."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    review_id: int
    content: str
    created_by: str
    created_at: datetime
    posted_at: Optional[datetime]
    is_selected: bool


class ReviewWithRepliesResponse(BaseModel):
    """Review paired with its associated replies."""

    model_config = ConfigDict(from_attributes=True)

    review: ReviewResponse
    replies: List[ReviewReplyResponse]


class GoogleIntegrationBase(BaseModel):
    """Status summary for a business's Google integration."""

    connected: bool
    email: Optional[str] = None
    last_synced_at: Optional[datetime] = None
    last_sync_status: Optional[str] = None
    total_google_reviews: int = 0
    unreplied_google_reviews: int = 0


class GoogleConnectURLResponse(BaseModel):
    """Authorization URL payload for Google OAuth."""

    auth_url: str


class GoogleCallbackResponse(BaseModel):
    """Response after successfully completing OAuth callback."""

    success: bool
    message: str


class GoogleReviewImportSummary(BaseModel):
    """Import summary for Google review sync."""

    imported: int
    updated: int
    skipped: int
    total: int


class SocialPlatform(str, Enum):
    instagram = "instagram"
    tiktok = "tiktok"
    google_business = "google_business"


class SocialContentType(str, Enum):
    caption = "caption"
    script = "script"
    idea = "idea"
    hook = "hook"
    carousel_slide = "carousel_slide"


class SocialTimeframe(str, Enum):
    daily = "daily"
    weekly = "weekly"
    monthly = "monthly"


class SocialPostBase(BaseModel):
    platform: SocialPlatform
    content_type: SocialContentType
    title: Optional[str] = None
    body: str
    hashtags: Optional[str] = None
    metadata_json: Optional[Dict[str, Any]] = None


class SocialPostCreate(SocialPostBase):
    pass


class SocialPostOut(SocialPostBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)


class SocialGenerateRequest(BaseModel):
    platforms: List[SocialPlatform]
    timeframe: SocialTimeframe
    num_posts_per_platform: int = Field(3, ge=1, le=20)
    content_purpose: Optional[str] = Field(
        None,
        description="High-level campaign goal, e.g. promote brunch, highlight new fade styles.",
    )
    include_hashtags: bool = True
    include_review_quotes: bool = True
    tone_override: Optional[str] = None
    use_reviews_from_days: Optional[int] = Field(
        None,
        description="Only use reviews from the last N days (if provided).",
    )
    save_to_db: bool = True


class SocialGenerateResponse(BaseModel):
    posts: List[SocialPostOut]


class SocialPostListResponse(BaseModel):
    items: List[SocialPostOut]
    total: int


class PhoneAgentKnowledge(BaseModel):
    hours: Optional[Dict[str, str]] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    menu_items: Optional[List[Dict[str, Any]]] = None
    services: Optional[List[Dict[str, Any]]] = None
    faqs: Optional[List[Dict[str, str]]] = None


class PhoneAgentConfigBase(BaseModel):
    language: str = "en"
    vertical_type: str = "restaurant"
    vertical_config_json: Optional[Dict[str, Any]] = None
    # Twilio number that receives inbound calls for this business (E.164).
    # This is used to map `To` -> Business when Twilio hits `/phone/twilio/inbound`.
    twilio_phone_number: Optional[str] = None
    voice_style: Optional[str] = "friendly"
    greeting: Optional[str] = None
    closing: Optional[str] = None
    fallback_message: Optional[str] = None
    instructions: Optional[str] = None
    knowledge: Optional[PhoneAgentKnowledge] = None
    opening_hour: Optional[time] = None
    closing_hour: Optional[time] = None
    timezone: Optional[str] = None
    order_notification_email: Optional[str] = None
    order_webhook_url: Optional[str] = None
    activation_status: Optional[str] = "paused"
    test_allowlist: Optional[List[str]] = None
    forward_to_number: Optional[str] = None
    not_active_message: Optional[str] = None
    is_disabled: Optional[bool] = None


class PhoneAgentConfigCreate(PhoneAgentConfigBase):
    """Used for create/update the phone agent configuration for a business."""

    pass


class PhoneAgentConfigOut(PhoneAgentConfigBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)


class PhoneAgentHoursUpdate(BaseModel):
    opening_hour: Optional[time] = None
    closing_hour: Optional[time] = None
    timezone: Optional[str] = None


class PhoneAgentActivationUpdate(BaseModel):
    activation_status: Optional[str] = None
    test_allowlist: Optional[List[str]] = None
    forward_to_number: Optional[str] = None
    not_active_message: Optional[str] = None
    is_disabled: Optional[bool] = None


class PlumberOnboardingRequest(BaseModel):
    business_name: str
    business_phone: str
    # Mobile number where the owner/on-call tech receives SMS call summaries (E.164 preferred).
    owner_sms_phone: Optional[str] = None
    # Twilio number assigned to this plumber for inbound calls (E.164). Optional during setup.
    twilio_phone_number: Optional[str] = None
    service_zip: str
    after_hours: bool
    preferred_contact: str
    opening_hour: Optional[time] = None
    closing_hour: Optional[time] = None


class PlumberOnboardingResponse(BaseModel):
    ok: bool
    business_id: int
    phone_agent_config_id: int


class PhoneKnowledgeEntryCreate(BaseModel):
    title: str
    content: str
    category: Optional[str] = None
    source: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    is_active: bool = True


class PhoneKnowledgeEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    content: str
    category: Optional[str] = None
    source: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None


class PhoneTranscriptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    phone_call_id: UUID
    transcript_text: Optional[str] = None
    segments: Optional[List[Dict[str, Any]]] = None
    analysis: Optional[Dict[str, Any]] = None
    ai_summary: Optional[str] = None
    sentiment: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class PhoneCallOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: str
    direction: str
    caller_name: Optional[str] = None
    caller_phone: Optional[str] = None
    intent: Optional[str] = None
    outcome: Optional[str] = None
    summary: Optional[str] = None
    notes: Optional[str] = None
    service_address: Optional[str] = None
    issue_summary: Optional[str] = None
    urgency: Optional[str] = None
    after_hours: Optional[bool] = None
    recording_url: Optional[str] = None
    started_at: datetime
    ended_at: Optional[datetime] = None
    duration_seconds: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class PhoneOrderCreate(BaseModel):
    phone_call_id: Optional[UUID] = None
    order_number: Optional[str] = None
    order_type: Optional[Literal["pickup", "delivery"]] = "pickup"
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_email: Optional[str] = None
    allergies: Optional[str] = None
    status: Optional[str] = None
    order_source: Optional[str] = None
    items: Optional[List[Dict[str, Any]]] = None
    metadata: Optional[Dict[str, Any]] = None
    total_amount_cents: Optional[int] = None
    currency: Optional[str] = None
    notification_status: Optional[str] = None
    webhook_status: Optional[str] = None
    scheduled_for: Optional[datetime] = None
    notes: Optional[str] = None


class PhoneCallWithTranscriptOut(PhoneCallOut):
    transcript: Optional[PhoneTranscriptOut] = None
    orders: List[PhoneOrderOut] = Field(default_factory=list)


class CallTraceCallListItemOut(BaseModel):
    id: UUID
    call_sid: Optional[str] = None
    external_call_id: Optional[str] = None
    created_at: datetime
    started_at: datetime
    ended_at: Optional[datetime] = None
    duration_seconds: Optional[int] = None
    caller_phone: Optional[str] = None
    caller_name: Optional[str] = None
    business_id: int
    business_name: str
    status: str
    outcome: Optional[str] = None
    preview: Optional[str] = None
    eval_score: Optional[int] = None
    failure_tags: List[str] = Field(default_factory=list)


class CallTraceMetadataOut(BaseModel):
    call_id: UUID
    call_sid: Optional[str] = None
    external_call_id: Optional[str] = None
    created_at: datetime
    started_at: datetime
    ended_at: Optional[datetime] = None
    duration_seconds: Optional[int] = None
    status: str
    outcome: Optional[str] = None
    caller_phone: Optional[str] = None
    caller_name: Optional[str] = None
    business_id: int
    business_name: str
    direction: str
    intent: Optional[str] = None
    summary: Optional[str] = None
    issue_summary: Optional[str] = None


class CallTraceTimelineEventOut(BaseModel):
    id: str
    timestamp: Optional[datetime] = None
    event_type: str
    label: str
    summary: str
    payload: Optional[Dict[str, Any]] = None


class CallTraceTranscriptTurnOut(BaseModel):
    id: str
    role: str
    text: str
    timestamp: Optional[datetime] = None
    source: str


class CallTraceDebugOut(BaseModel):
    call_state: Optional[Dict[str, Any]] = None
    metadata: Optional[Dict[str, Any]] = None
    transcript_ref: Optional[str] = None
    tool_event_count: int = 0
    transcript_analysis: Optional[Dict[str, Any]] = None


class CallTraceStructuredExtractionOut(BaseModel):
    caller_name: Optional[str] = None
    callback_number: Optional[str] = None
    caller_number: Optional[str] = None
    issue_summary: Optional[str] = None
    urgency: Optional[str] = None
    service_address: Optional[str] = None
    appointment_intent: Optional[str] = None
    outcome: Optional[str] = None
    disposition: Optional[str] = None
    business_name: Optional[str] = None
    language: Optional[str] = None
    status: Optional[str] = None


class CallTraceRequiredDataOut(BaseModel):
    checklist: Dict[str, bool] = Field(default_factory=dict)
    captured_count: int
    total_required: int
    all_captured: bool
    field_states: Dict[str, str] = Field(default_factory=dict)
    expected_fields: List[str] = Field(default_factory=list)
    short_call: bool = False
    insufficient_data: bool = False


class CallTraceToolUsageOut(BaseModel):
    tool_invoked: bool
    success_count: int
    failure_count: int
    successful: bool


class CallTraceLatencyOut(BaseModel):
    first_response_seconds: Optional[float] = None
    slow_first_response: bool
    max_silence_seconds: float
    long_silence: bool


class CallTraceEvalOut(BaseModel):
    overall_score: int
    task_completed: bool
    required_data: CallTraceRequiredDataOut
    tool_usage: CallTraceToolUsageOut
    latency: CallTraceLatencyOut
    context: Dict[str, Any] = Field(default_factory=dict)
    notes: List[str] = Field(default_factory=list)
    failure_tags: List[str] = Field(default_factory=list)
    top_failure_tags: List[str] = Field(default_factory=list)


class CallTraceCallDetailOut(BaseModel):
    call: CallTraceCallListItemOut
    metadata: CallTraceMetadataOut
    timeline: List[CallTraceTimelineEventOut] = Field(default_factory=list)
    transcript_turns: List[CallTraceTranscriptTurnOut] = Field(default_factory=list)
    structured_extraction: CallTraceStructuredExtractionOut
    eval: CallTraceEvalOut
    failure_tags: List[str] = Field(default_factory=list)
    debug: Optional[CallTraceDebugOut] = None


class PhoneAnalyticsOverviewResponse(BaseModel):
    range: Literal["7d", "30d"]
    total_calls: int
    missed_calls: int
    completed_calls: int
    emergency_calls: int
    avg_duration_seconds: Optional[float] = None
    recent_calls: List[PhoneCallOut] = Field(default_factory=list)


class PhoneDebugSimulateCallRequest(BaseModel):
    caller_name: Optional[str] = None
    caller_phone: Optional[str] = None
    direction: str = "inbound"
    status: str = "completed"
    intent: Optional[str] = None
    outcome: Optional[str] = None
    summary: Optional[str] = None
    notes: Optional[str] = None
    duration_seconds: Optional[int] = None
    recording_url: Optional[str] = None
    transcript_text: Optional[str] = None
    transcript_segments: Optional[List[Dict[str, Any]]] = None
    transcript_analysis: Optional[Dict[str, Any]] = None
    transcript_summary: Optional[str] = None
    transcript_sentiment: Optional[str] = None
    order: Optional[PhoneOrderCreate] = None


class PhoneSimulateMessage(BaseModel):
    role: Literal["customer", "agent"]
    content: str


class PhoneSimulateRequest(BaseModel):
    question: str
    history: Optional[List[PhoneSimulateMessage]] = None


class PhoneSimulateResponse(BaseModel):
    answer: str


