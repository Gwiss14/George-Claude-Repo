/** Static definition of a building, loaded from src/data/economy.json. */
export interface BuildingDef {
  id: string;
  name: string;
  icon: string;
  baseCost: number;
  goldPerSec: number;
}

/**
 * An upgrade that multiplies one building's income. Unlocks once the player
 * owns `requiresOwned` of that building; bought once with gold.
 */
export interface UpgradeDef {
  id: string;
  name: string;
  icon: string;
  /** BuildingDef.id this upgrade boosts. */
  building: string;
  requiresOwned: number;
  cost: number;
  /** Income multiplier for that building (stacks multiplicatively). */
  multiplier: number;
}

/** All tunable gameplay values. Never hardcode these in logic. */
export interface EconomyConfig {
  startingGold: number;
  clickGold: number;
  costGrowth: number;
  tickMs: number;
  autoSaveMs: number;
  gemIncomeBonus: number;
  autoMine: { clicksPerSec: number };
  buildings: BuildingDef[];
  upgrades: UpgradeDef[];
  /** Prestige: gems = floor(sqrt(runEarned / gemDivisor)); need >= minGems to prestige. */
  prestige: { gemDivisor: number; minGems: number };
  events: {
    chancePerSec: number;
    rushMultiplier: number;
    rushDurationSec: number;
    nuggetSecondsOfIncome: number;
    nuggetMinGold: number;
  };
  controlPanel: {
    goldPresets: number[];
    gemPresets: number[];
    buildingPresets: number[];
    speedMin: number;
    speedMax: number;
    multiplierMin: number;
    multiplierMax: number;
  };
}

/** Switches and dials the player controls from the control panel. */
export interface Toggles {
  paused: boolean;
  autoMine: boolean;
  randomEvents: boolean;
  godMode: boolean;
  speed: number;
  incomeMultiplier: number;
}

/** Full mutable game state. Serialised as-is to the save. */
export interface GameState {
  gold: number;
  gems: number;
  /** Lifetime gold earned (never reset). */
  totalEarned: number;
  /** Gold earned since the last prestige; drives gem rewards. */
  runEarned: number;
  /** How many times the player has prestiged. */
  prestiges: number;
  owned: Record<string, number>;
  /** Upgrade ids the player has bought (true = bought). */
  upgrades: Record<string, boolean>;
  toggles: Toggles;
  /** Seconds of Gold Rush left (0 = no rush). */
  rushLeft: number;
  log: string[];
}
