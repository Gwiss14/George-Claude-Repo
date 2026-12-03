// Optional live feed: Binance spot depth diffs + aggTrades, aggregated to `tick`.
export class BinanceFeed {
  constructor({ symbol = 'btcusdt', tick = 1, futures = true } = {}) {
    this.symbol = symbol; this.tick = tick; this.futures = futures;
    this.name = symbol.toUpperCase() + (futures ? ' PERP · BINANCE' : ' · BINANCE');
    this.bids = new Map(); this.asks = new Map();
    this.onTrade = () => {}; this.onStatus = () => {};
    this.ready = false; this.buf = []; this.lastU = 0; this.ws = null;
  }
  async start() {
    const s = this.symbol;
    this.ws = new WebSocket(`${this.futures ? 'wss://fstream.binance.com' : 'wss://stream.binance.com:9443'}/stream?streams=${s}@depth@100ms/${s}@aggTrade`);
    this.ws.onmessage = (e) => {
      const { stream, data } = JSON.parse(e.data);
      if (stream.endsWith('@aggTrade')) {
        this.onTrade(parseFloat(data.p) / this.tick, parseFloat(data.q), data.m ? 'sell' : 'buy');
      } else if (!this.ready) this.buf.push(data);
      else this.apply(data);
    };
    this.ws.onerror = () => this.onStatus('socket error');
    this.ws.onclose = () => this.onStatus('socket closed');
    await new Promise((r) => (this.ws.onopen = r));
    const snap = await (await fetch(`${this.futures ? 'https://fapi.binance.com/fapi/v1' : 'https://api.binance.com/api/v3'}/depth?symbol=${s.toUpperCase()}&limit=1000`)).json();
    this.bids.clear(); this.asks.clear();
    for (const [p, q] of snap.bids) this.bids.set(p, +q);
    for (const [p, q] of snap.asks) this.asks.set(p, +q);
    this.lastU = snap.lastUpdateId;
    for (const d of this.buf) if (d.u > this.lastU) this.apply(d);
    this.buf = []; this.ready = true; this.onStatus('live');
  }
  stop() { this.ws && this.ws.close(); }
  apply(d) {
    for (const [p, q] of d.b) +q === 0 ? this.bids.delete(p) : this.bids.set(p, +q);
    for (const [p, q] of d.a) +q === 0 ? this.asks.delete(p) : this.asks.set(p, +q);
  }
  getBook() {
    const agg = (m) => {
      const out = new Map();
      for (const [p, q] of m) { const k = Math.floor(+p / this.tick); out.set(k, (out.get(k) || 0) + q); }
      return [...out];
    };
    const bids = agg(this.bids), asks = agg(this.asks);
    if (!bids.length || !asks.length) return { bids, asks, bestBid: 0, bestAsk: 1 };
    return { bids, asks, bestBid: Math.max(...bids.map((x) => x[0])), bestAsk: Math.min(...asks.map((x) => x[0])) };
  }
}
