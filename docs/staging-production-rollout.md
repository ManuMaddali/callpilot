# Staging to Production Rollout (Plumber AI)

This guide is the executable version of the rollout plan for:
- Frontend on Vercel
- Backend on Railway
- Separate Twilio subaccounts and numbers for staging and production

## 1) Environment topology

- Staging:
  - Frontend: `https://staging.<your-domain>`
  - API: `https://api-staging.<your-domain>`
  - Twilio: staging subaccount + staging number
  - DB/Redis: staging-only resources
- Production:
  - Frontend: `https://<your-domain>`
  - API: `https://api.<your-domain>`
  - Twilio: production subaccount + production number
  - DB/Redis: production-only resources

Never share DBs, Twilio numbers, or webhook endpoints across staging and production.

## 2) Backend env contract (Railway)

Use `backend/env.staging.example` and `backend/env.production.example` as templates.

Critical variables:
- `ENV`
- `DATABASE_URL`
- `ALEMBIC_DATABASE_URL`
- `SECRET_KEY`
- `ALLOWED_ORIGINS` (JSON array string)
- `ENABLE_RATE_LIMITING=true`
- `RATE_LIMIT_REDIS_URL`
- `OPENAI_API_KEY`
- `BACKEND_PUBLIC_URL`
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_VALIDATE_SIGNATURES=true`
- `TWILIO_PUBLIC_BASE_URL`
- `PLUMBER_AI_KILL_SWITCH=false`

## 3) Frontend env contract (Vercel)

Use `frontend/env.staging.example` and `frontend/env.production.example`.

Critical variables:
- `NEXT_PUBLIC_API_BASE_URL` (must end with `/api/v1`)

## 4) Staging rollout sequence

1. Create Railway staging backend service.
2. Add staging Postgres and staging Redis.
3. Set backend staging env vars in Railway.
4. Deploy backend and run migrations:
   - `alembic upgrade head`
5. Set Vercel staging env vars and deploy frontend.
6. Configure Twilio staging subaccount webhooks:
   - Voice inbound: staging API inbound endpoint
   - Status callback: staging API status endpoint
   - Media streams route through staging backend
7. Bootstrap data:
   - Create invite
   - Accept invite
   - Complete setup and activation

## 5) Staging go/no-go checklist

- Auth + onboarding:
  - Invite accept works
  - Login and `/api/v1/me` work
  - `/plumbers/setup` and `/plumbers/activate` complete
- Activation:
  - `paused/test/active` states are enforced
  - `test_allowlist` blocks/unblocks expected callers
- Twilio and realtime:
  - Signature validation enforced
  - `paused`/blocked routes do not stream
  - `active` streams and WS auth succeeds
- Call quality:
  - No lag regressions
  - Contextual Q&A during intake works
  - Farewell is spoken before call ends
- Ops:
  - Kill switch works (`PLUMBER_AI_KILL_SWITCH=true`)
  - Sentry/log stream has no high-severity regressions

## 6) Production promotion

1. Freeze commit/tag that passed staging.
2. Mirror infra shape to production (new secrets, no secret copy/paste drift).
3. Set production Twilio subaccount/number and webhooks.
4. Run migrations on production DB.
5. Deploy backend, then frontend.
6. Run production smoke checks immediately.
7. Start controlled traffic ramp.

## 7) Rollback protocol

If incidents occur:
1. Set `PLUMBER_AI_KILL_SWITCH=true` and redeploy/restart backend.
2. Roll Twilio webhooks back to last known good endpoint.
3. Roll backend to prior Railway release.
4. Revert Vercel alias to prior frontend release if needed.

## 8) Smoke execution

- Use `backend/scripts/plumber_staging_smoke_check.sh` for authenticated API smoke checks.
- Run real Twilio inbound tests from staging and production numbers after API smoke passes.
