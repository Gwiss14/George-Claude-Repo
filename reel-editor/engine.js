// Draws any frame of a project onto a canvas. The preview, the thumbnails and the exported MP4 all use this.
const FPS = 30, W = 1080, H = 1920, WIPE = 22;
const ENTERS = ["none", "fade", "pop", "slam", "left", "right", "up", "drop", "write", "burst", "letters"];
const WIPES = ["cut", "circle", "swing up", "slant", "slide", "fade"];
const FACE = { display: ["Bricolage", 800, 0.84, -0.045], hand: ["Gochi", 400, 1, 0], body: ["Inter, sans-serif", 600, 1.32, -0.01] };
const IMG = {};

const bez = (a, b, c, d) => (t) => {           // CSS cubic-bezier
  if (t <= 0) return 0; if (t >= 1) return 1;
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 22; i++) { const x = 3 * a * u * (1 - u) ** 2 + 3 * c * u * u * (1 - u) + u ** 3; if (x < t) lo = u; else hi = u; u = (lo + hi) / 2; }
  return 3 * b * u * (1 - u) ** 2 + 3 * d * u * u * (1 - u) + u ** 3;
};
const E = { out: bez(0.16, 1, 0.3, 1), back: bez(0.34, 1.7, 0.5, 1), io: bez(0.42, 0, 0.58, 1), hard: bez(0.7, 0, 0.2, 1) };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function val(l, p, f) {                        // a property's value on one frame
  const pin = l.pins?.[f];
  if (pin && p in pin) return pin[p];
  const k = l.keys?.[p];
  if (!k?.length) return l[p];
  if (f <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (f < k[i][0]) {
    const [f0, a] = k[i - 1], [f1, b] = k[i];
    return typeof a === "number" && typeof b === "number" ? lerp(a, b, E.io((f - f0) / (f1 - f0))) : a;
  }
  return k[k.length - 1][1];
}
const at = (l, f) => { const o = { ...l }; for (const p of new Set([...Object.keys(l.keys ?? {}), ...Object.keys(l.pins?.[f] ?? {})])) o[p] = val(l, p, f); return o; };

const setFont = (c, font, size, weight) => { const [fam, w] = FACE[font] ?? FACE.body; c.font = `${weight ?? w} ${size}px ${fam}`; };
const SPACED = typeof CanvasRenderingContext2D !== "undefined" && "letterSpacing" in CanvasRenderingContext2D.prototype;
const measure = (c, s, ls) => { if (SPACED) { c.letterSpacing = ls + "px"; const w = c.measureText(s).width; c.letterSpacing = "0px"; return w; } return c.measureText(s).width + ls * [...s].length; };
function put(c, s, x, y, ls) {
  if (SPACED) { c.letterSpacing = ls + "px"; c.fillText(s, x, y); c.letterSpacing = "0px"; return; }
  for (const ch of s) { c.fillText(ch, x, y); x += c.measureText(ch).width + ls; }
}
function wrap(c, text, w, ls) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const word of para.split(" ")) { const t = line ? line + " " + word : word; if (w && line && measure(c, t, ls) > w) { out.push(line); line = word; } else line = t; }
    out.push(line);
  }
  return out;
}
const base = (c, top, lh) => { const m = c.measureText("Hg"), a = m.fontBoundingBoxAscent ?? 0, d = m.fontBoundingBoxDescent ?? 0; return top + (lh - a - d) / 2 + a; };
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// Each kind of layer returns its size and a function that draws it around 0,0.
const KIND = {
  image(c, l) {
    const im = IMG[l.img]; if (!im) return { w: 200, h: 200, draw() {} };
    const w = l.w, h = w * im.naturalHeight / im.naturalWidth;
    return { w, h, draw() { c.drawImage(im, -w / 2, -h / 2, w, h); } };
  },
  shape(c, l) { return { w: l.w, h: l.h, draw() { c.fillStyle = l.fill; rr(c, -l.w / 2, -l.h / 2, l.w, l.h, l.radius ?? 0); c.fill(); } }; },
  text(c, l, f) {
    const face = FACE[l.font] ?? FACE.body, big = l.text === "4,000", ls = (big ? -0.07 : face[3]) * l.size, lh = l.size * (l.font === "body" && l.size > 50 ? 1.18 : face[2]);
    setFont(c, l.font, l.size); const lines = wrap(c, l.text, l.w, ls);
    const w = l.w || Math.max(20, ...lines.map((s) => measure(c, s, ls))), h = lines.length * lh;
    return { w, h, draw() {
      setFont(c, l.font, l.size); c.fillStyle = l.color; let n = 0;
      lines.forEach((s, i) => {
        const y = base(c, -h / 2 + i * lh, lh);
        if (l.enter !== "letters") return put(c, s, -w / 2, y, ls);
        let x = -w / 2;                        // letters drop in one by one
        for (const ch of s) {
          const cw = measure(c, ch, ls), t = clamp((f - l.in - n * 3) / l.dur, 0, 1), k = E.back(t); n++;
          if (t > 0) { c.save(); c.translate(x + cw / 2, y - l.size * 0.35 - 1500 * (1 - k)); c.rotate(((n % 2 ? 4 : -4) + -60 * (1 - k)) * Math.PI / 180); put(c, ch, -cw / 2, l.size * 0.35, 0); c.restore(); }
          x += cw;
        }
      });
    } };
  },
  pack(c, l, f) {                              // a weekly blister pack whose bubbles empty one dose at a time
    const w = l.w, u = w / 900, h = 640 * u, days = ["S", "M", "T", "W", "T", "F", "S"], times = ["Morning", "Noon", "Evening", "Bedtime"], sets = [["#f1622d", "#ffffff", "#1e4a9a"], ["#8fc6e8"], ["#ffffff", "#f1622d"], ["#1e4a9a"]];
    return { w, h, draw() {
      c.save(); c.shadowColor = "rgba(10,20,50,.3)"; c.shadowBlur = 55 * c.K; c.shadowOffsetY = 34 * c.K; c.fillStyle = l.fill; rr(c, -w / 2, -h / 2, w, h, 40 * u); c.fill(); c.restore();
      c.save(); c.translate(-w / 2, -h / 2); c.scale(u, u); rr(c, 0, 0, 900, 640, 40); c.clip(); c.fillStyle = "#f1622d"; c.fillRect(0, 0, 900, 92);
      setFont(c, "display", 52, 800); c.fillStyle = "#ffffff"; days.forEach((d, i) => c.fillText(d, 232 + i * 98 - c.measureText(d).width / 2, 66));
      setFont(c, "body", 30, 700); c.fillStyle = l.color; times.forEach((t, j) => c.fillText(t, 28, 177 + j * 126));
      for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
        const n = i * 4 + j, t = n < (l.count ?? 0) ? clamp((f - (l.startAt ?? l.in) - n * (l.pace ?? 5)) / 7, 0, 1) : 0, x = 232 + i * 98, y = 167 + j * 126;
        c.fillStyle = t > 0 ? "#e4e8f0" : "#d7e4fc"; c.beginPath(); c.arc(x, y, 43, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = t > 0 ? "#c6cddb" : "#a9c2ee"; c.stroke();
        if (t < 1) { c.save(); c.globalAlpha *= 1 - t; c.translate(x, y - 46 * t); c.scale(1 + t * 0.5, 1 + t * 0.5); sets[j].forEach((k, q, all) => { const a = q * 2.1 + n, d = all.length > 1 ? 17 : 0; c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d); c.rotate(a); c.fillStyle = k; rr(c, -17, -9, 34, 18, 9); c.fill(); c.lineWidth = 1.5; c.strokeStyle = "rgba(22,45,92,.35)"; c.stroke(); c.restore(); }); c.restore();
          c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(x - 15, y - 22, 12, 6, -0.6, 0, 7); c.fill(); }
        if (t > 0) { const k = E.back(t); c.save(); c.translate(x, y); c.scale(k, k); c.lineWidth = 9; c.lineCap = c.lineJoin = "round"; c.strokeStyle = "#1e4a9a"; c.beginPath(); c.moveTo(-16, 1); c.lineTo(-4, 13); c.lineTo(17, -12); c.stroke(); c.restore(); }
      } c.restore();
    } };
  },
  card(c, l, f) {
    const px = l.text ? 46 : 48, inner = l.w - px * 2, items = []; let y = l.logo ? 40 : l.text ? 40 : 44;
    const T = (s, font, size, weight, lhk, lsk, x = 0) => { setFont(c, font, size, weight); const ls = lsk * size, lh = size * lhk; for (const line of wrap(c, s, inner, ls)) { items.push({ s: line, font, size, weight, ls, y, lh, x }); y += lh; } };
    if (l.logo) { items.push({ logo: true, y }); y += 142; if (l.tag) { items.push({ tag: l.tag, y: y - 10 }); y += 52; } }
    if (l.title) T(l.title, "display", 66, 800, 1, -0.035);
    if (l.small) { y += 22; items.push({ rule: true, y }); y += 25; T(l.small, "body", 30, 600, 1.21, 0); y += 10; }
    (l.lines ?? []).forEach((s, i) => { if (i === l.mark) items.push({ mark: s, y }); T(s, "body", 44, i === l.mark ? 800 : 600, 1.42, 0); });
    if (l.text) T(l.text, "body", l.size ?? 54, 700, 1.16, -0.02);
    (l.rows ?? []).forEach((r, i) => { if (i) y += 12; items.push({ row: r, y }); y += 45; });
    const w = l.w, h = y + (l.logo ? 42 : l.text ? 40 : 50);
    return { w, h, draw() {
      c.save(); c.shadowColor = "rgba(22,45,92,.27)"; c.shadowBlur = 55 * c.K; c.shadowOffsetY = 34 * c.K; c.fillStyle = l.fill; rr(c, -w / 2, -h / 2, w, h, 36); c.fill(); c.restore();
      const X = -w / 2 + px, Y = -h / 2;
      for (const i of items) {
        if (i.logo) { const a = IMG["logo-mark"], b = IMG["logo-wordmark"]; if (a && b) { const bw = 120 * b.naturalWidth / b.naturalHeight; c.drawImage(a, -(120 + bw) / 2, Y + i.y, 120, 120); c.drawImage(b, -(120 + bw) / 2 + 120, Y + i.y, bw, 120); } continue; }
        c.fillStyle = l.color;
        if (i.tag) { let z = 39; c.fillStyle = "#d94f1c"; setFont(c, "body", z, 800); while (z > 18 && c.measureText(i.tag).width > inner) setFont(c, "body", --z, 800); c.fillText(i.tag, -c.measureText(i.tag).width / 2, base(c, Y + i.y, 44)); continue; }
        if (i.rule) { c.fillRect(X, Y + i.y, inner, 5); continue; }
        if (i.mark) { setFont(c, "body", 44, 800); const t = E.out(clamp((f - (l.markAt ?? 0)) / 14, 0, 1)); if (t > 0) { c.fillStyle = "rgba(241,98,45,.42)"; rr(c, X - 14, Y + i.y + 5, (measure(c, i.mark, 0) + 28) * t, 56, 12); c.fill(); } continue; }
        if (i.row) { setFont(c, "body", 36, 600); const by = base(c, Y + i.y, 45); c.fillText(i.row[0] ?? "", X, by); setFont(c, "body", 36, 700); c.fillText(i.row[1] ?? "", -X - c.measureText(i.row[1] ?? "").width, by); continue; }
        setFont(c, i.font, i.size, i.weight); put(c, i.s, X + i.x, base(c, Y + i.y, i.lh), i.ls);
      }
    } };
  },
};

