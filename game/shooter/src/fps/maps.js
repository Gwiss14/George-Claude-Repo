// Maps (player asked: "add ... a new map"). A map is a layout (arena size, props and their solid shapes,
// where the rack, the power-up machine and the bench stand, where zombies come in) plus a look (ground,
// walls, sky, light, fog). applyMap() must run before the game and the view are created: it rewrites the
// shared layout the game reads and swaps the registry's ground, wall and sky builders.
//
//   rooftop    the original roof at sunset, 16 x 10 m
//   graveyard  a walled graveyard at night, 22 x 16 m, with gravestones and a crypt for cover
//   junkyard   a fenced scrapyard at dusk, 24 x 14 m: car wrecks, a shipping container, tyre stacks
//   arctic     an ice station under the northern lights, 20 x 18 m: ice rocks, a radio hut, falling snow
//
// To add a map: a layout object, its builders, and one entry in DEFS (and in MAPS for the chooser).

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { PROPS, WEAPON_PADS, JUNO_START, SPAWN_X, setSpawnZ } from '../game/level.js';
import { REGISTRY } from '../view/registry.js';
import { POWER_STATION, POWER_PADS, UPGRADE_BENCH, UPGRADE_PAD, MYSTERY_BOX, MYSTERY_PAD, PERK_MACHINE, PERK_PAD } from './setup.js';

export const MAPS = {
  rooftop: { name: 'ROOFTOP', text: 'The roof at sunset. Small and open: nowhere to hide.' },
  graveyard: { name: 'GRAVEYARD', text: 'A walled graveyard at night. Bigger, foggy, with gravestones and a crypt for cover.' },
  junkyard: { name: 'JUNKYARD', text: 'A scrapyard at dusk. Wide, with car wrecks and a container to fight around.' },
  arctic: { name: 'ICE STATION', text: 'An arctic outpost under the northern lights. Deep, snowy, with ice rocks and a radio hut.' },
  desert: { name: 'GAS STATION', text: 'A desert gas station at noon. The biggest map: bright, wide open, long sight lines.' },
  city: { name: 'NEON STREET', text: 'A city street at night in the rain. Cars and a bus to weave between, neon everywhere.' },
};

// How tall each graveyard prop is, for bullets (the game's ray casts read this).
export const MAP_SOLID_HEIGHT = { gravestone: 0.9, crypt: 2.7, dead_tree: 4, wreck: 1.3, container: 2.6, tyres: 1.1, ice_rock: 1.6, hut: 2.7, barrel: 1.0, pump: 1.6, rock: 1.4, cactus: 2.2, hydrant: 0.8, neon_post: 4, bus: 2.7 };

const grave = (x, z, yaw = 0) => ({ id: 'gravestone', x, z, yaw, solid: { type: 'box', hx: 0.32, hz: 0.14 } });
const tree = (x, z, yaw = 0) => ({ id: 'dead_tree', x, z, yaw, solid: { type: 'circle', r: 0.25 } });

const GRAVEYARD = {
  arena: { width: 22, depth: 16, wallThickness: 0.3, wallHeight: 1.3 },
  props: [
    { id: 'crypt', x: -7.6, z: -5.6, yaw: 0, solid: { type: 'box', hx: 1.3, hz: 1.1 } },
    grave(-4.5, -2.2), grave(-2.6, -2.2, 0.1), grave(2.6, -2.2, -0.08), grave(4.5, -2.2),
    grave(-6.4, 0.6, 0.12), grave(6.4, 0.6), grave(-3.6, 3.4), grave(3.6, 3.4, 0.15), grave(8.6, 3.6, -0.1), grave(-8.8, 3.2),
    tree(-9.6, -1.6), tree(9.7, -1.2, 1.3), tree(-9.4, 6.2, 2.1), tree(9.6, 6.4, 0.5),
    { id: 'lamp_post', x: -1.2, z: -7.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'lamp_post', x: 9.8, z: -7.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'weapon_rack', x: 7.0, z: -7.45, yaw: 0, solid: { type: 'box', hx: 0.9, hz: 0.25 } },
  ],
  rack: { x: 7.0, z: -7.45 },
  station: { x: -3.0, z: 7.3 },   // the power-up machine, against the south wall; the bench stands 2.5 m east of it
  start: { x: 0, z: 2.5 },
  spawnX: [-3.2, 2.0, 0.2, 4.6, -4.8, 3.4], // clear of the crypt (x -8.9..-6.3) and the rack (x 6.1..7.9)
  spawnZ: -7.15,
  entryZ: -4.6,
  shadow: { left: -13, right: 13, top: 10, bottom: -10 },
};

// ---- layout ------------------------------------------------------------------------------
function applyLayout(L) {
  Object.assign(CONFIG.arena, L.arena);
  // the rack's pads keep their places relative to the rack; same for the machine's pads and the bench
  const rack0 = PROPS.find((p) => p.id === 'weapon_rack');
  for (const p of WEAPON_PADS) { p.x += L.rack.x - rack0.x; p.z += L.rack.z - rack0.z; }
  const dx = L.station.x - POWER_STATION.x, dz = L.station.z - POWER_STATION.z;
  for (const o of [POWER_STATION, UPGRADE_BENCH, UPGRADE_PAD, MYSTERY_BOX, MYSTERY_PAD, PERK_MACHINE, PERK_PAD, ...POWER_PADS]) { o.x += dx; o.z += dz; }
  PROPS.splice(0, PROPS.length, ...L.props);
  Object.assign(JUNO_START, L.start);
  SPAWN_X.splice(0, SPAWN_X.length, ...L.spawnX);
  setSpawnZ(L.spawnZ);
  CONFIG.waves.entryZ = L.entryZ;
}

