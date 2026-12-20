import {
  buildingCost,
  buildingMultiplier,
  buyBuilding,
  buyUpgrade,
  canPrestige,
  formatGold,
  goldPerSec,
  isUpgradeUnlocked,
  mineClick,
  nextGemAt,
  prestige,
  prestigeGems,
  visibleUpgrades,
} from "../game/economy";
import type { GameContext } from "./context";

/** Max upgrade cards shown at once (cheapest first) so the building list stays visible. */
const MAX_UPGRADE_CARDS = 6;

/** Builds the main game screen. Returns a render() to refresh numbers. */
export function mountGameView(root: HTMLElement, ctx: GameContext): { render: () => void } {
  root.innerHTML = `
    <header class="top">
      <h1>⛏️ Gold Tycoon</h1>
      <div class="stats">
        <div><span class="label">Gold</span><span id="gold" class="big">0</span></div>
        <div><span class="label">Per second</span><span id="gps">0</span></div>
        <div><span class="label">Gems</span><span id="gems">0</span></div>
      </div>
      <div id="badges" class="badges"></div>
    </header>
    <main class="layout">
      <section class="vein-wrap">
        <button id="vein" class="vein" aria-label="Mine gold">🪙</button>
        <p class="hint">Click the vein to mine</p>
        <ul id="log" class="log"></ul>
        <div class="prestige">
          <div class="pr-head"><span>✨ Prestige</span><small id="pr-count"></small></div>
          <p class="pr-info">Start over to earn gems. Each gem adds <b id="pr-bonus"></b> income forever.</p>
          <div class="pr-stats">
            <div><span class="label">Earned this run</span><span id="pr-run">0</span></div>
            <div><span class="label">Next gem at</span><span id="pr-next">0</span></div>
          </div>
          <button id="pr-btn" class="pr-btn"></button>
        </div>
      </section>
      <section class="shop">
        <h2>Upgrades</h2>
        <div id="upgrades" class="upg-wrap"></div>
        <h2>Buildings</h2>
        <div id="shop"></div>
      </section>
    </main>`;

  const $ = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
  const shop = $("shop");
  for (const b of ctx.cfg.buildings) {
    const btn = document.createElement("button");
    btn.className = "bld";
    btn.dataset.id = b.id;
    btn.innerHTML = `<span class="ico">${b.icon}</span><span class="nm">${b.name}<small><span class="each">+${formatGold(b.goldPerSec)}/s each</span><span class="mult" hidden></span></small></span><span class="cost"></span><span class="own"></span>`;
    btn.onclick = () => { if (buyBuilding(ctx.cfg, ctx.state, b.id)) render(); };
    shop.appendChild(btn);
  }
  const upgWrap = $("upgrades");
  let upgKey = "";
  const bName = (id: string) => ctx.cfg.buildings.find((b) => b.id === id)?.name ?? id;

  /** Rebuilds upgrade cards only when the visible set or its state changes. */
  function renderUpgrades(): void {
    const { cfg, state } = ctx;
    const god = state.toggles.godMode;
    const all = visibleUpgrades(cfg, state);
    const shown = all.slice(0, MAX_UPGRADE_CARDS);
    const rows = shown.map((u) => {
      const unlocked = isUpgradeUnlocked(cfg, state, u.id);
      const affordable = god || state.gold >= u.cost;
      return { u, unlocked, affordable };
    });
    const key = `${god}|${all.length}|` + rows.map((r) => `${r.u.id}:${+r.unlocked}${+r.affordable}`).join(",");
    if (key === upgKey) return;
    upgKey = key;
    upgWrap.innerHTML = "";
    if (rows.length === 0) {
      upgWrap.innerHTML = `<p class="upg-empty">Buy buildings to unlock upgrades</p>`;
      return;
    }
    const grid = document.createElement("div");
    grid.className = "upg-grid";
    for (const { u, unlocked, affordable } of rows) {
      const btn = document.createElement("button");
      btn.className = "upg" + (!unlocked ? " locked" : affordable ? " ready" : "");
      btn.dataset.id = u.id;
      btn.disabled = !unlocked || !affordable;
      const name = bName(u.building);
      const foot = unlocked
        ? `<span class="upg-cost">${god ? "FREE" : formatGold(u.cost)}</span>`
        : `<span class="upg-req">Own ${u.requiresOwned} ${name}</span>`;
      btn.title = `${u.name}: x${u.multiplier} ${name} income`;
      btn.innerHTML = `<span class="upg-ico">${u.icon}</span><span class="upg-body"><b>${u.name}</b><small>x${u.multiplier} ${name} income</small>${foot}</span>`;
      btn.onclick = () => { if (buyUpgrade(ctx.cfg, ctx.state, u.id)) render(); };
      grid.appendChild(btn);
    }
    upgWrap.appendChild(grid);
    if (all.length > rows.length) {
      const more = document.createElement("p");
      more.className = "upg-more";
      more.textContent = `+${all.length - rows.length} more`;
      upgWrap.appendChild(more);
    }
  }

  $("vein").onclick = (e) => {
    const g = mineClick(ctx.cfg, ctx.state);
    if (g > 0) floatText(e as MouseEvent, `+${formatGold(g)}`);
    render();
  };

  $("pr-btn").onclick = () => {
    const gain = prestigeGems(ctx.cfg, ctx.state);
    const msg = `Prestige for ${gain} gem${gain === 1 ? "" : "s"}?\n\nYou lose your gold, buildings and upgrades. You keep your gems.`;
    if (canPrestige(ctx.cfg, ctx.state) && confirm(msg)) { prestige(ctx.cfg, ctx.state); render(); }
  };

  function render(): void {
    const { cfg, state } = ctx;
    $("gold").textContent = formatGold(state.gold);
    $("gps").textContent = formatGold(goldPerSec(cfg, state));
    $("gems").textContent = state.gems > 0
      ? `${state.gems} (+${Math.round(state.gems * cfg.gemIncomeBonus * 100)}%)`
      : "0";
    const gain = prestigeGems(cfg, state);
    const ok = canPrestige(cfg, state);
    const prBtn = $("pr-btn") as HTMLButtonElement;
    prBtn.disabled = !ok;
    prBtn.textContent = ok ? `Prestige for +${gain} gem${gain === 1 ? "" : "s"}` : "Earn more gold to prestige";
    $("pr-run").textContent = formatGold(state.runEarned);
    $("pr-next").textContent = formatGold(nextGemAt(cfg, state));
    $("pr-bonus").textContent = `+${Math.round(cfg.gemIncomeBonus * 100)}%`;
    $("pr-count").textContent = state.prestiges > 0 ? `Prestiged ${state.prestiges}x` : "";
    const t = state.toggles;
    const badges: string[] = [];
    if (t.paused) badges.push("⏸ Paused");
    if (t.godMode) badges.push("👑 God mode");
    if (t.autoMine) badges.push("🤖 Auto-mine");
    if (t.speed !== 1) badges.push(`⏩ x${t.speed}`);
    if (t.incomeMultiplier !== 1) badges.push(`💰 x${t.incomeMultiplier}`);
    if (state.rushLeft > 0) badges.push(`⚡ Rush ${Math.ceil(state.rushLeft)}s`);
    $("badges").innerHTML = badges.map((b) => `<span>${b}</span>`).join("");
    shop.querySelectorAll<HTMLButtonElement>(".bld").forEach((btn) => {
      const id = btn.dataset.id!;
      const cost = buildingCost(cfg, state, id);
      btn.querySelector(".cost")!.textContent = t.godMode ? "FREE" : formatGold(cost);
      btn.querySelector(".own")!.textContent = String(state.owned[id] ?? 0);
      btn.disabled = !t.godMode && state.gold < cost;
      const def = cfg.buildings.find((b) => b.id === id);
      const mult = buildingMultiplier(cfg, state, id);
      if (def) btn.querySelector(".each")!.textContent = `+${formatGold(def.goldPerSec * mult)}/s each`;
      const badge = btn.querySelector<HTMLElement>(".mult")!;
      badge.hidden = mult <= 1;
      if (mult > 1) badge.textContent = `x${formatMult(mult)}`;
    });
    renderUpgrades();
    $("log").innerHTML = state.log.map((l) => `<li>${l}</li>`).join("");
  }

  function formatMult(m: number): string {
    return Number.isInteger(m) ? String(m) : m.toFixed(1);
  }

  function floatText(e: MouseEvent, text: string): void {
    const el = document.createElement("span");
    el.className = "float";
    el.textContent = text;
    el.style.left = `${e.clientX}px`;
    el.style.top = `${e.clientY}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  return { render };
}