function enter(l, f) {                         // offset, turn, size, opacity and reveal while a layer arrives
  const t = l.dur > 0 ? clamp((f - l.in) / l.dur, 0, 1) : 1, o = { x: 0, y: 0, r: 0, s: 1, a: 1, clip: 1 };
  if (t >= 1 || l.enter === "none" || l.enter === "letters") return o;
  const k = E.out(t), b = E.back(t), a = clamp(t / 0.35, 0, 1);
  switch (l.enter) {
    case "fade": o.a = k; break;
    case "pop": o.s = lerp(0.3, 1, b); o.r = -14 * (1 - b); o.a = a; break;
    case "slam": o.s = lerp(1.9, 1, b); o.r = 7 * (1 - b); o.a = a; break;
    case "left": o.x = -1200 * (1 - k); o.r = -18 * (1 - k); break;
    case "right": o.x = 1200 * (1 - k); o.r = 18 * (1 - k); break;
    case "up": o.y = 1300 * (1 - k); o.r = 12 * (1 - k); break;
    case "drop": o.y = -1500 * (1 - b); o.r = -60 * (1 - b); break;
    case "write": o.clip = k; break;
    case "burst": o.x = (W / 2 - l.x) * (1 - k); o.y = (1100 - l.y) * (1 - k); o.s = lerp(0.1, 1, k); o.r = -160 * (1 - k); o.a = clamp(t / 0.15, 0, 1); break;
  }
  return o;
}

