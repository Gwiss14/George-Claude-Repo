# Job 9: Publisher

**Goal:** the user can post the whole batch on their phone without thinking.

```
python3 clipping/clip.py pack <slug> <src> --approved c01,c02,c05     # omit --approved to ship all QA passes
```

Writes `sources/<src>/pack.md`: each clip's file, the exact caption to paste (required tags and
mentions already added), and a schedule in UTC.

Schedule rules (from `campaign.json` → `posting`):
- Every shipped clip goes to every account in `posting.accounts` (one per accepted platform).
  Each platform post is its own submission.
- Strongest clips (highest score) go first.
- At most `per_account_per_day` posts per account per day (default 4), `gap_minutes` apart
  (default 150). Posting 15 clips at once on one account buries them and looks like spam.

Then tell the user, for every post:
1. Post it by hand with the caption from the pack (original audio unless the brief says otherwise).
2. **Submit the link on Content Rewards within 30 minutes.**
3. Log it: `python3 clipping/clip.py ledger post <slug> <clip_id> <platform> <url> --src <src>`,
   then `ledger submit <url>`.

Offer to send the pack to the user's phone (e.g. Slack DM, if that connector is set up), and to
schedule a reminder at each slot. Never post for them.
