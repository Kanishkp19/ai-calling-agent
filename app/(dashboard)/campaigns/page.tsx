"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { campaignsApi } from "@/lib/api";
import { Campaign } from "@/types";
import { C, STATUS_CFG, SHADOW } from "@/lib/design";

/* ── Sub-components ───────────────────────────────────────────────────────── */
function Badge({ bg, bd, fg, children }: { bg: string; bd: string; fg: string; children: React.ReactNode }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "5px",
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
  return (
    <Badge bg={c.bg} bd={c.bd} fg={c.fg}>
      {status === "active" && (
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.green, display: "inline-block", flexShrink: 0 }} />
      )}
      {status}
    </Badge>
  );
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div style={{ width: "100%", height: "3px", background: C.surface3, borderRadius: "2px", overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: C.blue, borderRadius: "2px", transition: "width 0.4s ease" }} />
    </div>
  );
}

function CampaignCard({ campaign, onToggle, onClone, onDelete }: {
  campaign: Campaign;
  onToggle: () => void;
  onClone: () => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const connectRate = campaign.called_count > 0 ? Math.round((campaign.connected_count / campaign.called_count) * 100) : 0;
  const qualRate    = campaign.connected_count > 0 ? Math.round((campaign.qualified_count / campaign.connected_count) * 100) : 0;
  const accentColor = campaign.status === "active" ? C.green : campaign.status === "paused" ? C.amber : C.blue;

  return (
    <div
      style={{
        background: C.surface2,
        border: `1px solid ${C.border}`,
        borderRadius: "12px",
        padding: "22px 24px",
        position: "relative",
        overflow: "hidden",
        boxShadow: SHADOW,
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        transition: "border-color 0.15s ease",
      }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.border2; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.border; }}
    >
      {/* Top accent bar */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "2px", background: accentColor, borderRadius: "12px 12px 0 0" }} />

      {/* Header row */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", paddingTop: "2px" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Link
            href={`/campaigns/${campaign.id}`}
            style={{ fontSize: "15px", fontWeight: 700, color: C.text, textDecoration: "none", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", letterSpacing: "-0.01em" }}
            onMouseEnter={(e) => { e.currentTarget.style.color = C.blue; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = C.text; }}
          >
            {campaign.name}
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px" }}>
            <span style={{ fontSize: "10px", fontWeight: 700, color: C.text3, background: C.surface3, border: `1px solid ${C.border}`, padding: "2px 7px", borderRadius: "4px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              {campaign.industry}
            </span>
            <span style={{ fontSize: "12px", color: C.text3 }}>{campaign.city}</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
          <StatusBadge status={campaign.status} />

          {/* Context menu */}
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              style={{ width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", background: "transparent", border: "none", borderRadius: "6px", cursor: "pointer", color: C.text3, fontSize: "16px", transition: "background 0.1s" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = C.surface3; e.currentTarget.style.color = C.text; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = C.text3; }}
            >
              ···
            </button>
            {menuOpen && (
              <div style={{ position: "absolute", right: 0, top: "32px", zIndex: 30, width: "150px", background: C.surface3, border: `1px solid ${C.border2}`, borderRadius: "9px", overflow: "hidden", boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}>
                <button
                  onClick={() => { setMenuOpen(false); onClone(); }}
                  style={{ width: "100%", padding: "10px 14px", textAlign: "left", fontSize: "12px", fontWeight: 600, color: C.text, background: "transparent", border: "none", cursor: "pointer", transition: "background 0.1s" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = C.surface4; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  Clone Campaign
                </button>
                <button
                  onClick={() => { setMenuOpen(false); onDelete(); }}
                  style={{ width: "100%", padding: "10px 14px", textAlign: "left", fontSize: "12px", fontWeight: 600, color: C.red, background: "transparent", border: "none", cursor: "pointer", transition: "background 0.1s" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = C.redDim; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progress */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11.5px", color: C.text3, marginBottom: "6px" }}>
          <span>{campaign.called_count} called</span>
          <span>{campaign.total_leads} total leads</span>
        </div>
        <ProgressBar value={campaign.called_count} max={campaign.total_leads} />
      </div>

      {/* Footer */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "12px", borderTop: `1px solid ${C.border}` }}>
        <div style={{ display: "flex", gap: "16px" }}>
          {[
            { label: "Connect", val: `${connectRate}%` },
            { label: "Qualify",  val: `${qualRate}%` },
            { label: "Booked",   val: `${campaign.booked_count}` },
          ].map(({ label, val }) => (
            <div key={label} style={{ fontSize: "12px" }}>
              <span style={{ color: C.text3 }}>{label} </span>
              <span style={{ fontFamily: "monospace", fontWeight: 700, color: C.text }}>{val}</span>
            </div>
          ))}
        </div>
        {campaign.status !== "completed" && (
          <button
            onClick={onToggle}
            style={{
              height: "27px", padding: "0 12px",
              fontSize: "11.5px", fontWeight: 600,
              border: "1px solid",
              borderRadius: "7px", cursor: "pointer",
              background: campaign.status === "active" ? C.amberDim : C.greenDim,
              borderColor: campaign.status === "active" ? C.amberRing : C.greenRing,
              color: campaign.status === "active" ? C.amber : C.green,
              transition: "opacity 0.1s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.75"; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
          >
            {campaign.status === "active" ? "Pause" : "Start"}
          </button>
        )}
      </div>
    </div>
  );
}

/* ── Main page ────────────────────────────────────────────────────────────── */
export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    campaignsApi.list().then((r) => { setCampaigns(r.campaigns); setLoading(false); });
  }, []);

  const toggle = async (c: Campaign) => {
    const next = c.status === "active" ? "paused" : "active";
    await campaignsApi.patch(c.id, { status: next });
    setCampaigns((p) => p.map((x) => x.id === c.id ? { ...x, status: next } : x));
  };
  const clone = async (c: Campaign) => {
    const r = await campaignsApi.clone(c.id);
    setCampaigns((p) => [r.campaign, ...p]);
  };
  const remove = async (c: Campaign) => {
    if (!confirm(`Delete "${c.name}"?`)) return;
    await campaignsApi.delete(c.id);
    setCampaigns((p) => p.filter((x) => x.id !== c.id));
  };

  return (
    <div className="animate-fadeIn" style={{ padding: "32px 40px", maxWidth: "1200px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div>
          <h1 style={{ fontSize: "26px", fontWeight: 700, color: C.text, letterSpacing: "-0.025em", lineHeight: 1.2 }}>Campaigns</h1>
          <p style={{ fontSize: "13px", color: C.text3, marginTop: "6px" }}>{campaigns.length} campaigns total</p>
        </div>
        <Link href="/campaigns/new" className="btn-primary" style={{ textDecoration: "none" }}>
          + New Campaign
        </Link>
      </div>

      {/* Grid */}
      {loading ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          {Array(4).fill(0).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: "200px", borderRadius: "12px" }} />
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <div style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: "12px", padding: "80px 40px", textAlign: "center" }}>
          <p style={{ fontSize: "14px", color: C.text3, marginBottom: "16px" }}>No campaigns yet.</p>
          <Link href="/campaigns/new" className="btn-primary" style={{ textDecoration: "none" }}>Create first campaign</Link>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          {campaigns.map((c) => (
            <CampaignCard key={c.id} campaign={c} onToggle={() => toggle(c)} onClone={() => clone(c)} onDelete={() => remove(c)} />
          ))}
        </div>
      )}
    </div>
  );
}
