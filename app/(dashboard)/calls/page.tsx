"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { callsApi } from "@/lib/api";
import { C, STATUS_CFG, SCORE_CFG, SHADOW } from "@/lib/design";

type Call = {
  id: string;
  lead_id: string;
  business_name: string;
  phone: string;
  status: string;
  started_at: string | null;
  duration_sec: number | null;
  score: string | null;
  transcript_summary: string | null;
};

function Badge({ bg, bd, fg, children }: { bg: string; bd: string; fg: string; children: React.ReactNode }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "4px",
      height: "22px", padding: "0 8px",
      background: bg, border: `1px solid ${bd}`, color: fg,
      borderRadius: "5px", fontSize: "11px", fontWeight: 600,
    }}>
      {children}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const c = STATUS_CFG[status] ?? { bg: C.surface3, bd: C.border, fg: C.text2 };
  return <Badge bg={c.bg} bd={c.bd} fg={c.fg}>{status.replace("_", " ")}</Badge>;
}

function ScoreBadge({ score }: { score: string | null }) {
  if (!score) return <span style={{ color: C.text3, fontSize: "13px" }}>—</span>;
  const c = SCORE_CFG[score];
  if (!c) return null;
  return <Badge bg={c.bg} bd={c.bd} fg={c.fg}>{c.icon} {score}</Badge>;
}

const STATUS_FILTER_OPTIONS = ["all", "completed", "failed", "no_answer", "voicemail", "busy", "in_progress"];

export default function CallsPage() {
  const [calls, setCalls]     = useState<Call[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState("all");
  const [search, setSearch]   = useState("");

  useEffect(() => {
    callsApi.list().then((r: { calls: Call[] }) => { setCalls(r.calls); setLoading(false); });
  }, []);

  const filtered = calls.filter((c) => {
    const matchStatus = filter === "all" || c.status === filter;
    const q = search.toLowerCase();
    const matchSearch = !q || c.business_name?.toLowerCase().includes(q) || c.phone?.includes(q);
    return matchStatus && matchSearch;
  });

  const totalDuration = calls.reduce((sum, c) => sum + (c.duration_sec ?? 0), 0);
  const completedCount = calls.filter((c) => c.status === "completed").length;
  const hotLeads = calls.filter((c) => c.score === "hot").length;

  return (
    <div className="animate-fadeIn" style={{ padding: "32px 40px", maxWidth: "1200px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: "26px", fontWeight: 700, color: C.text, letterSpacing: "-0.025em", lineHeight: 1.2 }}>Calls</h1>
        <p style={{ fontSize: "13px", color: C.text3, marginTop: "6px" }}>{calls.length} calls total</p>
      </div>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px" }}>
        {[
          { label: "Total Calls",    val: calls.length,     color: C.blue  },
          { label: "Completed",      val: completedCount,   color: C.green },
          { label: "Hot Leads Found",val: hotLeads,         color: C.amber },
        ].map(({ label, val, color }) => (
          <div key={label} style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "18px 22px", boxShadow: SHADOW }}>
            <p style={{ fontSize: "10.5px", fontWeight: 600, color: C.text3, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "8px" }}>{label}</p>
            <p style={{ fontSize: "26px", fontWeight: 700, color, letterSpacing: "-0.03em", lineHeight: 1 }}>{val}</p>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "14px 18px", display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", boxShadow: SHADOW }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search business or phone..."
          style={{
            flex: 1,
            minWidth: "200px",
            height: "34px",
            padding: "0 12px",
            background: C.surface3,
            border: `1px solid ${C.border2}`,
            borderRadius: "7px",
            color: C.text,
            fontSize: "13px",
          }}
        />
        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
          {STATUS_FILTER_OPTIONS.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              style={{
                height: "32px",
                padding: "0 12px",
                borderRadius: "7px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                transition: "background 0.1s, color 0.1s",
                background: filter === s ? C.blue : C.surface3,
                color: filter === s ? "white" : C.text2,
                border: filter === s ? "none" : `1px solid ${C.border2}`,
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: "12px", overflow: "hidden", boxShadow: SHADOW }}>
        {loading ? (
          <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            {Array(8).fill(0).map((_, i) => <div key={i} className="skeleton" style={{ height: "44px", borderRadius: "6px" }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "80px 40px", textAlign: "center", color: C.text3, fontSize: "14px" }}>
            {search || filter !== "all" ? "No calls match your filters." : "No calls recorded yet."}
          </div>
        ) : (
          <table className="vl-table">
            <thead>
              <tr>
                {["Business", "Phone", "Duration", "Status", "Score", "Date", ""].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((call) => (
                <tr key={call.id}>
                  <td>
                    <Link
                      href={`/leads/${call.lead_id}`}
                      style={{ color: C.text, fontWeight: 600, textDecoration: "none", fontSize: "13px" }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = C.blue; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = C.text; }}
                    >
                      {call.business_name || "—"}
                    </Link>
                  </td>
                  <td style={{ fontFamily: "monospace", fontSize: "12px", color: C.text2 }}>{call.phone || "—"}</td>
                  <td style={{ fontFamily: "monospace", fontSize: "12px", color: call.duration_sec ? C.text : C.text3 }}>
                    {call.duration_sec ? `${call.duration_sec}s` : "—"}
                  </td>
                  <td><StatusBadge status={call.status} /></td>
                  <td><ScoreBadge score={call.score} /></td>
                  <td style={{ fontSize: "12px", color: C.text3 }}>
                    {call.started_at ? new Date(call.started_at).toLocaleDateString("en-IN") : "—"}
                  </td>
                  <td>
                    <Link
                      href={`/calls/${call.id}`}
                      style={{
                        display: "inline-flex", alignItems: "center",
                        height: "26px", padding: "0 10px",
                        fontSize: "11px", fontWeight: 600,
                        background: C.surface3, border: `1px solid ${C.border2}`,
                        color: C.text2, borderRadius: "6px", textDecoration: "none",
                        transition: "color 0.1s, background 0.1s",
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = C.text; e.currentTarget.style.background = C.surface4; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = C.text2; e.currentTarget.style.background = C.surface3; }}
                    >
                      Transcript
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
