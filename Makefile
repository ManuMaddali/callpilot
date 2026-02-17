PROJECT_ROOT := $(shell pwd)
BACKEND_DIR := $(PROJECT_ROOT)/backend

.PHONY: dev build start stop migrate lint format typecheck test seed-stripe create-admin smoke-plumber

dev:
	cd $(BACKEND_DIR) && .venv/bin/python -m uvicorn app.main:app --reload

build:
	docker compose -f $(BACKEND_DIR)/docker-compose.yml build

start:
	docker compose -f $(BACKEND_DIR)/docker-compose.yml up

stop:
	docker compose -f $(BACKEND_DIR)/docker-compose.yml down

migrate:
	cd $(BACKEND_DIR) && alembic upgrade head

lint:
	cd $(BACKEND_DIR) && ruff check app

format:
	cd $(BACKEND_DIR) && ruff format app && black app

typecheck:
	cd $(BACKEND_DIR) && mypy app

test:
	cd $(BACKEND_DIR) && pytest

seed-stripe:
	cd $(BACKEND_DIR) && .venv/bin/python -m scripts.seed_stripe_prices


create-admin:
	cd $(BACKEND_DIR) && python -m scripts.create_admin_user --email admin@example.com

smoke-plumber:
	cd $(PROJECT_ROOT) && ./backend/scripts/plumber_staging_smoke_check.sh
