import os
import tempfile
from enum import Enum
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Environment(str, Enum):
    """Supported deployment environments."""

    LOCAL = "local"
    DEV = "dev"
    STAGING = "staging"
    PRODUCTION = "production"


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=(".env", ".env.local"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = Field(default="Local AI Growth Suite API", description="Public-facing application name.")
    ENV: Environment = Field(default=Environment.LOCAL, description="Deployment environment identifier.")
    API_VERSION: str = Field(default="v1", description="Semantic API version exposed via routing.")
    API_HOST: str = Field(default="0.0.0.0", description="Bind host for ASGI server.")
    API_PORT: int = Field(default=8000, description="Port exposed by the ASGI server.")
    API_BASE_URL: str = Field(default="http://localhost:8000", description="Public base URL for the API.")
    BACKEND_PUBLIC_URL: str = Field(
        default="http://localhost:8000",
        description="Externally reachable URL used when constructing webhooks.",
    )
    FRONTEND_URL: str = Field(default="http://localhost:3000", description="Primary frontend origin.")
    ALLOWED_ORIGINS: List[str] = Field(default_factory=lambda: ["http://localhost:3000"], description="CORS origins.")
    # Useful for Vercel preview domains in staging. When set, CORSMiddleware will
    # allow origins that match the regex (in addition to explicit origins).
    ALLOWED_ORIGIN_REGEX: str | None = Field(
        default=None,
        description="Optional regex for allowed CORS origins (FastAPI CORSMiddleware allow_origin_regex).",
    )
    ALLOW_CREDENTIALS: bool = Field(default=True, description="Allow CORS credential headers.")

    SECRET_KEY: str = Field(default="change-me-in-production", description="Secret used for signing JWT tokens.")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, description="JWT expiration minutes.")

    DATABASE_URL: str = Field(
        default="postgresql+psycopg2://postgres:postgres@localhost:5432/local_ai_growth",
        description="SQLAlchemy-compatible database URL.",
    )
    ASYNC_DATABASE_URL: str | None = Field(
        default=None,
        description="Optional async SQLAlchemy connection string. Derived when omitted.",
    )
    USE_SQLITE_FOR_LOCAL: bool = Field(
        default=False,
        description="When true and ENV=local, use SQLite file specified by SQLITE_PATH.",
    )
    SQLITE_PATH: str = Field(
        default="local_ai_growth.db",
        description="Path to SQLite database for local development fallbacks.",
    )
    ALEMBIC_DATABASE_URL: str | None = Field(
        default=None,
        description="Optional override for Alembic migrations.",
    )
    DB_POOL_SIZE: int = Field(default=5, description="SQLAlchemy connection pool size.")
    DB_MAX_OVERFLOW: int = Field(default=10, description="Max overflow connections for SQLAlchemy.")
    DB_POOL_TIMEOUT: int = Field(default=30, description="Seconds to wait for a connection from the pool.")
    DB_ECHO: bool = Field(default=False, description="Enable SQL echo for debugging.")

    LOG_LEVEL: str = Field(default="INFO", description="Application log level.")
    ENABLE_REQUEST_LOGGING: bool = Field(default=True, description="Toggle request logging middleware.")
    REQUEST_LOG_EXCLUDE_PATHS: List[str] = Field(default_factory=lambda: ["/health"], description="Paths ignored by request logs.")
    REQUEST_ID_HEADER: str = Field(default="x-request-id", description="Header used to correlate logs.")
    ENABLE_RATE_LIMITING: bool = Field(default=False, description="Toggle API rate limiting middleware.")
    RATE_LIMIT_REQUESTS: int = Field(default=120, description="Number of requests allowed per window.")
    RATE_LIMIT_WINDOW_SECONDS: int = Field(default=60, description="Window size in seconds.")
    RATE_LIMIT_REDIS_URL: str | None = Field(default=None, description="Redis connection string for rate limiting.")
    RATE_LIMIT_TWILIO_INBOUND_PER_MIN: int = Field(default=60, description="Twilio inbound webhook rate per IP.")
    RATE_LIMIT_TWILIO_STATUS_PER_MIN: int = Field(default=120, description="Twilio status webhook rate per IP.")
    RATE_LIMIT_TWILIO_STATUS_GLOBAL_PER_MIN: int = Field(default=300, description="Twilio status global rate.")
    RATE_LIMIT_WS_PER_MIN: int = Field(default=30, description="Realtime WS rate per IP.")
    RATE_LIMIT_WS_PER_CALL_PER_MIN: int = Field(default=15, description="Realtime WS rate per call_id.")
    RATE_LIMIT_PLUMBER_PER_MIN: int = Field(default=120, description="Plumber UI API rate per IP.")
    TRUST_PROXY_HEADERS: bool = Field(
        default=False,
        description="Trust X-Forwarded-* headers for client IP resolution.",
    )

    SENTRY_DSN: str | None = Field(default=None, description="Sentry DSN for error reporting.")
    SENTRY_ENVIRONMENT: str | None = Field(default=None, description="Sentry environment label.")
    SENTRY_TRACES_SAMPLE_RATE: float = Field(default=0.1, description="Sample rate for tracing.")
    SENTRY_PROFILES_SAMPLE_RATE: float = Field(default=0.1, description="Sample rate for profiling.")

    OPENAI_API_KEY: str = Field(
        default="",
        description="OpenAI API key used for AI features (reviews + realtime phone).",
    )
    REALTIME_VAD_SILENCE_MS: int = Field(
        default=800,
        description=(
            "Silence (ms) before the caller's turn is considered finished. Lower is snappier; "
            "too low cuts off callers who pause mid-address."
        ),
    )
    OPENAI_REALTIME_MODEL: str = Field(
        default="gpt-realtime",
        description="OpenAI Realtime model used for the live phone agent.",
    )
    USE_ELEVENLABS_TTS: bool = Field(
        default=False,
        description="When true, use ElevenLabs for phone agent speech synthesis.",
    )
    ELEVENLABS_API_KEY: str | None = Field(
        default=None,
        description="ElevenLabs API key for TTS.",
    )
    ELEVENLABS_VOICE_ID: str | None = Field(
        default=None,
        description="ElevenLabs voice ID used for phone agent speech.",
    )
    ELEVENLABS_MODEL_ID: str | None = Field(
        default=None,
        description="ElevenLabs model ID (e.g., multilingual or turbo).",
    )
    ELEVENLABS_GREETING_SPEED: float = Field(
        default=0.9,
        description="Speaking speed for the call greeting (ElevenLabs allows 0.7-1.2; 1.0 is the voice's normal pace).",
    )
    ELEVENLABS_OUTPUT_FORMAT: str = Field(
        default="ulaw_8000",
        description="ElevenLabs output audio format (e.g., ulaw_8000, pcm_16000).",
    )
    PCMU_LOOPBACK: bool = Field(
        default=False,
        description="Bypass audio conversions and stream PCMU end-to-end in realtime calls.",
    )
    TWILIO_ACCOUNT_SID: str | None = Field(default=None, description="Primary Twilio account SID.")
    TWILIO_AUTH_TOKEN: str | None = Field(default=None, description="Auth token used for Twilio signature validation.")
    TWILIO_VALIDATE_SIGNATURES: bool = Field(
        default=True,
        description="Require Twilio webhook signature validation (forced on in production).",
    )
    TWILIO_PUBLIC_BASE_URL: str | None = Field(
        default=None,
        description="Public base URL used to validate Twilio webhook signatures.",
    )
    PHONE_REALTIME_WS_TOKEN_TTL_SECONDS: int = Field(
        default=120,
        description="TTL in seconds for Twilio Media Streams WebSocket auth tokens.",
    )
    PLUMBER_AI_KILL_SWITCH: bool = Field(
        default=False,
        description="Disable plumber AI answering globally.",
    )
    PLUMBER_ALERT_THRESHOLD: int = Field(
        default=20,
        description="Alert threshold for plumber AI failures per window.",
    )
    PLUMBER_ALERT_WINDOW_SECONDS: int = Field(
        default=300,
        description="Alert aggregation window in seconds.",
    )
    PLUMBER_ALERT_DEDUP_SECONDS: int = Field(
        default=300,
        description="Alert deduplication window in seconds.",
    )
    TWILIO_PHONE_NUMBER: str | None = Field(
        default=None,
        description="Default Twilio phone number used for shared inbound flows.",
    )
    GOOGLE_CLIENT_ID: str | None = Field(default=None, description="OAuth client ID for Google integrations.")
    GOOGLE_CLIENT_SECRET: str | None = Field(default=None, description="OAuth client secret for Google integrations.")
    GOOGLE_REDIRECT_URI: str | None = Field(
        default="http://localhost:8000/api/v1/google/oauth/callback",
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

    STRIPE_API_KEY: str | None = Field(default=None, description="Secret Stripe API key used for server-side calls.")
    STRIPE_PUBLIC_KEY: str | None = Field(
        default=None,
        description="Publishable Stripe key exposed to the frontend when needed.",
    )
    STRIPE_WEBHOOK_SECRET: str | None = Field(
        default=None,
        description="Signing secret for validating Stripe webhook payloads.",
    )
    STRIPE_CHECKOUT_SUCCESS_URL: str = Field(
        default="http://localhost:3000/billing/success",
        description="Return URL after completing Stripe Checkout.",
    )
    STRIPE_CHECKOUT_CANCEL_URL: str = Field(
        default="http://localhost:3000/billing/cancel",
        description="Return URL after canceling Stripe Checkout.",
    )
    STRIPE_PORTAL_RETURN_URL: str | None = Field(
        default="http://localhost:3000/billing/portal-return",
        description="Destination after closing the Stripe Billing Portal.",
    )
    STRIPE_PRICE_BASIC_REVIEWS: str | None = Field(
        default=None,
        description="Stripe price ID for the Basic Reviews plan.",
    )
    STRIPE_PRICE_SOCIAL_PRO: str | None = Field(
        default=None,
        description="Stripe price ID for the Social Pro plan.",
    )
    STRIPE_PRICE_CALL_AGENT: str | None = Field(
        default=None,
        description="Stripe price ID for the Call Agent plan.",
    )
    STRIPE_PRICE_FULL_SUITE: str | None = Field(
        default=None,
        description="Stripe price ID for the Full Suite plan.",
    )

    SUPABASE_URL: str | None = Field(default=None, description="Supabase project URL.")
    SUPABASE_SERVICE_ROLE_KEY: str | None = Field(
        default=None,
        description="Service role key used for server-side Supabase Storage operations.",
    )
    SUPABASE_STORAGE_BUCKET: str = Field(
        default="social-assets",
        description="Supabase Storage bucket used for uploaded media.",
    )
    SUPABASE_STORAGE_FOLDER: str = Field(
        default="uploads",
        description="Folder/prefix within the Supabase bucket for media assets.",
    )
    SUPABASE_SIGNED_URL_EXPIRES: int = Field(
        default=300,
        description="Expiration for Supabase signed upload URLs in seconds.",
    )
    SUPABASE_MAX_FILE_SIZE: int = Field(
        default=10 * 1024 * 1024,
        description="Maximum allowed upload size in bytes.",
    )
    SOCIAL_VIDEO_TEMP_DIR: str = Field(
        default=".tmp/social_videos",
        description="Directory for assembling rendered social videos.",
    )
    SOCIAL_VIDEO_BACKGROUND_MUSIC_PATH: str | None = Field(
        default=None,
        description="Optional MP3 used as default background music for renders.",
    )
    SOCIAL_VIDEO_STORAGE_FOLDER: str = Field(
        default="videos",
        description="Supabase Storage folder used for rendered social videos.",
    )

    GUNICORN_WORKERS: int = Field(default=4, description="Gunicorn worker count.")
    GUNICORN_THREADS: int = Field(default=1, description="Gunicorn threads per worker.")
    GUNICORN_TIMEOUT: int = Field(default=60, description="Gunicorn worker timeout seconds.")

    ADMIN_EMAILS: List[str] = Field(default_factory=list, description="Emails seeded with admin role.")
    ADMIN_EMAIL_DOMAINS: List[str] = Field(default_factory=list, description="Domains automatically granted admin access.")
    ENABLE_AUDIT_LOGGING: bool = Field(default=True, description="Toggle audit logging for sensitive events.")
    FEATURE_REVIEWS_ENABLED: bool = Field(default=True, description="Feature flag for reviews engine.")
    FEATURE_SOCIAL_ENABLED: bool = Field(default=True, description="Feature flag for social engine.")
    FEATURE_PHONE_ENABLED: bool = Field(default=True, description="Feature flag for phone agent.")
    LOCAL_FORCE_ALL_FEATURES: bool = Field(
        default=True,
        description="When ENV=local, automatically grant all feature flags regardless of subscription plan.",
    )
    PLUMBER_ALLOWLIST_ENABLED: bool = Field(
        default=False,
        description="Enable plumber-only route allowlist middleware.",
    )

    @property
    def alembic_url(self) -> str:
        """Return the database URL to be used by Alembic."""
        return self.ALEMBIC_DATABASE_URL or self.DATABASE_URL

    @property
    def is_production(self) -> bool:
        """Return True when running in a prod-like environment."""
        return self.ENV in {Environment.STAGING, Environment.PRODUCTION}

    def _sqlite_file_path(self) -> Path:
        # ":memory:" used to resolve to a real file literally named ":memory:",
        # so test data leaked between runs. Use a fresh per-process temp file
        # instead (a file, not true in-memory, so app threads share tables).
        if self.SQLITE_PATH.strip() == ":memory:":
            return Path(tempfile.gettempdir()) / f"smbs_agent_test_{os.getpid()}.db"
        return Path(self.SQLITE_PATH).expanduser().resolve()

    @property
    def sqlite_sync_url(self) -> str:
        """Return the SQLite sync URL."""
        return f"sqlite+pysqlite:///{self._sqlite_file_path()}"

    @property
    def sqlite_async_url(self) -> str:
        """Return the SQLite async URL."""
        return f"sqlite+aiosqlite:///{self._sqlite_file_path()}"

    @property
    def sync_database_url(self) -> str:
        """Return the runtime sync database URL with env-specific overrides."""
        if self.ENV == Environment.LOCAL and self.USE_SQLITE_FOR_LOCAL:
            return self.sqlite_sync_url
        return self.DATABASE_URL

    @property
    def async_database_url(self) -> str:
        """Derive an async SQLAlchemy URL when not explicitly provided."""
        if self.ENV == Environment.LOCAL and self.USE_SQLITE_FOR_LOCAL:
            return self.sqlite_async_url
        if self.ASYNC_DATABASE_URL:
            return self.ASYNC_DATABASE_URL
        if self.DATABASE_URL.startswith("postgresql+psycopg2://"):
            return self.DATABASE_URL.replace("postgresql+psycopg2://", "postgresql+asyncpg://", 1)
        if self.DATABASE_URL.startswith("postgresql://"):
            return self.DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)
        if self.DATABASE_URL.startswith("mysql+pymysql://"):
            return self.DATABASE_URL.replace("mysql+pymysql://", "mysql+aiomysql://", 1)
        return self.DATABASE_URL

    @field_validator("LOG_LEVEL")
    @classmethod
    def validate_log_level(cls, value: str) -> str:
        """Normalize log level to uppercase."""
        return value.upper()


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()


def validate_production_settings(settings: Settings) -> None:
    if not settings.is_production:
        return
    errors: list[str] = []
    if not settings.SECRET_KEY or settings.SECRET_KEY == "change-me-in-production" or len(settings.SECRET_KEY) < 32:
        errors.append("SECRET_KEY")
    if not settings.TWILIO_ACCOUNT_SID:
        errors.append("TWILIO_ACCOUNT_SID")
    if not settings.TWILIO_AUTH_TOKEN:
        errors.append("TWILIO_AUTH_TOKEN")
    if not settings.OPENAI_API_KEY:
        errors.append("OPENAI_API_KEY")
    if not settings.TWILIO_PUBLIC_BASE_URL:
        errors.append("TWILIO_PUBLIC_BASE_URL")
    if not settings.RATE_LIMIT_REDIS_URL:
        errors.append("RATE_LIMIT_REDIS_URL")
    if not settings.ENABLE_RATE_LIMITING:
        errors.append("ENABLE_RATE_LIMITING")
    if errors:
        raise RuntimeError(f"Missing or insecure production settings: {', '.join(sorted(errors))}")

