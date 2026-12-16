import type { EconomyConfig, GameState } from "../game/types";

/** Shared, mutable handle to config + current state, passed to UI modules. */
export interface GameContext {
  cfg: EconomyConfig;
  state: GameState;
}
