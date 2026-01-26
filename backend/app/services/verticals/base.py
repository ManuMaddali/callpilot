from __future__ import annotations

import uuid
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.logger import get_logger
from app.models import PhoneCall

logger = get_logger(__name__)


def build_end_call_summary_tool() -> Dict[str, Any]:
    return {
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
    }


class VerticalProfile:
    def build_system_prompt(  # pragma: no cover - interface
        self,
        business: Any,
        agent_config: Any,
        knowledge_entries: List[Any],
        call: Optional[Any],
    ) -> str:
        raise NotImplementedError

    def tools(self) -> List[Dict[str, Any]]:  # pragma: no cover - interface
        raise NotImplementedError

    async def handle_tool_call(  # pragma: no cover - interface
        self,
        name: str,
        args: Dict[str, Any],
        ctx: Dict[str, Any],
    ) -> Optional[Dict[str, Any]]:
        if name == "end_call_summary":
            return self._handle_end_call_summary(args, ctx)
        return {"error": f"Unknown tool '{name}'."}

    def _handle_end_call_summary(self, args: Dict[str, Any], ctx: Dict[str, Any]) -> Dict[str, Any]:
        args = args or {}
        db: Optional[Session] = ctx.get("db")
        if db is None:
            logger.warning("end_call_summary skipped: missing db session", extra={"call_id": ctx.get("call_id")})
            return {"error": "db session missing"}

        call_uuid = _coerce_call_id(ctx.get("call_id"))
        if call_uuid is None:
            logger.warning("end_call_summary skipped: invalid call id", extra={"call_id": ctx.get("call_id")})
            return {"error": "invalid call id"}

        call = db.get(PhoneCall, call_uuid)
        if call is None:
            logger.warning("end_call_summary skipped: call not found", extra={"call_id": ctx.get("call_id")})
            return {"error": "call not found"}

        metadata = call.metadata_json if isinstance(call.metadata_json, dict) else {}
        metadata["call_summary"] = {
            "summary": args.get("summary"),
            "intent": args.get("intent"),
            "follow_up_required": args.get("follow_up_required"),
            "follow_up_notes": args.get("follow_up_notes"),
            "raw_tool_payload": args,
        }
        call.metadata_json = metadata
        db.commit()
        db.refresh(call)

        return {"call_id": str(call.id), "saved": True}


def _coerce_call_id(value: Any) -> Optional[uuid.UUID]:
    if not value:
        return None
    try:
        return uuid.UUID(str(value))
    except (TypeError, ValueError):
        return None
