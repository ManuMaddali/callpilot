from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone


INCLUDED_MINUTES_DEFAULT = 500
OVERAGE_RATE_PER_MINUTE_DEFAULT = 0.35


@dataclass(frozen=True)
class PhoneUsageSnapshot:
    period_start: datetime
    period_end: datetime
    included_minutes: int
    used_minutes: float
    remaining_included_minutes: float
    overage_minutes: float
    projected_overage_cost: float
    percent_included_used: float


def _month_period_bounds(now: datetime | None = None) -> tuple[datetime, datetime]:
    """Return [start, end) bounds for the current month in UTC."""
    resolved = now or datetime.now(timezone.utc)
    resolved = resolved.astimezone(timezone.utc)
    start = resolved.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if start.month == 12:
        end = start.replace(year=start.year + 1, month=1)
    else:
        end = start.replace(month=start.month + 1)
    return start, end


def build_usage_snapshot(
    *,
    used_seconds: int,
    included_minutes: int = INCLUDED_MINUTES_DEFAULT,
    overage_rate_per_minute: float = OVERAGE_RATE_PER_MINUTE_DEFAULT,
    now: datetime | None = None,
) -> PhoneUsageSnapshot:
    period_start, period_end = _month_period_bounds(now)
    used_minutes = max(0.0, float(used_seconds) / 60.0)

    remaining = max(0.0, float(included_minutes) - used_minutes)
    overage = max(0.0, used_minutes - float(included_minutes))
    projected_overage_cost = overage * float(overage_rate_per_minute)
    percent = 0.0 if included_minutes <= 0 else (used_minutes / float(included_minutes)) * 100.0

    # Keep display stable; billing will be implemented later (Stripe).
    used_minutes = round(used_minutes, 1)
    remaining = round(remaining, 1)
    overage = round(overage, 1)
    projected_overage_cost = round(projected_overage_cost, 2)
    percent = round(percent, 1)

    return PhoneUsageSnapshot(
        period_start=period_start,
        period_end=period_end,
        included_minutes=included_minutes,
        used_minutes=used_minutes,
        remaining_included_minutes=remaining,
        overage_minutes=overage,
        projected_overage_cost=projected_overage_cost,
        percent_included_used=percent,
    )

