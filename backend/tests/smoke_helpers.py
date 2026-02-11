from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from app.models import AuthInvite, Business, Membership, User
from app.security import get_password_hash


def create_business_and_owner(db, email: str, password: str, *, business_name: str = "Plumber Co") -> tuple[Business, User]:
    business = Business(name=business_name, category="plumber")
    user = User(
        email=email.strip().lower(),
        hashed_password=get_password_hash(password),
        role="owner",
    )
    membership = Membership(user=user, business=business, role="owner")
    db.add_all([business, user, membership])
    db.commit()
    db.refresh(business)
    db.refresh(user)
    return business, user


def create_auth_invite(
    db,
    email: str,
    business_id: int,
    *,
    expires_in_minutes: int = 60,
) -> tuple[str, AuthInvite]:
    raw_token = secrets.token_urlsafe(36)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    invite = AuthInvite(
        token_hash=token_hash,
        email=email.strip().lower(),
        business_id=business_id,
        role="owner",
        vertical_type="plumber",
        # Keep invite expiry naive UTC for SQLite parity in tests.
        expires_at=(datetime.now(timezone.utc) + timedelta(minutes=expires_in_minutes)).replace(tzinfo=None),
    )
    db.add(invite)
    db.commit()
    db.refresh(invite)
    return raw_token, invite


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def call_json(client, method: str, path: str, *, json: dict[str, Any] | None = None, headers: dict[str, str] | None = None):
    response = client.request(method.upper(), path, json=json, headers=headers)
    try:
        body = response.json()
    except ValueError:
        body = None
    return response, body


def plumber_onboarding_payload() -> dict[str, Any]:
    return {
        "business_name": "Acme Plumbing",
        "business_phone": "+15551234567",
        "service_zip": "94110",
        "after_hours": True,
        "preferred_contact": "sms",
    }
