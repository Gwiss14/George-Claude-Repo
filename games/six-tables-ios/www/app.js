const SUITS = [["♠",0],["♥",1],["♦",1],["♣",0]];
const RANKS = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
const DEFAULT_START = 20000;
const $ = id => document.getElementById(id);
const fmt = n => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
const wait = ms => new Promise(r => setTimeout(r, ms));
let S, D, busy = false, BJP = null;

/* ---------- persistence ---------- */
function blankData(start = DEFAULT_START) { return { bank: start, start, hands: [], history: [start], peak: start, bonus: 0 }; }
// a fresh session keeps level, badges and cosmetics
function freshSession(start) { const d = blankData(start); d.prog = D && D.prog ? D.prog : PG.normalize(null); return d; }
function normalize(d) {
  if (!d || typeof d.bank !== "number") return null;
  if (typeof d.start !== "number") d.start = DEFAULT_START;
  if (d.onTable) { for (const k in d.onTable) d.bank += d.onTable[k]; d.onTable = {}; }
  d.hands = Array.isArray(d.hands) ? d.hands : []; d.history = Array.isArray(d.history) && d.history.length ? d.history : [d.bank];
  if (typeof d.peak !== "number") d.peak = d.bank;
  d.bonus = +d.bonus || 0;
  d.prog = PG.normalize(d.prog);
  return d;
}
function load() { return normalize(Store.loadLocal()) || normalize(blankData()); }
function save() { Store.save(D); }
/* a save from the player's account (first load, or another device) is adopted between rounds only */
let pendingRemote = null;
function isIdle() { return S && S.phase === "bet" && !busy && !S.bet && !P.isLive() && !DY.busy() && !GAMES.some(g => g.busy()) && !(D.onTable && Object.keys(D.onTable).length); }
function applyRemote(d) { pendingRemote = d; tryApplyRemote(); }
function tryApplyRemote() {
  if (!pendingRemote || !isIdle()) return;
  const d = normalize(pendingRemote); pendingRemote = null; if (!d) return;
  D = d; Store.saveLocal(D);
  shownBank = null; animateBank(); renderStack(); controls(); PG.render(); refreshVisible();
}
function currentView() { return Object.keys(VIEWS).find(k => !$(VIEWS[k]).hidden); }
function refreshVisible() {
  const v = currentView();
  if (v === "stats") renderStats(); else if (v === "lobby") renderLobby(); else if (v === "profile") PG.renderProfile(); else if (v === "daily") DY.render();
  if (!P.isLive()) P.render();
  GAMES.forEach(g => g.render());
}

/* ---------- cards ---------- */
function freshShoe() {
  const s = [];
  for (let d = 0; d < 6; d++) for (const [suit, red] of SUITS) for (const r of RANKS) s.push({ r, suit, red });
  for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
  return s;
}
function draw() {
  if (S.shoe.length < 60) {
    S.shoe = freshShoe();
    const sh = $("shoe"); sh.classList.remove("shuffle"); void sh.offsetWidth; sh.classList.add("shuffle");
  }
  const c = S.shoe.pop(); $("shoeCount").textContent = S.shoe.length + " left"; return c;
}
const val = c => c.r === "A" ? 11 : ["J","Q","K"].includes(c.r) ? 10 : +c.r;
function info(hand) {
  let t = 0, aces = 0;
  for (const c of hand) { t += val(c); if (c.r === "A") aces++; }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { total: t, soft: aces > 0 };
}
const score = h => info(h).total;
const isBJ = h => h.length === 2 && score(h) === 21;

function cardEl(c, down) {
  const el = document.createElement("div");
  const court = ["J","Q","K"].includes(c.r);
  el.className = "card" + (c.red ? " red" : "") + (court ? " court" : "") + (down ? " down" : "");
  el.setAttribute("aria-label", down ? "Face-down card" : c.r + " of " + c.suit);
  el.innerHTML = `<div class="face front"><div class="corner">${c.r}<br>${c.suit}</div><div class="pip">${court ? c.r : c.suit}</div><div class="corner br">${c.r}<br>${c.suit}</div></div><div class="face back"></div>`;
  return el;
}
function placeCard(handId, c, down, shoeId = "shoe") {
  const hand = $(handId), el = cardEl(c, down);
  hand.appendChild(el);
  const shoe = $(shoeId).getBoundingClientRect(), r = el.getBoundingClientRect();
  el.style.setProperty("--dx", (shoe.left - r.left) + "px");
  el.style.setProperty("--dy", (shoe.top - r.top) + "px");
  return el;
}
async function dealToHand(idx, down) {
  const h = S.hands[idx];
  const c = draw();
  h.cards.push(c);
  placeCard("player" + h.uid, c, down);
  updateHandTotal(h);
  await wait(260 + Math.random() * 60);
  return c;
}
async function dealToDealer(down) {
  const c = draw();
  S.dealer.push(c);
  const el = placeCard("dealer", c, down);
  if (down) S.holeEl = el;
  updateDealerTotal();
  await wait(S.phase === "dealer" ? 380 + Math.random() * 100 : 260 + Math.random() * 60);
  return c;
}

/* ---------- ui helpers ---------- */
let shownBank = null;
function animateBank() {
  const el = $("bank"), from = shownBank ?? D.bank, to = D.bank;
  shownBank = to;
  if (from === to) { el.textContent = fmt(to); return; }
  el.classList.remove("up", "down"); el.classList.add(to > from ? "up" : "down");
  const t0 = performance.now(), dur = 700;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); else setTimeout(() => el.classList.remove("up", "down"), 600); };
  requestAnimationFrame(step);
  if (typeof PICKERS !== "undefined") PICKERS.forEach(p => p.refresh());
}
function prose(t) {
  return String(t).split(" · ").map(x => x.charAt(0).toUpperCase() + x.slice(1))
    .reduce((acc, x, i) => i === 0 ? x : acc + (/[.?!…]$/.test(acc) ? " " : ". ") + x, "");
}
function setMsg(text, tone) {
  const m = $("msg"); m.className = "message " + (tone || "");
  m.innerHTML = ""; const s = document.createElement("span"); s.className = "txt pop"; s.textContent = prose(text); m.appendChild(s);
}
function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
let handUidCounter = 0;
function ensureHandDOM() {
  const row = $("handsRow");
  S.hands.forEach(h => {
    let block = $("hb" + h.uid);
    if (!block) {
      block = document.createElement("div");
      block.className = "handBlock";
      block.id = "hb" + h.uid;
      block.innerHTML = `<div class="hand" id="player${h.uid}"></div><div class="label"><span class="handname" id="hn${h.uid}">You</span> <b class="total" id="pTotal${h.uid}">–</b><span class="handbet" id="pBet${h.uid}"></span></div>`;
    }
    row.appendChild(block);
  });
  row.classList.toggle("split", S.hands.length > 1);
}
function updateHandTotal(h) {
  const el = $("pTotal" + h.uid);
  if (!el) return;
  const t = h.cards.length ? score(h.cards) : "–";
  if (el.textContent !== String(t)) { el.textContent = t; bump(el); }
  el.classList.toggle("bust", h.status === "bust");
  el.classList.toggle("bj", h.status === "blackjack");
}
function updateDealerTotal() {
  const d = $("dTotal");
  const dt = !S.dealer.length ? "–" : S.holeEl ? (val(S.dealer[0]) === 11 ? "A" : val(S.dealer[0])) : score(S.dealer);
  if (d.textContent !== String(dt)) { d.textContent = dt; bump(d); }
  d.classList.toggle("bust", typeof dt === "number" && dt > 21);
  d.classList.toggle("bj", !S.holeEl && isBJ(S.dealer));
}
function refreshHandBlocks() {
  S.hands.forEach((h, i) => {
    const block = $("hb" + h.uid); if (!block) return;
    block.classList.toggle("active", S.hands.length > 1 && S.phase === "play" && i === S.active);
    block.classList.toggle("resolved", h.status !== "playing");
    const nameEl = $("hn" + h.uid); if (nameEl) nameEl.textContent = S.hands.length > 1 ? "Hand " + (i + 1) : "You";
    const betEl = $("pBet" + h.uid); if (betEl) betEl.textContent = h.bet ? fmt(h.bet) + (h.doubled ? " ×2" : "") : "";
    updateHandTotal(h);
  });
}
const handTag = i => S.hands.length > 1 ? "Hand " + (i + 1) + " " : "";
function chipEl(v) { const c = document.createElement("div"); c.className = "chip"; c.dataset.v = v; c.dataset.label = v >= 1000 ? v / 1000 + "K" : v; return c; }
function renderStack() {
  const st = $("stack"); st.innerHTML = "";
  let left = S.bet; const parts = [];
  for (const v of [...CHIP_VALUES].reverse()) while (left >= v && parts.length < 8) { parts.push(v); left -= v; }
  parts.reverse().forEach((v, i) => { const c = chipEl(v); c.style.transform = `translateY(${-i * 4}px)`; st.appendChild(c); });
  $("bet").textContent = fmt(S.bet);
  $("spot").classList.toggle("live", S.bet > 0);
}
function flyChip(btn) {
  const from = btn.getBoundingClientRect(), to = $("stack").getBoundingClientRect();
  const f = chipEl(btn.dataset.v); f.classList.add("flychip");
  f.style.left = from.left + "px"; f.style.top = from.top + "px"; f.style.width = from.width + "px"; f.style.height = from.height + "px";
  document.body.appendChild(f);
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top - 10}px) scale(${52 / from.width})`; }));
  setTimeout(() => f.remove(), 440);
}
function controls() {
  const h = S.hands && S.hands[S.active];
  const betting = S.phase === "bet" && !busy;
  const playing = S.phase === "play" && !busy && !!h && h.status === "playing";
  if (BJP) BJP.refresh();
  $("clear").disabled = !betting || !S.bet;
  $("rebet").disabled = !betting || !S.lastBet || S.lastBet > D.bank;
  $("deal").disabled = !betting || !S.bet;
  $("hit").disabled = $("stand").disabled = !playing;
  $("double").disabled = !playing || !h || h.cards.length !== 2 || h.splitAces || D.bank < h.bet;
  $("split").disabled = !playing || !h || h.cards.length !== 2 || h.splitAces || S.hands.length >= 4 || D.bank < h.bet || val(h.cards[0]) !== val(h.cards[1]);
  $("reset").hidden = !(betting && D.bank < 100 && S.bet === 0);
  $("reset").textContent = PG.refillLabel();
  $("reset").disabled = PG.refillWait() > 0;
  $("viewTable").dataset.phase = S.phase === "bet" ? "bet" : "play";
  refreshHandBlocks();
  advise();
}

/* ---------- advisor (basic strategy, 6 decks, S17, no split) ---------- */
function bestPlay(hand, upCard, canDouble, canSplit) {
  const up = val(upCard);
  const vs = (a, b) => up >= a && up <= b;
  if (canSplit) {
    const r = hand[0].r, pairVal = r === "A" ? "A" : (["J", "Q", "K"].includes(r) ? "10" : r);
    let doSplit = false, swhy = "";
    if (pairVal === "A") { doSplit = true; swhy = "Split aces every time; two shots at blackjack beat one soft 12."; }
    else if (pairVal === "8") { doSplit = true; swhy = "Always split 8s; a hard 16 is the worst total in the game."; }
    else if (pairVal === "9") { doSplit = vs(2, 9) && up !== 7; swhy = "Split 9s against a weak dealer card to build two strong hands."; }
    else if (pairVal === "7") { doSplit = vs(2, 7); swhy = "Split 7s while the dealer still shows a weak card."; }
    else if (pairVal === "6") { doSplit = vs(2, 6); swhy = "Split 6s against a weak dealer card; two hands starting at 6 beat one hard 12."; }
    else if (pairVal === "4") { doSplit = up === 5 || up === 6; swhy = "Split 4s only against the dealer's weakest cards."; }
    else if (pairVal === "3" || pairVal === "2") { doSplit = vs(2, 7); swhy = `Split ${pairVal}s against a weak dealer card.`; }
    if (doSplit) return { move: "split", why: swhy };
  }
  const { total, soft } = info(hand);
  let move, why;
  if (soft) {
    if (total >= 19) { move = "stand"; why = `Soft ${total} is already strong. Standing wins more than drawing.`; }
    else if (total === 18) {
      if (vs(3, 6)) { move = "double"; why = "Soft 18 against a weak dealer card: double while the dealer is likely to bust."; }
      else if (up === 2 || up === 7 || up === 8) { move = "stand"; why = `Soft 18 beats or ties the dealer's likely finish from a ${upCard.r}.`; }
      else { move = "hit"; why = `Soft 18 is an underdog against a ${upCard.r}. You can't bust on one card, so improve it.`; }
    }
    else if (total === 17) { move = vs(3, 6) ? "double" : "hit"; why = move === "double" ? "Soft 17 against 3–6: double, you can't bust and the dealer often will." : "Soft 17 never wins standing. Hit, you can't bust on one card."; }
    else if (total >= 15) { move = vs(4, 6) ? "double" : "hit"; why = move === "double" ? `Soft ${total} against a ${upCard.r}: the dealer busts often, so get more money out.` : `Soft ${total} is weak and can't bust on a hit.`; }
    else { move = vs(5, 6) ? "double" : "hit"; why = move === "double" ? `Soft ${total} against the dealer's weakest cards: double.` : `Soft ${total} is weak and can't bust on a hit.`; }
  } else {
    if (total >= 17) { move = "stand"; why = `Hard ${total}: too many cards bust you. Stand.`; }
    else if (total >= 13) { move = vs(2, 6) ? "stand" : "hit"; why = move === "stand" ? `Dealer shows ${upCard.r}, a bust card. Let them take the risk.` : `Dealer's ${upCard.r} usually makes 17+. ${total} loses unless you improve.`; }
    else if (total === 12) { move = vs(4, 6) ? "stand" : "hit"; why = move === "stand" ? `12 against a ${upCard.r}: the dealer busts about 40% of the time. Stand.` : `12 busts only on a 10-value card. Against a ${upCard.r} you need to improve.`; }
    else if (total === 11) { move = "double"; why = "11 is the best doubling hand. Any 10-value card gives you 21."; }
    else if (total === 10) { move = vs(2, 9) ? "double" : "hit"; why = move === "double" ? `10 against a ${upCard.r}: you're the favourite, so double.` : `10 against a ${upCard.r}: too strong a dealer card to double. Just hit.`; }
    else if (total === 9) { move = vs(3, 6) ? "double" : "hit"; why = move === "double" ? `9 against a weak ${upCard.r}: double.` : "9 isn't strong enough to double here. Hit."; }
    else { move = "hit"; why = `${total} can't bust. Always hit.`; }
  }
  if (move === "double" && !canDouble) {
    move = soft && total === 18 ? "stand" : "hit";
    why += " Doubling isn't available now, so " + move + " instead.";
  }
  return { move, why };
}
function advise() {}
function track() {}
function spawnConfetti(big) {
  const fx = (typeof PG !== "undefined" && D && D.prog) ? PG.effect() : { colors: ["#d6b46c", "#f3efe7", "#6fd69a", "#b3262e", "#fbf8f1"], shape: "rect" };
  const n = Math.round((big ? 36 : 20) * (fx.amount || 1));
  const colors = fx.colors;
  const host = document.createElement("div");
  host.className = "confetti-host";
  document.body.appendChild(host);
  for (let i = 0; i < n; i++) {
    const p = document.createElement("span");
    p.className = "confetti-piece " + fx.shape;
    p.style.left = (45 + Math.random() * 10) + "%";
    p.style.top = "36%";
    p.style.background = colors[i % colors.length];
    p.style.setProperty("--tx", (Math.random() * 2 - 1) * 220 + "px");
    p.style.setProperty("--ty", (260 + Math.random() * 160) + "px");
    p.style.setProperty("--rot", (Math.random() * 720 - 360) + "deg");
    p.style.animationDelay = (Math.random() * 120) + "ms";
    host.appendChild(p);
  }
  setTimeout(() => host.remove(), 1600);
}
// big moments get a toast with a Share button that makes a brag card
function brag(game, net, wagered, detail, force) {
  if (!(net > 0)) return;
  if (!(force || net >= 50000 || (wagered > 0 && net >= wagered * 10))) return;
  PG.toast(force ? detail : "Big win +" + fmt(net), force ? "+" + fmt(net) + " · " + game : game + (detail ? " · " + detail : ""), "win", null, { share: () => SH.win(game, net, detail) });
}

