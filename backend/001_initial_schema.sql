-- ═══════════════════════════════════════════════════════════════
-- VoiceLeads AI — Full Database Schema
-- Run: supabase db push
-- ═══════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Tenants ──────────────────────────────────────────────────────────────────
-- The white-label layer. Each client you sell to = 1 tenant.
-- Your own usage = 1 tenant (you are the owner).
CREATE TABLE public.tenants (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          TEXT NOT NULL,
  slug          TEXT UNIQUE NOT NULL,
  plan          TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','starter','pro')),
  brand_name    TEXT,
  brand_color   TEXT NOT NULL DEFAULT '#4F6EF7',
  logo_url      TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  owner_id      UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Users ────────────────────────────────────────────────────────────────────
CREATE TABLE public.users (
  id            UUID PRIMARY KEY,  -- mirrors auth.users.id
  tenant_id     UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  email         TEXT NOT NULL,
  full_name     TEXT,
  role          TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('super_admin','admin','member')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Personas ─────────────────────────────────────────────────────────────────
CREATE TABLE public.personas (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  voice_id        TEXT NOT NULL DEFAULT '21m00Tcm4TlvDq8ikWAM',
  company_name    TEXT NOT NULL,
  services        JSONB NOT NULL DEFAULT '[]',
  pricing_range   TEXT NOT NULL DEFAULT '',
  opening_line    TEXT NOT NULL DEFAULT '',
  pitch_points    JSONB NOT NULL DEFAULT '[]',
  objections      JSONB NOT NULL DEFAULT '{}',
  is_default      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Campaigns ────────────────────────────────────────────────────────────────
CREATE TABLE public.campaigns (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id           UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  persona_id          UUID REFERENCES public.personas(id) ON DELETE SET NULL,
  name                TEXT NOT NULL,
  industry            TEXT NOT NULL,
  city                TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft','active','paused','completed')),
  call_hours_start    TEXT NOT NULL DEFAULT '09:00',
  call_hours_end      TEXT NOT NULL DEFAULT '18:00',
  max_calls_per_day   INTEGER NOT NULL DEFAULT 50,
  total_leads         INTEGER NOT NULL DEFAULT 0,
  called_count        INTEGER NOT NULL DEFAULT 0,
  connected_count     INTEGER NOT NULL DEFAULT 0,
  qualified_count     INTEGER NOT NULL DEFAULT 0,
  booked_count        INTEGER NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Leads ────────────────────────────────────────────────────────────────────
CREATE TABLE public.leads (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id         UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  tenant_id           UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  business_name       TEXT NOT NULL,
  phone               TEXT NOT NULL,
  city                TEXT NOT NULL DEFAULT '',
  category            TEXT NOT NULL DEFAULT '',
  website_url         TEXT,
  address             TEXT,
  google_maps_url     TEXT,
  rating              NUMERIC(3,1),
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN (
                          'pending','calling','connected','qualified',
                          'not_interested','booked','failed','voicemail'
                        )),
  qualification_score TEXT CHECK (qualification_score IN ('hot','warm','cold')),
  website_analysis    JSONB,
  hubspot_contact_id  TEXT,
  notes               TEXT,
  call_attempts       INTEGER NOT NULL DEFAULT 0,
  last_called_at      TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Calls ────────────────────────────────────────────────────────────────────
CREATE TABLE public.calls (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id             UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  campaign_id         UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  tenant_id           UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider_call_id    TEXT UNIQUE,
  status              TEXT NOT NULL DEFAULT 'initiated'
                        CHECK (status IN (
                          'initiated','ringing','in_progress','completed',
                          'failed','no_answer','busy'
                        )),
  duration_sec        INTEGER,
  recording_url       TEXT,
  score               TEXT CHECK (score IN ('hot','warm','cold')),
  agent_notes         TEXT,
  started_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at            TIMESTAMPTZ
);

-- ─── Call Turns (transcript) ──────────────────────────────────────────────────
CREATE TABLE public.call_turns (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  call_id     UUID NOT NULL REFERENCES public.calls(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('agent','prospect')),
  text        TEXT NOT NULL,
  offset_ms   INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Meetings ─────────────────────────────────────────────────────────────────
CREATE TABLE public.meetings (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id         UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  call_id         UUID REFERENCES public.calls(id) ON DELETE SET NULL,
  tenant_id       UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  calcom_uid      TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'scheduled'
                    CHECK (status IN ('scheduled','cancelled','completed','rescheduled')),
  scheduled_at    TIMESTAMPTZ NOT NULL,
  duration_min    INTEGER NOT NULL DEFAULT 30,
  attendee_name   TEXT NOT NULL,
  attendee_email  TEXT,
  attendee_phone  TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX idx_campaigns_tenant    ON public.campaigns(tenant_id);
CREATE INDEX idx_campaigns_status    ON public.campaigns(status);
CREATE INDEX idx_leads_campaign      ON public.leads(campaign_id);
CREATE INDEX idx_leads_tenant        ON public.leads(tenant_id);
CREATE INDEX idx_leads_status        ON public.leads(status);
CREATE INDEX idx_leads_phone         ON public.leads(phone);
CREATE INDEX idx_calls_lead          ON public.calls(lead_id);
CREATE INDEX idx_calls_tenant        ON public.calls(tenant_id);
CREATE INDEX idx_calls_provider_id   ON public.calls(provider_call_id);
CREATE INDEX idx_call_turns_call     ON public.call_turns(call_id);
CREATE INDEX idx_meetings_tenant     ON public.meetings(tenant_id);

-- ─── updated_at trigger ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER campaigns_updated_at BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER leads_updated_at BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Row Level Security ───────────────────────────────────────────────────────
-- All tenant data is isolated. Users can only see their own tenant's data.
-- The FastAPI backend uses the service role key which bypasses RLS.

ALTER TABLE public.tenants     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personas    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calls       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_turns  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings    ENABLE ROW LEVEL SECURITY;

-- Users see their own tenant only
CREATE POLICY "tenant_isolation_campaigns" ON public.campaigns
  FOR ALL USING (
    tenant_id IN (
      SELECT tenant_id FROM public.users WHERE id = auth.uid()
    )
  );

CREATE POLICY "tenant_isolation_leads" ON public.leads
  FOR ALL USING (
    tenant_id IN (SELECT tenant_id FROM public.users WHERE id = auth.uid())
  );

CREATE POLICY "tenant_isolation_calls" ON public.calls
  FOR ALL USING (
    tenant_id IN (SELECT tenant_id FROM public.users WHERE id = auth.uid())
  );

CREATE POLICY "tenant_isolation_call_turns" ON public.call_turns
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.calls c
      JOIN public.users u ON u.tenant_id = c.tenant_id
      WHERE c.id = call_turns.call_id AND u.id = auth.uid()
    )
  );

CREATE POLICY "tenant_isolation_personas" ON public.personas
  FOR ALL USING (
    tenant_id IN (SELECT tenant_id FROM public.users WHERE id = auth.uid())
  );

CREATE POLICY "tenant_isolation_meetings" ON public.meetings
  FOR ALL USING (
    tenant_id IN (SELECT tenant_id FROM public.users WHERE id = auth.uid())
  );

CREATE POLICY "users_own_row" ON public.users
  FOR ALL USING (id = auth.uid());

-- Super admin can see all tenants
CREATE POLICY "super_admin_tenants" ON public.tenants
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'super_admin'
    )
    OR id IN (SELECT tenant_id FROM public.users WHERE id = auth.uid())
  );

-- ─── Realtime ─────────────────────────────────────────────────────────────────
-- Enable realtime on call_turns for live transcript on dashboard
ALTER PUBLICATION supabase_realtime ADD TABLE public.call_turns;
ALTER PUBLICATION supabase_realtime ADD TABLE public.calls;
ALTER PUBLICATION supabase_realtime ADD TABLE public.leads;

-- ─── Seed: Your own tenant + super admin persona ───────────────────────────────
-- Replace the UUIDs with your actual Supabase auth user ID after signing up

-- INSERT INTO public.tenants (id, name, slug, plan, brand_name, brand_color)
-- VALUES ('YOUR-TENANT-UUID', 'WebCraft Studios', 'webcraft', 'pro', 'WebCraft Studios', '#4F6EF7');

-- INSERT INTO public.users (id, tenant_id, email, full_name, role)
-- VALUES ('YOUR-AUTH-USER-UUID', 'YOUR-TENANT-UUID', 'you@yourdomain.com', 'Your Name', 'super_admin');
