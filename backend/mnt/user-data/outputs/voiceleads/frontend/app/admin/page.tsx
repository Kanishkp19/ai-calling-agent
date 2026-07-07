"use client";

import { useEffect, useState } from "react";
import { adminApi } from "@/lib/api";

type Tenant = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  brand_name: string;
  brand_color: string;
  is_active: boolean;
  campaigns: number;
  leads: number;
  calls: number;
  created_at: string;
};

function PlanBadge({ plan }: { plan: string }) {
  const map: Record<string, string> = {
    free:    "bg-gray-500/10 text-gray-400",
    starter: "bg-blue-500/10 text-blue-400",
    pro:     "bg-purple-500/10 text-purple-400",
  };
  return (
    <span className={`inline-flex h-5 px-2 items-center rounded text-xs font-medium ${map[plan] ?? "bg-gray-500/10 text-gray-400"}`}>
      {plan}
    </span>
  );
}

function CreateTenantModal({ open, onClose, onCreate }: {
  open: boolean;
  onClose: () => void;
  onCreate: (data: any) => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: "", slug: "", owner_email: "", plan: "starter",
    brand_name: "", brand_color: "#4F6EF7", logo_url: "",
  });
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<any>(null);

  if (!open) return null;

  const update = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleCreate = async () => {
    setSaving(true);
    const r = await onCreate(form);
    setResult(r);
    setSaving(false);
  };

  const inputCls = "w-full h-9 px-3 bg-[#1A1A1D] border border-[#2A2A2E] focus:border-[#4F6EF7] text-sm text-[#F1F1F3] placeholder:text-[#55555F] rounded-lg outline-none transition-colors";
  const labelCls = "block text-xs font-medium text-[#8B8B96] mb-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl w-full max-w-lg p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Create Client Workspace</h2>
          <button onClick={onClose} className="text-[#8B8B96] hover:text-[#F1F1F3] text-xl">✕</button>
        </div>

        {result ? (
          <div className="space-y-4">
            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 text-sm text-green-400">
              ✓ Workspace <strong>{result.tenant?.name}</strong> created successfully.
            </div>
            <div className="bg-[#1A1A1D] border border-[#2A2A2E] rounded-lg p-4 text-xs text-[#8B8B96] space-y-1">
              <p className="font-medium text-[#F1F1F3]">Next steps:</p>
              <p>1. Share your platform URL with the client</p>
              <p>2. They sign up with their email — auto-assigned to this workspace</p>
              <p>3. They see their own branded dashboard immediately</p>
            </div>
            <button onClick={onClose} className="w-full h-9 bg-[#4F6EF7] text-white text-sm font-medium rounded-lg">
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Business Name *</label>
                <input className={inputCls} placeholder="Sunrise Gym" value={form.name} onChange={update("name")} />
              </div>
              <div>
                <label className={labelCls}>Slug * (URL-safe)</label>
                <input className={inputCls} placeholder="sunrise-gym" value={form.slug}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }))} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Client Owner Email *</label>
              <input className={inputCls} type="email" placeholder="owner@sunrise-gym.com" value={form.owner_email} onChange={update("owner_email")} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Plan</label>
                <select className={inputCls} value={form.plan} onChange={update("plan")}>
                  <option value="free">Free</option>
                  <option value="starter">Starter</option>
                  <option value="pro">Pro</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Brand Color</label>
                <div className="flex gap-2">
                  <input type="color" className="h-9 w-12 bg-[#1A1A1D] border border-[#2A2A2E] rounded-lg p-1 cursor-pointer" value={form.brand_color}
                    onChange={update("brand_color")} />
                  <input className={inputCls} value={form.brand_color} onChange={update("brand_color")} />
                </div>
              </div>
            </div>
            <div>
              <label className={labelCls}>Brand Name (shown in dashboard)</label>
              <input className={inputCls} placeholder="Same as business name" value={form.brand_name} onChange={update("brand_name")} />
            </div>
            <div>
              <label className={labelCls}>Logo URL (optional)</label>
              <input className={inputCls} placeholder="https://..." value={form.logo_url} onChange={update("logo_url")} />
            </div>
            <div className="flex gap-3 pt-1">
              <button onClick={onClose} className="flex-1 h-9 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] text-sm font-medium rounded-lg transition-colors">
                Cancel
              </button>
              <button
                disabled={!form.name || !form.slug || !form.owner_email || saving}
                onClick={handleCreate}
                className="flex-1 h-9 bg-[#4F6EF7] hover:bg-[#3D5CE6] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {saving ? "Creating..." : "Create Workspace"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    adminApi.listTenants().then((r) => {
      setTenants(r.tenants);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleCreate = async (data: any) => {
    const r = await adminApi.createTenant(data);
    setTenants((prev) => [r.tenant, ...prev]);
    return r;
  };

  const handleToggle = async (t: Tenant) => {
    setTogglingId(t.id);
    await adminApi.patchTenant(t.id, { is_active: !t.is_active });
    setTenants((prev) => prev.map((x) => x.id === t.id ? { ...x, is_active: !x.is_active } : x));
    setTogglingId(null);
  };

  const totalCalls = tenants.reduce((s, t) => s + t.calls, 0);
  const totalLeads = tenants.reduce((s, t) => s + t.leads, 0);
  const activeTenants = tenants.filter((t) => t.is_active).length;

  return (
    <div className="p-6 max-w-[1280px]">
      <CreateTenantModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
      />

      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-[28px] font-bold text-[#F1F1F3] tracking-tight">Admin</h1>
            <span className="text-[10px] font-medium px-2 py-0.5 bg-purple-500/10 text-purple-400 rounded">SUPER ADMIN</span>
          </div>
          <p className="text-sm text-[#8B8B96]">Manage client workspaces (white-label tenants)</p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 h-9 px-4 bg-[#4F6EF7] hover:bg-[#3D5CE6] text-white text-sm font-medium rounded-lg transition-colors"
        >
          + New Client Workspace
        </button>
      </div>

      {/* Platform-wide stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Active Tenants", value: activeTenants, color: "text-green-400" },
          { label: "Total Leads", value: totalLeads.toLocaleString(), color: "text-[#4F6EF7]" },
          { label: "Total Calls Made", value: totalCalls.toLocaleString(), color: "text-amber-400" },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5">
            <p className="text-xs text-[#8B8B96] uppercase tracking-wider mb-1">{label}</p>
            <p className={`text-2xl font-bold font-mono ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Tenants table */}
      <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#2A2A2E]">
          <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Client Workspaces</h2>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array(4).fill(0).map((_, i) => <div key={i} className="h-12 bg-[#1A1A1D] rounded animate-pulse" />)}
          </div>
        ) : tenants.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-[#8B8B96] text-sm mb-3">No client workspaces yet.</p>
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-9 px-4 items-center text-sm font-medium bg-[#4F6EF7] text-white rounded-lg"
            >
              Create First Client Workspace
            </button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2A2A2E]">
                {["Client", "Slug", "Plan", "Campaigns", "Leads", "Calls", "Status", ""].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium text-[#8B8B96] uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => (
                <tr key={t.id} className="border-b border-[#2A2A2E]/50 hover:bg-[#1A1A1D] transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-4 h-4 rounded-full border border-white/10"
                        style={{ backgroundColor: t.brand_color }}
                      />
                      <span className="font-medium text-[#F1F1F3]">{t.brand_name || t.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 font-mono text-[13px] text-[#8B8B96]">{t.slug}</td>
                  <td className="px-5 py-3"><PlanBadge plan={t.plan} /></td>
                  <td className="px-5 py-3 font-mono text-[13px] text-[#F1F1F3]">{t.campaigns}</td>
                  <td className="px-5 py-3 font-mono text-[13px] text-[#F1F1F3]">{t.leads.toLocaleString()}</td>
                  <td className="px-5 py-3 font-mono text-[13px] text-[#F1F1F3]">{t.calls.toLocaleString()}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center h-5 px-2 rounded text-xs font-medium ${t.is_active ? "bg-green-500/10 text-green-400" : "bg-gray-500/10 text-gray-400"}`}>
                      {t.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => handleToggle(t)}
                      disabled={togglingId === t.id}
                      className="h-7 px-3 text-xs font-medium bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#8B8B96] hover:text-[#F1F1F3] rounded-lg transition-colors disabled:opacity-40"
                    >
                      {togglingId === t.id ? "..." : t.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* How it works note */}
      <div className="mt-6 bg-[#111113] border border-[#2A2A2E] rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[#F1F1F3] mb-2">How White-Label Works</h3>
        <div className="grid grid-cols-3 gap-4 text-xs text-[#8B8B96]">
          <div>
            <p className="font-medium text-[#F1F1F3] mb-1">1. Create Workspace</p>
            <p>Click "+ New Client Workspace", enter their business name, email, choose plan, set brand color.</p>
          </div>
          <div>
            <p className="font-medium text-[#F1F1F3] mb-1">2. Share Platform URL</p>
            <p>Send client your platform link. They sign up with their email and get auto-assigned to their workspace.</p>
          </div>
          <div>
            <p className="font-medium text-[#F1F1F3] mb-1">3. They See Their Brand</p>
            <p>Their dashboard shows their brand name and color. All data is isolated — they can't see your data or other clients.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
