from __future__ import annotations

import argparse
import sys
from getpass import getpass

from sqlalchemy import select

from app.db import SessionLocal
from app.models import Business, Membership, User
from app.security import get_password_hash


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Create or promote a platform admin user.")
    parser.add_argument("--email", required=True, help="Email address for the admin user.")
    parser.add_argument("--password", help="Password for the admin user (prompted if omitted).")
    parser.add_argument("--name", default="Founder", help="Display name for the admin user.")
    parser.add_argument("--business-id", type=int, help="Attach the admin to an existing business ID.")
    parser.add_argument("--business-name", default="Local AI Growth Admin", help="Name for a new business when created.")
    parser.add_argument(
        "--business-category",
        default="software",
        help="Category for the new business when one is created.",
    )
    parser.add_argument("--force", action="store_true", help="Overwrite existing user role if necessary.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    password = args.password or getpass("Password (will not echo): ")
    if not password:
        print("Password is required.", file=sys.stderr)
        sys.exit(1)

    email = args.email.lower()

    session = SessionLocal()
    try:
        user = session.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if user and not args.force and user.role != "admin":
            print("User already exists. Re-run with --force to promote to admin.", file=sys.stderr)
            sys.exit(1)
        if user and args.force:
            user.role = "admin"
            session.add(user)
        if not user:
            user = User(email=email, name=args.name, hashed_password=get_password_hash(password), role="admin")
            session.add(user)
            session.flush()

        if args.business_id:
            business = session.get(Business, args.business_id)
            if business is None:
                print(f"Business {args.business_id} does not exist.", file=sys.stderr)
                sys.exit(1)
        else:
            business = Business(name=args.business_name, category=args.business_category)
            session.add(business)
            session.flush()

        existing_membership = (
            session.query(Membership)
            .filter(Membership.user_id == user.id, Membership.business_id == business.id)
            .first()
        )
        if not existing_membership:
            membership = Membership(user_id=user.id, business_id=business.id, role="owner")
            session.add(membership)

        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()

    print(f"Admin user {email} ready. Business ID: {business.id}")


if __name__ == "__main__":
    main()

