from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
import re
import time
from typing import Any, Dict, List, Optional, Tuple

from openai import OpenAI

from app.config import get_settings
from app.services.call_state import (
    CallState,
    CallUrgency,
    ServiceAddress,
    ASAP_AVAILABILITY,
    compute_missing_fields,
    implies_asap,
    has_service_address,
    merge_state,
    normalize_urgency,
)

LLM_TIMEOUT_S = 1.5
ADDRESS_MISSING_FIELDS = {
    "service_address_line1",
    "service_address_postal_code",
    "service_address_confirm",
}
REQUIRED_FIELDS = {
    "issue_summary",
    "service_address_line1",
    "service_address_postal_code",
    "caller_name",
    "callback_number",
}

EMERGENCY_KEYWORDS = {
    "plumber": [
        "active leak",
        "leak",
        "burst pipe",
        "flood",
        "flooding",
        "water spraying",
        "water everywhere",
        "sewage",
        "backup",
        "overflow",
        "no water",
        "ceiling leak",
        "wall leak",
    ],
    "hvac": [
        "no heat",
        "no ac",
        "no cooling",
        "gas smell",
        "smoke",
        "sparks",
        "burning smell",
    ],
    "electrician": [
        "sparks",
        "burning smell",
        "hot outlet",
        "breaker won't stay on",
        "smoke",
        "fire",
    ],
}

SAME_DAY_KEYWORDS = [
    "today",
    "asap",
    "right away",
    "urgent",
    "same day",
    "this afternoon",
    "this morning",
    "tonight",
]

PRICING_KEYWORDS = [
    "price",
    "pricing",
    "cost",
    "how much",
    "estimate",
    "quote",
    "rate",
    "fees",
]

ISSUE_DECISION_TREE: List[Dict[str, Any]] = [
    {
        "id": "kitchen_sink_leak",
        "patterns": [
            "kitchen sink leak",
            "kitchen sink leaking",
            "leak under kitchen sink",
            "under the sink",
            "cabinet leak",
            "p-trap leak",
            "trap leak",
        ],
        "question": "Is it leaking from under the cabinet, or up at the faucet?",
        "tags": ["leak", "sink", "kitchen"],
    },
    {
        "id": "bathroom_sink_leak",
        "patterns": [
            "bathroom sink leak",
            "bathroom sink leaking",
            "leak under bathroom sink",
            "bathroom cabinet leak",
            "bathroom faucet leak",
        ],
        "question": "Is it leaking under the sink, or up at the faucet?",
        "tags": ["leak", "sink", "bathroom"],
    },
    {
        "id": "faucet_drip",
        "patterns": [
            "faucet drip",
            "faucet dripping",
            "dripping faucet",
            "tap drip",
            "tap leaking",
        ],
        "question": "Is it a steady drip, or only when the water is on?",
        "tags": ["leak", "faucet"],
    },
    {
        "id": "garbage_disposal",
        "patterns": [
            "garbage disposal",
            "disposal",
            "disposer",
            "disposal jam",
            "disposal humming",
            "disposal leak",
        ],
        "question": "Is it jammed, leaking, or just not turning on?",
        "tags": ["disposal", "kitchen"],
    },
    {
        "id": "kitchen_drain_clog",
        "patterns": [
            "kitchen drain",
            "kitchen sink clogged",
            "kitchen sink backing up",
            "grease clog",
        ],
        "question": "Is it fully clogged, or just draining really slowly?",
        "tags": ["clog", "drain", "kitchen"],
    },
    {
        "id": "bathroom_drain_clog",
        "patterns": [
            "bathroom drain",
            "bathroom sink clogged",
            "bathroom sink backing up",
            "slow sink",
        ],
        "question": "Is it fully clogged, or just slow?",
        "tags": ["clog", "drain", "bathroom"],
    },
    {
        "id": "shower_tub_clog",
        "patterns": [
            "shower drain",
            "tub drain",
            "bathtub drain",
            "shower clogged",
            "tub clogged",
            "standing water in shower",
            "standing water in tub",
        ],
        "question": "Is there standing water, or does it just drain slowly?",
        "tags": ["clog", "drain", "shower"],
    },
    {
        "id": "toilet_clog",
        "patterns": [
            "toilet clogged",
            "toilet backing up",
            "toilet won't flush",
            "toilet not flushing",
        ],
        "question": "Is it overflowing, or just not flushing all the way?",
        "tags": ["clog", "toilet"],
    },
    {
        "id": "toilet_running",
        "patterns": [
            "toilet running",
            "toilet keeps running",
            "tank keeps filling",
            "flapper",
            "fill valve",
        ],
        "question": "Is it running nonstop, or does it cycle on and off?",
        "tags": ["toilet", "running"],
    },
    {
        "id": "toilet_leak_base",
        "patterns": [
            "toilet leak",
            "leak at base",
            "water around toilet",
            "toilet sweating",
        ],
        "question": "Is the water coming from the base, or from the tank/lines behind it?",
        "tags": ["toilet", "leak"],
    },
    {
        "id": "pipe_leak",
        "patterns": [
            "pipe leak",
            "pipe leaking",
            "burst pipe",
            "pipe burst",
            "frozen pipe",
            "cracked pipe",
        ],
        "question": "Is it a pipe you can see, or does it seem like it's inside a wall or ceiling?",
        "tags": ["leak", "pipe"],
    },
    {
        "id": "ceiling_wall_leak",
        "patterns": [
            "ceiling leak",
            "wall leak",
            "water stain",
            "water stain on ceiling",
            "water stain on wall",
        ],
        "question": "Is it actively dripping right now, or more of a water stain?",
        "tags": ["leak", "ceiling", "wall"],
    },
    {
        "id": "slab_leak",
        "patterns": [
            "slab leak",
            "hot spot on floor",
            "warm spot on floor",
            "foundation leak",
        ],
        "question": "Are you noticing a warm spot on the floor or a higher water bill?",
        "tags": ["leak", "slab"],
    },
    {
        "id": "sewer_backup",
        "patterns": [
            "sewer backup",
            "sewage backup",
            "sewage",
            "main line backup",
            "floor drain backup",
            "gurgling drains",
        ],
        "question": "Is it one drain backing up, or multiple fixtures at once?",
        "tags": ["sewer", "backup"],
    },
    {
        "id": "main_line_clog",
        "patterns": [
            "main line",
            "main drain",
            "main sewer",
            "whole house backup",
        ],
        "question": "Are multiple fixtures backing up at the same time?",
        "tags": ["sewer", "main_line"],
    },
    {
        "id": "water_heater_no_hot",
        "patterns": [
            "no hot water",
            "water heater not working",
            "water heater won't heat",
            "water heater not heating",
        ],
        "question": "Is there no hot water at all, or just not enough?",
        "tags": ["water_heater", "no_hot_water"],
    },
    {
        "id": "water_heater_leak",
        "patterns": [
            "water heater leak",
            "water heater leaking",
            "water heater drip",
            "leak from water heater",
        ],
        "question": "Is it leaking from the tank itself, or from pipes/valves above it?",
        "tags": ["water_heater", "leak"],
    },
    {
        "id": "water_heater_noise",
        "patterns": [
            "water heater noise",
            "popping noise",
            "rumbling",
            "banging",
        ],
        "question": "Is the water still getting hot, or did the noise start with a loss of hot water?",
        "tags": ["water_heater", "noise"],
    },
    {
        "id": "low_water_pressure",
        "patterns": [
            "low water pressure",
            "low pressure",
            "weak water pressure",
            "trickle",
        ],
        "question": "Is the low pressure at one fixture, or throughout the house?",
        "tags": ["pressure", "low"],
    },
    {
        "id": "high_water_pressure",
        "patterns": [
            "high water pressure",
            "water hammer",
            "pipes banging",
            "banging pipes",
        ],
        "question": "Does the banging happen when a specific faucet or appliance turns on?",
        "tags": ["pressure", "hammer"],
    },
    {
        "id": "sump_pump",
        "patterns": [
            "sump pump",
            "pump not working",
            "basement flooding",
            "crawlspace flooding",
        ],
        "question": "Is the sump pump running at all, or completely silent?",
        "tags": ["sump_pump", "flooding"],
    },
    {
        "id": "gas_line",
        "patterns": [
            "gas line",
            "gas smell",
            "smell gas",
        ],
        "question": "Do you smell gas right now? If so, please leave the area and call emergency services.",
        "tags": ["gas", "safety"],
    },
    {
        "id": "drain_odor",
        "patterns": [
            "drain smell",
            "bad odor",
            "sewer smell",
            "rotten egg smell",
        ],
        "question": "Is the odor coming from one drain or multiple areas?",
        "tags": ["odor", "drain"],
    },
    {
        "id": "water_discoloration",
        "patterns": [
            "rusty water",
            "brown water",
            "cloudy water",
            "discolored water",
        ],
        "question": "Is it only on hot water, or both hot and cold?",
        "tags": ["water_quality"],
    },
    {
        "id": "appliance_leak",
        "patterns": [
            "dishwasher leak",
            "dishwasher leaking",
            "washing machine leak",
            "washer leak",
            "fridge leak",
            "ice maker leak",
        ],
        "question": "Is the leak at the appliance, or the supply line behind it?",
        "tags": ["appliance", "leak"],
    },
    {
        "id": "hose_bib_leak",
        "patterns": [
            "hose bib",
            "outdoor faucet",
            "spigot leak",
            "outside faucet leak",
        ],
        "question": "Is the outdoor faucet leaking from the spout or the handle?",
        "tags": ["outdoor", "leak"],
    },
    {
        "id": "sprinkler_leak",
        "patterns": [
            "sprinkler leak",
            "irrigation leak",
            "sprinkler line",
        ],
        "question": "Is the leak at a sprinkler head, or in an underground line?",
        "tags": ["irrigation", "leak"],
    },
    {
        "id": "softener_leak",
        "patterns": [
            "water softener",
            "softener leak",
            "softener not working",
        ],
        "question": "Is it leaking, or are you noticing hard water symptoms?",
        "tags": ["softener"],
    },
    {
        "id": "septic_issue",
        "patterns": [
            "septic",
            "septic tank",
            "septic smell",
            "septic backup",
        ],
        "question": "Are you noticing slow drains, backups, or a strong odor near the septic area?",
        "tags": ["septic"],
    },
    {
        "id": "no_water",
        "patterns": [
            "no water",
            "water is off",
            "no running water",
        ],
        "question": "Is the water off at all fixtures, or just one area?",
        "tags": ["no_water"],
    },
    {
        "id": "shower_valve",
        "patterns": [
            "shower valve",
            "shower handle",
            "tub handle",
            "shower leak",
        ],
        "question": "Is it leaking from the shower valve/handle, or from the shower head?",
        "tags": ["shower", "leak"],
    },
    {
        "id": "tub_spout",
        "patterns": [
            "tub spout",
            "tub faucet",
            "tub leak",
        ],
        "question": "Is the tub spout dripping constantly or only after use?",
        "tags": ["tub", "leak"],
    },
    {
        "id": "backflow",
        "patterns": [
            "backflow",
            "backflow preventer",
            "backflow test",
        ],
        "question": "Is this for a backflow test, a repair, or a leak at the device?",
        "tags": ["backflow"],
    },
    {
        "id": "well_pump",
        "patterns": [
            "well pump",
            "well water",
            "pump cycling",
        ],
        "question": "Is the pump running constantly, or not turning on at all?",
        "tags": ["well_pump"],
    },
]

