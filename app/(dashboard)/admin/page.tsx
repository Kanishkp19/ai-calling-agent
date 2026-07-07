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
    free:    "bg-[#F6F5F4] text-[#615D59] border-[#E6E6E6]",
    starter: "bg-[#62AEF0]/10 text-[#0075DE] border-[#62AEF0]/20",
    pro:     "bg-[#D6B6F6]/10 text-[#391C57] border-[#D6B6F6]/20",
  };
  return (
    <span className={`inline-flex h-6 px-2.5 items-center rounded-[5px] border text-xs font-semibold ${map[plan] ?? "bg-[#F6F5F4] text-[#615D59] border-[#E6E6E6]"}`}>
      {plan}
    </span>
  );
}

function CreateTenantModal({ open, onClose, onCreate }: {
  open: boolean;
  onClose: () => void;
  onCreate: (data: any) => Promise<any>;
}) {
  const [form, setForm] = useState({
    name: "", slug: "", owner_email: "", plan: "starter",
    brand_name: "", brand_color: "#0075DE", logo_url: "",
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

  const inputCls = "w-full h-10 px-3 bg-white border border-[#E6E6E6] focus-ring-notion text-sm text-[rgba(0,0,0,0.95)] placeholder-[#A39E98] rounded-[4px] outline-none transition-all";
  const labelCls = "block text-[11px] font-semibold text-[#615D59] uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <div className="bg-white border border-[#E6E6E6] rounded-2xl w-full max-w-lg p-7 shadow-notion-2">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[18px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] font-sans">Create Client Workspace</h2>
          <button onClick={onClose} className="text-[#615D59] hover:text-[rgba(0,0,0,0.95)] transition-colors cursor-pointer text-xl">✕</button>
        </div>

        {result ? (
          <div className="space-y-4">
            <div className="bg-[#1AAE39]/10 border border-[#1AAE39]/20 rounded-[8px] p-4 text-sm text-[#1AAE39]">
              ✓ Workspace <strong>{result.tenant?.name}</strong> created successfully.
            </div>
            <div className="bg-[#F6F5F4] border border-[#E6E6E6] rounded-xl p-4 text-xs text-[#615D59] space-y-2 leading-relaxed">
              <p className="font-bold text-[rgba(0,0,0,0.95)]">Next steps:</p>
              <p>1. Share your platform URL with the client</p>
              <p>2. They sign up with their email — auto-assigned to this workspace</p>
              <p>3. They see their own branded dashboard immediately</p>
            </div>
            <button onClick={onClose} className="w-full h-10 bg-[#0075DE] hover:bg-[#005BAB] text-white text-sm font-semibold rounded-full transition-all active:scale-[0.98]">
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Business Name *</label>
                <input className={inputCls} placeholder="Sunrise Gym" value={form.name} onChange={update("name")} />
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Slug * (URL-safe)</label>
                <input className={inputCls} placeholder="sunrise-gym" value={form.slug}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Client Owner Email *</label>
              <input className={inputCls} type="email" placeholder="owner@sunrise-gym.com" value={form.owner_email} onChange={update("owner_email")} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Plan</label>
                <select className={inputCls} value={form.plan} onChange={update("plan")}>
                  <option value="free">Free</option>
                  <option value="starter">Starter</option>
                  <option value="pro">Pro</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Brand Color</label>
                <div className="flex gap-2">
                  <input type="color" className="h-10 w-12 bg-white border border-[#E6E6E6] rounded-[8px] p-1 cursor-pointer" value={form.brand_color}
                    onChange={update("brand_color")} />
                  <input className={inputCls} value={form.brand_color} onChange={update("brand_color")} />
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Brand Name (shown in dashboard)</label>
              <input className={inputCls} placeholder="Same as business name" value={form.brand_name} onChange={update("brand_name")} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Logo URL (optional)</label>
              <input className={inputCls} placeholder="https://..." value={form.logo_url} onChange={update("logo_url")} />
            </div>
            <div className="flex gap-3 pt-3">
              <button onClick={onClose} className="flex-grow h-10 bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] text-sm font-semibold rounded-[8px] transition-all active:scale-[0.98]">
                Cancel
              </button>
              <button
                disabled={!form.name || !form.slug || !form.owner_email || saving}
                onClick={handleCreate}
                className="flex-grow h-10 bg-[#0075DE] hover:bg-[#005BAB] disabled:opacity-40 text-white text-sm font-semibold rounded-full transition-all active:scale-[0.98] disabled:cursor-not-allowed"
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
    <div className="p-8 max-w-[1200px] mx-auto space-y-8">
      <CreateTenantModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <h1 className="text-[32px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-1 leading-none font-sans">
              Admin
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-[#D6B6F6]/20 border border-[#D6B6F6]/30 text-[#391C57] rounded-full uppercase tracking-wider">
              SUPER ADMIN
            </span>
          </div>
          <p className="text-[14px] text-[#615D59]">Platform administration & white-label workspace management</p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center h-10 px-5 bg-[#0075DE] hover:bg-[#005BAB] text-white text-xs font-semibold rounded-full transition-all active:scale-[0.98] shadow-notion-1"
        >
          + New Client Workspace
        </button>
      </div>

      {/* Platform-wide stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { label: "Active Client Workspaces", value: activeTenants, color: "text-[#1AAE39]" },
          { label: "Platform Leads Hydrated", value: totalLeads.toLocaleString(), color: "text-[#0075DE]" },
          { label: "Outbound Calls Made", value: totalCalls.toLocaleString(), color: "text-[#DD5B00]" },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white border border-[#E6E6E6] rounded-[12px] p-6 shadow-notion-1">
            <p className="text-[11px] font-semibold text-[#615D59] uppercase tracking-wider mb-2">{label}</p>
            <p className={`text-3xl font-bold font-sans tracking-tight ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Tenants table */}
      <div className="bg-white border border-[#E6E6E6] rounded-[12px] overflow-hidden shadow-notion-1">
        <div className="px-6 py-5 border-b border-[#E6E6E6] bg-[#F6F5F4]/30">
          <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] font-sans">Client Workspaces</h2>
        </div>

        {loading ? (
          <div className="p-6 space-y-3.5">
            {Array(4).fill(0).map((_, i) => <div key={i} className="h-12 bg-[#F6F5F4] rounded-[8px] animate-pulse" />)}
          </div>
        ) : tenants.length === 0 ? (
          <div className="p-16 text-center text-[#615D59] text-sm">
            <p className="mb-4">No client workspaces configured yet.</p>
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-9 px-4 items-center text-xs font-semibold bg-[#0075DE] hover:bg-[#005BAB] text-white rounded-full transition-all shadow-notion-1"
            >
              Create Workspace
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E6E6E6] text-[#615D59] text-[11px] font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Client</th>
                  <th className="px-6 py-4">Slug</th>
                  <th className="px-6 py-4">Plan</th>
                  <th className="px-6 py-4">Campaigns</th>
                  <th className="px-6 py-4">Leads</th>
                  <th className="px-6 py-4">Calls</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E6]/50">
                {tenants.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F6F5F4]/40 transition-colors duration-100 text-[rgba(0,0,0,0.95)]">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-3 h-3 rounded-full border border-[#E6E6E6]"
                          style={{ backgroundColor: t.brand_color }}
                        />
                        <span className="font-bold text-[rgba(0,0,0,0.95)]">{t.brand_name || t.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-[13px] text-[#615D59]">{t.slug}</td>
                    <td className="px-6 py-4"><PlanBadge plan={t.plan} /></td>
                    <td className="px-6 py-4 font-mono text-[13px] font-semibold text-[rgba(0,0,0,0.95)]">{t.campaigns}</td>
                    <td className="px-6 py-4 font-mono text-[13px] font-semibold text-[rgba(0,0,0,0.95)]">{t.leads.toLocaleString()}</td>
                    <td className="px-6 py-4 font-mono text-[13px] font-semibold text-[rgba(0,0,0,0.95)]">{t.calls.toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center h-6 px-2.5 rounded-[5px] border text-xs font-semibold ${t.is_active ? "bg-[#1AAE39]/10 text-[#1AAE39] border-[#1AAE39]/20" : "bg-[#F6F5F4] text-[#615D59] border-[#E6E6E6]"}`}>
                        {t.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleToggle(t)}
                        disabled={togglingId === t.id}
                        className="h-8 px-3 text-xs font-semibold bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] rounded-[8px] transition-all active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {togglingId === t.id ? "..." : t.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* How it works info card */}
      <div className="bg-white border border-[#E6E6E6] rounded-[12px] p-6 shadow-notion-1">
        <h3 className="text-sm font-bold font-sans tracking-tight text-[rgba(0,0,0,0.95)] mb-4">White-Label Architecture Overview</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#615D59] leading-relaxed">
          <div className="space-y-1">
            <p className="font-bold text-[rgba(0,0,0,0.95)]">1. Provision Workspace</p>
            <p>Create a tenant with custom settings and color branding. All generated reports will inherit these configs.</p>
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[rgba(0,0,0,0.95)]">2. Isolated Registration</p>
            <p>Clients sign up using their domain credentials. Authentication rules automatically route them to their workspace group.</p>
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[rgba(0,0,0,0.95)]">3. Isolated Dashboarding</p>
            <p>Tenants browse scoped dashboard panels matching their theme. Data layer is strict-checked to prevent leaks.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
