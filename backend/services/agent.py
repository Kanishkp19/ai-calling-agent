"""
CallAgent — the brain of a single phone call.
Lifecycle: connect → greet → converse → score → cleanup

LATENCY OPTIMIZATION — streaming pipeline:
  Prospect speaks
    → Deepgram STT fires is_final after 150ms silence  (~150ms)
    → Gemini streams response token-by-token              (~200ms to first token)
    → Each complete sentence → Gemini TTS immediately     (~400ms per sentence)
    → Audio sent to Twilio as soon as TTS returns         (no batching wait)
  Total time from end-of-speech to first audio: ~750ms-1.2s
  (vs 3-6s with the old sequential approach)

One CallAgent instance per active call.
All state (history, turn count) lives here for the duration of the call.
After the call ends, everything is persisted to DB.
"""
import asyncio
import uuid
from difflib import SequenceMatcher
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from models import Call, CallTurn, Lead, Persona, Campaign
from services.stt import DeepgramStream
from services.tts import sentence_stream, synthesize
from services.llm import get_response_stream, get_response
from utils.prompt_builder import build_system_prompt
import logging

logger = logging.getLogger(__name__)

# Filler phrases played immediately while processing — makes the agent feel alive
THINKING_FILLERS = [
    "Sure, one moment.",
    "Let me think about that.",
    "Good question.",
    "Absolutely.",
    "Of course.",
]
_filler_index = 0


