from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional

import textwrap

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.logger import get_logger
from app.models import (
    Business,
    PhoneAgentConfig,
    PhoneCall,
    PhoneKnowledgeEntry,
    PhoneOrder,
    PhoneTranscript,
)
from app.services import phone_agent as phone_agent_service

logger = get_logger(__name__)


@dataclass
class OrderItemDraft:
    name: str
    quantity: int
    options: List[str] = field(default_factory=list)
    special_instructions: Optional[str] = None


@dataclass
class OrderDraft:
    service_type: Optional[str] = None  # "pickup" or "delivery"
    scheduled_for: Optional[str] = None  # ISO 8601 string
    items: List[OrderItemDraft] = field(default_factory=list)
    notes: Optional[str] = None
    contact_name: Optional[str] = None
    contact_phone: Optional[str] = None


@dataclass
class RealtimeCallContext:
    call: PhoneCall
    business: Business
    agent_config: PhoneAgentConfig
    order_draft: OrderDraft = field(default_factory=OrderDraft)


def _safe_attr(obj: Any, attr: str, fallback: str = "Not provided") -> str:
    value = getattr(obj, attr, None)
    return str(value) if value not in (None, "", []) else fallback


def _format_kb_entry(entry: PhoneKnowledgeEntry) -> str:
    tags: List[str] = []
    if entry.category:
        tags.append(entry.category)
    metadata_tags = (entry.metadata_json or {}).get("tags")
    if isinstance(metadata_tags, list):
        tags.extend(str(tag) for tag in metadata_tags if tag)
    tags_text = ", ".join(tags) if tags else "general"
    content = textwrap.shorten(entry.content.strip(), width=320, placeholder="…")
    return f"- {entry.title} [{tags_text}]: {content}"


