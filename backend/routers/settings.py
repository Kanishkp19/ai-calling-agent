import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel
from typing import Optional

from database import get_db
from models import Persona, User
from middleware.auth import get_current_user

router = APIRouter(prefix="/settings", tags=["settings"])


class PersonaBody(BaseModel):
    name: str
    voice_id: str = "en-IN-Wavenet-D"
    company_name: str
    services: list = []
    pricing_range: str = ""
    opening_line: str = ""
    pitch_points: list = []
    objections: dict = {}
    is_default: bool = False


@router.get("/personas")
async def list_personas(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Persona).where(Persona.tenant_id == user.tenant_id).order_by(Persona.created_at)
    )
    personas = result.scalars().all()
    return {"personas": [_s(p) for p in personas]}


@router.post("/personas")
async def create_or_update_default_persona(
    body: PersonaBody,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # If tenant has a default persona, update it; otherwise create
    result = await db.execute(
        select(Persona).where(
            and_(Persona.tenant_id == user.tenant_id, Persona.is_default == True)
        )
    )
    existing = result.scalar_one_or_none()

    if existing:
        existing.name = body.name
        existing.voice_id = body.voice_id
        existing.company_name = body.company_name
        existing.services = body.services
        existing.pricing_range = body.pricing_range
        existing.opening_line = body.opening_line
        existing.pitch_points = body.pitch_points
        existing.objections = body.objections
        await db.commit()
        return {"persona": _s(existing)}
    else:
        persona = Persona(
            id=uuid.uuid4(),
            tenant_id=user.tenant_id,
            name=body.name,
            voice_id=body.voice_id,
            company_name=body.company_name,
            services=body.services,
            pricing_range=body.pricing_range,
            opening_line=body.opening_line,
            pitch_points=body.pitch_points,
            objections=body.objections,
            is_default=True,
        )
        db.add(persona)
        await db.commit()
        return {"persona": _s(persona)}


def _s(p: Persona) -> dict:
    return {
        "id": str(p.id),
        "name": p.name,
        "voice_id": p.voice_id,
        "company_name": p.company_name,
        "services": p.services,
        "pricing_range": p.pricing_range,
        "opening_line": p.opening_line,
        "pitch_points": p.pitch_points,
        "objections": p.objections,
        "is_default": p.is_default,
    }
