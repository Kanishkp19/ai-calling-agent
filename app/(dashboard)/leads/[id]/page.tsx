"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { leadsApi } from "@/lib/api";
import { Lead } from "@/types";

// ─── Score Gauge ──────────────────────────────────────────────────────────────
function ScoreGauge({ score, type = "website" }: { score: number; type?: "website" | "icp" }) {
  const color =
    score >= 70 ? "var(--green)" :
    score >= 40 ? "var(--amber)" :
    "var(--red)";
  const trackColor = "var(--surface-3)";
  const r = 28;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const label =
    type === "icp"
      ? score >= 70 ? "Strong ICP Fit" : score >= 40 ? "Moderate ICP Fit" : "Low ICP Fit"
      : score >= 70 ? "Optimal" : score >= 40 ? "Needs improvement" : "Poor performance";

  return (
    <div className="flex items-center gap-5">
      <svg width="72" height="72" viewBox="0 0 72 72">
        <circle cx="36" cy="36" r={r} fill="none" stroke={trackColor} strokeWidth="6" />
        <circle
          cx="36" cy="36" r={r} fill="none"
          stroke={color} strokeWidth="6"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          transform="rotate(-90 36 36)"
        />
        <text x="36" y="41" textAnchor="middle" fontSize="13" fontWeight="700" fontFamily="monospace" fill={color}>
          {score}
        </text>
      </svg>
      <div>
        <p className="text-[20px] font-bold font-mono" style={{ color }}>{score}/100</p>
        <p className="text-[12px] mt-0.5" style={{ color: "var(--ink-3)" }}>{label}</p>
      </div>
    </div>
  );
}

// ─── Info Row ─────────────────────────────────────────────────────────────────
function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.07em] mb-0.5" style={{ color: "var(--ink-3)" }}>
        {label}
      </p>
      <p className="text-[13px] font-medium" style={{ color: "var(--ink-1)" }}>{value}</p>
    </div>
  );
}

// ─── Section Card ─────────────────────────────────────────────────────────────
function SectionCard({ title, children, action }: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div
      className="rounded-[12px] overflow-hidden shadow-dk-1"
      style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
    >
      <div
        className="flex items-center justify-between px-6 py-4"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <h2 className="text-[14px] font-semibold tracking-tight" style={{ color: "var(--ink-1)" }}>
          {title}
        </h2>
        {action}
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

// ─── Status / Score Badges (inline) ──────────────────────────────────────────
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
      className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-[5px] text-[11px] font-semibold"
      style={{ background: c.bg, border: `1px solid ${c.bd}`, color: c.fg }}
    >
      {status.replace("_", " ")}
    </span>
  );
}

function ScoreBadge({ score }: { score: string | null }) {
  if (!score) return null;
  const cfg: Record<string, { bg: string; bd: string; fg: string; icon: string }> = {
    hot:  { bg: "var(--amber-bg)",  bd: "var(--amber-bd)",  fg: "var(--amber)", icon: "🔥" },
    warm: { bg: "var(--pink-bg)",   bd: "var(--pink-bd)",   fg: "#EC4899",      icon: "🌤" },
    cold: { bg: "var(--sky-bg)",    bd: "var(--sky-bd)",    fg: "var(--sky)",   icon: "🧊" },
  };
  const c = cfg[score];
  if (!c) return null;
  return (
    <span
      className="inline-flex items-center gap-1 h-6 px-2.5 rounded-[5px] text-[11px] font-semibold"
      style={{ background: c.bg, border: `1px solid ${c.bd}`, color: c.fg }}
    >
      {c.icon} {score}
    </span>
  );
}

