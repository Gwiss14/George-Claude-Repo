import { buildingCost, buyBuilding, formatGold, goldPerSec, mineClick } from "../game/economy";
import type { GameContext } from "./context";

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
      </section>
      <section class="shop">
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
    btn.innerHTML = `<span class="ico">${b.icon}</span><span class="nm">${b.name}<small>+${formatGold(b.goldPerSec)}/s each</small></span><span class="cost"></span><span class="own"></span>`;
    btn.onclick = () => { if (buyBuilding(ctx.cfg, ctx.state, b.id)) render(); };
    shop.appendChild(btn);
  }
  $("vein").onclick = (e) => {
    const g = mineClick(ctx.cfg, ctx.state);
    if (g > 0) floatText(e as MouseEvent, `+${formatGold(g)}`);
    render();
  };

  function render(): void {
    const { cfg, state } = ctx;
    $("gold").textContent = formatGold(state.gold);
    $("gps").textContent = formatGold(goldPerSec(cfg, state));
    $("gems").textContent = String(state.gems);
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
    });
    $("log").innerHTML = state.log.map((l) => `<li>${l}</li>`).join("");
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
