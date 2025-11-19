from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.dependencies import get_current_business, get_current_user, get_db
from app.models import Business, User
from app.schemas import GoogleCallbackResponse, GoogleConnectURLResponse
from app.services.google_integration import (
    GoogleAuthError,
    build_google_auth_url,
    exchange_code_for_tokens,
)

router = APIRouter(prefix="/api/google", tags=["google"])


@router.get("/connect", response_model=GoogleConnectURLResponse, status_code=status.HTTP_200_OK)
def get_google_connect_url(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> GoogleConnectURLResponse:
    """Return a Google OAuth URL for the current business."""
    _ = db  # explicitly keep dependency for consistency/transactions
    try:
        auth_url = build_google_auth_url(current_business, current_user)
    except GoogleAuthError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return GoogleConnectURLResponse(auth_url=auth_url)


@router.get("/callback", response_model=GoogleCallbackResponse, status_code=status.HTTP_200_OK)
def google_oauth_callback(
    code: str = Query(..., description="Authorization code returned by Google OAuth."),
    state: str = Query(..., description="Opaque state returned by Google OAuth."),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> GoogleCallbackResponse:
    """Handle Google OAuth callback and persist tokens."""
    _ = current_user  # user ensured via dependency but not otherwise used
    try:
        exchange_code_for_tokens(db=db, business=current_business, code=code, state=state)
    except GoogleAuthError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return GoogleCallbackResponse(success=True, message="Google account connected successfully.")

