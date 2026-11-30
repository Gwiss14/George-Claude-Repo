// Maps (player asked: "add ... a new map"). A map is a layout (arena size, props and their solid shapes,
// where the rack, the power-up machine and the bench stand, where zombies come in) plus a look (ground,
// walls, sky, light, fog). applyMap() must run before the game and the view are created: it rewrites the
// shared layout the game reads and swaps the registry's ground, wall and sky builders.
//
//   rooftop    the original roof at sunset, 16 x 10 m
//   graveyard  a walled graveyard at night, 22 x 16 m, with gravestones and a crypt for cover

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { PROPS, WEAPON_PADS, JUNO_START, SPAWN_X, setSpawnZ } from '../game/level.js';
import { REGISTRY } from '../view/registry.js';
import { POWER_STATION, POWER_PADS, UPGRADE_BENCH, UPGRADE_PAD } from './setup.js';

export const MAPS = {
  rooftop: { name: 'ROOFTOP', text: 'The roof at sunset. Small and open: nowhere to hide.' },
  graveyard: { name: 'GRAVEYARD', text: 'A walled graveyard at night. Bigger, foggy, with gravestones and a crypt for cover.' },
};

// How tall each graveyard prop is, for bullets (the game's ray casts read this).
export const MAP_SOLID_HEIGHT = { gravestone: 0.9, crypt: 2.7, dead_tree: 4 };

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
  for (const o of [POWER_STATION, UPGRADE_BENCH, UPGRADE_PAD, ...POWER_PADS]) { o.x += dx; o.z += dz; }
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

// ---- public -----------------------------------------------------------------------------------
// Sets up the chosen map. Returns what the view needs to light it: { fog, sun, hemi, shadow, lamps }.
export function applyMap(id) {
  if (id !== 'graveyard') return { id: 'rooftop' };
  applyLayout(GRAVEYARD);
  Object.assign(REGISTRY, { roof: buildGrass, parapet: buildStoneWall, sky: buildNightSky, gravestone: buildGravestone, crypt: buildCrypt, dead_tree: buildDeadTree });
  return {
    id: 'graveyard',
    fog: { color: 0x1a2a36, near: 9, far: 46 },
    sun: { color: 0xa9c2ff, intensity: 1.7, position: [-8, 14, -9] }, // moonlight from the north-west
    hemi: { sky: 0x8a9fdc, ground: 0x2a3a30, intensity: 1.15 },
    shadow: GRAVEYARD.shadow,
    lamps: GRAVEYARD.props.filter((p) => p.id === 'lamp_post').map((p) => ({ x: p.x, z: p.z + 0.6, color: 0xffd59a })).concat([{ x: -7.6, z: -4.2, color: 0x8cff6a }]), // the crypt glows green
  };
}
