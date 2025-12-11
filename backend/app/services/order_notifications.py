from __future__ import annotations

from typing import Any, Dict, List, Optional

import httpx

from app.logger import get_logger
from app.models import Business, PhoneAgentConfig, PhoneOrder, PhoneOrderItem

WEBHOOK_TIMEOUT_SECONDS = 5.0
MAX_WEBHOOK_RETRIES = 3

logger = get_logger(__name__)


class OrderNotificationService:
    """Centralized hook for notifying staff about phone orders."""

    @staticmethod
    def notify_new_order(
        order: PhoneOrder,
        business: Business,
        agent_config: Optional[PhoneAgentConfig] = None,
    ) -> None:
        """
        Emit a structured log for newly created orders and POST to the configured webhook if available.

        The webhook failure is logged but never raises so the main request flow is not blocked.
        """

        def _summarize_items(items: List[PhoneOrderItem]) -> List[str]:
            summaries: List[str] = []
            for item in items:
                name = item.menu_item.name if item.menu_item else item.raw_item_name
                summaries.append(f"{item.quantity}x {name}")
            return summaries

        items_summary = _summarize_items(getattr(order, "items", []) or [])
        payload = OrderNotificationService._build_payload(order, business)

        logger.info(
            "NEW PHONE ORDER",
            extra={
                "business_id": business.id,
                "business_name": business.name,
                "order_id": order.id,
                "customer_name": order.customer_name,
                "customer_phone": order.customer_phone,
                "scheduled_for": order.scheduled_for.isoformat() if order.scheduled_for else None,
                "items": items_summary,
                "subtotal_cents": order.subtotal_cents,
                "tax_cents": order.tax_cents,
                "total_cents": order.total_cents,
                "allergies": order.allergies,
                "business_phone": business.phone,
                "delivery_address": payload.get("delivery_address"),
            },
        )

        OrderNotificationService._send_webhook_if_configured(order, payload, agent_config)

    @staticmethod
    def _build_payload(order: PhoneOrder, business: Business) -> Dict[str, Any]:
        delivery_address = None
        delivery_instructions = None
        metadata = order.metadata_json or {}
        if isinstance(metadata, dict):
            addr_candidate = metadata.get("delivery_address")
            if isinstance(addr_candidate, dict):
                delivery_address = {
                    key: str(value).strip()
                    for key, value in addr_candidate.items()
                    if isinstance(value, str) and value.strip()
                }
            delivery_instructions_raw = metadata.get("delivery_instructions")
            if isinstance(delivery_instructions_raw, str):
                delivery_instructions = delivery_instructions_raw.strip() or None

        def _serialize_items() -> List[Dict[str, Any]]:
            if isinstance(order.items_json, list) and order.items_json:
                return order.items_json
            serialized: List[Dict[str, Any]] = []
            for item in getattr(order, "items", []) or []:
                serialized.append(
                    {
                        "id": item.id,
                        "menu_item_id": item.menu_item_id,
                        "raw_item_name": item.raw_item_name,
                        "quantity": item.quantity,
                        "unit_price_cents": item.unit_price_cents,
                        "total_price_cents": item.total_price_cents,
                        "special_instructions": item.special_instructions,
                        "allergen_tags": item.allergen_tags,
                    }
                )
            return serialized

        return {
            "id": order.id,
            "business_id": business.id,
            "business_name": business.name,
            "order_type": order.order_type,
            "status": order.status,
            "scheduled_for": order.scheduled_for.isoformat() if order.scheduled_for else None,
            "customer_name": order.customer_name,
            "customer_phone": order.customer_phone,
            "customer_email": order.customer_email,
            "allergies": order.allergies,
            "items": _serialize_items(),
            "subtotal_cents": order.subtotal_cents,
            "tax_cents": order.tax_cents,
            "total_cents": order.total_cents,
            "metadata": metadata,
            "delivery_address": delivery_address,
            "delivery_instructions": delivery_instructions,
            "created_at": order.created_at.isoformat(),
            "updated_at": order.updated_at.isoformat() if order.updated_at else None,
            "source": order.order_source,
        }

    @staticmethod
    def _send_webhook_if_configured(
        order: PhoneOrder,
        payload: Dict[str, Any],
        agent_config: Optional[PhoneAgentConfig],
    ) -> None:
        if not agent_config or not agent_config.order_webhook_url:
            status = order.notification_status or "skipped"
            order.notification_status = status
            order.webhook_status = status
            return

        url = agent_config.order_webhook_url.strip()
        if not url:
            status = order.notification_status or "skipped"
            order.notification_status = status
            order.webhook_status = status
            return

        last_error: Optional[str] = None
        for attempt in range(1, MAX_WEBHOOK_RETRIES + 1):
            try:
                response = httpx.post(url, json=payload, timeout=WEBHOOK_TIMEOUT_SECONDS)
                response.raise_for_status()
            except httpx.HTTPStatusError as exc:
                last_error = f"{exc.response.status_code} {exc.response.text}"
                logger.warning(
                    "Order webhook responded with error",
                    extra={
                        "order_id": order.id,
                        "business_id": order.business_id,
                        "webhook_url": url,
                        "attempt": attempt,
                        "status_code": exc.response.status_code,
                    },
                )
            except httpx.RequestError as exc:
                last_error = str(exc)
                logger.warning(
                    "Order webhook network error",
                    extra={
                        "order_id": order.id,
                        "business_id": order.business_id,
                        "webhook_url": url,
                        "attempt": attempt,
                    },
                )
            else:
                order.notification_status = "sent"
                order.webhook_status = "sent"
                return

        order.notification_status = "failed"
        order.webhook_status = "failed"
        logger.error(
            "Order webhook delivery failed after retries",
            extra={
                "order_id": order.id,
                "business_id": order.business_id,
                "webhook_url": url,
                "last_error": last_error,
            },
        )
