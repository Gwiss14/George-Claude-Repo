/* ================= IOS SHELL =================
   On phones the page takes the shape of an iPhone app: a navigation bar with a back chevron,
   a bottom tab bar, large titles, slide-up sheets, push and pop transitions and an edge swipe
   to go back. Tables are pushed onto the stack and hide the tab bar. It wraps showTab and adds
   its own chrome, so the games and the desktop layout stay as they are. The old tab strip stays
   in the page, hidden, because the rest of the app reads it. */
const IOS = (() => {
  const root = document.documentElement;
  const TABLES = [
    { view: "table", name: "Blackjack", sub: "Beat the dealer to 21", mark: "A♠" },
    { view: "holdem", name: "Texas Hold'em", sub: "No-limit, four seats", mark: "K♥", red: true },
    { view: "roulette", name: "Roulette", sub: "European single zero", mark: "00" },
    { view: "slots", name: "Slots", sub: "Three reels, one payline", mark: "777", red: true },
    { view: "baccarat", name: "Baccarat", sub: "Player, Banker or Tie", mark: "9♦", red: true },
    { view: "craps", name: "Craps", sub: "Pass line, field and odds", mark: "⚅" }
  ];
  const TITLES = { lobby: "6 Tables", daily: "Daily 10", stats: "Stats", profile: "Profile" };
  TABLES.forEach(t => { TITLES[t.view] = t.name; });
  const isTable = v => TABLES.some(t => t.view === v);
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    lobby: icon('<path d="M4 11.2 12 4l8 7.2V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" fill="currentColor"/>'),
    tables: icon('<rect x="4" y="3" width="11" height="16" rx="2" fill="currentColor" opacity=".45" transform="rotate(-8 9 11)"/><rect x="9" y="5" width="11" height="16" rx="2" fill="currentColor" transform="rotate(6 14 13)"/>'),
    daily: icon('<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.2 6.1L12 16.8 6.5 19.7l1.2-6.1-4.5-4.2 6.1-.8z" fill="currentColor"/>'),
    stats: icon('<path d="M5 20v-7h3.5v7zm5.3 0V5h3.5v15zm5.2 0v-10H19v10z" fill="currentColor"/>'),
    profile: icon('<circle cx="12" cy="8" r="4.2" fill="currentColor"/><path d="M4 21c.6-4.6 3.8-7 8-7s7.4 2.4 8 7z" fill="currentColor"/>')
  };
  let lastRoot = "lobby", bar, title, large, sheet, ready = false;
  const buzz = () => { if (window.haptic) haptic(6); };

  /* ---------- chrome ---------- */
  function build() {
    if (window.__NATIVE_IOS__) root.classList.add("ios-native");
    const head = document.querySelector("header"), brand = head.querySelector(".brand");

    const back = document.createElement("button");
    back.type = "button"; back.id = "iosBack"; back.className = "ios-back"; back.setAttribute("aria-label", "Back");
    back.innerHTML = '<svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    // in a browser the pushed table is also a history entry, so Safari's own edge swipe and Back return to it
    back.onclick = () => { if (history.state && history.state.t6Table) history.back(); else showTab(lastRoot); };
    addEventListener("popstate", () => { if (isTable(currentView())) showTab(lastRoot); });
    brand.prepend(back);

    title = document.createElement("div"); title.id = "iosTitle"; title.className = "ios-title";
    brand.after(title);

    large = document.createElement("h2"); large.id = "iosLarge"; large.className = "ios-large";
    head.after(large);
    new IntersectionObserver(([e]) => root.classList.toggle("ios-scrolled", !e.isIntersecting), { rootMargin: "-60px 0px 0px 0px" }).observe(large);

    bar = document.createElement("nav"); bar.id = "iosTabs"; bar.className = "ios-tabs"; bar.setAttribute("aria-label", "Main");
    // tabs only navigate: the six tables are reached from the Home tiles and pushed onto the stack
    [["lobby", "Home"], ["daily", "Daily 10"], ["stats", "Stats"], ["profile", "Profile"]].forEach(([k, label]) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "ios-tab"; b.dataset.k = k;
      b.innerHTML = ICONS[k] + `<span>${label}</span>`;
      b.onclick = () => showTab(k);
      bar.appendChild(b);
    });
    document.body.appendChild(bar);

    sheet = document.createElement("div"); sheet.id = "iosSheet"; sheet.className = "ios-sheet"; sheet.hidden = true;
    sheet.innerHTML = `<div class="ios-scrim"></div><div class="ios-panel" role="dialog" aria-modal="true" aria-label="Choose a table"><i class="ios-grab"></i><h3>Choose a table</h3><div class="ios-list">${
      TABLES.map(t => `<button type="button" class="ios-row" data-view="${t.view}"><i class="ios-mark${t.red ? " red" : ""}">${t.mark}</i><span><b>${t.name}</b><small>${t.sub}</small></span><svg viewBox="0 0 12 20" aria-hidden="true"><path d="M2 2l8 8-8 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`).join("")
    }</div></div>`;
    document.body.appendChild(sheet);
    sheet.querySelector(".ios-scrim").onclick = closeSheet;
    sheet.querySelectorAll(".ios-row").forEach(r => r.onclick = () => { closeSheet(); showTab(r.dataset.view); });
    dragToDismiss(sheet.querySelector(".ios-panel"));

    // the session form is rarely needed, so it folds away behind one row in the lobby hero
    const form = document.getElementById("startCfg");
    if (form) {
      const t = document.createElement("button"); t.type = "button"; t.className = "ios-fold"; t.textContent = "New Session";
      t.onclick = () => { const on = root.classList.toggle("ios-form-open"); t.setAttribute("aria-expanded", on); };
      t.setAttribute("aria-expanded", "false");
      form.before(t);
    }
    // the tab bar shows the same "daily ready" dot as the old strip
    const dt = document.querySelector(".tab-daily");
    const syncDot = () => bar.querySelector('[data-k="daily"]').classList.toggle("ready", dt.classList.contains("ready"));
    new MutationObserver(syncDot).observe(dt, { attributes: true, attributeFilter: ["class"] }); syncDot();
    swipeBack();
  }

  /* ---------- sheet ---------- */
  function openSheet() { sheet.hidden = false; sheet.classList.remove("out"); document.body.classList.add("ios-locked"); }
  function closeSheet() {
    if (sheet.hidden) return;
    sheet.classList.add("out"); document.body.classList.remove("ios-locked");
    setTimeout(() => { sheet.hidden = true; sheet.classList.remove("out"); sheet.querySelector(".ios-panel").style.transform = ""; }, 280);
  }
  function dragToDismiss(p) {
    let y0 = null, dy = 0;
    p.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; dy = 0; p.style.transition = "none"; }, { passive: true });
    p.addEventListener("touchmove", e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); p.style.transform = `translateY(${dy}px)`; }, { passive: true });
    p.addEventListener("touchend", () => { p.style.transition = ""; y0 = null; if (dy > 90) closeSheet(); else p.style.transform = ""; });
  }

  /* ---------- edge swipe back ---------- */
  function swipeBack() {
    let x0 = null, panel = null, dx = 0;
    document.addEventListener("touchstart", e => {
      const t = e.touches[0];
      // only inside the native app: in Safari the left-edge swipe already belongs to the browser
      if (!root.classList.contains("ios-native") || !root.classList.contains("ios") || root.dataset.stack !== "table" || t.clientX > 26) return;
      x0 = t.clientX; dx = 0; panel = document.querySelector("main[data-panel]:not([hidden])");
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (x0 === null || !panel) return;
      dx = Math.max(0, e.touches[0].clientX - x0);
      panel.style.animation = "none"; panel.style.transition = "none"; panel.style.transform = `translateX(${dx}px)`;
    }, { passive: true });
    const end = () => {
      if (x0 === null || !panel) return;
      const p = panel, go = dx > innerWidth * .33; x0 = null; panel = null;
      p.style.transition = "transform .24s cubic-bezier(.32,.72,0,1)";
      p.style.transform = go ? "translateX(100%)" : "none";
      setTimeout(() => { p.style.transition = p.style.transform = p.style.animation = ""; if (go) { buzz(); showTab(lastRoot); } }, 240);
    };
    document.addEventListener("touchend", end, { passive: true });
    document.addEventListener("touchcancel", end, { passive: true });
  }

  /* ---------- navigation state ---------- */
  function sync(view) {
    const table = isTable(view);
    root.dataset.stack = table ? "table" : "root";
    root.dataset.view = view;
    title.textContent = TITLES[view] || "6 Tables";
    large.textContent = view === "lobby" || table ? "" : TITLES[view];
    large.hidden = !large.textContent;
    if (large.hidden) root.classList.remove("ios-scrolled");
    bar.querySelectorAll(".ios-tab").forEach(b => { const on = b.dataset.k === view; b.classList.toggle("on", on); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    if (!table) lastRoot = view;
  }
  function wrap() {
    const inner = showTab;
    showTab = which => {
      const from = currentView();
      const to = VIEWS[which] ? which : "lobby";
      root.dataset.nav = isTable(to) && !isTable(from) ? "push" : !isTable(to) && isTable(from) ? "pop" : "fade";
      inner(which);
      sync(to);
      if (root.dataset.nav === "push" && root.classList.contains("ios") && !root.classList.contains("ios-native")) { try { history.pushState({ t6Table: to }, ""); } catch (e) {} }
      if (from !== to && root.classList.contains("ios")) scrollTo(0, 0);
    };
  }

  function layout() {
    root.classList.toggle("ios", PHONE.matches);
    // Dynamic Type: Safari applies a new text size on reload, so checking at layout time is enough
    root.classList.toggle("ios-bigtext", PHONE.matches && parseFloat(getComputedStyle(root).fontSize) > 19);
  }
  function init() {
    if (ready) return; ready = true;
    build(); wrap(); layout();
    if (PHONE.addEventListener) PHONE.addEventListener("change", layout); else if (PHONE.addListener) PHONE.addListener(layout);
    sync(currentView() || "lobby");
  }
  init();
  return { openSheet, closeSheet };
})();
