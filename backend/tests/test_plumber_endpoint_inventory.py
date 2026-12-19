"""
Plumber-only app endpoint inventory snapshot.

Enumerates HTTP routes from main_plumber and asserts they equal a frozen expected set.
Fails if someone adds a new router or route (accidental exposure). No new routes
without consciously updating this expected set.
Excludes WebSocket and OPTIONS/HEAD.
"""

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


def _collect_http_routes() -> list[tuple[str, list[str]]]:
    app = create_plumber_app()
    routes: list[tuple[str, list[str]]] = []
    _SKIP_METHODS = {"HEAD", "OPTIONS"}

    def walk(route_list, prefix: str = "") -> None:
        for route in route_list:
            if isinstance(route, Route):
                methods = [m for m in (route.methods or []) if m not in _SKIP_METHODS]
                if not methods:
                    continue
                path = (prefix + route.path).replace("//", "/")
                routes.append((path, sorted(methods)))
            elif isinstance(route, WebSocketRoute):
                continue  # HTTP only
            elif isinstance(route, Mount):
                path = (prefix + route.path).replace("//", "/")
                walk(route.routes, path)

    walk(app.routes)
    return sorted(routes)


def test_plumber_endpoint_inventory_equals_snapshot() -> None:
    """Frozen snapshot of plumber app HTTP routes. Update when intentionally adding routes."""
    expected = sorted(
        [
            ("/api/phone/twilio/inbound", ["GET", "POST"]),
            ("/api/phone/twilio/status", ["GET", "POST"]),
            ("/api/v1/auth/invite/accept", ["POST"]),
            ("/api/v1/auth/login", ["POST"]),
            ("/api/v1/auth/reset-password", ["POST"]),
            ("/api/v1/auth/signup", ["POST"]),
            ("/api/v1/me", ["GET"]),
            ("/api/v1/business/users", ["GET"]),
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
    actual = _collect_http_routes()
    assert actual == expected, (
        "Plumber endpoint inventory changed. "
        "If intentional, update expected in this test. "
        "If not, remove or adjust the new router/route."
    )
