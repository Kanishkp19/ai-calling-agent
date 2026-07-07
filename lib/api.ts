import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function getToken(): Promise<string | null> {
  const supabase = createClientComponentClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE}/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

// ─── Campaigns ───────────────────────────────────────────────────────────────
export const campaignsApi = {
  list: () => request<{ campaigns: any[] }>("/campaigns"),
  get: (id: string) => request<{ campaign: any }>(`/campaigns/${id}`),
  create: (body: any) =>
    request<{ campaign: any }>("/campaigns", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  patch: (id: string, body: any) =>
    request<{ campaign: any }>(`/campaigns/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    request<{ ok: boolean }>(`/campaigns/${id}`, { method: "DELETE" }),
  clone: (id: string) =>
    request<{ campaign: any }>(`/campaigns/${id}/clone`, { method: "POST" }),
};

// ─── Leads ───────────────────────────────────────────────────────────────────
export const leadsApi = {
  list: (params?: {
    campaign_id?: string;
    status?: string;
    score?: string;
    search?: string;
    page?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.campaign_id) q.set("campaign_id", params.campaign_id);
    if (params?.status) q.set("status", params.status);
    if (params?.score) q.set("score", params.score);
    if (params?.search) q.set("search", params.search);
    if (params?.page) q.set("page", String(params.page));
    return request<{ leads: any[]; page: number }>(`/leads?${q.toString()}`);
  },
  get: (id: string) => request<{ lead: any; calls: any[] }>(`/leads/${id}`),
  patch: (id: string, body: any) =>
    request<{ lead: any }>(`/leads/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  triggerCall: (id: string) =>
    request<{ task: string }>(`/leads/${id}/call`, { method: "POST" }),
  quickCall: (body: { phone: string; business_name?: string }) =>
    request<{ ok: boolean; lead_id: string }>("/leads/quick-call", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  triggerAnalyze: (id: string) =>
    request<{ task: string }>(`/leads/${id}/analyze`, { method: "POST" }),
  extract: (body: { query: string; city: string; campaign_id: string; limit?: number }) =>
    request<{ task: string; message: string }>("/leads/extract", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  importCsv: async (campaignId: string, file: File) => {
    const token = await getToken();
    const form = new FormData();
    form.append("campaign_id", campaignId);
    form.append("file", file);
    const res = await fetch(`${BASE}/api/leads/import`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    if (!res.ok) throw new Error("Import failed");
    return res.json();
  },
};

// ─── Calls ───────────────────────────────────────────────────────────────────
export const callsApi = {
  list: () => request<{ calls: any[] }>("/calls"),
  get: (id: string) => request<{ call: any; recording_url?: string }>(`/calls/${id}`),
};


// ─── Admin (super-admin only) ─────────────────────────────────────────────────
export const adminApi = {
  listTenants: () => request<{ tenants: any[] }>("/admin/tenants"),
  createTenant: (body: any) =>
    request<{ tenant: any }>("/admin/tenants", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  patchTenant: (id: string, body: any) =>
    request<{ ok: boolean }>(`/admin/tenants/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
};
