# Plumber Invite Ops Runbook

## Create a plumber invite

Run from the backend directory with production-like env vars loaded:

```
python backend/scripts/create_plumber_invite.py --email owner@example.com --business-name "Acme Plumbing"
```

What this does:
- Creates (or finds) a `Business` with category `plumber`
- Ensures a `PhoneAgentConfig` exists with `vertical_type=plumber` and `activation_status=paused`
- Creates a single-use invite (`auth_invites`) that expires in 48 hours; only the token hash is stored (raw token is never stored)
- Prints an invite link with the raw token (send this link to the invitee; do not store it)

Send the invite link to the plumber owner. The link format is:

```
https://<frontend>/invite/accept?token=<RAW_TOKEN>&next=/plumbers/setup
```

## Onboarding flow (plumber-only)

1) Invitee opens the link and creates a password at `/invite/accept`.
2) They land on `/plumbers/setup` already authenticated.
3) `/plumbers/activate` sends `PUT /api/v1/plumbers/onboarding`.
4) `/plumbers/app/overview` loads using only allowed endpoints.

## Security notes

- Tokens are stored hashed (sha256) and are single-use.
- Invites expire after 48 hours.
- `/api/v1/auth/signup` is not allowlisted in plumber-only prod.
## Plumber AI Ops Runbook

### Pause a plumber (per business)
- Call: `PATCH /api/v1/phone/agent/activation`
- Body: `{"activation_status":"paused"}` or `{"is_disabled": true}`

### Enable test mode with allowlist
- Call: `PATCH /api/v1/phone/agent/activation`
- Body: `{"activation_status":"test","test_allowlist":["+15550001111"]}`

### Activate for all callers
- Call: `PATCH /api/v1/phone/agent/activation`
- Body: `{"activation_status":"active","is_disabled": false}`

### Global kill switch
- Set env: `PLUMBER_AI_KILL_SWITCH=true`
- Restart app

### Verify kill switch
- `curl -X POST /api/phone/twilio/inbound` should return TwiML without `<Stream`
- WS connect to `/api/phone/realtime/ws/{call_id}` should close immediately

### Verify alerting
- Check Sentry for messages: `Plumber AI alert: ws_auth_failed`, `twilio_inbound_error`, `twilio_status_error`, `plumber_kill_switch_enabled`
