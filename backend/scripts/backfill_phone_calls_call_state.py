from __future__ import annotations

import re
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import PhoneCall
from app.services.call_repository import update_call_state
from app.services.call_state import CallState, compute_missing_fields, merge_state, normalize_urgency

ZIP_RE = re.compile(r"\b\d{5}\b")


def _clean(value: Any) -> Optional[str]:
    if value is None:
        return None
    cleaned = str(value).strip()
    return cleaned or None


def _extract_zip(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    match = ZIP_RE.search(value)
    return match.group(0) if match else None


def _build_patch_from_metadata(call: PhoneCall) -> Dict[str, Any]:
    patch: Dict[str, Any] = {}
    metadata = call.metadata_json if isinstance(call.metadata_json, dict) else {}

    lead = metadata.get("lead") if isinstance(metadata.get("lead"), dict) else {}
    if lead:
        patch["caller_name"] = _clean(lead.get("name"))
        patch["callback_number"] = _clean(lead.get("phone"))
        patch["issue_summary"] = _clean(lead.get("issue"))
        patch["urgency"] = normalize_urgency(lead.get("urgency")) or lead.get("urgency")
        patch["availability_window"] = _clean(lead.get("appointment_preference"))
        address = _clean(lead.get("address"))
        if address:
            patch["address_freeform"] = address
            zip_code = _extract_zip(address)
            if zip_code:
                patch["service_address"] = {"zip": zip_code}

    job_intake = metadata.get("job_intake") if isinstance(metadata.get("job_intake"), dict) else {}
    if job_intake:
        patch["issue_summary"] = _clean(job_intake.get("issue"))
        patch["urgency"] = normalize_urgency(job_intake.get("urgency")) or job_intake.get("urgency")
        patch["address_freeform"] = _clean(job_intake.get("service_address"))
        patch["callback_number"] = _clean(job_intake.get("callback_number"))
        patch["access_notes"] = _clean(job_intake.get("notes"))
        patch["service_address"] = {
            "street": _clean(job_intake.get("address_line1")),
            "unit": _clean(job_intake.get("address_unit")),
            "city": _clean(job_intake.get("city")),
            "state": _clean(job_intake.get("state")),
            "zip": _clean(job_intake.get("postal_code")),
        }

    service_request = (
        metadata.get("service_request") if isinstance(metadata.get("service_request"), dict) else {}
    )
    if service_request:
        patch["issue_summary"] = _clean(service_request.get("issue_type"))
        patch["urgency"] = normalize_urgency(service_request.get("urgency")) or service_request.get("urgency")
        patch["caller_name"] = _clean(service_request.get("customer_name"))
        patch["callback_number"] = _clean(service_request.get("customer_phone"))
        patch["address_freeform"] = _clean(service_request.get("address"))
        patch["availability_window"] = _clean(service_request.get("preferred_time_window"))
        patch["access_notes"] = _clean(service_request.get("notes"))
        address = patch.get("address_freeform")
        if address and not patch.get("service_address"):
            zip_code = _extract_zip(address)
            if zip_code:
                patch["service_address"] = {"zip": zip_code}

    transcript_text = metadata.get("transcript_text")
    if transcript_text:
        patch["transcript_text"] = transcript_text
        patch["transcript_ref"] = f"logs/phone_calls/{call.id}.jsonl"

    return {key: value for key, value in patch.items() if value not in (None, "", {}, [])}


def _needs_update(existing: Optional[dict], merged: dict) -> bool:
    if not isinstance(existing, dict):
        return True
    return existing != merged


def backfill_calls(db: Session) -> Dict[str, int]:
    updated = 0
    skipped = 0
    errors = 0

    calls = db.query(PhoneCall).all()
    for call in calls:
        try:
            patch = _build_patch_from_metadata(call)
            if not patch:
                skipped += 1
                continue
            base_state = CallState.model_validate(call.call_state or {})
            merged = merge_state(base_state, patch)
            merged = merge_state(
                merged,
                {"missing_fields": compute_missing_fields(merged, merged.urgency)},
            )
            merged_payload = merged.model_dump()
            if not _needs_update(call.call_state, merged_payload):
                skipped += 1
                continue
            update_call_state(db, call.id, merged_payload)
            updated += 1
        except Exception:
            errors += 1
            db.rollback()
    return {"updated": updated, "skipped": skipped, "errors": errors}


def main() -> None:
    db = SessionLocal()
    try:
        counts = backfill_calls(db)
        print(
            "Backfill complete. updated={updated} skipped={skipped} errors={errors}".format(
                **counts
            )
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
