import asyncio
from sqlalchemy import select
from tasks.celery_app import celery_app
from database import task_session, run_async
from models import Lead
from services.website_analyzer import analyze
from services.lead_extractor import extract_leads
import logging

logger = logging.getLogger(__name__)


@celery_app.task(name="tasks.analysis_tasks.analyze_lead_website")
def analyze_lead_website(lead_id: str):
    """Analyze website for a single lead. Run before first call attempt."""
    run_async(_analyze_lead(lead_id))


async def _analyze_lead(lead_id: str):
    async with task_session() as db:
        result = await db.execute(select(Lead).where(Lead.id == lead_id))
        lead = result.scalar_one_or_none()
        if not lead:
            return
            
        # Check if this is a ScrapeGraphAI lead (e.g., social URL or existing SGAI data)
        url = lead.website_url or ""
        is_sgai = False
        if any(d in url.lower() for d in ["instagram.com", "facebook.com", "linkedin.com", "linktr.ee", "wa.me"]):
            is_sgai = True
        elif lead.website_analysis and ("lead_score" in lead.website_analysis or "current_conversion_point" in lead.website_analysis):
            is_sgai = True
            
        if is_sgai:
            from services.lead_extractor import AsyncScrapeGraphAI, ICP_EXTRACTION_PROMPT, ICPLeadExtractionSchema, calculate_lead_score, _normalize_phone
            import os
            sgai_key = os.getenv("SGAI_API_KEY")
            if sgai_key:
                logger.info(f"Re-analyzing {lead.business_name} using ScrapeGraphAI API...")
                async with AsyncScrapeGraphAI(api_key=sgai_key) as sgai:
                    res = await sgai.extract(
                        prompt=ICP_EXTRACTION_PROMPT,
                        url=url,
                        schema=ICPLeadExtractionSchema.model_json_schema()
                    )
                    if res.status == "success":
                        data = res.data.json_data if hasattr(res.data, "json_data") else res.data.get("json_data")
                        lead_item = data[0] if isinstance(data, list) else data
                        if lead_item:
                            score, reasoning = calculate_lead_score(lead_item)
                            lead.qualification_score = "hot" if score >= 75 else "warm" if score >= 40 else "cold"
                            lead.website_analysis = {
                                "business_name": lead_item.get("business_name", lead.business_name),
                                "industry_category": lead_item.get("industry_category"),
                                "decision_maker_name": lead_item.get("decision_maker_name"),
                                "decision_maker_linkedin": lead_item.get("decision_maker_linkedin"),
                                "decision_maker_email": lead_item.get("decision_maker_email"),
                                "whatsapp_or_phone": lead_item.get("whatsapp_or_phone"),
                                "current_conversion_point": lead_item.get("current_conversion_point"),
                                "friction_evidence": lead_item.get("friction_evidence", []),
                                "traffic_indicators": lead_item.get("traffic_indicators", {}),
                                "source_urls": [url],
                                "lead_score": score,
                                "score_reasoning": reasoning
                            }
                            if lead_item.get("whatsapp_or_phone") and lead_item.get("whatsapp_or_phone") != "No content available":
                                lead.phone = _normalize_phone(lead_item["whatsapp_or_phone"])
                            await db.commit()
                            logger.info(f"Successfully re-analyzed {lead.business_name} via ScrapeGraphAI: score={score}")
                            return
            logger.warning(f"Could not re-analyze {lead.business_name} via ScrapeGraphAI (empty api key or extraction failed)")
            return

        # Fallback to standard web analyzer
        analysis = await analyze(lead.website_url)
        lead.website_analysis = analysis
        # Update qualification score from site analyzer score
        if analysis and "score" in analysis:
            score_val = analysis["score"]
            lead.qualification_score = "hot" if score_val >= 75 else "warm" if score_val >= 40 else "cold"
        await db.commit()
        logger.info(f"Analyzed website for {lead.business_name} via standard analyzer: score={analysis.get('score')}")


@celery_app.task(name="tasks.analysis_tasks.analyze_campaign_leads")
def analyze_campaign_leads(campaign_id: str):
    """Batch analyze all unanalyzed leads in a campaign."""
    run_async(_analyze_campaign(campaign_id))


async def _analyze_campaign(campaign_id: str):
    async with task_session() as db:
        result = await db.execute(
            select(Lead).where(
                Lead.campaign_id == campaign_id,
                Lead.website_analysis.is_(None),
            )
        )
        leads = result.scalars().all()
        for lead in leads:
            analysis = await analyze(lead.website_url)
            lead.website_analysis = analysis
        await db.commit()
        logger.info(f"Analyzed {len(leads)} leads for campaign {campaign_id}")


@celery_app.task(name="tasks.extract_tasks.extract_leads_task")
def extract_leads_task(query: str, city: str, campaign_id: str, tenant_id: str, limit: int = 50):
    """Background task to scrape/fetch leads and add to a campaign."""
    run_async(_extract_and_save(query, city, campaign_id, tenant_id, limit))


async def _extract_and_save(query: str, city: str, campaign_id: str, tenant_id: str, limit: int):
    import uuid as _uuid
    leads_data = await extract_leads(query, city, limit)

    async with task_session() as db:
        from models import Campaign
        result = await db.execute(select(Campaign).where(Campaign.id == campaign_id))
        campaign = result.scalar_one_or_none()
        if not campaign:
            return

        saved = 0
        for ld in leads_data:
            if not ld.get("phone"):
                continue
            # Dedup by phone within campaign
            existing = await db.execute(
                select(Lead).where(
                    Lead.campaign_id == campaign_id,
                    Lead.phone == ld["phone"],
                )
            )
            if existing.scalar_one_or_none():
                continue

            lead = Lead(
                id=_uuid.uuid4(),
                campaign_id=campaign_id,
                tenant_id=tenant_id,
                business_name=ld.get("business_name", ""),
                phone=ld["phone"],
                city=ld.get("city", city),
                category=ld.get("category", query),
                website_url=ld.get("website_url"),
                address=ld.get("address"),
                google_maps_url=ld.get("google_maps_url"),
                rating=ld.get("rating"),
                status="pending",
                qualification_score=ld.get("qualification_score"),
                website_analysis=ld.get("website_analysis"),
            )
            db.add(lead)
            saved += 1

        campaign.total_leads = (campaign.total_leads or 0) + saved
        await db.commit()
        logger.info(f"Saved {saved} extracted leads to campaign {campaign_id}")

        # Trigger batch website analysis
        analyze_campaign_leads.delay(campaign_id)
