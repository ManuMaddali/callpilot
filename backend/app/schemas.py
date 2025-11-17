from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class SignupRequest(BaseModel):
    """Request body for creating a new user and business."""

    email: str = Field(..., description="User email address")
    password: str = Field(..., min_length=8, description="Plaintext password to be hashed")
    name: Optional[str] = Field(None, description="User display name")
    business_name: str = Field(..., description="Business name")
    business_category: str = Field(..., description="Business category label")


class LoginRequest(BaseModel):
    """Request body for authenticating an existing user."""

    email: str = Field(..., description="User email address")
    password: str = Field(..., description="Plaintext password")


class UserResponse(BaseModel):
    """Basic user details exposed via the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: Optional[str]
    created_at: datetime


class BusinessResponse(BaseModel):
    """Business details exposed via the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str
    brand_tone: Optional[str]
    brand_description: Optional[str]


class AuthResponse(BaseModel):
    """Payload returned after successful signup or login."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse
    business: BusinessResponse


class MeResponse(BaseModel):
    """Response returned from the /me endpoint."""

    user: UserResponse
    business: BusinessResponse


