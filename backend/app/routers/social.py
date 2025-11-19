from __future__ import annotations

import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.dependencies import (
    get_current_business,
    get_current_user,
    get_db,
    require_social_feature,
)
from app.models import Business, SocialPost, User
from app.schemas import (
    SocialContentType,
    SocialGenerateRequest,
    SocialGenerateResponse,
    SocialPlatform,
    SocialPostListResponse,
    SocialPostOut,
)
from app.services.social_content import generate_social_content_for_business

router = APIRouter(
    prefix="/api/social",
    tags=["social"],
    dependencies=[Depends(require_social_feature)],
)


@router.post("/generate", response_model=SocialGenerateResponse, status_code=status.HTTP_200_OK)
def generate_social_posts(
    payload: SocialGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> SocialGenerateResponse:
    """Generate AI-crafted social content for the current business."""
    _ = current_user  # authenticated via dependency
    try:
        posts = generate_social_content_for_business(db=db, business=current_business, params=payload)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    serialized = [_serialize_social_post(post) for post in posts if post.business_id == current_business.id]
    return SocialGenerateResponse(posts=serialized)


@router.get("/posts", response_model=SocialPostListResponse, status_code=status.HTTP_200_OK)
def list_social_posts(
    platform: Optional[SocialPlatform] = Query(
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
        platform=SocialPlatform(post.platform),
        content_type=SocialContentType(post.content_type),
        title=post.title,
        body=post.body,
        hashtags=post.hashtags,
        metadata_json=metadata_obj,
        created_at=post.created_at,
        updated_at=post.updated_at,
    )

