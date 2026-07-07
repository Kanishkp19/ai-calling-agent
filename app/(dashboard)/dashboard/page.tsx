"use client";

import { useEffect, useState } from "react";
import { campaignsApi, leadsApi } from "@/lib/api";
import Link from "next/link";
import { Campaign, Lead } from "@/types";

/* ── Design constants ─────────────────────────────────────────────────────── */
const C = {
  canvas:    "#111110",
  surface:   "#1C1C1B",
  surface2:  "#252524",
  surface3:  "#2F2F2D",
  surface4:  "#3A3A38",
  border:    "rgba(255,255,255,0.08)",
  border2:   "rgba(255,255,255,0.14)",
  blue:      "#2383E2",
  blueDim:   "rgba(35,131,226,0.15)",
  blueRing:  "rgba(35,131,226,0.3)",
  text:      "#EAEAE8",
  text2:     "#A0A09D",
  text3:     "#6A6A67",
  green:     "#4CAF72",
  greenDim:  "rgba(76,175,114,0.15)",
  greenRing: "rgba(76,175,114,0.25)",
  amber:     "#F59E0B",
  amberDim:  "rgba(245,158,11,0.15)",
  amberRing: "rgba(245,158,11,0.25)",
  red:       "#F87171",
  redDim:    "rgba(248,113,113,0.15)",
  redRing:   "rgba(248,113,113,0.25)",
  pink:      "#EC4899",
  pinkDim:   "rgba(236,72,153,0.15)",
  pinkRing:  "rgba(236,72,153,0.25)",
  teal:      "#2DD4BF",
  tealDim:   "rgba(45,212,191,0.15)",
  tealRing:  "rgba(45,212,191,0.25)",
  sky:       "#38BDF8",
  skyDim:    "rgba(56,189,248,0.15)",
  skyRing:   "rgba(56,189,248,0.25)",
  purple:    "#A78BFA",
  purpleDim: "rgba(167,139,250,0.15)",
  purpleRing:"rgba(167,139,250,0.25)",
} as const;

/* ── Badge configs ────────────────────────────────────────────────────────── */
const LEAD_STATUS_CFG: Record<string, { bg: string; bd: string; fg: string }> = {
  pending:        { bg: C.surface3,   bd: C.border,    fg: C.text2 },
  calling:        { bg: C.blueDim,    bd: C.blueRing,  fg: C.blue },
  connected:      { bg: C.tealDim,    bd: C.tealRing,  fg: C.teal },
  qualified:      { bg: C.pinkDim,    bd: C.pinkRing,  fg: C.pink },
  not_interested: { bg: C.redDim,     bd: C.redRing,   fg: C.red },
  booked:         { bg: C.greenDim,   bd: C.greenRing, fg: C.green },
  failed:         { bg: C.redDim,     bd: C.redRing,   fg: C.red },
  voicemail:      { bg: C.purpleDim,  bd: C.purpleRing,fg: C.purple },
  active:         { bg: C.greenDim,   bd: C.greenRing, fg: C.green },
};

const SCORE_CFG: Record<string, { bg: string; bd: string; fg: string; icon: string }> = {
  hot:  { bg: C.amberDim, bd: C.amberRing, fg: C.amber, icon: "🔥" },
  warm: { bg: C.pinkDim,  bd: C.pinkRing,  fg: C.pink,  icon: "🌤" },
  cold: { bg: C.skyDim,   bd: C.skyRing,   fg: C.sky,   icon: "🧊" },
};

/* ── Shared badge component ───────────────────────────────────────────────── */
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
  const c = LEAD_STATUS_CFG[status] ?? { bg: C.surface3, bd: C.border, fg: C.text2 };
  return (
    <Badge bg={c.bg} bd={c.bd} fg={c.fg}>
      {status === "active" && (
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.green, display: "inline-block", animation: "pulse-dot 2s ease-in-out infinite" }} />
      )}
      {status.replace("_", " ")}
    </Badge>
  );
}

function ScoreBadge({ score }: { score: string | null }) {
  if (!score) return <span style={{ color: C.text3, fontSize: "13px" }}>—</span>;
  const c = SCORE_CFG[score];
  if (!c) return null;
  return <Badge bg={c.bg} bd={c.bd} fg={c.fg}>{c.icon} {score}</Badge>;
}

/* ── Card wrapper ─────────────────────────────────────────────────────────── */
function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: C.surface2,
      border: `1px solid ${C.border}`,
      borderRadius: "10px",
      boxShadow: "0 1px 2px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.25)",
      ...style,
    }}>
      {children}
    </div>
  );
}

