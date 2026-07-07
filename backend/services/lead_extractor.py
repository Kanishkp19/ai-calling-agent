"""
Lead Extraction Service powered by ScrapeGraphAI

This module searches for and extracts high-quality leads matching a specific
Ideal Client Profile (ICP): non-technical Indian businesses with high volume/scaling
but zero backend/checkout infrastructure (relying on WhatsApp, Google Forms, Linktree).

Configuration:
- Set SGAI_API_KEY in backend/.env
- Adjust MAX_LEADS_PER_RUN to limit free-tier consumption
"""

import asyncio
import httpx
import re
import json
from typing import Optional, List
from pydantic import BaseModel, Field
from config import settings
import logging
from scrapegraph_py import AsyncScrapeGraphAI

logger = logging.getLogger(__name__)

# Config cap for ScrapeGraphAI free tier
MAX_LEADS_PER_RUN = 10

# ICP search queries to run (different angles to find candidates)
SEARCH_QUERIES = [
    "Indian D2C streetwear brands Instagram linktree OR whatsapp",
    "ethnic clothing boutique India Instagram linktree OR whatsapp",
    "custom jewelry brands India Instagram whatsapp",
    "gourmet food artisanal brand India Instagram linktree",
    "wedding planners Mumbai Delhi Instagram linktree",
    "interior design studios India Instagram linktree",
    "creator apparel brands India Instagram Linktree"
]

ICP_SEARCH_PROMPT = """
Find successful, rapidly scaling, non-technical Indian businesses actively marketing on Instagram, Facebook, or LinkedIn.
Focus on high-volume D2C brands, premium service agencies, and specialized creators.
Exclude software companies, tech startups, or IT consulting agencies.
Identify profiles that lack a dedicated checkout website, instead routing users to Linktree, Google Forms, or WhatsApp chat.
"""

ICP_EXTRACTION_PROMPT = """
You are extracting details for an Ideal Client Profile (ICP) lead engine.
Identify if the business is a non-technical Indian business (D2C clothing, jewelry, gourmet food, wedding planning, interior design, or creator brands) and check if they route traffic into manual bottlenecks.

Friction evidence signals to search for:
1. Messaging bottleneck: manual WhatsApp ordering, manual DMs, bank transfers.
2. RTO/logistics drag: apparel sizing confusion, return complaints in comments/captions.
3. Platform dependency tax: Amazon, Myntra, Swiggy, etc. instead of owning a D2C checkout.

Extract the decision maker details (founder/owner name, email, LinkedIn), follower count, platform, activity signal, and conversion point URL.
"""


# ─── Pydantic Schemas for ScrapeGraphAI ───────────────────────────────────────

class TrafficIndicators(BaseModel):
    follower_count: Optional[int] = Field(None, description="Follower count of the business on their primary platform as an integer")
    platform: str = Field(..., description="The platform where traffic/followers are visible: Instagram, Facebook, or LinkedIn")
    drop_frequency_or_activity_signal: Optional[str] = Field(None, description="Any activity or posting frequency signal (e.g., 'posts daily', 'weekly drops')")


class ICPLeadExtractionSchema(BaseModel):
    business_name: str = Field(..., description="The official name of the business")
    industry_category: str = Field(..., description="Specific industry or category of the business (e.g. Streetwear, Custom Jewelry, Wedding Planner, Tech Startup)")
    decision_maker_name: Optional[str] = Field(None, description="Name of the founder, owner, or decision maker")
    decision_maker_linkedin: Optional[str] = Field(None, description="LinkedIn URL of the decision maker")
    decision_maker_email: Optional[str] = Field(None, description="Direct email address of the decision maker")
    whatsapp_or_phone: Optional[str] = Field(None, description="WhatsApp number or contact phone number with country code")
    current_conversion_point: str = Field(..., description="The primary destination where traffic is sent to convert, e.g. Linktree URL, Google Form URL, raw WhatsApp chat link, or website URL")
    friction_evidence: List[str] = Field(default_factory=list, description="List of specific manual bottlenecks observed, citing source like bio, post caption, comments, etc.")
    traffic_indicators: TrafficIndicators = Field(..., description="Follower count, platform name, and activity signal of the business")


# ─── Lead Scoring Logic ───────────────────────────────────────────────────────