/* ---------- round flow ---------- */
async function deal() {
  if (!S.bet || busy) return;
  if (S.bet > D.bank) { S.bet = 0; renderStack(); setMsg("Your bankroll changed at another table · place your bet again"); controls(); return; }
  busy = true;
  S.originalBet = S.bet;
  D.bank -= S.bet; animateBank();
  const uid = handUidCounter++;
  S.hands = [{ uid, cards: [], bet: S.bet, status: "playing", doubled: false, isSplit: false, splitAces: false, decisions: 0, agreed: 0 }];
  S.active = 0; S.dealer = []; S.holeEl = null;
  $("handsRow").innerHTML = ""; ensureHandDOM();
  $("dealer").innerHTML = ""; updateDealerTotal();
  setMsg("Dealing…"); S.phase = "deal"; controls();
  await dealToHand(0); await dealToDealer(); await dealToHand(0); await dealToDealer(true);
  busy = false;
  const h0 = S.hands[0];
  if (isBJ(h0.cards)) h0.status = "blackjack";
  if (h0.status === "blackjack" || isBJ(S.dealer)) {
    await reveal();
    S.phase = "dealer";
    const bothBJ = h0.status === "blackjack" && isBJ(S.dealer);
    const prefix = bothBJ ? "Both blackjack" : (isBJ(S.dealer) ? "Dealer blackjack" : null);
    return settleAll(prefix);
  }
  S.phase = "play"; setMsg("Hit or stand?"); controls();
}
async function reveal() {
  if (!S.holeEl) return;
  const el = S.holeEl; S.holeEl = null;
  el.classList.remove("down"); el.style.animation = "none"; el.setAttribute("aria-label", S.dealer[1].r + " of " + S.dealer[1].suit);
  updateDealerTotal(); await wait(380);
}
function activeHand() { return S.hands[S.active]; }
async function hit() {
  if (busy || S.phase !== "play") return;
  const h = activeHand();
  if (!h || h.status !== "playing") return;
  track("hit", h); busy = true; controls();
  await dealToHand(S.active); busy = false;
  const t = score(h.cards);
  if (t > 21) { h.status = "bust"; return advanceOrFinish(handTag(S.active) + "busts at " + t); }
  if (t === 21) { h.status = "stood"; return advanceOrFinish(); }
  controls();
}
function stand() {
  if (busy || S.phase !== "play") return;
  const h = activeHand();
  if (!h || h.status !== "playing") return;
  track("stand", h);
  h.status = "stood";
  advanceOrFinish();
}
async function dbl() {
  if (busy || S.phase !== "play") return;
  const h = activeHand();
  if (!h || h.status !== "playing" || h.cards.length !== 2 || h.splitAces || D.bank < h.bet) return;
  track("double", h); busy = true;
  D.bank -= h.bet; h.bet *= 2; h.doubled = true; animateBank(); controls();
  await dealToHand(S.active); busy = false;
  const t = score(h.cards);
  h.status = t > 21 ? "bust" : "stood";
  advanceOrFinish(t > 21 ? handTag(S.active) + "doubles, busts at " + t : undefined);
}
async function splitHand() {
  if (busy || S.phase !== "play") return;
  const i = S.active, h = S.hands[i];
  if (!h || h.status !== "playing" || h.cards.length !== 2 || h.splitAces || S.hands.length >= 4 || D.bank < h.bet || val(h.cards[0]) !== val(h.cards[1])) return;
  track("split", h); busy = true;
  D.bank -= h.bet; animateBank();
  const wasAces = h.cards[0].r === "A";
  const moved = h.cards.pop();
  h.isSplit = true; h.splitAces = wasAces;
  const uid = handUidCounter++;
  const newHand = { uid, cards: [moved], bet: h.bet, status: "playing", doubled: false, isSplit: true, splitAces: wasAces, decisions: 0, agreed: 0 };
  S.hands.splice(i + 1, 0, newHand);
  ensureHandDOM();
  const oldContainer = $("player" + h.uid), newContainer = $("player" + newHand.uid);
  if (oldContainer && oldContainer.lastChild) {
    const movedEl = oldContainer.lastChild;
    movedEl.classList.add("justMoved");
    newContainer.appendChild(movedEl);
    setTimeout(() => movedEl.classList.remove("justMoved"), 500);
  }
  updateHandTotal(h);
  setMsg("Split into two hands · dealing…"); controls();
  await dealToHand(i, false);
  await dealToHand(i + 1, false);
  busy = false;
  if (wasAces) {
    h.status = "stood"; newHand.status = "stood";
    advanceOrFinish("Aces split, one card each");
  } else {
    if (score(h.cards) === 21) { h.status = "stood"; advanceOrFinish(); }
    else { controls(); setMsg((S.hands.length > 1 ? "Hand " + (i + 1) + " · " : "") + "Hit or stand?"); }
  }
}
function advanceOrFinish(note) {
  let nxt = S.active + 1;
  while (nxt < S.hands.length && S.hands[nxt].status !== "playing") nxt++;
  if (nxt < S.hands.length) {
    S.active = nxt;
    setMsg((note ? note + " · " : "") + (S.hands.length > 1 ? "Hand " + (nxt + 1) + " · hit or stand?" : "Hit or stand?"));
    controls();
    return;
  }
  dealerPlay(note);
}
async function dealerPlay(note) {
  S.phase = "dealer"; busy = true; controls();
  const anyLive = S.hands.some(h => h.status === "stood");
  let reason = note;
  if (anyLive) {
    setMsg("Dealer plays…"); await reveal();
    while (score(S.dealer) < 17) await dealToDealer();
    const d = score(S.dealer);
    reason = (note ? note + " · " : "") + (d > 21 ? "Dealer busts at " + d : "Dealer stands at " + d);
  } else {
    await reveal();
  }
  busy = false;
  settleAll(reason);
}
function settleAll(prefix) {
  const d = score(S.dealer);
  let totalNet = 0; const parts = [];
  S.hands.forEach(h => {
    let result;
    if (h.status === "bust") result = "lose";
    else if (h.status === "blackjack") result = isBJ(S.dealer) ? "push" : "bj";
    else {
      const p = score(h.cards);
      result = d > 21 ? "win" : p > d ? "win" : p < d ? "lose" : "push";
    }
    const pay = { bj: h.bet * 2.5, win: h.bet * 2, push: h.bet, lose: 0 }[result];
    const net = pay - h.bet;
    totalNet += net;
    D.bank += pay;
    D.hands.unshift({ t: Date.now(), result, bet: h.bet, net, p: score(h.cards), d, followed: h.decisions ? h.agreed === h.decisions : null, split: S.hands.length > 1 });
    const block = $("hb" + h.uid);
    if (block) { const handEl = block.querySelector(".hand"); if (net > 0) handEl.classList.add("glow-win"); else if (net < 0) handEl.classList.add("glow-lose"); }
    parts.push({ result, net });
  });
  if (D.hands.length > 500) D.hands.length = 500;
  D.peak = Math.max(D.peak, D.bank);
  D.history.push(D.bank); if (D.history.length > 400) D.history.shift();
  const ev = [];
  if (parts.some(p => p.result === "bj")) ev.push("bj_natural");
  if (S.hands.length > 1 && parts.some(p => p.net > 0)) ev.push("bj_split_win");
  if (S.hands.some((h, i) => h.doubled && parts[i].net > 0)) ev.push("bj_double_win");
  let run = 0; for (const h of D.hands) { if (h.net > 0) run++; else break; }
  if (run >= 10) ev.push("bj_streak10");
  PG.round("blackjack", S.hands.reduce((a, h) => a + h.bet, 0), ev);
  save(); animateBank();

  const verb = p => ({ bj: "has blackjack, +" + fmt(p.net), win: "wins " + fmt(p.net), lose: "loses " + fmt(-p.net), push: "pushes" })[p.result];
  const multi = parts.length > 1;
  const singleText = p => ({
    bj: "Blackjack! +" + fmt(p.net),
    win: "You win +" + fmt(p.net),
    push: "Push, your bet comes back",
    lose: "Dealer wins −" + fmt(Math.abs(p.net))
  })[p.result];
  const partTxt = (p, i) => "Hand " + (i + 1) + " " + verb(p);
  const summary = multi
    ? parts.map(partTxt).join(", ") + " · " + (totalNet > 0 ? "You're up " + fmt(totalNet) : totalNet < 0 ? "You're down " + fmt(-totalNet) : "You break even")
    : singleText(parts[0]);
  const tone = !multi ? (parts[0].result === "bj" ? "bj" : parts[0].result) : (totalNet > 0 ? "win" : totalNet < 0 ? "lose" : "push");
  setMsg(prefix ? prefix + " · " + summary : summary, tone);
  if (totalNet > 0) spawnConfetti(parts.some(p => p.result === "bj"));
  const wagered = S.hands.reduce((a, h) => a + h.bet, 0);
  if (parts.some(p => p.result === "bj")) brag("Blackjack", totalNet, wagered, "Blackjack!", true);
  else brag("Blackjack", totalNet, wagered, multi ? parts.length + " hands" : "Beat the dealer");

  S.lastBet = S.originalBet; S.bet = 0; S.phase = "bet"; S.active = 0; S.advice = null;
  renderStack(); controls();
  if (!$("viewStats").hidden) renderStats();
  maybeAutoPlay();
}

/* ---------- auto-bet / auto-deal ---------- */
let autoBet = false, autoDeal = false, autoTimer = null;
function stopAutoPlay(reason) {
  autoBet = false; autoDeal = false;
  if ($("autoBet")) $("autoBet").checked = false;
  if ($("autoDeal")) $("autoDeal").checked = false;
  if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  if (reason) setMsg(reason);
}
function maybeAutoPlay() {
  if (S.phase !== "bet" || busy || $("viewTable").hidden) return;
  if (autoBet && !S.bet) {
    if (S.lastBet && S.lastBet <= D.bank) {
      S.bet = S.lastBet; renderStack(); setMsg("Bet " + fmt(S.bet) + " · ready"); controls();
    } else {
      stopAutoPlay("Not enough bankroll to auto-bet " + fmt(S.lastBet || 0) + " · auto-play stopped");
      return;
    }
  }
  if (autoDeal && S.bet && !autoTimer) {
    autoTimer = setTimeout(() => {
      autoTimer = null;
      if (autoDeal && S.phase === "bet" && !busy && S.bet && !$("viewTable").hidden) deal();
    }, 1100);
  }
}

