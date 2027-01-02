# Rooftop Shootout — first-person zombie shooter

Juno holds a rooftop against endless waves of zombies with guns she buys, upgrades and powers up. It started as the shooter mode of the old brawler *Tank Roof Scrap* (the player asked for it on the game page: "Make this a FPS"), so it still runs on that game's shared code, copied here in `src/game`, `src/view`, `src/ui`. The brawler was removed from the repository when the player kept only Roof Rumble; this folder keeps the shooter on its own because its published page (a claude.ai artifact) is still being worked on.

## Run, test, publish

```
npm install
npm run dev            # play it locally
npm test               # both test suites (needs the pre-installed Chromium + Playwright)
npm run build:single   # dist-single/rooftop-shootout.html: the one-file page that is published
```

`tests/run-fps-tests.mjs` checks the controls, buying, and a good and a bad bot. `tests/run-feature-tests.mjs` checks the power-up machine, gun upgrades and the scope, dropped power-ups, the deals after a wave, the zombie bodies, and a 6-wave bot run through a boss.

## Added after the player's comments on the published page

- **Power-up machine** ("add a buy station where player can buy powerups"): a vending machine against the south wall with four pads. HEALTH PACK 5 coins (+40 health), RAPID FIRE 10 (shoot 2x faster, 20 s), DOUBLE DAMAGE 12 (2x damage, 20 s), SPEED BOOST 6 (40 % faster, 25 s). Buying one that is running adds time. Active ones show under the coins with seconds left.
- **Zombies** ("use higgsfield to make the player models look like zombies"): two rigged models with a Monster_Walk clip, made with Higgsfield (Meshy text-to-3D) and stored in `src/fps/models/` (textures shrunk to 1024 px). The regular zombie replaces the Crows (orange-tinted for the wrench-throwing elites); a big zombie with a red vest replaces Grudge. Only the look changed: hit circles and AI are the same. `src/fps/zombies.js`.
- **Gun upgrades** ("make the guns upgradeable, for example a scope on the rifle"): the purple UPGRADE bench next to the machine upgrades the gun in hand; two upgrades per gun, bought in order, kept for the run. Rifle: SCOPE (right-click, Q, or SCOPE on touch: zooms to 24°, perfect aim, +25 % damage, slower aiming) then AP ROUNDS. Pistol: hollow points, quick mag. SMG: drum mag, laser sight. Shotgun: tight choke, extra shells. Launcher: big blast, auto loader. Minigun: light frame, hot barrel. All numbers in `src/fps/setup.js`.
- **Power-ups from kills** ("when player kills enemy enemy drops power ups"): 14 % of knocked-out zombies (the boss always) drop a spinning power-up; walk over it to take it. Free, but half the machine's strength (heal 25, or half the time). Gone after 12 s.
- **Deals every wave** ("every wave offer powerups to buy with coins"): after each cleared wave, 3 deals at 20 % off (power-ups, the next upgrade for your gun, an ammo refill). Click or press 1 / 2 / 3; the next wave waits until NEXT WAVE / Enter, or 20 s.
- **XP and levels** ("add an xp system where things are unlocked progressively"): 10 XP a zombie, 15 an elite, 150 the boss, +4 for a headshot kill, and 25 x the wave number for clearing a wave. Level 2 needs 120 XP, each level after 70 more, up to level 15. Kept on the device between runs. The level and bar sit under the health bar; a banner names what each level unlocks. `src/fps/progress.js`.
- **ARMORY** ("add skins to the game with a menu where guns can be modified"): the ARMORY button, G, or the end screen. The run pauses. Per gun: a skin and one mod in each of three slots, shown on a turning 3D preview and on the gun in hand, saved per gun. `src/fps/armory.js`, looks in `src/fps/skins.js`.
  - Skins (level): Factory 1, Desert Camo 2, Comic Pop 3, Arctic 4, Toxic 5, Crimson 6, Neon 7, Zombie Hunter 8, Gold 10, Diamond 12, Galaxy 15.
  - Sight: Red Dot 2 (20 % tighter), Scope 5 (zoom on any gun). Barrel: Long 3 (+10 % damage, +30 % range), Suppressor 7 (+25 % headshot damage, steadier). Magazine: Extended 4 (+50 % rounds), Fast Mag 6 (reload 30 % faster).
  - Perks: Starting Cash 9 (10 coins), Thick Skin 11 (+20 max health), Loaded Up 13 (start with an SMG).
  - ARMORY mods are permanent and stack with the in-run upgrades from the bench.
