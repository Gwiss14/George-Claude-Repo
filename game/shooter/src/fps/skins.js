// How gun skins and mods look. A gun model (from the registry) gets its materials recoloured or painted
// with a pattern drawn in code, and small attachment shapes for its mods (red dot, scope, long barrel,
// suppressor, bigger magazine). Used for the gun in hand and the ARMORY preview.

import * as THREE from 'three';

const cache = {};
// a repeating pattern painted on a canvas once, then shared
function pattern(id, draw, size = 128) {
  if (!cache[id]) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    cache[id] = t;
  }
  return cache[id];
}
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const blobs = (colors) => (g, n) => {
  g.fillStyle = colors[0]; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = colors[1 + (i % (colors.length - 1))];
    const x = rnd() * n, y = rnd() * n, r = 8 + rnd() * 18;
    for (const [dx, dy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.6, rnd() * 3, 0, Math.PI * 2); g.fill(); }
  }
};

// body = the gun's main block; trim = grip and barrel. map / emissiveMap are pattern ids.
const LOOKS = {
  desert:  { body: { map: () => pattern('desert', blobs(['#c8a96e', '#8a6d3b', '#5e4a2b', '#d9c08a'])) }, trim: { color: 0x5e4a2b } },
  arctic:  { body: { map: () => pattern('arctic', blobs(['#e8eef2', '#b8c6d0', '#8396a5', '#ffffff'])) }, trim: { color: 0x6a7b88 } },
  comic:   { body: { map: () => pattern('comic', (g, n) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, n, n); g.fillStyle = '#ff4a4a'; for (let y = 0; y < n; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < n; x += 16) { g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.fill(); } }) }, trim: { color: 0x0b0b10 } },
  toxic:   { body: { color: 0x6bd13a, emissive: 0x2f7a10, map: () => pattern('toxic', (g, n) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n); g.fillStyle = '#4a9a22'; for (let i = 0; i < 6; i++) { g.fillRect(0, i * 22 + rnd() * 6, n, 7); } }) }, trim: { color: 0x1b3a10 } },
  crimson: { body: { color: 0xb3122a }, trim: { color: 0x2a0a10 } },
  neon:    { body: { color: 0x1a1a24, emissive: 0xffffff, emissiveMap: () => pattern('neon', (g, n) => { g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.strokeStyle = '#19f0ff'; g.lineWidth = 5; for (let i = -n; i < n * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + n, n); g.stroke(); } g.strokeStyle = '#ff3df2'; for (let i = -n + 16; i < n * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + n, n); g.stroke(); } }) }, trim: { color: 0x0b0b10, emissive: 0x0a4a55 } },
  hunter:  { body: { map: () => pattern('hunter', (g, n) => { g.fillStyle = '#6e7076'; g.fillRect(0, 0, n, n); g.fillStyle = '#9b1020'; for (let i = 0; i < 14; i++) { const x = rnd() * n, y = rnd() * n; g.beginPath(); g.arc(x, y, 3 + rnd() * 7, 0, Math.PI * 2); g.fill(); g.fillRect(x - 1, y, 2, 6 + rnd() * 14); } }) }, trim: { color: 0x2b2d33 } },
  gold:    { body: { color: 0xffc933, emissive: 0x6b4a00 }, trim: { color: 0xe0a020, emissive: 0x3a2800 } },
  diamond: { body: { color: 0xbdf6ff, emissive: 0x2a6a7a, map: () => pattern('diamond', (g, n) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n); g.strokeStyle = '#7fd8ee'; g.lineWidth = 3; for (let i = 0; i <= n; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(0, i); g.moveTo(i, n); g.lineTo(n, i); g.moveTo(n - i, 0); g.lineTo(n, i); g.moveTo(0, i); g.lineTo(i, n); g.stroke(); } }) }, trim: { color: 0xdff9ff, emissive: 0x2a6a7a } },
  galaxy:  { body: { color: 0xffffff, emissive: 0xffffff, map: () => pattern('galaxyBase', (g, n) => { const gr = g.createLinearGradient(0, 0, n, n); gr.addColorStop(0, '#2a0f5e'); gr.addColorStop(0.5, '#5a1e8e'); gr.addColorStop(1, '#14063a'); g.fillStyle = gr; g.fillRect(0, 0, n, n); }),
    emissiveMap: () => pattern('galaxyStars', (g, n) => { g.fillStyle = '#000'; g.fillRect(0, 0, n, n); for (let i = 0; i < 60; i++) { g.fillStyle = rnd() < 0.3 ? '#ffd6ff' : '#ffffff'; const s = rnd() < 0.15 ? 3 : 1.5; g.fillRect(rnd() * n, rnd() * n, s, s); } }) }, trim: { color: 0x14063a, emissive: 0x2a0f5e } },
};

