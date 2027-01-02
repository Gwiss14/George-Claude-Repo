# Jane and Finch (live page)

The page at https://claude.ai/artifact/KSm9rNVhYcpfAwZQfQPK8C is a bundled build whose
source is on no branch, and more than one session edits it. **Always start from the live page,
not from this folder:** read its current version, save it as `live.html`, then patch that.

- `live.html`: the live page at version 1796937490-305a, the base every change below is patched onto.
- `enemies.js`: how zombies and robots are built, animated and drawn.
- `bake-zombies.mjs`: shrinks the Rooftop Shootout zombie models into `zombie-data.js` (see its header to run it).
- `patch.py`: applies the changes and writes `jane-and-finch.html`. Every anchor must match exactly once.
- `jane-and-finch.html`: the published page.
- `test.mjs`: 50 browser checks. Run `PART=main node test.mjs` and `PART=bot node test.mjs` side by side, or no PART for both.

## Latest change

- **The hero.** Juno is the player's own Higgsfield model (`../hero`): a gentleman in a bowler hat whose umbrella is his gun.
  Outfits repaint his coat and trousers, gun colours repaint the umbrella, and any other hat replaces the bowler.
- **Slower battle pass.** A round pays a quarter of its XP to the pass (`slow:4` in `patch.py`). Tier costs, the
  100 XP missions and the 300 XP daily win are unchanged, so nobody loses a tier. Rank XP is not affected.
- **Realistic zombies.** The five types wear the textured models made with Higgsfield for Rooftop Shootout, cut from about
  6,000 triangles to 1,000-3,400, with a 512 px texture each and the walk baked to a small table the graphics chip plays.
  Shadows use a 300-triangle copy. 150 zombies draw the same number of triangles as the original box models.
- **Bot Battle mode** (`bots:!0` on a mode in `patch.py`). 4:00 against robots: Trooper (shoots), Hound (rushes), Mortar (lobs),
  Juggernaut (three-shot burst) and the Overseer boss (five-shot fan and smash). Their eyes flare for 0.7 s before a shot, only a few
  aim at once, and they fire only when they are on the player's screen with a clear line.

## Earlier changes (already in `live.html`; the old patch is in git at 0f9baca)

Mechanics taken from App Store survivor games (Survivor!.io, Hazeborne: 60s Survivors):

- **Chests.** Grudge always drops one, brutes 6% of the time. A chest is a free upgrade pick plus 15 coins.
- **Rerolls.** 2 per round on the upgrade cards.
- **Evolutions.** Two matching skills at level 3 evolve: Dragon Rounds (Hot Rounds + Lucky Shots, +50% damage),
  Bullet Storm (Rapid Fire + Split Shot, 25% faster fire), Ghost Step (Sneakers + Quick Roll, +20% speed),
  Payday (Coin Magnet + Second Wind, double pull and +50% coins). Cards say what they evolve into.
- **Power pickups.** 1.2% of kills drop a magnet (pulls every coin in) or a bomb (hits everything within 9 m).

Battle pass (free, no paid track):

- 20 tiers, 150 pass XP each. Each round's XP counts, and 3 missions a day pay 100 XP each.
- Rewards: 950 coins in total, 9 looks only the pass gives, and +1 reroll per round at tiers 8 and 16.
- Stored in the existing `rr-save` under `pass`.

Account save:

- The page declares the `db` and `user` capabilities. Progress is written to the viewer's own private
  document `data/users/<id>/save` and still to the device. On load the newer of the two wins.
- Only people who can write data on the artifact get it: the owner, and organisation members at Contributor or above.
  Signed-out visitors and outside visitors on the public link keep device-only saves; the title screen says which applies.

Second round (researched with Firecrawl: Vampire Survivors' Hyper, Hurry and Curse; Survivor.io's daily challenge and elites; Call of Duty's 100-tier pass):

- **Battle pass: 100 tiers.** Tiers 1-20 cost 150 XP each as before, then 15 XP more per tier (63,600 XP in all).
  49 pass-only looks, 16,825 coins, 9 perks (rerolls, +10% coins, +10 max health). CLAIM ALL button.
- **Cosmetics: 97 in all** (was 24 before the pass): 49 from the pass, 23 sold for coins, 21 from rank, 4 free.
  The store has a LOOKS tab for the ones sold for coins.
- **Curse 0-10** on the title screen. Each level: zombies +12% health, +4% speed, +8% more of them, hit 5% harder;
  you earn +15% coins and XP. 0-3 are open; winning on the highest open level opens the next.
- **Elites.** From 1:00, one every 30 s: 8x health, bigger, 15% faster, orange, always drops a chest. Brute chests cut to 3%.
  Zombies also speed up through the round (+20% by 5:00).
- **Four new modes** (11 in all): Hyper Drive, Double Time, Elite Hunt, Daily Challenge (two modifiers picked by the date;
  first win of the day pays 300 pass XP).
- `?curse=N` in the URL overrides the curse level, for testing with `?bot=1`.

## Revert

Publish `live.html` to the same artifact URL, or `git revert` this commit and republish.
