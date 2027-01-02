// Turns the shared settings into the shooter's settings. Imported first by the FPS page only,
// so the brawler (index.html) is untouched.

import { CONFIG } from '../config.js';
import { WEAPON_PADS } from '../game/level.js';
import { REGISTRY } from '../view/registry.js';

CONFIG.fps = {
  eyeHeight: 1.55,
  fov: 75,
  moveMul: 1.1,          // Juno walks a little faster than in the brawler
  lookSpeed: 0.0026,     // radians per pixel of mouse or finger movement
  turnKeys: 2.4,         // radians per second with the left/right arrow keys
  tapTime: 0.3,          // s: a touch on the aiming side shorter than this, that barely moves, is a shot
  tapSlop: 14,           // px it may move and still count as a tap
  comboEvery: 5,         // hits in a row without missing for a COMBO
  staggerEvery: 0.5,     // s: a Crow flinches at most this often, so fast guns do not stun-lock
  headshotTop: 0.18,     // the top 18 % of a fighter's height counts as the head
  hitRadiusAdd: 0.08,    // targets are a little fatter than their collision circle
  throwSpeed: 9,         // m/s of a thrown wrench
  throwGravity: 12,
};

// Guns. The pistol is always in hand and never runs out; the rack sells the rest.
// damage per pellet · rate in shots/s · spread in radians · ammo = spare rounds that come with it
CONFIG.guns = {
  pistol:   { damage: 10, pellets: 1, rate: 4,   mag: 10,  reload: 1.0, spread: 0.01,  range: 40, push: 0.3, headMul: 2,   moveMul: 1 },
  smg:      { damage: 6,  pellets: 1, rate: 11,  mag: 30,  reload: 1.4, spread: 0.045, range: 30, push: 0.15, headMul: 1.5, moveMul: 1,    ammo: 120 },
  shotgun:  { damage: 7,  pellets: 8, rate: 1.3, mag: 6,   reload: 1.8, spread: 0.09,  range: 14, push: 0.25, headMul: 1.5, moveMul: 0.95, ammo: 30, knockdownPellets: 5 },
  rifle:    { damage: 45, pellets: 1, rate: 1.6, mag: 5,   reload: 1.6, spread: 0.002, range: 60, push: 0.8, headMul: 2.5, moveMul: 0.95, ammo: 25, pierce: 3 },
  launcher: { damage: 60, pellets: 1, rate: 0.9, mag: 4,   reload: 2.0, spread: 0.01,  range: 40, push: 2.5, headMul: 1,   moveMul: 0.9,  ammo: 12, blast: 2.2 },
  minigun:  { damage: 7,  pellets: 1, rate: 20,  mag: 200, reload: 3.0, spread: 0.06,  range: 35, push: 0.1, headMul: 1.5, moveMul: 0.7,  ammo: 400 },
};

// What the rack sells, when, and for how much (replaces the melee weapons on this page).
CONFIG.weapons = {
  smg:      { unlockWave: 1, cost: 8 },
  shotgun:  { unlockWave: 2, cost: 12 },
  rifle:    { unlockWave: 4, cost: 15 },
  launcher: { unlockWave: 6, cost: 22 },
  minigun:  { unlockWave: 9, cost: 30 },
  padRadius: 0.45,
};
// One pad in front of the rack opens the GUN STORE menu (see the end of this file); an SMG turns above it as its sign.
WEAPON_PADS.splice(0, WEAPON_PADS.length, { weapon: 'smg', x: 4.6, z: -3.6 });

// Orange elites mostly stay back and throw wrenches; every third attack is a jab.
CONFIG.attacks.eliteThrow = { length: 0.8, lands: 0.55, ends: 0.6, damage: 8, reach: 7, push: 0.6, knockdown: false, ranged: true };
CONFIG.enemies.crow_elite.attacks = ['eliteThrow', 'eliteJab'];
CONFIG.enemies.crow_elite.smashEvery = 3;
CONFIG.juno.speed = 4.5;

