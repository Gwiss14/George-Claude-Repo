/* ================= DAILY 10 =================
   The same 10 blackjack hands for everyone each day: the deck is shuffled from the
   date, so every player draws the same cards in the same order. A separate $1,000
   challenge bankroll; one attempt a day. The run is saved after every action, so a
   reload resumes the hand in play instead of re-dealing it.
   Uses app.js globals at call time: D, $, fmt, save, cardEl, placeCard, wait, spawnConfetti, PG, SH. */
const DY = (() => {
  const START = 1000, HANDS = 10, BETS = [100, 250, 500], XP_FINISH = 100;
  const EPOCH = new Date(2026, 9, 31); // Daily 10 #1 is October 31, 2026
  let busy = false;

  const today = () => PG.dayKey();
  const number = () => Math.round((new Date(today() + "T12:00:00") - new Date(EPOCH.getFullYear(), EPOCH.getMonth(), EPOCH.getDate(), 12)) / 864e5) + 1;
  function rng(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function deckFor(day) {
    const r = rng("wissa-daily-" + day), s = [];
    for (let d = 0; d < 2; d++) for (const [suit, red] of SUITS) for (const rk of RANKS) s.push({ r: rk, suit, red });
    for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
    return s;
  }
  // today's run state, stored in D.prog.daily
  function st() {
    const dl = D.prog.daily;
    if (!dl.run || dl.run.day !== today()) dl.run = { day: today(), bank: START, pos: 0, hands: [], cur: null, done: false };
    return dl.run;
  }
  const available = () => !st().done;
  const deck = () => deckFor(today());
  const draw = run => deck()[run.pos++];

  /* ---------- rules ---------- */
  const total = cards => info(cards).total;
  async function deal(bet) {
    const run = st();
    if (busy || run.done || run.cur || bet > run.bank) return;
    busy = true;
    run.cur = { bet, p: [], d: [], doubled: false };
    run.cur.p.push(draw(run)); run.cur.d.push(draw(run)); run.cur.p.push(draw(run)); run.cur.d.push(draw(run));
    save(); render(true);
    await wait(900);
    busy = false;
    const pBJ = isBJ(run.cur.p), dBJ = isBJ(run.cur.d);
    if (pBJ || dBJ) return finishHand(pBJ && dBJ ? "push" : pBJ ? "bj" : "loss");
    render();
  }
  async function hit() {
    const run = st(), h = run.cur; if (busy || !h) return;
    h.p.push(draw(run)); save(); render(false, "p");
    const t = total(h.p);
    if (t > 21) { busy = true; await wait(450); busy = false; return finishHand("bust"); }
    if (t === 21) return stand();
  }
  async function dbl() {
    const run = st(), h = run.cur; if (busy || !h || h.p.length !== 2 || run.bank < h.bet * 2) return;
    h.doubled = true; h.bet *= 2; h.p.push(draw(run)); save(); render(false, "p");
    if (total(h.p) > 21) { busy = true; await wait(450); busy = false; return finishHand("bust"); }
    return stand();
  }
  async function stand() {
    const run = st(), h = run.cur; if (busy || !h) return;
    busy = true; h.reveal = true; render();
    await wait(450);
    while (total(h.d) < 17) { h.d.push(draw(run)); save(); render(false, "d"); await wait(420); }
    busy = false;
    const p = total(h.p), d = total(h.d);
    finishHand(d > 21 || p > d ? "win" : p < d ? "loss" : "push");
  }
  function finishHand(res) {
    const run = st(), h = run.cur;
    const net = res === "bj" ? h.bet * 1.5 : res === "win" ? h.bet : res === "push" ? 0 : -h.bet;
    run.bank += net;
    run.hands.push({ res: res === "bj" ? "win" : res, bj: res === "bj", net, bet: h.bet, p: total(h.p), d: total(h.d) });
    run.last = { ...h, reveal: true, res };
    run.cur = null;
    if (run.hands.length >= HANDS || run.bank < BETS[0]) finishRun();
    save(); render();
  }
  function finishRun() {
    const run = st(), dl = D.prog.daily;
    run.done = true;
    dl.streak = dl.lastDone === PG.yesterdayKey() ? (dl.streak || 0) + 1 : dl.lastDone === today() ? dl.streak || 1 : 1;
    dl.lastDone = today(); dl.best = Math.max(dl.best || 0, run.bank); dl.played = (dl.played || 0) + 1;
    const wins = run.hands.filter(x => x.res === "win").length;
    PG.toast("Daily 10 complete", `${fmt(run.bank)} · ${wins} of ${HANDS} won · +${XP_FINISH} XP`, "badge", null, { share: () => SH.daily(result()) });
    PG.grantXP(XP_FINISH);
    PG.award("d10_first");
    if (dl.streak >= 7) PG.award("d10_streak7");
    if (wins === HANDS) PG.award("d10_perfect");
    if (run.bank > START) spawnConfetti(run.bank >= START * 2);
  }
  function result() {
    const run = st();
    const grid = run.hands.map(x => x.res);
    while (grid.length < HANDS) grid.push("none");
    return { num: number(), bank: run.bank, grid, wins: run.hands.filter(x => x.res === "win").length };
  }

  /* ---------- view ---------- */
  const msToMidnight = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1) - t; };
  const hm = ms => { const m = Math.ceil(ms / 60000); return Math.floor(m / 60) + "h " + (m % 60) + "m"; };
  function pips(run) {
    const em = { win: "w", loss: "l", push: "p", bust: "b" };
    let h = "";
    for (let k = 0; k < HANDS; k++) {
      const x = run.hands[k];
      h += `<span class="pip ${x ? em[x.res] : k === run.hands.length && !run.done ? "now" : ""}" title="${x ? "Hand " + (k + 1) + ": " + x.res : "Hand " + (k + 1)}"></span>`;
    }
    return h;
  }
  function cardsInto(id, cards, hideSecond, animateFrom) {
    const el = $(id); if (!el) return;
    el.innerHTML = "";
    cards.forEach((c, k) => {
      const down = hideSecond && k === 1;
      const fresh = animateFrom !== null && k >= animateFrom;
      if (fresh) placeCard(id, c, down, "dyShoe");
      else { const e = cardEl(c, down); e.style.animation = "none"; el.appendChild(e); }
    });
  }
  let lastCounts = { p: 0, d: 0 };
  function render(fresh, grew) {
    const v = $("viewDaily"); if (!v || v.hidden) return;
    const run = st(), dl = D.prog.daily, h = run.cur, shown = h || run.last;
    if (!v.querySelector(".dy")) build(v);
    $("dyNum").textContent = "#" + number();
    $("dyBank").textContent = fmt(run.bank);
    $("dyHand").textContent = run.done ? "Done" : Math.min(run.hands.length + 1, HANDS) + " / " + HANDS;
    $("dyStreak").textContent = (dl.lastDone === today() || dl.lastDone === PG.yesterdayKey()) ? (dl.streak || 0) : 0;
    $("dyPips").innerHTML = pips(run);
    // cards
    if (shown) {
      const pc = shown.p.length, dc = shown.d.length;
      const pFrom = fresh ? 0 : grew === "p" ? lastCounts.p : null, dFrom = fresh ? 0 : grew === "d" ? lastCounts.d : null;
      cardsInto("dyPlayer", shown.p, false, pFrom);
      cardsInto("dyDealer", shown.d, !shown.reveal && !!h, dFrom);
      lastCounts = { p: pc, d: dc };
      $("dyPTotal").textContent = total(shown.p);
      $("dyDTotal").textContent = (!shown.reveal && h) ? val(shown.d[0]) === 11 ? "A" : val(shown.d[0]) : total(shown.d);
    } else { $("dyPlayer").innerHTML = ""; $("dyDealer").innerHTML = ""; $("dyPTotal").textContent = "–"; $("dyDTotal").textContent = "–"; lastCounts = { p: 0, d: 0 }; }
    // message
    const m = $("dyMsg"), last = run.last;
    let msg = "", tone = "";
    if (run.done) { msg = `Final bankroll ${fmt(run.bank)}`; tone = run.bank > START ? "win" : run.bank < START ? "lose" : "push"; }
    else if (h) msg = h.doubled ? "Doubled" : "Hit, stand or double?";
    else if (last) { const r = last.res; msg = { bj: "Blackjack! +" + fmt(last.bet * 1.5), win: "You win +" + fmt(last.bet), push: "Push", loss: "Dealer wins −" + fmt(last.bet), bust: "Bust −" + fmt(last.bet) }[r] + " · pick your next bet"; tone = { bj: "bj", win: "win", push: "push", loss: "lose", bust: "lose" }[r]; }
    else msg = "Same 10 hands for everyone today. Pick a bet to deal.";
    m.className = "message " + tone; m.innerHTML = ""; const s = document.createElement("span"); s.className = "txt"; s.textContent = msg; m.appendChild(s);
    // controls
    const betting = !run.done && !h;
    v.querySelectorAll(".dy-bet").forEach(b => { b.hidden = !betting; b.disabled = busy || +b.dataset.v > run.bank; });
    ["dyHit", "dyStand", "dyDouble"].forEach(id => $(id).hidden = !h);
    if (h) { $("dyHit").disabled = $("dyStand").disabled = busy; $("dyDouble").disabled = busy || h.p.length !== 2 || run.bank < h.bet * 2; }
    $("dyDone").hidden = !run.done;
    if (run.done) {
      const r = result();
      $("dyResult").innerHTML = `<b>${fmt(run.bank)}</b><span>${r.wins} of ${HANDS} hands won · best ever ${fmt(dl.best || run.bank)}</span><span>Next Daily 10 in ${hm(msToMidnight())}</span>`;
    }
  }
  function build(v) {
    v.innerHTML = `<section class="dy gview">
      <div class="dy-head">
        <div><p class="eyebrow">Daily challenge</p><h2>Daily 10 <span id="dyNum"></span></h2></div>
        <div class="dy-stats"><div><span>Bankroll</span><b id="dyBank"></b></div><div><span>Hand</span><b id="dyHand"></b></div><div><span>Streak</span><b id="dyStreak"></b></div></div>
      </div>
      <div class="dy-pips" id="dyPips" aria-label="Hands this run"></div>
      <section class="felt">
        <div class="shoe" id="dyShoe" aria-hidden="true"><small>Daily</small></div>
        <div class="seat"><div class="label">Dealer <b class="total" id="dyDTotal">–</b></div><div class="hand" id="dyDealer"></div></div>
        <div class="rules">Same cards for every player<small>Blackjack pays 3 to 2 · dealer stands on 17 · no splits</small></div>
        <div class="seat"><div class="hand" id="dyPlayer"></div><div class="label">You <b class="total" id="dyPTotal">–</b></div></div>
      </section>
      <section class="tray">
        <div class="message" id="dyMsg" aria-live="polite"></div>
        <div class="row">
          ${BETS.map(b => `<button type="button" class="act dy-bet" data-v="${b}">Bet ${fmt(b)}</button>`).join("")}
          <button type="button" class="act" id="dyHit">Hit</button>
          <button type="button" class="act" id="dyStand">Stand</button>
          <button type="button" class="act" id="dyDouble">Double</button>
        </div>
        <div class="dy-done" id="dyDone" hidden>
          <div class="dy-result" id="dyResult"></div>
          <button type="button" class="act primary" id="dyShare">Share Result</button>
        </div>
      </section>
      <p class="dy-note">Your real bankroll isn't touched. Finishing earns ${XP_FINISH} XP and keeps your daily streak going.</p>
    </section>`;
    v.querySelectorAll(".dy-bet").forEach(b => b.onclick = () => deal(+b.dataset.v));
    $("dyHit").onclick = hit; $("dyStand").onclick = stand; $("dyDouble").onclick = dbl;
    $("dyShare").onclick = () => SH.daily(result());
  }

  /* ---------- lobby card ---------- */
  function lobbyCardHTML() {
    const run = st();
    if (run.done) {
      const r = result();
      return `<div class="bonus-card muted daily-card"><div class="gift" aria-hidden="true">10</div><div><h3>Daily 10 #${r.num} done · ${fmt(r.bank)}</h3><p>${r.wins} of 10 won. A new deck drops in ${hm(msToMidnight())}.</p></div><button class="act" data-dy="share">Share</button></div>`;
    }
    const started = run.hands.length || run.cur;
    return `<div class="bonus-card daily-card"><div class="gift" aria-hidden="true">10</div><div><h3>Daily 10 #${number()}${started ? " · in progress" : ""}</h3><p>Everyone gets the same 10 hands today. Turn <b>$1,000</b> into as much as you can.</p></div><button class="act primary" data-dy="play">${started ? "Continue" : "Play"}</button></div>`;
  }
  function wireCard(host) {
    host.querySelectorAll("[data-dy=play]").forEach(b => b.onclick = () => showTab("daily"));
    host.querySelectorAll("[data-dy=share]").forEach(b => b.onclick = () => SH.daily(result()));
  }

  return { render, available, lobbyCardHTML, wireCard, busy: () => busy };
})();
