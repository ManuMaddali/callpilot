from __future__ import annotations

from datetime import datetime
from typing import Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models import PhoneOrder, PhoneOrderItem


class PhoneOrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    menu_item_id: Optional[int] = None
    menu_item_name: str
    raw_item_name: str
    quantity: int
    special_instructions: Optional[str] = None
    unit_price_cents: Optional[int] = None
    total_price_cents: Optional[int] = None
    allergies: Optional[List[str]] = None
    allergen_tags: Optional[List[str]] = None


PhoneOrderStatus = Literal[
    "new",
    "confirmed",
    "in_progress",
    "ready",
    "completed",
    "cancelled",
    "pending",
    "sent_to_pos",
]


class PhoneOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    phone_call_id: UUID
    order_number: Optional[str] = None
    order_type: str
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_email: Optional[str] = None
    scheduled_for: Optional[datetime] = None
    delivery_address: Optional[Dict[str, str]] = None
    delivery_instructions: Optional[str] = None
    notes: Optional[str] = None
    status: PhoneOrderStatus
    allergies: Optional[str] = None
    subtotal_cents: int
    tax_cents: int
    total_cents: int
    notification_status: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    items: List[PhoneOrderItemOut] = Field(default_factory=list)


class PhoneOrderUpdate(BaseModel):
    status: Optional[PhoneOrderStatus] = None
    scheduled_for: Optional[datetime] = None


def serialize_phone_order_item(item: PhoneOrderItem) -> PhoneOrderItemOut:
    menu_item_name = item.menu_item.name if item.menu_item else item.raw_item_name
    return PhoneOrderItemOut(
        id=item.id,
        menu_item_id=item.menu_item_id,
        menu_item_name=menu_item_name,
        raw_item_name=item.raw_item_name,
        quantity=item.quantity,
        special_instructions=item.special_instructions,
        unit_price_cents=item.unit_price_cents,
        total_price_cents=item.total_price_cents,
        allergies=item.allergen_tags,
        allergen_tags=item.allergen_tags,
    )


def serialize_phone_order(order: PhoneOrder) -> PhoneOrderOut:
    metadata = order.metadata_json or {}
    delivery_address = metadata.get("delivery_address") if isinstance(metadata, dict) else None
    if delivery_address is not None and not isinstance(delivery_address, dict):
        delivery_address = None
    delivery_instructions = (
        metadata.get("delivery_instructions") if isinstance(metadata, dict) else None
    )
    if delivery_instructions is not None and not isinstance(delivery_instructions, str):
        delivery_instructions = None

    return PhoneOrderOut(
        id=order.id,
        business_id=order.business_id,
        phone_call_id=order.phone_call_id,
        order_number=order.order_number,
        order_type=order.order_type,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        customer_email=order.customer_email,
        scheduled_for=order.scheduled_for,
        delivery_address=delivery_address,
        delivery_instructions=delivery_instructions,
        notes=order.notes,
        status=order.status,
        allergies=order.allergies,
        subtotal_cents=order.subtotal_cents,
        tax_cents=order.tax_cents,
        total_cents=order.total_cents,
        notification_status=order.notification_status,
        created_at=order.created_at,
        updated_at=order.updated_at,
        items=[serialize_phone_order_item(item) for item in getattr(order, "items", []) or []],
    )


