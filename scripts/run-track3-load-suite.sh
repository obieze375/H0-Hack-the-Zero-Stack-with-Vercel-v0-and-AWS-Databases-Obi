#!/usr/bin/env bash
# Track 3 load-test suite for hackathon evidence:
# 1) 1M guest-player architecture simulation (zero backend writes)
# 2) Real HTTP load against the deployed API (leaderboard read path)
# 3) CloudWatch metric snapshot for the same time window
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TF_DIR="${ROOT_DIR}/infra/terraform"

API_URL="${API_URL:-}"
HTTP_REQUESTS="${HTTP_REQUESTS:-10000}"
HTTP_CONCURRENCY="${HTTP_CONCURRENCY:-25}"
HTTP_TARGET_RPS="${HTTP_TARGET_RPS:-80}"
HTTP_ENDPOINT="${HTTP_ENDPOINT:-/leaderboard?limit=25}"
LOAD_PROFILE="${LOAD_PROFILE:-sustained}"
MINUTES_AGO="${MINUTES_AGO:-10}"

if [[ -z "$API_URL" ]]; then
  if [[ -d "$TF_DIR" ]]; then
    API_URL="$(cd "$TF_DIR" && terraform output -raw api_endpoint 2>/dev/null || true)"
  fi
fi

echo "=== Track 3: Million-scale load suite ==="
echo

echo "[1/3] Guest mode: 1,000,000 in-browser players (no API / DynamoDB writes)"
cd "$ROOT_DIR"
npm run test:load
echo

if [[ -z "$API_URL" ]]; then
  echo "[2/3] Skipping HTTP load test (set API_URL or run terraform output api_endpoint)."
else
  echo "[2/3] API load: ${HTTP_REQUESTS} requests to ${HTTP_ENDPOINT} (${LOAD_PROFILE}, ${HTTP_TARGET_RPS} req/s)"
  API_URL="$API_URL" \
    ENDPOINT="$HTTP_ENDPOINT" \
    TOTAL_REQUESTS="$HTTP_REQUESTS" \
    CONCURRENCY="$HTTP_CONCURRENCY" \
    TARGET_RPS="$HTTP_TARGET_RPS" \
    LOAD_PROFILE="$LOAD_PROFILE" \
    node "$ROOT_DIR/tests/load/api-http-load.mjs"
fi
echo

echo "[3/3] CloudWatch snapshot (last ${MINUTES_AGO} minutes)"
if command -v aws >/dev/null 2>&1; then
  MINUTES_AGO="$MINUTES_AGO" "$ROOT_DIR/scripts/cloudwatch-load-report.sh"
else
  echo "aws CLI not installed; open CloudWatch in the AWS Console instead."
fi

echo
echo "Done. Capture terminal output + CloudWatch graphs for your demo video."
