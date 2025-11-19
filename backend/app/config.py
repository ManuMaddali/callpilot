from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    DATABASE_URL: str = Field(
        default="postgresql+psycopg2://postgres:postgres@localhost:5432/local_ai_growth",
        description="SQLAlchemy-compatible database URL.",
    )
    APP_NAME: str = Field(
        default="Local AI Growth Suite API",
        description="Public-facing application name.",
    )
    SECRET_KEY: str = Field(
        default="change-me-in-production",
        description="Secret used for signing JWT access tokens.",
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(
        default=60,
        description="Default expiration for JWT access tokens (minutes).",
    )
    ENV: str = Field(
        default="local",
        description="Deployment environment identifier.",
    )
    OPENAI_API_KEY: str | None = Field(
        default=None,
        description="OpenAI API key for AI-generated review replies.",
    )
    GOOGLE_CLIENT_ID: str | None = Field(
        default=None,
        description="OAuth client ID for Google integrations.",
    )
    GOOGLE_CLIENT_SECRET: str | None = Field(
        default=None,
        description="OAuth client secret for Google integrations.",
    )
    GOOGLE_REDIRECT_URI: str | None = Field(
        default="http://localhost:8000/api/google/callback",
        description="Redirect URI registered with Google for OAuth callbacks.",
    )
    GOOGLE_SCOPES: str = Field(
        default=(
            "https://www.googleapis.com/auth/business.manage,"
            "https://www.googleapis.com/auth/userinfo.email,"
            "https://www.googleapis.com/auth/userinfo.profile"
        ),
        description="Comma-separated list of Google OAuth scopes.",
    )


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()

