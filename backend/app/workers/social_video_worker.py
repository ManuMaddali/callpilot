from __future__ import annotations

import logging
import time
from pathlib import Path
from typing import Optional

from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import SessionLocal
from app.models import MediaAsset, SocialVideo, SocialVideoIdea, SocialVideoStatus
from app.services.social_video_renderer import generate_social_video

logger = logging.getLogger(__name__)
POLL_INTERVAL_SECONDS = 8
ERROR_MESSAGE_LIMIT = 512


def main() -> None:
    """Run a simple polling worker that renders queued social videos."""
    settings = get_settings()
    temp_dir = Path(settings.SOCIAL_VIDEO_TEMP_DIR)
    logger.info(
        "Starting social video worker. Poll interval=%ss database=%s",
        POLL_INTERVAL_SECONDS,
        settings.sync_database_url,
    )

    while True:
        session = SessionLocal()
        logger.debug("Database session opened")
        try:
            video = _dequeue_next_video(session)
            if not video:
                logger.debug("No queued videos found. Sleeping…")
                time.sleep(POLL_INTERVAL_SECONDS)
                continue

            idea = _load_video_idea(session, video)
            if idea is None:
                _mark_failed(session, video, "Linked social idea could not be found.")
                continue

            media_assets = _load_media_assets(session, video.business_id)

            try:
                logger.info("Starting render for video %s", video.id)
                generate_social_video(
                    db=session,
                    video=video,
                    idea=idea,
                    media_assets=media_assets,
                    settings=settings,
                    temp_dir=temp_dir,
                )
                video.status = SocialVideoStatus.READY.value
                video.error_message = None
                session.commit()
                logger.info("Finished rendering video %s", video.id)
            except Exception as exc:  # noqa: BLE001 - we want to catch all to keep worker alive
                session.rollback()
                _mark_failed(session, video, str(exc))
                logger.exception("Video render failed for %s", video.id)
        except Exception as exc:  # noqa: BLE001
            logger.exception("Worker loop crashed: %s", exc)
            time.sleep(POLL_INTERVAL_SECONDS)
        finally:
            session.close()


def _dequeue_next_video(session: Session) -> Optional[SocialVideo]:
    video = (
        session.query(SocialVideo)
        .filter(SocialVideo.status == SocialVideoStatus.QUEUED.value)
        .order_by(SocialVideo.created_at.asc())
        .first()
    )
    if not video:
        return None

    video.status = SocialVideoStatus.RENDERING.value
    video.error_message = None
    session.commit()
    session.refresh(video)
    logger.info("Rendering job claimed for video %s", video.id)
    return video


def _load_video_idea(session: Session, video: SocialVideo) -> Optional[SocialVideoIdea]:
    return (
        session.query(SocialVideoIdea)
        .filter(
            SocialVideoIdea.id == video.social_idea_id,
            SocialVideoIdea.business_id == video.business_id,
        )
        .first()
    )


def _load_media_assets(session: Session, business_id: int) -> list[MediaAsset]:
    return (
        session.query(MediaAsset)
        .filter(MediaAsset.business_id == business_id)
        .order_by(MediaAsset.created_at.asc())
        .all()
    )


def _mark_failed(session: Session, video: SocialVideo, message: str) -> None:
    truncated = (message or "Render failed")[:ERROR_MESSAGE_LIMIT]
    video.status = SocialVideoStatus.FAILED.value
    video.error_message = truncated
    session.commit()


if __name__ == "__main__":  # pragma: no cover - manual entry point
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
    main()

