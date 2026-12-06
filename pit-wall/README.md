# Pit Wall (work in progress)

F1-style race strategy for your phone. You run strategy for Kestrel: tyre calls, pit stops, driver modes and safety car decisions across a six-race season. Renzo Calder of Corsa Nera keeps a notebook of your habits (undercuts, overcuts, safety car stops) and counters them.

Open `index.html` in a browser. Single file, no build step. Art in `art/` was generated with Higgsfield.

## Keep-playing loop

- Three goals per race, one star each.
- Stars carry across seasons and unlock permanent perks.
- Calder's notebook carries across seasons; rivals start quicker each season.

## Race drama

- Lights-out start sequence, then live callouts for every pass, safety car, crash, final lap and win.
- Attack and defend: when a Kestrel is within about a second of another car, the card offers a boost for the next lap (limited charges per race). Attack costs tyre life.
- Crashes and engine failures. Crashes bring out the safety car. Pushing on worn tyres raises your own risk.
- The tower flashes when positions change; the map shows battle tethers and rings for passes, boosts and crashes.

## XP

XP is earned live (on-track passes, extra for passing Corsa Nera, undercuts that work, wins, Corsa retirements) and after the race (finishing positions, race goals, finishing at all). It never resets. Levels raise your rank, and every third level adds a battle boost per driver per race.

## Garage: level rewards

Cosmetic only, so race balance is untouched. Open **Garage · Rewards** from the title screen to see your level, rank and XP bar, every reward with the level that unlocks it, and to equip what you have. The post-race level banner names anything you just unlocked.

| Level | Reward |
| --- | --- |
| 1 | Kestrel cyan accent, Night violet track glow, Rookie badge (defaults) |
| 2 | Volt lime accent |
| 3 | Undercut artist badge |
| 4 | Ember track glow |
| 5 | Podium gold accent |
| 6 | Safety car savant badge |
| 7 | Lagoon track glow |
| 8 | Hot magenta accent |
| 9 | Rose track glow |
| 10 | Calder's nemesis badge |
| 11 | Papaya accent |
| 12 | Ice track glow |
| 13 | Pure white accent |
| 15 | Paddock legend badge |

The car accent recolours your cars' glow on the map, your driver cards, the tower highlight and primary buttons (it sets `--kestrel` on `body`). Track glow recolours the circuit edge (`--trackedge`). The badge shows next to your rank. Choices are saved in the career save (`META.equip`, `META.unlocked`).

## Daily challenges

Three challenges a day, picked from the date so everyone gets the same set on the same day. They show on the pre-race screen and in the Garage. Complete one in a race and it pays 40 to 80 bonus XP as its own row in the post-race XP breakdown. Each pays once per day (`META.daily`).

Pool: pass 3 cars; pass a Corsa Nera car; win an attack boost (pass while attacking); make an undercut work; both cars in the top 5; beat Calder's best car; pit under the safety car; finish on the podium; use no boosts and finish top 5; gain 3 places from the grid with one driver.

## Boosters

Seven booster types (Attack, Defend, ERS burst, Slipstream, Tyre saver, Fresh grip, Rapid stop) live in a team inventory that carries over every race and season. Each driver card shows three booster cards picked for the moment (Attack/Defend when wheel to wheel). After every race you pick one of three booster packs. Per-race uses per driver grow with your level. The Garage (title, pre-race and post-race) shows the stock.

## Race views

The camera button on the race screen switches between the track map and a chase cam behind either Kestrel: a pseudo-3D road that bends with the real circuit, the cars ahead placed by their real gap, a mirror for the car behind and a duel bar against the nearest Corsa Nera car. Design cues (head-to-head focus, quick in-race calls) were drawn from mobile race-management games; the view and art are original.

## Look

Glass: frosted panels over a painted night map of each circuit, cyan accent by default (change it in the Garage), Outfit type.
