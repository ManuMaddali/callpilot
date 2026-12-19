from __future__ import annotations

import os
from pathlib import Path
import sys
import types

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("ENV", "local")
os.environ.setdefault("USE_SQLITE_FOR_LOCAL", "true")
os.environ.setdefault("SQLITE_PATH", ":memory:")

if "audioop" not in sys.modules:
    audioop_stub = types.ModuleType("audioop")

    class AudioopError(Exception):
        pass

    def _unavailable(*_args, **_kwargs):
        raise AudioopError("audioop unavailable in test environment")

    audioop_stub.error = AudioopError
    audioop_stub.ulaw2lin = _unavailable
    audioop_stub.rms = _unavailable
    audioop_stub.ratecv = _unavailable
    audioop_stub.lin2ulaw = _unavailable
    sys.modules["audioop"] = audioop_stub

from app.main_plumber import create_plumber_app
from starlette.routing import Mount, Route, WebSocketRoute


def _collect_routes():
    app = create_plumber_app()
    routes = []
    for route in app.routes:
        if isinstance(route, Route):
            methods = sorted([method for method in (route.methods or [])])
            routes.append((route.path, methods))
        elif isinstance(route, WebSocketRoute):
            routes.append((route.path, ["WEBSOCKET"]))
        elif isinstance(route, Mount):
            continue
    return sorted(routes)


def test_plumber_endpoint_inventory_snapshot() -> None:
    expected = sorted(
        [
            ("/api/phone/realtime/ws/{call_id}", ["WEBSOCKET"]),
            ("/api/phone/realtime/ws/{call_id}/{path_token}", ["WEBSOCKET"]),
            ("/api/phone/twilio/inbound", ["GET", "POST"]),
            ("/api/phone/twilio/status", ["GET", "POST"]),
            ("/api/v1/auth/invite/accept", ["POST"]),
            ("/api/v1/auth/login", ["POST"]),
            ("/api/v1/auth/reset-password", ["POST"]),
            ("/api/v1/auth/signup", ["POST"]),
            ("/api/v1/business/users", ["GET"]),
            ("/api/v1/me", ["GET"]),
            ("/api/v1/onboarding/profile", ["GET"]),
            ("/api/v1/onboarding/profile", ["POST"]),
            ("/api/v1/onboarding/status", ["GET"]),
            ("/api/v1/onboarding/tagline", ["POST"]),
            ("/api/v1/phone/agent", ["GET"]),
            ("/api/v1/phone/agent", ["PUT"]),
            ("/api/v1/phone/agent/activation", ["PATCH"]),
            ("/api/v1/phone/agent/hours", ["PATCH"]),
            ("/api/v1/phone/analytics/overview", ["GET"]),
            ("/api/v1/phone/calls", ["GET"]),
            ("/api/v1/phone/calls/debug-simulate", ["POST"]),
            ("/api/v1/phone/calls/{call_id}", ["GET"]),
            ("/api/v1/phone/calltrace/calls", ["GET"]),
            ("/api/v1/phone/calltrace/calls/{call_id}", ["GET"]),
            ("/api/v1/phone/calltrace/calls/{call_id}/export", ["GET"]),
            ("/api/v1/phone/context", ["GET"]),
            ("/api/v1/phone/context", ["POST"]),
            ("/api/v1/phone/knowledge", ["GET"]),
            ("/api/v1/phone/knowledge", ["POST"]),
            ("/api/v1/phone/knowledge/{entry_id}", ["DELETE"]),
            ("/api/v1/phone/simulate", ["POST"]),
            ("/api/v1/phone/usage", ["GET"]),
            ("/api/v1/plumbers/onboarding", ["PUT"]),
            ("/health", ["GET"]),
        ]
    )
    assert _collect_routes() == expected
