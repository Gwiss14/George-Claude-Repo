---
name: f1-post
description: Draft George's F1 posts for X (@UtdCapo, "F1 with the backstory"). Use when asked for an F1 post, F1 drafts, a session pack (FP1/FP2/FP3, sprint, qualifying, race), a race-weekend preview, or off-season F1 content (iconic race thread, On This Day, rivalry, debate, stat card). Drafts only, never posts.
---

# F1 Post

Produce a fact-checked **approval pack** of X drafts for George to post by hand.
The full plan, voice and agent prompts are in `x-account/BLUEPRINT.md`. Read it first if it isn't in context.

## Man United posts (added 28 Nov at George's request)

The account also posts about Manchester United. Same method: quote an official @ManUtd post (Firecrawl x-com `users/posts`, username `ManUtd`), opinion voice as a United fan, facts from 2 sources, post-ready Slack message. Never post transfer rumors as fact, and no match footage uploads. Save drafts under `x-account/packs/` and track quoted IDs in the same `quoted-ids.txt`. Keep F1 the majority of the timeline.

## Listening sources (added 28 Nov)

- **X:** official accounts through Firecrawl `x-com` `users/posts` (F1, SkySportsF1, fia, the teams, ManUtd).
- **Reddit:** r/formula1 and r/reddevils. Reddit pages cannot be scraped; use `firecrawl_search` with `site:reddit.com/r/<sub> <topic>` and `tbs: qdr:d` and work from thread titles and snippets. Reddit is a lead for what fans are arguing about, never a source of facts or wording.
- The hourly task "F1 + Man United hourly drafts (X + Reddit)" does this automatically, 8am-11pm Eastern. One hour is the fastest a recurring task can run.

## Replies (added 28 Nov)

George also wants reply drafts. Pick fresh posts from big accounts (@F1, @SkySportsF1, teams, @ManUtd), write a short reply (one or two lines, a take or a sharp question, never an insult), and give a link built as `https://x.com/intent/post?in_reply_to=<post id>&text=<URL-encoded reply>`, which opens X with the reply typed under that post. Replies earn no payout but drive discovery, so favour posts under 30 minutes old. He posts them himself.

## Hard rules

