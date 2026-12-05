"""
Automated CI test suite for VisioScribe.
Verifies data validation, multimodal feature extraction, Evidently drift reporting,
Flask Model_Backend API/Prometheus endpoints, and monitoring/Docker configuration integrity.
"""

from __future__ import annotations

import io
import json
import os
import sys
import tempfile
import unittest

import yaml
from PIL import Image

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MODEL_BACKEND_DIR = os.path.join(PROJECT_ROOT, "Model_Backend")

for p in (PROJECT_ROOT, MODEL_BACKEND_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

os.environ["SKIP_BLIP_LOAD"] = "1"
os.environ["PRELOAD_BLIP"] = "0"


class TestVisioScribeCI(unittest.TestCase):
    def test_data_validation_script(self):
        from src.validate_data import validate_data

        raw_csv = os.path.join(PROJECT_ROOT, "data", "raw", "dataset.csv")
        self.assertTrue(os.path.exists(raw_csv), "data/raw/dataset.csv must exist")

        with tempfile.TemporaryDirectory() as tmpdir:
            out_csv = os.path.join(tmpdir, "clean.csv")
            validate_data(raw_csv, out_csv)
            self.assertTrue(os.path.exists(out_csv))
            self.assertGreater(os.path.getsize(out_csv), 0)

    def test_feature_extraction_and_fallback_detection(self):
        from monitoring.feature_extractor import (
            TELEMETRY_COLUMNS,
            build_telemetry_record,
            is_fallback_caption,
        )

        self.assertTrue(is_fallback_caption("a photographic capture of an object in view"))
        self.assertFalse(is_fallback_caption("a golden retriever running across sunny grass"))

        img = Image.new("RGB", (800, 600), color=(120, 140, 160))
        rec = build_telemetry_record(
            caption="a scenic mountain lake under clear skies",
            endpoint="/caption",
            pil_image=img,
            image_bytes_len=45000,
            image_ref="upload",
            inference_latency_sec=0.42,
            blip_used=True,
        )
        self.assertEqual(list(rec.keys()), TELEMETRY_COLUMNS)
        self.assertEqual(rec["image_width"], 800)
        self.assertEqual(rec["image_height"], 600)
        self.assertEqual(rec["is_fallback"], 0)
        self.assertEqual(rec["caption_word_count"], 7)

    def test_evidently_dataset_drift_report(self):
        from monitoring.evidently_monitor import run_evidently_monitoring

        with tempfile.TemporaryDirectory() as tmpdir:
            html_out = os.path.join(tmpdir, "report.html")
            json_out = os.path.join(tmpdir, "metrics.json")
            summary = run_evidently_monitoring(
                mode="dataset",
                html_output=html_out,
                json_output=json_out,
                offline=True,
                log_mlflow=False,
            )
            self.assertTrue(os.path.exists(html_out))
            self.assertTrue(os.path.exists(json_out))
            self.assertIn("dataset_drift_detected", summary)
            self.assertIn("fallback_caption_ratio", summary)
            self.assertGreaterEqual(summary["current_rows"], 1)

            # Verify fresh cloud container fallback (no logs and no raw dataset CSV)
            missing_html = os.path.join(tmpdir, "fresh.html")
            missing_json = os.path.join(tmpdir, "fresh.json")
            fresh_summary = run_evidently_monitoring(
                mode="production",
                production_logs_path=os.path.join(tmpdir, "nonexistent_logs.csv"),
                dataset_path=os.path.join(tmpdir, "nonexistent_dataset.csv"),
                html_output=missing_html,
                json_output=missing_json,
                offline=True,
                log_mlflow=False,
            )
            self.assertTrue(os.path.exists(missing_html))
            self.assertEqual(fresh_summary["mode"], "reference_bootstrap")
            self.assertGreaterEqual(fresh_summary["current_rows"], 1)

    def test_flask_model_backend_endpoints(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            os.environ["PRODUCTION_LOGS_PATH"] = os.path.join(tmpdir, "prod_logs.csv")
            from app import app

            client = app.test_client()

            r_health = client.get("/health")
            self.assertEqual(r_health.status_code, 200)
            self.assertEqual(r_health.get_json()["service"], "VisioScribe-Model-Backend")

            buf = io.BytesIO()
            Image.new("RGB", (640, 480), color=(110, 130, 150)).save(buf, format="JPEG")
            buf.seek(0)
            r_cap = client.post(
                "/caption",
                data={"image": (buf, "ci_sample.jpg")},
                content_type="multipart/form-data",
            )
            self.assertEqual(r_cap.status_code, 200)
            self.assertIn("caption", r_cap.get_json())

            buf2 = io.BytesIO()
            Image.new("RGB", (512, 512), color=(90, 120, 140)).save(buf2, format="JPEG")
            buf2.seek(0)
            r_pred = client.post(
                "/predict",
                data={"image": (buf2, "ci_predict.jpg")},
                content_type="multipart/form-data",
            )
            self.assertEqual(r_pred.status_code, 200)
            self.assertIn("caption", r_pred.get_json())

            r_metrics = client.get("/metrics")
            self.assertEqual(r_metrics.status_code, 200)
            body = r_metrics.data.decode("utf-8")
            for metric_name in (
                "visioscribe_model_requests_total",
                "visioscribe_evidently_dataset_drift_detected",
                "visioscribe_input_image_brightness_count",
                "visioscribe_caption_word_count_count",
            ):
                self.assertIn(metric_name, body)

            r_report = client.get("/monitoring/report")
            self.assertEqual(r_report.status_code, 200)
            self.assertIn(b"<html", r_report.data.lower())

    def test_yaml_and_grafana_configs_valid(self):
        yaml_files = [
            "docker-compose.yml",
            "docker-compose.monitoring.yml",
            "docker-compose.prod.yml",
            "dvc.yaml",
            "params.yaml",
            "monitoring/prometheus/prometheus.yml",
            "monitoring/prometheus/prometheus.docker.yml",
            "monitoring/prometheus/prometheus.aws.yml",
            "monitoring/prometheus/alert_rules.yml",
            "monitoring/grafana/provisioning/datasources/prometheus.yml",
            "monitoring/grafana/provisioning/datasources/prometheus.aws.yml",
            "monitoring/grafana/provisioning/dashboards/dashboards.yml",
        ]
        for rel in yaml_files:
            full = os.path.join(PROJECT_ROOT, rel)
            self.assertTrue(os.path.exists(full), f"Missing config: {rel}")
            with open(full, "r", encoding="utf-8") as f:
                parsed = yaml.safe_load(f)
                self.assertIsNotNone(parsed, f"Empty YAML: {rel}")

        dash_path = os.path.join(
            PROJECT_ROOT,
            "monitoring",
            "grafana",
            "dashboards",
            "visioscribe_monitoring.json",
        )
        with open(dash_path, "r", encoding="utf-8") as f:
            dash = json.load(f)
        self.assertGreaterEqual(len(dash.get("panels", [])), 10)


if __name__ == "__main__":
    unittest.main()
