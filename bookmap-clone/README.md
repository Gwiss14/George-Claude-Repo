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

## Live ES (CME) via Databento

`relay/databento_relay.py` rebuilds the full ES order book from Databento's
market-by-order feed (`GLBX.MDP3`) and streams it to the terminal. It needs a
Databento account with CME live access and your API key, which stays on your machine.

```bash
cd relay && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
export DATABENTO_API_KEY=db-xxxxxxxx
python databento_relay.py --symbol ES.c.0      # front month; try NQ.c.0, CL.c.0, GC.c.0
```

Then choose **ES · E-mini S&P 500 (live, Databento relay)** in the terminal. For
other contracts pick the custom bridge and set that contract's tick size. The
book logic is unit-tested (`pytest relay/tests`) and the bridge was tested
against a mock server, but the Databento connection itself has not been run
against live data. 
### Live stocks

```bash
python databento_relay.py --market stocks --symbol AAPL     # Nasdaq (XNAS.ITCH), port 8766
python databento_relay.py --market stocks --symbol SPY      # NYSE Arca (ARCX.PILLAR)
```

Choose **Stock (live, Databento relay on :8766)**. One relay serves one symbol; to
watch another stock, restart it with a different `--symbol`. Each dataset is a single
venue, so depth and volume are that exchange's, not the consolidated market. Run a
second relay on `--port 8767` and use the custom bridge to watch two names at once.

## Controls

The Profile button toggles a volume profile on the heatmap: traded volume by price (buy and sell), the point of control (dashed line) and the 70% value area (shaded).

The Footprint button switches the bubbles for footprint candles (15s, 30s or 1m): sell and buy volume at every price, delta above each candle, a box on the point of control, and bold outlined cells where one side is at least 3x the opposite side one tick away (diagonal imbalance). Zoom in on price and time until the numbers appear.

Wheel = price zoom · Shift+wheel = time zoom · drag = scroll · double-click = follow price · Space = pause.

The live Binance and bridge feeds are implemented but untested here, because the build sandbox has no market-data network access.
