// Shrinks the Rooftop Shootout zombie models (made with Higgsfield) for a crowd:
// fewer triangles, a 512 px texture, and the walk baked to one small matrix table per model.
//   cd game/shooter && npm ci; npm i --prefix <dir> meshoptimizer@0.22.0 sharp@0.33.5
//   NODE_DEPS=<dir> node bake-zombies.mjs   ->  zombie-data.js
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), shooter = path.join(here, '../shooter');
const req = createRequire(path.join(process.env.NODE_DEPS, 'x.js')), sharp = req('sharp');
const { MeshoptSimplifier: simp } = await import(pathToFileURL(path.join(process.env.NODE_DEPS, 'node_modules/meshoptimizer/index.module.js')).href).catch(() => import(pathToFileURL(req.resolve('meshoptimizer')).href));
const T = await import(pathToFileURL(path.join(shooter, 'node_modules/three/build/three.module.js')).href);
const { GLTFLoader } = await import(pathToFileURL(path.join(shooter, 'node_modules/three/examples/jsm/loaders/GLTFLoader.js')).href);
await simp.ready; simp.useExperimentalFeatures = true; globalThis.self = globalThis;
const FRAMES = 48, HEIGHT = 1.72;
const JOBS = { grunt: ['zombie', 1050], runner: ['zombie_runner', 1000], thrower: ['zombie_boomer', 1100], brute: ['zombie_brute', 1700], boss: ['zombie_tank', 3400] };
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const out = {};
for (const [kind, [file, want]] of Object.entries(JOBS)) {
  const raw = fs.readFileSync(path.join(shooter, 'src/fps/models', file + '.glb')), n = raw.readUInt32LE(12), json = JSON.parse(raw.slice(20, 20 + n)), bin = raw.slice(28 + n);
  const bv = json.bufferViews[json.images[0].bufferView], img = bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  delete json.images; delete json.textures; delete json.samplers; json.materials = json.materials.map(() => ({}));
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
  const head = Buffer.alloc(20); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + bin.length, 8); head.writeUInt32LE(js.length, 12); head.write('JSON', 16);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.write('BIN\0', 4);
  const glb = Buffer.concat([head, js, bh, bin]);
  const g = await new Promise((ok, no) => new GLTFLoader().parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '', ok, no));
  let mesh; g.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  const A = mesh.geometry.attributes, I0 = mesh.geometry.index.array, count = A.position.count;
  const bindH = () => { bindH.h ??= new T.Box3().setFromBufferAttribute(A.position).getSize(new T.Vector3()).length() / 2; return bindH.h; };
  // weld corners that share position and uv
  const map = new Map(), id = new Uint32Array(count), src = [];
  for (let i = 0; i < count; i++) { const k = [A.position.getX(i), A.position.getY(i), A.position.getZ(i)].map(v => v.toFixed(4)) + '|' + A.uv.getX(i).toFixed(4) + ',' + A.uv.getY(i).toFixed(4); let v = map.get(k); if (v === undefined) { v = src.length; map.set(k, v); src.push(i); } id[i] = v; }
  const P = new Float32Array(src.length * 3), UV = new Float32Array(src.length * 2); src.forEach((i, v) => { P.set([A.position.getX(i), A.position.getY(i), A.position.getZ(i)], v * 3); UV.set([A.uv.getX(i), A.uv.getY(i)], v * 2); });
  const I = Uint32Array.from(I0, i => id[i]);
  // simplify the bare shape (corners welded by position only), then give it a fresh texture layout:
  // the original one is cut into thousands of islands, which stops any simplifier
  const pk = v => P.slice(v * 3, v * 3 + 3).map(x => x.toFixed(4)).join(), pw = new Map(), W = new Uint32Array(src.length);
  for (let v = 0; v < src.length; v++) { const k = pk(v); if (!pw.has(k)) pw.set(k, v); W[v] = pw.get(k); }
  // (the simplifier must not see the unused duplicates, or it locks every corner that has one)
  const uq = [...new Set(W)], back = new Map(uq.map((v, k) => [v, k])), UP = new Float32Array(uq.length * 3); uq.forEach((v, k) => UP.set(P.subarray(v * 3, v * 3 + 3), k * 3));
  const [lowU, err] = simp.simplify(I.map(v => back.get(W[v])), UP, 3, want * 3, 0.5, []), low = lowU.map(k => uq[k]);
  const ntri = low.length / 3, vec = v => new T.Vector3().fromArray(P, v * 3), AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(d => new T.Vector3(...d));
  const tn = []; for (let t = 0; t < ntri; t++) { const q = vec(low[t * 3]); tn.push(vec(low[t * 3 + 1]).sub(q).cross(vec(low[t * 3 + 2]).sub(q)).normalize()); }
  const dir = tn.map(m => AX.reduce((m0, d, i) => m.dot(d) > m.dot(AX[m0]) + 1e-6 ? i : m0, 0));
  const edges = new Map(), nb = Array.from({ length: ntri }, () => []);
  for (let t = 0; t < ntri; t++) for (let q = 0; q < 3; q++) { const u = low[t * 3 + q], w = low[t * 3 + (q + 1) % 3], k = Math.min(u, w) + '_' + Math.max(u, w); for (const o of edges.get(k) || []) { nb[t].push(o); nb[o].push(t); } edges.set(k, [...(edges.get(k) || []), t]); }
  const charts = () => { const c = new Int32Array(ntri).fill(-1), L = []; for (let t = 0; t < ntri; t++) { if (c[t] >= 0) continue; const st = [t], l = []; c[t] = L.length; while (st.length) { const x = st.pop(); l.push(x); for (const o of nb[x]) if (c[o] < 0 && dir[o] === dir[t]) { c[o] = c[t]; st.push(o); } } L.push(l); } return L; };
  for (let pass = 0; pass < 8; pass++) for (const l of charts()) if (l.length < 14) { const vote = {}; for (const t of l) for (const o of nb[t]) if (dir[o] !== dir[l[0]]) vote[dir[o]] = (vote[dir[o]] || 0) + 1; const best = Object.keys(vote).map(Number).sort((x, y) => vote[y] - vote[x]).find(d => l.every(t => tn[t].dot(AX[d]) > 0.12)); if (best !== undefined) for (const t of l) dir[t] = best; }
  const CH = charts().map(l => { const d = AX[dir[l[0]]], ux = Math.abs(d.y) > 0.5 ? new T.Vector3(1, 0, 0) : new T.Vector3(d.z, 0, -d.x), uy = new T.Vector3().crossVectors(d, ux); const pt = new Map(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const t of l) for (let q = 0; q < 3; q++) { const v = low[t * 3 + q], p = vec(v), x = p.dot(ux), y = p.dot(uy); pt.set(v, [x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { l, pt, x0, y0, w: x1 - x0, h: y1 - y0 }; }).sort((x, y) => y.h - x.h);
  const R = 1024, pack = k => { let x = 2, y = 2, row = 0; for (const c of CH) { const w = Math.ceil(c.w * k) + 5, h = Math.ceil(c.h * k) + 5; if (x + w > R) { x = 2; y += row; row = 0; } if (w > R || y + h > R) return false; c.px = x; c.py = y; x += w; row = Math.max(row, h); } return true; };
  let lo = 1, hi = 1e5; for (let q = 0; q < 40; q++) { const m = (lo + hi) / 2; pack(m) ? lo = m : hi = m; } pack(lo);
  const { data: old, info: oi } = await sharp(img).removeAlpha().raw().toBuffer({ resolveWithObject: true }), px = new Uint8Array(R * R * 3), set = new Uint8Array(R * R);
  const ot = []; for (let t = 0; t < I.length; t += 3) { const q = [0, 1, 2].map(z => vec(I[t + z])), m = q[0].clone().add(q[1]).add(q[2]).divideScalar(3); ot.push({ tri: new T.Triangle(...q), m, r: Math.max(...q.map(z => z.distanceTo(m))), nrm: new T.Triangle(...q).getNormal(new T.Vector3()), uv: [0, 1, 2].map(z => [UV[I[t + z] * 2], UV[I[t + z] * 2 + 1]]) }); }
  const keep = [], tri = new Uint16Array(ntri * 3), NUV = [], near = new T.Vector3(), bc = new T.Vector3();
  for (const c of CH) { const id2 = new Map(); for (const t of c.l) { const e = [0, 1, 2].map(q => { const v = low[t * 3 + q], [x, y] = c.pt.get(v); if (!id2.has(v)) { id2.set(v, keep.length); keep.push(v); NUV.push([(c.px + (x - c.x0) * lo + 1.5) / R, (c.py + (y - c.y0) * lo + 1.5) / R]); } tri[t * 3 + q] = id2.get(v); return [c.px + (x - c.x0) * lo + 1.5, c.py + (y - c.y0) * lo + 1.5]; });
    const A3 = [0, 1, 2].map(q => vec(low[t * 3 + q])), m = A3[0].clone().add(A3[1]).add(A3[2]).divideScalar(3), rr = Math.max(...A3.map(z => z.distanceTo(m))), cand = ot.filter(o => o.nrm.dot(tn[t]) > 0 && o.m.distanceTo(m) < rr + o.r + 0.05 * (bindH())), use = cand.length ? cand : ot;
    const D = (e[1][0] - e[0][0]) * (e[2][1] - e[0][1]) - (e[2][0] - e[0][0]) * (e[1][1] - e[0][1]); if (Math.abs(D) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(e[0][1], e[1][1], e[2][1])) - 1); y <= Math.min(R - 1, Math.max(e[0][1], e[1][1], e[2][1]) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(e[0][0], e[1][0], e[2][0])) - 1); x <= Math.min(R - 1, Math.max(e[0][0], e[1][0], e[2][0]) + 1); x++) {
      const fx = x + 0.5, fy = y + 0.5, w1 = ((fx - e[0][0]) * (e[2][1] - e[0][1]) - (e[2][0] - e[0][0]) * (fy - e[0][1])) / D, w2 = ((e[1][0] - e[0][0]) * (fy - e[0][1]) - (fx - e[0][0]) * (e[1][1] - e[0][1])) / D, w0 = 1 - w1 - w2, inside = Math.min(w0, w1, w2) >= -1e-4; if (!inside && (Math.min(w0, w1, w2) < -0.6 || set[y * R + x])) continue;
      const p = A3[0].clone().multiplyScalar(w0).addScaledVector(A3[1], w1).addScaledVector(A3[2], w2); let bd = 1e18, bo = null; for (const o of use) { const g0 = o.m.distanceTo(p) - o.r; if (g0 > 0 && g0 * g0 > bd) continue; o.tri.closestPointToPoint(p, near); const d2 = near.distanceToSquared(p); if (d2 < bd) { bd = d2; bo = [o, near.clone()]; } }
      if (!bo[0].tri.getBarycoord(bo[1], bc)) continue; const u = bo[0].uv, U = u[0][0] * bc.x + u[1][0] * bc.y + u[2][0] * bc.z, VV = u[0][1] * bc.x + u[1][1] * bc.y + u[2][1] * bc.z, sx = Math.min(oi.width - 1, Math.max(0, Math.floor(U * oi.width))), sy = Math.min(oi.height - 1, Math.max(0, Math.floor(VV * oi.height))), s0 = (sy * oi.width + sx) * 3; px.set(old.subarray(s0, s0 + 3), (y * R + x) * 3); set[y * R + x] = inside ? 2 : 1; } } }
  // bleed colour outwards so shrinking the picture leaves no dark seams
  for (let pass = 0; pass < 6; pass++) { const add = []; for (let y = 1; y < R - 1; y++) for (let x = 1; x < R - 1; x++) { const o = y * R + x; if (set[o]) continue; for (const q of [o - 1, o + 1, o - R, o + R]) if (set[q]) { add.push([o, q]); break; } } for (const [o, q] of add) { px.copyWithin(o * 3, q * 3, q * 3 + 3); set[o] = 1; } }
  const idx = low;
  // a much simpler body for the shadow pass, drawn from the same corners
  const [shU] = simp.simplify(Uint32Array.from(lowU), UP, 3, 300 * 3, 1, []), first = new Map(); keep.forEach((v, k) => first.has(v) || first.set(v, k));
  const shadow = Uint16Array.from(shU, k => first.get(uq[k]));
  // smooth normals across uv seams
  const nm = new Map(), key = v => P.slice(v * 3, v * 3 + 3).map(x => +x.toFixed(4)).join(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let t = 0; t < idx.length; t += 3) { a.fromArray(P, idx[t] * 3); b.fromArray(P, idx[t + 1] * 3).sub(a); c.fromArray(P, idx[t + 2] * 3).sub(a); b.cross(c); for (let q = 0; q < 3; q++) { const k = key(idx[t + q]); nm.set(k, (nm.get(k) || new T.Vector3()).add(b)); } }
  // animation: one matrix per bone per frame, in metres, feet on the floor, walking on the spot
  const mixer = new T.AnimationMixer(g.scene), clip = g.animations[0], bones = mesh.skeleton.bones, inv = mesh.skeleton.boneInverses, mats = [];
  mixer.clipAction(clip).play();
  for (let f = 0; f < FRAMES; f++) { mixer.setTime(clip.duration * f / FRAMES); g.scene.updateMatrixWorld(true); mats.push(bones.map((bn, j) => new T.Matrix4().multiplyMatrices(bn.matrixWorld, inv[j]).multiply(mesh.bindMatrix))); }
  const pos = (v, f) => { const i = src[v], p = new T.Vector3().fromArray(P, v * 3), r = new T.Vector3(); for (let q = 0; q < 4; q++) { const w = A.skinWeight.getComponent(i, q); if (w) r.addScaledVector(p.clone().applyMatrix4(mats[f][A.skinIndex.getComponent(i, q)]), w); } return r; };
  const boxes = mats.map((_, f) => { const B = new T.Box3(); for (let v = 0; v < keep.length; v += 3) B.expandByPoint(pos(keep[v], f)); return B; });
  const hgt = boxes.map(B => B.max.y - B.min.y).sort((x, y) => x - y)[FRAMES >> 1], sc = HEIGHT / hgt;
  const mid = boxes.map(B => B.getCenter(new T.Vector3())), ctr = mid.reduce((s, v) => s.add(v), new T.Vector3()).divideScalar(FRAMES);
  const drift = Math.hypot(mid.at(-1).x - mid[0].x, mid.at(-1).z - mid[0].z) * sc;
  const bind = new T.Box3().setFromArray(P), bs = 1.7 / (bind.max.y - bind.min.y), Q = new T.Matrix4().makeScale(1 / bs, 1 / bs, 1 / bs);
  const tab = new Uint16Array((FRAMES + 1) * bones.length * 3 * 4), half = T.DataUtils.toHalfFloat;
  for (let f = 0; f <= FRAMES; f++) { const ff = f % FRAMES; const N = new T.Matrix4().makeScale(sc, sc, sc).multiply(new T.Matrix4().makeTranslation(-ctr.x, -boxes[ff].min.y, -ctr.z)); bones.forEach((_, j) => { const e = N.clone().multiply(mats[ff][j]).multiply(Q).elements; for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++) tab[((f * bones.length * 3) + j * 3 + r) * 4 + col] = half(e[col * 4 + r]); }); }
  // vertices: position, normal, uv, two strongest bones and the first one's share
  const V = new Float32Array(keep.length * 11);
  keep.forEach((v, k) => { const i = src[v], nv = nm.get(key(v)).clone().normalize(), w = [0, 1, 2, 3].map(q => [A.skinWeight.getComponent(i, q), A.skinIndex.getComponent(i, q)]).sort((x, y) => y[0] - x[0]); V.set([P[v * 3] * bs, P[v * 3 + 1] * bs, P[v * 3 + 2] * bs, nv.x, nv.y, nv.z, NUV[k][0], NUV[k][1], w[0][1], w[1][1], w[0][0] / (w[0][0] + w[1][0] || 1)], k * 11); });
  const jpg = await sharp(Buffer.from(px), { raw: { width: R, height: R, channels: 3 } }).resize(512, 512).modulate({ brightness: 1.0, saturation: 0.62 }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  out[kind] = { bones: bones.length, frames: FRAMES, dur: clip.duration, v: b64(V), i: b64(tri), s: b64(shadow), m: b64(tab), t: jpg.toString('base64') };
  console.log(kind, file, 'tris', idx.length / 3, 'verts', keep.length, 'shadow tris', shadow.length / 3, 'charts', CH.length, 'err', err.toFixed(4), 'drift', drift.toFixed(2), 'jpg', jpg.length, 'total b64 KB', (JSON.stringify(out[kind]).length / 1024) | 0);
}
fs.writeFileSync(path.join(here, 'zombie-data.js'), 'const RR_ZDATA=' + JSON.stringify(out) + ';\n');
