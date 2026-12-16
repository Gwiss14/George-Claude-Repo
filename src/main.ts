import cfgJson from "./data/economy.json";
import type { EconomyConfig } from "./game/types";
import { tick } from "./game/economy";
import { load, save } from "./game/save";
import { mountGameView } from "./ui/gameView";
import { mountControlPanel } from "./ui/controlPanel";

const cfg = cfgJson as EconomyConfig;
const root = document.getElementById("app")!;
// Mutable holder so the control panel's reset can swap in a fresh state.
const ctx = { cfg, state: load(localStorage, cfg) };

const view = mountGameView(root, ctx);
mountControlPanel(document.body, ctx, { onChange: () => view.render(), store: localStorage });

let last = performance.now();
setInterval(() => {
  const now = performance.now();
  tick(cfg, ctx.state, (now - last) / 1000);
  last = now;
  view.render();
}, cfg.tickMs);
setInterval(() => save(localStorage, ctx.state), cfg.autoSaveMs);
window.addEventListener("beforeunload", () => save(localStorage, ctx.state));
view.render();