- **More zombie types** ("add more zombie types"): they take the places of regular zombies as waves go on, so waves do not get longer. All numbers in `src/fps/setup.js` (`CONFIG.zombieMix`, `CONFIG.boomer`).
  - **Runner** (from wave 3, up to 3): small, reddish, 4.6 m/s, 18 health, quick weak swipes.
  - **Boomer** (from wave 4, up to 2): bloated, glowing green. Blows itself up when it reaches you (22 damage), and when shot dead: the blast (2.4 m) hurts other zombies for 45 and you for up to 14 if you are close. Shoot it from far away, or next to its friends.
  - **Tank** (from wave 6, up to 2): a steel-blue hulk with 170 health, slow, cannot be knocked down, slams for 18 and floors you.
  - Each has its own Higgsfield model (player asked: "generate unique models for the new zombies"; 75 credits): a wiry runner in a red hoodie, a bloated boomer with glowing boils, a tank in riot armour. Seven models in `src/fps/models/` (with the Reaper and the Screamer), textures shrunk to 1024 px; the one-file page is about 12.2 MB with them (the artifact limit is 16 MB, so there is room for about two more).
- **Graveyard map** ("a new map"): the MAP button (or M) opens a chooser; picking a map reloads the page into it and is remembered (`?map=graveyard` also works). A walled graveyard at night, 22 x 16 m (the roof is 16 x 10): moon, stars, fog, ten gravestones and a crypt to take cover behind, dead trees, lamp glows. The rack is in the north-east corner, the power-up machine and upgrade bench on the south wall. Each map keeps its own best wave. Layout and look in `src/fps/maps.js`; a new map is one more entry there.
- **More maps** ("add more maps"): **Junkyard** (24 x 14 m, dusk: car wrecks, a shipping container, tyre stacks, a rusty fence, a crane on the horizon) and **Ice Station** (20 x 18 m: ice rocks, a red radio hut, fuel barrels, northern lights, falling snow). Four maps in the chooser. Each map is one entry in `DEFS` in `src/fps/maps.js`.
- **Movement** ("add better mobility"), numbers in `CONFIG.move`:
  - **Sprint** (hold Shift, or push the touch stick all the way forward): 1.6x speed going forward, 4 s of stamina that refills after 0.7 s of rest. Not while scoped.
  - **Jump** (Space, JUMP on touch): about 1 m high. Above 0.45 m, zombie swipes and slams miss; blasts and thrown wrenches still hit.
  - **Dash** (C, DASH on touch): 2.4 m in the direction you are moving (backward when standing still), nothing can hurt you for 0.3 s. Two charges, 2.6 s each to come back.
  - Shooting moved from Space to F (clicking still shoots). The stamina bar and dash charges are bottom-left.
- **New guns** ("add new guns"): a third row of pads in front of the rack. Nine guns in all; each has two bench upgrades and takes ARMORY skins and mods. Numbers in `CONFIG.guns` (`src/fps/setup.js`).
  - **Revolver** (from wave 3, 10 coins): six heavy, accurate shots (34 damage, 2.5x headshots). Upgrades: Speed Loader, Magnum Rounds.
  - **Flamethrower** (wave 5, 20 coins): 6.5 m reach; anything it touches burns for 3 s (9 damage a second) after you stop. Upgrades: Pressure Valve, Napalm.
  - **Tesla Gun** (wave 8, 28 coins): the bolt jumps to up to 3 more zombies within 4.5 m, keeping 70 % of its damage each jump. Upgrades: Capacitor (+2 jumps), Overcharge.
