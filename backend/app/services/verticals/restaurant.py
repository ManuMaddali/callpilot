from __future__ import annotations

import asyncio
from typing import Any, Dict, List, Optional

from app.services.openai_realtime_phone import build_agent_instructions
from app.services.verticals.base import VerticalProfile, build_end_call_summary_tool


class RestaurantProfile(VerticalProfile):
    def build_system_prompt(
        self,
        business: Any,
        agent_config: Any,
        knowledge_entries: List[Any],
        call: Optional[Any],
    ) -> str:
        base_instructions = build_agent_instructions(business, agent_config)
        language_block = (
            "\n\n"
            "LANGUAGE & GROUNDING RULES (NON-NEGOTIABLE):\n"
            "- You must respond in English (American English) for the entire call.\n"
            "- Do NOT switch languages under any circumstances.\n"
            "- If the caller requests another language, say exactly:\n"
            '  "This line currently supports English only, but I\'m happy to help with anything you need." \n'
            "- When answering questions about menu items, prices, hours, or location:\n"
            "  • Use ONLY the information provided in these system instructions and configuration.\n"
            "  • If a specific item, price, discount, or time is not clearly documented, say you are not completely sure\n"
            "    and suggest checking with staff or the website instead of guessing.\n"
            "  • Never invent new menu items, prices, discounts, or schedules.\n"
        )
        return base_instructions.rstrip() + language_block

    def tools(self) -> List[Dict[str, Any]]:
        return [self._finalize_order_tool_schema(), build_end_call_summary_tool()]

    async def handle_tool_call(
        self,
        name: str,
        args: Dict[str, Any],
        ctx: Dict[str, Any],
    ) -> Optional[Dict[str, Any]]:
        if name == "finalize_order":
            persist_fn = ctx.get("persist_finalize_order")
            if persist_fn is None:
                return {"error": "persist_finalize_order missing"}
            await asyncio.to_thread(persist_fn, args)
            return {"status": "queued"}
        return await super().handle_tool_call(name, args, ctx)

    def _finalize_order_tool_schema(self) -> Dict[str, Any]:
        item_schema = {
            "type": "object",
            "properties": {
                "name": {
                    "type": "string",
                    "description": "Item name exactly as the caller said it (e.g., '10 wings').",
                },
                "menu_item_id": {
                    "type": "integer",
                    "description": "MenuItem ID from the business menu when confidently known.",
                },
                "quantity": {
                    "type": "integer",
                    "minimum": 1,
                    "description": "How many of this item the caller wants.",
                },
                "notes": {
                    "type": "string",
                    "description": "Sauces, sides, temperatures, or other customizations.",
                },
                "unit_price_cents": {
                    "type": "integer",
                    "minimum": 0,
                    "description": "Price for a single unit in cents (pull from the provided menu).",
                },
                "total_price_cents": {
                    "type": "integer",
                    "minimum": 0,
                    "description": "quantity * unit_price_cents. Recalculate after adjustments.",
                },
                "allergen_tags": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Known allergens for this specific item (e.g., ['peanuts']).",
                },
            },
            "required": ["name", "quantity"],
        }

        return {
            "name": "finalize_order",
            "description": "Persist a completed phone order for this call.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_type": {"type": "string", "enum": ["pickup", "delivery"]},
                    "scheduled_for": {
                        "type": "string",
                        "format": "date-time",
                        "description": "ISO 8601 datetime string describing when the order should be ready.",
                    },
                    "customer_name": {"type": "string"},
                    "customer_phone": {"type": "string"},
                    "allergies": {"type": "string"},
                    "delivery_address": {
                        "type": "object",
                        "properties": {
                            "line1": {"type": "string"},
                            "line2": {"type": "string"},
                            "city": {"type": "string"},
                            "instructions": {"type": "string"},
                        },
                        "description": "Only when order_type=delivery. Capture address + drop-off instructions.",
                    },
                    "delivery_instructions": {
                        "type": "string",
                        "description": "Any additional delivery or pickup notes shared by the caller.",
                    },
                    "notes": {
                        "type": "string",
                        "description": "Internal notes for staff (e.g., 'Caller will bring coupon').",
                    },
                    "items": {
                        "type": "array",
                        "items": item_schema,
                        "minItems": 1,
                        "description": "Exact list of ordered items.",
                    },
                },
                "required": ["order_type", "customer_name", "customer_phone", "allergies", "items"],
            },
        }
