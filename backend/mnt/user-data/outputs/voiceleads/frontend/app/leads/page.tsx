"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { leadsApi } from "@/lib/api";
import { Lead } from "@/types";

const STATUS_OPTIONS = ["pending","calling","connected","qualified","not_interested","booked","failed","voicemail"];
const SCORE_OPTIONS = ["hot","warm","cold"];

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending:        "bg-gray-500/10 text-gray-400",
    calling:        "bg-blue-500/10 text-blue-400",
    connected:      "bg-cyan-500/10 text-cyan-400",
    qualified:      "bg-amber-500/10 text-amber-400",
    not_interested: "bg-red-500/10 text-red-400",
    booked:         "bg-green-500/10 text-green-400",
    failed:         "bg-red-500/10 text-red-400",
    voicemail:      "bg-purple-500/10 text-purple-400",
  };
  return (
    <span className={`inline-flex items-center h-5 px-2 rounded text-xs font-medium ${map[status] ?? "bg-gray-500/10 text-gray-400"}`}>
      {status === "calling" && <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse mr-1" />}
      {status.replace("_", " ")}
    </span>
  );
}

function ScoreBadge({ score }: { score: string | null }) {
  if (!score) return <span className="text-[#55555F] text-xs">—</span>;
  const map: Record<string, string> = {
    hot:  "bg-red-500/15 text-red-400",
    warm: "bg-amber-500/15 text-amber-400",
    cold: "bg-gray-500/15 text-gray-400",
  };
  const icon: Record<string, string> = { hot: "🔥", warm: "🌤", cold: "🧊" };
  return (
    <span className={`inline-flex items-center gap-1 h-5 px-2 rounded text-xs font-medium ${map[score]}`}>
      {icon[score]} {score}
    </span>
  );
}

function WebsiteFlagChips({ flags }: { flags: string[] }) {
  const colors: Record<string, string> = {
    no_website:  "bg-red-500/10 text-red-400",
    slow_site:   "bg-amber-500/10 text-amber-400",
    not_mobile:  "bg-orange-500/10 text-orange-400",
    no_ssl:      "bg-red-500/10 text-red-400",
    outdated:    "bg-gray-500/10 text-gray-400",
  };
  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <span key={f} className={`text-[10px] px-1.5 py-0.5 rounded ${colors[f] ?? "bg-gray-500/10 text-gray-400"}`}>
          {f.replace("_", " ")}
        </span>
      ))}
    </div>
  );
}

