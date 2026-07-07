"use client";

import { useEffect, useState } from "react";
import { campaignsApi, leadsApi } from "@/lib/api";
import Link from "next/link";
import { Campaign, Lead } from "@/types";

// ─── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: "green" | "red" | "amber" | "blue";
}) {
  const accentClass = {
    green: "text-green-400",
    red: "text-red-400",
    amber: "text-amber-400",
    blue: "text-[#4F6EF7]",
  }[accent || "blue"];

  return (
    <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5">
      <p className="text-xs font-medium text-[#8B8B96] uppercase tracking-wider mb-2">
        {label}
      </p>
      <p className={`text-3xl font-bold font-mono ${accentClass}`}>{value}</p>
      {sub && <p className="text-xs text-[#55555F] mt-1">{sub}</p>}
    </div>
  );
}

// ─── Score Badge ─────────────────────────────────────────────────────────────
function ScoreBadge({ score }: { score: string | null }) {
  if (!score) return <span className="text-[#55555F] text-xs">—</span>;
  const styles = {
    hot: "bg-red-500/15 text-red-400",
    warm: "bg-amber-500/15 text-amber-400",
    cold: "bg-gray-500/15 text-gray-400",
  }[score] ?? "bg-gray-500/15 text-gray-400";
  const icons = { hot: "🔥", warm: "🌤", cold: "🧊" }[score] ?? "";
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${styles}`}>
      {icons} {score}
    </span>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-green-500/10 text-green-400",
    paused: "bg-amber-500/10 text-amber-400",
    completed: "bg-gray-500/10 text-gray-400",
    draft: "bg-blue-500/10 text-blue-400",
  };
  return (
    <span className={`inline-flex items-center gap-1 h-5 px-2 rounded text-xs font-medium ${map[status] ?? "bg-gray-500/10 text-gray-400"}`}>
      {status === "active" && (
        <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
      )}
      {status}
    </span>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      campaignsApi.list(),
      leadsApi.list({ page: 1 }),
    ]).then(([camp, leads]) => {
      setCampaigns(camp.campaigns);
      setRecentLeads(leads.leads.slice(0, 10));
      setLoading(false);
    });
  }, []);

  const activeCampaign = campaigns.find((c) => c.status === "active");
  const totalCalls = campaigns.reduce((s, c) => s + c.called_count, 0);
  const totalConnected = campaigns.reduce((s, c) => s + c.connected_count, 0);
  const totalQualified = campaigns.reduce((s, c) => s + c.qualified_count, 0);
  const totalBooked = campaigns.reduce((s, c) => s + c.booked_count, 0);
  const connectRate = totalCalls > 0 ? Math.round((totalConnected / totalCalls) * 100) : 0;

  const handlePause = async () => {
    if (!activeCampaign) return;
    await campaignsApi.patch(activeCampaign.id, { status: "paused" });
    setCampaigns((prev) =>
      prev.map((c) => (c.id === activeCampaign.id ? { ...c, status: "paused" } : c))
    );
  };

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-4 gap-4">
          {Array(4).fill(0).map((_, i) => (
            <div key={i} className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5 space-y-3 animate-pulse">
              <div className="h-3 bg-[#1A1A1D] rounded w-24" />
              <div className="h-8 bg-[#1A1A1D] rounded w-16" />
              <div className="h-3 bg-[#1A1A1D] rounded w-32" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1280px]">
      {/* Active Campaign Banner */}
      {activeCampaign && (
        <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/20 rounded-xl px-5 py-3">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-sm text-amber-300 font-medium">
              <span className="font-bold">{activeCampaign.name}</span> is running —{" "}
              {activeCampaign.called_count} called · {activeCampaign.connected_count} connected ·{" "}
              {activeCampaign.booked_count} booked
            </span>
          </div>
          <button
            onClick={handlePause}
            className="h-7 px-3 text-xs font-medium bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] rounded-lg transition-colors"
          >
            Pause
          </button>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Calls" value={totalCalls.toLocaleString()} sub="All time" />
        <StatCard
          label="Connect Rate"
          value={`${connectRate}%`}
          sub={`${totalConnected} connected`}
          accent="green"
        />
        <StatCard
          label="Qualified Leads"
          value={totalQualified}
          sub="Hot + Warm"
          accent="amber"
        />
        <StatCard
          label="Meetings Booked"
          value={totalBooked}
          sub="All campaigns"
          accent="blue"
        />
      </div>

      {/* Conversion Funnel */}
      <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5">
        <h2 className="text-[17px] font-semibold text-[#F1F1F3] mb-4">Conversion Funnel</h2>
        <div className="flex items-end gap-1 h-24">
          {[
            { label: "Called", count: totalCalls, color: "bg-[#4F6EF7]" },
            { label: "Connected", count: totalConnected, color: "bg-green-500" },
            { label: "Qualified", count: totalQualified, color: "bg-amber-400" },
            { label: "Booked", count: totalBooked, color: "bg-red-400" },
          ].map((step, i) => {
            const pct = totalCalls > 0 ? (step.count / totalCalls) : 1;
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-2">
                <span className="text-xs font-mono text-[#8B8B96]">{step.count}</span>
                <div
                  className={`w-full rounded-t ${step.color} opacity-80`}
                  style={{ height: `${Math.max(pct * 80, 4)}px` }}
                />
                <span className="text-[10px] text-[#55555F] text-center">{step.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Leads */}
      <div className="bg-[#111113] border border-[#2A2A2E] rounded-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2A2A2E]">
          <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Recent Leads</h2>
          <Link href="/leads" className="text-xs text-[#4F6EF7] hover:underline">
            View all
          </Link>
        </div>
        {recentLeads.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-[#8B8B96] text-sm mb-3">No leads yet.</p>
            <Link
              href="/campaigns/new"
              className="inline-flex h-8 px-4 items-center text-sm font-medium bg-[#4F6EF7] text-white rounded-lg"
            >
              Create your first campaign
            </Link>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2A2A2E]">
                {["Business", "Phone", "Status", "Score", "Category"].map((h) => (
                  <th key={h} className="px-5 pb-3 pt-3 text-left text-xs font-medium text-[#8B8B96] uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recentLeads.map((lead) => (
                <tr
                  key={lead.id}
                  className="border-b border-[#2A2A2E]/50 hover:bg-[#222226] cursor-pointer transition-colors duration-100"
                >
                  <td className="px-5 py-3 font-medium text-[#F1F1F3]">{lead.business_name}</td>
                  <td className="px-5 py-3 font-mono text-[13px] text-[#8B8B96]">{lead.phone}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={lead.status} />
                  </td>
                  <td className="px-5 py-3">
                    <ScoreBadge score={lead.qualification_score} />
                  </td>
                  <td className="px-5 py-3 text-[#8B8B96]">{lead.category || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