// ---- graveyard look ---------------------------------------------------------------------------
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const ink = new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide });
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, ...extra });
// a mesh with a thin black outline shell, like the rest of the game
function part(geo, mat, x, y, z, parent, outline = 0.03) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (outline) {
    geo.computeBoundingBox(); const s = geo.boundingBox.getSize(new THREE.Vector3());
    const shell = new THREE.Mesh(geo, ink); shell.userData.isOutline = true;
    shell.scale.set(1 + (2 * outline) / Math.max(s.x, 0.01), 1 + (2 * outline) / Math.max(s.y, 0.01), 1 + (2 * outline) / Math.max(s.z, 0.01));
    m.add(shell);
  }
  parent.add(m); return m;
}
const done = (root, kind) => { root.userData = { look: 'placeholder', kind, parts: {}, materials: [] }; return root; };
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function buildGrass() {
  const A = CONFIG.arena, root = new THREE.Group();
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#2f4a34'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = ['#27402c', '#3a5a3e', '#34523a', '#223826'][i % 4]; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 5); }
    // a worn dirt path from the north gate down the middle
    g.fillStyle = '#5a4a38'; g.fillRect(w * 0.44, 0, w * 0.12, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? '#4c3e2f' : '#665442'; g.fillRect(w * 0.42 + rnd() * w * 0.16, rnd() * h, 3 + rnd() * 6, 3 + rnd() * 6); }
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(A.width, A.depth), toon(0xffffff, { map: tex }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.002; top.receiveShadow = true; root.add(top);
  // the land outside the walls, fading into the fog
  const land = new THREE.Mesh(new THREE.CircleGeometry(110, 40), toon(0x1c2e22));
  land.rotation.x = -Math.PI / 2; land.position.y = -0.03; root.add(land);
  return done(root, 'ground');
}

function buildStoneWall() {
  const A = CONFIG.arena, t = A.wallThickness, h = A.wallHeight, root = new THREE.Group();
  const stone = canvasTexture(128, 64, (g, w, hh) => {
    g.fillStyle = '#6f7580'; g.fillRect(0, 0, w, hh);
    g.strokeStyle = '#3d424b'; g.lineWidth = 3;
    for (let r = 0; r < 4; r++) for (let c = -1; c < 5; c++) g.strokeRect(c * 32 + (r % 2) * 16, r * 16, 32, 16);
  });
  const sides = [[A.width, t, 0, -A.depth / 2 + t / 2], [A.width, t, 0, A.depth / 2 - t / 2], [t, A.depth, -A.width / 2 + t / 2, 0], [t, A.depth, A.width / 2 - t / 2, 0]];
  for (const [w, d, x, z] of sides) {
    const len = Math.max(w, d), map = stone.clone(); map.repeat.set(len / 2, 1); map.needsUpdate = true;
    part(new THREE.BoxGeometry(w, h, d), toon(0xffffff, { map }), x, h / 2, z, root);
    part(new THREE.BoxGeometry(w + 0.08, 0.1, d + 0.08), toon(0x4a4f58), x, h + 0.05, z, root);
  }
  // iron spikes along the top (one draw call)
  const n = Math.floor((A.width * 2 + A.depth * 2) / 0.6), spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.5, 5), new THREE.MeshBasicMaterial({ color: 0x14151a }), n);
  const m = new THREE.Matrix4(); let i = 0;
  for (let x = -A.width / 2 + 0.3; x < A.width / 2 && i < n; x += 0.6) { for (const z of [-A.depth / 2 + t / 2, A.depth / 2 - t / 2]) spikes.setMatrixAt(i++, m.makeTranslation(x, h + 0.35, z)); }
  for (let z = -A.depth / 2 + 0.3; z < A.depth / 2 && i < n; z += 0.6) { for (const x of [-A.width / 2 + t / 2, A.width / 2 - t / 2]) spikes.setMatrixAt(i++, m.makeTranslation(x, h + 0.35, z)); }
  spikes.count = i; root.add(spikes);
  return done(root, 'edge');
}

