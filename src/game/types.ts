/** Static definition of a building, loaded from src/data/economy.json. */
export interface BuildingDef {
  id: string;
  name: string;
  icon: string;
  baseCost: number;
  goldPerSec: number;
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
  totalEarned: number;
  owned: Record<string, number>;
  toggles: Toggles;
  /** Seconds of Gold Rush left (0 = no rush). */
  rushLeft: number;
  log: string[];
}
