"""
HubSpot CRM sync.
Free tier: unlimited contacts and deals.
Set HUBSPOT_ACCESS_TOKEN in .env (private app token, not OAuth).

Triggered automatically after a call ends if lead score is warm or hot.
"""
import httpx
from config import settings
from models import Lead
import logging

logger = logging.getLogger(__name__)

BASE = "https://api.hubapi.com/crm/v3"


async def sync_lead(lead: Lead) -> str | None:
    """
    Create or update a HubSpot Contact + Deal for a qualified lead.
    Returns HubSpot contact ID, or None if sync disabled/failed.
    """
    if not settings.HUBSPOT_ACCESS_TOKEN:
        logger.info("HubSpot not configured — skipping CRM sync")
        return None

    headers = {
        "Authorization": f"Bearer {settings.HUBSPOT_ACCESS_TOKEN}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient() as client:
        # ── Create Contact ──────────────────────────────────────────────────
        contact_props = {
            "phone": lead.phone,
            "company": lead.business_name,
            "city": lead.city,
            "hs_lead_status": "NEW" if lead.qualification_score == "hot" else "OPEN",
            "jobtitle": "Business Owner",
        }
        if lead.website_url:
            contact_props["website"] = lead.website_url

        try:
            # Search for existing contact by phone first
            search_resp = await client.post(
                f"{BASE}/objects/contacts/search",
                headers=headers,
                json={
                    "filterGroups": [{
                        "filters": [{"propertyName": "phone", "operator": "EQ", "value": lead.phone}]
                    }],
                    "limit": 1,
                },
            )
            search_data = search_resp.json()
            existing_contacts = search_data.get("results", [])

            if existing_contacts:
                contact_id = existing_contacts[0]["id"]
                # Update existing
                await client.patch(
                    f"{BASE}/objects/contacts/{contact_id}",
                    headers=headers,
                    json={"properties": contact_props},
                )
                logger.info(f"Updated HubSpot contact {contact_id} for {lead.business_name}")
            else:
                # Create new
                create_resp = await client.post(
                    f"{BASE}/objects/contacts",
                    headers=headers,
                    json={"properties": contact_props},
                )
                create_resp.raise_for_status()
                contact_id = create_resp.json()["id"]
                logger.info(f"Created HubSpot contact {contact_id} for {lead.business_name}")

        except Exception as e:
            logger.error(f"HubSpot contact sync failed for {lead.business_name}: {e}")
            return None

        # ── Create Deal ─────────────────────────────────────────────────────
        try:
            deal_stage = "appointmentscheduled" if lead.status == "booked" else "qualifiedtobuy"
            deal_resp = await client.post(
                f"{BASE}/objects/deals",
                headers=headers,
                json={
                    "properties": {
                        "dealname": f"{lead.business_name} — Website",
                        "dealstage": deal_stage,
                        "pipeline": "default",
                        "closedate": "",
                        "hs_priority": "high" if lead.qualification_score == "hot" else "medium",
                    }
                },
            )
            if deal_resp.status_code in (200, 201):
                deal_id = deal_resp.json()["id"]

                # Associate contact ↔ deal
                await client.put(
                    f"{BASE}/associations/contact/{contact_id}/deal/{deal_id}/contact_to_deal",
                    headers=headers,
                    json={},
                )
                logger.info(f"Created HubSpot deal {deal_id} for {lead.business_name}")

        except Exception as e:
            logger.warning(f"HubSpot deal creation failed: {e}")
            # Don't fail — contact was synced, deal is secondary

        return contact_id
