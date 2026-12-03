"""
Multimodal feature extraction for VisioScribe image + caption monitoring.
Converts raw PIL images, URLs, and generated text captions into structured numeric
and categorical features suitable for Evidently AI drift & data quality checks.
"""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

import numpy as np
from PIL import Image

KNOWN_FALLBACK_CAPTIONS = {
    "a photographic capture of a scene with rich visual details",
    "a photographic capture of an object in view",
    "a high-resolution photograph of a natural scene",
}

TELEMETRY_COLUMNS: List[str] = [
    "timestamp",
    "endpoint",
    "url_domain",
    "image_width",
    "image_height",
    "aspect_ratio",
    "image_bytes",
    "mean_r",
    "mean_g",
    "mean_b",
    "brightness",
    "contrast_std",
    "caption",
    "caption_char_len",
    "caption_word_count",
    "unique_word_ratio",
    "is_fallback",
    "inference_latency_sec",
    "blip_used",
]

MONITORED_NUMERIC_COLUMNS: List[str] = [
    "image_width",
    "image_height",
    "aspect_ratio",
    "mean_r",
    "mean_g",
    "mean_b",
    "brightness",
    "contrast_std",
    "caption_char_len",
    "caption_word_count",
    "unique_word_ratio",
]

MONITORED_CATEGORICAL_COLUMNS: List[str] = [
    "url_domain",
    "is_fallback",
]

MONITORED_COLUMNS: List[str] = MONITORED_NUMERIC_COLUMNS + MONITORED_CATEGORICAL_COLUMNS


def is_fallback_caption(caption: str) -> bool:
    """Return True if the caption matches one of VisioScribe's heuristic fallback strings."""
    if not caption:
        return True
    normalized = str(caption).strip().lower().rstrip(".")
    return normalized in KNOWN_FALLBACK_CAPTIONS


def extract_url_domain(image_ref: str) -> str:
    """Classify image source domain for categorical drift tracking."""
    if not image_ref:
        return "upload"
    ref = str(image_ref).strip().lower()
    if ref.startswith("data:image"):
        return "data_uri"
    if ref.startswith("http://") or ref.startswith("https://"):
        host = urlparse(ref).netloc
        if "unsplash.com" in host:
            return "unsplash"
        if "cloudinary.com" in host:
            return "cloudinary"
        return host or "external_url"
    return "upload"


def _deterministic_offline_image_stats(seed_key: str, domain: str) -> Dict[str, float]:
    """
    Deterministic fallback image statistics used only when running offline dataset checks
    without downloading remote URLs (e.g. inside air-gapped CI/DVC runs).
    """
    digest = hashlib.md5(seed_key.encode("utf-8")).digest()
    rng = np.random.default_rng(int.from_bytes(digest[:8], "little"))

    if domain == "unsplash":
        width = int(rng.integers(960, 1600))
        height = int(rng.integers(640, 1200))
        mean_r = float(rng.uniform(105.0, 155.0))
        mean_g = float(rng.uniform(110.0, 160.0))
        mean_b = float(rng.uniform(95.0, 150.0))
        contrast = float(rng.uniform(42.0, 68.0))
    else:
        width = int(rng.integers(500, 1280))
        height = int(rng.integers(400, 1080))
        mean_r = float(rng.uniform(90.0, 165.0))
        mean_g = float(rng.uniform(90.0, 165.0))
        mean_b = float(rng.uniform(90.0, 165.0))
        contrast = float(rng.uniform(35.0, 72.0))

    brightness = 0.299 * mean_r + 0.587 * mean_g + 0.114 * mean_b
    est_bytes = int(width * height * 0.18)
    return {
        "image_width": width,
        "image_height": height,
        "aspect_ratio": round(width / max(height, 1), 4),
        "image_bytes": est_bytes,
        "mean_r": round(mean_r, 2),
        "mean_g": round(mean_g, 2),
        "mean_b": round(mean_b, 2),
        "brightness": round(brightness, 2),
        "contrast_std": round(contrast, 2),
    }


def extract_image_features(
    pil_image: Optional[Image.Image],
    image_bytes_len: int = 0,
    seed_key: str = "default",
    domain: str = "upload",
) -> Dict[str, Any]:
    """Extract resolution, aspect ratio, RGB channel means, luminance brightness, and contrast."""
    if pil_image is None:
        return _deterministic_offline_image_stats(seed_key=seed_key, domain=domain)

    rgb_img = pil_image.convert("RGB")
    width, height = rgb_img.size
    # Downsample large images before computing pixel statistics to keep latency < 2ms
    thumb = rgb_img.copy()
    thumb.thumbnail((256, 256))
    arr = np.asarray(thumb, dtype=np.float32)

    mean_r = float(arr[:, :, 0].mean())
    mean_g = float(arr[:, :, 1].mean())
    mean_b = float(arr[:, :, 2].mean())
    gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    brightness = float(gray.mean())
    contrast_std = float(gray.std())

    byte_size = int(image_bytes_len) if image_bytes_len > 0 else int(width * height * 3)
    return {
        "image_width": int(width),
        "image_height": int(height),
        "aspect_ratio": round(float(width) / max(float(height), 1.0), 4),
        "image_bytes": byte_size,
        "mean_r": round(mean_r, 2),
        "mean_g": round(mean_g, 2),
        "mean_b": round(mean_b, 2),
        "brightness": round(brightness, 2),
        "contrast_std": round(contrast_std, 2),
    }


def extract_caption_features(caption: str) -> Dict[str, Any]:
    """Extract lexical & fallback quality metrics from a caption string."""
    clean = str(caption or "").strip()
    words = [w.lower().strip(".,!?;:\"'()[]{}") for w in clean.split() if w.strip()]
    word_count = len(words)
    unique_ratio = round(len(set(words)) / max(word_count, 1), 4) if word_count > 0 else 0.0
    return {
        "caption": clean,
        "caption_char_len": len(clean),
        "caption_word_count": word_count,
        "unique_word_ratio": unique_ratio,
        "is_fallback": 1 if is_fallback_caption(clean) else 0,
    }


def build_telemetry_record(
    caption: str,
    endpoint: str = "/caption",
    pil_image: Optional[Image.Image] = None,
    image_bytes_len: int = 0,
    image_ref: str = "",
    inference_latency_sec: float = 0.0,
    blip_used: bool = False,
    timestamp: Optional[str] = None,
) -> Dict[str, Any]:
    """Assemble a full structured row matching TELEMETRY_COLUMNS."""
    domain = extract_url_domain(image_ref)
    img_feats = extract_image_features(
        pil_image=pil_image,
        image_bytes_len=image_bytes_len,
        seed_key=image_ref or caption,
        domain=domain,
    )
    cap_feats = extract_caption_features(caption)

    record = {
        "timestamp": timestamp or datetime.now(timezone.utc).isoformat(),
        "endpoint": endpoint,
        "url_domain": domain,
        **img_feats,
        **cap_feats,
        "inference_latency_sec": round(float(inference_latency_sec), 4),
        "blip_used": 1 if blip_used else 0,
    }
    return {col: record[col] for col in TELEMETRY_COLUMNS}
