"""
Webhooks from telephony providers + WebSocket for real-time audio streaming.
This is the entry point for every live call.

Flow:
  1. Telephony provider calls /webhooks/call-answer → we return XML/JSON telling it
     to open a media stream WebSocket to /ws/call/{call_id}
  2. WebSocket opens → CallAgent starts → conversation begins
  3. /webhooks/call-status receives final call status → we update DB
"""
import json
import base64
import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Request, Response, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db, AsyncSessionLocal
from models import Call, Lead, Campaign, Persona
from services.agent import CallAgent
import logging

router = APIRouter(prefix="/webhooks", tags=["webhooks"])
logger = logging.getLogger(__name__)

# Active call agents stored in memory: call_id → CallAgent
# In production with multiple workers, use Redis for this
_active_agents: dict[str, CallAgent] = {}


# ─── Call Answer Webhook ─────────────────────────────────────────────────────
# Telephony provider hits this when the prospect picks up.
# We respond with instructions to open a media stream.

@router.post("/call-answer")
async def call_answer(request: Request, call_id: str):
    """
    Returns provider-specific XML/JSON to open a WebSocket media stream.
    The WebSocket URL is /ws/call/{call_id}
    """
    ws_url = f"wss://{request.headers.get('host', 'localhost')}/webhooks/ws/call/{call_id}"

    from config import settings
    provider = settings.TELEPHONY_PROVIDER

    if provider == "twilio":
        # Twilio uses TwiML XML
        xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="{ws_url}" />
  </Connect>
</Response>"""
        return Response(content=xml, media_type="application/xml")

    elif provider == "plivo":
        # Plivo uses XML too (PlivoXML, very similar)
        xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Record recordSession="true" startOnDialAnswer="true" redirect="false"/>
  <Redirect>{ws_url}</Redirect>
</Response>"""
        return Response(content=xml, media_type="application/xml")

    elif provider == "exotel":
        # Exotel uses Exotel XML (Passthru element for streaming)
        xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="{ws_url}" />
  </Connect>
