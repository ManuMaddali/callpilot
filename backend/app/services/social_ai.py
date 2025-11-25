from __future__ import annotations

import json
import os
from collections import defaultdict
from dataclasses import dataclass
from enum import Enum
from typing import Any, DefaultDict, List, Sequence, Set

from openai import OpenAI
from sqlalchemy.orm import Session

from app.config import get_settings
from app.logger import get_logger
from app.models import (
    Business,
    BusinessProfile,
    Review,
    SocialCampaign,
    SocialVideoIdea,
)
from app.schemas.social import (
    CampaignGoalsRequest,
    CampaignGoalsResponse,
    SocialGenerateRequest,
    SocialGenerateResponse,
    SocialMediaAssetIn,
    SocialMediaAnalyzeRequest,
    SocialMediaAnalyzeResponse,
    SocialPlatform,
    SocialVideoIdeaOut,
)

MAX_REVIEWS_FOR_IDEAS = 30

logger = get_logger(__name__)

_PLATFORM_DIRECTIONS = {
    SocialPlatform.instagram_reels: (
        "Instagram Reels: 9:16 vertical, first 3 seconds must hook. Provide quick cuts and encourage on-screen text."
    ),
    SocialPlatform.instagram_posts: (
        "Instagram Posts: think carousel or static photo concepts. Pair with carousel beat suggestions where relevant."
    ),
    SocialPlatform.tiktok: (
        "TikTok: lean into native sounds, memes, or behind-the-scenes energy. Keep pacing fast and authentic."
    ),
}


@dataclass
class _IdeaPayload:
    platform: SocialPlatform
    title: str
    hook: str
    script_beats: list[str]
    suggested_assets: list[str]
    caption: str
    cta: str
    duration_seconds: int | None


def generate_social_video_ideas(
    db: Session,
    business: Business,
    request: SocialGenerateRequest,
) -> SocialGenerateResponse:
    """Generate and persist short-form video ideas scoped to a campaign."""
    if not request.platforms:
        raise RuntimeError("Please select at least one platform.")

    client = _get_openai_client()
    profile = (
        db.query(BusinessProfile)
        .filter(BusinessProfile.business_id == business.id)
        .first()
    )
    review_snippets = _collect_review_snippets(db=db, business_id=business.id)

    initial_ideas = _generate_ideas_from_request(
        client=client,
        business=business,
        profile=profile,
        request=request,
        review_snippets=review_snippets,
    )
    parsed_ideas = _ensure_required_platform_ideas(
        client=client,
        business=business,
        profile=profile,
        request=request,
        review_snippets=review_snippets,
        seed_ideas=initial_ideas,
    )

    try:
        campaign = SocialCampaign(
            business_id=business.id,
            goal=_enum_value(request.campaign_goal),
            description=request.campaign_description,
            platforms=[_enum_value(platform) for platform in request.platforms],
            theme=_enum_value(request.theme) if request.theme else None,
            ideas_per_platform=request.ideas_per_platform,
            used_media_labels=_extract_media_labels(request.media_assets),
            source="manual",
        )
        db.add(campaign)
        db.flush()

        stored_ideas: list[SocialVideoIdea] = []
        order_positions: DefaultDict[str, int] = defaultdict(int)
        for idea in parsed_ideas:
            order_index = order_positions[idea.platform.value]
            order_positions[idea.platform.value] += 1
            record = SocialVideoIdea(
                campaign_id=campaign.id,
                business_id=business.id,
                platform=idea.platform.value,
                title=idea.title,
                hook=idea.hook,
                script_beats=idea.script_beats,
                suggested_assets=idea.suggested_assets,
                caption=idea.caption,
                cta=idea.cta,
                duration_seconds=idea.duration_seconds,
                order_index=order_index,
            )
            db.add(record)
            db.flush()
            stored_ideas.append(record)

        db.commit()
    except Exception:
        db.rollback()
        raise

    return SocialGenerateResponse(
        campaign_id=campaign.id,
        videos=[SocialVideoIdeaOut.model_validate(idea) for idea in stored_ideas],
    )


def _get_openai_client() -> OpenAI:
    settings = get_settings()
    api_key = os.getenv("OPENAI_API_KEY") or getattr(settings, "OPENAI_API_KEY", None)
    if not api_key:
        raise RuntimeError("OpenAI API key is not configured.")
    return OpenAI(api_key=api_key)


