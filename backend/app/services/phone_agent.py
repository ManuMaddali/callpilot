from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Optional

from openai import OpenAI
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Business, PhoneAgentConfig, Review
from app.schemas import PhoneAgentConfigCreate, PhoneSimulateRequest


def _get_openai_client() -> OpenAI:
    settings = get_settings()
    api_key = os.getenv("OPENAI_API_KEY") or getattr(settings, "OPENAI_API_KEY", None)
    if not api_key:
        raise RuntimeError("OpenAI API key is not configured.")
    return OpenAI(api_key=api_key)


def upsert_phone_agent_config(
    db: Session,
    business: Business,
    payload: PhoneAgentConfigCreate,
) -> PhoneAgentConfig:
    config = (
        db.query(PhoneAgentConfig)
        .filter(PhoneAgentConfig.business_id == business.id)
        .one_or_none()
    )

    knowledge_str: Optional[str] = None
    if payload.knowledge is not None:
        knowledge_str = payload.knowledge.model_dump_json()

    if config is None:
        config = PhoneAgentConfig(
            business_id=business.id,
            language=payload.language,
            voice_style=payload.voice_style,
            greeting=payload.greeting,
            closing=payload.closing,
            fallback_message=payload.fallback_message,
            instructions=payload.instructions,
            knowledge_json=knowledge_str,
        )
        db.add(config)
    else:
        config.language = payload.language
        config.voice_style = payload.voice_style
        config.greeting = payload.greeting
        config.closing = payload.closing
        config.fallback_message = payload.fallback_message
        config.instructions = payload.instructions
        config.knowledge_json = knowledge_str

    db.commit()
    db.refresh(config)
    return config


def get_phone_agent_config(
    db: Session,
    business: Business,
) -> Optional[PhoneAgentConfig]:
    return (
        db.query(PhoneAgentConfig)
        .filter(PhoneAgentConfig.business_id == business.id)
        .one_or_none()
    )


def simulate_phone_answer(
    db: Session,
    business: Business,
    request: PhoneSimulateRequest,
) -> str:
    config = get_phone_agent_config(db, business)
    if config is None:
        raise RuntimeError("Phone agent configuration is not set for this business.")

    client = _get_openai_client()

    knowledge: Dict[str, Any] = {}
    if config.knowledge_json:
        try:
            candidate = json.loads(config.knowledge_json)
            if isinstance(candidate, dict):
                knowledge = candidate
        except json.JSONDecodeError:
            knowledge = {}

    reviews = (
        db.query(Review)
        .filter(Review.business_id == business.id)
        .order_by(Review.created_at.desc())
        .limit(20)
        .all()
    )
    review_lines: List[str] = []
    for review in reviews:
        if not review.content:
            continue
        rating = f"{review.rating}★" if getattr(review, "rating", None) else ""
        author = review.author_name or "Customer"
        snippet = review.content.strip().replace("\n", " ")
        if len(snippet) > 150:
            snippet = f"{snippet[:147].rstrip()}..."
        review_lines.append(f"- {rating} {author}: {snippet}")

    system_prompt = _build_system_prompt(business, config, knowledge, review_lines)
    messages = _build_messages(request)

    completion = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": system_prompt},
            *messages,
        ],
        temperature=0.4,
    )

    answer = completion.choices[0].message.content if completion.choices else ""
    return (answer or "").strip()


def _build_system_prompt(
    business: Business,
    config: PhoneAgentConfig,
    knowledge: Dict[str, Any],
    review_lines: List[str],
) -> str:
    parts: List[str] = []

    parts.append(
        "You are an AI phone receptionist for a local business. "
        "Answer as if you are speaking to a caller on the phone. "
        "Be concise, friendly, and clear. Do not invent policies or details."
    )

    if config.instructions:
        parts.append(f"Additional instructions from the business: {config.instructions}")

    parts.append(f"Business name: {business.name}")
    if getattr(business, "category", None):
        parts.append(f"Business category: {business.category}")
    if getattr(business, "brand_description", None):
        parts.append(f"Brand description: {business.brand_description}")
    if getattr(business, "brand_tone", None):
        parts.append(f"Brand tone: {business.brand_tone}")
    if getattr(business, "brand_voice", None):
        parts.append(f"Brand voice: {business.brand_voice}")

    if knowledge:
        parts.append("Structured business knowledge (hours, address, menu, FAQs):")
        parts.append(json.dumps(knowledge, indent=2))

    if review_lines:
        parts.append("Recent customer reviews:")
        parts.extend(review_lines)

    if config.greeting:
        parts.append(f"When starting a conversation, you may greet like this: {config.greeting}")
    if config.closing:
        parts.append(f"When ending a call, you may close like this: {config.closing}")
    if config.fallback_message:
        parts.append(
            "If you truly do not know the answer, say something close to: "
            f"{config.fallback_message} and suggest they call the store directly."
        )

    parts.append(
        "Always base your answers only on the information above. "
        "Do not fabricate menu items, prices, or policies that are not present."
    )

    return "\n\n".join(parts)


def _build_messages(request: PhoneSimulateRequest) -> List[Dict[str, str]]:
    messages: List[Dict[str, str]] = []

    if request.history:
        for message in request.history:
            if message.role == "customer":
                messages.append({"role": "user", "content": message.content})
            elif message.role == "agent":
                messages.append({"role": "assistant", "content": message.content})

    messages.append(
        {
            "role": "user",
            "content": request.question,
        }
    )
    return messages



