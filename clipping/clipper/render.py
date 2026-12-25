"""Render a slate to 1080x1920 clips: cut, reframe, burn captions and hook, normalise loudness.

One ASS subtitle file per clip carries the title (top, whole clip) and the captions
(white caps, a few words at a time, below the video band). ffmpeg runs with
the clip folder as its working directory so the ass filter needs no path escaping.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

W, H = 1080, 1920

STYLE = {
    # Defaults reproduce the reference clip (clipping/docs/reference.png):
    # blurred fill, zoomed source band, yellow title on top all clip, white caps captions below the band.
    "font": "Inter Black",
    "title_font": "Inter Black",
    "title_size": 96,
    "title_colour": "&H0000E1FF&",  # ASS is &HAABBGGRR: this is #FFE100 yellow
    "title_y": 221,  # px centre of the title line
    "title_seconds": None,  # None = whole clip, like the reference
    "title_uppercase": False,
    "caption_size": 88,
    "caption_colour": "&H00FFFFFF&",
    "highlight": None,  # e.g. "&H0000E5FF&" to colour the word being spoken
    "caption_y": 1330,  # px centre of the caption line, below the video band
    "words_per_line": 3,
    "uppercase": True,
    "censor": True,  # F*** instead of the word, which keeps clips monetisable
    "title_fit_chars": 17,  # longer titles are squeezed to stay inside the phone-safe width (~860 px)
    "caption_fit_chars": 18,
    "fg_aspect": 1.47,  # width/height of the source band: 16:9 cropped a little at the sides
    "fg_top": 384,  # px from the top where the band starts
    "crop_bottom": 0.0,  # share of the source height to drop from the bottom (burned-in logos/lower thirds)
    "bg_blur": 28,
}

PROFANITY = {"fuck", "fucking", "fucked", "fucker", "motherfucker", "shit", "shitty", "bitch", "bitches",
             "cunt", "dick", "pussy", "asshole", "bastard", "nigga", "nigger", "faggot", "retard", "whore", "slut"}


def censor(word: str) -> str:
    core = word.strip(".,!?;:\"'()").lower()
    if core in PROFANITY or any(core.startswith(p) for p in ("fuck", "shit")):
        i = word.lower().index(core[0])
        return word[: i + 1] + "*" * 3 + word[i + len(core):]
    return word


def probe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout
    data = json.loads(out)
    v = next((s for s in data["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in data["streams"] if s["codec_type"] == "audio"), None)
    fps = 0.0
    if v and v.get("avg_frame_rate", "0/0") != "0/0":
        n, d = v["avg_frame_rate"].split("/")
        fps = float(n) / float(d) if float(d) else 0.0
    return {
        "width": int(v["width"]) if v else 0,
        "height": int(v["height"]) if v else 0,
        "fps": round(fps, 2),
        "duration": float(data["format"].get("duration", 0)),
        "has_audio": a is not None,
        "size_mb": round(int(data["format"].get("size", 0)) / 1e6, 2),
    }


def _ass_time(t: float) -> str:
    t = max(0.0, t)
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def fit(text: str, limit: int) -> str:
    """ASS scale override so a line longer than `limit` characters stays inside the safe width."""
    n = len(text)
    if n <= limit:
        return ""
    pct = max(60, int(limit / n * 100))
    return f"\\fscx{pct}\\fscy{pct}"


def _esc(text: str) -> str:
    return text.replace("\\", "").replace("{", "(").replace("}", ")").replace("\n", " ")


def ass_for_clip(clip: dict, words: list[dict], style: dict | None = None) -> str:
    st = {**STYLE, **(style or {})}
    s0, s1 = clip["start"], clip["end"]
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{st['font']},{st['caption_size']},{st['caption_colour']},{st['caption_colour']},&H00000000&,&H99000000&,-1,0,0,0,100,100,2,0,1,8,3,5,50,50,0,1
Style: Title,{st['title_font']},{st['title_size']},{st['title_colour']},{st['title_colour']},&H00000000&,&H99000000&,-1,0,0,0,100,100,2,0,1,7,4,5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    title = _esc(str(clip.get("hook", "")).strip())
    if st["title_uppercase"]:
        title = title.upper()
    if title:
        tend = (s1 - s0) if st["title_seconds"] is None else min(st["title_seconds"], s1 - s0)
        events.append(f"Dialogue: 1,{_ass_time(0)},{_ass_time(tend)},Title,,0,0,0,,{{\\an5\\pos({W // 2},{st['title_y']}){fit(title, st['title_fit_chars'])}}}{title}")

    if clip.get("captions", True):
        ws = [w for w in words if w["e"] > s0 and w["s"] < s1]
        n = max(1, int(st["words_per_line"]))
        pos0 = f"\\an5\\pos({W // 2},{st['caption_y']})"
        def show(w):
            t = censor(w["w"]) if st["censor"] else w["w"]
            t = t.strip(".,;:!?\"") or t  # reference captions carry no punctuation
            return _esc(t.upper() if st["uppercase"] else t)

        # Lines of up to n words, also broken before they pass caption_fit_chars,
        # so a run of long words becomes two quick lines instead of one squeezed one.
        groups, cur = [], []
        for w in ws:
            if cur and (len(cur) == n or len(" ".join(show(x) for x in cur + [w])) > st["caption_fit_chars"]):
                groups.append(cur)
                cur = []
            cur.append(w)
        if cur:
            groups.append(cur)
        for gi, group in enumerate(groups):
            toks = [show(w) for w in group]
            pos = "{" + pos0 + fit(" ".join(toks), st["caption_fit_chars"]) + "}"
            nxt_group = groups[gi + 1][0]["s"] if gi + 1 < len(groups) else group[-1]["e"]
            if st["highlight"]:
                # one event per word, spoken word coloured
                for k, w in enumerate(group):
                    start = max(w["s"], s0) - s0
                    nxt = group[k + 1]["s"] if k + 1 < len(group) else nxt_group
                    end = min(max(w["e"], min(nxt, w["e"] + 0.5)), s1) - s0
                    if end <= start:
                        continue
                    parts = [f"{{\\c{st['highlight']}}}{t}{{\\c{st['caption_colour']}}}" if j == k else t
                             for j, t in enumerate(toks)]
                    events.append(f"Dialogue: 0,{_ass_time(start)},{_ass_time(end)},Cap,,0,0,0,,{pos}{' '.join(parts)}")
            else:
                # whole group on screen from its first word until the next group (max +0.5s of silence)
                start = max(group[0]["s"], s0) - s0
                end = min(max(group[-1]["e"], min(nxt_group, group[-1]["e"] + 0.5)), s1) - s0
                if end > start:
                    events.append(f"Dialogue: 0,{_ass_time(start)},{_ass_time(end)},Cap,,0,0,0,,{pos}{' '.join(toks)}")
    return head + "\n".join(events) + "\n"


def video_filter(src_w: int, src_h: int, clip: dict, style: dict | None = None) -> str:
    st = {**STYLE, **(style or {})}
    mode = clip.get("reframe", "stack")
    if mode == "stack":
        # The reference look: blurred full-frame fill, source band across the full width, text above and below.
        a = float(clip.get("fg_aspect", st["fg_aspect"]))
        cb = min(max(float(clip.get("crop_bottom", st["crop_bottom"])), 0.0), 0.5)
        usable_h = int(src_h * (1 - cb))
        if src_w / usable_h > a:
            ch, cw = usable_h, int(usable_h * a)
        else:
            cw, ch = src_w, int(src_w / a)
        cw, ch = cw // 2 * 2, ch // 2 * 2
        cx = min(max(float(clip.get("crop_x", 0.5)), 0.0), 1.0)
        x = int((src_w - cw) * cx)
        y = (usable_h - ch) // 2 if cb else (src_h - ch) // 2
        fh = int(W / a) // 2 * 2
        return (
            f"split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},"
            f"boxblur={st['bg_blur']}:2,eq=brightness=0.04:saturation=0.7[bg];"
            f"[b]crop={cw}:{ch}:{x}:{y},scale={W}:{fh}:flags=lanczos[fg];"
            f"[bg][fg]overlay=0:{int(st['fg_top'])},setsar=1,ass=subs.ass"
        )
    if mode == "blur":
        return (
            f"split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=24:2[bg];"
            f"[b]scale={W}:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,ass=subs.ass"
        )
    # center: full-bleed 9:16 crop; crop_x 0..1 slides it left to right (0.5 = middle)
    cw = min(src_w, int(src_h * 9 / 16)) // 2 * 2
    ch = min(src_h, int(cw * 16 / 9)) // 2 * 2
    cx = float(clip.get("crop_x", 0.5))
    x = int((src_w - cw) * min(max(cx, 0.0), 1.0))
    y = (src_h - ch) // 2
    return f"crop={cw}:{ch}:{x}:{y},scale={W}:{H}:flags=lanczos,setsar=1,ass=subs.ass"


def render_clip(source: Path, clip: dict, words: list[dict], out_dir: Path, style: dict | None = None,
                fontsdir: str | None = None, dry_run: bool = False, watermark: Path | None = None) -> dict:
    info = probe(source)
    cdir = out_dir / clip["id"]
    cdir.mkdir(parents=True, exist_ok=True)
    (cdir / "subs.ass").write_text(ass_for_clip(clip, words, style), encoding="utf-8")
    vf = video_filter(info["width"], info["height"], clip, style)
    if fontsdir:
        vf = vf.replace("ass=subs.ass", f"ass=subs.ass:fontsdir={fontsdir}")
    out = f"{clip['id']}.mp4"
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-ss", f"{clip['start']:.3f}", "-to", f"{clip['end']:.3f}", "-i", str(source.resolve()),
    ]
    if watermark:
        # Campaign watermark on top of everything. A full-frame 1080x1920 PNG keeps the brand's own
        # placement; a smaller logo is scaled to 300 px wide and put bottom-right of the video band.
        wm = probe(watermark)
        if (wm["width"], wm["height"]) == (W, H):
            place = f"[1:v]format=rgba[wm];[base][wm]overlay=0:0:format=auto[v]"
        else:
            st = {**STYLE, **(style or {})}
            band_bottom = int(st["fg_top"]) + int(W / float(st["fg_aspect"]))
            place = f"[1:v]format=rgba,scale=300:-1[wm];[base][wm]overlay=W-w-40:{band_bottom}-h-30:format=auto[v]"
        cmd += ["-i", str(watermark.resolve()), "-filter_complex", f"[0:v]{vf}[base];{place}", "-map", "[v]", "-map", "0:a?"]
    else:
        cmd += ["-vf", vf]
    cmd += [
        "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
    ]
    if info["has_audio"]:
        cmd += ["-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "160k", "-ar", "48000"]
    cmd += ["-movflags", "+faststart", out]
    (cdir / "cmd.txt").write_text(" ".join(cmd) + "\n", encoding="utf-8")
    if dry_run:
        return {"id": clip["id"], "ok": True, "dry_run": True}
    res = subprocess.run(cmd, cwd=cdir, capture_output=True, text=True)
    if res.returncode != 0:
        return {"id": clip["id"], "ok": False, "error": res.stderr.strip()[-800:]}
    return {"id": clip["id"], "ok": True, "file": str(cdir / out)}


def render_all(source: Path, briefs: dict, transcript: dict, out_dir: Path, workers: int = 2,
               only: list[str] | None = None, style: dict | None = None, fontsdir: str | None = None,
               dry_run: bool = False, watermark: Path | None = None) -> list[dict]:
    if not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg is not installed")
    clips = [c for c in briefs["clips"] if not only or c["id"] in only]
    words = transcript.get("words", [])
    with ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        return list(pool.map(lambda c: render_clip(source, c, words, out_dir, style, fontsdir, dry_run, watermark), clips))


def contact_sheet(clip_file: Path, out: Path, frames: int = 6) -> Path:
    """One strip of evenly spaced frames, small enough for the QA job to look at."""
    dur = probe(clip_file)["duration"] or 1
    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(clip_file),
         "-vf", f"fps={frames}/{dur:.3f},scale=270:-2,tile={frames}x1", "-frames:v", "1", "-q:v", "4", str(out)],
        check=True,
    )
    return out
