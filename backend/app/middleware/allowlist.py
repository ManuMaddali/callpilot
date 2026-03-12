from __future__ import annotations

from typing import Iterable

from starlette.responses import JSONResponse


class AllowlistMiddleware:
    def __init__(
        self,
        app,
        *,
        allowlist_exact: Iterable[str],
        allowlist_prefix: Iterable[str],
        denylist_exact: Iterable[str] | None = None,
        denylist_prefix: Iterable[str] | None = None,
        enabled: bool = True,
    ) -> None:
        self.app = app
        self.enabled = enabled
        self.allowlist_exact = tuple(allowlist_exact)
        self.allowlist_prefix = tuple(allowlist_prefix)
        self.denylist_exact = tuple(denylist_exact or ())
        self.denylist_prefix = tuple(denylist_prefix or ())

    def _allowed(self, path: str) -> bool:
        if path in self.denylist_exact:
            return False
        if any(path.startswith(prefix) for prefix in self.denylist_prefix):
            return False
        if path in self.allowlist_exact:
            return True
        return any(path.startswith(prefix) for prefix in self.allowlist_prefix)

    async def __call__(self, scope, receive, send):
        if not self.enabled:
            return await self.app(scope, receive, send)

<<<<<<< HEAD
        # Never block OPTIONS — let CORSMiddleware handle all preflight requests
=======
        # Never block OPTIONS — CORSMiddleware must handle all preflight requests
>>>>>>> staging
        if scope.get("type") == "http" and scope.get("method") == "OPTIONS":
            return await self.app(scope, receive, send)

        path = scope.get("path", "")
        if self._allowed(path):
            return await self.app(scope, receive, send)

        if scope["type"] == "http":
            response = JSONResponse({"detail": "Not Found"}, status_code=404)
            return await response(scope, receive, send)
        if scope["type"] == "websocket":
            await send({"type": "websocket.close", "code": 4404, "reason": "Not Found"})
            return None
        return await self.app(scope, receive, send)