- **Never post, reply, like or follow on X.** George posts by hand. X's payout rules exclude automated posting.
- **Never upload F1 footage or agency photos.** Use quote-posts of official accounts instead.
- **Session classifications come from F1 or the FIA only** (formula1.com report, or the @F1/@fia classification), never from a team's post. On 28 Nov a team post gave a wrong qualifying order and a wrong draft went out.
- **Every factual claim needs 2 sources.** Lap times, gaps, points, years and grid positions are checked digit by digit. "First", "most" and "only" claims need extra proof, or get cut.
- **Mix quote-posts and standalone posts** (George, 28 Nov: posts do not need to be quote-posts only). Quote an official post when its clip or photo adds something; write a standalone text post when the take stands by itself. For a quote-post, put the source post's URL on the last line of the draft: pasting it into X attaches the quote and its media. Get real URLs from Firecrawl `x-com` `users/posts`. Never invent a URL.
- **During a live session he wants to follow** (qualifying, race), schedule a check with `send_later` just after each segment ends (Q1, Q2, Q3; or every 20-30 minutes in a race) and send 1-2 fast drafts each time. One hour is the minimum for recurring tasks, so use one-shot `send_later` checks for anything faster.
- **Whenever @F1 has new posts worth reacting to, draft quote-posts for them.** Record each quoted post ID in `x-account/packs/quoted-ids.txt` and skip IDs already there.
- **After sending drafts in chat, send every draft to George on Slack**, post-ready, as a direct message to himself (`slack_send_message`, channel_id `U0CML2FE33K`; the DM's channel ID is `D0CMBUDSDAP`). For each draft: show the text as a quote block, then a "Tap to open in X" link built as `https://x.com/intent/post?text=<URL-encoded draft text>`. For a quote-post, the draft text ends with the @F1 post URL, so the link opens X with the text typed and the quote (and its media) attached. For a draft with our own graphic, upload the image into the DM (`slack_get_file_upload_url` → POST the bytes with curl → `slack_complete_file_upload` with channel_id `D0CMBUDSDAP` and the draft as `initial_comment`); X cannot pre-attach an image from a link, so say he must save and attach it. `files.slack.com` is on the environment's network allowlist.
- **Then always notify him**: send a push notification (PushNotification tool) saying how many drafts are ready. Gmail is no longer used for drafts.
- **Length:** default to 280 characters or fewer (a link counts as 23). George is verified, so a post may run longer, but only when the take really needs the room (a full argument, a race story). Say the character count with each draft. In a long post the take must land in the opening two lines, since only those show before "Show more".
- No team logos, no realistic AI images of real drivers, no AI label on stat graphics.
- Stay off host-country politics and anything conflict-related.
- Never ask for passwords or secrets.

## Steps

1. **Pick the mode.** Check the date and the F1 calendar (Firecrawl search).
   - Race weekend (Thu–Sun): which session just ended or is next?
   - Otherwise: the day's off-season series (Mon iconic race, Tue On This Day, Wed era debate, Thu rivalry, Fri stat card, Sat backstory, Sun roundup).
2. **Scout.** With Firecrawl, get the results or news from formula1.com plus one major outlet. Find one history hook for each story. For each quote-post, find the **direct URL of the official post** (@F1, team or broadcaster) and include it.
3. **Write.** 2–4 posts for a session, 2–3 for an off-season day. Voice (George asked twice, 27 and 29 Nov: "more opinionated, not journalistic"). Write as a fan with strong opinions, not a reporter. Rules:
   - **The first sentence is the opinion**, stated flat out. Never open with a fact, a stat, a result or a quote.
   - **Pick a side and commit.** No "but", "however", "to be fair", "time will tell", "it remains to be seen", no balanced both-sides endings.
   - **One fact at most**, used as ammunition for the take, never a list of numbers or a recap of what happened. If the post still works with the fact removed, remove it.
   - **Sound like someone talking to mates**: "I", "we" (for United), contractions, short blunt sentences, a bit of heat or humour. Say who was good, who was bad, who is to blame.
   - **Make a call**: a prediction, a ranking, a verdict. Being wrong later is fine; being bland is not.
   - Banned reporter phrasing: "X says", "according to", "arrives on", "that means", "the question is", "watch the", "it's worth noting", stat-then-conclusion layouts.
   - Still true: facts must be right, criticise performances and decisions not people's character, never mock fans, no slurs.
   - Reporter (don't): "The pole-sitter hasn't won in Qatar for two years running. 2024: Russell on pole. Verstappen won."
   - Fan (do): "Pole means nothing in Qatar and Russell's about to find out. Max has won here three years straight and I'd still back him from sixth."
   At most one hashtag, no "🧵👇".
4. **Fact-check.** List every claim and confirm it against 2 sources. Fix or cut anything unconfirmed. Say plainly which claims, if any, are not yet sourced.
5. **Visuals (optional, at most one per post).** Higgsfield `gpt_image_2_6`, quality high, 2k, 16:9, about 2 credits each. Estimate the cost first. Style: dark charcoal or navy, bold white condensed type, muted colored bars. Read the finished image and check every word and number; regenerate if anything is wrong. Save to `x-account/assets/`.
   Historic photos: Wikimedia Commons only, with the license confirmed on the file's own page and a credit line in the post.
6. **Deliver.**
   - Save the pack to `x-account/packs/YYYY-MM-DD-<event>-<session>.md` (post time in UTC, format, text, quote URL or visual file, sources).
   - Add the drafts to `x-account/preview/index.html` and republish the artifact, so George can copy them.
   - Send the drafts in chat, each with its character count and, for quote-posts, the link plus the reminder: open the official post → repost icon → Quote → paste (or paste the link at the end of the post).
   - Commit and push.

## Done well

George can read, edit and post the whole pack in under 5 minutes, and nothing in it could draw a Community Note.
