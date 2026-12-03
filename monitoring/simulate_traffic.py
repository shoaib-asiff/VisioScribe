"""
VisioScribe Monitoring Traffic & Drift Simulator
Generates realistic normal image requests and optional drifted image requests against
Model_Backend (:5001) and Backend (:4000), then triggers an Evidently drift refresh
so Prometheus and Grafana panels populate immediately for verification and demos.
"""

from __future__ import annotations

import argparse
import io
import time
import numpy as np
import requests
from PIL import Image


def _make_synthetic_image(width: int, height: int, mean_rgb: tuple[int, int, int], std: float) -> bytes:
    rng = np.random.default_rng()
    arr = np.zeros((height, width, 3), dtype=np.uint8)
    for c in range(3):
        channel = rng.normal(loc=mean_rgb[c], scale=std, size=(height, width))
        arr[:, :, c] = np.clip(channel, 0, 255).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr, mode="RGB").save(buf, format="JPEG", quality=85)
    return buf.getvalue()


def simulate(
    model_url: str = "http://localhost:5001",
    backend_url: str = "http://localhost:4000",
    normal_count: int = 6,
    drift_count: int = 8,
) -> None:
    print(f"Sending {normal_count} normal + {drift_count} drifted requests to {model_url} ...")

    # Check Express backend health if running
    try:
        r = requests.get(f"{backend_url}/api/v1/health/health-check", timeout=3)
        print(f"Backend health check: HTTP {r.status_code}")
    except Exception:
        print("Note: Express Backend (:4000) not reachable; continuing with Model_Backend (:5001).")

    # 1. Normal high-res well-lit images
    for i in range(normal_count):
        img_bytes = _make_synthetic_image(width=1024, height=768, mean_rgb=(128, 136, 120), std=52.0)
        resp = requests.post(
            f"{model_url}/caption",
            files={"image": (f"normal_{i}.jpg", img_bytes, "image/jpeg")},
            timeout=60,
        )
        print(f"  [Normal {i+1}/{normal_count}] HTTP {resp.status_code} -> {resp.json().get('caption', '')}")
        time.sleep(0.2)

    # 2. Drifted low-res, dark/underexposed images
    for i in range(drift_count):
        img_bytes = _make_synthetic_image(width=160, height=160, mean_rgb=(18, 20, 22), std=6.0)
        resp = requests.post(
            f"{model_url}/caption",
            files={"image": (f"drifted_dark_{i}.jpg", img_bytes, "image/jpeg")},
            timeout=60,
        )
        print(f"  [Drifted {i+1}/{drift_count}] HTTP {resp.status_code} -> {resp.json().get('caption', '')}")
        time.sleep(0.2)

    # 3. Trigger Evidently refresh
    refresh_resp = requests.post(f"{model_url}/monitoring/refresh", json={"mode": "production"}, timeout=30)
    print("\nEvidently Refresh Summary:")
    print(refresh_resp.json())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Simulate normal & drifted traffic for VisioScribe monitoring")
    parser.add_argument("--model-url", default="http://localhost:5001", help="Flask Model_Backend base URL")
    parser.add_argument("--backend-url", default="http://localhost:4000", help="Express Backend base URL")
    parser.add_argument("--normal", type=int, default=6, help="Number of normal image requests")
    parser.add_argument("--drift", type=int, default=8, help="Number of drifted dark/low-res requests")
    args = parser.parse_args()

    simulate(
        model_url=args.model_url,
        backend_url=args.backend_url,
        normal_count=args.normal,
        drift_count=args.drift,
    )
