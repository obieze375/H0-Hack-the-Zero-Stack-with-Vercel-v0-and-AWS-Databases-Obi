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

## Deploy to v0.app

1. Create a new v0 project and import this `frontend/` directory
2. Set `NEXT_PUBLIC_API_URL` in project environment variables
3. Deploy / publish
4. Add your live v0 URL to AWS `cors_allowed_origins` in Terraform

## Pages

- `/` — landing + architecture overview
- `/play` — Flappy Bird canvas game with score sync
- `/leaderboard` — global rankings
- `/register` / `/login` — account creation and sign-in
