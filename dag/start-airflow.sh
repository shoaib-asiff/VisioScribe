#!/usr/bin/env bash
set -euo pipefail

airflow db migrate

airflow users create \
  --username "${AIRFLOW_ADMIN_USER:-admin}" \
  --password "${AIRFLOW_ADMIN_PASS:-admin}" \
  --firstname Admin \
  --lastname User \
  --role Admin \
  --email admin@visioscribe.ai || true

airflow scheduler &
exec airflow webserver --port 8080
