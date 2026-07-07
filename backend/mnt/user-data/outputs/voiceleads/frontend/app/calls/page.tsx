"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function getToken() {
  const { createClientComponentClient } = await import("@supabase/auth-helpers-nextjs");
  const supabase = createClientComponentClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

const STATUS_COLORS: Record<string, string> = {
  completed:   "bg-green-500/10 text-green-400",
  in_progress: "bg-blue-500/10 text-blue-400",
  failed:      "bg-red-500/10 text-red-400",
  no_answer:   "bg-gray-500/10 text-gray-400",
  busy:        "bg-orange-500/10 text-orange-400",
  initiated:   "bg-gray-500/10 text-gray-400",
  ringing:     "bg-cyan-500/10 text-cyan-400",
};

const SCORE_STYLES: Record<string, string> = {
  hot:  "bg-red-500/15 text-red-400",
  warm: "bg-amber-500/15 text-amber-400",
  cold: "bg-gray-500/15 text-gray-400",
};
const SCORE_ICONS: Record<string, string> = { hot: "🔥", warm: "🌤", cold: "🧊" };

export default function CallsPage() {
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      const token = await getToken();
      const q = new URLSearchParams({ page: String(page), limit: "50" });
      if (statusFilter) q.set("status", statusFilter);
      const res = await fetch(`${BASE}/api/calls?${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCalls(data.calls ?? []);
      }
      setLoading(false);
    })();
  }, [page, statusFilter]);

  const formatDur = (s: number | null) => {
    if (!s) return "—";
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  };

  return (
    <div className="p-6 max-w-[1280px]">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[28px] font-bold text-[#F1F1F3] tracking-tight">Calls</h1>
          <p className="text-sm text-[#8B8B96] mt-0.5">{calls.length} shown</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5">
        <select
          className="h-9 px-3 bg-[#111113] border border-[#2A2A2E] text-sm text-[#F1F1F3] rounded-lg outline-none focus:border-[#4F6EF7]"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
        >
          <option value="">All Statuses</option>
          {["completed","in_progress","failed","no_answer","busy"].map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
        {statusFilter && (
          <button
            onClick={() => setStatusFilter("")}
            className="h-9 px-3 text-sm text-[#8B8B96] hover:text-[#F1F1F3]"
          >
            Clear
          </button>
        )}
      </div>

      <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array(8).fill(0).map((_, i) => (
              <div key={i} className="h-10 bg-[#1A1A1D] rounded animate-pulse" />
            ))}
          </div>
        ) : calls.length === 0 ? (
          <div className="p-12 text-center text-[#8B8B96] text-sm">No calls yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2A2A2E]">
                {["Date & Time", "Duration", "Status", "Score", "AI Notes", ""].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium text-[#8B8B96] uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {calls.map((call) => (
                <tr key={call.id} className="border-b border-[#2A2A2E]/50 hover:bg-[#1A1A1D] transition-colors">
                  <td className="px-5 py-3 font-mono text-[13px] text-[#F1F1F3]">
                    {call.started_at ? new Date(call.started_at).toLocaleString("en-IN") : "—"}
                  </td>
                  <td className="px-5 py-3 font-mono text-[13px] text-[#8B8B96]">
                    {formatDur(call.duration_sec)}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center h-5 px-2 rounded text-xs font-medium ${STATUS_COLORS[call.status] ?? "bg-gray-500/10 text-gray-400"}`}>
                      {call.status === "in_progress" && <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse mr-1" />}
                      {call.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {call.score ? (
                      <span className={`inline-flex items-center gap-1 h-5 px-2 rounded text-xs font-medium ${SCORE_STYLES[call.score]}`}>
                        {SCORE_ICONS[call.score]} {call.score}
                      </span>
                    ) : <span className="text-[#55555F] text-xs">—</span>}
                  </td>
                  <td className="px-5 py-3 text-xs text-[#8B8B96] max-w-xs truncate">
                    {call.agent_notes || "—"}
                  </td>
                  <td className="px-5 py-3">
                    <Link
                      href={`/calls/${call.id}`}
                      className="h-7 px-3 text-xs font-medium bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#8B8B96] hover:text-[#F1F1F3] rounded-lg transition-colors inline-flex items-center"
                    >
                      Transcript
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {calls.length > 0 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-[#2A2A2E]">
            <span className="text-xs text-[#55555F]">Page {page}</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}
                className="h-7 px-3 text-xs bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] rounded-lg disabled:opacity-30">
                ← Prev
              </button>
              <button disabled={calls.length < 50} onClick={() => setPage((p) => p + 1)}
                className="h-7 px-3 text-xs bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] rounded-lg disabled:opacity-30">
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
