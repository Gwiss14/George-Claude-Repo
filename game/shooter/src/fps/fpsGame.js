// The shooter: same roof, waves, enemies, coins and rack as the brawler (it extends Game),
// but Juno is the camera. She looks with the mouse or a finger, moves relative to where she
// looks, and shoots. Nothing here knows how anything looks.

import { CONFIG } from '../config.js';
import { Game } from '../game/game.js';
import { SPAWN_X } from '../game/level.js';
import { POWER_STATION, POWER_PADS, UPGRADE_BENCH, UPGRADE_PAD, MYSTERY_BOX, MYSTERY_PAD, PERK_MACHINE, PERK_PAD } from './setup.js';

const TAU = Math.PI * 2;
const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const SOLID_HEIGHT = { water_tank: 2.5, lamp_post: 3.5, crate: 1.0, weapon_rack: 2.0, power_station: 2.0, upgrade_bench: 1.0, mystery_box: 1.0, perk_machine: 2.0, supply_crate: 1.0 };

export class FpsGame extends Game {
  static bestKey = 'trs-best-wave-fps';
  static mode = 'waves'; // 'waves' or 'rush' (see CONFIG.rush); read at each reset
  static solidHeight = SOLID_HEIGHT; // maps add their own props' heights (main.js)

  reset() {
    super.reset();
    this.juno.pitch = 0;
    this.projectiles = [];
    this.projUid = 1;
    this.streak = 0;
    this.slots = [null, null]; this.active = 0;
    this.gun = this.makeGun('pistol');
    this.powers = { rapid: 0, damage: 0, speed: 0 }; // seconds left on each timed power-up
    const P = POWER_STATION;
    this.solids.push({ type: 'box', hx: P.hx, hz: P.hz, x: P.x, z: P.z, id: 'power_station' });
    const B = UPGRADE_BENCH;
    this.solids.push({ type: 'box', hx: B.hx, hz: B.hz, x: B.x, z: B.z, id: 'upgrade_bench' });
    Object.assign(this.juno, { y: 0, vy: 0, stamina: 1, sprintRest: 0, sprinting: false, dashT: 0, dashX: 0, dashZ: 0, dashes: CONFIG.move.dashCharges, dashCd: 0, jumps: 0, dashCount: 0 });
    for (const [id, o] of [['mystery_box', MYSTERY_BOX], ['perk_machine', PERK_MACHINE]]) this.solids.push({ type: 'box', hx: o.hx, hz: o.hz, x: o.x, z: o.z, id });
    this.perks = {};    // perks bought this run
    this.crate = null;  // the supply crate on the map, if any
    this.crateT = CONFIG.crate.rushEvery;
    FpsGame.baseMagnet ??= CONFIG.coins.magnetRadius; CONFIG.coins.magnetRadius = FpsGame.baseMagnet;
    this.gunUps = {};   // upgrades bought per gun this run
    this.pickups = [];  // power-ups dropped by knocked-out enemies
    this.pickupUid = 1;
    this.offer = null;  // the deals offered after a wave
    this.twist = null; this.lastTwist = null;
    if (FpsGame.baseAlive) CONFIG.waves.maxAlive = FpsGame.baseAlive;
    this.mode = this.constructor.mode;
    this.gg = this.mode === 'gungame' ? { i: 0, kills: 0 } : null; // GUN GAME: which gun, and kills with it
    this.rush = this.mode === 'rush' || this.gg ? { t: this.gg ? Infinity : CONFIG.rush.time, elapsed: 0, score: 0, mult: 1, multT: 0, spawnT: 1.5, bossIndex: 0, kills: 0, bestMult: 1 } : null;
    if (this.gg) this.gun = this.makeGun(CONFIG.gunGame.order[0]);
    if (this.mode === 'boss') this.juno.coins += CONFIG.bossRush.startCoins;
    if (this.rush) { if (!this.gg) this.juno.coins += CONFIG.rush.startCoins; this.waveIndex = 0; this.waveTimer = Infinity; }
    // perks unlocked by player level
    const me = this.juno, pro = this.profile;
    if (pro?.perk('cash')) me.coins += 10;
    if (pro?.perk('tough')) { me.maxHp += 20; me.hp = me.maxHp; }
    if (pro?.perk('smg') && !this.gg) { this.giveGun('smg'); } // in the second slot, and in hand
    me.dashes = this.maxDashes;
  }

  // ---- more zombie types ---------------------------------------------------------------
  // the base roster, with some regular zombies swapped for runners, boomers and tanks as waves go on
  static roster(n) {
    if (this.mode === 'boss') { // BOSS RUSH: bosses take turns, then come together, with more runners each wave
      const B = CONFIG.bossRush, list = n >= B.bothFrom ? ['grudge', 'reaper'] : [n % 2 ? 'grudge' : 'reaper'];
      for (let i = 0; i < Math.min(B.maxRunners, (n - 1) * B.runnersPerWave); i++) list.push('runner');
      return list;
    }
    const list = super.roster(n);
    if (this.mode === 'bots') { // BOT BATTLE: the same waves, every place taken by a robot
      let mortars = n < 3 ? 0 : n < 8 ? 1 : 2; // the rest of the wrench throwers' places go to shooters
      const out = list.map((k) => (k === 'grudge' ? 'bot_overseer' : k === 'crow_elite' && mortars-- > 0 ? 'bot_mortar' : 'bot_trooper'));
      for (const [id, M] of Object.entries(CONFIG.botMix)) {
        let want = n < M.from ? 0 : Math.min(M.max, 1 + Math.floor((n - M.from) / M.every));
        for (let i = out.length - 1; i >= 0 && want > 0 && out.filter((k) => k === 'bot_trooper').length > 1; i--) if (out[i] === 'bot_trooper') { out[i] = 'bot_' + id; want--; }
      }
      return out;
    }
    if (list[0] === 'grudge' && (n / CONFIG.waves.bossEvery) % 2 === 0) list[0] = 'reaper'; // bosses take turns
    // rarest first, so tanks and boomers get their places before runners; regular zombies are swapped
    // first, then elites, and at least one of the originals always stays
    let left = list.filter((k) => k === 'crow' || k === 'crow_elite').length - 1;
    for (const kind of ['screamer', 'tank', 'boomer', 'runner']) {
      const M = CONFIG.zombieMix[kind];
      if (n < M.from) continue;
      let want = Math.min(M.max, 1 + Math.floor((n - M.from) / M.every));
      for (const swap of ['crow', 'crow_elite']) {
        for (let i = list.length - 1; i >= 0 && want > 0 && left > 0; i--) {
          if (list[i] !== swap) continue;
          if (swap === 'crow_elite' && list.filter((k) => k === 'crow_elite').length <= 1) break; // one wrench thrower always stays
          list[i] = kind; want--; left--;
        }
      }
    }
    return [list[0], ...list.slice(1).sort(() => Math.random() - 0.5)];
  }

  // a boomer goes off: hurts Juno and every zombie in the blast. byShot = it was shot dead (weaker on Juno).
  detonate(e, byShot) {
    if (e.blown) return;
    e.blown = true;
    const B = CONFIG.boomer, j = this.juno;
    if (e.state !== 'defeated') { e.hp = 0; if (e.token) this.releaseToken(e, 1); this.setState(e, 'defeated'); }
    this.emit({ type: 'boom', x: e.x, y: 0.9, z: e.z, radius: B.blast, zombie: true });
    const dj = Math.hypot(j.x - e.x, j.z - e.z);
    if (dj < B.blast + j.radius && this.canBeHit(j)) {
      const dmg = (byShot ? B.toYou : CONFIG.attacks.boomerBlast.damage * (e.dmgMul || 1)) * (1 - 0.5 * Math.min(1, dj / B.blast));
      this.hurtJuno(Math.round(dmg), { vx: j.x - e.x, vz: j.z - e.z, push: CONFIG.attacks.boomerBlast.push, owner: e.uid });
    }
    for (const o of this.fighters) {
      if (o === e || o.team !== 'enemy' || o.state === 'defeated') continue;
      if (Math.hypot(o.x - e.x, o.z - e.z) > B.blast + o.radius) continue;
      this.applyShot(o, B.toZombies, false, { push: 2, knockdownPellets: 1 }, 1, { x: o.x, y: 1, z: o.z }, e);
    }
  }

