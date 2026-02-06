from __future__ import annotations

import argparse
import json
import time
from typing import Any, Dict, List
import uuid

from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Business, PhoneAgentConfig, PhoneCall
from app.services.call_graph import PlumberCallGraph
from app.services.call_graph import plumber_graph
from app.services.call_repository import append_tool_event, update_call_state
from app.services.call_state import CallState, merge_state


def _ensure_business(db: Session, business_id: int | None) -> Business:
    if business_id:
        business = db.get(Business, business_id)
        if business:
            return business
    business = Business(
        name="Sim Plumbing Co",
        category="plumber",
        time_zone="America/New_York",
    )
    db.add(business)
    db.commit()
    db.refresh(business)
    return business


def _ensure_agent_config(db: Session, business: Business) -> PhoneAgentConfig:
    config = (
        db.query(PhoneAgentConfig)
        .filter(PhoneAgentConfig.business_id == business.id)
        .one_or_none()
    )
    if config:
        return config
    config = PhoneAgentConfig(
        business_id=business.id,
        language="en",
        vertical_type="plumber",
        timezone=business.time_zone or "America/New_York",
    )
    db.add(config)
    db.commit()
    db.refresh(config)
    return config


def _create_call(db: Session, business: Business, config: PhoneAgentConfig) -> PhoneCall:
    call = PhoneCall(
        business_id=business.id,
        phone_agent_config_id=config.id,
        direction="inbound",
        status="in_progress",
        provider_call_id=f"sim-{uuid.uuid4()}",
    )
    db.add(call)
    db.commit()
    db.refresh(call)
    return call


def _print_state(step: int, state: CallState, tool_actions: List[str]) -> None:
    print(f"\nStep {step}")
    print(f"  missing_fields: {state.missing_fields}")
    print(f"  dispatch_ready: {state.dispatch_ready}")
    print(f"  tool_actions: {tool_actions}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Simulate a plumber call turn-by-turn.")
    parser.add_argument("--business-id", type=int, default=None)
    parser.add_argument("--no-llm", action="store_true", help="Disable OpenAI calls (heuristic extractor).")
    parser.add_argument("--fast-mode", action="store_true", help="Force deterministic mode.")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        business = _ensure_business(db, args.business_id)
        config = _ensure_agent_config(db, business)
        call = _create_call(db, business, config)

        graph = PlumberCallGraph(llm_enabled=not args.no_llm, fast_mode=args.fast_mode)
        state = CallState()
        tool_event_keys: set[tuple[str, str]] = set()

        turns = [
            "issue: active leak under kitchen sink",
            "address: 123 Main St, Austin, TX 78701",
            "yes",
            "callback number: 512-555-0100",
            "name: Jamie Park",
            "availability: tomorrow morning",
            "yes",
        ]

        for idx, turn in enumerate(turns, start=1):
            start = time.monotonic()
            result = graph.step(
                turn_text=turn,
                state=state,
                business_open=True,
                timezone=config.timezone or "America/New_York",
            )
            step_ms = int((time.monotonic() - start) * 1000)
            state = result.state
            update_call_state(db, call.id, result.state_patch)

            tool_names = []
            for action in result.tool_actions:
                tool_names.append(action.name)
                payload_hash = plumber_graph._payload_hash(action.payload or {})
                event_key = (action.name, payload_hash or "")
                if event_key in tool_event_keys:
                    raise RuntimeError(f"Duplicate tool call detected: {event_key}")
                tool_event_keys.add(event_key)
                append_tool_event(
                    db,
                    call.id,
                    {
                        "name": action.name,
                        "payload": action.payload,
                        "payload_hash": payload_hash,
                        "status": "simulated",
                    },
                )
                state = merge_state(state, {"tool_events": [{"name": action.name, "payload_hash": payload_hash}]})

            _print_state(idx, state, tool_names)
            print(
                "  latency_ms={latency} path={path} llm_calls={llm_calls} llm_latency_ms={llm_latency}".format(
                    latency=step_ms,
                    path=result.path,
                    llm_calls=result.llm_calls,
                    llm_latency=result.llm_latency_ms,
                )
            )

            db.refresh(call)
            print(f"  db.dispatch_ready: {call.dispatch_ready}")
            print(f"  db.missing_fields: {call.missing_fields}")

        transcript_ref = f"logs/phone_calls/{call.id}.jsonl"
        final_summary = graph.finalize(state, transcript_ref)
        summary_patch: Dict[str, Any] = {
            "transcript_ref": transcript_ref,
            "sms_summary": final_summary.sms_summary,
            "dashboard_summary": final_summary.dashboard_summary,
            "summary_tags": final_summary.tags,
        }
        update_call_state(db, call.id, summary_patch)

        metadata = call.metadata_json if isinstance(call.metadata_json, dict) else {}
        metadata["final_summary"] = {
            "sms_summary": final_summary.sms_summary,
            "dashboard_summary": final_summary.dashboard_summary,
            "tags": final_summary.tags,
        }
        metadata["sms_payload"] = {"to": state.callback_number, "body": final_summary.sms_summary}
        call.metadata_json = metadata
        call.summary = final_summary.dashboard_summary
        db.commit()

        print("\nFinal Summary")
        print(json.dumps(metadata["final_summary"], indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