const total = (doc) => doc.scenes[doc.scenes.length - 1].to;
const sceneAt = (doc, f) => doc.scenes.find((s) => f >= s.from && f < s.to) ?? doc.scenes[doc.scenes.length - 1];

function drawScene(c, doc, s, f, boxes) {
  c.fillStyle = s.bg; c.fillRect(-400, -400, W + 800, H + 800);
  if (doc.story) { c.save(); c.translate(W / 2, 150); c.scale(STORY, STORY); c.translate(-W / 2, -200); }
  for (const raw of doc.layers) {
    if (raw.scene !== s.id || raw.hidden || f < raw.in || (f >= raw.out && raw.out < s.to)) continue;
    const l = at(raw, f), e = enter(l, f), bob = l.bob ? Math.sin((f - l.in) / 18) * l.bob : 0;
    c.save(); c.globalAlpha *= clamp(l.opacity * e.a, 0, 1);
    c.translate(l.x + e.x, l.y + e.y + bob); c.rotate((l.rot + e.r + bob * 0.18) * Math.PI / 180); c.scale(l.scale * e.s, l.scale * e.s);
    const k = (KIND[l.type] ?? KIND.shape)(c, l, f);
    if (e.clip < 1) { c.beginPath(); c.rect(-k.w / 2 - 10, -k.h, (k.w + 20) * e.clip, k.h * 2); c.clip(); }
    if (l.shadow && l.type === "image") { c.shadowColor = "rgba(22,45,92,.28)"; c.shadowBlur = 48 * c.K; c.shadowOffsetY = 34 * c.K; }
    k.draw(); c.restore();
    boxes?.push({ id: l.id, x: l.x, y: l.y + bob, rot: l.rot, w: k.w * l.scale, h: k.h * l.scale });
  }
  if (doc.story) { c.restore(); tapHere(c, s, f); }
}

