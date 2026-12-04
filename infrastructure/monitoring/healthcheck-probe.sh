#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:4000}"

echo "Checking liveness: ${BASE_URL}/api/v1/health/live"
curl -fsS "${BASE_URL}/api/v1/health/live" | grep -q '"status":"alive"'

echo "Checking readiness: ${BASE_URL}/api/v1/health/ready"
curl -fsS "${BASE_URL}/api/v1/health/ready" | grep -q '"status":"ready"'

echo "StockPilot API liveness and readiness checks PASSED."
