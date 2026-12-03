import { decimals } from './instruments.js';

// Canvas colours come from the CSS tokens so the chart and the chrome share one source.
const tok = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function readTheme() {
  const g = (n) => tok('--color-' + n);
  return { paper: g('paper'), panel: g('paper-2'), deep: g('paper-3'), ink: g('ink'), ink2: g('ink-2'), muted: g('muted'),
    rule: g('rule'), rule2: g('rule-2'), ok: g('ok'), bad: g('bad'), cool: g('cool'), accent: g('accent'),
    mono: tok('--font-outlier'), sans: tok('--font-body') };
}
let T = null;
const mono = (px, w = '') => `${w}${px}px ${T.mono}`;
const sans = (px, w = '') => `${w}${px}px ${T.sans}`;
const AXIS_W = 64, DOM_W = 176, SUB_H = 64, TIME_H = 20;

function makeLut() {
  const stops = [[0, 14, 16, 20], [0.12, 8, 30, 84], [0.3, 12, 100, 150], [0.5, 30, 160, 70], [0.7, 230, 210, 40], [0.88, 235, 90, 30], [1, 255, 245, 235]];
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255; let a = 0;
    while (a < stops.length - 2 && t > stops[a + 1][0]) a++;
    const [t0, ...c0] = stops[a], [t1, ...c1] = stops[a + 1], u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    for (let k = 0; k < 3; k++) lut[i * 3 + k] = c0[k] + (c1[k] - c0[k]) * u;
  }
  return lut;
}
const LUT = makeLut();