// Story versions keep a clear strip near the bottom of every scene for the Link sticker, which stays on screen for the whole video.
const STORY = 0.86, YEARS = "Serving the community for over 25 years";
function tapHere(c, s, f) {
  const n = parseInt(s.bg.slice(1), 16), light = (n >> 16) * 0.3 + (n >> 8 & 255) * 0.6 + (n & 255) * 0.1 > 170, x = Math.sin(f / 7) * 9;
  c.save(); c.translate(40 + x, 1590); c.rotate(-0.07); c.fillStyle = c.strokeStyle = light ? "#1e4a9a" : "#ffffff"; setFont(c, "hand", 78); c.fillText("tap", 0, -12); c.fillText("here", 0, 50);
  c.lineWidth = 9; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(142, 2); c.quadraticCurveTo(188, -26, 244, 12); c.moveTo(214, -18); c.lineTo(246, 13); c.lineTo(206, 32); c.stroke(); c.restore();
}
const storyOf = (doc) => { const d = JSON.parse(JSON.stringify(doc)); d.story = true; for (const l of d.layers) if (l.logo) l.tag ??= YEARS; return d; };

function drawFrame(c, doc, f, k = 1, boxes) {   // k is the canvas size relative to 1080 x 1920
  c.K = k; c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.textBaseline = "alphabetic"; c.clearRect(0, 0, W, H);
  const s = sceneAt(doc, f), i = doc.scenes.indexOf(s), t = (f - s.from) / WIPE;
  if (i > 0 && s.wipe !== "cut" && t < 1) {
    drawScene(c, doc, doc.scenes[i - 1], f); c.save(); const p = E.hard(clamp(t, 0, 1));
    if (s.wipe === "circle") { c.beginPath(); c.arc(W * 0.48, H * 0.6, 1500 * p, 0, 7); c.clip(); }
    else if (s.wipe === "swing up") { c.translate(W, H + 2100 * (1 - p)); c.rotate(16 * (1 - p) * Math.PI / 180); c.translate(-W, -H); }
    else if (s.wipe === "slant") { const x = lerp(W * 1.5, -W * 0.05, p); c.beginPath(); c.moveTo(x, 0); c.lineTo(W * 3, 0); c.lineTo(W * 3, H); c.lineTo(x - W * 0.5, H); c.clip(); }
    else if (s.wipe === "slide") c.translate(W * (1 - p), 0);
    else if (s.wipe === "fade") c.globalAlpha = p;
    drawScene(c, doc, s, f, boxes); c.restore();
  } else drawScene(c, doc, s, f, boxes);
}

async function loadArt() {
  const faces = Object.entries(FONTS).map(([n, u]) => new FontFace(n, `url(${u})`, n === "Bricolage" ? { weight: "200 800" } : {}).load().then((x) => document.fonts.add(x)));
  const pics = Object.entries(ART).map(([n, u]) => new Promise((ok) => { const i = new Image(); i.onload = () => { IMG[n] = i; ok(); }; i.onerror = ok; i.src = u; }));
  await Promise.allSettled([...faces, ...pics, ...["600", "700", "800"].map((w) => document.fonts.load(`${w} 40px Inter`))]);
}
