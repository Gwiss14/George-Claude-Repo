# Reverse Siege (prototype)

Tower defence where you play the attacker. An AI warlord builds the fortress; you pick which units to send, in what order and down which lane. After every siege the warlord rebuilds and counters what you did last time.

Open `index.html` in a browser. It's a single file with no build step.

## What's in the prototype

- Three lanes into an enemy core with 20 HP. Deal 20 damage to win.
- Five units: Grunt, Ram, Runner, Sapper (blows up the first tower it reaches), Wyvern (flies straight at the core).
- Four towers: Ballista (ground and air), Mortar (splash, ground), Frost Ward (slows ground), Skyspike (air only).
- The AI keeps a decaying memory of which lanes and unit types hurt it, and spends its budget to counter them. Its budget grows each time you beat it.
- Four warlords, each with an exploitable habit:
  - Marshal Vey overbuilds the gate.
  - The Frost Abbess loves Frost Wards and neglects anti-air.
  - Old Grieve walls off only the lane you used last time.
  - Captain Sorrel always spreads towers evenly.

  A scout's note reveals the habit after you lose twice.
- Progress is saved in the browser (`localStorage`). "Face a new warlord" resets it.

## Balance notes from simulation

- Sending the same army twice gets shut down. Varying lanes and unit mix keeps winning.
- The starting sample army wins about 1 in 5 first sieges, usually falling 1 to 6 damage short.
