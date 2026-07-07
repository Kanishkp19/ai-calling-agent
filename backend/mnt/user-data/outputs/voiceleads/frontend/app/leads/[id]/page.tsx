"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { leadsApi } from "@/lib/api";
import { Lead } from "@/types";

function ScoreGauge({ score }: { score: number }) {
  const color = score >= 70 ? "text-green-400" : score >= 40 ? "text-amber-400" : "text-red-400";
  const ring = score >= 70 ? "stroke-green-400" : score >= 40 ? "stroke-amber-400" : "stroke-red-400";
  const r = 28;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;

  return (
    <div className="flex items-center gap-3">
      <svg width="72" height="72" viewBox="0 0 72 72">
        <circle cx="36" cy="36" r={r} fill="none" stroke="#2A2A2E" strokeWidth="6" />
        <circle
          cx="36" cy="36" r={r} fill="none"
          className={ring} strokeWidth="6"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          transform="rotate(-90 36 36)"
        />
        <text x="36" y="40" textAnchor="middle" className={`font-mono font-bold text-sm fill-current ${color}`}>
          {score}
        </text>
      </svg>
      <div>
        <p className={`text-lg font-bold font-mono ${color}`}>{score}/100</p>
        <p className="text-xs text-[#8B8B96]">
          {score >= 70 ? "Good site" : score >= 40 ? "Needs work" : "Poor quality"}
        </p>
      </div>
    </div>
  );
}

