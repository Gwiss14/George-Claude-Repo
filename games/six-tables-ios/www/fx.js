/* ================= JUICE LAYER =================
   Win celebrations, coin showers, streaks, level-up bursts, page transitions and tactile
   buttons for every table. Like sfx.js it listens to the page instead of the game code:
   a message turning win/bj is a win, its size comes from the bankroll change against
   what was staked since the last result, a level toast is a level-up, and a tab panel
   losing [hidden] is a page change. Heavy effects are skipped under reduced motion. */
const FX = (() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bankNow = () => (typeof D !== "undefined" && D ? D.bank : 0);
  const fmtAmt = n => "$" + Math.round(n).toLocaleString("en-US");

  /* ---------- sounds (share the speaker button with sfx.js) ---------- */
  const SND = { bigwin: .55, levelup: .5, tap: .35, whoosh: .3, streak: .45, coin: .32, lose: .38 };
  const snd = {}, lastSnd = {};
  let unlocked = false;
  for (const k in SND) { const a = new Audio("assets/" + k + ".mp3"); a.preload = "auto"; snd[k] = a; }
  const soundOn = () => { const b = document.getElementById("sndBtn"); return !b || b.getAttribute("aria-pressed") === "true"; };
  function play(k, gap = 60, vol) {
    if (!unlocked || !soundOn() || !snd[k]) return;
    const now = performance.now(); if (now - (lastSnd[k] || 0) < gap) return; lastSnd[k] = now;
    try { const a = snd[k].cloneNode(); a.volume = vol ?? SND[k]; a.play().catch(() => {}); } catch (e) {}
  }
  const buzz = p => { if (window.haptic) haptic(p); };

  /* ---------- particle canvas: coins, sparks, confetti ---------- */
  let cv, cx, parts = [], raf = 0, W = 0, H = 0, DPR = 1;
  function canvas() {
    if (cv) return;
    cv = document.createElement("canvas"); cv.className = "fx-canvas"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv); cx = cv.getContext("2d"); size(); addEventListener("resize", size);
  }
  function size() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; }
  function loop(t) {
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
    parts = parts.filter(p => p.life > 0);
    for (const p of parts) {
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; p.life--; p.spin += p.vs;
      const a = Math.min(1, p.life / 24);
      cx.globalAlpha = a;
      if (p.kind === "coin") {
        const sx = Math.abs(Math.cos(p.spin)) * p.r + .6;
        const g = cx.createLinearGradient(p.x - sx, p.y - p.r, p.x + sx, p.y + p.r);
        g.addColorStop(0, "#fff3c4"); g.addColorStop(.45, "#e7bf57"); g.addColorStop(1, "#9a6b14");
        cx.fillStyle = g; cx.beginPath(); cx.ellipse(p.x, p.y, sx, p.r, 0, 0, 7); cx.fill();
        cx.strokeStyle = "rgba(90,58,8,.7)"; cx.lineWidth = 1; cx.stroke();
        if (sx > p.r * .5) { cx.fillStyle = "rgba(255,250,225,.75)"; cx.beginPath(); cx.ellipse(p.x - sx * .3, p.y - p.r * .35, sx * .25, p.r * .2, 0, 0, 7); cx.fill(); }
      } else if (p.kind === "spark") {
        cx.fillStyle = p.c; cx.beginPath();
        const r = p.r * (.6 + .4 * Math.sin(p.spin * 3));
        cx.moveTo(p.x, p.y - r * 2); cx.lineTo(p.x + r * .5, p.y); cx.lineTo(p.x, p.y + r * 2); cx.lineTo(p.x - r * .5, p.y); cx.closePath();
        cx.moveTo(p.x - r * 2, p.y); cx.lineTo(p.x, p.y + r * .5); cx.lineTo(p.x + r * 2, p.y); cx.lineTo(p.x, p.y - r * .5); cx.closePath(); cx.fill();
      } else {
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.spin); cx.scale(1, Math.cos(p.spin * 1.7));
        cx.fillStyle = p.c; cx.fillRect(-p.r, -p.r * .55, p.r * 2, p.r * 1.1); cx.restore();
      }
    }
    cx.globalAlpha = 1;
    raf = parts.length ? requestAnimationFrame(loop) : 0;
    if (!raf) cx.clearRect(0, 0, W, H);
  }
  function emit(list) { if (RM) return; canvas(); parts.push(...list); if (parts.length > 420) parts.splice(0, parts.length - 420); if (!raf) raf = requestAnimationFrame(loop); }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const GOLDS = ["#f3dfa8", "#d6b46c", "#fff7dc", "#ffd36b"];
  function sparks(x, y, n = 18, spread = 7) {
    if (!x && !y) return;   // hidden source element
    emit(Array.from({ length: n }, () => { const ang = rnd(0, 6.283), sp = rnd(1.5, spread);
      return { kind: "spark", x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: .04, drag: .93, r: rnd(1.5, 3.4), c: GOLDS[n % 4 === 0 ? 2 : Math.floor(Math.random() * 4)], life: rnd(32, 60) | 0, spin: rnd(0, 6), vs: .2 }; }));
  }
  function coinFountain(n, x = W / 2, y = H + 20, power = 1) {
    emit(Array.from({ length: n }, (_, i) => ({ kind: "coin", x: x + rnd(-W * .25, W * .25), y, vx: rnd(-4, 4) * power, vy: -rnd(11, 19) * power, g: .38, drag: .995,
      r: rnd(7, 13), life: rnd(90, 150) | 0, spin: rnd(0, 6), vs: rnd(.08, .25) })));
  }
  function coinRain(n) {
    emit(Array.from({ length: n }, () => ({ kind: "coin", x: rnd(0, W), y: rnd(-H * .6, -20), vx: rnd(-.6, .6), vy: rnd(2, 5), g: .16, drag: .99,
      r: rnd(7, 14), life: rnd(120, 190) | 0, spin: rnd(0, 6), vs: rnd(.08, .22) })));
  }
  function confetti(n, colors) {
    const cs = colors || ["#d6b46c", "#f3efe7", "#6fd69a", "#e2525c", "#7fb7ff", "#ffd36b"];
    emit(Array.from({ length: n }, () => ({ kind: "conf", x: W / 2 + rnd(-60, 60), y: H * .42, vx: rnd(-12, 12), vy: rnd(-16, -5), g: .3, drag: .965,
      r: rnd(4, 7), c: cs[Math.floor(Math.random() * cs.length)], life: rnd(100, 160) | 0, spin: rnd(0, 6), vs: rnd(-.3, .3) })));
  }

  /* ---------- DOM effects ---------- */
  const centerOf = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const bankEl = () => document.querySelector("header .bank");
  function floatAmount(from, amt, tier) {
    const f = document.createElement("div"); f.className = "fx-float t-" + tier; f.textContent = "+" + fmtAmt(amt);
    f.style.left = from.x + "px"; f.style.top = from.y + "px"; document.body.appendChild(f);
    setTimeout(() => f.remove(), 1500);
  }
  // coins arc from the result line into the bankroll pill, each landing pings the pill
  function coinsToBank(from, n) {
    const b = bankEl(); if (!b || RM) return;
    const to = centerOf(b);
    for (let i = 0; i < n; i++) {
      const c = document.createElement("i"); c.className = "fx-coin";
      const mx = (from.x + to.x) / 2 + rnd(-140, 140), my = Math.min(from.y, to.y) - rnd(60, 180);
      c.style.left = from.x + "px"; c.style.top = from.y + "px";
      document.body.appendChild(c);
      const dur = 620 + i * 18;
      const a = c.animate([
        { transform: "translate(-50%,-50%) scale(.4)", opacity: 0 },
        { transform: `translate(calc(${mx - from.x}px - 50%), calc(${my - from.y}px - 50%)) scale(1.15)`, opacity: 1, offset: .45 },
        { transform: `translate(calc(${to.x - from.x}px - 50%), calc(${to.y - from.y}px - 50%)) scale(.55)`, opacity: .9 }
      ], { duration: dur, delay: i * 45, easing: "cubic-bezier(.35,.0,.25,1)", fill: "both" });
      a.onfinish = () => { c.remove(); play("coin", 45); b.classList.remove("fx-hit"); void b.offsetWidth; b.classList.add("fx-hit"); if (i === n - 1) sparks(to.x, to.y, 14, 5); };
    }
  }
  function shake(power = 1) {
    if (RM) return;
    const w = document.querySelector(".wrap"); if (!w) return;
    w.animate([0, 1, 2, 3, 4, 5, 6].map(i => ({ transform: i === 6 ? "none" : `translate(${rnd(-6, 6) * power}px, ${rnd(-4, 4) * power}px)` })), { duration: 380, easing: "ease-out" });
  }
  function flash(color) {
    const f = document.createElement("div"); f.className = "fx-flash"; if (color) f.style.setProperty("--c", color);
    document.body.appendChild(f); setTimeout(() => f.remove(), 700);
  }

  /* ---------- big moments: full-screen win and level-up stages ---------- */
  let stage = null;
  function openStage(cls, html, ms, onTick) {
    closeStage();
    const s = document.createElement("div"); s.className = "fx-stage " + cls; s.setAttribute("role", "status");
    s.innerHTML = `<div class="fx-rays"></div><div class="fx-ring"></div><div class="fx-core">${html}<small class="fx-skip">Tap to continue</small></div>`;
    document.body.appendChild(s); stage = s;
    const done = () => { if (stage !== s) return; s.classList.add("out"); stage = null; setTimeout(() => s.remove(), 420); };
    s.addEventListener("pointerdown", done);
    if (onTick) onTick(s);
    setTimeout(done, ms);
  }
  function closeStage() { if (stage) { stage.remove(); stage = null; } }
  function countUp(el, to, dur) {
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = fmtAmt(to * e); if (k < 1 && el.isConnected) requestAnimationFrame(step); else el.textContent = fmtAmt(to); };
    requestAnimationFrame(step);
  }
  function bigWin(amt, tier, label) {
    const title = label || (tier === "mega" ? "MEGA WIN" : "BIG WIN");
    play("bigwin", 400); buzz(tier === "mega" ? [30, 40, 30, 40, 60] : [25, 30, 40]);
    flash(); shake(tier === "mega" ? 1.4 : .8);
    if (RM) return;
    openStage("t-" + tier, `<b class="fx-title">${title.split("").map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : ch}</span>`).join("")}</b><span class="fx-amt">$0</span>`,
      tier === "mega" ? 3800 : 2700, s => countUp(s.querySelector(".fx-amt"), amt, tier === "mega" ? 2200 : 1400));
    coinFountain(tier === "mega" ? 70 : 38);
    if (tier === "mega") { setTimeout(() => coinRain(60), 500); setTimeout(() => coinFountain(40), 1300); confetti(80); }
  }
  function levelUp(title, color, sub) {
    play("levelup", 400); buzz([20, 40, 20]);
    if (RM) return;
    const m = /(\d+)/.exec(title);
    openStage("t-level", `<small class="fx-kicker">${m ? "LEVEL UP" : "UNLOCKED"}</small><b class="fx-lvl">${m ? m[1] : "★"}</b><span class="fx-sub"></span>`, 2600,
      s => { if (color) s.style.setProperty("--tier", color); s.querySelector(".fx-sub").textContent = m ? sub || "" : title; });
    confetti(90, color ? [color, "#fff7dc", "#d6b46c", "#f3efe7"] : null);
    sparks(W / 2, H / 2, 40, 10);
  }

  /* ---------- streak chip in the header ---------- */
  let streak = 0;
  function streakChip() {
    let c = document.getElementById("fxStreak");
    if (!c) {
      const bank = bankEl(); if (!bank) return null;
      c = document.createElement("div"); c.id = "fxStreak"; c.className = "fx-streak"; c.hidden = true;
      c.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 4.8 5.6 4.8 10.4A4.8 4.8 0 0 1 12 17.2a4.8 4.8 0 0 1-4.8-4.8c0-2 1-3.3 2-4.4.2 1.6 1 2.6 2 2.9C11 8 11.2 4.6 12 2z" fill="url(#fxFlame)"/><defs><linearGradient id="fxFlame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset=".55" stop-color="#ff9a2e"/><stop offset="1" stop-color="#e2392b"/></linearGradient></defs></svg><b></b><span>streak</span>`;
      bank.prepend(c);
    }
    return c;
  }
  function setStreak(n) {
    const prev = streak; streak = n;
    const c = streakChip(); if (!c) return;
    if (n < 2) { if (!c.hidden) { c.classList.add("out"); setTimeout(() => { c.hidden = true; c.classList.remove("out"); }, 380); } return; }
    c.hidden = false; c.querySelector("b").textContent = "×" + n;
    c.dataset.heat = n >= 7 ? 3 : n >= 5 ? 2 : 1;
    c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
    if (n > prev && (n === 3 || n === 5 || n === 7 || n % 10 === 0)) {
      play("streak", 300); const p = centerOf(c); sparks(p.x, p.y, 22, 6);
      if (typeof PG !== "undefined") PG.toast(n + " wins in a row", n >= 7 ? "You're on fire. The table is yours." : n >= 5 ? "Heating up. Keep the run alive." : "Hot streak started", "win");
    }
  }

  /* ---------- results: read size from the bankroll change ---------- */
  let base = 0, staked = 0, lastBank = null;
  setInterval(() => {   // stakes leave the bankroll before a result arrives
    const b = bankNow(); if (lastBank !== null && b < lastBank) staked += lastBank - b; lastBank = b;
  }, 120);
  function onResult(msg, tone) {
    setTimeout(() => {
      const now = bankNow(); lastBank = now;
      const gross = Math.max(0, now - base), stake = staked;
      staked = 0; base = now;
      if (tone === "lose") {
        // a missed slot spin is routine (and auto-spin repeats it), so only table losses get the sting
        if (stake > 0 && msg.id !== "slMsg") play("lose", 900);
        if (stake > 0) { setStreak(0); msg.classList.add("fx-lose"); setTimeout(() => msg.classList.remove("fx-lose"), 700); document.body.classList.remove("fx-sting"); void document.body.offsetWidth; document.body.classList.add("fx-sting"); }
        return;
      }
      if (tone === "push") return;
      setStreak(streak + 1);
      const from = centerOf(msg.querySelector(".txt") || msg);
      const mult = stake > 0 ? gross / stake : 0;
      const won = stake > 0 && gross > stake ? gross - stake : gross;   // match the "You win +$X" line
      const tier = (mult >= 10 || (tone === "bj" && msg.id === "slMsg")) ? "mega" : (mult >= 2.5 || tone === "bj") ? "big" : "win";
      if (won > 0) floatAmount(from, won, tier);
      sparks(from.x, from.y, tier === "win" ? 20 : 34, tier === "win" ? 6 : 9);
      buzz(15);
      if (gross > 0) coinsToBank(from, tier === "win" ? 7 : 12);
      if (tier !== "win" && gross > 0) setTimeout(() => bigWin(won, tier, tone === "bj" && msg.id === "msg" ? "BLACKJACK" : tone === "bj" && msg.id === "slMsg" ? "JACKPOT" : null), 260);
    }, 70);
  }

  // slots report a miss without a tone; every other untoned line is mid-round
  function untoned(msg) { if (/^no win/i.test(msg.textContent.trim())) onResult(msg, "lose"); else base = bankNow(); }

  /* ---------- page transitions ---------- */
  const order = () => [...document.querySelectorAll(".tab")].map(t => t.dataset.view);
  let lastIdx = -1, lastPanel = null;
  function onView(panel) {
    if (panel === lastPanel) return;   // re-renders re-show the open panel; only a real page change animates
    lastPanel = panel;
    const view = Object.keys(typeof VIEWS !== "undefined" ? VIEWS : {}).find(k => VIEWS[k] === panel.id);
    const idx = order().indexOf(view);
    const dir = lastIdx < 0 ? 0 : idx > lastIdx ? 1 : -1; lastIdx = idx;
    panel.style.setProperty("--dir", dir);
    panel.classList.remove("fx-in"); void panel.offsetWidth; panel.classList.add("fx-in");
    if (dir) play("whoosh", 150);
    if (view === "lobby") panel.querySelectorAll(".game").forEach((g, i) => { g.style.setProperty("--d", i * 60 + "ms"); g.classList.remove("fx-rise"); void g.offsetWidth; g.classList.add("fx-rise"); });
  }

  /* ---------- tactile buttons and tilting lobby cards ---------- */
  function wireInput() {
    document.addEventListener("pointerdown", e => {
      unlocked = true;
      const b = e.target.closest("button, .cell, [role=button]"); if (!b || b.disabled) return;
      b.classList.remove("fx-press"); void b.offsetWidth; b.classList.add("fx-press");
      if (b.matches(".act, .tab, .game, .preset, .toast-share, .lvl, .ios-tab, .ios-row, .ios-back, .ios-fold")) { play("tap", 50); buzz(6); }
    }, { passive: true });
    document.addEventListener("animationend", e => { if (e.animationName === "fxPress") e.target.classList.remove("fx-press"); });
    if (RM || !matchMedia("(hover: hover)").matches) return;
    document.addEventListener("pointermove", e => {
      const g = e.target.closest && e.target.closest(".game"); if (!g) return;
      const r = g.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      g.style.setProperty("--rx", ((.5 - y) * 9).toFixed(2) + "deg"); g.style.setProperty("--ry", ((x - .5) * 11).toFixed(2) + "deg");
      g.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); g.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    }, { passive: true });
    document.addEventListener("pointerout", e => { const g = e.target.closest && e.target.closest(".game"); if (g && !g.contains(e.relatedTarget)) { g.style.setProperty("--rx", "0deg"); g.style.setProperty("--ry", "0deg"); } });
  }

  /* ---------- animated lobby backdrop ---------- */
  function heroVideo() {
    const hero = document.querySelector(".lobby-hero"); if (!hero || RM || hero.querySelector("video")) return;
    const v = document.createElement("video");
    v.className = "fx-hero-video"; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.preload = "auto";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
    v.addEventListener("playing", () => hero.classList.add("has-video"), { once: true });
    v.addEventListener("error", () => v.remove());
    v.src = "assets/hero-loop.mp4";
    hero.prepend(v);
    const p = v.play(); if (p && p.catch) p.catch(() => {});
  }

  /* ---------- watch the page ---------- */
  function watch() {
    const isMsg = el => el.classList && el.classList.contains("message");
    const toneOfEl = el => ["bj", "win", "lose", "push"].find(t => el.classList.contains(t));
    const mo = new MutationObserver(list => {
      for (const m of list) {
        const t = m.target;
        if (m.type === "attributes" && m.attributeName === "class") {
          const was = m.oldValue || "";
          if (isMsg(t)) {
            const tone = toneOfEl(t);
            if (tone && !new RegExp("\\b" + tone + "\\b").test(was)) onResult(t, tone);
            else if (!tone) untoned(t);
          } else if (t.classList.contains("card") && /\bdown\b/.test(was) && !t.classList.contains("down")) {
            t.classList.remove("fx-glint"); void t.offsetWidth; t.classList.add("fx-glint");
          } else if (t.classList.contains("seat-p") && t.classList.contains("bottom") && t.classList.contains("winner") && !/\bwinner\b/.test(was)) {
            const p = centerOf(t); sparks(p.x, p.y, 36, 9); play("coin", 45); setStreak(streak + 1); buzz(15);
          }
        } else if (m.type === "attributes" && m.attributeName === "hidden") {
          if (t.hasAttribute("data-panel") && !t.hidden) onView(t);
        } else if (m.type === "childList") {
          // a message re-rendered without a tone change still counts as a new result line
          if (isMsg(t) && m.addedNodes.length && !toneOfEl(t)) untoned(t);
          for (const n of m.addedNodes) {
            if (n.nodeType === 1 && n.classList.contains("toast") && (n.classList.contains("t-level") || n.classList.contains("t-tier"))) {
              const title = (n.querySelector("b") || {}).textContent || "";
              levelUp(title, n.style.getPropertyValue("--tier"), (n.querySelector("small") || {}).textContent);
            }
          }
        }
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ["class", "hidden"] });
  }

  function init() {
    base = lastBank = bankNow();
    wireInput(); watch(); heroVideo(); streakChip();
    const open = document.querySelector("main[data-panel]:not([hidden])"); if (open) onView(open);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  return { sparks, coinFountain, coinRain, confetti, bigWin, levelUp, shake };
})();