// Power-up station (player asked: "add a buy station where player can buy powerups"): a vending
// machine against the south wall with four pads. Stand on a pad, press E (or BUY) to buy.
// time: seconds it lasts (buying again while it runs adds the time); health is instant.
CONFIG.powerups = {
  health: { name: 'HEALTH PACK',   cost: 5,  heal: 40,             color: 0x3ee08f, text: '+40 health' },
  rapid:  { name: 'RAPID FIRE',    cost: 10, time: 20, mul: 2,     color: 0xffd23f, text: 'shoot 2x faster for 20 s' },
  damage: { name: 'DOUBLE DAMAGE', cost: 12, time: 20, mul: 2,     color: 0xff4a4a, text: '2x damage for 20 s' },
  speed:  { name: 'SPEED BOOST',   cost: 6,  time: 25, mul: 1.4,   color: 0x7fe0ff, text: 'run 40% faster for 25 s' },
};
export const POWER_STATION = { x: -2.25, z: 4.3, hx: 1.6, hz: 0.25, height: 2.0 };
export const POWER_PADS = [
  { power: 'health', x: -3.6, z: 3.5 },
  { power: 'rapid',  x: -2.7, z: 3.5 },
  { power: 'damage', x: -1.8, z: 3.5 },
  { power: 'speed',  x: -0.9, z: 3.5 },
];

// Gun upgrades (player asked: "make the guns upgradeable, for example a scope on the rifle").
// Bought at the UPGRADE bench next to the power-up machine; each gun has two, bought in order,
// and they stay for the run even if the gun is swapped and bought again.
CONFIG.gunUpgrades = {
  pistol:   [{ name: 'HOLLOW POINTS', cost: 8,  text: '+50% damage',                 mod: { damageMul: 1.5 } },
             { name: 'QUICK MAG',     cost: 10, text: '16 rounds, faster reload',    mod: { mag: 16, reloadMul: 0.6 } }],
  smg:      [{ name: 'DRUM MAG',      cost: 10, text: '60 rounds a magazine',        mod: { mag: 60 } },
             { name: 'LASER SIGHT',   cost: 12, text: 'much tighter spread',         mod: { spreadMul: 0.4 } }],
  shotgun:  [{ name: 'TIGHT CHOKE',   cost: 10, text: 'tighter spread, more reach',  mod: { spreadMul: 0.6, rangeMul: 1.5 } },
             { name: 'EXTRA SHELLS',  cost: 14, text: '+4 pellets a shot',           mod: { pelletsAdd: 4 } }],
  rifle:    [{ name: 'SCOPE',         cost: 12, text: 'right-click, Q or SCOPE zooms in: perfect aim, +25% damage', mod: { scope: true } },
             { name: 'AP ROUNDS',     cost: 16, text: '+40% damage, goes through 6', mod: { damageMul: 1.4, pierce: 6 } }],
  launcher: [{ name: 'BIG BLAST',     cost: 15, text: '50% bigger explosions',       mod: { blastMul: 1.5 } },
             { name: 'AUTO LOADER',   cost: 18, text: '6 rockets, reload twice as fast', mod: { mag: 6, reloadMul: 0.5 } }],
  minigun:  [{ name: 'LIGHT FRAME',   cost: 15, text: 'walk at full speed',          mod: { moveMul: 1 } },
             { name: 'HOT BARREL',    cost: 20, text: '+40% damage',                 mod: { damageMul: 1.4 } }],
};
export const UPGRADE_BENCH = { x: 0.25, z: 4.3, hx: 0.45, hz: 0.25 };
export const UPGRADE_PAD = { x: 0.25, z: 3.5 };

// Knocked-out enemies sometimes drop a power-up you pick up by walking over it (player asked).
// Free, but weaker than the machine: heal 25, or half the machine's time.
CONFIG.powerDrops = { chance: 0.14, bossChance: 1, heal: 25, timeMul: 0.5, life: 12, pickup: 0.8 };

// After every cleared wave the next wave waits while 3 deals are offered (player asked).
CONFIG.waveOffer = { count: 3, discount: 0.8, time: 20, ammoCost: 6 };
CONFIG.fps.scopeFov = 24;

