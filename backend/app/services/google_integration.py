from __future__ import annotations
from urllib.parse import urlencode


from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Tuple

import httpx
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Business, GoogleIntegration, Review, User
from app.security import ALGORITHM, SECRET_KEY

GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v3/userinfo"
GOOGLE_ACCOUNTS_ENDPOINT = "https://mybusinessbusinessinformation.googleapis.com/v1/accounts"
GOOGLE_LOCATIONS_ENDPOINT = (
    "https://mybusinessbusinessinformation.googleapis.com/v1/{account_name}/locations"
)
GOOGLE_REVIEWS_ENDPOINT = (
    "https://mybusinessbusinessinformation.googleapis.com/v1/{location_name}/reviews"
)
STAR_RATING_LOOKUP = {
    "ONE": 1,
    "TWO": 2,
    "THREE": 3,
    "FOUR": 4,
    "FIVE": 5,
    "1": 1,
    "2": 2,
    "3": 3,
    "4": 4,
    "5": 5,
}


class GoogleAuthError(RuntimeError):
    """Raised when Google OAuth fails."""


class GoogleAPIError(RuntimeError):
    """Raised when Google API calls fail."""


def _require_google_credentials(settings=None) -> Tuple[str, str, str, List[str]]:
    if settings is None:
        settings = get_settings()
    client_id = settings.GOOGLE_CLIENT_ID
    client_secret = settings.GOOGLE_CLIENT_SECRET
    redirect_uri = settings.GOOGLE_REDIRECT_URI
    scopes = [scope.strip() for scope in (settings.GOOGLE_SCOPES or "").split(",") if scope.strip()]

    if not client_id or not client_secret or not redirect_uri:
        raise GoogleAuthError("Google OAuth is not configured. Please set the required env vars.")
    if not scopes:
        raise GoogleAuthError("No Google OAuth scopes configured.")

    return client_id, client_secret, redirect_uri, scopes


def _encode_state(business: Business, user: User, ttl_minutes: int = 10) -> str:
    expires_at = datetime.now(tz=timezone.utc) + timedelta(minutes=ttl_minutes)
    payload = {
        "business_id": business.id,
        "user_id": user.id,
        "exp": int(expires_at.timestamp()),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def _decode_state(state: str) -> dict[str, Any]:
    try:
        return jwt.decode(state, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError as exc:
        raise GoogleAuthError("Invalid OAuth state parameter.") from exc


def build_google_auth_url(db: Session, business: Business, user: User) -> str:
    _ = db  # kept for future auditing/logging hooks that may need the db session
    settings = get_settings()
    client_id, _, redirect_uri, scopes = _require_google_credentials(settings)
    state = _encode_state(business, user)

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "access_type": "offline",
        "prompt": "consent",
        "scope": " ".join(scopes),
        "state": state,
        "include_granted_scopes": "true",
    }

    # Build the URL manually instead of using httpx.URL.copy_add_params (which doesn't exist)
    query = urlencode(params, doseq=True)
    return f"{GOOGLE_AUTH_ENDPOINT}?{query}"


def resolve_business_from_state(db: Session, state: str) -> Business:
    decoded_state = _decode_state(state)
    business_id = decoded_state.get("business_id")
    if not business_id:
        raise GoogleAuthError("OAuth state missing business context.")

    business = db.query(Business).filter(Business.id == business_id).one_or_none()
    if business is None:
        raise GoogleAuthError("Business associated with OAuth state not found.")

    return business


def exchange_code_for_tokens(
    db: Session,
    code: str,
    state: str,
) -> GoogleIntegration:
    business = resolve_business_from_state(db, state)

    client_id, client_secret, redirect_uri, _ = _require_google_credentials()

    with httpx.Client(timeout=20) as client:
        try:
            token_response = client.post(
                GOOGLE_TOKEN_ENDPOINT,
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "redirect_uri": redirect_uri,
                },
            )
        except httpx.HTTPError as exc:
            raise GoogleAuthError("Failed to reach Google OAuth token endpoint.") from exc

        if token_response.status_code != httpx.codes.OK:
            raise GoogleAuthError("Failed to exchange authorization code for tokens.")

        token_payload = token_response.json()

        access_token = token_payload.get("access_token")
        refresh_token = token_payload.get("refresh_token")
        expires_in = token_payload.get("expires_in")

        if not access_token:
            raise GoogleAuthError("Google did not return an access token.")

        token_expiry = None
        if isinstance(expires_in, (int, float)):
            token_expiry = datetime.now(timezone.utc) + timedelta(seconds=int(expires_in))

        try:
            userinfo_response = client.get(
                GOOGLE_USERINFO_ENDPOINT,
                headers={"Authorization": f"Bearer {access_token}"},
            )
        except httpx.HTTPError as exc:
            raise GoogleAuthError("Failed to reach Google userinfo endpoint.") from exc
        if userinfo_response.status_code != httpx.codes.OK:
            raise GoogleAuthError("Failed to fetch Google user info.")
        userinfo = userinfo_response.json()

    google_user_id = userinfo.get("sub")
    email = userinfo.get("email")
    scopes = token_payload.get("scope")

    integration = (
        db.query(GoogleIntegration).filter(GoogleIntegration.business_id == business.id).one_or_none()
    )

    if integration is None:
        integration = GoogleIntegration(business_id=business.id, access_token=access_token)

    integration.access_token = access_token
    integration.token_expiry = token_expiry
    integration.google_user_id = google_user_id
    integration.email = email
    if scopes:
        integration.scopes = scopes
    if refresh_token:
        integration.refresh_token = refresh_token

    db.add(integration)
    db.commit()
    db.refresh(integration)
    return integration


