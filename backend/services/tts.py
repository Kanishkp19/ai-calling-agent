"""
Provider-agnostic TTS layer — optimized for low-latency phone calls.

Providers (in recommended order):
  gtts       — COMPLETELY FREE. No API key. No daily limit. Uses Google Translate TTS.
               ~500ms latency. Best for free tier. Set TTS_PROVIDER=gtts
  gemini     — FREE via GOOGLE_API_KEY but capped at 10 requests/day on free tier.
               Upgrade to paid Gemini for production use.
  elevenlabs — Best voice quality. 10k chars/month free. Needs API key.
  kokoro     — 100% free self-hosted. docker run -p 8880:8880 ...

All providers return mulaw 8kHz bytes — the format Twilio Media Streams expects.

Key design: sentence_stream() splits text into sentences and synthesizes
each batch progressively, yielding audio as it arrives. This cuts perceived
latency from 3-5s down to ~600-800ms (first audio after first batch).
"""
import re
import io
import httpx
import audioop
from config import settings
from typing import AsyncIterator


# ─── Public API ──────────────────────────────────────────────────────────────

async def synthesize(text: str, voice_id: str | None = None, language: str | None = None) -> bytes:
    """
    Synthesize full text as a single TTS call.
    Most efficient use of Gemini TTS quota (1 request = 1 response, regardless of length).
    """
    if language is None:
        language = "hi" if (voice_id and voice_id.lower().startswith("hi")) or any("\u0900" <= char <= "\u097F" for char in text) else "en"

    provider = settings.TTS_PROVIDER
    if provider == "gtts":
        return await _gtts(text, language)
    elif provider in ("gemini", "google"):
        return await _gemini_tts(text)
    elif provider == "elevenlabs":
        return await _elevenlabs_tts(text, voice_id or settings.ELEVENLABS_VOICE_ID)
    elif provider == "kokoro":
        return await _kokoro_tts(text)
    else:
        raise ValueError(f"Unknown TTS provider: {provider}")


async def sentence_stream(
    text: str,
    voice_id: str | None = None,
    language: str | None = None,
) -> AsyncIterator[bytes]:
    """
    Yields mulaw 8kHz audio chunks in batches of sentences.
    Batches 2-3 sentences per TTS call to balance:
      - Low perceived latency (first audio after ~1 sentence)
      - API quota efficiency (fewer calls = less rate limit risk)
    """
    sentences = _split_sentences(text)
    if not sentences:
        return

    # Batch sentences: 2 sentences per TTS call for Gemini (rate limit conscious)
    # For ElevenLabs/Kokoro we can do 1 per call as they have higher limits
    batch_size = 2 if settings.TTS_PROVIDER in ("gemini", "google") else 1

    for i in range(0, len(sentences), batch_size):
        batch = " ".join(sentences[i : i + batch_size]).strip()
        if not batch:
            continue
        chunk = await synthesize(batch, voice_id, language)
        yield chunk


def _split_sentences(text: str) -> list[str]:
    """
    Split text into sentences for progressive TTS.
    Keeps short phrases together to avoid overly short TTS calls.
    """
    raw = re.split(r'(?<=[.!?])\s+', text.strip())
    merged = []
    buf = ""
    for s in raw:
        buf = (buf + " " + s).strip() if buf else s
        if len(buf) >= 20:
            merged.append(buf)
            buf = ""
    if buf:
        merged.append(buf)
    return merged if merged else [text]


# ─── Kokoro Local TTS (Replacing gTTS) ─────────────────────────
# Runs in-process using Kokoro-82M model. Optimized for low-latency phone calls.

_kokoro_pipeline = None

def get_kokoro_pipeline():
    global _kokoro_pipeline
    if _kokoro_pipeline is None:
        from kokoro import KPipeline
        # Initialize KPipeline once globally in memory
        # lang_code 'a' = American English, 'b' = British, etc.
        _kokoro_pipeline = KPipeline(lang_code="a")
    return _kokoro_pipeline


