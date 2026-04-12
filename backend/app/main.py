from __future__ import annotations

import re
from urllib.parse import urlparse

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings, validate_production_settings
from app.db import SessionLocal
from app.logger import configure_observability
from app.middleware.rate_limit import RateLimitMiddleware
from app.middleware.request_logging import RequestLoggingMiddleware
from app.routers import (
    admin,
    auth,
    billing,
    business,
    google,
    onboarding,
    plumbers,
    phone,
    phone_analytics,
    phone_orders,
    phone_realtime_ws,
    phone_twilio,
    phone_twilio_ws_debug,
    reviews,
    social,
    stripe_webhooks,
    uploads,
    users,
)
from app.routers import owner_admin


def _build_cors_settings(settings) -> tuple[list[str], str | None]:
    allow_origins = list(settings.ALLOWED_ORIGINS or [])
    frontend_url = (settings.FRONTEND_URL or "").strip()
    if frontend_url and frontend_url not in allow_origins:
        allow_origins.append(frontend_url)

    regex_parts: list[str] = []
    if settings.ALLOWED_ORIGIN_REGEX:
        regex_parts.append(f"(?:{settings.ALLOWED_ORIGIN_REGEX})")
    # Explicitly allow this project's Vercel preview domains used by staging frontend builds.
    regex_parts.append(r"(?:^https://plumberaiagent(?:-git-[a-z0-9-]+)?\.vercel\.app$)")

    parsed = urlparse(frontend_url)
    hostname = (parsed.hostname or "").lower()
    if not hostname.endswith(".vercel.app"):
        # Staging commonly uses Vercel preview URLs that are hard to enumerate.
        if str(settings.ENV.value).lower() == "staging":
            regex_parts.append(r"(?:^https://[a-z0-9-]+\.vercel\.app$)")
        return allow_origins, "|".join(regex_parts) if regex_parts else None

    project_slug = hostname[: -len(".vercel.app")].split("-git-")[0].strip()
    if not project_slug:
        if str(settings.ENV.value).lower() == "staging":
            regex_parts.append(r"(?:^https://[a-z0-9-]+\.vercel\.app$)")
        return allow_origins, "|".join(regex_parts) if regex_parts else None

    escaped_slug = re.escape(project_slug)
    auto_regex = rf"^https://{escaped_slug}(?:-git-[a-z0-9-]+)?\.vercel\.app$"
    regex_parts.append(f"(?:{auto_regex})")
    return allow_origins, "|".join(regex_parts)


def create_app() -> FastAPI:
    """Application factory for the FastAPI app."""
    settings = get_settings()
    validate_production_settings(settings)
    configure_observability(settings)

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.API_VERSION,
        docs_url="/docs",
        redoc_url="/redoc",
    )
    allow_origins, allow_origin_regex = _build_cors_settings(settings)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allow_origins,
        allow_origin_regex=allow_origin_regex,
        allow_credentials=settings.ALLOW_CREDENTIALS,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(RequestLoggingMiddleware)
    app.add_middleware(RateLimitMiddleware)

    root_router = APIRouter()

    @root_router.get("/health", summary="Health check")
    def read_health() -> dict[str, str]:
        """Return service health along with database connectivity."""
        db_status = "ok"
        try:
            with SessionLocal() as session:
                session.execute(text("SELECT 1"))
        except SQLAlchemyError:
            db_status = "error"

        refreshed_settings = get_settings()
        return {
            "status": "ok" if db_status == "ok" else "degraded",
            "database": db_status,
            "app": refreshed_settings.APP_NAME,
            "environment": refreshed_settings.ENV.value,
        }

    app.include_router(root_router)

    api_router = APIRouter(prefix=f"/api/{settings.API_VERSION}")
    api_router.include_router(auth.router)
    api_router.include_router(users.router)
    api_router.include_router(reviews.router)
    api_router.include_router(business.router)
    api_router.include_router(google.router)
    api_router.include_router(onboarding.router)
    api_router.include_router(plumbers.router)
    api_router.include_router(social.router)
    api_router.include_router(uploads.router)
    api_router.include_router(billing.router)
    api_router.include_router(stripe_webhooks.router)
    api_router.include_router(phone.router)
    api_router.include_router(phone_analytics.router)
    api_router.include_router(phone_orders.router)
    api_router.include_router(admin.router)
    api_router.include_router(owner_admin.router)

    app.include_router(api_router)
    app.include_router(phone_twilio.router, prefix="/api")
    app.include_router(phone_realtime_ws.router, prefix="/api")
    app.include_router(phone_twilio_ws_debug.router)
    app.include_router(google.legacy_router)

    return app


app = create_app()

