"""create all tables

Revision ID: 0001
Revises: 
Create Date: 2026-06-01 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Tenants
    op.create_table(
        'tenants',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('slug', sa.String(60), unique=True, nullable=False),
        sa.Column('plan', sa.String(20), nullable=False, server_default='free'),
        sa.Column('brand_name', sa.Text, nullable=True),
        sa.Column('brand_color', sa.String(7), nullable=False, server_default='#4F6EF7'),
        sa.Column('logo_url', sa.Text, nullable=True),
        sa.Column('is_active', sa.Boolean, nullable=False, server_default='true'),
        sa.Column('owner_id', UUID(as_uuid=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Users
    op.create_table(
        'users',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('tenant_id', UUID(as_uuid=True), sa.ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('full_name', sa.String(200), nullable=True),
        sa.Column('role', sa.String(20), nullable=False, server_default='member'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Personas
    op.create_table(
        'personas',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('tenant_id', UUID(as_uuid=True), sa.ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('voice_id', sa.String(100), nullable=False),
        sa.Column('company_name', sa.String(200), nullable=False),
        sa.Column('services', JSONB, nullable=False, server_default='[]'),
        sa.Column('pricing_range', sa.String(100), nullable=False, server_default=''),
        sa.Column('opening_line', sa.Text, nullable=False, server_default=''),
        sa.Column('pitch_points', JSONB, nullable=False, server_default='[]'),
        sa.Column('objections', JSONB, nullable=False, server_default='{}'),
        sa.Column('is_default', sa.Boolean, nullable=False, server_default='false'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Campaigns
    op.create_table(
        'campaigns',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('tenant_id', UUID(as_uuid=True), sa.ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('persona_id', UUID(as_uuid=True), sa.ForeignKey('personas.id', ondelete='SET NULL'), nullable=True),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('industry', sa.String(60), nullable=False),
        sa.Column('city', sa.String(100), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='draft'),
        sa.Column('call_hours_start', sa.String(5), nullable=False, server_default='09:00'),
        sa.Column('call_hours_end', sa.String(5), nullable=False, server_default='18:00'),
        sa.Column('max_calls_per_day', sa.Integer, nullable=False, server_default='50'),
        sa.Column('total_leads', sa.Integer, nullable=False, server_default='0'),
        sa.Column('called_count', sa.Integer, nullable=False, server_default='0'),
        sa.Column('connected_count', sa.Integer, nullable=False, server_default='0'),
        sa.Column('qualified_count', sa.Integer, nullable=False, server_default='0'),
        sa.Column('booked_count', sa.Integer, nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Leads
    op.create_table(
        'leads',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('campaign_id', UUID(as_uuid=True), sa.ForeignKey('campaigns.id', ondelete='CASCADE'), nullable=False),
        sa.Column('tenant_id', UUID(as_uuid=True), sa.ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('business_name', sa.String(200), nullable=False),
        sa.Column('phone', sa.String(25), nullable=False),
        sa.Column('city', sa.String(100), nullable=False, server_default=''),
        sa.Column('category', sa.String(60), nullable=False, server_default=''),
        sa.Column('website_url', sa.Text, nullable=True),
        sa.Column('address', sa.Text, nullable=True),
        sa.Column('google_maps_url', sa.Text, nullable=True),
        sa.Column('rating', sa.Numeric(3, 1), nullable=True),
        sa.Column('status', sa.String(25), nullable=False, server_default='pending'),
        sa.Column('qualification_score', sa.String(10), nullable=True),
        sa.Column('website_analysis', JSONB, nullable=True),
        sa.Column('hubspot_contact_id', sa.String(50), nullable=True),
        sa.Column('notes', sa.Text, nullable=True),
        sa.Column('call_attempts', sa.Integer, nullable=False, server_default='0'),
        sa.Column('last_called_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Calls
    op.create_table(
        'calls',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('lead_id', UUID(as_uuid=True), sa.ForeignKey('leads.id', ondelete='CASCADE'), nullable=False),
        sa.Column('campaign_id', UUID(as_uuid=True), sa.ForeignKey('campaigns.id', ondelete='CASCADE'), nullable=False),
        sa.Column('tenant_id', UUID(as_uuid=True), sa.ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('provider_call_id', sa.String(100), unique=True, nullable=True),
        sa.Column('status', sa.String(20), nullable=False, server_default='initiated'),
        sa.Column('duration_sec', sa.Integer, nullable=True),
        sa.Column('recording_url', sa.Text, nullable=True),
        sa.Column('score', sa.String(10), nullable=True),
        sa.Column('agent_notes', sa.Text, nullable=True),
        sa.Column('started_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column('ended_at', sa.DateTime(timezone=True), nullable=True),
    )

    # Call Turns
    op.create_table(
        'call_turns',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('call_id', UUID(as_uuid=True), sa.ForeignKey('calls.id', ondelete='CASCADE'), nullable=False),
        sa.Column('role', sa.String(10), nullable=False),
        sa.Column('text', sa.Text, nullable=False),
        sa.Column('offset_ms', sa.Integer, nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Meetings
    op.create_table(
        'meetings',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('lead_id', UUID(as_uuid=True), sa.ForeignKey('leads.id', ondelete='CASCADE'), nullable=False),
        sa.Column('call_id', UUID(as_uuid=True), sa.ForeignKey('calls.id', ondelete='SET NULL'), nullable=True),
        sa.Column('tenant_id', UUID(as_uuid=True), sa.ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('calcom_uid', sa.String(100), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='scheduled'),
        sa.Column('scheduled_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('duration_min', sa.Integer, nullable=False, server_default='30'),
        sa.Column('attendee_name', sa.String(200), nullable=False),
        sa.Column('attendee_email', sa.String(255), nullable=True),
        sa.Column('attendee_phone', sa.String(25), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    # Indexes
    op.create_index('idx_campaigns_tenant', 'campaigns', ['tenant_id'])
    op.create_index('idx_leads_campaign', 'leads', ['campaign_id'])
    op.create_index('idx_leads_tenant', 'leads', ['tenant_id'])
    op.create_index('idx_leads_status', 'leads', ['status'])
    op.create_index('idx_calls_lead', 'calls', ['lead_id'])
    op.create_index('idx_calls_tenant', 'calls', ['tenant_id'])
    op.create_index('idx_call_turns_call', 'call_turns', ['call_id'])
    op.create_index('idx_meetings_tenant', 'meetings', ['tenant_id'])


def downgrade() -> None:
    op.drop_table('meetings')
    op.drop_table('call_turns')
    op.drop_table('calls')
    op.drop_table('leads')
    op.drop_table('campaigns')
    op.drop_table('personas')
    op.drop_table('users')
    op.drop_table('tenants')