def ensure_valid_access_token(db: Session, integration: GoogleIntegration) -> GoogleIntegration:
    if integration.token_expiry:
        now = datetime.now(timezone.utc)

        expiry = integration.token_expiry

        # If expiry is naive (no timezone), make it aware in UTC
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)

        if expiry > now + timedelta(seconds=60):
            return integration


    if not integration.refresh_token:
        raise GoogleAuthError("Google refresh token is missing; reconnect the account.")

    client_id, client_secret, _, _ = _require_google_credentials()

    with httpx.Client(timeout=20) as client:
        try:
            refresh_response = client.post(
                GOOGLE_TOKEN_ENDPOINT,
                data={
                    "grant_type": "refresh_token",
                    "refresh_token": integration.refresh_token,
                    "client_id": client_id,
                    "client_secret": client_secret,
                },
            )
        except httpx.HTTPError as exc:
            raise GoogleAuthError("Failed to reach Google OAuth token endpoint.") from exc

    if refresh_response.status_code != httpx.codes.OK:
        raise GoogleAuthError("Failed to refresh Google access token.")

    payload = refresh_response.json()
    access_token = payload.get("access_token")
    expires_in = payload.get("expires_in")

    if not access_token:
        raise GoogleAuthError("Google refresh response did not include an access token.")

    integration.access_token = access_token
    if isinstance(expires_in, (int, float)):
        integration.token_expiry = datetime.now(timezone.utc) + timedelta(seconds=int(expires_in))

    db.add(integration)
    db.commit()
    db.refresh(integration)
    return integration


