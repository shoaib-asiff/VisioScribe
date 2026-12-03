"""
Prometheus metrics registry for VisioScribe Flask Model_Backend.
Exports HTTP service metrics, BLIP inference telemetry, image/caption distributions,
external dependency health (OpenRouter, DagsHub S3), and Evidently drift gauges.
"""

from __future__ import annotations

import json
import os
from typing import Any, Dict

from prometheus_client import CONTENT_TYPE_LATEST, Counter, Gauge, Histogram, generate_latest

# 1. HTTP Service Metrics
MODEL_REQUESTS_TOTAL = Counter(
    "visioscribe_model_requests_total",
    "Total HTTP requests handled by VisioScribe Model_Backend",
    ["endpoint", "method", "status"],
)

MODEL_REQUEST_DURATION_SECONDS = Histogram(
    "visioscribe_model_request_duration_seconds",
    "HTTP request latency in seconds for VisioScribe Model_Backend",
    ["endpoint"],
    buckets=(0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0, 20.0, 45.0),
)

MODEL_IN_PROGRESS_REQUESTS = Gauge(
    "visioscribe_model_in_progress_requests",
    "Currently active HTTP requests in VisioScribe Model_Backend",
    ["endpoint"],
)

# 2. BLIP Model & Multimodal Input/Output Quality Metrics
BLIP_LOADED_GAUGE = Gauge(
    "visioscribe_blip_loaded",
    "Whether Salesforce BLIP weights are currently loaded in memory (1=yes, 0=no)",
)

BLIP_INFERENCE_DURATION_SECONDS = Histogram(
    "visioscribe_blip_inference_duration_seconds",
    "Pure PyTorch BLIP forward generation time in seconds",
    buckets=(0.1, 0.25, 0.5, 1.0, 2.0, 4.0, 8.0, 15.0, 30.0),
)

CAPTION_FALLBACK_TOTAL = Counter(
    "visioscribe_caption_fallback_total",
    "Total number of times a heuristic fallback caption was emitted",
    ["source"],  # blip | openrouter
)

CAPTION_WORD_COUNT = Histogram(
    "visioscribe_caption_word_count",
    "Distribution of generated caption word counts",
    buckets=(2, 4, 6, 8, 10, 12, 16, 20, 25, 35),
)

CAPTION_CHAR_LENGTH = Histogram(
    "visioscribe_caption_char_length",
    "Distribution of generated caption character lengths",
    buckets=(15, 30, 45, 60, 80, 100, 140, 200, 300),
)

INPUT_IMAGE_BYTES = Histogram(
    "visioscribe_input_image_bytes",
    "Uploaded image payload size in bytes",
    buckets=(10_000, 50_000, 150_000, 500_000, 1_000_000, 3_000_000, 8_000_000),
)

INPUT_IMAGE_WIDTH = Histogram(
    "visioscribe_input_image_width_pixels",
    "Uploaded image width in pixels",
    buckets=(128, 256, 512, 768, 1024, 1440, 1920, 3840),
)

INPUT_IMAGE_HEIGHT = Histogram(
    "visioscribe_input_image_height_pixels",
    "Uploaded image height in pixels",
    buckets=(128, 256, 512, 768, 1024, 1440, 1920, 2160),
)

INPUT_IMAGE_BRIGHTNESS = Histogram(
    "visioscribe_input_image_brightness",
    "Mean grayscale luminance (0-255) of uploaded images",
    buckets=(15, 35, 60, 90, 120, 150, 180, 210, 240, 255),
)

# 3. Dataset Feedback Loop & External Dependencies
OPENROUTER_REQUESTS_TOTAL = Counter(
    "visioscribe_openrouter_requests_total",
    "OpenRouter caption enrichment outcomes",
    ["status"],  # success | fallback | error
)

OPENROUTER_LATENCY_SECONDS = Histogram(
    "visioscribe_openrouter_latency_seconds",
    "Latency of OpenRouter LLM API calls in seconds",
    buckets=(0.25, 0.5, 1.0, 2.0, 5.0, 10.0, 20.0),
)

