import type { EconomyConfig, GameState, Toggles, UpgradeDef } from "./types";

/** Default control-panel toggles for a fresh game. */
export function defaultToggles(): Toggles {
  return { paused: false, autoMine: false, randomEvents: true, godMode: false, speed: 1, incomeMultiplier: 1 };
}

/** Creates a brand-new game state from config. */
export function newGame(cfg: EconomyConfig): GameState {
  const owned: Record<string, number> = {};
  for (const b of cfg.buildings) owned[b.id] = 0;
  return { gold: cfg.startingGold, gems: 0, totalEarned: 0, runEarned: 0, prestiges: 0, owned, upgrades: {}, toggles: defaultToggles(), rushLeft: 0, log: [] };
}

/** Price of the next copy of a building: baseCost * costGrowth^owned, rounded up. */
export function buildingCost(cfg: EconomyConfig, state: GameState, id: string): number {
  const def = cfg.buildings.find((b) => b.id === id);
  if (!def) throw new Error(`Unknown building: ${id}`);
  return Math.ceil(def.baseCost * Math.pow(cfg.costGrowth, state.owned[id] ?? 0));
}

/** Combined income multiplier: panel multiplier * gem bonus * Gold Rush. */
export function incomeMultiplier(cfg: EconomyConfig, state: GameState): number {
  const gems = 1 + state.gems * cfg.gemIncomeBonus;
  const rush = state.rushLeft > 0 ? cfg.events.rushMultiplier : 1;
  return state.toggles.incomeMultiplier * gems * rush;
}

/** Gold per second from buildings (and auto-mine), after multipliers. */
export function goldPerSec(cfg: EconomyConfig, state: GameState): number {
  let base = 0;
  for (const b of cfg.buildings) base += b.goldPerSec * (state.owned[b.id] ?? 0) * buildingMultiplier(cfg, state, b.id);
  if (state.toggles.autoMine) base += cfg.clickGold * cfg.autoMine.clicksPerSec;
  return base * incomeMultiplier(cfg, state);
}

// ---- Upgrades ---------------------------------------------------------------

function findUpgrade(cfg: EconomyConfig, id: string): UpgradeDef | undefined {
  return cfg.upgrades.find((u) => u.id === id);
}

/** Income multiplier for one building: product of all bought upgrades for it (1 if none). */
export function buildingMultiplier(cfg: EconomyConfig, state: GameState, buildingId: string): number {
  let m = 1;
  for (const u of cfg.upgrades) if (u.building === buildingId && state.upgrades[u.id]) m *= u.multiplier;
  return m;
}

/** True once the player owns `requiresOwned` of the upgrade's building. False for unknown ids. */
export function isUpgradeUnlocked(cfg: EconomyConfig, state: GameState, id: string): boolean {
  const u = findUpgrade(cfg, id);
  return !!u && (state.owned[u.building] ?? 0) >= u.requiresOwned;
}

/** True if the upgrade has been bought (or granted from the control panel). */
export function isUpgradeBought(state: GameState, id: string): boolean {
  return state.upgrades[id] === true;
}

/**
 * Tries to buy an upgrade. Fails if unknown, already bought, or not unlocked.
 * Costs gold unless god mode is on (then free). Returns true on success.
 */
export function buyUpgrade(cfg: EconomyConfig, state: GameState, id: string): boolean {
  const u = findUpgrade(cfg, id);
  if (!u || isUpgradeBought(state, id) || !isUpgradeUnlocked(cfg, state, id)) return false;
  if (!state.toggles.godMode) {
    if (state.gold < u.cost) return false;
    state.gold -= u.cost;
  }
  state.upgrades[id] = true;
  return true;
}

/** Unbought upgrades whose building is owned at least once, sorted by cost ascending. */
export function visibleUpgrades(cfg: EconomyConfig, state: GameState): UpgradeDef[] {
  return cfg.upgrades
    .filter((u) => !isUpgradeBought(state, u.id) && (state.owned[u.building] ?? 0) >= 1)
    .sort((a, b) => a.cost - b.cost);
}

/** Control panel: grant or revoke one upgrade. Ignores unknown ids and unlock rules; free. */
export function setUpgrade(cfg: EconomyConfig, state: GameState, id: string, bought: boolean): void {
  if (!findUpgrade(cfg, id)) return;
  if (bought) state.upgrades[id] = true;
  else delete state.upgrades[id];
}

/** Control panel: grant or revoke every upgrade. */
export function setAllUpgrades(cfg: EconomyConfig, state: GameState, bought: boolean): void {
  for (const u of cfg.upgrades) setUpgrade(cfg, state, u.id, bought);
}

function earn(state: GameState, amount: number): void {
  state.gold += amount;
  state.totalEarned += amount;
  state.runEarned += amount;
}

/** Adds a line to the event log (newest first, max 6). */
export function logEvent(state: GameState, msg: string): void {
  state.log.unshift(msg);
  state.log.length = Math.min(state.log.length, 6);
}

/** Player clicks the gold vein. Returns gold gained. */
export function mineClick(cfg: EconomyConfig, state: GameState): number {
  if (state.toggles.paused) return 0;
  const gain = cfg.clickGold * incomeMultiplier(cfg, state);
  earn(state, gain);
  return gain;
}

/** Tries to buy one building. God mode makes it free. Returns true on success. */
export function buyBuilding(cfg: EconomyConfig, state: GameState, id: string): boolean {
  const cost = buildingCost(cfg, state, id);
  if (!state.toggles.godMode) {
    if (state.gold < cost) return false;
    state.gold -= cost;
  }
  state.owned[id] = (state.owned[id] ?? 0) + 1;
  return true;
}