class KokoroTTSAdapter:
    def __init__(self, voice="af_heart"):
        self.voice = voice

    def synthesize_stream(self, text: str):
        """
        Generates text to speech, dynamically downsampling 
        from Kokoro's native 24kHz PCM to telephony 8kHz mu-law.
        """
        import numpy as np
        pipeline = get_kokoro_pipeline()
        
        # Kokoro processes text chunks cleanly and yields audio arrays natively
        generator = pipeline(text, voice=self.voice, speed=1.0, split_pattern=r'\n+')
        
        for _, _, audio in generator:
            if audio is None or len(audio) == 0:
                continue
            # 1. Kokoro outputs float32 (numpy or torch). Convert to 16-bit linear PCM (int16)
            if hasattr(audio, "numpy"):
                audio_np = audio.detach().cpu().numpy()
            else:
                audio_np = audio
            pcm_16 = (audio_np * 32767).astype(np.int16).tobytes()
            
            # 2. Downsample from 24000Hz to 8000Hz (telephony standard)
            # audioop.ratecv needs: (fragment, sample_width, channels, in_rate, out_rate, state)
            pcm_8k, _ = audioop.ratecv(pcm_16, 2, 1, 24000, 8000, None)
            
            # 3. Convert 16-bit Linear PCM to 8-bit Mu-law (Telephony payload format)
            mulaw_data = audioop.lin2ulaw(pcm_8k, 2)
            
            yield mulaw_data


async def _gtts(text: str, language: str = "en") -> bytes:
    """
    Google Translate TTS or Kokoro local synthesis.
    If language is Hindi ('hi'), uses gTTS to support Hindi speech.
    Otherwise, uses Kokoro local synthesis.
    """
    import asyncio
    
    if language.startswith("hi"):
        from gtts import gTTS
        from pydub import AudioSegment
        import io
        
        def _synth_gtts():
            tts = gTTS(text=text, lang="hi")
            fp = io.BytesIO()
            tts.write_to_fp(fp)
            fp.seek(0)
            mp3_bytes = fp.read()
            
            audio = AudioSegment.from_file(io.BytesIO(mp3_bytes), format="mp3")
            audio = audio.set_frame_rate(8000).set_channels(1).set_sample_width(2)
            pcm_bytes = audio.raw_data
            return audioop.lin2ulaw(pcm_bytes, 2)
            
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, _synth_gtts)
    else:
        def _synth():
            adapter = KokoroTTSAdapter(voice="af_heart")
            chunks = list(adapter.synthesize_stream(text))
            return b"".join(chunks)

        # Run synchronous model inference in executor to avoid blocking event loop
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, _synth)



# ─── Gemini TTS (FREE via GOOGLE_API_KEY) ────────────────────────────────────

async def _gemini_tts(text: str) -> bytes:
    """
    Synthesize speech with Gemini 2.5 Flash TTS.
    Returns mulaw 8kHz bytes (converted from PCM 24kHz output).
    Latency: ~300-600ms per sentence.
    """
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=settings.GOOGLE_API_KEY)

    response = await client.aio.models.generate_content(
        model="gemini-2.5-flash-preview-tts",
        contents=types.Content(
            parts=[types.Part(text=f"Say exactly: {text}")]
        ),
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(
                        voice_name="Aoede"   # Warm, natural female voice
                    )
                )
            )
        )
    )

    # Gemini TTS returns raw PCM 16-bit signed at 24kHz
    pcm_24k = response.candidates[0].content.parts[0].inline_data.data

    # Resample 24kHz → 8kHz then convert PCM → mulaw (Twilio format)
    pcm_8k, _ = audioop.ratecv(pcm_24k, 2, 1, 24000, 8000, None)
    mulaw_8k = audioop.lin2ulaw(pcm_8k, 2)
    return mulaw_8k


# ─── ElevenLabs (best quality, 10k chars/month free) ─────────────────────────

async def _elevenlabs_tts(text: str, voice_id: str) -> bytes:
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/stream",
            headers={"xi-api-key": settings.ELEVENLABS_API_KEY},
            json={
                "text": text,
                "model_id": "eleven_turbo_v2_5",  # Fastest model
                "voice_settings": {
                    "stability": 0.5,
                    "similarity_boost": 0.75,
                    "style": 0.0,
                    "use_speaker_boost": True,
                },
                "output_format": "ulaw_8000",       # mulaw 8kHz for Twilio
            },
            timeout=15,
        )
        resp.raise_for_status()
        return resp.content


# ─── Kokoro (local, fully free forever) ──────────────────────────────────────

async def _kokoro_tts(text: str) -> bytes:
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"{settings.KOKORO_API_URL}/v1/audio/speech",
            json={
                "model": "kokoro",
                "input": text,
                "voice": "af_heart",
                "response_format": "pcm",
                "speed": 1.0,
            },
            timeout=20,
        )
        resp.raise_for_status()
        mulaw = audioop.lin2ulaw(resp.content, 2)
        return mulaw
