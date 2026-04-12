PLUMBER_ALLOWLIST_EXACT = (
    "/health",
    "/healthz",
    "/api/v1/auth/login",
    "/api/v1/auth/reset-password",
    "/api/v1/auth/invite/accept",
    "/api/v1/me",
    "/api/v1/onboarding/status",
    "/api/v1/plumbers/onboarding",
    "/api/v1/phone/agent",
    "/api/v1/phone/agent/activation",
    "/api/v1/phone/calls",
    "/api/v1/phone/calltrace/calls",
)

PLUMBER_ALLOWLIST_PREFIX = (
    "/api/phone/twilio",
    "/api/phone/realtime",
    "/api/v1/phone/calls/",
    "/api/v1/phone/calltrace/calls/",
)

PLUMBER_DENYLIST_EXACT = (
    "/api/v1/phone/calls/debug-simulate",
    "/api/v1/phone/simulate",
)
