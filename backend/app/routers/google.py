from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.config import get_settings
from app.dependencies import get_current_business, get_current_user, get_db
from app.models import Business, GoogleIntegration, User
from app.exceptions import external_service_error
from app.schemas import GoogleCallbackResponse, GoogleConnectURLResponse
from app.services.google_integration import (
    GoogleAuthError,
    build_google_auth_url,
    exchange_code_for_tokens,
)
from app.services.notifications import notify_google_error

router = APIRouter(prefix="/google", tags=["google"])
legacy_router = APIRouter(include_in_schema=False)


@router.get("/connect", response_model=GoogleConnectURLResponse, status_code=status.HTTP_200_OK)
@router.get("/connect-url", response_model=GoogleConnectURLResponse, status_code=status.HTTP_200_OK)
def get_google_connect_url(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> GoogleConnectURLResponse:
    """Return a Google OAuth URL for the current business."""
    try:
        auth_url = build_google_auth_url(db=db, business=current_business, user=current_user)
    except GoogleAuthError as exc:
        notify_google_error({"business_id": current_business.id, "user_id": current_user.id, "error": str(exc)})
        raise external_service_error("Google") from exc
    return GoogleConnectURLResponse(auth_url=auth_url)


@router.get("/status")
def google_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> dict[str, Any]:
    """Return whether the current business has Google connected."""
    _ = current_user  # dependency ensures authentication even if unused
    integration = (
        db.query(GoogleIntegration).filter(GoogleIntegration.business_id == current_business.id).first()
    )
    if not integration:
        return {"connected": False, "account_name": None, "last_sync": None}

    account_label = getattr(integration, "account_name", None)
    if not account_label:
        account_label = integration.email or current_business.name

    return {
        "connected": True,
        "account_name": account_label,
        "last_sync": integration.last_synced_at,
    }


def _handle_google_oauth_callback(
    *,
    code: str,
    state: str,
    db: Session,
) -> RedirectResponse:
    try:
        exchange_code_for_tokens(db=db, code=code, state=state)
    except GoogleAuthError as exc:
        notify_google_error({"state": state, "error": str(exc)})
        raise external_service_error("Google") from exc
    settings = get_settings()
    redirect_url = f"{settings.FRONTEND_URL}/dashboard?google_connected=1"
    return RedirectResponse(url=redirect_url, status_code=status.HTTP_302_FOUND)


@router.get("/oauth/callback", response_model=GoogleCallbackResponse)
def google_oauth_callback(
    code: str = Query(..., description="Authorization code returned by Google OAuth."),
    state: str = Query(..., description="Opaque state returned by Google OAuth."),
    db: Session = Depends(get_db),
) -> GoogleCallbackResponse:
    """Handle Google OAuth callback and persist tokens."""
    return _handle_google_oauth_callback(code=code, state=state, db=db)


@router.get("/callback", response_model=GoogleCallbackResponse, include_in_schema=False)
def legacy_google_oauth_callback(
    code: str = Query(..., description="Authorization code returned by Google OAuth."),
    state: str = Query(..., description="Opaque state returned by Google OAuth."),
    db: Session = Depends(get_db),
) -> GoogleCallbackResponse:
    """Backward compatible callback for older Google redirect URIs."""
    return _handle_google_oauth_callback(code=code, state=state, db=db)


@legacy_router.get("/api/google/callback")
def unversioned_google_oauth_callback(
    code: str = Query(..., description="Authorization code returned by Google OAuth."),
    state: str = Query(..., description="Opaque state returned by Google OAuth."),
    db: Session = Depends(get_db),
) -> GoogleCallbackResponse:
    """Backward compatible callback for deployments without API version prefix."""
    return _handle_google_oauth_callback(code=code, state=state, db=db)

