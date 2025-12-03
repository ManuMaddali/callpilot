from __future__ import annotations

import json
from typing import Optional

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, selectinload

from app.dependencies import (
    STAFF_ROLES,
    get_current_business,
    get_current_user,
    get_db,
    require_social_feature,
    require_business_role,
)
from app.models import (
    Business,
    SocialCampaign,
    SocialPost,
    SocialVideo,
    SocialVideoIdea,
    SocialVideoStatus,
    User,
)
from app.schemas import (
    SocialContentType,
    SocialPlatform as LegacySocialPlatform,
    SocialPostListResponse,
    SocialPostOut,
)
from app.schemas.social import (
    CampaignGoalsRequest,
    CampaignGoalsResponse,
    SocialCampaignDetailResponse,
    SocialCampaignOut,
    SocialGenerateRequest,
    SocialGenerateResponse,
    SocialMediaAnalyzeRequest,
    SocialMediaAnalyzeResponse,
    SocialVideoCreate,
    SocialVideoIdeaOut,
    SocialVideoRead,
)
from app.services.social_ai import (
    analyze_media_asset,
    generate_social_video_ideas,
    suggest_campaign_goals,
)

router = APIRouter(
    prefix="/social",
    tags=["social"],
    dependencies=[Depends(require_social_feature)],
)


@router.post("/generate", response_model=SocialGenerateResponse, status_code=status.HTTP_200_OK)
def generate_social_ideas_endpoint(
    payload: SocialGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SocialGenerateResponse:
    """Generate structured short-form video ideas grouped by platform."""
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )

    try:
        response = generate_social_video_ideas(db=db, business=current_business, request=payload)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return response


@router.get(
    "/campaigns/{campaign_id}",
    response_model=SocialCampaignDetailResponse,
    status_code=status.HTTP_200_OK,
)
def get_social_campaign(
    campaign_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SocialCampaignDetailResponse:
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )

    campaign = (
        db.query(SocialCampaign)
        .options(selectinload(SocialCampaign.ideas))
        .filter(
            SocialCampaign.id == campaign_id,
            SocialCampaign.business_id == current_business.id,
        )
        .first()
    )
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")

    videos = sorted(campaign.ideas, key=lambda idea: (idea.platform, idea.order_index))
    return SocialCampaignDetailResponse(
        campaign=SocialCampaignOut.model_validate(campaign),
        videos=[SocialVideoIdeaOut.model_validate(idea) for idea in videos],
    )


@router.post(
    "/ideas/{idea_id}/videos",
    response_model=SocialVideoRead,
    status_code=status.HTTP_201_CREATED,
)
def create_video_for_idea(
    idea_id: int,
    payload: SocialVideoCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SocialVideoRead:
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )

    idea = (
        db.query(SocialVideoIdea)
        .filter(
            SocialVideoIdea.id == idea_id,
            SocialVideoIdea.business_id == current_business.id,
        )
        .first()
    )
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")

    video = SocialVideo(
        social_idea_id=idea.id,
        business_id=current_business.id,
        platform=payload.platform or idea.platform,
        aspect_ratio=payload.aspect_ratio or "9:16",
        style=payload.style,
        tts_enabled=payload.tts_enabled,
        stock_broll_enabled=payload.stock_broll_enabled,
        status=SocialVideoStatus.QUEUED.value,
    )
    db.add(video)
    db.commit()
    db.refresh(video)
    return video


@router.get(
    "/ideas/{idea_id}/videos",
    response_model=list[SocialVideoRead],
    status_code=status.HTTP_200_OK,
)
def list_videos_for_idea(
    idea_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> list[SocialVideoRead]:
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )

    idea = (
        db.query(SocialVideoIdea)
        .filter(
            SocialVideoIdea.id == idea_id,
            SocialVideoIdea.business_id == current_business.id,
        )
        .first()
    )
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")

    videos = (
        db.query(SocialVideo)
        .filter(
            SocialVideo.social_idea_id == idea.id,
            SocialVideo.business_id == current_business.id,
        )
        .order_by(SocialVideo.created_at.desc())
        .all()
    )
    return videos


@router.get(
    "/videos/{video_id}",
    response_model=SocialVideoRead,
    status_code=status.HTTP_200_OK,
)
def get_video(
    video_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SocialVideoRead:
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )

    video = (
        db.query(SocialVideo)
        .filter(
            SocialVideo.id == video_id,
            SocialVideo.business_id == current_business.id,
        )
        .first()
    )
    if not video:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video not found.")

    return video


@router.post(
    "/videos/{video_id}/retry",
    response_model=SocialVideoRead,
    status_code=status.HTTP_200_OK,
)
def retry_video(
    video_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SocialVideoRead:
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )

    video = (
        db.query(SocialVideo)
        .filter(
            SocialVideo.id == video_id,
            SocialVideo.business_id == current_business.id,
        )
        .first()
    )
    if not video:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video not found.")

    if video.status != SocialVideoStatus.FAILED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only failed videos can be retried.",
        )

    video.status = SocialVideoStatus.QUEUED.value
    video.error_message = None
    db.add(video)
    db.commit()
    db.refresh(video)
    return video


@router.post("/media/analyze", response_model=SocialMediaAnalyzeResponse, status_code=status.HTTP_200_OK)
def analyze_media_endpoint(
    payload: SocialMediaAnalyzeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SocialMediaAnalyzeResponse:
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )

    try:
        return analyze_media_asset(business=current_business, request=payload)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@router.post("/campaign/goals", response_model=CampaignGoalsResponse, status_code=status.HTTP_200_OK)
def suggest_campaign_goals_endpoint(
    payload: CampaignGoalsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> CampaignGoalsResponse:
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )

    try:
        return suggest_campaign_goals(business=current_business, request=payload)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@router.get("/posts", response_model=SocialPostListResponse, status_code=status.HTTP_200_OK)
def list_social_posts(
    platform: Optional[LegacySocialPlatform] = Query(
        None,
        description="Filter posts by platform (instagram, tiktok, google_business).",
    ),
    limit: int = Query(20, ge=1, le=50),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SocialPostListResponse:
    """List generated social posts for the authenticated business."""
    _ = current_user  # ensures dependency is enforced

    query = db.query(SocialPost).filter(SocialPost.business_id == current_business.id)
    if platform:
        query = query.filter(SocialPost.platform == platform.value)

    total = query.count()
    posts = (
        query.order_by(SocialPost.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return SocialPostListResponse(
        items=[_serialize_social_post(post) for post in posts],
        total=total,
    )


def _serialize_social_post(post: SocialPost) -> SocialPostOut:
    metadata_obj = None
    if post.metadata_json:
        try:
            candidate = json.loads(post.metadata_json)
            if isinstance(candidate, dict):
                metadata_obj = candidate
        except json.JSONDecodeError:
            metadata_obj = None

    return SocialPostOut(
        id=post.id or 0,
        platform=LegacySocialPlatform(post.platform),
        content_type=SocialContentType(post.content_type),
        title=post.title,
        body=post.body,
        hashtags=post.hashtags,
        metadata_json=metadata_obj,
        created_at=post.created_at,
        updated_at=post.updated_at,
    )

