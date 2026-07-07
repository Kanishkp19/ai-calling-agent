"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
// Dark theme — all surfaces from CSS vars in globals.css
import { campaignsApi, leadsApi } from "@/lib/api";
import { Campaign, Lead } from "@/types";

const STATUS_OPTIONS = ["pending", "calling", "connected", "qualified", "not_interested", "booked", "failed", "voicemail"];
const SCORE_OPTIONS = ["hot", "warm", "cold"];

function StatusBadge({ status }: { status: string }) {
  const cfg: Record<string, { bg: string; bd: string; fg: string }> = {
    pending:        { bg: "var(--surface-3)",     bd: "var(--border)",       fg: "var(--ink-2)" },
    calling:        { bg: "var(--primary-muted)", bd: "var(--primary-bd)",   fg: "var(--primary)" },
    connected:      { bg: "var(--teal-bg)",       bd: "var(--teal-bd)",      fg: "var(--teal)" },
    qualified:      { bg: "var(--pink-bg)",       bd: "var(--pink-bd)",      fg: "#EC4899" },
    not_interested: { bg: "var(--red-bg)",        bd: "var(--red-bd)",       fg: "var(--red)" },
    booked:         { bg: "var(--green-bg)",      bd: "var(--green-bd)",     fg: "var(--green)" },
    failed:         { bg: "var(--red-bg)",        bd: "var(--red-bd)",       fg: "var(--red)" },
    voicemail:      { bg: "var(--purple-bg)",     bd: "var(--purple-bd)",    fg: "var(--purple)" },
  };
  const c = cfg[status] ?? { bg: "var(--surface-3)", bd: "var(--border)", fg: "var(--ink-2)" };
  return (
    <span
      className="inline-flex items-center h-6 px-2.5 rounded-[5px] text-xs font-semibold"
      style={{ background: c.bg, border: `1px solid ${c.bd}`, color: c.fg }}
    >
      {status === "calling" && <span className="w-1.5 h-1.5 rounded-full bg-[#0075DE] animate-pulse mr-1.5" />}
      {status.replace("_", " ")}
    </span>
  );
}

function ScoreBadge({ score }: { score: string | null }) {
  if (!score) return <span className="text-[#A39E98] text-xs">—</span>;
  const scoreCfg: Record<string, { bg: string; bd: string; fg: string; icon: string }> = {
    hot:  { bg: "var(--amber-bg)",  bd: "var(--amber-bd)",  fg: "var(--amber)", icon: "🔥" },
    warm: { bg: "var(--pink-bg)",   bd: "var(--pink-bd)",   fg: "#EC4899",      icon: "🌤" },
    cold: { bg: "var(--sky-bg)",    bd: "var(--sky-bd)",    fg: "var(--sky)",   icon: "🧊" },
  };
  const sc = scoreCfg[score];
  if (!sc) return null;
  return (
    <span
      className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-[5px] text-xs font-semibold"
      style={{ background: sc.bg, border: `1px solid ${sc.bd}`, color: sc.fg }}
    >
      <span>{sc.icon}</span>
      {score}
    </span>
  );
}

function WebsiteFlagChips({ flags = [] }: { flags: string[] }) {
  const flagCfg: Record<string, { bg: string; bd: string; fg: string }> = {
    no_website: { bg: "var(--red-bg)",   bd: "var(--red-bd)",   fg: "var(--red)" },
    slow_site:  { bg: "var(--amber-bg)", bd: "var(--amber-bd)", fg: "var(--amber)" },
    not_mobile: { bg: "var(--amber-bg)", bd: "var(--amber-bd)", fg: "var(--amber)" },
    no_ssl:     { bg: "var(--red-bg)",   bd: "var(--red-bd)",   fg: "var(--red)" },
    outdated:   { bg: "var(--surface-3)", bd: "var(--border)",  fg: "var(--ink-2)" },
  };
  const list = flags || [];
  return (
    <div className="flex flex-wrap gap-1">
      {list.map((f) => {
        const fc = flagCfg[f] ?? { bg: "var(--surface-3)", bd: "var(--border)", fg: "var(--ink-2)" };
        return (
          <span key={f} className="text-[10px] px-2 py-0.5 rounded-[4px] font-medium" style={{ background: fc.bg, border: `1px solid ${fc.bd}`, color: fc.fg }}>
            {f.replace("_", " ")}
          </span>
        );
      })}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: "green" | "red" | "orange" | "blue";
}) {
  const accentColor = {
    green: "var(--green)",
    red:   "var(--red)",
    orange: "var(--amber)",
    blue:  "var(--primary)",
  }[accent || "blue"];

  return (
    <div
      className="rounded-[10px] p-5 shadow-dk-1"
      style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.07em] mb-2" style={{ color: "var(--ink-3)" }}>
        {label}
      </p>
      <p className="text-[26px] font-bold font-sans tracking-tight" style={{ color: accentColor, letterSpacing: "-0.02em" }}>
        {value}
      </p>
      {sub && <p className="text-[11px] mt-1" style={{ color: "var(--ink-3)" }}>{sub}</p>}
    </div>
  );
}

