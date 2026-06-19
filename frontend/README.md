# Frontend (v0 / Vercel)

Next.js app for the Flappy Bird global leaderboard.

## Environment

```bash
cp .env.example .env.local
```

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | API Gateway URL from Terraform `api_endpoint` |

## Local development

```bash
npm install
npm run dev
```

## Deploy to v0.app / Vercel

### Vercel settings (use exactly this)

| Setting | Value |
|---------|--------|
| Framework Preset | **Next.js** |
| Root Directory | `frontend` |
| Install Command | **Override OFF** |
| Build Command | **Override OFF** |
| Output Directory | **Override OFF** |
| Node.js Version | **20.x** |

**Do not** use root `vercel.json` with `--prefix frontend` when Root Directory is already `frontend` — that breaks the build in ~3 seconds.

The yellow warning *"Production deployment differs from Project Settings"* means you changed settings after a successful build. Turn overrides **OFF** to match the deployment that showed **Ready**.

This repo’s Next.js app lives in **`frontend/`**, not the repository root. If Vercel deploys the repo root you will get **404: NOT_FOUND**.

### Option A — Fix in Vercel (recommended)

1. Open [vercel.com](https://vercel.com) → your project → **Settings** → **General**
2. Set **Root Directory** to `frontend` → **Save**
3. **Deployments** → latest deployment → **⋯** → **Redeploy**
4. Set environment variable **`NEXT_PUBLIC_API_URL`** = your Terraform `api_endpoint`
5. Redeploy again if you added the env var after the first deploy

### Option B — Import via v0.app

1. [v0.app](https://v0.app) → **Git Import** → select this repo
2. When asked for **Root Directory**, enter: `frontend`
3. Add env var `NEXT_PUBLIC_API_URL`
4. **Publish to Production**

### After you have a live URL

Add it to `infra/terraform/terraform.tfvars` → `cors_allowed_origins` → `terraform apply`

## Pages

- `/` — landing + architecture overview
- `/play` — Flappy Bird canvas game with score sync
- `/leaderboard` — global rankings
- `/register` / `/login` — account creation and sign-in
