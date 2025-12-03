from __future__ import annotations

import logging
import shutil
import textwrap
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Sequence
from urllib.parse import urlparse

import httpx
import numpy as np
from moviepy.editor import (
    AudioFileClip,
    CompositeAudioClip,
    CompositeVideoClip,
    ImageClip,
    VideoFileClip,
    concatenate_videoclips,
)
from moviepy.video.fx import all as vfx
from openai import OpenAI
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy.orm import Session
from supabase import Client, create_client

from app.config import Settings
from app.models import MediaAsset, SocialVideo, SocialVideoIdea

logger = logging.getLogger(__name__)


@dataclass
class VideoScene:
    image_url: str
    text: Optional[str]
    duration: float


@dataclass
class VideoRenderConfig:
    width: int = 1080
    height: int = 1920
    fps: int = 30
    background_music_path: Optional[Path] = None
    style: str = "clean"
    tts_path: Optional[Path] = None


_DEFAULT_SCENE_DURATION = 3.5
_MAX_SCENE_DURATION = 6.0
_MIN_SCENE_DURATION = 2.5
_STOCK_IMAGES: dict[str, list[str]] = {
    "clean": [
        "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=1080&q=80",
        "https://images.unsplash.com/photo-1470309864661-68328b2cd0a5?auto=format&fit=crop&w=1080&q=80",
        "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=1080&q=80",
    ],
    "bold_titles": [
        "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=1080&q=80",
        "https://images.unsplash.com/photo-1506086679524-493c64fdfaa6?auto=format&fit=crop&w=1080&q=80",
        "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1080&q=80",
    ],
    "chill": [
        "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=1080&q=80",
        "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1080&q=80",
        "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=1080&q=80",
    ],
    "default": [
        "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1080&q=80",
        "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=1080&q=80",
    ],
}
_FONT_CANDIDATES = [
    "/System/Library/Fonts/SFNSDisplay.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/Library/Fonts/Arial Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
]
_supabase_client: Client | None = None


def build_video_timeline_for_idea(
    idea: SocialVideoIdea,
    media_assets: Sequence[MediaAsset],
    style: str = "clean",
    stock_broll_enabled: bool = False,
) -> List[VideoScene]:
    beats = idea.script_beats or []
    if not beats and idea.hook:
        beats = [idea.hook]
    if not beats:
        beats = ["Showcase what makes us different", "Highlight experience", "End with CTA"]

    scenes: List[VideoScene] = []
    assets = [asset for asset in media_assets if asset.public_url]
    asset_count = len(assets)

    if asset_count == 0 and not stock_broll_enabled:
        logger.warning("No uploaded media assets for idea %s; using placeholder scenes.", idea.id)

    for idx, beat in enumerate(beats):
        if asset_count > 0:
            asset = assets[idx % asset_count]
            image_url = asset.public_url
        elif stock_broll_enabled:
            image_url = _pick_stock_placeholder(style, idx)
        else:
            image_url = _pick_stock_placeholder("default", idx)
        scenes.append(
            VideoScene(
                image_url=image_url,
                text=beat,
                duration=_estimate_scene_duration(beat),
            )
        )
    return scenes


def render_video_from_scenes(
    scenes: Sequence[VideoScene],
    config: VideoRenderConfig,
    output_path: str | Path,
    *,
    settings: Settings,
) -> None:
    if not scenes:
        raise ValueError("At least one scene is required to render a video.")

    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    working_dir = destination.parent / "_frames"
    working_dir.mkdir(exist_ok=True)

    image_paths: list[Path] = []
    clips: list[CompositeVideoClip] = []
    audio_clips: list[AudioFileClip] = []

    try:
        with httpx.Client(timeout=20.0, follow_redirects=True) as client:
            for idx, scene in enumerate(scenes):
                local_path = working_dir / f"scene_{idx}.png"
                _download_image(scene.image_url, local_path, client, settings)
                image_paths.append(local_path)

        for idx, (scene, image_path) in enumerate(zip(scenes, image_paths)):
            base_clip = ImageClip(str(image_path)).set_duration(scene.duration)
            base_clip = _resize_and_crop(base_clip, config.width, config.height)
            base_clip = _apply_ken_burns(base_clip, scene.duration)
            overlays = [base_clip]
            if scene.text:
                overlays.append(_build_text_overlay(scene.text, scene.duration, config))
            composite = CompositeVideoClip(overlays, size=(config.width, config.height))
            clips.append(composite)

        video = concatenate_videoclips(clips, method="compose")
        audio_mix = _build_audio_track(video.duration, config)
        if audio_mix:
            audio_clips = audio_mix
            video = video.set_audio(CompositeAudioClip(audio_mix))

        temp_audio = destination.with_suffix(".temp-audio.m4a")
        video.write_videofile(
            str(destination),
            fps=config.fps,
            codec="libx264",
            audio_codec="aac",
            preset="medium",
            threads=2,
            temp_audiofile=str(temp_audio),
            remove_temp=True,
            logger=None,
        )
    finally:
        for clip in clips:
            clip.close()
        for audio in audio_clips:
            audio.close()
        shutil.rmtree(working_dir, ignore_errors=True)


