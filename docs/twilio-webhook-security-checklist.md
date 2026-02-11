## Manual Verification Checklist

- Confirm `TWILIO_PUBLIC_BASE_URL` matches the public webhook domain in staging.
- Place a test call/SMS from Twilio and verify the webhook returns 200.
- Send a request with a bad or missing `X-Twilio-Signature` and verify a 403 response.
- Inspect logs for `phone_twilio_inbound` and `phone_twilio_status` entries to ensure phone numbers are masked.
- Confirm no full Twilio payloads are present in logs (only call/message IDs, masked from/to, status, request_id).