/**
 * Advances the simulation by realSec seconds of wall time, scaled by the speed toggle.
 * `rand` is injected so events are testable (returns 0..1).
 */
export function tick(cfg: EconomyConfig, state: GameState, realSec: number, rand: () => number = Math.random): void {
  if (state.toggles.paused || realSec <= 0) return;
  const dt = realSec * state.toggles.speed;
  earn(state, goldPerSec(cfg, state) * dt);
  if (state.rushLeft > 0) state.rushLeft = Math.max(0, state.rushLeft - dt);
  if (state.toggles.randomEvents && rand() < cfg.events.chancePerSec * dt) {
    triggerEvent(cfg, state, rand() < 0.5 ? "rush" : "nugget");
  }
}

/** Fires a random event immediately (also used by the control panel). */
export function triggerEvent(cfg: EconomyConfig, state: GameState, kind: "rush" | "nugget"): void {
  if (kind === "rush") {
    state.rushLeft = cfg.events.rushDurationSec;
    logEvent(state, `⚡ Gold Rush! x${cfg.events.rushMultiplier} income for ${cfg.events.rushDurationSec}s`);
  } else {
    const gain = Math.max(cfg.events.nuggetMinGold, goldPerSec(cfg, state) * cfg.events.nuggetSecondsOfIncome);
    earn(state, gain);
    logEvent(state, `💎 Found a nugget worth ${formatGold(gain)} gold`);
  }
}

// ---- Prestige ----------------------------------------------------------------

/** Gems a prestige would give right now: floor(sqrt(runEarned / gemDivisor)). */
export function prestigeGems(cfg: EconomyConfig, state: GameState): number {
  return Math.floor(Math.sqrt(Math.max(0, state.runEarned) / cfg.prestige.gemDivisor));
}

/** Run earnings needed before the prestige reward reaches one more gem. */
export function nextGemAt(cfg: EconomyConfig, state: GameState): number {
  return (prestigeGems(cfg, state) + 1) ** 2 * cfg.prestige.gemDivisor;
}

/** True when a prestige would give at least `minGems`. */
export function canPrestige(cfg: EconomyConfig, state: GameState): boolean {
  return prestigeGems(cfg, state) >= cfg.prestige.minGems;
}

/**
 * Resets this run (gold, buildings, upgrades, Gold Rush, run earnings) and adds
 * the earned gems. Keeps gems, toggles and lifetime stats. `force` (control
 * panel) skips the minGems check. Returns gems gained, or -1 if not allowed.
 */
export function prestige(cfg: EconomyConfig, state: GameState, force = false): number {
  if (!force && !canPrestige(cfg, state)) return -1;
  const gained = prestigeGems(cfg, state);
  const fresh = newGame(cfg);
  state.gold = fresh.gold;
  state.owned = fresh.owned;
  state.upgrades = fresh.upgrades;
  state.rushLeft = 0;
  state.runEarned = 0;
  state.gems += gained;
  state.prestiges += 1;
  logEvent(state, `✨ Prestiged for ${gained} gem${gained === 1 ? "" : "s"}`);
  return gained;
}

// ---- Control-panel actions -------------------------------------------------

/** Adds (or removes, if negative) gold. Gold never goes below 0. */
export function addGold(state: GameState, amount: number): void {
  if (!Number.isFinite(amount)) return;
  state.gold = Math.max(0, state.gold + amount);
}

/** Adds (or removes) gems. Gems never go below 0 and stay whole. */
export function addGems(state: GameState, amount: number): void {
  if (!Number.isFinite(amount)) return;
  state.gems = Math.max(0, Math.floor(state.gems + amount));
}

/** Adds free buildings (negative removes). Count never goes below 0. */
export function addBuildings(cfg: EconomyConfig, state: GameState, id: string, count: number): void {
  if (!cfg.buildings.some((b) => b.id === id) || !Number.isFinite(count)) return;
  state.owned[id] = Math.max(0, Math.floor((state.owned[id] ?? 0) + count));
}

/** Sets a boolean toggle. */
export function setToggle(state: GameState, key: "paused" | "autoMine" | "randomEvents" | "godMode", on: boolean): void {
  state.toggles[key] = on;
}

/** Sets speed, clamped to the configured range. */
export function setSpeed(cfg: EconomyConfig, state: GameState, v: number): void {
  state.toggles.speed = clamp(v, cfg.controlPanel.speedMin, cfg.controlPanel.speedMax);
}

/** Sets the income multiplier, clamped to the configured range. */
export function setMultiplier(cfg: EconomyConfig, state: GameState, v: number): void {
  state.toggles.incomeMultiplier = clamp(v, cfg.controlPanel.multiplierMin, cfg.controlPanel.multiplierMax);
}

function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
}

/** Short number format: 0.2 -> "0.2", 1234 -> "1.23K", 2.5e6 -> "2.50M". */
export function formatGold(n: number): string {
  const units = ["", "K", "M", "B", "T", "Qa", "Qi"];
  let i = 0;
  while (Math.abs(n) >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  if (i > 0) return `${n.toFixed(2)}${units[i]}`;
  // Small values (e.g. 0.2 gold/s) keep one decimal so they don't read as 0.
  return Number.isInteger(n) || Math.abs(n) >= 10 ? Math.floor(n).toString() : n.toFixed(1);
}
