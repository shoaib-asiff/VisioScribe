# VisioScribe — End-to-End Multimodal AI Image Captioning & Production MLOps

VisioScribe is a productionized multimodal vision-language system combining **Salesforce BLIP-Large**, **OpenRouter LLM refinement**, a **3D interactive React studio**, **DVC + DagsHub + MLflow** lineage, **GitHub Actions CI/CD/CT**, **Evidently AI + Prometheus + Grafana** observability, and a **6-container AWS ECS Fargate** cloud deployment.

---

## Live Production Deployment (AWS ECS `ap-southeast-2`)

| Component | Live Public Endpoint |
|---|---|
| **Live Web App (React 3D UI)** | https://vi-28b3e9c9ca1248cd89367659e75cf105.ecs.ap-southeast-2.on.aws |
| **Express API Gateway Health** | https://vi-4fa656c9ff594933b2ee9584197b6c13.ecs.ap-southeast-2.on.aws/api/v1/health/health-check |
| **BLIP Model Server (`/health`, `/predict`, `/caption`)** | https://vi-0c16245d886c412b8b31d54d2d6b8442.ecs.ap-southeast-2.on.aws/health |
| **Live Evidently AI Drift Report** | https://vi-0c16245d886c412b8b31d54d2d6b8442.ecs.ap-southeast-2.on.aws/monitoring/report |
| **Live Prometheus Server** | https://vi-87e0b44408da43f9b7e4101d87e09b9a.ecs.ap-southeast-2.on.aws |
| **Live Grafana MLOps Dashboard** | https://vi-44eb59f938954e72848a323f8a01fa0c.ecs.ap-southeast-2.on.aws *(admin / admin)* |
| **Redis Cache (`visioscribe-redis`)** | Private AWS ECS Fargate service (`:6379`) inside cluster `default` |
| **GitHub Repository & CI/CD** | https://github.com/shoaib-asiff/VisioScribe |
| **DagsHub & MLflow Registry** | https://dagshub.com/shoaib-asiff/VisioScribe (`https://dagshub.com/shoaib-asiff/VisioScribe.mlflow`) |

---

## System Architecture

![VisioScribe End-to-End MLOps Architecture](docs/architecture_diagram.png)

---

## Core MLOps Capabilities (Phase 1 + Phase 2)

1. **Inference Server & Full-Stack UI**:
   - **Flask + Gunicorn Model API** (`Model_Backend/app.py`) exposing `POST /predict`, `POST /caption`, `GET /health`, `GET /metrics`, `POST /monitoring/refresh`, and `GET /monitoring/report`.
   - **Node.js / Express Gateway** (`Backend/`) with JWT authentication, MongoDB Atlas persistence, Redis OTP caching (with safe in-memory fallback), Cloudinary image hosting, OpenRouter single-sentence caption refinement, and Prometheus `/metrics`.
   - **3D Interactive Frontend** (`frontend/`) built with React, Three.js, Framer Motion, Lenis, and Nginx (`15M` upload proxy + HTTPS SNI).
2. **Single-Command Containerization (`docker-compose.yml`)**:
   - Launches all **6 services** (`frontend`, `backend`, `model`, `redis`, `prometheus`, `grafana`) locally with one command (`docker compose up --build`).
3. **CI/CD/CT Automation (`.github/workflows/`)**:
   - **`ci.yml`**: Runs `ruff` Python linting, `pytest` test suite (`tests/test_ci_pipeline.py`), Node syntax checks, React production build, Evidently drift audit artifact generation, and Docker Compose validation on every push.
   - **`cd-aws.yml`**: Builds and pushes all **7** `linux/amd64` Docker images (`frontend`, `backend`, `model`, `trainer`, `prometheus`, `grafana`, `redis`) to **Amazon ECR (`ap-southeast-2`)** on every passing CI run.
   - **`ml-retrain.yml`**: Scheduled & drift-gated Continuous Training (CT) workflow executing `dvc repro` and MLflow model registration.
4. **Monitoring, Drift Detection & Retraining**:
   - **Evidently AI** (`monitoring/evidently_monitor.py`) tracks 13 image & caption features against a calibrated reference dataset (`monitoring/data/reference_dataset.csv`), exposing interactive HTML reports and Prometheus gauges.
   - **Prometheus + Grafana** (`monitoring/prometheus/`, `monitoring/grafana/`) provide live service health, latency percentiles, multimodal telemetry, and alert rules across a 20-panel auto-provisioned dashboard.
   - **DVC + MLflow** (`dvc.yaml`, `params.yaml`, `src/validate_data.py`, `src/evaluate.py`) guarantee reproducible data validation, training, evaluation, and drift auditing (`dvc repro`).

---

## Quick Start

### 1. Run Full Stack Locally (All 6 Containers — Single Command)
```bash
git clone https://github.com/shoaib-asiff/VisioScribe.git
cd VisioScribe
docker compose up --build
```
- **Frontend UI**: http://localhost:3000
- **Backend API**: http://localhost:4000/api/v1/health/health-check
- **Model API**: http://localhost:5001/health (`/predict`, `/monitoring/report`, `/metrics`)
- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3001 (`admin` / `admin`)

### 2. Run Linting, Tests & Reproducible DVC Pipeline
```bash
pip install -r requirements.txt
ruff check Model_Backend monitoring src tests
pytest -v tests/
dvc repro && dvc dag
```

---

## Repository Structure

```text
VisioScribe/
├── .github/workflows/       # CI (ci.yml), CD to AWS ECR/ECS (cd-aws.yml), CT (ml-retrain.yml)
├── frontend/                # React + Three.js 3D UI + Nginx reverse proxy Dockerfile
├── Backend/                 # Express REST API, MongoDB, Redis, Cloudinary, OpenRouter, /metrics
├── Model_Backend/           # Flask + Gunicorn BLIP inference API (/predict, /caption, /health, /metrics)
├── Model_Trainer/           # PyTorch BLIP fine-tuning loop & MLflow registration
├── Baseline_Model/          # Heuristic baseline benchmark model
├── monitoring/              # Evidently AI drift monitor, Prometheus & Grafana AWS/Docker images
├── src/                     # DVC stage scripts (validate_data.py, evaluate.py)
├── tests/                   # Automated pytest CI test suite
├── docs/                    # Architecture diagram & Phase 2 documentation
├── aws/ecs/                 # AWS ECS Fargate task definitions & bootstrap script
├── dvc.yaml                 # Reproducible DVC pipeline (validation -> training -> evaluation -> drift)
├── docker-compose.yml       # Single-command 6-container stack
├── pyproject.toml           # Ruff linter configuration
└── requirements.txt         # Core Python ML, monitoring & testing dependencies
```

---

## Team Members

| Roll Number | Name | Email |
|---|---|---|
| **23L-0710** | Shoaib Asif | shoaibasif675@gmail.com |
| **23L-0720** | Abdul Rehman Shahid | abdulrehman.shahid714@gmail.com |
| **23L-0730** | Abdullah Yaqoob | abdullahyaqoob051@gmail.com |
