// Player XP, levels and everything they unlock, kept between runs on this device (player asked:
// "add an xp system where things are unlocked progressively"). Also each gun's saved loadout from the
// ARMORY: a skin and three mod slots (sight, barrel, magazine). Nothing here draws anything.

export const XP = {
  kill: { crow: 10, crow_elite: 15, runner: 12, boomer: 18, tank: 40, screamer: 25, grudge: 150, reaper: 250, bot_trooper: 12, bot_hound: 12, bot_mortar: 16, bot_jugger: 40, bot_overseer: 200 },
  headshot: 4,         // extra on a headshot kill
  wave: 25,            // x the wave number, when a wave is cleared
  // XP for the next level: 120 for level 2, then 70 more for each level after
  need: (level) => 120 + 70 * (level - 1),
  maxLevel: 30,   // was 15; levels 16 to 30 added when the player asked for more levels
};

export const GUN_IDS = ['pistol', 'revolver', 'smg', 'assault', 'shotgun', 'rifle', 'crossbow', 'flamethrower', 'launcher', 'cryo', 'tesla', 'minigun'];
export const GUN_NAMES = { pistol: 'PISTOL', smg: 'SMG', shotgun: 'SHOTGUN', rifle: 'RIFLE', launcher: 'SPLAT LAUNCHER', minigun: 'MINIGUN', revolver: 'REVOLVER', flamethrower: 'FLAMETHROWER', tesla: 'TESLA GUN', assault: 'ASSAULT RIFLE', crossbow: 'CROSSBOW', cryo: 'CRYO GUN' };

// Gun skins. `level` = the player level that unlocks it. Look: see skins.js.
export const SKINS = {
  factory: { name: 'FACTORY',        level: 1 },
  desert:  { name: 'DESERT CAMO',    level: 2 },
  comic:   { name: 'COMIC POP',      level: 3 },
  arctic:  { name: 'ARCTIC',         level: 4 },
  toxic:   { name: 'TOXIC',          level: 5 },
  crimson: { name: 'CRIMSON',        level: 6 },
  neon:    { name: 'NEON',           level: 7 },
  hunter:  { name: 'ZOMBIE HUNTER',  level: 8 },
  gold:    { name: 'GOLD',           level: 10 },
  diamond: { name: 'DIAMOND',        level: 12 },
  galaxy:  { name: 'GALAXY',         level: 15 },
  lava:    { name: 'LAVA',           level: 16 },
  tiger:   { name: 'TIGER',          level: 18 },
  ocean:   { name: 'OCEAN',          level: 20 },
  carbon:  { name: 'CARBON',         level: 22 },
  candy:   { name: 'CANDY',          level: 24 },
  holo:    { name: 'HOLOGRAM',       level: 27 },
  king:    { name: 'ZOMBIE KING',    level: 30 },
};

// Gun mods: one per slot, on every gun. `mod` uses the same fields as the in-run upgrades.
export const MODS = {
  sight: {
    iron:     { name: 'IRON SIGHTS', level: 1, text: 'standard' },
    reddot:   { name: 'RED DOT',     level: 2, text: '20% tighter spread',            mod: { spreadMul: 0.8 } },
    scope:    { name: 'SCOPE',       level: 5, text: 'zoom in (right-click / Q / SCOPE): perfect aim, +25% damage', mod: { scope: true } },
    holo:     { name: 'HOLO SIGHT',  level: 17, text: '30% tighter spread, +10% headshot damage', mod: { spreadMul: 0.7, headMulAdd: 0.1 } },
  },
  barrel: {
    standard: { name: 'STANDARD',    level: 1, text: 'standard' },
    long:     { name: 'LONG BARREL', level: 3, text: '+10% damage, +30% range',       mod: { damageMul: 1.1, rangeMul: 1.3 } },
    silencer: { name: 'SUPPRESSOR',  level: 7, text: '+25% headshot damage, steadier', mod: { headMulAdd: 0.25, spreadMul: 0.85 } },
    heavy:    { name: 'HEAVY BARREL', level: 21, text: '+25% damage',                  mod: { damageMul: 1.25 } },
  },
  mag: {
    standard: { name: 'STANDARD',    level: 1, text: 'standard' },
    extended: { name: 'EXTENDED MAG', level: 4, text: '+50% rounds a magazine',       mod: { magMul: 1.5 } },
    quick:    { name: 'FAST MAG',    level: 6, text: 'reload 30% faster',             mod: { reloadMul: 0.7 } },
    drum:     { name: 'DRUM',        level: 19, text: 'double the rounds, reload 15% slower', mod: { magMul: 2, reloadMul: 1.15 } },
  },
};
export const SLOTS = { sight: 'SIGHT', barrel: 'BARREL', mag: 'MAGAZINE' };

