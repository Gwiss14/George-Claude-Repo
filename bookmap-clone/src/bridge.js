// Connect any broker/vendor (Databento, IB, Rithmic, Polygon, CQG...) through a tiny
// WebSocket JSON protocol. Your relay sends:
//   {"type":"book","bids":[[price,size],...],"asks":[[price,size],...]}   (full snapshot, any rate)
//   {"type":"trade","price":6050.25,"size":3,"side":"buy"|"sell"}          (side = aggressor)
export class BridgeFeed {
  constructor({ url, tick }) {
    this.url = url; this.tick = tick; this.name = 'BRIDGE ' + url;
    this.bookRaw = { bids: [], asks: [] }; this.onTrade = () => {}; this.onStatus = () => {};
  }
  start() {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(this.url);
      this.ws.onopen = () => { this.onStatus('live'); res(); };
      this.ws.onerror = () => rej(new Error('bridge connection failed'));
      this.ws.onclose = () => { this.onStatus('reconnecting'); if (!this.stopped) setTimeout(() => this.start().catch(() => {}), 2000); };
      this.ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === 'book') this.bookRaw = m;
        else if (m.type === 'trade') this.onTrade(m.price / this.tick, m.size, m.side);
      };
    });
  }
  stop() { this.stopped = true; this.ws && this.ws.close(); }
  getBook() {
    const agg = (rows) => {
      const o = new Map();
      for (const [p, q] of rows) { const k = Math.round(p / this.tick); o.set(k, (o.get(k) || 0) + q); }
      return [...o];
    };
    const bids = agg(this.bookRaw.bids || []), asks = agg(this.bookRaw.asks || []);
    if (!bids.length || !asks.length) return { bids, asks, bestBid: 0, bestAsk: 1 };
    return { bids, asks, bestBid: Math.max(...bids.map((x) => x[0])), bestAsk: Math.min(...asks.map((x) => x[0])) };
  }
}
