import {
  addBuildings, addGems, addGold, formatGold, isUpgradeBought, newGame, setAllUpgrades, setMultiplier, setSpeed,
  setToggle, setUpgrade, triggerEvent, prestige, prestigeGems,
} from "../game/economy";
import { wipe, type KeyValueStore } from "../game/save";
import type { GameContext } from "./context";

type BoolKey = "paused" | "autoMine" | "randomEvents" | "godMode";

const TOGGLES: { key: BoolKey; label: string; help: string }[] = [
  { key: "paused", label: "Pause game", help: "Stops income and clicks" },
  { key: "autoMine", label: "Auto-mine", help: "Clicks the vein for you" },
  { key: "randomEvents", label: "Random events", help: "Gold Rushes and nuggets" },
  { key: "godMode", label: "God mode", help: "Buildings and upgrades are free" },
];

/**
 * Mounts the control panel: a gear button (and the ` key) open a side drawer
 * for adding resources/buildings, granting/revoking upgrades and toggling
 * game features.
 */
export function mountControlPanel(
  host: HTMLElement,
  ctx: GameContext,
  opts: { onChange: () => void; store: KeyValueStore },
): { open: () => void; close: () => void } {
  const { cfg } = ctx;
  const cp = cfg.controlPanel;

  const gear = document.createElement("button");
  gear.className = "cp-gear";
  gear.title = "Control panel ( ` )";
  gear.setAttribute("aria-label", "Open control panel");
  gear.textContent = "⚙️";
  host.appendChild(gear);

  const panel = document.createElement("aside");
  panel.className = "cp";
  panel.setAttribute("aria-hidden", "true");
  panel.innerHTML = `
    <div class="cp-head"><h2>Control Panel</h2><button class="cp-x" aria-label="Close">✕</button></div>

    <section><h3>Resources</h3>
      <div class="row"><span class="tag">Gold</span>${cp.goldPresets.map((n) => `<button data-gold="${n}">+${formatGold(n)}</button>`).join("")}</div>
      <div class="row"><input id="cp-gold" type="number" placeholder="Amount" /><button data-act="gold-add">Add</button><button data-act="gold-sub">Remove</button></div>
      <div class="row"><span class="tag">Gems</span>${cp.gemPresets.map((n) => `<button data-gems="${n}">+${n}</button>`).join("")}</div>
      <div class="row"><input id="cp-gems" type="number" placeholder="Amount" /><button data-act="gems-add">Add</button><button data-act="gems-sub">Remove</button></div>
    </section>

    <section><h3>Buildings</h3>
      <div class="row"><select id="cp-bld">${cfg.buildings.map((b) => `<option value="${b.id}">${b.icon} ${b.name}</option>`).join("")}</select></div>
      <div class="row">${cp.buildingPresets.map((n) => `<button data-bld="${n}">+${n}</button>`).join("")}<button data-bld="-1">−1</button></div>
      <div class="row"><input id="cp-bld-n" type="number" placeholder="Count" /><button data-act="bld-add">Add</button></div>
    </section>

    <section><h3>Upgrades</h3>
      <div class="row"><select id="cp-upg">${cfg.upgrades.map((u) => `<option value="${u.id}">${u.icon} ${u.name} (x${u.multiplier})</option>`).join("")}</select></div>
      <div class="row"><button data-act="upg-grant">Grant</button><button data-act="upg-revoke">Revoke</button><small class="hint" id="cp-upg-status"></small></div>
      <div class="row"><button data-act="upg-all">Grant all</button><button data-act="upg-none">Revoke all</button></div>
      <div class="row"><small class="hint" id="cp-upg-count"></small></div>
    </section>

    <section><h3>Toggles</h3>
      ${TOGGLES.map((t) => `<label class="sw"><input type="checkbox" data-toggle="${t.key}" /><span class="track"></span><span class="txt">${t.label}<small>${t.help}</small></span></label>`).join("")}
    </section>

    <section><h3>Speed &amp; multipliers</h3>
      <label class="slider">Game speed <b id="cp-speed-v"></b>
        <input id="cp-speed" type="range" min="${cp.speedMin}" max="${cp.speedMax}" step="0.25" /></label>
      <label class="slider">Income multiplier <b id="cp-mult-v"></b>
        <input id="cp-mult" type="range" min="${cp.multiplierMin}" max="${cp.multiplierMax}" step="1" /></label>
      <div class="row"><button data-act="defaults">Reset speed &amp; multiplier</button></div>
    </section>

    <section><h3>Events</h3>
      <div class="row"><button data-act="rush">⚡ Start Gold Rush</button><button data-act="nugget">💎 Drop nugget</button></div>
    </section>

    <section><h3>Prestige</h3>
      <div class="row"><button data-act="prestige">✨ Prestige now</button><span id="cp-pr" class="hint"></span></div>
    </section>

    <section><h3>Save</h3>
      <div class="row"><button data-act="reset" class="danger">Reset save</button></div>
    </section>
    <p class="cp-foot">Press <kbd>\`</kbd> to open or close</p>`;
  host.appendChild(panel);

  const q = <T extends HTMLElement>(sel: string) => panel.querySelector<T>(sel)!;
  const num = (id: string) => Number(q<HTMLInputElement>(`#${id}`).value);
  const bld = () => q<HTMLSelectElement>("#cp-bld").value;
  const upg = () => q<HTMLSelectElement>("#cp-upg").value;

  function changed(): void { sync(); opts.onChange(); }

  panel.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    const s = ctx.state;
    if (b.dataset.gold) addGold(s, Number(b.dataset.gold));
    else if (b.dataset.gems) addGems(s, Number(b.dataset.gems));
    else if (b.dataset.bld) addBuildings(cfg, s, bld(), Number(b.dataset.bld));
    else switch (b.dataset.act) {
      case "gold-add": addGold(s, num("cp-gold")); break;
      case "gold-sub": addGold(s, -num("cp-gold")); break;
      case "gems-add": addGems(s, num("cp-gems")); break;
      case "gems-sub": addGems(s, -num("cp-gems")); break;
      case "bld-add": addBuildings(cfg, s, bld(), num("cp-bld-n")); break;
      case "upg-grant": setUpgrade(cfg, s, upg(), true); break;
      case "upg-revoke": setUpgrade(cfg, s, upg(), false); break;
      case "upg-all": setAllUpgrades(cfg, s, true); break;
      case "upg-none": setAllUpgrades(cfg, s, false); break;
      case "defaults": setSpeed(cfg, s, 1); setMultiplier(cfg, s, 1); break;
      case "rush": triggerEvent(cfg, s, "rush"); break;
      case "nugget": triggerEvent(cfg, s, "nugget"); break;
      case "prestige":
        if (confirm(`Prestige now for ${prestigeGems(cfg, s)} gems? Gold, buildings and upgrades reset.`)) prestige(cfg, s, true);
        break;
      case "reset":
        if (confirm("Reset all progress? This cannot be undone.")) { wipe(opts.store); ctx.state = newGame(cfg); }
        break;
      default: if (b.classList.contains("cp-x")) close(); return;
    }
    changed();
  });

  panel.addEventListener("change", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.id === "cp-upg") { syncUpgrades(); return; }
    if (el.dataset.toggle) { setToggle(ctx.state, el.dataset.toggle as BoolKey, el.checked); changed(); }
  });
  panel.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.id === "cp-speed") { setSpeed(cfg, ctx.state, Number(el.value)); changed(); }
    if (el.id === "cp-mult") { setMultiplier(cfg, ctx.state, Number(el.value)); changed(); }
  });

  /** Pulls the current state into the panel's controls. */
  function sync(): void {
    const t = ctx.state.toggles;
    panel.querySelectorAll<HTMLInputElement>("[data-toggle]").forEach((i) => { i.checked = t[i.dataset.toggle as BoolKey]; });
    q<HTMLInputElement>("#cp-speed").value = String(t.speed);
    q<HTMLInputElement>("#cp-mult").value = String(t.incomeMultiplier);
    q("#cp-speed-v").textContent = `x${t.speed}`;
    q("#cp-mult-v").textContent = `x${t.incomeMultiplier}`;
    syncUpgrades();
  }

  /** Refreshes the selected upgrade's owned status and the owned/total count. */
  function syncUpgrades(): void {
    const s = ctx.state;
    const id = upg();
    q("#cp-pr").textContent = `Would give ${prestigeGems(cfg, s)} gems (works below the minimum)`;
    q("#cp-upg-status").textContent = id ? (isUpgradeBought(s, id) ? "Owned" : "Not owned") : "";
    const bought = cfg.upgrades.filter((u) => isUpgradeBought(s, u.id)).length;
    q("#cp-upg-count").textContent = `${bought}/${cfg.upgrades.length} upgrades owned`;
  }

  function open(): void { sync(); panel.classList.add("open"); panel.setAttribute("aria-hidden", "false"); }
  function close(): void { panel.classList.remove("open"); panel.setAttribute("aria-hidden", "true"); }
  const isOpen = () => panel.classList.contains("open");

  gear.onclick = () => (isOpen() ? close() : open());
  window.addEventListener("keydown", (e) => {
    const typing = (e.target as HTMLElement).tagName === "INPUT";
    if (e.key === "`" && !typing) { e.preventDefault(); isOpen() ? close() : open(); }
    if (e.key === "Escape" && isOpen()) close();
  });

  return { open, close };
}
