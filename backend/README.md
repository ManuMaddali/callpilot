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

3. Configure environment variables. The application reads settings from the environment and an optional `.env` file in `backend/`:
   - `DATABASE_URL`: SQLAlchemy-compatible connection string.
   - `SECRET_KEY`: Secret used to sign JWTs (defaults to `change-me-in-production`).

## Dependencies

In addition to FastAPI, SQLAlchemy, and Alembic, Phase 3 introduces:

- `passlib[bcrypt]` for password hashing
- `python-jose[cryptography]` for JWT signing and verification
- `openai` for generating AI-powered review replies

Install them via `pip install -e .` after updating `pyproject.toml` or run `pip install passlib[bcrypt] python-jose[cryptography]` inside your virtual environment.

## Running the Application

Start the development server with Uvicorn:

```bash
uvicorn app.main:app --reload
```

API base path: `http://127.0.0.1:8000/api`. The health check remains at `http://127.0.0.1:8000/health`.

## Database Migrations

Alembic is configured to use the same settings as the application. Ensure `DATABASE_URL` is set before running commands.

- Autogenerate a revision when models change:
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

The Phase 2 migration lives in `alembic/versions/202411170001_add_user_business_membership.py` and creates the `users`, `businesses`, and `memberships` tables.

## Sample API Usage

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