- **The Reaper** ("a new boss"): the bosses take turns: Grudge on waves 5, 15, ..., the Reaper on 10, 20, .... 300 health, cannot be knocked down, swipes (14) and slams (24, floors you). Every 7 s it calls 2 runners out of the ground (at most 10 in a fight, 6 zombies alive at once). Below half health it enrages: 45 % faster and calls every 4.5 s. Drops 16 coins and a power-up; 250 XP. Its own Higgsfield model (25 credits). Numbers in `CONFIG.reaper`.
- **RUSH mode** ("add a new game mode"): the chooser (M, or the button showing map and mode) now has MODE on top. RUSH is 3 minutes with no breaks and no deals, every rack gun unlocked, 15 coins to start. Zombies keep coming (4 alive at first, up to 10), tougher every 30 s, Grudge at 2:00. Score per kill (100 to 2,500) times a streak multiplier: each kill within 3 s of the last adds 1, up to x5. The run ends at 0:00 or when you are knocked out; the score counts either way, the best is kept per map, and it pays 2 bonus XP per 100 points. Numbers in `CONFIG.rush`.
- **Zombies from every side** (from the research in `IDEAS.md`): from wave 2 (20 s into a RUSH), 35 % of zombies, rising to 65 %, climb in over the west, east or south wall instead of the north one, never within 4.5 m of you. A red arrow around the crosshair points at each for 1.8 s. `CONFIG.sides`.
- **Wave twists** ("it's starting to get boring, enhance the game"): from wave 3 every non-boss wave has one random rule change, shown under the wave number: FRENZY (faster zombies, double coins), GOLD RUSH (triple coins), GLASS BONES (half health, double damage), MOON JUMP (low gravity), HEAD HUNTER (headshots x2, body x0.7), THICK FOG (+50 % XP), THE HORDE (weaker zombies, three more at once). `CONFIG.twists`.
- **Mouse fixes** ("fix bugs with mouse movements"): the click that captures the mouse no longer fires; a single huge movement report (a browser quirk that spun the view) is ignored; closing the deals, armory, map chooser or end screen hands the mouse straight back; fire and scope can no longer stick when the capture is lost; where the page cannot capture the mouse, dragging aims without shooting and a click shoots once; `[` and `]` change the sensitivity (kept on the device).
- The runner's model was replaced with a regenerated one the player supplied (one head now).
- **Five ideas from `IDEAS.md`** ("build all five ideas"), numbers in `src/fps/setup.js`:
  - **The Screamer** (`CONFIG.screamer`): a purple support zombie, from wave 5 (one a wave). It stays 7 m back and never attacks; zombies within 5.5 m of it move 30 % faster and heal 5 health a second, shown by a purple tint and a pulsing ring. Shoot it first. Its own Higgsfield model (player asked; 25 credits): a gaunt zombie in a purple gown, mid-scream.
  - **Supply crates** (`CONFIG.crate`): every 3rd wave (every 45 s in RUSH) a crate lands at least 5 m away under a beam of light. Stand within 1.7 m for 4 s to open it (progress falls off if you leave); it holds a gun if you only have the pistol, the next upgrade for your gun, or 15 coins with ammo and 25 health. Gone after 50 s.
  - **Mystery box** (`CONFIG.mystery`): the purple chest next to the upgrade bench: 15 coins for a random gun, 10 % of the time fully upgraded (JACKPOT).
  - **Grudge's charge** (`CONFIG.charge`): about every 8 s, from 4 m or more, he roars for 1 s (red lane on the ground, he flashes red) then charges 10 m in a straight line: 26 damage and a knockdown. If he misses and runs into something he is stunned for 2.6 s and takes 50 % more damage.
  - **Perk machine** (`CONFIG.perks`): the teal cabinet left of the power-up machine; E opens a menu (the run waits). One of each per run: Quick Hands (reload 40 % faster, 16), Long Legs (third dash charge, 16), Juggernaut (+40 max health, 22), Coin Magnet (12), Second Wind (get up once with 50 health, 30).
