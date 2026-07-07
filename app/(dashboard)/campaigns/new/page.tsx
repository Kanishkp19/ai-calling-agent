"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { campaignsApi } from "@/lib/api";

type Step = {
  num: number;
  title: string;
};

const STEPS: Step[] = [
  { num: 1, title: "Target Audience" },
  { num: 2, title: "Scraper Strategy" },
  { num: 3, title: "AI Persona Config" },
];

export default function NewCampaignPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Form Fields
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("cafe");
  const [city, setCity] = useState("Mumbai");
  const [maxLeads, setMaxLeads] = useState(100);
  const [filterNoWebsite, setFilterNoWebsite] = useState(true);
  const [agentName, setAgentName] = useState("Anya");
  const [agentPersona, setAgentPersona] = useState(
    "A friendly sales agent calling small businesses to schedule a free website audit."
  );

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const payload = {
        name: name.trim() || `${industry.toUpperCase()} leads in ${city}`,
        industry,
        city,
        max_leads: maxLeads,
        filter_no_website: filterNoWebsite,
        agent_name: agentName,
        agent_persona: agentPersona,
      };
      await campaignsApi.create(payload);
      router.push("/campaigns");
    } catch (err) {
      alert("Failed to create campaign. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full h-10 px-3 text-[13px] rounded-[6px] outline-none transition-all";
  const inputStyle = { background: "var(--surface-3)", border: "1px solid var(--border-strong)", color: "var(--ink-1)" } as React.CSSProperties;
  const labelCls = "block text-[10px] font-semibold uppercase tracking-[0.07em] mb-1.5";

  return (
    <div className="p-8 max-w-[640px] mx-auto space-y-7 animate-fadeIn">
      {/* Header */}
      <div>
        <h1
          className="text-[30px] font-bold tracking-tight leading-none"
          style={{ color: "var(--ink-1)", letterSpacing: "-0.025em" }}
        >
          New Campaign
        </h1>
        <p className="mt-1.5 text-[13px]" style={{ color: "var(--ink-3)" }}>Scrape online listings and initiate outbound calls</p>
      </div>

      {/* Stepper Progress */}
      <div
        className="flex items-center justify-between pb-3"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        {STEPS.map((s) => {
          const isDone = step > s.num;
          const isCurrent = step === s.num;
          return (
            <div key={s.num} className="flex items-center gap-2">
              <span
                className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold"
                style={{
                  background: isDone ? "var(--green)" : isCurrent ? "var(--primary)" : "var(--surface-3)",
                  color: isDone || isCurrent ? "white" : "var(--ink-3)",
                  border: isDone || isCurrent ? "none" : "1px solid var(--border-strong)",
                }}
              >
                {isDone ? "✓" : s.num}
              </span>
              <span
                className="text-[12px] font-semibold"
                style={{ color: isCurrent ? "var(--ink-1)" : "var(--ink-3)" }}
              >
                {s.title}
              </span>
            </div>
          );
        })}
      </div>

      {/* Step Form Box */}
      <div
        className="rounded-[12px] p-7 shadow-dk-1 space-y-6"
        style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
      >
        {step === 1 && (
          <div className="space-y-5">
            <h2 className="text-[16px] font-semibold tracking-tight" style={{ color: "var(--ink-1)" }}>Campaign Information</h2>
            <div className="space-y-1.5">
              <label className={labelCls} style={{ color: "var(--ink-3)" }}>{"Campaign Name"}</label>
              <input
                className={inputCls}
                style={inputStyle}
                placeholder="e.g. Mumbai Cafe Outreach"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls} style={{ color: "var(--ink-3)" }}>Target Industry</label>
                <select className={inputCls} style={inputStyle} value={industry} onChange={(e) => setIndustry(e.target.value)}>
                  <option value="cafe">Cafe / Restaurants</option>
                  <option value="salon">Salons & Spas</option>
                  <option value="gym">Fitness Centers / Gyms</option>
                  <option value="dentist">Dentist Clinics</option>
                  <option value="boutique">Apparel Boutiques</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className={labelCls} style={{ color: "var(--ink-3)" }}>Target City</label>
                <input
                  className={inputCls}
                  style={inputStyle}
                  placeholder="e.g. Delhi"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="text-[16px] font-semibold tracking-tight" style={{ color: "var(--ink-1)" }}>Scraper Constraints</h2>
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] mb-1 font-semibold" style={{ color: "var(--ink-3)" }}>
                <span>Maximum Scrape Count</span>
                <span className="font-mono" style={{ color: "var(--ink-1)" }}>{maxLeads} leads</span>
              </div>
              <input type="range" min="10" max="500" step="10" className="w-full cursor-pointer"
                value={maxLeads} onChange={(e) => setMaxLeads(Number(e.target.value))} />
            </div>
            <div
              className="flex items-center justify-between p-4 rounded-[8px] mt-4"
              style={{ background: "var(--surface-3)", border: "1px solid var(--border-strong)" }}
            >
              <div>
                <p className="text-[13px] font-semibold" style={{ color: "var(--ink-1)" }}>Filter out leads with websites</p>
                <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: "var(--ink-3)" }}>
                  Only fetch businesses that lack a webpage.
                </p>
              </div>
              <input type="checkbox" className="w-4 h-4 cursor-pointer"
                checked={filterNoWebsite} onChange={(e) => setFilterNoWebsite(e.target.checked)} />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-[16px] font-semibold tracking-tight" style={{ color: "var(--ink-1)" }}>AI Voice Agent Configuration</h2>
            <div className="space-y-1.5">
              <label className={labelCls} style={{ color: "var(--ink-3)" }}>Agent Voice Persona Name</label>
              <input className={inputCls} style={inputStyle} placeholder="Anya" value={agentName} onChange={(e) => setAgentName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls} style={{ color: "var(--ink-3)" }}>Persona Script & System Prompt</label>
              <textarea
                rows={4}
                className="w-full p-4 text-[13px] rounded-[8px] outline-none resize-none transition-all leading-relaxed"
                style={{ background: "var(--surface-3)", border: "1px solid var(--border-strong)", color: "var(--ink-1)" }}
                value={agentPersona}
                onChange={(e) => setAgentPersona(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Form Action Controls */}
        <div
          className="flex justify-between items-center pt-4"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => s - 1)}
            className="h-9 px-4 text-[12px] font-semibold rounded-[8px] disabled:opacity-30 disabled:cursor-not-allowed transition-all hover:opacity-80"
            style={{ background: "var(--surface-3)", border: "1px solid var(--border-strong)", color: "var(--ink-2)" }}
          >
            Back
          </button>
          {step < 3 ? (
            <button
              type="button"
              disabled={step === 1 && !city}
              onClick={() => setStep((s) => s + 1)}
              className="h-9 px-5 text-[13px] font-semibold rounded-full transition-all disabled:opacity-40 hover:opacity-90"
              style={{ background: "var(--primary)", color: "white" }}
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              disabled={loading}
              onClick={handleSubmit}
              className="h-9 px-6 text-[13px] font-semibold rounded-full transition-all disabled:opacity-40 hover:opacity-90"
              style={{ background: "var(--primary)", color: "white", boxShadow: "0 2px 8px rgba(35,131,226,0.3)" }}
            >
              {loading ? "Launching..." : "Launch Campaign"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
