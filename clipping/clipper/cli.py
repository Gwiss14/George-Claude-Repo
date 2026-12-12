"""clipper: the deterministic half of the Clip Director.

    python3 clipping/clip.py <command> ...

The Clip Director skill (.claude/skills/clip-director) decides what to clip and writes
the words; this tool does everything that should not be eyeballed: downloading,
word timings, slate validation, rendering, QA, posting schedule and the earnings ledger.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import ledger as L
from . import qa as Q
from . import render as R
from . import slate as S
from . import transcript as T

ROOT = Path(__file__).resolve().parent.parent / "campaigns"
LEDGER = ROOT / "ledger.csv"

CAMPAIGN_TEMPLATE = {
    "slug": "",
    "name": "",
    "url": "",
    "creator": "",
    "type": "clipping",
    "payout": {"model": "cpm", "cpm": 1.0, "max_per_clip": 100, "min_views": 1000, "fee": 0.10},
    "budget": {"pool": None, "remaining": None, "checked_at": ""},
    "platforms": ["tiktok", "instagram", "youtube"],
    "sources": [],
    "target": {"min_clips": 10, "max_clips": 20},
    "rules": {
        "min_seconds": 15,
        "max_seconds": 90,
        "required_mentions": [],
        "required_tags": [],
        "caption_must_include": [],
        "banned_terms": [],
        "max_hashtags": 5,
        "require_audio": True,
        "allow_watermark": False,
        "notes": [],
    },
    "style": {"reframe": "stack"},
    "posting": {
        "accounts": [{"platform": "tiktok", "handle": ""}, {"platform": "instagram", "handle": ""},
                     {"platform": "youtube", "handle": ""}],
        "per_account_per_day": 4,
        "gap_minutes": 150,
        "first_post": "",
    },
}


def cdir(slug: str) -> Path:
    return ROOT / slug


def load(path: Path) -> dict:
    if not path.exists():
        raise SystemExit(f"missing {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def save(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def campaign(slug: str) -> dict:
    return load(cdir(slug) / "campaign.json")


def sdir(slug: str, src: str) -> Path:
    return cdir(slug) / "sources" / src


def source_media(slug: str, src: str) -> Path:
    d = sdir(slug, src)
    for ext in (".mp4", ".mkv", ".webm", ".mov"):
        if (d / f"source{ext}").exists():
            return d / f"source{ext}"
    raise SystemExit(f"no source video in {d}: run fetch first")


# ---- commands ---------------------------------------------------------------

def cmd_init(a):
    p = cdir(a.slug) / "campaign.json"
    if p.exists() and not a.force:
        raise SystemExit(f"{p} exists (use --force to overwrite)")
    data = json.loads(json.dumps(CAMPAIGN_TEMPLATE))
    data["slug"] = a.slug
    save(p, data)
    print(f"wrote {p}: fill it in from the campaign page (Scout + Brief Lawyer jobs)")


def cmd_fetch(a):
    d = sdir(a.slug, a.src)
    d.mkdir(parents=True, exist_ok=True)
    local = Path(a.url).expanduser()
    if local.exists():
        dest = d / f"source{local.suffix.lower()}"
        shutil.copy2(local, dest)
        print(f"copied {local} -> {dest}")
        for sub in local.parent.glob(local.stem + "*"):
            if sub.suffix in (".vtt", ".srt", ".json3"):
                shutil.copy2(sub, d / f"subs{sub.suffix}")
                print(f"copied subtitles {sub.name}")
        return
    ytdlp = shutil.which("yt-dlp")
    base = [ytdlp] if ytdlp else [sys.executable, "-m", "yt_dlp"]
    cmd = base + [
        "-f", "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/bv*[height<=1080]+ba/b",
        "--merge-output-format", "mp4",
        "--write-auto-subs", "--write-subs", "--sub-langs", a.lang, "--sub-format", "json3/vtt",
        "--write-info-json", "--no-playlist",
        "-o", str(d / "source.%(ext)s"), a.url,
    ]
    print(" ".join(cmd))
    subprocess.run(cmd, check=True)
    for sub in d.glob("source.*"):
        if sub.suffix in (".vtt", ".json3", ".srt"):
            sub.rename(d / f"subs{sub.suffix}")
    camp = campaign(a.slug)
    if a.url not in [s.get("url") for s in camp.get("sources", [])]:
        camp.setdefault("sources", []).append({"id": a.src, "url": a.url})
        save(cdir(a.slug) / "campaign.json", camp)


def cmd_transcribe(a):
    d = sdir(a.slug, a.src)
    media = source_media(a.slug, a.src)
    dur = R.probe(media)["duration"]
    subs = [p for p in (d / "subs.json3", d / "subs.vtt", d / "subs.srt") if p.exists()]
    if a.engine == "whisper" or (a.engine == "auto" and not subs):
        print(f"transcribing {media.name} with faster-whisper ({a.model})...")
        words = T.whisper_words(media, a.model)
        how = f"whisper:{a.model}"
    else:
        if not subs:
            raise SystemExit("no subtitles found: fetch with subtitles, or use --engine whisper")
        words = T.load_subtitles(subs[0])
        how = subs[0].name
    tr = T.build(words, str(media.name), dur)
    tr["engine"] = how
    save(d / "transcript.json", tr)
    paths = T.write_chunks(tr, d / "chunks", a.chunk_minutes)
    print(f"{len(tr['words'])} words, {len(tr['segments'])} segments from {how}; {len(paths)} chunk files in {d / 'chunks'}")
    mins = dur / 60
    print(f"source is {mins:.0f} min: aim for 25-35 candidates to keep the best 10-20")


def _slate_path(a) -> Path:
    return sdir(a.slug, a.src) / "slate.json"


def cmd_slate(a):
    camp = campaign(a.slug)
    tr = load(sdir(a.slug, a.src) / "transcript.json")
    p = _slate_path(a)
    briefs = load(p)
    fixed, errors, warns = S.check(briefs, tr, camp)
    if a.write:
        save(p, fixed)
    n = len(fixed["clips"])
    total = sum(c["end"] - c["start"] for c in fixed["clips"])
    print(f"{n} clips, {total / 60:.1f} min of output from {tr['duration'] / 60:.1f} min of source")
    for w in warns:
        print(f"  warn: {w}")
    for e in errors:
        print(f"  ERROR: {e}")
    if errors:
        sys.exit(1)
    print("slate OK" + (" (edges snapped to words, saved)" if a.write else ""))


def cmd_render(a):
    camp = campaign(a.slug)
    media = source_media(a.slug, a.src)
    tr = load(sdir(a.slug, a.src) / "transcript.json")
    briefs = load(_slate_path(a))
    fixed, errors, _ = S.check(briefs, tr, camp)
    if errors and not a.force:
        print("\n".join(f"ERROR: {e}" for e in errors))
        raise SystemExit("slate has errors: fix it, or pass --force")
    default = camp.get("style", {})
    for c in fixed["clips"]:
        c.setdefault("reframe", default.get("reframe", "stack"))
    out = sdir(a.slug, a.src) / "renders"
    only = a.only.split(",") if a.only else None
    style = {k: v for k, v in default.items() if k in R.STYLE}
    wm = None
    if default.get("watermark"):
        wm = cdir(a.slug) / default["watermark"]
        if not wm.exists():
            raise SystemExit(f"campaign requires a watermark but {wm} is missing")
    res = R.render_all(media, fixed, tr, out, a.workers, only, style, a.fontsdir, a.dry_run, wm)
    ok = [r for r in res if r["ok"]]
    for r in res:
        print(("ok   " if r["ok"] else "FAIL ") + r["id"] + ("" if r["ok"] else f": {r['error']}"))
    print(f"{len(ok)}/{len(res)} rendered into {out}")
    if len(ok) != len(res):
        sys.exit(1)


def cmd_qa(a):
    camp = campaign(a.slug)
    briefs = load(_slate_path(a))
    out = sdir(a.slug, a.src) / "renders"
    rules = dict(S.DEFAULTS, **camp.get("rules", {}))
    results = []
    for c in briefs["clips"]:
        f = out / c["id"] / f"{c['id']}.mp4"
        r = Q.check_clip(f, c, rules)
        if f.exists() and not a.no_sheets:
            R.contact_sheet(f, out / c["id"] / "sheet.jpg")
            r["sheet"] = str(out / c["id"] / "sheet.jpg")
        results.append(r)
        mark = "PASS" if r["pass"] else "FAIL"
        print(f"{mark} {c['id']} {r.get('duration', '')}s " + "; ".join(r["fails"] + [f'warn: {w}' for w in r["warnings"]]))
    save(sdir(a.slug, a.src) / "qa.json", {"results": results})
    passed = sum(r["pass"] for r in results)
    print(f"{passed}/{len(results)} pass. Contact sheets: renders/<id>/sheet.jpg (look at every one before Gate 4)")
    if passed < len(results):
        sys.exit(1)


def schedule(clip_ids: list[str], accounts: list[dict], per_day: int, gap_min: int, first: datetime) -> list[dict]:
    """Every clip to every account; each account posts at most per_day a day, gap_min apart.

    Accounts are staggered by a few minutes so you are never told to post two at once.
    """
    slots = []
    for ai, acc in enumerate(accounts):
        t = first + timedelta(minutes=10 * ai)
        day_start, count = t, 0
        for cid in clip_ids:
            if count == per_day:
                day_start = day_start + timedelta(days=1)
                t, count = day_start, 0
            slots.append({"clip_id": cid, "platform": acc["platform"], "account": acc.get("handle", ""), "at": t})
            t += timedelta(minutes=gap_min)
            count += 1
    return sorted(slots, key=lambda s: s["at"])


def cmd_pack(a):
    camp = campaign(a.slug)
    briefs = load(_slate_path(a))
    qa = load(sdir(a.slug, a.src) / "qa.json")
    approved = set(a.approved.split(",")) if a.approved else None
    passing = {r["id"] for r in qa["results"] if r["pass"]}
    clips = [c for c in briefs["clips"] if c["id"] in passing and (approved is None or c["id"] in approved)]
    if not clips:
        raise SystemExit("no clips passed QA and approval")
    clips.sort(key=lambda c: -float(c.get("score", 0)))  # strongest clips post first
    rules = camp.get("rules", {})
    post = camp.get("posting", {})
    accounts = [x for x in post.get("accounts", []) if x["platform"] in camp.get("platforms", [x["platform"]])]
    first = L.parse(post.get("first_post", "")) or (datetime.now(timezone.utc) + timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
    slots = schedule([c["id"] for c in clips], accounts, int(post.get("per_account_per_day", 4)),
                     int(post.get("gap_minutes", 150)), first)
    by_id = {c["id"]: c for c in clips}
    renders = sdir(a.slug, a.src) / "renders"
    lines = [f"# Posting pack: {camp.get('name') or a.slug} / {a.src}", "",
             f"{len(clips)} clips x {len(accounts)} accounts = {len(slots)} posts, strongest first.",
             "", "**After every post: submit the link on Content Rewards within 30 minutes**, then log it:",
             f"`python3 clipping/clip.py ledger post {a.slug} <clip_id> <platform> <url> --src {a.src}`", "",
             "Rules from the brief:"]
    for k in ("required_mentions", "required_tags", "caption_must_include", "banned_terms"):
        if rules.get(k):
            lines.append(f"- {k.replace('_', ' ')}: {', '.join(rules[k])}")
    for n in rules.get("notes", []):
        lines.append(f"- {n}")
    lines += ["", "## Clips", ""]
    for c in clips:
        lines += [f"### {c['id']}: {c.get('title', '')}", "",
                  f"File: `{renders / c['id'] / (c['id'] + '.mp4')}`  ",
                  f"Source {T.fmt(c['start'])}–{T.fmt(c['end'])}, {c['end'] - c['start']:.0f}s, score {c.get('score', '-')}", "",
                  "```", Q.full_caption(c, rules), "```", ""]
        if c.get("yt_title"):
            lines += [f"YouTube Shorts title: {c['yt_title']}", ""]
    lines += ["## Schedule (UTC)", "", "| when | account | clip |", "|---|---|---|"]
    for s in slots:
        lines.append(f"| {s['at']:%a %d %b %H:%M} | {s['platform']} {s['account']} | {s['clip_id']}: {by_id[s['clip_id']].get('title', '')} |")
    p = sdir(a.slug, a.src) / "pack.md"
    p.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {p}: {len(slots)} posts over {(slots[-1]['at'] - slots[0]['at']).days + 1} days")


def cmd_ledger(a):
    rows = L.read(LEDGER)
    if a.action == "post":
        if any(r["post_url"] == a.url for r in rows):
            raise SystemExit("already in the ledger")
        hook = ""
        if a.src:
            briefs = load(sdir(a.slug, a.src) / "slate.json")
            hook = next((c.get("hook", "") for c in briefs["clips"] if c["id"] == a.clip_id), "")
        rows.append({"clip_id": a.clip_id, "campaign": a.slug, "source": a.src or "", "platform": a.platform,
                     "post_url": a.url, "posted_at": a.at or L.now(), "status": "posted", "views": "0",
                     "updated_at": L.now(), "hook": hook})
        print("logged. Submit it on Content Rewards now, then: ledger submit <url>")
    elif a.action == "submit":
        r = L.find(rows, a.url)
        r["submitted_at"], r["status"] = a.at or L.now(), "pending"
        print("late: more than 30 min after posting" if L.late(r) else "submitted in time")
    elif a.action == "views":
        r = L.find(rows, a.url)
        r["views"], r["updated_at"] = str(a.views), L.now()
        if a.likes is not None:
            r["likes"] = str(a.likes)
    elif a.action == "status":
        r = L.find(rows, a.url)
        r["status"], r["reason"], r["updated_at"] = a.status, a.reason or "", L.now()
    elif a.action == "report":
        camps = {}
        for r in rows:
            if r["campaign"] not in camps and (cdir(r["campaign"]) / "campaign.json").exists():
                camps[r["campaign"]] = campaign(r["campaign"])
        print(L.report([r for r in rows if not a.slug or r["campaign"] == a.slug], camps))
        return
    L.write(LEDGER, rows)


def cmd_status(a):
    camps = [cdir(a.slug)] if a.slug else sorted(p for p in ROOT.iterdir() if (p / "campaign.json").exists())
    for c in camps:
        print(f"{c.name}")
        for s in sorted((c / "sources").glob("*")) if (c / "sources").exists() else []:
            st = []
            for name, label in (("transcript.json", "transcribed"), ("slate.json", "slated"), ("qa.json", "QA'd"), ("pack.md", "packed")):
                if (s / name).exists():
                    st.append(label)
            n = len(list((s / "renders").glob("*/*.mp4"))) if (s / "renders").exists() else 0
            print(f"  {s.name}: {', '.join(st) or 'fetched'}; {n} rendered")


def main(argv=None):
    p = argparse.ArgumentParser(prog="clip.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    x = sub.add_parser("init", help="scaffold campaigns/<slug>/campaign.json")
    x.add_argument("slug"); x.add_argument("--force", action="store_true"); x.set_defaults(fn=cmd_init)

    x = sub.add_parser("fetch", help="download a source video (or copy a local file) with subtitles")
    x.add_argument("slug"); x.add_argument("src", help="short id for this source, e.g. ep42")
    x.add_argument("url", help="video URL or local path"); x.add_argument("--lang", default="en")
    x.set_defaults(fn=cmd_fetch)

    x = sub.add_parser("transcribe", help="word-timed transcript + chunk files for the Moment Miner")
    x.add_argument("slug"); x.add_argument("src")
    x.add_argument("--engine", choices=["auto", "subs", "whisper"], default="auto")
    x.add_argument("--model", default="small"); x.add_argument("--chunk-minutes", type=float, default=8.0)
    x.set_defaults(fn=cmd_transcribe)

    x = sub.add_parser("slate", help="validate slate.json (count, length, overlap) and snap edges to words")
    x.add_argument("slug"); x.add_argument("src"); x.add_argument("--write", action="store_true")
    x.set_defaults(fn=cmd_slate)

    x = sub.add_parser("render", help="render every clip in the slate to 1080x1920")
    x.add_argument("slug"); x.add_argument("src"); x.add_argument("--workers", type=int, default=2)
    x.add_argument("--only", help="comma-separated clip ids"); x.add_argument("--fontsdir")
    x.add_argument("--force", action="store_true"); x.add_argument("--dry-run", action="store_true")
    x.set_defaults(fn=cmd_render)

    x = sub.add_parser("qa", help="check renders against the brief; writes qa.json and contact sheets")
    x.add_argument("slug"); x.add_argument("src"); x.add_argument("--no-sheets", action="store_true")
    x.set_defaults(fn=cmd_qa)

    x = sub.add_parser("pack", help="posting pack: captions + staggered schedule for approved clips")
    x.add_argument("slug"); x.add_argument("src"); x.add_argument("--approved", help="comma-separated clip ids (default: all that passed QA)")
    x.set_defaults(fn=cmd_pack)

    x = sub.add_parser("ledger", help="track posts, submissions, views and earnings")
    lsub = x.add_subparsers(dest="action", required=True)
    y = lsub.add_parser("post"); y.add_argument("slug"); y.add_argument("clip_id"); y.add_argument("platform")
    y.add_argument("url"); y.add_argument("--src"); y.add_argument("--at")
    y = lsub.add_parser("submit"); y.add_argument("url"); y.add_argument("--at")
    y = lsub.add_parser("views"); y.add_argument("url"); y.add_argument("views", type=int); y.add_argument("--likes", type=int)
    y = lsub.add_parser("status"); y.add_argument("url"); y.add_argument("status", choices=["pending", "approved", "rejected", "removed"])
    y.add_argument("--reason")
    y = lsub.add_parser("report"); y.add_argument("--slug")
    x.set_defaults(fn=cmd_ledger)

    x = sub.add_parser("status", help="where each campaign and source is in the pipeline")
    x.add_argument("slug", nargs="?"); x.set_defaults(fn=cmd_status)

    a = p.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
