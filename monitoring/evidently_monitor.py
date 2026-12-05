"""
VisioScribe Evidently AI Drift & Data Quality Monitor
Compares reference features against live production inference logs (or raw retraining
dataset CSV), generates an interactive HTML report + JSON metrics summary, and
optionally logs drift telemetry and artifacts to DagsHub MLflow.
"""

from __future__ import annotations

import argparse
import io
import json
import os
import sys
import time
from datetime import datetime, timezone
from typing import Any, Dict, Optional

import numpy as np
import pandas as pd
import requests
from dotenv import load_dotenv
from evidently import DataDefinition, Dataset, Report
from evidently.presets import DataDriftPreset, DataSummaryPreset
from PIL import Image

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

load_dotenv(os.path.join(PROJECT_ROOT, ".env"))

from monitoring.build_reference import DEFAULT_REFERENCE_OUT, build_reference_dataset  # noqa: E402
from monitoring.feature_extractor import (  # noqa: E402
    MONITORED_CATEGORICAL_COLUMNS,
    MONITORED_COLUMNS,
    MONITORED_NUMERIC_COLUMNS,
    TELEMETRY_COLUMNS,
    build_telemetry_record,
    is_fallback_caption,
)
from monitoring.inference_logger import DEFAULT_LOG_PATH  # noqa: E402

DEFAULT_HTML_REPORT = os.path.join(PROJECT_ROOT, "monitoring", "reports", "evidently_drift_report.html")
DEFAULT_JSON_REPORT = os.path.join(PROJECT_ROOT, "monitoring", "reports", "evidently_metrics.json")
DEFAULT_RAW_DATASET = os.path.join(PROJECT_ROOT, "data", "raw", "dataset.csv")


def _try_fetch_image(url: str, timeout: float = 5.0) -> tuple[Optional[Image.Image], int]:
    try:
        resp = requests.get(url, timeout=timeout)
        resp.raise_for_status()
        raw = resp.content
        return Image.open(io.BytesIO(raw)).convert("RGB"), len(raw)
    except Exception:
        return None, 0


def _dataset_csv_to_features(csv_path: str, offline: bool = False) -> pd.DataFrame:
    """Convert raw (image_url, caption) dataset CSV into structured monitoring features."""
    df = pd.read_csv(csv_path)
    records = []
    for _, row in df.iterrows():
        img_url = str(row.get("image_url", row.get("image", ""))).strip()
        caption = str(row.get("caption", "")).strip()
        pil_img, byte_len = (None, 0) if offline else _try_fetch_image(img_url)
        records.append(
            build_telemetry_record(
                caption=caption,
                endpoint="dataset_audit",
                pil_image=pil_img,
                image_bytes_len=byte_len,
                image_ref=img_url,
                inference_latency_sec=0.0,
                blip_used=not is_fallback_caption(caption),
            )
        )
    return pd.DataFrame(records, columns=TELEMETRY_COLUMNS)