// More zombie types (player asked: "add more zombie types"). They join the waves from the wave given
// in CONFIG.zombieMix; looks are in zombies.js.
//   runner: fast and fragile, rushes in        boomer: explodes when it reaches you or is shot dead
//   tank:   slow, very tough, cannot be knocked down, hits hard
CONFIG.enemies.runner = { health: 18, speed: 4.6, radius: 0.26, height: 1.5, hurtTime: 0.2, downTime: 0.9, attacks: ['runnerSwipe'] };
CONFIG.enemies.boomer = { health: 34, speed: 2.9, radius: 0.36, height: 1.6, hurtTime: 0.25, downTime: 0, attacks: ['boomerBlast'] };
CONFIG.enemies.tank   = { health: 170, speed: 1.5, radius: 0.42, height: 2.0, hurtTime: 0.15, downTime: 0, attacks: ['tankSlam'] };
CONFIG.attacks.runnerSwipe = { length: 0.45, lands: 0.5, ends: 0.75, damage: 6, reach: 1.2, push: 0.3, knockdown: false };
CONFIG.attacks.boomerBlast = { length: 0.7, lands: 0.7, ends: 0.8, damage: 22, reach: 1.4, push: 2, knockdown: false }; // it blows itself up
CONFIG.attacks.tankSlam    = { length: 1.0, lands: 0.6, ends: 0.75, damage: 18, reach: 1.7, push: 1.6, knockdown: true };
Object.assign(CONFIG.coins.drop, { runner: 3, boomer: 4, tank: 8 });
// blast: metres; toYou: damage to Juno when shot dead nearby (its own attack does boomerBlast.damage); toZombies: damage to other zombies
CONFIG.boomer = { blast: 2.4, toYou: 14, toZombies: 45 };
// from: first wave it appears; every: one more each this many waves; max: at most this many in a wave.
// They take the places of regular zombies (then elites) in the wave, so waves do not get longer.
CONFIG.zombieMix = {
  runner: { from: 3, every: 2, max: 3 },
  boomer: { from: 4, every: 4, max: 2 },
  tank:   { from: 6, every: 4, max: 2 },
};
// until the zombie models load, the new kinds borrow the old placeholder bodies
REGISTRY.runner = REGISTRY.crow; REGISTRY.boomer = REGISTRY.crow_elite; REGISTRY.tank = REGISTRY.grudge;

// Movement (player asked: "add better mobility"): sprint, jump, and a dodge dash.
CONFIG.move = {
  sprintMul: 1.6,       // speed while sprinting (hold Shift, or push the touch stick all the way)
  stamina: 4.0,         // seconds of sprint in a full bar
  staminaRegen: 1.4,    // seconds of sprint regained per second, after staminaDelay without sprinting
  staminaDelay: 0.7,
  jumpSpeed: 5.4,       // m/s upward: about 1 m high, 0.75 s in the air
  gravity: 14.5,
  airDodge: 0.45,       // higher than this, zombie swipes and slams miss (blasts and wrenches do not)
  dashSpeed: 15,        // m/s, easing off
  dashTime: 0.2,        // s: about 2.4 m
  dashSafe: 0.3,        // s you cannot be hurt, from the start of the dash
  dashCharges: 2,
  dashRecharge: 2.6,    // s for each charge
};

// Three more guns (player asked: "add new guns").
//   revolver: six heavy, accurate shots       flamethrower: short range, sets zombies on fire
//   tesla: the bolt jumps on to nearby zombies
// burn: damage per second and seconds, refreshed by every hit.  chain: jumps, metres per jump, damage kept per jump.
Object.assign(CONFIG.guns, {
  revolver:     { damage: 34, pellets: 1, rate: 2.2, mag: 6,   reload: 1.5, spread: 0.006, range: 45,  push: 1.0,  headMul: 2.5, moveMul: 1,   ammo: 36 },
  flamethrower: { damage: 3,  pellets: 3, rate: 14,  mag: 100, reload: 2.4, spread: 0.13,  range: 6.5, push: 0.04, headMul: 1,   moveMul: 0.9, ammo: 200, burn: { dps: 9, time: 3 } },
  tesla:        { damage: 26, pellets: 1, rate: 2.5, mag: 12,  reload: 2.0, spread: 0.01,  range: 30,  push: 0.4,  headMul: 1.5, moveMul: 0.95, ammo: 48, chain: { jumps: 3, range: 4.5, keep: 0.7 } },
});
Object.assign(CONFIG.weapons, { revolver: { unlockWave: 3, cost: 10 }, flamethrower: { unlockWave: 5, cost: 20 }, tesla: { unlockWave: 8, cost: 28 } });
Object.assign(CONFIG.gunUpgrades, {
  revolver:     [{ name: 'SPEED LOADER', cost: 9,  text: 'reload twice as fast',          mod: { reloadMul: 0.5 } },
                 { name: 'MAGNUM ROUNDS', cost: 14, text: '+50% damage, goes through 2',   mod: { damageMul: 1.5, pierce: 2 } }],
  flamethrower: [{ name: 'PRESSURE VALVE', cost: 14, text: '40% more reach',                mod: { rangeMul: 1.4 } },
                 { name: 'NAPALM',        cost: 18, text: 'fire burns twice as hard',       mod: { burnMul: 2 } }],
  tesla:        [{ name: 'CAPACITOR',     cost: 16, text: '2 more jumps',                  mod: { chainAdd: 2 } },
                 { name: 'OVERCHARGE',    cost: 20, text: '+40% damage',                   mod: { damageMul: 1.4 } }],
});

