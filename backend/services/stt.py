"""
Speech-to-text via Deepgram Nova-2.
Free $200 credit on signup — covers ~46,500 minutes of calls.
Real-time streaming via WebSocket. Latency < 300ms.

Latency tuning:
  endpointing=150   → fire after 150ms of silence (reduced from 300ms)
  utterance_end_ms  → removed (endpointing alone is faster)
  interim_results=true → required by Deepgram for proper endpointing
"""
import asyncio
import json
import websockets
from typing import Callable, Awaitable
from config import settings


class DeepgramStream:
    """
    Opens a persistent WebSocket to Deepgram during a call.
    Receives mulaw audio chunks from Twilio/Exotel/Plivo.
    Fires on_transcript callback with the final recognized text.
    """

    def __init__(self, on_transcript: Callable[[str, bool], Awaitable[None]], language: str = "en-IN"):
        self.on_transcript = on_transcript
        self._ws = None
        self._recv_task = None
        self._connected = asyncio.Event()
        self._last_transcript = ""    # Deduplicate repeated transcripts
        self.ws_url = (
            "wss://api.deepgram.com/v1/listen"
            "?model=nova-2"
            "&encoding=mulaw"
            "&sample_rate=8000"
            "&channels=1"
            "&punctuate=true"
            "&smart_format=true"           # Better punctuation = cleaner transcripts
            "&interim_results=true"        # Required for proper endpointing
            "&endpointing=300"             # 300ms silence = end of turn
            "&no_delay=true"               # Return results ASAP, don't buffer
            f"&language={language}"        # Configurable language
        )

    async def connect(self):
        import ssl
        import certifi

        ssl_context = ssl.create_default_context(cafile=certifi.where())
        self._ws = await websockets.connect(
            self.ws_url,
            extra_headers={"Authorization": f"Token {settings.DEEPGRAM_API_KEY}"},
            ping_interval=10,
            ping_timeout=20,
            ssl=ssl_context,
        )
        self._connected.set()
        self._recv_task = asyncio.create_task(self._receive_loop())

    async def send_audio(self, audio_bytes: bytes):
        """Send raw mulaw audio bytes from the phone call."""
        if self._ws and not self._ws.closed:
            await self._ws.send(audio_bytes)

    async def _receive_loop(self):
        """Listen for Deepgram transcription events."""
        try:
            async for message in self._ws:
                data = json.loads(message)
                msg_type = data.get("type")

                if msg_type == "Results":
                    is_final = data.get("is_final", False)
                    speech_final = data.get("speech_final", False)

                    alternatives = data.get("channel", {}).get("alternatives", [])
                    if alternatives:
                        transcript = alternatives[0].get("transcript", "").strip()
                        if transcript:
                            if is_final or speech_final:
                                # Deduplicate: don't fire same transcript twice
                                if transcript != self._last_transcript:
                                    self._last_transcript = transcript
                                    await self.on_transcript(transcript, True)
                            else:
                                # Interim results
                                await self.on_transcript(transcript, False)

        except websockets.exceptions.ConnectionClosed:
            pass  # Call ended — normal

    async def close(self):
        if self._ws:
            try:
                await self._ws.send(json.dumps({"type": "CloseStream"}))
                await self._ws.close()
            except Exception:
                pass
        if self._recv_task:
            self._recv_task.cancel()