def synthesize_tts_for_idea(
    idea: SocialVideoIdea,
    settings: Settings,
    output_path: str | Path,
) -> None:
    narration = _build_narration_text(idea)
    if not narration:
        raise RuntimeError("Unable to build narration text for the provided idea.")

    client = _get_openai_client(settings)
    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)

    try:
        with client.audio.speech.with_streaming_response.create(
            model="gpt-4o-mini-tts",
            voice="alloy",
            input=narration,
            format="mp3",
        ) as response:
            response.stream_to_file(destination)
    except Exception as exc:
        raise RuntimeError(f"OpenAI TTS request failed: {exc}") from exc


def generate_social_video(
    db: Session,
    video: SocialVideo,
    idea: SocialVideoIdea,
    media_assets: Sequence[MediaAsset],
    settings: Settings,
    temp_dir: Path,
) -> tuple[Optional[str], Optional[str]]:
    temp_dir.mkdir(parents=True, exist_ok=True)
    work_dir = temp_dir / str(video.id)
    work_dir.mkdir(parents=True, exist_ok=True)

    try:
        scenes = build_video_timeline_for_idea(
            idea=idea,
            media_assets=media_assets,
            style=video.style or "clean",
            stock_broll_enabled=video.stock_broll_enabled,
        )
        width, height = _dimensions_for_aspect(video.aspect_ratio)
        config = VideoRenderConfig(
            width=width,
            height=height,
            style=video.style or "clean",
            background_music_path=_resolve_background_music(settings),
        )

        tts_path: Optional[Path] = None
        if video.tts_enabled:
            tts_path = work_dir / "voiceover.mp3"
            try:
                synthesize_tts_for_idea(idea=idea, settings=settings, output_path=tts_path)
                config.tts_path = tts_path
            except Exception as exc:
                logger.warning("TTS synthesis failed for video %s: %s", video.id, exc, exc_info=True)
                tts_path = None
                config.tts_path = None

        output_path = work_dir / "rendered.mp4"
        render_video_from_scenes(
            scenes=scenes,
            config=config,
            output_path=output_path,
            settings=settings,
        )

        thumbnail_path = work_dir / "thumbnail.jpg"
        _generate_thumbnail(output_path, thumbnail_path)

        video_url = _upload_file_to_supabase(
            file_path=output_path,
            settings=settings,
            business_id=video.business_id,
            video_id=str(video.id),
            suffix="video",
            content_type="video/mp4",
        )
        thumbnail_url = _upload_file_to_supabase(
            file_path=thumbnail_path,
            settings=settings,
            business_id=video.business_id,
            video_id=str(video.id),
            suffix="thumbnail",
            content_type="image/jpeg",
        )

        video.storage_url = video_url
        video.thumbnail_url = thumbnail_url
        db.add(video)
        db.flush()
        return video_url, thumbnail_url
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


def _build_audio_track(duration: float, config: VideoRenderConfig) -> list[AudioFileClip]:
    clips: list[AudioFileClip] = []
    if config.background_music_path and config.background_music_path.exists():
        music_clip = AudioFileClip(str(config.background_music_path)).volumex(0.25)
        music_clip = music_clip.set_duration(duration)
        clips.append(music_clip)
    if config.tts_path and config.tts_path.exists():
        tts_clip = AudioFileClip(str(config.tts_path)).volumex(1.0)
        clips.append(tts_clip)
    return clips


def _estimate_scene_duration(text: Optional[str]) -> float:
    if not text:
        return _DEFAULT_SCENE_DURATION
    words = len(text.split())
    duration = words * 0.4
    return max(_MIN_SCENE_DURATION, min(_MAX_SCENE_DURATION, duration))


def _pick_stock_placeholder(style: str, index: int) -> str:
    choices = _STOCK_IMAGES.get(style) or _STOCK_IMAGES["default"]
    return choices[index % len(choices)]


def _download_image(url: str, destination: Path, client: httpx.Client, settings: Settings) -> None:
    if url.startswith("http://") or url.startswith("https://"):
        try:
            response = client.get(url)
            response.raise_for_status()
            destination.write_bytes(response.content)
            return
        except httpx.HTTPError as exc:
            logger.warning("HTTP download failed for %s: %s", url, exc)
            if _download_supabase_file(url, destination, settings):
                return
            raise

    source = Path(url.replace("file://", ""))
    if not source.exists():
        raise FileNotFoundError(f"Unable to locate media asset at {url}")
    shutil.copyfile(source, destination)


def _download_supabase_file(url: str, destination: Path, settings: Settings) -> bool:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        return False
    parsed = urlparse(url)
    marker = "/storage/v1/object/"
    if marker not in parsed.path:
        return False
    suffix = parsed.path.split(marker, 1)[1]
    parts = suffix.split("/", 3)
    if len(parts) < 3:
        return False
    if parts[0] in {"public", "signed", "authenticated"}:
        if len(parts) < 4:
            return False
        bucket = parts[1]
        object_path = "/".join(parts[2:])
    else:
        bucket = parts[0]
        object_path = "/".join(parts[1:])
    if not bucket or not object_path:
        return False
    try:
        client = _get_supabase_client(settings)
        file_bytes = client.storage.from_(bucket).download(object_path)
    except Exception as exc:  # pragma: no cover - depends on Supabase API
        logger.warning("Supabase download failed for %s: %s", object_path, exc)
        return False
    destination.write_bytes(file_bytes)
    return True