function buildNightSky() {
  const root = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x05060f) }, mid: { value: new THREE.Color(0x14233c) }, low: { value: new THREE.Color(0x2c4254) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP;
      float star(vec3 p){ vec3 c = floor(p * 90.0); return step(0.9975, fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453)); }
      void main(){ float y = vP.y; vec3 c = y > 0.1 ? mix(mid, top, smoothstep(0.1, 0.55, y)) : mix(low, mid, smoothstep(-0.1, 0.1, y));
      c = floor(c * 14.0) / 14.0; if (y > 0.08) c += vec3(star(vP)) * 0.9; gl_FragColor = vec4(c, 1.); }`,
  });
  root.add(new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), mat));
  // a big moon in the north, and a paler halo behind it
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: 0xf4f1d8, fog: false })); moon.position.set(-28, 38, -95); moon.lookAt(0, 6, 0); root.add(moon);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(14, 32), new THREE.MeshBasicMaterial({ color: 0x9fb4d8, fog: false, transparent: true, opacity: 0.25 })); halo.position.set(-28.3, 38, -96); halo.lookAt(0, 6, 0); root.add(halo);
  // a ring of black pines and a far chapel, as silhouettes (one draw call for the trees)
  const pines = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 6), new THREE.MeshBasicMaterial({ color: 0x0a1014, fog: false }), 120);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2 + rnd() * 0.04, r = 34 + rnd() * 26, h = 8 + rnd() * 12; p.set(Math.cos(a) * r, h / 2 - 0.5, Math.sin(a) * r); s.set(2.2 + rnd() * 2, h, 2.2 + rnd() * 2); pines.setMatrixAt(i, m.compose(p, q, s)); }
  root.add(pines);
  const dark = new THREE.MeshBasicMaterial({ color: 0x0a1014, fog: false });
  const chapel = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 7), dark); chapel.position.set(20, 4, -44); root.add(chapel);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 16, 3.4), dark); tower.position.set(23, 8, -44); root.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 7, 4), dark); spire.position.set(23, 19.5, -44); spire.rotation.y = Math.PI / 4; root.add(spire);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2), new THREE.MeshBasicMaterial({ color: 0xffc04a, fog: false })); win.position.set(23, 10, -42.25); root.add(win);
  root.userData = { look: 'placeholder', kind: 'sky' };
  return root;
}

function buildGravestone() {
  const root = new THREE.Group(), stone = toon([0x8e939c, 0x7c828c, 0x9a9a92][Math.floor(rnd() * 3)]);
  const kind = Math.floor(rnd() * 3);
  if (kind === 0) { // rounded headstone
    part(new THREE.BoxGeometry(0.6, 0.6, 0.2), stone, 0, 0.3, 0, root);
    const top = part(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14, 1, false, 0, Math.PI), stone, 0, 0.6, 0, root); top.rotation.set(Math.PI / 2, Math.PI / 2, 0);
  } else if (kind === 1) { // cross
    part(new THREE.BoxGeometry(0.18, 0.95, 0.16), stone, 0, 0.475, 0, root);
    part(new THREE.BoxGeometry(0.6, 0.16, 0.16), stone, 0, 0.66, 0, root);
  } else { // slab
    part(new THREE.BoxGeometry(0.62, 0.85, 0.18), stone, 0, 0.425, 0, root);
  }
  part(new THREE.BoxGeometry(0.7, 0.08, 0.3), toon(0x5a5f68), 0, 0.04, 0, root, 0);
  // a mound of earth in front
  const mound = part(new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x4a3c2e), 0, 0, 0.75, root, 0); mound.scale.set(0.7, 0.25, 1.3); mound.castShadow = false;
  root.rotation.z = (rnd() - 0.5) * 0.12; // old stones lean
  return done(root, 'prop');
}

function buildCrypt() {
  const root = new THREE.Group(), stone = toon(0x858a94), dark = toon(0x4a4f58);
  part(new THREE.BoxGeometry(2.6, 2.1, 2.2), stone, 0, 1.05, 0, root);
  const roof = part(new THREE.CylinderGeometry(0.02, 1.75, 0.7, 4, 1), dark, 0, 2.45, 0, root); roof.rotation.y = Math.PI / 4; roof.scale.set(1.08, 1, 0.92);
  part(new THREE.BoxGeometry(2.8, 0.14, 2.4), dark, 0, 2.1, 0, root);
  part(new THREE.BoxGeometry(0.8, 1.4, 0.06), toon(0x1a1c22), 0, 0.7, 1.11, root, 0); // the door, facing south
  for (const x of [-0.6, 0.6]) part(new THREE.BoxGeometry(0.2, 1.7, 0.2), dark, x, 0.85, 1.15, root);
  const glow = part(new THREE.BoxGeometry(0.3, 0.3, 0.02), new THREE.MeshBasicMaterial({ color: 0x8cff6a }), 0, 1.72, 1.12, root, 0); glow.castShadow = false;
  return done(root, 'prop');
}

function buildDeadTree() {
  const root = new THREE.Group(), bark = toon(0x2a2420);
  const trunk = part(new THREE.CylinderGeometry(0.13, 0.26, 3.2, 7), bark, 0, 1.6, 0, root); trunk.rotation.z = 0.06;
  const branch = (y, ry, rz, len) => { const g = new THREE.Group(); g.position.set(0, y, 0); g.rotation.set(0, ry, rz); root.add(g); part(new THREE.CylinderGeometry(0.035, 0.09, len, 5), bark, 0, len / 2, 0, g, 0.02); return g; };
  branch(2.2, 0, 0.9, 1.7); branch(2.6, 2.1, 1.0, 1.4); branch(3.0, 4.2, 0.7, 1.5); branch(3.1, 1.0, -0.5, 1.2); branch(1.7, 3.3, 1.2, 1.0);
  return done(root, 'prop');
}

// ---- junkyard -----------------------------------------------------------------------------------
const wreck = (x, z, side = false) => ({ id: 'wreck', x, z, yaw: side ? Math.PI / 2 : 0, solid: { type: 'box', hx: side ? 2.0 : 0.95, hz: side ? 0.95 : 2.0 } });
const tyres = (x, z) => ({ id: 'tyres', x, z, yaw: 0, solid: { type: 'circle', r: 0.5 } });
const JUNKYARD = {
  arena: { width: 24, depth: 14, wallThickness: 0.3, wallHeight: 2.0 },
  props: [
    { id: 'container', x: -9.6, z: 0.2, yaw: 0, solid: { type: 'box', hx: 1.25, hz: 3.0 } },
    wreck(-4.6, -1.4), wreck(4.6, -1.4, true), wreck(3.2, 3.4), wreck(-5.4, 3.3, true),
    tyres(9.6, 2.0), tyres(10.6, 4.4), tyres(1.1, -1.0), tyres(7.6, 0.6), tyres(10.5, -2.6), tyres(-1.6, 0.4),
    { id: 'crate', x: 8.4, z: 5.6, yaw: 0.3, solid: { type: 'box', hx: 0.5, hz: 0.5 } },
    { id: 'lamp_post', x: -1.2, z: -6.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'lamp_post', x: 10.8, z: -6.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'weapon_rack', x: 8.0, z: -6.45, yaw: 0, solid: { type: 'box', hx: 0.9, hz: 0.25 } },
  ],
  rack: { x: 8.0, z: -6.45 }, station: { x: -3.0, z: 6.3 }, start: { x: 0, z: 2.2 },
  spawnX: [-3.0, 2.0, 0.2, 4.8, -6.4, -7.5], spawnZ: -6.15, entryZ: -3.9,
  shadow: { left: -14, right: 14, top: 9, bottom: -9 },
};

function dirt() {
  const A = CONFIG.arena, root = new THREE.Group();
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#6b5a45'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) { g.fillStyle = ['#5c4d3a', '#78664e', '#665541', '#4f4232'][i % 4]; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 2 + rnd() * 6); }
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(20,18,22,0.55)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 26, 8 + rnd() * 14, rnd() * 3, 0, Math.PI * 2); g.fill(); } // oil stains
    g.strokeStyle = 'rgba(40,32,24,0.5)'; g.lineWidth = 9; for (const x of [w * 0.4, w * 0.6]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 12, h); g.stroke(); } // tyre tracks
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(A.width, A.depth), toon(0xffffff, { map: tex })); top.rotation.x = -Math.PI / 2; top.position.y = 0.002; top.receiveShadow = true; root.add(top);
  const land = new THREE.Mesh(new THREE.CircleGeometry(110, 40), toon(0x4a3d2e)); land.rotation.x = -Math.PI / 2; land.position.y = -0.03; root.add(land);
  return done(root, 'ground');
}

// a wall of flat panels around the arena, textured by `draw`, with a cap
function panelWall(draw, capColor, tint = 0xffffff) {
  const A = CONFIG.arena, t = A.wallThickness, h = A.wallHeight, root = new THREE.Group();
  const tex = canvasTexture(128, 128, draw);
  for (const [w, d, x, z] of [[A.width, t, 0, -A.depth / 2 + t / 2], [A.width, t, 0, A.depth / 2 - t / 2], [t, A.depth, -A.width / 2 + t / 2, 0], [t, A.depth, A.width / 2 - t / 2, 0]]) {
    const map = tex.clone(); map.repeat.set(Math.max(w, d) / 2, 1); map.needsUpdate = true;
    part(new THREE.BoxGeometry(w, h, d), toon(tint, { map }), x, h / 2, z, root);
    part(new THREE.BoxGeometry(w + 0.08, 0.1, d + 0.08), toon(capColor), x, h + 0.05, z, root);
  }
  return done(root, 'edge');
}
const rustFence = () => panelWall((g, w, h) => {
  g.fillStyle = '#7a6a5c'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? '#6c5d50' : '#8a796a'; g.fillRect(x, 0, 8, h); } // corrugated
  for (let i = 0; i < 40; i++) { g.fillStyle = ['#8a4a22', '#6e3518', '#a55a2a'][i % 3]; g.fillRect(rnd() * w, rnd() * h, 4 + rnd() * 16, 3 + rnd() * 10); } // rust
}, 0x3a342e);

// gradient sky + a ring of dark shapes on the horizon + anything `extra` adds
function gradientSky(top, mid, low, ring, extra, stars = false) {
  const root = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, low: { value: new THREE.Color(low) }, t: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP;
      float star(vec3 p){ vec3 c = floor(p * 90.0); return step(0.9975, fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453)); }
      void main(){ float y = vP.y; vec3 c = y > 0.1 ? mix(mid, top, smoothstep(0.1, 0.55, y)) : mix(low, mid, smoothstep(-0.1, 0.1, y));
      c = floor(c * 14.0) / 14.0; ${stars ? 'if (y > 0.08) c += vec3(star(vP)) * 0.9;' : ''}
      ${stars === 'aurora' ? 'float a = atan(vP.x, -vP.z); float band = sin(a * 3.0 + sin(a * 7.0) * 0.6) * 0.07 + 0.3; float gl = smoothstep(0.09, 0.0, abs(y - band)) * step(0.0, -vP.z + 0.4); c += vec3(0.15, 0.95, 0.55) * gl * 0.75 + vec3(0.5, 0.2, 0.8) * smoothstep(0.06, 0.0, abs(y - band - 0.09)) * 0.35 * step(0.0, -vP.z + 0.4);' : ''}
      gl_FragColor = vec4(c, 1.); }`,
  });
  root.add(new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), mat));
  const shapes = new THREE.InstancedMesh(ring.geo, new THREE.MeshBasicMaterial({ color: ring.color, fog: false }), ring.n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < ring.n; i++) { const a = (i / ring.n) * Math.PI * 2 + rnd() * 0.05, r = ring.r + rnd() * ring.spread, h = ring.h + rnd() * ring.hSpread, w = ring.w + rnd() * ring.w; p.set(Math.cos(a) * r, h / 2 - 0.5, Math.sin(a) * r); sc.set(w, h, w); shapes.setMatrixAt(i, m.compose(p, q, sc)); }
  root.add(shapes);
  if (extra) extra(root);
  root.userData = { look: 'placeholder', kind: 'sky' };
  return root;
}
const duskSky = () => gradientSky(0x3a2a4e, 0xd9713f, 0xffc070, { geo: new THREE.ConeGeometry(1, 1, 5), color: 0x241a1c, n: 60, r: 36, spread: 26, h: 5, hSpread: 9, w: 5 }, (root) => {
  const dark = new THREE.MeshBasicMaterial({ color: 0x241a1c, fog: false });
  // a crane on the horizon, and a low sun
  const mast = new THREE.Mesh(new THREE.BoxGeometry(1.2, 30, 1.2), dark); mast.position.set(-18, 15, -46); root.add(mast);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(26, 1, 1), dark); jib.position.set(-10, 29, -46); root.add(jib);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.3, 9, 0.3), dark); hook.position.set(0, 24, -46); root.add(hook);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(11, 32), new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false })); sun.position.set(30, 9, -98); sun.lookAt(0, 4, 0); root.add(sun);
});