/* ── Stat card ────────────────────────────────────────────────────────────── */
function StatCard({ label, value, sub, color }: {
  label: string; value: string | number; sub?: string; color?: string;
}) {
  return (
    <Card style={{ padding: "20px 22px" }}>
      <p style={{ fontSize: "10.5px", fontWeight: 600, color: C.text3, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "10px" }}>
        {label}
      </p>
      <p style={{ fontSize: "28px", fontWeight: 700, color: color ?? C.blue, letterSpacing: "-0.03em", lineHeight: 1 }}>
        {value}
      </p>
      {sub && <p style={{ fontSize: "11.5px", color: C.text3, marginTop: "6px" }}>{sub}</p>}
    </Card>
  );
}

/* ── Skeleton ─────────────────────────────────────────────────────────────── */
function Skeleton({ h = 20, w = "100%" }: { h?: number; w?: string }) {
  return <div className="skeleton" style={{ height: h, width: w }} />;
}

/* ── Main dashboard ───────────────────────────────────────────────────────── */
export default function DashboardPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([campaignsApi.list(), leadsApi.list({ page: 1 })]).then(([camp, leads]) => {
      setCampaigns(camp.campaigns);
      setRecentLeads(leads.leads.slice(0, 10));
      setLoading(false);
    });
  }, []);

  const activeCampaign = campaigns.find((c) => c.status === "active");
  const totalCalls     = campaigns.reduce((s, c) => s + c.called_count, 0);
  const totalConnected = campaigns.reduce((s, c) => s + c.connected_count, 0);
  const totalQualified = campaigns.reduce((s, c) => s + c.qualified_count, 0);
  const totalBooked    = campaigns.reduce((s, c) => s + c.booked_count, 0);
  const connectRate    = totalCalls > 0 ? Math.round((totalConnected / totalCalls) * 100) : 0;

  const handlePause = async () => {
    if (!activeCampaign) return;
    await campaignsApi.patch(activeCampaign.id, { status: "paused" });
    setCampaigns((p) => p.map((c) => c.id === activeCampaign.id ? { ...c, status: "paused" } : c));
  };

  const funnel = [
    { label: "Called",    count: totalCalls,     color: "#38BDF8" },
    { label: "Connected", count: totalConnected,  color: "#2DD4BF" },
    { label: "Qualified", count: totalQualified,  color: "#F59E0B" },
    { label: "Booked",    count: totalBooked,     color: "#4CAF72" },
  ];

  const TABLE_HEADS = ["Business", "Phone", "Status", "Score", "Category"];

  return (
    <div className="animate-fadeIn" style={{ padding: "32px 40px", maxWidth: "1200px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "28px" }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: "26px", fontWeight: 700, color: C.text, letterSpacing: "-0.025em", lineHeight: 1.2 }}>
          Dashboard
        </h1>
        <p style={{ fontSize: "13px", color: C.text3, marginTop: "6px" }}>
          Outbound voice campaign overview
        </p>
      </div>

      {/* Active Campaign Banner */}
      {activeCampaign && (
        <div style={{
          background: C.surface2,
          border: `1px solid ${C.border2}`,
          borderRadius: "12px",
          padding: "20px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          position: "relative",
          overflow: "hidden",
          boxShadow: "0 1px 2px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.3)",
        }}>
          {/* gradient top accent */}
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "2px", background: "linear-gradient(90deg, #2383E2 0%, #38BDF8 100%)", borderRadius: "12px 12px 0 0" }} />
          <div style={{ paddingTop: "2px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.green, display: "inline-block", animation: "pulse-dot 2s ease-in-out infinite" }} />
              <span style={{ fontSize: "10.5px", fontWeight: 700, color: C.green, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Active Campaign
              </span>
            </div>
            <h2 style={{ fontSize: "17px", fontWeight: 700, color: C.text, letterSpacing: "-0.015em" }}>
              {activeCampaign.name}
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: "16px", marginTop: "6px" }}>
              {[
                { v: activeCampaign.called_count, l: "called" },
                { v: activeCampaign.connected_count, l: "connected" },
                { v: activeCampaign.booked_count, l: "booked" },
              ].map(({ v, l }) => (
                <span key={l} style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "12px" }}>
                  <span style={{ fontFamily: "monospace", fontWeight: 700, color: C.text }}>{v}</span>
                  <span style={{ color: C.text3 }}>{l}</span>
                </span>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
            <Link href={`/campaigns/${activeCampaign.id}`} className="btn-primary" style={{ textDecoration: "none", fontSize: "13px" }}>
              View Campaign
            </Link>
            <button onClick={handlePause} className="btn-ghost" style={{ fontSize: "13px" }}>
              Pause
            </button>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px" }}>
        {loading ? (
          <>
            <Card style={{ padding: "20px" }}><Skeleton h={12} w="60%" /><div style={{ marginTop: 10 }}><Skeleton h={28} w="40%" /></div><div style={{ marginTop: 8 }}><Skeleton h={10} w="70%" /></div></Card>
            <Card style={{ padding: "20px" }}><Skeleton h={12} w="60%" /><div style={{ marginTop: 10 }}><Skeleton h={28} w="40%" /></div></Card>
            <Card style={{ padding: "20px" }}><Skeleton h={12} w="60%" /><div style={{ marginTop: 10 }}><Skeleton h={28} w="40%" /></div></Card>
            <Card style={{ padding: "20px" }}><Skeleton h={12} w="60%" /><div style={{ marginTop: 10 }}><Skeleton h={28} w="40%" /></div></Card>
          </>
        ) : (
          <>
            <StatCard label="Total Calls"     value={totalCalls.toLocaleString()} sub="Outreach attempts" />
            <StatCard label="Connect Rate"    value={`${connectRate}%`}           sub={`${totalConnected} answered`} color={C.green} />
            <StatCard label="Qualified Leads" value={totalQualified}              sub="Hot + warm status"             color={C.amber} />
            <StatCard label="Meetings Booked" value={totalBooked}                 sub="Calendar bookings"             color={C.blue} />
          </>
        )}
      </div>

      {/* Conversion Funnel */}
      <Card style={{ padding: "24px 28px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "24px" }}>
          <h2 style={{ fontSize: "14px", fontWeight: 600, color: C.text, letterSpacing: "-0.01em" }}>Conversion Funnel</h2>
          <span style={{ fontSize: "11px", color: C.text3 }}>All campaigns combined</span>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: "12px", height: "120px" }}>
          {funnel.map((step, i) => {
            const pct = totalCalls > 0 ? step.count / totalCalls : (i === 0 ? 0.9 : 0);
            const barH = Math.max(pct * 88, i === 0 ? 30 : 4);
            return (
              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "12px", fontFamily: "monospace", fontWeight: 600, color: C.text2 }}>{step.count}</span>
                <div style={{ width: "100%", height: "80px", background: C.surface3, borderRadius: "5px", display: "flex", alignItems: "flex-end", overflow: "hidden" }}>
                  <div style={{ width: "100%", height: `${barH}px`, background: step.color, opacity: 0.85, transition: "height 0.5s ease", borderRadius: "3px" }} />
                </div>
                <span style={{ fontSize: "11px", color: C.text3, fontWeight: 500 }}>{step.label}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Recent Leads Table */}
      <Card style={{ overflow: "hidden" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: `1px solid ${C.border}` }}>
          <h2 style={{ fontSize: "14px", fontWeight: 600, color: C.text }}>Recent Leads</h2>
          <Link href="/leads" style={{ fontSize: "12px", fontWeight: 600, color: C.blue, textDecoration: "none" }}>
            View all →
          </Link>
        </div>

        {loading ? (
          <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}>
            {Array(5).fill(0).map((_, i) => <Skeleton key={i} h={36} />)}
          </div>
        ) : recentLeads.length === 0 ? (
          <div style={{ padding: "60px 20px", textAlign: "center" }}>
            <p style={{ fontSize: "14px", color: C.text3, marginBottom: "16px" }}>No leads yet.</p>
            <Link href="/campaigns/new" className="btn-primary" style={{ textDecoration: "none" }}>Start a campaign</Link>
          </div>
        ) : (
          <table className="vl-table">
            <thead>
              <tr>
                {TABLE_HEADS.map((h) => <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {recentLeads.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <Link href={`/leads/${lead.id}`} style={{ color: C.text, fontWeight: 600, textDecoration: "none", fontSize: "13px" }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = C.blue; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = C.text; }}
                    >
                      {lead.business_name}
                    </Link>
                  </td>
                  <td style={{ fontFamily: "monospace", fontSize: "12px", color: C.text2 }}>{lead.phone}</td>
                  <td><StatusBadge status={lead.status} /></td>
                  <td><ScoreBadge score={lead.qualification_score} /></td>
                  <td style={{ fontSize: "12px", color: C.text3 }}>{lead.category || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