</Response>"""
        return Response(content=xml, media_type="application/xml")


# ─── Call Status Webhook ──────────────────────────────────────────────────────

@router.post("/call-status")
async def call_status(request: Request, call_id: str, db: AsyncSession = Depends(get_db)):
    """Telephony provider sends final call status here."""
    form_data = await request.form()

    # Different providers use different field names
    status_map = {
        # Twilio
        "completed": "completed", "failed": "failed",
        "no-answer": "no_answer", "busy": "busy",
        # Exotel
        "completed": "completed", "failed": "failed",
        "no-answer": "no_answer", "busy": "busy",
        "in-progress": "in_progress",
    }

    raw_status = (
        form_data.get("CallStatus")           # Twilio
        or form_data.get("Status")            # Exotel
        or form_data.get("call_state")        # Plivo
        or "completed"
    )

    mapped_status = status_map.get(raw_status, raw_status)
    duration = int(form_data.get("CallDuration", 0) or form_data.get("Duration", 0) or 0)

    result = await db.execute(select(Call).where(Call.id == call_id))
    call = result.scalar_one_or_none()
    if call:
        call.status = mapped_status
        call.duration_sec = duration
        if mapped_status in ("completed", "failed", "no_answer", "busy"):
            from datetime import datetime
            call.ended_at = datetime.utcnow()
            # Update lead status if still in "calling" state
            lead_result = await db.execute(select(Lead).where(Lead.id == call.lead_id))
            lead = lead_result.scalar_one_or_none()
            if lead and lead.status == "calling":
                if mapped_status == "no_answer":
                    lead.status = "voicemail" if duration == 0 else "pending"
                elif mapped_status == "busy":
                    lead.status = "pending"
                elif mapped_status == "failed":
                    lead.status = "failed"
        await db.commit()

    # Notify the active agent if call ended
    agent = _active_agents.pop(call_id, None)
    if agent:
        await agent.on_call_ended()

    return {"status": "ok"}


# ─── WebSocket: Real-time Audio Stream ───────────────────────────────────────

@router.websocket("/ws/call/{call_id}")
async def call_websocket(websocket: WebSocket, call_id: str):
    """
    The live audio bridge for an active call.
    Receives audio from the telephony provider, pipes through STT → LLM → TTS,
    sends audio back to the call.
    """
    logger.info(f"[WS Debug] Entering call_websocket for call_id={call_id}")
    try:
        await websocket.accept()
        logger.info(f"[WS Debug] websocket.accept() succeeded for call_id={call_id}")
    except Exception as e:
        logger.error(f"[WS Debug] websocket.accept() failed for call_id={call_id}: {e}", exc_info=True)
        raise

    agent: CallAgent | None = None
    stream_sid: str | None = None   # Captured from Twilio's "start" event
    chunk_counter = 0
    current_timestamp_ms = 0

    async def send_audio(audio_bytes: bytes = None, control_message: dict = None):
        """Send TTS audio back to Twilio or send control messages (like clear)."""
        import time
        nonlocal chunk_counter, current_timestamp_ms

        if control_message:
            if stream_sid is None:
                logger.warning(f"[{call_id}] send_control called before streamSid received — dropping control message")
                return
            await websocket.send_text(json.dumps(control_message))
            return

        if stream_sid is None:
            logger.warning(f"[{call_id}] send_audio called before streamSid received — dropping audio")
            return

        if not audio_bytes:
            return

        CHUNK_SIZE = 160  # 20ms of 8kHz mulaw
        start_time = time.time()

        for i in range(0, len(audio_bytes), CHUNK_SIZE):
            chunk = audio_bytes[i:i + CHUNK_SIZE]
            chunk_counter += 1
            payload = base64.b64encode(chunk).decode()

            await websocket.send_text(json.dumps({
                "event": "media",
                "streamSid": stream_sid,
                "media": {
                    "payload": payload,
                    "track": "outbound",
                    "chunk": str(chunk_counter),
                    "timestamp": str(current_timestamp_ms),
                }
            }))
            current_timestamp_ms += 20
            
            # High precision drift correction sleep
            expected_elapsed = (i + CHUNK_SIZE) / 8000.0  # 8000 bytes per second
            actual_elapsed = time.time() - start_time
            sleep_time = expected_elapsed - actual_elapsed
            if sleep_time > 0:
                await asyncio.sleep(sleep_time)

    try:
        # Load call context from DB
        async with AsyncSessionLocal() as db:
            result = await db.execute(select(Call).where(Call.id == call_id))
            call = result.scalar_one_or_none()
            if not call:
                await websocket.close(code=1008)
                return

            lead_result = await db.execute(select(Lead).where(Lead.id == call.lead_id))
            lead = lead_result.scalar_one_or_none()

            campaign_result = await db.execute(select(Campaign).where(Campaign.id == call.campaign_id))
            campaign = campaign_result.scalar_one_or_none()

            persona = None
            if campaign and campaign.persona_id:
                persona_result = await db.execute(select(Persona).where(Persona.id == campaign.persona_id))
                persona = persona_result.scalar_one_or_none()

            if not lead or not persona:
                await websocket.close(code=1008)
                return

            # Update call status
            call.status = "in_progress"
            lead.status = "connected"
            campaign.connected_count = (campaign.connected_count or 0) + 1
            await db.commit()

        # Create agent with a fresh DB session for the duration of the call
        async with AsyncSessionLocal() as agent_db:
            agent = CallAgent(
                call_id=call_id,
                lead=lead,
                persona=persona,
                db=agent_db,
                ws_send=send_audio,
            )
            agent.stream_sid = None
            agent.provider_call_id = call.provider_call_id
            _active_agents[call_id] = agent
            
            # Start pre-synthesizing greeting immediately in the background
            asyncio.create_task(agent.pre_synthesize_greeting())

            # Connect STT (Deepgram) — but do NOT greet yet.
            # We must wait for Twilio's "start" event which carries the streamSid.
            # Without streamSid, any audio we send back is silently dropped by Twilio.
            await agent.connect_stt()

            # Main audio receive loop
            async for message in websocket.iter_text():
                data = json.loads(message)
                event = data.get("event")

                if event == "start":
                    # Twilio sends this first with the streamSid — capture it!
                    stream_sid = data.get("start", {}).get("streamSid")
                    agent.stream_sid = stream_sid
                    logger.info(f"[{call_id}] Twilio stream started: streamSid={stream_sid}")
                    # Now that we have a valid stream, greet the prospect as an interruptible task
                    agent._pending_reply = asyncio.create_task(agent.greet())

                elif event == "media":
                    # Decode mulaw audio from Twilio and pipe to Deepgram STT
                    payload = data.get("media", {}).get("payload", "")
                    if payload:
                        audio_bytes = base64.b64decode(payload)
                        await agent.handle_audio(audio_bytes)

                elif event == "stop":
                    logger.info(f"Stream stop event for call {call_id}")
                    break

    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected for call {call_id}")
    except Exception as e:
        logger.error(f"WebSocket error for call {call_id}: {e}", exc_info=True)
    finally:
        if agent and agent.is_active:
            await agent.on_call_ended()
        if call_id in _active_agents:
            del _active_agents[call_id]
        logger.info(f"WebSocket closed for call {call_id}")