def _collect_review_snippets(db: Session, business_id: int) -> list[str]:
    reviews = (
        db.query(Review)
        .filter(Review.business_id == business_id)
        .order_by(Review.created_at.desc())
        .limit(MAX_REVIEWS_FOR_IDEAS)
        .all()
    )
    snippets: list[str] = []
    for review in reviews:
        rating = f"{review.rating}★" if review.rating else "Review"
        author = review.author_name or "Customer"
        content = (review.content or "").strip().replace("\n", " ")
        if len(content) > 180:
            content = f"{content[:177].rstrip()}..."
        snippets.append(f"{rating} from {author}: {content}")
    return snippets


def _build_prompt(
    business: Business,
    profile: BusinessProfile | None,
    request: SocialGenerateRequest,
    review_snippets: Sequence[str],
) -> str:
    profile_sections: list[str] = [
        f"Business name: {business.name}",
        f"Category: {business.category}",
        f"Primary city/locality: {profile.city if profile and profile.city else 'Unknown'}",
    ]
    if profile and profile.vertical_type:
        profile_sections.append(f"Vertical: {profile.vertical_type}")
    if business.brand_description:
        profile_sections.append(f"Brand description: {business.brand_description}")
    if profile and profile.target_audience:
        profile_sections.append(f"Target audience: {profile.target_audience}")
    if profile and profile.price_level:
        profile_sections.append(f"Price level: {profile.price_level}")
    if profile and profile.tagline:
        profile_sections.append(f"Tagline: {profile.tagline}")
    if business.brand_tone:
        profile_sections.append(f"Brand tone keywords: {business.brand_tone}")
    if business.brand_voice:
        profile_sections.append(f"Brand voice description: {business.brand_voice}")
    if profile and (
        profile.voice_casual_to_formal
        or profile.voice_playful_to_serious
        or profile.voice_luxury_to_budget
    ):
        profile_sections.append(
            "Voice sliders (0 low, 10 high): "
            f"Casual→Formal {profile.voice_casual_to_formal or 0}, "
            f"Playful→Serious {profile.voice_playful_to_serious or 0}, "
            f"Luxury→Budget {profile.voice_luxury_to_budget or 0}."
        )
    if profile and profile.voice_guardrails:
        profile_sections.append(f"Things to avoid: {profile.voice_guardrails}")

    if profile and profile.vertical_type == "restaurant":
        if profile.cuisine_types:
            profile_sections.append(f"Cuisine styles: {', '.join(profile.cuisine_types)}")
        if profile.top_dishes:
            profile_sections.append(f"Top dishes: {', '.join(profile.top_dishes)}")
        if profile.signature_dish:
            profile_sections.append(f"Signature dish: {profile.signature_dish}")
        availability = []
        if profile.supports_dine_in:
            availability.append("dine-in")
        if profile.supports_takeout:
            availability.append("takeout")
        if profile.supports_delivery:
            availability.append("delivery")
        if availability:
            profile_sections.append(f"Service modes: {', '.join(availability)}")
    elif profile and profile.vertical_type == "barbershop":
        if profile.core_services_barber:
            profile_sections.append(f"Core services: {', '.join(profile.core_services_barber)}")
        if profile.vibe:
            profile_sections.append(f"Shop vibe: {profile.vibe}")
    elif profile and profile.vertical_type == "nail_salon":
        if profile.core_services_nail:
            profile_sections.append(f"Nail services: {', '.join(profile.core_services_nail)}")
        if profile.style_keywords:
            profile_sections.append(f"Style keywords: {', '.join(profile.style_keywords)}")

    if getattr(business, "google_integration", None):
        integration = business.google_integration
        email = (integration.email or integration.google_user_id or "").strip()
        if email:
            profile_sections.append(f"Google Business connected account: {email}")
        if integration.last_synced_at:
            profile_sections.append(f"Latest Google sync: {integration.last_synced_at.isoformat()}")

    campaign_sections = [
        f"Campaign goal: {_enum_value(request.campaign_goal)}",
        f"Campaign description: {request.campaign_description}",
        f"Requested theme or tone: {_enum_value(request.theme) if request.theme else 'Use brand defaults'}",
        f"Platforms: {', '.join(_enum_value(platform) for platform in request.platforms)}",
        f"Ideas per platform: {request.ideas_per_platform}",
        "Each idea should be executable in under 60 seconds, with 3-6 clear script beats.",
    ]

    assets_section = _format_assets(request.media_assets or [])
    reviews_section = "\n".join(review_snippets) if review_snippets else "No recent reviews available."
    platform_instructions = "\n".join(
        _PLATFORM_DIRECTIONS.get(
            platform,
            f"{platform.value}: create high-performing short-form ideas tailored to this platform."
        )
        for platform in request.platforms
    )
    profile_text = "\n".join(profile_sections)
    campaign_text = "\n".join(campaign_sections)

    return (
        "Use the information below to propose short-form video ideas.\n\n"
        "Business context:\n"
        f"{profile_text}\n\n"
        "Campaign details:\n"
        f"{campaign_text}\n\n"
        "Available media assets (reference these labels when possible):\n"
        f"{assets_section}\n\n"
        "Recent reviews to reference for social proof:\n"
        f"{reviews_section}\n\n"
        "Platform-specific directions:\n"
        f"{platform_instructions}\n\n"
        "Return a single JSON object with this schema:\n"
        "{\n"
        '  "videos": [\n'
        "    {\n"
        '      "platform": "instagram_reels|instagram_posts|tiktok",\n'
        '      "title": "Short and punchy title",\n'
        '      "hook": "Opening hook for first 3 seconds",\n'
        '      "script_beats": ["Beat 1", "Beat 2", "..."],\n'
        '      "suggested_assets": ["label 1", "label 2"],\n'
        '      "caption": "Platform-ready caption with hashtags",\n'
        '      "cta": "One actionable CTA",\n'
        '      "duration_seconds": 45\n'
        "    }\n"
        "  ]\n"
        "}\n"
        "No narration outside of the JSON."
    )


