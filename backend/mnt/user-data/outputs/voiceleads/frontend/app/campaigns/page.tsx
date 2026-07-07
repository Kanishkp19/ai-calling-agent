"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { campaignsApi } from "@/lib/api";
import { Campaign } from "@/types";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-green-500/10 text-green-400",
    paused: "bg-amber-500/10 text-amber-400",
    completed: "bg-gray-500/10 text-gray-400",
    draft: "bg-blue-500/10 text-blue-400",
  };
  return (
    <span className={`inline-flex items-center gap-1 h-5 px-2 rounded text-xs font-medium ${map[status] ?? "bg-gray-500/10 text-gray-400"}`}>
      {status === "active" && <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />}
      {status}
    </span>
  );
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="w-full h-1.5 bg-[#2A2A2E] rounded-full overflow-hidden">
      <div className="h-full bg-[#4F6EF7] rounded-full transition-all" style={{ width: `${pct}%` }} />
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
  const connectRate = campaign.called_count > 0
    ? Math.round((campaign.connected_count / campaign.called_count) * 100)
    : 0;
  const qualRate = campaign.connected_count > 0
    ? Math.round((campaign.qualified_count / campaign.connected_count) * 100)
    : 0;

  return (
    <div className="bg-[#111113] hover:bg-[#1A1A1D] border border-[#2A2A2E] hover:border-[#3D3D44] rounded-xl p-5 transition-all duration-150 group">
      <div className="flex items-start justify-between mb-3">
        <div>
          <Link href={`/campaigns/${campaign.id}`}>
            <h3 className="text-[17px] font-semibold text-[#F1F1F3] hover:text-[#4F6EF7] transition-colors">
              {campaign.name}
            </h3>
          </Link>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-[#8B8B96] bg-[#1A1A1D] border border-[#2A2A2E] px-2 py-0.5 rounded">
              {campaign.industry}
            </span>
            <span className="text-xs text-[#8B8B96]">{campaign.city}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={campaign.status} />
          <div className="relative">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-[#222226] text-[#8B8B96] hover:text-[#F1F1F3] transition-colors text-lg"
            >
              ⋯
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-8 z-10 w-36 bg-[#1A1A1D] border border-[#2A2A2E] rounded-xl shadow-xl overflow-hidden">
                {["clone", "delete"].map((action) => (
                  <button
                    key={action}
                    onClick={() => {
                      setMenuOpen(false);
                      action === "clone" ? onClone() : onDelete();
                    }}
                    className={`w-full px-4 py-2 text-left text-sm transition-colors ${
                      action === "delete"
                        ? "text-red-400 hover:bg-red-500/10"
                        : "text-[#F1F1F3] hover:bg-[#222226]"
                    }`}
                  >
                    {action.charAt(0).toUpperCase() + action.slice(1)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mb-3">
        <div className="flex justify-between text-xs text-[#8B8B96] mb-1">
          <span>{campaign.called_count} called</span>
          <span>{campaign.total_leads} total</span>
        </div>
        <ProgressBar value={campaign.called_count} max={campaign.total_leads} />
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-[#8B8B96]">
          <span>Connect <span className="text-[#F1F1F3] font-mono">{connectRate}%</span></span>
          <span>Qualify <span className="text-[#F1F1F3] font-mono">{qualRate}%</span></span>
          <span>Booked <span className="text-[#F1F1F3] font-mono">{campaign.booked_count}</span></span>
        </div>
        {campaign.status !== "completed" && (
          <button
            onClick={onToggle}
            className={`h-7 px-3 text-xs font-medium rounded-lg border transition-colors ${
              campaign.status === "active"
                ? "bg-amber-500/10 border-amber-500/20 text-amber-400 hover:bg-amber-500/20"
                : "bg-green-500/10 border-green-500/20 text-green-400 hover:bg-green-500/20"
            }`}
          >
            {campaign.status === "active" ? "Pause" : "Start"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    campaignsApi.list().then((r) => {
      setCampaigns(r.campaigns);
      setLoading(false);
    });
  }, []);

  const toggle = async (c: Campaign) => {
    const next = c.status === "active" ? "paused" : "active";
    await campaignsApi.patch(c.id, { status: next });
    setCampaigns((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: next } : x)));
  };

  const clone = async (c: Campaign) => {
    const r = await campaignsApi.clone(c.id);
    setCampaigns((prev) => [r.campaign, ...prev]);
  };

  const remove = async (c: Campaign) => {
    if (!confirm(`Delete "${c.name}"?`)) return;
    await campaignsApi.delete(c.id);
    setCampaigns((prev) => prev.filter((x) => x.id !== c.id));
  };

  return (
    <div className="p-6 max-w-[1280px]">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[28px] font-bold text-[#F1F1F3] tracking-tight">Campaigns</h1>
          <p className="text-sm text-[#8B8B96] mt-0.5">{campaigns.length} total</p>
        </div>
        <Link
          href="/campaigns/new"
          className="inline-flex items-center gap-2 h-9 px-4 bg-[#4F6EF7] hover:bg-[#3D5CE6] text-white text-sm font-medium rounded-lg transition-colors"
        >
          + New Campaign
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array(4).fill(0).map((_, i) => (
            <div key={i} className="bg-[#111113] border border-[#2A2A2E] rounded-xl p-5 h-40 animate-pulse" />
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-[#8B8B96] text-sm mb-4">No campaigns yet. Create one to start generating leads.</p>
          <Link
            href="/campaigns/new"
            className="inline-flex h-9 px-4 items-center text-sm font-medium bg-[#4F6EF7] text-white rounded-lg"
          >
            Create Campaign
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((c) => (
            <CampaignCard
              key={c.id}
              campaign={c}
              onToggle={() => toggle(c)}
              onClone={() => clone(c)}
              onDelete={() => remove(c)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