function buildWreck() {
  const root = new THREE.Group(), paint = toon([0x8a3b2a, 0x3f6a7a, 0x7a7a3a, 0x5a5560][Math.floor(rnd() * 4)]), dark = toon(0x1d1f26);
  part(new THREE.BoxGeometry(1.8, 0.55, 3.9), paint, 0, 0.55, 0, root);                 // body
  part(new THREE.BoxGeometry(1.6, 0.5, 1.9), paint, 0, 1.05, -0.2, root);               // cabin
  part(new THREE.BoxGeometry(1.45, 0.34, 1.6), toon(0x23303a), 0, 1.06, -0.2, root, 0); // dark windows
  for (const [x, z] of [[-0.9, 1.25], [0.9, 1.25], [-0.9, -1.3]]) { const w = part(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12), dark, x, 0.34, z, root, 0.02); w.rotation.z = Math.PI / 2; } // one wheel is gone
  part(new THREE.BoxGeometry(0.5, 0.3, 0.4), toon(0x55504a), 0.9, 0.15, -1.3, root, 0);   // a block where it was
  const hood = part(new THREE.BoxGeometry(1.6, 0.06, 1.1), paint, 0, 1.0, 1.75, root); hood.rotation.x = -0.6; // bonnet up
  return done(root, 'prop');
}
function buildContainer() {
  const root = new THREE.Group();
  const tex = canvasTexture(128, 64, (g, w, h) => { g.fillStyle = '#2f6f8a'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = x % 16 ? '#2a6278' : '#377c98'; g.fillRect(x, 0, 4, h); } for (let i = 0; i < 16; i++) { g.fillStyle = '#7a4a26'; g.fillRect(rnd() * w, rnd() * h, 5 + rnd() * 12, 3 + rnd() * 6); } });
  tex.repeat.set(3, 1);
  part(new THREE.BoxGeometry(2.5, 2.6, 6.0), toon(0xffffff, { map: tex }), 0, 1.3, 0, root);
  part(new THREE.BoxGeometry(2.3, 2.3, 0.08), toon(0x24566b), 0, 1.25, 3.01, root, 0); // doors, facing south
  for (const x of [-0.5, 0.5]) part(new THREE.BoxGeometry(0.06, 2.0, 0.06), toon(0xc9cdd6), x, 1.25, 3.07, root, 0);
  return done(root, 'prop');
}
function buildTyres() {
  const root = new THREE.Group(), rubber = toon(0x1a1b20);
  const n = 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) part(new THREE.CylinderGeometry(0.5, 0.5, 0.26, 14), rubber, (rnd() - 0.5) * 0.12, 0.13 + i * 0.27, (rnd() - 0.5) * 0.12, root, 0.02);
  return done(root, 'prop');
}

