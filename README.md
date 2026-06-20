# Flappy Bird Global — Zero Stack Architecture

H0 hackathon build: **Flappy Bird** on **v0/Vercel** + **serverless AWS** (API Gateway, Lambda, DynamoDB) designed to scale globally while targeting **~$100/year AWS** and **~$30/year v0**.

## Architecture

```
┌─────────────────┐     HTTPS      ┌──────────────────────┐
│  v0 / Vercel    │ ─────────────► │ API Gateway (HTTP)   │
│  Next.js UI     │                │ + Lambda (ARM)       │
│  + game assets  │                └──────────┬───────────┘
└─────────────────┘                           │
                                              ▼
                                   ┌──────────────────────┐
                                   │ DynamoDB (on-demand) │
                                   │ users + leaderboard  │
                                   └──────────────────────┘
```

### AWS Well-Architected alignment

| Pillar | Implementation |
|--------|----------------|
| Operational Excellence | Terraform IaC, `/health`, short CloudWatch retention |
| Security | PBKDF2 passwords, JWT sessions, encrypted DynamoDB, CORS |
| Reliability | Stateless Lambda, DynamoDB auto-scaling, multi-AZ by default |
| Performance Efficiency | ARM Lambda, GSI leaderboard queries, static edge UI |
| Cost Optimization | `zero-stack` profile skips CloudFront/S3/SQS/worker |
| Sustainability | Serverless scale-to-zero vs always-on VMs |

### Neo-Kim scale path (designed-in)

| Stage | This repo |
|-------|-----------|
| Prelaunch | Static Next.js on v0 |
| 10–100 users | Single-region API + Lambda |
| 1K users | DynamoDB GSI for leaderboard reads |
| 10K users | API throttling + CDN-cached game assets on v0 |
| 100K users | Split auth/score microservices + DAX cache |
| 1M users | DynamoDB partitions + multi-region API + global LB |

## Repository layout

```
flappy-bird-master/   # Original vanilla game reference
frontend/             # Next.js app for v0/Vercel deployment
infra/
  lambda/api/         # Auth + scores + leaderboard API
  terraform/          # AWS infrastructure (Terraform)
```

## Quick start

### 1. Deploy AWS backend

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
# Edit cors_allowed_origins with your v0 URL
terraform init
terraform apply
```

Copy the `api_endpoint` output.

### 2. Run frontend locally

```bash
cd frontend
cp .env.example .env.local
# Set NEXT_PUBLIC_API_URL to terraform api_endpoint
npm install
npm run dev
```

Open http://localhost:3000

### 3. Deploy frontend to v0

1. Import or sync the `frontend/` folder to [v0.app](https://v0.app)
2. Set environment variable `NEXT_PUBLIC_API_URL` to your API Gateway URL
3. Publish the deployment
4. Add the published URL to `cors_allowed_origins` in `terraform.tfvars` and re-apply

## Play modes

| Mode | Account | Leaderboard | Score storage |
|------|---------|-------------|---------------|
| **Guest** | Not required | No | Browser localStorage only |
| **Ranked** | Required | Yes | DynamoDB via API |

Choose your mode at `/play`. Guest play is designed to scale to millions of concurrent players because gameplay runs entirely in the browser with zero backend writes.

## Load testing (Track 3: million-scale)

**Full submission guide:** [`docs/TRACK3-MILLION-SCALE.md`](docs/TRACK3-MILLION-SCALE.md)

| Command | What it proves |
|---------|----------------|
| `npm run test:load` | **1M guest players** in simulation — 0 auth calls, 0 DynamoDB writes |
| `npm run test:load:api` | Real HTTP load against deployed API (`API_URL` required) |
| `npm run test:load:track3` | Runs guest sim + API load + CloudWatch snapshot |

### 1M guest players (architecture proof)

Guest play is client-side: no auth API calls, no leaderboard/DynamoDB writes.

```bash
npm run test:load
```

### Real API load + CloudWatch

```bash
export API_URL="$(cd infra/terraform && terraform output -raw api_endpoint)"
npm run test:load:api

# CloudWatch metrics for the last 15 minutes
MINUTES_AGO=15 ./scripts/cloudwatch-load-report.sh
```

Open **AWS Console → CloudWatch → Metrics** during the API test and screenshot `Count`, `Latency`, `Errors` for API Gateway, Lambda, and DynamoDB.

## API endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | No | Health check |
| POST | `/auth/register` | No | Create account (email, username, password) |
| POST | `/auth/login` | No | Login with email or username |
| POST | `/auth/forgot-username` | No | Email the full username if account exists |
| POST | `/auth/forgot-password` | No | Email a 6-digit password reset code |
| POST | `/auth/reset-password` | No | Reset password with email + code |
| GET | `/auth/me` | Bearer JWT | Current user profile |
| POST | `/scores` | Bearer JWT | Submit game score |
| GET | `/leaderboard?limit=50` | No | Global top scores |
| GET | `/users/me/rank` | Bearer JWT | Your global rank |

## Cost model (target)

| Service | zero-stack profile |
|---------|-------------------|
| API Gateway | ~$1/million requests |
| Lambda | Within free tier for hackathon traffic |
| DynamoDB on-demand | Within free tier for early usage |
| CloudWatch | ~$1–3/mo with 7-day retention |
| v0 Premium | ~$30/year plan |
| **AWS total** | **~$8/mo → ~$96/year** |

Set `deployment_profile = "zero-stack"` (default) to skip CloudFront, S3 frontend, SQS, and worker Lambda.

## DynamoDB single-table design

| pk | sk | Purpose |
|----|-----|---------|
| `USER#{id}` | `PROFILE` | User account + best score |
| `EMAIL#{email}` | `LOOKUP` | Email uniqueness |
| `USERNAME#{name}` | `LOOKUP` | Username uniqueness |
| `LEADERBOARD` | `USER#{id}` | Leaderboard row (GSI1 sorted by score) |
| `SCORE#{userId}` | `RUN#{iso}` | Score history |

## License

Game assets sourced from the original Flappy Bird clone references in `flappy-bird-master/README.md`. Use responsibly.