/* ---------- stats tab ---------- */
function renderStats() {
  const v = $("viewStats"), H = D.hands;
  const wins = H.filter(h => h.result === "win" || h.result === "bj").length;
  const losses = H.filter(h => h.result === "lose").length;
  const pushes = H.filter(h => h.result === "push").length;
  const bjs = H.filter(h => h.result === "bj").length;
  const decided = wins + losses;
  const rate = decided ? wins / decided : 0;
  const net = D.bank - D.start - (D.bonus || 0);
  const best = H.reduce((m, h) => Math.max(m, h.net), 0);
  const f = H.filter(h => h.followed !== null);
  const fol = f.filter(h => h.followed), dev = f.filter(h => !h.followed);
  const rateOf = arr => { const w = arr.filter(h => h.net > 0).length, l = arr.filter(h => h.net < 0).length; return w + l ? Math.round(100 * w / (w + l)) + "%" : "–"; };
  let streak = 0, kind = "";
  for (const h of H) { const k = h.net > 0 ? "W" : h.net < 0 ? "L" : "P"; if (k === "P") { if (!kind) continue; else break; } if (!kind) kind = k; if (k === kind) streak++; else break; }
  const C = 2 * Math.PI * 56;
  v.innerHTML = `
  <div class="stats">
    ${allTablesHTML()}
    <section class="hero">
      <div class="ring"><svg viewBox="0 0 132 132"><circle class="trk" cx="66" cy="66" r="56"/><circle class="val" id="ringVal" cx="66" cy="66" r="56" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
        <div class="c"><div><b>${decided ? Math.round(rate * 100) + "%" : "–"}</b><span>Win rate</span></div></div></div>
      <div>
        <h2>${H.length ? `${wins} won, ${losses} lost${pushes ? `, ${pushes} pushed` : ""}` : "No hands played yet"}</h2>
        <p>${H.length ? `Win rate counts decided hands only; pushes are left out. Net leaves out daily bonuses and refills. Strong blackjack play wins about 46% of decided hands and still loses slightly over time.` : "Play a few hands on the Table tab. Every result is recorded here."}</p>
      </div>
    </section>
    <section class="grid">
      <div class="stat"><span>Net</span><b class="${net > 0 ? "pos" : net < 0 ? "neg" : ""}">${net > 0 ? "+" : ""}${fmt(net)}</b></div>
      <div class="stat"><span>Hands</span><b>${H.length}</b></div>
      <div class="stat"><span>Blackjacks</span><b>${bjs}</b></div>
      <div class="stat"><span>Biggest win</span><b>${best ? "+" + fmt(best) : "–"}</b></div>
      <div class="stat"><span>Peak bankroll</span><b>${fmt(D.peak)}</b></div>
      <div class="stat"><span>Streak</span><b>${streak ? streak + (kind === "W" ? " won" : " lost") : "–"}</b></div>
    </section>
    <section class="chart"><div class="head"><span>Bankroll</span><span>Last ${D.history.length} hands</span></div>${chartSvg(D.history)}</section>
    <section class="log">${H.length ? `<table><thead><tr><th>Result</th><th class="num">Bet</th><th class="num">You</th><th class="num">Dealer</th><th class="num">Net</th></tr></thead><tbody>${
      H.slice(0, 15).map(h => `<tr><td><span class="pill ${h.result}">${{ bj: "Blackjack", win: "Win", lose: "Loss", push: "Push" }[h.result]}</span></td><td class="num">${fmt(h.bet)}</td><td class="num">${h.p}</td><td class="num">${h.d}</td><td class="num ${h.net > 0 ? "pos" : h.net < 0 ? "neg" : ""}">${h.net > 0 ? "+" : ""}${fmt(h.net)}</td></tr>`).join("")
    }</tbody></table>` : `<div class="empty">Your last 15 hands will appear here.</div>`}</section>
    <div class="foot"><button class="ghost" id="wipe">Reset Stats and Bankroll</button></div>
  </div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => { const r = $("ringVal"); if (r) r.style.strokeDashoffset = C * (1 - rate); }));
  $("wipe").onclick = () => { if ($("wipe").dataset.armed) { D = freshSession(D.start); save(); GAMES.forEach(g => g.reset()); P.reset(); S.lastBet = 0; shownBank = null; animateBank(); renderStats(); controls(); } else { $("wipe").dataset.armed = 1; $("wipe").textContent = "Click Again to Confirm (Level and Badges Stay)"; } };
}
function chartSvg(hist) {
  const W = 600, Hh = 150, pad = { l: 56, r: 8, t: 10, b: 18 };
  if (hist.length < 2) return `<div class="empty">The chart starts after your first hand.</div>`;
  const min = Math.min(...hist, D.start), max = Math.max(...hist, D.start);
  const span = max - min || 1, lo = min - span * .08, hi = max + span * .08;
  const x = i => pad.l + (W - pad.l - pad.r) * i / (hist.length - 1);
  const y = v => pad.t + (Hh - pad.t - pad.b) * (1 - (v - lo) / (hi - lo));
  const pts = hist.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  let len = 0; for (let i = 1; i < hist.length; i++) len += Math.hypot(x(i) - x(i - 1), y(hist[i]) - y(hist[i - 1]));
  const ticks = [lo + (hi - lo) * .15, (lo + hi) / 2, hi - (hi - lo) * .15];
  const last = hist[hist.length - 1];
  return `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="Bankroll over the last ${hist.length} hands, now ${fmt(last)}">
    <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d6b46c" stop-opacity=".35"/><stop offset="1" stop-color="#d6b46c" stop-opacity="0"/></linearGradient></defs>
    <g class="grid">${ticks.map(t => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 6}" y="${y(t) + 3}" text-anchor="end">${fmt(t)}</text>`).join("")}</g>
    <line class="base" x1="${pad.l}" x2="${W - pad.r}" y1="${y(D.start)}" y2="${y(D.start)}"/>
    <polygon class="area" points="${pad.l},${Hh - pad.b} ${pts.join(" ")} ${x(hist.length - 1)},${Hh - pad.b}"/>
    <polyline class="line" style="--len:${len.toFixed(0)}" points="${pts.join(" ")}"/>
    <circle cx="${x(hist.length - 1)}" cy="${y(last)}" r="4" fill="#f3efe7"/>
  </svg>`;
}
const VIEWS = { lobby: "viewLobby", table: "viewTable", holdem: "viewHoldem", roulette: "viewRoulette", slots: "viewSlots", baccarat: "viewBaccarat", craps: "viewCraps", stats: "viewStats", profile: "viewProfile", daily: "viewDaily" };
/* the header's "Tables" menu: names the open game, closes on a pick, outside click or Escape */
function setTableMenu(open) {
  $("tableMenuList").hidden = !open;
  $("tableMenuBtn").setAttribute("aria-expanded", open);
}
function syncTableMenu() {
  const on = document.querySelector('#tableMenuList .tab[aria-current="page"]');
  $("tableMenuLabel").textContent = on ? on.textContent : "Tables";
  $("tableMenuBtn").classList.toggle("on", !!on);
}
function initTableMenu() {
  const list = $("tableMenuList"), btn = $("tableMenuBtn");
  btn.onclick = () => setTableMenu(list.hidden);
  list.addEventListener("click", e => { if (e.target.closest(".tab")) setTableMenu(false); });
  document.addEventListener("click", e => { if (!list.hidden && !e.target.closest("#tableMenu")) setTableMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !list.hidden) { setTableMenu(false); btn.focus(); } });
}
const TABLE_VIEWS = ["table", "holdem", "roulette", "slots", "baccarat", "craps"];
// the game played last leads the lobby, marked so the player can jump straight back in
function markLastTable() {
  const grid = document.querySelector(".games");
  grid.querySelectorAll(".game.last").forEach(g => { g.classList.remove("last"); g.querySelector(".g-go").textContent = "Take a Seat"; });
  if (!TABLE_VIEWS.includes(D.lastTable)) return;
  const tile = grid.querySelector(`.game[data-go="${D.lastTable}"]`);
  tile.classList.add("last");
  tile.querySelector(".g-go").textContent = "Continue Playing";
  grid.prepend(tile);
}
function showTab(which) {
  if (!VIEWS[which]) which = "lobby";
  document.querySelectorAll(".tab").forEach(t => { if (t.dataset.view === which) t.setAttribute("aria-current", "page"); else t.removeAttribute("aria-current"); });
  syncTableMenu();
  if (TABLE_VIEWS.includes(which) && D.lastTable !== which) { D.lastTable = which; save(); }
  const act = document.querySelector(`.tab[data-view="${which}"]`), bar = act && act.parentElement;
  if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: act.offsetLeft - (bar.clientWidth - act.offsetWidth) / 2, behavior: "smooth" });
  for (const [k, id] of Object.entries(VIEWS)) $(id).hidden = k !== which;
  if (which === "stats") renderStats();
  if (which === "lobby") renderLobby();
  if (which === "holdem") P.render();
  if (which === "table") { controls(); maybeAutoPlay(); }
  if (which === "roulette") RL.render();
  if (which === "slots") SL.render();
  if (which === "baccarat") BC.render();
  if (which === "craps") CR.render();
  if (which === "profile") PG.renderProfile();
  if (which === "daily") DY.render();
}
function syncStartCfg(resetValue) {
  const inp = $("startAmt"); if (!inp) return;
  if (resetValue && document.activeElement !== inp) inp.value = D.start;
  const v = +inp.value;
  document.querySelectorAll(".preset").forEach(b => b.classList.toggle("on", +b.dataset.amt === v));
}
function initStartCfg() {
  const form = $("startCfg"), inp = $("startAmt"), go = $("startGo"), hint = $("startHint");
  const baseHint = hint.textContent;
  const disarm = () => { delete go.dataset.armed; go.textContent = "Start New Session"; };
  const say = (t, cls) => { hint.textContent = t; hint.className = "hint" + (cls ? " " + cls : ""); };
  inp.addEventListener("input", () => { disarm(); say(baseHint); syncStartCfg(); });
  document.querySelectorAll(".preset").forEach(b => b.onclick = () => { inp.value = b.dataset.amt; disarm(); say(baseHint); syncStartCfg(); });
  form.onsubmit = e => {
    e.preventDefault();
    const v = +inp.value, raw = Math.round(v);
    if (inp.value.trim() === "" || !Number.isFinite(v) || v < 100 || v > 10000000) { say("Enter an amount from $100 to $10,000,000.", "warn"); inp.focus(); return; }
    if (S.phase !== "bet" || busy || P.isLive() || GAMES.some(g => g.busy())) { say("Finish the hand in progress first, then start a new session.", "warn"); return; }
    const hasHistory = D.hands.length || (D.poker && D.poker.hands) || D.bank !== D.start;
    if (hasHistory && !go.dataset.armed) { go.dataset.armed = 1; go.textContent = "Confirm: reset to " + fmt(raw); say("This clears your stats and sets your bankroll to " + fmt(raw) + ". Your level, badges and cosmetics stay. Click again to confirm.", "warn"); return; }
    disarm();
    stopAutoPlay();
    D = freshSession(raw); save(); GAMES.forEach(g => g.reset()); P.reset();
    S.bet = 0; S.lastBet = 0; shownBank = null;
    animateBank(); renderStack(); setMsg("Fresh " + fmt(raw) + " · place your bet"); controls();
    renderLobby();
    say("New session started with " + fmt(raw) + ". Your progression carried over.", "ok");
  };
}
function tableSummary() {
  const H = D.hands, pk = D.poker || { hands: 0, net: 0 }, G = D.games || {};
  const g = k => G[k] || { rounds: 0, wagered: 0, net: 0 };
  return [
    { name: "Blackjack", rounds: H.length, wagered: H.reduce((a, h) => a + h.bet, 0), net: H.reduce((a, h) => a + h.net, 0), unit: "hand" },
    { name: "Hold'em", rounds: pk.hands, wagered: null, net: pk.net, unit: "hand" },
    { name: "Roulette", ...g("roulette"), unit: "spin" },
    { name: "Slots", ...g("slots"), unit: "spin" },
    { name: "Baccarat", ...g("baccarat"), unit: "coup" },
    { name: "Craps", ...g("craps"), unit: "decision" }
  ];
}
function allTablesHTML() {
  const rows = tableSummary();
  return `<section class="panel alltables"><h3>Every table</h3><div class="log" style="background:none"><table><thead><tr><th>Game</th><th class="num">Rounds</th><th class="num">Wagered</th><th class="num">Net</th></tr></thead><tbody>${
    rows.map(r => `<tr><td>${r.name}</td><td class="num">${r.rounds}</td><td class="num">${r.wagered === null ? "–" : fmt(r.wagered)}</td><td class="num ${r.net > 0 ? "pos" : r.net < 0 ? "neg" : ""}">${r.net > 0 ? "+" : ""}${fmt(r.net)}</td></tr>`).join("")
  }</tbody></table></div></section><h3 class="section-title">Blackjack</h3>`;
}
// on phones each game's status line rides inside the sticky tray, so results stay on screen
const PHONE = matchMedia("(max-width: 640px)");
function dockMessages() {
  [["msg", "viewTable"], ["rlMsg", "viewRoulette"], ["slMsg", "viewSlots"], ["bcMsg", "viewBaccarat"], ["crMsg", "viewCraps"]].forEach(([id, view]) => {
    const m = $(id), tray = $(view) && $(view).querySelector(".tray"); if (!m || !tray) return;
    if (!m._home) m._home = { parent: m.parentNode, next: m.nextSibling };
    if (PHONE.matches && m.parentNode !== tray) tray.prepend(m);
    else if (!PHONE.matches && m.parentNode === tray) m._home.parent.insertBefore(m, m._home.next);
  });
}
function renderLobby() {
  $("lobbyBank").textContent = fmt(D.bank);
  PG.renderLobbyCard();
  syncStartCfg(true);
  markLastTable();
  $("lobbyStats").innerHTML = tableSummary().filter(g => g.rounds > 0).map(g => `<div class="stat"><span>${g.name}</span><b class="${g.net > 0 ? "pos" : g.net < 0 ? "neg" : ""}">${g.net > 0 ? "+" : ""}${fmt(g.net)}</b><small>Net result · ${g.rounds} ${g.unit}${g.rounds === 1 ? "" : "s"} played</small></div>`).join("");
}

/* ---------- boot ---------- */
function start(saved) {
  D = load();
  S = { shoe: freshShoe(), bet: 0, lastBet: 0, dealer: [], hands: [], active: 0, phase: "bet", holeEl: null, advice: null, originalBet: 0 };
  if (saved && saved.bet && saved.bet <= D.bank) S.bet = saved.bet;
  if (saved && saved.lastBet) S.lastBet = saved.lastBet;
  $("shoeCount").textContent = S.shoe.length + " left";
  BJP = makePicker("bjPick", null, {
    hint: "Tap the chip or the bet spot to add it", overHint: "More than you have left",
    avail: () => D.bank - S.bet, locked: () => !(S.phase === "bet" && !busy),
    onAdd: (v, b) => { S.bet += v; flyChip(b); setTimeout(renderStack, 320); setMsg("Bet " + fmt(S.bet) + " · deal when ready"); controls(); maybeAutoPlay(); }
  });
  $("spot").onclick = () => { const b = BJP.btn(); if (!b.disabled) b.click(); };
  $("clear").onclick = () => { S.bet = 0; if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; } renderStack(); setMsg("Place your bet"); controls(); };
  $("rebet").onclick = () => { S.bet = Math.min(S.lastBet, D.bank); renderStack(); setMsg("Bet " + fmt(S.bet) + " · deal when ready"); controls(); };
  $("autoBet").onchange = () => { autoBet = $("autoBet").checked; maybeAutoPlay(); };
  $("autoDeal").onchange = () => {
    autoDeal = $("autoDeal").checked;
    if (!autoDeal && autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    maybeAutoPlay();
  };
  $("deal").onclick = deal; $("hit").onclick = hit; $("stand").onclick = stand; $("double").onclick = dbl; $("split").onclick = splitHand;
  $("reset").onclick = () => { if (PG.refill()) setMsg("Bankroll refilled · place your bet"); };
  document.querySelectorAll(".tab").forEach(t => t.onclick = () => showTab(t.dataset.view));
  initTableMenu();
  document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => showTab(b.dataset.go));
  document.querySelectorAll("button.act").forEach(b => b.addEventListener("click", e => {
    const rect = b.getBoundingClientRect(), size = Math.max(rect.width, rect.height);
    const r = document.createElement("span");
    r.className = "ripple";
    r.style.width = r.style.height = size + "px";
    r.style.left = (e.clientX - rect.left - size / 2) + "px";
    r.style.top = (e.clientY - rect.top - size / 2) + "px";
    let wrap = b.querySelector(".ripwrap");
    if (!wrap) { wrap = document.createElement("span"); wrap.className = "ripwrap"; b.appendChild(wrap); }
    wrap.appendChild(r);
    setTimeout(() => r.remove(), 500);
  }));
  P.init();
  GAMES.forEach(g => g.init());
  dockMessages();
  if (PHONE.addEventListener) PHONE.addEventListener("change", dockMessages); else if (PHONE.addListener) PHONE.addListener(dockMessages);
  initStartCfg();
  document.addEventListener("keydown", e => {
    if (e.target.tagName === "INPUT") return;
    if ($("viewTable").hidden) {
      const key = e.key.toLowerCase(), onBtn = e.target.closest && e.target.closest("button");
      if ((key === " " || key === "enter") && !onBtn && !e.repeat) {
        if (!$("viewSlots").hidden) { e.preventDefault(); SL.spin(); }
        else if (!$("viewRoulette").hidden) { e.preventDefault(); RL.spin(); }
        else if (!$("viewBaccarat").hidden) { e.preventDefault(); BC.deal(); }
        else if (!$("viewCraps").hidden) { e.preventDefault(); CR.roll(); }
      }
      return;
    }
    const k = e.key.toLowerCase();
    if (k === "h" && !$("hit").disabled) hit();
    else if (k === "s" && !$("stand").disabled) stand();
    else if (k === "d" && !$("double").disabled) dbl();
    else if (k === "p" && !$("split").disabled) splitHand();
    else if (k === "enter" && !$("deal").disabled) deal();
  });
  window.claude?.hot?.snapshot?.(() => ({ bet: S.phase === "bet" ? S.bet : 0, lastBet: S.lastBet }));
  PG.init();
  animateBank(); renderStack(); controls();
  Store.connect(() => D, applyRemote, PG.setStatus);
  setInterval(tryApplyRemote, 1500);
  const h = location.hash.slice(1);
  showTab(h === "blackjack" ? "table" : VIEWS[h] ? h : "lobby");
}

/* ================= TEXAS HOLD'EM ================= */
const HAND_NAMES = ["High card", "Pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush"];
const pv = c => c.r === "A" ? 14 : c.r === "K" ? 13 : c.r === "Q" ? 12 : c.r === "J" ? 11 : +c.r;
function evalHand(cs) {
  const cnt = Array(15).fill(0), bySuit = {};
  for (const c of cs) { const v = pv(c); cnt[v]++; (bySuit[c.suit] ||= []).push(v); }
  const sc = (cat, ks) => cat * 1e10 + ks.reduce((a, k, i) => a + k * Math.pow(15, 4 - i), 0);
  const straightHigh = vals => { const s = new Set(vals); if (s.has(14)) s.add(1); for (let hi = 14; hi >= 5; hi--) { let ok = true; for (let k = 0; k < 5; k++) if (!s.has(hi - k)) { ok = false; break; } if (ok) return hi; } return 0; };
  let flush = null; for (const s in bySuit) if (bySuit[s].length >= 5) flush = bySuit[s].sort((a, b) => b - a);
  if (flush) { const sf = straightHigh(flush); if (sf) return sc(8, [sf]); }
  const groups = []; for (let v = 14; v >= 2; v--) if (cnt[v]) groups.push([cnt[v], v]);
  groups.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const others = (...used) => groups.map(g => g[1]).filter(v => !used.includes(v)).sort((a, b) => b - a);
  const [g0, g1] = groups;
  if (g0[0] === 4) return sc(7, [g0[1], others(g0[1])[0]]);
  if (g0[0] === 3 && g1 && g1[0] >= 2) return sc(6, [g0[1], g1[1]]);
  if (flush) return sc(5, flush.slice(0, 5));
  const st = straightHigh(groups.map(g => g[1])); if (st) return sc(4, [st]);
  if (g0[0] === 3) return sc(3, [g0[1], ...others(g0[1]).slice(0, 2)]);
  if (g0[0] === 2 && g1 && g1[0] === 2) return sc(2, [g0[1], g1[1], others(g0[1], g1[1])[0]]);
  if (g0[0] === 2) return sc(1, [g0[1], ...others(g0[1]).slice(0, 3)]);
  return sc(0, others().slice(0, 5));
}
const handName = cs => HAND_NAMES[Math.floor(evalHand(cs) / 1e10)];
function equity(hole, board, nOpp, sims = 400) {
  const known = new Set([...hole, ...board].map(c => c.r + c.suit));
  const deck = []; for (const [suit, red] of SUITS) for (const r of RANKS) if (!known.has(r + suit)) deck.push({ r, suit, red });
  let score = 0;
  for (let i = 0; i < sims; i++) {
    const need = 5 - board.length + nOpp * 2;
    for (let k = 0; k < need; k++) { const j = k + Math.floor(Math.random() * (deck.length - k)); [deck[k], deck[j]] = [deck[j], deck[k]]; }
    const b = board.concat(deck.slice(0, 5 - board.length));
    const me = evalHand(hole.concat(b));
    let best = 0, ties = 0;
    for (let o = 0; o < nOpp; o++) { const off = 5 - board.length + o * 2; const s = evalHand([deck[off], deck[off + 1]].concat(b)); if (s > best) { best = s; ties = 0; } if (s === best) ties++; }
    if (me > best) score += 1; else if (me === best) score += 1 / (ties + 1);
  }
  return score / sims;
}

const P = (() => {
  // six tables; access is by bankroll only (you need the minimum buy-in)
  const TABLES = [
    { id: "starter", name: "Starter", sb: 50, bb: 100, min: 2000, max: 10000, feel: "Relaxed regulars" },
    { id: "classic", name: "Classic", sb: 100, bb: 200, min: 4000, max: 20000, feel: "Mixed crowd" },
    { id: "high", name: "High Stakes", sb: 500, bb: 1000, min: 20000, max: 100000, feel: "Solid players" },
    { id: "vip", name: "VIP Room", sb: 2500, bb: 5000, min: 100000, max: 500000, feel: "Sharp and patient" },
    { id: "whale", name: "Whale", sb: 10000, bb: 20000, min: 400000, max: 2000000, feel: "Tough pros" },
    { id: "legend", name: "Legend Room", sb: 50000, bb: 100000, min: 2000000, max: 10000000, feel: "The best in the house" }
  ];
  const BASE = [
    { name: "You", human: true },
    { name: "Mara", style: .9 },
    { name: "Kenji", style: 1.2 },
    { name: "Otto", style: .7 }
  ];
  const seats = BASE.map(s => Object.assign({}, s, { chips: 0, hole: [], folded: false, allin: false, bet: 0, total: 0, acted: false, note: "" }));
  let T = TABLES[1], ti = 1, seated = false, pickIdx = 1, buyIn = 0;
  let deck = [], board = [], button = 0, toCall = 0, minRaise = T.bb, street = "idle", turn = -1, humanResolve = null, live = false, startStack = 0;

  const me = () => seats[0];
  const pot = () => seats.reduce((a, s) => a + s.total, 0);
  const inHand = () => seats.filter(s => !s.folded);
  const canAct = () => seats.filter(s => !s.folded && !s.allin);
  const next = i => (i + 1) % 4;
  const unit = () => T.sb;
  const roundUnit = v => Math.round(v / unit()) * unit();
  const botStack = () => roundUnit(T.max * .6);
  // higher tables: less noise, styles closer to sound play, fewer loose calls
  const skill = () => ({ noise: .08 * (1 - ti * .14), pull: 1 - ti * .16, loose: .06 * (1 - ti * .15) });

  // the stack on the table is kept out of the bankroll; D.onTable lets a reload refund it
  function syncStack() { onTableSet("holdem", seated ? me().chips : 0); }
  function commit(s, amt) { amt = Math.min(amt, s.chips); s.chips -= amt; s.bet += amt; s.total += amt; if (s.chips === 0) s.allin = true; return amt; }
  function msg(t) { const m = $("pmsg"); m.textContent = t; m.classList.remove("pop"); void m.offsetWidth; m.classList.add("pop"); }

  /* ---------- table picker ---------- */
  function sitRange(t) { return { lo: t.min, hi: Math.min(t.max, D.bank) }; }
  function renderPicker() {
    const host = $("pLobby"); if (!host) return;
    const t = TABLES[pickIdx], r = sitRange(t), can = D.bank >= t.min;
    if (!buyIn || buyIn < r.lo || buyIn > r.hi) buyIn = can ? Math.min(Math.max(t.min * 2, r.lo), r.hi) : t.min;
    host.innerHTML = `<div class="pt-head"><div><p class="eyebrow">Texas Hold'em</p><h2>Pick your stakes</h2></div><p>Buy in from your bankroll of <b>${fmt(D.bank)}</b>. Leave whenever you like and your stack comes back.</p></div>
      <div class="pt-grid">${TABLES.map((x, k) => {
        const ok = D.bank >= x.min;
        return `<button type="button" class="pt${k === pickIdx ? " on" : ""}${ok ? "" : " short"}" data-k="${k}" aria-pressed="${k === pickIdx}">
          <span class="pt-name">${x.name}</span><span class="pt-blinds">${shortAmt(x.sb)} / ${shortAmt(x.bb)}</span>
          <span class="pt-buy">Buy-in ${shortAmt(x.min)} to ${shortAmt(x.max)}</span><span class="pt-feel">${ok ? x.feel : "Need " + fmt(x.min)}</span></button>`;
      }).join("")}</div>
      <div class="pt-sit panel">
        <div class="pt-sit-row"><span>Buy-in for <b>${t.name}</b></span><b class="pt-amt">${fmt(buyIn)}</b></div>
        ${can && r.hi > r.lo ? `<input type="range" id="ptRange" min="${r.lo}" max="${r.hi}" step="${t.bb}" value="${buyIn}" aria-label="Buy-in amount">` : ""}
        <button type="button" class="act primary" id="ptSit" ${can ? "" : "disabled"}>${can ? "Sit Down with " + fmt(buyIn) : "You Need " + fmt(t.min) + " to Sit Here"}</button>
      </div>`;
    host.querySelectorAll(".pt").forEach(b => b.onclick = () => { pickIdx = +b.dataset.k; buyIn = 0; renderPicker(); });
    const rg = $("ptRange");
    if (rg) rg.oninput = () => { buyIn = +rg.value; host.querySelector(".pt-amt").textContent = fmt(buyIn); $("ptSit").textContent = "Sit Down with " + fmt(buyIn); };
    $("ptSit").onclick = () => sit(pickIdx, buyIn);
  }
  function sit(k, amt) {
    const t = TABLES[k];
    if (seated || live || amt < t.min || amt > Math.min(t.max, D.bank)) return;
    T = t; ti = k; seated = true;
    D.bank -= amt; me().chips = amt;
    seats.slice(1).forEach(s => { s.chips = botStack(); s.note = ""; s.hole = []; s.folded = false; s.win = false; s.shown = ""; });
    board = []; $("board").replaceChildren(); $("board").dataset.n = -1;
    seats.forEach((s, i) => $("seat" + i).querySelector(".cards")?.replaceChildren());
    syncStack(); animateBank(); save();
    msg(`Welcome to ${T.name}. Blinds ${fmt(T.sb)} / ${fmt(T.bb)}.`);
    render();
  }
  function leave() {
    if (!seated || live) return;
    D.bank += me().chips; me().chips = 0; seated = false;
    syncStack(); animateBank(); save(); buyIn = 0;
    render();
  }
  function topUp() {
    if (!seated || live) return;
    const room = Math.min(T.max - me().chips, D.bank);
    if (room < T.bb) return;
    D.bank -= room; me().chips += room; syncStack(); animateBank(); save();
    msg(`Topped up to ${fmt(me().chips)}`); render();
  }

  function seatHTML(i) {
    const s = seats[i], el = $("seat" + i);
    el.className = "seat-p " + ["bottom", "top", "left", "right"][i] + (s.folded ? " folded" : "") + (turn === i ? " turn" : "") + (s.win ? " winner" : "");
    const cards = el.querySelector(".cards") || (() => {
      el.innerHTML = `<div class="cards"></div><div class="nameplate"><b></b><span></span></div><div class="betchip"></div><div class="handname"></div>`;
      return el.querySelector(".cards");
    })();
    el.querySelector(".nameplate b").textContent = s.name;
    el.querySelector(".nameplate span").textContent = fmt(s.chips);
    el.querySelector(".betchip").textContent = s.bet ? fmt(s.bet) : "";
    el.querySelector(".handname").textContent = s.shown ? s.shown : "";
    el.querySelector(".bubble")?.remove(); el.querySelector(".dbtn")?.remove();
    if (s.note) { const b = document.createElement("div"); b.className = "bubble"; b.textContent = s.note; el.appendChild(b); }
    if (button === i && street !== "idle") { const d = document.createElement("div"); d.className = "dbtn"; d.textContent = "D"; el.appendChild(d); }
    return cards;
  }
  function render() {
    const view = $("viewHoldem");
    view.classList.toggle("seated", seated);
    if (!seated) { renderPicker(); return; }
    $("pTableName").textContent = T.name;
    $("pTableBlinds").textContent = `Blinds ${fmt(T.sb)} / ${fmt(T.bb)}`;
    seats.forEach((_, i) => seatHTML(i));
    const pb = $("pot"), pt = fmt(pot()); if (pb.textContent !== pt) { pb.textContent = pt; bump(pb); }
    const b = $("board");
    if (!b.children.length || b.dataset.n != board.length) {
      while (b.children.length > board.length && b.lastChild?.classList.contains("slot") === false) b.lastChild.remove();
      b.querySelectorAll(".slot").forEach(x => x.remove());
      const have = b.querySelectorAll(".card").length;
      for (let k = have; k < board.length; k++) b.appendChild(cardEl(board[k]));
      for (let k = board.length; k < 5; k++) { const sl = document.createElement("div"); sl.className = "slot"; b.appendChild(sl); }
      b.dataset.n = board.length;
    }
    controls();
  }
  function controls() {
    if (!seated) return;
    const my = turn === 0 && humanResolve, s = me(), owe = Math.min(toCall - s.bet, s.chips);
    const idle = street === "idle";
    ["pFold", "pCall", "pRaise", "pAllin"].forEach(id => $(id).hidden = idle);
    $("pDeal").hidden = !idle;
    $("pDeal").disabled = s.chips < T.bb;
    $("pDeal").textContent = s.chips < T.bb ? "Top Up to Keep Playing" : "Deal Hand";
    $("pLeave").disabled = $("pTop").disabled = !idle;
    $("pTop").hidden = !idle || Math.min(T.max - s.chips, D.bank) < T.bb;
    document.querySelector(".raise-row").hidden = idle;
    $("pFold").disabled = !my || owe === 0;
    $("pCall").disabled = !my;
    $("pCall").textContent = owe > 0 ? (owe >= s.chips ? "Call all-in " : "Call ") + fmt(owe) : "Check";
    const minTo = Math.min(toCall + minRaise, s.bet + s.chips), maxTo = s.bet + s.chips;
    const amt = $("pAmt");
    amt.step = unit(); amt.min = minTo; amt.max = maxTo; if (+amt.value < minTo || +amt.value > maxTo) amt.value = minTo;
    $("pAmtTxt").textContent = fmt(+amt.value);
    $("pRaise").textContent = (toCall > 0 ? "Raise to " : "Bet ") + fmt(+amt.value);
    $("pRaise").disabled = !my || maxTo <= toCall || minTo > maxTo || +amt.value >= maxTo;
    $("pAllin").disabled = !my || s.chips === 0;
    $("pAmt").disabled = $("pHalf").disabled = $("pPotBtn").disabled = !my;
  }

  async function dealHole() {
    for (let r = 0; r < 2; r++) for (let k = 1; k <= 4; k++) {
      const i = (button + k) % 4, s = seats[i];
      const c = deck.pop(); s.hole.push(c);
      const el = cardEl(c, !s.human); seatHTML(i).appendChild(el);
      await wait(120 + Math.random() * 40);
    }
  }
  async function newHand() {
    if (!seated || me().chips < T.bb) { msg("Top up your stack to keep playing."); return; }
    live = true; startStack = me().chips;
    for (const s of seats) {
      if (!s.human && s.chips < T.bb * 5) { s.chips = botStack(); s.rebuy = true; }
      Object.assign(s, { hole: [], folded: false, allin: false, bet: 0, total: 0, acted: false, note: s.rebuy ? "Rebuys" : "", win: false, shown: "" });
      s.rebuy = false;
      $("seat" + seats.indexOf(s)).querySelector(".cards")?.replaceChildren();
    }
    D.poker ||= { hands: 0, won: 0, net: 0 };
    button = next(button); board = []; $("board").replaceChildren(); $("board").dataset.n = -1;
    deck = (() => { const d = []; for (const [suit, red] of SUITS) for (const r of RANKS) d.push({ r, suit, red }); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; })();
    street = "preflop"; render();
    const sbI = next(button), bbI = next(sbI);
    commit(seats[sbI], T.sb); seats[sbI].note = "Small blind";
    commit(seats[bbI], T.bb); seats[bbI].note = "Big blind";
    toCall = T.bb; minRaise = T.bb;
    msg("Blinds are in"); render();
    await dealHole();
    await bettingRound(next(bbI));
    for (const [name, n] of [["flop", 3], ["turn", 1], ["river", 1]]) {
      if (inHand().length < 2) break;
      for (const s of seats) { s.bet = 0; s.acted = false; if (!s.folded) s.note = s.allin ? "All-in" : ""; }
      toCall = 0; minRaise = T.bb; street = name;
      deck.pop(); // burn
      await wait(220);
      for (let k = 0; k < n; k++) { board.push(deck.pop()); render(); await wait(200); }
      msg(name[0].toUpperCase() + name.slice(1));
      if (canAct().length >= 2) await bettingRound(next(button));
    }
    await showdown();
  }
  async function bettingRound(first) {
    let i = first;
    for (let guard = 0; guard < 60; guard++) {
      if (inHand().length < 2) return;
      const open = canAct().filter(s => !s.acted || s.bet < toCall);
      if (!open.length) return;
      if (canAct().length === 1 && canAct()[0].bet >= toCall) return;
      const s = seats[i];
      if (!s.folded && !s.allin && (!s.acted || s.bet < toCall)) {
        turn = i; render();
        const act = s.human ? await humanTurn() : await botTurn(s);
        apply(s, act); turn = -1; render();
        await wait(s.human ? 140 : 220);
      }
      i = next(i);
    }
  }
  function apply(s, act) {
    const owe = toCall - s.bet;
    if (act.type === "fold") { s.folded = true; s.note = "Fold"; }
    else if (act.type === "call") { commit(s, owe); s.note = owe <= 0 ? "Check" : s.allin ? "All-in" : "Call"; }
    else { // raise to act.to
      const to = Math.min(act.to, s.bet + s.chips);
      const raiseBy = to - toCall;
      commit(s, to - s.bet);
      if (raiseBy >= minRaise) { minRaise = raiseBy; seats.forEach(o => { if (o !== s) o.acted = false; }); }
      else if (to > toCall) seats.forEach(o => { if (o !== s && o.bet < to) o.acted = false; });
      toCall = Math.max(toCall, to);
      s.note = s.allin ? "All-in" : (raiseBy > 0 && toCall > T.bb && street === "preflop") || owe > 0 ? "Raise " + fmt(to) : "Bet " + fmt(to);
    }
    s.acted = true;
  }
  function humanTurn() {
    return new Promise(r => { humanResolve = r; controls(); });
  }
  function act(a) { if (!humanResolve) return; const r = humanResolve; humanResolve = null; r(a); }
  async function botTurn(s) {
    await wait(320 + Math.random() * 380);
    const k = skill(), style = 1 + (s.style - 1) * k.pull;
    const opp = inHand().length - 1, owe = Math.min(toCall - s.bet, s.chips);
    const eq = equity(s.hole, board, opp, 250) * style + (Math.random() - .5) * k.noise;
    const odds = owe > 0 ? owe / (pot() + owe) : 0;
    const strong = 1 / (opp + 1) + .22;
    if (eq > strong && Math.random() < .7) {
      const to = toCall + Math.max(minRaise, roundUnit(pot() * (.5 + Math.random() * .5)));
      if (to - s.bet < s.chips) return { type: "raise", to };
      return { type: "raise", to: s.bet + s.chips };
    }
    if (owe === 0) return Math.random() < .12 && eq > .3 ? { type: "raise", to: toCall + T.bb * 2 } : { type: "call" };
    if (eq >= odds || (Math.random() < k.loose && owe <= T.bb * 2)) return { type: "call" };
    return { type: "fold" };
  }
  async function showdown() {
    turn = -1; street = "showdown";
    const myIn = seats[0].total;
    for (const s of seats) s.bet = 0;
    const contenders = inHand();
    if (contenders.length > 1) {
      while (board.length < 5) { board.push(deck.pop()); render(); await wait(260); }
      for (let i = 0; i < 4; i++) {
        const s = seats[i]; if (s.folded) continue;
        s.score = evalHand(s.hole.concat(board)); s.shown = handName(s.hole.concat(board));
        $("seat" + i).querySelectorAll(".card.down").forEach(c => { c.classList.remove("down"); c.style.animation = "none"; });
      }
      render(); await wait(560);
    }
    // side pots by contribution layers
    const contrib = seats.map(s => s.total), wins = Array(4).fill(0);
    while (contrib.some(c => c > 0)) {
      const level = Math.min(...contrib.filter(c => c > 0));
      let layer = 0; const eligible = [];
      contrib.forEach((c, i) => { if (c > 0) { layer += level; contrib[i] -= level; if (!seats[i].folded) eligible.push(i); } });
      if (!eligible.length) { wins[seats.findIndex(s => !s.folded)] += layer; continue; }
      const best = Math.max(...eligible.map(i => contenders.length > 1 ? seats[i].score : 1));
      const winners = eligible.filter(i => (contenders.length > 1 ? seats[i].score : 1) === best);
      const share = Math.floor(layer / winners.length / unit()) * unit();
      winners.forEach(i => wins[i] += share);
      wins[winners[0]] += layer - share * winners.length;
    }
    const names = [];
    wins.forEach((w, i) => { if (w > 0) { seats[i].chips += w; seats[i].win = true; seats[i].note = "+" + fmt(w); names.push(seats[i].name); } });
    seats.forEach(s => s.total = 0);
    syncStack();
    const net = me().chips - startStack;
    D.poker.hands++; if (wins[0] > 0) D.poker.won++; D.poker.net += net;
    const ev = [];
    if (wins[0] > 0 && contenders.length > 1) ev.push("he_showdown");
    if (wins[0] > 0 && seats[0].allin) ev.push("he_allin");
    if (wins[0] > 0 && contenders.length > 1 && Math.floor(seats[0].score / 1e10) === 8) ev.push("he_sflush");
    PG.round("holdem", myIn, ev);
    save();
    const w0 = seats.find(s => s.win);
    msg(contenders.length > 1
      ? `${names.join(" and ")} ${names.length > 1 ? "split" : "wins"} with ${w0.shown.toLowerCase()}${wins[0] > 0 ? ` (${net >= 0 ? "+" : ""}${fmt(net)} for you)` : ""}`
      : `${names[0]} takes it uncontested`);
    brag("Hold'em at " + T.name, net, myIn, contenders.length > 1 && w0 ? "Won with " + w0.shown.toLowerCase() : "Took the pot");
    street = "idle"; live = false; render();
  }

  function reset() { if (seated && !live) { me().chips = 0; seated = false; syncStack(); } buyIn = 0; render(); }
  function init() {
    $("pDeal").onclick = () => { if (street === "idle") newHand(); };
    $("pFold").onclick = () => act({ type: "fold" });
    $("pCall").onclick = () => act({ type: "call" });
    $("pRaise").onclick = () => act({ type: "raise", to: +$("pAmt").value });
    $("pAllin").onclick = () => act({ type: "raise", to: me().bet + me().chips });
    $("pAmt").oninput = () => controls();
    $("pLeave").onclick = leave;
    $("pTop").onclick = topUp;
    const setTo = v => { const a = $("pAmt"); a.value = Math.max(+a.min, Math.min(+a.max, roundUnit(v))); controls(); };
    $("pHalf").onclick = () => setTo(toCall + pot() / 2);
    $("pPotBtn").onclick = () => setTo(toCall + pot() + (toCall - me().bet));
    render();
  }
  return { init, render, reset, isLive: () => live, isSeated: () => seated };
})();

/* ================= SHARED HELPERS FOR THE HOUSE GAMES ================= */
const CHIP_VALUES = [100, 500, 1000, 5000, 10000, 15000, 20000, 25000, 30000, 40000, 50000, 60000, 70000, 80000, 90000, 100000, 150000, 200000, 250000, 300000, 350000, 400000, 450000, 500000];
const sumBets = b => Object.values(b).reduce((a, v) => a + v, 0);
const topDenom = a => [...CHIP_VALUES].reverse().find(v => a >= v) || 100;
const shortAmt = a => a >= 1e6 ? +(a / 1e6).toFixed(a % 1e6 ? 1 : 0) + "M" : a >= 1000 ? +(a / 1000).toFixed(a % 1000 ? 1 : 0) + "K" : String(a);
function say(id, text, tone) {
  const m = $(id); m.className = "message " + (tone || "");
  m.innerHTML = ""; const s = document.createElement("span"); s.className = "txt pop"; s.textContent = prose(text); m.appendChild(s);
}
const PICKERS = [];
const chipLabel = v => v >= 1000 ? v / 1000 + "K" : String(v);
const QUICK_CHIPS = [100, 1000, 10000, 100000, 500000];
// one compact control per table: a slider over every denomination, a live chip preview and a few quick picks
function makePicker(id, onChange, opts = {}) {
  const el = $(id), st = { v: 100 }, last = CHIP_VALUES.length - 1;
  const title = opts.title || "Chip value";
  el.classList.add("picker2");
  el.innerHTML = `<button type="button" class="chip pk-chip" data-v="100" data-label="100"></button>
    <div class="pk-body">
      <div class="pk-head"><span>${title}</span><b class="pk-val">$100</b></div>
      <input type="range" class="pk-range" min="0" max="${last}" step="1" value="0" aria-label="${title}">
      <div class="pk-quick">${QUICK_CHIPS.map(v => `<button type="button" class="pk-q" data-v="${v}">${chipLabel(v)}</button>`).join("")}<span class="pk-hint"></span></div>
    </div>`;
  const chip = el.querySelector(".pk-chip"), range = el.querySelector(".pk-range"), val = el.querySelector(".pk-val"), hint = el.querySelector(".pk-hint");
  st.refresh = () => {
    const over = st.v > (opts.avail ? opts.avail() : D.bank);
    el.classList.toggle("over", over);
    hint.textContent = over ? (opts.overHint || "More than your bankroll") : (opts.hint || "");
    if (opts.onAdd) chip.disabled = over || !!(opts.locked && opts.locked());
  };
  function set(i, quiet) {
    i = Math.max(0, Math.min(last, i)); range.value = i; st.v = CHIP_VALUES[i];
    chip.dataset.v = st.v; chip.dataset.label = chipLabel(st.v);
    chip.setAttribute("aria-label", (opts.onAdd ? "Add " : "Selected chip ") + fmt(st.v));
    val.textContent = fmt(st.v);
    range.style.setProperty("--p", (i / last * 100) + "%");
    el.querySelectorAll(".pk-q").forEach(q => q.classList.toggle("on", +q.dataset.v === st.v));
    st.refresh();
    if (!quiet && onChange) onChange(st.v);
  }
  range.oninput = () => set(+range.value);
  el.querySelectorAll(".pk-q").forEach(q => q.onclick = () => set(CHIP_VALUES.indexOf(+q.dataset.v)));
  chip.onclick = () => {
    if (opts.onAdd) { if (!chip.disabled) opts.onAdd(st.v, chip); return; }
    chip.classList.remove("pulse"); void chip.offsetWidth; chip.classList.add("pulse");
  };
  st.btn = () => chip;
  set(0, true);
  PICKERS.push(st);
  return st;
}
function setMarker(cell, amt, animate) {
  let m = cell.querySelector(".bchip");
  if (!amt) { if (m) m.remove(); return; }
  if (!m) { m = document.createElement("span"); m.className = "bchip"; cell.appendChild(m); }
  else if (animate) { m.classList.remove("bump"); void m.offsetWidth; m.classList.add("bump"); }
  m.classList.remove("won", "lost");
  m.dataset.v = topDenom(amt); m.dataset.label = shortAmt(amt);
}
// touch screens have no right-click: pressing and holding a bet takes one chip back
function holdToRemove(el, fn) {
  let timer = null, fired = false, kind = "mouse";
  const cancel = () => { clearTimeout(timer); timer = null; };
  el.addEventListener("pointerdown", e => {
    kind = e.pointerType; if (kind === "mouse") return;
    fired = false; cancel();
    timer = setTimeout(() => { fired = true; timer = null; fn(); if (window.haptic) haptic(12); }, 480);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach(t => el.addEventListener(t, cancel));
  el.addEventListener("click", e => { if (fired) { fired = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  el.addEventListener("contextmenu", e => { if (kind !== "mouse") { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}
function flyChipTo(fromEl, toEl, v) {
  if (!fromEl || !toEl) return;
  const from = fromEl.getBoundingClientRect(), to = toEl.getBoundingClientRect();
  const f = chipEl(v); f.classList.add("flychip");
  f.style.left = from.left + "px"; f.style.top = from.top + "px"; f.style.width = from.width + "px"; f.style.height = from.height + "px";
  document.body.appendChild(f);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transform = `translate(${dx}px, ${dy}px) scale(.6)`; f.style.opacity = ".15"; }));
  setTimeout(() => f.remove(), 440);
}
function onTableSet(game, amt) { D.onTable = D.onTable || {}; if (amt) D.onTable[game] = amt; else delete D.onTable[game]; save(); }
function stake(game, bets, key, amt) {
  if (amt <= 0 || D.bank < amt) return false;
  D.bank -= amt; bets[key] = (bets[key] || 0) + amt; animateBank(); onTableSet(game, sumBets(bets)); return true;
}
function unstake(game, bets, key, amt) {
  const a = Math.min(amt, bets[key] || 0); if (!a) return 0;
  bets[key] -= a; if (!bets[key]) delete bets[key];
  D.bank += a; animateBank(); onTableSet(game, sumBets(bets)); return a;
}
function recordRound(game, wagered, net, ev) {
  D.games = D.games || {};
  const g = D.games[game] = D.games[game] || { rounds: 0, wagered: 0, net: 0, best: 0 };
  g.rounds++; g.wagered += wagered; g.net += net; g.best = Math.max(g.best, net);
  D.peak = Math.max(D.peak, D.bank);
  D.history.push(D.bank); if (D.history.length > 400) D.history.shift();
  PG.round(game, wagered, ev || []);
  save();
}
const netText = (net, ret, total) => net > 0 ? "You win +" + fmt(net) : net < 0 ? (ret ? "Back " + fmt(ret) + ", down " + fmt(-net) + " overall" : "The house takes " + fmt(total)) : "Your stake comes back";
const toneOf = net => net > 0 ? "win" : net < 0 ? "lose" : "push";

/* ================= ROULETTE ================= */
const RL = (() => {
  const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const colorOf = n => n === 0 ? "g" : REDS.has(n) ? "r" : "k";
  const STEP = 360 / 37, DROP = 49;
  const LABEL = { col1: "2 to 1", col2: "2 to 1", col3: "2 to 1", doz1: "1st 12", doz2: "2nd 12", doz3: "3rd 12", low: "1–18", high: "19–36", even: "Even", odd: "Odd", red: "Red", black: "Black" };
  let bets = {}, lastBets = null, spinning = false, picker, hist = [], rotorDeg = 0, ballDeg = 0, ballIn = false, anims = [];
  const PAY = k => k[0] === "n" ? 35 : (k.startsWith("col") || k.startsWith("doz")) ? 2 : 1;
  function covers(k, n) {
    if (k[0] === "n") return +k.slice(1) === n;
    if (n === 0) return false;
    if (k.startsWith("col")) return n % 3 === (+k[3] % 3);
    if (k.startsWith("doz")) return Math.ceil(n / 12) === +k[3];
    return { low: n <= 18, high: n >= 19, even: n % 2 === 0, odd: n % 2 === 1, red: REDS.has(n), black: !REDS.has(n) }[k];
  }
  function buildWheel() {
    const cx = 200, cy = 200, r1 = 112, r2 = 160, rt = 146;
    const pt = (r, a) => { const t = (a - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
    const f = v => v.toFixed(2);
    let s = "";
    ORDER.forEach((n, i) => {
      const a0 = (i - .5) * STEP, a1 = (i + .5) * STEP;
      const [x0, y0] = pt(r2, a0), [x1, y1] = pt(r2, a1), [x2, y2] = pt(r1, a1), [x3, y3] = pt(r1, a0);
      const fill = n === 0 ? "#1c7a50" : REDS.has(n) ? "#9d2129" : "#17131f";
      s += `<path d="M${f(x0)} ${f(y0)} A${r2} ${r2} 0 0 1 ${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)} A${r1} ${r1} 0 0 0 ${f(x3)} ${f(y3)} Z" fill="${fill}" stroke="rgba(243,223,168,.5)" stroke-width="1"/>`;
      const [tx, ty] = pt(rt, i * STEP);
      s += `<text x="${f(tx)}" y="${f(ty)}" fill="#fbfaff" font-size="13" font-weight="700" font-family="Helvetica, Arial, sans-serif" text-anchor="middle" dominant-baseline="central" transform="rotate(${f(i * STEP)} ${f(tx)} ${f(ty)})">${n}</text>`;
    });
    s += `<circle cx="200" cy="200" r="${r1}" fill="url(#rlCone)" stroke="rgba(243,223,168,.4)" stroke-width="1.5"/>`;
    for (let k = 0; k < 8; k++) { const [x, y] = pt(94, k * 45 + 22.5); s += `<line x1="200" y1="200" x2="${f(x)}" y2="${f(y)}" stroke="rgba(214,190,140,.55)" stroke-width="4" stroke-linecap="round"/><circle cx="${f(x)}" cy="${f(y)}" r="5" fill="#f3efe7"/>`; }
    s += `<circle cx="200" cy="200" r="24" fill="#d6b46c" stroke="#f3efe7" stroke-width="2"/><circle cx="200" cy="200" r="8" fill="#f3efe7"/>`;
    $("rlRotor").innerHTML = s;
  }
  function buildBoard() {
    const b = $("rlBoard");
    // [desktop column, desktop row, phone column, phone row]
    const cell = (k, cls, label, pos, extra = "") => `<button class="rcell ${cls}" data-bet="${k}" style="--c:${pos[0]};--r:${pos[1]};--mc:${pos[2]};--mr:${pos[3]}"${extra}>${label}</button>`;
    let h = cell("n0", "g", "0", ["1", "1 / span 3", "3 / span 3", "1"]);
    for (let n = 1; n <= 36; n++) h += cell("n" + n, colorOf(n), n, [Math.ceil(n / 3) + 1, 3 - ((n - 1) % 3), ((n - 1) % 3) + 3, Math.ceil(n / 3) + 1]);
    [["col3", 1, 5], ["col2", 2, 4], ["col1", 3, 3]].forEach(([k, r, mc]) => h += cell(k, "out", "2 to 1", ["14", r, mc, "14"], ` aria-label="Column ${k[3]}, pays 2 to 1"`));
    [["doz1", 2], ["doz2", 6], ["doz3", 10]].forEach(([k, c]) => h += cell(k, "out vert", LABEL[k], [c + " / span 4", "4", "2", c + " / span 4"]));
    [["low", 2], ["even", 4], ["red", 6], ["black", 8], ["odd", 10], ["high", 12]].forEach(([k, c]) => {
      const inner = k === "red" ? '<span class="dia" style="background:#c22a33"></span>' : k === "black" ? '<span class="dia" style="background:#0c0912;box-shadow:0 0 0 1px rgba(243,223,168,.45)"></span>' : LABEL[k];
      h += cell(k, "out vert", inner, [c + " / span 2", "5", "1", c + " / span 2"], ` aria-label="${LABEL[k]}"`);
    });
    b.innerHTML = h;
    b.querySelectorAll(".rcell").forEach(c => {
      c.onclick = () => place(c);
      c.oncontextmenu = e => { e.preventDefault(); take(c); };
      holdToRemove(c, () => take(c));
      if (c.classList.contains("out")) {
        c.onmouseenter = () => { if (spinning) return; b.querySelectorAll(".rcell").forEach(x => { const k = x.dataset.bet; if (k[0] === "n" && covers(c.dataset.bet, +k.slice(1))) x.classList.add("cover"); }); };
        c.onmouseleave = () => b.querySelectorAll(".cover").forEach(x => x.classList.remove("cover"));
      }
    });
  }
  const cells = () => $("rlBoard").querySelectorAll(".rcell");
  function renderMarkers() { cells().forEach(c => setMarker(c, bets[c.dataset.bet])); }
  function clearHits() { $("rlBoard").querySelectorAll(".hit").forEach(x => x.classList.remove("hit")); }
  function renderHist() {
    const el = $("rlHist");
    el.innerHTML = hist.length ? hist.map(n => `<span class="${colorOf(n)}">${n}</span>`).join("") : '<span class="empty-h">Recent numbers appear here</span>';
  }
  function update() {
    const s = sumBets(bets);
    $("rlTotal").textContent = fmt(s);
    $("rlBoard").classList.toggle("locked", spinning);
    $("rlClear").disabled = spinning || !s;
    $("rlRebet").disabled = spinning || !lastBets || sumBets(lastBets) > D.bank + s;
    $("rlDouble").disabled = spinning || !s || s > D.bank;
    $("rlSpin").disabled = spinning || !s;
  }
  function place(cell) {
    if (spinning) return;
    const k = cell.dataset.bet, v = picker.v;
    if (!stake("roulette", bets, k, v)) { say("rlMsg", "Not enough bankroll for a " + fmt(v) + " chip", "lose"); return; }
    flyChipTo(picker.btn(), cell, v);
    setTimeout(() => setMarker(cell, bets[k], true), 260);
    clearHits(); update();
    say("rlMsg", fmt(sumBets(bets)) + " on the layout · spin when ready");
  }
  function take(cell) {
    if (spinning) return;
    const k = cell.dataset.bet;
    if (unstake("roulette", bets, k, picker.v)) { setMarker(cell, bets[k]); update(); const t = sumBets(bets); say("rlMsg", t ? fmt(t) + " on the layout · spin when ready" : "Place your bets"); }
  }
  function clearAll() {
    const s = sumBets(bets); if (!s) return;
    D.bank += s; bets = {}; animateBank(); onTableSet("roulette", 0); renderMarkers(); update();
  }
  function rebet() {
    if (spinning || !lastBets) return;
    const need = sumBets(lastBets);
    if (need > D.bank + sumBets(bets)) { say("rlMsg", "Not enough bankroll to repeat " + fmt(need), "lose"); return; }
    clearAll();
    for (const k in lastBets) stake("roulette", bets, k, lastBets[k]);
    renderMarkers(); clearHits(); update(); say("rlMsg", "Same bets again · " + fmt(need));
  }
  function dbl() {
    if (spinning) return;
    const s = sumBets(bets); if (!s || s > D.bank) return;
    for (const k of Object.keys(bets)) stake("roulette", bets, k, bets[k]);
    cells().forEach(c => setMarker(c, bets[c.dataset.bet], true)); update(); say("rlMsg", "Doubled · " + fmt(sumBets(bets)) + " on the layout");
  }
  function animateSpin(index, dur) {
    anims.forEach(a => a.cancel()); anims = [];
    const rotor = $("rlRotor"), ballG = $("rlBallG"), ball = $("rlBall");
    const base = rotorDeg + 720;
    const want = ((-index * STEP) % 360 + 360) % 360;
    const target = base + ((want - (base % 360)) + 360) % 360;
    const raw = ballDeg - 360 * 5, bTarget = raw - (((raw % 360) + 360) % 360);
    anims.push(rotor.animate([{ transform: `rotate(${rotorDeg}deg)` }, { transform: `rotate(${target}deg)` }], { duration: dur, easing: "cubic-bezier(.15,.55,.2,1)", fill: "forwards" }));
    anims.push(ballG.animate([{ transform: `rotate(${ballDeg}deg)` }, { transform: `rotate(${bTarget}deg)` }], { duration: dur, easing: "cubic-bezier(.2,.6,.25,1)", fill: "forwards" }));
    const y0 = ballIn ? DROP : 0;
    anims.push(ball.animate([
      { transform: `translateY(${y0}px)` }, { transform: "translateY(0px)", offset: .06 }, { transform: "translateY(0px)", offset: .64 },
      { transform: `translateY(${DROP - 4}px)`, offset: .79 }, { transform: `translateY(${DROP - 15}px)`, offset: .86 }, { transform: `translateY(${DROP}px)`, offset: .93 }, { transform: `translateY(${DROP}px)` }
    ], { duration: dur, fill: "forwards" }));
    rotorDeg = target; ballDeg = bTarget; ballIn = true;
    return wait(dur);
  }
  async function spin() {
    if (spinning) return;
    const total = sumBets(bets);
    if (!total) { say("rlMsg", "Place a bet on the layout first"); return; }
    spinning = true; lastBets = { ...bets }; clearHits(); update();
    $("rlBoard").querySelectorAll(".cover").forEach(x => x.classList.remove("cover"));
    const ce = $("rlCenter"); ce.textContent = ""; ce.className = "rl-center";
    say("rlMsg", "No more bets…");
    const n = ORDER[Math.floor(Math.random() * 37)];
    await animateSpin(ORDER.indexOf(n), 4200 + Math.random() * 500);
    let ret = 0; const winners = [];
    for (const k in bets) if (covers(k, n)) { ret += bets[k] * (PAY(k) + 1); winners.push(k); }
    D.bank += ret; const net = ret - total;
    onTableSet("roulette", 0); recordRound("roulette", total, net, winners.some(k => k[0] === "n") ? ["rl_straight"] : []); animateBank();
    const c = colorOf(n);
    ce.textContent = n; ce.className = "rl-center show " + c;
    $("rlBoard").querySelector(`[data-bet="n${n}"]`).classList.add("hit");
    cells().forEach(x => { const m = x.querySelector(".bchip"); if (m) m.classList.add(winners.includes(x.dataset.bet) ? "won" : "lost"); });
    hist.unshift(n); if (hist.length > 14) hist.length = 14; renderHist();
    if (ret) $("rlLastWin").textContent = fmt(ret);
    say("rlMsg", `${n} ${{ r: "red", k: "black", g: "green" }[c]} · ${netText(net, ret, total)}`, toneOf(net));
    if (net > 0) spawnConfetti(net >= total * 10);
    brag("Roulette", net, total, `${n} ${{ r: "red", k: "black", g: "green" }[c]}`);
    await wait(1600);
    bets = {}; renderMarkers(); spinning = false; update();
  }
  function reset() { bets = {}; lastBets = null; hist = []; renderMarkers(); renderHist(); clearHits(); $("rlCenter").textContent = ""; $("rlLastWin").textContent = "–"; say("rlMsg", "Place your bets"); update(); }
  function init() {
    picker = makePicker("rlPick", null, { hint: "Tap the layout to place it" });
    buildWheel(); buildBoard(); renderHist();
    $("rlSpin").onclick = spin; $("rlClear").onclick = () => { clearAll(); say("rlMsg", "Layout cleared"); };
    $("rlRebet").onclick = rebet; $("rlDouble").onclick = dbl;
    update();
  }
  return { init, render: update, spin, reset, busy: () => spinning };
})();

/* ================= SLOTS ================= */
const SL = (() => {
  const COUNTS = { cherry: 4, star: 6, bell: 5, diamond: 4, bar: 3, seven: 2, blank: 7 };
  const PAYS = { seven: 300, bar: 100, diamond: 50, bell: 30, star: 16, cherry: 15 };
  const NAMES = { seven: "sevens", bar: "bars", diamond: "diamonds", bell: "bells", star: "stars", cherry: "cherries" };
  const seeded = seed => { let x = seed; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; };
  const REELS = [11, 23, 37].map(seed => {
    const r = seeded(seed), a = [];
    for (const s in COUNTS) for (let i = 0; i < COUNTS[s]; i++) a.push(s);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  });
  const L = REELS[0].length;
  let stops = [3, 9, 17], spinning = false, picker, spins = 0, auto = false, autoTimer = null;
  const symHTML = s => `<div class="sym" data-s="${s}"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#s-${s}"/></svg></div>`;
  const at = (r, i) => REELS[r][((i % L) + L) % L];
  function setReel(r, stop) {
    const strip = $("reel" + r).firstElementChild;
    strip.style.transition = "none"; strip.style.transform = "translateY(0)";
    strip.innerHTML = [-1, 0, 1].map(d => symHTML(at(r, stop + d))).join("");
  }
  function spinReel(r, from, to, dur) {
    const reel = $("reel" + r), strip = reel.firstElementChild, h = reel.offsetHeight / 3;
    const d = ((from - to) % L + L) % L, N = 3 + d + (1 + r) * L;
    let html = ""; for (let j = 0; j < N; j++) html += symHTML(at(r, to - 1 + j));
    strip.style.transition = "none"; strip.innerHTML = html; strip.style.transform = `translateY(${-(N - 3) * h}px)`;
    void strip.offsetHeight;
    reel.classList.add("spinning");
    strip.style.transition = `transform ${dur}ms cubic-bezier(.2,.62,.25,1.05)`;
    strip.style.transform = "translateY(0)";
    setTimeout(() => reel.classList.remove("spinning"), dur * .72);
    return new Promise(res => setTimeout(() => { setReel(r, to); res(); }, dur + 40));
  }
  function payout(line) {
    const [a, b, c] = line;
    if (a === b && b === c && a !== "blank") return { mult: PAYS[a], key: a };
    const ch = line.filter(s => s === "cherry").length;
    if (ch === 2) return { mult: 3, key: "ch2" };
    if (ch === 1) return { mult: 1, key: "ch1" };
    return { mult: 0, key: null };
  }
  const icon = s => `<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#s-${s}"/></svg>`;
  function buildPay() {
    let h = "";
    for (const s of ["seven", "bar", "diamond", "bell", "star", "cherry"]) h += `<div data-key="${s}"><span class="icons">${icon(s) + icon(s) + icon(s)}</span><b>${PAYS[s]}×</b></div>`;
    h += `<div data-key="ch2"><span class="icons">${icon("cherry") + icon("cherry")}&nbsp;any two</span><b>3×</b></div>`;
    h += `<div data-key="ch1"><span class="icons">${icon("cherry")}&nbsp;any one</span><b>1×</b></div>`;
    $("slPay").innerHTML = h;
  }
  function countUp(el, to) {
    const t0 = performance.now(), dur = to ? 700 : 1;
    el.classList.toggle("pos", to > 0);
    const step = t => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function clearWin() {
    $("slWindow").classList.remove("win");
    document.querySelectorAll(".reel.winning").forEach(r => r.classList.remove("winning"));
    $("slPay").querySelectorAll(".hit").forEach(x => x.classList.remove("hit"));
  }
  function update() {
    $("slSpin").disabled = spinning;
    $("slSpin").textContent = auto ? (spinning ? "Auto…" : "Spin") : "Spin";
    if (!spinning) $("slBet").textContent = fmt(picker.v);
  }
  function stopAuto() { auto = false; $("slAuto").checked = false; if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; } update(); }
  async function spin() {
    if (spinning) return;
    const bet = picker.v;
    if (D.bank < bet) { say("slMsg", "Not enough bankroll for a " + fmt(bet) + " spin", "lose"); stopAuto(); return; }
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    spinning = true; clearWin(); update();
    D.bank -= bet; animateBank(); onTableSet("slots", bet);
    $("slBet").textContent = fmt(bet);
    say("slMsg", "Good luck…");
    const to = [0, 1, 2].map(() => Math.floor(Math.random() * L));
    await Promise.all([0, 1, 2].map(r => spinReel(r, stops[r], to[r], 1050 + r * 430 + Math.random() * 120)));
    stops = to;
    const line = to.map((s, r) => at(r, s));
    const { mult, key } = payout(line);
    const ret = bet * mult, net = ret - bet;
    D.bank += ret; onTableSet("slots", 0); recordRound("slots", bet, net, key === "bar" ? ["sl_bars"] : key === "seven" ? ["sl_sevens"] : []); animateBank();
    spins++; $("slSpins").textContent = spins;
    countUp($("slWin"), ret);
    if (mult) {
      $("slWindow").classList.add("win");
      line.forEach((s, r) => { if (key === s || ((key === "ch1" || key === "ch2") && s === "cherry")) $("reel" + r).classList.add("winning"); });
      const row = $("slPay").querySelector(`[data-key="${key}"]`); if (row) row.classList.add("hit");
    }
    if (key === "seven") say("slMsg", `Jackpot. Three sevens pay ${fmt(ret)}`, "bj");
    else if (mult >= 15) say("slMsg", `Three ${NAMES[key]} pay ${fmt(ret)}`, "win");
    else if (key === "ch2") say("slMsg", `Two cherries pay ${fmt(ret)}`, "win");
    else if (key === "ch1") say("slMsg", "One cherry gives your bet back", "push");
    else say("slMsg", "No win this time");
    if (mult >= 30) { const m = $("slMachine"); m.classList.add("hot"); setTimeout(() => m.classList.remove("hot"), 2600); spawnConfetti(true); }
    else if (mult >= 15) spawnConfetti(false);
    if (key === "seven") brag("Slots", net, bet, "Jackpot: three sevens", true);
    else brag("Slots", net, bet, "Three " + (NAMES[key] || "of a kind"));
    spinning = false; update();
    if (auto) autoTimer = setTimeout(() => { autoTimer = null; if (auto && !$("viewSlots").hidden) spin(); }, mult >= 15 ? 2000 : 1000);
  }
  function reset() { stopAuto(); spins = 0; $("slSpins").textContent = "0"; $("slWin").textContent = "$0"; $("slWin").classList.remove("pos"); clearWin(); say("slMsg", "Pick a bet and spin"); update(); }
  function render() { update(); if (auto && !spinning && !autoTimer) autoTimer = setTimeout(() => { autoTimer = null; if (auto && !$("viewSlots").hidden) spin(); }, 700); }
  function init() {
    picker = makePicker("slPick", () => update(), { title: "Bet per spin", hint: "" });
    buildPay(); [0, 1, 2].forEach(r => setReel(r, stops[r]));
    $("slSpin").onclick = spin;
    $("slAuto").onchange = () => { auto = $("slAuto").checked; if (!auto && autoTimer) { clearTimeout(autoTimer); autoTimer = null; } update(); if (auto && !spinning) spin(); };
    update();
  }
  return { init, render, spin, reset, busy: () => spinning };
})();

