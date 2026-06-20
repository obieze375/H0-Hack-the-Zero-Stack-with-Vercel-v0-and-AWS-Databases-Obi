#!/usr/bin/env bash
# Snapshot CloudWatch metrics for the Flappy Bird API during or after a load test.
# Requires: AWS CLI configured, terraform applied in infra/terraform.
set -euo pipefail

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

echo "=== Flappy Bird load report ==="
echo "Window: ${START_TIME} -> ${END_TIME} (${MINUTES_AGO}m)"
echo "API endpoint: ${API_ENDPOINT}"
echo "Lambda: ${LAMBDA_NAME}"
echo "DynamoDB table: ${TABLE_NAME}"
echo

if [[ -n "$API_ID" ]]; then
  echo "--- API Gateway (ApiId=${API_ID}) ---"
  metric_sum AWS/ApiGateway Count --dimensions "Name=ApiId,Value=${API_ID}"
  echo
  metric_sum AWS/ApiGateway 4XXError --dimensions "Name=ApiId,Value=${API_ID}"
  echo
  metric_sum AWS/ApiGateway 5XXError --dimensions "Name=ApiId,Value=${API_ID}"
  echo
  metric_avg AWS/ApiGateway Latency --dimensions "Name=ApiId,Value=${API_ID}"
  echo
else
  echo "Skipping API Gateway metrics (api_gateway_id output missing; run terraform apply)."
  echo
fi

echo "--- Lambda (${LAMBDA_NAME}) ---"
metric_sum AWS/Lambda Invocations --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}"
echo
metric_sum AWS/Lambda Errors --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}"
echo
metric_avg AWS/Lambda Duration --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}"
echo
metric_sum AWS/Lambda Throttles --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}"
echo
metric_avg AWS/Lambda ConcurrentExecutions --dimensions "Name=FunctionName,Value=${LAMBDA_NAME}"
echo

echo "--- DynamoDB (${TABLE_NAME}) ---"
metric_sum AWS/DynamoDB ConsumedReadCapacityUnits --dimensions "Name=TableName,Value=${TABLE_NAME}"
echo
metric_sum AWS/DynamoDB ConsumedWriteCapacityUnits --dimensions "Name=TableName,Value=${TABLE_NAME}"
echo
metric_sum AWS/DynamoDB ThrottledRequests --dimensions "Name=TableName,Value=${TABLE_NAME}" "Name=Operation,Value=GetItem"
echo

echo "--- Live log tail commands ---"
echo "aws logs tail /aws/lambda/${LAMBDA_NAME} --follow --region ${REGION}"
echo "aws logs tail /aws/apigateway/$(terraform output -raw api_access_log_group_name 2>/dev/null | sed 's|.*/||') --follow --region ${REGION}"
