"""Ledger: every posted clip, its submission, views, status and what it should earn.

Content Rewards rules the ledger enforces or reports on:
- the post link must be submitted within 30 minutes of posting
- CPM pays per 1,000 views, capped per submission, minus the platform fee
- a clip keeps earning in rounds for 30 days after submission
"""

from __future__ import annotations

import csv
from datetime import datetime, timedelta, timezone
from pathlib import Path

FIELDS = ["clip_id", "campaign", "source", "platform", "account", "post_url", "posted_at", "submitted_at",
          "status", "views", "likes", "updated_at", "reason", "hook"]
SUBMIT_WINDOW = timedelta(minutes=30)
EARN_WINDOW = timedelta(days=30)


def now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def parse(ts: str) -> datetime | None:
    if not ts:
        return None
    d = datetime.fromisoformat(ts.replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def read(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k, "") for k in FIELDS})


def find(rows: list[dict], url: str) -> dict:
    for r in rows:
        if r["post_url"] == url:
            return r
    raise SystemExit(f"no ledger row for {url}")


def earnings(views: int, campaign: dict) -> float:
    pay = campaign.get("payout", {})
    model = pay.get("model", "cpm")
    if model == "per_post":
        gross = float(pay.get("per_post", 0)) if views >= int(pay.get("min_views", 0)) else 0.0
    else:
        if views < int(pay.get("min_views", 0)):
            return 0.0
        gross = views / 1000 * float(pay.get("cpm", 0))
        cap = pay.get("max_per_clip")
        if cap:
            gross = min(gross, float(cap))
    return round(gross * (1 - float(pay.get("fee", 0.10))), 2)


def late(row: dict) -> bool:
    p, s = parse(row.get("posted_at", "")), parse(row.get("submitted_at", ""))
    return bool(p and s and s - p > SUBMIT_WINDOW)


def report(rows: list[dict], campaigns: dict[str, dict]) -> str:
    out = ["| clip | platform | status | views | est. $ | note |", "|---|---|---|---:|---:|---|"]
    total, by_status = 0.0, {}
    t_now = datetime.now(timezone.utc)
    for r in rows:
        camp = campaigns.get(r["campaign"], {})
        views = int(r.get("views") or 0)
        est = earnings(views, camp) if r["status"] in ("approved", "pending", "submitted") else 0.0
        if r["status"] == "approved":
            total += est
        by_status[r["status"]] = by_status.get(r["status"], 0) + 1
        notes = []
        if not r.get("submitted_at"):
            p = parse(r.get("posted_at", ""))
            if p and t_now - p > SUBMIT_WINDOW:
                notes.append("NOT SUBMITTED, window passed")
            elif p:
                left = int((SUBMIT_WINDOW - (t_now - p)).total_seconds() // 60)
                notes.append(f"submit within {left} min")
        elif late(r):
            notes.append("submitted late")
        s = parse(r.get("submitted_at", ""))
        if s and t_now - s > EARN_WINDOW:
            notes.append("earning window over")
        cap = camp.get("payout", {}).get("max_per_clip")
        if cap and est >= float(cap) * (1 - float(camp.get("payout", {}).get("fee", 0.10))):
            notes.append("at cap")
        if r.get("reason"):
            notes.append(r["reason"])
        out.append(f"| {r['clip_id']} | {r['platform']} | {r['status']} | {views:,} | {est:.2f} | {'; '.join(notes)} |")
    summary = ", ".join(f"{v} {k}" for k, v in sorted(by_status.items()))
    out.append("")
    out.append(f"**{len(rows)} posts** ({summary or 'none'}). Estimated approved earnings after fees: **${total:.2f}**.")
    return "\n".join(out)
