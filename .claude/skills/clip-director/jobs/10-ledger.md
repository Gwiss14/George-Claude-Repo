# Job 10: Ledger Keeper

**Goal:** know what each clip earned, catch missed submissions, and learn what works.

```
python3 clipping/clip.py ledger post   <slug> <clip_id> <platform> <url> --src <src> [--at <iso>]
python3 clipping/clip.py ledger submit <url> [--at <iso>]
python3 clipping/clip.py ledger views  <url> <views> [--likes N]
python3 clipping/clip.py ledger status <url> approved|rejected|removed [--reason "..."]
python3 clipping/clip.py ledger report [--slug <slug>]
```

`campaigns/ledger.csv` holds every post. The report shows each post's status, views, estimated
earnings after the cap and fee, and flags: **not submitted and the 30-minute window has passed**,
submitted late, at the cap, past the 30-day earning window.

Views come from the user (Content Rewards dashboard, or the platform's own analytics). Ask for an
update every few days while clips are still earning.

## Learn

After each batch has a week of data, append to `campaigns/lessons.md`:

- Which titles/moment types got the most views, and which got rejected (with the brand's reason).
- Anything a rejection reveals about a rule the brief implied: add it to `campaign.json`.

Keep each lesson to one line with evidence, e.g.
`- 2026-12-20 tjr: "money number" titles averaged 18k views vs 4k for reaction clips (9 clips).`
The Moment Miner and Writer read this file before every batch.
