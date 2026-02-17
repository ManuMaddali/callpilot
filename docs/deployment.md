## Deployment Guide

### 1. Environments

| Env         | DB                  | Backend template                    | Frontend template                |
| ----------- | ------------------- | ----------------------------------- | -------------------------------- |
| Local dev   | SQLite/Postgres     | `backend/env.example`               | `frontend/env.local.example`     |
| Staging     | Managed Postgres    | `backend/env.staging.example`       | `frontend/env.staging.example`   |
| Production  | Managed Postgres    | `backend/env.production.example`    | `frontend/env.production.example`|

> **Note:** Dotfile creation can be blocked in this workspace. Copy template files manually on your machine as needed.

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

### 5. Deploying to Railway (backend) + Vercel (frontend)

#### Railway (backend)

1. Create Railway services for `staging` and `production`.
2. Attach Postgres and Redis to each environment separately.
3. Set environment variables from:
   - `backend/env.staging.example` for staging
   - `backend/env.production.example` for production
4. Ensure runtime starts plumber app:
   - `gunicorn -c /app/gunicorn_conf.py app.main_plumber:app`
5. Run migrations on each environment:
   - `alembic upgrade head`
6. Confirm `TWILIO_VALIDATE_SIGNATURES=true`, `TWILIO_PUBLIC_BASE_URL`, `RATE_LIMIT_REDIS_URL`, and `OPENAI_API_KEY` are set.

#### Vercel (frontend)

1. Create Vercel projects/environments for staging and production.
2. Set environment variables from:
   - `frontend/env.staging.example`
   - `frontend/env.production.example`
3. Set `NEXT_PUBLIC_API_BASE_URL` to Railway API URL ending in `/api/v1`.
4. Deploy staging first, then production after staging passes.

### 6. Observability

- Sentry DSN configured via `SENTRY_DSN`.
- Structured logs flow through `logging.ini`.
- `/health` endpoint checks DB connectivity.

### 7. Frontend deployment

1. `cd frontend && npm install && npm run build`.
2. For Vercel/Netlify, set the same `NEXT_PUBLIC_*` env vars as in the env templates.
3. Point the frontend at the deployed API (`NEXT_PUBLIC_API_BASE_URL`).

### 8. Staging -> Production promotion flow

1. Pass staging smoke + Twilio validation checks.
2. Tag/freeze the release commit.
3. Deploy backend to production and run migrations.
4. Deploy frontend to production.
5. Switch Twilio production subaccount webhooks to production backend.
6. Run production smoke checks immediately.

See `docs/staging-production-rollout.md` for the full checklist and rollback procedure.

### 9. Helpful scripts

| Script                                       | Purpose                                        |
| -------------------------------------------- | ---------------------------------------------- |
| `python -m scripts.create_admin_user`        | Bootstrap a platform admin + membership        |
| `python -m scripts.migrate_business_data --export backup.json` | Export business summaries           |
| `./scripts/plumber_staging_smoke_check.sh`   | Authenticated API smoke checks for staging/prod plumber workflow |


