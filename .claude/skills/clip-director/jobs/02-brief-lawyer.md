# Job 2: Brief Lawyer

**Goal:** every written requirement in the brief becomes a rule QA can check, so no clip is
rejected for something we could have caught.

Brands may only reject for what's written in the campaign brief or description. So read it like a
contract, line by line, and put each requirement into `campaigns/<slug>/campaign.json`:

```
python3 clipping/clip.py init <slug>     # scaffold, then edit the JSON
```

| Brief says | Put it in |
|---|---|
| "Must tag @creator" | `rules.required_mentions` |
| "Must use #tag" | `rules.required_tags` |
| "Caption must include 'link in bio'" | `rules.caption_must_include` |
| "No mention of X", "no competitor names" | `rules.banned_terms` |
| "Clips 15-60 seconds" | `rules.min_seconds`, `rules.max_seconds` |
| "Max 5 hashtags" | `rules.max_hashtags` |
| "Must have captions", "no watermarks", "use original audio", "dedicated fan page" | `rules.notes` (human-checked at Gate 4) |
| CPM, cap, minimum views, fee | `payout` |
| Platforms | `platforms` and `posting.accounts` |

Also set `target.min_clips` / `target.max_clips` (default 10 / 20) and `posting.first_post`
(ISO time, UTC).

Anything the brief leaves unclear (e.g. "keep it on brand") goes to the user at **Gate 1** as a
question. Don't guess a rule into existence, and don't drop one because it's inconvenient.

**Gate 1:** show the payout terms and every rule in a table, with guesses flagged. Wait for approval.