def _prepare_dataframe_types(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    for col in MONITORED_NUMERIC_COLUMNS:
        out[col] = pd.to_numeric(out[col], errors="coerce").fillna(0.0).astype(float)
    for col in MONITORED_CATEGORICAL_COLUMNS:
        out[col] = out[col].fillna("unknown").astype(str)
    return out


def _parse_evidently_snapshot(snapshot_dict: Dict[str, Any], current_df: pd.DataFrame, mode: str) -> Dict[str, Any]:
    """Extract clean drift summary & quality ratios from Evidently 0.7+ Snapshot dict."""
    drift_share = 0.0
    drifted_columns_count = 0
    drift_threshold_share = 0.3
    column_drift: Dict[str, Dict[str, Any]] = {}

    for metric in snapshot_dict.get("metrics", []):
        cfg = metric.get("config", {})
        mtype = cfg.get("type", "")
        val = metric.get("value")

        if mtype.endswith("DriftedColumnsCount") and isinstance(val, dict):
            drifted_columns_count = int(round(float(val.get("count", 0.0))))
            drift_share = round(float(val.get("share", 0.0)), 4)
            drift_threshold_share = float(cfg.get("drift_share", 0.3))

        elif mtype.endswith("ValueDrift") and val is not None:
            col = str(cfg.get("column", ""))
            method = str(cfg.get("method", ""))
            threshold = float(cfg.get("threshold", 0.05))
            numeric_val = float(val) if not np.isnan(float(val)) else 1.0

            if "p_value" in method.lower():
                is_drifted = numeric_val < threshold
                # Convert p-value into intuitive [0, 1] drift confidence score (1.0 = max drift)
                drift_score = round(max(0.0, min(1.0, 1.0 - numeric_val)), 6)
                p_value = round(numeric_val, 6)
            else:
                is_drifted = numeric_val > threshold
                drift_score = round(numeric_val, 6)
                p_value = None

            column_drift[col] = {
                "method": method,
                "threshold": threshold,
                "raw_value": round(numeric_val, 6),
                "p_value": p_value,
                "drift_score": drift_score,
                "drifted": bool(is_drifted),
            }

    total_rows = len(current_df)
    fallback_vals = pd.to_numeric(current_df["is_fallback"], errors="coerce").fillna(0.0)
    fallback_ratio = round(float(fallback_vals.mean()), 4) if total_rows > 0 else 0.0
    if total_rows > 0 and "caption" in current_df.columns:
        unique_captions = current_df["caption"].astype(str).nunique()
        duplicate_ratio = round(1.0 - (unique_captions / max(total_rows, 1)), 4)
    else:
        duplicate_ratio = 0.0

    short_caption_ratio = (
        round(float((current_df["caption_word_count"].astype(float) < 4).mean()), 4)
        if total_rows > 0
        else 0.0
    )

    # Dataset drift triggers if Evidently column share exceeds threshold OR fallback pollution > 20%
    dataset_drift_detected = bool(
        (drift_share >= drift_threshold_share) or (fallback_ratio > 0.20)
    )

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "unix_timestamp": round(time.time(), 2),
        "mode": mode,
        "current_rows": int(total_rows),
        "monitored_columns_count": len(MONITORED_COLUMNS),
        "dataset_drift_detected": dataset_drift_detected,
        "drift_share": drift_share,
        "drifted_columns_count": drifted_columns_count,
        "fallback_caption_ratio": fallback_ratio,
        "duplicate_caption_ratio": duplicate_ratio,
        "short_caption_ratio": short_caption_ratio,
        "mean_caption_word_count": round(float(current_df["caption_word_count"].astype(float).mean()), 2)
        if total_rows > 0
        else 0.0,
        "mean_image_brightness": round(float(current_df["brightness"].astype(float).mean()), 2)
        if total_rows > 0
        else 0.0,
        "columns": column_drift,
    }


def _log_to_mlflow(summary: Dict[str, Any], html_report_path: str, json_report_path: str) -> None:
    """Log Evidently drift summary metrics and HTML report artifact to DagsHub MLflow."""
    try:
        import mlflow

        repo_owner = os.getenv("DAGSHUB_REPO_OWNER", "shoaib-asiff")
        token = os.getenv("DAGSHUB_TOKEN", "")
        tracking_uri = os.getenv("MLFLOW_TRACKING_URI", "https://dagshub.com/shoaib-asiff/VisioScribe.mlflow")
        experiment_name = os.getenv("MLFLOW_MONITORING_EXPERIMENT", "visioscribe-training")

        if token and repo_owner:
            os.environ["MLFLOW_TRACKING_USERNAME"] = repo_owner
            os.environ["MLFLOW_TRACKING_PASSWORD"] = token

        mlflow.set_tracking_uri(tracking_uri)
        mlflow.set_experiment(experiment_name)

        with mlflow.start_run(run_name=f"evidently-drift-{summary['mode']}"):
            mlflow.log_params(
                {
                    "monitor_mode": summary["mode"],
                    "current_rows": summary["current_rows"],
                    "monitored_columns": summary["monitored_columns_count"],
                }
            )
            mlflow.log_metrics(
                {
                    "dataset_drift_detected": 1.0 if summary["dataset_drift_detected"] else 0.0,
                    "drift_share": summary["drift_share"],
                    "drifted_columns_count": float(summary["drifted_columns_count"]),
                    "fallback_caption_ratio": summary["fallback_caption_ratio"],
                    "duplicate_caption_ratio": summary["duplicate_caption_ratio"],
                }
            )
            if os.path.exists(html_report_path):
                mlflow.log_artifact(html_report_path, artifact_path="evidently_monitoring")
            if os.path.exists(json_report_path):
                mlflow.log_artifact(json_report_path, artifact_path="evidently_monitoring")
            print("Logged Evidently drift metrics & HTML report to DagsHub MLflow.")
    except Exception as exc:
        print(f"MLflow drift logging skipped: {exc}")