// ---- ice station ----------------------------------------------------------------------------
const ice = (x, z, yaw = 0) => ({ id: 'ice_rock', x, z, yaw, solid: { type: 'circle', r: 0.75 } });
const barrel = (x, z) => ({ id: 'barrel', x, z, yaw: 0, solid: { type: 'circle', r: 0.35 } });
const ARCTIC = {
  arena: { width: 20, depth: 18, wallThickness: 0.3, wallHeight: 1.1 },
  props: [
    { id: 'hut', x: -7.0, z: -2.0, yaw: 0, solid: { type: 'box', hx: 1.5, hz: 1.2 } },
    ice(-3.4, -2.6), ice(3.0, -3.0, 1), ice(6.6, 0.2, 2), ice(-2.4, 0.6, 3), ice(4.2, 4.4, 4), ice(-6.4, 4.6, 5), ice(8.0, -4.6, 6),
    barrel(7.4, 5.6), barrel(8.2, 6.1), barrel(-8.6, 1.6), barrel(1.6, -0.6), barrel(-8.8, -7.4),
    { id: 'crate', x: 9.0, z: 2.0, yaw: 0, solid: { type: 'box', hx: 0.5, hz: 0.5 } },
    { id: 'crate', x: 9.0, z: 3.0, yaw: 0.4, solid: { type: 'box', hx: 0.5, hz: 0.5 } },
    { id: 'lamp_post', x: -1.2, z: -8.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'lamp_post', x: 8.6, z: -8.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'weapon_rack', x: 6.0, z: -8.45, yaw: 0, solid: { type: 'box', hx: 0.9, hz: 0.25 } },
  ],
  rack: { x: 6.0, z: -8.45 }, station: { x: -3.0, z: 8.3 }, start: { x: 0, z: 3.2 },
  spawnX: [-3.0, 2.0, 0.2, 4.0, -5.0, -7.0], spawnZ: -8.15, entryZ: -5.6,
  shadow: { left: -12, right: 12, top: 11, bottom: -11 },
};
function snow() {
  const A = CONFIG.arena, root = new THREE.Group();
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#e6eef5'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = ['#d5e1ec', '#f4f8fb', '#c9d8e6'][i % 3]; g.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 8, 2 + rnd() * 4); }
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(140,190,220,0.55)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 24 + rnd() * 40, 12 + rnd() * 22, rnd() * 3, 0, Math.PI * 2); g.fill(); } // bare ice
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(A.width, A.depth), toon(0xffffff, { map: tex })); top.rotation.x = -Math.PI / 2; top.position.y = 0.002; top.receiveShadow = true; root.add(top);
  const land = new THREE.Mesh(new THREE.CircleGeometry(110, 40), toon(0xcfdde8)); land.rotation.x = -Math.PI / 2; land.position.y = -0.03; root.add(land);
  return done(root, 'ground');
}
const snowBank = () => panelWall((g, w, h) => {
  g.fillStyle = '#dfe9f1'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.fillStyle = ['#c4d5e3', '#f5f9fc', '#b3c9db'][i % 3]; g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 18, 3 + rnd() * 8); }
}, 0xf5f9fc);
const auroraSky = () => gradientSky(0x040818, 0x0d2a44, 0x2e5a70, { geo: new THREE.ConeGeometry(1, 1, 4), color: 0x9fb8cc, n: 46, r: 48, spread: 22, h: 12, hSpread: 16, w: 9 }, null, 'aurora');

function buildIceRock() {
  const root = new THREE.Group(), iceMat = toon(0xa9dcf2, { emissive: 0x16404f }), snowMat = toon(0xf2f7fb);
  const a = part(new THREE.DodecahedronGeometry(0.8, 0), iceMat, 0, 0.6, 0, root); a.scale.set(1, 1.3 + rnd() * 0.5, 0.9); a.rotation.set(rnd(), rnd() * 3, rnd() * 0.4);
  const b = part(new THREE.DodecahedronGeometry(0.45, 0), iceMat, 0.55, 0.3, 0.25, root); b.rotation.set(rnd() * 2, rnd() * 3, 0);
  const cap = part(new THREE.SphereGeometry(0.5, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), snowMat, 0, 1.25, 0, root, 0); cap.scale.set(1.1, 0.35, 1);
  return done(root, 'prop');
}
function buildHut() {
  const root = new THREE.Group();
  part(new THREE.BoxGeometry(3.0, 2.1, 2.4), toon(0xc8452e), 0, 1.05, 0, root);                 // red cabin
  part(new THREE.BoxGeometry(3.3, 0.25, 2.7), toon(0xf2f7fb), 0, 2.22, 0, root);                // snow on the roof
  part(new THREE.BoxGeometry(0.8, 1.5, 0.06), toon(0x3a2a22), -0.7, 0.75, 1.21, root, 0);        // door, facing south
  const win = part(new THREE.BoxGeometry(0.8, 0.6, 0.04), new THREE.MeshBasicMaterial({ color: 0xffd98a }), 0.6, 1.3, 1.21, root, 0); win.castShadow = false;
  part(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 6), toon(0x9aa5b1), 1.1, 3.9, -0.8, root, 0); // radio mast
  const tip = part(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 }), 1.1, 5.5, -0.8, root, 0); tip.castShadow = false;
  return done(root, 'prop');
}
function buildBarrel() {
  const root = new THREE.Group(), c = [0xd9a520, 0x2f7a5a, 0xb8402e][Math.floor(rnd() * 3)];
  part(new THREE.CylinderGeometry(0.33, 0.33, 0.95, 14), toon(c), 0, 0.475, 0, root);
  for (const y of [0.25, 0.7]) part(new THREE.CylinderGeometry(0.345, 0.345, 0.05, 14), toon(0x2a2c33), 0, y, 0, root, 0);
  const cap = part(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 14), toon(0xf2f7fb), 0, 0.98, 0, root, 0); cap.castShadow = false; // snow on top
  return done(root, 'prop');
}

