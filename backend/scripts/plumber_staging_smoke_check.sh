#!/usr/bin/env bash
set -euo pipefail

# Authenticated API smoke checks for staging/prod plumber workflow.
# Usage:
#   API_BASE_URL="https://api-staging.example.com" \
#   EMAIL="owner@example.com" \
#   PASSWORD="..." \
#   ./backend/scripts/plumber_staging_smoke_check.sh

API_BASE_URL="${API_BASE_URL:-}"
EMAIL="${EMAIL:-}"
PASSWORD="${PASSWORD:-}"

if [[ -z "$API_BASE_URL" || -z "$EMAIL" || -z "$PASSWORD" ]]; then
  echo "Missing required env vars. Set API_BASE_URL, EMAIL, PASSWORD."
  exit 1
fi

V1_BASE="${API_BASE_URL%/}/api/v1"

echo "== Login =="
LOGIN_RESPONSE="$(curl -sS -X POST "${V1_BASE}/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${EMAIL}\",\"password\":\"${PASSWORD}\"}")"
TOKEN="$(printf '%s' "$LOGIN_RESPONSE" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("access_token",""))')"
if [[ -z "$TOKEN" ]]; then
  echo "Login failed: $LOGIN_RESPONSE"
  exit 1
fi

AUTH_HEADER="Authorization: Bearer ${TOKEN}"

echo "== /me =="
curl -sS "${V1_BASE}/me" -H "$AUTH_HEADER" | python3 -m json.tool >/dev/null
echo "ok"

echo "== Onboarding status =="
curl -sS "${V1_BASE}/onboarding/status" -H "$AUTH_HEADER" | python3 -m json.tool >/dev/null
echo "ok"

echo "== Phone agent config =="
curl -sS "${V1_BASE}/phone/agent" -H "$AUTH_HEADER" | python3 -m json.tool >/dev/null
echo "ok"

echo "== Activation check =="
curl -sS "${V1_BASE}/phone/agent/activation" -H "$AUTH_HEADER" | python3 -m json.tool >/dev/null
echo "ok"

echo "== Toggle activation: paused -> active -> paused =="
curl -sS -X PATCH "${V1_BASE}/phone/agent/activation" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"activation_status":"paused"}' | python3 -m json.tool >/dev/null
curl -sS -X PATCH "${V1_BASE}/phone/agent/activation" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"activation_status":"active"}' | python3 -m json.tool >/dev/null
curl -sS -X PATCH "${V1_BASE}/phone/agent/activation" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"activation_status":"paused"}' | python3 -m json.tool >/dev/null
echo "ok"

cat <<'EOF'
Smoke checks complete.

Manual Twilio checks still required:
1) Inbound call in paused/test mode (should block stream).
2) Inbound call in active mode (should start stream and WS auth).
3) Farewell end behavior and contextual Q&A quality.
EOF
