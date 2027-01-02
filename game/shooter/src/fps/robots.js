// The machines of BOT BATTLE (player asked: "add the same changes to rooftop shootout"): robots built here
// from bevelled plates and tubes, the same five as in Jane and Finch, with seams and scuffs for the close
// first-person view. Hips, knees, a gun that kicks back, and eyes that flare before a shot.

import * as THREE from 'three';
import { CONFIG } from '../config.js';

// parts: [shape, x,y,z, sizeX,sizeY,sizeZ, colour, bone, pivotY,pivotZ, tiltX,tiltZ, glow]. b = bevelled plate, c = tube along z, y = upright tube.
// bones: 0 body, 1/2 thighs, 3/4 shins, 5/6 paired legs with their own pivot, 7 gun. mirror() makes the other side.
const mirror = L=>L.flatMap(p=>{const q=[...p];q[1]=-p[1];q[8]=[0,2,1,4,3,6,5,7][p[8]||0];q[12]=-(p[12]||0);return[p,q]}),
  STEEL = 0x66717d,DARK=0x2c3138,BLACK=0x16191e;
export const PARTS = {
trooper:{hip:.84,pace:1.15,parts:[["b",0,1.16,0,.36,.4,.24,0x56636f],["b",0,1.2,.1,.26,.24,.1,DARK],["b",0,.92,0,.26,.14,.2,DARK],["b",0,1.18,-.17,.28,.34,.14,BLACK],["y",.09,1.42,-.2,.02,.26,.02,DARK],
 ["y",0,1.4,0,.07,.08,.07,BLACK],["b",0,1.52,.02,.2,.2,.22,0x7c8894],["b",0,1.53,.13,.17,.05,.03,0xff3b22,0,0,0,0,0,1],["b",0,1.63,-.02,.08,.04,.2,0xd99a22],
 ...mirror([["b",.26,1.32,0,.16,.14,.2,0xd99a22,0,0,0,0,-.2],["b",.12,.68,0,.14,.32,.17,STEEL,1],["y",.12,.5,.01,.07,.17,.07,BLACK,1,0,0,0,1.57],["b",.12,.3,.01,.12,.34,.15,0x56636f,3,.5,.01],["b",.12,.06,.05,.13,.1,.28,DARK,3,.5,.01],["b",.29,1.12,.03,.1,.26,.11,STEEL,0,0,0,-.3]]),
 ["b",.24,.99,.17,.09,.1,.28,DARK],["b",-.16,1.0,.24,.09,.1,.34,DARK,0,0,0,0,0],["b",.06,1.04,.36,.08,.13,.46,BLACK,7],["c",.06,1.06,.68,.035,.035,.26,STEEL,7],["b",.06,1.06,.8,.06,.06,.05,0xff3b22,7,0,0,0,0,1],["b",.06,.92,.3,.05,.16,.09,DARK,7]]},
hound:{hip:.5,pace:1.5,parts:[["b",0,.66,0,.3,.22,.72,0x3b4149],["b",0,.78,-.04,.2,.06,.5,0xb3261e],["b",0,.66,-.42,.2,.16,.16,BLACK],["c",0,.76,-.58,.03,.03,.3,STEEL],["b",0,.74,.42,.16,.14,.14,BLACK],["b",0,.82,.56,.2,.17,.28,0x59636e],["b",0,.74,.68,.16,.05,.16,0xc9ccd0],["b",0,.86,.7,.17,.04,.03,0xff3b22,0,0,0,0,0,1],
 ...mirror([["y",.19,.66,.28,.1,.1,.1,BLACK,5,.66,.28,0,1.57],["b",.2,.48,.25,.08,.32,.11,STEEL,5,.66,.28,.25],["b",.2,.2,.3,.06,.32,.07,DARK,5,.66,.28,-.25],["b",.2,.04,.35,.09,.07,.13,BLACK,5,.66,.28],
 ["y",.19,.66,-.28,.11,.1,.11,BLACK,6,.66,-.28,0,1.57],["b",.2,.48,-.25,.09,.34,.14,STEEL,6,.66,-.28,-.3],["b",.2,.2,-.25,.06,.32,.07,DARK,6,.66,-.28,.3],["b",.2,.04,-.27,.09,.07,.13,BLACK,6,.66,-.28]])]},
mortar:{hip:.5,pace:1,parts:[...mirror([["b",.3,.2,0,.2,.3,.86,BLACK],["b",.3,.37,0,.24,.07,.9,0x59643d],["c",.41,.2,.28,.09,.09,.04,STEEL],["c",.41,.2,0,.09,.09,.04,STEEL],["c",.41,.2,-.28,.09,.09,.04,STEEL],["b",.22,.86,-.14,.1,.26,.2,DARK]]),
 ["b",0,.42,0,.46,.26,.66,0x6d7a4a],["y",0,.6,0,.2,.12,.2,BLACK],["b",0,.82,0,.4,.34,.42,0x59643d],["b",0,.9,.22,.24,.08,.04,0xffb02a,0,0,0,0,0,1],["y",-.01,1.16,.02,.15,.52,.15,DARK,7,0,0,.5],["y",-.01,1.38,.14,.17,.08,.17,0xd99a22,7,0,0,.5],["b",.26,1.02,-.16,.12,.26,.18,STEEL]]},
jugger:{hip:.72,pace:.9,parts:[["b",0,1.06,0,.62,.5,.44,0x35537f],["b",0,1.12,.2,.4,.3,.12,0x27406a],["b",0,.76,0,.4,.16,.3,BLACK],["b",0,1.06,-.28,.46,.42,.2,DARK],["y",.15,1.36,-.3,.05,.18,.05,BLACK],["y",-.15,1.36,-.3,.05,.18,.05,BLACK],["b",0,1.36,.1,.24,.16,.24,STEEL],["b",0,1.37,.23,.2,.05,.03,0xff3b22,0,0,0,0,0,1],
 ...mirror([["b",.44,1.26,0,.28,.24,.36,0xdfe3e8,0,0,0,0,-.12],["b",.19,.56,0,.2,.3,.24,STEEL,1],["y",.19,.4,.01,.1,.24,.1,BLACK,1,0,0,0,1.57],["b",.19,.24,0,.2,.28,.24,0x35537f,3,.4,.01],["b",.19,.06,.05,.24,.12,.38,DARK,3,.4,.01],
 ["b",.48,1.02,.02,.16,.24,.18,DARK],["b",.48,.86,.24,.2,.22,.48,0x35537f,7],["c",.44,.9,.58,.04,.04,.3,BLACK,7],["c",.52,.9,.58,.04,.04,.3,BLACK,7],["c",.48,.82,.58,.04,.04,.3,BLACK,7],["c",.48,.87,.7,.1,.1,.05,STEEL,7]])]},
overseer:{hip:.76,pace:.8,parts:[["b",0,1.12,0,.56,.46,.42,0x22252b],["b",0,1.16,.2,.34,.28,.12,0x8f1d18],["y",0,1.14,.27,.09,.05,.09,0xff3b22,0,0,0,1.57,0,1],["b",0,.82,0,.36,.18,.28,BLACK],["b",0,1.16,-.28,.5,.5,.2,DARK],["b",0,1.5,.06,.24,.22,.26,0x8f1d18],["b",0,1.52,.2,.2,.05,.03,0xffd23f,0,0,0,0,0,1],["b",0,1.4,.16,.16,.07,.1,STEEL],
 ...mirror([["b",.13,1.7,.02,.05,.24,.07,0xe2c25a,0,0,0,0,-.4],["b",.42,1.36,0,.3,.22,.38,0x8f1d18,0,0,0,0,-.15],["b",.42,1.49,0,.22,.05,.3,0xe2c25a,0,0,0,0,-.15],["b",.17,.6,0,.18,.32,.22,STEEL,1],["y",.17,.42,.01,.09,.22,.09,BLACK,1,0,0,0,1.57],["b",.17,.26,0,.18,.3,.22,0x22252b,3,.42,.01],["b",.17,.06,.05,.22,.12,.36,0x8f1d18,3,.42,.01],["y",.2,1.5,-.32,.06,.34,.06,STEEL,0,0,0,-.3]]),
 ["b",.48,1.08,.02,.16,.3,.18,DARK],["b",.48,.9,.22,.24,.26,.46,0x22252b,7],["c",.48,.9,.56,.1,.1,.34,STEEL,7],["c",.48,.9,.72,.075,.075,.04,0xff3b22,7,0,0,0,0,1],
 ["b",-.48,1.08,.02,.18,.32,.2,DARK],["b",-.52,.78,.1,.28,.4,.32,0x22252b],["b",-.52,.54,.14,.34,.2,.4,0x8f1d18],["b",-.52,.52,.36,.3,.08,.08,0xe2c25a]]}};;

