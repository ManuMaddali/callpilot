# Backend

Backend service for the Local AI Growth Suite built with FastAPI, SQLAlchemy, and Alembic.

## Prerequisites

- Python 3.10 or newer
- Access to a PostgreSQL instance (local or remote)

## Initial Setup

1. Create and activate a virtual environment:
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   ```

2. Install dependencies:
   ```bash
   pip install --upgrade pip
   pip install -e .
   ```

3. Copy the sample environment file (dotfiles cannot be committed in this workspace):
   ```bash
   cp env.example .env
   ```
   Update values for Stripe, Google, Sentry, database credentials, etc. Production deployments can start from `env.production` (rename to `.env.production` on your machine).

4. (Optional) Launch Postgres/Redis + API via Docker:
   ```bash
   docker compose up --build
   ```

## Dependencies

In addition to FastAPI, SQLAlchemy, and Alembic, Phase 3 introduces:

- `passlib[bcrypt]` for password hashing
- `python-jose[cryptography]` for JWT signing and verification
- `openai` for generating AI-powered review replies

Install them via `pip install -e .` after updating `pyproject.toml` or run `pip install passlib[bcrypt] python-jose[cryptography]` inside your virtual environment.

## Running the Application

### FastAPI (local venv)

```bash
uvicorn app.main:app --reload --port 8000
```

API base path: `http://127.0.0.1:8000/api/v1`. Health check: `http://127.0.0.1:8000/health`.

## Production hardening (plumber-only)

Required env vars in production:
- `SECRET_KEY` (>=32 chars, non-default)
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_PUBLIC_BASE_URL`
- `OPENAI_API_KEY`
- `RATE_LIMIT_REDIS_URL`
- `ENABLE_RATE_LIMITING=true`
- `PLUMBER_ALLOWLIST_ENABLED=true` (for `app.main_plumber:app`)

### Make targets

From repo root:

| Command        | Description                         |
| -------------- | ----------------------------------- |
| `make dev`     | FastAPI auto-reload server          |
| `make build`   | Build Docker images                 |
| `make start`   | `docker compose up`                 |
| `make migrate` | Run `alembic upgrade head`          |
| `make lint`    | Ruff lint                           |
| `make typecheck` | mypy                             |
| `make test`    | pytest                              |

## Stripe Billing

1. Apply migrations (adds Stripe columns and `subscriptions` updates):
   ```bash
   alembic upgrade head
   ```
2. Configure Stripe price IDs and sync them to the database:
   ```bash
   cd backend
   python -m scripts.seed_stripe_prices
   ```
   The script reads the `STRIPE_PRICE_*` environment variables and updates `SubscriptionPlan.stripe_price_id`.
3. Start the API server and the Stripe CLI webhook tunnel:
   ```bash
   uvicorn app.main:app --reload
   stripe listen --forward-to http://127.0.0.1:8000/api/stripe/webhook
   ```
4. Use the Phase 9 Postman collection (`local-ai-growth-phase9-stripe.postman_collection.json`) to walk through:
   - `GET /api/billing/plans`
   - `POST /api/billing/checkout-session`
   - `POST /api/billing/portal-session`
   - `GET /api/billing/subscription`
   - `POST /api/stripe/webhook` (replay mode or via Stripe CLI)

### Billing API Curl Examples

```bash
# Plans
curl -H "Authorization: Bearer $TOKEN" \
  http://127.0.0.1:8000/api/billing/plans

# Checkout Session
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"plan_id": 4}' \
  http://127.0.0.1:8000/api/billing/checkout-session

# Billing Portal
curl -X POST -H "Authorization: Bearer $TOKEN" \
  http://127.0.0.1:8000/api/billing/portal-session

# Subscription Summary
curl -H "Authorization: Bearer $TOKEN" \
  http://127.0.0.1:8000/api/billing/subscription
```

## Database Migrations

Alembic shares settings with the app via `app.config`. `ALEMBIC_DATABASE_URL` overrides the default.

- Autogenerate a revision:
  ```bash
  alembic revision --autogenerate -m "describe changes"
  ```

- Apply migrations:
  ```bash
  alembic upgrade head
  ```

- Roll back:
  ```bash
  alembic downgrade -1
  ```

## Sample API Usage
## Scripts

| Script | Purpose |
| --- | --- |
| `python -m scripts.create_admin_user --email admin@example.com` | Bootstrap the first platform admin and associated business |
| `python -m scripts.seed_stripe_prices` | Persist `STRIPE_PRICE_*` env vars into DB plans |
| `python -m scripts.sync_plans_with_stripe` | Pull metadata (price, currency, product IDs) from Stripe |
| `python -m scripts.check_stripe_plan_consistency` | Compare DB vs live Stripe configuration |
| `python -m scripts.migrate_business_data --export backup.json` | Export or import business summaries |
| `./scripts/plumber_staging_smoke_check.sh` | Authenticated staging/prod plumber API smoke checks |

## Deployment Docs

- `../docs/deployment.md` – Docker, Railway + Vercel deployment instructions
- `../docs/staging-production-rollout.md` – staging-to-prod checklist and rollback
- `../docs/api/public-openapi.md` – Publishing OpenAPI + Postman collections

Replace payload values as needed.

- **Signup**
  ```bash
  curl -X POST http://127.0.0.1:8000/api/auth/signup \
    -H "Content-Type: application/json" \
    -d '{
      "email": "owner@example.com",
      "password": "example-password",
      "name": "Owner",
      "business_name": "Owner LLC",
      "business_category": "consulting"
    }'
  ```

- **Login**
  ```bash
  curl -X POST http://127.0.0.1:8000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{
      "email": "owner@example.com",
      "password": "example-password"
    }'
  ```

- **Current user & business (`/me`)**
  ```bash
  curl http://127.0.0.1:8000/api/me \
    -H "Authorization: Bearer <ACCESS_TOKEN>"
  ```

- **Create review**
  ```bash
  curl -X POST http://127.0.0.1:8000/api/reviews \
    -H "Authorization: Bearer <ACCESS_TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{
      "rating": 5,
      "author_name": "Happy Customer",
      "content": "Fantastic experience!"
    }'
  ```

- **List reviews**
  ```bash
  curl http://127.0.0.1:8000/api/reviews?limit=20&offset=0 \
    -H "Authorization: Bearer <ACCESS_TOKEN>"
  ```

- **Generate AI reply**
  ```bash
  curl -X POST http://127.0.0.1:8000/api/reviews/1/generate-reply \
    -H "Authorization: Bearer <ACCESS_TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{
      "tone": "friendly",
      "instructions": "Highlight our extended warranty."
    }'
  ```

- **Select reply**
  ```bash
  curl -X POST http://127.0.0.1:8000/api/reviews/1/select-reply \
    -H "Authorization: Bearer <ACCESS_TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{"reply_id": 2}'
  ```