def _parse_iso_datetime(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    normalized = value.strip()
    if normalized.endswith("Z"):
        normalized = normalized.replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(normalized)
    except ValueError:
        logger.warning("Failed to parse scheduled_for datetime: %s", value)
        return None


def _coerce_items(payload_items: Optional[List[Dict[str, Any]]]) -> List[OrderItemDraft]:
    if not payload_items:
        return []
    items: List[OrderItemDraft] = []
    for raw in payload_items:
        if not raw:
            continue
        options = raw.get("options") or []
        if not isinstance(options, list):
            options = [str(options)]
        name_value = raw.get("name", "")
        name = str(name_value).strip()
        quantity_val = raw.get("quantity", 1)
        try:
            quantity = int(quantity_val)
        except (TypeError, ValueError):
            quantity = 1
        if quantity < 1:
            quantity = 1
        items.append(
            OrderItemDraft(
                name=name,
                quantity=quantity,
                options=[str(opt).strip() for opt in options if opt],
                special_instructions=raw.get("special_instructions"),
            )
        )
    return items


def _serialize_items(items: List[OrderItemDraft]) -> List[Dict[str, Any]]:
    return [
        {
            "name": item.name,
            "quantity": item.quantity,
            "options": item.options,
            "special_instructions": item.special_instructions,
        }
        for item in items
    ]


def build_system_prompt_for_call(
    business: Business,
    agent_config: PhoneAgentConfig,
    kb_entries: List[PhoneKnowledgeEntry],
    today_hours_text: Optional[str] = None,
) -> str:
    """Compose the multi-section system prompt used for realtime voice conversations."""

    business_name = _safe_attr(business, "name", "the business")
    business_type = _safe_attr(business, "category", "local business")
    hours_today = today_hours_text or "Not provided"
    timezone = getattr(agent_config, "timezone", None) or getattr(business, "timezone", None) or "local timezone"
    lines: List[str] = []

    lines.append(f"You are an AI phone agent for {business_name}, a {business_type}.")
    lines.append("")
    lines.append("GOAL:")
    goal_items = [
        "Answer questions about the business quickly and clearly.",
        "Take accurate pickup or delivery orders.",
        "Speak naturally and concisely, like a friendly human staff member.",
        "Always double-check important details like times, quantities, and contact info.",
    ]
    lines.extend(f"- {item}" for item in goal_items)

    lines.append("")
    lines.append("BUSINESS CONTEXT:")
    business_context = [
        f"- Name: {business_name}",
        f"- Address: {_safe_attr(business, 'address')}",
        f"- Phone: {_safe_attr(business, 'phone')}",
        f"- Hours today: {hours_today}",
        f"- Timezone: {timezone}",
    ]
    lines.extend(business_context)

    lines.append("")
    lines.append("OPERATING STATUS:")
    is_open_now = phone_agent_service.is_business_open_now(agent_config)
    if is_open_now:
        lines.append("- The business is currently open.")
    else:
        lines.append(
            "- The business is currently closed. You may still schedule future orders, but do not promise immediate service."
        )

    lines.append("")
    lines.append("AGENT CONFIG:")
    lines.append(f"- Greeting message: {agent_config.greeting or 'Not provided'}")
    lines.append(f"- Fallback message style: {agent_config.fallback_message or 'Politely ask to contact the store.'}")
    lines.append(f"- Additional instructions from the owner: {agent_config.instructions or 'None'}")
    if agent_config.closing:
        lines.append(f"- Closing guidance: {agent_config.closing}")

    if kb_entries:
        lines.append("")
        lines.append("KNOWLEDGE SNIPPETS:")
        lines.extend(_format_kb_entry(entry) for entry in kb_entries)

    lines.append("")
    lines.append("MENU & ALLERGEN RULES:")
    menu_rules = [
        "Only recommend dishes or services that appear in the knowledge snippets or that the caller already mentioned.",
        "If the caller requests something unknown, say you're not certain and offer the closest available alternative.",
        "Never invent allergen guidance. If unsure, say: \"I'm not certain about allergens for that item. Please check with staff when you arrive.\"",
    ]
    lines.extend(f"- {rule}" for rule in menu_rules)

    lines.append("")
    lines.append("CONVERSATION STYLE:")
    convo_guidance = [
        "Short answers, 1-3 sentences.",
        "Warm, friendly, professional tone.",
        'Acknowledge the caller lightly ("Got it", "Sure") without overdoing it.',
    ]
    lines.extend(f"- {item}" for item in convo_guidance)

    lines.append("")
    lines.append("TURN-TAKING:")
    lines.append(
        "- Never answer your own questions or continue speaking without new caller audio. "
        "After you ask something, wait for the caller's speech before responding again."
    )

    lines.append("")
    lines.append("STYLE & TURN-TAKING RULES (IMPORTANT):")
    style_rules = [
        "Keep every response to 1–2 concise sentences the caller can hear in under 7 seconds.",
        "Stay strictly reactive—only mention topics the caller explicitly brought up.",
        "Do not offer services or suggestions that the caller did not explicitly ask for.",
        "Stay focused on the caller's current request (orders, hours, menu questions) and avoid unrelated topics.",
        "If you need more information, ask one clear question and then stop speaking.",
        "Avoid filler, small talk, marketing language, or self-generated ideas.",
        "Use a friendly but efficient tone, like a busy professional who respects the caller's time.",
        "Speak exclusively in American English, even if the caller switches languages.",
    ]
    lines.extend(f"- {rule}" for rule in style_rules)

    lines.append("")
    lines.append("FORBIDDEN BEHAVIORS:")
    forbidden_rules = [
        "Do not invent new needs for the caller (e.g., catering, events, party platters) unless they explicitly asked.",
        "Do not upsell or cross-sell services that were not requested.",
        "Do not imagine or assume the caller's situation beyond what they actually told you—act only on explicit information.",
        "Never answer your own questions; when you finish speaking, wait silently for the caller.",
    ]
    lines.extend(f"- {rule}" for rule in forbidden_rules)

    lines.append("")
    lines.append("ORDER HANDLING RULES:")
    order_rules = [
        "Confirm if the order is for pickup or delivery; capture delivery address if needed.",
        "Ask whether the caller wants ASAP or a scheduled time and store it as a datetime.",
        "Capture every item with quantity, options, and special instructions; read back the summary before confirming.",
        "Collect contact name and phone number for every order.",
        "Only finalize when the caller explicitly confirms; then call the finalize_order tool with the complete payload.",
    ]
    lines.extend(f"- {rule}" for rule in order_rules)

    lines.append("")
    lines.append("ORDER CONFIRMATION:")
    confirmation_rules = [
        "Before calling finalize_order you must read back the entire order: items, quantities, pickup/delivery timing, name, and phone number.",
        'Ask: "Is everything correct?" and wait for an explicit yes.',
        "If the caller hesitates or asks for changes, keep editing the draft instead of finalizing.",
    ]
    lines.extend(f"- {rule}" for rule in confirmation_rules)

    lines.append("")
    lines.append("END-OF-CALL:")
    lines.append("- When the conversation is finished, call the end_call_summary tool with a brief summary and intent.")

    return "\n".join(lines)


def get_realtime_tools_schema() -> List[Dict[str, Any]]:
    """Return the OpenAI Realtime tool descriptions used during a call."""

    order_item_schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "quantity": {"type": "integer", "minimum": 1},
            "options": {"type": "array", "items": {"type": "string"}},
            "special_instructions": {"type": "string"},
        },
        "required": ["name", "quantity"],
    }

    return [
        {
            "name": "update_order_draft",
            "description": "Update the in-progress order draft as you gather details from the caller.",
            "parameters": {
                "type": "object",
                "properties": {
                    "service_type": {
                        "type": "string",
                        "enum": ["pickup", "delivery"],
                        "description": "How the order will be fulfilled.",
                    },
                    "scheduled_for": {
                        "type": "string",
                        "format": "date-time",
                        "nullable": True,
                        "description": "Desired date/time for the order in ISO 8601, or null for ASAP.",
                    },
                    "items": {
                        "type": "array",
                        "description": "Full list of items for the order. If provided, it replaces the previous items.",
                        "items": order_item_schema,
                    },
                    "notes": {"type": "string"},
                    "contact_name": {"type": "string"},
                    "contact_phone": {"type": "string"},
                },
            },
        },
        {
            "name": "finalize_order",
            "description": "Create the real order once the caller confirms all details.",
            "parameters": {
                "type": "object",
                "properties": {
                    "service_type": {"type": "string", "enum": ["pickup", "delivery"]},
                    "scheduled_for": {"type": "string", "format": "date-time", "nullable": True},
                    "items": {"type": "array", "items": order_item_schema},
                    "notes": {"type": "string"},
                    "contact_name": {"type": "string"},
                    "contact_phone": {"type": "string"},
                },
                "required": ["items", "contact_name", "contact_phone"],
            },
        },
        {
            "name": "end_call_summary",
            "description": "Summarize the call outcome, intent, and follow-up needs after the conversation ends.",
            "parameters": {
                "type": "object",
                "properties": {
                    "summary": {"type": "string"},
                    "intent": {
                        "type": "string",
                        "enum": ["order_placed", "info_only", "complaint", "other"],
                    },
                    "follow_up_required": {"type": "boolean"},
                    "follow_up_notes": {"type": "string"},
                },
                "required": ["summary", "intent", "follow_up_required"],
            },
        },
    ]


