from __future__ import annotations

import json
import os
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, List

from openai import OpenAI
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Business, Review, SocialPost
from app.schemas import (
    SocialContentType,
    SocialGenerateRequest,
    SocialPlatform,
    SocialPostCreate,
)

MAX_REVIEWS_FOR_CONTEXT = 75

_PLATFORM_INSTRUCTIONS = {
    SocialPlatform.instagram: (
        "Instagram: craft scroll-stopping captions that describe the vibe of the photo/video, "
        "include at least one hook sentence, and close with a CTA. Mention suggested visuals "
        "inside the body text. Hashtags are optional."
    ),
    SocialPlatform.tiktok: (
        "TikTok: produce short vertical video scripts with a hook in line 1, "
        "line-by-line narration or dialogue, and a final CTA. Mention on-screen directions when helpful."
    ),
    SocialPlatform.google_business: (
        "Google Business Profile: write concise promotional posts highlighting offers, events, or what reviews praise. "
        "Always add a direct CTA such as visit, call, or book."
    ),
}


def generate_social_content_for_business(
    db: Session,
    business: Business,
    params: SocialGenerateRequest,
) -> List[SocialPost]:
    """Generate and optionally persist AI-powered social content."""
    client = _get_openai_client()
    review_snippets = _collect_review_snippets(db=db, business=business, days=params.use_reviews_from_days)

    prompt = _build_prompt(business=business, params=params, review_snippets=review_snippets)
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": _system_prompt()},
            {"role": "user", "content": prompt},
        ],
        temperature=0.65,
    )

    message_content = _extract_message_content(response)
    try:
        payload = json.loads(message_content)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Failed to parse AI social content JSON: {exc}") from exc

    raw_posts = payload.get("posts")
    if not isinstance(raw_posts, list) or not raw_posts:
        raise RuntimeError("AI response did not include any posts.")

    validated_posts = _validate_posts(raw_posts, params)
    if not validated_posts:
        raise RuntimeError("AI response did not yield any valid social posts.")

    social_posts: list[SocialPost] = []
    for post_data in validated_posts:
        post = SocialPost(
            business_id=business.id,
            platform=post_data.platform.value,
            content_type=post_data.content_type.value,
            title=post_data.title,
            body=post_data.body,
            hashtags=post_data.hashtags,
            metadata_json=json.dumps(post_data.metadata_json) if post_data.metadata_json else None,
            source="ai",
        )
        social_posts.append(post)
        if params.save_to_db:
            db.add(post)

    if params.save_to_db:
        db.commit()
        for post in social_posts:
            db.refresh(post)
    else:
        timestamp = datetime.now(timezone.utc)
        for idx, post in enumerate(social_posts, start=1):
            post.id = -idx
            post.created_at = timestamp
            post.updated_at = timestamp

    return social_posts


def _get_openai_client() -> OpenAI:
    settings = get_settings()
    api_key = os.getenv("OPENAI_API_KEY") or getattr(settings, "OPENAI_API_KEY", None)
    if not api_key:
        raise RuntimeError("OpenAI API key is not configured.")
    return OpenAI(api_key=api_key)


def _collect_review_snippets(
    db: Session,
    business: Business,
    days: int | None,
) -> List[str]:
    # Start with base query
    query = db.query(Review).filter(Review.business_id == business.id)

    # Apply date filter FIRST (if requested)
    if days is not None and days > 0:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        query = query.filter(Review.created_at >= cutoff)

    # THEN order and limit
    query = (
        query.order_by(Review.created_at.desc())
        .limit(MAX_REVIEWS_FOR_CONTEXT)
    )

    reviews = query.all()
    snippets: list[str] = []
    for review in reviews:
        rating_text = f"{review.rating}★" if review.rating else "Review"
        author = review.author_name or "Anonymous"
        content = (review.content or "").strip().replace("\n", " ")
        if len(content) > 220:
            content = f"{content[:217].rstrip()}..."
        snippets.append(f"- {rating_text} by {author}: \"{content}\"")

    return snippets



