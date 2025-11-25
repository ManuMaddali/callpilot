from __future__ import annotations

import os

from openai import OpenAI

from app.config import get_settings
from app.models import Business
from app.schemas import OnboardingTaglineRequest


def generate_onboarding_tagline(business: Business, payload: OnboardingTaglineRequest) -> str:
    client = _get_openai_client()
    prompt = _build_prompt(business=business, payload=payload)

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        temperature=0.7,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a senior brand copywriter specializing in short, memorable taglines for local businesses. "
                    "Respond with a single tagline no longer than 12 words."
                ),
            },
            {
                "role": "user",
                "content": prompt,
            },
        ],
    )

    message = response.choices[0].message.content if response.choices else ""
    if not message:
        raise RuntimeError("OpenAI did not return a tagline.")
    return message.strip().strip('"').strip()


def _get_openai_client() -> OpenAI:
    settings = get_settings()
    api_key = os.getenv("OPENAI_API_KEY") or settings.OPENAI_API_KEY
    if not api_key:
        raise RuntimeError("OpenAI API key is not configured.")
    return OpenAI(api_key=api_key)


def _build_prompt(business: Business, payload: OnboardingTaglineRequest) -> str:
    lines = [
        f"Business name: {payload.business_name or business.name}",
        f"Vertical: {payload.vertical_type.value}",
    ]
    if payload.city:
        lines.append(f"City: {payload.city}")
    if payload.price_level:
        lines.append(f"Price level: {payload.price_level}")
    if payload.target_audience:
        lines.append(f"Target audience: {payload.target_audience}")
    if payload.vibe:
        lines.append(f"Desired vibe: {payload.vibe}")

    lines.append(
        "Write one short tagline that feels welcoming, specific, and helpful for this business. "
        "Avoid quotation marks."
    )
    return "\n".join(lines)