// body height of each robot as built above, in metres
const TALL = { trooper: 1.66, hound: 0.95, mortar: 1.42, jugger: 1.45, overseer: 1.72 };

// a sheet of panel seams, rivets, grime and scratches, laid over every plate
let sheet = null;
function panels() {
  if (sheet) return sheet;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'), R = (a, b) => a + Math.random() * (b - a);
  x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < 0.6 ? '30,26,22' : '255,255,255'},${R(0.02, 0.07)})`; x.beginPath(); x.arc(R(0, 512), R(0, 512), R(3, 26), 0, 7); x.fill(); }
  const cut = (X, Y, W, H, n) => {
    if (n && (W > 90 || H > 90)) { const k = R(0.35, 0.65); if (W > H) { cut(X, Y, W * k, H, n - 1); cut(X + W * k, Y, W * (1 - k), H, n - 1); } else { cut(X, Y, W, H * k, n - 1); cut(X, Y + H * k, W, H * (1 - k), n - 1); } return; }
    x.fillStyle = `rgba(0,0,0,${R(0, 0.12)})`; x.fillRect(X, Y, W, H);
    x.strokeStyle = 'rgba(12,12,16,.75)'; x.lineWidth = 3; x.strokeRect(X, Y, W, H);
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.strokeRect(X + 3, Y + 3, W - 5, H - 5);
    for (const [a, b] of [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10]]) { x.fillStyle = 'rgba(20,20,24,.7)'; x.beginPath(); x.arc(X + a, Y + b, 2.6, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(X + a - 1.5, Y + b - 2, 2, 1); }
  };
  cut(0, 0, 512, 512, 6);
  for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(255,255,255,${R(0.15, 0.5)})`; x.lineWidth = R(0.5, 1.6); const a = R(0, 512), b = R(0, 512); x.beginPath(); x.moveTo(a, b); x.lineTo(a + R(-28, 28), b + R(-10, 10)); x.stroke(); }
  sheet = new THREE.CanvasTexture(c); sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping; sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4;
  return sheet;
}

