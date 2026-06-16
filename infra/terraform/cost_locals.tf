locals {
  # zero-stack: v0/Vercel hosts the frontend; API-only AWS footprint (~$8/mo or less).
  # full: original template with S3/CloudFront frontend and async worker pipeline.
  enable_static_frontend = var.deployment_profile != "zero-stack"
  enable_worker_pipeline = var.deployment_profile != "zero-stack"
  enable_app_data_bucket = var.deployment_profile != "zero-stack"
}

resource "random_password" "jwt_secret" {
  length  = 48
  special = false
}
