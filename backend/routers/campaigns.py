import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel
from typing import Optional

from database import get_db
from models import Campaign, User, Tenant
from middleware.auth import get_current_user, get_current_tenant

router = APIRouter(prefix="/campaigns", tags=["campaigns"])


class CampaignCreate(BaseModel):
    name: str
    industry: str
    city: str
    persona_id: str
    call_hours_start: str = "09:00"
    call_hours_end: str = "18:00"
    max_calls_per_day: int = 50


class CampaignPatch(BaseModel):
    status: Optional[str] = None
    name: Optional[str] = None
    max_calls_per_day: Optional[int] = None


@router.get("")
async def list_campaigns(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Campaign).where(Campaign.tenant_id == user.tenant_id).order_by(Campaign.created_at.desc())
    )
    campaigns = result.scalars().all()
    return {"campaigns": [_serialize(c) for c in campaigns]}


@router.post("")
async def create_campaign(
    body: CampaignCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    campaign = Campaign(
        id=uuid.uuid4(),
        tenant_id=user.tenant_id,
        persona_id=body.persona_id,
        name=body.name,
        industry=body.industry,
        city=body.city,
        call_hours_start=body.call_hours_start,
        call_hours_end=body.call_hours_end,
        max_calls_per_day=body.max_calls_per_day,
        status="draft",
    )
    db.add(campaign)
    await db.commit()
    return {"campaign": _serialize(campaign)}


@router.get("/{campaign_id}")
async def get_campaign(
    campaign_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    campaign = await _load(campaign_id, user.tenant_id, db)
    return {"campaign": _serialize(campaign)}


@router.patch("/{campaign_id}")
async def patch_campaign(
    campaign_id: str,
    body: CampaignPatch,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    campaign = await _load(campaign_id, user.tenant_id, db)
    if body.status is not None:
        campaign.status = body.status
    if body.name is not None:
        campaign.name = body.name
    if body.max_calls_per_day is not None:
        campaign.max_calls_per_day = body.max_calls_per_day
    await db.commit()
    return {"campaign": _serialize(campaign)}


@router.delete("/{campaign_id}")
async def delete_campaign(
    campaign_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    campaign = await _load(campaign_id, user.tenant_id, db)
    if campaign.status == "active":
        raise HTTPException(400, "Pause the campaign before deleting")
    await db.delete(campaign)
    await db.commit()
    return {"ok": True}


@router.post("/{campaign_id}/clone")
async def clone_campaign(
    campaign_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    src = await _load(campaign_id, user.tenant_id, db)
    clone = Campaign(
        id=uuid.uuid4(),
        tenant_id=user.tenant_id,
        persona_id=src.persona_id,
        name=f"{src.name} (Copy)",
        industry=src.industry,
        city=src.city,
        call_hours_start=src.call_hours_start,
        call_hours_end=src.call_hours_end,
        max_calls_per_day=src.max_calls_per_day,
        status="draft",
    )
    db.add(clone)
    await db.commit()
    return {"campaign": _serialize(clone)}


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _load(campaign_id: str, tenant_id, db: AsyncSession) -> Campaign:
    result = await db.execute(
        select(Campaign).where(and_(Campaign.id == campaign_id, Campaign.tenant_id == tenant_id))
    )
    campaign = result.scalar_one_or_none()
    if not campaign:
        raise HTTPException(404, "Campaign not found")
    return campaign


def _serialize(c: Campaign) -> dict:
    return {
        "id": str(c.id),
        "name": c.name,
        "industry": c.industry,
        "city": c.city,
        "status": c.status,
        "call_hours_start": c.call_hours_start,
        "call_hours_end": c.call_hours_end,
        "max_calls_per_day": c.max_calls_per_day,
        "total_leads": c.total_leads,
        "called_count": c.called_count,
        "connected_count": c.connected_count,
        "qualified_count": c.qualified_count,
        "booked_count": c.booked_count,
        "persona_id": str(c.persona_id) if c.persona_id else None,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }
