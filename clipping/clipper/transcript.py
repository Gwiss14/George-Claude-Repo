"""Transcript loading and normalisation.

Every source ends up as transcript.json:
    {"source": str, "duration": float,
     "words": [{"w": str, "s": float, "e": float}, ...],
     "segments": [{"s": float, "e": float, "text": str}, ...]}

Word timings drive three things: snapping clip edges so no clip starts or ends
mid-word, the word-by-word captions, and the chunk files the Moment Miner reads.
"""

from __future__ import annotations

import json
import re
from pathlib import Path


def _ts(t: str) -> float:
    parts = t.replace(",", ".").split(":")
    secs = 0.0
    for p in parts:
        secs = secs * 60 + float(p)
    return secs


def parse_json3(data: dict) -> list[dict]:
    """YouTube json3 subtitles (yt-dlp --sub-format json3). Auto-captions carry per-word offsets."""
    words = []
    for ev in data.get("events", []):
        segs = ev.get("segs")
        if not segs or "tStartMs" not in ev:
            continue
        start = ev["tStartMs"] / 1000
        dur = ev.get("dDurationMs", 0) / 1000
        for seg in segs:
            text = seg.get("utf8", "").strip()
            if not text:
                continue
            s = start + seg.get("tOffsetMs", 0) / 1000
            for piece in text.split():
                words.append({"w": piece, "s": round(s, 3), "e": None, "_end": start + dur})
    # A word ends where the next begins, or at its event end, capped at 1.2 s.
    for i, w in enumerate(words):
        nxt = words[i + 1]["s"] if i + 1 < len(words) else w["_end"]
        end = min(nxt, w["_end"]) if nxt > w["s"] else w["_end"]
        w["e"] = round(min(max(end, w["s"] + 0.08), w["s"] + 1.2), 3)
        del w["_end"]
    return words


_VTT_TIME = re.compile(r"(\d+:\d{2}:\d{2}[.,]\d{3}|\d{2}:\d{2}[.,]\d{3})\s*-->\s*(\d+:\d{2}:\d{2}[.,]\d{3}|\d{2}:\d{2}[.,]\d{3})")
_INLINE = re.compile(r"<(\d{2}:\d{2}:\d{2}\.\d{3})>")


def parse_vtt(text: str) -> list[dict]:
    """WebVTT or SRT. Uses inline <hh:mm:ss.mmm> word stamps when present, else spreads words evenly over the cue."""
    words: list[dict] = []
    last_text = ""
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        m = _VTT_TIME.search(lines[i])
        if not m:
            i += 1
            continue
        cs, ce = _ts(m.group(1)), _ts(m.group(2))
        i += 1
        body = []
        while i < len(lines) and lines[i].strip():
            body.append(lines[i])
            i += 1
        raw = " ".join(body)
        if _INLINE.search(raw):
            # Rolling auto-captions: only the line with inline stamps is new speech.
            stamped = [b for b in body if _INLINE.search(b)] or body
            raw = " ".join(stamped)
            pieces = re.split(r"(<\d{2}:\d{2}:\d{2}\.\d{3}>)", raw)
            t = cs
            for p in pieces:
                im = _INLINE.fullmatch(p)
                if im:
                    t = _ts(im.group(1))
                    continue
                for w in re.sub(r"<[^>]+>", "", p).split():
                    words.append({"w": w, "s": round(t, 3), "e": None})
        else:
            clean = re.sub(r"<[^>]+>", "", raw).strip()
            if not clean or clean == last_text:
                continue
            # Drop text repeated from the previous cue (rolling captions without stamps).
            if last_text and clean.startswith(last_text):
                clean = clean[len(last_text):].strip()
            last_text = re.sub(r"<[^>]+>", "", raw).strip()
            toks = clean.split()
            if not toks:
                continue
            step = (ce - cs) / len(toks)
            for k, w in enumerate(toks):
                words.append({"w": w, "s": round(cs + k * step, 3), "e": round(cs + (k + 1) * step, 3)})
    for k, w in enumerate(words):
        if w["e"] is None:
            nxt = words[k + 1]["s"] if k + 1 < len(words) else w["s"] + 0.4
            w["e"] = round(min(max(nxt, w["s"] + 0.08), w["s"] + 1.2), 3)
    return words


def segments_from_words(words: list[dict], max_gap: float = 0.7, max_len: float = 12.0) -> list[dict]:
    """Group words into sentence-ish segments: split on end punctuation, pauses, or length."""
    segs, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        end_punct = w["w"].endswith((".", "?", "!"))
        gap = (nxt["s"] - w["e"]) if nxt else 99
        if nxt is None or end_punct or gap > max_gap or (w["e"] - cur[0]["s"]) > max_len:
            segs.append({"s": cur[0]["s"], "e": cur[-1]["e"], "text": " ".join(x["w"] for x in cur)})
            cur = []
    return segs


_TAG = re.compile(r"^\[[a-z ]+\][.,!?]*$", re.I)


def clean_words(words: list[dict]) -> list[dict]:
    """Drop caption artefacts that must never reach the screen.

    YouTube auto-captions mark speaker changes with '>>', sounds with '[laughter]' / '[music]',
    and bleep swear words as '[ __ ]' (three tokens). The bleep becomes '****' so the caption
    keeps its rhythm; the rest is dropped.
    """
    out, i = [], 0
    while i < len(words):
        t = words[i]["w"].strip()
        if t == "[" and i + 2 < len(words) and words[i + 1]["w"] == "__" and words[i + 2]["w"].startswith("]"):
            tail = words[i + 2]["w"][1:]
            out.append({"w": "****" + tail, "s": words[i]["s"], "e": words[i + 2]["e"]})
            i += 3
            continue
        if t in (">>", "&gt;&gt;") or _TAG.match(t) or not t:
            i += 1
            continue
        # a tag glued to a word, e.g. "[laughter]relationship"
        t2 = re.sub(r"\[[a-z ]+\]", "", t, flags=re.I).strip()
        if t2:
            out.append({**words[i], "w": t2})
        i += 1
    return out


def build(words: list[dict], source: str, duration: float | None = None) -> dict:
    words = clean_words([w for w in words if w["w"].strip()])
    words.sort(key=lambda w: w["s"])
    return {
        "source": source,
        "duration": duration if duration is not None else (words[-1]["e"] if words else 0.0),
        "words": words,
        "segments": segments_from_words(words),
    }


def load_subtitles(path: Path) -> list[dict]:
    text = path.read_text(encoding="utf-8", errors="replace")
    if path.suffix == ".json3" or text.lstrip().startswith("{"):
        return parse_json3(json.loads(text))
    return parse_vtt(text)


def whisper_words(media: Path, model: str = "small") -> list[dict]:
    """Word timestamps with faster-whisper (pip install faster-whisper). Needs the model download once."""
    from faster_whisper import WhisperModel  # optional dependency

    m = WhisperModel(model, device="auto", compute_type="auto")
    segments, _ = m.transcribe(str(media), word_timestamps=True, vad_filter=True)
    out = []
    for seg in segments:
        for w in seg.words or []:
            out.append({"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)})
    return out


def fmt(t: float) -> str:
    m, s = divmod(t, 60)
    h, m = divmod(int(m), 60)
    return f"{h}:{m:02d}:{s:04.1f}" if h else f"{m:02d}:{s:04.1f}"


def write_chunks(tr: dict, out_dir: Path, minutes: float = 8.0) -> list[Path]:
    """Split the transcript into readable files of ~`minutes` each, one timestamped segment per line.

    Chunks overlap by one minute so a moment that straddles a boundary is seen whole.
    """
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.md"):
        old.unlink()
    span, overlap = minutes * 60, 60.0
    total = tr["duration"] or (tr["segments"][-1]["e"] if tr["segments"] else 0)
    paths, start, n = [], 0.0, 1
    while start < total or n == 1:
        end = start + span
        lines = [f"[{fmt(s['s'])}–{fmt(s['e'])}] {s['text']}" for s in tr["segments"] if s["e"] > start and s["s"] < end]
        p = out_dir / f"{n:02d}.md"
        p.write_text(f"# Chunk {n}: {fmt(start)} – {fmt(min(end, total))}\n\n" + "\n".join(lines) + "\n", encoding="utf-8")
        paths.append(p)
        if end >= total:
            break
        start, n = end - overlap, n + 1
    return paths