class CallAgent:
    def __init__(
        self,
        call_id: str,
        lead: Lead,
        persona: Persona,
        db: AsyncSession,
        ws_send,          # callable: async fn to send audio bytes back to telephony provider
    ):
        self.call_id = call_id
        self.lead = lead
        self.persona = persona
        self.db = db
        self.ws_send = ws_send

        self.system_prompt = build_system_prompt(lead, persona)
        self.history: list[dict] = []          # Gemini chat history
        self.turn_offset_ms = 0
        self.is_active = True
        self._speaking = False                 # True while agent is mid-sentence
        self._pending_reply: asyncio.Task | None = None  # Cancel previous if interrupted
        self.current_spoken_text = ""
        self._greeting_audio = None
        
        # Detect language from voice_id
        self.language = "hi-IN" if persona.voice_id and persona.voice_id.lower().startswith("hi") else "en-IN"
        self.stt = DeepgramStream(on_transcript=self.handle_transcript, language=self.language)

        logger.info(f"CallAgent created: call={call_id} lead={lead.business_name} lang={self.language}")

    async def connect_stt(self):
        """Connect to Deepgram STT. Call this first, before the stream is ready."""
        await self.stt.connect()

    async def pre_synthesize_greeting(self):
        """Pre-synthesize the greeting opening line in background to eliminate initial call delay."""
        greeting = self.persona.opening_line or (
            f"Hi, am I speaking with the owner of {self.lead.business_name}? "
            f"I'm {self.persona.name} calling from {self.persona.company_name}."
        )
        try:
            self._greeting_audio = await synthesize(
                greeting, 
                voice_id=self.persona.voice_id, 
                language=self.language
            )
            logger.info(f"[{self.call_id}] Greeting pre-synthesized successfully ({len(self._greeting_audio)} bytes)")
        except Exception as e:
            logger.error(f"[{self.call_id}] Failed to pre-synthesize greeting: {e}")
            self._greeting_audio = None

    async def greet(self):
        """Speak the greeting once the stream is ready (after streamSid is received)."""
        await asyncio.sleep(0.3)   # Tiny buffer for stream to settle
        await self._speak_greeting()

    async def start(self):
        """Legacy: connect STT and greet (use connect_stt + greet separately for Twilio)."""
        await self.connect_stt()
        await asyncio.sleep(1.0)
        await self._speak_greeting()

    async def handle_audio(self, audio_bytes: bytes):
        """Receive raw audio from the telephony provider and pipe to Deepgram."""
        await self.stt.send_audio(audio_bytes)

    async def _stop_speaking(self):
        """Immediately stop agent speech playback (barge-in) and cancel current task."""
        self._speaking = False
        self.current_spoken_text = ""
        if self._pending_reply and not self._pending_reply.done():
            self._pending_reply.cancel()
            try:
                await self._pending_reply
            except asyncio.CancelledError:
                pass
        if hasattr(self, "stream_sid") and self.stream_sid:
            try:
                await self.ws_send(control_message={"event": "clear", "streamSid": self.stream_sid})
            except Exception as e:
                logger.error(f"[{self.call_id}] Failed to send clear message to Twilio: {e}")

    async def handle_transcript(self, text: str, is_final: bool = True):
        """
        Called by Deepgram when it detects speech (interim or final).
        If interim, we check for barge-in and stop speaking immediately if the user interrupted.
        If final, we run the streaming LLM + TTS pipeline.
        """
        if not self.is_active:
            return

        if not is_final:
            # Interim result: check for barge-in (interruption)
            if self._speaking:
                clean_interim = text.lower().replace(".", "").replace(",", "").strip()
                clean_spoken = self.current_spoken_text.lower().replace(".", "").replace(",", "").strip()
                
                # Compare similarity/subset to ignore echo triggering barge-in
                if clean_interim in clean_spoken or SequenceMatcher(None, clean_interim, clean_spoken).ratio() > 0.45:
                    return
                
                # User interrupted: stop speaking immediately!
                logger.info(f"[{self.call_id}] User interrupted agent (Interim: {text}) — stopping playback")
                await self._stop_speaking()
            return

        # ── Defensive echo deduplication check ──
        last_agent_line = self.history[-1]["parts"][0] if self.history and self.history[-1]["role"] == "model" else ""
        if last_agent_line and SequenceMatcher(None, text.lower(), last_agent_line.lower()).ratio() > 0.85:
            logger.warning(f"[{self.call_id}] Suspected echo, dropping: {text}")
            return

        # If user spoke and we are still speaking (or just finishing), stop speaking first
        if self._speaking:
            await self._stop_speaking()

        logger.info(f"[{self.call_id}] Prospect: {text}")

        # ── Check for stop signals ───────────────────────────────────────────
        if self._wants_to_end(text):
            await self._end_politely()
            return

        # ── Fire the reply pipeline as a background     async def hangup(self):
        """Programmatically hang up the active phone call."""
        self.is_active = False
        if hasattr(self, "provider_call_id") and self.provider_call_id:
            logger.info(f"[{self.call_id}] Triggering telephony hangup for provider_call_id={self.provider_call_id}")
            try:
                from services.telephony import end_call
                await end_call(self.provider_call_id)
            except Exception as e:
                logger.error(f"[{self.call_id}] Failed to end telephony call: {e}")

    async def _streaming_reply(self, user_text: str):
        """
        The full low-latency reply pipeline with conversational filler injection.
        """
        self._speaking = True
        self.current_spoken_text = ""
        should_hangup = False
        try:
            # 1. Save prospect turn
            await self._save_turn("prospect", user_text)

            # 2. Stream Gemini/Groq and TTS each sentence concurrently
            full_reply = ""
            try:
                sentence_queue: asyncio.Queue[str | None] = asyncio.Queue()

                async def collect_sentences():
                    """Pull sentences from LLM stream into the queue."""
                    try:
                        # Inject conversational filler randomly (45% chance) to mask latency
                        import random
                        if random.random() < 0.45:
                            fillers = [
                                "Absolutely.",
                                "Sure.",
                                "Right, I see.",
                                "Yeah, makes sense.",
                                "Okay, got it.",
                            ] if self.language != "hi-IN" else [
                                "जी, बिल्कुल।",
                                "अच्छा, ठीक है।",
                                "जी, मैं समझ गया।",
                                "हाँ, सही बात है।"
                            ]
                            filler = random.choice(fillers)
                            await sentence_queue.put(filler)

                        async for sentence in get_response_stream(
                            system_prompt=self.system_prompt,
                            history=self.history,
                            user_message=user_text,
                        ):
                            await sentence_queue.put(sentence)
                    except Exception as e:
                        logger.error(f"[{self.call_id}] LLM stream error: {e}")
                        raise
                    finally:
                        await sentence_queue.put(None)  # Signal done

                async def speak_sentences():
                    """Pull sentences from queue and TTS+send each immediately."""
                    nonlocal full_reply, should_hangup
                    while True:
                        sentence = await sentence_queue.get()
                        if sentence is None:
                            break
                        
                        # Detect and strip HANGUP tags
                        if "[HANGUP]" in sentence:
                            should_hangup = True
                            sentence = sentence.replace("[HANGUP]", "").strip()
                            if not sentence:
                                continue

                        full_reply += (" " if full_reply else "") + sentence
                        self.current_spoken_text += (" " if self.current_spoken_text else "") + sentence
                        # TTS this sentence and send audio immediately
                        try:
                            audio = await asyncio.wait_for(
                                synthesize(sentence, voice_id=self.persona.voice_id, language=self.language), timeout=8
                            )
                            if self.is_active and not asyncio.current_task().cancelled():
                                await self.ws_send(audio)
                        except asyncio.TimeoutError:
                            logger.warning(f"[{self.call_id}] TTS timeout for sentence: {sentence[:40]}")
                        except asyncio.CancelledError:
                            raise
                        except Exception as e:
                            logger.error(f"[{self.call_id}] TTS error: {e}")

                # Run LLM collection and TTS speaking concurrently
                await asyncio.gather(
                    collect_sentences(),
                    speak_sentences(),
                )
                await asyncio.sleep(0.35)  # echo tail guard after the whole turn's audio is done

            except asyncio.CancelledError:
                logger.info(f"[{self.call_id}] Reply cancelled (barge-in)")
                self.history.append({"role": "user", "parts": [user_text]})
                agent_said = full_reply.strip() if full_reply.strip() else "[Interrupted before responding]"
                self.history.append({"role": "model", "parts": [agent_said]})
                await self._save_turn("agent", f"[Interrupted] {full_reply.strip()}" if full_reply.strip() else "[Interrupted]")
                return
            except Exception as e:
                logger.error(f"[{self.call_id}] Reply pipeline error: {e}")
                full_reply = full_reply or "Sorry, could you give me just one moment?"
                await self._speak(full_reply)

            if "[HANGUP]" in full_reply:
                should_hangup = True
                full_reply = full_reply.replace("[HANGUP]", "").strip()

            if not full_reply:
                return

            logger.info(f"[{self.call_id}] Agent: {full_reply[:80]}...")

            # 3. Update conversation history for next turn
            self.history.append({"role": "user", "parts": [user_text]})
            self.history.append({"role": "model", "parts": [full_reply.strip()]})

            # 4. Save agent turn to DB
            await self._save_turn("agent", full_reply.strip())

            # 5. Handle automated hangup if requested by LLM
            if should_hangup:
                logger.info(f"[{self.call_id}] LLM requested hangup. Terminating call...")
                await self.hangup()

        finally:
            self._speaking = False

    async def on_call_ended(self):
        """Called when telephony provider signals the call is done."""
        self.is_active = False
        if self._pending_reply and not self._pending_reply.done():
            self._pending_reply.cancel()
            try:
                await self._pending_reply
            except asyncio.CancelledError:
                pass
        await self.stt.close()
        await self._post_call_scoring()
        logger.info(f"[{self.call_id}] Call ended and scored.")

    # ─── Private helpers ──────────────────────────────────────────────────────

    async def _speak_greeting(self):
        self._speaking = True
        try:
            greeting = self.persona.opening_line or (
                f"Hi, am I speaking with the owner of {self.lead.business_name}? "
                f"I'm {self.persona.name} calling from {self.persona.company_name}."
            )
            # Add to history immediately so LLM knows greeting was spoken even if interrupted
            self.history.append({"role": "model", "parts": [greeting]})
            await self._save_turn("agent", greeting)
            
            # Use pre-synthesized greeting if available, otherwise synthesize
            if hasattr(self, "_greeting_audio") and self._greeting_audio:
                audio_bytes = self._greeting_audio
            else:
                audio_bytes = await asyncio.wait_for(synthesize(greeting, voice_id=self.persona.voice_id, language=self.language), timeout=15)
                
            await self.ws_send(audio_bytes)
            await asyncio.sleep(0.35)  # echo tail guard
        except asyncio.CancelledError:
            logger.info(f"[{self.call_id}] Greeting interrupted (barge-in)")
            raise
        finally:
            self._speaking = False

    async def _speak(self, text: str):
        """Convert text to audio and send to the live call (full non-streaming version)."""
        self._speaking = True
        try:
            audio_bytes = await asyncio.wait_for(synthesize(text, voice_id=self.persona.voice_id, language=self.language), timeout=15)
            await self.ws_send(audio_bytes)
            await asyncio.sleep(0.35)  # echo tail guard
        except asyncio.TimeoutError:
            logger.error(f"[{self.call_id}] TTS timeout for: {text[:40]}")
        except Exception as e:
            logger.error(f"[{self.call_id}] TTS error: {e}")
        finally:
            self._speaking = False

    async def _save_turn(self, role: str, text: str):
        """Persist a conversation turn to DB — powers the live transcript."""
        turn = CallTurn(
            id=uuid.uuid4(),
            call_id=self.call_id,
            role=role,
            text=text,
            offset_ms=self.turn_offset_ms,
        )
        self.db.add(turn)
        await self.db.commit()
        self.turn_offset_ms += 3000   # rough estimate

    async def _post_call_scoring(self):
        """After call ends: score the lead, update DB, notify if hot."""
        if not self.history:
            return

        transcript_lines = []
        for turn in self.history:
            role = "Agent" if turn["role"] == "model" else "Prospect"
            transcript_lines.append(f"{role}: {turn['parts'][0]}")
        transcript = "\n".join(transcript_lines)

        try:
            from services.llm import score_call
            scoring = await score_call(transcript)
        except Exception as e:
            logger.warning(f"[{self.call_id}] Scoring failed: {e}")
            scoring = {"score": "cold", "reason": "Scoring failed"}

        score = scoring.get("score", "cold")
        reason = scoring.get("reason", "")

        result = await self.db.execute(select(Call).where(Call.id == self.call_id))
        call = result.scalar_one_or_none()
        if call:
            call.score = score
            call.agent_notes = reason
            call.ended_at = datetime.utcnow()
            await self.db.commit()

        result = await self.db.execute(select(Lead).where(Lead.id == str(self.lead.id)))
        lead = result.scalar_one_or_none()
        if lead:
            lead.qualification_score = score
            if score in ("hot", "warm"):
                lead.status = "qualified"
            await self.db.commit()

        if score == "hot":
            await self._notify_hot_lead(reason)

        if score in ("hot", "warm"):
            try:
                from services.crm import sync_lead
                contact_id = await sync_lead(self.lead)
                if contact_id:
                    fresh = (await self.db.execute(select(Lead).where(Lead.id == str(self.lead.id)))).scalar_one_or_none()
                    if fresh:
                        fresh.hubspot_contact_id = contact_id
                        await self.db.commit()
            except Exception as e:
                logger.warning(f"[{self.call_id}] CRM sync failed: {e}")

    async def _notify_hot_lead(self, reason: str):
        from config import settings
        import httpx
        if not settings.SLACK_WEBHOOK_URL:
            return
        async with httpx.AsyncClient() as client:
            await client.post(settings.SLACK_WEBHOOK_URL, json={
                "text": (
                    f"🔥 *Hot Lead!*\n"
                    f"*Business:* {self.lead.business_name}\n"
                    f"*Phone:* {self.lead.phone}\n"
                    f"*City:* {self.lead.city}\n"
                    f"*Reason:* {reason}\n"
                    f"→ Check dashboard for full transcript"
                )
            })

    def _wants_to_end(self, text: str) -> bool:
        stop_phrases = [
            "stop calling", "don't call again", "remove my number",
            "not interested", "do not call", "wrong number",
        ]
        text_lower = text.lower()
        return any(phrase in text_lower for phrase in stop_phrases)

    async def _end_politely(self):
        farewell = (
            f"Absolutely, I completely understand. Thank you so much for your time "
            f"and all the best with {self.lead.business_name}! Have a great day."
        )
        await self._save_turn("agent", farewell)
        await self._speak(farewell)
        await asyncio.sleep(2)
        self.is_active = False
        await self.on_call_ended()
