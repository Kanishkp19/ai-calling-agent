"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function getToken() {
  const { createClientComponentClient } = await import("@supabase/auth-helpers-nextjs");
  const supabase = createClientComponentClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export default function CallDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const token = await getToken();
      const res = await fetch(`${BASE}/api/calls/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setData(await res.json());
      setLoading(false);
    })();
  }, [id]);

  const scoreColors: Record<string, string> = {
    hot:  "bg-red-500/15 text-red-400",
    warm: "bg-amber-500/15 text-amber-400",
    cold: "bg-gray-500/15 text-gray-400",
  };
  const scoreIcons: Record<string, string> = { hot: "🔥", warm: "🌤", cold: "🧊" };

  const statusColors: Record<string, string> = {
    completed:  "bg-green-500/10 text-green-400",
    in_progress:"bg-blue-500/10 text-blue-400",
    failed:     "bg-red-500/10 text-red-400",
    no_answer:  "bg-gray-500/10 text-gray-400",
    busy:       "bg-orange-500/10 text-orange-400",
  };

  if (loading) {
    return (
      <div className="p-6 max-w-[1280px] space-y-4 animate-pulse">
        <div className="h-16 bg-[#111113] border border-[#2A2A2E] rounded-xl" />
        <div className="h-96 bg-[#111113] border border-[#2A2A2E] rounded-xl" />
      </div>
    );
  }

  if (!data) return <div className="p-6 text-[#8B8B96]">Call not found.</div>;

  const { call, turns, lead } = data;

  const formatDur = (s: number | null) => {
    if (!s) return "—";
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  };

  return (
    <div className="p-6 max-w-[1280px]">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#55555F] mb-5">
        <Link href="/calls" className="hover:text-[#8B8B96]">Calls</Link>
        <span>/</span>
        {lead && <Link href={`/leads/${lead.id}`} className="hover:text-[#8B8B96]">{lead.business_name}</Link>}
        <span>/</span>
        <span className="text-[#8B8B96]">Transcript</span>
      </div>

      {/* Call Meta Bar */}
      <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5 flex flex-wrap items-center gap-6 mb-5">
        <div>
          <p className="text-xs text-[#55555F] mb-0.5">Business</p>
          <p className="text-sm font-semibold text-[#F1F1F3]">{lead?.business_name ?? "—"}</p>
        </div>
        <div>
          <p className="text-xs text-[#55555F] mb-0.5">Date</p>
          <p className="text-sm font-mono text-[#F1F1F3]">
            {call.started_at ? new Date(call.started_at).toLocaleString("en-IN") : "—"}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#55555F] mb-0.5">Duration</p>
          <p className="text-sm font-mono text-[#F1F1F3]">{formatDur(call.duration_sec)}</p>
        </div>
        <div>
          <p className="text-xs text-[#55555F] mb-0.5">Status</p>
          <span className={`inline-flex items-center h-5 px-2 rounded text-xs font-medium ${statusColors[call.status] ?? "bg-gray-500/10 text-gray-400"}`}>
            {call.status}
          </span>
        </div>
        {call.score && (
          <div>
            <p className="text-xs text-[#55555F] mb-0.5">Score</p>
            <span className={`inline-flex items-center gap-1 h-5 px-2 rounded text-xs font-medium ${scoreColors[call.score]}`}>
              {scoreIcons[call.score]} {call.score}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Transcript */}
        <div className="lg:col-span-2">
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl">
            <div className="px-5 py-4 border-b border-[#2A2A2E]">
              <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Transcript</h2>
              <p className="text-xs text-[#55555F] mt-0.5">{turns?.length ?? 0} turns</p>
            </div>
            <div className="p-5 space-y-3 max-h-[600px] overflow-y-auto">
              {!turns || turns.length === 0 ? (
                <p className="text-sm text-[#55555F] text-center py-8">No transcript available.</p>
              ) : (
                turns.map((turn: any) => (
                  <div
                    key={turn.id}
                    className={`flex ${turn.role === "agent" ? "justify-start" : "justify-end"}`}
                  >
                    <div className={`max-w-[80%] rounded-xl px-4 py-2.5 ${
                      turn.role === "agent"
                        ? "bg-[#1A1A1D] border border-[#2A2A2E] text-[#F1F1F3]"
                        : "bg-[#4F6EF7]/15 border border-[#4F6EF7]/20 text-[#C7D3FF]"
                    }`}>
                      <p className={`text-[10px] font-medium mb-1 ${turn.role === "agent" ? "text-[#4F6EF7]" : "text-[#8B9EFF]"}`}>
                        {turn.role === "agent" ? "🤖 Agent" : "👤 Prospect"}
                      </p>
                      <p className="text-sm leading-relaxed">{turn.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: AI Summary + Actions */}
        <div className="space-y-5">
          {/* AI Summary */}
          {call.agent_notes && (
            <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[10px] font-medium px-2 py-0.5 bg-purple-500/10 text-purple-400 rounded">AI SUMMARY</span>
              </div>
              <p className="text-sm text-[#8B8B96] leading-relaxed">{call.agent_notes}</p>
            </div>
          )}

          {/* Quick facts */}
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5 space-y-3">
            <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Call Info</h2>
            {[
              { label: "Provider Call ID", value: call.provider_call_id?.slice(0, 20) + "…" || "—" },
              { label: "Turns", value: String(turns?.length ?? 0) },
              { label: "Lead phone", value: lead?.phone || "—" },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between">
                <span className="text-xs text-[#55555F]">{label}</span>
                <span className="text-xs font-mono text-[#8B8B96]">{value}</span>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5 space-y-3">
            {lead && (
              <Link
                href={`/leads/${lead.id}`}
                className="flex items-center justify-center w-full h-9 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] text-sm font-medium rounded-lg transition-colors"
              >
                View Lead Profile
              </Link>
            )}
            <button
              onClick={() => {
                const text = turns?.map((t: any) => `${t.role === "agent" ? "Agent" : "Prospect"}: ${t.text}`).join("\n") ?? "";
                const blob = new Blob([text], { type: "text/plain" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `call-transcript-${id.slice(0, 8)}.txt`;
                a.click();
              }}
              className="flex items-center justify-center w-full h-9 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#8B8B96] hover:text-[#F1F1F3] text-sm font-medium rounded-lg transition-colors"
            >
              ↓ Export Transcript
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