  // ---- new guns: the Tesla bolt jumps on; flames keep burning ---------------------------------
  chainFrom(first, def, dmgMul) {
    const hit = new Set([first]), points = [{ x: first.x, y: 1.1, z: first.z }];
    let from = first, dmg = def.damage * dmgMul;
    for (let i = 0; i < def.chain.jumps; i++) {
      let next = null, nd = def.chain.range;
      for (const e of this.fighters) {
        if (e.team !== 'enemy' || e.state === 'defeated' || hit.has(e)) continue;
        const d = Math.hypot(e.x - from.x, e.z - from.z);
        if (d < nd) { nd = d; next = e; }
      }
      if (!next) break;
      dmg *= def.chain.keep; hit.add(next);
      points.push({ x: next.x, y: 1.1, z: next.z });
      this.applyShot(next, dmg, false, { push: 0.2 }, 1, { x: next.x, y: 1.1, z: next.z }, from);
      from = next;
    }
    if (points.length > 1) this.emit({ type: 'arc', points });
    return hit.size - 1;
  }

  updateBurns(dt) {
    for (const e of this.fighters) {
      if (!(e.burnT > 0) || e.state === 'defeated') continue;
      e.burnT -= dt; e.burnTick = (e.burnTick || 0) + dt;
      if (e.burnTick >= 0.5) { e.burnTick = 0; this.applyShot(e, e.burnDps * 0.5, false, { push: 0 }, 1, { x: e.x, y: 1, z: e.z }, e); }
    }
  }

  // ---- the Reaper: calls runners, enrages at half health -------------------------------------
  updateEnemy(e, dt) {
    if (e.frozen) { e.vx = e.vz = 0; return; }
    if (this.updateCharge(e, dt)) return;
    super.updateEnemy(e, dt);
    if (e.aimT > 0) { e.vx *= 0.1; e.vz *= 0.1; } // a robot stands still to aim
    if (e.buffed) { e.vx *= CONFIG.screamer.speed; e.vz *= CONFIG.screamer.speed; }
    if (e.chillT > 0) { e.chillT -= dt; e.vx *= e.chillMul; e.vz *= e.chillMul; } // frozen by the cryo gun
    if (e.enraged) { e.vx *= CONFIG.reaper.enrageSpeed; e.vz *= CONFIG.reaper.enrageSpeed; }
    const sp = this.twistDef?.speed; if (sp) { e.vx *= sp; e.vz *= sp; }
  }

  updateReaper(dt) {
    const R = CONFIG.reaper;
    for (const b of this.fighters) {
      if (b.kind !== 'reaper' || b.state === 'defeated' || this.phase !== 'playing') continue;
      if (!b.enraged && b.hp <= b.maxHp * R.enrageAt) { b.enraged = true; b.summonT = Math.min(b.summonT ?? 1, 1); this.emit({ type: 'enrage', x: b.x, z: b.z }); }
      if (b.state === 'enter') continue;
      b.summonT = (b.summonT ?? R.summonEvery * 0.5) - dt;
      if (b.summonT > 0) continue;
      b.summonT = b.enraged ? R.enrageSummonEvery : R.summonEvery;
      let n = 0;
      for (let i = 0; i < R.summon && (b.summoned || 0) < R.maxSummons && this.liveEnemies().length < R.maxAlive; i++) {
        this.spawnEnemy('runner');
        const e = this.fighters[this.fighters.length - 1];
        let placed = false;
        for (let tries = 0; tries < 12 && !placed; tries++) { // around the Reaper, clear of walls, props and other zombies
          const a = Math.random() * TAU, r = 1.3 + tries * 0.15, at = { x: b.x + Math.cos(a) * r, z: b.z + Math.sin(a) * r, radius: e.radius };
          if (this.penetration(at) > 0.005 || this.crowded(at, e)) continue;
          e.x = e.px = at.x; e.z = e.pz = at.z; placed = true;
        }
        if (!placed) { this.fighters.pop(); break; } // no room this time
        e.state = 'circle'; e.stateTime = 0; e.summonedBy = b.uid;
        b.summoned = (b.summoned || 0) + 1; n++;
        this.emit({ type: 'summon', x: e.x, z: e.z });
      }
    }
  }

  // ---- gun upgrades ------------------------------------------------------------------
  // a gun's numbers with this run's upgrades and the ARMORY mods of its saved loadout
  defFor(id) {
    const base = CONFIG.guns[id], lv = this.gunUps?.[id] || 0;
    const mods = [...CONFIG.gunUpgrades[id].slice(0, lv).map((u) => u.mod), ...(this.profile?.mods(id) || [])];
    if (this.perks?.reload) mods.push({ reloadMul: 0.6 });
    if (!mods.length) return base;
    const d = { ...base };
    for (const m of mods) {
      if (m.magMul) d.mag = Math.round(d.mag * m.magMul);
      if (m.headMulAdd) d.headMul += m.headMulAdd;
      if (m.damageMul) d.damage *= m.damageMul;
      if (m.mag) d.mag = m.mag;
      if (m.reloadMul) d.reload *= m.reloadMul;
      if (m.spreadMul) d.spread *= m.spreadMul;
      if (m.rangeMul) d.range *= m.rangeMul;
      if (m.pelletsAdd) d.pellets += m.pelletsAdd;
      if (m.pierce) d.pierce = m.pierce;
      if (m.blastMul) d.blast *= m.blastMul;
      if (m.moveMul) d.moveMul = m.moveMul;
      if (m.scope) d.scope = true;
      if (m.chillTime) d.chill = { ...d.chill, time: d.chill.time * m.chillTime };
      if (m.burnMul) d.burn = { ...d.burn, dps: d.burn.dps * m.burnMul };
      if (m.chainAdd) d.chain = { ...d.chain, jumps: d.chain.jumps + m.chainAdd };
    }
    return d;
  }

  nextUpgrade(id = this.gun.id) {
    const list = CONFIG.gunUpgrades[id] || [];
    return list[this.gunUps[id] || 0] || null;
  }

  onUpgradePad(f) { return Math.hypot(f.x - UPGRADE_PAD.x, f.z - UPGRADE_PAD.z) < CONFIG.weapons.padRadius; }

  tryUpgrade(cost) {
    const j = this.juno, id = this.gun.id, u = this.nextUpgrade(id);
    if (!u) { this.emit({ type: 'powerFail', maxed: true }); return false; }
    cost ??= u.cost;
    if (j.coins < cost) { this.emit({ type: 'powerFail', need: cost - j.coins }); return false; }
    j.coins -= cost;
    this.gunUps[id] = (this.gunUps[id] || 0) + 1;
    this.gun.mag = this.gunDef.mag; this.gun.reloading = 0; // a fresh, full magazine to try it out
    this.emit({ type: 'upgrade', gun: id, name: u.name, x: UPGRADE_PAD.x, z: UPGRADE_PAD.z });
    return true;
  }

  // ---- power-ups dropped by enemies --------------------------------------------------
  maybeDrop(e) {
    const D = CONFIG.powerDrops;
    if (Math.random() > (CONFIG.bosses.includes(e.kind) ? D.bossChance : this.rush ? CONFIG.rush.dropChance : D.chance)) return;
    const keys = Object.keys(CONFIG.powerups);
    const power = keys[Math.floor(Math.random() * keys.length)];
    this.pickups.push({ id: this.pickupUid++, power, x: e.x, z: e.z, age: 0 });
  }

