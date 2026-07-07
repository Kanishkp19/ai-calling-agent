import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

from database import get_db
from models import Meeting, User
from middleware.auth import get_current_user

router = APIRouter(prefix="/meetings", tags=["meetings"])


class MeetingCreate(BaseModel):
    lead_id: str
    call_id: Optional[str] = None
    calcom_uid: str
    scheduled_at: str       # ISO datetime string
    duration_min: int = 30
    attendee_name: str
    attendee_email: Optional[str] = None
    attendee_phone: str


class MeetingPatch(BaseModel):
    status: str             # scheduled | cancelled | completed | rescheduled


@router.get("")
async def list_meetings(
    status: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Meeting).where(Meeting.tenant_id == user.tenant_id)
    if status:
        q = q.where(Meeting.status == status)
    q = q.order_by(Meeting.scheduled_at.asc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    meetings = result.scalars().all()
    return {"meetings": [_s(m) for m in meetings], "page": page}


@router.post("")
async def create_meeting(
    body: MeetingCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    meeting = Meeting(
        id=uuid.uuid4(),
        tenant_id=user.tenant_id,
        lead_id=body.lead_id,
        call_id=body.call_id,
        calcom_uid=body.calcom_uid,
        scheduled_at=datetime.fromisoformat(body.scheduled_at),
        duration_min=body.duration_min,
        attendee_name=body.attendee_name,
        attendee_email=body.attendee_email,
        attendee_phone=body.attendee_phone,
        status="scheduled",
    )
    db.add(meeting)

    # Update lead status to booked
    from models import Lead, Campaign
    from sqlalchemy import select
    lead_result = await db.execute(select(Lead).where(Lead.id == body.lead_id))
    lead = lead_result.scalar_one_or_none()
    if lead:
        lead.status = "booked"
        # Update campaign booked count
        camp_result = await db.execute(select(Campaign).where(Campaign.id == lead.campaign_id))
        campaign = camp_result.scalar_one_or_none()
        if campaign:
            campaign.booked_count = (campaign.booked_count or 0) + 1

    await db.commit()
    return {"meeting": _s(meeting)}


@router.patch("/{meeting_id}")
async def update_meeting(
    meeting_id: str,
    body: MeetingPatch,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Meeting).where(and_(Meeting.id == meeting_id, Meeting.tenant_id == user.tenant_id))
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(404, "Meeting not found")
    meeting.status = body.status
    await db.commit()
    return {"meeting": _s(meeting)}


def _s(m: Meeting) -> dict:
    return {
        "id": str(m.id),
        "lead_id": str(m.lead_id),
        "call_id": str(m.call_id) if m.call_id else None,
        "calcom_uid": m.calcom_uid,
        "status": m.status,
        "scheduled_at": m.scheduled_at.isoformat() if m.scheduled_at else None,
        "duration_min": m.duration_min,
        "attendee_name": m.attendee_name,
        "attendee_email": m.attendee_email,
        "attendee_phone": m.attendee_phone,
        "created_at": m.created_at.isoformat() if m.created_at else None,
    }
