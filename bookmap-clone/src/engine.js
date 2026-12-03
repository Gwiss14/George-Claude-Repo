// Records the book into heatmap columns, plus trades, volume and CVD.
export class Engine {
  constructor(feed, { levels = 4096, maxCols = 6000, colMs = 250 } = {}) {
    this.feed = feed; this.tick = feed.tick; this.L = levels; this.maxCols = maxCols; this.colMs = colMs;
    this.cols = []; this.trades = []; this.clock = null; this.base = null; this.cvd = 0;
    this.acc = { buy: 0, sell: 0 }; this.book = { bids: [], asks: [], bestBid: 0, bestAsk: 1 };
    feed.onTrade = (idx, size, side) => this.addTrade(idx, size, side);
  }
  addTrade(idx, size, side, t = this.clock ?? Date.now()) {
    this.trades.push({ t, p: idx, size, side });
    this.acc[side] += size;
    this.cvd += side === 'buy' ? size : -size;
  }
  // Traded volume by price over the retained window, with point of control and 70% value area.
  profile() {
    const key = this.trades.length + ':' + (this.trades[0] ? this.trades[0].t : 0);
    if (this._pk === key) return this._pv;
    const rows = new Map(); let total = 0;
    for (const t of this.trades) {
      const k = Math.round(t.p), r = rows.get(k) || { buy: 0, sell: 0 };
      r[t.side] += t.size; total += t.size; rows.set(k, r);
    }
    let poc = null, max = 0;
    for (const [k, r] of rows) if (r.buy + r.sell > max) { max = r.buy + r.sell; poc = k; }
    let lo = poc, hi = poc;
    if (poc !== null) {
      let acc = max; const vol = (k) => { const r = rows.get(k); return r ? r.buy + r.sell : 0; };
      while (acc < total * 0.7) {
        const up = vol(hi + 1) + vol(hi + 2), dn = vol(lo - 1) + vol(lo - 2);
        if (!up && !dn) break;
        if (up >= dn) { hi++; acc += vol(hi); } else { lo--; acc += vol(lo); }
      }
    }
    return (this._pk = key, this._pv = { rows, max, poc, vah: hi, val: lo, total });
  }
  // Footprint candles: trades bucketed in time, with sell/buy volume at every price.
  footprint(intervalMs) {
    const key = intervalMs + ':' + this.trades.length + ':' + (this.trades[0] ? this.trades[0].t : 0);
    if (this._fk === key) return this._fv;
    const map = new Map();
    for (const t of this.trades) {
      const start = Math.floor(t.t / intervalMs) * intervalMs;
      let c = map.get(start);
      if (!c) map.set(start, (c = { t: start, rows: new Map(), open: t.p, high: t.p, low: t.p, close: t.p, buy: 0, sell: 0, maxCell: 0, poc: t.p }));
      const k = Math.round(t.p), r = c.rows.get(k) || { buy: 0, sell: 0 };
      r[t.side] += t.size; c.rows.set(k, r); c[t.side] += t.size;
      c.high = Math.max(c.high, t.p); c.low = Math.min(c.low, t.p); c.close = t.p;
      const tot = r.buy + r.sell; if (tot > c.maxCell) { c.maxCell = tot; c.poc = k; }
    }
    return (this._fk = key, this._fv = [...map.values()].sort((a, b) => a.t - b.t));
  }
  snapshot(t = Date.now()) {
    const book = (this.book = this.feed.getBook());
    if (!book.bids.length || !book.asks.length) return null;
    const mid = (book.bestBid + book.bestAsk) / 2;
    if (this.base === null || mid - this.base < 500 || this.base + this.L - mid < 500) this.base = Math.round(mid - this.L / 2);
    const lq = new Float32Array(this.L), base = this.base;
    for (const [k, v] of book.bids) { const j = k - base; if (j >= 0 && j < this.L) lq[j] = v; }
    for (const [k, v] of book.asks) { const j = k - base; if (j >= 0 && j < this.L) lq[j] = v; }
    const col = { t, base, lq, bid: book.bestBid, ask: book.bestAsk, buy: this.acc.buy, sell: this.acc.sell, cvd: this.cvd };
    this.acc = { buy: 0, sell: 0 };
    this.cols.push(col);
    if (this.cols.length > this.maxCols) this.cols.shift();
    const cutoff = t - this.maxCols * this.colMs;
    while (this.trades.length && this.trades[0].t < cutoff) this.trades.shift();
    return col;
  }
}
