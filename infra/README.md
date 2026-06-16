# Flappy Bird Infrastructure

Terraform stack for the Flappy Bird global leaderboard API.

## Profiles

| Profile | Use when |
|---------|----------|
| `zero-stack` (default) | Frontend hosted on v0/Vercel — API + DynamoDB only |
| `full` | Original template with S3/CloudFront frontend + SQS worker |

## Deploy

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
terraform plan
terraform apply
```

## Outputs

- `api_endpoint` — set as `NEXT_PUBLIC_API_URL` in the frontend
- `dynamodb_table_name` — game data table
- `deployment_profile` — active cost profile

## Post-deploy checklist

1. Add your v0 URL to `cors_allowed_origins`
2. Configure `NEXT_PUBLIC_API_URL` in v0 project settings
3. Test `GET {api_endpoint}/health`
