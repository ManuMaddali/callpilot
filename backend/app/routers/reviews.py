from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, selectinload

from app.dependencies import get_current_business, get_db, require_reviews_feature
from app.models import Business, GoogleIntegration, Review, ReviewReply
from app.schemas import (
    GoogleIntegrationBase,
    GoogleReviewImportSummary,
    ReviewAIReplyRequest,
    ReviewCreate,
    ReviewReplyResponse,
    ReviewReplySelectRequest,
    ReviewResponse,
    ReviewWithRepliesResponse,
)
from app.services.ai_reviews import generate_review_reply
from app.services.google_integration import (
    GoogleAPIError,
    GoogleAuthError,
    fetch_google_reviews,
)

router = APIRouter(
    prefix="/reviews",
    tags=["reviews"],
    dependencies=[Depends(require_reviews_feature)],
)


@router.post("", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED)
def create_review(
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    business: Business = Depends(get_current_business),
) -> ReviewResponse:
    """Create a manual review for the current business."""
    review = Review(
        business_id=business.id,
        rating=payload.rating,
        author_name=payload.author_name,
        content=payload.content,
        source=payload.source or "manual",
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return ReviewResponse.model_validate(review)


@router.get("", response_model=List[ReviewWithRepliesResponse])
def list_reviews(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    business: Business = Depends(get_current_business),
) -> List[ReviewWithRepliesResponse]:
    """List reviews for the current business ordered by recency."""
    reviews = (
        db.query(Review)
        .options(selectinload(Review.replies))
        .filter(Review.business_id == business.id)
        .order_by(Review.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return [
        ReviewWithRepliesResponse(
            review=ReviewResponse.model_validate(review),
            replies=[ReviewReplyResponse.model_validate(reply) for reply in review.replies],
        )
        for review in reviews
    ]


@router.post("/{review_id}/generate-reply", response_model=ReviewReplyResponse)
def generate_reply_for_review(
    review_id: int,
    payload: ReviewAIReplyRequest,
    db: Session = Depends(get_db),
    business: Business = Depends(get_current_business),
) -> ReviewReplyResponse:
    """Generate an AI reply for a specific review."""
    review = (
        db.query(Review)
        .filter(Review.id == review_id, Review.business_id == business.id)
        .options(selectinload(Review.replies))
        .first()
    )
    if review is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found.")

    try:
        reply_text = generate_review_reply(
            review=review,
            business=business,
            tone=payload.tone,
            instructions=payload.instructions,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    reply = ReviewReply(content=reply_text, created_by="ai", is_selected=False, review=review)
    db.add(reply)
    db.commit()
    db.refresh(reply)

    return ReviewReplyResponse.model_validate(reply)


@router.post("/{review_id}/select-reply", response_model=ReviewWithRepliesResponse)
def select_reply_for_review(
    review_id: int,
    payload: ReviewReplySelectRequest,
    db: Session = Depends(get_db),
    business: Business = Depends(get_current_business),
) -> ReviewWithRepliesResponse:
    """Mark one reply as selected for the review."""
    review = (
        db.query(Review)
        .filter(Review.id == review_id, Review.business_id == business.id)
        .options(selectinload(Review.replies))
        .first()
    )
    if review is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found.")

    matching_reply = next((reply for reply in review.replies if reply.id == payload.reply_id), None)
    if matching_reply is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reply not found for this review.")

    for reply in review.replies:
        reply.is_selected = reply.id == matching_reply.id
        if reply.is_selected:
            reply.posted_at = datetime.now(timezone.utc)
        else:
            reply.posted_at = None

    db.commit()
    db.refresh(review)

    return ReviewWithRepliesResponse(
        review=ReviewResponse.model_validate(review),
        replies=[ReviewReplyResponse.model_validate(reply) for reply in review.replies],
    )


@router.post("/import/google", response_model=GoogleReviewImportSummary)
def import_google_reviews(
    db: Session = Depends(get_db),
    business: Business = Depends(get_current_business),
) -> GoogleReviewImportSummary:
    """Import Google reviews for the current business."""
    integration = (
        db.query(GoogleIntegration).filter(GoogleIntegration.business_id == business.id).one_or_none()
    )
    if integration is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google is not connected for this business.",
        )

    try:
        summary = fetch_google_reviews(db=db, integration=integration, business=business)
    except GoogleAuthError as exc:
        integration.last_synced_at = datetime.now(timezone.utc)
        integration.last_sync_status = f"error: {exc}"
        db.add(integration)
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    except GoogleAPIError as exc:
        integration.last_synced_at = datetime.now(timezone.utc)
        integration.last_sync_status = f"error: {exc}"
        db.add(integration)
        db.commit()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return GoogleReviewImportSummary(**summary)


@router.get("/google/status", response_model=GoogleIntegrationBase)
def get_google_integration_status(
    db: Session = Depends(get_db),
    business: Business = Depends(get_current_business),
) -> GoogleIntegrationBase:
    """Return Google integration status for the current business."""
    integration = (
        db.query(GoogleIntegration).filter(GoogleIntegration.business_id == business.id).one_or_none()
    )

    total_google_reviews = (
        db.query(Review).filter(Review.business_id == business.id, Review.source == "google").count()
    )
    unreplied_google_reviews = (
        db.query(Review)
        .filter(
            Review.business_id == business.id,
            Review.source == "google",
            ~Review.replies.any(),
        )
        .count()
    )

    return GoogleIntegrationBase(
        connected=integration is not None,
        email=integration.email if integration else None,
        last_synced_at=integration.last_synced_at if integration else None,
        last_sync_status=integration.last_sync_status if integration else None,
        total_google_reviews=total_google_reviews,
        unreplied_google_reviews=unreplied_google_reviews,
    )