  updatePickups(dt) {
    const j = this.juno, D = CONFIG.powerDrops;
    for (const p of this.pickups) {
      p.age += dt;
      if (j.state !== 'defeated' && Math.hypot(p.x - j.x, p.z - j.z) < D.pickup) {
        const P = CONFIG.powerups[p.power];
        if (P.heal) j.hp = Math.min(j.maxHp, j.hp + D.heal); else this.powers[p.power] += P.time * D.timeMul;
        p.taken = true;
        this.emit({ type: 'pickup', power: p.power, x: p.x, z: p.z });
      } else if (p.age > D.life) p.taken = true;
    }
    if (this.pickups.some((p) => p.taken)) this.pickups = this.pickups.filter((p) => !p.taken);
  }

  // ---- 1. the Screamer: zombies in its scream are faster and heal --------------------------------
  updateScreamers(dt) {
    const C = CONFIG.screamer, live = this.fighters.filter((f) => f.team === 'enemy' && f.state !== 'defeated');
    const screamers = live.filter((f) => f.kind === 'screamer' && f.state !== 'knocked_down' && f.state !== 'hurt');
    for (const s of live) if (s.kind === 'screamer') { s.cooldown = 1; s.circleR = C.keepAway; } // never takes a turn to attack; stays back
    for (const e of live) {
      e.buffed = e.kind !== 'screamer' && screamers.some((s) => Math.hypot(s.x - e.x, s.z - e.z) < C.radius);
      if (e.buffed && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + C.heal * dt);
    }
  }