// one geometry per bone (and one for its glowing parts)
function buildBones(Z) {
  const bones = {}, col = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler();
  Z.parts.forEach(([sh, x, y, z, sx, sy, sz, c, bone = 0, py = 0, pz = 0, tx = 0, tz = 0, glow = 0], part) => {
    const key = `${bone}${glow ? 'g' : ''}`, B = (bones[key] ??= { bone, glow, py, pz, P: [], N: [], C: [], U: [] });
    col.setHex(c); q.setFromEuler(e.set(tx, 0, tz));
    const tri = (...t) => {
      const L = t.map((p) => new THREE.Vector3(...p)), flat = L[1].clone().sub(L[0]).cross(L[2].clone().sub(L[0])).normalize(), n = flat.clone().applyQuaternion(q);
      const ax = Math.abs(flat.x) > Math.abs(flat.y) && Math.abs(flat.x) > Math.abs(flat.z) ? ['z', 'y'] : Math.abs(flat.y) > Math.abs(flat.z) ? ['x', 'z'] : ['x', 'y'];
      for (const p of L) { B.U.push(p[ax[0]] * 1.15 + part * 0.37, p[ax[1]] * 1.15 + part * 0.61); const w = p.clone().applyQuaternion(q); B.P.push(w.x + x, w.y + y, w.z + z); B.N.push(n.x, n.y, n.z); B.C.push(col.r, col.g, col.b); }
    };
    const poly = (p) => { for (let i = 1; i < p.length - 1; i++) tri(p[0], p[i], p[i + 1]); };
    const ring = (a, b) => { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; poly([a[i], a[j], b[j], b[i]]); } };
    if (sh === 'b') {
      const X = sx / 2, Y = sy / 2, D = sz / 2, k = Math.min(0.035, Math.min(sx, sy, sz) * 0.28);
      const o = (u, w, d, h) => [[u - d, -w], [u, -w + d], [u, w - d], [u - d, w], [-u + d, w], [-u, w - d], [-u, -w + d], [-u + d, -w]].map((p) => [p[0], p[1], h]);
      const L = [o(X - k, Y - k, k * 0.6, -D), o(X, Y, k, -D + k), o(X, Y, k, D - k), o(X - k, Y - k, k * 0.6, D)];
      poly([...L[0]].reverse()); for (let i = 0; i < 3; i++) ring(L[i], L[i + 1]); poly(L[3]);
    } else {
      const n = 16, o = (h) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return sh === 'c' ? [Math.cos(t) * sx, Math.sin(t) * sy, (h * sz) / 2] : [Math.cos(t) * sx, (h * sy) / 2, -Math.sin(t) * sz]; });
      const a = o(-1), b = o(1); poly([...a].reverse()); ring(a, b); poly(b);
    }
  });
  for (const B of Object.values(bones)) {
    const g = (B.geo = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(B.C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.U, 2));
  }
  return bones;
}

export class Robots {
  constructor() { this.built = {}; this.ready = true; }

