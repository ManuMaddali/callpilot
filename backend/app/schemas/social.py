from __future__ import annotations

import uuid
from datetime import datetime
from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class CampaignGoal(str, Enum):
    promote_new_item = "promote_new_item"
    drive_bookings = "drive_bookings"
    behind_scenes = "behind_scenes"
    special_event = "special_event"
    other = "other"


class ThemeOption(str, Enum):
    clean = "clean"
    playful = "playful"
    luxury = "luxury"
    high_energy = "high_energy"
    calm = "calm"


class SocialPlatform(str, Enum):
    instagram_reels = "instagram_reels"
    instagram_posts = "instagram_posts"
    tiktok = "tiktok"


class SocialMediaAssetIn(BaseModel):
    label: str
    reference_url: Optional[str] = None
    asset_id: Optional[int] = None


class SocialMediaAnalyzeRequest(BaseModel):
    media_id: Optional[str] = None
    url: HttpUrl
    context: Optional[str] = None


class SocialMediaAnalyzeResponse(BaseModel):
    label_suggestion: str
    colors: List[str] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)


class SocialGenerateRequest(BaseModel):
    campaign_goal: CampaignGoal | str
    campaign_description: str = Field(..., min_length=10)
    platforms: List[SocialPlatform] = Field(..., min_length=1)
    theme: Optional[ThemeOption | str] = None
    media_assets: Optional[List[SocialMediaAssetIn]] = None
    ideas_per_platform: int = Field(3, ge=1, le=8)


class SocialVideoIdeaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    platform: SocialPlatform
    title: str
    hook: str
    script_beats: List[str]
    suggested_assets: List[str]
    caption: str
    cta: str
    duration_seconds: Optional[int] = None


class SocialGenerateResponse(BaseModel):
    campaign_id: int
    videos: List[SocialVideoIdeaOut]


class SocialCampaignOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    goal: str
    description: Optional[str]
    platforms: List[str]
    theme: Optional[str]
    ideas_per_platform: int
    used_media_labels: Optional[List[str]]
    source: Optional[str]
    created_at: datetime


class SocialCampaignDetailResponse(BaseModel):
    campaign: SocialCampaignOut
    videos: List[SocialVideoIdeaOut]


class SocialVideoCreate(BaseModel):
    platform: str
    aspect_ratio: str = "9:16"
    style: Optional[str] = "clean"
    tts_enabled: bool = False
    stock_broll_enabled: bool = False


class SocialVideoRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    social_idea_id: int
    status: str
    platform: str
    aspect_ratio: str
    style: Optional[str]
    tts_enabled: bool
    stock_broll_enabled: bool
    storage_url: Optional[HttpUrl]
    thumbnail_url: Optional[HttpUrl]
    error_message: Optional[str]
    created_at: datetime
    updated_at: datetime


class CampaignGoalsRequest(BaseModel):
    vertical_type: Optional[str] = None
    description: str
    media_tags: List[str] = Field(default_factory=list)


class CampaignGoalsResponse(BaseModel):
    goals: List[str] = Field(default_factory=list)


