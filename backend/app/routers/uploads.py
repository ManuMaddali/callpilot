from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session
from supabase import Client, create_client

from app.config import get_settings
from app.dependencies import (
    STAFF_ROLES,
    get_current_business,
    get_current_user,
    get_db,
    require_business_role,
    require_social_feature,
)
from app.models import Business, User
from app.schemas.uploads import MediaUploadResponse
from app.services.uploads import derive_asset_label, upload_media_asset

router = APIRouter(
    prefix="/uploads",
    tags=["uploads"],
    dependencies=[Depends(require_social_feature)],
)

_settings = get_settings()
supabase_client: Client | None = None
if _settings.SUPABASE_URL and _settings.SUPABASE_SERVICE_ROLE_KEY:
    supabase_client = create_client(_settings.SUPABASE_URL, _settings.SUPABASE_SERVICE_ROLE_KEY)


@router.post(
    "",
    response_model=MediaUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_media(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    current_business: Business = Depends(get_current_business),
) -> MediaUploadResponse:
    require_business_role(STAFF_ROLES)(
        current_user=current_user,
        current_business=current_business,
        db=db,
    )
    if supabase_client is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase is not configured for uploads.",
        )

    try:
        file_bytes = await file.read()
    except Exception as exc:  # pragma: no cover - UploadFile read errors are edge cases
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to read uploaded file.",
        ) from exc
    finally:
        await file.close()

    try:
        asset = upload_media_asset(
            db=db,
            business=current_business,
            client=supabase_client,
            file_bytes=file_bytes,
            file_name=file.filename,
            content_type=file.content_type,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    return MediaUploadResponse(
        asset_id=asset.id,
        label=derive_asset_label(asset.file_name),
        public_url=asset.public_url,
        path=asset.storage_key,
        created_at=asset.created_at,
    )


