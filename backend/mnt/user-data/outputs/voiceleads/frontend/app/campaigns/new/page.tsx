"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { campaignsApi, leadsApi } from "@/lib/api";

const INDUSTRIES = ["cafe", "gym", "salon", "restaurant", "retail", "clinic", "school", "hotel", "other"];

type Step = 1 | 2 | 3;
type ImportMode = "csv" | "extract";

export default function NewCampaignPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractedCount, setExtractedCount] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Form state
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("cafe");
  const [city, setCity] = useState("");
  const [importMode, setImportMode] = useState<ImportMode>("extract");
  const [extractQuery, setExtractQuery] = useState("");
  const [extractLimit, setExtractLimit] = useState(50);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [callStart, setCallStart] = useState("09:00");
  const [callEnd, setCallEnd] = useState("18:00");
  const [maxCalls, setMaxCalls] = useState(50);
  const [startNow, setStartNow] = useState(false);
  const [createdCampaignId, setCreatedCampaignId] = useState<string | null>(null);

  const canNext1 = name.trim().length >= 3 && city.trim().length >= 2;
  const canNext2 = importMode === "extract" ? extractQuery.trim().length > 0 : !!csvFile;

  const handleStep2Complete = async () => {
    // First create the campaign so we have an ID for lead import
    if (!createdCampaignId) {
      setSaving(true);
      const r = await campaignsApi.create({
        name,
        industry,
        city,
        persona_id: "default", // will be replaced in step 3 — set to actual default persona
        call_hours_start: callStart,
        call_hours_end: callEnd,
        max_calls_per_day: maxCalls,
      });
      setCreatedCampaignId(r.campaign.id);
      setSaving(false);
    }
    setStep(3);
  };

  const handleExtract = async () => {
    if (!createdCampaignId || !extractQuery) return;
    setExtracting(true);
    await leadsApi.extract({
      query: extractQuery || industry,
      city,
      campaign_id: createdCampaignId,
      limit: extractLimit,
    });
    setExtractedCount(extractLimit);
    setExtracting(false);
  };

  const handleImportCsv = async () => {
    if (!createdCampaignId || !csvFile) return;
    setSaving(true);
    await leadsApi.importCsv(createdCampaignId, csvFile);
    setSaving(false);
  };

  const handleLaunch = async () => {
    if (!createdCampaignId) return;
    setSaving(true);

    // Import leads if CSV mode and not imported yet
    if (importMode === "csv" && csvFile) {
      await leadsApi.importCsv(createdCampaignId, csvFile);
    }

    // Start immediately if toggled
    if (startNow) {
      await campaignsApi.patch(createdCampaignId, { status: "active" });
    }

    router.push(`/campaigns/${createdCampaignId}`);
  };

  const inputCls = "w-full h-9 px-3 bg-[#111113] hover:bg-[#1A1A1D] focus:bg-[#1A1A1D] text-sm text-[#F1F1F3] placeholder:text-[#55555F] border border-[#2A2A2E] focus:border-[#4F6EF7] rounded-lg outline-none transition-colors";
  const labelCls = "block text-xs font-medium text-[#8B8B96] mb-1.5";
  const cardCls = "bg-[#111113] border border-[#2A2A2E] rounded-xl p-6";

  return (
    <div className="p-6 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-[28px] font-bold text-[#F1F1F3] tracking-tight">New Campaign</h1>
        {/* Step indicator */}
        <div className="flex items-center gap-2 mt-4">
          {([1, 2, 3] as Step[]).map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step === s ? "bg-[#4F6EF7] text-white" :
                step > s ? "bg-green-500/20 text-green-400" :
                "bg-[#1A1A1D] text-[#55555F]"
              }`}>
                {step > s ? "✓" : s}
              </div>
              <span className={`text-xs ${step === s ? "text-[#F1F1F3]" : "text-[#55555F]"}`}>
                {s === 1 ? "Basics" : s === 2 ? "Leads" : "Settings"}
              </span>
              {s < 3 && <div className="w-8 h-px bg-[#2A2A2E]" />}
            </div>
          ))}
        </div>
      </div>

      {/* ── Step 1: Basics ── */}
      {step === 1 && (
        <div className={cardCls + " space-y-4"}>
          <div>
            <label className={labelCls}>Campaign Name</label>
            <input className={inputCls} placeholder="e.g. Jaipur Cafes — June 2026" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Industry</label>
              <select className={inputCls} value={industry} onChange={(e) => setIndustry(e.target.value)}>
                {INDUSTRIES.map((i) => (
                  <option key={i} value={i}>{i.charAt(0).toUpperCase() + i.slice(1)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Target City</label>
              <input className={inputCls} placeholder="Jaipur" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
          <button
            disabled={!canNext1}
            onClick={() => setStep(2)}
            className="w-full h-9 bg-[#4F6EF7] hover:bg-[#3D5CE6] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
          >
            Next: Add Leads →
          </button>
        </div>
      )}

      {/* ── Step 2: Leads ── */}
      {step === 2 && (
        <div className={cardCls + " space-y-5"}>
          {/* Mode toggle */}
          <div className="flex rounded-lg overflow-hidden border border-[#2A2A2E]">
            {(["extract", "csv"] as ImportMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setImportMode(m)}
                className={`flex-1 h-9 text-sm font-medium transition-colors ${
                  importMode === m ? "bg-[#4F6EF7] text-white" : "bg-[#1A1A1D] text-[#8B8B96] hover:text-[#F1F1F3]"
                }`}
              >
                {m === "extract" ? "🔍 Auto-Extract" : "📄 Upload CSV"}
              </button>
            ))}
          </div>

          {importMode === "extract" ? (
            <div className="space-y-4">
              <p className="text-xs text-[#8B8B96]">
                We'll scrape Google Maps for <strong className="text-[#F1F1F3]">{industry}s in {city || "your city"}</strong> automatically — no API key needed.
              </p>
              <div>
                <label className={labelCls}>Search Query</label>
                <input
                  className={inputCls}
                  placeholder={`${industry}s in ${city || "city"}`}
                  value={extractQuery || `${industry}s in ${city}`}
                  onChange={(e) => setExtractQuery(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>How many leads? <span className="font-mono text-[#4F6EF7]">{extractLimit}</span></label>
                <input
                  type="range" min={10} max={200} step={10}
                  value={extractLimit}
                  onChange={(e) => setExtractLimit(Number(e.target.value))}
                  className="w-full accent-[#4F6EF7]"
                />
                <div className="flex justify-between text-xs text-[#55555F] mt-0.5">
                  <span>10</span><span>200</span>
                </div>
              </div>
              {extractedCount !== null && (
                <div className="flex items-center gap-2 text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-2">
                  ✓ Queued extraction of up to {extractedCount} leads. They'll appear in a few minutes.
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#8B8B96]">
                CSV columns: <span className="font-mono text-[#F1F1F3]">business_name, phone, city, category, website_url</span>
              </p>
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-[#2A2A2E] hover:border-[#4F6EF7] rounded-xl p-8 text-center cursor-pointer transition-colors"
              >
                {csvFile ? (
                  <p className="text-sm text-green-400">✓ {csvFile.name}</p>
                ) : (
                  <>
                    <p className="text-sm text-[#8B8B96]">Drop CSV here or click to browse</p>
                    <p className="text-xs text-[#55555F] mt-1">Max 10MB</p>
                  </>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="flex-1 h-9 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] text-sm font-medium rounded-lg transition-colors"
            >
              ← Back
            </button>
            <button
              disabled={!canNext2 || saving}
              onClick={handleStep2Complete}
              className="flex-1 h-9 bg-[#4F6EF7] hover:bg-[#3D5CE6] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {saving ? "Creating..." : "Next: Settings →"}
            </button>
          </div>
        </div>
      )}

      {/* ── Step 3: Settings ── */}
      {step === 3 && (
        <div className={cardCls + " space-y-5"}>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Call Hours Start</label>
              <input type="time" className={inputCls} value={callStart} onChange={(e) => setCallStart(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Call Hours End</label>
              <input type="time" className={inputCls} value={callEnd} onChange={(e) => setCallEnd(e.target.value)} />
            </div>
          </div>

          <div>
            <label className={labelCls}>Max Calls Per Day <span className="font-mono text-[#4F6EF7]">{maxCalls}</span></label>
            <input
              type="range" min={10} max={500} step={10}
              value={maxCalls}
              onChange={(e) => setMaxCalls(Number(e.target.value))}
              className="w-full accent-[#4F6EF7]"
            />
            <div className="flex justify-between text-xs text-[#55555F] mt-0.5">
              <span>10</span><span>500</span>
            </div>
          </div>

          {/* Trigger lead extraction now if in extract mode */}
          {importMode === "extract" && !extractedCount && createdCampaignId && (
            <button
              onClick={handleExtract}
              disabled={extracting}
              className="w-full h-9 bg-[#1A1A1D] hover:bg-[#222226] border border-[#4F6EF7]/40 text-[#4F6EF7] text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
            >
              {extracting ? "Extracting leads..." : "🔍 Extract Leads Now"}
            </button>
          )}

          <label className="flex items-center gap-3 cursor-pointer">
            <div
              onClick={() => setStartNow((s) => !s)}
              className={`w-10 h-5 rounded-full transition-colors ${startNow ? "bg-[#4F6EF7]" : "bg-[#2A2A2E]"} relative`}
            >
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${startNow ? "translate-x-5" : "translate-x-0.5"}`} />
            </div>
            <span className="text-sm text-[#F1F1F3]">Start calling immediately after launch</span>
          </label>

          <div className="flex gap-3">
            <button
              onClick={() => setStep(2)}
              className="flex-1 h-9 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] text-sm font-medium rounded-lg transition-colors"
            >
              ← Back
            </button>
            <button
              disabled={saving}
              onClick={handleLaunch}
              className="flex-1 h-9 bg-[#4F6EF7] hover:bg-[#3D5CE6] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {saving ? "Launching..." : startNow ? "🚀 Launch & Start Calling" : "✓ Save Campaign"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
