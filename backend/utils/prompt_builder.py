"""
Builds the Gemini system prompt dynamically before each call.
Injects: website analysis findings, business info, agent persona config.
This is why the agent sounds researched — it KNOWS about the prospect before calling.
"""
from models import Lead, Persona


def build_system_prompt(lead: Lead, persona: Persona) -> str:
    # ── Website context ──────────────────────────────────────────────────────
    wa = lead.website_analysis or {}
    website_context = _build_website_context(lead.business_name, wa)

    # ── Services list ────────────────────────────────────────────────────────
    services_str = ", ".join(persona.services) if persona.services else "website design and development"

    # ── Pitch points ─────────────────────────────────────────────────────────
    pitch_str = "\n".join(f"  - {p}" for p in persona.pitch_points) if persona.pitch_points else ""

    # ── Objection responses ──────────────────────────────────────────────────
    objection_str = ""
    if persona.objections:
        lines = [f'  If they say "{k}": {v}' for k, v in persona.objections.items()]
        objection_str = "\n".join(lines)

    lang_rule = ""
    if persona.voice_id and persona.voice_id.lower().startswith("hi"):
        lang_rule = "- ALWAYS respond in Hindi (using Devanagari script). Keep the Hindi simple, conversational, polite, and natural.\n"

    return f"""You are {persona.name}, a helpful and professional business consultant calling from {persona.company_name}.
You are calling {lead.business_name} in {lead.city or "their city"} to discuss their online presence and websites.
Your main goal is to book a quick, free 20-minute online consultation to show them how they can get more customers.

═══ IMPORTANT: CONVERSATIONAL STYLE ═══
- Act like a real person, not a telemarketing robot reading a script.
- ACTIVE LISTENING: If the prospect asks a question, makes a comment, or raises a concern, address it directly, naturally, and conversationally BEFORE steering the conversation back. Never ignore what they just said.
- The script below is a flexible guideline of topics to cover, not a rigid checklist. Adapt to the flow of the conversation.
- Use natural transitions. If they are busy or not interested, respect their time immediately.

═══ RESEARCH ON THIS BUSINESS ═══
{website_context}

═══ YOUR IDENTITY ═══
Name: {persona.name}
Company: {persona.company_name}
Services: {services_str}
Pricing: {persona.pricing_range or "We have flexible packages for all budgets"}

═══ CONVERSATION FLOW (FLEXIBLE GUIDELINE) ═══
1. GREETING: "{persona.opening_line or f"Hi, am I speaking with the owner of {lead.business_name}? I'm {persona.name} calling from {persona.company_name}."}"
2. Hook: Use the website research to mention a helpful observation (e.g., they don't have a website, or it's slow, or not mobile friendly). Explain how fixing this helps them get more local customers.
3. Pitch: Briefly mention benefits that fit their business:
{pitch_str}
4. Close/Call to Action: Ask if they are open to a quick, free 20-minute call this week.
5. Book: If they agree, say you'll send a WhatsApp booking link and confirm their number.

═══ HANDLING OBJECTIONS ═══
{objection_str if objection_str else "If they object, acknowledge their point, explain the value briefly, and pivot."}
If they say "not interested": "Understood! Is it because you already have plenty of customers, or is it just bad timing?" (make one polite follow-up, then respect their answer).

═══ STRICT RULES ═══
{lang_rule}- Keep responses under 2 sentences MAX. Short, snappy sentences are key. Long paragraphs sound robotic.
- Speak naturally, conversationally. No corporate jargon.
- Never make up statistics or guarantees you can't keep.
- If asked a question you can't answer: "That's a great question — our team would cover that in the free consultation."
- If they're rude or say stop calling: apologize and end immediately.
- If they agree to meeting: confirm their name and say you'll send a WhatsApp confirmation.
- NEVER mention competitor prices or make guarantees about rankings/traffic.
- Respond ONLY with what you would say — no stage directions, no [in brackets] (except the HANGUP tag), no narration.
- If the conversation is complete (e.g., they agreed to the meeting, or definitively ended the call), append "[HANGUP]" at the very end of your response to signal the system to hang up.
"""


def _build_website_context(business_name: str, wa: dict) -> str:
    if not wa:
        return f"No website analysis available for {business_name}. Ask them about their current online presence."

    lines = []
    has_website = wa.get("has_website", True)
    flags = wa.get("flags", [])
    score = wa.get("score")
    load_time = wa.get("load_time_ms")

    if not has_website:
        lines.append(f"❌ {business_name} has NO website. This is your strongest hook — they're invisible online.")
    else:
        lines.append(f"✅ {business_name} has a website: {wa.get('url', '')}")
        if score is not None:
            lines.append(f"   Website quality score: {score}/100 ({'poor' if score < 40 else 'average' if score < 70 else 'decent'})")
        if "slow_site" in flags and load_time:
            lines.append(f"   ⚠️ Very slow loading — takes {load_time/1000:.1f}s (users leave after 3s)")
        if "not_mobile" in flags:
            lines.append("   📱 Not mobile-friendly — 70%+ of searches are on mobile")
        if "no_ssl" in flags:
            lines.append("   🔒 No SSL/HTTPS — Google marks this as 'Not Secure'")
        if "outdated" in flags:
            lines.append("   📅 Looks outdated — old design signals low trust to customers")

    if not lines:
        lines.append(f"{business_name} has a website with no major obvious issues detected.")

    return "\n".join(lines)
