"""
Provider-agnostic telephony layer.
Swap TELEPHONY_PROVIDER in .env — zero code changes needed.
Supports: exotel (India, cheapest) | plivo (global) | twilio (most features)
"""
import httpx
import base64
from config import settings


async def initiate_call(to_number: str, call_id: str) -> str:
    """
    Initiate an outbound call. Returns the provider's call ID.
    The webhook URL tells the provider to hit our backend when the call connects.
    """
    webhook_url = f"{settings.WEBHOOK_BASE_URL}/webhooks/call-answer?call_id={call_id}"
    status_url = f"{settings.WEBHOOK_BASE_URL}/webhooks/call-status?call_id={call_id}"

    if settings.TELEPHONY_PROVIDER == "exotel":
        return await _exotel_call(to_number, webhook_url, status_url)
    elif settings.TELEPHONY_PROVIDER == "plivo":
        return await _plivo_call(to_number, webhook_url, status_url)
    elif settings.TELEPHONY_PROVIDER == "twilio":
        return await _twilio_call(to_number, webhook_url, status_url)
    else:
        raise ValueError(f"Unknown telephony provider: {settings.TELEPHONY_PROVIDER}")


async def end_call(provider_call_id: str) -> bool:
    if settings.TELEPHONY_PROVIDER == "exotel":
        return await _exotel_end(provider_call_id)
    elif settings.TELEPHONY_PROVIDER == "plivo":
        return await _plivo_end(provider_call_id)
    elif settings.TELEPHONY_PROVIDER == "twilio":
        return await _twilio_end(provider_call_id)
    return False


# ─── Exotel ──────────────────────────────────────────────────────────────────

async def _exotel_call(to: str, answer_url: str, status_url: str) -> str:
    auth = base64.b64encode(
        f"{settings.EXOTEL_API_KEY}:{settings.EXOTEL_API_TOKEN}".encode()
    ).decode()

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"https://{settings.EXOTEL_SUBDOMAIN}/v1/Accounts/{settings.EXOTEL_SID}/Calls/connect",
            headers={"Authorization": f"Basic {auth}"},
            data={
                "From": settings.EXOTEL_CALLER_ID,
                "To": to,
                "CallerId": settings.EXOTEL_CALLER_ID,
                "Url": answer_url,
                "StatusCallback": status_url,
                "StatusCallbackEvents[]": ["terminal"],
            },
            timeout=10,
        )
        resp.raise_for_status()
        data = resp.json()
        return data["Call"]["Sid"]


async def _exotel_end(call_sid: str) -> bool:
    auth = base64.b64encode(
        f"{settings.EXOTEL_API_KEY}:{settings.EXOTEL_API_TOKEN}".encode()
    ).decode()
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"https://{settings.EXOTEL_SUBDOMAIN}/v1/Accounts/{settings.EXOTEL_SID}/Calls/{call_sid}",
            headers={"Authorization": f"Basic {auth}"},
            data={"Status": "completed"},
        )
        return resp.status_code == 200


# ─── Plivo ───────────────────────────────────────────────────────────────────

async def _plivo_call(to: str, answer_url: str, status_url: str) -> str:
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"https://api.plivo.com/v1/Account/{settings.PLIVO_AUTH_ID}/Call/",
            auth=(settings.PLIVO_AUTH_ID, settings.PLIVO_AUTH_TOKEN),
            json={
                "from": settings.PLIVO_PHONE_NUMBER,
                "to": to,
                "answer_url": answer_url,
                "answer_method": "POST",
                "hangup_url": status_url,
                "hangup_method": "POST",
            },
            timeout=10,
        )
        resp.raise_for_status()
        return resp.json()["request_uuid"]


async def _plivo_end(call_uuid: str) -> bool:
    async with httpx.AsyncClient() as client:
        resp = await client.delete(
            f"https://api.plivo.com/v1/Account/{settings.PLIVO_AUTH_ID}/Call/{call_uuid}/",
            auth=(settings.PLIVO_AUTH_ID, settings.PLIVO_AUTH_TOKEN),
        )
        return resp.status_code == 204


# ─── Twilio ───────────────────────────────────────────────────────────────────

async def _twilio_call(to: str, answer_url: str, status_url: str) -> str:
    auth = base64.b64encode(
        f"{settings.TWILIO_ACCOUNT_SID}:{settings.TWILIO_AUTH_TOKEN}".encode()
    ).decode()

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{settings.TWILIO_ACCOUNT_SID}/Calls.json",
            headers={"Authorization": f"Basic {auth}"},
            data={
                "To": to,
                "From": settings.TWILIO_PHONE_NUMBER,
                "Url": answer_url,
                "StatusCallback": status_url,
                "StatusCallbackEvent": ["completed", "failed", "no-answer", "busy"],
            },
            timeout=10,
        )
        resp.raise_for_status()
        return resp.json()["sid"]


async def _twilio_end(call_sid: str) -> bool:
    auth = base64.b64encode(
        f"{settings.TWILIO_ACCOUNT_SID}:{settings.TWILIO_AUTH_TOKEN}".encode()
    ).decode()
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{settings.TWILIO_ACCOUNT_SID}/Calls/{call_sid}.json",
            headers={"Authorization": f"Basic {auth}"},
            data={"Status": "completed"},
        )
        return resp.status_code == 200
