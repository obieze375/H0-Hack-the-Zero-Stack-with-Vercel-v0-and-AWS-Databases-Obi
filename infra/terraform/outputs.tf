output "frontend_bucket_name" {
  description = "S3 bucket for static frontend assets (full profile only)."
  value       = local.enable_static_frontend ? aws_s3_bucket.frontend[0].id : null
}

output "app_data_bucket_name" {
  description = "S3 bucket used by Lambda workloads (full profile only)."
  value       = local.enable_app_data_bucket ? aws_s3_bucket.app_data[0].id : null
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID (full profile only)."
  value       = local.enable_static_frontend ? aws_cloudfront_distribution.frontend[0].id : null
}

output "frontend_url" {
  description = "Primary frontend URL (full profile only). Use v0/Vercel URL for zero-stack."
  value = !local.enable_static_frontend ? null : length(var.domain_aliases) > 0 ? format(
    "https://%s",
    var.domain_aliases[0]
  ) : var.domain_name == null ? format(
    "https://%s",
    aws_cloudfront_distribution.frontend[0].domain_name
  ) : format(
    "https://%s",
    var.domain_name
  )
}

output "api_endpoint" {
  description = "HTTP API endpoint URL."
  value       = aws_apigatewayv2_stage.default.invoke_url
}

output "api_gateway_id" {
  description = "HTTP API ID for CloudWatch metrics (dimension ApiId)."
  value       = aws_apigatewayv2_api.http.id
}

output "api_access_log_group_name" {
  description = "API Gateway access log group for live tailing during load tests."
  value       = aws_cloudwatch_log_group.api_access.name
}

output "api_lambda_log_group_name" {
  description = "API Lambda log group for live tailing during load tests."
  value       = aws_cloudwatch_log_group.api_lambda.name
}

output "aws_region" {
  description = "AWS region where the stack is deployed."
  value       = data.aws_region.current.name
}

output "dynamodb_table_name" {
  description = "DynamoDB table used by the game API."
  value       = aws_dynamodb_table.work_items.name
}

output "work_queue_url" {
  description = "SQS queue URL for worker messages (full profile only)."
  value       = local.enable_worker_pipeline ? aws_sqs_queue.work_queue[0].id : null
}

output "api_lambda_name" {
  description = "API handler Lambda function name."
  value       = aws_lambda_function.api.function_name
}

output "api_lambda_role_arn" {
  description = "API Lambda execution role ARN."
  value       = aws_iam_role.api_lambda.arn
}

output "worker_lambda_name" {
  description = "Queue worker Lambda function name (full profile only)."
  value       = local.enable_worker_pipeline ? aws_lambda_function.worker[0].function_name : null
}

output "worker_lambda_role_arn" {
  description = "Worker Lambda execution role ARN (full profile only)."
  value       = local.enable_worker_pipeline ? aws_iam_role.worker_lambda[0].arn : null
}

output "cognito_user_pool_id" {
  description = "Cognito user pool ID (if enabled)."
  value       = var.enable_cognito ? aws_cognito_user_pool.auth[0].id : null
}

output "cognito_user_pool_client_id" {
  description = "Cognito app client ID (if enabled)."
  value       = var.enable_cognito ? aws_cognito_user_pool_client.spa[0].id : null
}

output "deployment_profile" {
  description = "Active infrastructure deployment profile."
  value       = var.deployment_profile
}