def _get_first_location(client: httpx.Client, headers: dict[str, str]) -> str:
    try:
        accounts_response = client.get(
            GOOGLE_ACCOUNTS_ENDPOINT,
            headers=headers,
            params={"pageSize": 1},
        )
    except httpx.HTTPError as exc:
        raise GoogleAPIError("Unable to reach Google Business Profile accounts API.") from exc

    if accounts_response.status_code != httpx.codes.OK:
        raise GoogleAPIError("Unable to list Google Business Profile accounts.")

    accounts = accounts_response.json().get("accounts", [])
    if not accounts:
        raise GoogleAPIError("No Google Business Profile accounts found.")

    account_name = accounts[0].get("name")
    if not account_name:
        raise GoogleAPIError("Google account response missing name.")

    try:
        locations_response = client.get(
            GOOGLE_LOCATIONS_ENDPOINT.format(account_name=account_name),
            headers=headers,
            params={"pageSize": 1},
        )
    except httpx.HTTPError as exc:
        raise GoogleAPIError("Unable to reach Google Business Profile locations API.") from exc

    if locations_response.status_code != httpx.codes.OK:
        raise GoogleAPIError("Unable to list Google Business Profile locations.")

    locations = locations_response.json().get("locations", [])
    if not locations:
        raise GoogleAPIError("No Google Business Profile locations found.")

    location_name = locations[0].get("name")
    if not location_name:
        raise GoogleAPIError("Google location response missing name.")

    return location_name


def _parse_google_datetime(raw: str | None) -> datetime | None:
    if not raw:
        return None
    normalized = raw.replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(normalized)
    except ValueError:
        return None


def _normalize_rating(raw: Any) -> int:
    if isinstance(raw, (int, float)):
        return max(1, min(5, int(raw)))
    if isinstance(raw, str):
        cleaned = raw.strip().upper()
        cleaned = cleaned.replace("STAR_RATING_", "")
        cleaned = cleaned.replace("STAR_", "")
        if cleaned in STAR_RATING_LOOKUP:
            return STAR_RATING_LOOKUP[cleaned]
        if cleaned.isdigit():
            return max(1, min(5, int(cleaned)))
    return 5


def fetch_google_reviews(
    db: Session,
    integration: GoogleIntegration,
    business: Business,
) -> Dict[str, int]:
    integration = ensure_valid_access_token(db, integration)
    headers = {"Authorization": f"Bearer {integration.access_token}"}

    try:
        with httpx.Client(timeout=30) as client:
            location_name = _get_first_location(client, headers)
            reviews_response = client.get(
                GOOGLE_REVIEWS_ENDPOINT.format(location_name=location_name),
                headers=headers,
            )
    except httpx.HTTPError as exc:
        raise GoogleAPIError("Unable to reach Google reviews API.") from exc

    if reviews_response.status_code != httpx.codes.OK:
        raise GoogleAPIError("Failed to fetch Google reviews.")

    reviews_payload = reviews_response.json()
    reviews = reviews_payload.get("reviews", [])

    imported = 0
    updated = 0
    skipped = 0

    for review_data in reviews:
        external_id = review_data.get("reviewId")
        comment = review_data.get("comment") or ""
        rating = review_data.get("starRating")
        reviewer = review_data.get("reviewer", {})
        author_name = reviewer.get("displayName")
        create_time = _parse_google_datetime(review_data.get("createTime"))

        if not external_id or not rating:
            skipped += 1
            continue

        numeric_rating = _normalize_rating(rating)

        existing = (
            db.query(Review)
            .filter(
                Review.business_id == business.id,
                Review.source == "google",
                Review.external_id == external_id,
            )
            .one_or_none()
        )

        if existing:
            changed = False
            if existing.content != comment:
                existing.content = comment
                changed = True
            if existing.rating != numeric_rating:
                existing.rating = numeric_rating
                changed = True
            if existing.author_name != author_name:
                existing.author_name = author_name
                changed = True
            if changed:
                updated += 1
            else:
                skipped += 1
        else:
            review = Review(
                business_id=business.id,
                source="google",
                rating=numeric_rating,
                author_name=author_name,
                content=comment or "No review text provided.",
                external_id=external_id,
            )
            if create_time:
                review.created_at = create_time
            review.imported_at = datetime.now(timezone.utc)
            db.add(review)
            imported += 1

    integration.last_synced_at = datetime.now(timezone.utc)
    integration.last_sync_status = "success"

    db.add(integration)
    db.commit()

    return {
        "imported": imported,
        "updated": updated,
        "skipped": skipped,
        "total": imported + updated + skipped,
    }