/* ================= BACCARAT ================= */
const BC = (() => {
  let shoe = [], bets = {}, lastBets = null, dealing = false, picker, road = [], counts = { P: 0, B: 0, T: 0 }, p = [], b = [];
  const NAME = { P: "Player", B: "Banker", T: "Tie" };
  function newShoe() {
    const s = [];
    for (let d = 0; d < 8; d++) for (const [suit, red] of SUITS) for (const r of RANKS) s.push({ r, suit, red });
    for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
    return s;
  }
  const bv = c => c.r === "A" ? 1 : ["10", "J", "Q", "K"].includes(c.r) ? 0 : +c.r;
  const tot = h => h.reduce((a, c) => a + bv(c), 0) % 10;
  function drawB() {
    if (shoe.length < 52) { shoe = newShoe(); const sh = $("bcShoe"); sh.classList.remove("shuffle"); void sh.offsetWidth; sh.classList.add("shuffle"); }
    const c = shoe.pop(); $("bcShoeCount").textContent = shoe.length + " left"; return c;
  }
  async function give(side) {
    const c = drawB(), hand = side === "P" ? p : b; hand.push(c);
    placeCard(side === "P" ? "bcPlayer" : "bcBanker", c, false, "bcShoe");
    const t = $(side === "P" ? "bcPTotal" : "bcBTotal"); t.textContent = tot(hand); bump(t);
    await wait(320 + Math.random() * 70);
    return c;
  }
  const spots = () => document.querySelectorAll("#viewBaccarat .bspot");
  function renderMarkers() { spots().forEach(s => { const k = s.dataset.bet; setMarker(s, bets[k]); s.querySelector(".amt").textContent = bets[k] ? fmt(bets[k]) : ""; }); }
  function renderRoad() {
    $("bcBead").innerHTML = road.map(r => `<i class="${r}">${r}</i>`).join("");
    $("bcCountP").textContent = counts.P; $("bcCountB").textContent = counts.B; $("bcCountT").textContent = counts.T;
    const el = $("bcBead"); el.scrollLeft = el.scrollWidth;
  }
  function update() {
    const s = sumBets(bets);
    spots().forEach(x => x.classList.toggle("locked", dealing));
    $("bcClear").disabled = dealing || !s;
    $("bcRebet").disabled = dealing || !lastBets || sumBets(lastBets) > D.bank + s;
    $("bcDeal").disabled = dealing || !s;
  }
  function place(spot) {
    if (dealing) return;
    const k = spot.dataset.bet, v = picker.v;
    if (!stake("baccarat", bets, k, v)) { say("bcMsg", "Not enough bankroll for a " + fmt(v) + " chip", "lose"); return; }
    flyChipTo(picker.btn(), spot, v);
    setTimeout(() => { setMarker(spot, bets[k], true); spot.querySelector(".amt").textContent = bets[k] ? fmt(bets[k]) : ""; }, 260);
    spots().forEach(x => x.classList.remove("win"));
    update(); say("bcMsg", fmt(sumBets(bets)) + " on the table · deal when ready");
  }
  function take(spot) { if (dealing) return; if (unstake("baccarat", bets, spot.dataset.bet, picker.v)) { renderMarkers(); update(); const t = sumBets(bets); say("bcMsg", t ? fmt(t) + " on the table · deal when ready" : "Back Player, Banker or Tie"); } }
  function clearAll() { const s = sumBets(bets); if (!s) return; D.bank += s; bets = {}; animateBank(); onTableSet("baccarat", 0); renderMarkers(); update(); }
  function rebet() {
    if (dealing || !lastBets) return;
    const need = sumBets(lastBets);
    if (need > D.bank + sumBets(bets)) { say("bcMsg", "Not enough bankroll to repeat " + fmt(need), "lose"); return; }
    clearAll(); for (const k in lastBets) stake("baccarat", bets, k, lastBets[k]);
    renderMarkers(); update(); say("bcMsg", "Same bets again · " + fmt(need));
  }
  async function deal() {
    if (dealing) return;
    const total = sumBets(bets);
    if (!total) { say("bcMsg", "Place a bet on Player, Banker or Tie"); return; }
    dealing = true; lastBets = { ...bets }; update();
    p = []; b = [];
    $("bcPlayer").innerHTML = ""; $("bcBanker").innerHTML = ""; $("bcPlayer").className = "hand"; $("bcBanker").className = "hand";
    $("bcPside").classList.remove("won"); $("bcBside").classList.remove("won");
    $("bcPTotal").textContent = "–"; $("bcBTotal").textContent = "–";
    spots().forEach(x => x.classList.remove("win"));
    say("bcMsg", "Dealing…");
    await give("P"); await give("B"); await give("P"); await give("B");
    let pt = tot(p), bt = tot(b), note = "";
    if (pt >= 8 || bt >= 8) note = "natural " + Math.max(pt, bt);
    else {
      let p3 = null;
      if (pt <= 5) { say("bcMsg", "Player draws a third card…"); await wait(260); p3 = await give("P"); pt = tot(p); }
      const v = p3 ? bv(p3) : null;
      const bankerDraws = p3 === null ? bt <= 5 : (bt <= 2 || (bt === 3 && v !== 8) || (bt === 4 && v >= 2 && v <= 7) || (bt === 5 && v >= 4 && v <= 7) || (bt === 6 && (v === 6 || v === 7)));
      if (bankerDraws) { say("bcMsg", "Banker draws a third card…"); await wait(260); await give("B"); bt = tot(b); }
    }
    const res = pt > bt ? "P" : bt > pt ? "B" : "T";
    let ret = 0;
    if (res === "P") ret += (bets.player || 0) * 2;
    if (res === "B") ret += Math.floor((bets.banker || 0) * 1.95);
    if (res === "T") ret += (bets.tie || 0) * 9 + (bets.player || 0) + (bets.banker || 0);
    D.bank += ret; const net = ret - total;
    onTableSet("baccarat", 0); recordRound("baccarat", total, net, res === "T" && bets.tie ? ["bc_tie"] : []); animateBank();
    road.push(res); if (road.length > 72) road.splice(0, road.length - 72); counts[res]++; renderRoad();
    const winKey = { P: "player", B: "banker", T: "tie" }[res];
    if (res !== "T") { $(res === "P" ? "bcPside" : "bcBside").classList.add("won"); $(res === "P" ? "bcPlayer" : "bcBanker").classList.add("glow-win"); }
    spots().forEach(x => { const m = x.querySelector(".bchip"); const k = x.dataset.bet; if (k === winKey) x.classList.add("win"); if (m && k === winKey) m.classList.add("won"); else if (m && !(res === "T" && k !== "tie")) m.classList.add("lost"); });
    const head = res === "T" ? `Tie at ${pt}` : `${NAME[res]} wins ${Math.max(pt, bt)} to ${Math.min(pt, bt)}`;
    say("bcMsg", `${head}${note ? " · " + note : ""} · ${netText(net, ret, total)}`, toneOf(net));
    if (net > 0) spawnConfetti(net >= total * 5);
    brag("Baccarat", net, total, head);
    await wait(1500);
    bets = {}; renderMarkers(); dealing = false; update();
  }
  function reset() { bets = {}; lastBets = null; road = []; counts = { P: 0, B: 0, T: 0 }; renderMarkers(); renderRoad(); say("bcMsg", "Back Player, Banker or Tie"); update(); }
  function init() {
    picker = makePicker("bcPick", null, { hint: "Tap Player, Banker or Tie" });
    shoe = newShoe(); $("bcShoeCount").textContent = shoe.length + " left";
    spots().forEach(s => { s.onclick = () => place(s); s.oncontextmenu = e => { e.preventDefault(); take(s); }; holdToRemove(s, () => take(s)); });
    $("bcDeal").onclick = deal; $("bcClear").onclick = () => { clearAll(); say("bcMsg", "Bets cleared"); }; $("bcRebet").onclick = rebet;
    renderRoad(); update();
  }
  return { init, render: update, deal, reset, busy: () => dealing };
})();

