"""Service layer modules exposed for convenience imports."""

from __future__ import annotations

from typing import Any

__all__ = [
    "admin_service",
    "audit",
    "billing_service",
    "notifications",
    "usage_metrics",
]


def __getattr__(name: str) -> Any:
    if name in __all__:
        module = __import__(f"{__name__}.{name}", fromlist=[name])
        return module
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
