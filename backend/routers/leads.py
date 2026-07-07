import uuid
import csv
import io
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel
from typing import Optional

from database import get_db
from models import Lead, User
from middleware.auth import get_current_user
from tasks.analysis_tasks import analyze_lead_website, extract_leads_task

router = APIRouter(prefix="/leads", tags=["leads"])


class LeadPatch(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    qualification_score: Optional[str] = None


class ExtractRequest(BaseModel):
    query: str          # "cafes"
    city: str           # "Jaipur"
    campaign_id: str
    limit: int = 50


@router.get("")
async def list_leads(
    campaign_id: Optional[str] = None,
    status: Optional[str] = None,
    score: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(Lead).where(Lead.tenant_id == user.tenant_id)
    if campaign_id:
        query = query.where(Lead.campaign_id == campaign_id)
    if status:
        query = query.where(Lead.status == status)
    if score:
        query = query.where(Lead.qualification_score == score)
    if search:
        query = query.where(Lead.business_name.ilike(f"%{search}%"))

    query = query.order_by(Lead.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(query)
    leads = result.scalars().all()
    return {"leads": [_serialize(l) for l in leads], "page": page}


@router.get("/{lead_id}")
async def get_lead(
    lead_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    lead = await _load(lead_id, user.tenant_id, db)
    from models import Call
    calls_result = await db.execute(
        select(Call).where(Call.lead_id == lead_id).order_by(Call.started_at.desc())
    )
    calls = calls_result.scalars().all()
    return {
        "lead": _serialize(lead),
        "calls": [{"id": str(c.id), "status": c.status, "score": c.score, "duration_sec": c.duration_sec, "started_at": c.started_at.isoformat() if c.started_at else None} for c in calls],
    }


@router.patch("/{lead_id}")
async def patch_lead(
    lead_id: str,
    body: LeadPatch,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    lead = await _load(lead_id, user.tenant_id, db)
    if body.status is not None:
        lead.status = body.status
    if body.notes is not None:
        lead.notes = body.notes
    if body.qualification_score is not None:
        lead.qualification_score = body.qualification_score
    await db.commit()
    return {"lead": _serialize(lead)}


@router.post("/{lead_id}/analyze")
async def trigger_analyze(
    lead_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    lead = await _load(lead_id, user.tenant_id, db)
    analyze_lead_website.delay(lead_id)
    return {"task": "queued", "lead_id": lead_id}


@router.post("/{lead_id}/call")
async def trigger_manual_call(
    lead_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Manually trigger a call to a specific lead — bypasses the scheduler."""
    lead = await _load(lead_id, user.tenant_id, db)
    from tasks.call_tasks import place_call
    place_call.delay(lead_id, str(lead.campaign_id))
    return {"task": "queued", "lead_id": lead_id}


@router.post("/import")
async def import_csv(
    campaign_id: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Import leads from a CSV file. Expected columns: business_name, phone, city, category, website_url"""
    content = await file.read()
    text = content.decode("utf-8-sig")   # handle BOM
    reader = csv.DictReader(io.StringIO(text))

    imported = 0
    skipped = 0
    errors = []

    for i, row in enumerate(reader):
        try:
            phone = row.get("phone", "").strip()
            name = row.get("business_name", "").strip()
            if not phone or not name:
                skipped += 1
                continue

            # Dedup check
            existing = await db.execute(
                select(Lead).where(and_(Lead.campaign_id == campaign_id, Lead.phone == phone))
            )
            if existing.scalar_one_or_none():
                skipped += 1
                continue

            lead = Lead(
                id=uuid.uuid4(),
                campaign_id=campaign_id,
                tenant_id=user.tenant_id,
                business_name=name,
                phone=phone,
                city=row.get("city", "").strip(),
                category=row.get("category", "").strip(),
                website_url=row.get("website_url", "").strip() or None,
                status="pending",
            )
            db.add(lead)
            imported += 1
        except Exception as e:
            errors.append(f"Row {i+1}: {str(e)}")

    await db.commit()

    # Update campaign lead count
    from models import Campaign
    camp_result = await db.execute(select(Campaign).where(Campaign.id == campaign_id))
    campaign = camp_result.scalar_one_or_none()
    if campaign:
        campaign.total_leads = (campaign.total_leads or 0) + imported
        await db.commit()

    # Trigger website analysis for all new leads
    from tasks.analysis_tasks import analyze_campaign_leads
    analyze_campaign_leads.delay(campaign_id)

    return {"imported": imported, "skipped": skipped, "errors": errors}


@router.post("/extract")
async def extract_leads(
    body: ExtractRequest,
    user: User = Depends(get_current_user),
):
    """Auto-extract leads from Google Maps for a campaign. Runs in background."""
    extract_leads_task.delay(
        query=body.query,
        city=body.city,
        campaign_id=body.campaign_id,
        tenant_id=str(user.tenant_id),
        limit=body.limit,
    )
    return {"task": "queued", "message": f"Extracting up to {body.limit} leads for '{body.query}' in {body.city}"}


class QuickCallRequest(BaseModel):
    phone: str
    business_name: Optional[str] = "Quick Test Call"


@router.post("/quick-call")
async def trigger_quick_call(
    body: QuickCallRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from models import Campaign, Persona
    
    # 1. Get or create a default Persona
    result_p = await db.execute(
        select(Persona).where(Persona.tenant_id == user.tenant_id)
    )
    persona = result_p.scalars().first()
    if not persona:
        persona = Persona(
            id=uuid.uuid4(),
            tenant_id=user.tenant_id,
            name="Quick Persona",
            voice_id="21m00Tcm4TlvDq8ikWAM",
            company_name="VoiceLeads AI",
            services=["AI Outbound Calling", "Lead Generation"],
            opening_line="Hey there! This is a test call from VoiceLeads AI. How's your day going?",
            pitch_points=["We build high-converting AI calling agents", "We help you automate customer outreach"],
        )
        db.add(persona)
        await db.flush()

    # 2. Get or create a default "Quick Calls" Campaign
    result_c = await db.execute(
        select(Campaign).where(
            and_(Campaign.tenant_id == user.tenant_id, Campaign.name == "Quick Calls")
        )
    )
    campaign = result_c.scalar_one_or_none()
    if not campaign:
        campaign = Campaign(
            id=uuid.uuid4(),
            tenant_id=user.tenant_id,
            persona_id=persona.id,
            name="Quick Calls",
            industry="Technology",
            city="Any City",
            status="active",
            max_calls_per_day=100,
        )
        db.add(campaign)
        await db.flush()

    # 3. Create the lead
    lead = Lead(
        id=uuid.uuid4(),
        campaign_id=campaign.id,
        tenant_id=user.tenant_id,
        business_name=body.business_name,
        phone=body.phone,
        status="pending",
    )
    db.add(lead)
    
    # Update total leads count
    campaign.total_leads = (campaign.total_leads or 0) + 1
    await db.commit()

    # 4. Trigger the celery call task
    from tasks.call_tasks import place_call
    place_call.delay(str(lead.id), str(campaign.id))

    return {"ok": True, "lead_id": str(lead.id)}


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _load(lead_id: str, tenant_id, db: AsyncSession) -> Lead:
    result = await db.execute(
        select(Lead).where(and_(Lead.id == lead_id, Lead.tenant_id == tenant_id))
    )
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(404, "Lead not found")
    return lead


def _serialize(l: Lead) -> dict:
    return {
        "id": str(l.id),
        "campaign_id": str(l.campaign_id),
        "business_name": l.business_name,
        "phone": l.phone,
        "city": l.city,
        "category": l.category,
        "website_url": l.website_url,
        "address": l.address,
        "rating": l.rating,
        "status": l.status,
        "qualification_score": l.qualification_score,
        "website_analysis": l.website_analysis,
        "notes": l.notes,
        "call_attempts": l.call_attempts,
        "last_called_at": l.last_called_at.isoformat() if l.last_called_at else None,
        "created_at": l.created_at.isoformat() if l.created_at else None,
    }
