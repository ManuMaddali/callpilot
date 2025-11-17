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

3. Configure environment variables. The application reads settings from the environment and an optional `.env` file in `backend/`. At minimum, set `DATABASE_URL` to your PostgreSQL connection string:
   ```bash
   export DATABASE_URL="postgresql+psycopg2://user:password@localhost:5432/local_ai_growth"
   ```

## Running the Application

Start the development server with Uvicorn:

```bash
uvicorn app.main:app --reload
```

The health check will be available at `http://127.0.0.1:8000/health`.

## Database Migrations

Alembic is configured to use the same settings as the application. Make sure `DATABASE_URL` is set before running commands.

- Create a new revision:
  ```bash
  alembic revision --autogenerate -m "describe changes"
  ```

- Apply migrations:
  ```bash
  alembic upgrade head
  ```

- Roll back (example):
  ```bash
  alembic downgrade -1
  ```

## Project Layout

```
backend/
├── app/              # FastAPI application package
├── alembic/          # Alembic configuration and migration scripts
├── alembic.ini       # Alembic CLI configuration
└── pyproject.toml    # Project metadata and dependencies
```
