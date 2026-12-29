// Turns reels-source.js into reels.js, measuring the real lettering so every line fits. Run: NODE_PATH=$(npm root -g) node build-reels.cjs
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const make = () => {
  const C = { sky: SKY, peach: PEACH, orange: ORANGE, blue: BLUE, navy: NAVY }, c = document.createElement("canvas").getContext("2d"); c.K = 1;
  const inkOn = (bg) => (["sky", "peach"].includes(bg) ? [NAVY, ORANGE] : bg === "orange" ? [WHITE, NAVY] : bg === "blue" ? [WHITE, PEACH] : [WHITE, ORANGE]);
  const wide = (s, size, font = "display") => { setFont(c, font, size); return measure(c, s, FACE[font][3] * size); };
  const WIPE_SETS = [["circle", "swing up", "slant", "circle"], ["slant", "circle", "swing up", "slide"], ["swing up", "slant", "circle", "slant"]];
  return SRC.map((r, n) => {
    const layers = [], scenes = [], flip = n % 2 === 1; let from = 0, sid, end;
    const add = (l) => layers.push({ scene: sid, in: from, out: end, enter: "none", dur: 21, scale: 1, opacity: 1, rot: 0, ...l, id: `${sid}-${layers.length}` });
    const scene = (name, bg, len, wipe) => { from = end ?? 0; sid = "s" + (scenes.length + 1); end = from + Math.round(len); scenes.push({ id: sid, name, from, to: end, bg: C[bg], wipe }); };
    const word = (text, o, more = {}) => { const size = Math.min(o.max ?? 400, Math.floor(100 * o.w / wide(text, 100))), w = wide(text, size), x = o.l != null ? o.l + w / 2 : o.r != null ? o.r - w / 2 : o.x; add({ type: "text", name: text, text, x: Math.round(x), y: o.y, size, rot: o.rot ?? 0, color: o.color, font: "display", ...more }); return { size, w }; };
    const hand = (text, x, y, rot, color, at, size = 64) => { size = Math.floor(Math.min(size, 860 * size / wide(text, size, "hand"))); const w = wide(text, size, "hand"); add({ type: "text", name: "Handwritten note", text, x: Math.round(Math.min(Math.max(x, w / 2 + 50), 1030 - w / 2)), y, size, rot, color, font: "hand", in: at, enter: "write", dur: 24 }); };
    const body = (text, y, at, color, side, size = 46, w = 800) => add({ type: "text", name: "Explanation", text, x: side ? 1010 - w / 2 : 70 + w / 2, y, size, w, rot: side ? 1.5 : -1.5, color, font: "body", in: at, enter: "up" });
    const pic = (img, x, y, w, rot, more = {}) => add({ type: "image", name: img[0].toUpperCase() + img.slice(1), img, x, y, w, rot, shadow: true, ...more });

    { const k = r.cover; scene("Cover", k.bg, 93, "cut"); const [ink, hot] = inkOn(k.bg);
      add(n % 3 === 1 ? { type: "shape", name: "White shape", x: 560, y: 960, w: 1150, h: 1150, radius: 575, fill: WHITE, opacity: 0.6 } : { type: "shape", name: "White shape", x: 520, y: 1000, w: 1500, h: 960, radius: 480, rot: flip ? 24 : -24, fill: WHITE, opacity: 0.6 });
      for (const [img, x, y, w] of k.bits) pic(img, x, y, w, (x % 50) - 25, { shadow: w > 200, in: 18, enter: "burst", dur: 27 });
      for (const [img, x, y, w, rot, side] of k.art) { const d = side === "L" ? -1 : 1; pic(img, x, y, w, rot, { bob: 10, keys: { x: [[0, x + 120 * d], [13, x + 160 * d], [20, x - 30 * d], [27, x + 14 * d], [37, x]], rot: [[0, rot + 9 * d], [13, rot + 13 * d], [20, rot - 7 * d], [27, rot + 3 * d], [37, rot]] } }); }
      for (const [t, o] of k.lines) word(t, { ...o, color: o.hot ? hot : ink });
      hand(k.note[0], k.note[1], k.note[2], k.note[3], BLUE, 38); }

    { const k = r.why, words = k.body.split(" ").length; scene(k.head.join(" "), k.bg, (k.cards || k.pack ? 150 : 118) + words * 2.2, WIPE_SETS[n % 3][0]); const [ink, hot] = inkOn(k.bg), a = from + 14;
      word(k.head[0], flip ? { r: 1000, y: 345, w: 860, max: 200, rot: 3, color: ink } : { l: 60, y: 345, w: 860, max: 200, rot: -4, color: ink }, { in: a, enter: "slam" });
      word(k.head[1], flip ? { r: 1020, y: 505, w: 940, max: 200, rot: -2, color: hot } : { l: 110, y: 505, w: 910, max: 200, rot: 2, color: hot }, { in: a + 5, enter: "slam" });
      if (k.cards) { const two = k.cards.length > 1; k.cards.forEach(([title, small, lines], i) => add({ type: "card", name: title, x: two ? (i ^ flip ? 650 : 425) : flip ? 590 : 480, y: two ? 830 + i * 400 : 660 + 0, w: two ? 780 : 860, rot: i ^ flip ? 4 : -4, fill: WHITE, color: NAVY, title, small, lines, mark: 0, markAt: a + 42 + i * 24, in: a + 11 + i * 10, enter: i ^ flip ? "right" : "left", dur: 27 }));
        if (!two) { const l = layers[layers.length - 1], h = KIND.card(c, l, 0).h; l.y = Math.round(k.art ? 660 + h / 2 : 640 + 380); } }
      if (k.pack) add({ type: "pack", name: "Weekly blister pack", x: 540, y: 1000, w: 930, rot: flip ? 3 : -3, fill: WHITE, color: NAVY, count: k.pack, startAt: a + 46, pace: 6, in: a + 10, enter: "up", dur: 28 });
      if (k.art) pic(k.art[0], k.art[1], k.art[2] + (k.cards ? 0 : 40), k.art[3], k.art[4], { bob: 12, in: a + 10, enter: k.cards ? "drop" : ["drop", "up", "burst"][n % 3], dur: 28 });
      body(k.body, k.cards?.length === 1 ? (k.art ? 1545 : 1470) : 1530, from + (k.cards ? (k.cards.length > 1 ? 92 : 70) : 48), ink, flip); }

    { const k = r.big, words = (k.kick + k.body).split(" ").length; scene(k.word, "navy", 96 + words * 3, WIPE_SETS[n % 3][1]); const a = from + 15;
      if (k.tall) {
        add({ type: "text", name: "Lead-in", text: k.kick, x: 350, y: 430, size: 54, w: 570, rot: -3, color: WHITE, font: "body", in: a, enter: "left" });
        pic(k.art[0], k.art[1], k.art[2], k.art[3], k.art[4], { bob: 8, in: a, enter: "drop", dur: 30 });
        word(k.word, { x: 540, y: 900, w: 900, max: 520, rot: -6, color: ORANGE }, { in: a + 7, enter: "letters" });
        body(k.body, 1330, a + 40, WHITE, flip); hand(k.note, flip ? 700 : 400, 1535, -3, SKY, a + 64);
      } else {
        add({ type: "text", name: "Lead-in", text: k.kick, x: flip ? 660 : 420, y: 355, size: 54, w: 700, rot: flip ? 2 : -3, color: WHITE, font: "body", in: a, enter: flip ? "right" : "left" });
        word(k.word, { x: 540, y: 570, w: 960, max: 300, rot: flip ? 3 : -4, color: ORANGE }, { in: a + 7, enter: "letters" });
        pic(k.art[0], k.art[1], k.art[2], k.art[3], k.art[4], { bob: 14, in: a + 14, enter: "drop", dur: 30 });
        body(k.body, 1430, a + 40, WHITE, flip); hand(k.note, flip ? 400 : 660, 1605, -3, SKY, a + 64);
      } }

    { const k = r.tips; scene(k.head.join(" "), k.bg, 168, WIPE_SETS[n % 3][2]); const [ink, hot] = inkOn(k.bg), a = from + 14;
      word(k.head[0], flip ? { r: 1010, y: 355, w: 800, max: 230, rot: 4, color: ink } : { l: 62, y: 355, w: 800, max: 230, rot: -5, color: ink }, { in: a, enter: "slam" });
      word(k.head[1], flip ? { l: 70, y: 535, w: 860, max: 210, rot: -3, color: hot } : { r: 1010, y: 535, w: 760, max: 210, rot: 3, color: hot }, { in: a + 4, enter: "slam" });
      pic(k.art[0], flip ? 1080 - k.art[1] : k.art[1], k.art[2] + 60, k.art[3], k.art[4], { in: a + 78, enter: "up", dur: 27 });
      let y = 690; k.list.forEach((text, i) => { const right = (i === 1) !== flip, l = { type: "card", name: "Tip " + (i + 1), w: 740 - (i === 1 ? 20 : 0), rot: right ? 3.2 : -3.4 + i, fill: [NAVY, WHITE, ORANGE][i], color: i === 1 ? NAVY : WHITE, text, in: a + 16 + i * 24, enter: right ? "right" : "left", dur: 26, scale: 1, opacity: 1 }, h = KIND.card(c, l, 0).h; add({ ...l, x: right ? 672 : 412, y: Math.round(y + h / 2) }); y += h + 40; }); }

    { const k = r.end; scene(k.words.join(" "), k.bg, 126, WIPE_SETS[n % 3][3]); const [ink, hot] = inkOn(k.bg), a = from + 12;
      pic(k.art[0], k.art[1], k.art[2], k.art[3], k.art[4], { bob: 10, in: a, enter: "right", dur: 30 });
      k.words.forEach((t, i) => word(t, { l: [58, 110, 50][i], y: [395, 620, 850][i], w: [760, 860, 900][i], max: [270, 270, 310][i], rot: [-6, 3, -4][i], color: i === 1 ? hot : ink }, { in: a + 5 * i, enter: "slam" }));
      add({ type: "card", name: "Logo and locations", x: flip ? 560 : 500, y: 1280, w: 850, rot: flip ? -2 : 2, fill: WHITE, color: NAVY, in: a + 24, enter: "up", dur: 27, logo: true, ...(r.tag ? { tag: r.tag } : {}), rows: PROJECT.layers.find((l) => l.id === "contact").rows });
      hand(["questions? come ask us", "we’re happy to help", "stop by or give us a call"][n % 3], flip ? 640 : 455, r.tag ? 1600 : 1575, -3, ink, a + 48, 74); }
    return { id: r.id, name: r.name, doc: { title: r.name, scenes, layers } };
  });
};
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.goto("file://" + path.resolve("index.html")); for (const f of ["reels-source.js"]) await p.addScriptTag({ path: f });
  await p.evaluate(() => loadArt()); const out = await p.evaluate(`(${make})()`); await b.close();
  fs.writeFileSync("reels.js", "// Made by build-reels.cjs from reels-source.js.\nconst REELS = [\n" + out.map((r) => `{ "id": ${JSON.stringify(r.id)}, "name": ${JSON.stringify(r.name)}, "doc": { "title": ${JSON.stringify(r.doc.title)},\n "scenes": ${JSON.stringify(r.doc.scenes)},\n "layers": [\n  ${r.doc.layers.map((l) => JSON.stringify(l)).join(",\n  ")}\n ] } }`).join(",\n") + "\n];\n");
  for (const r of out) console.log(r.id.padEnd(16), r.doc.scenes.map((s) => s.to - s.from).join(" "), (r.doc.scenes.at(-1).to / 30).toFixed(1) + "s", r.doc.layers.length);
})();
