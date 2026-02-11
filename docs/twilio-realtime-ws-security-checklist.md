## Manual Verification Checklist

- Ensure Twilio inbound webhook responds with a Stream URL containing `?token=...`.
- Place a test call and confirm the Media Stream connects successfully.
- Attempt a WS connect without `token` and verify the connection is rejected immediately.
- Attempt a WS connect with an altered token and verify rejection.
- Confirm logs show `Realtime WS auth failed` without leaking token contents.
