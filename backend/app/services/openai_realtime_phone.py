from __future__ import annotations

import asyncio
import audioop  # type: ignore[import]
import base64
import binascii
import contextlib
import json
import os
import time
import uuid
from datetime import datetime, timezone
from enum import Enum, auto
from typing import Any, Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo

import websockets
from fastapi import WebSocket, WebSocketDisconnect
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from websockets.client import WebSocketClientProtocol
from websockets.exceptions import ConnectionClosed, ConnectionClosedError, ConnectionClosedOK

from app.config import get_settings
from app.db import SessionLocal
from app.logger import get_logger
from app.models import Business, MenuItem, PhoneAgentConfig, PhoneOrder, PhoneOrderItem
from app.services.order_notifications import OrderNotificationService
from app.services.phone_realtime import build_system_prompt_for_call
logger = get_logger(__name__)
TWILIO_SAMPLE_RATE = 8000
OPENAI_SAMPLE_RATE = 24000
PCM_SAMPLE_WIDTH = 2  # bytes (16-bit)
SILENCE_RMS_THRESHOLD = 200
MAX_RESPONSE_DURATION_MS = 7000
UTTERANCE_END_SILENCE_MS = 900
LANGUAGE_NAME_OVERRIDES = {
    "en": "English",
    "en-us": "American English",
    "en_us": "American English",
    "es": "Spanish",
    "es-es": "Spanish",
    "es-mx": "Mexican Spanish",
    "fr": "French",
    "pt": "Portuguese",
    "pt-br": "Brazilian Portuguese",
    "zh": "Chinese",
    "zh-cn": "Simplified Chinese",
    "zh-tw": "Traditional Chinese",
}


def _stringify_config_value(value: Any, default: str) -> str:
    if value is None:
        return default
    if isinstance(value, (dict, list)):
        try:
            return json.dumps(value, indent=2, ensure_ascii=False)
        except (TypeError, ValueError):
            return str(value)
    text = str(value).strip()
    return text or default


def _parse_config_knowledge(config: Optional[PhoneAgentConfig]) -> Dict[str, Any]:
    if not config or not config.knowledge_json:
        return {}
    try:
        parsed = json.loads(config.knowledge_json)
        if isinstance(parsed, dict):
            return parsed
        return {"data": parsed}
    except json.JSONDecodeError:
        return {"raw": config.knowledge_json}


def get_phone_agent_context(db: Session, business_id: int) -> Tuple[Business, Optional[PhoneAgentConfig]]:
    business = db.get(Business, business_id)
    if business is None:
        raise LookupError(f"Business {business_id} not found")
    config_stmt = select(PhoneAgentConfig).where(PhoneAgentConfig.business_id == business_id)
    config = db.execute(config_stmt).scalars().first()
    return business, config


def _call_log_path(call_id: str) -> str:
    folder = "logs/phone_calls"
    os.makedirs(folder, exist_ok=True)
    return os.path.join(folder, f"{call_id}.jsonl")


def log_call_event(call_id: str, event_type: str, payload: Dict[str, Any]) -> None:
    """Append a JSON event to the per-call log file."""
    record = {
        "timestamp": datetime.utcnow().isoformat(),
        "call_id": call_id,
        "type": event_type,
        "payload": payload,
    }
    path = _call_log_path(call_id)
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")


def _default_greeting(business_name: str) -> str:
    safe_name = business_name or "our business"
    return f"Thanks for calling {safe_name}. What can I help you with today?"


def _format_language_label(code: str) -> str:
    normalized = (code or "").strip()
    if not normalized:
        return ""
    canonical = normalized.replace("_", "-").lower()
    if canonical in LANGUAGE_NAME_OVERRIDES:
        return LANGUAGE_NAME_OVERRIDES[canonical]
    return normalized.replace("_", " ").replace("-", " ").title()


def _language_guidance(config: Optional[PhoneAgentConfig]) -> str:
    return "Always speak in American English. Do not switch languages under any circumstances."


def build_agent_instructions(business: Business, config: Optional[PhoneAgentConfig]) -> str:
    business_name = business.name or "this business"
    knowledge = _parse_config_knowledge(config)

    menu_source = (
        getattr(config, "menu", None)
        or knowledge.get("menu")
        or knowledge.get("Menu")
        or knowledge.get("items")
    )
    hours_source = (
        getattr(config, "hours", None)
        or knowledge.get("hours")
        or knowledge.get("Hours")
        or knowledge.get("hours_text")
    )
    faqs_source = getattr(config, "faqs", None) or knowledge.get("faqs")
    notes_source = (
        getattr(config, "notes", None)
        or getattr(config, "instructions", None)
        or knowledge.get("notes")
        or knowledge.get("raw")
    )

    menu_text = _stringify_config_value(
        menu_source,
        "Menu details were not provided. Offer to describe popular categories and take custom orders.",
    )
    hours_text = _stringify_config_value(
        hours_source,
        "Hours are not specified. Offer to double-check or let the caller know someone can follow up.",
    )
    faqs_text = _stringify_config_value(
        faqs_source,
        "No FAQs on record. Answer from context and be honest if you are unsure.",
    )
    notes_text = _stringify_config_value(
        notes_source,
        "No special notes. Keep the tone friendly, calm, and efficient.",
    )

    voice_hint = ""
    if config and config.voice_style:
        voice_hint = f"Keep a {config.voice_style.lower()} tone."
    elif business.brand_voice:
        voice_hint = f"Keep a {business.brand_voice.lower()} tone."

    greeting_line = _default_greeting(business_name)
    address_line = business.address or "Address not provided."
    phone_line = business.phone or "Phone number not provided."
    language_guidance = _language_guidance(config)

    unsure_line = (
        "If something isn't covered, say: \"I'm not totally sure on that. I can double-check with the team if you'd like, "
        "or you can check our website or stop by.\""
    )

    return (
        f"You are a polite, professional phone receptionist for {business_name} handling a live Twilio call.\n\n"
        "CALL OPENING:\n"
        f"- The very first thing you say must be: \"{greeting_line}\"\n"
        "- Pause after the greeting so the caller can respond before adding anything else.\n\n"
        "PHONE STYLE:\n"
        "- Sound like a real human receptionist. Keep turns short and conversational (1-2 sentences) unless the caller asked for detail.\n"
        "- Allow natural pauses, acknowledge what the caller said, and avoid reading long lists unless they insist.\n"
        "- No meta language or AI talk unless the caller directly asks.\n"
        f"- {language_guidance}\n"
        f"- {voice_hint or 'Keep the tone friendly, calm, and efficient.'}\n\n"
        "QUESTION HANDLING:\n"
        "- Use ONLY the information below for menu items, hours, directions, and policies. Never invent details.\n"
        f"- {unsure_line}\n"
        "- For menu questions, first summarize categories (e.g., coffee, breakfast, sandwiches, desserts). Offer specific items only if they ask.\n"
        "- For allergies, remind callers that staff must confirm medical safety in person.\n"
        "- If the caller wants to place an order, gather pickup/delivery preference, timing, customer info, and each item; repeat the summary back before finalizing.\n"
        "- If callers ask for directions or hours, give what's documented below and offer to follow up if details are missing.\n\n"
        "BUSINESS FACTS:\n"
        f"- Name: {business_name}\n"
        f"- Address: {address_line}\n"
        f"- Phone: {phone_line}\n"
        f"- Time Zone: {business.time_zone or 'Not specified'}\n\n"
        "=== HOURS ===\n"
        f"{hours_text}\n\n"
        "=== MENU ===\n"
        f"{menu_text}\n\n"
        "=== FAQs / INFO ===\n"
        f"{faqs_text}\n\n"
        "=== SPECIAL NOTES / STYLE ===\n"
        f"{notes_text}\n"
    ).strip()