// A second boss (player asked: "a new boss"): THE REAPER takes every other boss wave (10, 20, ...).
// It calls runners out of the ground, and below half health it speeds up and calls more often.
CONFIG.enemies.reaper = { health: 300, speed: 2.3, radius: 0.45, height: 2.4, hurtTime: 0.2, downTime: 0, attacks: ['reaperSwipe', 'reaperSlam'], smashEvery: 3 };
CONFIG.attacks.reaperSwipe = { length: 0.6, lands: 0.55, ends: 0.75, damage: 14, reach: 1.9, push: 0.8, knockdown: false };
CONFIG.attacks.reaperSlam  = { length: 1.1, lands: 0.62, ends: 0.76, damage: 24, reach: 2.2, push: 2.2, knockdown: true };
CONFIG.coins.drop.reaper = 16;
CONFIG.reaper = { summonEvery: 7, summon: 2, maxSummons: 10, maxAlive: 6, enrageAt: 0.5, enrageSpeed: 1.45, enrageSummonEvery: 4.5 };
CONFIG.bosses = ['grudge', 'reaper'];
CONFIG.bossNames = { grudge: 'GRUDGE', reaper: 'THE REAPER' };
REGISTRY.reaper = REGISTRY.grudge;

// RUSH mode (player asked: "add a new game mode"): 3 minutes, zombies never stop coming, play for score.
// Every rack gun is unlocked from the start; there are no breaks and no deals. Kills in quick succession
// raise a multiplier. The run ends when the clock runs out (or you are knocked out); the score counts either way.
CONFIG.rush = {
  time: 180,
  alive: 4, alivePer: 22, aliveMax: 10,   // zombies kept alive: 4, one more every 22 s, up to 10
  spawnEvery: 0.8,                        // s between arrivals while below that number
  from: { crow_elite: 15, runner: 30, boomer: 60, tank: 95 },  // seconds in before each kind can arrive
  weight: { crow: 6, crow_elite: 3, runner: 3, boomer: 1.2, tank: 0.8 },
  bossAt: [120], boss: 'grudge',          // seconds in
  toughenEvery: 30,                       // every this many seconds counts as one wave for zombie health and damage
  points: { crow: 100, crow_elite: 150, runner: 120, boomer: 180, tank: 400, grudge: 1500, reaper: 2500 },
  headshot: 50,
  streakTime: 3, multMax: 5,              // each kill within 3 s of the last adds 1 to the multiplier, up to x5
  startCoins: 15, dropChance: 0.2,
  xpPerPoint: 0.02,                       // bonus XP at the end: 2 per 100 points
};
export const MODES = {
  waves: { name: 'WAVES', text: 'Endless waves with a breather and deals between them. How far can you get?' },
  rush: { name: 'RUSH', text: '3 minutes, no breaks, every gun unlocked. Chain kills for a multiplier and a high score.' },
  boss: { name: 'BOSS RUSH', text: 'Nothing but bosses, one after another, each with more friends. Every gun unlocked, 30 coins to start.' },
  gungame: { name: 'GUN GAME', text: 'Every 5 kills you are handed the next gun. Get through every gun as fast as you can.' },
};
// BOSS RUSH: every wave is a boss wave. Grudge and the Reaper take turns; from wave 3 both come together;
// each wave adds runners. Deals still come between waves.
CONFIG.bossRush = { startCoins: 30, bothFrom: 3, runnersPerWave: 1, maxRunners: 4 };
// GUN GAME: the RUSH horde with no clock. killsPerGun kills with each gun in `order` (ammo never runs out);
// the last kill with the last gun wins. The time is the score: lower is better.
CONFIG.gunGame = { killsPerGun: 5, order: ['pistol', 'revolver', 'smg', 'shotgun', 'rifle', 'flamethrower', 'tesla', 'launcher', 'minigun'] };

