from __future__ import annotations

from datetime import datetime, time
from enum import Enum
import uuid
from typing import List, Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    Time,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class User(Base):
    """Application user with email/password authentication."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    role: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="owner",
        server_default="owner",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    memberships: Mapped[List["Membership"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    audit_logs: Mapped[List["AuditLog"]] = relationship(back_populates="user")


class Business(Base):
    """Business entity associated with one or more users."""

    __tablename__ = "businesses"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    address: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    time_zone: Mapped[str] = mapped_column(String(100), nullable=False, default="America/New_York")
    stripe_customer_id: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="1",
    )
    deactivated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    brand_tone: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    brand_description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    brand_voice: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reply_length_preference: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    default_reply_signature: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    onboarding_complete: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    memberships: Mapped[List["Membership"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    reviews: Mapped[List["Review"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    google_integration: Mapped[Optional["GoogleIntegration"]] = relationship(
        back_populates="business",
        uselist=False,
    )
    social_posts: Mapped[List["SocialPost"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    social_campaigns: Mapped[List["SocialCampaign"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    social_video_ideas: Mapped[List["SocialVideoIdea"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    social_videos: Mapped[List["SocialVideo"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    media_assets: Mapped[List["MediaAsset"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    menu_items: Mapped[List["MenuItem"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    phone_knowledge_entries: Mapped[List["PhoneKnowledgeEntry"]] = relationship(
        back_populates="business",
        passive_deletes=True,
    )
    phone_calls: Mapped[List["PhoneCall"]] = relationship(
        back_populates="business",
        passive_deletes=True,
    )
    phone_transcripts: Mapped[List["PhoneTranscript"]] = relationship(
        back_populates="business",
        passive_deletes=True,
    )
    phone_orders: Mapped[List["PhoneOrder"]] = relationship(
        back_populates="business",
        passive_deletes=True,
    )
    phone_agent_config: Mapped[Optional["PhoneAgentConfig"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        uselist=False,
    )
    subscription: Mapped[Optional["Subscription"]] = relationship(
        back_populates="business",
        uselist=False,
    )
    profile: Mapped[Optional["BusinessProfile"]] = relationship(
        back_populates="business",
        cascade="all, delete-orphan",
        uselist=False,
    )
    audit_logs: Mapped[List["AuditLog"]] = relationship(back_populates="business")
    webhook_logs: Mapped[List["WebhookLog"]] = relationship(back_populates="business")


class MenuItem(Base):
    """Menu item that can be referenced by realtime phone orders."""

    __tablename__ = "menu_items"
    __table_args__ = (
        Index("ix_menu_items_business_id", "business_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    price_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    allergen_tags: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="1",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    business: Mapped["Business"] = relationship(back_populates="menu_items")
    order_items: Mapped[List["PhoneOrderItem"]] = relationship(back_populates="menu_item")


class BusinessProfile(Base):
    """Structured onboarding profile for each business."""

    __tablename__ = "business_profiles"
    __table_args__ = (
        UniqueConstraint("business_id", name="uq_business_profiles_business_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    vertical_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="other",
        server_default="other",
    )
    target_audience: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    price_level: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    tagline: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    voice_casual_to_formal: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    voice_playful_to_serious: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    voice_luxury_to_budget: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    voice_guardrails: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    cuisine_types: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    top_dishes: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    signature_dish: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    supports_dine_in: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    supports_takeout: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    supports_delivery: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    core_services_barber: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    vibe: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    core_services_nail: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    style_keywords: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="profile")


class SubscriptionPlan(Base):
    """Subscription plan with feature flags."""

    __tablename__ = "plans"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    price_monthly: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
    )
    currency: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
        default="usd",
        server_default="usd",
    )
    has_reviews: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="0",
    )
    has_social: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="0",
    )
    has_phone: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="0",
    )
    stripe_price_id: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
        unique=True,
    )
    stripe_product_id: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    subscriptions: Mapped[List["Subscription"]] = relationship(
        back_populates="plan",
        cascade="all, delete-orphan",
    )


class Subscription(Base):
    """Active plan assignment per business."""

    __tablename__ = "subscriptions"
    __table_args__ = (
        Index("ix_subscriptions_business_id", "business_id"),
        UniqueConstraint("business_id", name="uq_subscriptions_business_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    plan_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("plans.id", ondelete="RESTRICT"),
        nullable=True,
    )
    stripe_subscription_id: Mapped[Optional[str]] = mapped_column(
        String(200),
        nullable=True,
        unique=True,
        index=True,
    )
    stripe_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="incomplete",
        server_default="incomplete",
    )
    current_period_end: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    cancel_at_period_end: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="0",
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="0",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    plan: Mapped[Optional["SubscriptionPlan"]] = relationship(back_populates="subscriptions")
    business: Mapped["Business"] = relationship(back_populates="subscription")


class Membership(Base):
    """Join table linking users to businesses with a role."""

    __tablename__ = "memberships"
    __table_args__ = (
        UniqueConstraint("user_id", "business_id", name="uq_memberships_user_business"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="owner",
        server_default="owner",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    user: Mapped["User"] = relationship(back_populates="memberships")
    business: Mapped["Business"] = relationship(back_populates="memberships")


class AuthInvite(Base):
    """Invite-only signup token for plumber accounts."""

    __tablename__ = "auth_invites"
    __table_args__ = (
        Index("ix_auth_invites_token_hash", "token_hash"),
        Index("ix_auth_invites_email", "email"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    # Indexed via ix_auth_invites_email in __table_args__; index=True here would
    # declare the same index name twice.
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    role: Mapped[str] = mapped_column(String(50), nullable=False, default="owner", server_default="owner")
    vertical_type: Mapped[str] = mapped_column(String(50), nullable=False, default="plumber", server_default="plumber")
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    used_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship()
    used_by_user: Mapped[Optional["User"]] = relationship()


class Review(Base):
    """Customer review associated with a business."""

    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        server_default="manual",
        default="manual",
        index=True,
    )
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    author_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    external_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)

    business: Mapped["Business"] = relationship(back_populates="reviews")
    replies: Mapped[List["ReviewReply"]] = relationship(
        back_populates="review",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class ReviewReply(Base):
    """Reply suggestion generated for a review."""

    __tablename__ = "review_replies"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    review_id: Mapped[int] = mapped_column(ForeignKey("reviews.id", ondelete="CASCADE"), nullable=False, index=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_by: Mapped[str] = mapped_column(String(50), nullable=False, default="ai")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    posted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    is_selected: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    review: Mapped["Review"] = relationship(back_populates="replies")


class GoogleIntegration(Base):
    """Google OAuth + review sync credentials for a business."""

    __tablename__ = "google_integrations"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    google_user_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    scopes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    access_token: Mapped[str] = mapped_column(Text, nullable=False)
    refresh_token: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    token_expiry: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_synced_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_sync_status: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="google_integration")


class SocialPost(Base):
    """AI-generated social content scoped to a business."""

    __tablename__ = "social_posts"
    __table_args__ = (
        Index("ix_social_posts_business_id", "business_id"),
        Index("ix_social_posts_business_platform", "business_id", "platform"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    platform: Mapped[str] = mapped_column(String(50), nullable=False)
    content_type: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    hashtags: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="ai",
        server_default="ai",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="social_posts")


class SocialCampaign(Base):
    """A single generation run containing multiple short-form video ideas."""

    __tablename__ = "social_campaigns"
    __table_args__ = (
        Index("ix_social_campaigns_business_id", "business_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    goal: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    platforms: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    theme: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    ideas_per_platform: Mapped[int] = mapped_column(Integer, nullable=False, default=3, server_default="3")
    used_media_labels: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    source: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="social_campaigns")
    ideas: Mapped[List["SocialVideoIdea"]] = relationship(
        back_populates="campaign",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    videos: Mapped[List["SocialVideo"]] = relationship(
        "SocialVideo",
        secondary="social_video_ideas",
        primaryjoin="SocialCampaign.id==SocialVideoIdea.campaign_id",
        secondaryjoin="SocialVideoIdea.id==SocialVideo.social_idea_id",
        viewonly=True,
    )


class SocialVideoIdea(Base):
    """One short-form video idea scoped to a campaign + platform."""

    __tablename__ = "social_video_ideas"
    __table_args__ = (
        Index("ix_social_video_ideas_campaign_id", "campaign_id"),
        Index("ix_social_video_ideas_business_id", "business_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    campaign_id: Mapped[int] = mapped_column(
        ForeignKey("social_campaigns.id", ondelete="CASCADE"),
        nullable=False,
    )
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    platform: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    hook: Mapped[str] = mapped_column(Text, nullable=False)
    script_beats: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    suggested_assets: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    caption: Mapped[str] = mapped_column(Text, nullable=False)
    cta: Mapped[str] = mapped_column(String(255), nullable=False)
    duration_seconds: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    campaign: Mapped["SocialCampaign"] = relationship(back_populates="ideas")
    business: Mapped["Business"] = relationship(back_populates="social_video_ideas")
    videos: Mapped[List["SocialVideo"]] = relationship(
        back_populates="idea",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class SocialVideoStatus(str, Enum):
    """State machine for async video renders."""

    QUEUED = "queued"
    RENDERING = "rendering"
    READY = "ready"
    FAILED = "failed"


class SocialVideo(Base):
    """Rendered social video associated with a single idea."""

    __tablename__ = "social_videos"
    __table_args__ = (
        Index("ix_social_videos_business_id", "business_id"),
        Index("ix_social_videos_idea_id", "social_idea_id"),
        Index("ix_social_videos_status", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    social_idea_id: Mapped[int] = mapped_column(
        ForeignKey("social_video_ideas.id", ondelete="CASCADE"),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=SocialVideoStatus.QUEUED.value,
    )
    platform: Mapped[str] = mapped_column(String(50), nullable=False)
    aspect_ratio: Mapped[str] = mapped_column(String(10), nullable=False, default="9:16")
    style: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    tts_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    stock_broll_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    storage_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    thumbnail_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="social_videos")
    idea: Mapped["SocialVideoIdea"] = relationship(back_populates="videos")


class MediaAsset(Base):
    """Uploaded media that can be referenced in social campaigns."""

    __tablename__ = "media_assets"
    __table_args__ = (Index("ix_media_assets_business_id", "business_id"),)

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    media_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    storage_key: Mapped[str] = mapped_column(String(255), nullable=False)
    public_url: Mapped[str] = mapped_column(String(500), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pending",
        server_default="pending",
    )
    file_size: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="media_assets")


class PhoneAgentConfig(Base):
    """Phone agent configuration and knowledge per business."""

    __tablename__ = "phone_agent_configs"
    __table_args__ = (
        Index("ix_phone_agent_configs_business_id", "business_id"),
        UniqueConstraint("business_id", name="uq_phone_agent_configs_business_id"),
        Index(
            "ix_phone_agent_configs_twilio_phone_number",
            "twilio_phone_number",
            unique=True,
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    language: Mapped[str] = mapped_column(String(10), nullable=False, default="en", server_default="en")
    vertical_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="restaurant",
        server_default="restaurant",
    )
    vertical_config_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    voice_style: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    greeting: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    closing: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    fallback_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    knowledge_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    opening_hour: Mapped[Optional[time]] = mapped_column(Time, nullable=True)
    closing_hour: Mapped[Optional[time]] = mapped_column(Time, nullable=True)
    timezone: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        default="America/New_York",
        server_default="America/New_York",
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="1",
    )
    is_default: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="1",
    )
    order_notification_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    order_webhook_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    twilio_phone_number: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    activation_status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="paused",
        server_default="paused",
    )
    test_allowlist_json: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    forward_to_number: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    not_active_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_disabled: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="0",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="phone_agent_config")
    knowledge_entries: Mapped[List["PhoneKnowledgeEntry"]] = relationship(
        back_populates="phone_agent_config",
        passive_deletes=True,
    )
    phone_calls: Mapped[List["PhoneCall"]] = relationship(
        back_populates="phone_agent_config",
        passive_deletes=True,
    )
    phone_orders: Mapped[List["PhoneOrder"]] = relationship(
        back_populates="phone_agent_config",
        passive_deletes=True,
    )


class PhoneKnowledgeEntry(Base):
    """Structured knowledge entry surfaced to the phone agent."""

    __tablename__ = "phone_knowledge_entries"
    __table_args__ = (
        Index("ix_phone_knowledge_entries_business_id", "business_id"),
        Index("ix_phone_knowledge_entries_config_id", "phone_agent_config_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    phone_agent_config_id: Mapped[int] = mapped_column(
        ForeignKey("phone_agent_configs.id", ondelete="CASCADE"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="manual",
        server_default="manual",
    )
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="1",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="phone_knowledge_entries")
    phone_agent_config: Mapped["PhoneAgentConfig"] = relationship(back_populates="knowledge_entries")


class PhoneCall(Base):
    """Call log associated with the AI phone agent."""

    __tablename__ = "phone_calls"
    __table_args__ = (
        Index("ix_phone_calls_business_id", "business_id"),
        Index("ix_phone_calls_config_id", "phone_agent_config_id"),
        Index("ix_phone_calls_status", "status"),
        Index("ix_phone_calls_started_at", "started_at"),
        Index("ix_phone_calls_urgency", "urgency"),
        Index("ix_phone_calls_callback_number", "callback_number"),
        Index("ix_phone_calls_service_postal_code", "service_address_postal_code"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    phone_agent_config_id: Mapped[int] = mapped_column(
        ForeignKey("phone_agent_configs.id", ondelete="CASCADE"),
        nullable=False,
    )
    external_call_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    provider_call_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, unique=True)
    direction: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="inbound",
        server_default="inbound",
    )
    status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="pending",
        server_default="pending",
    )
    outcome: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    caller_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    caller_phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    callback_number: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    service_address_line1: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    service_address_unit: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    service_address_city: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    service_address_state: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    service_address_postal_code: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    service_address_freeform: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    issue_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    issue_details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    symptoms_tags: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    urgency: Mapped[Optional[str]] = mapped_column(
        SAEnum(
            "emergency",
            "same_day",
            "routine",
            name="phone_call_urgency",
            native_enum=False,
        ),
        nullable=True,
    )
    emergency_triggers_detected: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    mitigation_given: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    availability_window: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    access_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    dispatch_ready: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
    )
    missing_fields: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)
    tool_events: Mapped[Optional[list[dict]]] = mapped_column(JSON, nullable=True)
    last_confirmed_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    call_state: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    transcript_ref: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    intent: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    recording_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_seconds: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="phone_calls")
    phone_agent_config: Mapped["PhoneAgentConfig"] = relationship(back_populates="phone_calls")
    transcript: Mapped[Optional["PhoneTranscript"]] = relationship(
        back_populates="phone_call",
        uselist=False,
        passive_deletes=True,
    )
    orders: Mapped[List["PhoneOrder"]] = relationship(
        back_populates="phone_call",
        passive_deletes=True,
    )


class PhoneTranscript(Base):
    """Transcribed dialogue captured for a phone call."""

    __tablename__ = "phone_transcripts"
    __table_args__ = (
        UniqueConstraint("phone_call_id", name="uq_phone_transcripts_call_id"),
        Index("ix_phone_transcripts_business_id", "business_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    phone_call_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("phone_calls.id", ondelete="CASCADE"),
        nullable=False,
    )
    transcript_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    segments_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    analysis_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    ai_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    sentiment: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="phone_transcripts")
    phone_call: Mapped["PhoneCall"] = relationship(back_populates="transcript")


class PhoneOrder(Base):
    """Structured orders captured during AI-assisted calls."""

    __tablename__ = "phone_orders"
    __table_args__ = (
        Index("ix_phone_orders_business_id", "business_id"),
        Index("ix_phone_orders_call_id", "phone_call_id"),
        Index("ix_phone_orders_status", "status"),
        Index("idx_phone_orders_business_created_at", "business_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"),
        nullable=False,
    )
    phone_agent_config_id: Mapped[int] = mapped_column(
        ForeignKey("phone_agent_configs.id", ondelete="CASCADE"),
        nullable=False,
    )
    phone_call_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("phone_calls.id", ondelete="CASCADE"),
        nullable=False,
    )
    order_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    customer_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    customer_phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    customer_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    order_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pickup",
        server_default="pickup",
    )
    scheduled_for: Mapped[Optional[datetime]] = mapped_column(
        "scheduled_for",
        DateTime(timezone=True),
        nullable=True,
    )
    allergies: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    subtotal_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    tax_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    total_cents: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="new",
        server_default="new",
    )
    order_source: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="phone",
        server_default="phone",
    )
    items_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    total_amount_cents: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    currency: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
        default="usd",
        server_default="usd",
    )
    notification_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="pending",
        server_default="pending",
    )
    webhook_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="pending",
        server_default="pending",
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    raw_tool_payload: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    handoff_channel: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    handoff_sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    handoff_external_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    business: Mapped["Business"] = relationship(back_populates="phone_orders")
    phone_agent_config: Mapped["PhoneAgentConfig"] = relationship(back_populates="phone_orders")
    phone_call: Mapped["PhoneCall"] = relationship(back_populates="orders")
    items: Mapped[List["PhoneOrderItem"]] = relationship(
        back_populates="order",
        cascade="all, delete-orphan",
    )


class PhoneOrderItem(Base):
    """Line item belonging to a realtime phone order."""

    __tablename__ = "phone_order_items"
    __table_args__ = (
        Index("ix_phone_order_items_order_id", "phone_order_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    phone_order_id: Mapped[int] = mapped_column(
        ForeignKey("phone_orders.id", ondelete="CASCADE"),
        nullable=False,
    )
    menu_item_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("menu_items.id", ondelete="SET NULL"),
        nullable=True,
    )
    raw_item_name: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    unit_price_cents: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    total_price_cents: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    special_instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    allergen_tags: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)

    order: Mapped["PhoneOrder"] = relationship(back_populates="items")
    menu_item: Mapped[Optional["MenuItem"]] = relationship(back_populates="order_items")


Index(
    "idx_menu_items_business_name",
    MenuItem.business_id,
    func.lower(MenuItem.name),
)


class AuditLog(Base):
    """Persistent record of sensitive actions."""

    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    business_id: Mapped[Optional[int]] = mapped_column(ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    business: Mapped[Optional["Business"]] = relationship(back_populates="audit_logs")
    user: Mapped[Optional["User"]] = relationship(back_populates="audit_logs")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )


class WebhookLog(Base):
    """Track inbound/outbound webhook events."""

    __tablename__ = "webhook_logs"
    __table_args__ = (Index("ix_webhook_logs_provider_event", "provider", "event_id", unique=True),)

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    event_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="received", server_default="received")
    payload: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    business_id: Mapped[Optional[int]] = mapped_column(ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    business: Mapped[Optional["Business"]] = relationship(back_populates="webhook_logs")


