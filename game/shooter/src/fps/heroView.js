// The hero (player asked: "make the character a hero", with their own Higgsfield model as the reference):
// Juno, a stern gentleman in a bowler hat and overcoat. In first person you see his fist and sleeve on the
// gun; in the lobby he stands in full, umbrella at the ready. The rig is shared with Jane and Finch: ../../../hero.

import * as THREE from 'three';
import { Hero } from '../../../hero/hero.js';
import { HERO } from '../../../hero/hero-data.js';

const skin = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.72 });
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

// his right fist and sleeve, with the fist at the origin, ready to hold a gun that points down -Z
export function heroHand() {
  const h = new Hero(THREE, skin), g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, h.geometry.getAttribute(k).clone());
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(HERO.h)), 1));
  g.translate(-HERO.fist[0], -HERO.fist[1], -HERO.fist[2]);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: h.material.map, roughness: 0.72, side: THREE.DoubleSide }));
  m.rotation.y = Math.PI; m.scale.setScalar(0.95); m.position.set(-0.015, -0.04, 0); // wraps the body of every gun, from the pistol to the minigun
  const grp = new THREE.Group(); grp.add(m); return grp;
}

export class LobbyHero {
  constructor(canvas) { this.canvas = canvas; this.on = false; }

  show(on) {
    this.on = on;
    if (!on || !this.canvas) return;
    if (!this.r) {
      this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
      this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      this.scene = new THREE.Scene(); this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f78, 1.7));
      const key = new THREE.DirectionalLight(0xfff0dd, 2.6); key.position.set(-1.5, 3, 4); this.scene.add(key);
      this.cam = new THREE.PerspectiveCamera(26, 1.2, 0.1, 20);
      this.hero = new Hero(THREE, skin); this.scene.add(this.hero.group);
      this.cam.position.set(0, 1.15, 5.4); this.cam.lookAt(0, 1.02, 0);
    }
    const t0 = performance.now(), draw = (now) => {
      if (!this.on) return;
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight, t = (now - t0) / 1000;
      if (w && h) {
        if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
        // stands with the umbrella up, then levels it at you for a moment every few seconds
        const c = t % 7, k = c > 4.6 ? Math.min(1, (c - 4.6) * 4, (7 - c) * 4) : 0;
        this.hero.pose({ aim: k * k * (3 - 2 * k) }); this.hero.group.rotation.y = 0.25 + Math.sin(t * 0.8) * 0.35;
        this.r.render(this.scene, this.cam);
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
}
