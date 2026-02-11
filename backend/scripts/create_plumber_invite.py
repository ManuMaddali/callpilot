from __future__ import annotations

import argparse
import os
import secrets
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import hashlib

from app.config import get_settings
from app.db import SessionLocal
from app.models import AuthInvite, Business
from app.services.phone_agent import get_or_create_phone_agent_config


def _get_frontend_base_url() -> str:
    base = (
        os.environ.get("PLUMBER_PUBLIC_APP_URL")
        or os.environ.get("FRONTEND_PUBLIC_BASE_URL")
        or os.environ.get("NEXT_PUBLIC_APP_URL")
    )
    if base:
        return base.rstrip("/")
    sys.stderr.write("WARNING: No frontend base URL set (PLUMBER_PUBLIC_APP_URL, FRONTEND_PUBLIC_BASE_URL, or NEXT_PUBLIC_APP_URL). Using http://localhost:3000\n")
    return "http://localhost:3000"


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a plumber invite link.")
    parser.add_argument("--email", required=True, help="Invitee email address.")
    parser.add_argument("--business-name", required=False, help="Business name for the plumber account.")
    parser.add_argument("--name", required=False, help="Invitee display name (optional).")
    args = parser.parse_args()

    settings = get_settings()
    email = args.email.strip().lower()
    business_name = (args.business_name or "Plumber Business").strip()

    raw_token = secrets.token_urlsafe(48)  # Never stored; only hash is persisted
    token_hash = _hash_token(raw_token)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=48)

    with SessionLocal() as session:
        business = session.query(Business).filter(Business.name == business_name).first()
        if business is None:
            business = Business(name=business_name, category="plumber")
            session.add(business)
            session.flush()

        config = get_or_create_phone_agent_config(session, business)
        config.vertical_type = "plumber"
        config.activation_status = "paused"
        session.add(config)

        invite = AuthInvite(
            token_hash=token_hash,
            email=email,
            business_id=business.id,
            role="owner",
            vertical_type="plumber",
            expires_at=expires_at,
        )
        session.add(invite)
        session.commit()

    next_path = "/plumbers/setup"
    base_url = _get_frontend_base_url()
    query = urlencode({"token": raw_token, "next": next_path})
    invite_link = f"{base_url}/invite/accept?{query}"
    print("Invite link:")
    print(invite_link)
    if args.name:
        print(f"Name (optional, not stored): {args.name}")


if __name__ == "__main__":
    main()
