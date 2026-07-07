from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from typing import Optional

from database import get_db
from models import Call, CallTurn, Lead, User
from middleware.auth import get_current_user
from services.telephony import end_call as provider_end_call

router = APIRouter(prefix="/calls", tags=["calls"])


@router.get("")
async def list_calls(
    campaign_id: Optional[str] = None,
    status: Optional[str] = None,
    lead_id: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Call).where(Call.tenant_id == user.tenant_id)
    if campaign_id:
        q = q.where(Call.campaign_id == campaign_id)
    if status:
        q = q.where(Call.status == status)
    if lead_id:
        q = q.where(Call.lead_id == lead_id)
    q = q.order_by(Call.started_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    calls = result.scalars().all()
    return {"calls": [_sc(c) for c in calls], "page": page}


@router.get("/{call_id}")
async def get_call(
    call_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Call).where(and_(Call.id == call_id, Call.tenant_id == user.tenant_id))
    )
    call = result.scalar_one_or_none()
    if not call:
        raise HTTPException(404, "Call not found")

    turns_result = await db.execute(
        select(CallTurn).where(CallTurn.call_id == call_id).order_by(CallTurn.offset_ms)
    )
    turns = turns_result.scalars().all()

    lead_result = await db.execute(select(Lead).where(Lead.id == call.lead_id))
    lead = lead_result.scalar_one_or_none()

    return {
        "call": _sc(call),
        "turns": [{"id": str(t.id), "role": t.role, "text": t.text, "offset_ms": t.offset_ms, "created_at": t.created_at.isoformat()} for t in turns],
        "lead": {"id": str(lead.id), "business_name": lead.business_name, "phone": lead.phone} if lead else None,
    }


@router.post("/{call_id}/end")
async def end_call(
    call_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Call).where(and_(Call.id == call_id, Call.tenant_id == user.tenant_id))
    )
    call = result.scalar_one_or_none()
    if not call:
        raise HTTPException(404, "Call not found")

    if call.provider_call_id and call.status == "in_progress":
        await provider_end_call(call.provider_call_id)

    from datetime import datetime
    call.status = "completed"
    call.ended_at = datetime.utcnow()
    await db.commit()
    return {"call": _sc(call)}


def _sc(c: Call) -> dict:
    return {
        "id": str(c.id),
        "lead_id": str(c.lead_id),
        "campaign_id": str(c.campaign_id),
        "provider_call_id": c.provider_call_id,
        "status": c.status,
        "duration_sec": c.duration_sec,
        "score": c.score,
        "agent_notes": c.agent_notes,
        "started_at": c.started_at.isoformat() if c.started_at else None,
        "ended_at": c.ended_at.isoformat() if c.ended_at else None,
    }