// ---- desert gas station ---------------------------------------------------------------------------
const rock = (x, z, yaw = 0) => ({ id: 'rock', x, z, yaw, solid: { type: 'circle', r: 0.9 } });
const cactus = (x, z) => ({ id: 'cactus', x, z, yaw: 0, solid: { type: 'circle', r: 0.3 } });
const DESERT = {
  arena: { width: 26, depth: 16, wallThickness: 0.3, wallHeight: 1.0 },
  props: [
    { id: 'pump', x: -2.0, z: -0.8, yaw: 0, solid: { type: 'box', hx: 0.4, hz: 0.3 } },
    { id: 'pump', x: 2.0, z: -0.8, yaw: 0, solid: { type: 'box', hx: 0.4, hz: 0.3 } },
    rock(-9.0, -3.0), rock(8.6, 2.6, 1), rock(-6.2, 4.4, 2), rock(11.6, -2.0, 3),
    cactus(-11.2, 2.0), cactus(11.6, 5.6), cactus(6.0, -2.6), cactus(-10.6, -6.2), cactus(-11.4, 6.2),
    wreck(5.0, 3.2, true),
    barrel(-0.8, 3.6), barrel(-11.6, -1.6), barrel(9.4, -0.4),
    { id: 'lamp_post', x: -1.2, z: -7.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'lamp_post', x: 11.6, z: -7.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'weapon_rack', x: 9.0, z: -7.45, yaw: 0, solid: { type: 'box', hx: 0.9, hz: 0.25 } },
  ],
  rack: { x: 9.0, z: -7.45 }, station: { x: -3.0, z: 7.3 }, start: { x: 0, z: 2.6 },
  spawnX: [-3.2, 2.0, 0.2, 4.8, -6.4, -8.0], spawnZ: -7.15, entryZ: -4.8,
  shadow: { left: -15, right: 15, top: 10, bottom: -10 },
};
function sand() {
  const A = CONFIG.arena, root = new THREE.Group();
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#d9b77a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) { g.fillStyle = ['#cfa868', '#e3c58c', '#c79c5c'][i % 3]; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 7, 2 + rnd() * 3); }
    g.fillStyle = '#4a4a4e'; g.fillRect(0, h * 0.42, w, h * 0.2);                               // the forecourt
    g.fillStyle = '#e8e2d0'; for (let x = 10; x < w; x += 60) g.fillRect(x, h * 0.515, 30, 5);  // its markings
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(A.width, A.depth), toon(0xffffff, { map: tex })); top.rotation.x = -Math.PI / 2; top.position.y = 0.002; top.receiveShadow = true; root.add(top);
  const land = new THREE.Mesh(new THREE.CircleGeometry(110, 40), toon(0xcfa868)); land.rotation.x = -Math.PI / 2; land.position.y = -0.03; root.add(land);
  // the canopy over the pumps: four thin posts hold a flat roof (drawn only; the pumps are the solid part)
  const white = toon(0xf2efe6), red = toon(0xd9382a);
  part(new THREE.BoxGeometry(7.4, 0.3, 3.4), white, 0, 3.6, -0.8, root); part(new THREE.BoxGeometry(7.5, 0.16, 3.5), red, 0, 3.4, -0.8, root, 0);
  for (const x of [-2, 2]) part(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 8), white, x, 2.5, -0.8, root, 0);
  return done(root, 'ground');
}
const adobe = () => panelWall((g, w, h) => {
  g.fillStyle = '#c98f5a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 50; i++) { g.fillStyle = ['#b87d4a', '#d6a06a', '#a86d3c'][i % 3]; g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 20, 3 + rnd() * 9); }
}, 0x8a5a34);
const noonSky = () => gradientSky(0x1f63c8, 0x86c4ee, 0xf2e2b8, { geo: new THREE.BoxGeometry(1, 1, 1), color: 0xb5673a, n: 40, r: 50, spread: 26, h: 7, hSpread: 12, w: 9 }, (root) => {
  const sun = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ color: 0xfffbe0, fog: false })); sun.position.set(20, 80, -50); sun.lookAt(0, 0, 0); root.add(sun);
  // the station's sign on a tall pole outside the wall
  const dark = new THREE.MeshBasicMaterial({ color: 0x4a4a4e, fog: false });
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.4, 12, 0.4), dark); pole.position.set(-15, 6, -11); root.add(pole);
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 0.3), new THREE.MeshBasicMaterial({ color: 0xd9382a, fog: false })); board.position.set(-15, 11, -11); root.add(board);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.6, 0.34), new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false })); stripe.position.set(-15, 11, -11); root.add(stripe);
});
function buildPump() {
  const root = new THREE.Group();
  part(new THREE.BoxGeometry(0.8, 1.5, 0.6), toon(0xd9382a), 0, 0.85, 0, root);
  part(new THREE.BoxGeometry(0.9, 0.2, 0.7), toon(0xf2efe6), 0, 1.7, 0, root);
  part(new THREE.BoxGeometry(0.5, 0.34, 0.03), new THREE.MeshBasicMaterial({ color: 0x9fe8ff }), 0, 1.2, 0.31, root, 0);
  part(new THREE.BoxGeometry(1.2, 0.1, 0.9), toon(0x8a8a8e), 0, 0.05, 0, root, 0);
  const hose = part(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), toon(0x1d1f26), 0.44, 0.8, 0, root, 0); hose.rotation.z = 0.25;
  return done(root, 'prop');
}
function buildRock() {
  const root = new THREE.Group(), stone = toon([0xb5673a, 0xa85a30, 0xc27848][Math.floor(rnd() * 3)]);
  const a = part(new THREE.DodecahedronGeometry(0.95, 0), stone, 0, 0.55, 0, root); a.scale.set(1.1, 0.95 + rnd() * 0.4, 0.95); a.rotation.set(rnd(), rnd() * 3, rnd() * 0.3);
  const b = part(new THREE.DodecahedronGeometry(0.5, 0), stone, -0.7, 0.3, 0.35, root); b.rotation.set(rnd() * 2, rnd() * 3, 0);
  return done(root, 'prop');
}
function buildCactus() {
  const root = new THREE.Group(), green = toon(0x4f9a52);
  part(new THREE.CylinderGeometry(0.22, 0.26, 2.2, 9), green, 0, 1.1, 0, root);
  for (const [sx, y, len] of [[1, 1.1, 0.7], [-1, 1.4, 0.55]]) {
    const arm = part(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 7), green, sx * 0.4, y, 0, root, 0.02); arm.rotation.z = Math.PI / 2;
    part(new THREE.CylinderGeometry(0.12, 0.13, len, 7), green, sx * 0.62, y + len / 2, 0, root, 0.02);
  }
  return done(root, 'prop');
}

