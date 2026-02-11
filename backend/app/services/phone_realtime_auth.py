from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from jose import JWTError, jwt

from app.config import Settings, get_settings
from app.security import ALGORITHM


def create_realtime_ws_token(
    call_id: str,
    settings: Settings | None = None,
    *,
    stream_sid: str | None = None,
) -> str:
    resolved = settings or get_settings()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=resolved.PHONE_REALTIME_WS_TOKEN_TTL_SECONDS)
    payload: Dict[str, Any] = {
        "call_id": call_id,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
        "nonce": secrets.token_urlsafe(12),
    }
    if stream_sid:
        payload["stream_sid"] = stream_sid
    return jwt.encode(payload, resolved.SECRET_KEY, algorithm=ALGORITHM)


def verify_realtime_ws_token(
    token: str | None,
    call_id: str,
    settings: Settings | None = None,
) -> Optional[Dict[str, Any]]:
    if not token:
        return None
    resolved = settings or get_settings()
    try:
        payload = jwt.decode(token, resolved.SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return None
    if payload.get("call_id") != call_id:
        return None
    if payload.get("exp") is None or payload.get("iat") is None or payload.get("nonce") is None:
        return None
    return payload
