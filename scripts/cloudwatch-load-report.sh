#!/usr/bin/env bash
# Snapshot CloudWatch metrics for the Flappy Bird API during or after a load test.
# Requires: AWS CLI configured, terraform applied in infra/terraform.
set -euo pipefail

export AWS_PAGER=""

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TF_DIR="${ROOT_DIR}/infra/terraform"
MINUTES_AGO="${MINUTES_AGO:-15}"

if ! command -v aws >/dev/null 2>&1; then
  echo "aws CLI is required. Install it and configure credentials first." >&2
  exit 1
fi

cd "$TF_DIR"

API_ID="$(terraform output -raw api_gateway_id 2>/dev/null || true)"
LAMBDA_NAME="$(terraform output -raw api_lambda_name)"
TABLE_NAME="$(terraform output -raw dynamodb_table_name)"
API_ENDPOINT="$(terraform output -raw api_endpoint)"
ACCESS_LOG_GROUP="$(terraform output -raw api_access_log_group_name 2>/dev/null || true)"
REGION="${AWS_REGION:-$(terraform output -raw aws_region 2>/dev/null || echo us-east-1)}"

END_TIME="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
START_TIME="$(date -u -d "${MINUTES_AGO} minutes ago" +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date -u -v-"${MINUTES_AGO}"M +"%Y-%m-%dT%H:%M:%SZ")"

metric_sum() {
  local namespace="$1"
  local metric_name="$2"
  shift 2
  aws cloudwatch get-metric-statistics \
    --region "$REGION" \
    --namespace "$namespace" \
    --metric-name "$metric_name" \
    --start-time "$START_TIME" \
    --end-time "$END_TIME" \
    --period 60 \
    --statistics Sum \
    "$@" \
    --output json
}

metric_avg() {
  local namespace="$1"
  local metric_name="$2"
  shift 2
  aws cloudwatch get-metric-statistics \
    --region "$REGION" \
    --namespace "$namespace" \
    --metric-name "$metric_name" \
    --start-time "$START_TIME" \
    --end-time "$END_TIME" \
    --period 60 \
    --statistics Average \
    "$@" \
    --output json
}

sum_datapoints() {
  python3 - "$1" <<'PY'
import json, sys
payload = json.loads(sys.argv[1] or '{"Datapoints":[]}')
print(round(sum(point.get("Sum", 0) for point in payload.get("Datapoints", [])), 2))
PY
}

avg_datapoints() {
  python3 - "$1" <<'PY'
import json, sys
payload = json.loads(sys.argv[1] or '{"Datapoints":[]}')
points = payload.get("Datapoints", [])
if not points:
    print(0)
else:
    print(round(sum(point.get("Average", 0) for point in points) / len(points), 2))
PY
}

echo "=== Flappy Bird load report ==="
echo "Window: ${START_TIME} -> ${END_TIME} (${MINUTES_AGO}m)"
echo "API endpoint: ${API_ENDPOINT}"
echo "Lambda: ${LAMBDA_NAME}"
echo "DynamoDB table: ${TABLE_NAME}"
echo

if [[ -n "$API_ID" ]]; then
  echo "--- API Gateway (ApiId=${API_ID}) ---"
  API_COUNT="$(metric_sum AWS/ApiGateway Count --dimensions "Name=ApiId,Value=${API_ID}")"
  API_4XX="$(metric_sum AWS/ApiGateway 4XXError --dimensions "Name=ApiId,Value=${API_ID}")"
  API_5XX="$(metric_sum AWS/ApiGateway 5XXError --dimensions "Name=ApiId,Value=${API_ID}")"
  API_LATENCY="$(metric_avg AWS/ApiGateway Latency --dimensions "Name=ApiId,Value=${API_ID}")"
  echo "Count: $(sum_datapoints "$API_COUNT")"
  echo "4XXError: $(sum_datapoints "$API_4XX")"
  echo "5XXError: $(sum_datapoints "$API_5XX")"
  echo "Latency avg (ms): $(avg_datapoints "$API_LATENCY")"
else
  echo "--- API Gateway ---"
  echo "Skipped (run 'cd infra/terraform && terraform apply' to enable api_gateway_id output)."
fi
echo

echo "--- Lambda (${LAMBDA_NAME}) ---"
LAMBDA_INVOCATIONS="$(metric_sum AWS/Lambda Invocations --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}")"
LAMBDA_ERRORS="$(metric_sum AWS/Lambda Errors --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}")"
LAMBDA_DURATION="$(metric_avg AWS/Lambda Duration --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}")"
LAMBDA_THROTTLES="$(metric_sum AWS/Lambda Throttles --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}")"
LAMBDA_CONCURRENCY="$(metric_avg AWS/Lambda ConcurrentExecutions --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}")"
echo "Invocations: $(sum_datapoints "$LAMBDA_INVOCATIONS")"
echo "Errors: $(sum_datapoints "$LAMBDA_ERRORS")"
echo "Duration avg (ms): $(avg_datapoints "$LAMBDA_DURATION")"
echo "Throttles: $(sum_datapoints "$LAMBDA_THROTTLES")"
echo "ConcurrentExecutions avg: $(avg_datapoints "$LAMBDA_CONCURRENCY")"
echo

echo "--- DynamoDB (${TABLE_NAME}) ---"
DDB_READS="$(metric_sum AWS/DynamoDB ConsumedReadCapacityUnits --dimensions "Name=TableName,Value=${TABLE_NAME}")"
DDB_WRITES="$(metric_sum AWS/DynamoDB ConsumedWriteCapacityUnits --dimensions "Name=TableName,Value=${TABLE_NAME}")"
DDB_THROTTLES="$(metric_sum AWS/DynamoDB ThrottledRequests --dimensions "Name=TableName,Value=${TABLE_NAME}")"
echo "ConsumedReadCapacityUnits: $(sum_datapoints "$DDB_READS")"
echo "ConsumedWriteCapacityUnits: $(sum_datapoints "$DDB_WRITES")"
echo "ThrottledRequests: $(sum_datapoints "$DDB_THROTTLES")"
echo "Note: DynamoDB CloudWatch metrics can lag 2-5 minutes after a test."
echo

echo "--- CloudWatch snapshot complete ---"
echo "Live logs:"
echo "  aws logs tail /aws/lambda/${LAMBDA_NAME} --follow --region ${REGION}"
if [[ -n "$ACCESS_LOG_GROUP" ]]; then
  echo "  aws logs tail ${ACCESS_LOG_GROUP} --follow --region ${REGION}"
fi
