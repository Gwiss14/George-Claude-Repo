# Job 5: Moment Miner

**Goal:** from one source, find 25-35 candidate moments, score them, and keep the best 10-20
that don't overlap. This is the job that decides whether the batch earns.

## Step 1: Read for candidates

Read every chunk in `sources/<src>/chunks/`. Before you start, read `campaigns/lessons.md` if it
exists: it records which kinds of moments got approved and got views.

**Long sources (more than 4 chunks): split the reading.** Send one subagent per 2-3 chunks, in
parallel, with this brief: the chunk file paths, the campaign's length limits, this playbook's
"What makes a clip" and "Candidate format" sections, and "return 6-10 candidates from your chunks".
You do the merge and ranking yourself: subagents only find candidates.

Over-collect: aim for about 2× the clips you'll keep. Cutting from 30 is how you get 15 good ones.

## What makes a clip

A clip earns when a stranger scrolling with the sound off stops in the first second and watches to the end.

1. **Hook in the first 2 seconds.** The clip opens on a bold claim, a question, a reaction, a
   number, conflict, or a name people know. Never on "so", "um", "yeah", or the tail of the
   last topic. Start mid-energy if you have to; the title carries the setup.
2. **It stands alone.** A viewer with zero context gets it. No "like I said earlier", no
   references to things on screen that the clip doesn't show.
3. **It pays off.** A punchline, a reveal, a strong opinion landed, a story's ending. End right
   after the payoff, on the laugh or the line, not 10 seconds later.
4. **One idea.** One story, one take, one exchange.
5. **Length fits the brief**, and within that: 20-45 s is the sweet spot for most campaigns.
   Go longer only when the story needs it.

Kinds of moments that tend to work: hot takes and disagreements; a story with a twist;
specific numbers (money, results); advice in one line; reactions and banter; a famous name
mentioned; the creator talking to the audience directly (like the reference: "TJR has a message
for clippers").

Skip: sponsor reads, intros/outros, housekeeping, long setup with no payoff, anything that only
works with visuals the transcript doesn't describe, and anything the brief bans.

## Candidate format

One line per candidate, timestamps from the chunk lines:

```
[12:04.1 – 12:41.8] (37s) score 8 | hook: "I made more clipping than my old job" | payoff: reveals the number | type: story
```

## Step 2: Score (0-10)

| Weight | Criterion |
|---|---|
| 3 | Hook strength in the first 2 s |
| 2 | Standalone clarity |
| 2 | Payoff |
| 1 | Shareability (would someone send this to a friend, or argue in the comments?) |
| 1 | Fits the campaign's message / creator's brand |
| 1 | Matches what `lessons.md` says has worked |

## Step 3: Build the slate

- Keep the top 10-20 by score. Drop anything under 6 even if that leaves fewer clips, and say so.
- **No duplicates:** if two candidates are the same moment or the same point made twice, keep the
  stronger. Overlap is capped at 25% by `slate`, but also cut near-duplicates in different places.
- **Spread:** a mix of types, and from across the whole source.
- Tighten edges: start on the hook's first word, end right after the payoff.
  `slate --write` snaps edges to word boundaries and adds a breath of air.
- Order ids by score: `c01` is the best clip.

Write `sources/<src>/slate.json`:

```json
{
  "campaign": "<slug>",
  "source": "<src>",
  "clips": [
    {"id": "c01", "start": 724.1, "end": 761.8, "score": 8.5,
     "why": "opens on the number, ends on the punchline",
     "hook": "", "caption": "", "hashtags": []}
  ]
}
```

Leave `hook`/`caption` empty for now: the Writer fills them. Optional per clip:
`"crop_x": 0.3` to slide the frame left/right if the speaker is off-centre (0 = left edge,
1 = right edge), `"reframe": "center"` for a full-bleed crop instead of the stacked look.
Check with `python3 clipping/clip.py slate <slug> <src>`: at this stage only "missing hook/caption"
errors are expected.

**Gate 2:** table of the slate (id, timestamps, length, score, why), then the cut candidates in one
line each. Wait for approval.