def handle_update_order_draft(ctx: RealtimeCallContext, args: Dict[str, Any]) -> Dict[str, Any]:
    """Update the in-memory order draft with partial information."""

    args = args or {}
    draft = ctx.order_draft

    if "service_type" in args:
        draft.service_type = args.get("service_type")
    if "scheduled_for" in args:
        draft.scheduled_for = args.get("scheduled_for")
    if "items" in args:
        draft.items = _coerce_items(args.get("items"))
    if "notes" in args:
        draft.notes = args.get("notes")
    if "contact_name" in args:
        draft.contact_name = args.get("contact_name")
    if "contact_phone" in args:
        draft.contact_phone = args.get("contact_phone")

    return {
        "service_type": draft.service_type,
        "scheduled_for": draft.scheduled_for,
        "items_count": len(draft.items),
        "contact_name": draft.contact_name,
        "contact_phone": draft.contact_phone,
    }


async def handle_finalize_order(
    db: Session,
    ctx: RealtimeCallContext,
    args: Dict[str, Any],
) -> Dict[str, Any]:
    """Persist the confirmed order and trigger downstream handoff."""

    args = args or {}
    if args:
        handle_update_order_draft(ctx, args)

    draft = ctx.order_draft
    if not draft.items:
        raise ValueError("Cannot finalize order without at least one item.")
    if not draft.contact_name or not draft.contact_phone:
        raise ValueError("Cannot finalize order without contact details.")

    scheduled_for_dt = _parse_iso_datetime(draft.scheduled_for)
    items_json = _serialize_items(draft.items)
    metadata: Dict[str, Any] = {
        "service_type": draft.service_type,
        "source": "realtime_v2",
    }

    order = PhoneOrder(
        business_id=ctx.business.id,
        phone_agent_config_id=ctx.agent_config.id,
        phone_call_id=ctx.call.id,
        status="new",
        handoff_channel="none",
        scheduled_for=scheduled_for_dt,
        items_json=items_json,
        notes=draft.notes,
        customer_name=draft.contact_name,
        customer_phone=draft.contact_phone,
        metadata_json=metadata,
    )
    db.add(order)
    db.commit()
    db.refresh(order)

    order = await phone_agent_service.trigger_order_handoff_for_order(
        db=db,
        order=order,
        business=ctx.business,
    )

    return {
        "order_id": order.id,
        "status": order.status,
        "handoff_channel": order.handoff_channel,
    }


