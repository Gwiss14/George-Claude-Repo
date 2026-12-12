#!/usr/bin/env node
// Render a whole slate with the Remotion `Clip` template.
//
//   node clipping/remotion-clip/render_slate.mjs <campaign> <source> [--only c01,c02] [--workers 2]
//        [--crop 0.14] [--skip-cut] [--browser <chrome path>]
//
// For each clip in campaigns/<campaign>/sources/<source>/slate.json:
//   1. cut [start, end] from source.mp4 into public/src/<id>.mp4 (re-encoded, audio kept)
//   2. build `words` from transcript.json for that span (times relative to the clip start)
//   3. render Clip -> out/raw/<id>.mp4 (title = hook, cropBottom from campaign style, watermark on)
//   4. loudness-normalise to -14 LUFS (video stream copied) -> out/<id>.mp4
//   5. QA: 1080x1920, 30 fps, has audio, duration matches the slate; 6-frame contact sheet
//      -> out/sheets/<id>.jpg; results in out/qa.json
// Media stays out of git (see .gitignore). Nothing is posted anywhere.

import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../..");
const FPS = 30;

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const has = (name) => {
  const i = args.indexOf(`--${name}`);
  if (i >= 0) args.splice(i, 1);
  return i >= 0;
};
const only = flag("only", "");
const workers = Number(flag("workers", "0")) || Math.max(1, Math.floor(os.cpus().length / 4));
const cropArg = flag("crop", "");
const browserArg = flag("browser", "");
const skipCut = has("skip-cut");
const [slug, src] = args;
if (!slug || !src) {
  console.error("usage: render_slate.mjs <campaign> <source> [--only c01,c02] [--workers N] [--crop 0.14] [--skip-cut]");
  process.exit(2);
}

const campDir = path.join(REPO, "clipping/campaigns", slug);
const srcDir = path.join(campDir, "sources", src);
const campaign = JSON.parse(readFileSync(path.join(campDir, "campaign.json"), "utf8"));
const slate = JSON.parse(readFileSync(path.join(srcDir, "slate.json"), "utf8"));
const transcriptPath = path.join(srcDir, "transcript.json");
if (!existsSync(transcriptPath)) throw new Error(`missing ${transcriptPath}: run clip.py transcribe first`);
const transcript = JSON.parse(readFileSync(transcriptPath, "utf8"));
const media = readdirSync(srcDir).find((f) => /^source\.(mp4|mkv|webm|mov)$/.test(f));
if (!media && !skipCut) throw new Error(`no source.mp4 in ${srcDir}: run clip.py fetch first`);
const sourcePath = media ? path.join(srcDir, media) : "";

const cropBottom = cropArg ? Number(cropArg) : Number(campaign.style?.crop_bottom ?? 0);
const watermark = Boolean(campaign.style?.watermark);

const findBrowser = () => {
  if (browserArg) return browserArg;
  const root = "/opt/pw-browsers";
  if (!existsSync(root)) return ""; // on a PC Remotion downloads its own
  for (const d of readdirSync(root).filter((x) => x.startsWith("chromium_headless_shell-"))) {
    const p = path.join(root, d, "chrome-headless-shell-linux64/chrome-headless-shell");
    if (existsSync(p)) return p;
  }
  return "";
};
const browser = findBrowser();

const OUT = path.join(HERE, "out");
const dirs = { cut: path.join(HERE, "public/src"), raw: path.join(OUT, "raw"), props: path.join(OUT, "props"), sheets: path.join(OUT, "sheets") };
Object.values(dirs).forEach((d) => mkdirSync(d, { recursive: true }));

let clips = slate.clips;
if (only) {
  const want = new Set(only.split(","));
  clips = clips.filter((c) => want.has(c.id));
}
if (!clips.length) throw new Error("no clips selected");