// Zombies from every side. A wave-survival design article (found with Firecrawl; see README) names the
// biggest cause of boredom: threats that always arrive from one direction turn the game into a shooting
// gallery. From wave 2 some zombies climb in over the west, east or south wall instead, never close to
// Juno, and an arrow at the edge of the screen points at each one while it climbs in (a fair warning).
CONFIG.sides = { fromWave: 2, chance: 0.35, chancePerWave: 0.04, maxChance: 0.65, minDist: 4.5, inward: 2.2, warn: 1.8, rushAfter: 20 };

// Wave twists: from wave 3, every wave that is not a boss wave gets one at random, so no two runs feel
// the same. speed / coins / hp / dmg multiply zombies' numbers; gravity changes Juno's jump;
// head and body multiply shot damage; fog pulls the fog in; xp multiplies XP for kills.
CONFIG.twists = {
  fromWave: 3,
  list: {
    frenzy:  { name: 'FRENZY',       text: 'zombies are 25% faster, coins are doubled', speed: 1.25, coins: 2 },
    gold:    { name: 'GOLD RUSH',    text: 'triple coins',                              coins: 3 },
    glass:   { name: 'GLASS BONES',  text: 'zombies have half health but hit twice as hard', hp: 0.5, dmg: 2 },
    moon:    { name: 'MOON JUMP',    text: 'low gravity: jump three times as high',     gravity: 0.33 },
    heads:   { name: 'HEAD HUNTER',  text: 'headshots do double, body shots do less',   head: 2, body: 0.7 },
    fog:     { name: 'THICK FOG',    text: 'you can barely see, +50% XP',               fog: [3, 13], xp: 1.5 },
    horde:   { name: 'THE HORDE',    text: 'weaker zombies, but many more at once',     hp: 0.6, alive: 3 },
  },
};

// ---- Five ideas from IDEAS.md (player asked: "build all five ideas") ----------------------------------

// 1. THE SCREAMER: a support zombie. It hangs back and never attacks; zombies within its scream move
//    faster and heal. Shoot it first.
CONFIG.enemies.screamer = { health: 42, speed: 2.4, radius: 0.3, height: 1.7, hurtTime: 0.3, downTime: 1.0, attacks: ['crowJab'] };
CONFIG.screamer = { radius: 5.5, speed: 1.3, heal: 5, keepAway: 7 };   // heal: health per second
CONFIG.zombieMix.screamer = { from: 5, every: 6, max: 1 };
CONFIG.coins.drop.screamer = 5;
CONFIG.rush.from.screamer = 75; CONFIG.rush.weight.screamer = 0.6; CONFIG.rush.points.screamer = 250;
REGISTRY.screamer = REGISTRY.crow_elite;

// 2. SUPPLY CRATES: every few waves one lands away from you. Stand next to it until it opens.
CONFIG.crate = { everyWaves: 3, rushEvery: 45, radius: 1.7, openTime: 4, decay: 0.5, life: 50, minDist: 5, coins: 15 };

// 3. MYSTERY BOX: pay for a random gun. Rarely it comes fully upgraded (a JACKPOT).
CONFIG.mystery = { cost: 15, jackpot: 0.1, weights: { smg: 3, revolver: 3, shotgun: 3, rifle: 3, flamethrower: 2, launcher: 2, tesla: 1.5, minigun: 1.5 } };
export const MYSTERY_BOX = { x: 1.75, z: 4.3, hx: 0.5, hz: 0.3 };
export const MYSTERY_PAD = { x: 1.75, z: 3.5 };

// 4. GRUDGE'S CHARGE: when you are far enough he stops, roars (the warning), then charges in a straight
//    line. Dash out of the way: if he runs into something he is stunned and takes extra damage.
CONFIG.charge = { every: 8, minDist: 4, windup: 1.0, speed: 11, maxDist: 10, damage: 26, push: 3, stun: 2.6, stunDamage: 1.5, recover: 0.6 };

