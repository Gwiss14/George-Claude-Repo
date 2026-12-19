// Prepares www/ (the 6 Tables files exported from the Claude artifact) for the iPhone app.
// Safe to run any number of times: each change is skipped once it is in place.
//   1. Swap the Google Fonts link for the bundled copy in www/fonts, so the app works offline.
//   2. Mark the page as running inside the native app before the game's scripts read it.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const file = new URL("../www/index.html", import.meta.url);
let html = readFileSync(file, "utf8");
const before = html;

const googleFonts = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">.*?<link href="https:\/\/fonts\.googleapis\.com\/css2\?family=Manrope[^>]*>/s;
if (googleFonts.test(html)) html = html.replace(googleFonts, '<link rel="stylesheet" href="fonts/manrope.css">');
else if (!html.includes('href="fonts/manrope.css"')) throw new Error("Could not find the Google Fonts link in www/index.html");

const marker = "<!-- native-ios-flag -->";
if (!html.includes(marker)) {
  const flag = `${marker}\n<script>if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) window.__NATIVE_IOS__ = true;</script>\n`;
  const anchor = '<script src="rewards.js"></script>';
  if (!html.includes(anchor)) throw new Error("Could not find the game's first script tag in www/index.html");
  // the haptics helper sits just above rewards.js; the flag goes above both
  const at = html.lastIndexOf("<script>", html.indexOf(anchor));
  const insertAt = at !== -1 && html.slice(at, html.indexOf(anchor)).includes("window.haptic") ? at : html.indexOf(anchor);
  html = html.slice(0, insertAt) + flag + html.slice(insertAt);
}

if (!existsSync(new URL("../www/fonts/manrope.css", import.meta.url))) throw new Error("www/fonts/manrope.css is missing");
if (html !== before) { writeFileSync(file, html); console.log("www/index.html prepared for the app"); }
else console.log("www/index.html already prepared");