const run = (cmd, argv, opts = {}) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, argv, { cwd: HERE, stdio: ["ignore", "pipe", "pipe"], ...opts });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} ${argv.join(" ")} exited ${code}\n${err.slice(-2000)}`))));
  });

const wordsFor = (c) =>
  transcript.words
    .filter((w) => w.e > c.start && w.s < c.end)
    .map((w) => ({
      w: w.w,
      s: +Math.max(0, w.s - c.start).toFixed(3),
      e: +Math.min(c.end - c.start, w.e - c.start).toFixed(3),
    }));

const cut = (c) =>
  run("ffmpeg", [
    "-y", "-v", "error",
    "-ss", String(c.start), "-to", String(c.end), "-i", sourcePath,
    "-map", "0:v:0", "-map", "0:a:0",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-r", String(FPS),
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    "-movflags", "+faststart",
    path.join(dirs.cut, `${c.id}.mp4`),
  ]);

const probe = (file) => {
  const j = JSON.parse(
    execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { encoding: "utf8" }),
  );
  const v = j.streams.find((s) => s.codec_type === "video");
  const a = j.streams.find((s) => s.codec_type === "audio");
  const [n, d] = (v?.r_frame_rate ?? "0/1").split("/").map(Number);
  return { width: v?.width, height: v?.height, fps: n / d, audio: Boolean(a), duration: Number(j.format.duration) };
};

// The source's last frame of each cut can land a frame short; allow one frame plus muxing slack.
const DUR_TOL = 2 / FPS + 0.05;

async function renderClip(c, bundleDir) {
  const t0 = Date.now();
  const dur = +(c.end - c.start).toFixed(3);
  const props = {
    title: c.hook,
    words: wordsFor(c),
    durationSec: dur,
    videoSrc: `src/${c.id}.mp4`,
    cropBottom,
    watermark,
  };
  const propsFile = path.join(dirs.props, `${c.id}.json`);
  writeFileSync(propsFile, JSON.stringify(props, null, 1));
  const raw = path.join(dirs.raw, `${c.id}.mp4`);
  const conc = Math.max(1, Math.floor(os.cpus().length / workers));
  const rArgs = ["remotion", "render", bundleDir, "Clip", raw, `--props=${propsFile}`, `--concurrency=${conc}`, "--log=error"];
  if (browser) rArgs.push(`--browser-executable=${browser}`);
  await run("npx", rArgs);

  const final = path.join(OUT, `${c.id}.mp4`);
  await run("ffmpeg", [
    "-y", "-v", "error", "-i", raw,
    "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    "-movflags", "+faststart", final,
  ]);

  // 6 evenly spaced frames, 270 px wide each, side by side.
  const sheet = path.join(dirs.sheets, `${c.id}.jpg`);
  const step = dur / 6;
  await run("ffmpeg", [
    "-y", "-v", "error", "-i", final,
    "-vf", `fps=1/${step.toFixed(3)},scale=270:-1,tile=6x1`, "-frames:v", "1", "-q:v", "3", sheet,
  ]);

  const p = probe(final);
  const checks = {
    size: p.width === 1080 && p.height === 1920,
    fps: Math.abs(p.fps - FPS) < 0.01,
    audio: p.audio,
    duration: Math.abs(p.duration - dur) <= DUR_TOL,
  };
  const ok = Object.values(checks).every(Boolean);
  console.log(`${ok ? "PASS" : "FAIL"} ${c.id} ${p.duration.toFixed(2)}s (slate ${dur}s) ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  return { id: c.id, hook: c.hook, start: c.start, end: c.end, slate_seconds: dur, ...p, checks, ok, file: final, sheet };
}

async function main() {
  if (!skipCut) {
    console.log(`cutting ${clips.length} clips from ${media}...`);
    await Promise.all(clips.map((c) => cut(c)));
  }
  // Bundle once (public/ is copied in, so cut first), then render every clip from the bundle.
  const bundleDir = path.join(OUT, "bundle");
  console.log("bundling...");
  await run("npx", ["remotion", "bundle", `--out-dir=${bundleDir}`, "--log=error"]);

  console.log(`rendering ${clips.length} clips, ${workers} at a time (crop_bottom ${cropBottom}, watermark ${watermark})`);
  const results = [];
  const queue = [...clips];
  await Promise.all(
    Array.from({ length: Math.min(workers, queue.length) }, async () => {
      while (queue.length) {
        const c = queue.shift();
        try {
          results.push(await renderClip(c, bundleDir));
        } catch (e) {
          console.log(`ERROR ${c.id}: ${e.message}`);
          results.push({ id: c.id, ok: false, error: e.message });
        }
      }
    }),
  );
  results.sort((a, b) => a.id.localeCompare(b.id));
  const qaFile = path.join(OUT, "qa.json");
  const prev = existsSync(qaFile) ? JSON.parse(readFileSync(qaFile, "utf8")) : { clips: [] };
  const merged = new Map(prev.clips.map((r) => [r.id, r]));
  results.forEach((r) => merged.set(r.id, r));
  writeFileSync(qaFile, JSON.stringify({ campaign: slug, source: src, crop_bottom: cropBottom, clips: [...merged.values()].sort((a, b) => a.id.localeCompare(b.id)) }, null, 1));
  const bad = results.filter((r) => !r.ok);
  console.log(`${results.length - bad.length}/${results.length} passed; qa -> ${qaFile}; sheets -> ${dirs.sheets}`);
  console.log("Look at every contact sheet: Mystic Zach on screen, no DraftKings / source logo, captions and title readable.");
  process.exit(bad.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
