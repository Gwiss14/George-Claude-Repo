# Order Flow Terminal (recorded-session build)

A self-contained build of the open-source
[Order Flow Tracker](https://github.com/zadescoxp/order-flow-screener) v2.6.0
that replays a recorded market session instead of connecting to exchanges.
It was made to run as a Claude artifact, where pages cannot open network
connections to other hosts.

Published artifact: https://claude.ai/artifact/WLns5FoGUJm4vkeNTGhSw7

## What is in this folder

| Path | What it is |
| --- | --- |
| `index.html` | The page, in artifact form: body content only, no `<html>` or `<head>` wrapper |
| `app.js`, `app.css` | The bundled terminal and its styles |
| `session.json` | The recording: 3.5 minutes of BTCUSDT perp on Bybit, captured with the app's own recorder |
| `coins/`, `venues/` | Logo assets from the upstream `public/` folder |
| `source/` | Everything needed to rebuild `app.js` and `app.css` |
| `LICENSE` | Upstream Apache-2.0 licence |

## Viewing it outside Claude

The page loads `session.json` with `fetch`, so it needs to be served over
HTTP; opening `index.html` straight from disk will not play the recording.

```
npx serve order-flow-terminal
```

## Changes from upstream

Built from upstream commit `3815636`. The changes are in
`source/replay.patch`:

- The recording store reads the bundled `session.json` instead of IndexedDB.
- The bundled session starts playing on load and loops when it ends.
- Nothing connects to an exchange; the exchange SDKs are replaced by a stub.
- The replay bar is labelled "Recorded session" and has no Exit button.
- The bug-report dialog is removed.
- Logo paths are relative so the page works from any base URL.

Google Analytics and the Next.js server routes are not included, because the
build bundles the `Terminal` component directly rather than the Next.js app.

## Rebuilding

```
git clone https://github.com/zadescoxp/order-flow-screener upstream
cd upstream && git checkout 3815636 && npm ci
git apply ../order-flow-terminal/source/replay.patch
cd ../order-flow-terminal/source && npm i esbuild @tailwindcss/cli
node build.mjs ../../upstream ..
cd ../../upstream && ../order-flow-terminal/source/node_modules/.bin/tailwindcss -i artifact.css -o ../order-flow-terminal/app.css --minify
```

To use a different recording, record a session in the upstream app, export
its `recordings` and `chunks` stores from the `oft-recordings` IndexedDB
database as `{ meta, chunks }`, convert the typed arrays in depth (`"h"`)
events to plain arrays, and save the result as `session.json`.

## Licence

The terminal is the work of the upstream project and is licensed under
Apache-2.0 (see `LICENSE`). This folder is a modified build of it.