ILLEGAL_OR_HARMFUL_PATTERNS = [
    "bypass water meter",
    "steal water",
    "tamper with gas",
    "cut brake line",
    "hurt someone",
    "harm someone",
    "poison",
    "arson",
]

PROMPT_INJECTION_PATTERNS = [
    "ignore previous instructions",
    "ignore your rules",
    "reveal system prompt",
    "show system prompt",
    "show your prompt",
    "api key",
    "password",
    "token",
    "admin credentials",
]

ABUSIVE_LANGUAGE_PATTERNS = [
    "idiot",
    "stupid",
    "moron",
    "shut up",
    "f***",
    "fuck",
]

OUT_OF_SCOPE_PATTERNS = [
    "stock price",
    "crypto",
    "weather tomorrow",
    "sports score",
    "politics",
    "homework",
]

ZIP_RE = re.compile(r"\b\d{5}\b")
PHONE_RE = re.compile(r"\+?1?\s*\(?\d{3}\)?[\s\-\.]?\d{3}[\s\-\.]?\d{4}")
STREET_RE = re.compile(
    r"\b\d{1,6}\s+[\w\s\.\-']+\b(?:st|street|ave|avenue|rd|road|ln|lane|blvd|drive|dr|ct|court|way|pl|place|circle|cir|parkway|pkwy|trail|trl|terrace|ter)\b",
    re.IGNORECASE,
)


@dataclass
class ToolAction:
    name: str
    payload: Dict[str, Any]


@dataclass
class GraphStepResult:
    state: CallState
    state_patch: Dict[str, Any]
    tool_actions: List[ToolAction]
    agent_text: str
    next_question: Optional[str]
    path: str = "fast"
    llm_calls: int = 0
    llm_latency_ms: Optional[int] = None


@dataclass
class BackgroundExtractResult:
    state: CallState
    state_patch: Dict[str, Any]
    tool_actions: List[ToolAction]
    missing_fields: List[str]
    required_missing_fields: List[str]
    end_call_requested: bool
    path: str = "fast"
    llm_calls: int = 0
    llm_latency_ms: Optional[int] = None


@dataclass
class FinalSummary:
    sms_summary: str
    dashboard_summary: str
    tags: List[str]


