from __future__ import annotations

from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Business, Membership, User
from app.security import ALGORITHM, SECRET_KEY

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    db: Session = Depends(get_db),
) -> User:
    """Resolve the authenticated user from the bearer token."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError as exc:
        raise credentials_exception from exc

    subject = payload.get("sub")
    if subject is None:
        raise credentials_exception

    user = db.get(User, int(subject))
    if user is None:
        raise credentials_exception

    return user


def get_current_business(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Session = Depends(get_db),
) -> Business:
    """Return the primary business for the authenticated user."""
    business = (
        db.query(Business)
        .join(Membership, Membership.business_id == Business.id)
        .filter(Membership.user_id == current_user.id)
        .order_by(Membership.created_at.asc())
        .first()
    )

    if business is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No business associated with the authenticated user",
        )

    return business


def _ensure_feature_enabled(
    current_business: Business,
    feature_attr: str,
    error_detail: str,
) -> None:
    subscription = current_business.subscription
    if (
        not subscription
        or not subscription.plan
        or not subscription.is_active
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=error_detail,
        )

    if not getattr(subscription.plan, feature_attr, False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=error_detail,
        )


def require_reviews_feature(
    current_business: Annotated[Business, Depends(get_current_business)],
) -> None:
    _ensure_feature_enabled(
        current_business,
        feature_attr="has_reviews",
        error_detail="Reviews feature is not enabled for your current plan.",
    )


def require_social_feature(
    current_business: Annotated[Business, Depends(get_current_business)],
) -> None:
    _ensure_feature_enabled(
        current_business,
        feature_attr="has_social",
        error_detail="Social content feature is not enabled for your current plan.",
    )


def require_phone_feature(
    current_business: Annotated[Business, Depends(get_current_business)],
) -> None:
    _ensure_feature_enabled(
        current_business,
        feature_attr="has_phone",
        error_detail="Phone agent feature is not enabled for your current plan.",
    )


__all__ = (
    "get_db",
    "get_current_user",
    "get_current_business",
    "require_reviews_feature",
    "require_social_feature",
    "require_phone_feature",
)


