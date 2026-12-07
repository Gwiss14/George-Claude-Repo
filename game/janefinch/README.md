# Jane and Finch (live page)

The page at https://claude.ai/artifact/KSm9rNVhYcpfAwZQfQPK8C is a bundled build whose
source is on no branch. So changes are patched into the bundle:

- `live.html`: the page as it was published before this change (the baseline).
- `patch.py`: applies the changes and writes `jane-and-finch.html`. Every anchor must match exactly once.
- `jane-and-finch.html`: the published page.
- `test.mjs`: 26 browser checks (`node test.mjs`), including a bot playing a full round.

## What the patch adds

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

## Revert

Publish `live.html` to the same artifact URL, or `git revert` this commit and republish.
