import asyncio
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from config import settings

# ─── Global engine (used by FastAPI/Uvicorn only) ──────────────────────────────
# Uvicorn runs a single event loop for its lifetime, so a shared pool is safe.
engine = create_async_engine(
    settings.DATABASE_URL,
    pool_size=10,
    max_overflow=20,
    pool_pre_ping=True,
    echo=settings.ENVIRONMENT == "development",
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency — reuses the global shared engine pool."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


# ─── Celery task helpers ────────────────────────────────────────────────────────
# Celery workers run each task in asyncio.run(), which creates a *new* event loop
# per task. asyncpg connections are loop-bound, so the global engine's pool will
# always be "from the wrong loop". The solution: give each task its own engine
# that is born and disposed within that same loop.

@asynccontextmanager
async def task_session() -> AsyncGenerator[AsyncSession, None]:
    """
    Create a fresh SQLAlchemy engine + session scoped to the current event loop.
    Use this instead of AsyncSessionLocal inside Celery tasks.

    Usage:
        async with task_session() as db:
            result = await db.execute(...)
    """
    task_engine = create_async_engine(
        settings.DATABASE_URL,
        pool_size=2,
        max_overflow=0,
        pool_pre_ping=True,
        echo=False,
    )
    factory = async_sessionmaker(task_engine, class_=AsyncSession, expire_on_commit=False)
    try:
        async with factory() as session:
            yield session
    finally:
        await task_engine.dispose()


def run_async(coro) -> None:
    """Run an async coroutine in a new event loop. Use with task_session()."""
    asyncio.run(coro)
