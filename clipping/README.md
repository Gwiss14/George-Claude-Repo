# Clip Director

A clipping agent for [Content Rewards](https://contentrewards.com) campaigns. Give it one long
video and it hands back **10-20 vertical clips** in the house style, the captions to post them
with, a posting schedule, and a ledger of what they earned.

It's built like [@spect3ral's Creative Director](https://x.com/spect3ral/status/2131383794573918520):
one director running **10 jobs**, and you approve every call at 4 gates. Claude makes the
judgment calls (which moments, what words), and `clip.py` does everything that shouldn't be
eyeballed: downloads, word timings, rendering, rule checks, scheduling and the maths.

| Target look (`docs/reference.png`) | What it renders (`docs/sample-render.jpg`, test footage) |
|---|---|
| <img src="docs/reference.png" width="240"> | <img src="docs/sample-render.jpg" width="240"> |

Blurred fill, the source as a full-width band, a yellow title up top for the whole clip, white
caps captions three words at a time below, profanity masked.

## Use it

In Claude Code, in this repo:

```
/clip-director
```

or just: *"clip this for the TJR campaign: <link>"*. The playbook is
`.claude/skills/clip-director/SKILL.md`.

## The 10 jobs

| # | Job | Does | Gate |
|---|---|---|---|
| 1 | Campaign Scout | Reads the campaign: CPM, cap, minimum views, pool left, platforms. Is it worth it? | |
| 2 | Brief Lawyer | Turns every written requirement into a rule QA enforces | **1** |
| 3 | Source Fetcher | Downloads the video and its subtitles | |
| 4 | Transcriber | Word-timed transcript, chunked for reading | |
| 5 | Moment Miner | 25-35 candidates, scored; keeps the best 10-20 with no duplicates | **2** |
| 6 | Title & Caption Writer | On-screen title, caption, hashtags per clip | **3** |
| 7 | Editor | Renders every clip in the house look | |
| 8 | QA Reviewer | Checks each clip against the brief and looks at every one | **4** |
| 9 | Publisher | Posting pack: paste-ready captions and a staggered schedule | |
| 10 | Ledger Keeper | Tracks posts, the 30-minute submit window, views, earnings; logs lessons | |

## Why 10-20 clips per video

Content Rewards caps what one clip can earn, and only approved clips are paid, so income comes from
many approved clips rather than one viral one. The Miner over-collects about 2× and cuts down, so
the batch is volume without filler: `slate` rejects clips that overlap more than 25%, and the
Miner drops anything that scores under 6/10 rather than pad the count. Each shipped clip goes to
every platform account the campaign accepts, so 15 clips × 3 platforms is 45 submissions, spread
over a few days.

## Commands

All from the repo root: `python3 clipping/clip.py <command>`.

| Command | What it does |
|---|---|
| `init <slug>` | Scaffold `campaigns/<slug>/campaign.json` (payout, rules, style, posting) |
| `fetch <slug> <src> <url or path>` | Download up to 1080p with subtitles (yt-dlp), or copy a local file |
| `transcribe <slug> <src> [--engine whisper]` | `transcript.json` + `chunks/*.md`. Uses subtitles, else faster-whisper |
| `slate <slug> <src> [--write]` | Validate `slate.json`: count 10-20, lengths, overlaps, missing words; snap edges to words |
| `render <slug> <src> [--workers 4] [--only c01,c02]` | Render clips to 1080×1920 |
| `qa <slug> <src>` | Check clips against the brief; write `qa.json` and contact sheets |
| `pack <slug> <src> [--approved c01,c03]` | Write `pack.md`: captions + schedule |
| `ledger post / submit / views / status / report` | Track every post and its earnings |
| `status [slug]` | Where each source is in the pipeline |

## Setup

- Python 3.10+ and ffmpeg (with libass). Nothing else is needed to render.
- `pip install yt-dlp` to download sources.
- `pip install faster-whisper` only if a source has no subtitles (downloads a model once).
- The Inter font (Inter Black). Or set `style.font` / `style.title_font` in `campaign.json`.

Tests: `python3 -m pytest clipping/tests`.

**Cloud sessions:** the Claude Code cloud container can't reach YouTube, Twitch or Hugging Face, so
run jobs 3-4 on your PC (or put the video somewhere the session can read). Jobs 5-10 run anywhere.

## Rules it keeps

- **It never posts or submits for you.** You post by hand and submit the link within 30 minutes.
- No bots, no bought views: Content Rewards scores every submission for botting.
- The brief is the law: brands may only reject for what's written in it, so everything written
  there is checked before you post.
- Titles and captions don't promise what the clip doesn't show.
- Video files stay out of git.
