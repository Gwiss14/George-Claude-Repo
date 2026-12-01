// Bundles the patched terminal into app.js. Usage: node build.mjs <path to patched upstream clone> <output dir>
// Run with esbuild resolvable (npm i esbuild in this folder).
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const [repo, out] = process.argv.slice(2).map((p) => path.resolve(p));
if (!repo || !out) { console.error("usage: node build.mjs <upstream clone> <output dir>"); process.exit(1); }
const sdk = path.join(here, "stubs/sdk.js");
await build({
  entryPoints: [path.join(here, "entry.tsx")], bundle: true, minify: true, format: "iife", target: "es2020",
  outfile: path.join(out, "app.js"), jsx: "automatic", platform: "browser",
  nodePaths: [path.join(repo, "node_modules")],
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_FINNHUB_API_KEY": '""', "process.env.NEXT_PUBLIC_SITE_URL": '""', "process.env.VERCEL_PROJECT_PRODUCTION_URL": "undefined", "process.env.VERCEL_URL": "undefined" },
  alias: { "@": repo, "next/link": path.join(here, "stubs/link.tsx"), "binance": sdk, "bybit-api": sdk, "okx-api": sdk, "bitget-api": sdk, "coinbase-api": sdk, "gateio-api": sdk, "kucoin-api": sdk, "@siebly/kraken-api": sdk, "@siebly/htx-api": sdk, "@siebly/hyperliquid-api": sdk },
  logLevel: "info",
});
