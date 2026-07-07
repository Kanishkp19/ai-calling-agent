import uuid
from datetime import datetime
from sqlalchemy import (
    String, Text, Integer, Boolean, DateTime, JSON,
    ForeignKey, Enum as SAEnum, func, Time, ARRAY
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base


# ─── Tenant (the white-label layer) ─────────────────────────────────────────
# Every user belongs to a tenant.
# When YOU use it: you are the owner of your own tenant.
# When you SELL it: each client gets a new tenant — their own isolated workspace.

class Tenant(Base):
    __tablename__ = "tenants"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), nullable=False)          # "WebCraft Studios"
    slug: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)  # "webcraft" — for subdomain
    plan: Mapped[str] = mapped_column(String(20), default="free")            # free | starter | pro
    brand_name: Mapped[str] = mapped_column(String(100), nullable=True)      # shown in UI
    brand_color: Mapped[str] = mapped_column(String(7), default="#4F6EF7")   # hex
    logo_url: Mapped[str] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    owner_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=True)  # user who owns this tenant
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    users: Mapped[list["User"]] = relationship("User", back_populates="tenant")
    campaigns: Mapped[list["Campaign"]] = relationship("Campaign", back_populates="tenant")
    personas: Mapped[list["Persona"]] = relationship("Persona", back_populates="tenant")


# ─── User ────────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)  # mirrors auth.users
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"))
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), nullable=True)
    role: Mapped[str] = mapped_column(String(20), default="member")          # super_admin | admin | member
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    tenant: Mapped["Tenant"] = relationship("Tenant", back_populates="users")


# ─── Agent Persona ───────────────────────────────────────────────────────────

class Persona(Base):
    __tablename__ = "personas"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(100), nullable=False)           # "Priya from WebCraft"
    voice_id: Mapped[str] = mapped_column(String(100), nullable=False)
    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    services: Mapped[list] = mapped_column(JSON, default=list)
    pricing_range: Mapped[str] = mapped_column(String(100), default="")
    opening_line: Mapped[str] = mapped_column(Text, default="")
    pitch_points: Mapped[list] = mapped_column(JSON, default=list)
    objections: Mapped[dict] = mapped_column(JSON, default=dict)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    tenant: Mapped["Tenant"] = relationship("Tenant", back_populates="personas")
    campaigns: Mapped[list["Campaign"]] = relationship("Campaign", back_populates="persona")


# ─── Campaign ────────────────────────────────────────────────────────────────

class Campaign(Base):
    __tablename__ = "campaigns"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"))
    persona_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("personas.id", ondelete="SET NULL"), nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    industry: Mapped[str] = mapped_column(String(60), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="draft")         # draft|active|paused|completed
    call_hours_start: Mapped[str] = mapped_column(String(5), default="09:00")
    call_hours_end: Mapped[str] = mapped_column(String(5), default="18:00")
    max_calls_per_day: Mapped[int] = mapped_column(Integer, default=50)
    total_leads: Mapped[int] = mapped_column(Integer, default=0)
    called_count: Mapped[int] = mapped_column(Integer, default=0)
    connected_count: Mapped[int] = mapped_column(Integer, default=0)
    qualified_count: Mapped[int] = mapped_column(Integer, default=0)
    booked_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    tenant: Mapped["Tenant"] = relationship("Tenant", back_populates="campaigns")
    persona: Mapped["Persona"] = relationship("Persona", back_populates="campaigns")
    leads: Mapped[list["Lead"]] = relationship("Lead", back_populates="campaign")


# ─── Lead ────────────────────────────────────────────────────────────────────

class Lead(Base):
    __tablename__ = "leads"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    campaign_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("campaigns.id", ondelete="CASCADE"))
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"))
    business_name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str] = mapped_column(String(25), nullable=False)
    city: Mapped[str] = mapped_column(String(100), default="")
    category: Mapped[str] = mapped_column(String(60), default="")
    website_url: Mapped[str] = mapped_column(Text, nullable=True)
    address: Mapped[str] = mapped_column(Text, nullable=True)
    google_maps_url: Mapped[str] = mapped_column(Text, nullable=True)
    rating: Mapped[float] = mapped_column(nullable=True)
    status: Mapped[str] = mapped_column(String(25), default="pending")
    # pending|calling|connected|qualified|not_interested|booked|failed|voicemail
    qualification_score: Mapped[str] = mapped_column(String(10), nullable=True)  # hot|warm|cold
    website_analysis: Mapped[dict] = mapped_column(JSON, nullable=True)
    hubspot_contact_id: Mapped[str] = mapped_column(String(50), nullable=True)
    notes: Mapped[str] = mapped_column(Text, nullable=True)
    call_attempts: Mapped[int] = mapped_column(Integer, default=0)
    last_called_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    campaign: Mapped["Campaign"] = relationship("Campaign", back_populates="leads")
    calls: Mapped[list["Call"]] = relationship("Call", back_populates="lead")


# ─── Call ────────────────────────────────────────────────────────────────────

class Call(Base):
    __tablename__ = "calls"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    lead_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("leads.id", ondelete="CASCADE"))
    campaign_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("campaigns.id", ondelete="CASCADE"))
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"))
    provider_call_id: Mapped[str] = mapped_column(String(100), nullable=True, unique=True)  # Twilio/Exotel/Plivo call ID
    status: Mapped[str] = mapped_column(String(20), default="initiated")
    # initiated|ringing|in_progress|completed|failed|no_answer|busy
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=True)
    recording_url: Mapped[str] = mapped_column(Text, nullable=True)
    score: Mapped[str] = mapped_column(String(10), nullable=True)
    agent_notes: Mapped[str] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ended_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)

    lead: Mapped["Lead"] = relationship("Lead", back_populates="calls")
    turns: Mapped[list["CallTurn"]] = relationship("CallTurn", back_populates="call", order_by="CallTurn.offset_ms")


# ─── Call Turn (transcript) ──────────────────────────────────────────────────

class CallTurn(Base):
    __tablename__ = "call_turns"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    call_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("calls.id", ondelete="CASCADE"))
    role: Mapped[str] = mapped_column(String(10), nullable=False)            # agent | prospect
    text: Mapped[str] = mapped_column(Text, nullable=False)
    offset_ms: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    call: Mapped["Call"] = relationship("Call", back_populates="turns")


# ─── Meeting ─────────────────────────────────────────────────────────────────

class Meeting(Base):
    __tablename__ = "meetings"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    lead_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("leads.id", ondelete="CASCADE"))
    call_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("calls.id", ondelete="SET NULL"), nullable=True)
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"))
    calcom_uid: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="scheduled")
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    duration_min: Mapped[int] = mapped_column(Integer, default=30)
    attendee_name: Mapped[str] = mapped_column(String(200), nullable=False)
    attendee_email: Mapped[str] = mapped_column(String(255), nullable=True)
    attendee_phone: Mapped[str] = mapped_column(String(25), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