// ─── Import CSV Modal ─────────────────────────────────────────────────────────
function ImportModal({
  open,
  campaignId,
  onClose,
  onImport,
}: {
  open: boolean;
  campaignId: string;
  onClose: () => void;
  onImport: (campaignId: string, file: File) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);

  if (!open) return null;

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    const r = await onImport(campaignId, file);
    setResult(r as any);
    setImporting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <div className="bg-white border border-[#E6E6E6] rounded-2xl w-full max-w-md p-7 shadow-notion-2">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[18px] font-bold tracking-tight text-[rgba(0,0,0,0.95)]">Import Leads to Campaign</h2>
          <button onClick={onClose} className="text-[#615D59] hover:text-[rgba(0,0,0,0.95)] transition-colors cursor-pointer text-xl">✕</button>
        </div>

        {result ? (
          <div className="space-y-4">
            <div className="bg-[#1AAE39]/10 border border-[#1AAE39]/20 rounded-[8px] p-4 text-sm text-[#1AAE39]">
              ✓ Imported <strong>{result.imported}</strong> leads · Skipped <strong>{result.skipped}</strong> duplicates
            </div>
            <button onClick={onClose} className="w-full h-10 bg-[#0075DE] hover:bg-[#005BAB] text-white text-sm font-semibold rounded-full transition-all active:scale-[0.98]">
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-xs text-[#615D59] leading-relaxed">
              Required CSV columns: <span className="font-mono text-[rgba(0,0,0,0.95)] bg-[#F6F5F4] px-1 py-0.5 rounded">business_name</span> and <span className="font-mono text-[rgba(0,0,0,0.95)] bg-[#F6F5F4] px-1 py-0.5 rounded">phone</span>.<br />
              Optional columns: <span className="font-mono text-[#615D59]">city, category, website_url</span>.
            </p>
            <div
              onClick={() => fileRef.current?.click()}
              className="border border-dashed border-[#E6E6E6] hover:border-[#0075DE]/50 rounded-xl p-8 text-center cursor-pointer transition-colors bg-[#F6F5F4]/40"
            >
              {file ? (
                <p className="text-sm font-semibold text-[#1AAE39]">✓ {file.name}</p>
              ) : (
                <>
                  <p className="text-sm text-[rgba(0,0,0,0.95)] font-semibold">Drop CSV file here or click to browse</p>
                  <p className="text-xs text-[#615D59] mt-1">Maximum file size: 10MB</p>
                </>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={onClose}
                className="flex-1 h-9 bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] text-sm font-semibold rounded-[8px] transition-all active:scale-[0.98]"
              >
                Cancel
              </button>
              <button
                disabled={!file || importing}
                onClick={handleImport}
                className="flex-1 h-9 bg-[#0075DE] hover:bg-[#005BAB] disabled:opacity-40 text-white text-sm font-semibold rounded-full transition-all active:scale-[0.98] cursor-pointer"
              >
                {importing ? "Importing..." : "Import leads"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Scrape / Auto-Extract Modal ──────────────────────────────────────────────
function ScrapeModal({
  open,
  campaignId,
  defaultCity,
  defaultIndustry,
  onClose,
  onScrape,
}: {
  open: boolean;
  campaignId: string;
  defaultCity: string;
  defaultIndustry: string;
  onClose: () => void;
  onScrape: (payload: { query: string; city: string; limit: number }) => Promise<void>;
}) {
  const [query, setQuery] = useState(defaultIndustry || "clothing brands");
  const [city, setCity] = useState(defaultCity || "Delhi");
  const [limit, setLimit] = useState(10);
  const [scraping, setScraping] = useState(false);

  if (!open) return null;

  const handleScrape = async () => {
    setScraping(true);
    try {
      await onScrape({ query, city, limit });
      alert("Extraction task successfully queued in the background! Re-analyzing leads may take a minute.");
      onClose();
    } catch (e: any) {
      alert("Scraper trigger failed: " + e.message);
    } finally {
      setScraping(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <div className="bg-white border border-[#E6E6E6] rounded-2xl w-full max-w-md p-7 shadow-notion-2 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-bold tracking-tight text-[rgba(0,0,0,0.95)]">Auto-Extract Leads</h2>
          <button onClick={onClose} className="text-[#615D59] hover:text-[rgba(0,0,0,0.95)] transition-colors cursor-pointer text-xl">✕</button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#615D59] uppercase tracking-wider">Search Query / Ideal Profile</label>
            <input
              className="w-full h-10 px-3 bg-white border border-[#E6E6E6] focus-ring-notion text-sm text-[rgba(0,0,0,0.95)] placeholder-[#A39E98] rounded-[4px] outline-none"
              placeholder="e.g. clothing brands needs website"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#615D59] uppercase tracking-wider">Target City / State</label>
            <input
              className="w-full h-10 px-3 bg-white border border-[#E6E6E6] focus-ring-notion text-sm text-[rgba(0,0,0,0.95)] placeholder-[#A39E98] rounded-[4px] outline-none"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[#615D59] font-semibold">
              <span>Scrape Limit Cap</span>
              <span className="font-mono text-[rgba(0,0,0,0.95)]">{limit} leads (Max 10 per run)</span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              className="w-full h-1 bg-[#E6E6E6] rounded-full appearance-none cursor-pointer"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            />
          </div>

          <div className="flex gap-3 pt-3">
            <button
              onClick={onClose}
              className="flex-1 h-9 bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] text-sm font-semibold rounded-[8px] transition-all"
            >
              Cancel
            </button>
            <button
              disabled={scraping || !query || !city}
              onClick={handleScrape}
              className="flex-1 h-9 bg-[#0075DE] hover:bg-[#005BAB] text-white text-sm font-semibold rounded-full transition-all disabled:opacity-40"
            >
              {scraping ? "Triggering..." : "Launch ScrapeGraphAI"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Dynamic Page ────────────────────────────────────────────────────────
export default function CampaignDetailPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters for Leads Table
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [scoreFilter, setScoreFilter] = useState("");
  const [page, setPage] = useState(1);

  // Modals state
  const [importOpen, setImportOpen] = useState(false);
  const [scrapeOpen, setScrapeOpen] = useState(false);
  const [isToggling, setIsToggling] = useState(false);

  const fetchCampaignData = async () => {
    try {
      const campRes = await campaignsApi.get(id);
      setCampaign(campRes.campaign);
      
      const leadsRes = await leadsApi.list({
        campaign_id: id,
        search: search || undefined,
        status: statusFilter || undefined,
        score: scoreFilter || undefined,
        page,
      });
      setLeads(leadsRes.leads);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaignData();
  }, [id, search, statusFilter, scoreFilter, page]);

  const handleToggle = async () => {
    if (!campaign) return;
    setIsToggling(true);
    const nextStatus = campaign.status === "active" ? "paused" : "active";
    try {
      await campaignsApi.patch(id, { status: nextStatus });
      setCampaign((prev) => prev ? { ...prev, status: nextStatus } : null);
    } catch (e) {
      alert("Failed to toggle campaign status.");
    } finally {
      setIsToggling(false);
    }
  };

  const handleImport = async (cid: string, file: File) => {
    await leadsApi.importCsv(cid, file);
    fetchCampaignData();
  };

  const handleScrape = async (payload: { query: string; city: string; limit: number }) => {
    await leadsApi.extract({
      query: payload.query,
      city: payload.city,
      campaign_id: id,
      limit: payload.limit,
    });
  };

  const handleCall = async (leadId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await leadsApi.triggerCall(leadId);
    fetchCampaignData();
  };

  if (loading) {
    return (
      <div className="p-8 space-y-6 max-w-[1200px] mx-auto animate-pulse">
        <div className="h-6 bg-[#F6F5F4] rounded w-48 mb-6" />
        <div className="grid grid-cols-4 gap-4">
          {Array(4).fill(0).map((_, i) => (
            <div key={i} className="bg-white border border-[#E6E6E6] rounded-[12px] h-32" />
          ))}
        </div>
        <div className="h-96 bg-white border border-[#E6E6E6] rounded-[12px]" />
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="p-8 text-center text-[#615D59] max-w-[1200px] mx-auto">
        <p className="mb-4">Campaign details not found.</p>
        <Link href="/campaigns" className="text-[#0075DE] hover:underline font-semibold">← Back to Campaigns</Link>
      </div>
    );
  }

  const connectRate = campaign.called_count > 0 ? Math.round((campaign.connected_count / campaign.called_count) * 100) : 0;
  const qualRate = campaign.connected_count > 0 ? Math.round((campaign.qualified_count / campaign.connected_count) * 100) : 0;

  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-8">
      <ImportModal
        open={importOpen}
        campaignId={id}
        onClose={() => setImportOpen(false)}
        onImport={handleImport}
      />
      <ScrapeModal
        open={scrapeOpen}
        campaignId={id}
        defaultCity={campaign.city}
        defaultIndustry={campaign.industry}
        onClose={() => setScrapeOpen(false)}
        onScrape={handleScrape}
      />

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#615D59]">
        <Link href="/campaigns" className="hover:text-[rgba(0,0,0,0.95)] transition-colors">Campaigns</Link>
        <span>/</span>
        <span className="text-[rgba(0,0,0,0.95)] font-semibold">{campaign.name}</span>
      </div>

      {/* Header card */}
      <div className="bg-white border border-[#E6E6E6] rounded-[12px] p-6 shadow-notion-1 relative">
        <div className={`absolute top-0 left-0 right-0 h-1 ${campaign.status === "active" ? "bg-[#1AAE39]" : "bg-[#62AEF0]"}`} />
        
        <div className="flex items-start justify-between flex-wrap gap-4 pt-1">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] leading-tight">{campaign.name}</h1>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[10px] font-bold text-[#615D59] bg-[#F6F5F4] border border-[#E6E6E6] px-2.5 py-0.5 rounded-[5px] uppercase tracking-wider">
                {campaign.industry}
              </span>
              <span className="text-xs text-[#615D59] font-medium">{campaign.city}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-2.5">
            <StatusBadge status={campaign.status} />
            {campaign.status !== "completed" && (
              <button
                disabled={isToggling}
                onClick={handleToggle}
                className={`h-9 px-4 text-xs font-semibold rounded-[8px] border transition-all active:scale-[0.96] cursor-pointer ${
                  campaign.status === "active"
                    ? "bg-[#DD5B00]/10 border-[#DD5B00]/20 text-[#DD5B00] hover:bg-[#DD5B00]/20"
                    : "bg-[#1AAE39]/10 border-[#1AAE39]/20 text-[#1AAE39] hover:bg-[#1AAE39]/20"
                }`}
              >
                {campaign.status === "active" ? "Pause" : "Start"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Stat Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Leads" value={campaign.total_leads} sub="Total in database" />
        <StatCard
          label="Connect Rate"
          value={`${connectRate}%`}
          sub={`${campaign.connected_count} / ${campaign.called_count} called`}
          accent="green"
        />
        <StatCard
          label="Qualification"
          value={`${qualRate}%`}
          sub={`${campaign.qualified_count} / ${campaign.connected_count} connected`}
          accent="orange"
        />
        <StatCard
          label="Meetings Booked"
          value={campaign.booked_count}
          sub="Cal.com meetings"
          accent="blue"
        />
      </div>

      {/* Filters Bar and Scrape controls */}
      <div className="flex items-center justify-between flex-wrap gap-4 pt-2">
        <div className="flex flex-wrap items-center gap-3 bg-[#F6F5F4]/50 border border-[#E6E6E6] p-3 rounded-xl">
          <input
            className="h-9 px-3 bg-white border border-[#E6E6E6] focus-ring-notion text-sm text-[rgba(0,0,0,0.95)] placeholder-[#A39E98] rounded-[6px] outline-none w-52"
            placeholder="Search business..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          <select 
            className="h-9 px-3 bg-white border border-[#E6E6E6] text-sm text-[#615D59] rounded-[6px] outline-none"
            value={statusFilter} 
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s.replace("_", " ")}</option>
            ))}
          </select>
          <select 
            className="h-9 px-3 bg-white border border-[#E6E6E6] text-sm text-[#615D59] rounded-[6px] outline-none"
            value={scoreFilter} 
            onChange={(e) => { setScoreFilter(e.target.value); setPage(1); }}
          >
            <option value="">All Scores</option>
            {SCORE_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setScrapeOpen(true)}
            className="inline-flex items-center justify-center h-10 px-4 bg-[#0075DE] hover:bg-[#005BAB] text-white text-xs font-semibold rounded-full transition-all active:scale-[0.98]"
          >
            🔍 Auto-Extract Leads
          </button>
          <button
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center justify-center h-10 px-4 bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] text-xs font-semibold rounded-[8px] transition-all"
          >
            📄 Import CSV
          </button>
        </div>
      </div>

      {/* Leads Table Card */}
      <div className="bg-white border border-[#E6E6E6] rounded-[12px] overflow-hidden shadow-notion-1">
        {leads.length === 0 ? (
          <div className="p-16 text-center text-[#615D59] text-sm">No leads found in this campaign. Import a CSV or trigger Auto-Extract above.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E6E6E6] text-[#615D59] text-[11px] font-semibold uppercase tracking-wider">
                  <th className="px-6 py-3.5">Business</th>
                  <th className="px-6 py-3.5">Phone</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Website Analysis</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Score</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E6E6]/50">
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="hover:bg-[#F6F5F4]/40 transition-colors duration-100 text-[rgba(0,0,0,0.95)]"
                  >
                    <td className="px-6 py-3.5">
                      <Link href={`/leads/${lead.id}`} className="font-semibold text-[rgba(0,0,0,0.95)] hover:text-[#0075DE] transition-colors">
                        {lead.business_name}
                      </Link>
                      {lead.city && <p className="text-xs text-[#615D59] mt-0.5">{lead.city}</p>}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-[13px] text-[#615D59]">{lead.phone}</td>
                    <td className="px-6 py-3.5 text-[#615D59]">{lead.category || "—"}</td>
                    <td className="px-6 py-3.5">
                      {lead.website_analysis ? (
                        'flags' in lead.website_analysis ? (
                          <WebsiteFlagChips flags={lead.website_analysis.flags} />
                        ) : (
                          <span className="text-[10px] px-2.5 py-0.5 rounded-[5px] border border-[#0075DE]/20 bg-[#0075DE]/10 text-[#0075DE] font-semibold">
                            ✨ ICP Extracted
                          </span>
                        )
                      ) : lead.website_url ? (
                        <span className="text-xs text-[#615D59] font-mono animate-pulse">analyzing…</span>
                      ) : (
                        <span className="text-[10px] px-2.5 py-0.5 rounded-[5px] border border-[#EF4444]/20 bg-[#EF4444]/10 text-[#EF4444] font-semibold">
                          no website
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5"><StatusBadge status={lead.status} /></td>
                    <td className="px-6 py-3.5"><ScoreBadge score={lead.qualification_score} /></td>
                    <td className="px-6 py-3.5 text-right">
                      {lead.status === "pending" && (
                        <button
                          onClick={(e) => handleCall(lead.id, e)}
                          className="h-8 px-3 text-xs font-semibold bg-[#0075DE]/10 hover:bg-[#0075DE]/20 border border-[#0075DE]/20 text-[#0075DE] rounded-full transition-all"
                        >
                          Call Now
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {leads.length > 0 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-[#E6E6E6] bg-[#F6F5F4]/20">
            <span className="text-xs text-[#615D59]">Page {page}</span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="h-8 px-3 text-xs font-semibold bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] rounded-[8px] disabled:opacity-30 transition-all cursor-pointer"
              >
                ← Prev
              </button>
              <button
                disabled={leads.length < 50}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 px-3 text-xs font-semibold bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] rounded-[8px] disabled:opacity-30 transition-all cursor-pointer"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
