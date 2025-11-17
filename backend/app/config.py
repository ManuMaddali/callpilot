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


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()

