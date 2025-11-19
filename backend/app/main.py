from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import auth, billing, business, google, phone, reviews, social, stripe_webhooks, users


def create_app() -> FastAPI:
    """Application factory for the FastAPI app."""
    settings = get_settings()

    app = FastAPI(title=settings.APP_NAME)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:3000"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    root_router = APIRouter()

    @root_router.get("/health", summary="Health check")
    def read_health() -> dict[str, str]:
        """Return basic service health details."""
        refreshed_settings = get_settings()
        return {"status": "ok", "app": refreshed_settings.APP_NAME}

    app.include_router(root_router)

    api_router = APIRouter(prefix="/api")
    api_router.include_router(auth.router)
    api_router.include_router(users.router)
    api_router.include_router(reviews.router)

    app.include_router(api_router)
    app.include_router(business.router)
    app.include_router(google.router)
    app.include_router(social.router)
    app.include_router(billing.router)
    app.include_router(stripe_webhooks.router)
    app.include_router(phone.router, prefix="/api/phone", tags=["phone"])

    return app


app = create_app()

