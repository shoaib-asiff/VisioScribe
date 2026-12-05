"""
VisioScribe - Model Inference & Dataset Sync Microservice (Flask Backend)
Exposes:
  - POST /caption, /predict  : Generates caption for uploaded image using BLIP model
  - POST /update-dataset     : Uses free LLM via OpenRouter to caption image URL and stores in DagsHub S3
  - GET  /health             : Health check status
  - GET  /metrics            : Prometheus exposition endpoint (service + ML + Evidently drift metrics)
  - POST /monitoring/refresh : Recomputes Evidently drift report & refreshes Prometheus gauges
  - GET  /monitoring/report  : Serves interactive Evidently HTML drift & data quality report
"""

import io
import logging
import os
import sys
import threading
import time
import pandas as pd
from dotenv import load_dotenv
from flask import Flask, Response, g, jsonify, request, send_file
from flask_cors import CORS
from PIL import Image

# Ensure project root and Model_Trainer are accessible for shared imports
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.abspath(os.path.join(current_dir, ".."))
trainer_dir = os.path.join(project_root, "Model_Trainer")

for path_entry in (project_root, trainer_dir, current_dir):
    if path_entry not in sys.path:
        sys.path.insert(0, path_entry)

load_dotenv(os.path.join(current_dir, ".env"), override=True)
load_dotenv(os.path.join(project_root, ".env"))
load_dotenv(os.path.join(trainer_dir, ".env"))

from dagshub_storage import append_sample_to_dagshub_s3  # noqa: E402
from metrics_registry import (  # noqa: E402
    BLIP_INFERENCE_DURATION_SECONDS,
    BLIP_LOADED_GAUGE,
    CAPTION_CHAR_LENGTH,
    CAPTION_FALLBACK_TOTAL,
    CAPTION_WORD_COUNT,
    DAGSHUB_S3_SYNC_TOTAL,
    DATASET_TOTAL_ROWS,
    INPUT_IMAGE_BRIGHTNESS,
    INPUT_IMAGE_BYTES,
    INPUT_IMAGE_HEIGHT,
    INPUT_IMAGE_WIDTH,
    MODEL_IN_PROGRESS_REQUESTS,
    MODEL_REQUEST_DURATION_SECONDS,
    MODEL_REQUESTS_TOTAL,
    OPENROUTER_LATENCY_SECONDS,
    OPENROUTER_REQUESTS_TOTAL,
    hydrate_evidently_gauges_from_disk,
    render_prometheus_metrics,
    sync_evidently_gauges,
)
from monitoring.evidently_monitor import (  # noqa: E402
    DEFAULT_HTML_REPORT,
    DEFAULT_JSON_REPORT,
    run_evidently_monitoring,
)
from monitoring.inference_logger import log_inference_event  # noqa: E402
from openrouter_client import generate_caption_with_meta  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("VisioScribe-ModelServer")

app = Flask(__name__)
CORS(app)

# Initialize BLIP Caption Generator state
blip_generator = None
blip_loaded = False
_inference_count = 0
_evidently_lock = threading.Lock()
AUTO_REFRESH_EVERY_N = int(os.getenv("EVIDENTLY_AUTO_REFRESH_EVERY_N", "5"))


def _init_monitoring_baseline() -> None:
    """Hydrate dataset row count and Evidently drift gauges at startup."""
    BLIP_LOADED_GAUGE.set(0)
    for candidate in (
        os.path.join(project_root, "data", "raw", "dataset.csv"),
        os.path.join(current_dir, "dataset.csv"),
    ):
        if os.path.exists(candidate):
            try:
                DATASET_TOTAL_ROWS.set(len(pd.read_csv(candidate)))
                break
            except Exception:
                pass

    if not hydrate_evidently_gauges_from_disk(DEFAULT_JSON_REPORT):
        try:
            summary = run_evidently_monitoring(mode="production", offline=True)
            sync_evidently_gauges(summary)
        except Exception as exc:
            logger.warning("Initial Evidently bootstrap skipped: %s", exc)


def _trigger_background_evidently_refresh() -> None:
    def _worker() -> None:
        if not _evidently_lock.acquire(blocking=False):
            return
        try:
            summary = run_evidently_monitoring(mode="production", offline=True)
            sync_evidently_gauges(summary)
        except Exception as exc:
            logger.warning("Background Evidently refresh failed: %s", exc)
        finally:
            _evidently_lock.release()

    threading.Thread(target=_worker, daemon=True).start()


_init_monitoring_baseline()


_blip_init_lock = threading.Lock()


