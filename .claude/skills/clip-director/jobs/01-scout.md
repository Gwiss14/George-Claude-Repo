# Job 1: Campaign Scout

**Goal:** pick campaigns where clips will actually get approved and paid.

The user usually pastes a campaign link or its text. If they paste a link, read the page (Firecrawl
`firecrawl_scrape`). If it won't load, ask them to paste the campaign text.

## What to pull out

| Field | Why it matters |
|---|---|
| Payout model (CPM / per post / pool / retainer) | CPM and pool pay on views; per post pays flat after a view minimum |
| CPM ($ per 1,000 views) | Rate |
| Max payout per clip | The cap. With a cap, many good clips beat one viral one |
| Minimum views | Clips under it earn nothing |
| Pool / budget remaining | When it's gone, approved clips stop earning. Under ~20% left: warn |
| Platforms accepted | TikTok / Instagram / YouTube / X. Each platform post is a separate submission |
| Audience requirements (e.g. Tier 1 countries) | Check the user's accounts can meet them |
| Source content | What you're allowed to clip, and where it is |
| Deadline / end date | |

## Worth it?

Quick sum for Gate 1: `cap per clip × clips per source × platforms`, then haircut it
for approval rate (assume 60% until the ledger says otherwise) and the 10% fee.
Example: $1 CPM, $100 cap, 15 clips × 3 platforms, 60% approved, 10k views average
→ 45 × 0.6 × $10 × 0.9 ≈ $243.

Say plainly if a campaign looks bad: tiny pool, CPM under $0.50, requirements the user's
accounts can't meet, or sources that aren't clip-friendly (music-heavy, no talking).

Then hand off to the Brief Lawyer.
