from __future__ import annotations

import time
import uuid
from typing import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings
from app.logger import get_logger

RequestResponseEndpoint = Callable[[Request], Awaitable[Response]]


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """Middleware that emits structured logs for every request/response pair."""

    def __init__(self, app, exclude_paths: set[str] | None = None):
        super().__init__(app)
        self.settings = get_settings()
        self.exclude_paths = exclude_paths or set(self.settings.REQUEST_LOG_EXCLUDE_PATHS or {"/health"})
        self.logger = get_logger("app.request")

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if not self.settings.ENABLE_REQUEST_LOGGING or request.url.path in self.exclude_paths:
            return await call_next(request)

        start_time = time.perf_counter()
        request_id = request.headers.get(self.settings.REQUEST_ID_HEADER, str(uuid.uuid4()))
        tenant_id = request.headers.get("x-tenant-id")

        try:
            response = await call_next(request)
        except Exception as exc:  # pragma: no cover - defensive logging
            duration_ms = (time.perf_counter() - start_time) * 1000
            self.logger.exception(
                "Unhandled error",
                extra={
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": 500,
                    "duration_ms": duration_ms,
                    "tenant_id": tenant_id,
                },
            )
            raise exc

        duration_ms = (time.perf_counter() - start_time) * 1000

        self.logger.info(
            "HTTP request",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": round(duration_ms, 2),
                "tenant_id": tenant_id,
            },
        )

        response.headers["x-request-id"] = request_id
        return response