Object.assign(LOOKS, {
  lava:   { body: { color: 0x2a0d08, emissive: 0xffffff, emissiveMap: () => pattern('lava', (g, n) => { g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.lineWidth = 4; for (let i = 0; i < 16; i++) { g.strokeStyle = i % 2 ? '#ff5a1a' : '#ffb020'; g.beginPath(); let x = rnd() * n, y = rnd() * n; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 50; y += (rnd() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); } }) }, trim: { color: 0x1a0a08, emissive: 0x5a1400 } },
  tiger:  { body: { map: () => pattern('tiger', (g, n) => { g.fillStyle = '#f08a1a'; g.fillRect(0, 0, n, n); g.fillStyle = '#16100c'; for (let i = 0; i < 9; i++) { const x = i * 16 + rnd() * 6; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 7, 0); g.lineTo(x + 14 + rnd() * 8, n / 2); g.lineTo(x + 5, n); g.lineTo(x - 2, n); g.lineTo(x + 6, n / 2); g.fill(); } }) }, trim: { color: 0x16100c } },
  ocean:  { body: { map: () => pattern('ocean', (g, n) => { const gr = g.createLinearGradient(0, 0, 0, n); gr.addColorStop(0, '#0a3a7a'); gr.addColorStop(1, '#19c0d6'); g.fillStyle = gr; g.fillRect(0, 0, n, n); g.strokeStyle = '#bff6ff'; g.lineWidth = 3; for (let y = 10; y < n; y += 20) { g.beginPath(); for (let x = 0; x <= n; x += 8) g.lineTo(x, y + Math.sin(x / 10 + y) * 4); g.stroke(); } }) }, trim: { color: 0x062a55 } },
  carbon: { body: { map: () => pattern('carbon', (g, n) => { g.fillStyle = '#1b1d22'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 8) for (let x = 0; x < n; x += 8) { g.fillStyle = (x / 8 + y / 8) % 2 ? '#2c2f37' : '#121317'; g.fillRect(x, y, 8, 8); } }) }, trim: { color: 0xd92a2a } },
  candy:  { body: { map: () => pattern('candy', (g, n) => { g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.strokeStyle = '#ff4f9a'; g.lineWidth = 12; for (let i = -n; i < n * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + n, n); g.stroke(); } }) }, trim: { color: 0x3ed6c0 } },
  holo:   { body: { color: 0xffffff, emissive: 0x8a8a8a, map: () => pattern('holo', (g, n) => { const gr = g.createLinearGradient(0, 0, n, n); ['#ff5ad0', '#ffe14d', '#4dffb0', '#4dc8ff', '#b06aff', '#ff5ad0'].forEach((c, i) => gr.addColorStop(i / 5, c)); g.fillStyle = gr; g.fillRect(0, 0, n, n); }) }, trim: { color: 0xe8ecf2, emissive: 0x404448 } },
  king:   { body: { color: 0x2a0a3a, emissive: 0xffffff, emissiveMap: () => pattern('king', (g, n) => { g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.fillStyle = '#ffd23f'; for (let y = 8; y < n; y += 32) for (let x = (y / 32) % 2 ? 24 : 8; x < n; x += 32) { g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x, y); g.lineTo(x + 5, y + 6); g.lineTo(x + 9, y - 2); g.lineTo(x + 13, y + 6); g.lineTo(x + 18, y); g.lineTo(x + 18, y + 12); g.fill(); } }) }, trim: { color: 0xffc933, emissive: 0x6b4a00 } },
});