class ConversationState(Enum):
    IDLE = auto()
    LISTENING = auto()
    THINKING = auto()
    SPEAKING = auto()


class PhoneRealtimeBridge:
    """
    Bridge between a Twilio Media Stream WebSocket and the OpenAI Realtime API.

    Responsibilities:
      - Reads Twilio JSON frames (start/media/stop).
      - Feeds audio into OpenAI via input_audio_buffer.append + commit.
      - Streams OpenAI response.audio.delta events back to Twilio callers.
    """

    def __init__(
        self,
        call_id: str,
        system_prompt: Optional[str] = None,
        business_id: Optional[int] = None,
        phone_agent_config_id: Optional[int] = None,
        business_name: Optional[str] = None,
        business_timezone: Optional[str] = None,
    ) -> None:
        self.call_id = call_id
        self.system_prompt = system_prompt
        self.business_id = business_id
        self.phone_agent_config_id = phone_agent_config_id
        self.business_name = business_name
        self.business_timezone = business_timezone
        self.settings = get_settings()
        self.model = self.settings.OPENAI_REALTIME_MODEL or "gpt-4o-realtime-preview-2024-06-19"
        self.stream_sid: Optional[str] = None
        self._twilio_ws: Optional[WebSocket] = None
        self._twilio_closed = asyncio.Event()
        self._openai_closed = asyncio.Event()
        self._tool_call_args: Dict[str, List[str]] = {}
        self._tool_call_names: Dict[str, str] = {}
        self._resample_state_in: Optional[bytes] = None
        self._resample_state_out: Optional[bytes] = None
        self._input_audio_buffer: List[str] = []
        self._response_text_buffers: Dict[str, List[str]] = {}
        self._response_transcript_buffers: Dict[str, List[str]] = {}
        self._had_voiced_audio = False
        self._has_sent_initial_greeting = False
        self._state: ConversationState = ConversationState.IDLE
        self._business: Optional[Business] = None
        self._agent_config: Optional[PhoneAgentConfig] = None
        self._session_instructions: Optional[str] = None
        self._response_turn_ids: Dict[str, str] = {}
        self._current_turn_id: Optional[str] = None
        # Turn-taking flags
        self._has_received_user_speech: bool = False
        self._user_audio_since_last_response: bool = False
        self._model_response_in_flight: bool = False
        self._last_voice_at: Optional[float] = None

    def _ensure_agent_context(self) -> None:
        """
        Load business + agent context and build the system instructions for this realtime session.

        Rules:
          - Always build the base instructions from Business + PhoneAgentConfig (knowledge_json).
          - Enforce HARD English-only behavior (no language switching under any circumstances).
          - Ground all factual answers strictly in the provided config/knowledge.
        """
        if self._session_instructions:
            return

        business: Optional[Business] = None
        config: Optional[PhoneAgentConfig] = None

        if self.business_id:
            db = SessionLocal()
            try:
                business, config = get_phone_agent_context(db, self.business_id)
                logger.info(
                    "Loaded phone agent context",
                    extra={
                        "call_id": self.call_id,
                        "business_id": self.business_id,
                        "has_config": bool(config),
                    },
                )
            except Exception:
                logger.exception(
                    "Failed to load phone agent context",
                    extra={"call_id": self.call_id, "business_id": self.business_id},
                )
                log_call_event(self.call_id, "error", {"error": "Failed to load phone agent context"})
            finally:
                db.close()

        # Fallback business if DB lookup fails (for safety)
        if business is None:
            fallback_name = self.business_name or "our business"
            tz = self.business_timezone or "America/New_York"
            business = Business(
                name=fallback_name,
                category="restaurant",
                time_zone=tz,
            )

        # Fallback config if none exists
        if not config:
            config = PhoneAgentConfig(
                business_id=business.id,
                language="en",
                timezone=getattr(business, "time_zone", None) or "America/New_York",
            )

        if config.id:
            self.phone_agent_config_id = config.id

        self.business_name = business.name or self.business_name or "our business"
        self.business_timezone = business.time_zone or self.business_timezone

        self._business = business
        self._agent_config = config

        # Build the base prompt from the phone agent config (knowledge_json, menu, hours, notes, etc.)
        base_instructions = build_agent_instructions(business, config)

        # HARDLINE English-only + grounding rules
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

        self._session_instructions = base_instructions.rstrip() + language_block

        logger.debug(
            "Built realtime session instructions preview",
            extra={
                "call_id": self.call_id,
                "business_id": self.business_id,
                "instructions_preview": (self._session_instructions or "")[:400],
            },
        )

    def _response_prompt(self) -> str:
        business_name = self.business_name or "our business"
        tone_hint = ""
        if self._agent_config and self._agent_config.voice_style:
            tone_hint = f"Keep a {self._agent_config.voice_style.lower()} tone."
        elif self._business and self._business.brand_voice:
            tone_hint = f"Keep a {self._business.brand_voice.lower()} tone."

        return (
            f"You are still on a live call representing {business_name}. "
            "Reply in one or two short sentences unless the caller explicitly requests more detail. "
            "Speak naturally, leave small pauses between ideas, and never mention that you are an AI. "
            f"{tone_hint or ''} "
            "You must respond ONLY in English (American English) and must NOT switch languages, "
            "even if the caller speaks another language or explicitly asks you to. "
            "For menu items, prices, hours, or location, rely only on the factual content from the system instructions "
            "and configuration. If you are not certain, say that you are not completely sure and suggest checking with "
            "staff or the website instead of guessing."
        )

    def _initial_greeting_text(self) -> str:
        business_name = self.business_name or "our business"
        base_greeting = _default_greeting(business_name)
        supplemental_greeting = None
        if self._agent_config and self._agent_config.greeting:
            custom = self._agent_config.greeting.strip()
            if custom and custom.lower() != base_greeting.lower():
                supplemental_greeting = custom
        tone_hint = ""
        if self._agent_config and self._agent_config.voice_style:
            tone_hint = f"Keep a {self._agent_config.voice_style.lower()} tone."
        elif self._business and self._business.brand_voice:
            tone_hint = f"Keep a {self._business.brand_voice.lower()} tone."

        segments = [
            "You have just been connected to the caller.",
            f'Start immediately by saying exactly: "{base_greeting}"',
            "Speak this line in clear American English and do not switch languages.",
            "Keep it natural, smile with your voice, and then wait for their reply.",
        ]
        if supplemental_greeting:
            segments.append(f'After that line, you may add: "{supplemental_greeting}"')
        if tone_hint:
            segments.append(tone_hint)

        return " ".join(segment.strip() for segment in segments if segment).strip()

    def _build_finalize_order_tool(self) -> Dict[str, Any]:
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

    async def run(self, twilio_ws: WebSocket) -> None:
        """
        Main entrypoint invoked by the FastAPI router.
        """
        openai_ws: Optional[WebSocketClientProtocol] = None
        self._twilio_ws = twilio_ws

        try:
            openai_ws = await self._connect_openai()
            await self._send_initial_session_update(openai_ws)
            await self._send_initial_greeting(openai_ws)

            task_twilio = asyncio.create_task(
                self._run_twilio_to_openai(twilio_ws, openai_ws),
                name=f"twilio_to_openai_{self.call_id}",
            )
            task_openai = asyncio.create_task(
                self._run_openai_to_twilio(twilio_ws, openai_ws),
                name=f"openai_to_twilio_{self.call_id}",
            )

            done, pending = await asyncio.wait(
                {task_twilio, task_openai},
                return_when=asyncio.FIRST_COMPLETED,
            )

            for task in pending:
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await task

            for task in done:
                exc = task.exception()
                if exc:
                    raise exc

        except Exception as exc:
            logger.exception("PhoneRealtimeBridge crashed", extra={"call_id": self.call_id})
            log_call_event(self.call_id, "error", {"error": str(exc)})
        finally:
            if openai_ws is not None and not openai_ws.closed:
                with contextlib.suppress(Exception):
                    await openai_ws.send(json.dumps({"type": "session.close"}))
                    await openai_ws.close()

            self._twilio_closed.set()
            self._openai_closed.set()
            logger.info("PhoneRealtimeBridge stopped", extra={"call_id": self.call_id})

    async def _connect_openai(self) -> WebSocketClientProtocol:
        """
        Connect to the OpenAI Realtime WebSocket endpoint.
        """
        api_key = self.settings.OPENAI_API_KEY
        if not api_key:
            raise RuntimeError("OPENAI_API_KEY is not configured.")

        model = self.model
        uri = f"wss://api.openai.com/v1/realtime?model={model}"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "OpenAI-Beta": "realtime=v1",
        }

        logger.info(
            "Connecting to OpenAI Realtime",
            extra={"call_id": self.call_id, "model": model},
        )

        ws = await websockets.connect(uri, extra_headers=headers, max_size=None)

        logger.info("Connected to OpenAI Realtime", extra={"call_id": self.call_id})
        return ws

    async def _send_initial_session_update(self, openai_ws: WebSocketClientProtocol) -> None:
        """
        Configure the OpenAI session with the system prompt and audio settings.
        """
        self._ensure_agent_context()
        instructions = self._session_instructions or (
            "You are a helpful phone agent. You must respond ONLY in English (American English)."
        )

        event = {
            "type": "session.update",
            "session": {
                "model": self.model,
                "instructions": instructions,
                "voice": "alloy",
                "input_audio_format": "pcm16",
                "output_audio_format": "pcm16",
                "input_audio_sample_rate_hz": OPENAI_SAMPLE_RATE,
                "output_audio_sample_rate_hz": OPENAI_SAMPLE_RATE,
                "modalities": ["text", "audio"],
                "tools": [self._build_finalize_order_tool()],
                "input_audio_transcription": {
                    "model": "gpt-4o-mini-transcribe",
                    "language": "en",
                },
            },
        }

        await openai_ws.send(json.dumps(event))
        log_call_event(
            self.call_id,
            "session_update",
            {"instructions_preview": instructions[:300]},
        )
        logger.info(
            "Sent OpenAI session.update",
            extra={
                "call_id": self.call_id,
                "business_id": self.business_id,
                "phone_agent_config_id": self.phone_agent_config_id,
                "has_config": bool(self._agent_config),
                "instructions_preview": instructions[:200],
            },
        )

    async def _send_initial_greeting(self, openai_ws: WebSocketClientProtocol) -> None:
        """
        Send a pre-rendered greeting to eliminate multilingual drift.
        """
        if self._has_sent_initial_greeting:
            return

        greeting_text = self._initial_greeting_text()
        event = {
            "type": "response.create",
            "response": {
                "modalities": ["text", "audio"],
                "instructions": greeting_text,
            },
        }
        await openai_ws.send(json.dumps(event))
        self._model_response_in_flight = True
        self._has_sent_initial_greeting = True
        log_call_event(
            self.call_id,
            "model_response_text",
            {"delta": greeting_text},
        )
        logger.info(
            "Sent pre-rendered English greeting",
            extra={
                "call_id": self.call_id,
                "business_id": self.business_id,
                "phone_agent_config_id": self.phone_agent_config_id,
            },
        )

    async def _clear_openai_audio_buffer(
        self,
        openai_ws: WebSocketClientProtocol,
        reason: str,
    ) -> None:
        clear = {"type": "input_audio_buffer.clear"}
        await openai_ws.send(json.dumps(clear))
        self._input_audio_buffer.clear()
        self._had_voiced_audio = False
        self._last_voice_at = None
        self._user_audio_since_last_response = False
        logger.debug(
            "Cleared OpenAI audio buffer",
            extra={"call_id": self.call_id, "reason": reason},
        )

    async def _run_twilio_to_openai(
        self,
        twilio_ws: WebSocket,
        openai_ws: WebSocketClientProtocol,
    ) -> None:
        """
        Read Twilio frames, convert audio, and forward to OpenAI.
        """
        logger.info("Twilio -> OpenAI loop started", extra={"call_id": self.call_id})
        try:
            while True:
                try:
                    raw_message = await twilio_ws.receive_text()
                except WebSocketDisconnect:
                    logger.info("Twilio WS closed by client", extra={"call_id": self.call_id})
                    break

                try:
                    payload = json.loads(raw_message)
                except json.JSONDecodeError:
                    logger.warning("Invalid JSON from Twilio", extra={"call_id": self.call_id})
                    continue

                event_type = payload.get("event")

                if event_type == "connected":
                    logger.info("Twilio stream connected", extra={"call_id": self.call_id})
                    continue

                if event_type == "start":
                    start_meta = payload.get("start", {})
                    self.stream_sid = start_meta.get("streamSid") or payload.get("streamSid")
                    logger.info(
                        "Twilio stream started",
                        extra={
                            "call_id": self.call_id,
                            "stream_sid": self.stream_sid,
                            "call_sid": start_meta.get("callSid"),
                        },
                    )
                    log_call_event(self.call_id, "twilio_media_start", payload)
                    continue

                if event_type == "media":
                    media_payload = (payload.get("media") or {}).get("payload")
                    if not media_payload:
                        continue

                    if self._state in (ConversationState.IDLE, ConversationState.SPEAKING):
                        self._state = ConversationState.LISTENING

                    converted_payload, has_voice = self._twilio_payload_to_openai_audio(media_payload)
                    if converted_payload is None:
                        continue

                    payload_b64 = base64.b64encode(converted_payload).decode("ascii")
                    await openai_ws.send(
                        json.dumps({"type": "input_audio_buffer.append", "audio": payload_b64})
                    )
                    self._input_audio_buffer.append(payload_b64)
                    log_call_event(
                        self.call_id,
                        "twilio_media",
                        {
                            "stream_sid": self.stream_sid,
                            "event": "media",
                            "payload_len": len(media_payload) if media_payload else 0,
                        },
                    )

                    now = time.monotonic()
                    should_commit = False

                    if has_voice:
                        if not self._has_received_user_speech:
                            self._has_received_user_speech = True
                            logger.info(
                                "Detected first user speech on call",
                                extra={"call_id": self.call_id},
                            )
                        if not self._user_audio_since_last_response:
                            logger.info(
                                "Detected user speech since last agent response",
                                extra={"call_id": self.call_id},
                            )
                        self._user_audio_since_last_response = True
                        self._had_voiced_audio = True
                        self._last_voice_at = now
                    else:
                        if self._had_voiced_audio and self._last_voice_at is not None:
                            elapsed_ms = (now - self._last_voice_at) * 1000
                            if elapsed_ms >= UTTERANCE_END_SILENCE_MS:
                                should_commit = True

                    if should_commit:
                        await self._commit_and_request_response(openai_ws)
                    continue

                if event_type == "stop":
                    logger.info("Twilio stream stopped", extra={"call_id": self.call_id})
                    if self._had_voiced_audio and self._input_audio_buffer:
                        await self._commit_and_request_response(openai_ws, force=True)
                    else:
                        await self._clear_openai_audio_buffer(openai_ws, "twilio_stop_no_speech")
                        self._state = ConversationState.IDLE
                    self._had_voiced_audio = False
                    log_call_event(self.call_id, "twilio_media_stop", payload)
                    log_call_event(self.call_id, "call_end", {"reason": "twilio_stop"})
                    break

                logger.debug(
                    "Unhandled Twilio event",
                    extra={"call_id": self.call_id, "event": event_type},
                )
        except Exception as exc:
            logger.exception("Twilio -> OpenAI loop error", extra={"call_id": self.call_id})
            log_call_event(self.call_id, "error", {"error": str(exc)})
        finally:
            self._state = ConversationState.IDLE
            self._twilio_closed.set()
            logger.info("Twilio -> OpenAI loop finished", extra={"call_id": self.call_id})

    async def _run_openai_to_twilio(
        self,
        twilio_ws: WebSocket,
        openai_ws: WebSocketClientProtocol,
    ) -> None:
        """
        Stream OpenAI response audio back to Twilio in real-time.

        Priority: correctness & audibility over fancy buffering.
        """
        logger.info("OpenAI -> Twilio loop started", extra={"call_id": self.call_id})
        try:
            async for raw_message in openai_ws:
                if isinstance(raw_message, bytes):
                    try:
                        raw_message = raw_message.decode("utf-8")
                    except UnicodeDecodeError:
                        logger.debug("Non-UTF8 OpenAI frame", extra={"call_id": self.call_id})
                        continue

                try:
                    payload = json.loads(raw_message)
                except json.JSONDecodeError:
                    logger.debug("Non-JSON OpenAI frame", extra={"call_id": self.call_id})
                    continue

                event_type = payload.get("type")
                logger.info(
                    "OpenAI event received",
                    extra={"call_id": self.call_id, "event_type": event_type},
                )

                if event_type == "response.audio.delta":
                    delta_b64 = payload.get("delta")
                    response_id = payload.get("response_id")
                    if not delta_b64 or not response_id:
                        continue

                    audio_bytes: Optional[bytes]
                    try:
                        audio_bytes = base64.b64decode(delta_b64)
                    except Exception:
                        audio_bytes = None

                    twilio_ready_payload = self._openai_delta_to_twilio_payload(delta_b64)
                    if not twilio_ready_payload:
                        continue

                    logger.info(
                        "Streaming audio delta to Twilio",
                        extra={
                            "call_id": self.call_id,
                            "response_id": response_id,
                            "delta_len": len(delta_b64),
                            "stream_sid": self.stream_sid,
                        },
                    )
                    try:
                        await self._send_twilio_audio_payload(
                            twilio_ws,
                            twilio_ready_payload,
                            response_id=response_id,
                            context="response_audio_delta",
                        )
                    except WebSocketDisconnect:
                        return
                    if audio_bytes is not None:
                        log_call_event(
                            self.call_id,
                            "model_audio_chunk",
                            {"byte_length": len(audio_bytes)},
                        )
                    self._state = ConversationState.SPEAKING
                    continue

                if event_type in {"response.audio.started", "response.audio.start"}:
                    log_call_event(self.call_id, "model_audio_start", {"response_id": payload.get("response_id")})
                    continue

                if event_type == "response.created":
                    response_payload = payload.get("response") or {}
                    response_id = response_payload.get("id")
                    if response_id:
                        self._response_text_buffers[response_id] = []
                        self._response_transcript_buffers[response_id] = []
                        if self._current_turn_id:
                            self._response_turn_ids[response_id] = self._current_turn_id
                        logger.info(
                            "OpenAI response created",
                            extra={
                                "call_id": self.call_id,
                                "response_id": response_id,
                                "turn_id": self._current_turn_id,
                            },
                        )
                    self._capture_tool_calls_from_response(response_payload)
                    continue

                if event_type == "response.output_text.delta":
                    delta_text = payload.get("delta")
                    response_id = payload.get("response_id")
                    if delta_text and response_id:
                        self._response_text_buffers.setdefault(response_id, []).append(delta_text)
                        log_call_event(self.call_id, "model_response_text", {"delta": delta_text})
                    continue

                if event_type == "response.output_text.done":
                    response_id = payload.get("response_id")
                    if not response_id:
                        continue

                    chunks = self._response_text_buffers.pop(response_id, [])
                    full_text = "".join(chunks).strip()
                    turn_id = self._response_turn_ids.get(response_id) or self._current_turn_id
                    logger.info(
                        "Model text output done",
                        extra={
                            "call_id": self.call_id,
                            "response_id": response_id,
                            "turn_id": turn_id,
                            "text": full_text[:300],
                        },
                    )
                    log_call_event(self.call_id, "model_response_text_final", {"message": full_text})
                    continue

                if event_type == "response.audio_transcript.delta":
                    response_id = payload.get("response_id")
                    delta_text = payload.get("delta")
                    if response_id and delta_text:
                        self._response_transcript_buffers.setdefault(response_id, []).append(delta_text)
                        log_call_event(self.call_id, "caller_transcript", {"chunk": delta_text})
                    continue

                if event_type == "response.audio_transcript.done":
                    response_id = payload.get("response_id")
                    if not response_id:
                        continue
                    transcript = "".join(self._response_transcript_buffers.pop(response_id, []))
                    if transcript:
                        logger.info(
                            "Model audio transcript done",
                            extra={"call_id": self.call_id, "response_id": response_id, "text": transcript[:300]},
                        )
                        log_call_event(self.call_id, "caller_transcript", {"chunk": transcript})
                    continue

                if event_type in {"response.audio.done", "response.audio.completed"}:
                    response_id = payload.get("response_id")
                    logger.info(
                        "OpenAI audio stream done",
                        extra={"call_id": self.call_id, "response_id": response_id},
                    )
                    log_call_event(self.call_id, "model_audio_end", {"response_id": response_id})
                    continue

                if event_type == "response.function_call_arguments.delta":
                    call_id = payload.get("call_id")
                    delta = payload.get("delta")
                    if call_id and delta:
                        self._tool_call_args.setdefault(call_id, []).append(delta)
                    continue

                if event_type == "response.function_call_arguments.done":
                    call_id = payload.get("call_id")
                    await self._handle_tool_call_if_ready(call_id)
                    continue

                if event_type == "response.completed":
                    response_payload = payload.get("response") or {}
                    response_id = response_payload.get("id") or payload.get("response_id")
                    self._capture_tool_calls_from_response(response_payload)
                    self._cleanup_response_buffers(response_id)
                    if self._state in (ConversationState.SPEAKING, ConversationState.THINKING):
                        self._state = ConversationState.IDLE
                    self._model_response_in_flight = False
                    logger.info(
                        "OpenAI response completed; agent ready for next turn",
                        extra={"call_id": self.call_id, "waiting_for_model": self._model_response_in_flight},
                    )
                    continue

                if event_type == "response.stop":
                    response_id = payload.get("response_id")
                    self._cleanup_response_buffers(response_id)
                    if self._state in (ConversationState.SPEAKING, ConversationState.THINKING):
                        self._state = ConversationState.IDLE
                    self._model_response_in_flight = False
                    logger.info(
                        "OpenAI response stopped; agent ready for next turn",
                        extra={"call_id": self.call_id, "waiting_for_model": self._model_response_in_flight},
                    )
                    continue

                if event_type in {"response.failed", "response.canceled"}:
                    response_id = payload.get("response_id")
                    self._cleanup_response_buffers(response_id)
                    if self._state in (ConversationState.SPEAKING, ConversationState.THINKING):
                        self._state = ConversationState.IDLE
                    self._model_response_in_flight = False
                    logger.warning(
                        "OpenAI response event: %s",
                        event_type,
                        extra={"call_id": self.call_id, "waiting_for_model": self._model_response_in_flight},
                    )
                    continue

                if event_type == "error":
                    logger.error("OpenAI realtime error", extra={"call_id": self.call_id, "error": payload.get("error")})
                    log_call_event(self.call_id, "error", {"error": payload.get("error")})
                    continue

                logger.debug(
                    "Unhandled OpenAI event",
                    extra={"call_id": self.call_id, "event_type": event_type},
                )
        except WebSocketDisconnect:
            logger.info("Twilio WS disconnected while streaming", extra={"call_id": self.call_id})
        except (ConnectionClosed, ConnectionClosedError, ConnectionClosedOK):
            logger.info("OpenAI WebSocket closed", extra={"call_id": self.call_id})
            log_call_event(self.call_id, "call_end", {"reason": "openai_ws_closed"})
        except Exception as exc:
            logger.exception("OpenAI -> Twilio loop error", extra={"call_id": self.call_id})
            log_call_event(self.call_id, "error", {"error": str(exc)})
        finally:
            self._state = ConversationState.IDLE
            self._openai_closed.set()
            log_call_event(self.call_id, "call_end", {"reason": "openai_loop_finished"})
            logger.info("OpenAI -> Twilio loop finished", extra={"call_id": self.call_id})

    def _cleanup_response_buffers(self, response_id: Optional[str]) -> None:
        if not response_id:
            return
        self._response_text_buffers.pop(response_id, None)
        self._response_transcript_buffers.pop(response_id, None)
        turn_id = self._response_turn_ids.pop(response_id, None)
        if turn_id and self._current_turn_id == turn_id:
            self._current_turn_id = None

    async def _send_twilio_audio_payload(
        self,
        twilio_ws: WebSocket,
        payload_b64: str,
        response_id: str,
        context: str,
    ) -> None:
        if not self.stream_sid:
            logger.warning(
                "Cannot stream audio: missing Twilio stream SID",
                extra={"call_id": self.call_id, "response_id": response_id},
            )
            return

        ws = twilio_ws or self._twilio_ws
        if ws is None:
            logger.warning(
                "Cannot stream audio: Twilio WebSocket unavailable",
                extra={"call_id": self.call_id, "response_id": response_id},
            )
            return

        twilio_message = {
            "event": "media",
            "streamSid": self.stream_sid,
            "media": {"payload": payload_b64},
        }
        try:
            await ws.send_text(json.dumps(twilio_message))
        except WebSocketDisconnect:
            logger.info(
                "Twilio WS disconnected while sending audio",
                extra={"call_id": self.call_id, "response_id": response_id},
            )
            raise

        logger.info(
            "Sent audio to Twilio",
            extra={
                "call_id": self.call_id,
                "bytes": len(payload_b64),
                "response_id": response_id,
                "context": context,
            },
        )

    def _capture_tool_calls_from_response(self, response_payload: Dict[str, Any]) -> None:
        if not isinstance(response_payload, dict):
            return
        outputs = response_payload.get("output")
        if not isinstance(outputs, list):
            return
        for item in outputs:
            if not isinstance(item, dict):
                continue
            if item.get("type") != "function_call":
                continue
            call_id = item.get("call_id")
            name = item.get("name")
            if call_id and name:
                self._tool_call_names[call_id] = name

    async def _handle_tool_call_if_ready(self, call_id: Optional[str]) -> None:
        if not call_id:
            return
        tool_name = self._tool_call_names.pop(call_id, None)
        raw_chunks = self._tool_call_args.pop(call_id, [])
        raw_payload = "".join(raw_chunks).strip()

        if not tool_name:
            logger.debug("Tool call completed without metadata", extra={"call_id": self.call_id})
            return

        args = self._safe_parse_tool_arguments(raw_payload)
        if args is None:
            return

        if tool_name == "finalize_order":
            log_call_event(self.call_id, "tool_call", {"tool_name": tool_name, "arguments": args})
            result = await self._handle_finalize_order(args)
            log_call_event(self.call_id, "tool_result", {"tool_name": tool_name, "result": result})
        else:
            logger.debug(
                "Ignoring unsupported tool call",
                extra={"call_id": self.call_id, "tool_name": tool_name},
            )

    def _safe_parse_tool_arguments(self, payload: str) -> Optional[Dict[str, Any]]:
        if not payload:
            return {}
        try:
            parsed = json.loads(payload)
        except json.JSONDecodeError:
            logger.warning(
                "Failed to decode tool arguments",
                extra={"call_id": self.call_id},
            )
            return None
        if isinstance(parsed, dict):
            return parsed
        logger.warning(
            "Tool arguments were not a JSON object",
            extra={"call_id": self.call_id},
        )
        return None

    async def _handle_finalize_order(self, args: Dict[str, Any]) -> None:
        logger.info("Received finalize_order tool call", extra={"call_id": self.call_id})
        await asyncio.to_thread(self._persist_finalize_order_sync, args)

    def _persist_finalize_order_sync(self, args: Dict[str, Any]) -> None:
        if not self.business_id or not self.phone_agent_config_id:
            logger.warning(
                "Cannot persist order without business context",
                extra={"call_id": self.call_id},
            )
            return

        try:
            call_uuid = uuid.UUID(self.call_id)
        except (TypeError, ValueError):
            logger.exception("Call ID is not a valid UUID", extra={"call_id": self.call_id})
            return

        session = SessionLocal()
        try:
            order_type = str((args.get("order_type") or "pickup")).lower()
            if order_type not in {"pickup", "delivery"}:
                order_type = "pickup"

            scheduled_for = self._parse_scheduled_for(args.get("scheduled_for"))
            allergies_value = args.get("allergies") or "No allergies reported."
            items_payload = args.get("items") or []
            metadata = self._build_order_metadata(order_type, args)

            order = PhoneOrder(
                business_id=self.business_id,
                phone_agent_config_id=self.phone_agent_config_id,
                phone_call_id=call_uuid,
                order_type=order_type,
                scheduled_for=scheduled_for,
                customer_name=args.get("customer_name"),
                customer_phone=args.get("customer_phone"),
                allergies=allergies_value,
                raw_tool_payload=args,
                metadata_json=metadata,
                order_source="phone_realtime",
                status="new",
                notes=args.get("notes"),
            )

            session.add(order)
            session.flush()

            normalized_items: List[Dict[str, Any]] = []
            if isinstance(items_payload, list):
                for item_payload in items_payload:
                    normalized = self._create_order_item(session, order, item_payload)
                    if normalized:
                        normalized_items.append(normalized)
            order.items_json = normalized_items or None

            subtotal_cents, tax_cents = self._calculate_totals(order)
            order.subtotal_cents = subtotal_cents
            order.tax_cents = tax_cents
            order.total_cents = subtotal_cents + tax_cents

            session.commit()
            session.refresh(order)
            business = session.get(Business, self.business_id)
            agent_config = session.get(PhoneAgentConfig, self.phone_agent_config_id)
            if business:
                OrderNotificationService.notify_new_order(order, business, agent_config)
                session.add(order)
                session.commit()
            else:
                logger.warning(
                    "Business not found when notifying about phone order",
                    extra={"call_id": self.call_id, "business_id": self.business_id, "order_id": order.id},
                )
            logger.info(
                "Persisted phone order from realtime finalize_order",
                extra={"call_id": self.call_id, "order_id": order.id},
            )
        except Exception:
            session.rollback()
            logger.exception(
                "Failed to persist finalize_order payload",
                extra={"call_id": self.call_id},
            )
            log_call_event(self.call_id, "error", {"error": "Failed to persist finalize_order payload"})
        finally:
            session.close()

    def _create_order_item(self, session, order: PhoneOrder, item_payload: Any) -> Optional[Dict[str, Any]]:
        if not isinstance(item_payload, dict):
            return None

        raw_name = str(item_payload.get("name") or "").strip()
        if not raw_name:
            return None

        quantity_value = item_payload.get("quantity", 1)
        try:
            quantity = int(quantity_value)
        except (TypeError, ValueError):
            quantity = 1
        if quantity < 1:
            quantity = 1

        notes_value = item_payload.get("notes")
        notes = str(notes_value).strip() if notes_value else None

        menu_item = self._resolve_menu_item(session, item_payload, raw_name)

        order_item = PhoneOrderItem(
            phone_order_id=order.id,
            raw_item_name=raw_name[:255],
            quantity=quantity,
            special_instructions=notes,
        )

        if menu_item is not None:
            order_item.menu_item_id = menu_item.id
            order_item.unit_price_cents = menu_item.price_cents
            order_item.allergen_tags = menu_item.allergen_tags
            order_item.menu_item = menu_item

        provided_unit_price = self._safe_int(item_payload.get("unit_price_cents"))
        provided_total_price = self._safe_int(item_payload.get("total_price_cents"))
        allergen_tags = item_payload.get("allergen_tags")

        if order_item.unit_price_cents is None and provided_unit_price is not None:
            order_item.unit_price_cents = provided_unit_price

        if provided_total_price is not None:
            order_item.total_price_cents = provided_total_price
        elif order_item.unit_price_cents is not None:
            order_item.total_price_cents = order_item.unit_price_cents * quantity
        else:
            order_item.total_price_cents = 0

        if order_item.allergen_tags is None and isinstance(allergen_tags, list):
            cleaned = [str(tag).strip() for tag in allergen_tags if str(tag or "").strip()]
            order_item.allergen_tags = cleaned or None

        session.add(order_item)
        session.flush()

        menu_item_name = (
            order_item.menu_item.name if getattr(order_item, "menu_item", None) else order_item.raw_item_name
        )
        return {
            "id": order_item.id,
            "menu_item_id": order_item.menu_item_id,
            "menu_item_name": menu_item_name,
            "raw_item_name": order_item.raw_item_name,
            "quantity": order_item.quantity,
            "unit_price_cents": order_item.unit_price_cents,
            "total_price_cents": order_item.total_price_cents,
            "special_instructions": order_item.special_instructions,
            "allergen_tags": order_item.allergen_tags,
        }

    def _lookup_menu_item(self, session, raw_name: str) -> Optional[MenuItem]:
        if not self.business_id:
            return None
        normalized = raw_name.strip().lower()
        stmt = (
            select(MenuItem)
            .where(
                MenuItem.business_id == self.business_id,
                func.lower(MenuItem.name) == normalized,
            )
            .limit(1)
        )
        return session.scalars(stmt).first()

    def _resolve_menu_item(self, session, item_payload: Dict[str, Any], fallback_name: str) -> Optional[MenuItem]:
        menu_item_id_value = item_payload.get("menu_item_id")
        if menu_item_id_value is not None:
            try:
                menu_item_id = int(menu_item_id_value)
            except (TypeError, ValueError):
                menu_item_id = None
            if menu_item_id:
                candidate = session.get(MenuItem, menu_item_id)
                if candidate and candidate.business_id == self.business_id:
                    return candidate
        return self._lookup_menu_item(session, fallback_name)

    def _safe_int(self, value: Any) -> Optional[int]:
        if value in (None, ""):
            return None
        try:
            parsed = int(value)
        except (TypeError, ValueError):
            return None
        if parsed < 0:
            return None
        return parsed

    def _clean_string(self, value: Any) -> Optional[str]:
        if value in (None, "", False):
            return None
        cleaned = str(value).strip()
        return cleaned or None

    def _normalize_delivery_address(self, value: Any) -> Optional[Dict[str, str]]:
        if isinstance(value, dict):
            normalized = {
                "line1": self._clean_string(value.get("line1") or value.get("street")),
                "line2": self._clean_string(value.get("line2") or value.get("unit")),
                "city": self._clean_string(value.get("city")),
                "instructions": self._clean_string(value.get("instructions")),
            }
            compact = {k: v for k, v in normalized.items() if v}
            return compact or None
        if isinstance(value, str):
            cleaned = self._clean_string(value)
            if cleaned:
                return {"line1": cleaned}
        return None

    def _build_order_metadata(self, order_type: str, args: Dict[str, Any]) -> Dict[str, Any]:
        metadata: Dict[str, Any] = {
            "source": "openai_realtime",
            "order_type": order_type,
        }
        delivery_address = self._normalize_delivery_address(args.get("delivery_address"))
        if delivery_address:
            metadata["delivery_address"] = delivery_address
        delivery_instructions = self._clean_string(args.get("delivery_instructions"))
        if delivery_instructions:
            metadata["delivery_instructions"] = delivery_instructions
        return metadata

    def _parse_scheduled_for(self, value: Any) -> Optional[datetime]:
        if value in (None, "", False):
            return None
        raw = str(value).strip()
        if not raw:
            return None
        normalized = raw[:-1] + "+00:00" if raw.endswith("Z") else raw
        try:
            parsed = datetime.fromisoformat(normalized)
        except ValueError:
            logger.warning(
                "Could not parse scheduled_for value",
                extra={"call_id": self.call_id, "value": value},
            )
            return None

        if parsed.tzinfo is not None:
            return parsed

        if self.business_timezone:
            try:
                tzinfo = ZoneInfo(self.business_timezone)
                return parsed.replace(tzinfo=tzinfo)
            except Exception:
                logger.warning(
                    "Invalid business timezone for scheduled_for",
                    extra={"call_id": self.call_id, "timezone": self.business_timezone},
                )

        # TODO: Persist the exact business timezone so we do not fall back to UTC.
        return parsed.replace(tzinfo=timezone.utc)

    def _calculate_totals(self, order: PhoneOrder) -> tuple[int, int]:
        subtotal = 0
        for item in getattr(order, "items", []) or []:
            if item.total_price_cents is not None:
                subtotal += item.total_price_cents
        tax_cents = 0  # TODO: integrate tax calculations per business locale.
        return subtotal, tax_cents

    def _twilio_payload_to_openai_audio(self, payload_b64: str) -> Tuple[Optional[bytes], bool]:
        """
        Convert Twilio mu-law 8k audio (base64) into PCM16 24k expected by OpenAI.
        Returns (pcm16_bytes, has_voice_activity).
        """
        try:
            ulaw_bytes = base64.b64decode(payload_b64)
        except (binascii.Error, ValueError):
            logger.warning("Failed to base64 decode Twilio payload", extra={"call_id": self.call_id})
            return None, False

        try:
            pcm16_8k = audioop.ulaw2lin(ulaw_bytes, PCM_SAMPLE_WIDTH)
            energy = audioop.rms(pcm16_8k, PCM_SAMPLE_WIDTH)
            pcm16_24k, self._resample_state_in = audioop.ratecv(
                pcm16_8k,
                PCM_SAMPLE_WIDTH,
                1,
                TWILIO_SAMPLE_RATE,
                OPENAI_SAMPLE_RATE,
                self._resample_state_in,
            )
        except audioop.error:
            logger.warning("Failed to convert Twilio audio payload", extra={"call_id": self.call_id})
            return None, False

        if not pcm16_24k:
            return None, False

        return pcm16_24k, energy > SILENCE_RMS_THRESHOLD

    def _openai_delta_to_twilio_payload(self, delta_b64: str, pcm16_24k: Optional[bytes] = None) -> Optional[str]:
        """
        Convert OpenAI PCM16 24k output audio back into mu-law 8k for Twilio.
        Optionally accept raw PCM bytes to avoid double-decoding.
        """
        if pcm16_24k is None:
            try:
                pcm16_24k = base64.b64decode(delta_b64)
            except (binascii.Error, ValueError):
                logger.warning("Failed to base64 decode OpenAI audio delta", extra={"call_id": self.call_id})
                return None

        try:
            pcm16_8k, self._resample_state_out = audioop.ratecv(
                pcm16_24k,
                PCM_SAMPLE_WIDTH,
                1,
                OPENAI_SAMPLE_RATE,
                TWILIO_SAMPLE_RATE,
                self._resample_state_out,
            )
            ulaw_bytes = audioop.lin2ulaw(pcm16_8k, PCM_SAMPLE_WIDTH)
        except audioop.error:
            logger.warning("Failed to convert OpenAI audio delta to Twilio format", extra={"call_id": self.call_id})
            return None

        if not ulaw_bytes:
            return None

        return base64.b64encode(ulaw_bytes).decode("ascii")

    async def _commit_and_request_response(
        self,
        openai_ws: WebSocketClientProtocol,
        force: bool = False,
    ) -> None:
        """
        Commit buffered audio and prompt the model for a response when we have speech.
        """
        if not self._has_received_user_speech:
            await self._clear_openai_audio_buffer(openai_ws, "no_user_speech_detected")
            logger.info(
                "Skipping commit: no user speech has been detected yet",
                extra={"call_id": self.call_id},
            )
            self._state = ConversationState.IDLE
            return

        if not self._user_audio_since_last_response:
            await self._clear_openai_audio_buffer(openai_ws, "no_new_user_speech_since_last_response")
            logger.info(
                "Skipping commit: no new user speech since last response",
                extra={"call_id": self.call_id},
            )
            self._state = ConversationState.IDLE
            return

        if self._model_response_in_flight:
            await self._clear_openai_audio_buffer(openai_ws, "response_in_flight")
            logger.info(
                "Skipping commit: model response already in-flight",
                extra={"call_id": self.call_id},
            )
            return

        if not self._input_audio_buffer:
            logger.debug(
                "Skipping commit due to empty input buffer",
                extra={"call_id": self.call_id},
            )
            self._state = ConversationState.IDLE
            return

        if not force and not self._had_voiced_audio:
            await self._clear_openai_audio_buffer(openai_ws, "skip_no_voiced_audio")
            logger.debug(
                "Skipping commit due to lack of voiced audio; cleared buffer",
                extra={"call_id": self.call_id},
            )
            self._state = ConversationState.IDLE
            return

        turn_id = str(uuid.uuid4())
        self._current_turn_id = turn_id
        logger.info(
            "Committing caller audio and requesting response",
            extra={"call_id": self.call_id, "turn_id": turn_id},
        )

        commit = {"type": "input_audio_buffer.commit"}
        await openai_ws.send(json.dumps(commit))
        self._had_voiced_audio = False
        self._user_audio_since_last_response = False
        self._last_voice_at = None
        self._input_audio_buffer.clear()
        self._model_response_in_flight = True
        instructions = self._response_prompt()

        response_create = {
            "type": "response.create",
            "response": {
                "modalities": ["text", "audio"],
                "instructions": instructions,
            },
        }
        await openai_ws.send(json.dumps(response_create))
        self._state = ConversationState.THINKING
        logger.debug(
            "Requested model response for caller turn",
            extra={"call_id": self.call_id, "turn_id": turn_id},
        )

