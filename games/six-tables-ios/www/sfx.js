/* ================= TABLE SOUNDS =================
   Card deals, flips, chip drops and win chimes for every table. It listens to the page
   instead of the game code: a new card is a deal, a card losing .down is a flip, a new
   bet chip or a chip click is a chip, and a message turning win/bj is a win.
   Sounds start only after the viewer's first tap, and the speaker button mutes them. */
const SFX = (() => {
  const VOL = { deal: .5, flip: .55, chip: .6, win: .45 };
  const GAP = { deal: 70, flip: 90, chip: 60, win: 700 };
  const base = {}, last = {};
  let on = true, unlocked = false;
  try { on = localStorage.getItem("t6-sound") !== "off"; } catch (e) {}
  for (const k in VOL) { const a = new Audio("assets/" + k + ".mp3"); a.preload = "auto"; base[k] = a; }

  function play(k) {
    if (!on || !unlocked || !base[k]) return;
    const now = performance.now();
    if (now - (last[k] || 0) < GAP[k]) return;
    last[k] = now;
    try { const a = base[k].cloneNode(); a.volume = VOL[k]; a.play().catch(() => {}); } catch (e) {}
  }

  function setOn(v) {
    on = v;
    try { localStorage.setItem("t6-sound", v ? "on" : "off"); } catch (e) {}
    const b = document.getElementById("sndBtn");
    if (b) { b.setAttribute("aria-pressed", String(v)); b.setAttribute("aria-label", v ? "Mute table sounds" : "Turn table sounds on"); b.title = v ? "Sound on" : "Sound off"; }
  }

  function button() {
    const brand = document.querySelector("header .brand");
    if (!brand || document.getElementById("sndBtn")) return;
    const b = document.createElement("button");
    b.type = "button"; b.id = "sndBtn"; b.className = "snd";
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="w" d="M16 8.5c1.2 1 1.8 2.2 1.8 3.5s-.6 2.5-1.8 3.5M18.6 6c2 1.6 3 3.6 3 6s-1 4.4-3 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path class="x" d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    b.onclick = () => { setOn(!on); unlocked = true; if (on) play("chip"); };
    brand.appendChild(b);
    setOn(on);
  }

  const isWinMsg = el => el.classList && el.classList.contains("message") && (el.classList.contains("win") || el.classList.contains("bj"));

  function watch() {
    const mo = new MutationObserver(list => {
      for (const m of list) {
        if (m.type === "childList") {
          for (const n of m.addedNodes) {
            if (n.nodeType !== 1) continue;
            const cl = n.classList;
            // static re-renders set animation:none; only freshly dealt cards make a sound
            if (cl.contains("card") && n.style.animation !== "none") play("deal");
            else if (cl.contains("bchip")) play("chip");
          }
        } else if (m.type === "attributes" && m.attributeName === "class") {
          const t = m.target, was = m.oldValue || "";
          if (t.classList.contains("card") && /\bdown\b/.test(was) && !t.classList.contains("down")) play("flip");
          else if (isWinMsg(t) && !/\b(win|bj)\b/.test(was)) play("win");
          else if (t.classList.contains("seat-p") && t.classList.contains("bottom") && t.classList.contains("winner") && !/\bwinner\b/.test(was)) play("win");
          else if (t.classList.contains("sl-window") && t.classList.contains("win") && !/\bwin\b/.test(was)) play("win");
        }
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    // a tap anywhere unlocks audio; tapping a chip in a tray or picker clicks
    document.addEventListener("click", e => {
      unlocked = true;
      const t = e.target.closest && e.target.closest(".tray .chip, .picker .chip, .pk-chip, .pk-q");
      if (t && !t.disabled) play("chip");
    }, true);
    document.addEventListener("keydown", () => { unlocked = true; }, true);
    document.addEventListener("touchstart", () => { unlocked = true; }, { capture: true, passive: true });
  }

  function init() { button(); watch(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  return { play, setOn, on: () => on };
})();
