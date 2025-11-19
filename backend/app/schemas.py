from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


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


class UserResponse(BaseModel):
    """Basic user details exposed via the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: Optional[str]
    created_at: datetime


class BusinessResponse(BaseModel):
    """Business details exposed via the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str
    brand_tone: Optional[str]
    brand_description: Optional[str]
    brand_voice: Optional[str]
    reply_length_preference: Optional[str]
    default_reply_signature: Optional[str]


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


class PlanOut(BaseModel):
    """Public plan details."""

    id: int
    name: str
    description: Optional[str]
    price_monthly: int
    has_reviews: bool
    has_social: bool
    has_phone: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SubscriptionOut(BaseModel):
    """Active subscription for the current business."""

    id: int
    plan: PlanOut
    active: bool
    started_at: datetime
    ends_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)


class SubscriptionSelectRequest(BaseModel):
    """Payload for selecting a plan."""

    plan_id: int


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
    voice_style: Optional[str] = "friendly"
    greeting: Optional[str] = None
    closing: Optional[str] = None
    fallback_message: Optional[str] = None
    instructions: Optional[str] = None
    knowledge: Optional[PhoneAgentKnowledge] = None


class PhoneAgentConfigCreate(PhoneAgentConfigBase):
    """Used for create/update the phone agent configuration for a business."""

    pass


class PhoneAgentConfigOut(PhoneAgentConfigBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)


class PhoneSimulateMessage(BaseModel):
    role: Literal["customer", "agent"]
    content: str


class PhoneSimulateRequest(BaseModel):
    question: str
    history: Optional[List[PhoneSimulateMessage]] = None


class PhoneSimulateResponse(BaseModel):
    answer: str