def get_caption_generator():
    """Load CaptionGenerator from Model_Trainer (thread-safe)."""
    global blip_generator, blip_loaded
    if not blip_loaded:
        with _blip_init_lock:
            if not blip_loaded:
                try:
                    logger.info("Initializing BLIP CaptionGenerator from Model_Trainer...")
                    dagshub_owner = os.getenv("DAGSHUB_REPO_OWNER", "shoaib-asiff")
                    dagshub_token = os.getenv("DAGSHUB_TOKEN", "")
                    if dagshub_token:
                        os.environ.setdefault("MLFLOW_TRACKING_USERNAME", dagshub_owner)
                        os.environ.setdefault("MLFLOW_TRACKING_PASSWORD", dagshub_token)

                    from captiongenerator_model import CaptionGenerator

                    blip_generator = CaptionGenerator()
                    blip_generator.load_context({})
                    blip_loaded = True
                    BLIP_LOADED_GAUGE.set(1)
                    logger.info("BLIP CaptionGenerator initialized successfully.")
                except Exception as exc:
                    logger.warning(
                        "Could not initialize full BLIP weights (running with heuristic fallback): %s",
                        exc,
                    )
                    blip_loaded = False
                    BLIP_LOADED_GAUGE.set(0)
    return blip_generator


if os.getenv("SKIP_BLIP_LOAD", "").lower() not in ("1", "true", "yes") and os.getenv(
    "PRELOAD_BLIP", "1"
).lower() in ("1", "true", "yes"):
    # Load BLIP in background so Gunicorn binds :5001 immediately for App Runner / ALB health checks
    threading.Thread(target=get_caption_generator, daemon=True).start()


@app.before_request
def _before_request_metrics():
    if request.path == "/metrics":
        return
    g.req_start_time = time.perf_counter()
    MODEL_IN_PROGRESS_REQUESTS.labels(endpoint=request.path).inc()


@app.after_request
def _after_request_metrics(response):
    if request.path == "/metrics":
        return response
    elapsed = time.perf_counter() - getattr(g, "req_start_time", time.perf_counter())
    MODEL_IN_PROGRESS_REQUESTS.labels(endpoint=request.path).dec()
    MODEL_REQUEST_DURATION_SECONDS.labels(endpoint=request.path).observe(elapsed)
    MODEL_REQUESTS_TOTAL.labels(
        endpoint=request.path,
        method=request.method,
        status=str(response.status_code),
    ).inc()
    return response


@app.route("/", methods=["GET"])
@app.route("/health", methods=["GET"])
def health_check():
    """Health check endpoint."""
    return jsonify({
        "status": 200,
        "service": "VisioScribe-Model-Backend",
        "model": "Salesforce/blip-image-captioning-large",
        "blip_ready": blip_loaded,
        "message": "VisioScribe Model Server is Running",
    })


@app.route("/metrics", methods=["GET"])
def metrics_endpoint():
    """Prometheus metrics scrape endpoint."""
    payload, content_type = render_prometheus_metrics()
    return Response(payload, status=200, mimetype=content_type)


@app.route("/monitoring/refresh", methods=["GET", "POST"])
def refresh_evidently_metrics():
    """Run Evidently AI drift & quality checks and sync Prometheus gauges."""
    body = request.get_json(silent=True) or {}
    mode = body.get("mode") or request.args.get("mode", "production")
    log_mlflow = bool(body.get("log_mlflow", False))

    with _evidently_lock:
        summary = run_evidently_monitoring(
            mode=mode if mode in ("production", "dataset") else "production",
            offline=True,
            log_mlflow=log_mlflow,
        )
        sync_evidently_gauges(summary)

    return jsonify({
        "status": 200,
        "message": "Evidently drift report and Prometheus gauges updated",
        "report_url": "/monitoring/report",
        "summary": summary,
    })


@app.route("/monitoring/report", methods=["GET"])
def serve_evidently_report():
    """Serve the latest interactive Evidently HTML report."""
    if not os.path.exists(DEFAULT_HTML_REPORT):
        with _evidently_lock:
            summary = run_evidently_monitoring(mode="production", offline=True)
            sync_evidently_gauges(summary)

    return send_file(DEFAULT_HTML_REPORT, mimetype="text/html")