def calculate_lead_score(lead_data: dict) -> tuple[int, str]:
    """
    Computes a lead score (0-100) based on the ICP scoring rubric:
    1. ICP fit (0-35 pts)
    2. Bottleneck severity (0-35 pts)
    3. Traffic scale (0-20 pts)
    4. Contactability (0-10 pts)
    
    Returns:
        (score, reasoning_string)
    """
    icp_fit = 0
    bottleneck_severity = 0
    traffic_scale = 0
    contactability = 0
    
    reasons = []
    
    # ── 1. ICP Fit (0-35 pts) ─────────────────────────────────────────
    industry = (lead_data.get("industry_category") or "").lower()
    excluded_keywords = ["software", "tech", "saas", "it services", "engineering", "ai company", "app developer"]
    is_excluded = any(kw in industry for kw in excluded_keywords)
    
    favored_keywords = ["d2c", "streetwear", "ethnic", "fashion", "jewelry", "gourmet", "food", "wedding", "interior", "creator", "apparel", "boutique", "bakery", "clothing", "design"]
    is_favored = any(kw in industry for kw in favored_keywords)
    
    if is_excluded:
        return 0, f"Excluded industry ({lead_data.get('industry_category')}) — tech and software companies are excluded from the target ICP."
    else:
        # Base score for valid non-tech industry
        icp_fit = 20
        if is_favored:
            icp_fit += 10
            reasons.append(f"Favored ICP industry ({lead_data.get('industry_category')})")
        else:
            reasons.append(f"Non-technical industry ({lead_data.get('industry_category')})")
            
        # Check decision maker name
        if lead_data.get("decision_maker_name"):
            icp_fit += 5
            reasons.append("founder/decision maker identified")
            
    # ── 2. Bottleneck Severity (0-35 pts) ────────────────────────────
    conversion_point = (lead_data.get("current_conversion_point") or "").lower()
    friction_evidence_raw = lead_data.get("friction_evidence") or []
    friction_evidence = [str(e).lower() for e in friction_evidence_raw if e is not None]
    
    # Analyze conversion point
    if any(kw in conversion_point for kw in ["wa.me", "whatsapp", "api.whatsapp.com"]):
        bottleneck_severity += 25
        reasons.append("WhatsApp-only conversion confirmed")
    elif "google form" in conversion_point or "docs.google.com/forms" in conversion_point:
        bottleneck_severity += 25
        reasons.append("Google Form checkout bottleneck confirmed")
    elif "linktr.ee" in conversion_point or "linktree" in conversion_point:
        bottleneck_severity += 20
        reasons.append("Linktree bio routing detected")
    elif any(kw in conversion_point for kw in ["amazon", "myntra", "swiggy", "zomato", "nykaa"]):
        bottleneck_severity += 15
        reasons.append("Platform commission dependency tax detected")
    else:
        bottleneck_severity += 5
        
    # Analyze friction evidence
    has_messaging_bottleneck = any("whatsapp" in e or "manual" in e or "chat" in e or "dms" in e for e in friction_evidence)
    has_rto_drag = any("sizing" in e or "return" in e or "rto" in e or "refund" in e or "comment" in e for e in friction_evidence)
    has_platform_dependency = any("amazon" in e or "commission" in e or "fee" in e or "myntra" in e for e in friction_evidence)
    
    if has_messaging_bottleneck:
        bottleneck_severity += 5
        reasons.append("messaging bottleneck confirmed in reviews/bio")
    if has_rto_drag:
        bottleneck_severity += 5
        reasons.append("sizing/RTO friction evidence observed")
    if has_platform_dependency and bottleneck_severity < 30:
        bottleneck_severity += 5
        reasons.append("reliance on third-party marketplace confirmed")
        
    bottleneck_severity = min(bottleneck_severity, 35)

    # ── 3. Traffic Scale (0-20 pts) ──────────────────────────────────
    traffic_indicators = lead_data.get("traffic_indicators", {}) or {}
    follower_count = traffic_indicators.get("follower_count")
    activity_signal = (traffic_indicators.get("drop_frequency_or_activity_signal") or "").lower()
    
    if follower_count is not None:
        if follower_count >= 100000:
            traffic_scale += 15
            reasons.append(f"{follower_count:,} followers (high scale)")
        elif follower_count >= 10000:
            traffic_scale += 12
            reasons.append(f"{follower_count:,} followers (moderate scale)")
        elif follower_count >= 5000:
            traffic_scale += 8
            reasons.append(f"{follower_count:,} followers (small scale)")
        elif follower_count >= 1000:
            traffic_scale += 5
            reasons.append(f"{follower_count:,} followers")
        else:
            traffic_scale += 2
            reasons.append(f"{follower_count:,} followers")
    else:
        traffic_scale += 3
        reasons.append("unknown follower count")
        
    if "daily" in activity_signal or "frequent" in activity_signal or "drop" in activity_signal or "active" in activity_signal:
        traffic_scale += 5
        reasons.append("highly active posting signal")
    elif activity_signal:
        traffic_scale += 2
        reasons.append(f"activity signal: '{traffic_indicators.get('drop_frequency_or_activity_signal')}'")
        
    traffic_scale = min(traffic_scale, 20)

    # ── 4. Contactability (0-10 pts) ─────────────────────────────────
    dm_name = lead_data.get("decision_maker_name")
    dm_linkedin = lead_data.get("decision_maker_linkedin")
    dm_email = lead_data.get("decision_maker_email")
    phone = lead_data.get("whatsapp_or_phone")
    
    if dm_name:
        contactability += 3
    if dm_linkedin or dm_email:
        contactability += 3
        reasons.append("founder LinkedIn/email found")
    if phone:
        contactability += 4
        reasons.append("direct WhatsApp/phone number found")
        
    contactability = min(contactability, 10)
    
    # ── Sum and Final Score ──────────────────────────────────────────
    total_score = icp_fit + bottleneck_severity + traffic_scale + contactability
    
    # Generate reasoning citing actual metrics
    summary_parts = []
    if follower_count:
        summary_parts.append(f"{follower_count:,} followers on {traffic_indicators.get('platform', 'primary platform')}")
    if conversion_point:
        summary_parts.append(f"checkout via {lead_data.get('current_conversion_point')}")
    if has_messaging_bottleneck or has_rto_drag:
        summary_parts.append("manual order bottleneck / sizing confusion evidence found")
    if dm_name:
        summary_parts.append(f"founder {dm_name} identified")
        
    reasoning_prefix = " + ".join(summary_parts) if summary_parts else "Candidate lead analyzed"
    reasoning_details = ", ".join(reasons)
    reasoning = f"{reasoning_prefix} — Score: {total_score}/100 based on {reasoning_details}."
    
    return total_score, reasoning