def run_evidently_monitoring(
    mode: str = "production",
    reference_path: str = DEFAULT_REFERENCE_OUT,
    production_logs_path: str = DEFAULT_LOG_PATH,
    dataset_path: str = DEFAULT_RAW_DATASET,
    html_output: str = DEFAULT_HTML_REPORT,
    json_output: str = DEFAULT_JSON_REPORT,
    offline: bool = False,
    log_mlflow: bool = False,
) -> Dict[str, Any]:
    """Run Evidently DataSummaryPreset + DataDriftPreset and persist HTML + JSON outputs."""
    if not os.path.exists(reference_path):
        clean_csv = os.path.join(PROJECT_ROOT, "data", "processed", "clean_dataset.csv")
        build_reference_dataset(source_csv=clean_csv, output_csv=reference_path, offline=offline)

    ref_df = pd.read_csv(reference_path)

    effective_mode = mode
    if mode == "production":
        if os.path.exists(production_logs_path) and os.path.getsize(production_logs_path) > 0:
            curr_df = pd.read_csv(production_logs_path)
            if "endpoint" in curr_df.columns:
                caption_rows = curr_df[curr_df["endpoint"].isin(["/caption", "/predict"])]
                if not caption_rows.empty:
                    curr_df = caption_rows.reset_index(drop=True)
        elif os.path.exists(dataset_path):
            # Bootstrap from current raw dataset until live traffic arrives
            effective_mode = "dataset_bootstrap"
            curr_df = _dataset_csv_to_features(dataset_path, offline=offline)
        else:
            # Fresh cloud container with no DVC raw CSV or live traffic yet
            effective_mode = "reference_bootstrap"
            curr_df = ref_df.copy()
    elif os.path.exists(dataset_path):
        curr_df = _dataset_csv_to_features(dataset_path, offline=offline)
    else:
        effective_mode = "reference_bootstrap"
        curr_df = ref_df.copy()

    if curr_df.empty:
        curr_df = ref_df.head(5).copy()

    ref_clean = _prepare_dataframe_types(ref_df)
    curr_clean = _prepare_dataframe_types(curr_df)

    data_def = DataDefinition(
        numerical_columns=MONITORED_NUMERIC_COLUMNS,
        categorical_columns=MONITORED_CATEGORICAL_COLUMNS,
    )

    ref_ds = Dataset.from_pandas(ref_clean[MONITORED_COLUMNS], data_definition=data_def)
    curr_ds = Dataset.from_pandas(curr_clean[MONITORED_COLUMNS], data_definition=data_def)

    report = Report(
        metrics=[
            DataSummaryPreset(),
            DataDriftPreset(drift_share=0.3),
        ]
    )
    snapshot = report.run(reference_data=ref_ds, current_data=curr_ds)

    os.makedirs(os.path.dirname(os.path.abspath(html_output)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(json_output)), exist_ok=True)

    snapshot.save_html(html_output)
    summary = _parse_evidently_snapshot(snapshot.dict(), current_df=curr_clean, mode=effective_mode)

    with open(json_output, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    if log_mlflow:
        _log_to_mlflow(summary, html_report_path=html_output, json_report_path=json_output)

    print(
        f"Evidently report complete [{effective_mode}]: "
        f"drift_detected={summary['dataset_drift_detected']}, "
        f"drift_share={summary['drift_share']:.2%}, "
        f"fallback_ratio={summary['fallback_caption_ratio']:.2%}"
    )
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run Evidently AI drift & quality monitoring for VisioScribe")
    parser.add_argument(
        "--mode",
        choices=["production", "dataset"],
        default="production",
        help="Compare reference against live production_logs.csv ('production') or data/raw/dataset.csv ('dataset')",
    )
    parser.add_argument("--reference", default=DEFAULT_REFERENCE_OUT, help="Reference dataset CSV")
    parser.add_argument("--logs", default=DEFAULT_LOG_PATH, help="Production inference logs CSV")
    parser.add_argument("--dataset", default=DEFAULT_RAW_DATASET, help="Raw dataset CSV for dataset mode")
    parser.add_argument("--html", default=DEFAULT_HTML_REPORT, help="Output HTML report path")
    parser.add_argument("--json", default=DEFAULT_JSON_REPORT, help="Output JSON metrics path")
    parser.add_argument("--offline", action="store_true", help="Skip downloading remote image URLs")
    parser.add_argument("--log-mlflow", action="store_true", help="Log report & metrics to DagsHub MLflow")
    args = parser.parse_args()

    run_evidently_monitoring(
        mode=args.mode,
        reference_path=args.reference,
        production_logs_path=args.logs,
        dataset_path=args.dataset,
        html_output=args.html,
        json_output=args.json,
        offline=args.offline,
        log_mlflow=args.log_mlflow,
    )
