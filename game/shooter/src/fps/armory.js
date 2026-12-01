// The ARMORY (player asked: "add skins to the game with a menu where guns can be modified"): pick a gun,
// see it turn in a 3D preview, give it a skin and a mod in each slot. Locked items show the level that
// unlocks them. The run pauses while it is open. Opened with the ARMORY button, G, or from the end screen.

import * as THREE from 'three';
import { build } from '../view/registry.js';
import { dressGun } from './skins.js';
import { SKINS, MODS, SLOTS, PERKS, XP, GUN_IDS, GUN_NAMES, unlocksAt } from './progress.js';

const SWATCH = { factory: '#5d6b4a', desert: '#c8a96e', comic: '#ffd23f', arctic: '#e8eef2', toxic: '#6bd13a', crimson: '#b3122a',
  neon: '#19f0ff', hunter: '#9b1020', gold: '#ffc933', diamond: '#bdf6ff', galaxy: '#5a1e8e',
  lava: '#ff5a1a', tiger: '#f08a1a', ocean: '#19c0d6', carbon: '#2c2f37', candy: '#ff4f9a', holo: '#b06aff', king: '#ffd23f' };

export class Armory {
  constructor(profile, { onOpen, onClose } = {}) {
    this.profile = profile; this.onOpen = onOpen; this.onClose = onClose;
    this.open = false; this.gun = 'pistol';
    const $ = (id) => document.getElementById(id);
    this.el = $('armory');
    $('armory-btn').addEventListener('click', (e) => { e.stopPropagation(); this.show(); });
    $('end-armory').addEventListener('click', (e) => { e.stopPropagation(); this.show(); });
    $('armory-close').addEventListener('click', () => this.hide());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyG' && !e.repeat) { if (this.open) this.hide(); else this.show(); }
      else if (e.code === 'Escape' && this.open) this.hide();
    });
    // 3D preview: its own small renderer, drawn only while the ARMORY is open
    this.canvas = $('armory-preview');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xb9a6ff, 0x4a3a40, 1.3));
    const key = new THREE.DirectionalLight(0xffe2c0, 2.4); key.position.set(-1, 2, 2); this.scene.add(key);
    this.camera = new THREE.PerspectiveCamera(30, 2, 0.01, 10);
    this.turn = new THREE.Group(); this.scene.add(this.turn);
    this.models = {};
    profile.on((ev) => { if (ev.type === 'levelup' && this.open) this.render(); });
  }

  show(gun) {
    if (gun) this.gun = gun;
    this.open = true;
    this.el.hidden = false;
    try { document.exitPointerLock?.(); } catch { /* fine */ }
    this.render();
    this.onOpen?.();
    const spin = (t) => { if (!this.open) return; this.draw(t / 1000); requestAnimationFrame(spin); };
    requestAnimationFrame(spin);
  }

  hide() {
    if (!this.open) return;
    this.open = false;
    this.el.hidden = true;
    this.onClose?.();
  }

  // ---- the panel ----------------------------------------------------------------------------
  render() {
    const P = this.profile, gun = this.gun, l = P.loadout(gun);
    const $ = (id) => document.getElementById(id);
    $('armory-level').textContent = `LEVEL ${P.level}`;
    $('armory-xp-fill').style.width = P.level >= XP.maxLevel ? '100%' : `${Math.min(100, (P.xp / P.need) * 100)}%`;
    $('armory-xp-text').textContent = P.level >= XP.maxLevel ? 'MAX LEVEL' : `${P.xp} / ${P.need} XP`;
    // next unlock
    let next = '';
    for (let lv = P.level + 1; lv <= XP.maxLevel && !next; lv++) { const u = unlocksAt(lv); if (u.length) next = `Level ${lv}: ${u.join(', ')}`; }
    $('armory-next').textContent = next ? `Next unlock · ${next}` : 'Everything is unlocked!';

    const tabs = $('armory-guns'); tabs.innerHTML = '';
    for (const id of GUN_IDS) {
      const b = document.createElement('button');
      b.textContent = GUN_NAMES[id]; b.className = id === gun ? 'on' : ''; b.dataset.gun = id;
      b.addEventListener('click', () => { this.gun = id; this.render(); });
      tabs.appendChild(b);
    }

    const skins = $('armory-skins'); skins.innerHTML = '';
    for (const [id, s] of Object.entries(SKINS)) {
      const ok = P.unlocked(s), b = document.createElement('button');
      b.className = `skin${id === l.skin ? ' on' : ''}${ok ? '' : ' locked'}`; b.dataset.skin = id;
      b.style.setProperty('--sw', SWATCH[id]);
      b.innerHTML = `<i></i><span>${s.name}</span>${ok ? '' : `<small>LV ${s.level}</small>`}`;
      b.disabled = !ok;
      b.addEventListener('click', () => { if (P.equip(gun, 'skin', id)) this.render(); });
      skins.appendChild(b);
    }

    const mods = $('armory-mods'); mods.innerHTML = '';
    for (const [slot, label] of Object.entries(SLOTS)) {
      const row = document.createElement('div'); row.className = 'slot';
      row.innerHTML = `<h4>${label}</h4>`;
      for (const [id, m] of Object.entries(MODS[slot])) {
        const ok = P.unlocked(m), b = document.createElement('button');
        b.className = `mod${id === l[slot] ? ' on' : ''}${ok ? '' : ' locked'}`; b.dataset.slot = slot; b.dataset.mod = id;
        b.innerHTML = `<b>${m.name}</b><span>${ok ? m.text : `unlocks at level ${m.level}`}</span>`;
        b.disabled = !ok;
        b.addEventListener('click', () => { if (P.equip(gun, slot, id)) this.render(); });
        row.appendChild(b);
      }
      mods.appendChild(row);
    }

    $('armory-perks').innerHTML = Object.values(PERKS).map((p) => `<li class="${P.unlocked(p) ? 'on' : ''}"><b>${p.name}</b> ${p.text} ${P.unlocked(p) ? '' : `<small>LV ${p.level}</small>`}</li>`).join('');
    this.showModel();
  }

  // ---- the 3D preview -------------------------------------------------------------------------
  showModel() {
    const gun = this.gun;
    if (!this.models[gun]) {
      const m = build(gun);
      const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3());
      const holder = new THREE.Group(); m.position.sub(c); holder.add(m);
      holder.userData.size = box.getSize(new THREE.Vector3()).length();
      this.models[gun] = { holder, model: m };
    }
    const { holder, model } = this.models[gun];
    dressGun(model, this.profile.loadout(gun));
    this.turn.clear(); this.turn.add(holder);
    const d = holder.userData.size * 1.9 + 0.1;
    this.camera.position.set(0, d * 0.25, d); this.camera.lookAt(0, 0, 0);
  }

  draw(t) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio())) { this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    this.turn.rotation.y = t * 0.8; this.turn.rotation.x = 0.15;
    this.renderer.render(this.scene, this.camera);
  }
}
