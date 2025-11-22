from __future__ import annotations

import asyncio
import time
from collections import defaultdict, deque
from typing import Awaitable, Callable, Deque, DefaultDict

from fastapi import HTTPException, Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings
from app.logger import get_logger

RequestResponseEndpoint = Callable[[Request], Awaitable[JSONResponse]]


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Lightweight in-process rate limiter."""

    def __init__(self, app):
        super().__init__(app)
        self.settings = get_settings()
        self.logger = get_logger("app.rate_limit")
        self._lock = asyncio.Lock()
        self._requests: DefaultDict[str, Deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint):
        if not self.settings.ENABLE_RATE_LIMITING:
            return await call_next(request)

        identifier = request.client.host if request.client else "unknown"
        now = time.monotonic()
        window_start = now - self.settings.RATE_LIMIT_WINDOW_SECONDS

        async with self._lock:
            history = self._requests[identifier]
            while history and history[0] < window_start:
                history.popleft()

            if len(history) >= self.settings.RATE_LIMIT_REQUESTS:
                self.logger.warning(
                    "Rate limit exceeded",
                    extra={
                        "identifier": identifier,
                        "path": request.url.path,
                        "method": request.method,
                    },
                )
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Rate limit exceeded. Please wait and try again.",
                )

            history.append(now)

        return await call_next(request)

