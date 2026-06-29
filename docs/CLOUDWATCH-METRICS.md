# CloudWatch Metrics Guide

DynamoDB **automatically** publishes read/write metrics to CloudWatch. You do not create those metrics manually — you **generate traffic**, then **view or snapshot** them.

## Built-in DynamoDB metrics (no setup required)

**AWS Console → CloudWatch → Metrics → All metrics → DynamoDB → Table Metrics → `flappy-bird-prod-work-items`**

| Metric | What it tracks |
|--------|----------------|
| `ConsumedReadCapacityUnits` | Leaderboard queries (`GET /leaderboard`) |
| `ConsumedWriteCapacityUnits` | Register, login updates, score submits |
| `ThrottledRequests` | Should stay **0** on on-demand at hackathon scale |
| `SuccessfulRequestLatency` | How fast DynamoDB responds |

**GSI reads** (leaderboard) count toward table read capacity on on-demand billing.

Metrics can lag **2–5 minutes** after traffic.

---

## Step 1 — Generate dummy data (easiest)

From the **repo root**:

```bash
export API_URL="$(cd infra/terraform && terraform output -raw api_endpoint)"

# Create 10 demo pilots + scores, then 25 leaderboard reads
npm run seed:demo
```

Customize:

```bash
API_URL="$API_URL" USER_COUNT=25 LEADERBOARD_READS=100 node scripts/seed-demo-data.mjs
```

**What this writes to DynamoDB (per new user):**

| Action | DynamoDB effect |
|--------|-----------------|
| `POST /auth/register` | 3 writes (profile + email lookup + username lookup) |
| `POST /scores` | Profile update + score history + leaderboard row |
| `GET /leaderboard` | GSI read query |

Demo logins use password `DemoPass123!` (override with `SEED_PASSWORD`).

---

## Step 2 — Or use the load test

```bash
npm run test:load:api
# leaderboard reads only

npm run test:load:track3
# guest sim + API load + CloudWatch CLI snapshot
```

---

## Step 3 — Snapshot metrics from CLI

```bash
MINUTES_AGO=15 ./scripts/cloudwatch-load-report.sh
```

Shows Lambda invocations plus DynamoDB read/write totals for the last 15 minutes.

---

## Step 4 — Create a CloudWatch dashboard (for demo screenshots)

1. **CloudWatch → Dashboards → Create dashboard**
2. Name it `flappy-bird-track3`
3. **Add widget → Line → Metrics**

Add these widgets:

### Widget A — DynamoDB reads & writes
- Namespace: `AWS/DynamoDB`
- Metrics: `ConsumedReadCapacityUnits`, `ConsumedWriteCapacityUnits`
- Dimension: `TableName` = `flappy-bird-prod-work-items`
- Statistic: **Sum**, Period: **1 minute**

### Widget B — Lambda health
- Namespace: `AWS/Lambda`
- Metrics: `Invocations`, `Errors`, `Duration`
- Dimension: `FunctionName` = `flappy-bird-prod-api`

### Widget C — API Gateway traffic
- Namespace: `AWS/ApiGateway`
- Metrics: `Count`, `4XXError`, `5XXError`, `Latency`
- Dimension: `ApiId` = `9204cqsjrc` (your `terraform output api_gateway_id`)

4. Save dashboard
5. Run `npm run seed:demo` or `npm run test:load:api` while watching it update

---

## Step 5 — Optional alarms (bonus points)

**CloudWatch → Alarms → Create alarm**

Example:
- Metric: `AWS/Lambda` → `Errors` → `flappy-bird-prod-api`
- Condition: Greater than **0** for 1 minute
- Action: email SNS topic (optional)

---

## What to screenshot for submission

1. **DynamoDB console** — table `flappy-bird-prod-work-items` with items visible
2. **CloudWatch dashboard** — read/write spikes after seed or load test
3. **Terminal** — `npm run seed:demo` or `npm run test:load:track3` output

---

## Quick test flow (5 minutes)

```bash
cd ~/H0-Hack-the-Zero-Stack-with-Vercel-v0-and-AWS-Databases-Obi
export API_URL="$(cd infra/terraform && terraform output -raw api_endpoint)"

# 1) Seed dummy pilots + scores
npm run seed:demo

# 2) Wait ~3 minutes for metric lag

# 3) Snapshot
MINUTES_AGO=15 ./scripts/cloudwatch-load-report.sh
```

You should see `ConsumedReadCapacityUnits` and `ConsumedWriteCapacityUnits` above zero.
