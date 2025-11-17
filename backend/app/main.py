from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import auth, users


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

    app.include_router(api_router)

    return app


app = create_app()