@app.route("/caption", methods=["POST"])
@app.route("/predict", methods=["POST"])
def generate_caption():
    """
    Generate an image caption from uploaded image file.
    Exposed on both /caption (frontend/backend) and /predict (standard inference API).
    Expected via multipart/form-data with key 'image'.
    Returns: { "status": 200, "caption": "..." }
    """
    global _inference_count
    logger.info("Received request on %s", request.path)

    if "image" not in request.files:
        logger.warning("No 'image' key found in request.files")
        return jsonify({"status": 400, "message": "Image file is required"}), 400

    image_file = request.files["image"]
    if image_file.filename == "":
        return jsonify({"status": 400, "message": "Uploaded file is empty"}), 400

    try:
        img_bytes = image_file.read()
        pil_image = Image.open(io.BytesIO(img_bytes)).convert("RGB")

        caption = None
        used_blip = False
        infer_start = time.perf_counter()

        skip_blip = os.getenv("SKIP_BLIP_LOAD", "").lower() in ("1", "true", "yes")
        generator = None if skip_blip else get_caption_generator()

        if generator and hasattr(generator, "model") and hasattr(generator, "processor"):
            try:
                inputs = generator.processor(images=pil_image, return_tensors="pt")
                import torch

                with torch.no_grad():
                    output = generator.model.generate(**inputs)
                caption = generator.processor.decode(output[0], skip_special_tokens=True)
                used_blip = True
            except Exception as inf_err:
                logger.warning("BLIP inference error: %s. Using heuristic description.", inf_err)

        infer_elapsed = time.perf_counter() - infer_start
        if used_blip:
            BLIP_INFERENCE_DURATION_SECONDS.observe(infer_elapsed)

        if not caption:
            caption = "a photographic capture of a scene with rich visual details"
            CAPTION_FALLBACK_TOTAL.labels(source="blip").inc()

        # Record structured telemetry & update Prometheus histograms
        record = log_inference_event(
            caption=caption,
            endpoint=request.path,
            pil_image=pil_image,
            image_bytes_len=len(img_bytes),
            image_ref="upload",
            inference_latency_sec=infer_elapsed,
            blip_used=used_blip,
        )

        INPUT_IMAGE_BYTES.observe(record["image_bytes"])
        INPUT_IMAGE_WIDTH.observe(record["image_width"])
        INPUT_IMAGE_HEIGHT.observe(record["image_height"])
        INPUT_IMAGE_BRIGHTNESS.observe(record["brightness"])
        CAPTION_WORD_COUNT.observe(record["caption_word_count"])
        CAPTION_CHAR_LENGTH.observe(record["caption_char_len"])

        _inference_count += 1
        if AUTO_REFRESH_EVERY_N > 0 and (_inference_count % AUTO_REFRESH_EVERY_N == 0):
            _trigger_background_evidently_refresh()

        logger.info("Generated caption: %s", caption)
        return jsonify({
            "status": 200,
            "caption": caption,
        })

    except Exception as exc:
        logger.exception("Error processing /caption: %s", exc)
        return jsonify({
            "status": 500,
            "message": f"Caption generation failed: {str(exc)}",
        }), 500


@app.route("/update-dataset", methods=["POST"])
def update_dataset():
    """
    Receive Cloudinary image URL, generate caption with free OpenRouter LLM,
    and store (url, caption) into DagsHub S3 bucket.
    Expected by Backend chat.controller.js: { "url": "https://..." }
    """
    global _inference_count
    logger.info("Received request on /update-dataset")

    data = request.get_json(silent=True) or {}
    image_url = data.get("url", "").strip()

    if not image_url:
        return jsonify({"status": 400, "message": "Image 'url' is required"}), 400

    try:
        logger.info("Calling OpenRouter free LLM for URL: %s", image_url)
        or_start = time.perf_counter()
        generated_caption, or_status = generate_caption_with_meta(image_url)
        or_elapsed = time.perf_counter() - or_start

        OPENROUTER_LATENCY_SECONDS.observe(or_elapsed)
        OPENROUTER_REQUESTS_TOTAL.labels(status=or_status).inc()
        if or_status == "fallback":
            CAPTION_FALLBACK_TOTAL.labels(source="openrouter").inc()

        logger.info("Storing sample in DagsHub S3: '%s'", generated_caption)
        sync_result = append_sample_to_dagshub_s3(image_url, generated_caption)

        s3_synced = bool(sync_result.get("s3_synced", False))
        total_rows = int(sync_result.get("total_samples", 0))
        DAGSHUB_S3_SYNC_TOTAL.labels(status="success" if s3_synced else "local_only").inc()
        if total_rows > 0:
            DATASET_TOTAL_ROWS.set(total_rows)

        record = log_inference_event(
            caption=generated_caption,
            endpoint="/update-dataset",
            pil_image=None,
            image_bytes_len=0,
            image_ref=image_url,
            inference_latency_sec=or_elapsed,
            blip_used=False,
        )
        CAPTION_WORD_COUNT.observe(record["caption_word_count"])
        CAPTION_CHAR_LENGTH.observe(record["caption_char_len"])

        return jsonify({
            "status": 200,
            "message": "Dataset sample generated and stored in DagsHub S3 successfully",
            "url": image_url,
            "caption": generated_caption,
            "s3_synced": s3_synced,
            "total_dataset_rows": total_rows,
        })

    except Exception as exc:
        OPENROUTER_REQUESTS_TOTAL.labels(status="error").inc()
        DAGSHUB_S3_SYNC_TOTAL.labels(status="error").inc()
        logger.exception("Error updating dataset: %s", exc)
        return jsonify({
            "status": 500,
            "message": f"Dataset update failed: {str(exc)}",
        }), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5001))
    logger.info("Starting VisioScribe Model Server on port %d...", port)
    app.run(host="0.0.0.0", port=port, debug=False)
