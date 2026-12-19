/* ================= BRAG CARDS =================
   Draws a 1080x1350 share card on a canvas and offers it three ways:
   save the image (downloads permission), the device share sheet when the browser
   allows it, and copy-ready text with the link. Uses PG, RW, D, fmt at call time. */
const SH = (() => {
  const LINK = "https://claude.ai/artifact/RuXDeaqzyzuAxDZQck1XQ7";
  const W = 1080, H = 1350;
  let downloads, dlTried = false, modal = null, current = null;

  async function getDownloads() {
    if (dlTried) return downloads;
    dlTried = true;
    try { downloads = window.claude && typeof window.claude.use === "function" ? await window.claude.use("downloads") : null; } catch (e) { downloads = null; }
    return downloads;
  }
  const hexes = s => (String(s).match(/#[0-9a-f]{6}/gi) || []);

  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function fitText(ctx, text, max, size, weight = 800) {
    let s = size; ctx.font = `${weight} ${s}px Manrope, Helvetica, Arial, sans-serif`;
    while (ctx.measureText(text).width > max && s > 20) { s -= 4; ctx.font = `${weight} ${s}px Manrope, Helvetica, Arial, sans-serif`; }
    return s;
  }

  // spec: { kicker, headline, sub, grid?: ["win"|"loss"|"push"|"bust"|"none"], accent? }
  async function draw(spec) {
    try { await Promise.all([document.fonts.load("800 120px Manrope"), document.fonts.load("600 40px Manrope")]); } catch (e) {}
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    const felt = PG.equipped("felt").v, accent = spec.accent || "#d6b46c";
    // table felt background with a soft spotlight and vignette
    let g = ctx.createRadialGradient(W / 2, H * .34, 40, W / 2, H * .4, H * .85);
    g.addColorStop(0, felt[0]); g.addColorStop(.45, felt[1]); g.addColorStop(1, felt[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .8);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // diamond weave
    ctx.strokeStyle = "rgba(214,190,140,.07)"; ctx.lineWidth = 2;
    for (let x = -H; x < W + H; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + H, 0); ctx.lineTo(x, H); ctx.stroke(); }
    // gold inner border
    ctx.strokeStyle = "rgba(214,180,108,.55)"; ctx.lineWidth = 4; roundRect(ctx, 40, 40, W - 80, H - 80, 40); ctx.stroke();

    // brand
    const cx = W / 2;
    ctx.save(); ctx.translate(cx - 205, 132);
    for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 30, k * Math.PI / 4, (k + 1) * Math.PI / 4); ctx.fillStyle = k % 2 ? "#f3efe7" : "#d6b46c"; ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fillStyle = "#121518"; ctx.fill(); ctx.restore();
    ctx.fillStyle = "#f3efe7"; ctx.font = "800 54px Manrope, Helvetica, Arial, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText("6 Tables", cx - 160, 134);

    // kicker, headline, sub
    ctx.textAlign = "center";
    ctx.fillStyle = accent; ctx.font = "800 40px Manrope, Helvetica, Arial, sans-serif";
    ctx.fillText(spec.kicker.toUpperCase().split("").join(String.fromCharCode(8202)), cx, 330);
    const hs = fitText(ctx, spec.headline, W - 180, 170);
    g = ctx.createLinearGradient(0, 420 - hs / 2, 0, 420 + hs / 2); g.addColorStop(0, "#fff6d8"); g.addColorStop(1, "#d6b46c");
    ctx.fillStyle = g; ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillText(spec.headline, cx, 450);
    ctx.shadowColor = "transparent";
    if (spec.sub) { fitText(ctx, spec.sub, W - 200, 48, 600); ctx.fillStyle = "rgba(243,239,231,.85)"; ctx.fillText(spec.sub, cx, 580); }

    // Daily 10 grid
    if (spec.grid) {
      const col = { win: "#3fbf6f", loss: "#d8394a", push: "#e7c24a", bust: "#16181b", none: "rgba(255,255,255,.12)" };
      const sz = 72, gap = 14, tot = spec.grid.length * sz + (spec.grid.length - 1) * gap;
      spec.grid.forEach((r, k) => {
        const x = cx - tot / 2 + k * (sz + gap), y = 650;
        roundRect(ctx, x, y, sz, sz, 14); ctx.fillStyle = col[r] || col.none; ctx.fill();
        if (r === "bust") { ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 3; ctx.stroke(); }
      });
    } else if (spec.item) {
      // the unlocked item, drawn as a big swatch
      drawItem(ctx, spec.item, cx, 760);
    }

    // player block
    const L = PG.level(), t = PG.tierOf(L), stars = PG.stars();
    const name = PG.playerName() || "A 6 Tables player";
    const py = 1010;
    const fr = hexes(PG.equipped("frame").v);
    ctx.save(); ctx.translate(cx, py);
    if (fr.length && ctx.createConicGradient) {
      const cg = ctx.createConicGradient(0, 0, 0); fr.forEach((c, k) => cg.addColorStop(k / Math.max(1, fr.length - 1), c));
      ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2); ctx.fillStyle = cg; ctx.fill();
    } else { ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2); ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fill(); }
    const ag = ctx.createRadialGradient(-26, -28, 4, 0, 0, 84); ag.addColorStop(0, "#ffffff"); ag.addColorStop(.5, t.color); ag.addColorStop(1, "#1a1c1f");
    ctx.beginPath(); ctx.arc(0, 0, 82, 0, Math.PI * 2); ctx.fillStyle = ag; ctx.fill();
    ctx.fillStyle = "#121518"; ctx.font = "800 70px Manrope, Helvetica, Arial, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(String(L), 0, 4); ctx.restore();
    fitText(ctx, name, W - 200, 52); ctx.fillStyle = "#f3efe7"; ctx.fillText(name, cx, py + 140);
    ctx.font = "600 36px Manrope, Helvetica, Arial, sans-serif"; ctx.fillStyle = t.color;
    ctx.fillText(`${PG.titleName()} · Level ${L} ${t.name}${stars ? " · ★" + stars : ""}`, cx, py + 196);

    // footer
    ctx.fillStyle = "rgba(243,239,231,.6)"; ctx.font = "600 30px Manrope, Helvetica, Arial, sans-serif";
    ctx.fillText("Play free in Claude · claude.ai/artifact/RuXDeaqzyzuAxDZQck1XQ7", cx, H - 92);
    return cv;
  }
  function drawItem(ctx, item, cx, cy) {
    ctx.save(); ctx.translate(cx, cy);
    const cols = item.kind === "felt" ? item.v : item.kind === "effect" ? item.v.colors : hexes(typeof item.v === "string" ? item.v : JSON.stringify(item.v || {}));
    const c0 = cols[0] || "#d6b46c", c1 = cols[1] || "#b8913f";
    if (item.kind === "back") {
      roundRect(ctx, -70, -100, 140, 200, 16); ctx.fillStyle = "#fbfaf6"; ctx.fill();
      roundRect(ctx, -58, -88, 116, 176, 10); ctx.fillStyle = c0; ctx.fill(); ctx.clip();
      ctx.strokeStyle = c1; ctx.lineWidth = 8; for (let k = -300; k < 300; k += 22) { ctx.beginPath(); ctx.moveTo(k, -110); ctx.lineTo(k + 220, 110); ctx.stroke(); }
    } else if (item.kind === "title") {
      ctx.font = "800 64px Manrope, Helvetica, Arial, sans-serif"; const w = ctx.measureText(item.name).width + 80;
      roundRect(ctx, -w / 2, -54, w, 108, 54); ctx.fillStyle = "rgba(214,180,108,.2)"; ctx.fill(); ctx.strokeStyle = "#d6b46c"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#f3dfa8"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(item.name, 0, 2);
    } else if (item.kind === "effect") {
      cols.forEach((c, k) => { for (let n = 0; n < 6; n++) { const a = (k * 6 + n) * 0.7, r = 40 + ((k * 6 + n) * 23) % 110; ctx.fillStyle = c; ctx.save(); ctx.rotate(a); ctx.fillRect(r, -8, 16, 24); ctx.restore(); } });
    } else {
      const g = ctx.createRadialGradient(-30, -30, 6, 0, 0, 110); g.addColorStop(0, c0); g.addColorStop(1, item.kind === "felt" ? cols[2] : c1);
      ctx.beginPath(); ctx.arc(0, 0, 105, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- modal ---------- */
  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement("div");
    modal.className = "share-modal"; modal.hidden = true;
    modal.innerHTML = `<div class="share-box" role="dialog" aria-modal="true" aria-labelledby="shTitle">
      <div class="share-head"><b id="shTitle">Share</b><button type="button" class="ghost" data-sh="close" aria-label="Close">Close</button></div>
      <div class="share-img"><img alt="Share card preview" id="shImg"></div>
      <textarea id="shText" readonly rows="4" aria-label="Share text"></textarea>
      <div class="share-actions">
        <button type="button" class="act primary" data-sh="save">Save Image</button>
        <button type="button" class="act" data-sh="native" hidden>Share…</button>
        <button type="button" class="act" data-sh="copy">Copy Text</button>
      </div>
      <p class="share-note" id="shNote" aria-live="polite"></p>
    </div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", e => { if (e.target === modal) close(); });
    modal.querySelector("[data-sh=close]").onclick = close;
    modal.querySelector("[data-sh=copy]").onclick = copyText;
    modal.querySelector("[data-sh=save]").onclick = saveImage;
    modal.querySelector("[data-sh=native]").onclick = nativeShare;
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) close(); });
    return modal;
  }
  function close() { if (modal) modal.hidden = true; current = null; }
  const note = t => { const n = document.getElementById("shNote"); if (n) n.textContent = t; };

  async function open(spec, text, filename) {
    const m = ensureModal();
    m.hidden = false; note("Drawing your card…");
    document.getElementById("shTitle").textContent = spec.title || "Share";
    document.getElementById("shText").value = text;
    const cv = await draw(spec);
    const blob = await new Promise(r => cv.toBlob(r, "image/png"));
    current = { blob, text, filename };
    document.getElementById("shImg").src = cv.toDataURL("image/png");
    note("");
    const nat = m.querySelector("[data-sh=native]");
    let canFile = false;
    try { canFile = !!(navigator.canShare && navigator.canShare({ files: [new File([blob], filename, { type: "image/png" })] })); } catch (e) {}
    nat.hidden = !canFile;
    const dl = await getDownloads();
    m.querySelector("[data-sh=save]").hidden = !dl;
    if (!dl && !canFile) note("Press and hold the image to save it.");
  }
  async function saveImage() {
    if (!current) return;
    const dl = await getDownloads();
    if (!dl) { note("Press and hold the image to save it."); return; }
    try { await dl.save({ filename: current.filename, data: current.blob }); note("Saved. Post it with the text below."); }
    catch (e) {
      const c = e && e.code;
      if (c === "declined") note("");
      else if (c === "rate_limited") note("A save is already waiting for your answer.");
      else { note("Saving isn't available here. Press and hold the image instead."); }
    }
  }
  async function nativeShare() {
    if (!current) return;
    try { await navigator.share({ files: [new File([current.blob], current.filename, { type: "image/png" })], text: current.text }); }
    catch (e) { /* the viewer closed the sheet */ }
  }
  async function copyText() {
    if (!current) return;
    try { await navigator.clipboard.writeText(current.text); note("Copied. Paste it anywhere."); }
    catch (e) { const ta = document.getElementById("shText"); ta.focus(); ta.select(); note("Text selected. Copy it with your keyboard or the menu."); }
  }

  /* ---------- the moments ---------- */
  const who = () => `Level ${PG.level()} ${PG.tierOf(PG.level()).name}`;
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function win(game, net, detail) {
    open({ title: "Share your win", kicker: "Big win · " + game, headline: "+" + fmt(net), sub: detail },
      `Just won ${fmt(net)} on ${game} at 6 Tables 🎰 (${who()}). Think you can beat it? Play free: ${LINK}`,
      `6-tables-${slug(game)}-win.png`);
  }
  function levelUp(L, item) {
    const kind = item ? RW.KINDS[item.kind].name.toLowerCase() : "";
    open({ title: "Share your level", kicker: item && item.legendary ? "Legendary unlock" : "Level up", headline: "Level " + L, sub: item ? `Unlocked: ${item.name} ${kind}` : "", item, accent: item && item.legendary ? "#f3dfa8" : undefined },
      `Hit Level ${L} at 6 Tables${item ? ` and unlocked the ${item.name} ${kind}` : ""} 🃏 Play free: ${LINK}`,
      `6-tables-level-${L}.png`);
  }
  function daily(r) {
    const em = { win: "🟩", loss: "🟥", push: "🟨", bust: "⬛", none: "⬜" };
    const grid = r.grid.map(x => em[x]).join("");
    open({ title: "Share your Daily 10", kicker: "Daily 10 · #" + r.num, headline: fmt(r.bank), sub: `Started with $1,000 · ${r.wins} of 10 hands won`, grid: r.grid },
      `6 Tables Daily 10 #${r.num}\n${grid}\n$1,000 → ${fmt(r.bank)}\nCan you beat me? ${LINK}`,
      `6-tables-daily-${r.num}.png`);
  }
  function profile() {
    const L = PG.level(), t = PG.tierOf(L);
    open({ title: "Share your profile", kicker: t.name + " VIP", headline: "Level " + L, sub: `${PG.titleName()} · ${D.prog.rounds.toLocaleString("en-US")} rounds played · bankroll ${fmt(D.bank)}` },
      `I'm Level ${L} (${t.name}) at 6 Tables 🎲 Come play: ${LINK}`,
      `6-tables-profile.png`);
  }
  return { win, levelUp, daily, profile, LINK };
})();
