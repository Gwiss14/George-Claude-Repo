# Heatmap Terminal (Bookmap-style clone)

An original, framework-free canvas terminal modelled on the publicly documented
features of Bookmap: historical liquidity heatmap, trade bubbles, best bid/ask
trace, DOM ladder, volume and cumulative volume delta (CVD). No Bookmap code or
binaries were used; the feature set came from Bookmap's public docs.

## Run

```bash
npm install
npm run build
npx serve dist        # or: python3 -m http.server -d dist
npm test
```

## Instruments

| Kind | Instruments | Data |
| --- | --- | --- |
| Futures | ES, NQ, CL, GC (real tick sizes) | simulated book |
| Stocks | SPY, AAPL, NVDA, TSLA (1¢ tick) | simulated book |
| Live crypto futures | BTCUSDT, ETHUSDT perps | Binance WebSocket depth + trades (needs open internet) |
| Anything else | Custom WebSocket bridge | your broker / vendor |

CME futures and US equity depth are licensed data, with no free public feed.
To trade-read real ES or AAPL, run a small relay from Databento, Interactive
Brokers, Rithmic, CQG or Polygon that sends JSON to the bridge:

```json
{"type":"book","bids":[[6045.25,120]],"asks":[[6045.50,95]]}
{"type":"trade","price":6045.5,"size":3,"side":"buy"}
```

`side` is the aggressor. Pick "Custom WebSocket bridge…" and enter the URL and tick size.

## Controls

Wheel = price zoom · Shift+wheel = time zoom · drag = scroll · double-click = follow price · Space = pause.

The live Binance and bridge feeds are implemented but untested here, because the build sandbox has no market-data network access.