# ─── Lead Extraction Engine (ScrapeGraphAI) ───────────────────────────────────

async def extract_leads(query: str, city: str, limit: int = 50) -> list[dict]:
    """
    Main entry point. Auto-selects ScrapeGraphAI or Places API.
    Returns list of lead dicts compatible with Lead model.
    """
    if settings.GOOGLE_PLACES_API_KEY and not settings.USE_SCRAPER:
        logger.info(f"Extracting leads via Google Places API: {query} in {city}")
        return await _places_api(query, city, limit)
    else:
        logger.info(f"Extracting leads via ScrapeGraphAI ICP Engine: {query} in {city}")
        return await _sgai_scraper(query, city, limit)


async def _sgai_scraper(query: str, city: str, limit: int) -> list[dict]:
    """
    Performs discovery using ScrapeGraphAI search engine, then extracts details
    from the candidate pages, scoring and filtering down to MAX_LEADS_PER_RUN.
    """
    api_key = settings.SGAI_API_KEY or os.environ.get("SGAI_API_KEY")
    if not api_key:
        logger.error("SGAI_API_KEY is not set in configurations. Cannot run ScrapeGraphAI scraper.")
        return []

    leads = []
    candidate_urls = []

    logger.info("Initializing AsyncScrapeGraphAI client...")
    async with AsyncScrapeGraphAI(api_key=api_key) as sgai:
        # Check initial credits
        try:
            credits_start = await sgai.credits()
            logger.info(f"ScrapeGraphAI initial credits: {credits_start}")
        except Exception as ce:
            logger.warning(f"Could not retrieve initial ScrapeGraphAI credits: {ce}")

        # Clean query to get simple keywords (avoid confusing search engines with conversational text)
        clean_query = query.lower()
        fluff_phrases = [
            "newly opened", "those needs a website", "and dont have currenlty a website",
            "dont have currently a website", "don't have currently a website", "and just uses instagram for now",
            "just uses instagram for now", "find them in", "find me leads of", "those", "needs",
            "a", "website", "currently", "and", "just", "for now", "uses", "use", "in"
        ]
        for word in fluff_phrases:
            # Replace as a word boundary to avoid partial matches
            clean_query = re.sub(rf"\b{re.escape(word)}\b", "", clean_query)
        
        # Strip city if present in query to avoid duplication
        clean_query = re.sub(rf"\b{re.escape(city.lower())}\b", "", clean_query)
        clean_query = " ".join(clean_query.split())  # Clean whitespaces
        
        if not clean_query:
            clean_query = "clothing brands"

        # Construct simple, high-recall search terms
        if len(query.split()) > 4:
            queries_to_run = [
                f"{clean_query} in {city} Instagram",
                f"{clean_query} {city} Linktree",
                f"Indian {clean_query} in {city} whatsapp"
            ]
        else:
            queries_to_run = [
                f"Indian {query} in {city} Instagram",
                f"D2C {query} in {city} Linktree"
            ] + SEARCH_QUERIES
        
        for q in queries_to_run:
            logger.info(f"Searching ScrapeGraphAI for: '{q}'")
            try:
                res = await sgai.search(query=q)
                if res.status == "success":
                    items = []
                    if hasattr(res.data, "results"):
                        items = res.data.results
                    elif isinstance(res.data, dict) and "results" in res.data:
                        items = res.data["results"]
                    
                    for item in items:
                        url = item.url if hasattr(item, "url") else item.get("url")
                        if url and url not in candidate_urls:
                            # Prioritize social profiles or linktree pages
                            if any(d in url.lower() for d in ["instagram.com", "facebook.com", "linkedin.com", "linktr.ee", "wa.me"]):
                                candidate_urls.append(url)
                else:
                    logger.warning(f"Search failed for '{q}': {res.error}")
            except Exception as e:
                logger.error(f"Error during ScrapeGraphAI search for '{q}': {e}")
            
            # If we have collected enough unique candidate URLs, we stop searching
            if len(candidate_urls) >= 15:
                break

        # Fallback: if we found no social media targets, collect any URLs from the first query
        if not candidate_urls:
            logger.info("No specific social profile URLs found, collecting all search URLs...")
            try:
                res = await sgai.search(query=queries_to_run[0])
                if res.status == "success":
                    items = res.data.results if hasattr(res.data, "results") else res.data.get("results", [])
                    for item in items:
                        url = item.url if hasattr(item, "url") else item.get("url")
                        if url and url not in candidate_urls:
                            candidate_urls.append(url)
            except Exception as e:
                logger.error(f"Error during fallback search: {e}")

        logger.info(f"Found {len(candidate_urls)} candidate URLs for extraction: {candidate_urls}")

        # Step 2: Extraction via Extract API
        # We extract structured data for each candidate URL up to the cap limit
        raw_leads = []
        for url in candidate_urls:
            # We want to collect slightly more than MAX_LEADS_PER_RUN candidates in case some are filtered or have lower scores,
            # but we respect free-tier constraints. Let's cap extraction attempts at 15 to stay efficient.
            if len(raw_leads) >= 15:
                break
                
            logger.info(f"Extracting ICP details from URL: {url}")
            try:
                res = await sgai.extract(
                    prompt=ICP_EXTRACTION_PROMPT,
                    url=url,
                    schema=ICPLeadExtractionSchema.model_json_schema()
                )
                
                # Check for rate limiting and retry after sleep
                if res.status != "success" and ("rate limit" in str(res.error).lower() or "429" in str(res.error)):
                    logger.warning("Rate limit hit during extract. Sleeping 5 seconds before retry...")
                    await asyncio.sleep(5)
                    res = await sgai.extract(
                        prompt=ICP_EXTRACTION_PROMPT,
                        url=url,
                        schema=ICPLeadExtractionSchema.model_json_schema()
                    )

                if res.status == "success":
                    data = res.data.json_data if hasattr(res.data, "json_data") else res.data.get("json_data")
                    if not data:
                        logger.warning(f"No JSON data returned from extract for {url}")
                        continue
                        
                    # Handle lists vs single dict outputs
                    leads_to_process = data if isinstance(data, list) else [data]
                    for item in leads_to_process:
                        if not item.get("business_name") or not item.get("whatsapp_or_phone"):
                            logger.info(f"Skipping lead due to missing business_name or whatsapp_or_phone: {item}")
                            continue
                        
                        # Store source URL inside the item
                        item["source_url"] = url
                        raw_leads.append(item)
                else:
                    logger.warning(f"Extraction failed for {url}: {res.error}")
            except Exception as e:
                logger.error(f"Error during extraction for {url}: {e}")
            
            # Sleep a brief 2 seconds between extractions to respect API rate limits
            await asyncio.sleep(2.0)

        # Step 3 & 4: Score all leads, sort by score descending, and limit to MAX_LEADS_PER_RUN (10)
        scored_leads = []
        for lead_item in raw_leads:
            score, reasoning = calculate_lead_score(lead_item)
            
            # Map ScrapeGraphAI schema to internal database fields
            full_lead = {
                "business_name": lead_item["business_name"],
                "phone": _normalize_phone(lead_item["whatsapp_or_phone"]),
                "city": city,
                "category": lead_item.get("industry_category", query),
                "website_url": lead_item.get("current_conversion_point"),
                "google_maps_url": lead_item.get("source_url"),
                "address": None,
                "rating": None,
                "qualification_score": "hot" if score >= 75 else "warm" if score >= 40 else "cold",
                # The full schema is stored in website_analysis JSONB column
                "website_analysis": {
                    "business_name": lead_item["business_name"],
                    "industry_category": lead_item.get("industry_category"),
                    "decision_maker_name": lead_item.get("decision_maker_name"),
                    "decision_maker_linkedin": lead_item.get("decision_maker_linkedin"),
                    "decision_maker_email": lead_item.get("decision_maker_email"),
                    "whatsapp_or_phone": lead_item.get("whatsapp_or_phone"),
                    "current_conversion_point": lead_item.get("current_conversion_point"),
                    "friction_evidence": lead_item.get("friction_evidence", []),
                    "traffic_indicators": lead_item.get("traffic_indicators", {}),
                    "source_urls": [lead_item.get("source_url")],
                    "lead_score": score,
                    "score_reasoning": reasoning
                }
            }
            scored_leads.append(full_lead)

        # Sort descending by score
        scored_leads.sort(key=lambda x: x["website_analysis"]["lead_score"], reverse=True)
        leads = scored_leads[:MAX_LEADS_PER_RUN]

        # Log final credits and calculate consumption
        try:
            credits_end = await sgai.credits()
            logger.info(f"ScrapeGraphAI final credits: {credits_end}")
            if 'credits_start' in locals():
                try:
                    # Compare remaining credits
                    start_val = credits_start.get("remaining", 0)
                    end_val = credits_end.get("remaining", 0)
                    consumed = start_val - end_val
                    logger.info(f"API Credit Usage this run: {consumed} credits consumed.")
                except Exception:
                    pass
        except Exception as ce:
            logger.warning(f"Could not retrieve final ScrapeGraphAI credits: {ce}")

    logger.info(f"Successfully processed and selected top {len(leads)} leads out of {len(scored_leads)} matching ICP.")
    return leads