// ─── Import CSV Modal ─────────────────────────────────────────────────────────
function ImportModal({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (campaignId: string, file: File) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [campaignId, setCampaignId] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);

  if (!open) return null;

  const handleImport = async () => {
    if (!file || !campaignId) return;
    setImporting(true);
    const r = await onImport(campaignId, file);
    setResult(r as any);
    setImporting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Import Leads</h2>
          <button onClick={onClose} className="text-[#8B8B96] hover:text-[#F1F1F3] text-xl">✕</button>
        </div>

        {result ? (
          <div className="space-y-4">
            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 text-sm text-green-400">
              ✓ Imported <strong>{result.imported}</strong> leads · Skipped <strong>{result.skipped}</strong> duplicates
            </div>
            <button onClick={onClose} className="w-full h-9 bg-[#4F6EF7] text-white text-sm font-medium rounded-lg">
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-[#8B8B96]">
              Required columns: <span className="font-mono text-[#F1F1F3]">business_name, phone</span><br />
              Optional: <span className="font-mono text-[#F1F1F3]">city, category, website_url</span>
            </p>
            <div>
              <label className="block text-xs font-medium text-[#8B8B96] mb-1.5">Campaign ID</label>
              <input
                className="w-full h-9 px-3 bg-[#1A1A1D] border border-[#2A2A2E] focus:border-[#4F6EF7] text-sm text-[#F1F1F3] placeholder:text-[#55555F] rounded-lg outline-none"
                placeholder="Paste campaign ID"
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
              />
            </div>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-[#2A2A2E] hover:border-[#4F6EF7] rounded-xl p-6 text-center cursor-pointer transition-colors"
            >
              {file ? (
                <p className="text-sm text-green-400">✓ {file.name}</p>
              ) : (
                <>
                  <p className="text-sm text-[#8B8B96]">Drop CSV here or click to browse</p>
                  <p className="text-xs text-[#55555F] mt-1">Max 10MB</p>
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
            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 h-9 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] text-sm font-medium rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                disabled={!file || !campaignId || importing}
                onClick={handleImport}
                className="flex-1 h-9 bg-[#4F6EF7] hover:bg-[#3D5CE6] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors"
              >
                {importing ? "Importing..." : "Import"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [scoreFilter, setScoreFilter] = useState("");
  const [page, setPage] = useState(1);
  const [importOpen, setImportOpen] = useState(false);

  const fetchLeads = async () => {
    setLoading(true);
    const r = await leadsApi.list({
      search: search || undefined,
      status: statusFilter || undefined,
      score: scoreFilter || undefined,
      page,
    });
    setLeads(r.leads);
    setLoading(false);
  };

  useEffect(() => { fetchLeads(); }, [search, statusFilter, scoreFilter, page]);

  const handleImport = async (campaignId: string, file: File) => {
    const r = await leadsApi.importCsv(campaignId, file);
    fetchLeads();
    return r;
  };

  const handleCall = async (leadId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await leadsApi.triggerCall(leadId);
    fetchLeads();
  };

  const selectCls = "h-9 px-3 bg-[#111113] border border-[#2A2A2E] text-sm text-[#F1F1F3] rounded-lg outline-none focus:border-[#4F6EF7] transition-colors";

  return (
    <div className="p-6 max-w-[1280px]">
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImport}
      />

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[28px] font-bold text-[#F1F1F3] tracking-tight">Leads</h1>
          <p className="text-sm text-[#8B8B96] mt-0.5">{leads.length} shown</p>
        </div>
        <button
          onClick={() => setImportOpen(true)}
          className="inline-flex items-center gap-2 h-9 px-4 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] text-sm font-medium rounded-lg transition-colors"
        >
          📄 Import CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <input
          className="h-9 px-3 bg-[#111113] border border-[#2A2A2E] focus:border-[#4F6EF7] text-sm text-[#F1F1F3] placeholder:text-[#55555F] rounded-lg outline-none w-56 transition-colors"
          placeholder="Search business name..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        <select className={selectCls} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
        <select className={selectCls} value={scoreFilter} onChange={(e) => { setScoreFilter(e.target.value); setPage(1); }}>
          <option value="">All Scores</option>
          {SCORE_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {(search || statusFilter || scoreFilter) && (
          <button
            onClick={() => { setSearch(""); setStatusFilter(""); setScoreFilter(""); setPage(1); }}
            className="h-9 px-3 text-sm text-[#8B8B96] hover:text-[#F1F1F3] transition-colors"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array(8).fill(0).map((_, i) => (
              <div key={i} className="h-10 bg-[#1A1A1D] rounded animate-pulse" />
            ))}
          </div>
        ) : leads.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-[#8B8B96] text-sm">No leads found.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2A2A2E]">
                {["Business", "Phone", "Category", "Website", "Status", "Score", ""].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium text-[#8B8B96] uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr
                  key={lead.id}
                  className="border-b border-[#2A2A2E]/50 hover:bg-[#1A1A1D] transition-colors duration-100"
                >
                  <td className="px-5 py-3">
                    <Link href={`/leads/${lead.id}`} className="font-medium text-[#F1F1F3] hover:text-[#4F6EF7] transition-colors">
                      {lead.business_name}
                    </Link>
                    {lead.city && <p className="text-xs text-[#55555F]">{lead.city}</p>}
                  </td>
                  <td className="px-5 py-3 font-mono text-[13px] text-[#8B8B96]">{lead.phone}</td>
                  <td className="px-5 py-3 text-[#8B8B96]">{lead.category || "—"}</td>
                  <td className="px-5 py-3">
                    {lead.website_analysis ? (
                      <WebsiteFlagChips flags={lead.website_analysis.flags} />
                    ) : lead.website_url ? (
                      <span className="text-xs text-[#55555F]">analyzing…</span>
                    ) : (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/10 text-red-400">no website</span>
                    )}
                  </td>
                  <td className="px-5 py-3"><StatusBadge status={lead.status} /></td>
                  <td className="px-5 py-3"><ScoreBadge score={lead.qualification_score} /></td>
                  <td className="px-5 py-3">
                    {lead.status === "pending" && (
                      <button
                        onClick={(e) => handleCall(lead.id, e)}
                        className="h-7 px-3 text-xs font-medium bg-[#4F6EF7]/10 hover:bg-[#4F6EF7]/20 border border-[#4F6EF7]/20 text-[#4F6EF7] rounded-lg transition-colors"
                      >
                        Call now
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {leads.length > 0 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-[#2A2A2E]">
            <span className="text-xs text-[#55555F]">Page {page}</span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="h-7 px-3 text-xs bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] rounded-lg disabled:opacity-30 transition-colors"
              >
                ← Prev
              </button>
              <button
                disabled={leads.length < 50}
                onClick={() => setPage((p) => p + 1)}
                className="h-7 px-3 text-xs bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] rounded-lg disabled:opacity-30 transition-colors"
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
