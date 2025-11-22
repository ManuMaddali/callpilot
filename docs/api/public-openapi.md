## Public API Documentation

### OpenAPI + Swagger

- Swagger UI: `https://<api-domain>/docs`
- ReDoc: `https://<api-domain>/redoc`
- Raw schema: `https://<api-domain>/openapi.json`

### Versioning

All endpoints are namespaced under `/api/v1`. The `API_VERSION` setting controls the prefix and is surfaced in the FastAPI application factory.

### Generating the schema locally

```bash
cd backend
uvicorn app.main:app --reload
curl http://127.0.0.1:8000/openapi.json --output openapi.json
```

You can import the resulting `openapi.json` into Postman, Stoplight, or any tool that supports the OpenAPI 3.1 specification.

### Postman

- Stripe billing flows: `local-ai-growth-phase9-stripe.postman_collection.json`
- Admin API: `local-ai-growth-phase10-admin.postman_collection.json`

Recommended environment variables:

| Variable     | Example value                |
| ------------ | ---------------------------- |
| `baseUrl`    | `http://localhost:8000`      |
| `accessToken`| JWT from `/api/v1/auth/login`|
| `businessId` | Numeric business ID          |

### Examples

- `POST /api/v1/billing/checkout-session` – create Stripe Checkout link
- `POST /api/v1/admin/force-plan` – override a tenant’s plan (admin only)
- `GET /api/v1/google/connect` – generate Google OAuth URL
- `GET /api/v1/reviews` – paginated reviews, requires reviews feature flag

Ensure that sensitive errors are hidden behind the sanitized responses implemented in `app/exceptions.py`; real details are captured via Sentry.