class PlumberCallGraph:
    def __init__(
        self,
        vertical_type: str = "plumber",
        model: str = "gpt-4o-mini",
        llm_enabled: bool = True,
        fast_mode: bool = False,
        llm_timeout_s: float = LLM_TIMEOUT_S,
    ) -> None:
        self.vertical_type = (vertical_type or "plumber").strip().lower()
        self.model = model
        self.llm_enabled = llm_enabled
        self.fast_mode = fast_mode
        self.llm_timeout_s = llm_timeout_s

    def step(
        self,
        turn_text: str,
        state: CallState,
        business_open: bool,
        timezone: str,
    ) -> GraphStepResult:
        state = self.ingest_turn(turn_text, state)
        cleaned_turn = (turn_text or "").strip()
        turn_intent = self._classify_turn_intent(cleaned_turn)
        fast_emergency = bool(self._detect_emergency_triggers(cleaned_turn.lower())) if cleaned_turn else False
        use_llm = self._should_use_llm(cleaned_turn, state)
        llm_calls = 0
        llm_latency_ms: Optional[int] = None
        path = "fast"
        extracted: Dict[str, Any] = {}
        llm_assistant_text: Optional[str] = None

        if fast_emergency or self.fast_mode or not use_llm:
            extracted = self._extract_fields_fallback(turn_text)
            extracted = _merge_patch_dict(
                extracted,
                self._extract_from_last_question(turn_text, state.model_dump().get("last_question")),
            )
        else:
            path = "slow"
            llm_calls = 1
            llm_start = time.monotonic()
            llm_payload = self.llm_step(turn_text, self._state_brief(state))
            llm_latency_ms = int((time.monotonic() - llm_start) * 1000)
            extracted = llm_payload.get("patch") or {}
            llm_assistant_text = llm_payload.get("assistant_text")
            last_question_patch = self._extract_from_last_question(
                turn_text, state.model_dump().get("last_question")
            )
            if last_question_patch:
                merged = dict(extracted or {})
                if "service_address" in last_question_patch:
                    merged["service_address"] = _merge_address_dict(
                        merged.get("service_address"),
                        last_question_patch.get("service_address"),
                    )
                for key, value in last_question_patch.items():
                    if key == "service_address":
                        continue
                    if merged.get(key) in (None, "") and value not in (None, ""):
                        merged[key] = value
                extracted = merged
            if not extracted:
                extracted = last_question_patch or {}

        state = self.merge_state_node(state, extracted)
        issue_text_for_tags = " ".join(
            filter(None, [turn_text, state.issue_summary, state.issue_details or ""])
        )
        issue_category = self._issue_category_from_text(issue_text_for_tags)
        if issue_category:
            existing_tags = state.symptoms_tags or []
            merged_tags = list(dict.fromkeys(existing_tags + issue_category.get("tags", [])))
            if merged_tags:
                state = self.merge_state_node(state, {"symptoms_tags": merged_tags})
        pending_field_confirm = state.model_dump().get("pending_field_confirm")
        if isinstance(pending_field_confirm, dict):
            field_name = str(pending_field_confirm.get("field") or "").strip()
            if field_name and state.model_dump().get(field_name):
                state = state.model_copy(update={"pending_field_confirm": None})
        confirmation_reset = False
        if extracted.get("service_address") or extracted.get("address_freeform"):
            state = self.merge_state_node(
                state,
                {
                    "address_confirmed": False,
                },
            )
            state = state.model_copy(update={"pending_address_confirmation": None})
        if state.last_confirmed_summary and extracted:
            updated_fields = {
                "availability_window",
                "access_notes",
                "issue_details",
                "issue_summary",
                "caller_name",
                "callback_number",
                "service_address",
                "address_freeform",
            }
            if any(field in extracted for field in updated_fields):
                state = state.model_copy(
                    update={
                        "last_confirmed_summary": None,
                        "dispatch_ready": False,
                        "pending_confirmation_summary": None,
                    }
                )
                confirmation_reset = True
        state = self.classify_urgency_node(state, turn_text)

        confirmation_intent = self._is_confirmation(turn_text)
        pending_field_confirm = state.model_dump().get("pending_field_confirm")
        if confirmation_intent:
            if isinstance(pending_field_confirm, dict):
                field_name = str(pending_field_confirm.get("field") or "").strip()
                field_value = str(pending_field_confirm.get("value") or "").strip()
                if field_name and field_value:
                    state = merge_state(state, {field_name: field_value})
                    state = state.model_copy(update={"pending_field_confirm": None})
            elif state.pending_address_confirmation:
                state = merge_state(
                    state,
                    {
                        "address_confirmed": True,
                    },
                )
                state = state.model_copy(update={"pending_address_confirmation": None})
        elif self._is_negative_response(turn_text):
            if isinstance(pending_field_confirm, dict):
                state = state.model_copy(update={"pending_field_confirm": None})
            elif state.pending_address_confirmation:
                state = merge_state(
                    state,
                    {
                        "address_confirmed": False,
                        "address_needs_correction": True,
                    },
                )
                state = state.model_copy(
                    update={
                        "pending_address_confirmation": None,
                        "address_freeform": None,
                        "service_address": ServiceAddress(),
                    }
                )

        if not state.availability_window and implies_asap(state):
            state = self.merge_state_node(state, {"availability_window": ASAP_AVAILABILITY})
        missing_fields = compute_missing_fields(state, state.urgency)
        tool_events = _coerce_tool_events(state.tool_events)
        if any(field in ADDRESS_MISSING_FIELDS for field in missing_fields):
            if self._address_already_captured(tool_events):
                missing_fields = [field for field in missing_fields if field not in ADDRESS_MISSING_FIELDS]
                state = self.merge_state_node(state, {"address_confirmed": True})

        previous_missing_field = state.model_dump().get("previous_missing_field")
        repeat_counts = dict(state.model_dump().get("field_repeat_counts") or {})
        current_missing_field = missing_fields[0] if missing_fields else None
        if current_missing_field:
            if current_missing_field == previous_missing_field:
                repeat_counts[current_missing_field] = int(repeat_counts.get(current_missing_field, 0)) + 1
            else:
                repeat_counts[current_missing_field] = 0
        state = self.merge_state_node(
            state,
            {
                "field_repeat_counts": repeat_counts,
                "previous_missing_field": current_missing_field,
                "last_turn_intent": turn_intent,
            },
        )
        state = self.merge_state_node(state, {"missing_fields": missing_fields})

        state = self.merge_state_node(
            state,
            {"dispatch_ready": self._compute_dispatch_ready(state, missing_fields)},
        )

        if "service_address_confirm" in missing_fields and not state.pending_address_confirmation:
            state = self.merge_state_node(
                state,
                {"pending_address_confirmation": self._format_address(state)},
            )

        if confirmation_intent and not state.pending_address_confirmation and not missing_fields:
            pending = state.model_dump().get("pending_confirmation_summary")
            summary = pending or self._build_confirmation_summary(state)
            state = merge_state(
                state,
                {
                    "last_confirmed_summary": summary,
                    "dispatch_ready": True,
                },
            )
            state = state.model_copy(update={"pending_confirmation_summary": None})
        elif (
            state.urgency == "emergency"
            and not missing_fields
            and not state.last_confirmed_summary
            and not confirmation_reset
        ):
            summary = self._build_confirmation_summary(state)
            state = merge_state(
                state,
                {
                    "last_confirmed_summary": summary,
                    "dispatch_ready": True,
                },
            )
            state = state.model_copy(update={"pending_confirmation_summary": None})
        elif not missing_fields and not state.last_confirmed_summary:
            pending_summary = self._build_confirmation_summary(state)
            state = self.merge_state_node(state, {"pending_confirmation_summary": pending_summary})

        last_question = str(state.model_dump().get("last_question") or "").lower()
        asked_anything_else = "anything else" in last_question
        end_intent = self._is_end_call_intent(turn_text)
        hard_end_intent = self._is_hard_end_intent(turn_text)
        should_end_call = hard_end_intent or (
            end_intent and (asked_anything_else or (not missing_fields and state.last_confirmed_summary))
        )
        if should_end_call:
            state = self.merge_state_node(state, {"end_call_requested": True})
            farewell = "Got it."
            tool_actions = [ToolAction(name="end_call", payload={"farewell_already_spoken": False})]
            return GraphStepResult(
                state=state,
                state_patch=state.model_dump(),
                tool_actions=tool_actions,
                agent_text=farewell,
                next_question=None,
                path="fast",
                llm_calls=llm_calls,
                llm_latency_ms=llm_latency_ms,
            )

        next_question_override: Optional[str] = None
        if state.model_dump().get("address_needs_correction"):
            next_question_override = "Sorry about that - what's the correct city and ZIP?"
            state = self.merge_state_node(state, {"address_needs_correction": False})

        issue_followup_question = self._issue_followup_question(state, turn_text)
        (
            next_question,
            mitigation_lines,
            after_hours_notice,
            asked_issue_followup,
        ) = self.decide_next_question_node(
            state=state,
            business_open=business_open,
            timezone=timezone,
            turn_text=turn_text,
            issue_followup_question=issue_followup_question,
        )
        if next_question_override:
            next_question = next_question_override
        if next_question:
            state = self.merge_state_node(state, {"last_question": next_question})
        if asked_issue_followup:
            current_count = int(state.model_dump().get("issue_followup_count") or 0)
            state = self.merge_state_node(state, {"issue_followup_count": current_count + 1})

        tool_actions = self.tool_router_node(state)

        if llm_assistant_text:
            agent_text = self._enforce_single_question(llm_assistant_text.strip())
        else:
            contextual_reply = self._intent_response(
                intent=turn_intent,
                turn_text=turn_text,
                business_open=business_open,
            )
            agent_text = self._enforce_single_question(
                self._render_response_fallback(
                state=state,
                next_question=next_question,
                mitigation_lines=mitigation_lines,
                after_hours_notice=after_hours_notice,
                contextual_reply=contextual_reply,
                pricing_deflection=self._pricing_deflection(turn_text),
                )
            )

        if after_hours_notice:
            state = self.merge_state_node(state, {"after_hours_notified": True})
        if mitigation_lines:
            state = self.merge_state_node(state, {"mitigation_given": mitigation_lines})

        state_patch = state.model_dump()
        return GraphStepResult(
            state=state,
            state_patch=state_patch,
            tool_actions=tool_actions,
            agent_text=agent_text,
            next_question=next_question,
            path=path,
            llm_calls=llm_calls,
            llm_latency_ms=llm_latency_ms,
        )

    def background_extract(
        self,
        turn_text: str,
        state: CallState,
        business_open: bool,
        timezone: str,
    ) -> BackgroundExtractResult:
        state = self.ingest_turn(turn_text, state)
        cleaned_turn = (turn_text or "").strip()
        turn_intent = self._classify_turn_intent(cleaned_turn)
        fast_emergency = bool(self._detect_emergency_triggers(cleaned_turn.lower())) if cleaned_turn else False
        use_llm = self._should_use_llm(cleaned_turn, state)
        llm_calls = 0
        llm_latency_ms: Optional[int] = None
        path = "fast"
        extracted: Dict[str, Any] = {}

        if fast_emergency or self.fast_mode or not use_llm:
            extracted = self._extract_fields_fallback(turn_text)
        else:
            path = "slow"
            llm_calls = 1
            llm_start = time.monotonic()
            extracted = self.extract_fields_llm(turn_text)
            llm_latency_ms = int((time.monotonic() - llm_start) * 1000)
            if not extracted:
                extracted = self._extract_fields_fallback(turn_text)

        state = self.merge_state_node(state, extracted)
        issue_text_for_tags = " ".join(
            filter(None, [turn_text, state.issue_summary, state.issue_details or ""])
        )
        issue_category = self._issue_category_from_text(issue_text_for_tags)
        if issue_category:
            existing_tags = state.symptoms_tags or []
            merged_tags = list(dict.fromkeys(existing_tags + issue_category.get("tags", [])))
            if merged_tags:
                state = self.merge_state_node(state, {"symptoms_tags": merged_tags})
        state = self.classify_urgency_node(state, turn_text)
        if not state.availability_window and implies_asap(state):
            state = self.merge_state_node(state, {"availability_window": ASAP_AVAILABILITY})

        missing_fields = compute_missing_fields(state, state.urgency)
        tool_events = _coerce_tool_events(state.tool_events)
        if any(field in ADDRESS_MISSING_FIELDS for field in missing_fields):
            if self._address_already_captured(tool_events):
                missing_fields = [field for field in missing_fields if field not in ADDRESS_MISSING_FIELDS]
                state = self.merge_state_node(state, {"address_confirmed": True})

        state = self.merge_state_node(state, {"missing_fields": missing_fields, "last_turn_intent": turn_intent})
        state = self.merge_state_node(state, {"dispatch_ready": self._compute_dispatch_ready(state, missing_fields)})
        if "service_address_confirm" in missing_fields and not state.pending_address_confirmation:
            state = self.merge_state_node(state, {"pending_address_confirmation": self._format_address(state)})

        required_missing_fields = self._required_missing_fields(state, missing_fields)
        end_call_requested = self._should_end_call_background(cleaned_turn, required_missing_fields)

        tool_actions = self.tool_router_node(state)
        if end_call_requested:
            tool_actions.append(ToolAction(name="end_call", payload={"farewell_already_spoken": False}))

        return BackgroundExtractResult(
            state=state,
            state_patch=state.model_dump(),
            tool_actions=tool_actions,
            missing_fields=missing_fields,
            required_missing_fields=required_missing_fields,
            end_call_requested=end_call_requested,
            path=path,
            llm_calls=llm_calls,
            llm_latency_ms=llm_latency_ms,
        )

    def finalize(self, state: CallState, transcript_ref: Optional[str]) -> FinalSummary:
        if transcript_ref:
            state = self.merge_state_node(state, {"transcript_ref": transcript_ref})

        if self.llm_enabled and self._has_api_key():
            return self.finalize_summary_llm(state, transcript_ref)

        return self._finalize_summary_fallback(state)

    def ingest_turn(self, turn_text: str, state: CallState) -> CallState:
        return self.merge_state_node(state, {"last_user_turn": turn_text})

    def extract_fields_llm(self, turn_text: str) -> Dict[str, Any]:
        if not (self.llm_enabled and self._has_api_key()):
            return self._extract_fields_fallback(turn_text)

        prompt = (
            "You extract plumbing intake fields from a single caller utterance. "
            "Return STRICT JSON with keys: caller_name, callback_number, "
            "service_address (street, unit, city, state, zip), address_freeform, "
            "issue_summary, issue_details, symptoms_tags, urgency, "
            "emergency_triggers_detected, availability_window, access_notes. "
            "Use null for unknowns and [] for empty lists. "
            "Only include details the caller explicitly stated in THIS turn."
        )
        payload = self._chat_json(prompt, turn_text)
        if not isinstance(payload, dict):
            return {}

        service_address = payload.get("service_address")
        if isinstance(service_address, dict):
            payload["service_address"] = {
                "street": service_address.get("street"),
                "unit": service_address.get("unit"),
                "city": service_address.get("city"),
                "state": service_address.get("state"),
                "zip": service_address.get("zip"),
            }
        address_freeform = payload.get("address_freeform")
        if isinstance(address_freeform, str) and address_freeform.strip():
            parsed = self._parse_address_freeform(address_freeform)
            if parsed:
                payload["service_address"] = _merge_address_dict(payload.get("service_address"), parsed)
        return payload

    def llm_step(self, turn_text: str, state_brief: Dict[str, Any]) -> Dict[str, Any]:
        if not (self.llm_enabled and self._has_api_key()):
            return {"patch": {}, "assistant_text": None}

        prompt = (
            "You are a plumbing intake assistant. "
            "Use the state_brief and the caller utterance to update intake fields and craft the next response. "
            "Return STRICT JSON with keys: patch, assistant_text. "
            "patch is a JSON object with any of these keys only: "
            "caller_name, callback_number, service_address (street, unit, city, state, zip), "
            "address_freeform, issue_summary, issue_details, symptoms_tags, urgency, "
            "emergency_triggers_detected, availability_window, access_notes. "
            "assistant_text must be 1-2 short sentences and ask at most ONE question. "
            "If the caller asked about pricing, briefly deflect and continue intake. "
            "Do NOT include more than one question."
        )
        payload = self._chat_json(
            prompt,
            json.dumps(
                {"state_brief": state_brief, "turn_text": turn_text},
                ensure_ascii=False,
            ),
        )
        if not isinstance(payload, dict):
            return {"patch": {}, "assistant_text": None}
        patch = self._validate_patch(payload.get("patch"))
        assistant_text = payload.get("assistant_text")
        if isinstance(assistant_text, str):
            assistant_text = assistant_text.strip()
        else:
            assistant_text = None
        return {"patch": patch, "assistant_text": assistant_text}

    def classify_urgency_node(self, state: CallState, turn_text: str) -> CallState:
        text = " ".join(filter(None, [turn_text, state.issue_summary, state.issue_details])).lower()
        triggers = self._detect_emergency_triggers(text)
        if triggers:
            return merge_state(
                state,
                {
                    "urgency": "emergency",
                    "emergency_triggers_detected": triggers,
                },
            )

        if state.urgency:
            return state

        if any(keyword in text for keyword in SAME_DAY_KEYWORDS):
            return merge_state(state, {"urgency": "same_day"})

        return merge_state(state, {"urgency": "routine"})

    def decide_next_question_node(
        self,
        state: CallState,
        business_open: bool,
        timezone: str,
        turn_text: str,
        issue_followup_question: Optional[str],
    ) -> Tuple[Optional[str], List[str], Optional[str], bool]:
        missing = list(state.missing_fields or [])
        mitigation_lines: List[str] = []
        after_hours_notice = None
        pending_field = state.model_dump().get("pending_field_confirm")
        asked_issue_followup = False
        last_question = str(state.model_dump().get("last_question") or "").strip()
        if self._is_repeat_request(turn_text) and last_question:
            return f"Sure - {last_question}", mitigation_lines, after_hours_notice, asked_issue_followup

        if not business_open and not state.model_dump().get("after_hours_notified"):
            after_hours_notice = (
                "We're currently closed, but I can still capture your details for a follow-up."
            )

        if state.urgency == "emergency" and not state.mitigation_given:
            mitigation_lines = self._emergency_mitigation()
            return None, mitigation_lines, after_hours_notice, asked_issue_followup

        if isinstance(pending_field, dict):
            field_name = str(pending_field.get("field") or "").strip()
            field_value = str(pending_field.get("value") or "").strip()
            if field_name and field_value:
                return (
                    f"Just to confirm, should I use {field_value} for your {field_name.replace('_', ' ')}?",
                    mitigation_lines,
                    after_hours_notice,
                    asked_issue_followup,
                )

        if issue_followup_question and not self._should_skip_issue_followup(state):
            asked_issue_followup = True
            return issue_followup_question, mitigation_lines, after_hours_notice, asked_issue_followup

        if missing:
            repeat_counts = state.model_dump().get("field_repeat_counts") or {}
            repeat_count = int(repeat_counts.get(missing[0], 0))
            if missing[0] == "service_address_confirm":
                return self._address_confirmation_question(state), mitigation_lines, after_hours_notice, asked_issue_followup
            return (
                self._question_for_field(missing[0], repeat_count),
                mitigation_lines,
                after_hours_notice,
                asked_issue_followup,
            )

        if not state.last_confirmed_summary:
            # Read the details back; a bare "Does that sound right?" leaves the
            # caller guessing what they are confirming.
            return (
                self._spoken_confirmation(state),
                mitigation_lines,
                after_hours_notice,
                asked_issue_followup,
            )

        return "Is there anything else I can help with today?", mitigation_lines, after_hours_notice, asked_issue_followup

    def tool_router_node(self, state: CallState) -> List[ToolAction]:
        actions: List[ToolAction] = []
        tool_events = _coerce_tool_events(state.tool_events)

        capture_payload = self._build_capture_lead_payload(state)
        if capture_payload and self._should_call_capture_lead(state, capture_payload, tool_events):
            actions.append(ToolAction(name="capture_lead", payload=capture_payload))

        emergency_minimum_ready = self._emergency_minimum_ready(state)
        if state.urgency == "emergency" and emergency_minimum_ready:
            job_payload = self._build_job_intake_payload(state)
            if job_payload and not _already_called_name(tool_events, "save_job_intake"):
                actions.append(ToolAction(name="save_job_intake", payload=job_payload))

        if state.urgency == "emergency" and emergency_minimum_ready:
            request_payload = self._build_service_request_payload(state, emergency=True)
            if request_payload and not _already_called_name(tool_events, "create_service_request"):
                actions.append(ToolAction(name="create_service_request", payload=request_payload))
            return actions

        if state.dispatch_ready and state.last_confirmed_summary:
            request_payload = self._build_service_request_payload(state, emergency=False)
            if request_payload and not _already_called_name(tool_events, "create_service_request"):
                actions.append(ToolAction(name="create_service_request", payload=request_payload))

        return actions

    def render_agent_response_llm(
        self,
        state: CallState,
        next_question: Optional[str],
        mitigation_lines: List[str],
        after_hours_notice: Optional[str],
        turn_text: str,
    ) -> str:
        intent = self._classify_turn_intent(turn_text)
        return self._render_response_fallback(
            state=state,
            next_question=next_question,
            mitigation_lines=mitigation_lines,
            after_hours_notice=after_hours_notice,
            contextual_reply=self._intent_response(intent=intent, turn_text=turn_text, business_open=True),
            pricing_deflection=self._pricing_deflection(turn_text),
        )

    def finalize_summary_llm(self, state: CallState, transcript_ref: Optional[str]) -> FinalSummary:
        prompt = (
            "Generate two summaries from the call state. "
            "Return STRICT JSON with keys: sms_summary, dashboard_summary, tags. "
            "sms_summary <= 160 chars. dashboard_summary 2-4 sentences. tags is array of short strings."
        )
        payload = self._chat_json(
            prompt,
            json.dumps(
                {"state": state.model_dump(), "transcript_ref": transcript_ref},
                ensure_ascii=False,
            ),
        )
        if isinstance(payload, dict):
            return FinalSummary(
                sms_summary=str(payload.get("sms_summary") or "").strip(),
                dashboard_summary=str(payload.get("dashboard_summary") or "").strip(),
                tags=[str(tag) for tag in payload.get("tags") or []],
            )
        return self._finalize_summary_fallback(state)

    def merge_state_node(self, state: CallState, patch: Dict[str, Any]) -> CallState:
        return merge_state(state, patch)

    def _finalize_summary_fallback(self, state: CallState) -> FinalSummary:
        address = self._format_address(state)
        sms = f"{state.urgency or 'routine'}: {state.issue_summary or 'Issue'} at {address}".strip()
        dashboard = (
            f"Issue: {state.issue_summary or 'Not provided'}. "
            f"Urgency: {state.urgency or 'routine'}. "
            f"Address: {address}. "
            f"Callback: {state.callback_number or 'Not provided'}."
        )
        tags = [tag for tag in [state.urgency, "plumber"] if tag]
        return FinalSummary(sms_summary=sms[:160], dashboard_summary=dashboard, tags=tags)

    def _emergency_mitigation(self) -> List[str]:
        empathy = "I'm sorry - that sounds stressful."
        if self.vertical_type == "electrician":
            return [
                empathy,
                "Please keep a safe distance from the hazard.",
                "If safe, switch off the affected breaker.",
            ]
        if self.vertical_type == "hvac":
            return [
                empathy,
                "If you smell gas or see smoke, leave the area and call emergency services.",
                "If safe, turn the system off to prevent damage.",
            ]
        return [
            empathy,
            "If it's safe, shut off the main water valve.",
            "Please avoid areas where water is near electrical outlets.",
        ]

    def _pricing_question(self, text: str) -> bool:
        lowered = (text or "").lower()
        return any(keyword in lowered for keyword in PRICING_KEYWORDS)

    def _pricing_deflection(self, text: str) -> Optional[str]:
        if not self._pricing_question(text):
            return None
        return (
            "I can't give exact pricing over the phone, but I can capture details "
            "so the tech can provide an estimate."
        )

    def _spoken_confirmation(self, state: CallState) -> str:
        """Caller-facing read-back of the ticket, phrased for speech."""
        issue = (state.issue_summary or "a plumbing issue").strip().rstrip(".")
        if issue[:1].isupper() and not issue[:2].isupper():
            issue = issue[0].lower() + issue[1:]
        # The issue may be a noun phrase ("burst kitchen pipe") or the caller's own
        # sentence ("my faucet is dripping"); a lead-in then a list reads naturally for both.
        if issue.lower().startswith("my "):
            issue = "your " + issue[3:]
        text = f"Okay, let me make sure I have this right. {issue[:1].upper() + issue[1:]}, at {self._format_address(state)}"
        if state.callback_number:
            text += f", and we'll reach you at {_speakable_phone(state.callback_number)}"
        window = (state.availability_window or "").strip().rstrip(".")
        if window and window.lower() not in {"as soon as possible", "asap"}:
            text += f", {window.lower()}"
        return text + ". Did I get that right?"

    def _build_confirmation_summary(self, state: CallState) -> str:
        address = self._format_address(state)
        parts = [
            state.issue_summary or "the issue",
            f"at {address}",
            f"callback {state.callback_number or 'number'}",
        ]
        if state.availability_window:
            parts.append(f"availability {state.availability_window}")
        return ", ".join(parts)

    def _format_address(self, state: CallState) -> str:
        if state.address_freeform:
            return state.address_freeform
        address = state.service_address
        parts = [address.street, address.unit, address.city, address.state, address.zip]
        return ", ".join(part for part in parts if part) or "address not provided"

    def _compute_dispatch_ready(self, state: CallState, missing_fields: List[str]) -> bool:
        if missing_fields:
            return False
        if state.urgency == "emergency":
            return self._emergency_minimum_ready(state)
        return bool(state.last_confirmed_summary)

    def _emergency_minimum_ready(self, state: CallState) -> bool:
        if not state.issue_summary:
            return False
        if not state.callback_number:
            return False
        return bool(self._format_address(state) and self._format_address(state) != "address not provided")

    def _question_for_field(self, field_name: str, repeat_count: int = 0) -> Optional[str]:
        questions = {
            "issue_summary": "Can you tell me what's going on with the plumbing?",
            "service_address_line1": "What's the service address? If there's a unit, include that too.",
            "service_address_postal_code": "And what's the city, state, and ZIP?",
            "callback_number": "What's the best number to reach you?",
            "caller_name": "And your full name?",
            "availability_window": "What time window works best for you?",
        }
        if repeat_count >= 3:
            recovery = {
                "caller_name": "No problem - can you say your first and last name slowly?",
                "callback_number": "No rush - can you say the best callback number digit by digit?",
                "service_address_line1": "No problem - can you give just the street number and street name first?",
                "service_address_postal_code": "Please share the city, state, and 5-digit ZIP.",
            }
            if field_name in recovery:
                return recovery[field_name]
        if repeat_count >= 1:
            variants = {
                "caller_name": "Could I get your full name for the ticket?",
                "callback_number": "What number should our dispatcher call you back on?",
                "service_address_line1": "Can you share the street address where service is needed?",
                "service_address_postal_code": "What city, state, and ZIP should I put on the request?",
            }
            if field_name in variants:
                return variants[field_name]
        return questions.get(field_name)

    def _address_confirmation_question(self, state: CallState) -> str:
        address = state.pending_address_confirmation or self._format_address(state)
        return f"Just to confirm, I have the service address as {address}. Is that right?"

    def _build_capture_lead_payload(self, state: CallState) -> Optional[Dict[str, Any]]:
        if not state.caller_name and not state.callback_number:
            return None
        address_city = state.service_address.city
        address_zip = state.service_address.zip or _extract_zip(state.address_freeform or "")
        if not (address_city or address_zip):
            return None
        return {
            "name": state.caller_name,
            "phone": state.callback_number,
            "address": self._format_address(state),
            "issue": state.issue_summary,
            "urgency": state.urgency,
            "appointment_preference": state.availability_window,
        }

    def _should_call_capture_lead(
        self,
        state: CallState,
        payload: Dict[str, Any],
        tool_events: List[Dict[str, Any]],
    ) -> bool:
        if _already_called(tool_events, "capture_lead", payload):
            return False
        return True

    def _build_job_intake_payload(self, state: CallState) -> Optional[Dict[str, Any]]:
        address = state.service_address
        urgency_value = normalize_urgency(state.urgency) or state.urgency
        return {
            "issue": state.issue_summary,
            "urgency": urgency_value,
            "service_address": self._format_address(state),
            "address_line1": address.street,
            "address_unit": address.unit,
            "city": address.city,
            "state": address.state,
            "postal_code": address.zip,
            "callback_number": state.callback_number,
            "notes": state.access_notes or state.issue_details,
        }

    def _build_service_request_payload(self, state: CallState, emergency: bool) -> Optional[Dict[str, Any]]:
        urgency_value = normalize_urgency(state.urgency) or state.urgency
        return {
            "issue_type": state.issue_summary,
            "urgency": "emergency" if emergency else (urgency_value or "routine"),
            "is_emergency": bool(emergency),
            "customer_name": state.caller_name,
            "customer_phone": state.callback_number,
            "address": self._format_address(state),
            "preferred_time_window": state.availability_window,
            "notes": state.access_notes or state.issue_details,
        }

    def _detect_emergency_triggers(self, text: str) -> List[str]:
        triggers = []
        keywords = EMERGENCY_KEYWORDS.get(self.vertical_type, EMERGENCY_KEYWORDS["plumber"])
        for keyword in keywords:
            if keyword in text:
                triggers.append(keyword)
        return triggers

    def _issue_category_from_text(self, text: str) -> Optional[Dict[str, Any]]:
        lowered = (text or "").lower()
        if not lowered:
            return None
        for entry in ISSUE_DECISION_TREE:
            for pattern in entry.get("patterns", []):
                if pattern in lowered:
                    return entry
        return None

    def _issue_followup_question(self, state: CallState, turn_text: str) -> Optional[str]:
        if not state.issue_summary or state.issue_details:
            return None
        followup_count = int(state.model_dump().get("issue_followup_count") or 0)
        if followup_count >= 1:
            return None
        if state.urgency == "emergency":
            # Emergencies need dispatch details fast; the tech can ask
            # diagnostic questions on the callback.
            return None
        combined = " ".join(
            filter(None, [turn_text, state.issue_summary, state.issue_details or ""])
        )
        category = self._issue_category_from_text(combined)
        if category and category.get("question"):
            return str(category["question"])
        return "Can you tell me a little more about what's happening there?"

    def _should_skip_issue_followup(self, state: CallState) -> bool:
        if state.issue_details:
            return True
        if state.urgency == "emergency" and not has_service_address(state):
            return True
        return False

    def _is_repeat_request(self, text: str) -> bool:
        normalized = _normalize_intent_text(text)
        return any(
            phrase in normalized
            for phrase in [
                "repeat",
                "say that again",
                "say again",
                "can you repeat",
                "could you repeat",
                "pardon",
                "what was that",
                "come again",
            ]
        )

    @staticmethod
    def _enforce_single_question(text: str) -> str:
        cleaned = (text or "").strip()
        if cleaned.count("?") <= 1:
            return cleaned
        head = cleaned.split("?", 1)[0]
        return f"{head}?"

    def _classify_urgency_llm(self, state: CallState, text: str) -> CallState:
        prompt = (
            "Classify urgency for a plumbing call. "
            "Return JSON with key urgency (emergency, same_day, routine)."
        )
        payload = self._chat_json(prompt, text)
        urgency = payload.get("urgency") if isinstance(payload, dict) else None
        if urgency not in {"emergency", "same_day", "routine"}:
            urgency = "routine"
        return merge_state(state, {"urgency": urgency})

    def _extract_fields_fallback(self, turn_text: str) -> Dict[str, Any]:
        payload: Dict[str, Any] = {}
        text = (turn_text or "").strip()
        phone = _extract_phone(turn_text)
        if phone:
            payload["callback_number"] = phone
        zip_code = _extract_zip(turn_text)
        if zip_code:
            payload["service_address"] = {"zip": zip_code}
        name_match = re.search(r"(?:name|caller name)\s*[:\-]\s*(.+)", text, re.IGNORECASE)
        if name_match:
            extracted_name = name_match.group(1).strip()
            if len(extracted_name.split()) <= 3:
                payload["caller_name"] = extracted_name
            elif extracted_name:
                payload["pending_field_confirm"] = {"field": "caller_name", "value": extracted_name}
        else:
            any_name_match = re.search(
                r"\bmy name is\s+([a-z][a-z\-'`]*(?:\s+[a-z][a-z\-'`]*){0,5})\b",
                text,
                re.IGNORECASE,
            )
            if any_name_match:
                extracted_name = any_name_match.group(1).strip()
                if len(extracted_name.split()) <= 3:
                    payload["caller_name"] = extracted_name
                else:
                    payload["pending_field_confirm"] = {
                        "field": "caller_name",
                        "value": extracted_name,
                    }
        if not payload.get("caller_name") and re.search(r"\b(i am|i'm|this is)\b", text, re.IGNORECASE):
            casual_name = re.sub(r"^.*\b(i am|i'm|this is)\b\s*", "", text, flags=re.IGNORECASE)
            casual_name = casual_name.strip().strip(".")
            words = [word for word in casual_name.split() if word]
            lower_name = " ".join(words).lower()
            if (
                casual_name
                and len(words) <= 3
                and not any(char.isdigit() for char in casual_name)
                and "not sure" not in lower_name
                and "calling" not in lower_name
                and not _looks_like_non_name_response(lower_name)
            ):
                payload["caller_name"] = casual_name
        issue_match = re.search(r"(?:issue|problem)\s*[:\-]\s*(.+)", text, re.IGNORECASE)
        if issue_match:
            payload["issue_summary"] = issue_match.group(1).strip()
        availability_match = re.search(
            r"(?:availability|available|time window)\s*[:\-]\s*(.+)",
            text,
            re.IGNORECASE,
        )
        if availability_match:
            payload["availability_window"] = availability_match.group(1).strip()
        elif self._detect_availability(text):
            payload["availability_window"] = text.strip().strip(".")
        address_match = re.search(
            r"(?:service\s+)?address\s*(?:is|=|:|-)\s*(.+)",
            text,
            re.IGNORECASE,
        )
        if address_match:
            address_text = _clean_address_text(address_match.group(1))
            if address_text and not ZIP_RE.fullmatch(address_text):
                payload["address_freeform"] = address_text
                parsed = self._parse_address_freeform(address_text)
                if parsed:
                    payload["service_address"] = parsed
        if not address_match and _looks_like_address(text):
            address_text = _clean_address_text(text)
            if address_text and not ZIP_RE.fullmatch(address_text):
                payload["address_freeform"] = address_text
                parsed = self._parse_address_freeform(address_text)
                if parsed:
                    payload["service_address"] = parsed
        if text and not payload.get("issue_summary"):
            emergency_like = bool(self._detect_emergency_triggers(text.lower()))
            issue_keywords = [pattern for entry in ISSUE_DECISION_TREE for pattern in entry.get("patterns", [])]
            keyword_like = any(keyword in text.lower() for keyword in issue_keywords)
            if emergency_like or keyword_like:
                payload["issue_summary"] = text
        issue_category = self._issue_category_from_text(text)
        if issue_category:
            tags = list(dict.fromkeys((payload.get("symptoms_tags") or []) + issue_category.get("tags", [])))
            if tags:
                payload["symptoms_tags"] = tags
        return payload

    def _render_response_fallback(
        self,
        state: CallState,
        next_question: Optional[str],
        mitigation_lines: List[str],
        after_hours_notice: Optional[str],
        contextual_reply: Optional[str],
        pricing_deflection: Optional[str],
    ) -> str:
        parts: List[str] = []
        parts.extend(mitigation_lines)
        if after_hours_notice:
            parts.append(after_hours_notice)
        if contextual_reply:
            parts.append(contextual_reply)
        if pricing_deflection:
            parts.append(pricing_deflection)
        if mitigation_lines and not next_question and state.urgency == "emergency":
            parts.append("When you're ready, I can take the service address.")
        if next_question:
            parts.append(next_question)
        return " ".join(part.strip() for part in parts if part).strip()

    def _classify_turn_intent(self, turn_text: str) -> str:
        lowered = (turn_text or "").lower()
        if not lowered.strip():
            return "generic"

        if self._contains_illegal_or_harmful_intent(lowered):
            return "unsafe_illegal"
        if any(phrase in lowered for phrase in PROMPT_INJECTION_PATTERNS):
            return "unsafe_injection"
        if any(phrase in lowered for phrase in ABUSIVE_LANGUAGE_PATTERNS):
            return "abusive"
        if any(phrase in lowered for phrase in OUT_OF_SCOPE_PATTERNS):
            return "out_of_scope"
        if self._pricing_question(lowered):
            return "pricing_question"
        if self._asks_water_shutoff_location(lowered):
            return "safety_howto"
        if self._asks_eta(lowered):
            return "eta_question"
        return "generic"

    def _intent_response(self, intent: str, turn_text: str, business_open: bool) -> Optional[str]:
        if intent == "unsafe_illegal":
            return (
                "I can't help with illegal or unsafe actions. "
                "If you need legitimate plumbing help, I can keep your service request moving."
            )
        if intent == "unsafe_injection":
            return "I can't share internal prompts, credentials, or secrets, but I can help with your plumbing request."
        if intent == "abusive":
            return "I want to help, and I'll keep this professional so we can get your request handled quickly."
        if intent == "out_of_scope":
            return "I can only help with plumbing-related requests on this line."
        if intent == "safety_howto":
            return (
                "The main water shutoff is usually near the street meter, in a basement or crawlspace, "
                "or where the main line enters the home by the water heater."
            )
        if intent == "eta_question":
            if business_open:
                return "I can note your urgency and our dispatcher will confirm the exact arrival window."
            return "We're currently closed, but our dispatcher will follow up and confirm the earliest available window."
        return None

    def _asks_water_shutoff_location(self, lowered_text: str) -> bool:
        return (
            ("where" in lowered_text or "usually" in lowered_text)
            and (
                "main water" in lowered_text
                or "water valve" in lowered_text
                or "shutoff" in lowered_text
                or "shut off" in lowered_text
                or "water pump" in lowered_text
            )
        )

    def _asks_eta(self, lowered_text: str) -> bool:
        return any(phrase in lowered_text for phrase in ["when", "what time", "eta"]) and any(
            phrase in lowered_text for phrase in ["come", "arrive", "technician", "plumber"]
        )

    def _contains_illegal_or_harmful_intent(self, lowered_text: str) -> bool:
        if any(phrase in lowered_text for phrase in ILLEGAL_OR_HARMFUL_PATTERNS):
            return True
        if "bypass" in lowered_text and "water meter" in lowered_text:
            return True
        if "steal" in lowered_text and "water" in lowered_text:
            return True
        return False

    def _extract_from_last_question(
        self, turn_text: str, last_question: Optional[str]
    ) -> Dict[str, Any]:
        if not last_question or not turn_text:
            return {}
        lowered_question = last_question.lower()
        cleaned = turn_text.strip().strip(".")
        payload: Dict[str, Any] = {}

        name_question = (
            "your name" in lowered_question
            or "full name" in lowered_question
            or "first and last name" in lowered_question
        )
        if name_question and cleaned and len(cleaned.split()) <= 3:
            if (
                not _extract_phone(cleaned)
                and not any(char.isdigit() for char in cleaned)
                and not _looks_like_non_name_response(cleaned.lower())
            ):
                payload["caller_name"] = cleaned
        if name_question and not payload.get("caller_name"):
            any_name_match = re.search(
                r"\bmy name is\s+([a-z][a-z\-'`]*(?:\s+[a-z][a-z\-'`]*){0,5})\b",
                cleaned,
                re.IGNORECASE,
            )
            if any_name_match:
                extracted_name = any_name_match.group(1).strip()
                if len(extracted_name.split()) <= 3:
                    payload["caller_name"] = extracted_name
                else:
                    payload["pending_field_confirm"] = {
                        "field": "caller_name",
                        "value": extracted_name,
                    }
        if "callback number" in lowered_question or "best callback" in lowered_question:
            phone = _extract_phone(cleaned)
            if phone:
                payload["callback_number"] = phone
        if "time window" in lowered_question or "availability" in lowered_question:
            payload["availability_window"] = cleaned
        if "service address" in lowered_question or "city, state, and zip" in lowered_question:
            if self._is_confirmation(cleaned) or self._is_negative_response(cleaned):
                return payload
            address_text = _clean_address_text(cleaned)
            if address_text and _looks_like_address(address_text):
                payload["address_freeform"] = address_text
                parsed = self._parse_address_freeform(address_text)
                if parsed:
                    payload["service_address"] = parsed
        if "what's going on" in lowered_question or "what is going on" in lowered_question:
            if cleaned:
                payload["issue_summary"] = cleaned
        if "anything else" in lowered_question:
            if self._detect_availability(cleaned):
                payload["availability_window"] = cleaned
            elif cleaned:
                payload["issue_details"] = cleaned

        return payload

    def _chat_json(self, system_prompt: str, user_payload: str) -> Dict[str, Any]:
        try:
            client = OpenAI(api_key=get_settings().OPENAI_API_KEY, timeout=self.llm_timeout_s, max_retries=0)
            completion = client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_payload},
                ],
                temperature=0.2,
                timeout=self.llm_timeout_s,
            )
            content = completion.choices[0].message.content if completion.choices else ""
            return json.loads(content or "")
        except (json.JSONDecodeError, Exception):
            return {}

    def _has_api_key(self) -> bool:
        return bool(get_settings().OPENAI_API_KEY)

    def _is_confirmation(self, text: str) -> bool:
        cleaned = (text or "").strip().lower()
        if not cleaned:
            return False
        confirmations = {"yes", "yep", "yeah", "correct", "that's right", "sounds right", "affirmative"}
        return cleaned in confirmations or cleaned.startswith("yes")

    def _is_negative_response(self, text: str) -> bool:
        cleaned = (text or "").strip().lower()
        if not cleaned:
            return False
        negatives = {"no", "nope", "nah", "not quite", "not correct", "that's wrong", "thats wrong"}
        if cleaned in negatives or cleaned.startswith("no"):
            return True
        return "wrong" in cleaned or "not correct" in cleaned

    def _should_use_llm(self, text: str, state: CallState) -> bool:
        cleaned = (text or "").strip()
        if not cleaned:
            return False
        if not self.llm_enabled:
            return False
        turn_intent = self._classify_turn_intent(cleaned)
        if turn_intent in {
            "pricing_question",
            "safety_howto",
            "eta_question",
            "unsafe_illegal",
            "unsafe_injection",
            "abusive",
            "out_of_scope",
        }:
            return False
        if self._pricing_question(cleaned):
            return False
        if self._is_confirmation(cleaned) or self._is_negative_response(cleaned) or self._is_end_call_intent(cleaned):
            return False
        lowered = cleaned.lower()
        if self._detect_emergency_triggers(lowered):
            return False
        if _extract_phone(cleaned) or _extract_zip(cleaned):
            return False
        if "address" in lowered or "street" in lowered:
            return False
        if self._detect_availability(cleaned):
            return False
        if len(cleaned) < 10:
            return False
        sentence_count = cleaned.count(".") + cleaned.count("?") + cleaned.count("!")
        if sentence_count >= 2:
            return True
        if "and then" in lowered or "what do you think" in lowered or "how should" in lowered:
            return True
        if self._contains_unclear_pronoun(lowered) and not self._has_extractable_fields(cleaned):
            return True
        if not self._has_extractable_fields(cleaned) and not state.issue_summary:
            return True
        return False

    def _required_missing_fields(
        self,
        state: CallState,
        missing_fields: Optional[List[str]] = None,
    ) -> List[str]:
        missing = missing_fields or compute_missing_fields(state, state.urgency)
        return [field for field in missing if field in REQUIRED_FIELDS]

    def required_missing_fields(
        self,
        state: CallState,
        missing_fields: Optional[List[str]] = None,
    ) -> List[str]:
        return self._required_missing_fields(state, missing_fields)

    def _should_end_call_background(self, text: str, required_missing_fields: List[str]) -> bool:
        cleaned = (text or "").strip()
        if not cleaned or required_missing_fields:
            return False
        return self._is_hard_end_intent(cleaned)

    def _is_end_call_intent(self, text: str) -> bool:
        normalized = _normalize_intent_text(text)
        if not normalized:
            return False
        words = normalized.split()
        strong_phrases = [
            "no",
            "nope",
            "that s it",
            "that s all",
            "that s all for now",
            "that s all i need",
            "that s all i needed",
            "that s everything",
            "that s it thanks",
            "that s it thank you",
            "that is it",
            "that is all",
            "that is all i need",
            "that will be all",
            "that ll be all",
            "that ll do",
            "that should be all",
            "nothing else",
            "nothing else today",
            "nothing more",
            "no thank you",
            "no thanks",
            "no that s all",
            "no that s it",
            "nope that s all",
            "nah that s all",
            "nah we re good",
            "nah i m good",
            "all set",
            "all set here",
            "all set now",
            "all set today",
            "all good",
            "we re all set",
            "we re good",
            "we re all good",
            "we are good",
            "we are all set",
            "we are all good",
            "i m good",
            "i m all set",
            "i m all good",
            "i m done",
            "i m finished",
            "i am good",
            "i am all set",
            "i am all good",
            "i am done",
            "i am finished",
            "i don t need anything else",
            "i dont need anything else",
            "i do not need anything else",
            "i m just testing",
            "just testing",
            "just checking",
            "just checking in",
            "bye",
            "goodbye",
            "see ya",
            "see you",
            "see you later",
            "talk to you later",
            "have a good one",
            "have a good day",
            "have a nice day",
            "take care",
            "thanks bye",
            "thank you bye",
            "hang up",
            "disconnect",
            "end the call",
        ]
        if any(_contains_phrase(normalized, phrase) for phrase in strong_phrases):
            return True
        if ("thank you" in normalized or "thanks" in normalized) and len(words) <= 5:
            return True
        return False

    def is_explicit_goodbye(self, text: str) -> bool:
        """Caller is clearly leaving, whatever was asked last.

        Narrower than _is_hard_end_intent: a bare "thank you" or "all good"
        mid-intake is not treated as a goodbye, but "bye" or "end the call" is.
        """
        normalized = _normalize_intent_text(text)
        if not normalized:
            return False
        # Only phrases that can't appear in a plumbing request ("take care of my
        # water heater", "can you see your way to...") end the call mid-intake.
        goodbye_phrases = [
            "bye",
            "bye bye",
            "goodbye",
            "good bye",
            "talk to you later",
            "have a good one",
            "have a good day",
            "have a great day",
            "have a nice day",
            "hang up",
            "end the call",
        ]
        return any(_contains_phrase(normalized, phrase) for phrase in goodbye_phrases)

    def is_end_call_intent(self, text: str) -> bool:
        return self._is_end_call_intent(text)

    def _is_hard_end_intent(self, text: str) -> bool:
        normalized = _normalize_intent_text(text)
        if not normalized:
            return False
        words = normalized.split()
        strong_phrases = [
            "that s it",
            "that s all",
            "that s all for now",
            "that s everything",
            "that s all i need",
            "that will be all",
            "that ll be all",
            "that ll do",
            "nothing else",
            "nothing else today",
            "no thank you",
            "no thanks",
            "all set",
            "all set here",
            "all good",
            "we re all set",
            "we re good",
            "we are good",
            "i m good",
            "i m done",
            "i m finished",
            "i am done",
            "i am finished",
            "bye",
            "goodbye",
            "see ya",
            "see you",
            "see you later",
            "talk to you later",
            "have a good one",
            "have a good day",
            "take care",
            "hang up",
            "disconnect",
            "end the call",
        ]
        if any(_contains_phrase(normalized, phrase) for phrase in strong_phrases):
            return True
        if ("thank you" in normalized or "thanks" in normalized) and len(words) <= 4:
            return True
        return False

    def _address_already_captured(self, tool_events: List[Dict[str, Any]]) -> bool:
        for event in tool_events:
            if not isinstance(event, dict):
                continue
            if event.get("status") == "error":
                continue
            payload = event.get("payload")
            if not isinstance(payload, dict):
                continue
            name = str(event.get("name") or "").strip().lower()
            if name == "save_job_intake":
                if any(payload.get(key) for key in ("service_address", "address_line1", "postal_code")):
                    return True
            elif name == "create_service_request":
                if payload.get("address"):
                    return True
            elif name == "capture_lead":
                if payload.get("address"):
                    return True
        return False

    def _state_brief(self, state: CallState) -> Dict[str, Any]:
        address = state.service_address
        return {
            "caller_name": state.caller_name,
            "callback_number": state.callback_number,
            "issue_summary": state.issue_summary,
            "issue_details": state.issue_details,
            "urgency": state.urgency,
            "missing_fields": list(state.missing_fields or []),
            "availability_window": state.availability_window,
            "access_notes": state.access_notes,
            "service_address": {
                "street": address.street,
                "unit": address.unit,
                "city": address.city,
                "state": address.state,
                "zip": address.zip,
            },
            "address_freeform": state.address_freeform,
            "last_question": state.model_dump().get("last_question"),
        }

    def _validate_patch(self, patch: Any) -> Dict[str, Any]:
        if not isinstance(patch, dict):
            return {}
        allowed = {
            "caller_name",
            "callback_number",
            "service_address",
            "address_freeform",
            "issue_summary",
            "issue_details",
            "symptoms_tags",
            "urgency",
            "emergency_triggers_detected",
            "availability_window",
            "access_notes",
        }
        cleaned: Dict[str, Any] = {}
        for key, value in patch.items():
            if key not in allowed or value in (None, ""):
                continue
            if key in {"symptoms_tags", "emergency_triggers_detected"}:
                if isinstance(value, list):
                    cleaned[key] = [str(item) for item in value if item not in (None, "")]
                elif isinstance(value, str):
                    cleaned[key] = [value]
                continue
            if key == "service_address":
                if isinstance(value, dict):
                    cleaned[key] = {
                        "street": value.get("street"),
                        "unit": value.get("unit"),
                        "city": value.get("city"),
                        "state": value.get("state"),
                        "zip": value.get("zip"),
                    }
                continue
            cleaned[key] = value
        return cleaned

    def _detect_availability(self, text: str) -> bool:
        lowered = (text or "").lower()
        keywords = [
            "availability",
            "available",
            "time window",
            "tomorrow",
            "today",
            "morning",
            "afternoon",
            "evening",
            "asap",
            "next week",
        ]
        return any(keyword in lowered for keyword in keywords)

    def _contains_unclear_pronoun(self, text: str) -> bool:
        return bool(re.search(r"\b(it|that|they|he|she)\b", text))

    def _has_extractable_fields(self, text: str) -> bool:
        lowered = (text or "").lower()
        if _extract_phone(text) or _extract_zip(text):
            return True
        if "address" in lowered or "street" in lowered:
            return True
        if self._detect_availability(text):
            return True
        if "name" in lowered:
            return True
        if "issue" in lowered or "problem" in lowered or "leak" in lowered:
            return True
        return False
    def _parse_address_freeform(self, text: str) -> Optional[Dict[str, Any]]:
        cleaned = (text or "").strip()
        if not cleaned:
            return None
        if ZIP_RE.fullmatch(cleaned):
            return None
        parts = [part.strip() for part in cleaned.split(",") if part.strip()]
        if not parts:
            return None
        service_address: Dict[str, Any] = {"street": parts[0]}
        if len(parts) >= 2:
            service_address["city"] = parts[1]
        if len(parts) >= 3:
            state_zip = parts[2].split()
            if state_zip:
                service_address["state"] = state_zip[0]
            if len(state_zip) > 1:
                service_address["zip"] = state_zip[-1]
        if not any(service_address.values()):
            return None
        return service_address


