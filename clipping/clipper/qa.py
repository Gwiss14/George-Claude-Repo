"""QA: check every rendered clip against the campaign's written rules.

Content Rewards brands may only reject for a requirement written in the brief, so the
brief's requirements are encoded in campaign.json "rules" and checked here, clip by clip.
Hard fails block the clip from the posting pack; warnings go to the human.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

from .render import probe


def loudness(path: Path) -> float | None:
    res = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    m = re.findall(r"I:\s*(-?\d+(?:\.\d+)?) LUFS", res.stderr)
    return float(m[-1]) if m else None


def full_caption(clip: dict, rules: dict) -> str:
    """The text to paste as the post caption: caption, required mentions/tags, hashtags."""
    parts = [str(clip.get("caption", "")).strip()]
    extra = []
    for tag in rules.get("required_mentions", []) + rules.get("required_tags", []):
        if tag.lower() not in parts[0].lower():
            extra.append(tag)
    tags = [h for h in clip.get("hashtags", []) if h.lower() not in parts[0].lower() and h not in extra]
    tail = " ".join(extra + tags).strip()
    return (parts[0] + ("\n\n" + tail if tail else "")).strip()


def check_text(clip: dict, rules: dict) -> tuple[list[str], list[str]]:
    fails, warns = [], []
    cap = full_caption(clip, rules)
    low = cap.lower() + " " + str(clip.get("hook", "")).lower()
    for must in rules.get("caption_must_include", []):
        if must.lower() not in cap.lower():
            fails.append(f"caption is missing required text {must!r}")
    for bad in rules.get("banned_terms", []):
        if re.search(r"\b" + re.escape(bad.lower()) + r"\b", low):
            fails.append(f"uses banned term {bad!r}")
    max_tags = rules.get("max_hashtags")
    if max_tags is not None and cap.count("#") > max_tags:
        fails.append(f"{cap.count('#')} hashtags, brief allows {max_tags}")
    if len(cap) > rules.get("max_caption_chars", 2200):
        fails.append(f"caption is {len(cap)} characters, limit {rules.get('max_caption_chars', 2200)}")
    if not str(clip.get("hook", "")).strip():
        warns.append("no on-screen hook")
    return fails, warns


def check_clip(file: Path, clip: dict, rules: dict) -> dict:
    fails, warns = check_text(clip, rules)
    if not file.exists():
        return {"id": clip["id"], "pass": False, "fails": ["not rendered"] + fails, "warnings": warns}
    info = probe(file)
    lo, hi = rules.get("min_seconds", 0), rules.get("max_seconds", 10_000)
    if info["duration"] < lo - 0.25:
        fails.append(f"{info['duration']:.1f}s is under the {lo}s minimum")
    if info["duration"] > hi + 0.25:
        fails.append(f"{info['duration']:.1f}s is over the {hi}s maximum")
    if (info["width"], info["height"]) != (1080, 1920):
        fails.append(f"{info['width']}x{info['height']}, expected 1080x1920")
    if not info["has_audio"]:
        (fails if rules.get("require_audio", True) else warns).append("no audio track")
    if info["fps"] and info["fps"] < 24:
        warns.append(f"{info['fps']} fps")
    max_mb = rules.get("max_file_mb", 287)
    if info["size_mb"] > max_mb:
        fails.append(f"{info['size_mb']} MB, over {max_mb} MB")
    lufs = loudness(file) if info["has_audio"] else None
    if lufs is not None and not (-18 <= lufs <= -10):
        warns.append(f"loudness {lufs:.1f} LUFS, aim for about -14")
    return {"id": clip["id"], "pass": not fails, "fails": fails, "warnings": warns,
            "duration": round(info["duration"], 2), "lufs": lufs, "size_mb": info["size_mb"]}
