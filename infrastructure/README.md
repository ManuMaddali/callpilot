# Infrastructure

Phase 10 introduces production-ready assets:

- `backend/Dockerfile` – multi-stage Python build w/ Gunicorn
- `backend/docker-compose.yml` – API + Postgres + Redis stack for dev/staging
- `backend/gunicorn_conf.py` – worker tuning via env vars
- `docs/deployment.md` – Docker, Alembic, Render, Fly.io instructions

For environment templates copy:

- `backend/env.example` → `.env`
- `backend/env.production` → `.env.production`
- `frontend/env.local.example` → `.env.local`

See the repo root `Makefile` for standardized commands (`make dev`, `make build`, `make migrate`, etc.). Additional Terraform/Fly/Render manifests can be placed in this directory in future iterations.