export class Renderer {
  constructor(canvas, engine) {
    T = readTheme(); this.cv = canvas; this.ctx = canvas.getContext('2d'); this.engine = engine;
    this.pxT = 8; this.colW = 3; this.contrast = 1; this.bubble = 1;
    this.viewC = null; this.follow = true; this.paused = false; this.frozenNow = 0;
    this.mouse = null; this.showProfile = true; this.showFootprint = false; this.fpMs = 30000; this.refLq = 20; this.refTrade = 5; this.dec = decimals(engine.tick);
    this.img = document.createElement('canvas');
  }
  resize() {
    const dpr = window.devicePixelRatio || 1, r = this.cv.getBoundingClientRect();
    this.W = r.width; this.H = r.height;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  get layout() {
    const heatW = this.W - AXIS_W - DOM_W, subs = SUB_H * 2;
    return { heatW, heatH: this.H - subs - TIME_H, volY: this.H - subs - TIME_H, cvdY: this.H - SUB_H - TIME_H, domX: this.W - DOM_W };
  }
  now() { return this.paused ? this.frozenNow : Date.now(); }
  setPaused(p) { this.paused = p; this.frozenNow = Date.now(); }
  fmt(idx) { return (idx * this.engine.tick).toFixed(this.dec); }
  draw() {
    const e = this.engine, ctx = this.ctx, { heatW, heatH, volY, cvdY, domX } = this.layout;
    ctx.fillStyle = T.deep; ctx.fillRect(0, 0, this.W, this.H);
    const cols = e.cols;
    if (!cols.length) { ctx.fillStyle = T.muted; ctx.font = sans(13, ''); ctx.fillText('Waiting for market data…', 20, 30); return; }
    const last = cols[cols.length - 1], mid = (last.bid + last.ask) / 2;
    if (this.viewC === null) this.viewC = mid;
    if (this.follow) this.viewC += (mid - this.viewC) * 0.12;
    const now = this.now(), pxT = this.pxT, colW = this.colW, colMs = e.colMs;
    const yOf = (p) => heatH / 2 - (p - this.viewC) * pxT;
    const xOf = (t) => heatW - ((now - t) / colMs) * colW;
    const hiIdx = Math.ceil(this.viewC + heatH / 2 / pxT) + 1, loIdx = Math.floor(this.viewC - heatH / 2 / pxT) - 1;
    const rows = hiIdx - loIdx + 1, n = Math.min(cols.length, Math.ceil(heatW / colW) + 2);
    const first = cols.length - n;

    // ---- heatmap
    this.img.width = n; this.img.height = rows;
    const ictx = this.img.getContext('2d'), id = ictx.createImageData(n, rows), d = id.data;
    let vmax = 1;
    for (let k = 0; k < n; k++) {
      const c = cols[first + k], off = c.base;
      for (let r = 0; r < rows; r++) {
        const j = hiIdx - r - off;
        if (j < 0 || j >= c.lq.length) continue;
        const v = c.lq[j]; if (v > vmax) vmax = v;
        const t = Math.pow(Math.min(1, v / (this.refLq / this.contrast)), 0.55);
        const li = ((t * 255) | 0) * 3, o = (r * n + k) * 4;
        if (v > 0) { d[o] = LUT[li]; d[o + 1] = LUT[li + 1]; d[o + 2] = LUT[li + 2]; d[o + 3] = 255; }
        else { d[o] = 14; d[o + 1] = 16; d[o + 2] = 20; d[o + 3] = 255; }
      }
    }
    // colour scale follows the liquidity near the touch, not the zoomed window, so zooming never re-saturates the map
    let nearMax = 1;
    for (let k = Math.max(0, cols.length - 120); k < cols.length; k++) {
      const c = cols[k], a = Math.max(0, Math.round(mid) - c.base - 150), b = Math.min(c.lq.length, Math.round(mid) - c.base + 150);
      for (let j = a; j < b; j++) if (c.lq[j] > nearMax) nearMax = c.lq[j];
    }
    this.refLq += (Math.max(8, nearMax * 0.6) - this.refLq) * 0.03;
    ictx.putImageData(id, 0, 0);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, heatW, heatH); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    const x0 = xOf(cols[first].t);
    ctx.drawImage(this.img, 0, 0, n, rows, x0, yOf(hiIdx + 0.5), n * colW, rows * pxT);

    // best bid / ask
    for (const [key, col] of [['bid', T.ok], ['ask', T.bad]]) {
      ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const c = cols[first + k], x = xOf(c.t), y = yOf(c[key] + (key === 'bid' ? 0 : 0));
        k ? (ctx.lineTo(x, y), ctx.lineTo(x + colW, y)) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // trade bubbles
    let tmax = 1; const tr = e.trades, tMin = cols[first].t;
    for (let i = tr.length - 1; !this.showFootprint && i >= 0 && tr[i].t >= tMin; i--) {
      const t = tr[i]; if (t.t > now) continue;
      tmax = Math.max(tmax, t.size);
      const x = xOf(t.t), y = yOf(t.p);
      if (y < -40 || y > heatH + 40) continue;
      const rad = Math.min(46, 2.5 + Math.sqrt(t.size / this.refTrade) * 7 * this.bubble);
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832);
      ctx.globalAlpha = 0.45; ctx.fillStyle = t.side === 'buy' ? T.ok : T.bad; ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = t.side === 'buy' ? T.ok : T.bad; ctx.lineWidth = 1; ctx.stroke();
      if (rad > 14) { ctx.fillStyle = T.ink; ctx.font = sans(10, ''); ctx.textAlign = 'center'; ctx.fillText(t.size >= 1000 ? (t.size / 1000).toFixed(1) + 'k' : Math.round(t.size), x, y + 3.5); }
    }
    this.refTrade += (Math.max(2, tmax * 0.25) - this.refTrade) * 0.02;
    // footprint candles: sell x buy volume at each price, with delta, POC and diagonal imbalances
    if (this.showFootprint) {
      const cs = e.footprint(this.fpMs), cw = (this.fpMs / colMs) * colW, gap = Math.min(6, cw * 0.06);
      let cellMax = 1; for (const c of cs) cellMax = Math.max(cellMax, c.maxCell);
      this.fpCell = (this.fpCell || cellMax) + (cellMax - (this.fpCell || cellMax)) * 0.05;
      const text = pxT >= 9 && cw >= 54, h = Math.max(1, pxT - 1);
      for (const c of cs) {
        const x0 = xOf(c.t) + gap, w = Math.min(cw, xOf(c.t) + cw - xOf(c.t)) - gap * 2;
        if (x0 + w < 0 || x0 > heatW) continue;
        const half = w / 2, up = c.close >= c.open;
        // wick + body outline
        ctx.globalAlpha = 0.82; ctx.fillStyle = T.deep; // dark backing so the numbers read over the heatmap
        ctx.fillRect(x0, yOf(c.high) - pxT / 2, w, (c.high - c.low + 1) * pxT);
        ctx.strokeStyle = up ? T.ok : T.bad; ctx.lineWidth = 1; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.moveTo(x0 + half, yOf(c.high) - pxT / 2); ctx.lineTo(x0 + half, yOf(c.low) + pxT / 2); ctx.stroke();
        for (const [k, r] of c.rows) {
          const y = yOf(k) - h / 2; if (y < -h || y > heatH) continue;
          const dn = c.rows.get(k + 1), dd = c.rows.get(k - 1);
          const floor = Math.max(3, c.maxCell * 0.25); // ignore thin prints
          const buyImb = r.buy >= floor && r.buy >= 3 * ((dd && dd.sell) || 0), sellImb = r.sell >= floor && r.sell >= 3 * ((dn && dn.buy) || 0);
          ctx.globalAlpha = 0.12 + 0.55 * Math.min(1, r.sell / this.fpCell);
          ctx.fillStyle = T.bad; ctx.fillRect(x0, y, half - 1, h);
          ctx.globalAlpha = 0.12 + 0.55 * Math.min(1, r.buy / this.fpCell);
          ctx.fillStyle = T.ok; ctx.fillRect(x0 + half + 1, y, half - 1, h);
          if (sellImb || buyImb) { ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.strokeStyle = sellImb ? T.bad : T.ok; ctx.strokeRect(sellImb ? x0 + 0.5 : x0 + half + 1.5, y + 0.5, half - 2, h - 1); }
          if (text) {
            ctx.globalAlpha = 1; ctx.font = mono(9, sellImb || buyImb ? 'bold ' : ''); ctx.fillStyle = T.ink;
            ctx.textAlign = 'right'; ctx.fillText(Math.round(r.sell), x0 + half - 4, y + h - 2);
            ctx.textAlign = 'left'; ctx.fillText(Math.round(r.buy), x0 + half + 4, y + h - 2);
          }
        }
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
        ctx.lineWidth = 1.5; ctx.strokeStyle = T.cool; ctx.strokeRect(x0 + 0.5, yOf(c.poc) - h / 2 + 0.5, w - 1, h - 1); // point of control
        const delta = c.buy - c.sell; ctx.font = mono(10, 'bold '); ctx.textAlign = 'center';
        ctx.fillStyle = delta >= 0 ? T.ok : T.bad; ctx.fillText((delta >= 0 ? '+' : '') + Math.round(delta), x0 + half, Math.max(12, yOf(c.high) - pxT / 2 - 5));
        ctx.textAlign = 'left';
      }
    }

    // volume profile: traded volume by price on the right edge of the heatmap
    if (this.showProfile) {
      const pf = e.profile();
      if (pf.poc !== null) {
        const maxW = Math.min(120, heatW * 0.22), unit = maxW / pf.max, h = Math.max(1, pxT - 1);
        for (const [k, r] of pf.rows) {
          const y = yOf(k) - h / 2; if (y < -h || y > heatH) continue;
          const inVA = k >= pf.val && k <= pf.vah, wSell = r.sell * unit, wBuy = r.buy * unit;
          ctx.globalAlpha = inVA ? 0.75 : 0.35;
          ctx.fillStyle = T.bad; ctx.fillRect(heatW - wSell, y, wSell, h);
          ctx.fillStyle = T.ok; ctx.fillRect(heatW - wSell - wBuy, y, wBuy, h);
        }
        ctx.globalAlpha = 0.7; ctx.strokeStyle = T.cool; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(0, yOf(pf.poc)); ctx.lineTo(heatW, yOf(pf.poc)); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 0.25; ctx.fillStyle = T.cool;
        ctx.fillRect(heatW - maxW - 8, yOf(pf.vah) - pxT / 2, maxW + 8, (pf.vah - pf.val + 1) * pxT); ctx.globalAlpha = 1;
        ctx.fillStyle = T.cool; ctx.font = mono(10, ''); ctx.textAlign = 'right';
        ctx.fillText('POC ' + this.fmt(pf.poc), heatW - 6, yOf(pf.poc) - 4); ctx.textAlign = 'left';
      }
    }
    ctx.restore(); ctx.textAlign = 'left';

    // ---- price axis (right of heatmap)
    ctx.fillStyle = T.panel; ctx.fillRect(heatW, 0, AXIS_W, this.H);
    ctx.font = mono(11, ''); ctx.fillStyle = T.muted;
    const step = Math.max(1, Math.ceil(18 / pxT)), stepN = step < 2 ? 1 : step < 5 ? 5 : step < 10 ? 10 : step < 25 ? 25 : 50;
    for (let p = Math.ceil(loIdx / stepN) * stepN; p <= hiIdx; p += stepN) {
      const y = yOf(p); if (y < 6 || y > heatH - 4) continue;
      ctx.fillText(this.fmt(p), heatW + 6, y + 4);
      ctx.globalAlpha = 0.35; ctx.fillStyle = T.rule; ctx.fillRect(0, y, heatW, 1); ctx.globalAlpha = 1; ctx.fillStyle = T.muted;
    }
    const tag = (p, col, txt, dy) => { const y = yOf(p) + dy; ctx.fillStyle = col; ctx.fillRect(heatW, y - 8, AXIS_W, 16); ctx.fillStyle = T.deep; ctx.font = mono(11, 'bold '); ctx.fillText(txt, heatW + 5, y + 4); };
    const sep = Math.max(0, 16 - pxT * (last.ask - last.bid)) / 2; // keep the two tags apart on a one-tick spread
    tag(last.ask, T.bad, this.fmt(last.ask), -sep); tag(last.bid, T.ok, this.fmt(last.bid), sep);

    // ---- volume + CVD sub-panels
    this.panel(0, volY, heatW, SUB_H, 'VOLUME');
    let vm = 1; for (let k = 0; k < n; k++) vm = Math.max(vm, cols[first + k].buy + cols[first + k].sell);
    for (let k = 0; k < n; k++) {
      const c = cols[first + k], x = xOf(c.t), hb = (c.buy / vm) * (SUB_H - 16), hs = (c.sell / vm) * (SUB_H - 16), base = volY + SUB_H - 2;
      ctx.fillStyle = T.ok; ctx.fillRect(x, base - hb, Math.max(1, colW - 0.5), hb);
      ctx.fillStyle = T.bad; ctx.fillRect(x, base - hb - hs, Math.max(1, colW - 0.5), hs);
    }
    this.panel(0, cvdY, heatW, SUB_H, 'CVD');
    let lo = Infinity, hi = -Infinity; for (let k = 0; k < n; k++) { const v = cols[first + k].cvd; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const rng = Math.max(1e-9, hi - lo); ctx.beginPath();
    for (let k = 0; k < n; k++) { const c = cols[first + k], x = xOf(c.t), y = cvdY + SUB_H - 8 - ((c.cvd - lo) / rng) * (SUB_H - 22); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.strokeStyle = last.cvd >= cols[first].cvd ? T.ok : T.bad; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = T.muted; ctx.font = mono(10, ''); ctx.fillText(Math.round(last.cvd).toLocaleString(), heatW + 6, cvdY + 28);

    // ---- time axis
    ctx.fillStyle = T.panel; ctx.fillRect(0, this.H - TIME_H, this.W, TIME_H);
    ctx.fillStyle = T.muted; ctx.font = mono(10, '');
    const secStep = colW >= 6 ? 15 : colW >= 3 ? 30 : 60;
    for (let s = Math.ceil((now - heatW / colW * colMs) / (secStep * 1000)) * secStep * 1000; s <= now; s += secStep * 1000) {
      const x = xOf(s); ctx.globalAlpha = 0.35; ctx.fillStyle = T.rule; ctx.fillRect(x, 0, 1, this.H - TIME_H); ctx.globalAlpha = 1;
      ctx.fillStyle = T.muted; ctx.fillText(new Date(s).toLocaleTimeString([], { hour12: false }), x - 22, this.H - 6);
    }

    // ---- DOM ladder
    ctx.fillStyle = T.panel; ctx.fillRect(domX, 0, DOM_W, this.H);
    const book = e.book, bm = new Map(), am = new Map(); let sMax = 1;
    for (const [k, v] of book.bids) { bm.set(k, v); sMax = Math.max(sMax, v); }
    for (const [k, v] of book.asks) { am.set(k, v); sMax = Math.max(sMax, v); }
    const rowH = pxT; // same scale as the heatmap so rows line up
    ctx.font = mono(11, '');
    for (let p = Math.floor(this.viewC + heatH / 2 / rowH); p >= Math.ceil(this.viewC - heatH / 2 / rowH); p--) {
      const y = yOf(p), b = bm.get(p), a = am.get(p), v = b || a;
      if (v && rowH >= 6) {
        const w = Math.min(DOM_W / 2 - 4, (v / sMax) * (DOM_W / 2 - 4) * 1.4);
        ctx.globalAlpha = 0.4; ctx.fillStyle = b ? T.ok : T.bad;
        b ? ctx.fillRect(domX + 4, y - rowH / 2, w, rowH - 1) : ctx.fillRect(domX + DOM_W - 4 - w, y - rowH / 2, w, rowH - 1);
        ctx.globalAlpha = 1;
        if (rowH >= 9) { ctx.fillStyle = T.ink2; ctx.textAlign = b ? 'left' : 'right'; ctx.fillText(Math.round(v).toLocaleString(), b ? domX + 8 : domX + DOM_W - 8, y + 4); }
      }
      if (rowH >= 9 && (p % 5 === 0 || p === last.bid || p === last.ask)) { ctx.textAlign = 'center'; ctx.fillStyle = p === last.bid ? T.ok : p === last.ask ? T.bad : T.muted; ctx.fillText(this.fmt(p), domX + DOM_W / 2, y + 4); }
    }
    ctx.textAlign = 'left'; ctx.fillStyle = T.muted; ctx.fillRect(domX, 0, 1, this.H);

    // ---- crosshair
    const m = this.mouse;
    if (m && m.x < heatW && m.y < heatH) {
      ctx.globalAlpha = 0.45; ctx.strokeStyle = T.ink2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(m.x, 0); ctx.lineTo(m.x, this.H - TIME_H); ctx.moveTo(0, m.y); ctx.lineTo(heatW, m.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      const p = Math.round(this.viewC + (heatH / 2 - m.y) / pxT), t = now - ((heatW - m.x) / colW) * colMs;
      const ci = Math.min(cols.length - 1, Math.max(0, cols.length - 1 - Math.round((now - t - (now - last.t)) / colMs)));
      const c = cols[ci], lqv = c && c.lq[p - c.base] ? Math.round(c.lq[p - c.base]).toLocaleString() : '0';
      ctx.fillStyle = T.ink; ctx.fillRect(heatW, m.y - 8, AXIS_W, 16); ctx.fillStyle = T.deep; ctx.font = mono(11, 'bold '); ctx.fillText(this.fmt(p), heatW + 5, m.y + 4);
      const label = `${this.fmt(p)}   size ${lqv}   ${((now - t) / 1000).toFixed(0)}s ago`;
      const lw = ctx.measureText(label).width + 14, lx = Math.min(m.x + 12, heatW - lw - 4);
      ctx.fillStyle = T.panel; ctx.fillRect(lx, Math.max(4, m.y - 30), lw, 20); ctx.fillStyle = T.ink; ctx.fillText(label, lx + 7, Math.max(4, m.y - 30) + 14);
    }
    if (!this.follow) { ctx.fillStyle = T.accent; ctx.font = sans(11, ''); ctx.fillText('Free scroll — double-click to follow price', 10, 18); }
    if (this.paused) { ctx.fillStyle = T.accent; ctx.font = sans(11, 'bold '); ctx.fillText('PAUSED', 10, 34); }
  }
  panel(x, y, w, h, label) {
    const c = this.ctx; c.fillStyle = T.panel; c.fillRect(x, y, w, h); c.fillStyle = T.rule; c.fillRect(x, y, w, 1);
    c.fillStyle = T.muted; c.font = sans(10, ''); c.fillText(label, x + 8, y + 12);
  }
}