  // ---- BOT BATTLE: robots that shoot ------------------------------------------------------------
  // is the straight line from a to b free of anything tall enough to stop a bolt?
  clearShot(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.3);
    for (let i = 1; i < n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      if (this.solids.some((s) => (SOLID_HEIGHT[s.id] ?? 1) > 1.1 && (s.type === 'circle' ? Math.hypot(x - s.x, z - s.z) < s.r : Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz))) return false;
    }
    return true;
  }

  updateBots(dt) {
    if (this.mode !== 'bots') return;
    const B = CONFIG.botGuns, j = this.juno, live = this.liveEnemies();
    for (const e of live) {
      const G = B[e.kind];
      if (!G) continue;
      e.circleR = G.stand;
      if (e.kind === 'bot_trooper') e.cooldown = 1; // never walks in to punch
      if (e.state !== 'circle' || this.phase !== 'playing' || j.state === 'defeated' || e.frozen) { e.aimT = 0; continue; }
      const dx = j.x - e.x, dz = j.z - e.z, d = Math.hypot(dx, dz) || 1;
      if (e.aimT > 0) {
        e.token && this.releaseToken(e, 1);
        e.aimT += dt / G.aim;
        if (e.aimT < 1) continue;
        e.aimT = 0; e.justFired = true; e.gunRest = rand(...G.rest); e.cooldown = Math.max(e.cooldown, 0.8);
        const y = CONFIG.enemies[e.kind].height * 0.62, at = Math.atan2(dx, dz), T = d / B.speed;
        for (let i = 0; i < G.shots; i++) {
          const a = at + (i - (G.shots - 1) / 2) * G.fan + rand(-1, 1) * B.miss, x = e.x + Math.sin(a) * (e.radius + 0.35), z = e.z + Math.cos(a) * (e.radius + 0.35);
          this.projectiles.push({ id: this.projUid++, bolt: true, x, y, z, px: x, py: y, pz: z, vx: Math.sin(a) * B.speed, vz: Math.cos(a) * B.speed, vy: (1.1 + (j.y || 0) - y) / T,
            damage: G.damage * (e.dmgMul || 1), push: 0.25, life: B.range / B.speed + 0.3, owner: e.uid });
        }
        this.emit({ type: 'bolt', x: e.x, y, z: e.z, n: G.shots });
        continue;
      }
      e.gunRest = (e.gunRest ?? rand(0.4, 1.4)) - dt;
      if (e.gunRest > 0 || d > B.range || e.token) continue;
      const aiming = live.filter((o) => o.aimT > 0).length, max = Math.min(B.maxAtOnce, B.atOnce + Math.ceil(B.atOncePerWave * (this.waveIndex + 1)));
      if (aiming < max && Math.abs(wrap(Math.atan2(-dx, -dz) - j.yaw)) < B.view && this.clearShot(e, j)) { e.aimT = 0.01; this.emit({ type: 'botAim', uid: e.uid, x: e.x, z: e.z }); }
      else e.gunRest = 0.2;
    }
  }

  // ---- 2. supply crates ------------------------------------------------------------------------
  dropCrate() {
    const A = CONFIG.arena, j = this.juno, C = CONFIG.crate;
    for (let tries = 0; tries < 40; tries++) {
      const x = rand(-A.width / 2 + 2, A.width / 2 - 2), z = rand(-A.depth / 2 + 2.5, A.depth / 2 - 2.5);
      if (Math.hypot(x - j.x, z - j.z) < C.minDist || this.penetration({ x, z, radius: 1.2 }) > 0) continue;
      this.crate = { x, z, progress: 0, life: C.life, id: (this.crateId = (this.crateId || 0) + 1) };
      this.emit({ type: 'crate', x, z });
      return true;
    }
    return false;
  }

  updateCrate(dt) {
    const C = CONFIG.crate, c = this.crate, j = this.juno;
    if (this.rush && this.phase === 'playing') { this.crateT -= dt; if (this.crateT <= 0 && !c) { this.crateT = C.rushEvery; this.dropCrate(); } }
    if (!c || this.phase !== 'playing') return;
    c.life -= dt;
    const near = Math.hypot(c.x - j.x, c.z - j.z) < C.radius && j.state !== 'defeated' && j.state !== 'knocked_down';
    c.near = near;
    c.progress = Math.max(0, Math.min(1, c.progress + (near ? dt / C.openTime : -dt * C.decay / C.openTime)));
    if (c.progress >= 1) {
      // what is inside: the next upgrade for the gun in hand, a gun if you only have the pistol, or coins and a refill
      let prize;
      if (this.gun.id === 'pistol' && !this.gg && Math.random() < 0.6) { const id = this.rollGun(); this.giveGun(id); prize = { kind: 'gun', gun: id }; }
      else if (this.nextUpgrade() && Math.random() < 0.6) { const u = this.nextUpgrade(); this.tryUpgrade(0); prize = { kind: 'upgrade', name: u.name }; }
      else { j.coins += C.coins; if (this.gun.id !== 'pistol') this.gun.reserve += CONFIG.guns[this.gun.id].ammo; j.hp = Math.min(j.maxHp, j.hp + 25); prize = { kind: 'coins', coins: C.coins }; }
      this.emit({ type: 'crateOpen', x: c.x, z: c.z, prize });
      this.crate = null;
    } else if (c.life <= 0) { this.emit({ type: 'crateGone', x: c.x, z: c.z }); this.crate = null; }
  }

  // ---- 3. mystery box ---------------------------------------------------------------------------
  onPad(f, pad) { return Math.hypot(f.x - pad.x, f.z - pad.z) < CONFIG.weapons.padRadius; }

  rollGun() {
    const W = Object.entries(CONFIG.mystery.weights).filter(([id]) => id !== this.gun.id && id !== this.otherGun?.id);
    let roll = Math.random() * W.reduce((s, [, w]) => s + w, 0);
    for (const [id, w] of W) if ((roll -= w) <= 0) return id;
    return W[0][0];
  }

  tryMystery() {
    const j = this.juno, M = CONFIG.mystery;
    if (this.gg) { this.emit({ type: 'buyFail', weapon: 'pistol', locked: 'GUN GAME' }); return false; }
    if (j.coins < M.cost) { this.emit({ type: 'powerFail', need: M.cost - j.coins }); return false; }
    j.coins -= M.cost;
    const id = this.rollGun(), jackpot = Math.random() < M.jackpot;
    if (jackpot) this.gunUps[id] = CONFIG.gunUpgrades[id].length; // comes fully upgraded
    this.giveGun(id);
    this.emit({ type: 'mystery', gun: id, jackpot, x: MYSTERY_PAD.x, z: MYSTERY_PAD.z });
    return true;
  }

  // ---- 5. perks: last the whole run -----------------------------------------------------------
  get maxDashes() { return CONFIG.move.dashCharges + (this.perks.dash ? 1 : 0) + (this.profile?.perk('dash') ? 1 : 0); }
  get dashRecharge() { return CONFIG.move.dashRecharge * (this.perks.dash ? 0.75 : 1); }

  buyPerk(id) {
    const P = CONFIG.perks[id], j = this.juno;
    if (!P || this.perks[id]) return false;
    if (j.coins < P.cost) { this.emit({ type: 'powerFail', need: P.cost - j.coins }); return false; }
    j.coins -= P.cost; this.perks[id] = true;
    if (id === 'tough') { j.maxHp += 40; j.hp += 40; }
    if (id === 'magnet') CONFIG.coins.magnetRadius = FpsGame.baseMagnet * 3;
    if (id === 'dash') j.dashes = this.maxDashes;
    if (id === 'reload') this.gun.reloading = Math.min(this.gun.reloading, this.gunDef.reload);
    this.emit({ type: 'perk', perk: id, x: PERK_PAD.x, z: PERK_PAD.z });
    return true;
  }

  // SECOND WIND: knocked out once, she gets back up
  tryRevive(j) {
    if (!this.perks.revive || this.perks.reviveUsed) return false;
    this.perks.reviveUsed = true;
    j.hp = 50; j.invuln = 2.5;
    for (const e of this.liveEnemies()) { const dx = e.x - j.x, dz = e.z - j.z, d = Math.hypot(dx, dz) || 1; if (d < 4) { e.kx += (dx / d) * 30; e.kz += (dz / d) * 30; } } // shove the crowd back
    this.emit({ type: 'revive' });
    return true;
  }

  // ---- 4. Grudge's charge -----------------------------------------------------------------------
  // returns true while the charge is in control of him
  updateCharge(e, dt) {
    const C = CONFIG.charge, j = this.juno;
    if (e.kind !== 'grudge' || e.state === 'defeated' || this.phase !== 'playing') return false;
    const c = e.charge;
    if (!c) {
      e.chargeT = (e.chargeT ?? C.every * 0.6) - dt;
      const d = Math.hypot(j.x - e.x, j.z - e.z);
      if (e.chargeT > 0 || d < C.minDist || (e.state !== 'circle' && e.state !== 'approach') || j.state === 'defeated') return false;
      e.charge = { phase: 'wind', t: C.windup, dx: (j.x - e.x) / d, dz: (j.z - e.z) / d, dist: 0 };
      if (e.token) this.releaseToken(e, 1);
      this.emit({ type: 'chargeWarn', uid: e.uid, x: e.x, z: e.z, dx: e.charge.dx, dz: e.charge.dz });
      return true;
    }
    e.vx = e.vz = 0; e.cooldown = 1; e.state = 'circle';
    c.t -= dt;
    if (c.phase === 'wind') { // tracks you until the last third of the roar, then the line is locked
      const d = Math.hypot(j.x - e.x, j.z - e.z) || 1;
      if (c.t > C.windup * 0.35) { c.dx = (j.x - e.x) / d; c.dz = (j.z - e.z) / d; }
      e.yaw = Math.atan2(c.dx, c.dz);
      if (c.t <= 0) { c.phase = 'run'; c.t = C.maxDist / C.speed; c.grace = 0.12; this.emit({ type: 'chargeGo', uid: e.uid }); }
    } else if (c.phase === 'run') {
      e.vx = c.dx * C.speed; e.vz = c.dz * C.speed; e.yaw = Math.atan2(c.dx, c.dz);
      c.grace -= dt;
      // he tramples his own: zombies in the lane are flung out sideways and knocked down, not ground against a wall
      for (const o of this.fighters) {
        if (o === e || o.team !== 'enemy' || o.state === 'defeated') continue;
        const ox = o.x - e.x, oz = o.z - e.z;
        if (Math.hypot(ox, oz) > e.radius + o.radius + 0.25) continue;
        const side = ox * c.dz - oz * c.dx >= 0 ? 1 : -1; // which side of the lane it is on
        o.kx += c.dz * side * 26; o.kz += -c.dx * side * 26;
        if (CONFIG.enemies[o.kind].downTime > 0 && o.state !== 'knocked_down') { if (o.token) this.releaseToken(o, 1); this.setState(o, 'knocked_down'); }
      }
      if (Math.hypot(j.x - e.x, j.z - e.z) < e.radius + j.radius + 0.35 && this.canBeHit(j)) {
        this.hurtJuno(Math.round(C.damage * (e.dmgMul || 1)), { vx: c.dx, vz: c.dz, push: C.push, owner: e.uid });
        if (j.state === 'hurt') this.setState(j, 'knocked_down');
        c.phase = 'recover'; c.t = C.recover;
      } else if (c.grace <= 0 && e.speedNow < C.speed * 0.35) { // ran into a wall, a prop or the crowd
        c.phase = 'stun'; c.t = C.stun;
        this.emit({ type: 'chargeCrash', uid: e.uid, x: e.x, z: e.z });
      } else if (c.t <= 0) { c.phase = 'recover'; c.t = C.recover; }
    } else if (c.t <= 0) { e.charge = null; e.chargeT = C.every; }
    return true;
  }

  // ---- zombies from every side, and wave twists -------------------------------------------------
  get twistDef() { return this.twist ? CONFIG.twists.list[this.twist] : null; }

  startWave(i) {
    const T = CONFIG.twists, n = i + 1, boss = n % CONFIG.waves.bossEvery === 0;
    const keys = Object.keys(T.list).filter((k) => k !== this.lastTwist);
    this.twist = n >= T.fromWave && !boss && this.mode !== 'boss' ? keys[Math.floor(Math.random() * keys.length)] : null;
    if (this.twist) this.lastTwist = this.twist;
    FpsGame.baseAlive ??= CONFIG.waves.maxAlive;
    CONFIG.waves.maxAlive = FpsGame.baseAlive + (this.twistDef?.alive || 0); // THE HORDE lets more in at once, all wave long
    super.startWave(i);
    if (this.twist) this.emit({ type: 'twist', twist: this.twist });
    if (n % CONFIG.crate.everyWaves === 0 && !this.crate) this.dropCrate();
  }

  dropCoins(x, z, n) { super.dropCoins(x, z, Math.round(n * (this.twistDef?.coins || 1) * (this.profile?.perk('rich') ? 1.25 : 1))); }

  // is another fighter standing where `p` would put `e`?
  crowded(p, e) { return this.fighters.some((o) => o !== e && o.state !== 'defeated' && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + e.radius + 0.1); }

  spawnEnemy(kind) {
    super.spawnEnemy(kind);
    const e = this.fighters[this.fighters.length - 1], S = CONFIG.sides, t = this.twistDef;
    // the north wall: if another zombie is still standing where this one climbs in, take another spot along it
    for (let i = 0; i < SPAWN_X.length && this.crowded(e, e); i++) { const x = SPAWN_X[(this.spawnCount + i) % SPAWN_X.length]; e.x = e.px = e.entryX = x; }
    if (t?.hp) e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * t.hp));
    if (t?.dmg) e.dmgMul *= t.dmg;
    // over another wall?
    const n = this.waveIndex + 1, late = this.rush ? this.rush.elapsed > S.rushAfter : n >= S.fromWave;
    if (!late || CONFIG.bosses.includes(kind) || Math.random() > Math.min(S.maxChance, S.chance + S.chancePerWave * (n - S.fromWave))) return;
    const A = CONFIG.arena, hw = A.width / 2 - A.wallThickness - e.radius - 0.1, hd = A.depth / 2 - A.wallThickness - e.radius - 0.1, j = this.juno;
    for (let tries = 0; tries < 14; tries++) {
      const side = ['w', 'e', 's'][Math.floor(Math.random() * 3)];
      const at = side === 's' ? { x: rand(-hw + 1, hw - 1), z: hd } : { x: side === 'w' ? -hw : hw, z: rand(-hd + 1.5, hd - 1.5) };
      const to = side === 's' ? { x: at.x, z: hd - S.inward } : { x: at.x + (side === 'w' ? S.inward : -S.inward), z: at.z };
      if (Math.hypot(at.x - j.x, at.z - j.z) < S.minDist || Math.hypot(to.x - j.x, to.z - j.z) < S.minDist - 1.5) continue;
      if (this.penetration({ ...at, radius: e.radius }) > 0.005 || this.penetration({ ...to, radius: e.radius }) > 0.005) continue;
      if (this.crowded(at, e)) continue; // not on top of another zombie
      e.x = e.px = at.x; e.z = e.pz = at.z; e.entryX = to.x; e.entryZ = to.z; e.side = side;
      this.emit({ type: 'sideSpawn', uid: e.uid, x: at.x, z: at.z, side });
      return;
    }
  }

  // ---- RUSH mode ------------------------------------------------------------------------
  unlocked(weapon) { return this.gg ? false : this.rush || this.mode === 'boss' ? true : super.unlocked(weapon); } // GUN GAME hands you the guns

  updateRush(dt) {
    const R = CONFIG.rush, r = this.rush;
    if (this.phase !== 'playing') return;
    r.t -= dt; r.elapsed += dt;
    r.multT -= dt;
    if (r.multT <= 0 && r.mult > 1) { r.mult = 1; this.emit({ type: 'multLost' }); }
    this.waveIndex = Math.floor(r.elapsed / R.toughenEvery); // zombies toughen as if waves were passing
    if (r.t <= 0) { // time: the score stands
      r.t = 0; this.phase = 'won';
      for (const e of this.liveEnemies()) { if (e.token) this.releaseToken(e, 1); this.setState(e, 'defeated'); e.blown = true; }
      this.emit({ type: 'rushEnd', score: r.score });
      return;
    }
    if (!this.gg && r.bossIndex < R.bossAt.length && r.elapsed >= R.bossAt[r.bossIndex]) {
      r.bossIndex++; this.spawnEnemy(R.boss);
      this.emit({ type: 'wave', wave: this.waveIndex + 1, boss: true, size: 1 });
    }
    r.spawnT -= dt;
    const want = Math.min(R.aliveMax, R.alive + Math.floor(r.elapsed / R.alivePer));
    if (r.spawnT <= 0 && this.liveEnemies().length < want) {
      r.spawnT = R.spawnEvery;
      const pool = Object.entries(R.weight).filter(([k]) => r.elapsed >= (R.from[k] || 0));
      let roll = Math.random() * pool.reduce((s, [, w]) => s + w, 0), kind = 'crow';
      for (const [k, w] of pool) { if ((roll -= w) <= 0) { kind = k; break; } }
      this.spawnEnemy(kind);
    }
  }

  // points for a kill in RUSH, times the streak multiplier
  rushKill(t, head) {
    const R = CONFIG.rush, r = this.rush;
    if (!r || this.phase !== 'playing' || t.scored) return;
    t.scored = true;
    const pts = ((R.points[t.kind] || 100) + (head ? R.headshot : 0)) * r.mult;
    r.score += pts; r.kills++;
    this.emit({ type: 'score', points: pts, mult: r.mult, x: t.x, z: t.z });
    r.mult = Math.min(R.multMax, r.mult + 1); r.multT = R.streakTime; r.bestMult = Math.max(r.bestMult, r.mult);
    if (this.gg) { // GUN GAME: enough kills with this gun hands over the next; the last one ends the run
      const G = CONFIG.gunGame, gg = this.gg;
      if (++gg.kills >= G.killsPerGun) {
        gg.kills = 0; gg.i++;
        if (gg.i >= G.order.length) {
          gg.i = G.order.length - 1; this.phase = 'won'; gg.time = r.elapsed;
          for (const e of this.liveEnemies()) { if (e !== t) { if (e.token) this.releaseToken(e, 1); this.setState(e, 'defeated'); e.blown = true; } }
          this.emit({ type: 'rushEnd', score: r.score, time: r.elapsed });
        } else { this.gun = this.makeGun(G.order[gg.i]); this.emit({ type: 'gunUp', gun: this.gun.id, n: gg.i + 1 }); }
      }
    }
  }

  // ---- deals after each wave ------------------------------------------------------------
  updateWaves(dt) {
    if (this.rush) { this.updateRush(dt); return; }
    if (this.offer) {
      this.offer.t -= dt;
      if (this.offer.t > 0 && this.phase === 'playing') return; // the next wave waits while deals are on
      this.closeOffer();
    }
    const before = this.wavesCleared;
    super.updateWaves(dt);
    if (this.wavesCleared > before) { this.twist = null; this.emit({ type: 'twist', twist: null }); }
    if (this.wavesCleared > before && this.phase === 'playing') this.openOffer();
  }

  openOffer() {
    const O = CONFIG.waveOffer, pool = Object.keys(CONFIG.powerups).map((k) => ({ kind: 'power', key: k }));
    if (this.nextUpgrade()) pool.push({ kind: 'upgrade' }, { kind: 'upgrade' }); // likelier: you'll want it
    if (this.gun.id !== 'pistol') pool.push({ kind: 'ammo' });
    const items = [];
    while (items.length < O.count && pool.length) {
      const it = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      if (items.some((x) => x.kind === it.kind && x.key === it.key)) continue;
      const full = it.kind === 'power' ? CONFIG.powerups[it.key].cost : it.kind === 'upgrade' ? this.nextUpgrade().cost : O.ammoCost;
      items.push({ ...it, cost: Math.max(1, Math.round(full * O.discount)), full, sold: false });
    }
    this.offer = { items, t: O.time, wave: this.wavesCleared };
    this.emit({ type: 'offer', items });
  }

  buyOffer(i) {
    const o = this.offer, it = o?.items[i], j = this.juno;
    if (!it || it.sold) return false;
    if (j.coins < it.cost) { this.emit({ type: 'powerFail', need: it.cost - j.coins }); return false; }
    if (it.kind === 'upgrade') { if (!this.tryUpgrade(it.cost)) return false; }
    else if (it.kind === 'ammo') { j.coins -= it.cost; this.gun.reserve += CONFIG.guns[this.gun.id].ammo; this.emit({ type: 'powerBuy', power: 'ammo', x: j.x, z: j.z }); }
    else {
      const P = CONFIG.powerups[it.key];
      if (P.heal && j.hp >= j.maxHp) { this.emit({ type: 'powerFail', full: true }); return false; }
      j.coins -= it.cost;
      if (P.heal) j.hp = Math.min(j.maxHp, j.hp + P.heal); else this.powers[it.key] += P.time;
      this.emit({ type: 'powerBuy', power: it.key, x: j.x, z: j.z });
    }
    it.sold = true;
    return true;
  }

  closeOffer() {
    if (!this.offer) return;
    this.offer = null;
    this.emit({ type: 'offerClosed' });
  }

  // ---- power-up station ------------------------------------------------------------
  powerPadUnder(f) {
    for (const p of POWER_PADS) if (Math.hypot(f.x - p.x, f.z - p.z) < CONFIG.weapons.padRadius) return p;
    return null;
  }

  power(k) { return this.powers[k] > 0 ? CONFIG.powerups[k].mul : 1; }

  tryBuyPower(pad) {
    const j = this.juno, P = CONFIG.powerups[pad.power];
    if (j.coins < P.cost) { this.emit({ type: 'powerFail', power: pad.power, need: P.cost - j.coins }); return; }
    if (pad.power === 'health' && j.hp >= j.maxHp) { this.emit({ type: 'powerFail', power: pad.power, full: true }); return; }
    j.coins -= P.cost;
    if (P.heal) j.hp = Math.min(j.maxHp, j.hp + P.heal);
    else this.powers[pad.power] += P.time;
    this.emit({ type: 'powerBuy', power: pad.power, x: pad.x, z: pad.z });
  }

  // ---- two gun slots (player asked: "allow player to hold two guns") ---------------------------
  // `this.gun` is the one in hand; the other waits in the second slot. A run starts with the pistol and
  // an empty slot. X (or the mouse wheel, 1 / 2, SWAP on touch) changes guns.
  get gun() { return this.slots[this.active]; }
  set gun(g) { this.slots[this.active] = g; }
  get otherGun() { return this.slots[1 - this.active]; }

  // a new gun: into the empty slot if there is one, else it replaces the gun in hand; it ends up in hand
  giveGun(id) {
    if (!this.gg && !this.otherGun) this.active = 1 - this.active;
    this.gun = this.makeGun(id);
    return this.gun;
  }

  swapGun(slot) {
    const j = this.juno, to = slot ?? 1 - this.active;
    if (to === this.active || !this.slots[to] || this.gg || this.phase !== 'playing' || !['idle', 'run', 'win'].includes(j.state)) return false;
    this.gun.reloading = 0;           // a reload in progress is abandoned
    this.active = to;
    this.gun.cooldown = Math.max(this.gun.cooldown, CONFIG.fps.swapTime); // a moment to bring it up
    j.aiming = false;
    this.emit({ type: 'swap', gun: this.gun.id });
    return true;
  }

  makeGun(id) {
    const g = this.defFor(id);
    return { id, mag: g.mag, reserve: id === 'pistol' || this.gg ? Infinity : g.ammo, cooldown: 0, reloading: 0 };
  }

  get gunDef() { return this.defFor(this.gun.id); }

  step(dt, input) {
    super.step(dt, input);
    this.updatePickups(dt);
    if (this.profile?.perk('regen') && this.phase === 'playing' && this.juno.hp > 0) this.juno.hp = Math.min(this.juno.maxHp, this.juno.hp + dt); // level 23 perk
    this.updateBurns(dt);
    this.updateScreamers(dt);
    this.updateBots(dt);
    this.updateCrate(dt);
    this.updateReaper(dt);
    for (const k in this.powers) if (this.powers[k] > 0) this.powers[k] = Math.max(0, this.powers[k] - dt);
    for (const f of this.fighters) if (f.staggerCd > 0) f.staggerCd -= dt;
    this.updateProjectiles(dt);
  }

  // ---- Juno: look, move, shoot, reload, buy ----------------------------------------
  // input: { forward, strafe (-1..1), yaw, pitch, fireHeld, firePresses, buyPresses, reloadPresses }
  updateJuno(dt, input) {
    const j = this.juno, F = CONFIG.fps;
    j.vx = j.vz = 0;
    if (j.state !== 'defeated') {
      j.yaw = wrap(input.yaw);
      j.pitch = Math.max(-1.3, Math.min(1.3, input.pitch));
    }
    const buy = input.buyPresses, reload = input.reloadPresses, fire = input.fireHeld || input.firePresses > 0;
    input.buyPresses = input.reloadPresses = input.firePresses = 0;
    const swapNow = input.swapPresses, slotNow = this.offer ? null : input.slot; input.swapPresses = 0; input.slot = null; // 1 / 2 pick deals while the deals are up
    this.tickGun(dt);
    const m = Math.hypot(input.forward, input.strafe);
    const boost = this.mobility(dt, input, m > 0.08); // also keeps a jump falling while she is hurt
    if (j.frozen || this.phase !== 'playing') return;
    if (!['idle', 'run', 'win'].includes(j.state)) { j.dashT = 0; return; } // hurt or knocked down: no control

    if (buy > 0) {
      const pad = this.padUnder(j), pow = this.powerPadUnder(j);
      if (pad) this.tryBuy(pad); else if (pow) this.tryBuyPower(pow); else if (this.onUpgradePad(j)) this.tryUpgrade();
      else if (this.onPad(j, MYSTERY_PAD)) this.tryMystery(); else if (this.onPad(j, PERK_PAD)) this.emit({ type: 'perkMenu' });
    }
    j.aiming = !!input.aim && !!this.gunDef.scope && !(this.gun.reloading > 0);
    if (swapNow > 0) this.swapGun(); else if (slotNow === 0 || slotNow === 1) this.swapGun(slotNow);
    if (reload > 0) this.startReload();
    if (fire) this.tryFire();

    if (j.dashT > 0) { // a dash carries her, whatever the stick says
      const k = CONFIG.move.dashSpeed * (0.5 + 0.5 * j.dashT / CONFIG.move.dashTime);
      j.dashT -= dt; j.vx = j.dashX * k; j.vz = j.dashZ * k;
      if (j.state === 'idle') this.setState(j, 'run');
    } else if (m > 0.08) {
      const fx = Math.sin(j.yaw), fz = Math.cos(j.yaw), rx = -Math.cos(j.yaw), rz = Math.sin(j.yaw);
      const s = (CONFIG.juno.speed * F.moveMul * this.gunDef.moveMul * this.power('speed') * boost) / Math.max(1, m);
      j.vx = (fx * input.forward + rx * input.strafe) * s;
      j.vz = (fz * input.forward + rz * input.strafe) * s;
      if (j.state === 'idle') this.setState(j, 'run');
    } else if (j.state === 'run') {
      this.setState(j, 'idle');
    }
  }

  tickGun(dt) {
    const gun = this.gun, def = this.gunDef;
    gun.cooldown -= dt;
    if (gun.reloading > 0) {
      gun.reloading -= dt;
      if (gun.reloading <= 0) {
        const take = Math.min(def.mag - gun.mag, gun.reserve);
        gun.mag += take; gun.reserve -= take;
        this.emit({ type: 'reloaded', gun: gun.id });
      }
      return;
    }
    if (gun.mag === 0) {
      if (gun.reserve > 0) this.startReload();
      else if (gun.id !== 'pistol') { // out of ammo: it is dropped; the other gun comes up, or the pistol if there is none
        this.emit({ type: 'gunEmpty', gun: gun.id });
        if (this.otherGun) { this.slots[this.active] = null; this.active = 1 - this.active; } else this.gun = this.makeGun('pistol');
      }
    }
  }

  startReload() {
    const gun = this.gun, def = this.gunDef;
    if (gun.reloading > 0 || gun.mag >= def.mag || gun.reserve <= 0) return;
    gun.reloading = def.reload;
    this.emit({ type: 'reload', gun: gun.id, time: def.reload });
  }

  // the pad in front of the rack opens the GUN STORE menu
  tryBuy() { this.emit({ type: 'gunMenu' }); }

  // buy a gun from the store menu
  buyGun(id) {
    const j = this.juno, w = CONFIG.weapons[id];
    if (!w || !CONFIG.guns[id]) return false;
    if (this.gg) { this.emit({ type: 'buyFail', weapon: id, locked: 'GUN GAME' }); return false; }
    if (!this.unlocked(id)) { this.emit({ type: 'buyFail', weapon: id, locked: w.unlockWave }); return false; }
    if (j.coins < w.cost) { this.emit({ type: 'buyFail', weapon: id, need: w.cost - j.coins }); return false; }
    if (this.gun.id === id || this.otherGun?.id === id) { // already carried: a refill instead of a second copy
      const held = this.gun.id === id ? this.gun : this.otherGun, d = this.defFor(id);
      j.coins -= w.cost; held.mag = d.mag; held.reserve = d.ammo; held.reloading = 0;
      this.emit({ type: 'buy', weapon: id, refill: true });
      return true;
    }
    j.coins -= w.cost;
    this.giveGun(id);
    this.emit({ type: 'buy', weapon: id });
    return true;
  }

  eye() {
    const j = this.juno;
    return { x: j.x, y: CONFIG.fps.eyeHeight + (j.y || 0), z: j.z };
  }

  // mid-dash nothing can hurt Juno; high enough in a jump, swipes and slams miss her
  canBeHit(t) {
    if (t === this.juno && (t.dashSafeT > 0 || (this.meleeCheck && t.y > CONFIG.move.airDodge))) return false;
    return super.canBeHit(t);
  }

  // ---- movement: sprint, jump, dash -----------------------------------------------------------
  // returns the speed multiplier for this step; a dash takes over the velocity itself
  mobility(dt, input, moving) {
    const j = this.juno, M = CONFIG.move, free = ['idle', 'run', 'win'].includes(j.state) && this.phase === 'playing' && !j.frozen;
    // jump
    if (input.jumpPresses > 0 && free && j.y <= 0) { j.vy = M.jumpSpeed; j.y = 0.001; j.jumps++; this.emit({ type: 'jump' }); }
    input.jumpPresses = 0;
    if (j.y > 0) { j.vy -= M.gravity * (this.twistDef?.gravity || 1) * dt; j.y += j.vy * dt; if (j.y <= 0) { j.y = 0; j.vy = 0; this.emit({ type: 'land' }); } }
    // dash charges come back one at a time
    if (j.dashes < this.maxDashes) { j.dashCd -= dt; if (j.dashCd <= 0) { j.dashes++; j.dashCd = this.dashRecharge; } }
    j.dashSafeT = Math.max(0, (j.dashSafeT || 0) - dt);
    if (input.dashPresses > 0 && free && j.dashes > 0 && j.dashT <= 0) {
      // the way you are moving, or straight back from where you look when standing still
      const fx = Math.sin(j.yaw), fz = Math.cos(j.yaw), rx = -Math.cos(j.yaw), rz = Math.sin(j.yaw);
      let dx = fx * input.forward + rx * input.strafe, dz = fz * input.forward + rz * input.strafe;
      const d = Math.hypot(dx, dz);
      if (d > 0.08) { dx /= d; dz /= d; } else { dx = -fx; dz = -fz; }
      if (j.dashes === this.maxDashes) j.dashCd = this.dashRecharge;
      j.dashes--; j.dashT = M.dashTime; j.dashX = dx; j.dashZ = dz; j.dashSafeT = M.dashSafe; j.dashCount++;
      this.emit({ type: 'dash', x: j.x, z: j.z });
    }
    input.dashPresses = 0;
    // sprint: forward-ish only, not while scoped, drains stamina
    const want = !!input.sprint && moving && input.forward > 0.2 && !j.aiming && free;
    if (want && j.stamina > 0 && (j.sprinting || j.stamina > 0.15)) {
      j.sprinting = true; j.stamina = Math.max(0, j.stamina - dt / M.stamina); j.sprintRest = M.staminaDelay;
    } else {
      j.sprinting = false; j.sprintRest -= dt;
      if (j.sprintRest <= 0) j.stamina = Math.min(1, j.stamina + (dt * M.staminaRegen) / M.stamina);
    }
    return j.sprinting ? M.sprintMul : 1;
  }

  tryFire() {
    const gun = this.gun, def = this.gunDef, j = this.juno;
    if (gun.cooldown > 0 || gun.reloading > 0 || gun.mag <= 0) return;
    gun.mag--;
    gun.cooldown = 1 / (def.rate * this.power('rapid'));
    const o = this.eye(), scoped = j.aiming, spread = scoped ? 0 : def.spread, dmgMul = this.power('damage') * (scoped ? 1.25 : 1);
    const perTarget = new Map(); // target -> { damage, pellets, head, point }
    const ends = [];
    let blastAt = null;
    for (let p = 0; p < def.pellets; p++) {
      const yaw = j.yaw + rand(-1, 1) * spread, pitch = j.pitch + rand(-1, 1) * spread;
      const d = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
      const hits = this.raycast(o, d, def.range, def.pierce || 1);
      const last = hits.length ? hits[hits.length - 1] : null;
      const endT = last ? last.t : def.range;
      ends.push({ x: o.x + d.x * endT, y: o.y + d.y * endT, z: o.z + d.z * endT });
      if (def.blast) { blastAt = ends[0]; break; }
      for (const h of hits) {
        if (!h.target) continue;
        const rec = perTarget.get(h.target) || { damage: 0, pellets: 0, head: false, point: h.point };
        rec.damage += def.damage * dmgMul * (h.head ? def.headMul * (this.twistDef?.head || 1) : (this.twistDef?.body || 1));
        rec.pellets++;
        rec.head ||= h.head;
        perTarget.set(h.target, rec);
      }
    }
    this.emit({ type: 'shot', gun: gun.id, from: o, ends });
    if (blastAt) this.explode(blastAt, def);
    for (const [t, rec] of perTarget) {
      this.applyShot(t, rec.damage, rec.head, def, rec.pellets, rec.point);
    }
    if (def.burn) for (const t of perTarget.keys()) if (t.state !== 'defeated') { t.burnT = def.burn.time; t.burnDps = def.burn.dps * this.power('damage'); }
    if (def.chill) for (const t of perTarget.keys()) if (t.state !== 'defeated') { t.chillT = def.chill.time; t.chillMul = def.chill.slow; }
    if (def.chain && perTarget.size) this.chainFrom([...perTarget.keys()][0], def, dmgMul);
    const landed = blastAt ? this.lastBlastHits > 0 : perTarget.size > 0;
    if (landed) {
      this.streak++;
      if (this.streak % CONFIG.fps.comboEvery === 0) {
        const t = [...perTarget.keys()][0] || this.juno;
        this.slowmo = CONFIG.combo.slowmo;
        this.dropCoins(t.x, t.z, CONFIG.coins.comboBonus);
        this.emit({ type: 'combo', x: t.x, z: t.z, streak: this.streak });
      }
    } else {
      this.streak = 0;
    }
  }

  // Hits along a ray, nearest first. Stops at the floor, props, or after `pierce` fighters.
  raycast(o, d, range, pierce) {
    let wall = range;
    if (d.y < -1e-4) wall = Math.min(wall, -o.y / d.y);
    for (const s of this.solids) {
      const h = SOLID_HEIGHT[s.id] ?? 1;
      const t = s.type === 'circle' ? rayCylinder(o, d, s.x, s.z, s.r, h) : rayBox(o, d, s.x - s.hx, s.x + s.hx, 0, h, s.z - s.hz, s.z + s.hz);
      if (t !== null && t < wall) wall = t;
    }
    const F = CONFIG.fps, hits = [];
    for (const e of this.fighters) {
      if (e.team !== 'enemy' || e.state === 'defeated' || e.removed) continue;
      const tall = e.state === 'knocked_down' ? 0.45 : CONFIG.enemies[e.kind].height;
      const t = rayCylinder(o, d, e.x, e.z, e.radius + F.hitRadiusAdd, tall);
      if (t === null || t > wall) continue;
      const y = o.y + d.y * t;
      hits.push({ t, target: e, head: e.state !== 'knocked_down' && y >= tall * (1 - F.headshotTop), point: { x: o.x + d.x * t, y, z: o.z + d.z * t } });
    }
    hits.sort((a, b) => a.t - b.t);
    const out = hits.slice(0, pierce);
    if (out.length < pierce || !out.length) out.push({ t: wall, target: null, point: { x: o.x + d.x * wall, y: o.y + d.y * wall, z: o.z + d.z * wall } });
    return out;
  }

  explode(p, def) {
    this.lastBlastHits = 0;
    for (const e of this.fighters) {
      if (e.team !== 'enemy' || e.state === 'defeated') continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d > def.blast + e.radius) continue;
      const fall = 1 - Math.min(1, d / (def.blast + e.radius)) * 0.6;
      this.applyShot(e, def.damage * this.power('damage') * fall, false, { ...def, knockdownPellets: 1 }, 1, { x: e.x, y: 1, z: e.z }, p);
      this.lastBlastHits++;
    }
    this.emit({ type: 'boom', x: p.x, y: p.y, z: p.z, radius: def.blast });
  }

  applyShot(t, damage, head, def, pellets, point, from = this.juno) {
    if (t.charge?.phase === 'stun') damage *= CONFIG.charge.stunDamage; // Grudge, dazed after running into something
    damage = Math.round(damage);
    t.hp = Math.max(0, t.hp - damage);
    const dx = t.x - from.x, dz = t.z - from.z, d = Math.hypot(dx, dz) || 1;
    const k = def.push * CONFIG.combat.pushDecay * Math.min(1, pellets / 2 + 0.5);
    t.kx += (dx / d) * k; t.kz += (dz / d) * k;
    const knock = def.knockdownPellets && pellets >= def.knockdownPellets && CONFIG.enemies[t.kind].downTime > 0;
    if (t.hp <= 0) {
      if (t.token) this.releaseToken(t, 1);
      this.setState(t, 'defeated');
      this.dropCoins(t.x, t.z, CONFIG.coins.drop[t.kind] || 0);
      this.maybeDrop(t);
      this.rushKill(t, head);
      if (t.kind === 'boomer') this.detonate(t, true);
    } else if (knock && t.state !== 'knocked_down') {
      if (t.token) this.releaseToken(t, rand(0.8, 1.5));
      this.setState(t, 'knocked_down');
    } else if (!(t.staggerCd > 0) && t.state !== 'knocked_down') {
      if (t.token) this.releaseToken(t, rand(0.8, 1.5));
      this.setState(t, 'hurt');
      t.staggerCd = CONFIG.fps.staggerEvery;
    }
    t.hurtBy = head ? 'junoKick' : null; // the placeholder snaps its head back on a headshot
    this.emit({
      type: 'hit', attack: this.gun.id, weapon: this.gun.id, attacker: this.juno.uid, target: t.uid, targetTeam: 'enemy',
      damage, defeated: t.hp <= 0, state: t.state, head, x: point.x, y: point.y, z: point.z,
    });
  }

  // ---- thrown wrenches ----------------------------------------------------------------
  startAttack(f, key) {
    f.thrown = false;
    super.startAttack(f, key);
  }

  checkHits(att, a) {
    if (att.kind === 'boomer') { this.detonate(att, false); return; } // its attack is blowing itself up
    if (!a.ranged) { this.meleeCheck = true; super.checkHits(att, a); this.meleeCheck = false; return; }
    if (att.thrown) return;
    att.thrown = true;
    const F = CONFIG.fps, j = this.juno;
    const from = { x: att.x + Math.sin(att.yaw) * 0.4, y: 1.6, z: att.z + Math.cos(att.yaw) * 0.4 };
    const dist = Math.hypot(j.x - from.x, j.z - from.z);
    const T = Math.max(0.25, dist / F.throwSpeed);
    const tx = j.x + j.vx * T * 0.5, tz = j.z + j.vz * T * 0.5, ty = 1.1; // lead the target a little
    this.projectiles.push({
      id: this.projUid++, x: from.x, y: from.y, z: from.z, px: from.x, py: from.y, pz: from.z,
      vx: (tx - from.x) / T, vz: (tz - from.z) / T, vy: (ty - from.y) / T + 0.5 * F.throwGravity * T,
      damage: a.damage * (att.dmgMul || 1), push: a.push, life: 3, owner: att.uid,
    });
    this.emit({ type: 'throw', x: from.x, z: from.z });
  }

  updateProjectiles(dt) {
    const F = CONFIG.fps, j = this.juno, A = CONFIG.arena;
    for (const p of this.projectiles) {
      p.px = p.x; p.py = p.y; p.pz = p.z;
      if (!p.bolt) p.vy -= F.throwGravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.life -= dt;
      const near = Math.hypot(p.x - j.x, p.z - j.z) < j.radius + 0.25 && p.y > 0 && p.y < 1.8;
      if (near && this.canBeHit(j)) {
        p.dead = true;
        this.hurtJuno(Math.round(p.damage), p);
        continue;
      }
      const inProp = this.solids.some((s) => (s.type === 'circle'
        ? Math.hypot(p.x - s.x, p.z - s.z) < s.r
        : Math.abs(p.x - s.x) < s.hx && Math.abs(p.z - s.z) < s.hz) && p.y < (SOLID_HEIGHT[s.id] ?? 1));
      if (p.y <= 0 || inProp || p.life <= 0 || Math.abs(p.x) > A.width / 2 + 2 || Math.abs(p.z) > A.depth / 2 + 2) {
        p.dead = true;
        this.emit({ type: 'thud', x: p.x, y: Math.max(0.05, p.y), z: p.z });
      }
    }
    if (this.projectiles.some((p) => p.dead)) this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  hurtJuno(damage, p) {
    const j = this.juno;
    j.hp = Math.max(0, j.hp - damage);
    j.invuln = CONFIG.combat.invuln;
    const d = Math.hypot(p.vx, p.vz) || 1;
    j.kx = (p.vx / d) * p.push * CONFIG.combat.pushDecay;
    j.kz = (p.vz / d) * p.push * CONFIG.combat.pushDecay;
    if (j.hp <= 0 && this.tryRevive(j)) { this.setState(j, 'knocked_down'); return; }
    if (j.hp <= 0) { this.setState(j, 'defeated'); this.phase = 'lost'; this.emit({ type: 'lost' }); }
    else if (!p.bolt) this.setState(j, 'hurt'); // a bolt stings but does not take the controls away
    this.emit({ type: 'hit', attack: 'eliteThrow', attacker: p.owner, target: j.uid, targetTeam: 'player', damage, defeated: j.hp <= 0, state: j.state, x: j.x, z: j.z });
  }
}

// ---- ray maths ------------------------------------------------------------------------
// Ray against an upright cylinder standing on the floor: distance along the ray, or null.
function rayCylinder(o, d, cx, cz, r, h) {
  const ox = o.x - cx, oz = o.z - cz;
  const a = d.x * d.x + d.z * d.z;
  let best = null;
  if (a > 1e-8) {
    const b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      for (const t of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
        if (t < 0) continue;
        const y = o.y + d.y * t;
        if (y >= 0 && y <= h) { best = t; break; }
      }
    }
  }
  if (Math.abs(d.y) > 1e-6) { // the flat top
    const t = (h - o.y) / d.y;
    if (t > 0 && (best === null || t < best)) {
      const x = ox + d.x * t, z = oz + d.z * t;
      if (x * x + z * z <= r * r) best = t;
    }
  }
  return best;
}

function rayBox(o, d, x0, x1, y0, y1, z0, z1) {
  let t0 = 0, t1 = Infinity;
  for (const [oo, dd, lo, hi] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) return null; continue; }
    let a = (lo - oo) / dd, b = (hi - oo) / dd;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return t0;
}