def _generate_ideas_from_request(
    client: OpenAI,
    business: Business,
    profile: BusinessProfile | None,
    request: SocialGenerateRequest,
    review_snippets: Sequence[str],
    allowed_platforms: Set[SocialPlatform] | None = None,
) -> List[_IdeaPayload]:
    prompt = _build_prompt(
        business=business,
        profile=profile,
        request=request,
        review_snippets=review_snippets,
    )
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        temperature=0.65,
        messages=[
            {"role": "system", "content": _system_prompt()},
            {"role": "user", "content": prompt},
        ],
        response_format={"type": "json_object"},
    )
    message_content = _extract_message_content(response)
    return _parse_video_ideas(message_content, request, allowed_platforms=allowed_platforms)


def _ensure_required_platform_ideas(
    client: OpenAI,
    business: Business,
    profile: BusinessProfile | None,
    request: SocialGenerateRequest,
    review_snippets: Sequence[str],
    seed_ideas: Sequence[_IdeaPayload],
) -> List[_IdeaPayload]:
    allowed_platforms = set(request.platforms)
    grouped: DefaultDict[SocialPlatform, List[_IdeaPayload]] = defaultdict(list)
    for idea in seed_ideas:
        if idea.platform in allowed_platforms:
            grouped[idea.platform].append(idea)

    for platform in allowed_platforms:
        grouped.setdefault(platform, [])

    for platform in request.platforms:
        missing = request.ideas_per_platform - len(grouped[platform])
        attempts = 0
        while missing > 0 and attempts < 2:
            supplemental_request = request.model_copy(
                update={
                    "platforms": [platform],
                    "ideas_per_platform": missing,
                }
            )
            supplemental_ideas = _generate_ideas_from_request(
                client=client,
                business=business,
                profile=profile,
                request=supplemental_request,
                review_snippets=review_snippets,
                allowed_platforms={platform},
            )
            if not supplemental_ideas:
                attempts += 1
                continue

            grouped[platform].extend(supplemental_ideas)
            if len(grouped[platform]) > request.ideas_per_platform:
                grouped[platform] = grouped[platform][: request.ideas_per_platform]

            missing = request.ideas_per_platform - len(grouped[platform])
            attempts += 1

        if missing > 0:
            raise RuntimeError(
                f"AI generated only {request.ideas_per_platform - missing} "
                f"of {request.ideas_per_platform} ideas for {_enum_value(platform)}."
            )

    ordered: List[_IdeaPayload] = []
    for platform in request.platforms:
        ordered.extend(grouped[platform])
    return ordered


