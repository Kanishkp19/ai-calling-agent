"""
Cal.com integration for booking consultation meetings.
Free tier available — no monthly fee, just an API key.
Set CALCOM_API_KEY and CALCOM_EVENT_TYPE_ID in .env.
"""
import httpx
from config import settings
from datetime import datetime, timedelta
import logging

logger = logging.getLogger(__name__)

CALCOM_BASE = "https://api.cal.com/v2"


async def get_available_slots(n: int = 3) -> list[dict]:
    """
    Returns the next N available consultation slots.
    Called by the AI agent mid-call to offer booking times.
    Returns: [{ "time": "2026-06-25T10:00:00Z", "label": "Wednesday 25 June at 10:00 AM" }]
    """
    if not settings.CALCOM_API_KEY or not settings.CALCOM_EVENT_TYPE_ID:
        # Return mock slots if Cal.com not configured
        now = datetime.utcnow()
        slots = []
        for i in range(1, 6):
            candidate = now + timedelta(days=i)
            if candidate.weekday() < 5:  # weekday only
                for hour in [10, 14, 16]:
                    slot_dt = candidate.replace(hour=hour, minute=0, second=0, microsecond=0)
                    slots.append({
                        "time": slot_dt.isoformat() + "Z",
                        "label": slot_dt.strftime("%A %d %B at %I:%M %p"),
                    })
                    if len(slots) >= n:
                        return slots
        return slots[:n]

    try:
        now = datetime.utcnow()
        end = now + timedelta(days=7)

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{CALCOM_BASE}/slots/available",
                params={
                    "eventTypeId": settings.CALCOM_EVENT_TYPE_ID,
                    "startTime": now.isoformat() + "Z",
                    "endTime": end.isoformat() + "Z",
                },
                headers={"Authorization": f"Bearer {settings.CALCOM_API_KEY}"},
                timeout=10,
            )
            resp.raise_for_status()
            data = resp.json()

        slots = []
        for date_str, day_slots in sorted(data.get("slots", {}).items()):
            for slot in day_slots:
                t = slot.get("time", "")
                if t:
                    dt = datetime.fromisoformat(t.replace("Z", "+00:00"))
                    slots.append({
                        "time": t,
                        "label": dt.strftime("%A %d %B at %I:%M %p"),
                    })
                    if len(slots) >= n:
                        return slots
        return slots[:n]

    except Exception as e:
        logger.error(f"Cal.com get_slots error: {e}")
        return []


async def book_slot(
    slot_time: str,
    attendee_name: str,
    attendee_email: str,
    attendee_phone: str,
    timezone: str = "Asia/Kolkata",
) -> str | None:
    """
    Book a consultation slot on Cal.com.
    Returns the booking UID on success, None on failure.
    """
    if not settings.CALCOM_API_KEY or not settings.CALCOM_EVENT_TYPE_ID:
        logger.warning("Cal.com not configured — returning mock booking UID")
        return f"mock-booking-{attendee_phone[-4:]}"

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{CALCOM_BASE}/bookings",
                headers={
                    "Authorization": f"Bearer {settings.CALCOM_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "eventTypeId": settings.CALCOM_EVENT_TYPE_ID,
                    "start": slot_time,
                    "attendee": {
                        "name": attendee_name,
                        "email": attendee_email or f"{attendee_phone}@voiceleads.placeholder",
                        "timeZone": timezone,
                    },
                    "metadata": {
                        "phone": attendee_phone,
                    },
                },
                timeout=10,
            )
            resp.raise_for_status()
            data = resp.json()
            uid = data.get("uid") or data.get("data", {}).get("uid")
            logger.info(f"Booked Cal.com slot: uid={uid} time={slot_time}")
            return uid

    except Exception as e:
        logger.error(f"Cal.com booking error: {e}")
        return None


def slots_to_speech(slots: list[dict]) -> str:
    """
    Convert a list of slots into a natural-sounding spoken sentence for the AI agent.
    Example: "I have slots on Wednesday the 25th at 10 AM, or Thursday the 26th at 2 PM.
              Which works better for you?"
    """
    if not slots:
        return "I can check our availability and send you a booking link on WhatsApp. Would that work?"

    if len(slots) == 1:
        return f"I have a slot available on {slots[0]['label']}. Does that work for you?"

    labels = [s["label"] for s in slots[:2]]
    return f"I have slots on {labels[0]}, or {labels[1]}. Which works better for you?"
