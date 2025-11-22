## Deployment Guide

### 1. Environments

| Env         | DB                        | Config file               | Notes                           |
| ----------- | ------------------------ | ------------------------- | ------------------------------- |
| Local dev   | SQLite/Postgres via Docker | `backend/env.example`     | Copy to `.env` before running   |
| Staging     | Managed Postgres          | `backend/env.production`  | Use `APP_ENV=staging`           |
| Production  | Managed Postgres          | `backend/env.production`  | `USE_SQLITE_FOR_LOCAL=false`    |

> **Note:** Dotfile creation is blocked in this workspace. Copy `env.example` → `.env` and `env.production` → `.env.production` manually on your machine.

### 2. Running locally with Docker Compose

```bash
cd backend
cp env.example .env
docker compose up --build
```

Services:

- `api` – FastAPI served by Gunicorn (port 8000)
- `db` – Postgres 15 with persistent volume `db_data`
- `redis` – Optional rate-limiting backend

### 3. Database migrations

```bash
cd backend
alembic upgrade head
```

- To generate new migrations: `alembic revision --autogenerate -m "short description"`
- The runtime and Alembic both respect `ALEMBIC_DATABASE_URL` when set; otherwise `DATABASE_URL` is used.

### 4. Alembic on production

1. SSH/attach to the container or remote shell with code + virtualenv.
2. Ensure `.env.production` is present and exported.
3. Run `alembic upgrade head`.
4. Seed Stripe plan IDs if needed: `python -m scripts.seed_stripe_prices`.

### 5. Deploying to Render / Fly.io

#### Render

1. Create a new **Web Service** from the backend repo.
2. Build command: `pip install --upgrade pip && pip install .`
3. Start command: `gunicorn -c gunicorn_conf.py app.main:app`
4. Add environment variables from `.env.production`. Use Render Postgres add-on and set `DATABASE_URL`.
5. Optional: add a Redis instance and wire `RATE_LIMIT_REDIS_URL`.

#### Fly.io

1. Install `flyctl` and run `fly launch` inside `backend/` (do not deploy yet).
2. Use Postgres add-on: `fly postgres create`. Capture the connection string.
3. Set secrets: `fly secrets set APP_ENV=production DATABASE_URL=... SECRET_KEY=...`
4. Deploy: `fly deploy --remote-only`.
5. Run migrations: `fly ssh console -C "cd /app && alembic upgrade head"`.

### 6. Observability

- Sentry DSN configured via `SENTRY_DSN`.
- Structured logs flow through `logging.ini`.
- `/health` endpoint checks DB connectivity.

### 7. Frontend deployment

1. `cd frontend && npm install && npm run build`.
2. For Vercel/Netlify, set the same `NEXT_PUBLIC_*` env vars as in `env.local.example`.
3. Point the frontend at the deployed API (`NEXT_PUBLIC_API_BASE_URL`).

### 8. Helpful scripts

| Script                                       | Purpose                                        |
| -------------------------------------------- | ---------------------------------------------- |
| `python -m scripts.create_admin_user`        | Bootstrap a platform admin + membership        |
| `python -m scripts.sync_plans_with_stripe`   | Pull latest plan metadata from Stripe          |
| `python -m scripts.check_stripe_plan_consistency` | Compare DB vs Stripe price IDs              |
| `python -m scripts.migrate_business_data --export backup.json` | Export business summaries           |


