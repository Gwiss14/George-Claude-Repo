// First-person drawing on top of the shared View: the camera sits in Juno's eyes, her own body is
// hidden, and the gun in her hand is drawn in front of the camera.

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { View } from '../view/view.js';
import { build } from '../view/registry.js';
import { POWER_STATION, POWER_PADS, UPGRADE_BENCH, UPGRADE_PAD, MYSTERY_BOX, MYSTERY_PAD, PERK_MACHINE, PERK_PAD } from './setup.js';
import { Zombies } from './zombies.js';
import { Robots } from './robots.js';
import { heroHand } from './heroView.js';
import { dressGun } from './skins.js';

const boltGeo = new THREE.BoxGeometry(0.07, 0.07, 0.6), boltMat = new THREE.MeshBasicMaterial({ color: 0xff4a22, fog: false });
const shellGeo = new THREE.SphereGeometry(0.13, 12, 8), shellMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, emissive: 0xff6a1a, emissiveIntensity: 0.8 });
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

export class FpsView extends View {
  constructor(container, game) {
    super(container, game);
    const cam = this.camera;
    this.applyMapLook(FpsView.mapEnv);
    cam.near = 0.03;
    cam.rotation.order = 'YXZ';
    this.scene.add(cam);

    // The gun in hand lives in its own little scene, drawn after the world with the depth cleared,
    // so it keeps its outline and never sinks into a wall.
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
    this.vmScene.add(new THREE.HemisphereLight(0xb9a6ff, 0x4a3a40, 1.1));
    const key = new THREE.DirectionalLight(0xffe2c0, 2.2); key.position.set(-1, 2, 1.5); this.vmScene.add(key);
    this.hand = new THREE.Group();
    this.vmScene.add(this.hand);
    this.guns = {};
    this.shownGun = null;
    this.kick = 0; this.bob = 0; this.flashTime = 0; this.hurtTilt = 0;
    const flash = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }));
    flash.visible = false;
    this.muzzleFlash = flash;
    const light = new THREE.PointLight(0xffd27a, 0, 4); this.muzzleLight = light; this.vmScene.add(light);
    light.position.set(0.2, -0.15, -0.6);

    // weapons on the pads lie flat and turn, instead of standing up
    for (const p of this.padWeapons) {
      const w = p.holder.children[0];
      w.rotation.set(0, 0, 0);
      const len = new THREE.Box3().setFromObject(w).getSize(new THREE.Vector3()).z;
      w.position.set(0, 0, -len / 2);
      p.holder.position.y = 1.0;
    }

    this.buildPowerStation();
    this.zombies = new Zombies();
    this.robots = new Robots();
    this.fist = heroHand(); // the hero's own fist and sleeve, holding whatever gun is out

    this.tracers = [];
    this.thrown = new Map();
    this.booms = [];
    game.on((ev) => this.onFpsEvent(ev));
  }

  // a map's own light and fog (see maps.js): moonlight, thicker fog, lamp glows
  applyMapLook(env) {
    if (!env || !env.fog) return;
    this.scene.fog = new THREE.Fog(env.fog.color, env.fog.near, env.fog.far);
    for (const o of this.scene.children) {
      if (o.isDirectionalLight) {
        o.color.setHex(env.sun.color); o.intensity = env.sun.intensity; o.position.set(...env.sun.position);
        Object.assign(o.shadow.camera, env.shadow, { far: 60 }); o.shadow.camera.updateProjectionMatrix(); o.shadow.mapSize.set(2048, 2048);
      } else if (o.isHemisphereLight) { o.color.setHex(env.hemi.sky); o.groundColor.setHex(env.hemi.ground); o.intensity = env.hemi.intensity; }
    }
    for (const l of env.lamps) { const p = new THREE.PointLight(l.color, 14, 11, 1.6); p.position.set(l.x, 2.6, l.z); this.scene.add(p); }
    if (env.snow) { // falling snow in a box that follows the camera (one draw call)
      const n = 700, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 24; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = (Math.random() - 0.5) * 24; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const rain = !!env.snow.rain; this.fallSpeed = rain ? 13 : 1.1;
      this.snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: rain ? 0x9fc8ff : 0xffffff, size: rain ? 0.045 : 0.07, transparent: true, opacity: rain ? 0.6 : 0.85, depthWrite: false }));
      this.snow.frustumCulled = false; this.scene.add(this.snow);
    }
  }

  // the power-up station: a comic vending machine against the south wall, four glowing pads in front
  buildPowerStation() {
    const P = POWER_STATION, toon = (c, e = 0) => new THREE.MeshToonMaterial({ color: c, emissive: e });
    const ink = new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide });
    const box = (w, h, d, mat, x, y, z, parent) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true;
      const o = new THREE.Mesh(m.geometry, ink); o.scale.setScalar(1.04); m.add(o);
      parent.add(m); return m;
    };
    const g = new THREE.Group(); g.position.set(P.x, 0, P.z); this.scene.add(g);
    box(P.hx * 2, P.height, P.hz * 2 + 0.2, toon(0x8e5bd6), 0, P.height / 2, 0.1, g); // the cabinet
    // sign
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const x = c.getContext('2d'); x.fillStyle = '#ffd23f'; x.fillRect(0, 0, 512, 96);
    x.font = 'bold 64px Bangers, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 6; x.strokeStyle = '#0b0b10'; x.strokeText('POWER-UPS', 256, 52); x.fillStyle = '#ff4a4a'; x.fillText('POWER-UPS', 256, 52);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(P.hx * 2 - 0.2, 0.42), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
    sign.position.set(0, P.height - 0.3, -0.16); sign.rotation.y = Math.PI; g.add(sign);
    this.powerPads = [];
    for (const pad of POWER_PADS) {
      const col = CONFIG.powerups[pad.power].color;
      // a glass window on the cabinet showing the item, and a pad on the floor
      box(0.6, 0.7, 0.05, toon(col, new THREE.Color(col).multiplyScalar(0.35)), pad.x - P.x, 0.95, -0.17, g);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 }));
      disc.position.set(pad.x, 0.02, pad.z); this.scene.add(disc);
      const gem = new THREE.Mesh(pad.power === 'health' ? new THREE.BoxGeometry(0.28, 0.28, 0.28) : new THREE.OctahedronGeometry(0.2),
        new THREE.MeshToonMaterial({ color: col, emissive: new THREE.Color(col).multiplyScalar(0.5) }));
      gem.position.set(pad.x, 1.0, pad.z); this.scene.add(gem);
      this.powerPads.push({ pad, disc, gem });
    }
    // the upgrade bench: a grey workbench with a big spanner, and its own pad
    const B = UPGRADE_BENCH, bench = new THREE.Group(); bench.position.set(B.x, 0, B.z); this.scene.add(bench);
    box(B.hx * 2, 0.9, B.hz * 2, toon(0x6b6f7a), 0, 0.45, 0, bench);
    box(0.7, 0.08, 0.12, toon(0xc9cdd6), 0, 0.95, 0, bench).rotation.y = 0.5;
    const bc = document.createElement('canvas'); bc.width = 256; bc.height = 64;
    const bx = bc.getContext('2d'); bx.fillStyle = '#c79bff'; bx.fillRect(0, 0, 256, 64);
    bx.font = 'bold 44px Bangers, Impact, sans-serif'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.fillStyle = '#0b0b10'; bx.fillText('UPGRADE', 128, 34);
    const bs = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc) }));
    bs.position.set(0, 1.35, 0); bs.rotation.y = Math.PI; bench.add(bs);
    const post = box(0.06, 0.45, 0.06, toon(0x6b6f7a), 0, 1.1, 0, bench);
    const benchDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), new THREE.MeshBasicMaterial({ color: 0xc79bff, transparent: true, opacity: 0.85 }));
    benchDisc.position.set(UPGRADE_PAD.x, 0.02, UPGRADE_PAD.z); this.scene.add(benchDisc);
    this.benchDisc = benchDisc;
    // the mystery box (a purple chest with a ?) and the perk machine (a teal cabinet), each with a pad
    const label = (text, w, h, bg, fg) => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 256, 96);
      x.font = 'bold 70px Bangers, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg; x.fillText(text, 128, 52);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); m.rotation.y = Math.PI; return m; };
    const padDisc = (pad, color) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })); d.position.set(pad.x, 0.02, pad.z); this.scene.add(d); return d; };
    const mb = new THREE.Group(); mb.position.set(MYSTERY_BOX.x, 0, MYSTERY_BOX.z); this.scene.add(mb);
    box(1.0, 0.7, 0.6, toon(0x6a2fb0), 0, 0.35, 0, mb); box(1.06, 0.14, 0.66, toon(0xffd23f), 0, 0.77, 0, mb);
    const q = label('?', 0.5, 0.5, '#6a2fb0', '#ffd23f'); q.position.set(0, 0.36, -0.31); mb.add(q);
    this.mysteryDisc = padDisc(MYSTERY_PAD, 0xb07aff);
    const pm = new THREE.Group(); pm.position.set(PERK_MACHINE.x, 0, PERK_MACHINE.z); this.scene.add(pm);
    box(1.0, 2.0, 0.6, toon(0x1f8a7a), 0, 1.0, 0, pm);
    const ps = label('PERKS', 0.9, 0.34, '#ffd23f', '#0b0b10'); ps.position.set(0, 1.7, -0.31); pm.add(ps);
    Object.values(CONFIG.perks).forEach((P, i) => box(0.14, 0.2, 0.04, toon(P.color, new THREE.Color(P.color).multiplyScalar(0.5)), -0.34 + i * 0.17, 1.15, -0.31, pm));
    this.perkDisc = padDisc(PERK_PAD, 0x3ed6c0);
    // supply crate: a crate under a beam of light you can see from anywhere
    this.crateObj = new THREE.Group(); this.crateObj.visible = false; this.scene.add(this.crateObj);
    const cr = build('crate'); cr.scale.setScalar(0.9); this.crateObj.add(cr);
    this.crateBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 16, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.crateBeam.position.y = 8; this.crateObj.add(this.crateBeam);
    this.crateRing = new THREE.Mesh(new THREE.RingGeometry(CONFIG.crate.radius - 0.08, CONFIG.crate.radius, 40), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    this.crateRing.rotation.x = -Math.PI / 2; this.crateRing.position.y = 0.03; this.crateObj.add(this.crateRing);
    // Screamer scream rings and Grudge's charge lane: small pools, shown as needed
    this.screamRings = [];
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, CONFIG.charge.maxDist), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
    this.lane.rotation.order = 'YXZ'; this.lane.visible = false; this.scene.add(this.lane);
    // dropped power-ups: one shape per kind, cloned as they drop
    this.dropProtos = {};
    for (const [k, P] of Object.entries(CONFIG.powerups)) {
      this.dropProtos[k] = new THREE.Mesh(k === 'health' ? new THREE.BoxGeometry(0.3, 0.3, 0.3) : new THREE.OctahedronGeometry(0.22),
        new THREE.MeshToonMaterial({ color: P.color, emissive: new THREE.Color(P.color).multiplyScalar(0.6) }));
    }
    this.drops = new Map();
  }

  gunModel(id) {
    if (!this.guns[id]) {
      const g = build(id);
      g.traverse((o) => { o.castShadow = false; });
      g.rotation.y = Math.PI; // the camera looks down -Z
      g.scale.setScalar(0.6); // in-hand size: keeps the outline thin this close to the eye
      this.guns[id] = g;
    }
    return this.guns[id];
  }

  onFpsEvent(ev) {
    if (ev.type === 'powerBuy') { this.burst(ev.x, 1.0, ev.z, 12, CONFIG.powerups[ev.power]?.color ?? 0xffd23f); this.sfx.chime(); } // ammo has no power-up colour
    if (ev.type === 'powerFail') this.sfx.nope();
    if (ev.type === 'swap') { this.sfx.reload(); this.swapDip = 1; }
    if (ev.type === 'crate') { this.burst(ev.x, 1, ev.z, 16, 0xffe27a); this.sfx.chime(); }
    if (ev.type === 'crateOpen') { this.burst(ev.x, 1, ev.z, 30, 0xffe27a, 6); this.sfx.combo(); }
    if (ev.type === 'mystery') { this.burst(ev.x, 1, ev.z, ev.jackpot ? 40 : 16, ev.jackpot ? 0xffd23f : 0xb07aff, 5); ev.jackpot ? this.sfx.combo() : this.sfx.chime(); }
    if (ev.type === 'perk') { this.burst(ev.x, 1, ev.z, 18, CONFIG.perks[ev.perk].color); this.sfx.chime(); }
    if (ev.type === 'revive') { const j = this.game.juno; this.burst(j.x, 1, j.z, 40, 0x3ee08f, 7); this.shake = Math.max(this.shake, 0.4); this.sfx.combo(); }
    if (ev.type === 'chargeWarn') { this.sfx.lose(); this.shake = Math.max(this.shake, 0.15); }
    if (ev.type === 'chargeCrash') { this.burst(ev.x, 1.6, ev.z, 26, 0xffe14d, 5); this.shake = Math.max(this.shake, 0.5); this.sfx.boom(); }
    if (ev.type === 'sideSpawn') { this.burst(ev.x, 1.0, ev.z, 8, 0xff4a4a); this.sfx.nope(); }
    if (ev.type === 'arc') { // the Tesla bolt jumping between zombies: a jagged blue line
      const pts = [];
      for (let i = 0; i < ev.points.length - 1; i++) { const a = ev.points[i], b = ev.points[i + 1]; for (let k = 0; k < 5; k++) { const t = k / 5; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t + (k ? (Math.random() - 0.5) * 0.35 : 0), a.y + (b.y - a.y) * t + (k ? (Math.random() - 0.5) * 0.35 : 0), a.z + (b.z - a.z) * t + (k ? (Math.random() - 0.5) * 0.35 : 0))); } }
      const last = ev.points[ev.points.length - 1]; pts.push(new THREE.Vector3(last.x, last.y, last.z));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x8fe8ff, transparent: true }));
      this.scene.add(line); this.tracers.push({ line, life: 0.16 });
      for (const q of ev.points.slice(1)) this.burst(q.x, q.y, q.z, 5, 0x8fe8ff);
    }
    if (ev.type === 'summon') { this.burst(ev.x, 0.3, ev.z, 14, 0x9a6ad6); this.sfx.whoosh(false); }
    if (ev.type === 'enrage') { this.burst(ev.x, 1.6, ev.z, 30, 0xc04aff); this.shake = Math.max(this.shake, 0.4); this.sfx.boom(); }
    if (ev.type === 'dash') this.sfx.whoosh(true);
    if (ev.type === 'bolt') { this.sfx.tone?.(ev.n > 1 ? 560 : 820, 170, 0.12, 'sawtooth', 0.07); this.burst(ev.x, ev.y, ev.z, 3, 0xff6a3a); }
    if (ev.type === 'land') this.shake = Math.max(this.shake, 0.08);
    if (ev.type === 'upgrade') { this.burst(ev.x, 1.0, ev.z, 14, 0xc79bff); this.sfx.chime(); }
    if (ev.type === 'pickup') { this.burst(ev.x, 0.6, ev.z, 10, CONFIG.powerups[ev.power].color); this.sfx.coin(); }
    if (ev.type === 'reset') { for (const o of this.drops?.values() || []) this.scene.remove(o); this.drops?.clear(); }
    if (ev.type === 'reset') { for (const o of this.thrown.values()) this.scene.remove(o); this.thrown.clear(); }
    if (ev.type === 'shot') {
      this.kick = Math.min(1, this.kick + (ev.gun === 'shotgun' || ev.gun === 'launcher' ? 1 : ev.gun === 'rifle' || ev.gun === 'revolver' ? 0.8 : ev.gun === 'flamethrower' ? 0.05 : 0.35));
      this.flashTime = 0.045;
      this.sfx.shot(ev.gun);
      // the muzzle sits in the gun's own scene, which shares the camera's view: carry it into the world
      const muzzle = new THREE.Vector3();
      (this.guns[ev.gun]?.userData.parts.muzzle ?? this.hand).getWorldPosition(muzzle);
      this.camera.updateMatrixWorld();
      muzzle.applyMatrix4(this.camera.matrixWorld);
      for (const end of ev.ends) {
        if (ev.gun === 'launcher') continue;
        const geo = new THREE.BufferGeometry().setFromPoints([muzzle, new THREE.Vector3(end.x, end.y, end.z)]);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: ev.gun === 'flamethrower' ? 0xff7a1a : ev.gun === 'tesla' ? 0x6fe0ff : 0xfff3b0, transparent: true }));
        this.scene.add(line);
        this.tracers.push({ line, life: 0.06 });
        this.burst(end.x, end.y, end.z, 2, ev.gun === 'flamethrower' ? 0xff9a2a : ev.gun === 'tesla' ? 0x8fe8ff : 0xdcd2c0);
      }
    } else if (ev.type === 'boom') {
      const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: ev.zombie ? 0x9aff3c : 0xff9a3c, transparent: true, opacity: 0.8 })); // green for a boomer
      ring.position.set(ev.x, Math.max(0.3, ev.y), ev.z);
      this.scene.add(ring);
      this.booms.push({ ring, life: 0.35, radius: ev.radius });
      this.burst(ev.x, Math.max(0.4, ev.y), ev.z, 16, 0xffd23f);
      this.shake = Math.max(this.shake, 0.3);
      this.sfx.boom();
    } else if (ev.type === 'hit' && ev.targetTeam === 'player') {
      this.hurtTilt = 1;
    } else if (ev.type === 'reload') {
      this.sfx.reload();
    } else if (ev.type === 'throw') {
      this.sfx.whoosh(false);
    } else if (ev.type === 'thud') {
      this.burst(ev.x, ev.y, ev.z, 4, 0x9aa5b1);
    }
  }

  // hide Juno's own body: we are looking out of her eyes
  sync() {
    super.sync();
    const v = this.fighters.get(this.game.juno.uid);
    if (v) v.obj.visible = false;
  }

  render(alpha, dt, now) {
    const g = this.game;
    // thrown wrenches
    const seen = new Set();
    for (const p of g.projectiles) {
      seen.add(p.id);
      let o = this.thrown.get(p.id);
      if (!o) {
        if (p.bolt) o = new THREE.Mesh(boltGeo, boltMat);
        else if (g.mode === 'bots') o = new THREE.Mesh(shellGeo, shellMat);
        else { o = build('wrench'); o.scale.setScalar(0.6); }
        this.scene.add(o); this.thrown.set(p.id, o);
      }
      o.position.set(lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha), lerp(p.pz, p.z, alpha));
      if (p.bolt) o.rotation.set(0, Math.atan2(p.vx, p.vz), 0); else { o.rotation.x = now * 14; o.rotation.y = 0.6; }
    }
    for (const [id, o] of this.thrown) if (!seen.has(id)) { this.scene.remove(o); this.thrown.delete(id); }

    for (const t of this.tracers) { t.life -= dt; t.line.material.opacity = Math.min(1, Math.max(0, t.life / 0.06)); if (t.life <= 0) { this.scene.remove(t.line); t.line.geometry.dispose(); } }
    this.tracers = this.tracers.filter((t) => t.life > 0);
    for (const b of this.booms) {
      b.life -= dt;
      const k = 1 - b.life / 0.35;
      b.ring.scale.setScalar(0.3 + b.radius * k);
      b.ring.material.opacity = 0.8 * (1 - k);
      if (b.life <= 0) this.scene.remove(b.ring);
    }
    this.booms = this.booms.filter((b) => b.life > 0);
    // power-up pads: items spin and bob; a pad you can't afford fades
    for (const p of this.powerPads) {
      const can = g.juno.coins >= CONFIG.powerups[p.pad.power].cost;
      p.gem.rotation.y = now * 1.8; p.gem.position.y = 1.0 + Math.sin(now * 2.4 + p.pad.x) * 0.08;
      p.disc.material.opacity = can ? 0.9 : 0.3;
      p.gem.scale.setScalar(can ? 1 : 0.75);
    }
    // supply crate
    const cr = g.crate;
    this.crateObj.visible = !!cr;
    if (cr) { this.crateObj.position.set(cr.x, 0, cr.z); this.crateBeam.material.opacity = 0.2 + 0.1 * Math.sin(now * 4) + cr.progress * 0.4; this.crateRing.material.color.setHex(cr.near ? 0x3ee08f : 0xffe27a);
      this.crateObj.children[0].rotation.y = now * 0.6; if (cr.life < 8) this.crateObj.visible = Math.floor(now * 6) % 2 === 0; }
    // a ring on the ground for each Screamer's scream
    const scr = g.fighters.filter((f) => f.kind === 'screamer' && f.state !== 'defeated');
    while (this.screamRings.length < scr.length) { const r = new THREE.Mesh(new THREE.RingGeometry(CONFIG.screamer.radius - 0.12, CONFIG.screamer.radius, 48), new THREE.MeshBasicMaterial({ color: 0xc04aff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; this.scene.add(r); this.screamRings.push(r); }
    this.screamRings.forEach((r, i) => { const f = scr[i]; r.visible = !!f; if (f) { r.position.set(f.x, 0.04, f.z); const k = (now * 0.9 + i * 0.3) % 1; r.scale.setScalar(0.25 + 0.75 * k); r.material.opacity = 0.7 * (1 - k); } });
    // Grudge's charge lane: blinks during the roar, solid during the run
    const ch = g.fighters.find((f) => f.charge && (f.charge.phase === 'wind' || f.charge.phase === 'run') && f.state !== 'defeated');
    this.lane.visible = !!ch && (ch.charge.phase === 'run' || Math.floor(now * 10) % 2 === 0);
    if (ch) { const L = CONFIG.charge.maxDist; this.lane.position.set(ch.x + ch.charge.dx * L / 2, 0.05, ch.z + ch.charge.dz * L / 2); this.lane.rotation.set(-Math.PI / 2, Math.atan2(ch.charge.dx, ch.charge.dz), 0); }
    this.mysteryDisc.material.opacity = g.juno.coins >= CONFIG.mystery.cost ? 0.9 : 0.3;
    this.perkDisc.material.opacity = Object.entries(CONFIG.perks).some(([k, P]) => !g.perks[k] && g.juno.coins >= P.cost) ? 0.9 : 0.3;
    // THICK FOG twist: the fog closes in, and lifts again when the wave ends
    if (this.scene.fog) {
      this.fogBase ??= { near: this.scene.fog.near, far: this.scene.fog.far };
      const want = g.twistDef?.fog || [this.fogBase.near, this.fogBase.far], k = Math.min(1, dt * 1.5);
      this.scene.fog.near += (want[0] - this.scene.fog.near) * k; this.scene.fog.far += (want[1] - this.scene.fog.far) * k;
    }
    if (this.snow) {
      const a = this.snow.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (this.fallSpeed + (i % 5) * 0.2); if (y < 0) y += 9; a.setY(i, y); if (this.fallSpeed < 5) a.setX(i, a.getX(i) + Math.sin(now + i) * dt * 0.25); }
      a.needsUpdate = true;
      this.snow.position.set(this.camera.position.x, 0, this.camera.position.z);
    }
    const u = g.nextUpgrade();
    this.benchDisc.material.opacity = u && g.juno.coins >= u.cost ? 0.9 : 0.3;
    // power-ups dropped by enemies: spin, bob, and blink before they vanish
    const seenDrops = new Set();
    for (const p of g.pickups) {
      seenDrops.add(p.id);
      let o = this.drops.get(p.id);
      if (!o) { o = this.dropProtos[p.power].clone(); this.scene.add(o); this.drops.set(p.id, o); this.burst(p.x, 0.8, p.z, 8, CONFIG.powerups[p.power].color); }
      o.position.set(p.x, 0.55 + Math.sin(now * 3 + p.id) * 0.1, p.z);
      o.rotation.y = now * 2.5;
      o.visible = p.age < CONFIG.powerDrops.life - 3 || Math.floor(now * 8) % 2 === 0;
    }
    for (const [id, o] of this.drops) if (!seenDrops.has(id)) { this.scene.remove(o); this.drops.delete(id); }
    // enemies wear zombie bodies once the models have loaded (the placeholder body is hidden)
    this.sync();
    {
      for (const f of g.fighters) {
        if (f.team !== 'enemy') continue;
        const v = this.fighters.get(f.uid);
        if (!v) continue;
        const wear = f.kind.startsWith('bot_') ? this.robots : this.zombies;
        if (!wear.ready) continue;
        if (v.zombie === undefined) {
          v.zombie = wear.make(f.kind);
          if (v.zombie) { v.obj.add(v.zombie.holder); for (const m of [...v.obj.userData.materials, v.obj.userData.outlineMaterial]) m.visible = false; } // hide the placeholder body
        }
        if (v.zombie) wear.pose(v.zombie, f, dt * g.timeWarp, v.vis.flash > 0 ? 0.45 : 0);
      }
    }
    super.render(alpha, dt, now);
    const r = this.renderer;
    this.vmCamera.aspect = this.camera.aspect; this.vmCamera.updateProjectionMatrix();
    r.autoClear = false;
    r.clearDepth();
    r.render(this.vmScene, this.vmCamera);
    r.autoClear = true;
  }

  updateCamera(jx, jz, dt) {
    const C = CONFIG.fps, cam = this.camera, j = this.game.juno, gun = this.game.gun;
    // the scope zooms in; sprinting and dashing widen the view a little, eased so it does not snap
    this.fovKick = (this.fovKick || 0) + ((j.dashT > 0 ? 12 : j.sprinting ? 7 : 0) - (this.fovKick || 0)) * Math.min(1, dt * 10);
    const wantFov = j.aiming ? C.scopeFov : C.fov + Math.round(this.fovKick * 4) / 4;
    if (cam.fov !== wantFov) { cam.fov = wantFov; cam.updateProjectionMatrix(); }
    let eye = C.eyeHeight + (j.y || 0), roll = 0;
    if (j.state === 'knocked_down' || j.state === 'defeated') {
      const down = j.state === 'defeated' ? 1 : Math.min(1, j.stateTime / 0.25) * (1 - Math.max(0, (j.stateTime / CONFIG.juno.downTime - 0.75) / 0.25));
      eye = lerp(eye, 0.35, down); roll = 0.6 * down;
    }
    this.bob += dt * j.speedNow * 1.7;
    const moving = Math.min(1, j.speedNow / 4);
    eye += Math.sin(this.bob * 2) * 0.03 * moving;
    this.hurtTilt = Math.max(0, this.hurtTilt - dt * 4);
    this.shake = Math.max(0, this.shake - dt * 1.2);
    const sh = this.shake * this.shake * 0.4;
    this.kick = Math.max(0, this.kick - dt * 8);
    cam.position.set(jx + (Math.random() - 0.5) * sh, eye + (Math.random() - 0.5) * sh, jz);
    cam.rotation.set(j.pitch + this.kick * 0.03, j.yaw + Math.PI, roll + this.hurtTilt * 0.08);

    // gun in hand
    if (this.shownGun !== gun.id) {
      this.hand.clear();
      this.hand.add(this.gunModel(gun.id));
      this.hand.add(this.fist);
      this.hand.add(this.muzzleFlash);
      this.shownGun = gun.id;
    }
    // the gun in hand wears its ARMORY skin and mods; redressed whenever the loadout changes
    if (this.profile) {
      const model = this.gunModel(gun.id), l = this.profile.loadout(gun.id), key = JSON.stringify(l);
      if (model.userData.dressed !== key) { dressGun(model, l); model.userData.dressed = key; }
    }
    const reload = gun.reloading > 0 ? Math.sin(Math.min(1, 1 - gun.reloading / this.game.gunDef.reload) * Math.PI) : 0;
    // keep the gun on screen on narrow (phone) screens: place it from the visible width at its depth
    const halfW = Math.tan((this.vmCamera.fov * Math.PI) / 360) * cam.aspect * 0.36;
    const side = Math.min(0.17, halfW * 0.72);
    this.hand.scale.setScalar(Math.min(1, cam.aspect * 1.4)); // smaller on a phone held upright
    this.hand.position.set(side + Math.cos(this.bob) * 0.01 * moving, -0.16 + Math.abs(Math.sin(this.bob)) * 0.012 * moving - reload * 0.1, -0.36 + this.kick * 0.05);
    this.swapDip = Math.max(0, (this.swapDip || 0) - dt / CONFIG.fps.swapTime); // the new gun comes up from below
    this.hand.position.y -= this.swapDip * 0.22;
    this.hand.rotation.set(reload * 0.9 + this.kick * 0.15 + this.swapDip * 0.7, 0, 0);
    this.hand.visible = j.state !== 'defeated' && j.state !== 'knocked_down' && !j.aiming; // no gun in view through the scope
    const tip = this.guns[gun.id].userData.parts.muzzle;
    this.flashTime -= dt;
    this.muzzleFlash.visible = this.flashTime > 0;
    if (this.muzzleFlash.visible) {
      tip.updateWorldMatrix(true, false);
      this.muzzleFlash.position.copy(this.hand.worldToLocal(tip.getWorldPosition(new THREE.Vector3())));
      this.muzzleFlash.rotation.z = Math.random() * 3;
    }
    this.muzzleLight.intensity = this.flashTime > 0 ? 3 : 0;
  }
}
