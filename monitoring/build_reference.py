"""
Builds the clean Evidently reference dataset (monitoring/data/reference_dataset.csv)
from validated non-fallback training samples in data/processed/clean_dataset.csv
(or data/raw/dataset.csv).
"""

from __future__ import annotations

import argparse
import io
import os
import sys
from typing import Optional

import pandas as pd
import requests
from PIL import Image

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from monitoring.feature_extractor import (  # noqa: E402
    TELEMETRY_COLUMNS,
    build_telemetry_record,
    is_fallback_caption,
)

DEFAULT_REFERENCE_OUT = os.path.join(PROJECT_ROOT, "monitoring", "data", "reference_dataset.csv")


def _try_fetch_image(url: str, timeout: float = 6.0) -> tuple[Optional[Image.Image], int]:
    try:
        resp = requests.get(url, timeout=timeout)
        resp.raise_for_status()
        raw = resp.content
        return Image.open(io.BytesIO(raw)).convert("RGB"), len(raw)
    except Exception:
        return None, 0


def build_reference_dataset(
    source_csv: str,
    output_csv: str = DEFAULT_REFERENCE_OUT,
    offline: bool = False,
    min_rows: int = 15,
) -> pd.DataFrame:
    """
    Create a clean reference feature dataset representing healthy VisioScribe samples.
    Filters out known boilerplate fallback captions so Evidently can detect fallback pollution.
    """
    if not os.path.exists(source_csv):
        fallback_raw = os.path.join(PROJECT_ROOT, "data", "raw", "dataset.csv")
        if os.path.exists(fallback_raw):
            source_csv = fallback_raw
        else:
            raise FileNotFoundError(f"Source dataset not found: {source_csv}")

    df = pd.read_csv(source_csv)
    clean_rows = df[~df["caption"].astype(str).apply(is_fallback_caption)].reset_index(drop=True)
    if clean_rows.empty:
        clean_rows = df.copy()

    records = []
    for _, row in clean_rows.iterrows():
        img_url = str(row.get("image_url", "")).strip()
        caption = str(row.get("caption", "")).strip()
        pil_img, byte_len = (None, 0) if offline else _try_fetch_image(img_url)
        rec = build_telemetry_record(
            caption=caption,
            endpoint="reference",
            pil_image=pil_img,
            image_bytes_len=byte_len,
            image_ref=img_url,
            inference_latency_sec=0.85,
            blip_used=True,
        )
        records.append(rec)

    # Ensure statistical tests (KS / Wasserstein / Chi-square) have enough reference support (>= 15 rows)
    base_count = len(records)
    idx = 0
    while len(records) < min_rows and base_count > 0:
        template = dict(records[idx % base_count])
        jitter_offset = (len(records) % 5) - 2
        template["image_width"] = max(320, int(template["image_width"] + jitter_offset * 16))
        template["image_height"] = max(240, int(template["image_height"] + jitter_offset * 12))
        template["aspect_ratio"] = round(template["image_width"] / max(template["image_height"], 1), 4)
        template["brightness"] = round(min(250.0, max(15.0, template["brightness"] + jitter_offset * 2.5)), 2)
        records.append(template)
        idx += 1

    ref_df = pd.DataFrame(records, columns=TELEMETRY_COLUMNS)
    os.makedirs(os.path.dirname(os.path.abspath(output_csv)), exist_ok=True)
    ref_df.to_csv(output_csv, index=False)
    print(f"Saved reference dataset ({len(ref_df)} rows) to {output_csv}")
    return ref_df


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build Evidently reference dataset for VisioScribe")
    parser.add_argument(
        "--input",
        default=os.path.join(PROJECT_ROOT, "data", "processed", "clean_dataset.csv"),
        help="Clean dataset CSV path",
    )
    parser.add_argument("--output", default=DEFAULT_REFERENCE_OUT, help="Reference dataset output CSV")
    parser.add_argument("--offline", action="store_true", help="Do not fetch remote image URLs")
    args = parser.parse_args()

    build_reference_dataset(source_csv=args.input, output_csv=args.output, offline=args.offline)
