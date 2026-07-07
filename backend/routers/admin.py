"""
Super-admin routes — only accessible by YOU (the platform owner).
Used to:
  - Create a new tenant when you sell the product to a client
  - View all tenants and their stats
  - Manage plans, deactivate accounts
  - White-label config (brand name, color, logo)

These routes require role=super_admin in the user record.
"""
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel
from typing import Optional

from database import get_db
from models import Tenant, User, Campaign, Lead, Call
from middleware.auth import require_super_admin

router = APIRouter(prefix="/admin", tags=["admin"])


class TenantCreate(BaseModel):
    name: str                          # "Sunrise Gym"
    slug: str                          # "sunrise-gym" (used for subdomain)
    owner_email: str                   # email of the business owner you're selling to
    plan: str = "starter"
    brand_name: Optional[str] = None   # displayed in their dashboard
    brand_color: str = "#4F6EF7"
    logo_url: Optional[str] = None


class TenantPatch(BaseModel):
    plan: Optional[str] = None
    brand_name: Optional[str] = None
    brand_color: Optional[str] = None
    logo_url: Optional[str] = None
    is_active: Optional[bool] = None


@router.get("/tenants")
async def list_tenants(
    _: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """See all client tenants and their stats at a glance."""
    result = await db.execute(select(Tenant).order_by(Tenant.created_at.desc()))
    tenants = result.scalars().all()

    tenant_list = []
    for t in tenants:
        # Quick stats per tenant
        campaign_count = await db.scalar(select(func.count(Campaign.id)).where(Campaign.tenant_id == t.id))
        lead_count = await db.scalar(select(func.count(Lead.id)).where(Lead.tenant_id == t.id))
        call_count = await db.scalar(select(func.count(Call.id)).where(Call.tenant_id == t.id))

        tenant_list.append({
            "id": str(t.id),
            "name": t.name,
            "slug": t.slug,
            "plan": t.plan,
            "brand_name": t.brand_name,
            "brand_color": t.brand_color,
            "is_active": t.is_active,
            "campaigns": campaign_count,
            "leads": lead_count,
            "calls": call_count,
            "created_at": t.created_at.isoformat() if t.created_at else None,
        })

    return {"tenants": tenant_list}


@router.post("/tenants")
async def create_tenant(
    body: TenantCreate,
    super_admin: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """
    Create a new client workspace.
    Call this when you sell VoiceLeads to another business.
    After this, the client owner can sign up with their email and they'll
    land in their own isolated workspace.
    """
    # Check slug uniqueness
    existing = await db.execute(select(Tenant).where(Tenant.slug == body.slug))
    if existing.scalar_one_or_none():
        raise HTTPException(400, f"Slug '{body.slug}' is already taken")

    tenant = Tenant(
        id=uuid.uuid4(),
        name=body.name,
        slug=body.slug,
        plan=body.plan,
        brand_name=body.brand_name or body.name,
        brand_color=body.brand_color,
        logo_url=body.logo_url,
        is_active=True,
    )
    db.add(tenant)
    await db.commit()

    return {
        "tenant": {
            "id": str(tenant.id),
            "name": tenant.name,
            "slug": tenant.slug,
            "plan": tenant.plan,
        },
        "next_steps": (
            f"Share this with {body.owner_email}: "
            f"Sign up at your platform with this email. "
            f"They will be auto-assigned to this workspace on first login "
            f"(implement email→tenant mapping in your auth callback)."
        )
    }


@router.patch("/tenants/{tenant_id}")
async def update_tenant(
    tenant_id: str,
    body: TenantPatch,
    _: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(404, "Tenant not found")

    if body.plan is not None:
        tenant.plan = body.plan
    if body.brand_name is not None:
        tenant.brand_name = body.brand_name
    if body.brand_color is not None:
        tenant.brand_color = body.brand_color
    if body.logo_url is not None:
        tenant.logo_url = body.logo_url
    if body.is_active is not None:
        tenant.is_active = body.is_active

    await db.commit()
    return {"ok": True}


@router.get("/tenants/{tenant_id}/impersonate")
async def get_impersonate_link(
    tenant_id: str,
    _: User = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    """
    Get a temporary admin link to view a client's workspace.
    Useful for debugging or helping a client who's stuck.
    """
    # In production: generate a short-lived JWT scoped to this tenant
    return {
        "message": "Impersonation: generate a Supabase admin JWT for this tenant's owner",
        "tenant_id": tenant_id,
    }
