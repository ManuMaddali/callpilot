from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx
from sqlalchemy.orm import Session

from app.logger import get_logger
from app.models import Business, PhoneAgentConfig, PhoneOrder

logger = get_logger(__name__)


def _build_order_payload(order: PhoneOrder, business: Business) -> Dict[str, Any]:
    """Shape the payload shared with downstream order systems."""
    return {
        "id": order.id,
        "business_id": business.id,
        "business_name": business.name,
        "agent_id": order.phone_agent_config_id,
        "call_id": str(order.phone_call_id),
        "scheduled_for": order.scheduled_for.isoformat() if order.scheduled_for else None,
        "items": order.items_json or [],
        "notes": order.notes,
        "contact_name": order.customer_name,
        "contact_phone": order.customer_phone,
        "contact_email": order.customer_email,
        "metadata": order.metadata_json,
        "created_at": order.created_at.isoformat(),
    }


async def _send_email_stub(recipient: str, subject: str, body: str) -> None:
    """Placeholder email sender until SMTP/provider wiring is added."""
    logger.info(
        "Email handoff placeholder (no real email configured).",
        extra={"recipient": recipient, "subject": subject, "body": body},
    )
    # TODO: integrate with real email provider (SendGrid, SES, etc.)


async def _send_webhook(url: str, payload: Dict[str, Any]) -> str | None:
    """POST the payload to an external webhook and return an optional reference ID."""
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(url, json=payload)
        response.raise_for_status()
        try:
            data = response.json()
            if isinstance(data, dict):
                return str(data.get("id") or data.get("reference") or data.get("external_id"))
        except (ValueError, json.JSONDecodeError):
            return None
    return None


async def send_order_handoff(
    db: Session,
    order: PhoneOrder,
    business: Business,
    agent_config: PhoneAgentConfig,
) -> PhoneOrder:
    """Send the order payload to configured destinations (email/webhook) exactly once."""
    if order.status == "sent_to_pos":
        return order

    payload = _build_order_payload(order, business)
    channels: List[str] = []
    external_ids: List[str] = []

    if agent_config.order_notification_email:
        subject = f"New phone order from {business.name} (#{order.id})"
        body_lines = [
            subject,
            "",
            f"Call ID: {order.phone_call_id}",
            f"Contact: {order.customer_name or 'Unknown'} ({order.customer_phone or 'N/A'})",
            f"Scheduled: {payload['scheduled_for'] or 'Not scheduled'}",
            f"Items: {json.dumps(order.items_json or [], indent=2)}",
            "",
            f"Notes: {order.notes or 'None'}",
        ]
        await _send_email_stub(agent_config.order_notification_email, subject, "\n".join(body_lines))
        channels.append("email")
        external_ids.append(str(uuid.uuid4()))
        order.notification_status = "sent"

    if agent_config.order_webhook_url:
        try:
            webhook_id = await _send_webhook(agent_config.order_webhook_url, payload)
            channels.append("webhook")
            order.webhook_status = "sent"
            if webhook_id:
                external_ids.append(str(webhook_id))
        except httpx.HTTPError as exc:
            logger.exception(
                "Order webhook delivery failed.",
                extra={"order_id": order.id, "webhook": agent_config.order_webhook_url},
            )
            raise RuntimeError("Order webhook delivery failed.") from exc

    if not channels:
        logger.info(
            "No order handoff channel configured; skipping handoff.",
            extra={"order_id": order.id, "business_id": business.id},
        )
        return order

    order.status = "sent_to_pos"
    order.handoff_channel = "_and_".join(channels)
    order.handoff_sent_at = datetime.now(tz=timezone.utc)
    order.handoff_external_id = order.handoff_external_id or (external_ids[0] if external_ids else str(uuid.uuid4()))

    db.add(order)
    db.commit()
    db.refresh(order)
    return order