// ---- neon street (the junkyard's proven layout, dressed as a city street) -------------------------
const hydrant = (x, z) => ({ id: 'hydrant', x, z, yaw: 0, solid: { type: 'circle', r: 0.28 } });
const neon = (x, z, yaw = 0) => ({ id: 'neon_post', x, z, yaw, solid: { type: 'circle', r: 0.22 } });
const CITY = {
  arena: { width: 24, depth: 14, wallThickness: 0.3, wallHeight: 2.6 },
  props: [
    { id: 'bus', x: -9.6, z: 0.2, yaw: 0, solid: { type: 'box', hx: 1.25, hz: 3.0 } },
    wreck(-4.6, -1.4), wreck(4.6, -1.4, true), wreck(3.2, 3.4),
    neon(-6.2, 3.4), neon(7.6, 0.6, 1), neon(10.6, 4.4, 2),
    hydrant(9.6, 2.0), hydrant(1.1, -1.0), hydrant(10.5, -2.6), hydrant(-1.6, 0.4),
    { id: 'crate', x: 8.4, z: 5.6, yaw: 0.3, solid: { type: 'box', hx: 0.5, hz: 0.5 } },
    { id: 'lamp_post', x: -1.2, z: -6.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'lamp_post', x: 10.8, z: -6.5, yaw: 0, solid: { type: 'circle', r: 0.15 } },
    { id: 'weapon_rack', x: 8.0, z: -6.45, yaw: 0, solid: { type: 'box', hx: 0.9, hz: 0.25 } },
  ],
  rack: { x: 8.0, z: -6.45 }, station: { x: -3.0, z: 6.3 }, start: { x: 0, z: 2.2 },
  spawnX: [-3.0, 2.0, 0.2, 4.8, -6.4, -7.5], spawnZ: -6.15, entryZ: -3.9,
  shadow: { left: -14, right: 14, top: 9, bottom: -9 },
};
const NEON = [0xff3df2, 0x19f0ff, 0xffe14d];
function asphalt() {
  const A = CONFIG.arena, root = new THREE.Group();
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#2a2b33'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { g.fillStyle = ['#24252c', '#32333c', '#1e1f25'][i % 3]; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 5); }
    g.fillStyle = '#e8e2d0'; for (let x = 20; x < w; x += 80) g.fillRect(x, h * 0.5 - 4, 44, 8);  // centre line
    g.fillStyle = '#ffd23f'; g.fillRect(0, h * 0.12, w, 5); g.fillRect(0, h * 0.88, w, 5);         // kerb lines
    for (let i = 0; i < 10; i++) { const c = ['rgba(255,61,242,0.22)', 'rgba(25,240,255,0.22)'][i % 2]; g.fillStyle = c; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 40, 8 + rnd() * 16, 0, 0, Math.PI * 2); g.fill(); } // puddles catching the neon
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(A.width, A.depth), toon(0xffffff, { map: tex })); top.rotation.x = -Math.PI / 2; top.position.y = 0.002; top.receiveShadow = true; root.add(top);
  const land = new THREE.Mesh(new THREE.CircleGeometry(110, 40), toon(0x16171c)); land.rotation.x = -Math.PI / 2; land.position.y = -0.03; root.add(land);
  return done(root, 'ground');
}
const shopfronts = () => panelWall((g, w, h) => {
  g.fillStyle = '#23242c'; g.fillRect(0, 0, w, h);
  for (let x = 6; x < w; x += 42) { g.fillStyle = ['#ff3df2', '#19f0ff', '#ffe14d'][(x / 42 | 0) % 3]; g.globalAlpha = 0.85; g.fillRect(x, h * 0.3, 30, h * 0.5); g.globalAlpha = 1; g.fillStyle = '#0b0b10'; g.fillRect(x + 13, h * 0.3, 3, h * 0.5); }
  g.fillStyle = '#3a3b46'; g.fillRect(0, 0, w, h * 0.16);
}, 0x121318);
const nightCity = () => gradientSky(0x05030f, 0x2a1048, 0x6a2a6a, { geo: new THREE.BoxGeometry(1, 1, 1), color: 0x100a1c, n: 70, r: 34, spread: 30, h: 14, hSpread: 26, w: 6 }, (root) => {
  // lit windows on the nearer towers, as three big glowing signs
  NEON.forEach((c, i) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(5, 9), new THREE.MeshBasicMaterial({ color: c, fog: false })); s.position.set(-22 + i * 22, 13 + i * 3, -30); root.add(s);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.2), new THREE.MeshBasicMaterial({ color: 0x100a1c, fog: false })); bar.position.set(-22 + i * 22, 13 + i * 3, -29.9); root.add(bar); });
}, true);
function buildHydrant() {
  const root = new THREE.Group(), red = toon(0xd9382a);
  part(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 10), red, 0, 0.3, 0, root);
  part(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 0.6, 0, root, 0.02);
  const cap = part(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), red, 0, 0.4, 0, root, 0); cap.rotation.z = Math.PI / 2;
  return done(root, 'prop');
}
let neonN = 0;
function buildNeonPost() {
  const root = new THREE.Group(), c = NEON[neonN++ % 3], glow = new THREE.MeshBasicMaterial({ color: c });
  part(new THREE.CylinderGeometry(0.09, 0.12, 4, 8), toon(0x23242c), 0, 2, 0, root);
  const sign = part(new THREE.BoxGeometry(1.5, 0.7, 0.12), glow, 0, 3.3, 0, root); sign.castShadow = false;
  part(new THREE.BoxGeometry(1.1, 0.12, 0.14), new THREE.MeshBasicMaterial({ color: 0x0b0b10 }), 0, 3.3, 0, root, 0);
  const ring = part(new THREE.TorusGeometry(0.3, 0.05, 6, 16), glow, 0, 2.4, 0, root, 0); ring.castShadow = false;
  return done(root, 'prop');
}
function buildBus() {
  const root = new THREE.Group();
  part(new THREE.BoxGeometry(2.5, 2.3, 6.0), toon(0xe0a020), 0, 1.45, 0, root);
  part(new THREE.BoxGeometry(2.54, 0.8, 5.4), toon(0x23303a), 0, 1.85, 0, root, 0); // window band
  part(new THREE.BoxGeometry(2.56, 0.16, 6.04), toon(0x1d1f26), 0, 0.5, 0, root, 0);
  for (const z of [-2, 2]) for (const x of [-1.2, 1.2]) { const w = part(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 12), toon(0x1d1f26), x, 0.42, z, root, 0.02); w.rotation.z = Math.PI / 2; }
  const lights = part(new THREE.BoxGeometry(1.8, 0.16, 0.05), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), 0, 0.9, 3.01, root, 0); lights.castShadow = false;
  return done(root, 'prop');
}

