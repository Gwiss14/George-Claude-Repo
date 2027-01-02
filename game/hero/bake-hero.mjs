// Rigs the hero (hero.glb, the player's own Higgsfield model 2ba2b3e5) for both games.
// The model is one unposed surface, so every corner gets bend weights from its colour and position:
//   aBone = (leg: +1 his left / -1 his right, free arm, umbrella and the fist holding it, coat hem)
// and the picture gets a mask (red coat, green trousers and shoes, blue umbrella) so outfits can recolour him.
//   NODE_DEPS=<dir with sharp@0.33.5> node bake-hero.mjs   ->  hero-data.js
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), sharp = createRequire(path.join(process.env.NODE_DEPS, 'x.js'))('sharp');
const b = fs.readFileSync(path.join(here, 'hero.glb')), n = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + n)), B = b.slice(28 + n);
const acc = (i, C, sz) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new C(B.buffer.slice(B.byteOffset + o, B.byteOffset + o + a.count * sz * C.BYTES_PER_ELEMENT)); };
const pr = j.meshes[0].primitives[0], K = 1.24; // K: to metres, feet on the floor, coat centred
const P = acc(pr.attributes.POSITION, Float32Array, 3).map((v, i) => i % 3 === 0 ? (v + 0.11) * K : i % 3 === 1 ? (v + 0.8703) * K : v * K);
const N = acc(pr.attributes.NORMAL, Float32Array, 3), U = acc(pr.attributes.TEXCOORD_0, Float32Array, 2), I = Uint32Array.from(j.accessors[pr.indices].componentType === 5123 ? acc(pr.indices, Uint16Array, 1) : acc(pr.indices, Uint32Array, 1));
const iv = j.bufferViews[j.images[j.textures[j.materials[0].pbrMetallicRoughness.baseColorTexture.index].source].bufferView], img = B.slice(iv.byteOffset || 0, (iv.byteOffset || 0) + iv.byteLength);
const { data, info } = await sharp(img).removeAlpha().raw().toBuffer({ resolveWithObject: true }), fr = x => ((x % 1) + 1) % 1;
const at = (u, v) => { const o = (Math.min(info.height - 1, Math.floor(fr(v) * info.height)) * info.width + Math.min(info.width - 1, Math.floor(fr(u) * info.width))) * 3; return [data[o], data[o + 1], data[o + 2]]; };
const T = I.length / 3, V = P.length / 3, ss = (a, c, x) => { const t = Math.max(0, Math.min(1, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const kind = ([r, g, c]) => c > r + 18 && c > g + 18 && r < 90 ? 'navy' : r > g + 35 && r > 120 && g < 110 && c < 110 ? 'red' : r > g + 25 && r > c + 30 && r > 110 ? 'skin' : r < 60 && g < 60 && c < 60 ? 'black' : 'grey';
const label = new Array(T), ctr = [];
const FIST = [-0.27, 1.1, 0.235], SHOULDER = [0.2, 1.3, -0.05], HAND = [0.6, 0.9, 0.02];
const umb = (x, y, z) => x < -0.135 && z > 0.02 && y > 0.92;
for (let t = 0; t < T; t++) {
  const v = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], c = [0, 1, 2].map(a => (P[v[0] * 3 + a] + P[v[1] * 3 + a] + P[v[2] * 3 + a]) / 3); ctr.push(c);
  const votes = {}; for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7]]) { const k = kind(at(...[0, 1].map(a => w.reduce((s, q, i) => s + q * U[v[i] * 2 + a], 0)))); votes[k] = (votes[k] || 0) + 1; }
  const k = Object.keys(votes).sort((a, d) => votes[d] - votes[a])[0], [x, y, z] = c;
  label[t] = umb(x, y, z) && (k === 'navy' || k === 'black') ? 'umbrella' : umb(x, y, z) && k !== 'grey' ? 'fist' : k === 'black' && y > 1.5 ? 'hat' : k === 'black' && y < 0.45 ? 'legs' : k === 'grey' ? 'coat' : 'other';
}
// corners at the same place share one set of weights, so nothing tears
const pos = new Map(), key = v => [0, 1, 2].map(a => Math.round(P[v * 3 + a] * 4000)).join(); for (let t = 0; t < T; t++) for (let q = 0; q < 3; q++) { const k = key(I[t * 3 + q]); (pos.get(k) || pos.set(k, {}).get(k))[label[t]] = 1; }
const W = new Float32Array(V * 4);
for (let v = 0; v < V; v++) {
  const L = pos.get(key(v)) || {}, x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
  const leg = L.legs || (L.other && y < 0.3) ? 1 - ss(0.34, 0.46, y) : 0;
  const ax = HAND.map((h, i) => h - SHOULDER[i]), len = Math.hypot(...ax), d = [x - SHOULDER[0], y - SHOULDER[1], z - SHOULDER[2]], t = d.reduce((s, q, i) => s + q * ax[i], 0) / len / len, off = Math.hypot(...d.map((q, i) => q - ax[i] * t));
  const arm = x > 0.2 && off < 0.17 ? ss(0.12, 0.5, t) * ss(0.19, 0.27, x) : 0;
  const df = Math.hypot(x - FIST[0], y - FIST[1], z - FIST[2]), held = L.umbrella || L.fist ? 1 : umb(x, y, z) ? ss(0.2, 0.1, df) * 0.5 : 0;
  W.set([leg * (x > 0 ? 1 : -1), arm, held, L.coat && !arm && !held ? 1 - ss(0.35, 0.85, y) : 0], v * 4);
}
const order = [...Array(T).keys()].sort((a, c) => (label[a] === 'hat') - (label[c] === 'hat')), idx = new Uint16Array(T * 3); order.forEach((t, k) => { for (let q = 0; q < 3; q++) idx[k * 3 + q] = I[t * 3 + q]; });
const hatTris = label.filter(l => l === 'hat').length, hatBox = [[9, 9, 9], [-9, -9, -9]]; label.forEach((l, t) => { if (l === 'hat') for (let q = 0; q < 3; q++) for (let a = 0; a < 3; a++) { const p = P[I[t * 3 + q] * 3 + a]; hatBox[0][a] = Math.min(hatBox[0][a], p); hatBox[1][a] = Math.max(hatBox[1][a], p); } });
// the recolour mask, painted triangle by triangle
const R = 1024, mask = new Uint8Array(R * R * 3), CH = { coat: 0, legs: 1, umbrella: 2 };
for (const grow of [0.06, 0]) for (let t = 0; t < T; t++) {
  const ch = CH[label[t]], e = [0, 1, 2].map(q => [fr(U[I[t * 3 + q] * 2]) * R, fr(U[I[t * 3 + q] * 2 + 1]) * R]), D = (e[1][0] - e[0][0]) * (e[2][1] - e[0][1]) - (e[2][0] - e[0][0]) * (e[1][1] - e[0][1]); if (Math.abs(D) < 1e-6) continue;
  for (let y = Math.max(0, Math.floor(Math.min(e[0][1], e[1][1], e[2][1])) - 1); y <= Math.min(R - 1, Math.max(e[0][1], e[1][1], e[2][1]) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(e[0][0], e[1][0], e[2][0])) - 1); x <= Math.min(R - 1, Math.max(e[0][0], e[1][0], e[2][0]) + 1); x++) {
    const fx = x + 0.5, fy = y + 0.5, w1 = ((fx - e[0][0]) * (e[2][1] - e[0][1]) - (e[2][0] - e[0][0]) * (fy - e[0][1])) / D, w2 = ((e[1][0] - e[0][0]) * (fy - e[0][1]) - (fx - e[0][0]) * (e[1][1] - e[0][1])) / D;
    if (Math.min(w1, w2, 1 - w1 - w2) < -grow) continue; const o = (y * R + x) * 3; mask[o] = mask[o + 1] = mask[o + 2] = 0;
    // coat buttons, pocket edges and the red tag keep their own colour
    if (ch !== undefined) { const c = at((x + 0.5) / R, (y + 0.5) / R), k = kind(c); if (ch !== 0 || k === 'grey') mask[o + ch] = 255; } } }
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), data11 = new Float32Array(V * 12);
for (let v = 0; v < V; v++) data11.set([...P.slice(v * 3, v * 3 + 3), ...N.slice(v * 3, v * 3 + 3), fr(U[v * 2]), fr(U[v * 2 + 1]), ...W.slice(v * 4, v * 4 + 4)], v * 12);
const t1 = await sharp(img).resize(1024, 1024).jpeg({ quality: 84, mozjpeg: true }).toBuffer(), m1 = await sharp(Buffer.from(mask), { raw: { width: R, height: R, channels: 3 } }).resize(512, 512).png({ compressionLevel: 9 }).toBuffer();
const mean = l => { const s = [0, 0, 0]; let c = 0; label.forEach((q, t) => { if (q !== l) return; const v = [0, 1, 2].map(z => I[t * 3 + z]), rgb = at((U[v[0] * 2] + U[v[1] * 2] + U[v[2] * 2]) / 3, (U[v[0] * 2 + 1] + U[v[1] * 2 + 1] + U[v[2] * 2 + 1]) / 3); rgb.forEach((x, i) => s[i] += x); c++; }); return +((s[0] * 0.3 + s[1] * 0.59 + s[2] * 0.11) / c / 255).toFixed(3); };
// his fist and sleeve without the umbrella: the hand that holds the guns in first person
const hand = new Uint16Array([...Array(T).keys()].filter(t => label[t] === 'fist' || (label[t] === 'coat' && ctr[t][0] < -0.2 && ctr[t][1] > 0.93 && ctr[t][1] < 1.3 && ctr[t][2] > -0.12)).flatMap(t => [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]));
const out = { tris: T, h: b64(hand), hatTris, hat: hatBox.map(r => r.map(x => +x.toFixed(3))), fist: FIST, shoulder: SHOULDER, lum: [mean('coat'), mean('legs'), mean('umbrella')], v: b64(data11), i: b64(idx), t: t1.toString('base64'), m: m1.toString('base64') };
fs.writeFileSync(path.join(here, 'hero-data.js'), '// made by bake-hero.mjs\nexport const HERO = ' + JSON.stringify(out) + ';\n');
const cnt = {}; label.forEach(l => cnt[l] = (cnt[l] || 0) + 1); console.log(cnt, out.hat, 'lum', out.lum, 'KB', (JSON.stringify(out).length / 1024) | 0);
if (process.env.DEBUG) fs.writeFileSync(process.env.DEBUG, m1);
