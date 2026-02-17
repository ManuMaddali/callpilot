from __future__ import annotations

# ---------------------------------------------------------------------------
# Feature Gate Summary (for onboarding/social upload debugging)
# ---------------------------------------------------------------------------
# - All feature checks funnel through require_* functions below, which call
#   `_ensure_feature_enabled(feature_attr=...)`.
# - Social uploads (and every /social route) include `Depends(require_social_feature)`
#   in their router definition (see `app/routers/uploads.py` and `app/routers/social.py`),
#   so they look for the `has_social` flag on the current business subscription.
# - The only feature attrs in use are:
#     * "has_reviews"  -> Reviews workspace & APIs
#     * "has_social"   -> Social workspace, uploads, generation
#     * "has_phone"    -> Phone agent features
# - These attributes come directly from `SubscriptionPlan` rows (columns
#   `has_reviews`, `has_social`, `has_phone`). The FastAPI dependency checks
#   `current_business.subscription.plan` and raises:
#     "Social content feature is not enabled for your current plan."
#   when `has_social` is false or the subscription is missing/inactive.
# - Plan tiers are derived in `app/services/billing_service.py` via
#   `PLAN_TIER_ORDER` (basic_reviews/social_pro/call_agent/full_suite). In prod
#   the Stripe webhook moves businesses between plans; locally we can override
#   via the `LOCAL_FORCE_ALL_FEATURES` setting or by editing the `plans` table.
# ---------------------------------------------------------------------------

from typing import Annotated, Callable

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.config import Environment, get_settings
from app.db import get_db
from app.models import Business, Membership, User
from app.exceptions import forbidden
from app.security import ALGORITHM, SECRET_KEY
from app.services.billing_service import get_feature_flags_for_plan

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

OWNER_ROLES = {"owner", "admin"}
STAFF_ROLES = {"staff", "owner", "admin"}
ADMIN_ROLES = {"admin"}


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

    if not business.is_active:
        raise forbidden("This business has been deactivated. Contact support for assistance.")

    return business


def require_admin_user(current_user: Annotated[User, Depends(get_current_user)]) -> User:
    """Ensure the authenticated user is a platform admin."""
    if current_user.role not in ADMIN_ROLES:
        raise forbidden("Admin privileges required.")
    return current_user


def require_platform_owner_email(current_user: Annotated[User, Depends(get_current_user)]) -> User:
    """Lock down owner-only ops dashboards to a single email."""
    allowed = "manumaddali1999@gmail.com"
    if (current_user.email or "").strip().lower() != allowed:
        raise forbidden("Admin privileges required.")
    return current_user


def require_business_role(
    allowed_roles: set[str],
) -> Callable[[Annotated[User, Depends(get_current_user)], Annotated[Business, Depends(get_current_business)], Session], Membership]:
    """Factory returning a dependency ensuring the user's membership matches allowed roles."""

    def dependency(
        current_user: Annotated[User, Depends(get_current_user)],
        current_business: Annotated[Business, Depends(get_current_business)],
        db: Session = Depends(get_db),
    ) -> Membership:
        membership = (
            db.query(Membership)
            .filter(Membership.user_id == current_user.id, Membership.business_id == current_business.id)
            .first()
        )

        if membership is None or membership.role not in allowed_roles:
            raise forbidden("You do not have access to this resource.")

        return membership

    return dependency


def _ensure_feature_enabled(
    current_business: Business,
    feature_attr: str,
    error_detail: str,
) -> None:
    settings = get_settings()
    if settings.ENV == Environment.LOCAL and settings.LOCAL_FORCE_ALL_FEATURES:
        return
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

    feature_flags = get_feature_flags_for_plan(subscription.plan)
    if not feature_flags.get(feature_attr, False):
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


def _is_plumber_vertical(current_business: Business) -> bool:
    """Best-effort plumber detection for phone-first workflow.

    Some plumber accounts reach the plumber UI before `business.category` is set
    to "plumber". In those cases we can still identify them via the phone agent
    config (or profile) vertical type.
    """

    category = str(getattr(current_business, "category", "") or "").strip().lower()
    if category in {"plumber", "plumbers", "plumbing"} or "plumb" in category:
        return True

    agent_config = getattr(current_business, "phone_agent_config", None)
    vertical_type = str(getattr(agent_config, "vertical_type", "") or "").strip().lower()
    if vertical_type == "plumber":
        return True

    profile = getattr(current_business, "profile", None)
    profile_vertical = str(getattr(profile, "vertical_type", "") or "").strip().lower()
    if profile_vertical == "plumber":
        return True

    return False


def require_phone_feature(
    current_business: Annotated[Business, Depends(get_current_business)],
) -> None:
    # Plumber workflow is phone-first; don't gate it behind subscription flags.
    if _is_plumber_vertical(current_business):
        return
    _ensure_feature_enabled(
        current_business,
        feature_attr="has_phone",
        error_detail="Phone agent feature is not enabled for your current plan.",
    )


__all__ = (
    "ADMIN_ROLES",
    "OWNER_ROLES",
    "STAFF_ROLES",
    "get_db",
    "get_current_user",
    "get_current_business",
    "require_admin_user",
    "require_platform_owner_email",
    "require_business_role",
    "require_reviews_feature",
    "require_social_feature",
    "require_phone_feature",
)


