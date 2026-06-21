# Track 3: Million-Scale Global App — Evidence Pack

**Flappy Bird Global** is a gaming app on **Vercel/v0 + DynamoDB** designed so **1M+ players** can play without melting the backend.

## How we meet the “1 million users” requirement

Track 3 is about **architecture**, not brute-forcing 1M HTTP calls from one laptop. We prove scale in two layers:

| Layer | What scales | Evidence |
|-------|-------------|----------|
| **Gameplay (guest mode)** | 1M concurrent players | Browser-only canvas game — **zero** auth calls, **zero** score writes, **zero** DynamoDB traffic |
| **Global leaderboard (ranked mode)** | Read-heavy API path | Stateless Lambda + DynamoDB on-demand + GSI leaderboard queries, validated with real HTTP load + CloudWatch |

### Why guest mode is the million-user path

Most casual players never create an account. In this build:

- Game loop runs in the browser (`frontend/public/flappy-bird/`)
- Guest scores stay in `localStorage`
- Backend is only touched for **ranked** players and **leaderboard reads**

That means **1M simultaneous guest players ≈ 1M browsers**, not 1M Lambda invocations.

## Step 1 — Run the 1M guest simulation

From the repo root:

```bash
npm run test:load
```

**What to look for in the JSON output:**

```json
{
  "totalGuestPlayers": 1000000,
  "authCalls": 0,
  "leaderboardWrites": 0,
  "databaseWrites": 0,
  "playersPerSecond": 4500000,
  "architecture": "client-side guest play (zero-stack)"
}
```

**Say this in your demo video:**  
“We simulated one million guest players. Auth calls, leaderboard writes, and database writes all stayed at zero because gameplay is client-side by design.”

## Step 2 — Load-test the real AWS API path

Guest play does not hit AWS. Judges still want proof the **database-backed** path works. We load-test the hottest read route: `GET /leaderboard`.

```bash
export API_URL="$(cd infra/terraform && terraform output -raw api_endpoint)"

# Sustained load (default) — stays under API Gateway 100 req/s throttle
npm run test:load:api

# Leaderboard read path, 10k requests at 80 req/s (~2 min)
API_URL="$API_URL" ENDPOINT='/leaderboard?limit=25' \
  TOTAL_REQUESTS=10000 TARGET_RPS=80 CONCURRENCY=25 \
  npm run test:load:api

# Optional: burst test to demonstrate API Gateway 429 back-pressure
LOAD_PROFILE=burst TOTAL_REQUESTS=5000 CONCURRENCY=150 \
  API_URL="$API_URL" ENDPOINT='/leaderboard?limit=25' npm run test:load:api
```

**Pass criteria (sustained profile):**

- **Hard error rate ≤ 2%** (429 throttles are excluded — those mean you exceeded rate limit)
- **p95 latency ≤ 1000 ms** on successful requests only
- If you still see many `throttled` responses, lower `TARGET_RPS` (try `60`) or raise `api_throttling_rate_limit` in Terraform

### Optional: full Track 3 suite

```bash
chmod +x scripts/run-track3-load-suite.sh scripts/cloudwatch-load-report.sh
./scripts/run-track3-load-suite.sh
```

## Step 3 — Track with CloudWatch (what judges want to see)

Open **AWS Console → CloudWatch → Metrics** while the HTTP load test runs.

### API Gateway (HTTP API)

| Metric | Namespace | Meaning |
|--------|-----------|---------|
| `Count` | `AWS/ApiGateway` | Total requests served |
| `4XXError` / `5XXError` | `AWS/ApiGateway` | Client/server failures |
| `Latency` | `AWS/ApiGateway` | End-to-end API latency |
| `IntegrationLatency` | `AWS/ApiGateway` | Lambda + DynamoDB time |

**Dimension:** `ApiId` = Terraform output `api_gateway_id`

### Lambda

| Metric | Namespace | Meaning |
|--------|-----------|---------|
| `Invocations` | `AWS/Lambda` | Should track API request count |
| `Errors` | `AWS/Lambda` | Should stay near 0 |
| `Duration` | `AWS/Lambda` | ARM handler time |
| `ConcurrentExecutions` | `AWS/Lambda` | Parallelism under load |
| `Throttles` | `AWS/Lambda` | Account concurrency limits |

**Dimension:** `FunctionName` = `flappy-bird-prod-api` (or your `api_lambda_name` output)

### DynamoDB

| Metric | Namespace | Meaning |
|--------|-----------|---------|
| `ConsumedReadCapacityUnits` | `AWS/DynamoDB` | Leaderboard query cost |
| `ConsumedWriteCapacityUnits` | `AWS/DynamoDB` | Score submit cost |
| `ThrottledRequests` | `AWS/DynamoDB` | Should stay 0 on on-demand at hackathon scale |

**Dimension:** `TableName` = `flappy-bird-prod-work-items`

### CLI snapshot (for screenshots)

```bash
MINUTES_AGO=15 ./scripts/cloudwatch-load-report.sh
```

Paste the JSON output or screenshot the graphs into your submission **architecture evidence** slide.

### Live logs during the test

```bash
aws logs tail /aws/lambda/flappy-bird-prod-api --follow
aws logs tail /aws/apigateway/flappy-bird-prod-http-api --follow
```

## Step 4 — What to show in your 3-minute demo

1. **Problem:** Global casual game with fair leaderboard
2. **Guest play:** Play without account — explain zero backend cost per player
3. **Ranked play:** Register → score saved to **DynamoDB** → global board
4. **Scale proof:**
   - Terminal: `npm run test:load` → 1M guests, 0 DB writes
   - Terminal: `npm run test:load:api` → real API RPS + p95 latency
   - Screen recording: CloudWatch graphs spiking during the HTTP test
5. **Architecture diagram:** Vercel → API Gateway → Lambda → DynamoDB (include GSI for leaderboard)

## Raising limits for heavier tests

Default API Gateway throttle in this repo: **100 req/s steady, 50 burst**.

To push harder before re-running the HTTP load test, add to `infra/terraform/terraform.tfvars`:

```hcl
api_throttling_rate_limit  = 1000
api_throttling_burst_limit = 500
```

Then:

```bash
cd infra/terraform && terraform apply
```

## Submission checklist (Track 3)

- [ ] Demo video mentions **DynamoDB** single-table design + GSI leaderboard
- [ ] Published Vercel URL + Team ID
- [ ] Architecture diagram (Vercel + API GW + Lambda + DynamoDB)
- [ ] Screenshot: DynamoDB table in AWS Console
- [ ] Screenshot: CloudWatch metrics during `npm run test:load:api`
- [ ] Terminal output: 1M guest simulation (`npm run test:load`)
- [ ] Explain guest vs ranked split as the million-user strategy

## Talking points for judges

> “We designed for a million **players**, not a million **database writes**. Guest gameplay is entirely client-side on Vercel’s edge. The AWS path only serves ranked leaderboard traffic, which is a small fraction of total users. DynamoDB on-demand and stateless Lambda let that path scale horizontally, and we validate it with HTTP load tests correlated to CloudWatch.”

That is a shippable, cost-aware answer that matches the hackathon stack and Track 3 intent.