def _format_assets(assets: Sequence[SocialMediaAssetIn]) -> str:
    if not assets:
        return "- No specific assets provided. Suggest visuals we can capture easily."
    lines = []
    for asset in assets:
        label = asset.label or "Unnamed asset"
        url = asset.reference_url or ""
        if url:
            lines.append(f"- {label} ({url})")
        else:
            lines.append(f"- {label}")
    return "\n".join(lines)


def _system_prompt() -> str:
    return (
        "You are an elite short-form video strategist for local service businesses. "
        "Blend storytelling, sensory detail, and clear CTAs while staying authentic to the brand."
    )


def _extract_message_content(response) -> str:
    if not response.choices:
        raise RuntimeError("OpenAI did not return any content.")
    message = response.choices[0].message
    content = message.content if message else None
    if isinstance(content, list):
        combined: list[str] = []
        for part in content:
            if isinstance(part, dict):
                combined.append(part.get("text", ""))
            else:
                combined.append(getattr(part, "text", ""))
        content = "".join(combined)
    if not isinstance(content, str) or not content.strip():
        raise RuntimeError("OpenAI returned an empty response.")
    return content.strip()


def _parse_video_ideas(
    raw_text: str,
    request: SocialGenerateRequest,
    allowed_platforms: Set[SocialPlatform] | None = None,
) -> List[_IdeaPayload]:
    try:
        payload = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Unable to parse AI response: {exc}") from exc

    videos_payload = payload.get("videos")
    if not isinstance(videos_payload, list):
        raise RuntimeError("AI response did not include any videos.")

    allowed = allowed_platforms or set(request.platforms or [])
    counts = defaultdict(int)
    ideas: list[_IdeaPayload] = []
    for candidate in videos_payload:
        if not isinstance(candidate, dict):
            continue
        try:
            platform = _normalize_platform(candidate.get("platform"))
        except ValueError:
            continue
        if allowed and platform not in allowed:
            continue
        if counts[platform] >= request.ideas_per_platform:
            continue

        title = _require_str(candidate.get("title"), "title")
        hook = _require_str(candidate.get("hook"), "hook")
        caption = _require_str(candidate.get("caption"), "caption")
        cta = _require_str(candidate.get("cta"), "cta")
        script_beats = _normalize_string_list(candidate.get("script_beats")) or ["Intro", "Middle", "CTA"]
        suggested_assets = _normalize_string_list(candidate.get("suggested_assets"))
        duration_seconds = _normalize_duration(candidate.get("duration_seconds"))

        ideas.append(
            _IdeaPayload(
                platform=platform,
                title=title,
                hook=hook,
                script_beats=script_beats,
                suggested_assets=suggested_assets,
                caption=caption,
                cta=cta,
                duration_seconds=duration_seconds,
            )
        )
        counts[platform] += 1

    if not ideas:
        raise RuntimeError("AI response did not produce any usable ideas.")
    return ideas


def _normalize_platform(value) -> SocialPlatform:
    if isinstance(value, SocialPlatform):
        return value
    if isinstance(value, str):
        cleaned = value.strip().lower()
        for platform in SocialPlatform:
            if platform.value == cleaned:
                return platform
    raise ValueError("Invalid platform value.")


def _normalize_string_list(value) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        if not value.strip():
            return []
        parts = [segment.strip() for segment in value.split("\n") if segment.strip()]
        if parts:
            return parts
        return [value.strip()]
    return []


def _normalize_duration(value) -> int | None:
    if value is None:
        return None
    try:
        duration = int(float(value))
    except (TypeError, ValueError):
        return None
    return max(duration, 0)


