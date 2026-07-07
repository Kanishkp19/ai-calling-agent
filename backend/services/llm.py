"""
Gemini 2.5 Flash — optimized for low-latency phone conversations.

Streaming mode: yields text tokens as they arrive, so the TTS pipeline
can start synthesizing the first sentence while Gemini is still generating
the rest of the response. This cuts perceived latency by ~60-70%.

Free tier: 15 req/min, 1M tokens/day — plenty for hundreds of calls/day.
"""
import google.generativeai as genai
from google.generativeai import caching
import datetime
from config import settings
from typing import AsyncIterator
import logging
from groq import AsyncGroq

logger = logging.getLogger(__name__)

genai.configure(api_key=settings.GOOGLE_API_KEY)

# In-memory cache for prompt caching to avoid re-tokenization
_prompt_caches = {}
groq_client = None

def get_groq_client():
    global groq_client
    if groq_client is None and settings.GROQ_API_KEY:
        groq_client = AsyncGroq(api_key=settings.GROQ_API_KEY)
    return groq_client

def _convert_history_to_messages(system_prompt: str, history: list[dict], user_message: str) -> list[dict]:
    messages = [{"role": "system", "content": system_prompt}]
    for turn in history:
        role = "assistant" if turn["role"] == "model" else "user"
        content = turn["parts"][0] if turn.get("parts") else ""
        messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": user_message})
    return messages

def get_cached_content(system_prompt: str, model_name: str = "models/gemini-2.5-flash") -> str | None:
    """
    Get or create a cached content resource for the system prompt.
    """
    global _prompt_caches
    if system_prompt in _prompt_caches:
        return _prompt_caches[system_prompt]
    
    if len(system_prompt) < 130000:
        return None

    try:
        cache = caching.CachedContent.create(
            model=model_name,
            contents=[system_prompt],
            ttl=datetime.timedelta(minutes=15)
        )
        _prompt_caches[system_prompt] = cache.name
        return cache.name
    except Exception:
        return None


async def get_response_stream(
    system_prompt: str,
    history: list[dict],
    user_message: str,
) -> AsyncIterator[str]:
    """
    Stream response token by token. Tries Groq first, then Gemini fallback.
    """
    if settings.GROQ_API_KEY:
        try:
            logger.info("Attempting response generation via Groq...")
            async for sentence in _get_groq_response_stream(system_prompt, history, user_message):
                yield sentence
            return
        except Exception as e:
            logger.warning(f"Groq stream failed, falling back to Gemini: {e}")

    logger.info("Running response generation via Gemini...")
    async for sentence in _get_gemini_response_stream(system_prompt, history, user_message):
        yield sentence


async def _get_groq_response_stream(
    system_prompt: str,
    history: list[dict],
    user_message: str,
) -> AsyncIterator[str]:
    client = get_groq_client()
    if not client:
        raise ValueError("Groq client not initialized")

    messages = _convert_history_to_messages(system_prompt, history, user_message)
    completion = await client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=messages,
        temperature=0.7,
        max_tokens=120,
        top_p=0.9,
        stream=True,
    )

    buffer = ""
    async for chunk in completion:
        token = chunk.choices[0].delta.content or ""
        if not token:
            continue
        buffer += token
        
        while True:
            idx = _find_sentence_end(buffer)
            words = buffer.split()
            if idx == -1 and len(words) >= 18:
                split_word_count = 18
                target_words = words[:split_word_count]
                split_text = " ".join(target_words)
                idx = buffer.find(split_text) + len(split_text) - 1
            
            if idx == -1:
                break
            sentence = buffer[: idx + 1].strip()
            buffer = buffer[idx + 1 :].lstrip()
            if sentence:
                yield sentence

    if buffer.strip():
        yield buffer.strip()


