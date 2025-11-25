from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class MediaUploadResponse(BaseModel):
    asset_id: int
    label: str
    public_url: str
    path: str
    created_at: datetime