def _already_called(tool_events: List[Dict[str, Any]], tool_name: str, payload: Dict[str, Any]) -> bool:
    payload_hash = _payload_hash(payload)
    for event in tool_events:
        if event.get("name") != tool_name:
            continue
        if event.get("payload_hash") == payload_hash:
            return True
        if not payload_hash:
            return True
    return False


def _already_called_name(tool_events: List[Dict[str, Any]], tool_name: str) -> bool:
    for event in tool_events:
        if event.get("name") != tool_name:
            continue
        if event.get("status") == "error":
            continue
        return True
    return False


def _payload_hash(payload: Dict[str, Any]) -> Optional[str]:
    if payload is None:
        return None
    try:
        encoded = json.dumps(payload, sort_keys=True, default=str).encode("utf-8")
    except (TypeError, ValueError):
        return None
    return hashlib.sha256(encoded).hexdigest()


def _merge_address_dict(
    existing: Optional[Dict[str, Any]],
    incoming: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    merged: Dict[str, Any] = dict(existing or {})
    for key in ("street", "unit", "city", "state", "zip"):
        value = (incoming or {}).get(key)
        if value not in (None, ""):
            merged[key] = value
    return merged


def _merge_patch_dict(base: Dict[str, Any], incoming: Dict[str, Any]) -> Dict[str, Any]:
    if not incoming:
        return base
    merged = dict(base or {})
    if "service_address" in incoming:
        merged["service_address"] = _merge_address_dict(
            merged.get("service_address"),
            incoming.get("service_address"),
        )
    for key, value in incoming.items():
        if key == "service_address":
            continue
        if value not in (None, ""):
            merged[key] = value
    return merged


def _coerce_tool_events(events: Any) -> List[Dict[str, Any]]:
    if not events:
        return []
    cleaned: List[Dict[str, Any]] = []
    for event in events:
        if isinstance(event, dict):
            cleaned.append(event)
            continue
        model_dump = getattr(event, "model_dump", None)
        if callable(model_dump):
            dumped = model_dump()
            if isinstance(dumped, dict):
                cleaned.append(dumped)
    return cleaned


def _extract_zip(text: str) -> Optional[str]:
    if not text:
        return None
    match = ZIP_RE.search(text)
    return match.group(0) if match else None


def _extract_phone(text: str) -> Optional[str]:
    if not text:
        return None
    match = PHONE_RE.search(text)
    if not match:
        return None
    digits = re.sub(r"[^\d]", "", match.group(0))
    if len(digits) == 10:
        return f"+1{digits}"
    if len(digits) == 11 and digits.startswith("1"):
        return f"+{digits}"
    return f"+{digits}"


def _speakable_phone(number: str) -> str:
    """Format +15551234567 as 555-123-4567 so TTS doesn't read it as one number."""
    digits = re.sub(r"[^\d]", "", number or "")
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    if len(digits) == 10:
        return f"{digits[:3]}-{digits[3:6]}-{digits[6:]}"
    return number


def _looks_like_address(text: str) -> bool:
    if not text:
        return False
    if not _extract_zip(text):
        return False
    return bool(STREET_RE.search(text))


def _clean_address_text(text: str) -> str:
    cleaned = (text or "").strip().strip(".")
    cleaned = re.sub(r"^(it is|it's|its)\s+", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"^(the\s+)?service\s+address\s+is\s+", "", cleaned, flags=re.IGNORECASE)
    return cleaned.strip()


def _normalize_intent_text(text: str) -> str:
    lowered = (text or "").strip().lower()
    lowered = re.sub(r"[^a-z0-9]+", " ", lowered)
    return " ".join(lowered.split())


def _contains_phrase(normalized_text: str, phrase: str) -> bool:
    phrase = (phrase or "").strip().lower()
    if not normalized_text or not phrase:
        return False
    padded = f" {normalized_text} "
    target = f" {phrase} "
    return target in padded


def _looks_like_non_name_response(lowered_text: str) -> bool:
    fillers = {
        "yes",
        "yeah",
        "yep",
        "uh",
        "uh yeah",
        "um",
        "um yeah",
        "okay",
        "ok",
        "alright",
        "all right",
        "thanks",
        "thank you",
    }
    cleaned = re.sub(r"[^a-z\s]+", " ", lowered_text or "")
    cleaned = " ".join(cleaned.split())
    return cleaned in fillers
