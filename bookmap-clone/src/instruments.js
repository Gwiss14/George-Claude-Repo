// Presets. `scale` converts the simulator's abstract size into contracts / shares.
export const INSTRUMENTS = [
  { id: 'ES',   label: 'ES  · E-mini S&P 500',   kind: 'futures', tick: 0.25,  start: 6050,   scale: 8 },
  { id: 'NQ',   label: 'NQ  · E-mini Nasdaq',    kind: 'futures', tick: 0.25,  start: 21400,  scale: 3 },
  { id: 'CL',   label: 'CL  · Crude Oil',        kind: 'futures', tick: 0.01,  start: 68.4,   scale: 6 },
  { id: 'GC',   label: 'GC  · Gold',             kind: 'futures', tick: 0.1,   start: 2680,   scale: 3 },
  { id: 'SPY',  label: 'SPY · S&P 500 ETF',      kind: 'stock',   tick: 0.01,  start: 603,    scale: 400 },
  { id: 'AAPL', label: 'AAPL · Apple',           kind: 'stock',   tick: 0.01,  start: 238,    scale: 150 },
  { id: 'NVDA', label: 'NVDA · Nvidia',          kind: 'stock',   tick: 0.01,  start: 140,    scale: 250 },
  { id: 'TSLA', label: 'TSLA · Tesla',           kind: 'stock',   tick: 0.01,  start: 352,    scale: 120 },
  { id: 'BTCUSDT', label: 'BTCUSDT · Binance perp (live)', kind: 'live', tick: 1, start: 0, symbol: 'btcusdt' },
  { id: 'ETHUSDT', label: 'ETHUSDT · Binance perp (live)', kind: 'live', tick: 0.1, start: 0, symbol: 'ethusdt' },
  { id: 'ES_LIVE', label: 'ES · E-mini S&P 500 (live, Databento relay)', kind: 'bridge', tick: 0.25, url: 'ws://localhost:8765' },
  { id: 'STOCK_LIVE', label: 'Stock (live, Databento relay on :8766)', kind: 'bridge', tick: 0.01, url: 'ws://localhost:8766' },
  { id: 'BRIDGE',  label: 'Custom WebSocket bridge…',      kind: 'bridge', tick: 0.25, start: 0 },
];
export const decimals = (tick) => (String(tick).split('.')[1] || '').length;