def _require_str(value, field_name: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Missing {field_name}")
    return value.strip()


def _enum_value(value) -> str:
    if isinstance(value, Enum):
        return value.value
    return str(value)


def _extract_media_labels(assets: Sequence[SocialMediaAssetIn] | None) -> list[str] | None:
    if not assets:
        return None
    labels = [asset.label for asset in assets if asset.label]
    return labels or None


def analyze_media_asset(
    business: Business,
    request: SocialMediaAnalyzeRequest,
) -> SocialMediaAnalyzeResponse:
    client = _get_openai_client()
    fallback = SocialMediaAnalyzeResponse(label_suggestion="Food photo")
    context = request.context or getattr(business, "category", None) or "local business"
    media_url = str(request.url)

    try:
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            temperature=0.2,
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You analyze social media visuals for local businesses. "
                        "Return JSON with label_suggestion (friendly title), colors (hex strings), and tags (short nouns). "
                        "Keep between 2 and 5 colors."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        "Analyze this media asset and extract a concise label, palette, and topical tags.\n"
                        f"Business: {business.name}\n"
                        f"Vertical/context: {context}\n"
                        f"Media URL: {media_url}"
                    ),
                },
            ],
        )
        raw = _extract_message_content(response)
        parsed = json.loads(raw)
    except Exception as exc:
        logger.warning("Media analysis failed: %s", exc, exc_info=True)
        return fallback

    label = str(parsed.get("label_suggestion") or fallback.label_suggestion).strip() or fallback.label_suggestion
    colors = _coerce_unique_strings(parsed.get("colors"), max_items=5)
    tags = _coerce_unique_strings(parsed.get("tags"), max_items=6)

    normalized_colors: list[str] = []
    for value in colors:
        normalized = _normalize_color(value)
        if normalized:
            normalized_colors.append(normalized)
    return SocialMediaAnalyzeResponse(
        label_suggestion=label,
        colors=normalized_colors,
        tags=tags,
    )


def suggest_campaign_goals(
    business: Business,
    request: CampaignGoalsRequest,
) -> CampaignGoalsResponse:
    description = (request.description or "").strip()
    if not description:
        return CampaignGoalsResponse(goals=[])

    client = _get_openai_client()
    vertical = (request.vertical_type or getattr(business, "category", "") or "local business").strip()
    tags = ", ".join(request.media_tags[:6]) if request.media_tags else "None"

    try:
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            temperature=0.4,
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You help local businesses describe concise campaign goals. "
                        "Return strictly JSON with a `goals` array of 2-5 short phrases (max 8 words each)."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        "Suggest goal phrases for a social campaign.\n"
                        f"Business: {business.name}\n"
                        f"Vertical: {vertical}\n"
                        f"Campaign description: {description}\n"
                        f"Media tags: {tags}"
                    ),
                },
            ],
        )
        raw = _extract_message_content(response)
        parsed = json.loads(raw)
    except Exception as exc:
        logger.warning("Campaign goal suggestion failed: %s", exc, exc_info=True)
        return CampaignGoalsResponse(goals=[])

    goals = _coerce_unique_strings(parsed.get("goals"), max_items=5)
    return CampaignGoalsResponse(goals=goals)


def _coerce_unique_strings(value: Any, max_items: int = 5) -> list[str]:
    if not value:
        return []
    items: list[str] = []
    if isinstance(value, (list, tuple, set)):
        iterator = value
    else:
        iterator = [value]
    for candidate in iterator:
        if isinstance(candidate, str):
            cleaned = candidate.strip()
        else:
            cleaned = str(candidate).strip()
        if not cleaned:
            continue
        if cleaned in items:
            continue
        items.append(cleaned)
        if len(items) >= max_items:
            break
    return items


_COLOR_NAME_MAP = {
    "white": "#ffffff",
    "black": "#000000",
    "gray": "#808080",
    "grey": "#808080",
    "red": "#ef4444",
    "orange": "#f97316",
    "yellow": "#facc15",
    "green": "#22c55e",
    "teal": "#14b8a6",
    "blue": "#3b82f6",
    "navy": "#1d4ed8",
    "purple": "#8b5cf6",
    "violet": "#7c3aed",
    "pink": "#ec4899",
    "brown": "#92400e",
    "beige": "#f5f5dc",
    "gold": "#d4af37",
    "silver": "#c0c0c0",
}


def _normalize_color(value: str) -> str:
    candidate = (value or "").strip().lower()
    if not candidate:
        return ""
    if candidate in _COLOR_NAME_MAP:
        return _COLOR_NAME_MAP[candidate]
    if candidate.startswith("#"):
        hex_value = candidate.lstrip("#")
        if not hex_value:
            return ""
        if len(hex_value) in (3, 4):
            return f"#{hex_value[:3]}"
        return f"#{hex_value[:6]}"
    if candidate.startswith("rgb"):
        return candidate
    if len(candidate) <= 12:
        return _COLOR_NAME_MAP.get(candidate, candidate)
    return candidate[:32]