  make(kind) {
    const id = kind.slice(4), Z = PARTS[id];
    if (!Z) return null;
    const bones = (this.built[id] ??= buildBones(Z));
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, map: panels(), roughness: 0.38, metalness: 0.12 });
    metal.color.setScalar(1.9); // the evening light is dim: lift the paint so they read against the skyline
    const lamp = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: id === 'overseer' ? 0xffb020 : 0xff2a14, roughness: 0.3 });
    const holder = new THREE.Group(), pivot = new THREE.Group(), body = new THREE.Group(); holder.add(pivot); pivot.add(body);
    body.scale.setScalar(CONFIG.enemies[kind].height / TALL[id]);
    const J = {}, hipZ = 0;
    const joint = (n, parent, y, z) => (J[n] ??= (() => { const g = new THREE.Group(); g.position.set(0, y, z); parent.add(g); g.userData.at = [y, z]; return g; })());
    for (const B of Object.values(bones)) {
      let g = body, oy = 0, oz = 0;
      if (B.bone >= 1 && B.bone <= 4) { const side = B.bone % 2 ? 1 : 2; g = joint(side, body, Z.hip, hipZ); oy = Z.hip; oz = hipZ; if (B.bone > 2) { g = joint(B.bone, g, B.py - Z.hip, B.pz - hipZ); oy = B.py; oz = B.pz; } }
      else if (B.bone === 5 || B.bone === 6) { g = joint(B.bone, body, B.py, B.pz); oy = B.py; oz = B.pz; }
      else if (B.bone === 7) g = joint(7, body, 0, 0);
      const m = new THREE.Mesh(B.geo, B.glow ? lamp : metal); m.position.set(0, -oy, -oz); m.castShadow = true; g.add(m);
    }
    return { holder, pivot, J, Z, metal, lamp, materials: [metal, lamp], stride: Math.random() * 6, kick: 0, fade: 1, t: Math.random() * 6 };
  }

  pose(z, f, dt, flash) {
    const P = z.pivot, J = z.J, down = f.state === 'knocked_down' || f.state === 'defeated', go = down ? 0 : Math.min(1, f.speedNow / 1.2);
    z.t += dt; z.stride += f.speedNow * dt * 3.1 * z.Z.pace;
    const s = Math.sin(z.stride) * go, c = Math.cos(z.stride) * go;
    P.rotation.set(0, 0, 0); P.position.set(0, Math.abs(c) * 0.025, 0);
    if (J[1]) { J[1].rotation.x = s * 0.62 - 0.06; J[2].rotation.x = -s * 0.62 - 0.06; }
    if (J[3]) { J[3].rotation.x = 0.12 + 0.95 * Math.max(0, -c); J[4].rotation.x = 0.12 + 0.95 * Math.max(0, c); }
    if (J[5]) { J[5].rotation.x = s * 0.7; J[6].rotation.x = -s * 0.7; }
    z.kick = Math.max(0, z.kick - dt * 7); if (f.justFired) { z.kick = 1; f.justFired = false; }
    if (J[7]) J[7].position.z = -z.kick * 0.12;
    if (down) { const k = Math.min(1, f.stateTime / 0.35); P.rotation.x = -1.5 * k * k; P.position.y = 0.16 * k; }
    else if (f.charge) P.rotation.x = f.charge.phase === 'run' ? 0.35 : -0.2;
    else if (f.state === 'hurt') P.rotation.x = -0.18 * Math.sin(Math.min(1, f.stateTime / 0.3) * Math.PI);
    else if (f.state === 'attack') { const a = CONFIG.attacks[f.attack], u = Math.min(1, f.stateTime / a.length); P.rotation.x = u < a.lands ? -0.25 * (u / a.lands) : 0.4 * Math.sin(((u - a.lands) / (1 - a.lands)) * Math.PI); }
    // eyes: a low glow, a hard flare while aiming, dead when it is down
    const aim = f.aimT > 0 ? f.aimT : 0;
    z.lamp.emissiveIntensity = down ? (f.state === 'defeated' && Math.sin(z.t * 40) > 0.3 && f.stateTime < 0.6 ? 2 : 0.05) : 1 + aim * 6 + 0.15 * Math.sin(z.t * 5);
    z.metal.emissive.setScalar(flash);
    if (!flash) { if (f.chillT > 0) z.metal.emissive.setRGB(0.12, 0.38, 0.6); else if (f.burnT > 0) z.metal.emissive.setRGB(0.55, 0.22, 0.02).multiplyScalar(0.7 + 0.3 * Math.sin(z.t * 18)); }
    const fade = f.state === 'defeated' ? Math.max(0, 1 - Math.max(0, f.stateTime - 1.2) / 0.7) : 1;
    if (fade !== z.fade) { z.fade = fade; for (const m of z.materials) { m.transparent = fade < 1; m.opacity = fade; m.depthWrite = fade >= 1; } }
  }
}