async def _get_gemini_response_stream(
    system_prompt: str,
    history: list[dict],
    user_message: str,
) -> AsyncIterator[str]:
    cached_content_name = get_cached_content(system_prompt, "models/gemini-2.5-flash")
    if cached_content_name:
        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            cached_content=cached_content_name,
            generation_config=genai.GenerationConfig(
                max_output_tokens=120,
                temperature=0.7,
                top_p=0.9,
            ),
        )
    else:
        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            system_instruction=system_prompt,
            generation_config=genai.GenerationConfig(
                max_output_tokens=120,
                temperature=0.7,
                top_p=0.9,
            ),
        )
    chat = model.start_chat(history=history)

    buffer = ""
    async for chunk in await chat.send_message_async(user_message, stream=True):
        token = chunk.text
        if not token:
            continue
        buffer += token

        while True:
            idx = _find_sentence_end(buffer)
            words = buffer.split()
            if idx == -1 and len(words) >= 18:
                split_word_count = 18
                target_words = words[:split_word_count]
                split_text = " ".join(target_words)
                idx = buffer.find(split_text) + len(split_text) - 1
            
            if idx == -1:
                break
            sentence = buffer[: idx + 1].strip()
            buffer = buffer[idx + 1 :].lstrip()
            if sentence:
                yield sentence

    if buffer.strip():
        yield buffer.strip()


async def get_response(
    system_prompt: str,
    history: list[dict],
    user_message: str,
) -> str:
    """Non-streaming fallback. Tries Groq first, then Gemini."""
    if settings.GROQ_API_KEY:
        try:
            logger.info("Attempting response generation via Groq...")
            client = get_groq_client()
            if client:
                messages = _convert_history_to_messages(system_prompt, history, user_message)
                completion = await client.chat.completions.create(
                    model="llama-3.3-70b-versatile",
                    messages=messages,
                    temperature=0.7,
                    max_tokens=120,
                    top_p=0.9,
                )
                return completion.choices[0].message.content.strip()
        except Exception as e:
            logger.warning(f"Groq get_response failed, falling back to Gemini: {e}")

    # Gemini fallback
    logger.info("Running response generation via Gemini...")
    cached_content_name = get_cached_content(system_prompt, "models/gemini-2.5-flash")
    if cached_content_name:
        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            cached_content=cached_content_name,
            generation_config=genai.GenerationConfig(
                max_output_tokens=120,
                temperature=0.7,
                top_p=0.9,
            ),
        )
    else:
        model = genai.GenerativeModel(
            model_name="gemini-2.5-flash",
            system_instruction=system_prompt,
            generation_config=genai.GenerationConfig(
                max_output_tokens=120,
                temperature=0.7,
                top_p=0.9,
            ),
        )
    chat = model.start_chat(history=history)
    response = await chat.send_message_async(user_message)
    return response.text.strip()


def _find_sentence_end(text: str) -> int:
    for i, ch in enumerate(text):
        if ch in ".!?":
            next_i = i + 1
            if next_i >= len(text) or text[next_i] in (" ", "\n", "\t"):
                return i
    return -1


async def score_call(transcript: str) -> dict:
    """
    After a call ends, score the lead using the full transcript.
    """
    prompt = f"""
You are a lead qualification expert. Analyze this sales call transcript and return JSON.

TRANSCRIPT:
{transcript}

Return ONLY valid JSON with this exact structure:
{{
  "score": "hot" | "warm" | "cold",
  "interested": true | false,
  "agreed_to_meeting": true | false,
  "key_objection": "string or null",
  "website_issue_mentioned": true | false,
  "reason": "one sentence explaining the score"
}}

Scoring rubric:
- hot: clearly interested, asked about price/timeline, agreed to meeting
- warm: showed interest, asked questions, didn't say no definitively
- cold: no interest, hung up, said not interested, or was very negative
"""

    if settings.GROQ_API_KEY:
        try:
            logger.info("Attempting scoring via Groq...")
            client = get_groq_client()
            if client:
                completion = await client.chat.completions.create(
                    model="llama-3.3-70b-versatile",
                    messages=[
                        {"role": "system", "content": "You are a lead qualification expert."},
                        {"role": "user", "content": prompt}
                    ],
                    response_format={"type": "json_object"},
                    max_tokens=300,
                )
                import json
                return json.loads(completion.choices[0].message.content)
        except Exception as e:
            logger.warning(f"Groq scoring failed, falling back to Gemini: {e}")

    logger.info("Running scoring via Gemini...")
    model = genai.GenerativeModel(
        model_name="gemini-2.5-flash",
        generation_config=genai.GenerationConfig(
            response_mime_type="application/json",
            max_output_tokens=300,
        ),
    )
    response = await model.generate_content_async(prompt)
    import json
    try:
        return json.loads(response.text)
    except Exception:
        return {"score": "cold", "interested": False, "agreed_to_meeting": False,
                "key_objection": None, "website_issue_mentioned": False, "reason": "Could not parse"}