def _build_prompt(
    business: Business,
    params: SocialGenerateRequest,
    review_snippets: List[str],
) -> str:
    brand_sections = [
        f"Business name: {business.name}",
        f"Business category: {business.category}",
    ]
    if business.brand_description:
        brand_sections.append(f"Brand description: {business.brand_description}")
    if business.brand_tone:
        brand_sections.append(f"Brand tone: {business.brand_tone}")
    if business.brand_voice:
        brand_sections.append(f"Brand voice: {business.brand_voice}")
    if business.default_reply_signature:
        brand_sections.append(f"Signature to echo when appropriate: {business.default_reply_signature}")
    if params.tone_override:
        brand_sections.append(f"Tone override for this plan: {params.tone_override}")

    review_section = "\n".join(review_snippets) if review_snippets else "- No recent reviews, rely on brand info."

    platform_lines = []
    for platform in params.platforms:
        platform_lines.append(_PLATFORM_INSTRUCTIONS.get(platform, f"{platform.value}: produce engaging content."))

    request_details = [
        f"Timeframe: {params.timeframe.value}",
        f"Posts per platform: {params.num_posts_per_platform}",
        f"Include hashtags: {'yes' if params.include_hashtags else 'no'}",
        f"Include direct review quotes: {'yes' if params.include_review_quotes else 'no'}",
    ]
    if params.content_purpose:
        request_details.append(f"Campaign purpose: {params.content_purpose}")

    platform_text = "\n".join(platform_lines)
    brand_text = "\n".join(brand_sections)
    detail_text = "\n".join(request_details)

    return (
        "You are generating social media content for the following business.\n"
        f"{brand_text}\n\n"
        "Recent reviews to use as raw material:\n"
        f"{review_section}\n\n"
        "Platforms requested:\n"
        f"{platform_text}\n\n"
        f"{detail_text}\n\n"
        "For each platform, provide the specified number of posts.\n"
        "Respond with a single JSON object only, using this schema:\n"
        "{\n"
        '  "posts": [\n'
        "    {\n"
        '      "platform": "instagram|tiktok|google_business",\n'
        '      "content_type": "caption|script|idea|hook|carousel_slide",\n'
        '      "title": "Optional title or hook",\n'
        '      "body": "Main text or script",\n'
        '      "hashtags": "space-or-comma separated hashtags or null",\n'
        '      "metadata_json": { "timeframe": "weekly", "day": 3, "notes": "..." }\n'
        "    }\n"
        "  ]\n"
        "}\n"
        "Do not include any commentary outside of the JSON."
    )


def _system_prompt() -> str:
    return (
        "You are an elite social media strategist for local businesses. "
        "Stay on-brand, respect the requested tone, and keep outputs actionable."
    )


def _extract_message_content(response: Any) -> str:
    if not response.choices:
        raise RuntimeError("OpenAI did not return any content.")
    message = response.choices[0].message
    content = message.content if message else None
    if isinstance(content, list):
        combined = []
        for part in content:
            if isinstance(part, dict):
                combined.append(part.get("text", ""))
            else:
                combined.append(getattr(part, "text", ""))
        content = "".join(combined)
    if not content or not isinstance(content, str):
        raise RuntimeError("OpenAI returned an empty response.")
    return content.strip()


def _validate_posts(raw_posts: list[Any], params: SocialGenerateRequest) -> List[SocialPostCreate]:
    counts = defaultdict(int)
    validated: list[SocialPostCreate] = []

    for raw in raw_posts:
        if not isinstance(raw, dict):
            continue
        try:
            normalized = _normalize_post_payload(raw, params)
            platform_token = normalized["platform"]
            if counts[platform_token] >= params.num_posts_per_platform:
                continue
            post = SocialPostCreate(**normalized)
        except (ValueError, ValidationError):
            continue

        counts[post.platform] += 1
        validated.append(post)

    return validated


def _normalize_post_payload(
    raw: dict[str, Any],
    params: SocialGenerateRequest,
) -> dict[str, Any]:
    platform_value = _normalize_platform(raw.get("platform"))
    content_type_value = _normalize_content_type(raw.get("content_type"), platform_value)

    hashtags_value = _normalize_hashtags(raw.get("hashtags"))
    if not params.include_hashtags:
        hashtags_value = None

    metadata_value = _normalize_metadata(raw.get("metadata"))
    if metadata_value:
        metadata_value.setdefault("timeframe", params.timeframe.value)

    body_value = (raw.get("body") or "").strip()
    if params.include_review_quotes is False:
        body_value = body_value.replace('"', "'")

    return {
        "platform": SocialPlatform(platform_value),
        "content_type": SocialContentType(content_type_value),
        "title": (raw.get("title") or None),
        "body": body_value,
        "hashtags": hashtags_value,
        "metadata_json": metadata_value,
    }


def _normalize_platform(value: Any) -> str:
    if isinstance(value, SocialPlatform):
        return value.value
    if isinstance(value, str):
        cleaned = value.strip().lower()
        if cleaned in {item.value for item in SocialPlatform}:
            return cleaned
    raise ValueError("Invalid platform value.")


def _normalize_content_type(value: Any, platform_value: str) -> str:
    if isinstance(value, SocialContentType):
        return value.value
    token = (value or "").strip().lower().replace(" ", "_")
    if token in {item.value for item in SocialContentType}:
        return token

    fallback_map = {
        "instagram": SocialContentType.caption.value,
        "tiktok": SocialContentType.script.value,
        "google_business": SocialContentType.caption.value,
    }
    fallback = fallback_map.get(platform_value)
    if fallback:
        return fallback
    raise ValueError("Invalid content_type value.")


def _normalize_hashtags(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned or None
    if isinstance(value, list):
        cleaned_items = []
        for item in value:
            if not item:
                continue
            cleaned_items.append(str(item).strip().replace("#", ""))
        if not cleaned_items:
            return None
        return " ".join(f"#{tag}" for tag in cleaned_items if tag)
    return None


def _normalize_metadata(value: Any) -> dict[str, Any] | None:
    if value is None:
        return None
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return None
        try:
            candidate = json.loads(stripped)
        except json.JSONDecodeError:
            return None
        return candidate if isinstance(candidate, dict) else None
    return None

