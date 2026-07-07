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

  const inputCls = "w-full h-9 px-3 bg-[#111113] hover:bg-[#1A1A1D] focus:bg-[#1A1A1D] text-sm text-[#F1F1F3] placeholder:text-[#55555F] border border-[#2A2A2E] focus:border-[#4F6EF7] rounded-lg outline-none transition-colors";
  const labelCls = "block text-xs font-medium text-[#8B8B96] mb-1.5";
  const cardCls = "bg-[#111113] border border-[#2A2A2E] rounded-xl p-5";

  if (loading) return <div className="p-6 animate-pulse space-y-4">{Array(3).fill(0).map((_, i) => <div key={i} className="h-40 bg-[#111113] border border-[#2A2A2E] rounded-xl" />)}</div>;

  return (
    <div className="p-6 max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-bold text-[#F1F1F3] tracking-tight">Agent Settings</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className="h-9 px-4 bg-[#4F6EF7] hover:bg-[#3D5CE6] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {saved ? "✓ Saved" : saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {/* Identity */}
      <div className={cardCls + " space-y-4"}>
        <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Agent Identity</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Agent Name</label>
            <input className={inputCls} placeholder="Priya from WebCraft" value={persona.name}
              onChange={(e) => setPersona((p) => ({ ...p, name: e.target.value }))} />
          </div>
          <div>
            <label className={labelCls}>Company Name</label>
            <input className={inputCls} placeholder="WebCraft Studios" value={persona.company_name}
              onChange={(e) => setPersona((p) => ({ ...p, company_name: e.target.value }))} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Pricing Range</label>
          <input className={inputCls} placeholder="₹15,000 – ₹80,000" value={persona.pricing_range}
            onChange={(e) => setPersona((p) => ({ ...p, pricing_range: e.target.value }))} />
        </div>
      </div>

      {/* Voice */}
      <div className={cardCls + " space-y-4"}>
        <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Voice</h2>
        <p className="text-xs text-[#55555F]">
          Voice selection depends on your TTS provider set in <span className="font-mono text-[#8B8B96]">.env</span> (TTS_PROVIDER).
        </p>
        <div>
          <label className={labelCls}>Google Cloud TTS Voice (Free 1M chars/mo)</label>
          <select className={inputCls} value={persona.voice_id}
            onChange={(e) => setPersona((p) => ({ ...p, voice_id: e.target.value }))}>
            {GOOGLE_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Or ElevenLabs Voice (10k chars/mo free)</label>
          <select className={inputCls} value={persona.voice_id}
            onChange={(e) => setPersona((p) => ({ ...p, voice_id: e.target.value }))}>
            {ELEVENLABS_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </div>
      </div>

      {/* Script */}
      <div className={cardCls + " space-y-4"}>
        <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Opening Line</h2>
        <p className="text-xs text-[#55555F]">
          Variables: <span className="font-mono text-[#F1F1F3]">{"{{business_name}}"}</span> <span className="font-mono text-[#F1F1F3]">{"{{city}}"}</span>
        </p>
        <textarea
          className="w-full min-h-[80px] p-3 bg-[#111113] focus:bg-[#1A1A1D] text-sm text-[#F1F1F3] placeholder:text-[#55555F] border border-[#2A2A2E] focus:border-[#4F6EF7] rounded-lg outline-none resize-y transition-colors"
          placeholder="Hi, am I speaking with the owner of {{business_name}}? I'm Priya calling from WebCraft Studios in {{city}}."
          value={persona.opening_line}
          onChange={(e) => setPersona((p) => ({ ...p, opening_line: e.target.value }))}
        />
      </div>

      {/* Services */}
      <div className={cardCls + " space-y-3"}>
        <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Services</h2>
        <div className="flex flex-wrap gap-2">
          {persona.services.map((s, i) => (
            <span key={i} className="flex items-center gap-1.5 h-6 pl-2.5 pr-1.5 bg-[#1A1A1D] border border-[#2A2A2E] rounded-lg text-xs text-[#F1F1F3]">
              {s}
              <button onClick={() => setPersona((p) => ({ ...p, services: p.services.filter((_, j) => j !== i) }))}
                className="text-[#55555F] hover:text-red-400 transition-colors">✕</button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input className={inputCls} placeholder="Add service..." value={newService} onChange={(e) => setNewService(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && newService.trim()) { setPersona((p) => ({ ...p, services: [...p.services, newService.trim()] })); setNewService(""); }}} />
          <button
            onClick={() => { if (newService.trim()) { setPersona((p) => ({ ...p, services: [...p.services, newService.trim()] })); setNewService(""); }}}
            className="h-9 px-3 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] text-sm rounded-lg transition-colors"
          >Add</button>
        </div>
      </div>

      {/* Pitch Points */}
      <div className={cardCls + " space-y-3"}>
        <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Pitch Points</h2>
        <p className="text-xs text-[#55555F]">Agent uses 1-2 of these during a call. Keep each under 10 words.</p>
        <div className="space-y-2">
          {persona.pitch_points.map((p, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-xs text-[#55555F] w-4">{i + 1}.</span>
              <span className="flex-1 text-sm text-[#F1F1F3]">{p}</span>
              <button onClick={() => setPersona((prev) => ({ ...prev, pitch_points: prev.pitch_points.filter((_, j) => j !== i) }))}
                className="text-[#55555F] hover:text-red-400 text-xs transition-colors">✕</button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input className={inputCls} placeholder="e.g. Get found on Google" value={newPitch} onChange={(e) => setNewPitch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && newPitch.trim()) { setPersona((p) => ({ ...p, pitch_points: [...p.pitch_points, newPitch.trim()] })); setNewPitch(""); }}} />
          <button
            onClick={() => { if (newPitch.trim()) { setPersona((p) => ({ ...p, pitch_points: [...p.pitch_points, newPitch.trim()] })); setNewPitch(""); }}}
            className="h-9 px-3 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] text-[#F1F1F3] text-sm rounded-lg"
          >Add</button>
        </div>
      </div>

      {/* Objections */}
      <div className={cardCls + " space-y-3"}>
        <h2 className="text-[17px] font-semibold text-[#F1F1F3]">Objection Responses</h2>
        <div className="space-y-3">
          {Object.entries(persona.objections).map(([key, val]) => (
            <div key={key} className="bg-[#1A1A1D] border border-[#2A2A2E] rounded-lg p-3 space-y-1">
              <div className="flex justify-between">
                <span className="text-xs font-medium text-[#4F6EF7]">"{key}"</span>
                <button
                  onClick={() => setPersona((p) => { const o = { ...p.objections }; delete o[key]; return { ...p, objections: o }; })}
                  className="text-[#55555F] hover:text-red-400 text-xs transition-colors"
                >Remove</button>
              </div>
              <p className="text-xs text-[#8B8B96]">{val}</p>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <input className={inputCls} placeholder='Objection (e.g. "too expensive")' value={newObjKey} onChange={(e) => setNewObjKey(e.target.value)} />
          <textarea
            className="w-full min-h-[60px] p-3 bg-[#111113] focus:bg-[#1A1A1D] text-sm text-[#F1F1F3] placeholder:text-[#55555F] border border-[#2A2A2E] focus:border-[#4F6EF7] rounded-lg outline-none resize-none transition-colors"
            placeholder="Response to this objection..."
            value={newObjVal}
            onChange={(e) => setNewObjVal(e.target.value)}
          />
          <button
            disabled={!newObjKey.trim() || !newObjVal.trim()}
            onClick={() => {
              setPersona((p) => ({ ...p, objections: { ...p.objections, [newObjKey.trim()]: newObjVal.trim() } }));
              setNewObjKey(""); setNewObjVal("");
            }}
            className="w-full h-9 bg-[#1A1A1D] hover:bg-[#222226] border border-[#2A2A2E] disabled:opacity-40 text-[#F1F1F3] text-sm font-medium rounded-lg transition-colors"
          >
            Add Objection Response
          </button>
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full h-10 bg-[#4F6EF7] hover:bg-[#3D5CE6] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {saved ? "✓ Saved" : saving ? "Saving..." : "Save All Settings"}
      </button>
    </div>
  );
}
