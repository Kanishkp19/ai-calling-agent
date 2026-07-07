export interface Tenant {
  id: string;
  name: string;
  slug: string;
  plan: "free" | "starter" | "pro";
  brand_name: string;
  brand_color: string;
  logo_url: string | null;
}

export interface Campaign {
  id: string;
  name: string;
  industry: string;
  city: string;
  status: "draft" | "active" | "paused" | "completed";
  call_hours_start: string;
  call_hours_end: string;
  max_calls_per_day: number;
  total_leads: number;
  called_count: number;
  connected_count: number;
  qualified_count: number;
  booked_count: number;
  persona_id: string | null;
  created_at: string;
}

export interface WebsiteAnalysis {
  has_website: boolean;
  url?: string;
  score: number;
  load_time_ms: number | null;
  is_mobile_friendly: boolean | null;
  has_ssl: boolean | null;
  flags: ("no_website" | "slow_site" | "not_mobile" | "no_ssl" | "outdated")[];
}

export interface SGAIWebsiteAnalysis {
  business_name: string;
  industry_category: string;
  decision_maker_name: string | null;
  decision_maker_linkedin: string | null;
  decision_maker_email: string | null;
  whatsapp_or_phone: string | null;
  current_conversion_point: string;
  friction_evidence: string[];
  traffic_indicators: {
    follower_count: number | null;
    platform: string;
    drop_frequency_or_activity_signal: string | null;
  };
  source_urls: string[];
  lead_score: number;
  score_reasoning: string;
}

export interface Lead {
  id: string;
  campaign_id: string;
  business_name: string;
  phone: string;
  city: string;
  category: string;
  website_url: string | null;
  address: string | null;
  rating: number | null;
  status:
    | "pending"
    | "calling"
    | "connected"
    | "qualified"
    | "not_interested"
    | "booked"
    | "failed"
    | "voicemail";
  qualification_score: "hot" | "warm" | "cold" | null;
  website_analysis: WebsiteAnalysis | SGAIWebsiteAnalysis | null;
  notes: string | null;
  call_attempts: number;
  last_called_at: string | null;
  created_at: string;
}

export interface CallTurn {
  id: string;
  call_id: string;
  role: "agent" | "prospect";
  text: string;
  offset_ms: number;
  created_at: string;
}

export interface Call {
  id: string;
  lead_id: string;
  campaign_id: string;
  status:
    | "initiated"
    | "ringing"
    | "in_progress"
    | "completed"
    | "failed"
    | "no_answer"
    | "busy";
  duration_sec: number | null;
  recording_url: string | null;
  score: "hot" | "warm" | "cold" | null;
  agent_notes: string | null;
  started_at: string;
  ended_at: string | null;
}

export interface Meeting {
  id: string;
  lead_id: string;
  call_id: string | null;
  calcom_uid: string;
  status: "scheduled" | "cancelled" | "completed" | "rescheduled";
  scheduled_at: string;
  duration_min: number;
  attendee_name: string;
  attendee_email: string | null;
  attendee_phone: string;
  created_at: string;
}

export interface Persona {
  id: string;
  name: string;
  voice_id: string;
  company_name: string;
  services: string[];
  pricing_range: string;
  opening_line: string;
  pitch_points: string[];
  objections: Record<string, string>;
  is_default: boolean;
}

export interface DashboardStats {
  total_calls: number;
  connect_rate: number;
  qualification_rate: number;
  booking_rate: number;
  active_campaigns: number;
  hot_leads_today: number;
  calls_today: number;
  meetings_this_week: number;
}
