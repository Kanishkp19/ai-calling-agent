from pydantic_settings import BaseSettings
from typing import Literal, Optional
import os


class Settings(BaseSettings):
    # App
    ENVIRONMENT: Literal["development", "production"] = "development"
    SECRET_KEY: str
    BACKEND_CORS_ORIGINS: str = "http://localhost:3000"
    WEBHOOK_BASE_URL: str = "http://localhost:8000"

    # Database
    DATABASE_URL: str
    REDIS_URL: str = "redis://localhost:6379/0"

    # Supabase
    SUPABASE_URL: str
    SUPABASE_SERVICE_ROLE_KEY: str
    # JWT Secret from Supabase Dashboard > Settings > API > JWT Settings
    SUPABASE_JWT_SECRET: str

    # Telephony provider: exotel | plivo | twilio
    TELEPHONY_PROVIDER: Literal["exotel", "plivo", "twilio"] = "exotel"

    # Exotel
    EXOTEL_SID: Optional[str] = None
    EXOTEL_API_KEY: Optional[str] = None
    EXOTEL_API_TOKEN: Optional[str] = None
    EXOTEL_SUBDOMAIN: Optional[str] = None
    EXOTEL_CALLER_ID: Optional[str] = None

    # Plivo
    PLIVO_AUTH_ID: Optional[str] = None
    PLIVO_AUTH_TOKEN: Optional[str] = None
    PLIVO_PHONE_NUMBER: Optional[str] = None

    # Twilio
    TWILIO_ACCOUNT_SID: Optional[str] = None
    TWILIO_AUTH_TOKEN: Optional[str] = None
    TWILIO_PHONE_NUMBER: Optional[str] = None

    # STT
    DEEPGRAM_API_KEY: str

    # TTS provider: gtts | gemini | google | elevenlabs | kokoro
    TTS_PROVIDER: Literal["gtts", "gemini", "google", "elevenlabs", "kokoro"] = "gtts"
    GOOGLE_APPLICATION_CREDENTIALS: Optional[str] = None
    ELEVENLABS_API_KEY: Optional[str] = None
    ELEVENLABS_VOICE_ID: str = "21m00Tcm4TlvDq8ikWAM"
    KOKORO_API_URL: str = "http://localhost:8880"

    # LLM
    GOOGLE_API_KEY: str
    GROQ_API_KEY: Optional[str] = None

    # Lead extraction
    GOOGLE_PLACES_API_KEY: Optional[str] = None
    USE_SCRAPER: bool = True
    SGAI_API_KEY: Optional[str] = None

    # Integrations
    CALCOM_API_KEY: Optional[str] = None
    CALCOM_EVENT_TYPE_ID: Optional[int] = None
    HUBSPOT_ACCESS_TOKEN: Optional[str] = None
    SLACK_WEBHOOK_URL: Optional[str] = None

    @property
    def cors_origins(self) -> list[str]:
        origins = [o.strip() for o in self.BACKEND_CORS_ORIGINS.split(",")]
        if self.WEBHOOK_BASE_URL:
            # Add webhook base URL to allow websocket origins via ngrok
            url = self.WEBHOOK_BASE_URL.strip()
            origins.append(url)
            if url.startswith("https://"):
                origins.append(url.replace("https://", "http://"))
        return origins

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
