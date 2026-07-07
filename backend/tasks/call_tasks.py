"""
Celery tasks for call scheduling and dispatch.
The scheduler runs every 60 seconds and checks:
  - Are there active campaigns?
  - Is it within their call hours?
  - Have they not hit their daily call limit?
  - Are there pending leads?
→ If all yes: enqueue a call for the next pending lead.
"""
import asyncio
import uuid
from datetime import datetime, time
from sqlalchemy import select, and_, func

from tasks.celery_app import celery_app
from database import task_session, run_async
from models import Campaign, Lead, Call
from services.telephony import initiate_call
import logging

logger = logging.getLogger(__name__)


@celery_app.task(name="tasks.call_tasks.run_campaign_scheduler")
def run_campaign_scheduler():
    """Runs every 60 seconds via Celery Beat. Checks all active campaigns."""
    run_async(_run_scheduler())


async def _run_scheduler():
    async with task_session() as db:
        now = datetime.now()
        current_time = now.time().replace(second=0, microsecond=0)

        # Get all active campaigns
        result = await db.execute(
            select(Campaign).where(Campaign.status == "active")
        )
        campaigns = result.scalars().all()

        for campaign in campaigns:
            await _process_campaign(db, campaign, now, current_time)


async def _process_campaign(db, campaign: Campaign, now: datetime, current_time: time):
    # Check call hours
    start_h, start_m = map(int, campaign.call_hours_start.split(":"))
    end_h, end_m = map(int, campaign.call_hours_end.split(":"))
    start_time = time(start_h, start_m)
    end_time = time(end_h, end_m)

    if not (start_time <= current_time <= end_time):
        return   # Outside call hours for this campaign

    # Check daily call limit
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    calls_today = await db.execute(
        select(func.count(Call.id)).where(
            and_(
                Call.campaign_id == campaign.id,
                Call.started_at >= today_start,
            )
        )
    )
    count_today = calls_today.scalar() or 0

    if count_today >= campaign.max_calls_per_day:
        return   # Hit daily limit

    # Get next pending lead
    result = await db.execute(
        select(Lead).where(
            and_(
                Lead.campaign_id == campaign.id,
                Lead.status == "pending",
                Lead.call_attempts < 3,   # max 3 attempts per lead
            )
        ).limit(1)
    )
    lead = result.scalar_one_or_none()

    if not lead:
        # No more pending leads — mark campaign complete
        campaign.status = "completed"
        await db.commit()
        logger.info(f"Campaign {campaign.name} completed — no more leads")
        return

    # Dispatch the call
    place_call.delay(str(lead.id), str(campaign.id))
    logger.info(f"Dispatched call: lead={lead.business_name} campaign={campaign.name}")


@celery_app.task(name="tasks.call_tasks.place_call", bind=True, max_retries=2)
def place_call(self, lead_id: str, campaign_id: str):
    """Initiate a single outbound call to a lead."""
    run_async(_place_call(lead_id, campaign_id))


async def _place_call(lead_id: str, campaign_id: str):
    async with task_session() as db:
        # Load lead
        result = await db.execute(select(Lead).where(Lead.id == lead_id))
        lead = result.scalar_one_or_none()
        if not lead or lead.status not in ("pending",):
            return

        # Create Call record
        call = Call(
            id=uuid.uuid4(),
            lead_id=lead.id,
            campaign_id=campaign_id,
            tenant_id=lead.tenant_id,
            status="initiated",
        )
        db.add(call)

        # Update lead status
        lead.status = "calling"
        lead.call_attempts += 1
        lead.last_called_at = datetime.utcnow()

        await db.commit()

        # Fire the actual call via telephony provider
        try:
            provider_call_id = await initiate_call(
                to_number=lead.phone,
                call_id=str(call.id),
            )
            call.provider_call_id = provider_call_id
            call.status = "ringing"
            await db.commit()
            logger.info(f"Call placed: {lead.phone} → provider_id={provider_call_id}")
        except Exception as e:
            call.status = "failed"
            lead.status = "failed"
            await db.commit()
            logger.error(f"Call failed for lead {lead_id}: {e}")
            raise
