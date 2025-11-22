from collections.abc import AsyncGenerator, Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import get_settings

settings = get_settings()

sync_engine_kwargs: dict = {
    "future": True,
    "pool_pre_ping": True,
    "echo": settings.DB_ECHO,
}
async_engine_kwargs: dict = {
    "pool_pre_ping": True,
    "echo": settings.DB_ECHO,
}

if settings.sync_database_url.startswith("sqlite"):
    sync_engine_kwargs["connect_args"] = {"check_same_thread": False}
    sync_engine_kwargs["pool_pre_ping"] = False
else:
    sync_engine_kwargs.update(
        pool_size=settings.DB_POOL_SIZE,
        max_overflow=settings.DB_MAX_OVERFLOW,
        pool_timeout=settings.DB_POOL_TIMEOUT,
    )

if settings.async_database_url.startswith("sqlite"):
    async_engine_kwargs["connect_args"] = {"check_same_thread": False}
    async_engine_kwargs["pool_pre_ping"] = False
else:
    async_engine_kwargs.update(
        pool_size=settings.DB_POOL_SIZE,
        max_overflow=settings.DB_MAX_OVERFLOW,
        pool_timeout=settings.DB_POOL_TIMEOUT,
    )

engine = create_engine(settings.sync_database_url, **sync_engine_kwargs)
async_engine = create_async_engine(settings.async_database_url, **async_engine_kwargs)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
    class_=Session,
)
AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that provides a synchronous database session."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


async def get_async_db() -> AsyncGenerator[AsyncSession, None]:
    """Optional dependency that yields an async SQLAlchemy session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise

