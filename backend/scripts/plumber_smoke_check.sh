#!/usr/bin/env bash
set -euo pipefail

# Usage:
#   API_BASE="https://api.example.com" \
#   EMAIL="owner@example.com" \
#   PASSWORD="your-password" \
#   TWILIO_TO="+15550001111" \
#   TWILIO_FROM="+15550002222" \
#   bash backend/scripts/plumber_smoke_check.sh

API_BASE="${API_BASE:-http://localhost:8000}"
EMAIL="${EMAIL:-owner@example.com}"
PASSWORD="${PASSWORD:-change-me}"
TWILIO_TO="${TWILIO_TO:-+15550001111}"
TWILIO_FROM="${TWILIO_FROM:-+15550002222}"

echo "== Login =="
LOGIN_JSON="$(curl -sS -X POST "${API_BASE}/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${EMAIL}\",\"password\":\"${PASSWORD}\"}")"
echo "${LOGIN_JSON}"
TOKEN="$(python - <<'PY' "${LOGIN_JSON}"
import json,sys
data=json.loads(sys.argv[1]) if sys.argv[1] else {}
print(data.get("access_token",""))
PY
)"
if [[ -z "${TOKEN}" ]]; then
  echo "No access token returned. Exiting."
  exit 1
fi

echo "== Me =="
curl -sS "${API_BASE}/api/v1/me" -H "Authorization: Bearer ${TOKEN}" | python -m json.tool

echo "== Onboarding PUT =="
curl -sS -X PUT "${API_BASE}/api/v1/plumbers/onboarding" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "business_name":"Smoke Plumbing",
    "business_phone":"+15551234567",
    "service_zip":"94110",
    "after_hours":true,
    "preferred_contact":"sms"
  }' | python -m json.tool

echo "== Activation PATCH (paused -> test -> active) =="
curl -sS -X PATCH "${API_BASE}/api/v1/phone/agent/activation" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"activation_status":"paused","test_allowlist":[]}' | python -m json.tool

curl -sS -X PATCH "${API_BASE}/api/v1/phone/agent/activation" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"activation_status":"test","test_allowlist":["+15550002222"]}' | python -m json.tool

curl -sS -X PATCH "${API_BASE}/api/v1/phone/agent/activation" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"activation_status":"active"}' | python -m json.tool

echo "== Twilio inbound webhook (manual simulation) =="
INBOUND_XML="$(curl -sS -X POST "${API_BASE}/api/phone/twilio/inbound" \
  --data-urlencode "To=${TWILIO_TO}" \
  --data-urlencode "From=${TWILIO_FROM}" \
  --data-urlencode "CallSid=CA_SMOKE_001")"
echo "${INBOUND_XML}"

echo
echo "Look for <Stream ...> in response when active."
echo "When paused or blocked in test mode, response should NOT contain <Stream."
