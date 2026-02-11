from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Optional

import redis.asyncio as redis
from fastapi import Request

from app.config import Settings, get_settings
from app.logger import get_logger


@dataclass(frozen=True)
class RateLimitRule:
    key_prefix: str
    limit: int
    window_seconds: int
    fail_closed: bool


class RedisRateLimiter:
    def __init__(
        self,
        settings: Settings | None = None,
        *,
        redis_client: redis.Redis | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.logger = get_logger("app.rate_limit.redis")
        self._redis = redis_client

    def _client(self) -> redis.Redis:
        if self._redis is None:
            if not self.settings.RATE_LIMIT_REDIS_URL:
                raise RuntimeError("RATE_LIMIT_REDIS_URL is not configured.")
            self._redis = redis.from_url(self.settings.RATE_LIMIT_REDIS_URL, decode_responses=True)
        return self._redis

    async def hit(self, key: str, limit: int, window_seconds: int) -> bool:
        now_bucket = int(time.time() // window_seconds)
        redis_key = f"rl:{key}:{now_bucket}"
        client = self._client()
        count = await client.incr(redis_key)
        if count == 1:
            await client.expire(redis_key, window_seconds)
        return count <= limit


def get_rate_limiter(app, settings: Settings) -> RedisRateLimiter:
    limiter = getattr(app.state, "rate_limiter", None)
    if limiter is None:
        limiter = RedisRateLimiter(settings)
        app.state.rate_limiter = limiter
    return limiter


def get_client_ip(settings: Settings, request: Request, headers: dict[str, str]) -> str:
    if settings.TRUST_PROXY_HEADERS:
        forwarded_for = headers.get("x-forwarded-for")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        real_ip = headers.get("x-real-ip")
        if real_ip:
            return real_ip.strip()
    if request.client:
        return request.client.host
    return "unknown"


def get_client_ip_from_ws(settings: Settings, websocket) -> str:
    headers = {key.lower(): value for key, value in websocket.headers.items()}
    if settings.TRUST_PROXY_HEADERS:
        forwarded_for = headers.get("x-forwarded-for")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        real_ip = headers.get("x-real-ip")
        if real_ip:
            return real_ip.strip()
    if websocket.client:
        return websocket.client.host
    return "unknown"
