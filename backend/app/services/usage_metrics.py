from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Review, ReviewReply, SocialPost


def get_usage_summary(db: Session, business_id: int) -> dict[str, int]:
    """Aggregate basic usage statistics for a business."""
    review_replies = db.scalar(
        select(func.count(ReviewReply.id)).join(Review, ReviewReply.review_id == Review.id).where(Review.business_id == business_id)
    )
    social_posts = db.scalar(select(func.count(SocialPost.id)).where(SocialPost.business_id == business_id))
    google_reviews = db.scalar(
        select(func.count(Review.id)).where(Review.business_id == business_id, Review.source == "google")
    )

    return {
        "review_replies_generated": review_replies or 0,
        "social_posts_generated": social_posts or 0,
        "google_reviews_synced": google_reviews or 0,
    }

