from __future__ import annotations

import re
from pathlib import Path
from typing import Any
from uuid import uuid4

from supabase import Client
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Business, MediaAsset


def upload_media_asset(
    *,
    db: Session,
    business: Business,
    client: Client,
    file_bytes: bytes,
    file_name: str | None,
    content_type: str | None,
) -> MediaAsset:
    """Upload the raw file to Supabase Storage and persist a MediaAsset record."""
    settings = get_settings()

    if not file_bytes:
        raise RuntimeError("Uploaded file is empty.")

    if len(file_bytes) > settings.SUPABASE_MAX_FILE_SIZE:
        raise RuntimeError("File exceeds max upload size.")

    storage_key = _build_storage_key(settings.SUPABASE_STORAGE_FOLDER, business.id, file_name or "asset")
    bucket = client.storage.from_(settings.SUPABASE_STORAGE_BUCKET)

    file_options = {
        "content-type": content_type or "application/octet-stream",
        "upsert": False,
    }

    try:
        response = bucket.upload(storage_key, file_bytes, file_options=file_options)
    except Exception as exc:  # pragma: no cover - Supabase client raises runtime-specific errors
        raise RuntimeError(f"Supabase upload failed: {exc}") from exc

    error_message = _extract_storage_error(response)
    if error_message:
        raise RuntimeError(f"Supabase upload failed: {error_message}")

    public_url = _build_public_url(client, settings.SUPABASE_STORAGE_BUCKET, storage_key)

    asset = MediaAsset(
        business_id=business.id,
        file_name=file_name or "uploaded_asset",
        media_type=content_type,
        storage_key=storage_key,
        public_url=public_url,
        status="ready",
        file_size=len(file_bytes),
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)

    return asset


def derive_asset_label(file_name: str | None) -> str:
    """Return a friendly label derived from the uploaded filename."""
    if not file_name:
        return "Uploaded asset"
    stem = Path(file_name).stem
    return stem or file_name


def _build_storage_key(prefix: str, business_id: int, file_name: str) -> str:
    sanitized = re.sub(r"[^a-zA-Z0-9._-]", "_", file_name or "asset")
    unique = uuid4().hex
    return f"{prefix.rstrip('/')}/{business_id}/{unique}_{sanitized}"


def _build_public_url(client: Client, bucket: str, key: str) -> str:
    url_data = client.storage.from_(bucket).get_public_url(key)
    if isinstance(url_data, str):
        public_url = url_data
    else:
        public_url = url_data.get("publicUrl")
    if not public_url:
        raise RuntimeError("Unable to derive public URL from Supabase.")
    return public_url


def _extract_storage_error(response: Any) -> str | None:
    """Normalize the various response types the Supabase SDK may return."""
    if response is None:
        return None
    error = getattr(response, "error", None)
    if error:
        return str(error)
    if isinstance(response, dict):
        payload_error = response.get("error")
        if payload_error:
            return str(payload_error)
    return None