/* ================= CRAPS ================= */
const CR = (() => {
  const ODDS = { 4: 2, 10: 2, 5: 1.5, 9: 1.5, 6: 1.2, 8: 1.2 };
  const NAME = { pass: "Pass Line", dpass: "Don't Pass", odds: "Pass Odds", field: "Field", any7: "Any Seven" };
  let bets = {}, point = null, rolling = false, picker, hist = [], hot = 0;
  const spots = () => document.querySelectorAll("#viewCraps .bspot");
  function blocked(k) {
    if (rolling) return "The dice are still rolling";
    if ((k === "pass" || k === "dpass") && point !== null) return "Line bets go down on the come-out roll";
    if (k === "odds" && point === null) return "Odds open once a point is set";
    if (k === "odds" && !bets.pass) return "Odds back a Pass Line bet";
    return null;
  }
  const removable = k => k === "field" || k === "any7" || k === "odds" || point === null;
  function renderMarkers() { spots().forEach(s => { const k = s.dataset.bet; setMarker(s, bets[k]); s.querySelector(".amt").textContent = bets[k] ? fmt(bets[k]) : ""; }); }
  function renderPuck() {
    document.querySelectorAll("#crPoints .puck").forEach(x => x.remove());
    document.querySelectorAll("#crPoints div").forEach(x => x.classList.toggle("is-point", +x.dataset.pt === point));
    const host = document.querySelector(`#crPoints [data-pt="${point === null ? "off" : point}"]`);
    const pk = document.createElement("span"); pk.className = "puck " + (point === null ? "off" : "on"); pk.textContent = point === null ? "OFF" : "ON";
    host.appendChild(pk);
  }
  function renderHist() {
    $("crHist").innerHTML = hist.length ? hist.map(t => `<span class="n${t === 7 ? " seven" : ""}">${t}</span>`).join("") : '<span class="empty-h">Recent rolls appear here</span>';
  }
  function update() {
    spots().forEach(s => { const k = s.dataset.bet; s.classList.toggle("locked", rolling); s.classList.toggle("off", !bets[k] && !!blocked(k) && !rolling); });
    $("crRoll").disabled = rolling || !sumBets(bets);
    $("crClear").disabled = rolling || !Object.keys(bets).some(removable);
  }
  function place(spot) {
    const k = spot.dataset.bet, why = blocked(k);
    if (why) { say("crMsg", why); return; }
    let v = picker.v;
    if (k === "odds") {
      const room = bets.pass * 3 - (bets.odds || 0);
      if (room <= 0) { say("crMsg", "Odds are capped at 3× your Pass Line bet"); return; }
      v = Math.min(v, room);
    }
    if (!stake("craps", bets, k, v)) { say("crMsg", "Not enough bankroll for a " + fmt(v) + " chip", "lose"); return; }
    flyChipTo(picker.btn(), spot, v);
    setTimeout(() => { setMarker(spot, bets[k], true); spot.querySelector(".amt").textContent = bets[k] ? fmt(bets[k]) : ""; }, 260);
    update(); say("crMsg", `${fmt(bets[k])} on ${NAME[k]} · roll when ready`);
  }
  function take(spot) {
    if (rolling) return;
    const k = spot.dataset.bet;
    if (!removable(k)) { say("crMsg", "Line bets stay up until the point is decided"); return; }
    if (unstake("craps", bets, k, picker.v)) { renderMarkers(); update(); say("crMsg", bets[k] ? `${fmt(bets[k])} on ${NAME[k]}` : `${NAME[k]} bet taken down`); }
  }
  function takeDown() {
    if (rolling) return;
    let back = 0; for (const k of Object.keys(bets)) if (removable(k)) back += unstake("craps", bets, k, bets[k]);
    renderMarkers(); update();
    say("crMsg", back ? (point === null ? "Bets taken down · " + fmt(back) + " back" : "Odds and one-roll bets down · line bets stay up") : "Nothing to take down");
  }
  async function tumble(f1, f2) {
    const a = $("die1"), b = $("die2"), dur = 1000;
    const flick = setInterval(() => { a.dataset.f = 1 + Math.floor(Math.random() * 6); b.dataset.f = 1 + Math.floor(Math.random() * 6); }, 70);
    const tiltA = (Math.random() * 24 - 12).toFixed(1), tiltB = (Math.random() * 24 - 12).toFixed(1);
    const kf = (dx, rot, tilt) => [
      { transform: `translate(${dx}px, -34px) rotate(${rot}deg)` }, { transform: `translate(${dx * .35}px, 10px) rotate(${rot * .4}deg)`, offset: .55 },
      { transform: `translate(${dx * .08}px, -8px) rotate(${rot * .1}deg)`, offset: .78 }, { transform: `translate(0, 0) rotate(${tilt}deg)` }];
    a.style.transform = `rotate(${tiltA}deg)`; b.style.transform = `rotate(${tiltB}deg)`;
    a.animate(kf(-340, -720, tiltA), { duration: dur, easing: "cubic-bezier(.2,.7,.3,1)" });
    b.animate(kf(-280, 560, tiltB), { duration: dur + 90, easing: "cubic-bezier(.2,.7,.3,1)" });
    await wait(dur * .8); clearInterval(flick); a.dataset.f = f1; b.dataset.f = f2; await wait(dur * .2 + 140);
  }
  async function roll() {
    if (rolling) return;
    if (!sumBets(bets)) { say("crMsg", point === null ? "Place a Pass Line bet to come out" : "Place a bet before you roll"); return; }
    rolling = true; update();
    const d1 = 1 + Math.floor(Math.random() * 6), d2 = 1 + Math.floor(Math.random() * 6), t = d1 + d2;
    $("crRollTotal").textContent = ""; say("crMsg", point === null ? "Coming out…" : "Shooter rolls…");
    await tumble(d1, d2);
    const rt = $("crRollTotal"); rt.textContent = t; rt.animate([{ transform: "translateY(-50%) scale(.5)", opacity: 0 }, { transform: "translateY(-50%) scale(1)", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" });
    let ret = 0, resolved = 0; const won = [], lost = [];
    const settle = (k, mult) => {
      const a = bets[k] || 0; if (!a) return;
      resolved += a;
      if (mult > 0) { ret += Math.round(a * (mult + 1)); won.push(k); } else if (mult === 0) ret += a; else lost.push(k);
      delete bets[k];
    };
    if (bets.field) settle("field", t === 2 ? 2 : t === 12 ? 3 : [3, 4, 9, 10, 11].includes(t) ? 1 : -1);
    if (bets.any7) settle("any7", t === 7 ? 4 : -1);
    let head; const ev = [];
    if (point === null) {
      if (t === 7 || t === 11) { settle("pass", 1); settle("dpass", -1); head = `${t} · natural, Pass Line wins`; }
      else if (t === 2 || t === 3 || t === 12) { settle("pass", -1); settle("dpass", t === 12 ? 0 : 1); head = `${t} · craps${t === 12 ? ", Don't Pass pushes" : ""}`; }
      else { point = t; head = `Point is ${t}`; }
    } else if (t === point) { settle("pass", 1); settle("odds", ODDS[point]); settle("dpass", -1); head = `${t} · point made`; point = null; hot++; if (won.includes("pass")) ev.push("cr_point"); if (hot >= 3 && won.includes("pass")) ev.push("cr_hot3"); }
    else if (t === 7) { settle("pass", -1); settle("odds", -1); settle("dpass", 1); head = "Seven out"; point = null; hot = 0; }
    else head = `${t} · the point is still ${point}`;
    D.bank += ret; const net = ret - resolved;
    if (resolved) recordRound("craps", resolved, net, ev);
    onTableSet("craps", sumBets(bets)); animateBank();
    hist.unshift(t); if (hist.length > 16) hist.length = 16; renderHist();
    renderPuck();
    spots().forEach(s => { const m = s.querySelector(".bchip"), k = s.dataset.bet; if (!m) return; if (won.includes(k)) m.classList.add("won"); else if (lost.includes(k)) m.classList.add("lost"); });
    say("crMsg", head + (resolved ? " · " + (net > 0 ? "you win " + fmt(net) : net < 0 ? "you lose " + fmt(-net) : "you break even") : ""), resolved ? toneOf(net) : "");
    if (net > 0) spawnConfetti(net >= resolved * 3);
    brag("Craps", net, resolved, head);
    await wait(950);
    renderMarkers(); rolling = false; update();
  }
  function reset() { bets = {}; point = null; hist = []; renderMarkers(); renderPuck(); renderHist(); $("crRollTotal").textContent = ""; say("crMsg", "Coming out · place a Pass Line bet"); update(); }
  function init() {
    picker = makePicker("crPick", null, { hint: "Tap a bet to place it" });
    spots().forEach(s => { s.onclick = () => place(s); s.oncontextmenu = e => { e.preventDefault(); take(s); }; holdToRemove(s, () => take(s)); });
    $("crRoll").onclick = roll; $("crClear").onclick = takeDown;
    renderPuck(); renderHist(); update();
  }
  return { init, render: update, roll, reset, busy: () => rolling };
})();
const GAMES = [RL, SL, BC, CR];

window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
