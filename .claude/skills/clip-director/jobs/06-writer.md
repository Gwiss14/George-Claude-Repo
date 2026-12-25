# Job 6: Title & Caption Writer

**Goal:** for each clip in the approved slate, write the on-screen title and the post caption.
Look at `clipping/docs/reference.png` before you start.

## On-screen title (`hook` in slate.json)

The yellow line at the top of the reference ("TJR to the clippers"). It stays up the whole clip
and is what makes a scroller stop.

- **2-6 words, 18 characters or fewer.** Tall phones crop the sides of Shorts/Reels, so the safe width is about 860 px. Longer titles are squeezed to fit (down to 60%), which reads worse: rewrite instead.
- Name the creator or the subject when it's a draw ("TJR to the clippers", "Lacy on his first $10k").
- Tease the payoff, never spoil it, never lie about it.
- Sentence case, no full stop, no hashtags, **no emoji** (the burned-in font can't draw them; emoji go in the post caption).
- Every clip gets a different title. Repeating titles across a batch looks like spam to the brand.

## Caption (`caption` + `hashtags`)

The post text under the video ("TJR has a message for clippers 😭 #TJR #lacy #sh...").

- One short line that adds to the title rather than repeating it, plus at most one emoji.
- Hashtags: the creator's name, 1-2 topic tags, and the campaign's required tags. Keep within
  `rules.max_hashtags` (default 5). Put hashtags in `hashtags`, not in the caption text.
- Required mentions/tags from the brief are added automatically by the pack if you forget them,
  but write them in where they read naturally.
- Optional `yt_title` (YouTube Shorts title, under 100 characters).
- No banned terms. No claims the clip doesn't back up.

Fill each clip in `slate.json`, then run:

```
python3 clipping/clip.py slate <slug> <src> --write
```

It must print `slate OK`. Fix every error; read the warnings (e.g. repeated titles).

**Gate 3:** a table of id, title, caption + hashtags. Wait for approval.