def _resize_and_crop(clip: ImageClip, width: int, height: int) -> ImageClip:
    clip = clip.fx(vfx.resize, height=height)
    if clip.w < width:
        clip = clip.fx(vfx.resize, width=width)
    x_center = clip.w / 2
    y_center = clip.h / 2
    return clip.fx(vfx.crop, width=width, height=height, x_center=x_center, y_center=y_center)


def _apply_ken_burns(clip: ImageClip, duration: float) -> ImageClip:
    zoom_strength = 0.05
    return clip.fx(
        vfx.resize,
        lambda t: 1 + zoom_strength * (t / max(duration, 0.01)),
    )


def _build_text_overlay(text: str, duration: float, config: VideoRenderConfig) -> ImageClip:
    overlay_height = 220
    padding = 32
    canvas = Image.new("RGBA", (config.width, overlay_height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    font = _load_font(48 if config.width >= 1080 else 36)
    max_chars = max(24, int(config.width / 30))
    lines = textwrap.wrap(text, width=max_chars)

    draw.rectangle(
        [(0, 0), (config.width, overlay_height)],
        fill=(0, 0, 0, 140),
    )
    y = padding // 2
    for line in lines:
        bbox = draw.textbbox((0, 0), line, font=font)
        line_width = bbox[2] - bbox[0]
        line_height = bbox[3] - bbox[1]
        draw.text(
            ((config.width - line_width) / 2, y),
            line,
            font=font,
            fill=(255, 255, 255, 255),
        )
        y += line_height + 6

    array = np.array(canvas)
    overlay = ImageClip(array, ismask=False).set_duration(duration)
    overlay = overlay.set_position(("center", config.height - overlay_height - padding))
    return overlay


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in _FONT_CANDIDATES:
        path = Path(candidate)
        if path.exists():
            try:
                return ImageFont.truetype(str(path), size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def _build_narration_text(idea: SocialVideoIdea) -> str:
    beats = idea.script_beats or []
    if not beats and idea.hook:
        beats = [idea.hook]
    return "\n\n".join(beats).strip()


def _dimensions_for_aspect(aspect_ratio: Optional[str]) -> tuple[int, int]:
    normalized = (aspect_ratio or "9:16").strip()
    if normalized in {"16:9", "horizontal"}:
        return 1920, 1080
    if normalized in {"1:1", "square"}:
        return 1080, 1080
    return 1080, 1920


def _resolve_background_music(settings: Settings) -> Optional[Path]:
    if not settings.SOCIAL_VIDEO_BACKGROUND_MUSIC_PATH:
        return None
    candidate = Path(settings.SOCIAL_VIDEO_BACKGROUND_MUSIC_PATH)
    if candidate.exists():
        return candidate
    logger.warning("Configured background music path %s does not exist.", candidate)
    return None


def _generate_thumbnail(video_path: Path, thumbnail_path: Path) -> None:
    with VideoFileClip(str(video_path)) as clip:
        frame = clip.get_frame(0)
        image = Image.fromarray(frame)
        thumbnail_path.parent.mkdir(parents=True, exist_ok=True)
        image.save(thumbnail_path, format="JPEG", quality=90)


def _upload_file_to_supabase(
    *,
    file_path: Path,
    settings: Settings,
    business_id: int,
    video_id: str,
    suffix: str,
    content_type: str,
) -> str:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError("Supabase Storage is not configured.")

    client = _get_supabase_client(settings)
    bucket = settings.SUPABASE_STORAGE_BUCKET
    prefix = settings.SOCIAL_VIDEO_STORAGE_FOLDER.rstrip("/")
    storage_key = f"{prefix}/{business_id}/{video_id}_{suffix}{file_path.suffix}"

    file_options = {
        "content-type": content_type,
        "upsert": True,
    }

    file_bytes = file_path.read_bytes()
    response = client.storage.from_(bucket).upload(storage_key, file_bytes, file_options=file_options)
    error = getattr(response, "error", None)
    if error:
        raise RuntimeError(f"Supabase upload failed: {error}")

    public_url_data = client.storage.from_(bucket).get_public_url(storage_key)
    if isinstance(public_url_data, str):
        public_url = public_url_data
    else:
        public_url = public_url_data.get("publicUrl")
    if not public_url:
        raise RuntimeError("Unable to derive public URL from Supabase response.")
    return public_url


def _get_openai_client(settings: Settings) -> OpenAI:
    if not settings.OPENAI_API_KEY:
        raise RuntimeError("OpenAI API key is not configured.")
    return OpenAI(api_key=settings.OPENAI_API_KEY)


def _get_supabase_client(settings: Settings) -> Client:
    global _supabase_client
    if _supabase_client is not None:
        return _supabase_client
    _supabase_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
    return _supabase_client

