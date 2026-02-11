from __future__ import annotations

import time
from typing import Any, Dict, Optional

import redis.asyncio as redis
import sentry_sdk

from app.config import Settings, get_settings
from app.logger import get_logger


async def record_plumber_alert(
    event_key: str,
    *,
    settings: Settings | None = None,
    tags: Optional[Dict[str, str]] = None,
    extra: Optional[Dict[str, Any]] = None,
    redis_client: Optional[redis.Redis] = None,
) -> None:
    settings = settings or get_settings()
    logger = get_logger("app.plumber_alerts")
    threshold = settings.PLUMBER_ALERT_THRESHOLD
    window_seconds = settings.PLUMBER_ALERT_WINDOW_SECONDS
    dedup_seconds = settings.PLUMBER_ALERT_DEDUP_SECONDS
    tags = tags or {}
    extra = extra or {}

    message = f"Plumber AI alert: {event_key}"
    try:
        if not settings.RATE_LIMIT_REDIS_URL and redis_client is None:
            logger.warning("Alert redis not configured", extra={"event": event_key})
            _capture_alert(message, tags=tags, extra=extra, logger=logger)
            return

        client = redis_client or redis.from_url(settings.RATE_LIMIT_REDIS_URL, decode_responses=True)
        window = int(time.time() // window_seconds)
        counter_key = f"alert:{event_key}:{window}"
        dedup_key = f"alert:{event_key}:{window}:sent"

        count = await client.incr(counter_key)
        if count == 1:
            await client.expire(counter_key, window_seconds)
        if count < threshold:
            return
        sent = await client.set(dedup_key, "1", nx=True, ex=dedup_seconds)
        if not sent:
            return
        _capture_alert(message, tags=tags, extra=extra, logger=logger)
    except Exception:
        logger.exception("Alert counter failure", extra={"event": event_key})
        _capture_alert(message, tags=tags, extra=extra, logger=logger)


def _capture_alert(
    message: str,
    *,
    tags: Dict[str, str],
    extra: Dict[str, Any],
    logger,
) -> None:
    try:
        with sentry_sdk.push_scope() as scope:
            for key, value in tags.items():
                scope.set_tag(key, value)
            scope.set_context("alert", extra)
            sentry_sdk.capture_message(message, level="error")
    except Exception:
        logger.exception("Alert capture failed", extra={"event": message})
    logger.error(message, extra={"event": message, "tags": tags, "extra": extra})