function FlagChip({ flag }: { flag: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    no_website: { label: "❌ No Website",      cls: "bg-red-500/10 text-red-400 border-red-500/20" },
    slow_site:  { label: "🐢 Slow Loading",   cls: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
    not_mobile: { label: "📵 Not Mobile",      cls: "bg-orange-500/10 text-orange-400 border-orange-500/20" },
    no_ssl:     { label: "🔓 No HTTPS",        cls: "bg-red-500/10 text-red-400 border-red-500/20" },
    outdated:   { label: "📅 Outdated",        cls: "bg-gray-500/10 text-gray-400 border-gray-500/20" },
  };
  const cfg = map[flag] ?? { label: flag, cls: "bg-gray-500/10 text-gray-400 border-gray-500/20" };
  return (
    <span className={`inline-flex items-center h-6 px-2.5 rounded-lg border text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [lead, setLead] = useState<Lead | null>(null);
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [calling, setCalling] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    leadsApi.get(id).then((r) => {
      setLead(r.lead);
      setCalls(r.calls);
      setNotes(r.lead.notes || "");
      setLoading(false);
    });
  }, [id]);

  const handleCall = async () => {
    setCalling(true);
    await leadsApi.triggerCall(id);
    setCalling(false);
    setTimeout(() => leadsApi.get(id).then((r) => { setLead(r.lead); setCalls(r.calls); }), 2000);
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    await leadsApi.triggerAnalyze(id);
    setAnalyzing(false);
    setTimeout(() => leadsApi.get(id).then((r) => setLead(r.lead)), 5000);
  };

  const handleNotesSave = async () => {
    await leadsApi.patch(id, { notes });
  };

  const statusColors: Record<string, string> = {
    pending:        "bg-gray-500/10 text-gray-400",
    calling:        "bg-blue-500/10 text-blue-400",
    connected:      "bg-cyan-500/10 text-cyan-400",
    qualified:      "bg-amber-500/10 text-amber-400",
    not_interested: "bg-red-500/10 text-red-400",
    booked:         "bg-green-500/10 text-green-400",
    failed:         "bg-red-500/10 text-red-400",
    voicemail:      "bg-purple-500/10 text-purple-400",
  };

  const scoreColors: Record<string, string> = {
    hot: "bg-red-500/15 text-red-400",
    warm: "bg-amber-500/15 text-amber-400",
    cold: "bg-gray-500/15 text-gray-400",
  };

  const scoreIcons: Record<string, string> = { hot: "🔥", warm: "🌤", cold: "🧊" };

  if (loading) {
    return (
      <div className="p-6 max-w-[1280px] grid grid-cols-3 gap-6 animate-pulse">
        <div className="col-span-2 space-y-4">
          {Array(3).fill(0).map((_, i) => <div key={i} className="h-40 bg-[#111113] border border-[#2A2A2E] rounded-xl" />)}
        </div>
        <div className="space-y-4">
          {Array(2).fill(0).map((_, i) => <div key={i} className="h-40 bg-[#111113] border border-[#2A2A2E] rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (!lead) return <div className="p-6 text-[#8B8B96]">Lead not found.</div>;

  const wa = lead.website_analysis;

  return (
    <div className="p-6 max-w-[1280px]">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#55555F] mb-5">
        <Link href="/leads" className="hover:text-[#8B8B96] transition-colors">Leads</Link>
        <span>/</span>
        <span className="text-[#8B8B96]">{lead.business_name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Left column ── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Business Info */}
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-[22px] font-bold text-[#F1F1F3] tracking-tight">{lead.business_name}</h1>
                <p className="text-sm text-[#8B8B96] mt-0.5">{lead.category} · {lead.city}</p>
              </div>
              <div className="flex items-center gap-2">
                {lead.qualification_score && (
                  <span className={`inline-flex items-center gap-1 h-6 px-2.5 rounded text-xs font-medium ${scoreColors[lead.qualification_score]}`}>
                    {scoreIcons[lead.qualification_score]} {lead.qualification_score}
                  </span>
                )}
                <span className={`inline-flex items-center h-6 px-2.5 rounded text-xs font-medium ${statusColors[lead.status] ?? "bg-gray-500/10 text-gray-400"}`}>
                  {lead.status.replace("_", " ")}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <p className="text-xs text-[#55555F] mb-0.5">Phone</p>
                <p className="font-mono text-[13px] text-[#F1F1F3]">{lead.phone}</p>
              </div>
              {lead.website_url && (
                <div>
                  <p className="text-xs text-[#55555F] mb-0.5">Website</p>
                  <a href={lead.website_url} target="_blank" rel="noopener noreferrer"
                    className="text-sm text-[#4F6EF7] hover:underline truncate block max-w-xs">
                    {lead.website_url}
                  </a>
                </div>
              )}
              {lead.address && (
                <div className="col-span-2">
                  <p className="text-xs text-[#55555F] mb-0.5">Address</p>
                  <p className="text-sm text-[#8B8B96]">{lead.address}</p>
                </div>
              )}
              {lead.call_attempts > 0 && (
                <div>
                  <p className="text-xs text-[#55555F] mb-0.5">Call Attempts</p>
                  <p className="font-mono text-[13px] text-[#F1F1F3]">{lead.call_attempts}</p>
                </div>
              )}
            </div>
          </div>

          {/* Website Analysis */}
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Website Analysis</h2>
              <button
                onClick={handleAnalyze}
                disabled={analyzing}
                className="h-7 px-3 text-xs font-medium bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#8B8B96] hover:text-[#F1F1F3] rounded-lg transition-colors disabled:opacity-40"
              >
                {analyzing ? "Analyzing..." : "Re-analyze"}
              </button>
            </div>
            {!wa ? (
              <p className="text-sm text-[#55555F]">Not analyzed yet. Click Re-analyze to run.</p>
            ) : !wa.has_website ? (
              <div className="flex items-center gap-3">
                <span className="text-3xl">❌</span>
                <div>
                  <p className="text-sm font-semibold text-red-400">No website found</p>
                  <p className="text-xs text-[#8B8B96] mt-0.5">This business is invisible online — strongest sales hook.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <ScoreGauge score={wa.score} />
                {wa.flags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {wa.flags.map((f) => <FlagChip key={f} flag={f} />)}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-3 text-xs">
                  {wa.load_time_ms && (
                    <div className="bg-[#1A1A1D] rounded-lg p-3">
                      <p className="text-[#55555F]">Load Time</p>
                      <p className="font-mono text-[#F1F1F3] mt-0.5">{(wa.load_time_ms / 1000).toFixed(1)}s</p>
                    </div>
                  )}
                  <div className="bg-[#1A1A1D] rounded-lg p-3">
                    <p className="text-[#55555F]">Mobile</p>
                    <p className={`font-mono mt-0.5 ${wa.is_mobile_friendly ? "text-green-400" : "text-red-400"}`}>
                      {wa.is_mobile_friendly ? "Yes" : "No"}
                    </p>
                  </div>
                  <div className="bg-[#1A1A1D] rounded-lg p-3">
                    <p className="text-[#55555F]">HTTPS</p>
                    <p className={`font-mono mt-0.5 ${wa.has_ssl ? "text-green-400" : "text-red-400"}`}>
                      {wa.has_ssl ? "Yes" : "No"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Call History */}
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl">
            <div className="px-5 py-4 border-b border-[#2A2A2E]">
              <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Call History</h2>
            </div>
            {calls.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#55555F]">No calls yet.</div>
            ) : (
              <div className="divide-y divide-[#2A2A2E]/50">
                {calls.map((call) => (
                  <div key={call.id} className="flex items-center justify-between px-5 py-3 hover:bg-[#1A1A1D] transition-colors">
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="text-sm text-[#F1F1F3]">
                          {call.started_at ? new Date(call.started_at).toLocaleString("en-IN") : "—"}
                        </p>
                        <p className="text-xs text-[#55555F]">
                          {call.duration_sec ? `${call.duration_sec}s` : "—"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {call.score && (
                        <span className={`h-5 px-2 rounded text-xs font-medium ${scoreColors[call.score] ?? ""}`}>
                          {scoreIcons[call.score]} {call.score}
                        </span>
                      )}
                      <Link
                        href={`/calls/${call.id}`}
                        className="h-7 px-3 text-xs font-medium bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#8B8B96] hover:text-[#F1F1F3] rounded-lg transition-colors"
                      >
                        View Transcript
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Right column ── */}
        <div className="space-y-5">
          {/* Actions */}
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5 space-y-3">
            <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Actions</h2>
            <button
              onClick={handleCall}
              disabled={calling || lead.status === "calling"}
              className="w-full h-9 bg-[#4F6EF7] hover:bg-[#3D5CE6] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {calling ? "Queuing call..." : lead.status === "calling" ? "⏳ Call in progress" : "📞 Call Now"}
            </button>

            <select
              className="w-full h-9 px-3 bg-[#1A1A1D] border border-[#2A2A2E] text-sm text-[#F1F1F3] rounded-lg outline-none focus:border-[#4F6EF7]"
              value={lead.status}
              onChange={async (e) => {
                await leadsApi.patch(id, { status: e.target.value });
                setLead((l) => l ? { ...l, status: e.target.value as any } : l);
              }}
            >
              {["pending","qualified","not_interested","booked","failed"].map((s) => (
                <option key={s} value={s}>{s.replace("_", " ")}</option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5 space-y-3">
            <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Notes</h2>
            <textarea
              className="w-full min-h-[100px] p-3 bg-[#1A1A1D] border border-[#2A2A2E] focus:border-[#4F6EF7] text-sm text-[#F1F1F3] placeholder:text-[#55555F] rounded-lg outline-none resize-y transition-colors"
              placeholder="Add notes about this lead..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={handleNotesSave}
            />
            <p className="text-xs text-[#55555F]">Auto-saved on blur</p>
          </div>

          {/* Lead Meta */}
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5 space-y-3">
            <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Info</h2>
            {[
              { label: "Campaign", value: lead.campaign_id.slice(0, 8) + "…" },
              { label: "Created", value: new Date(lead.created_at).toLocaleDateString("en-IN") },
              { label: "Last Called", value: lead.last_called_at ? new Date(lead.last_called_at).toLocaleDateString("en-IN") : "Never" },
              { label: "Attempts", value: String(lead.call_attempts) },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-xs text-[#55555F]">{label}</span>
                <span className="text-xs font-mono text-[#8B8B96]">{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