- **Lobby** ("add a lobby with game modes"): the game opens on a lobby with the title, your level, PLAY, ARMORY, the game modes and the maps. M brings it back mid-run (PLAY becomes RESUME); the end screen has a LOBBY button. Test pages skip it with `?fresh`, `?bot` or `?nolobby`.
- **More levels** ("add more levels"; the player chose both player levels and maps): the XP cap is 30, up from 15. New unlocks: skins Lava 16, Tiger 18, Ocean 20, Carbon 22, Candy 24, Hologram 27, Zombie King 30; mods Holo Sight 17 (30 % tighter, +10 % headshots), Drum 19 (double rounds, reload 15 % slower), Heavy Barrel 21 (+25 % damage); perks Regeneration 23 (1 health a second), Deep Pockets 26 (+25 % coins), Quick Feet 29 (one more dash charge). `src/fps/progress.js`, `src/fps/skins.js`.
- **Two more maps** (six in the lobby): **Gas Station** (26 x 16 m, the biggest: desert at noon, two pumps under a canopy, rocks, cacti, a wreck, long sight lines) and **Neon Street** (24 x 14 m: a city street at night in the rain, cars and a bus, neon sign posts, hydrants; it uses the junkyard's layout).
- **Two more modes** ("add different modes as well"; four in the lobby), numbers in `CONFIG.bossRush` and `CONFIG.gunGame`:
  - **Boss Rush**: every wave is a boss wave. Grudge and the Reaper take turns, from wave 3 they come together, and each wave adds a runner (up to 4). Every gun unlocked, 30 coins to start, deals between waves, its own best wave per map.
  - **Gun Game**: the RUSH horde with no clock. 5 kills with each of the nine guns in order (pistol, revolver, SMG, shotgun, rifle, flamethrower, Tesla gun, launcher, minigun), ammo never runs out, guns cannot be bought. The last kill wins; the finishing time is kept per map (lower is better).
- **Two gun slots** ("allow player to hold two guns", "switching guns by the scroll wheel"): a run starts with the pistol and an empty slot. A new gun (rack, mystery box, crate) goes into the empty slot and comes to hand; with both slots full it replaces the gun in hand. Swap with X, the mouse wheel (down = slot 2, up = slot 1, by direction so a long scroll cannot flip back and forth), 1 / 2, or SWAP on touch; it takes 0.3 s and abandons a reload in progress. A gun that runs dry is dropped and the other comes up; with nothing left you get the pistol back. The other gun and its ammo show above the one in hand. GUN GAME keeps a single gun.
- Fixed with it: a zombie arriving over a side wall, or summoned by the Reaper, could land on top of another zombie; both now look for a clear spot.
- **Gun store** ("make the gun store similar to the perk store"): the separate pads in front of the rack are gone. One pad (an SMG turns above it) opens a GUN STORE menu with E, like the PERKS machine, and the run waits. It lists every gun with a line about it, its price, or the wave that unlocks it. Buying a gun you already carry refills it instead. Keys 1 to 9 buy the first nine; Esc or E closes. The bot buys through the same rules without the menu.
- **Three more guns** ("add more guns"), twelve in all, each with two bench upgrades, ARMORY skins and mods:
  - **Assault Rifle** (wave 2, 12 coins): accurate automatic fire, 13 damage, 30 rounds. Upgrades: Grip, High Velocity.
  - **Crossbow** (wave 4, 16 coins): one bolt for 80 that goes through five zombies and floors them. Upgrades: Quiver (3 bolts), Broadheads.
  - **Cryo Gun** (wave 7, 24 coins): a 10 m freezing stream; zombies it touches move at 40 % speed for 3 s and turn icy blue. Upgrades: Deep Freeze, Wide Nozzle.
- Fixed with it: Grudge's charge could grind a zombie against a wall (he now flings zombies in his lane aside and knocks them down); a zombie climbing in over the north wall could land on one still standing there; and the special zombies could push every wrench-throwing elite out of a wave (one always stays now).
- **Feel pass** (the player asked to enhance the shooter's overall experience; `src/fps/feel.js`, numbers in `FEEL`). None of it changes the rules:
  - **Radar** (top right): zombies within 14 m as dots that turn with your view; bosses big and orange, Screamers purple, Boomers green, the supply crate yellow, dropped power-ups green squares.
  - **Damage arcs**: a red arc around the crosshair points at whatever just hit you, for 1.2 s.
  - **Damage numbers** on every hit, summed per zombie over 0.22 s so fast guns do not flood the screen; red and bigger for headshots.
  - **Kill streaks**: DOUBLE KILL, TRIPLE KILL, QUAD KILL, RAMPAGE, UNSTOPPABLE for kills within 2.5 s of each other.
  - **Low health**: under 30 % the screen edge pulses red and a heartbeat plays, faster as health drops.
  - **Sounds**: footsteps (quicker when sprinting) and a kill confirm, higher for a headshot.
  - **Settings** in the lobby: mouse sensitivity, field of view (60 to 100) and volume, kept on the device.

- **BOT BATTLE and the hero** ("add the same changes to rooftop shootout and make the character a hero", with their own Higgsfield model as the reference):
  - **BOT BATTLE**, a fifth mode: waves of robots instead of zombies, with its own best wave per map. Troopers keep their distance and shoot, hounds rush in (from wave 2), mortars lob shells (from wave 3, at most 2), juggernauts fire three-shot bursts (from wave 4), and the Overseer leads every 5th wave with a five-shot fan. Eyes flare for 0.75 to 1 s before a shot; they only aim from inside your view with a clear line, and few at once. A bolt does not take the controls away. Numbers in `CONFIG.botGuns` and `CONFIG.botMix` (`setup.js`), looks in `robots.js`.
  - **The hero**: Juno is a gentleman in a bowler hat and overcoat. He stands in the lobby, and his fist and sleeve hold every gun. `heroView.js`; the model and rig are shared with Jane and Finch in `../hero`.
  - Test: `node tests/run-bots-tests.mjs`.

## Core loop

Aim and shoot the Crows climbing over the back wall → back away from the ones rushing you and sidestep the wrenches the elites throw → defeated Crows burst into coins → between waves, walk onto a pad at the tool rack and buy a gun → new guns unlock as waves are cleared → endless, harder waves.

## Controls

- **FIRE button on an iPhone** ("optimize the fire button for when playing on iOS"):
  - 104 px wide, and touches up to 18 px outside the circle still count.
  - The thumb is captured: sliding off the button keeps firing until you lift it. Before, leaving the circle stopped the gun.
  - Dragging while you hold FIRE aims, so one thumb shoots and follows a target (`CONFIG.fps.fireDragLook`).
  - No text selection, callout or magnifier from a long press; firing stops if the page loses focus (a call, the home swipe).
  - The rim of the button is the magazine: it empties as you shoot, turns red for the last quarter, and the button reads RELOAD with a blue rim filling up while reloading.
  - Phone held sideways: JUMP, DASH and SWAP sit in columns left of FIRE instead of running into the top bar.
  - Test: `node tests/run-touch-tests.mjs` (iPhone 14 sideways, real touch events). Not yet tried on a real iPhone.

- **The other touch buttons on an iPhone** ("optimize the other touch buttons for iOS too"): JUMP, DASH, RELOAD, BUY, SCOPE and SWAP get the same care as FIRE.
  - All 72 px (were 66 to 70), with 9 px of slack around each; no long-press callout, selection or magnifier.
  - The thumb is captured: a press is not cut short by rolling off the edge, and a drag that starts on a button still aims.
  - DASH shows the charges left ("DASH 2"), its rim fills as a charge comes back, and it greys out at zero.
  - SCOPE lights up while zoomed. RELOAD turns red and pulses on an empty magazine.
  - Layouts for an upright and a sideways phone, checked for overlaps on iPhone 14 (both ways) and iPhone SE.

- **Move stick on an iPhone** ("optimize the move stick for iOS too"). Numbers in `CONFIG.fps.stick`.
  - A faint ring bottom-left shows where the thumb goes; the stick still appears wherever you touch the left half, and lights up while used.
  - Dead zone: the first 14 % of travel does nothing, so a resting thumb does not creep. Past it, speed ramps smoothly from zero.
  - The base follows a thumb that slides past the rim, so reversing answers at once instead of after a long pull back.
  - Near the screen edge or the home bar the picture of the stick stays fully on screen; input still reads from where the thumb landed.
  - Sprint is a full push that is mostly forward (was straight up only); the knob turns yellow while sprinting.
  - Losing focus (a call, the home swipe) drops the stick, so you are never left walking. No scroll, selection or callout from the play area.

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Aim | Mouse (click to lock it, Esc to free it; dragging also aims) · left/right arrows turn | Drag on the right half |
| Move | WASD / up and down arrows, relative to where you look | Drag on the left half (thumb-stick) |
| Sprint / Jump / Dash | Shift / Space / C | Stick all the way forward / JUMP / DASH |
| Shoot | Click or F (hold for automatic fire) | Tap anywhere (a quick touch that doesn't drag) · or, while one finger aims or moves, put another finger down (hold to keep firing) · or hold FIRE |
| Swap guns | X, mouse wheel, or 1 / 2 | SWAP (shown with two guns) |
| Reload | R (also automatic when the magazine is empty) | RELOAD (shown when it helps) |
| Buy | E at the gun store, the power-up machine, the upgrade bench, the mystery box or the perk machine | BUY (shown when you stand on a pad) |
| Scope (rifle with SCOPE) | Hold right-click, or Q to toggle | SCOPE |
| Map and mode | M, or the button showing them | The same button |
| Mouse sensitivity | [ and ] | |
| Armory | G, or the ARMORY button | ARMORY button |
| Wave deals | Click, or 1 / 2 / 3; Enter for the next wave | Tap |
| Debug panel | ` | add `?debug` |

## Win and lose

Waves never end. Lose when Juno's health reaches zero; the end screen shows the wave reached and the best wave. Waves grow exactly as in the brawler (GDD.md), Grudge every 5th wave.

## Camera

First person at 1.55 m eye height, 75° field of view, with walk bob, recoil kick, a small tilt when hit and a fall to the floor when knocked down. Juno's body is hidden. The gun in hand is drawn in its own pass after the world, so it never sinks into a wall.

## Guns

The pistol is always in hand and never runs out. A bought gun comes with its spare ammo; when it is empty, Juno goes back to the pistol.

| Gun | On sale from | Cost | Damage | Shots/s | Magazine | Spare ammo | Notes |
|---|---|---|---|---|---|---|---|
| pistol | start | — | 10 | 4 | 10 | ∞ | headshot ×2 |
| smg | wave 1 | 8 | 6 | 11 | 30 | 120 | wide spread |
| shotgun | wave 2 | 12 | 8 × 7 | 1.3 | 6 | 30 | 5+ pellets on one Crow knock it down |
| rifle | wave 4 | 15 | 45 | 1.6 | 5 | 25 | goes through up to 3 Crows, headshot ×2.5 |
| splat launcher | wave 6 | 22 | 60 blast | 0.9 | 4 | 12 | 2.2 m blast that knocks Crows down |
| minigun | wave 9 | 30 | 7 | 20 | 200 | 400 | walk at 70 % speed |

- **Headshot:** the top 18 % of a Crow counts as the head.
- **Combo:** 5 hits in a row without a miss pays out a COMBO, with a short slow motion and 2 bonus coins.
- **Flinching:** a Crow flinches at most every 0.5 s, so fast guns cannot stun-lock it.

## Enemies

- **Crows and Grudge** rush in and punch as in the brawler, taking turns.
- **Orange elites** mostly stay back and **throw a wrench**: an arcing throw at 9 m/s, aimed a little ahead of Juno, for 8 damage. Every third attack is a jab instead. A thrown wrench stops on props and the floor.

## New states and the animations they need

- **elite: throw.** Windup then release at 55 % of 0.8 s. Animation: `throw: a man winds back his right arm and throws a small object overhand, then returns to a ready stance` (Text to Motion).
- **Juno:** no new body animations (her body is never seen). The guns are new held props: they need models, listed below.

## Objects added

| id | What it is | Size (m) | Faces |
|---|---|---|---|
| `pistol`, `smg`, `shotgun`, `rifle`, `launcher`, `minigun` | Guns, built in code for now | 0.2 – 0.85 long | barrel along +Z, grip at the origin |

For Tripo, the five rack guns can be one model with parts, like the melee weapons (`weapons` in assets.json); the pistol is small and can stay built in code.
