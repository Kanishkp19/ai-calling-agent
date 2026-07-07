"use client";

import { useEffect, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function getToken() {
  const { createClientComponentClient } = await import("@supabase/auth-helpers-nextjs");
  const supabase = createClientComponentClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

const GOOGLE_VOICES = [
  { id: "en-IN-Wavenet-D", label: "Priya (Indian English, Female)" },
  { id: "en-IN-Wavenet-C", label: "Ananya (Indian English, Female)" },
  { id: "en-IN-Wavenet-B", label: "Arjun (Indian English, Male)" },
  { id: "en-US-Wavenet-F", label: "Sarah (US English, Female)" },
];

const ELEVENLABS_VOICES = [
  { id: "21m00Tcm4TlvDq8ikWAM", label: "Rachel (Female)" },
  { id: "AZnzlk1XvdvUeBnXmlld", label: "Domi (Female)" },
  { id: "ErXwobaYiN019PkySvjV", label: "Antoni (Male)" },
];

export default function SettingsPage() {
  const [persona, setPersona] = useState({
    name: "",
    voice_id: "en-IN-Wavenet-D",
    company_name: "",
    services: [] as string[],
    pricing_range: "",
    opening_line: "",
    pitch_points: [] as string[],
    objections: {} as Record<string, string>,
    is_default: true,
  });
  const [newService, setNewService] = useState("");
  const [newPitch, setNewPitch] = useState("");
  const [newObjKey, setNewObjKey] = useState("");
  const [newObjVal, setNewObjVal] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const token = await getToken();
      const res = await fetch(`${BASE}/api/settings/personas`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.personas?.length > 0) setPersona(data.personas[0]);
      }
      setLoading(false);
    })();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const token = await getToken();
    await fetch(`${BASE}/api/settings/personas`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(persona),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const labelCls = "block text-[11px] font-semibold text-[#615D59] uppercase tracking-wider mb-1.5";
  const inputCls = "w-full h-10 px-3 bg-white border border-[#E6E6E6] focus-ring-notion text-sm text-[rgba(0,0,0,0.95)] placeholder-[#A39E98] rounded-[4px] outline-none transition-all";
  const cardCls = "bg-white border border-[#E6E6E6] rounded-[12px] p-6 shadow-notion-1 space-y-5";

  if (loading) {
    return (
      <div className="p-8 max-w-2xl mx-auto space-y-5 animate-pulse">
        {Array(3).fill(0).map((_, i) => (
          <div key={i} className="h-40 bg-white border border-[#E6E6E6] rounded-[12px]" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-8 max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[32px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-1 leading-none font-sans">
            Agent Settings
          </h1>
          <p className="text-[14px] text-[#615D59]">Configure cold-calling voice agent personality</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="h-10 px-5 bg-[#0075DE] hover:bg-[#005BAB] disabled:opacity-40 text-white text-xs font-semibold rounded-full transition-all active:scale-[0.98] cursor-pointer shadow-notion-1"
        >
          {saved ? "✓ Saved" : saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {/* Identity */}
      <div className={cardCls}>
        <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-2 font-sans">Agent Identity</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className={labelCls}>Agent Name</label>
            <input className={inputCls} placeholder="Priya from WebCraft" value={persona.name}
              onChange={(e) => setPersona((p) => ({ ...p, name: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <label className={labelCls}>Company Name</label>
            <input className={inputCls} placeholder="WebCraft Studios" value={persona.company_name}
              onChange={(e) => setPersona((p) => ({ ...p, company_name: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className={labelCls}>Pricing Range</label>
          <input className={inputCls} placeholder="₹15,000 – ₹80,000" value={persona.pricing_range}
            onChange={(e) => setPersona((p) => ({ ...p, pricing_range: e.target.value }))} />
        </div>
      </div>

      {/* Voice Selection */}
      <div className={cardCls}>
        <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-1 font-sans">Voice Configuration</h2>
        <p className="text-xs text-[#615D59] leading-relaxed">
          The selected voice mapping is resolved by the Text-to-Speech synthesis provider.
        </p>
        <div className="space-y-1.5">
          <label className={labelCls}>Google Cloud TTS Voice</label>
          <select className={inputCls} value={persona.voice_id}
            onChange={(e) => setPersona((p) => ({ ...p, voice_id: e.target.value }))}>
            {GOOGLE_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className={labelCls}>ElevenLabs Custom Voice</label>
          <select className={inputCls} value={persona.voice_id}
            onChange={(e) => setPersona((p) => ({ ...p, voice_id: e.target.value }))}>
            {ELEVENLABS_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </div>
      </div>

      {/* Opening Line */}
      <div className={cardCls}>
        <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-1 font-sans">Call Opening Line</h2>
        <p className="text-xs text-[#615D59] leading-relaxed mb-3">
          Available variables: <span className="font-mono text-[rgba(0,0,0,0.95)] bg-[#F6F5F4] px-1 py-0.5 rounded border border-[#E6E6E6]">{"{{business_name}}"}</span> and <span className="font-mono text-[rgba(0,0,0,0.95)] bg-[#F6F5F4] px-1 py-0.5 rounded border border-[#E6E6E6]">{"{{city}}"}</span>.
        </p>
        <textarea
          className="w-full min-h-[90px] p-4 bg-white border border-[#E6E6E6] focus-ring-notion text-sm text-[rgba(0,0,0,0.95)] placeholder-[#A39E98] rounded-xl outline-none resize-y transition-all leading-relaxed"
          placeholder="Hi, am I speaking with the owner of {{business_name}}? I'm Priya calling from WebCraft Studios in {{city}}."
          value={persona.opening_line}
          onChange={(e) => setPersona((p) => ({ ...p, opening_line: e.target.value }))}
        />
      </div>

      {/* Services */}
      <div className={cardCls}>
        <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-2 font-sans">Offered Services</h2>
        <div className="flex flex-wrap gap-2 mb-2">
          {persona.services.map((s, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 h-6 pl-3 pr-1.5 bg-[#F6F5F4] border border-[#E6E6E6] rounded-full text-xs text-[rgba(0,0,0,0.95)] font-semibold">
              {s}
              <button 
                onClick={() => setPersona((p) => ({ ...p, services: p.services.filter((_, j) => j !== i) }))}
                className="text-[#615D59] hover:text-[rgba(0,0,0,0.95)] transition-colors cursor-pointer text-[10px] ml-1"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input className={inputCls} placeholder="Type a service and press Enter..." value={newService} onChange={(e) => setNewService(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && newService.trim()) { setPersona((p) => ({ ...p, services: [...p.services, newService.trim()] })); setNewService(""); }}} />
          <button
            onClick={() => { if (newService.trim()) { setPersona((p) => ({ ...p, services: [...p.services, newService.trim()] })); setNewService(""); }}}
            className="h-10 px-4 bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] text-xs font-semibold rounded-[8px] transition-all active:scale-[0.96] cursor-pointer"
          >
            Add
          </button>
        </div>
      </div>

      {/* Pitch Points */}
      <div className={cardCls}>
        <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-1 font-sans">Cold Pitch Points</h2>
        <p className="text-xs text-[#615D59] mb-4">Brief value propositions under 10 words for agent verbal delivery.</p>
        <div className="space-y-3 mb-4">
          {persona.pitch_points.map((p, i) => (
            <div key={i} className="flex items-center justify-between bg-white border border-[#E6E6E6] px-4 py-2.5 rounded-xl text-sm shadow-notion-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-[#615D59] font-bold">{i + 1}.</span>
                <span className="text-[rgba(0,0,0,0.95)] font-semibold">{p}</span>
              </div>
              <button 
                onClick={() => setPersona((prev) => ({ ...prev, pitch_points: prev.pitch_points.filter((_, j) => j !== i) }))}
                className="text-[#615D59] hover:text-[#EF4444] font-semibold transition-colors cursor-pointer text-xs"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input className={inputCls} placeholder="e.g. Optimize website for speed" value={newPitch} onChange={(e) => setNewPitch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && newPitch.trim()) { setPersona((p) => ({ ...p, pitch_points: [...p.pitch_points, newPitch.trim()] })); setNewPitch(""); }}} />
          <button
            onClick={() => { if (newPitch.trim()) { setPersona((p) => ({ ...p, pitch_points: [...p.pitch_points, newPitch.trim()] })); setNewPitch(""); }}}
            className="h-10 px-4 bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] text-[rgba(0,0,0,0.95)] text-xs font-semibold rounded-[8px] transition-all active:scale-[0.96] cursor-pointer"
          >
            Add
          </button>
        </div>
      </div>

      {/* Objection responses */}
      <div className={cardCls}>
        <h2 className="text-[17px] font-bold tracking-tight text-[rgba(0,0,0,0.95)] mb-3 font-sans">Objection Handling Script</h2>
        <div className="space-y-4 mb-4">
          {Object.entries(persona.objections).map(([key, val]) => (
            <div key={key} className="bg-[#F6F5F4] border border-[#E6E6E6] rounded-[12px] p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-[#0075DE] uppercase tracking-wider">"{key}"</span>
                <button
                  onClick={() => setPersona((p) => { const o = { ...p.objections }; delete o[key]; return { ...p, objections: o }; })}
                  className="text-[#615D59] hover:text-[#EF4444] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Remove
                </button>
              </div>
              <p className="text-sm text-[rgba(0,0,0,0.95)] leading-relaxed font-medium">{val}</p>
            </div>
          ))}
        </div>
        <div className="space-y-3 pt-4 border-t border-[#E6E6E6]/60">
          <input className={inputCls} placeholder='Customer objection keyword (e.g. "expensive")' value={newObjKey} onChange={(e) => setNewObjKey(e.target.value)} />
          <textarea
            className="w-full min-h-[80px] p-4 bg-white border border-[#E6E6E6] focus-ring-notion text-sm text-[rgba(0,0,0,0.95)] placeholder-[#A39E98] rounded-xl outline-none resize-none transition-all leading-relaxed"
            placeholder="Agent response script when this objection is encountered..."
            value={newObjVal}
            onChange={(e) => setNewObjVal(e.target.value)}
          />
          <button
            disabled={!newObjKey.trim() || !newObjVal.trim()}
            onClick={() => {
              setPersona((p) => ({ ...p, objections: { ...p.objections, [newObjKey.trim()]: newObjVal.trim() } }));
              setNewObjKey(""); setNewObjVal("");
            }}
            className="w-full h-10 bg-white hover:bg-[#F6F5F4] border border-[#E6E6E6] disabled:opacity-40 text-[rgba(0,0,0,0.95)] text-xs font-semibold rounded-[8px] transition-all active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          >
            Add Objection Response Script
          </button>
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full h-11 bg-[#0075DE] hover:bg-[#005BAB] disabled:opacity-40 text-white text-sm font-semibold rounded-full transition-all active:scale-[0.98] shadow-notion-1 cursor-pointer disabled:cursor-not-allowed"
      >
        {saved ? "✓ Settings Saved" : saving ? "Saving settings..." : "Save All Agent Settings"}
      </button>
    </div>
  );
}
