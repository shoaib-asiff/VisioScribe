"""
Thread-safe inference telemetry logger for VisioScribe.
Appends structured image & caption feature records to monitoring/data/production_logs.csv.
"""

from __future__ import annotations

import csv
import os
import threading
from typing import Any, Dict, Optional

from PIL import Image

from monitoring.feature_extractor import TELEMETRY_COLUMNS, build_telemetry_record

_WRITE_LOCK = threading.Lock()

DEFAULT_LOG_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "data", "production_logs.csv")
)


def log_inference_event(
    caption: str,
    endpoint: str = "/caption",
    pil_image: Optional[Image.Image] = None,
    image_bytes_len: int = 0,
    image_ref: str = "",
    inference_latency_sec: float = 0.0,
    blip_used: bool = False,
    log_path: Optional[str] = None,
) -> Dict[str, Any]:
    """Extract features and append a single telemetry row to production_logs.csv."""
    target_path = log_path or os.getenv("PRODUCTION_LOGS_PATH", DEFAULT_LOG_PATH)
    record = build_telemetry_record(
        caption=caption,
        endpoint=endpoint,
        pil_image=pil_image,
        image_bytes_len=image_bytes_len,
        image_ref=image_ref,
        inference_latency_sec=inference_latency_sec,
        blip_used=blip_used,
    )

    os.makedirs(os.path.dirname(os.path.abspath(target_path)), exist_ok=True)

    with _WRITE_LOCK:
        file_exists = os.path.exists(target_path) and os.path.getsize(target_path) > 0
        with open(target_path, mode="a", newline="", encoding="utf-8") as csvfile:
            writer = csv.DictWriter(csvfile, fieldnames=TELEMETRY_COLUMNS)
            if not file_exists:
                writer.writeheader()
            writer.writerow(record)

    return record
