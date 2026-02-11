from __future__ import annotations

from typing import Awaitable, Callable

from fastapi import HTTPException, Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings
from app.logger import get_logger
from app.services.redis_rate_limiter import RateLimitRule, get_client_ip, get_rate_limiter

RequestResponseEndpoint = Callable[[Request], Awaitable[JSONResponse]]


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Redis-backed rate limiter for HTTP endpoints."""

    def __init__(self, app):
        super().__init__(app)
        self.settings = get_settings()
        self.logger = get_logger("app.rate_limit")

    def _select_rule(self, path: str) -> RateLimitRule | None:
        if path.startswith("/api/phone/twilio"):
            return None
        if path.startswith("/api/phone/realtime"):
            return None

        plumber_prefixes = (
            "/api/v1/phone",
            "/api/v1/plumbers",
            "/api/v1/onboarding",
            "/api/v1/business",
            "/api/v1/auth",
            "/api/v1/users",
        )
        if path.startswith(plumber_prefixes):
            return RateLimitRule(
                key_prefix="plumber",
                limit=self.settings.RATE_LIMIT_PLUMBER_PER_MIN,
                window_seconds=60,
                fail_closed=False,
            )
        return None

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint):
        if not self.settings.ENABLE_RATE_LIMITING:
            return await call_next(request)

        rule = self._select_rule(request.url.path)
        if not rule:
            return await call_next(request)

        client_ip = get_client_ip(self.settings, request, {k.lower(): v for k, v in request.headers.items()})
        limiter = get_rate_limiter(request.app, self.settings)
        key = f"http:{rule.key_prefix}:{request.url.path}:{client_ip}"

        try:
            allowed = await limiter.hit(key, rule.limit, rule.window_seconds)
        except Exception:
            if self.settings.is_production and rule.fail_closed:
                raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit exceeded.")
            return await call_next(request)

        if not allowed:
            self.logger.warning(
                "Rate limit exceeded",
                extra={
                    "identifier": client_ip,
                    "path": request.url.path,
                    "method": request.method,
                },
            )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded.",
            )

        return await call_next(request)

