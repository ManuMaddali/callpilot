from __future__ import annotations

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings, validate_production_settings
from app.constants.plumber_allowlist import (
    PLUMBER_ALLOWLIST_EXACT,
    PLUMBER_ALLOWLIST_PREFIX,
    PLUMBER_DENYLIST_EXACT,
)
from app.db import SessionLocal
from app.logger import configure_observability
from app.middleware.allowlist import AllowlistMiddleware
from app.middleware.rate_limit import RateLimitMiddleware
from app.middleware.request_logging import RequestLoggingMiddleware
from app.routers import (
    auth,
    onboarding,
    phone,
    phone_realtime_ws,
    phone_twilio,
    plumbers,
    users,
)


def create_plumber_app() -> FastAPI:
    settings = get_settings()
    validate_production_settings(settings)
    if settings.is_production and not settings.PLUMBER_ALLOWLIST_ENABLED:
        raise RuntimeError("PLUMBER_ALLOWLIST_ENABLED must be true in production.")
    configure_observability(settings)

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.API_VERSION,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_origin_regex=settings.ALLOWED_ORIGIN_REGEX,
        allow_credentials=settings.ALLOW_CREDENTIALS,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(RequestLoggingMiddleware)
    app.add_middleware(RateLimitMiddleware)
    app.add_middleware(
        AllowlistMiddleware,
        allowlist_exact=PLUMBER_ALLOWLIST_EXACT,
        allowlist_prefix=PLUMBER_ALLOWLIST_PREFIX,
        denylist_exact=PLUMBER_DENYLIST_EXACT,
        enabled=settings.PLUMBER_ALLOWLIST_ENABLED,
    )

    root_router = APIRouter()

    @root_router.get("/health", summary="Health check")
    def read_health() -> dict[str, str]:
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
    api_router.include_router(onboarding.router)
    api_router.include_router(plumbers.router)
    api_router.include_router(phone.router)

    app.include_router(api_router)
    app.include_router(phone_twilio.router, prefix="/api")
    app.include_router(phone_realtime_ws.router, prefix="/api")

    return app


app = create_plumber_app()
