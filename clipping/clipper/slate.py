"""The slate: the Moment Miner's picks for one source, checked before anything renders.

Checks that matter for a 10-20 clip batch:
- count is inside the campaign's target range
- every clip is inside the campaign's length limits
- clips don't overlap much (two clips of the same moment get one of them rejected as a duplicate)
- edges sit on word boundaries, with a little air, so nothing starts or ends mid-word
"""

from __future__ import annotations

DEFAULTS = {
    "min_clips": 10,
    "max_clips": 20,
    "min_seconds": 15,
    "max_seconds": 90,
    "max_overlap": 0.25,  # share of the shorter clip that may overlap another clip
    "lead_in": 0.15,  # seconds of air before the first word
    "tail": 0.35,  # seconds of air after the last word
}


def settings(campaign: dict) -> dict:
    out = dict(DEFAULTS)
    rules = campaign.get("rules", {})
    for k in DEFAULTS:
        if k in rules:
            out[k] = rules[k]
        elif k in campaign.get("target", {}):
            out[k] = campaign["target"][k]
    return out


def snap(clip: dict, words: list[dict], lead_in: float, tail: float, duration: float) -> dict:
    """Move start back to the start of the word it lands in, end forward to the end of its word."""
    s, e = float(clip["start"]), float(clip["end"])
    inside = [w for w in words if w["e"] > s and w["s"] < e]
    if inside:
        s = min(s, inside[0]["s"]) if inside[0]["s"] < s else inside[0]["s"]
        e = max(e, inside[-1]["e"]) if inside[-1]["e"] > e else inside[-1]["e"]
    s = max(0.0, s - lead_in)
    e = min(duration or e + tail, e + tail)
    clip = dict(clip)
    clip["start"], clip["end"] = round(s, 3), round(e, 3)
    return clip


def overlap(a: dict, b: dict) -> float:
    inter = min(a["end"], b["end"]) - max(a["start"], b["start"])
    if inter <= 0:
        return 0.0
    shorter = min(a["end"] - a["start"], b["end"] - b["start"])
    return inter / shorter if shorter > 0 else 1.0


def check(briefs: dict, transcript: dict, campaign: dict) -> tuple[dict, list[str], list[str]]:
    """Return (snapped briefs, errors, warnings). Errors block render; warnings go to the human."""
    cfg = settings(campaign)
    words = transcript.get("words", [])
    dur = transcript.get("duration") or 0
    errors, warnings = [], []
    clips = [snap(c, words, cfg["lead_in"], cfg["tail"], dur) for c in briefs.get("clips", [])]

    ids = [c.get("id") for c in clips]
    if len(set(ids)) != len(ids) or None in ids:
        errors.append("every clip needs a unique id")

    n = len(clips)
    if n < cfg["min_clips"]:
        errors.append(f"{n} clips, target is at least {cfg['min_clips']}: mine more candidates")
    if n > cfg["max_clips"]:
        errors.append(f"{n} clips, target is at most {cfg['max_clips']}: cut the weakest")

    for c in clips:
        length = c["end"] - c["start"]
        if c["start"] >= c["end"]:
            errors.append(f"{c['id']}: start is after end")
            continue
        if length < cfg["min_seconds"]:
            errors.append(f"{c['id']}: {length:.1f}s is under the {cfg['min_seconds']}s minimum")
        if length > cfg["max_seconds"]:
            errors.append(f"{c['id']}: {length:.1f}s is over the {cfg['max_seconds']}s maximum")
        if dur and c["end"] > dur + 0.5:
            errors.append(f"{c['id']}: ends at {c['end']:.1f}s, past the source end ({dur:.1f}s)")
        for field in ("hook", "caption"):
            if not str(c.get(field, "")).strip():
                errors.append(f"{c['id']}: missing {field}")

    ordered = sorted(clips, key=lambda c: c["start"])
    for i, a in enumerate(ordered):
        for b in ordered[i + 1:]:
            if b["start"] >= a["end"]:
                break
            ov = overlap(a, b)
            if ov > cfg["max_overlap"]:
                errors.append(f"{a['id']} and {b['id']} overlap {ov:.0%}: likely a duplicate, keep one")
            elif ov > 0:
                warnings.append(f"{a['id']} and {b['id']} overlap {ov:.0%}")

    for c in clips:
        if len(str(c.get("hook", "")).strip()) > 22:
            warnings.append(f"{c['id']}: title is {len(c['hook'].strip())} characters, will be squeezed to fit (aim for 18 or fewer)")

    hooks = [str(c.get("hook", "")).strip().lower() for c in clips]
    dupes = {h for h in hooks if h and hooks.count(h) > 1}
    for h in dupes:
        warnings.append(f"hook used more than once: {h!r}")

    out = dict(briefs)
    out["clips"] = clips
    return out, errors, warnings
