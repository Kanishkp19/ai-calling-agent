from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import engine, Base
from config import settings
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all tables on startup (use Alembic for production migrations)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables verified.")
    
    # Warm up local Kokoro TTS pipeline in the background on startup
    if settings.TTS_PROVIDER == "gtts":
        logger.info("Warming up local Kokoro TTS pipeline...")
        import asyncio
        from services.tts import synthesize
        asyncio.create_task(synthesize("warmup"))
        
    yield
    await engine.dispose()


class WSHeaderLoggerMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "websocket":
            headers = scope.get("headers", [])
            decoded_headers = {}
            for k, v in headers:
                try:
                    decoded_headers[k.decode("utf-8")] = v.decode("utf-8")
                except Exception:
                    pass
            print(f"[WS Debug] Incoming WebSocket. Path: {scope.get('path')}, Headers: {decoded_headers}")
        await self.app(scope, receive, send)


app = FastAPI(
    title="VoiceLeads AI API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.ENVIRONMENT == "development" else None,
)

app.add_middleware(WSHeaderLoggerMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routers ──────────────────────────────────────────────────────────────────
from routers.campaigns import router as campaigns_router
from routers.leads import router as leads_router
from routers.calls import router as calls_router
from routers.webhooks import router as webhooks_router
from routers.admin import router as admin_router
from routers.settings import router as settings_router
from routers.meetings import router as meetings_router

app.include_router(campaigns_router, prefix="/api")
app.include_router(leads_router, prefix="/api")
app.include_router(calls_router, prefix="/api")
app.include_router(settings_router, prefix="/api")
app.include_router(webhooks_router)        # No /api prefix — webhooks hit root
app.include_router(admin_router, prefix="/api")


@app.get("/health")
async def health():
    return {"status": "ok", "version": "1.0.0"}
