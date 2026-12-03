// Simulated market: a persistent limit order book with walls, spoofing-style
// pulls, an iceberg, and aggressive market orders. Units are tick indices.
export class SimFeed {
  constructor({ tick = 0.5, start = 65000, seed = 7, scale = 1, name = 'SIM' } = {}) {
    this.tick = tick; this.scale = scale;
    this.name = name;
    this.mid = start / tick;
    this.levels = new Map();
    this.iceberg = null;
    this.onTrade = () => {};
    let s = seed >>> 0;
    this.rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    this.gauss = () => Math.sqrt(-2 * Math.log(this.rnd() + 1e-9)) * Math.cos(6.2831853 * this.rnd());
    for (let i = -700; i <= 700; i++) this.levels.set(Math.round(this.mid) + i, this.baseSize());
    for (let i = 0; i < 14; i++) this.spawnWall();
    this.timer = null;
  }
  baseSize() { return Math.exp(this.gauss() * 0.8) * 3; }
  bestBid() { return Math.floor(this.mid); }
  bestAsk() { return this.bestBid() + 1; }
  spawnWall() {
    const off = Math.round((this.rnd() * 2 - 1) * 450);
    if (Math.abs(off) < 4) return;
    this.levels.set(Math.round(this.mid) + off, 60 + this.rnd() * 240);
  }
  start() { this.timer = setInterval(() => this.step(), 100); }
  stop() { clearInterval(this.timer); }
  step() {
    const r = this.rnd, mi = Math.round(this.mid);
    // churn: random adds / cancels, more near the touch
    for (let i = 0; i < 60; i++) {
      const off = Math.round(this.gauss() * 120);
      const k = mi + off;
      const cur = this.levels.get(k) || 0;
      const next = r() < 0.5 ? cur * (0.55 + r() * 0.5) : cur + this.baseSize() * r();
      this.levels.set(k, next < 0.2 ? 0 : next);
    }
    if (r() < 0.05) this.spawnWall();
    if (r() < 0.04) { // pull a wall
      for (const [k, v] of this.levels) if (v > 80 && r() < 0.25) { this.levels.set(k, 0); break; }
    }
    if (!this.iceberg && r() < 0.01) {
      this.iceberg = { idx: r() < 0.5 ? this.bestBid() - 1 : this.bestAsk() + 1, hidden: 400 + r() * 600 };
      this.levels.set(this.iceberg.idx, 12);
    }
    // market orders, with occasional bursts (sweeps)
    const burst = r() < 0.03 ? 12 : 0;
    const n = (r() < 0.65 ? 1 : 0) + (r() < 0.3 ? 1 : 0) + burst;
    const bias = Math.sin(Date.now() / 25000) * 0.25;
    const sweepSide = r() < 0.5 + bias;
    for (let i = 0; i < n; i++) this.marketOrder(burst ? sweepSide : r() < 0.5 + bias);
    this.mid += this.gauss() * 0.15;
    // keep the book dense near the touch
    for (let i = -3; i <= 4; i++) {
      const k = this.bestBid() + i;
      if (!(this.levels.get(k) > 0)) this.levels.set(k, this.baseSize());
    }
    if (this.levels.size > 3200) {
      for (const k of this.levels.keys()) if (Math.abs(k - mi) > 800) this.levels.delete(k);
    }
  }
  marketOrder(buy) {
    let size = Math.exp(this.gauss() * 1.0) * 0.8;
    if (this.rnd() < 0.02) size *= 25;
    let remaining = size;
    while (remaining > 0) {
      const k = buy ? this.bestAsk() : this.bestBid();
      const avail = this.levels.get(k) || 0;
      const take = Math.min(avail, remaining);
      if (take > 0) this.onTrade(k, Math.max(1, Math.round(take * this.scale)), buy ? 'buy' : 'sell');
      remaining -= take;
      if (this.iceberg && this.iceberg.idx === k && this.iceberg.hidden > 0) {
        const refill = Math.min(this.iceberg.hidden, 10);
        this.iceberg.hidden -= refill;
        this.levels.set(k, avail - take + refill);
        if (this.iceberg.hidden <= 0) this.iceberg = null;
        if (remaining > 0 && take === 0) break;
        if (this.levels.get(k) > 0) break;
      } else {
        this.levels.set(k, avail - take);
      }
      if (remaining > 0 || (this.levels.get(k) || 0) <= 0) {
        this.levels.set(k, 0);
        this.mid += buy ? 1 : -1;
        if (remaining <= 0) break;
      }
    }
  }
  getBook() {
    const bb = this.bestBid(), ba = this.bestAsk();
    const bids = [], asks = [];
    for (const [k, v] of this.levels) {
      if (v <= 0) continue;
      const sv = Math.max(1, Math.round(v * this.scale));
      if (k <= bb) bids.push([k, sv]); else if (k >= ba) asks.push([k, sv]);
    }
    return { bids, asks, bestBid: bb, bestAsk: ba };
  }
}
