# Progress

## Done
- Stage 1, Design: GDD.md for "Tank Roof Scrap" (fighting game). Player approved and chose the comic look.
- Stage 2, Greybox: playable in the browser with keyboard and touch. Three.js + Vite, no engine.
  - `src/config.js`: every tunable number. Debug panel (` key or ?debug) has sliders for all of them.
  - `src/view/registry.js`: the only place that decides looks (id -> builder). Placeholders face +Z, people have named parts with their own hinges.
  - `src/game/`: gameplay only (states, combo queue, hit-stop, knockback, invulnerability, enemy turn-taking, waves, collisions). Knows nothing about looks.
  - Fixed 120 Hz gameplay steps with interpolated drawing (smooth at 60/120/144 Hz).
  - Comic look in code: toon materials with three hard light bands, black inside-out outline shells.
  - Tests: `npm test` builds, then checks keyboard, combo, debug panel, restart, a good bot (full round), a bad bot (holds into walls and props), phone touch, and frame smoothness.

## Decided
- Player said "surprise me", then asked for a fighting game, then picked the comic look.
- Juno vs three waves of Tin Crows on a rooftop; boss Grudge in wave 3. One attack button, three-hit combo.
- All three characters are people on one humanoid skeleton; Grudge is a bigger humanoid; crow_elite reuses the crow model in orange.
- The game lives in `game/` inside the existing repository (its root was not empty).
- Phone held upright: steeper camera showing ~8.5 m of width that follows Juno (whole width made fighters too small).
- Props sit flush against the walls; if a fighter is ever squeezed inside something, it is put back where it was last step.
- Grudge's smash uses a Text to Motion clip (two-fist overhead slam); library 'slash' is a one-arm swing and is only the fallback.
- Texture plan: shrink fighters to 1024 and props to 512 on load (about 50 MB instead of about 640 MB).
- From the playbook notes, for later stages: 2K textures, Select All animations and "stay in place" on export, recentre clips on the hips, front_kick_01 may really be a side kick, measure when each attack really lands, count the outline in the triangle budget.

- Endless waves (player asked): wave rosters grow from config numbers, Grudge every 5th wave, reinforcements climb in (max 5 on the roof), enemies +8 % health / +5 % damage per wave, best wave kept in the browser. No win screen any more.
- More weapons unlock as waves are cleared (player asked): pipe 1, hammer 2, wrench 4, shovel 6, axe 9; five pads in front of the rack. The five weapons are now one Tripo 'parts' model (`weapons.glb`), replacing the pipe and hammer entries, so assets.json has 7 entries. TRIPO.md regenerated.

- Shooter mode (player asked in a comment on the game page: "Make this a FPS"; chose a shooter with guns, on a separate new page): `fps.html` + `src/fps/`, design in FPS.md. First-person camera, mouse/touch aim, pistol plus five rack guns (smg, shotgun, rifle, splat launcher, minigun), headshots, hit streak combos, elites throw wrenches. Reuses the brawler's waves, enemies, coins and rack by extending Game and View. `npm run test:fps` checks controls, a good bot (7 waves incl. a boss wave) and a bad bot.
- The live brawler page (claude.ai artifact) was republished from elsewhere as "Soluna Rooftop" with a roll/dodge and wave modifiers. That source is not in this repository; it was left untouched.

- iPhone app (player asked "Dedicate this for an iPhone app"; chose both a Home Screen web app and a native Xcode project, with both games in one app): start menu `index.html` (brawler moved to `brawler.html`), Home Screen manifest, icons and offline service worker, a Capacitor `ios/` project with haptics, full screen and no status bar. Instructions in IPHONE.md. `npm run test:app` checks the menu, Home Screen files, offline play and iPhone portrait/landscape.

- PIVOT (player: "These games absolutely suck", then "Think like an App Store game dev"): Roof Rumble is now a one-thumb portrait survivor (ROOF-RUMBLE.md, `index.html`, `src/survivor/`). Auto-attacking Juno, swarms of Crows drawn as instanced parts, level-up cards, Grudge bosses, 5-minute runs, permanent shop. The brawler and the shooter moved under "Classic modes" (`modes.html`). `npm run test:survivor`.

- Player chose to keep only Roof Rumble ("Keep the rooftop brawl game. Stop the other game." → picked Roof Rumble). The brawler (Tank Roof Scrap) and the shooter (Rooftop Shootout) were removed from the app and the repository (still in git history). GDD.md is now the Roof Rumble design; assets.json lists only what Roof Rumble shows.

- ROLL button (player asked): a dodge-roll with a short safe window and a cooldown ring on the button. It passes through Crows and dodges Grudge's smash. The bot uses it when boxed in or when a smash is coming, and the tests check direction, safety and cooldown.

- Unreal port (player asked "port Roof Rumble to Unreal"; UE 5.4+, chose to have it written here and finished on their PC): `unreal/RoofRumble/` is a C++-only project with no assets. The rules (`RRSim.cpp`) are a straight port of sim.js and were compiled with g++ and played headless; the Unreal parts have not been compiled. See `unreal/RoofRumble/README.md`.
- 3D view and hand fighting (player: "make this 3d and add punch kick combos punch: j kick:k"; chose both versions, a lower angled camera, and attacks only on J/K): the camera now sits low behind Juno looking across the roof at the skyline. Auto-punching is gone: PUNCH (J) and KICK (K) buttons, five combos (TRIPLE JAB, ROUNDHOUSE, UPPERCUT, DROP KICK, FURY), a hit counter and the combo string on screen. ROLL moved from K to Space/Shift/L. The same rules, camera and buttons are in the Unreal code; its rules were compiled with g++ and played headless with all five combos.

- Rooftop Shootout is back as its own project in `game/shooter/` (player asked to commit its source). Its published page got, from the player's comments: a power-up vending machine, zombie enemies made with Higgsfield (2 models, 50 credits), gun upgrades with a rifle scope, power-ups dropped by zombies, and 3 discounted deals after every wave. Both test suites pass (`cd game/shooter && npm test`).

- Rooftop Shootout: XP and 15 levels kept between runs, and an ARMORY menu (11 skins, 3 mod slots per gun, 3 perks) unlocked by level (player asked). Tests cover XP, level-ups, the armory, and saving.

- Rooftop Shootout: three more zombie types (runner, boomer, tank) and a second map, the graveyard, picked from a MAP chooser (player asked). Tests cover the wave mix, the boomer's blast, the tank, the graveyard layout and a bot run on each map.

- Rooftop Shootout: unique Higgsfield models for the runner, boomer and tank (75 credits); two more maps (junkyard, ice station; four in total); sprint, jump and dash (player asked for each). Shooting moved from Space to F. Tests cover every map's layout with a bot run on each, and the movement.

- Rooftop Shootout: three more guns (revolver, flamethrower with burning, Tesla gun with chain lightning) and a second boss, the Reaper, who summons runners and enrages at half health; bosses alternate every 5 waves (player asked). Tests cover each gun, the boss turns, summoning and the enrage.

- Rooftop Shootout: RUSH mode (3-minute score attack); zombies from every side with warning arrows; random wave twists; mouse-aim fixes and a sensitivity setting; the runner model replaced by the player's regenerated one; `game/shooter/IDEAS.md` holds ideas from Firecrawl research (player asked for each). Tests cover all of it, with a bot playing a full RUSH.

- Rooftop Shootout: the five ideas from IDEAS.md (Screamer support zombie, supply crates, mystery box, Grudge's charge with a stun, perk machine) and a lobby with game modes and maps (player asked for each). Tests cover all six.

- Rooftop Shootout: the Screamer has its own Higgsfield model (25 credits); XP cap raised from 15 to 30 with 7 skins, 3 mods and 3 perks; two more maps (Gas Station, Neon Street; six in all); two more modes (Boss Rush, Gun Game; four in all) (player asked for each). Tests cover the new levels, each map's layout with a bot run, and both modes.

- Rooftop Shootout: two gun slots with swapping by X, mouse wheel, 1 / 2 or a touch button (player asked). Also fixed: side arrivals and Reaper summons could land on top of another zombie.

- Rooftop Shootout: the rack's pads became one GUN STORE menu like the perk machine; three more guns (assault rifle, crossbow, cryo gun with a slow effect), twelve in all (player asked). Fixed zombie overlaps from Grudge's charge and north-wall arrivals, and waves losing their last elite. Two chancy tests made direct (wrench throw, mouse capture).

- Rooftop Shootout feel pass: radar, damage arcs, damage numbers, kill streaks, low-health warning, footsteps and kill confirm sounds, and settings (sensitivity, field of view, volume) in the lobby. The player invoked the Unreal create-toolset skill for this; it does not apply to a browser game, so the game was enhanced directly.

## Known / open
- The shooter page is about 12.2 MB with seven models; the artifact limit is 16 MB, so only about two more models fit unless the meshes are simplified.
- Mouse aiming while the mouse is captured can only be tested with injected events here: the real feel needs the player's own mouse.
- Tripo (player: "connect to tripo.ai"): an API key for api.tripo3d.ai is saved on the cloud environment (never in the repo), and the connection works. The account has 0 credits, so no models can be made through the API until credits are added.
- Survivor difficulty is tuned against a simple bot (first runs 1:30–3:00 with no shop upgrades). Needs real playtesting on a phone.
- The Home Screen web app needs a public https address; no host chosen yet (must ask the player before creating any public page or account).
- The native app was generated on Linux and has not been built in Xcode yet (needs the player's Mac).
- New Juno states swing/backswing/overhead need animations: slash, plus two Text to Motion clips (listed in assets.json).
- The good bot never needs to block, and loses only 8 health in a full round: the game may be too easy for a careful player. Tune enemy speed, attackGap or damage after the player tries it.
- Draw calls are high (~170 at the busiest moment, half of it the shadow pass) because every placeholder part is its own mesh plus outline. Models in stage 5 will lower this.

- After stage 3, player asked for: combo animations, coins dropped by defeated enemies, weapons and a weapons spot, and textures. Done in the greybox:
  - Combo finisher (all three hits land): slow motion, COMBO! burst, +2 coins; comic words on every hit.
  - Coins drop and are collected; tool rack on the back wall with pipe (6) and hammer (12) pads; weapons hang on Juno's hand_r attach point and break after 15 / 10 hits.
  - Canvas textures painted in code for roof, parapet, building, skyline, crates, tank, rack and pads.
- Stage 3, Asset list: assets.json with 8 Tripo entries: juno, crow (+ crow_elite texture), grudge, crate, water_tank, weapon_rack, pipe, hammer. Lamp posts, coins, pads, roof, parapet and sky are built in code. Waiting for feedback.

- Stage 4: TRIPO.md has the table of all the models and the export settings. Waiting for the player to make them in Tripo Studio and put the GLBs in public/assets/.

- Rooftop Shootout, FIRE button for iOS: bigger target, thumb capture, drag-to-aim while firing, ammo ring and RELOAD state, sideways layout. tests/run-touch-tests.mjs passes; not tried on a real iPhone.

- Rooftop Shootout, other touch buttons for iOS: 72 px, thumb capture, drag-to-aim, DASH charges, SCOPE on state, RELOAD pulse, upright and sideways layouts. Touch tests pass; not tried on a real iPhone.

- Rooftop Shootout, move stick for iOS: resting ring, dead zone, following base, on-screen clamp, wider sprint push with a cue, dropped on focus loss. Touch tests pass; not tried on a real iPhone.

- Unreal port: needs a first compile and fix round on the player's PC; no sounds, haptics, comic font or toon outlines yet.

## Next
- Stage 5, Swap: load each GLB in place of its placeholder (when the player says they are in).
