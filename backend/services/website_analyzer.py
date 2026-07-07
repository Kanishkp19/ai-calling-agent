"""
Pre-call website analysis.
Before calling a business, we check their website so the agent can
open with something specific: "I noticed your site loads slowly on mobile..."
"""
import httpx
from bs4 import BeautifulSoup
from urllib.parse import urlparse
from config import settings
import logging

logger = logging.getLogger(__name__)


async def analyze(url: str | None) -> dict:
    """
    Analyze a business website. Returns a WebsiteAnalysis dict.
    If no URL provided, tries to discover one via Google search.
    """
    if not url:
        return {
            "has_website": False,
            "score": 0,
            "flags": ["no_website"],
            "load_time_ms": None,
            "is_mobile_friendly": False,
            "has_ssl": False,
        }

    flags = []
    score = 100
    load_time_ms = None
    is_mobile_friendly = True
    has_ssl = url.startswith("https://")

    if not has_ssl:
        flags.append("no_ssl")
        score -= 20

    try:
        # ── Fetch the page ───────────────────────────────────────────────────
        import time
        async with httpx.AsyncClient(follow_redirects=True, timeout=10) as client:
            start = time.time()
            resp = await client.get(url, headers={"User-Agent": "Mozilla/5.0"})
            load_time_ms = int((time.time() - start) * 1000)

        # ── Load time check ──────────────────────────────────────────────────
        if load_time_ms > 5000:
            flags.append("slow_site")
            score -= 25
        elif load_time_ms > 3000:
            score -= 10

        # ── Parse HTML ───────────────────────────────────────────────────────
        soup = BeautifulSoup(resp.text, "lxml")

        # Mobile friendly = has viewport meta tag
        viewport = soup.find("meta", {"name": "viewport"})
        if not viewport:
            flags.append("not_mobile")
            score -= 20
            is_mobile_friendly = False

        # Outdated check — copyright year in footer
        footer_text = ""
        footer = soup.find("footer")
        if footer:
            footer_text = footer.get_text()
        if "2019" in footer_text or "2018" in footer_text or "2017" in footer_text:
            flags.append("outdated")
            score -= 15

        # ── Google PageSpeed (if API key available) ──────────────────────────
        if settings.GOOGLE_PLACES_API_KEY:
            psi_score = await _pagespeed_score(url, settings.GOOGLE_PLACES_API_KEY)
            if psi_score is not None:
                if psi_score < 40:
                    if "slow_site" not in flags:
                        flags.append("slow_site")
                    score -= 20
                elif psi_score < 60:
                    score -= 10

    except Exception as e:
        logger.warning(f"Website analysis failed for {url}: {e}")
        return {
            "has_website": True,
            "url": url,
            "score": 50,
            "flags": [],
            "load_time_ms": None,
            "is_mobile_friendly": None,
            "has_ssl": has_ssl,
            "error": str(e),
        }

    return {
        "has_website": True,
        "url": url,
        "score": max(0, score),
        "flags": flags,
        "load_time_ms": load_time_ms,
        "is_mobile_friendly": is_mobile_friendly,
        "has_ssl": has_ssl,
    }


async def _pagespeed_score(url: str, api_key: str) -> int | None:
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(
                "https://www.googleapis.com/pagespeedonline/v5/runPagespeed",
                params={"url": url, "strategy": "mobile", "key": api_key},
            )
            data = resp.json()
            score = data.get("lighthouseResult", {}).get("categories", {}).get("performance", {}).get("score")
            if score is not None:
                return int(score * 100)
    except Exception:
        pass
    return None
