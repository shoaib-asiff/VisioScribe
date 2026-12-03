"""
VisioScribe - OpenRouter Client Helper
Interacts with OpenRouter free LLMs to generate/enhance captions from image URLs.
"""

import logging
import os
import requests
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

OPEN_ROUTER_API_KEY = os.getenv("OPEN_ROUTER_API_KEY", "")
OPEN_ROUTER_MODEL = os.getenv("OPEN_ROUTER_MODEL", "nvidia/nemotron-nano-12b-v2-vl:free")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

VISION_FALLBACK_MODELS = [
    "google/gemma-4-26b-a4b-it:free",
    "google/gemma-4-31b-it:free",
    "particle-ai/particle-1:free",
]


def _extract_clean_content(result: dict) -> str:
    choices = result.get("choices") or []
    if not choices:
        return ""
    message = choices[0].get("message") or {}
    raw_content = message.get("content")
    if not isinstance(raw_content, str):
        return ""
    clean = raw_content.strip().replace('"', "").replace("'", "").strip()
    if clean.lower().startswith("caption:"):
        clean = clean[8:].strip()
    return clean


def generate_caption_with_meta(image_url: str, fallback_caption: str = "") -> tuple[str, str]:
    """
    Generate a descriptive caption from an image URL using a free LLM on OpenRouter.
    Returns (caption, status) where status is 'success' or 'fallback'.
    """
    api_key = os.getenv("OPEN_ROUTER_API_KEY", OPEN_ROUTER_API_KEY).strip()
    configured_model = os.getenv("OPEN_ROUTER_MODEL", OPEN_ROUTER_MODEL).strip()

    if not api_key:
        logger.warning("OPEN_ROUTER_API_KEY not configured. Using fallback caption.")
        return (fallback_caption or "a high-resolution photograph of a natural scene"), "fallback"

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://dagshub.com/shoaib-asiff/VisioScribe",
        "X-Title": "VisioScribe",
    }

    prompt_messages = [
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": (
                        "Provide a concise, accurate, and descriptive caption (one single sentence, under 25 words) "
                        "for this image for an image captioning dataset. Do NOT include prefixes like 'Caption:' or quotes."
                    ),
                },
                {
                    "type": "image_url",
                    "image_url": {"url": image_url},
                },
            ],
        }
    ]

    candidate_models = [configured_model] + [m for m in VISION_FALLBACK_MODELS if m != configured_model]

    for candidate_model in candidate_models:
        payload = {
            "model": candidate_model,
            "messages": prompt_messages,
            "max_tokens": 100,
            "temperature": 0.4,
        }
        try:
            response = requests.post(OPENROUTER_URL, headers=headers, json=payload, timeout=20)
            if response.status_code == 200:
                clean_caption = _extract_clean_content(response.json())
                if clean_caption:
                    logger.info("Successfully generated caption from OpenRouter (%s): %s", candidate_model, clean_caption)
                    return clean_caption, "success"
                logger.warning("OpenRouter (%s) returned empty/null content.", candidate_model)
            else:
                logger.warning("OpenRouter (%s) returned status %s: %s", candidate_model, response.status_code, response.text[:200])
        except Exception as exc:
            logger.warning("OpenRouter vision request failed (%s): %s", candidate_model, exc)

    # Attempt 2: Text prompt enhancement (if vision request failed)
    if fallback_caption:
        text_payload = {
            "model": configured_model,
            "messages": [
                {
                    "role": "user",
                    "content": (
                        f"Refine and enhance this image description into a single polished, descriptive sentence: "
                        f"'{fallback_caption}'. Reply only with the caption text."
                    ),
                }
            ],
            "max_tokens": 60,
        }
        try:
            resp = requests.post(OPENROUTER_URL, headers=headers, json=text_payload, timeout=15)
            if resp.status_code == 200:
                clean = _extract_clean_content(resp.json())
                if clean:
                    return clean, "success"
        except Exception as exc:
            logger.warning("OpenRouter text enhancement fallback failed: %s", exc)

    return (fallback_caption or "a photographic capture of an object in view"), "fallback"


def generate_caption_from_url(image_url: str, fallback_caption: str = "") -> str:
    """Backwards-compatible wrapper returning only the caption string."""
    caption, _ = generate_caption_with_meta(image_url, fallback_caption=fallback_caption)
    return caption
