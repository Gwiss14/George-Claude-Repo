// Zombie bodies for the enemies (player asked: "use higgsfield to make the player models look like zombies").
// Seven rigged, walking models (regular, Grudge, runner, boomer, tank, the Reaper, the Screamer) were generated with Higgsfield
// (Meshy text-to-3D, Monster_Walk clip) and are
// packed into the page. Each enemy keeps its game logic and hit circle; only its look is swapped: the
// placeholder body is hidden and an animated zombie copy rides on the same object.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CONFIG } from '../config.js';
import zombieUrl from './models/zombie.glb?url';
import bruteUrl from './models/zombie_brute.glb?url';
import runnerUrl from './models/zombie_runner.glb?url';
import boomerUrl from './models/zombie_boomer.glb?url';
import tankUrl from './models/zombie_tank.glb?url';
import reaperUrl from './models/zombie_reaper.glb?url';
import screamerUrl from './models/zombie_screamer.glb?url';

// which model each enemy kind wears, and a colour tint to tell them apart
const LOOKS = {
  crow:       { model: 'zombie', tint: null },
  crow_elite: { model: 'zombie', tint: 0xffa060 }, // the wrench throwers: orange-tinged
  grudge:     { model: 'brute',  tint: null },
  reaper:     { model: 'reaper', tint: null, glow: 0x2a0e4a },        // the second boss: a hooded reaper, faint purple glow
  screamer:   { model: 'screamer', tint: null, glow: 0x5a1a7a },       // the support zombie: mid-scream, pulsing purple
  runner:     { model: 'runner', tint: null, pace: 1.9 },     // wiry, red hoodie, quick steps
  boomer:     { model: 'boomer', tint: null, glow: 0x3d8a00 }, // bloated, pulsing green: keep away
  tank:       { model: 'tank',   tint: null },                 // a hulk in riot armour
};

export class Zombies {
  constructor() {
    this.models = {};
    this.ready = false;
    const loader = new GLTFLoader();
    const load = (key, url) => new Promise((res) => loader.load(url, (g) => { this.models[key] = g; res(); }, undefined, (e) => { console.warn('zombie model failed', key, e); res(); }));
    this.loading = Promise.all([load('zombie', zombieUrl), load('brute', bruteUrl), load('runner', runnerUrl), load('boomer', boomerUrl), load('tank', tankUrl), load('reaper', reaperUrl), load('screamer', screamerUrl)])
      .then(() => { this.ready = Object.keys(this.models).length === 7; });
  }

  // a fresh animated zombie for one enemy, sized to that enemy's height
  make(kind) {
    const look = LOOKS[kind], g = look && this.models[look.model];
    if (!g) return null;
    const body = cloneSkinned(g.scene);
    const materials = [];
    body.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false; // skinned meshes move outside their bind-pose bounds
      o.material = o.material.clone();
      if (look.tint) o.material.color.multiply(new THREE.Color(look.tint));
      if (!o.material.emissive) o.material.emissive = new THREE.Color(0);
      materials.push(o.material);
    });
    // stand on the floor at the enemy's height. Measure the mesh's own vertices: a box around the
    // whole object would count the skeleton, whose bones are in centimetres.
    const box = new THREE.Box3();
    body.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox); } });
    const size = box.getSize(new THREE.Vector3());
    const want = CONFIG.enemies[kind].height;
    const s = want / (size.y || 1);
    const holder = new THREE.Group(), pivot = new THREE.Group();
    body.scale.set(s * (look.wide || 1), s, s * (look.wide || 1));
    body.position.set(-(box.min.x + size.x / 2) * s * (look.wide || 1), -box.min.y * s, -(box.min.z + size.z / 2) * s * (look.wide || 1));
    pivot.add(body); holder.add(pivot);
    const mixer = new THREE.AnimationMixer(body);
    const clip = g.animations[0];
    const walk = clip ? mixer.clipAction(clip) : null;
    if (walk) { walk.play(); walk.time = Math.random() * clip.duration; } // out of step with each other
    return { holder, pivot, mixer, walk, materials, fade: 1, pace: look.pace || 1, glow: look.glow ? new THREE.Color(look.glow) : null, t: Math.random() * 6 };
  }

  // pose one zombie from its fighter's state, every frame
  pose(z, f, dt, flash) {
    const moving = Math.min(1.6, f.speedNow / 1.4);
    if (z.walk) z.walk.timeScale = f.state === 'defeated' || f.state === 'knocked_down' ? 0 : (0.35 + moving) * z.pace * (f.chillT > 0 ? 0.5 : 1);
    z.mixer.update(dt);
    const P = z.pivot;
    P.rotation.set(0, 0, 0); P.position.set(0, 0, 0);
    if (f.state === 'knocked_down' || f.state === 'defeated') {
      const k = Math.min(1, f.stateTime / 0.3);
      P.rotation.x = -Math.PI / 2 * 0.95 * k; // falls flat on its back
      P.position.y = 0.15 * k;
    } else if (f.charge) { // Grudge's charge: rears back for the roar, leans into the run, slumps when stunned
      const c = f.charge;
      P.rotation.x = c.phase === 'wind' ? -0.3 : c.phase === 'run' ? 0.5 : c.phase === 'stun' ? 0.55 + Math.sin(z.t * 9) * 0.05 : 0;
      if (z.walk && c.phase !== 'stun') z.walk.timeScale = c.phase === 'run' ? 3.2 : 0.2;
      if (z.walk && c.phase === 'stun') z.walk.timeScale = 0;
    } else if (f.state === 'hurt') {
      P.rotation.x = -0.35 * Math.sin(Math.min(1, f.stateTime / 0.3) * Math.PI); // reels back
    } else if (f.state === 'attack') {
      const a = CONFIG.attacks[f.attack], u = Math.min(1, f.stateTime / a.length);
      P.rotation.x = u < a.lands ? -0.2 * (u / a.lands) : 0.45 * Math.sin(((u - a.lands) / (1 - a.lands)) * Math.PI); // rear back, lunge
    }
    z.t += dt;
    for (const m of z.materials) {
      m.emissive.setScalar(flash);
      if (f.charge?.phase === 'wind' && !flash) m.emissive.setRGB(0.7, 0.05, 0.02).multiplyScalar(0.5 + 0.5 * Math.sin(z.t * 24)); // about to charge
      else if (f.chillT > 0 && !flash) m.emissive.setRGB(0.12, 0.38, 0.6); // frozen: icy blue
      else if (f.buffed && !flash) m.emissive.setRGB(0.3, 0.08, 0.42); // inside a Screamer's scream
      else if (f.burnT > 0 && !flash) m.emissive.setRGB(0.55, 0.22, 0.02).multiplyScalar(0.7 + 0.3 * Math.sin(z.t * 18)); // on fire
      else if (z.glow && !flash) m.emissive.copy(z.glow).multiplyScalar(0.18 + 0.16 * Math.sin(z.t * (f.state === 'attack' ? 22 : 5))); // pulses, faster when about to blow
    }
    const fade = f.state === 'defeated' ? Math.max(0, 1 - Math.max(0, f.stateTime - 1.2) / 0.7) : 1;
    if (fade !== z.fade) {
      z.fade = fade;
      for (const m of z.materials) { m.transparent = fade < 1; m.opacity = fade; m.depthWrite = fade >= 1; }
    }
  }
}