# ─── Method 2: Google Places API (as fallback) ──────────────────────────────

async def _places_api(query: str, city: str, limit: int) -> list[dict]:
    leads = []
    search_query = f"{query} in {city}"
    next_page_token = None

    async with httpx.AsyncClient() as client:
        while len(leads) < limit:
            params = {
                "query": search_query,
                "key": settings.GOOGLE_PLACES_API_KEY,
                "type": "establishment",
            }
            if next_page_token:
                params = {"pagetoken": next_page_token, "key": settings.GOOGLE_PLACES_API_KEY}
                await asyncio.sleep(2)

            resp = await client.get(
                "https://maps.googleapis.com/maps/api/place/textsearch/json",
                params=params,
                timeout=10,
            )
            data = resp.json()

            if data.get("status") not in ("OK", "ZERO_RESULTS"):
                logger.error(f"Places API error: {data.get('status')} — {data.get('error_message')}")
                break

            for place in data.get("results", []):
                if len(leads) >= limit:
                    break
                place_id = place.get("place_id")
                if not place_id:
                    continue

                detail = await _get_place_details(client, place_id)
                if detail and detail.get("phone"):
                    leads.append({
                        "business_name": place.get("name", ""),
                        "phone": _normalize_phone(detail["phone"]),
                        "city": city,
                        "category": query,
                        "website_url": detail.get("website"),
                        "address": place.get("formatted_address"),
                        "google_maps_url": f"https://maps.google.com/?place_id={place_id}",
                        "rating": place.get("rating"),
                    })

            next_page_token = data.get("next_page_token")
            if not next_page_token:
                break

    return leads


async def _get_place_details(client: httpx.AsyncClient, place_id: str) -> dict:
    resp = await client.get(
        "https://maps.googleapis.com/maps/api/place/details/json",
        params={
            "place_id": place_id,
            "fields": "formatted_phone_number,website",
            "key": settings.GOOGLE_PLACES_API_KEY,
        },
        timeout=10,
    )
    result = resp.json().get("result", {})
    return {
        "phone": result.get("formatted_phone_number"),
        "website": result.get("website"),
    }


# ─── Utilities ────────────────────────────────────────────────────────────────

import os

def _normalize_phone(phone: str) -> str:
    """Normalize phone to E.164 format for India (+91XXXXXXXXXX)."""
    if not phone:
        return ""
    digits = re.sub(r"\D", "", phone)
    if len(digits) == 10:
        return f"+91{digits}"
    if len(digits) == 11 and digits.startswith("0"):
        return f"+91{digits[1:]}"
    if not digits.startswith("91") and len(digits) == 10:
        return f"+91{digits}"
    return f"+{digits}"
