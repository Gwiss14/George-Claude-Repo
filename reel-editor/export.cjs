// Exports one reel to MP4 with the editor's own engine. Run: NODE_PATH=$(npm root -g) node export.cjs <reel id> <out.mp4> [story] [saved-edits.json]
const { chromium } = require("playwright"), { spawn } = require("child_process"), path = require("path"), [id, out, kind, saved] = process.argv.slice(2), edits = saved ? JSON.parse(require("fs").readFileSync(saved, "utf8"))[id] : null;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.goto("file://" + path.join(__dirname, "index.html")); await p.evaluate(() => loadArt());
  const n = await p.evaluate(([id, kind, edits]) => { window.D = edits ?? (id === "cold-medicine" ? PROJECT : REELS.find((r) => r.id === id).doc); if (kind === "story") D = storyOf(D); window.C = document.createElement("canvas"); C.width = W; C.height = H; window.G = C.getContext("2d"); return total(D); }, [id, kind, edits]);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-threads", "2", "-crf", "18", "-pix_fmt", "yuv420p", "-color_range", "tv", "-vf", "scale=in_range=pc:out_range=tv", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = 0; f < n; f += 10) { const a = await p.evaluate(async ([f, z]) => { const r = []; for (; f < z; f++) { drawFrame(G, D, f, 1); r.push(C.toDataURL("image/jpeg", 0.97).slice(23)); } return r; }, [f, Math.min(n, f + 10)]); for (const s of a) if (!ff.stdin.write(Buffer.from(s, "base64"))) await new Promise((r) => ff.stdin.once("drain", r)); }
  ff.stdin.end(); await new Promise((r) => ff.on("close", r)); await b.close(); console.log("ok", id, n);
})();