// 5. PERK MACHINE: perks that last the whole run, one of each.
CONFIG.perks = {
  reload:  { name: 'QUICK HANDS', cost: 16, text: 'reload 40% faster',                    color: 0x7fe0ff },
  dash:    { name: 'LONG LEGS',   cost: 16, text: 'a third dash charge, back 25% sooner', color: 0xffd23f },
  tough:   { name: 'JUGGERNAUT',  cost: 22, text: '+40 max health',                       color: 0xff4a4a },
  magnet:  { name: 'COIN MAGNET', cost: 12, text: 'coins fly to you from 3x further',     color: 0xffc93c },
  revive:  { name: 'SECOND WIND', cost: 30, text: 'get back up once with 50 health',      color: 0x3ee08f },
};
export const PERK_MACHINE = { x: -5.2, z: 4.3, hx: 0.5, hz: 0.3 };
export const PERK_PAD = { x: -5.2, z: 3.5 };

CONFIG.fps.swapTime = 0.3; // s before a gun just brought up can fire

// GUN STORE (player asked: "make the gun store similar to the perk store"): E on the pad in front of the
// rack opens a menu of every gun (the run waits), like the PERKS machine, instead of one pad per gun.
// Three more guns came with it (player asked: "add more guns"), twelve in all:
//   assault: an all-round automatic rifle       crossbow: one huge bolt that goes through a line and floors them
//   cryo: a freezing stream; zombies it touches move at 40% speed for 3 s (chill)
Object.assign(CONFIG.guns, {
  assault:  { damage: 13, pellets: 1, rate: 8.5, mag: 30, reload: 1.6, spread: 0.022, range: 38, push: 0.2, headMul: 1.8, moveMul: 0.97, ammo: 150 },
  crossbow: { damage: 80, pellets: 1, rate: 1.0, mag: 1,  reload: 1.1, spread: 0.001, range: 55, push: 1.6, headMul: 2,   moveMul: 1,    ammo: 20, pierce: 5, knockdownPellets: 1 },
  cryo:     { damage: 4,  pellets: 2, rate: 12,  mag: 80, reload: 2.2, spread: 0.07,  range: 10, push: 0.02, headMul: 1,  moveMul: 0.92, ammo: 160, chill: { slow: 0.4, time: 3 } },
});
Object.assign(CONFIG.weapons, { assault: { unlockWave: 2, cost: 12 }, crossbow: { unlockWave: 4, cost: 16 }, cryo: { unlockWave: 7, cost: 24 } });
Object.assign(CONFIG.gunUpgrades, {
  assault:  [{ name: 'GRIP',          cost: 10, text: 'half the spread',              mod: { spreadMul: 0.5 } },
             { name: 'HIGH VELOCITY', cost: 15, text: '+30% damage',                  mod: { damageMul: 1.3 } }],
  crossbow: [{ name: 'QUIVER',        cost: 10, text: '3 bolts loaded',               mod: { mag: 3 } },
             { name: 'BROADHEADS',    cost: 16, text: '+50% damage',                  mod: { damageMul: 1.5 } }],
  cryo:     [{ name: 'DEEP FREEZE',   cost: 14, text: 'zombies stay slow twice as long', mod: { chillTime: 2 } },
             { name: 'WIDE NOZZLE',   cost: 16, text: '2 more streams, 30% more reach', mod: { pelletsAdd: 2, rangeMul: 1.3 } }],
});
Object.assign(CONFIG.mystery.weights, { assault: 3, crossbow: 2, cryo: 2 });
CONFIG.gunGame.order = ['pistol', 'revolver', 'smg', 'assault', 'shotgun', 'rifle', 'crossbow', 'flamethrower', 'cryo', 'tesla', 'launcher', 'minigun'];
// the store's shelf order, and one line about each gun
CONFIG.store = {
  order: ['smg', 'assault', 'revolver', 'shotgun', 'rifle', 'crossbow', 'flamethrower', 'launcher', 'cryo', 'tesla', 'minigun'],
  text: {
    smg: 'fast and loose, 30 rounds', assault: 'the all-rounder: accurate automatic fire', revolver: 'six heavy, accurate shots',
    shotgun: '8 pellets, floors them up close', rifle: 'long range, goes through 3', crossbow: 'one huge bolt through a whole line',
    flamethrower: 'short range, sets them on fire', launcher: 'explosions', cryo: 'freezing stream: slows them to a crawl',
    tesla: 'the bolt jumps between zombies', minigun: '200 rounds, slows you down',
  },
};

