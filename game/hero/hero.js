// The hero for three.js pages: a gentleman in a bowler hat whose umbrella is his gun.
//   const h = new Hero(THREE, MaterialClass); scene.add(h.group); h.pose({ stride, move, aim, kick }); h.look({ coat, legs, umbrella, hat })
import { HERO } from './hero-data.js';

const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };

export const HERO_BEND = `
attribute vec4 aBone; uniform vec4 uPose; uniform vec2 uGun;
vec3 hTurnX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 hTurnZ(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }
// uPose: stride angle, how much he is moving, free arm raised, breathing. uGun: umbrella level (0 up, 1 aimed), kick
vec3 hBend(vec3 v, float w) { // w 1: a point, 0: a direction
  float s = sin(uPose.x) * uPose.y, leg = aBone.x;
  vec3 hip = vec3(0., .52, -.1) * w, sh = vec3(.2, 1.3, -.05) * w, fist = vec3(-.27, 1.1, .235) * w;
  v = hTurnX(v - hip, s * leg * .85) + hip;
  v.y += w * max(0., -cos(uPose.x) * leg) * uPose.y * .09 * step(.01, abs(leg));
  v = hTurnX(hTurnZ(v - sh, (-.45 * uPose.y - .15 + 1.5 * uPose.z) * aBone.y), s * .6 * aBone.y) + sh;
  v = hTurnX(v - fist, 1.66 * uGun.x * aBone.z) + fist;
  v.z -= w * uGun.y * .14 * aBone.z;
  v.z += w * aBone.w * (s * .05 * sign(v.x) - uPose.y * .09); v.x += w * aBone.w * cos(uPose.x) * uPose.y * .03;
  return v; }
`;

export class Hero {
  constructor(THREE, makeMaterial) {
    const raw = new Float32Array(bytes(HERO.v)), pick = (n, o) => { const a = new Float32Array(raw.length / 12 * n); for (let i = 0, k = 0; i < raw.length; i += 12) for (let q = 0; q < n; q++) a[k++] = raw[i + o + q]; return new THREE.BufferAttribute(a, n); };
    const g = this.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', pick(3, 0)); g.setAttribute('normal', pick(3, 3)); g.setAttribute('uv', pick(2, 6)); g.setAttribute('aBone', pick(4, 8));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(HERO.i)), 1));
    const tex = (d, srgb) => { const t = new THREE.Texture(); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; this.onload?.(); }; im.src = d; return t; };
    this.uniforms = { uPose: { value: new THREE.Vector4(0, 0, 0, 0) }, uGun: { value: new THREE.Vector2(0, 0) }, uMask: { value: tex('data:image/png;base64,' + HERO.m) }, uCoat: { value: new THREE.Vector4(0, 0, 0, 0) }, uLegs: { value: new THREE.Vector4(0, 0, 0, 0) }, uBrolly: { value: new THREE.Vector4(0, 0, 0, 0) } };
    const bend = (m, lit) => { m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HERO_BEND).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = hBend(transformed, 1.);');
      if (!lit) return;
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = hBend(objectNormal, 0.);');
      // outfits: repaint the masked part in the new colour, keeping the folds and shading of the picture
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMask; uniform vec4 uCoat, uLegs, uBrolly;')
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 k = texture2D(uMask, vMapUv).rgb; float l = pow(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .4545);
diffuseColor.rgb = mix(diffuseColor.rgb, uCoat.rgb * pow(l / ${HERO.lum[0]}, 1.6), k.r * uCoat.a);
diffuseColor.rgb = mix(diffuseColor.rgb, uLegs.rgb * clamp(l / ${HERO.lum[1]}, .5, 1.8), k.g * uLegs.a);
diffuseColor.rgb = mix(diffuseColor.rgb, uBrolly.rgb * pow(l / ${HERO.lum[2]}, 1.2), k.b * uBrolly.a); }`);
    }; m.customProgramCacheKey = () => 'hero' + !!lit; return m; };
    this.material = bend(makeMaterial(tex('data:image/jpeg;base64,' + HERO.t, true)), true);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.mesh.customDepthMaterial = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    this.group = new THREE.Group(); this.group.add(this.mesh);
  }

  // wear something else on his head: the bowler comes off, short dark hair shows under it
  bareHead(THREE, off) {
    this.geometry.setDrawRange(0, (HERO.tris - (off ? HERO.hatTris : 0)) * 3);
    if (off && !this.hair) { this.hair = new THREE.Mesh(new THREE.SphereGeometry(0.168, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), this.hairMaterial); this.hair.position.set(0.01, 1.545, -0.142); this.hair.scale.set(1, 0.8, 1.06); this.hair.castShadow = true; this.group.add(this.hair); }
    if (this.hair) this.hair.visible = !!off;
  }

  // stride: walk phase in radians; move: 0 standing .. 1 running; aim: 0 umbrella up .. 1 levelled; kick: 0..1; cheer: 0..1 free arm up
  pose({ stride = 0, move = 0, aim = 0, kick = 0, cheer = 0 }) { this.uniforms.uPose.value.set(stride, move, cheer, 0); this.uniforms.uGun.value.set(aim, kick); }
}
