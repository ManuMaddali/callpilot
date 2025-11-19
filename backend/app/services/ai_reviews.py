from __future__ import annotations

import os
from typing import Optional

from openai import OpenAI

from app.config import get_settings
from app.models import Business, Review


def generate_review_reply(
    review: Review,
    business: Business,
    tone: Optional[str] = None,
    instructions: Optional[str] = None,
) -> str:
    """Generate an AI-crafted reply for a review."""
    settings = get_settings()
    api_key = os.getenv("OPENAI_API_KEY") or getattr(settings, "OPENAI_API_KEY", None)
    if not api_key:
        raise RuntimeError("OpenAI API key is not configured.")

    client = OpenAI(api_key=api_key)

    length_preferences = {
        "short": "Keep the reply to 1-2 sentences.",
        "medium": "Aim for approximately 3-4 sentences.",
        "long": "Provide around 5-6 sentences while staying concise.",
    }

    system_sections: list[str] = [
        "You are an assistant that writes thoughtful, empathetic, and on-brand replies to customer reviews.",
        "Keep the response authentic, appreciative, and under 180 words. Avoid repeating the review verbatim.",
        f"Business name: {business.name}",
        f"Business category: {business.category}",
    ]
    if business.brand_description:
        system_sections.append(f"Brand description: {business.brand_description}")
    if business.brand_tone:
        system_sections.append(f"Brand tone keywords: {business.brand_tone}")
    if business.brand_voice:
        system_sections.append(f"Brand voice guidelines: {business.brand_voice}")

    preference_key = (business.reply_length_preference or "").strip().lower()
    length_instruction = length_preferences.get(preference_key)
    if length_instruction:
        system_sections.append(length_instruction)
    else:
        system_sections.append("Keep the reply concise and easy to read.")

    if business.default_reply_signature:
        system_sections.append(
            f"End the reply with the signature '{business.default_reply_signature}' on a new line."
        )

    if tone:
        system_sections.append(f"Blend in this additional tone request: {tone}")

    user_sections = [
        f"Review rating: {review.rating} / 5",
        f"Review content:\n{review.content}",
    ]
    if instructions:
        user_sections.append(f"Team instructions: {instructions}")

    system_prompt = "\n".join(system_sections)
    user_prompt = "\n\n".join(user_sections)

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {
                "role": "system",
                "content": system_prompt,
            },
            {
                "role": "user",
                "content": user_prompt,
            },
        ],
        temperature=0.7,
    )

    if not response.choices:
        raise RuntimeError("OpenAI did not return a reply.")

    reply_message = response.choices[0].message
    if not reply_message or not reply_message.content:
        raise RuntimeError("OpenAI returned an empty reply.")

    message_content = reply_message.content
    if isinstance(message_content, list):
        chunks: list[str] = []
        for part in message_content:
            if isinstance(part, dict):
                chunks.append(part.get("text", ""))
            else:
                chunks.append(getattr(part, "text", ""))
        message_content = "".join(chunks)

    if not isinstance(message_content, str) or not message_content.strip():
        raise RuntimeError("OpenAI returned an empty reply.")

    # Normalize newlines and extra spacing
    reply_text = message_content
    reply_text = reply_text.replace("\r\n", "\n")
    reply_text = reply_text.replace("\\n", "\n")
    reply_text = reply_text.replace("\n\n", "\n")
    reply_text = reply_text.strip()

    return reply_text


