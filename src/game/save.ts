import type { EconomyConfig, GameState } from "./types";
import { newGame } from "./economy";

/** Minimal storage interface so saving is testable without a browser. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = "gold-tycoon-save-v1";

/** Writes the state to storage. */
export function save(store: KeyValueStore, state: GameState): void {
  store.setItem(KEY, JSON.stringify(state));
}

/** Loads a save, filling any missing fields from a fresh game. Bad saves start fresh. */
export function load(store: KeyValueStore, cfg: EconomyConfig): GameState {
  const fresh = newGame(cfg);
  const raw = store.getItem(KEY);
  if (!raw) return fresh;
  try {
    const s = JSON.parse(raw) as Partial<GameState>;
    return {
      ...fresh,
      ...s,
      owned: { ...fresh.owned, ...(s.owned ?? {}) },
      upgrades: { ...fresh.upgrades, ...(s.upgrades ?? {}) },
      toggles: { ...fresh.toggles, ...(s.toggles ?? {}) },
      // Saves from before prestige existed: count everything earned as this run.
      runEarned: s.runEarned ?? s.totalEarned ?? 0,
      log: s.log ?? [],
    };
  } catch {
    return fresh;
  }
}

/** Deletes the save. */
export function wipe(store: KeyValueStore): void {
  store.removeItem(KEY);
}
