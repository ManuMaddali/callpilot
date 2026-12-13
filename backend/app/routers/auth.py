from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.logger import get_logger
from app.models import AuthInvite, Business, Membership, User
from app.schemas import (
    AuthResponse,
    BusinessResponse,
    InviteAcceptRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignupRequest,
    UserResponse,
)
from app.security import ACCESS_TOKEN_EXPIRE_MINUTES, create_access_token, get_password_hash, verify_password
from app.config import get_settings
from app.services.redis_rate_limiter import get_client_ip, get_rate_limiter

router = APIRouter(prefix="/auth", tags=["auth"])
logger = get_logger("app.auth.invite")

INVITE_ERROR_MESSAGE = "Invalid invite link."


def _hash_invite_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _mask_email(value: str | None) -> str | None:
    if not value:
        return None
    email = value.strip().lower()
    if "@" not in email:
        return "***"
    local, domain = email.split("@", 1)
    if not local:
        return f"***@{domain}"
    return f"{local[0]}***@{domain}"


def _as_utc_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, db: Session = Depends(get_db)) -> AuthResponse:
    """Create a new user, business, and membership."""
    existing_user = db.execute(select(User).where(User.email == payload.email.lower())).scalar_one_or_none()
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already registered.")

    user = User(
        email=payload.email.lower(),
        hashed_password=get_password_hash(payload.password),
        name=payload.name,
    )
    business = Business(
        name=payload.business_name,
        category=payload.business_category,
    )
    membership = Membership(user=user, business=business, role="owner")

    db.add_all([user, business, membership])
    db.commit()
    db.refresh(user)
    db.refresh(business)

    access_token = create_access_token({"sub": str(user.id)}, expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))

    return AuthResponse(
        access_token=access_token,
        user=UserResponse.model_validate(user),
        business=BusinessResponse.model_validate(business),
    )


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    """Authenticate a user and return a JWT."""
    user = db.execute(select(User).where(User.email == payload.email.lower())).scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    business = (
        db.query(Business)
        .join(Membership, Membership.business_id == Business.id)
        .filter(Membership.user_id == user.id)
        .order_by(Membership.created_at.asc())
        .first()
    )
    if business is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No business associated with this user.",
        )

    access_token = create_access_token({"sub": str(user.id)}, expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))

    return AuthResponse(
        access_token=access_token,
        user=UserResponse.model_validate(user),
        business=BusinessResponse.model_validate(business),
    )


@router.post("/reset-password", status_code=status.HTTP_200_OK)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Reset a user's password by email. Simple direct reset (no email verification).

    Without a verification step, anyone who knows an email could take over that
    account, so this is disabled in production until an emailed-token flow exists.
    """
    if get_settings().is_production:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")
    user = db.execute(select(User).where(User.email == payload.email.lower())).scalar_one_or_none()
    if user is None:
        # Return success even if user not found to avoid email enumeration
        return {"ok": True}

    user.hashed_password = get_password_hash(payload.new_password)
    db.add(user)
    db.commit()
    return {"ok": True}


@router.post("/invite/accept", response_model=AuthResponse)
async def accept_invite(
    payload: InviteAcceptRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> AuthResponse:
    settings = get_settings()
    if settings.ENABLE_RATE_LIMITING:
        limiter = get_rate_limiter(request.app, settings)
        client_ip = get_client_ip(settings, request, {k.lower(): v for k, v in request.headers.items()})
        try:
            allowed_ip = await limiter.hit(f"invite_accept:ip:{client_ip}", 10, 60)
            allowed_global = await limiter.hit("invite_accept:global", 30, 60)
        except Exception:
            if settings.is_production:
                raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit exceeded.")
        else:
            if not allowed_ip or not allowed_global:
                raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit exceeded.")

    token = payload.token.strip()
    if not token:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=INVITE_ERROR_MESSAGE)

    token_hash = _hash_invite_token(token)
    invite = db.execute(select(AuthInvite).where(AuthInvite.token_hash == token_hash)).scalar_one_or_none()
    if invite is None:
        logger.info(
            "Invite accept failed",
            extra={"token_fingerprint": token_hash[:8], "success": False},
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=INVITE_ERROR_MESSAGE)

    now = datetime.now(timezone.utc)
    expires_at_utc = _as_utc_aware(invite.expires_at)
    if invite.used_at or expires_at_utc <= now:
        logger.info(
            "Invite accept failed",
            extra={
                "token_fingerprint": token_hash[:8],
                "masked_email": _mask_email(invite.email),
                "success": False,
            },
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=INVITE_ERROR_MESSAGE)

    if (invite.vertical_type or "").strip().lower() != "plumber":
        logger.info(
            "Invite accept rejected (vertical mismatch)",
            extra={
                "token_fingerprint": token_hash[:8],
                "masked_email": _mask_email(invite.email),
                "success": False,
            },
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=INVITE_ERROR_MESSAGE)

    business = db.get(Business, invite.business_id)
    if business is None:
        logger.info(
            "Invite accept failed (business missing)",
            extra={
                "token_fingerprint": token_hash[:8],
                "masked_email": _mask_email(invite.email),
                "success": False,
            },
        )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=INVITE_ERROR_MESSAGE)

    # Plumber invites should always mark the business as plumber so downstream
    # feature gates (like phone) behave as expected.
    if (business.category or "").strip().lower() != "plumber":
        business.category = "plumber"
        db.add(business)

    user = db.execute(select(User).where(User.email == invite.email.lower())).scalar_one_or_none()
    membership = None
    if user is not None:
        membership = (
            db.query(Membership)
            .filter(Membership.user_id == user.id, Membership.business_id == business.id)
            .first()
        )
        if membership is None or user.role != "owner":
            logger.info(
                "Invite accept rejected (scope mismatch)",
                extra={
                    "token_fingerprint": token_hash[:8],
                    "masked_email": _mask_email(invite.email),
                    "success": False,
                },
            )
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=INVITE_ERROR_MESSAGE)
        user.hashed_password = get_password_hash(payload.password)
        if payload.name:
            user.name = payload.name
        db.add(user)
    else:
        user = User(
            email=invite.email.lower(),
            hashed_password=get_password_hash(payload.password),
            name=payload.name,
            role="owner",
        )
        membership = Membership(user=user, business=business, role="owner")
        db.add_all([user, membership])

    db.flush()
    invite.used_at = now
    invite.used_by_user_id = user.id
    db.add(invite)
    db.commit()
    db.refresh(user)
    db.refresh(business)

    access_token = create_access_token({"sub": str(user.id)}, expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    logger.info(
        "Invite accept succeeded",
        extra={
            "token_fingerprint": token_hash[:8],
            "masked_email": _mask_email(invite.email),
            "success": True,
        },
    )

    return AuthResponse(
        access_token=access_token,
        user=UserResponse.model_validate(user),
        business=BusinessResponse.model_validate(business),
    )