// Remember each material's own look the first time, so FACTORY can put it back.
function base(m) {
  if (!m.userData.base) m.userData.base = { color: m.color.getHex(), emissive: m.emissive.getHex(), map: m.map, emissiveMap: m.emissiveMap };
  return m.userData.base;
}
function paint(m, look) {
  const b = base(m);
  m.color.setHex(look?.color ?? (look?.map ? 0xffffff : b.color));
  m.emissive.setHex(look?.emissive ?? b.emissive);
  m.map = look?.map ? look.map() : b.map;
  m.emissiveMap = look?.emissiveMap ? look.emissiveMap() : b.emissiveMap;
  if (m.emissiveMap && look?.emissive === undefined) m.emissive.setHex(0xffffff);
  m.needsUpdate = true;
}

// Mod shapes, placed from the gun's own size: top of the body, muzzle, underside.
function attachments(model, loadout) {
  const old = model.getObjectByName('mods');
  if (old) model.remove(old);
  const g = new THREE.Group(); g.name = 'mods';
  const parts = model.userData.parts, muzzle = parts.muzzle;
  if (muzzle.userData.baseZ === undefined) muzzle.userData.baseZ = muzzle.position.z;
  muzzle.position.z = muzzle.userData.baseZ;
  const box = new THREE.Box3();
  model.traverse((o) => { if (o.isMesh && !o.userData.isOutline && !o.userData.isMod) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix)); } });
  const top = box.max.y, len = box.max.z, bottom = box.min.y;
  const dark = new THREE.MeshToonMaterial({ color: 0x1d1f26 });
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.userData.isMod = true; g.add(m); return m; };
  if (loadout.sight === 'reddot') {
    add(new THREE.BoxGeometry(0.035, 0.035, 0.05), dark, 0, top + 0.018, len * 0.45);
    add(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a }), 0, top + 0.022, len * 0.45 - 0.026);
  } else if (loadout.sight === 'scope') {
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), dark, 0, top + 0.03, len * 0.4, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0x7fe0ff }), 0, top + 0.03, len * 0.4 - 0.105, Math.PI / 2);
  }
  if (loadout.barrel === 'long') {
    add(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 10), dark, 0, muzzle.position.y, muzzle.userData.baseZ + 0.07, Math.PI / 2);
    muzzle.position.z = muzzle.userData.baseZ + 0.14;
  } else if (loadout.barrel === 'silencer') {
    add(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 12), dark, 0, muzzle.position.y, muzzle.userData.baseZ + 0.08, Math.PI / 2);
    muzzle.position.z = muzzle.userData.baseZ + 0.16;
  }
  if (loadout.mag === 'extended') add(new THREE.BoxGeometry(0.035, 0.14, 0.045), dark, 0, bottom - 0.05, len * 0.25);
  else if (loadout.mag === 'quick') add(new THREE.BoxGeometry(0.036, 0.07, 0.045), new THREE.MeshToonMaterial({ color: 0xffd23f }), 0, bottom - 0.02, len * 0.25);
  model.add(g);
}

// Put a loadout's skin and mods on a gun model (built by the registry). Safe to call again.
export function dressGun(model, loadout) {
  const mats = model.userData.materials || [];
  const look = LOOKS[loadout.skin];
  // materials[1] is the body block; the others are grip, barrel and extras
  mats.forEach((m, i) => paint(m, look ? (i === 1 ? look.body : look.trim) : null));
  attachments(model, loadout);
}
