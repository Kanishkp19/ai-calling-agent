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
    hot:  "bg-[#DD5B00]/10 text-[#793400] border-[#DD5B00]/20",
    warm: "bg-[#FF64C8]/10 text-[#FF64C8] border-[#FF64C8]/20",
    cold: "bg-[#62AEF0]/10 text-[#62AEF0] border-[#62AEF0]/20",
  };
  const scoreIcons: Record<string, string> = { hot: "🔥", warm: "🌤", cold: "🧊" };

  const statusColors: Record<string, string> = {
    completed:  "bg-white border-[#E6E6E6] text-[#615D59]",
    in_progress:"bg-[#0075DE]/10 text-[#0075DE] border-[#0075DE]/20",
    failed:     "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/20",
    no_answer:  "bg-[#F6F5F4] text-[#615D59] border-[#E6E6E6]",
    busy:       "bg-[#DD5B00]/10 text-[#DD5B00] border-[#DD5B00]/20",
  };

  if (loading) {
    return (
      <div className="p-8 max-w-[1200px] mx-auto space-y-5 animate-pulse">
        <div className="h-20 bg-white border border-[#E6E6E6] rounded-[12px]" />
        <div className="h-96 bg-white border border-[#E6E6E6] rounded-[12px]" />
      </div>
    );
  }

  if (!data) return <div className="p-8 text-center text-[#615D59]">Call log not found.</div>;

  const { call, turns, lead } = data;

  const formatDur = (s: number | null) => {
    if (!s) return "—";
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  };

  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#615D59]">
        <Link href="/calls" className="hover:text-[rgba(0,0,0,0.95)] transition-colors">Calls</Link>
        <span>/</span>
        {lead && <Link href={`/leads/${lead.id}`} className="hover:text-[rgba(0,0,0,0.95)] transition-colors">{lead.business_name}</Link>}
        <span>/</span>
        <span className="text-[rgba(0,0,0,0.95)] font-semibold">Transcript</span>
      </div>

      {/* Call Meta Bar */}
      <div className="bg-white border border-[#E6E6E6] rounded-[12px] p-6 flex flex-wrap items-center gap-x-8 gap-y-4 shadow-notion-1">
        <div>
          <p className="text-[10px] font-semibold text-[#615D59] uppercase tracking-wider mb-1">Business</p>
          <p className="text-sm font-semibold text-[rgba(0,0,0,0.95)]">{lead?.business_name ?? "—"}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-[#615D59] uppercase tracking-wider mb-1">Date</p>
          <p className="text-sm font-mono text-[rgba(0,0,0,0.95)] font-semibold">
            {call.started_at ? new Date(call.started_at).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short"
            }) : "—"}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-[#615D59] uppercase tracking-wider mb-1">Duration</p>
          <p className="text-sm font-mono text-[rgba(0,0,0,0.95)] font-semibold">{formatDur(call.duration_sec)}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-[#615D59] uppercase tracking-wider mb-1">Status</p>
          <span className={`inline-flex items-center h-6 px-2.5 rounded-[5px] border text-xs font-semibold ${statusColors[call.status] ?? "bg-white border-[#E6E6E6] text-[#615D59]"}`}>
            {call.status}
          </span>
        </div>
        {call.score && (
          <div>
            <p className="text-[10px] font-semibold text-[#615D59] uppercase tracking-wider mb-1">Score</p>
            <span className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-[5px] border text-xs font-semibold ${scoreColors[call.score]}`}>
              <span>{scoreIcons[call.score]}</span>
              {call.score}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Transcript Dialogue */}
        <div className="lg:col-span-2">
          <div className="bg-white border border-[#E6E6E6] rounded-[12px] overflow-hidden shadow-notion-1">
            <div className="px-6 py-5 border-b border-[#E6E6E6] bg-[#F6F5F4]/30">
              <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] font-sans">Interactive Dialogue Transcript</h2>
              <p className="text-xs text-[#615D59] mt-1">{turns?.length ?? 0} conversation turns</p>
            </div>
            <div className="p-6 space-y-4 max-h-[600px] overflow-y-auto bg-[#F6F5F4]/10">
              {!turns || turns.length === 0 ? (
                <p className="text-sm text-[#615D59] text-center py-10 italic">No dialogue audio turns captured.</p>
              ) : (
                turns.map((turn: any) => (
                  <div
                    key={turn.id}
                    className={`flex ${turn.role === "agent" ? "justify-start" : "justify-end"}`}
                  >
                    <div className={`max-w-[75%] rounded-[12px] px-4 py-3 border leading-relaxed ${
                      turn.role === "agent"
                        ? "bg-white border-[#E6E6E6] text-[rgba(0,0,0,0.95)] shadow-notion-1"
                        : "bg-[#0075DE]/10 border-[#0075DE]/20 text-[rgba(0,0,0,0.95)]"
                    }`}>
                      <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${turn.role === "agent" ? "text-[#0075DE]" : "text-[#005BAB]"}`}>
                        {turn.role === "agent" ? "🤖 AI Voice Agent" : "👤 Prospect"}
                      </p>
                      <p className="text-sm">{turn.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* AI Summary Sidebar */}
        <div className="space-y-6">
          {/* AI Summary Card */}
          {call.agent_notes && (
            <div className="bg-white border border-[#E6E6E6] rounded-[12px] p-6 shadow-notion-1">
              <div className="flex items-center mb-3">
                <span className="text-[10px] font-bold px-2.5 py-1 bg-[#D6B6F6]/20 text-[#391C57] border border-[#D6B6F6]/30 rounded-full uppercase tracking-wider">
                  AI Dialogue Summary
                </span>
              </div>
              <p className="text-sm text-[#615D59] leading-relaxed font-semibold">{call.agent_notes}</p>
            </div>
          )}

          {/* Quick Facts Card */}
          <div className="bg-white border border-[#E6E6E6] rounded-[12px] p-6 shadow-notion-1 space-y-4">
            <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] font-sans">Call Metadata</h2>
            <div className="space-y-3.5 pt-2 border-t border-[#E6E6E6]/60">
              {[
                { label: "Provider Call ID", value: call.provider_call_id?.slice(0, 16) + "..." || "—" },
                { label: "Dialogue Turns", value: String(turns?.length ?? 0) },
                { label: "Lead Phone Number", value: lead?.phone || "—" },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between items-center text-xs">
                  <span className="text-[#615D59] font-semibold">{label}</span>
                  <span className="font-mono text-[rgba(0,0,0,0.95)]">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Operations Card */}
          <div className="bg-white border border-[#E6E6E6] rounded-[12px] p-6 shadow-notion-1 space-y-3">
            {lead && (
              <Link
                href={`/leads/${lead.id}`}
                className="flex items-center justify-center w-full h-10 bg-[#0075DE] hover:bg-[#005BAB] text-white text-xs font-semibold rounded-full transition-all active:scale-[0.98] shadow-notion-1"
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
              className="flex items-center justify-center w-full h-10 bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] text-xs font-semibold rounded-[8px] transition-all active:scale-[0.98] cursor-pointer"
            >
              ↓ Export Transcript
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
