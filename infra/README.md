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

## Troubleshooting

### `{"message":"Internal Server Error"}` on `/health`

This almost always means the Lambda crashed on startup — usually because dependencies were not bundled.

**Fix:**

```bash
cd infra/lambda/api
npm ci --omit=dev
cd ../../terraform
terraform apply
curl "$(terraform output -raw api_endpoint)/health"
```

Expected: `{"ok":true,"service":"flappy-bird-api",...}`

**View Lambda logs:**

```bash
aws logs tail "/aws/lambda/$(terraform output -raw api_lambda_name)" --since 10m --follow
```

Look for errors like `Cannot find package 'jose'` — that confirms missing `node_modules`.

Terraform now runs `npm ci` automatically before zipping the Lambda (requires Node.js/npm on the machine running `terraform apply`).