// ─── Dark mini-button ─────────────────────────────────────────────────────────
function DkBtn({ onClick, disabled, children, primary }: {
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="h-8 px-4 text-[12px] font-semibold rounded-[7px] transition-all disabled:opacity-40 hover:opacity-80 active:scale-[0.97] cursor-pointer"
      style={
        primary
          ? { background: "var(--primary)", color: "white" }
          : { background: "var(--surface-3)", border: "1px solid var(--border-strong)", color: "var(--ink-2)" }
      }
    >
      {children}
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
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

  if (loading) {
    return (
      <div className="p-8 max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {Array(3).fill(0).map((_, i) => (
            <div key={i} className="skeleton h-44 w-full rounded-[12px]" />
          ))}
        </div>
        <div className="space-y-5">
          {Array(3).fill(0).map((_, i) => (
            <div key={i} className="skeleton h-36 w-full rounded-[12px]" />
          ))}
        </div>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="p-8 text-center" style={{ color: "var(--ink-3)" }}>
        Lead profile not found.
      </div>
    );
  }

  const wa = lead.website_analysis;
  const isICP = wa && ('lead_score' in wa || 'current_conversion_point' in wa);

  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-6 animate-fadeIn">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[12px]" style={{ color: "var(--ink-3)" }}>
        <Link href="/leads" className="hover:text-[var(--ink-1)] transition-colors">Leads</Link>
        <span>/</span>
        <span style={{ color: "var(--ink-1)" }} className="font-semibold">{lead.business_name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left column: main info ─────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Business Info */}
          <div
            className="rounded-[12px] p-6 shadow-dk-1"
            style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
          >
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <h1
                  className="text-[24px] font-bold tracking-tight leading-tight"
                  style={{ color: "var(--ink-1)", letterSpacing: "-0.02em" }}
                >
                  {lead.business_name}
                </h1>
                <p className="text-[13px] mt-1" style={{ color: "var(--ink-3)" }}>
                  {[lead.category, lead.city].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <ScoreBadge score={lead.qualification_score} />
                <StatusBadge status={lead.status} />
              </div>
            </div>

            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5 pt-5"
              style={{ borderTop: "1px solid var(--border)" }}
            >
              <InfoRow label="Phone" value={lead.phone} />
              {lead.website_url && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.07em] mb-0.5" style={{ color: "var(--ink-3)" }}>Website</p>
                  <a
                    href={lead.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] font-medium hover:underline truncate block max-w-xs"
                    style={{ color: "var(--primary)" }}
                  >
                    {lead.website_url.replace(/^https?:\/\/(www\.)?/, "")}
                  </a>
                </div>
              )}
              {lead.address && (
                <div className="sm:col-span-2">
                  <InfoRow label="Address" value={lead.address} />
                </div>
              )}
            </div>
          </div>

          {/* Website / ICP Analysis */}
          <SectionCard
            title={isICP ? "ICP Analysis" : "Website Analysis"}
            action={
              <DkBtn onClick={handleAnalyze} disabled={analyzing}>
                {analyzing ? "Analyzing..." : "Re-analyze"}
              </DkBtn>
            }
          >
            {!wa ? (
              <p className="text-[13px] italic" style={{ color: "var(--ink-3)" }}>
                Not analyzed yet. Trigger re-analyze to check online presence.
              </p>
            ) : isICP ? (
              <div className="space-y-6">
                <div className="flex items-start gap-6 flex-wrap">
                  <ScoreGauge score={(wa as any).lead_score} type="icp" />
                  <div
                    className="flex-1 rounded-[8px] p-4 text-[12px] leading-relaxed min-w-[200px]"
                    style={{ background: "var(--surface-3)", border: "1px solid var(--border)" }}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-[0.07em] mb-1.5" style={{ color: "var(--ink-3)" }}>
                      Score Reasoning
                    </p>
                    <p style={{ color: "var(--ink-1)" }}>{(wa as any).score_reasoning}</p>
                  </div>
                </div>

                <div
                  className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4"
                  style={{ borderTop: "1px solid var(--border)" }}
                >
                  {/* Decision Maker */}
                  <div
                    className="rounded-[8px] p-4 space-y-2"
                    style={{ background: "var(--surface-3)", border: "1px solid var(--border)" }}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-[0.07em]" style={{ color: "var(--ink-3)" }}>
                      Decision Maker
                    </p>
                    <p className="text-[14px] font-semibold" style={{ color: "var(--ink-1)" }}>
                      {(wa as any).decision_maker_name || "Not identified"}
                    </p>
                    {(wa as any).decision_maker_email && (
                      <p className="text-[12px]" style={{ color: "var(--ink-2)" }}>
                        📧 {(wa as any).decision_maker_email}
                      </p>
                    )}
                    {(wa as any).decision_maker_linkedin && (
                      <a
                        href={(wa as any).decision_maker_linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[12px] font-medium block hover:underline"
                        style={{ color: "var(--primary)" }}
                      >
                        🔗 LinkedIn Profile
                      </a>
                    )}
                  </div>

                  {/* Traffic */}
                  <div
                    className="rounded-[8px] p-4 space-y-2"
                    style={{ background: "var(--surface-3)", border: "1px solid var(--border)" }}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-[0.07em]" style={{ color: "var(--ink-3)" }}>
                      Traffic & Engagement
                    </p>
                    <p className="text-[13px]" style={{ color: "var(--ink-1)" }}>
                      Platform: <strong>{(wa as any).traffic_indicators?.platform || "Instagram"}</strong>
                    </p>
                    {(wa as any).traffic_indicators?.follower_count != null && (
                      <p className="text-[13px]" style={{ color: "var(--ink-1)" }}>
                        Followers: <strong>{Number((wa as any).traffic_indicators?.follower_count).toLocaleString("en-IN")}</strong>
                      </p>
                    )}
                    {(wa as any).traffic_indicators?.drop_frequency_or_activity_signal && (
                      <p className="text-[11px]" style={{ color: "var(--ink-3)" }}>
                        {(wa as any).traffic_indicators?.drop_frequency_or_activity_signal}
                      </p>
                    )}
                  </div>
                </div>

                {((wa as any).friction_evidence || []).length > 0 && (
                  <div className="pt-4 space-y-2" style={{ borderTop: "1px solid var(--border)" }}>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.07em]" style={{ color: "var(--ink-3)" }}>
                      Friction Evidence & Manual Bottlenecks
                    </p>
                    <ul className="space-y-1.5 list-disc pl-4 text-[12px] leading-relaxed" style={{ color: "var(--ink-2)" }}>
                      {((wa as any).friction_evidence || []).map((e: string, i: number) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : !(wa as any).has_website ? (
              <div
                className="flex items-center gap-4 rounded-[10px] p-5"
                style={{ background: "var(--red-bg)", border: "1px solid var(--red-bd)" }}
              >
                <span className="text-2xl">⚠️</span>
                <div>
                  <p className="text-[13px] font-semibold" style={{ color: "var(--red)" }}>No website found</p>
                  <p className="text-[12px] mt-1 leading-relaxed" style={{ color: "var(--ink-3)" }}>
                    Business has no web presence — strong pitch hook for a website proposal.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <ScoreGauge score={(wa as any).score} />
                {(wa as any).flags?.length > 0 && (
                  <div
                    className="flex flex-wrap gap-2 pt-4"
                    style={{ borderTop: "1px solid var(--border)" }}
                  >
                    {(wa as any).flags.map((f: string) => (
                      <span
                        key={f}
                        className="inline-flex items-center h-6 px-3 rounded-[5px] text-[11px] font-semibold"
                        style={{ background: "var(--red-bg)", border: "1px solid var(--red-bd)", color: "var(--red)" }}
                      >
                        {f.replace("_", " ")}
                      </span>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "Load Time", value: (wa as any).load_time_ms ? `${((wa as any).load_time_ms / 1000).toFixed(2)}s` : null },
                    { label: "Mobile", value: (wa as any).is_mobile_friendly !== undefined ? ((wa as any).is_mobile_friendly ? "✓ Yes" : "✗ No") : null },
                    { label: "SSL", value: (wa as any).has_ssl !== undefined ? ((wa as any).has_ssl ? "✓ Secure" : "✗ Insecure") : null },
                  ].filter(x => x.value).map(({ label, value }) => (
                    <div
                      key={label}
                      className="rounded-[8px] p-4"
                      style={{ background: "var(--surface-3)", border: "1px solid var(--border)" }}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-[0.07em] mb-1" style={{ color: "var(--ink-3)" }}>{label}</p>
                      <p className="font-mono text-[14px] font-bold" style={{ color: "var(--ink-1)" }}>{value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </SectionCard>

          {/* Call History */}
          <SectionCard title="Call History Log">
            {calls.length === 0 ? (
              <p className="text-[13px] text-center py-6" style={{ color: "var(--ink-3)" }}>
                No calls recorded for this lead.
              </p>
            ) : (
              <div className="space-y-0 -m-6">
                {calls.map((call, i) => (
                  <div
                    key={call.id}
                    className="flex items-center justify-between px-6 py-4 transition-colors hover:bg-[rgba(255,255,255,0.02)]"
                    style={{ borderTop: i > 0 ? "1px solid var(--border)" : "none" }}
                  >
                    <div>
                      <p className="text-[13px] font-semibold" style={{ color: "var(--ink-1)" }}>
                        {call.started_at ? new Date(call.started_at).toLocaleString("en-IN") : "—"}
                      </p>
                      <p className="text-[11px] font-mono mt-0.5" style={{ color: "var(--ink-3)" }}>
                        {call.duration_sec ? `${call.duration_sec}s` : "—"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {call.score && (
                        <span
                          className="inline-flex items-center gap-1 h-[22px] px-2 rounded-[5px] text-[11px] font-semibold"
                          style={{
                            background: call.score === "hot" ? "var(--amber-bg)" : call.score === "warm" ? "var(--pink-bg)" : "var(--sky-bg)",
                            border: `1px solid ${call.score === "hot" ? "var(--amber-bd)" : call.score === "warm" ? "var(--pink-bd)" : "var(--sky-bd)"}`,
                            color: call.score === "hot" ? "var(--amber)" : call.score === "warm" ? "#EC4899" : "var(--sky)",
                          }}
                        >
                          {call.score === "hot" ? "🔥" : call.score === "warm" ? "🌤" : "🧊"} {call.score}
                        </span>
                      )}
                      <Link
                        href={`/calls/${call.id}`}
                        className="h-7 px-3 inline-flex items-center text-[11px] font-semibold rounded-[6px] transition-all hover:opacity-80"
                        style={{ background: "var(--surface-3)", border: "1px solid var(--border-strong)", color: "var(--ink-2)" }}
                      >
                        Transcript
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        {/* ── Right column: sidebar ──────────────────────────────────────── */}
        <div className="space-y-5">

          {/* Actions */}
          <div
            className="rounded-[12px] p-5 shadow-dk-1 space-y-4"
            style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
          >
            <h2 className="text-[14px] font-semibold" style={{ color: "var(--ink-1)" }}>Actions</h2>
            <button
              onClick={handleCall}
              disabled={calling || lead.status === "calling"}
              className="w-full h-10 text-[13px] font-semibold rounded-full transition-all active:scale-[0.98] disabled:opacity-40"
              style={{ background: "var(--primary)", color: "white", boxShadow: "0 2px 10px rgba(35,131,226,0.3)" }}
            >
              {calling ? "Queuing call..." : lead.status === "calling" ? "⏳ Calling..." : "📞 Call Lead Now"}
            </button>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-[0.07em]" style={{ color: "var(--ink-3)" }}>
                Status Override
              </label>
              <select
                className="w-full h-9 px-3 text-[13px] rounded-[7px] outline-none transition-all cursor-pointer"
                style={{
                  background: "var(--surface-3)",
                  border: "1px solid var(--border-strong)",
                  color: "var(--ink-1)",
                }}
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
          </div>

          {/* Notes */}
          <div
            className="rounded-[12px] p-5 shadow-dk-1 space-y-3"
            style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
          >
            <h2 className="text-[14px] font-semibold" style={{ color: "var(--ink-1)" }}>Execution Notes</h2>
            <textarea
              className="w-full min-h-[130px] p-3 text-[13px] rounded-[8px] outline-none resize-y leading-relaxed transition-all"
              style={{
                background: "var(--surface-3)",
                border: "1px solid var(--border-strong)",
                color: "var(--ink-1)",
              }}
              placeholder="Feedback, follow-up times, call notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={handleNotesSave}
            />
            <div className="flex justify-between text-[11px]" style={{ color: "var(--ink-3)" }}>
              <span>Auto-saved on blur</span>
              <span className="font-mono">{notes.length} chars</span>
            </div>
          </div>

          {/* Metadata */}
          <div
            className="rounded-[12px] p-5 shadow-dk-1 space-y-3"
            style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
          >
            <h2 className="text-[14px] font-semibold" style={{ color: "var(--ink-1)" }}>Metadata</h2>
            <div className="space-y-3" style={{ borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
              {[
                { label: "Campaign ID",     value: lead.campaign_id.slice(0, 8) + "..." },
                { label: "Created",         value: new Date(lead.created_at).toLocaleDateString("en-IN") },
                { label: "Last Called",     value: lead.last_called_at ? new Date(lead.last_called_at).toLocaleDateString("en-IN") : "Never" },
                { label: "Call Attempts",   value: String(lead.call_attempts) },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-[12px]" style={{ color: "var(--ink-3)" }}>{label}</span>
                  <span className="font-mono text-[12px] font-medium" style={{ color: "var(--ink-1)" }}>{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