CONFIG.fps.fireDragLook = 1.4; // aiming by dragging the FIRE button: as fast as dragging the right half of the screen

// The touch move stick (player asked: "optimize the move stick for iOS too")
CONFIG.fps.stick = {
  radius: 58,          // px the knob travels from the middle to the rim
  dead: 0.14,          // the first 14% of travel does nothing: a resting thumb does not creep
  follow: 1.0,         // past the rim the base slides along behind the thumb
  sprintAt: 0.92,      // push this far (after the dead zone) ...
  sprintForward: 0.6,  // ... and at least this much of it forward, to sprint
  bottomGap: 14,       // px kept clear above the home bar, on top of the safe area
};

// BOT BATTLE (player asked: "add the same changes to rooftop shootout"): waves of robots instead of zombies,
// and most of them shoot. Looks are in robots.js.
//   trooper: keeps its distance and shoots    hound: a robot dog that rushes in    mortar: lobs shells
//   jugger:  tough, three-shot bursts         overseer: the boss, a five-shot fan, punches and slams up close
Object.assign(CONFIG.enemies, {
  bot_trooper:  { health: 30,  speed: 2.6, radius: 0.32, height: 1.75, hurtTime: 0.25, downTime: 1.0, attacks: ['crowJab'] },
  bot_hound:    { health: 20,  speed: 4.6, radius: 0.36, height: 1.05, hurtTime: 0.2,  downTime: 0.9, attacks: ['runnerSwipe'] },
  bot_mortar:   { health: 50,  speed: 2.2, radius: 0.46, height: 1.5,  hurtTime: 0.25, downTime: 0,   attacks: ['eliteThrow', 'eliteJab'], smashEvery: 3 },
  bot_jugger:   { health: 150, speed: 1.6, radius: 0.5,  height: 1.95, hurtTime: 0.15, downTime: 0,   attacks: ['tankSlam'] },
  bot_overseer: { health: 260, speed: 2.0, radius: 0.55, height: 2.6,  hurtTime: 0.2,  downTime: 0,   attacks: ['grudgeJab', 'grudgeSmash'], smashEvery: 3 },
});
Object.assign(CONFIG.coins.drop, { bot_trooper: 3, bot_hound: 3, bot_mortar: 5, bot_jugger: 8, bot_overseer: 14 });
CONFIG.bosses.push('bot_overseer'); CONFIG.bossNames.bot_overseer = 'THE OVERSEER';
Object.assign(REGISTRY, { bot_trooper: REGISTRY.crow, bot_hound: REGISTRY.crow, bot_mortar: REGISTRY.crow_elite, bot_jugger: REGISTRY.grudge, bot_overseer: REGISTRY.grudge });
// stand: metres it likes to shoot from; shots: bolts in one burst, fanned by `fan` radians; rest: s between bursts.
// aim: s its eyes flare before it fires (the warning). It only aims from inside your view (`view` radians to
// either side of the crosshair) with nothing solid in the way, and only a few aim at once.
CONFIG.botGuns = {
  speed: 10.5, miss: 0.035, range: 13, view: 0.85, atOnce: 1, atOncePerWave: 0.25, maxAtOnce: 4,
  bot_trooper:  { stand: 6.5, shots: 1, fan: 0,    damage: 6, rest: [2.2, 3.8], aim: 0.75 },
  bot_jugger:   { stand: 5,   shots: 3, fan: 0.08, damage: 5, rest: [3.2, 4.8], aim: 0.9 },
  bot_overseer: { stand: 4.5, shots: 5, fan: 0.14, damage: 8, rest: [3.4, 4.8], aim: 1.0 },
};
CONFIG.botMix = { jugger: { from: 4, every: 4, max: 2 }, hound: { from: 2, every: 3, max: 3 } }; // placed in this order; one trooper always stays
MODES.bots = { name: 'BOT BATTLE', text: 'Waves of robots instead of zombies, and they shoot back. Their eyes flare before they fire: keep moving.' };
