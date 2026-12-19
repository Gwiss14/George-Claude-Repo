/* ================= PROGRESSION =================
   Rising reward road (Level 1→2 costs 200 XP, each level after costs 10 XP more, up to
   1,180 XP for 99→100; 100 levels, then 1,500 XP per prestige star),
   VIP tiers, badges, daily bonus, refills and the cosmetics collection.
   Everything lives in D.prog and is saved with the rest of the player's save.
   Uses app.js globals at call time: D, $, fmt, save, animateBank, controls, spawnConfetti,
   refreshVisible, currentView, isIdle, showTab. Catalog comes from rewards.js (RW). */
const PG = (() => {
  const XP_PER_LEVEL = 200, XP_STEP = 10, STAR_XP = 1500, CURVE = 2, MAX_LEVEL = 100, BADGE_XP = 100, REFILL_MS = 4 * 3600e3;
  const BONUS_PCT = [5, 8, 11, 14, 17, 21, 25];
  const TIERS = [
    { id: "bronze", name: "Bronze", min: 1, color: "#d0925e" },
    { id: "silver", name: "Silver", min: 20, color: "#cfd6dd" },
    { id: "gold", name: "Gold", min: 40, color: "#e7c062" },
    { id: "platinum", name: "Platinum", min: 60, color: "#9fe3d8" },
    { id: "diamond", name: "Diamond", min: 80, color: "#a8c8ff" },
    { id: "legend", name: "Legend", min: 100, color: "#ff9fd0" }
  ];
  const KINDS = Object.keys(RW.KINDS);
  const BADGES = [
    { id: "bj_natural", name: "Natural", hint: "Get a blackjack", g: "BJ" },
    { id: "bj_split_win", name: "Divide & Conquer", hint: "Win a hand after splitting", g: "BJ" },
    { id: "bj_double_win", name: "Double Trouble", hint: "Win a doubled hand", g: "BJ" },
    { id: "bj_streak10", name: "On Fire", hint: "Win 10 blackjack hands in a row", g: "BJ" },
    { id: "rl_straight", name: "Straight Up", hint: "Hit a single number in roulette", g: "RL" },
    { id: "sl_bars", name: "Bar Tab", hint: "Line up three bars on slots", g: "SL" },
    { id: "sl_sevens", name: "Lucky Sevens", hint: "Line up three sevens on slots", g: "77" },
    { id: "bc_tie", name: "Dead Heat", hint: "Win a tie bet in baccarat", g: "BC" },
    { id: "cr_point", name: "Made It", hint: "Make the point on the pass line", g: "CR" },
    { id: "cr_hot3", name: "Hot Shooter", hint: "Make three points in a row", g: "CR" },
    { id: "he_showdown", name: "Read Them", hint: "Win a Hold'em showdown", g: "HE" },
    { id: "he_allin", name: "All In", hint: "Win a Hold'em hand after going all-in", g: "HE" },
    { id: "he_sflush", name: "Straight Flush", hint: "Win Hold'em with a straight flush", g: "SF" },
    { id: "d10_first", name: "Daily Player", hint: "Finish a Daily 10", g: "10" },
    { id: "d10_streak7", name: "Daily Devotee", hint: "Finish the Daily 10 seven days in a row", g: "7" },
    { id: "d10_perfect", name: "Perfect 10", hint: "Win all 10 hands of a Daily 10", g: "★" },
    { id: "bank_double", name: "Double Up", hint: "Double your starting bankroll", g: "2×" },
    { id: "bank_million", name: "Millionaire", hint: "Reach a $1,000,000 bankroll", g: "$" },
    { id: "streak7", name: "Regular", hint: "Claim the daily bonus 7 days in a row", g: "7" },
    { id: "streak30", name: "Devoted", hint: "Claim the daily bonus 30 days in a row", g: "30" },
    { id: "tier_silver", name: "Silver VIP", hint: "Reach Level 20", g: "◆" },
    { id: "tier_gold", name: "Gold VIP", hint: "Reach Level 40", g: "◆" },
    { id: "tier_platinum", name: "Platinum VIP", hint: "Reach Level 60", g: "◆" },
    { id: "tier_diamond", name: "Diamond VIP", hint: "Reach Level 80", g: "◆" },
    { id: "tier_legend", name: "Legend", hint: "Reach Level 100", g: "♛" }
  ];
  let saveStatus = "local", playerName = "", collFilter = "all", roadLevel = 0;

  /* ---------- state ---------- */
  function normalize(p) {
    p = p && typeof p === "object" ? p : {};
    const equip = {}; KINDS.forEach(k => equip[k] = RW.defaultOf(k).id);
    Object.assign(equip, p.equip || {});
    return {
      xp: migrateXP(p),
      curve: CURVE,
      badges: p.badges && typeof p.badges === "object" ? { ...p.badges } : {},
      equip,
      lastClaim: typeof p.lastClaim === "string" ? p.lastClaim : null,
      streak: +p.streak || 0,
      bestStreak: +p.bestStreak || 0,
      lastRefill: +p.lastRefill || 0,
      rounds: +p.rounds || 0,
      daily: p.daily && typeof p.daily === "object" ? { ...p.daily } : {}
    };
  }
  // XP to go from level L to L+1 (past 100: XP per prestige star)
  function costOf(L) { return L >= MAX_LEVEL ? STAR_XP : XP_PER_LEVEL + XP_STEP * (L - 1); }
  // total XP needed to reach level L (1-100)
  function xpFor(L) { const n = Math.max(0, Math.min(L, MAX_LEVEL) - 1); return XP_PER_LEVEL * n + XP_STEP * n * (n - 1) / 2; }
  const ROAD_XP = xpFor(MAX_LEVEL);
  // saves from the flat 200-XP road keep their level and their progress into it
  function migrateXP(p) {
    const xp = Math.max(0, +p.xp || 0);
    if (p.curve === CURVE || !xp) return xp;
    const oldL = Math.min(MAX_LEVEL, Math.floor(xp / 200) + 1);
    if (oldL >= MAX_LEVEL) { const past = xp - 19800; return ROAD_XP + Math.floor(past / 200) * STAR_XP + Math.round((past % 200) / 200 * STAR_XP); }
    return xpFor(oldL) + Math.round((xp % 200) / 200 * costOf(oldL));
  }
  const prog = () => D.prog;
  function levelOf(xp) { let L = 1; while (L < MAX_LEVEL && xp >= xpFor(L + 1)) L++; return L; }
  const starsOf = xp => Math.max(0, Math.floor((xp - ROAD_XP) / STAR_XP));
  const level = () => levelOf(prog().xp);
  const stars = () => starsOf(prog().xp);
  const tierOf = L => TIERS.slice().reverse().find(t => L >= t.min);
  const owned = item => !!item && (item.def || level() >= item.lv);
  const equipped = kind => { const i = RW.get(kind, prog().equip[kind]); return owned(i) ? i : RW.defaultOf(kind); };
  const progress = () => {
    const xp = prog().xp, L = level();
    const into = L >= MAX_LEVEL ? (xp - ROAD_XP) % STAR_XP : xp - xpFor(L), need = costOf(L);
    return { into, need, pct: (into / need) * 100 };
  };

  /* ---------- XP, levels, badges ---------- */
  function addXP(n) {
    const bL = level(), bS = stars();
    prog().xp += n;
    const aL = level(), aS = stars();
    const gained = [];
    for (let L = bL + 1; L <= aL; L++) gained.push(L);
    if (gained.length) onLevels(gained);
    if (aS > bS) { toast("Prestige star " + aS, "Every " + STAR_XP.toLocaleString("en-US") + " XP past Level 100 earns another star", "tier", TIERS[5].color); spawnConfetti(true); }
  }
  function onLevels(levels) {
    const top = levels[levels.length - 1], t = tierOf(top);
    const items = levels.map(L => RW.ROAD[L]).filter(Boolean);
    const leg = items.find(i => i.legendary);
    const newTier = levels.some(L => TIERS.some(x => x.min === L && L > 1));
    const label = i => i.name + " " + RW.KINDS[i.kind].name.toLowerCase();
    if (leg) {
      toast("Legendary unlock", label(leg) + " · Level " + leg.lv, "tier", "#f3dfa8", { share: () => SH.levelUp(leg.lv, leg) });
    } else {
      toast("Level " + top, items.length === 1 ? "Unlocked: " + label(items[0]) : "Unlocked " + items.length + " items", newTier ? "tier" : "level", t.color, { share: () => SH.levelUp(top, items[items.length - 1]) });
    }
    spawnConfetti(!!leg || newTier);
    levels.forEach(L => { const x = TIERS.find(y => y.min === L && L > 1); if (x) award("tier_" + x.id); });
  }
  function award(id) {
    if (prog().badges[id]) return;
    const b = BADGES.find(x => x.id === id); if (!b) return;
    prog().badges[id] = Date.now();
    toast("Badge: " + b.name, b.hint + " · +" + BADGE_XP + " XP", "badge");
    addXP(BADGE_XP);
  }
  // called once per settled round by every game; the caller saves afterwards
  function round(game, wagered, events) {
    prog().rounds++;
    addXP(Math.min(50, 10 + Math.floor((wagered || 0) / 1000)));
    (events || []).forEach(award);
    if (D.bank >= D.start * 2) award("bank_double");
    if (D.bank >= 1e6 && D.start < 1e6) award("bank_million");
    render();
  }
  function grantXP(n) { addXP(n); render(); }

  /* ---------- daily bonus ---------- */
  const dayKey = (t = new Date()) => t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  const yesterdayKey = () => { const t = new Date(); t.setDate(t.getDate() - 1); return dayKey(t); };
  const canClaim = () => prog().lastClaim !== dayKey();
  const liveStreak = () => (prog().lastClaim === dayKey() || prog().lastClaim === yesterdayKey()) ? prog().streak : 0;
  const nextStreak = () => prog().lastClaim === yesterdayKey() ? prog().streak + 1 : 1;
  const bonusFor = s => Math.max(100, Math.round(D.start * BONUS_PCT[Math.min(s, 7) - 1] / 100 / 100) * 100);
  const msToMidnight = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1) - t; };
  function claim() {
    if (!canClaim()) return false;
    const s = nextStreak(), amt = bonusFor(s), p = prog();
    p.streak = s; p.lastClaim = dayKey(); p.bestStreak = Math.max(p.bestStreak, s);
    addMoney(amt);
    toast("Daily bonus +" + fmt(amt), s > 1 ? "Day " + s + " of your streak. Come back tomorrow for more." : "Come back tomorrow to start a streak", "bonus");
    if (s >= 7) award("streak7");
    if (s >= 30) award("streak30");
    afterMoney();
    return true;
  }

  /* ---------- refills ---------- */
  const refillWait = () => Math.max(0, prog().lastRefill + REFILL_MS - Date.now());
  const needsRefill = () => D.bank < 100;
  const dur = ms => { const m = Math.ceil(ms / 60000); return m >= 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : m + "m"; };
  const refillLabel = () => refillWait() ? "Free Refill in " + dur(refillWait()) : "Free Refill: " + fmt(D.start);
  function refill() {
    if (!needsRefill() || refillWait() > 0) return false;
    if (!isIdle()) { toast("Finish the round first", "Then claim your refill", "info"); return false; }
    prog().lastRefill = Date.now();
    addMoney(D.start - D.bank);
    toast("Bankroll refilled", fmt(D.start) + " is back and your level is untouched. Next refill in 4 hours.", "bonus");
    afterMoney();
    return true;
  }
  function addMoney(amt) {
    D.bank += amt; D.bonus = (D.bonus || 0) + amt;
    D.peak = Math.max(D.peak, D.bank);
    D.history.push(D.bank); if (D.history.length > 400) D.history.shift();
  }
  function afterMoney() { save(); animateBank(); controls(); render(); refreshVisible(); }

  /* ---------- cosmetics ---------- */
  function applyCosmetics() {
    const root = document.documentElement, st = root.style;
    const f = equipped("felt").v;
    st.setProperty("--felt-hi", f[0]); st.setProperty("--felt", f[1]); st.setProperty("--felt-deep", f[2]);
    st.setProperty("--back-bg", equipped("back").v);
    const c = equipped("chips").v || {};
    st.setProperty("--chip-stripe", c.stripe || "#fff");
    st.setProperty("--chip-ring", c.ring || "rgba(255,255,255,.6)");
    st.setProperty("--chip-rim", c.rim || "0 0 0 0 transparent");
    st.setProperty("--chip-filter", c.filter || "none");
    root.dataset.chipmode = c.inverse ? "inverse" : "normal";
    st.setProperty("--frame", equipped("frame").v);
  }
  function equip(kind, id) {
    const i = RW.get(kind, id); if (!owned(i)) return;
    prog().equip[kind] = id; applyCosmetics(); save(); render();
    if (kind === "effect") spawnConfetti(false);
    renderProfile();
  }
  const effect = () => equipped("effect").v;
  const titleName = () => equipped("title").name;

  // a small visual sample of any item, used by the road and the collection
  function previewHTML(i) {
    switch (i.kind) {
      case "felt": return `<span class="pv pv-felt" style="background:radial-gradient(circle at 50% 35%, ${i.v[0]}, ${i.v[1]} 50%, ${i.v[2]})"></span>`;
      case "back": return `<span class="pv pv-back" style="background:${i.v}"></span>`;
      case "chips": {
        const c = i.v || {};
        const vars = `--c:#b3262e;--chip-stripe:${c.stripe || "#fff"};--chip-ring:${c.ring || "rgba(255,255,255,.6)"};--chip-rim:${c.rim || "0 0 0 0 transparent"};--chip-filter:${c.filter || "none"}`;
        return `<span class="pv chip pv-chip ${c.inverse ? "inv" : "std"}" data-label="1K" style="${vars}"></span>`;
      }
      case "frame": return `<span class="pv pv-frame" style="--frame:${i.v}"></span>`;
      case "title": return `<span class="pv pv-title">${i.name}</span>`;
      case "effect": return `<span class="pv pv-effect">${i.v.colors.slice(0, 5).map((c, k) => `<i class="${i.v.shape}" style="background:${c};--k:${k}"></i>`).join("")}</span>`;
    }
    return "";
  }

  /* ---------- toasts ---------- */
  // banners stay small and can be flicked away (sideways or up) so they never hide the cards for long
  function dropToast(t) {
    if (t.dataset.gone) return; t.dataset.gone = "1";
    if (t.style.animation === "none") { t.style.transition = "opacity .3s ease, transform .3s ease"; t.style.opacity = "0"; t.style.transform = (t.style.transform || "") + " translateY(-8px)"; }
    else t.classList.add("out");
    setTimeout(() => t.remove(), 380);
  }
  function swipeToast(t) {
    let id = null, x0 = 0, y0 = 0, dx = 0, dy = 0;
    t.addEventListener("pointerdown", e => {
      if (e.button > 0 || (e.target.closest && e.target.closest(".toast-share"))) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = dy = 0;
      t.style.animation = "none"; t.style.transition = "none";
      try { t.setPointerCapture(id); } catch (err) {}
    });
    t.addEventListener("pointermove", e => {
      if (e.pointerId !== id) return;
      dx = e.clientX - x0; dy = Math.min(0, e.clientY - y0);
      t.style.transform = `translate(${dx}px, ${dy}px)`;
      t.style.opacity = String(Math.max(.15, 1 - Math.max(Math.abs(dx) / 180, -dy / 70)));
    });
    const end = e => {
      if (e.pointerId !== id) return; id = null;
      t.style.transition = "transform .22s ease, opacity .22s ease";
      const side = Math.abs(dx) > 56, up = dy < -26;
      if (side || up) {
        t.dataset.gone = "1";
        t.style.transform = side ? `translate(${Math.sign(dx) * innerWidth}px, ${dy}px)` : `translate(${dx}px, -140px)`;
        t.style.opacity = "0";
        setTimeout(() => t.remove(), 230);
      } else { t.style.transform = ""; t.style.opacity = ""; }
    };
    t.addEventListener("pointerup", end);
    t.addEventListener("pointercancel", end);
  }
  function toast(title, sub, kind, color, opts = {}) {
    let host = document.querySelector(".toasts");
    if (!host) { host = document.createElement("div"); host.className = "toasts"; host.setAttribute("role", "status"); host.setAttribute("aria-live", "polite"); document.body.appendChild(host); }
    const phone = typeof PHONE !== "undefined" && PHONE.matches;
    while (host.children.length >= (phone ? 2 : 3)) host.firstChild.remove();
    const t = document.createElement("div");
    t.className = "toast t-" + (kind || "info");
    t.title = "Swipe to dismiss";
    if (color) t.style.setProperty("--tier", color);
    const icon = document.createElement("i"); icon.textContent = { level: "▲", tier: "", badge: "★", bonus: "$", info: "i", win: "★" }[kind] ?? "★";
    const body = document.createElement("div");
    const b = document.createElement("b"); b.textContent = title;
    const s = document.createElement("small"); s.textContent = sub || "";
    body.append(b, s); t.append(icon, body);
    if (opts.share) {
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "toast-share"; btn.textContent = "Share";
      btn.onclick = () => { opts.share(); dropToast(t); };
      t.appendChild(btn); t.classList.add("has-share");
    }
    swipeToast(t);
    host.appendChild(t);
    setTimeout(() => dropToast(t), opts.share ? (phone ? 4500 : 6500) : (phone ? 3000 : 3600));
  }

  /* ---------- header pill ---------- */
  function render() {
    applyCosmetics();
    const el = $("lvlPill"); if (!el) return;
    const L = level(), t = tierOf(L), s = stars(), { pct } = progress();
    el.style.setProperty("--tier", t.color);
    el.innerHTML = `<i class="tier-gem" aria-hidden="true"></i><span><b>Lv ${L}${s ? ` <em class="star">★${s}</em>` : ""}</b><small>${t.name}</small></span><em class="xpbar" aria-hidden="true"><s style="width:${pct.toFixed(1)}%"></s></em>`;
    el.setAttribute("aria-label", `Level ${L}, ${t.name} VIP${canClaim() ? ", daily bonus ready" : ""}. Open profile`);
    const dt = document.querySelector(".tab-daily"); if (dt && typeof DY !== "undefined") dt.classList.toggle("ready", DY.available());
    el.classList.toggle("dot", canClaim() || (needsRefill() && !refillWait()) || (typeof DY !== "undefined" && DY.available()));
  }

  /* ---------- bonus cards (lobby and profile) ---------- */
  function bonusCardsHTML() {
    let h = "";
    if (needsRefill()) {
      const w = refillWait();
      h += `<div class="bonus-card${w ? " muted" : ""}"><div class="gift" aria-hidden="true">↻</div><div><h3>${w ? "Refill on the way" : "Out of chips?"}</h3><p>${w ? "Your next free refill to <b>" + fmt(D.start) + "</b> is ready in " + dur(w) + "." : "Top your bankroll back up to <b>" + fmt(D.start) + "</b>, free every 4 hours."}</p></div>${w ? "" : '<button class="act primary" data-pg="refill">Refill</button>'}</div>`;
    }
    const ready = canClaim(), s = ready ? nextStreak() : liveStreak(), shown = ready ? s : s + 1;
    const dots = Array.from({ length: 7 }, (_, i) => {
      const day = i + 1, cur = Math.min(ready ? s - 1 : s, 7);
      return `<span class="${day <= cur ? "on" : day === cur + 1 ? "next" : ""}"></span>`;
    }).join("");
    h += ready
      ? `<div class="bonus-card"><div class="gift" aria-hidden="true">$</div><div><h3>Daily bonus · Day ${Math.min(s, 7)}${s > 7 ? "+" : ""}</h3><p>Claim <b>${fmt(bonusFor(s))}</b> now.${s === 1 && prog().lastClaim ? " Your streak restarted." : ""}</p><div class="streak" aria-label="Day ${s} of 7">${dots}</div></div><button class="act primary" data-pg="claim">Claim</button></div>`
      : `<div class="bonus-card muted"><div class="gift" aria-hidden="true">✓</div><div><h3>Bonus claimed · ${s}-day streak</h3><p>Come back in ${dur(msToMidnight())} for <b>${fmt(bonusFor(shown))}</b>.</p><div class="streak" aria-label="Day ${s} of 7">${dots}</div></div></div>`;
    return h;
  }
  function wireCards(host) {
    host.querySelectorAll("[data-pg=claim]").forEach(b => b.onclick = claim);
    host.querySelectorAll("[data-pg=refill]").forEach(b => b.onclick = refill);
  }
  function renderLobbyCard() {
    const h = $("lobbyBonus"); if (!h) return;
    h.innerHTML = bonusCardsHTML() + (typeof DY !== "undefined" ? DY.lobbyCardHTML() : "");
    wireCards(h);
    if (typeof DY !== "undefined") DY.wireCard(h);
  }

  /* ---------- profile tab ---------- */
  function roadHTML(L) {
    let h = "";
    for (let n = 1; n <= MAX_LEVEL; n++) {
      const i = RW.ROAD[n], got = L >= n, cur = n === Math.min(L + 1, MAX_LEVEL) && L < MAX_LEVEL;
      h += `<button type="button" class="node${got ? " got" : ""}${cur ? " cur" : ""}${i.legendary ? " leg" : ""}" data-lv="${n}" aria-label="Level ${n}: ${i.name} ${RW.KINDS[i.kind].name.toLowerCase()}${got ? ", unlocked" : ", locked"}">
        <span class="node-lv">${n}</span>${previewHTML(i)}<span class="node-name">${i.name}</span><span class="node-kind">${RW.KINDS[i.kind].name}</span></button>`;
    }
    return h;
  }
  function collectionHTML(L) {
    const tabs = [["all", "All"], ...KINDS.map(k => [k, RW.KINDS[k].plural])];
    const items = (collFilter === "all" ? RW.ALL.slice().sort((a, b) => a.lv - b.lv) : RW.byKind(collFilter));
    const have = RW.ALL.filter(owned).length;
    return `<div class="coll-tabs" role="tablist">${tabs.map(([k, n]) => `<button type="button" role="tab" class="ct${collFilter === k ? " on" : ""}" data-f="${k}" aria-selected="${collFilter === k}">${n}</button>`).join("")}</div>
      <div class="coll-grid">${items.map(i => {
        const ok = owned(i), on = equipped(i.kind).id === i.id;
        return `<button type="button" class="it${on ? " on" : ""}${i.legendary ? " leg" : ""}" data-kind="${i.kind}" data-id="${i.id}" ${ok ? "" : "disabled"} aria-pressed="${on}" aria-label="${i.name} ${RW.KINDS[i.kind].name.toLowerCase()}${ok ? on ? ", equipped" : "" : ", unlocks at level " + i.lv}">
          ${previewHTML(i)}<span class="it-name">${i.name}</span><small>${on ? "Equipped" : ok ? RW.KINDS[i.kind].name : "Lv " + i.lv}</small></button>`;
      }).join("")}</div>
      <p class="coll-count">${have} of ${RW.ALL.length} owned</p>`;
  }
  function renderProfile() {
    const v = $("viewProfile"); if (!v || v.hidden) return;
    const L = level();
    const keepScroll = v.querySelector(".road") && roadLevel === L ? v.querySelector(".road").scrollLeft : null;
    roadLevel = L;
    const t = tierOf(L), p = prog(), s = stars(), { into, need } = progress();
    const earned = BADGES.filter(x => p.badges[x.id]).length;
    const next = RW.ROAD[Math.min(L + 1, MAX_LEVEL)];
    const date = ts => new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    v.innerHTML = `<section class="profile" style="--tier:${t.color}">
      <div class="pf-hero">
        <div class="pf-avatar" id="pfAvatar" aria-hidden="true">${L}</div>
        <div style="min-width:0">
          <h2 id="pfName">Your profile</h2>
          <p class="pf-title">${titleName()}${s ? ` · <span class="star">★ ${s}</span>` : ""}</p>
          <p class="pf-meta"><span class="tier-tag">${t.name}</span>Level ${L} · ${p.xp.toLocaleString("en-US")} XP · ${p.rounds.toLocaleString("en-US")} rounds</p>
          <em class="xpbar" aria-hidden="true"><s style="width:${(into / need * 100).toFixed(1)}%"></s></em>
          <div class="pf-xptext"><span><b>${into.toLocaleString("en-US")}</b> / ${need.toLocaleString("en-US")} XP to ${L >= MAX_LEVEL ? "the next star" : "Level " + (L + 1)}</span><span>${L >= MAX_LEVEL ? "Road complete" : `Next: ${next.name} ${RW.KINDS[next.kind].name.toLowerCase()}`}</span></div>
        </div>
        <button type="button" class="act" id="pfShare">Share Profile</button>
      </div>
      <div class="pf-sec"><h3>Reward road</h3><small>One reward every level · each level takes a little more XP · legendary every 10</small></div>
      <div class="road-wrap"><div class="road" id="road">${roadHTML(L)}</div></div>
      <div id="pfBonus">${bonusCardsHTML()}</div>
      <div class="pf-sec"><h3>Collection</h3><small>Tap an item to equip it</small></div>
      <div class="locker" id="coll">${collectionHTML(L)}</div>
      <div class="pf-sec"><h3>Badges</h3><small>${earned} of ${BADGES.length} · +${BADGE_XP} XP each</small></div>
      <div class="badges">${BADGES.map(x => {
        const at = p.badges[x.id];
        return `<div class="badge${at ? "" : " locked"}"><span class="medal" aria-hidden="true">${at ? x.g : "?"}</span><div><b>${x.name}</b><small>${at ? "Earned " + date(at) : x.hint}</small></div></div>`;
      }).join("")}</div>
      <p class="pf-save${saveStatus === "cloud" ? " cloud" : ""}" id="pfSave"><i></i>${saveText()}</p>
    </section>`;
    wireCards(v);
    wireCollection(v);
    $("pfShare").onclick = () => SH.profile();
    v.querySelectorAll(".node").forEach(n => n.onclick = () => {
      const i = RW.ROAD[+n.dataset.lv];
      if (owned(i)) { collFilter = i.kind; equip(i.kind, i.id); }
      else toast(i.name, RW.KINDS[i.kind].name + " · unlocks at Level " + i.lv + " (" + (xpFor(i.lv) - p.xp).toLocaleString("en-US") + " XP to go)", "info");
    });
    const road = $("road");
    if (keepScroll !== null) road.scrollLeft = keepScroll;
    else { const cur = road.querySelector(".cur") || road.querySelector(".node:last-child"); if (cur) road.scrollLeft = cur.offsetLeft - road.clientWidth / 2 + cur.offsetWidth / 2; }
    if (playerName) { $("pfName").textContent = playerName; $("pfAvatar").textContent = playerName.trim().charAt(0).toUpperCase() || L; }
  }
  function wireCollection(v) {
    v.querySelectorAll(".ct").forEach(b => b.onclick = () => { collFilter = b.dataset.f; const c = $("coll"); c.innerHTML = collectionHTML(level()); wireCollection(v); });
    v.querySelectorAll(".it[data-kind]").forEach(b => b.onclick = () => equip(b.dataset.kind, b.dataset.id));
  }
  const saveText = () => saveStatus === "cloud" ? "Progress saved to your Claude account" : saveStatus === "connecting" ? "Connecting to your account…" : "Progress saved on this device";
  function setStatus(s) {
    saveStatus = s;
    const el = $("pfSave");
    if (el) { el.className = "pf-save" + (s === "cloud" ? " cloud" : ""); el.innerHTML = "<i></i>"; el.append(saveText()); }
  }

  /* ---------- boot ---------- */
  function init() {
    render();
    $("lvlPill").onclick = () => showTab("profile");
    // the ticker keeps countdowns and the badge dot honest; it never writes
    setInterval(() => {
      render();
      const view = currentView();
      if (view === "lobby") renderLobbyCard();
      if (view === "profile") { const h = $("pfBonus"); if (h) { h.innerHTML = bonusCardsHTML(); wireCards(h); } }
      if (view === "table" && needsRefill()) controls();
    }, 30000);
    (async () => {
      try {
        const u = window.claude && typeof window.claude.use === "function" ? await window.claude.use("user") : null;
        if (!u) return;
        const me = await u.me();
        if (me && me.name) { playerName = me.name; if (currentView() === "profile") renderProfile(); }
      } catch (e) {}
    })();
  }

  return {
    normalize, init, round, render, renderProfile, renderLobbyCard, refill, refillLabel, refillWait, claim, setStatus,
    level, stars, tierOf, award, grantXP, toast, effect, titleName, playerName: () => playerName, equipped, dayKey, yesterdayKey,
    XP_PER_LEVEL, costOf, xpFor
  };
})();
