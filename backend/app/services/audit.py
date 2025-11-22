from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.models import AuditLog


def record_audit_event(
    db: Session,
    *,
    business_id: int | None,
    user_id: int | None,
    event_type: str,
    description: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    """Persist an audit log entry describing a sensitive change."""
    entry = AuditLog(
        business_id=business_id,
        user_id=user_id,
        event_type=event_type,
        description=description,
        metadata_json=metadata,
    )
    db.add(entry)
    db.flush()
    return entry