// ---- public -----------------------------------------------------------------------------------
const lampsOf = (L, extra = []) => L.props.filter((p) => p.id === 'lamp_post').map((p) => ({ x: p.x, z: p.z + 0.6, color: 0xffd59a })).concat(extra);
const DEFS = {
  graveyard: {
    layout: GRAVEYARD,
    builders: { roof: buildGrass, parapet: buildStoneWall, sky: buildNightSky, gravestone: buildGravestone, crypt: buildCrypt, dead_tree: buildDeadTree },
    env: {
      fog: { color: 0x1a2a36, near: 9, far: 46 },
      sun: { color: 0xa9c2ff, intensity: 1.7, position: [-8, 14, -9] }, // moonlight from the north-west
      hemi: { sky: 0x8a9fdc, ground: 0x2a3a30, intensity: 1.15 },
      lamps: lampsOf(GRAVEYARD, [{ x: -7.6, z: -4.2, color: 0x8cff6a }]), // the crypt glows green
    },
  },
  junkyard: {
    layout: JUNKYARD,
    builders: { roof: dirt, parapet: rustFence, sky: duskSky, wreck: buildWreck, container: buildContainer, tyres: buildTyres },
    env: {
      fog: { color: 0xb07a52, near: 16, far: 70 },
      sun: { color: 0xffc890, intensity: 2.3, position: [9, 9, -8] }, // a low sun in the north-east: long shadows
      hemi: { sky: 0xffb890, ground: 0x4a3a30, intensity: 0.95 },
      lamps: [],
    },
  },
  arctic: {
    layout: ARCTIC,
    builders: { roof: snow, parapet: snowBank, sky: auroraSky, ice_rock: buildIceRock, hut: buildHut, barrel: buildBarrel },
    env: {
      fog: { color: 0x3a5a70, near: 12, far: 55 },
      sun: { color: 0xcfe6ff, intensity: 1.9, position: [-7, 13, 6] },
      hemi: { sky: 0x9fe0d0, ground: 0x8aa0b4, intensity: 1.2 },
      lamps: lampsOf(ARCTIC, [{ x: -6.4, z: -0.4, color: 0xffd98a }]), // light from the hut's window
      snow: true,
    },
  },
};

Object.assign(DEFS, {
  desert: {
    layout: DESERT,
    builders: { roof: sand, parapet: adobe, sky: noonSky, pump: buildPump, rock: buildRock, cactus: buildCactus, wreck: buildWreck, barrel: buildBarrel },
    env: {
      fog: { color: 0xe6d0a0, near: 28, far: 95 },
      sun: { color: 0xfff4d6, intensity: 3.1, position: [5, 16, -3] }, // nearly overhead: short, hard shadows
      hemi: { sky: 0xbfe0ff, ground: 0xd9b77a, intensity: 1.25 },
      lamps: [],
    },
  },
  city: {
    layout: CITY,
    builders: { roof: asphalt, parapet: shopfronts, sky: nightCity, hydrant: buildHydrant, neon_post: buildNeonPost, bus: buildBus, wreck: buildWreck },
    env: {
      fog: { color: 0x1c1030, near: 11, far: 52 },
      sun: { color: 0xb49aff, intensity: 1.5, position: [-6, 13, 7] },
      hemi: { sky: 0xff7ad0, ground: 0x20324e, intensity: 1.15 },
      lamps: CITY.props.filter((p) => p.id === 'neon_post').map((p, i) => ({ x: p.x, z: p.z, color: NEON[i % 3] })).concat(lampsOf(CITY)),
      snow: { rain: true }, // the same falling-particle system as the ice station, faster and thinner
    },
  },
});

// Sets up the chosen map. Returns what the view needs to light it: { id, fog, sun, hemi, shadow, lamps, snow }.
export function applyMap(id) {
  const D = DEFS[id];
  if (!D) return { id: 'rooftop' };
  applyLayout(D.layout);
  Object.assign(REGISTRY, D.builders);
  return { id, shadow: D.layout.shadow, ...D.env };
}