// Perks: always on once unlocked.
export const PERKS = {
  cash:  { name: 'STARTING CASH', level: 9,  text: 'start every run with 10 coins' },
  tough: { name: 'THICK SKIN',    level: 11, text: '+20 max health' },
  smg:   { name: 'LOADED UP',     level: 13, text: 'start every run holding an SMG' },
  regen: { name: 'REGENERATION',  level: 23, text: 'slowly heal: 1 health every second' },
  rich:  { name: 'DEEP POCKETS',  level: 26, text: 'zombies drop 25% more coins' },
  dash:  { name: 'QUICK FEET',    level: 29, text: 'one more dash charge' },
};

// Everything a level unlocks, for the level-up banner and the ARMORY's "next unlock" line.
export function unlocksAt(level) {
  const out = [];
  for (const s of Object.values(SKINS)) if (s.level === level) out.push(`${s.name} skin`);
  for (const slot of Object.values(MODS)) for (const m of Object.values(slot)) if (m.level === level) out.push(m.name);
  for (const p of Object.values(PERKS)) if (p.level === level) out.push(p.name);
  return out;
}

const KEY = 'rts-profile';
const fresh = () => ({ xp: 0, level: 1, loadouts: {} });

export class Profile {
  constructor() {
    this.data = fresh();
    try { Object.assign(this.data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private window: start fresh */ }
    this.listeners = [];
  }

  on(fn) { this.listeners.push(fn); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* keep playing without saving */ } }
  get level() { return this.data.level; }
  get xp() { return this.data.xp; }
  get need() { return XP.need(this.data.level); }
  unlocked(item) { return this.data.level >= item.level; }
  perk(id) { return this.unlocked(PERKS[id]); }

  // XP in; may cross one or more levels. Listeners hear { type: 'xp', amount, reason } and { type: 'levelup', level, unlocks }.
  add(amount, reason) {
    const d = this.data;
    if (d.level >= XP.maxLevel) { d.xp = 0; this.save(); return; }
    d.xp += amount;
    for (const fn of this.listeners) fn({ type: 'xp', amount, reason });
    while (d.level < XP.maxLevel && d.xp >= XP.need(d.level)) {
      d.xp -= XP.need(d.level);
      d.level++;
      for (const fn of this.listeners) fn({ type: 'levelup', level: d.level, unlocks: unlocksAt(d.level) });
    }
    if (d.level >= XP.maxLevel) d.xp = 0;
    this.save();
  }

  loadout(gun) {
    const l = this.data.loadouts[gun] || {};
    // anything no longer unlocked (or unknown) falls back to the default
    const pick = (slot, id, def) => (MODS[slot][id] && this.unlocked(MODS[slot][id]) ? id : def);
    return {
      skin: SKINS[l.skin] && this.unlocked(SKINS[l.skin]) ? l.skin : 'factory',
      sight: pick('sight', l.sight, 'iron'), barrel: pick('barrel', l.barrel, 'standard'), mag: pick('mag', l.mag, 'standard'),
    };
  }

  // set one part of a gun's loadout; refuses locked items
  equip(gun, part, id) {
    const item = part === 'skin' ? SKINS[id] : MODS[part]?.[id];
    if (!item || !this.unlocked(item)) return false;
    this.data.loadouts[gun] = { ...this.loadout(gun), [part]: id };
    this.save();
    for (const fn of this.listeners) fn({ type: 'equip', gun, part, id });
    return true;
  }

  // the mods of a gun's loadout, in the in-run upgrade format
  mods(gun) {
    const l = this.loadout(gun);
    return [MODS.sight[l.sight].mod, MODS.barrel[l.barrel].mod, MODS.mag[l.mag].mod].filter(Boolean);
  }

  reset() { this.data = fresh(); this.save(); }
}