DAGSHUB_S3_SYNC_TOTAL = Counter(
    "visioscribe_dagshub_s3_sync_total",
    "DagsHub S3 dataset synchronization outcomes",
    ["status"],  # success | local_only | error
)

DATASET_TOTAL_ROWS = Gauge(
    "visioscribe_dataset_total_rows",
    "Current total rows in VisioScribe dataset.csv",
)

# 4. Evidently AI Drift & Data Quality Gauges
EVIDENTLY_DRIFT_DETECTED = Gauge(
    "visioscribe_evidently_dataset_drift_detected",
    "1 if Evidently detected dataset-level drift or severe fallback pollution, else 0",
)

EVIDENTLY_DRIFT_SHARE = Gauge(
    "visioscribe_evidently_drift_share",
    "Fraction (0.0 to 1.0) of monitored columns flagged as drifted by Evidently",
)

EVIDENTLY_DRIFTED_COLUMNS_COUNT = Gauge(
    "visioscribe_evidently_drifted_columns_count",
    "Count of monitored columns flagged as drifted by Evidently",
)

EVIDENTLY_COLUMN_DRIFT_SCORE = Gauge(
    "visioscribe_evidently_column_drift_score",
    "Normalized Evidently drift confidence score (0.0=no drift, 1.0=strong drift) per column",
    ["column"],
)

EVIDENTLY_COLUMN_DRIFTED = Gauge(
    "visioscribe_evidently_column_drifted",
    "Whether an individual column is currently drifted (1=drifted, 0=stable)",
    ["column"],
)

EVIDENTLY_FALLBACK_RATIO = Gauge(
    "visioscribe_evidently_fallback_caption_ratio",
    "Fraction (0.0 to 1.0) of evaluated rows containing boilerplate fallback captions",
)

EVIDENTLY_DUPLICATE_RATIO = Gauge(
    "visioscribe_evidently_duplicate_caption_ratio",
    "Fraction (0.0 to 1.0) of evaluated rows containing duplicate captions",
)

EVIDENTLY_LAST_RUN_TIMESTAMP = Gauge(
    "visioscribe_evidently_last_run_timestamp",
    "Unix timestamp of the most recent Evidently drift evaluation",
)


def sync_evidently_gauges(summary: Dict[str, Any]) -> None:
    """Update Prometheus gauges from an Evidently summary dictionary."""
    if not summary:
        return

    EVIDENTLY_DRIFT_DETECTED.set(1.0 if summary.get("dataset_drift_detected") else 0.0)
    EVIDENTLY_DRIFT_SHARE.set(float(summary.get("drift_share", 0.0)))
    EVIDENTLY_DRIFTED_COLUMNS_COUNT.set(float(summary.get("drifted_columns_count", 0.0)))
    EVIDENTLY_FALLBACK_RATIO.set(float(summary.get("fallback_caption_ratio", 0.0)))
    EVIDENTLY_DUPLICATE_RATIO.set(float(summary.get("duplicate_caption_ratio", 0.0)))
    if summary.get("unix_timestamp"):
        EVIDENTLY_LAST_RUN_TIMESTAMP.set(float(summary["unix_timestamp"]))

    for col_name, col_info in (summary.get("columns") or {}).items():
        EVIDENTLY_COLUMN_DRIFT_SCORE.labels(column=col_name).set(
            float(col_info.get("drift_score", 0.0))
        )
        EVIDENTLY_COLUMN_DRIFTED.labels(column=col_name).set(
            1.0 if col_info.get("drifted") else 0.0
        )


def hydrate_evidently_gauges_from_disk(json_path: str) -> bool:
    """Load persisted evidently_metrics.json if available and populate Prometheus gauges."""
    if not os.path.exists(json_path):
        return False
    try:
        with open(json_path, "r", encoding="utf-8") as f:
            summary = json.load(f)
        sync_evidently_gauges(summary)
        return True
    except Exception:
        return False


def render_prometheus_metrics() -> tuple[bytes, str]:
    """Return serialized Prometheus exposition payload and content-type."""
    return generate_latest(), CONTENT_TYPE_LATEST
