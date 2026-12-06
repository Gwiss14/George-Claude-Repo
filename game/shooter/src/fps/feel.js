// The "feel" layer (player asked to enhance the shooter's overall experience): things you notice every
// second of play, none of which change the rules.
//   radar            zombies around you, turning with your view
//   damage arcs      a red arc at the edge of the crosshair area pointing at what just hit you
//   damage numbers   on every hit (grouped, so a minigun does not flood the screen); bigger for headshots
//   kill streaks     DOUBLE KILL, TRIPLE KILL ... for kills in quick succession
//   low health       pulsing red edge and a heartbeat under 30 % health
//   sounds           footsteps, a kill confirm
//   settings         mouse sensitivity, field of view and volume, in the lobby, kept on the device

import { CONFIG } from '../config.js';

export const FEEL = {
  radarRange: 14,        // metres shown from the middle to the edge of the radar
  arcTime: 1.2,          // s a damage arc stays
  numberEvery: 0.22,     // s: hits on one zombie inside this window show as one number
  streakTime: 2.5,       // s between kills to keep a streak going
  streakNames: [null, null, 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL', 'RAMPAGE', 'UNSTOPPABLE'],
  lowHealth: 0.3,
  stride: 2.3,           // metres between footsteps (shorter when sprinting)
};

const KEY = 'rts-settings';

export class Feel {
  constructor({ game, view, hud, input }) {
    Object.assign(this, { game, view, hud, input });
    const $ = (id) => document.getElementById(id);
    this.radar = $('radar'); this.ctx = this.radar.getContext('2d');
    this.arcsEl = $('arcs'); this.streakEl = $('streak'); this.lowEl = $('lowhp');
    this.arcs = []; this.numbers = new Map(); this.streak = 0; this.streakT = 0; this.walked = 0; this.beatT = 0;

    // ---- settings ----
    this.settings = { sens: input.sens, fov: CONFIG.fps.fov, vol: 1 };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* defaults */ }
    const bind = (id, key, apply, show) => {
      const el = $(id), out = $(`${id}-val`);
      el.value = this.settings[key];
      const set = () => { this.settings[key] = Number(el.value); apply(this.settings[key]); out.textContent = show(this.settings[key]); try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* not saved */ } };
      el.addEventListener('input', set); set();
      return () => { el.value = this.settings[key]; out.textContent = show(this.settings[key]); };
    };
    const syncSens = bind('set-sens', 'sens', (v) => { input.sens = v; }, (v) => `${Math.round(v * 100)}%`);
    bind('set-fov', 'fov', (v) => { CONFIG.fps.fov = v; }, (v) => `${v}°`);
    bind('set-vol', 'vol', (v) => { view.sfx.volume = v; }, (v) => `${Math.round(v * 100)}%`);
    const prev = input.onSens; // the [ and ] keys change the same setting
    input.onSens = (v) => { this.settings.sens = v; syncSens(); try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* not saved */ } prev?.(v); };

    game.on((ev) => this.onEvent(ev));
  }

  onEvent(ev) {
    const g = this.game, j = g.juno;
    if (ev.type === 'reset') { this.arcs = []; this.numbers.clear(); this.streak = 0; this.arcsEl.innerHTML = ''; this.streakEl.classList.remove('show'); }
    if (ev.type === 'hit' && ev.targetTeam === 'player') {
      const from = g.fighters.find((f) => f.uid === ev.attacker);
      if (from && from !== j) this.arcs.push({ x: from.x, z: from.z, t: FEEL.arcTime });
    }
    if (ev.type === 'hit' && ev.targetTeam === 'enemy') {
      // one number per zombie per short window, summed
      const n = this.numbers.get(ev.target) || { sum: 0, t: FEEL.numberEvery, head: false, x: ev.x, y: ev.y ?? 1.2, z: ev.z };
      n.sum += ev.damage; n.head ||= !!ev.head; n.x = ev.x; n.z = ev.z; this.numbers.set(ev.target, n);
      if (ev.defeated) {
        this.view.sfx.tone(ev.head ? 1320 : 880, ev.head ? 1980 : 1320, 0.07, 'triangle', 0.09); // kill confirm
        this.streak = this.streakT > 0 ? this.streak + 1 : 1; this.streakT = FEEL.streakTime;
        const name = FEEL.streakNames[Math.min(this.streak, FEEL.streakNames.length - 1)];
        if (name) { this.streakEl.textContent = this.streak > 6 ? `${name} x${this.streak}` : name; this.streakEl.classList.remove('show'); void this.streakEl.offsetWidth; this.streakEl.classList.add('show'); }
      }
    }
  }

  // once per frame, after the HUD
  update(dt) {
    const g = this.game, j = g.juno, playing = g.phase === 'playing';
    this.streakT -= dt;
    // damage numbers that are due
    for (const [uid, n] of this.numbers) {
      if ((n.t -= dt) > 0) continue;
      this.hud.popAt(n.x, n.y + 0.35, n.z, String(Math.round(n.sum)), n.head ? 'dmg head' : 'dmg', (Math.random() - 0.5) * 14);
      this.numbers.delete(uid);
    }
    // damage arcs: placed around the middle of the screen, toward the attacker
    this.arcs = this.arcs.filter((a) => (a.t -= dt) > 0);
    while (this.arcsEl.children.length > this.arcs.length) this.arcsEl.lastChild.remove();
    while (this.arcsEl.children.length < this.arcs.length) this.arcsEl.appendChild(document.createElement('i'));
    this.arcs.forEach((a, i) => {
      const ang = this.bearing(a.x, a.z), el = this.arcsEl.children[i];
      el.style.transform = `translate(-50%, -50%) rotate(${ang}rad) translateY(-22vmin)`;
      el.style.opacity = Math.min(1, a.t / 0.4);
    });
    // low health: red edge and heartbeat
    const low = playing && j.hp > 0 && j.hp / j.maxHp < FEEL.lowHealth;
    this.lowEl.classList.toggle('show', low);
    if (low && (this.beatT -= dt) <= 0) { this.beatT = 0.5 + 0.5 * (j.hp / j.maxHp) / FEEL.lowHealth; this.view.sfx.tone(70, 45, 0.12, 'sine', 0.22); this.view.sfx.tone(60, 40, 0.1, 'sine', 0.16, 0.16); }
    // footsteps
    if (playing && j.y <= 0 && j.speedNow > 1 && !(j.dashT > 0)) {
      this.walked += j.speedNow * dt;
      const stride = FEEL.stride * (j.sprinting ? 0.8 : 1);
      if (this.walked >= stride) { this.walked = 0; this.view.sfx.noise(0.035, j.sprinting ? 0.07 : 0.045); }
    }
    this.drawRadar();
  }

  // angle from straight ahead to a point, clockwise, in radians
  bearing(x, z) {
    const j = this.game.juno, dx = x - j.x, dz = z - j.z;
    return Math.atan2(dx * -Math.cos(j.yaw) + dz * Math.sin(j.yaw), dx * Math.sin(j.yaw) + dz * Math.cos(j.yaw));
  }

  drawRadar() {
    const c = this.ctx, g = this.game, j = g.juno, S = this.radar.width, R = S / 2, k = (R - 6) / FEEL.radarRange;
    c.clearRect(0, 0, S, S);
    c.fillStyle = 'rgba(11,11,16,0.55)'; c.beginPath(); c.arc(R, R, R - 2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fff6e0'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = 'rgba(255,246,224,0.25)'; c.lineWidth = 1; c.beginPath(); c.arc(R, R, (R - 6) / 2, 0, Math.PI * 2); c.stroke();
    // the view cone
    c.fillStyle = 'rgba(255,246,224,0.12)'; c.beginPath(); c.moveTo(R, R); c.arc(R, R, R - 6, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); c.fill();
    const dot = (x, z, color, size, square) => {
      const a = this.bearing(x, z), d = Math.min(FEEL.radarRange, Math.hypot(x - j.x, z - j.z)) * k;
      const px = R + Math.sin(a) * d, py = R - Math.cos(a) * d;
      c.fillStyle = color; c.beginPath();
      if (square) c.rect(px - size, py - size, size * 2, size * 2); else c.arc(px, py, size, 0, Math.PI * 2);
      c.fill();
    };
    if (g.crate) dot(g.crate.x, g.crate.z, '#ffe27a', 4, true);
    for (const p of g.pickups) dot(p.x, p.z, '#3ee08f', 2.5, true);
    for (const f of g.fighters) {
      if (f.team !== 'enemy' || f.state === 'defeated') continue;
      const boss = CONFIG.bosses.includes(f.kind);
      dot(f.x, f.z, boss ? '#ff7a2a' : f.kind === 'screamer' ? '#c04aff' : f.kind === 'boomer' ? '#9aff3c' : '#ff4a4a', boss ? 6 : f.kind === 'tank' ? 4.5 : 3);
    }
    c.fillStyle = '#fff6e0'; c.beginPath(); c.moveTo(R, R - 6); c.lineTo(R + 4.5, R + 5); c.lineTo(R - 4.5, R + 5); c.fill(); // you
  }
}