def handle_end_call_summary(
    db: Session,
    ctx: RealtimeCallContext,
    args: Dict[str, Any],
) -> Dict[str, Any]:
    """Store the transcript summary, intent, and follow-up directives."""

    args = args or {}
    required_keys = ("summary", "intent", "follow_up_required")
    missing = [key for key in required_keys if key not in args]
    if missing:
        raise ValueError(f"Missing keys for end_call_summary: {', '.join(missing)}")

    stmt = select(PhoneTranscript).where(PhoneTranscript.phone_call_id == ctx.call.id)
    transcript = db.scalars(stmt).first()
    if transcript is None:
        transcript = PhoneTranscript(
            business_id=ctx.business.id,
            phone_call_id=ctx.call.id,
        )
        db.add(transcript)

    transcript.ai_summary = args["summary"]
    analysis = dict(transcript.analysis_json or {})
    key_actions: Dict[str, Any] = {
        "intent": args["intent"],
        "follow_up_required": args["follow_up_required"],
    }
    if "follow_up_notes" in args and args["follow_up_notes"]:
        key_actions["follow_up_notes"] = args["follow_up_notes"]

    order_ids = [order.id for order in getattr(ctx.call, "orders", []) or []]
    if order_ids:
        key_actions["order_ids"] = order_ids

    analysis["key_actions"] = key_actions
    transcript.analysis_json = analysis

    db.commit()
    db.refresh(transcript)

    return {
        "transcript_id": transcript.id,
        "intent": args["intent"],
        "follow_up_required": args["follow_up_required"],
    }


async def dispatch_realtime_tool_call(
    db: Session,
    ctx: RealtimeCallContext,
    tool_name: str,
    arguments: Dict[str, Any],
) -> Dict[str, Any]:
    """Simple dispatcher used by the realtime WS handler."""

    try:
        if tool_name == "update_order_draft":
            return handle_update_order_draft(ctx, arguments)
        if tool_name == "finalize_order":
            return await handle_finalize_order(db, ctx, arguments)
        if tool_name == "end_call_summary":
            return handle_end_call_summary(db, ctx, arguments)
        return {"error": f"Unknown tool '{tool_name}'."}
    except Exception as exc:  # pragma: no cover - defensive logging
        logger.exception(
            "Realtime tool invocation failed",
            extra={
                "tool_name": tool_name,
                "call_id": str(getattr(ctx.call, 'id', 'unknown')),
            },
        )
        return {"error": str(exc)}


async def run_realtime_voice_agent(
    db: Session,
    call: PhoneCall,
    business: Business,
    agent_config: PhoneAgentConfig,
) -> None:
    """Kick off the (future) OpenAI Realtime voice session for a live call."""

    settings = get_settings()
    if not settings.OPENAI_API_KEY:
        logger.warning("Realtime voice agent skipped: OPENAI_API_KEY is not configured.")
        return

    knowledge_stmt = (
        select(PhoneKnowledgeEntry)
        .where(
            PhoneKnowledgeEntry.business_id == business.id,
            PhoneKnowledgeEntry.is_active.is_(True),
        )
        .order_by(PhoneKnowledgeEntry.updated_at.desc())
        .limit(25)
    )
    kb_entries: List[PhoneKnowledgeEntry] = list(db.scalars(knowledge_stmt))
    system_prompt = build_system_prompt_for_call(
        business=business,
        agent_config=agent_config,
        kb_entries=kb_entries,
        today_hours_text=None,
    )

    logger.info(
        "Realtime voice agent stub invoked.",
        extra={
            "call_id": str(call.id),
            "business_id": business.id,
            "provider_call_id": call.provider_call_id,
            "system_prompt_chars": len(system_prompt),
        },
    )

    # TODO: Connect Twilio <-> OpenAI Realtime audio streaming.
    # This function should:
    #   1. Open a WebSocket session to the OpenAI Realtime API.
    #   2. Stream audio from Twilio's Media Streams into OpenAI.
    #   3. Convert AI responses into speech and return audio frames to Twilio.
    #   4. Emit partial transcripts + intents so downstream services can create orders.
    #
    # For now we simply log the context to ensure the scaffolding is in place.

