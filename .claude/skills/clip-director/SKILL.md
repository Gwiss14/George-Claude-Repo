---
name: clip-director
description: Run the Content Rewards clipping pipeline. Turns one long source video (podcast, stream, interview) into 10-20 ready-to-post vertical clips in the house style, plus captions, a posting schedule and an earnings ledger. Use when asked to clip a video, work a Content Rewards / Whop clipping campaign, find clip moments, render clips, or check clip earnings. Drafts and renders only; the user posts and submits by hand.
---

# Clip Director

One director, 10 jobs. Each job has a playbook in `jobs/`. The director runs the jobs in order,
stops at the 4 gates for the user's approval, and never posts or submits anything.

Tooling: `python3 clipping/clip.py <command>` (run from the repo root). `clipping/README.md`
has the command reference. The look every clip must match is `clipping/docs/reference.png`.

## The pipeline

| # | Job | Playbook | Output | Gate |
|---|---|---|---|---|
| 1 | Campaign Scout | `jobs/01-scout.md` | which campaign, and is it worth it | |
| 2 | Brief Lawyer | `jobs/02-brief-lawyer.md` | `campaign.json` rules | **Gate 1: campaign + rules** |
| 3 | Source Fetcher | `jobs/03-fetch.md` | `sources/<src>/source.mp4` + subtitles | |
| 4 | Transcriber | `jobs/04-transcribe.md` | `transcript.json`, `chunks/*.md` | |
| 5 | Moment Miner | `jobs/05-moment-miner.md` | 25-35 candidates → best 10-20 | **Gate 2: the slate** |
| 6 | Title & Caption Writer | `jobs/06-writer.md` | titles, captions, hashtags in `slate.json` | **Gate 3: the words** |
| 7 | Editor | `jobs/07-editor.md` | `renders/<id>/<id>.mp4` | |
| 8 | QA Reviewer | `jobs/08-qa.md` | `qa.json`, contact sheets | **Gate 4: ship list** |
| 9 | Publisher | `jobs/09-publisher.md` | `pack.md`: captions + schedule | |
| 10 | Ledger Keeper | `jobs/10-ledger.md` | `campaigns/ledger.csv`, report, lessons | |

Read a job's playbook when you reach it, not all at once.

## Gates

At each gate, show the user a compact table and ask one question: approve, or what to change.
Do not continue past a gate without an answer. If they change something, redo only that job
and the jobs after it. "Approve all" at Gate 2 does not approve Gate 3 or 4.

- **Gate 1:** campaign name, CPM, cap per clip, minimum views, pool left, platforms, and every rule you encoded. Flag anything you guessed.
- **Gate 2:** one row per clip: id, timestamps, length, score, one line on why it works. Say which candidates you cut and why.
- **Gate 3:** one row per clip: title (on-screen), caption, hashtags.
- **Gate 4:** pass/fail per clip, plus anything you saw on the contact sheets. Only the clips the user ships go to the Publisher.

## Volume target

Every source video yields **10-20 clips**. If the source can't honestly support 10 (too short,
too little standalone material), say so at Gate 2 with the count it can support. Never pad the
slate with weak or overlapping clips: a duplicate gets rejected, and rejected clips earn nothing.
Rough guide: 30 min of talk → 10-12 clips, 60 min → 15-18, 90+ min → 20.

## Hard rules

- **Never post, upload, or submit on anyone's behalf.** The user posts and submits by hand. Automated posting breaks platform rules and gets accounts flagged, which kills the views Content Rewards pays on.
- **Never buy views, engagement, or use bots.** Content Rewards scores every submission for bot likelihood and bans for it.
- **The campaign brief is the law.** Brands may only reject for what's written in the brief, so encode every written requirement in `campaign.json` and let QA enforce it. If the brief is ambiguous, ask at Gate 1.
- **Only clip sources the campaign provides or allows.** Don't pull from other creators.
- **Captions are honest.** A title or caption must not claim something the clip doesn't show. Misleading clips get rejected and reported.
- **Profanity is censored in on-screen text** (on by default), as in the reference.
- Media files stay out of git (`clipping/campaigns/.gitignore`). `campaign.json`, `slate.json`, `pack.md` and the ledger are kept.

## Where things are

```
clipping/
  clip.py                     the CLI
  clipper/                    the code: transcript, slate, render, qa, ledger, cli
  docs/reference.png          the target look
  campaigns/<slug>/campaign.json
  campaigns/<slug>/sources/<src>/{source.mp4, transcript.json, chunks/, slate.json, renders/, qa.json, pack.md}
  campaigns/ledger.csv        every post across campaigns
  campaigns/lessons.md        what has worked, fed back into the Miner and Writer
```

## Running in this cloud container vs. on the PC

This cloud session can't reach YouTube/Twitch/TikTok, so job 3 can't download from here. Either
run the pipeline in Claude Code on the user's computer, or have the user put the video (and its
subtitles, if any) in the repo or a reachable bucket and use `fetch` with the local path. Whisper
needs a one-off model download from Hugging Face, which is also blocked here; YouTube subtitles
(json3) work without it. Everything from job 5 on runs anywhere.
