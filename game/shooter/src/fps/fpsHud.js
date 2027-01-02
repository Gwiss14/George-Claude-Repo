// Shooter HUD on top of the shared one: crosshair with hit marker, ammo, damage flash, buy button.

import { CONFIG } from '../config.js';
import { Hud } from '../ui/hud.js';

import { GUN_NAMES as NAMES } from './progress.js';
import { MYSTERY_PAD, PERK_PAD } from './setup.js';

export class FpsHud extends Hud {
  constructor(game, onRestart, view, input, profile) {
    super(game, onRestart, view);
    this.input = input;
    this.profile = profile;
    this.runXp = 0;
    if (profile) profile.on((ev) => {
      if (ev.type === 'xp') { this.runXp += ev.amount; if (ev.reason === 'wave') { const j = game.juno; this.popAt(j.x, 2.2, j.z, `+${ev.amount} XP`, 'coin', 0); } }
      if (ev.type === 'levelup') setTimeout(() => this.show(`LEVEL ${ev.level}!${ev.unlocks.length ? ` Unlocked: ${ev.unlocks.join(', ')}` : ''}`), 300);
    });
    game.on((ev) => { if (ev.type === 'reset') this.runXp = 0; });
    document.getElementById('offer-go').addEventListener('click', () => game.closeOffer());
    // the perk menu (opened with E at the PERKS machine); the run waits while it is open
    this.perkOpen = false;
    const perksEl = document.getElementById('perks');
    this.drawPerks = () => {
      const list = document.getElementById('perks-list'); list.innerHTML = '';
      Object.entries(CONFIG.perks).forEach(([id, P], i) => {
        const b = document.createElement('button'), owned = !!game.perks[id];
        b.dataset.perk = id; b.className = owned ? 'owned' : ''; b.style.setProperty('--c', `#${P.color.toString(16).padStart(6, '0')}`);
        b.innerHTML = `<b>${i + 1}. ${P.name}</b><span>${P.text}</span><em>${owned ? 'OWNED' : `${P.cost} coins`}</em>`;
        b.disabled = owned || game.juno.coins < P.cost;
        b.addEventListener('click', () => { if (game.buyPerk(id)) this.drawPerks(); });
        list.appendChild(b);
      });
    };
    this.showPerks = (on) => { this.perkOpen = on; perksEl.hidden = !on; if (on) { this.drawPerks(); try { document.exitPointerLock?.(); } catch { /* fine */ } } };
    document.getElementById('perks-close').addEventListener('click', () => { this.showPerks(false); input.lock?.(); });
    window.addEventListener('keydown', (e) => {
      if (!this.perkOpen) return;
      if (e.code === 'Escape' || e.code === 'KeyE') { if (!e.repeat) setTimeout(() => this.showPerks(false), 0); }
      const n = Number(e.code.replace('Digit', '')); const id = Object.keys(CONFIG.perks)[n - 1];
      if (id && game.buyPerk(id)) this.drawPerks();
    });
    // the gun store menu (opened with E at the rack); the run waits while it is open
    this.gunOpen = false;
    const gunsEl = document.getElementById('guns');
    this.drawGuns = () => {
      const list = document.getElementById('guns-list'); list.innerHTML = '';
      document.getElementById('guns-coins').textContent = game.juno.coins;
      CONFIG.store.order.forEach((id, i) => {
        const w = CONFIG.weapons[id], b = document.createElement('button');
        const held = game.gun.id === id || game.otherGun?.id === id, open = game.unlocked(id);
        b.dataset.gun = id; b.className = held ? 'held' : open ? '' : 'locked';
        b.innerHTML = `<b>${i < 9 ? `${i + 1}. ` : ''}${NAMES[id]}</b><span>${CONFIG.store.text[id]}</span><em>${!open ? (game.gg ? 'GUN GAME' : `wave ${w.unlockWave}`) : `${w.cost} coins${held ? '<br><small>REFILL</small>' : ''}`}</em>`;
        b.disabled = !open || game.juno.coins < w.cost;
        b.addEventListener('click', () => { if (game.buyGun(id)) this.drawGuns(); });
        list.appendChild(b);
      });
    };
    this.showGuns = (on) => { this.gunOpen = on; gunsEl.hidden = !on; if (on) { this.drawGuns(); try { document.exitPointerLock?.(); } catch { /* fine */ } } };
    document.getElementById('guns-close').addEventListener('click', () => { this.showGuns(false); input.lock?.(); });
    window.addEventListener('keydown', (e) => {
      if (!this.gunOpen) return;
      if (e.code === 'Escape' || e.code === 'KeyE') { if (!e.repeat) setTimeout(() => this.showGuns(false), 0); }
      const id = CONFIG.store.order[Number(e.code.replace('Digit', '')) - 1];
      if (id && game.buyGun(id)) this.drawGuns();
    });
    this.seen = {};
    window.addEventListener('keydown', (e) => { // 1 / 2 / 3 buy a deal, Enter starts the next wave
      if (!game.offer) return;
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') { if (game.buyOffer(Number(e.code.slice(-1)) - 1)) this.refreshOffer(); }
      if (e.code === 'Enter') game.closeOffer();
    });
    const $ = (id) => document.getElementById(id);
    this.cross = $('crosshair'); this.ammoName = $('ammo-name'); this.ammoCount = $('ammo-count');
    this.reloadBar = $('reload-fill'); this.vignette = $('vignette'); this.buyBtn = $('buy-btn');
    this.aimHint = $('aim-hint'); this.reloadBtn = $('reload-btn');
    this.markTimer = 0;
    game.on((ev) => {
      if (ev.type === 'hit' && ev.targetTeam === 'enemy') {
        this.markTimer = 0.12;
        this.cross.classList.toggle('head', !!ev.head);
        if (ev.head) this.popAt(ev.x, ev.y + 0.4, ev.z, 'HEADSHOT!', 'bad', -6);
        if (ev.defeated) this.popAt(ev.x, ev.y + 0.2, ev.z, ['POW!', 'BLAM!', 'KA-POW!', 'BONK!'][Math.floor(Math.random() * 4)], '', 6);
      }
      if (ev.type === 'hit' && ev.targetTeam === 'player') {
        this.vignette.classList.remove('show'); void this.vignette.offsetWidth; this.vignette.classList.add('show');
      }
      if (ev.type === 'combo') this.popAt(ev.x, 2.4, ev.z, `${ev.streak} IN A ROW!`, 'coin', 4);
      if (ev.type === 'powerBuy') this.show(ev.power === 'ammo' ? 'AMMO REFILLED!' : `${CONFIG.powerups[ev.power].name}!`);
      if (ev.type === 'powerFail' && ev.full) this.show('Health is already full');
      if (ev.type === 'powerFail' && ev.maxed) this.show('This gun is fully upgraded');
      if (ev.type === 'upgrade') this.show(`${NAMES[ev.gun]}: ${ev.name}!`);
      if (ev.type === 'pickup') this.popAt(ev.x, 1.6, ev.z, `${CONFIG.powerups[ev.power].name}!`, 'coin', 0);
      if (ev.type === 'offer') this.openOffer();
      if (ev.type === 'offerClosed') this.closeOfferPanel();
      if (ev.type === 'wave' && ev.boss && game.fighters.some((f) => f.kind === 'reaper')) this.show(`Wave ${ev.wave}: THE REAPER!`);
      if (ev.type === 'wave' && ev.boss && game.mode === 'bots') this.show(`Wave ${ev.wave}: THE OVERSEER!`);
      if (ev.type === 'enrage') this.show('THE REAPER IS ENRAGED!');
      if (ev.type === 'score') this.popAt(ev.x, 2.1, ev.z, `+${ev.points}${ev.mult > 1 ? ` x${ev.mult}` : ''}`, ev.mult >= 4 ? 'big' : 'coin', 0);
      if (ev.type === 'rushEnd') this.show("TIME'S UP!");
      if (ev.type === 'reset' && game.rush) setTimeout(() => this.show(game.gg ? 'GUN GAME: 5 KILLS PER GUN!' : 'RUSH: 3 MINUTES. GO!'), 50);
      if (ev.type === 'reset' && game.mode === 'boss') setTimeout(() => this.show('BOSS RUSH!'), 50);
      if (ev.type === 'gunUp') this.show(`GUN ${ev.n} OF ${CONFIG.gunGame.order.length}: ${NAMES[ev.gun]}!`);
      if (ev.type === 'buyFail' && ev.locked === 'GUN GAME') this.show('GUN GAME: guns are handed to you');
      if (ev.type === 'twist') {
        const el = document.getElementById('twist'), T = ev.twist && CONFIG.twists.list[ev.twist];
        el.hidden = !T;
        if (T) { el.innerHTML = `${T.name}<small>${game.mode === 'bots' ? T.text.replace('zombies', 'robots') : T.text}</small>`; setTimeout(() => { if (game.twist === ev.twist) this.show(`TWIST: ${T.name}!`); }, 1500); }
      }
      if (ev.type === 'reset') { document.getElementById('twist').hidden = true; this.warns = []; }
      if (ev.type === 'sideSpawn') (this.warns ||= []).push({ uid: ev.uid, t: CONFIG.sides.warn });
      if (ev.type === 'perkMenu') this.showPerks(true);
      if (ev.type === 'gunMenu') this.showGuns(true);
      if (ev.type === 'buy') setTimeout(() => this.show(ev.refill ? `${NAMES[ev.weapon]} refilled` : `${NAMES[ev.weapon]}!`), 0);
      if (ev.type === 'reset') { this.showPerks(false); this.showGuns(false); this.chipsHtml = null; }
      if (ev.type === 'perk') this.show(`${CONFIG.perks[ev.perk].name}!`);
      if (ev.type === 'revive') this.show('SECOND WIND!');
      if (ev.type === 'crate') this.show('SUPPLY CRATE! STAND BY IT');
      if (ev.type === 'crateOpen') this.show(ev.prize.kind === 'gun' ? `CRATE: ${NAMES[ev.prize.gun]}!` : ev.prize.kind === 'upgrade' ? `CRATE: ${ev.prize.name}!` : `CRATE: +${ev.prize.coins} coins, ammo and health`);
      if (ev.type === 'crateGone') this.show('The supply crate is gone');
      if (ev.type === 'mystery') this.show(ev.jackpot ? `JACKPOT! Fully upgraded ${NAMES[ev.gun]}!` : `Mystery box: ${NAMES[ev.gun]}!`);
      if (ev.type === 'chargeWarn') this.show('GRUDGE CHARGES: DASH ASIDE!');
      if (ev.type === 'chargeCrash') this.show('STUNNED! +50% damage');
      if (ev.type === 'swap') this.popAt(game.juno.x + Math.sin(game.juno.yaw) * 2, 1.2, game.juno.z + Math.cos(game.juno.yaw) * 2, NAMES[ev.gun], 'coin', 0);
      if (ev.type === 'gunEmpty') this.show(`${NAMES[ev.gun]} is empty`);
      if (ev.type === 'unlock') setTimeout(() => this.show(`New gun: ${NAMES[ev.weapon]}!`), 1700);
    });
  }

  // ---- deals between waves ------------------------------------------------------------
  openOffer() {
    const g = this.game, box = document.getElementById('offer-items');
    document.getElementById('offer-title').textContent = `WAVE ${g.offer.wave} CLEARED: DEALS`;
    box.innerHTML = '';
    g.offer.items.forEach((it, i) => {
      const b = document.createElement('button');
      const P = it.kind === 'power' ? CONFIG.powerups[it.key] : null, U = it.kind === 'upgrade' ? g.nextUpgrade() : null;
      const name = P ? P.name : U ? `${NAMES[g.gun.id]}: ${U.name}` : `${NAMES[g.gun.id]} AMMO`;
      const text = P ? P.text : U ? U.text : 'a full refill of spare rounds';
      if (P) b.style.setProperty('--c', `#${P.color.toString(16).padStart(6, '0')}`); else if (U) b.style.setProperty('--c', '#c79bff');
      b.innerHTML = `<b>${i + 1}. ${name}</b><span>${text}</span><b><s>${it.full}</s> ${it.cost} coins</b>`;
      b.addEventListener('click', () => { if (g.buyOffer(i)) this.refreshOffer(); });
      box.appendChild(b);
    });
    document.getElementById('offer').hidden = false;
    try { document.exitPointerLock?.(); } catch { /* fine */ } // free the mouse so the deals can be clicked
    this.refreshOffer();
  }

  refreshOffer() {
    const g = this.game;
    if (!g.offer) return;
    [...document.getElementById('offer-items').children].forEach((b, i) => {
      const it = g.offer.items[i];
      b.classList.toggle('sold', it.sold);
      b.disabled = it.sold || g.juno.coins < it.cost;
      if (it.sold) b.lastElementChild.textContent = 'BOUGHT';
    });
  }

  closeOfferPanel() { document.getElementById('offer').hidden = true; }

  update(dt) {
    super.update(dt);
    const g = this.game, gun = g.gun, def = g.gunDef;
    if (this.profile) {
      const P = this.profile;
      document.getElementById('xp-level').textContent = `LV ${P.level}`;
      document.getElementById('xp-fill').style.width = P.level >= 30 ? '100%' : `${Math.min(100, (P.xp / P.need) * 100)}%`;
      if (this.end.classList.contains('show') && !this.endSub.dataset.xp) { this.endSub.dataset.xp = '1'; this.endSub.textContent += `  ·  +${this.runXp} XP (level ${P.level})`; }
      if (!this.end.classList.contains('show')) delete this.endSub.dataset.xp;
    }
    // RUSH: clock, score and multiplier where the wave number goes; its own end screen
    if (g.rush) {
      const r = g.rush, t = g.gg ? Math.floor(r.elapsed) : Math.ceil(r.t), clock = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
      const html = g.gg ? `GUN GAME ${clock} · gun ${g.gg.i + 1}/${CONFIG.gunGame.order.length} · ${g.gg.kills}/${CONFIG.gunGame.killsPerGun}`
        : `<span class="${t <= 15 ? 'low' : ''}">RUSH ${clock}</span> · ${r.score}${r.mult > 1 ? `<span class="mult">x${r.mult}</span>` : ''}`;
      this.wave.innerHTML = html; // every frame: the shared HUD has just written the wave number here
      if (this.end.classList.contains('show') && r.banked && !this.endSub.dataset.rush) {
        this.endSub.dataset.rush = '1';
        this.endTitle.textContent = g.phase === 'won' ? (g.gg ? 'Gun master!' : "Time's up!") : 'Knocked out';
        const tm = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
        if (g.gg) this.endSub.textContent = g.phase === 'won' ? `All ${CONFIG.gunGame.order.length} guns in ${tm(g.gg.time)}${r.newBest ? ' · NEW BEST!' : r.best ? ` · best ${tm(r.best)}` : ''} · +${this.runXp} XP (level ${this.profile.level})` : `You reached gun ${g.gg.i + 1} of ${CONFIG.gunGame.order.length}${r.best ? ` · best time ${tm(r.best)}` : ''} · +${this.runXp} XP (level ${this.profile.level})`;
        else this.endSub.textContent = `Score ${r.score}${r.newBest ? ' · NEW BEST!' : ` · best ${r.best}`} · ${r.kills} kills · best streak x${r.bestMult} · +${this.runXp} XP (level ${this.profile.level})`;
        this.endSub.dataset.xp = '1';
      }
      if (!this.end.classList.contains('show')) delete this.endSub.dataset.rush;
    }
    // arrows around the middle of the screen, pointing at each zombie that is climbing in from a side
    const box = document.getElementById('warns'), jw = g.juno;
    this.warns = (this.warns || []).filter((w) => (w.t -= dt) > 0 && g.fighters.some((f) => f.uid === w.uid && f.state !== 'defeated'));
    while (box.children.length > this.warns.length) box.lastChild.remove();
    while (box.children.length < this.warns.length) box.appendChild(document.createElement('i'));
    this.warns.forEach((w, i) => {
      const f = g.fighters.find((x) => x.uid === w.uid), dx = f.x - jw.x, dz = f.z - jw.z;
      const fwd = dx * Math.sin(jw.yaw) + dz * Math.cos(jw.yaw), right = dx * -Math.cos(jw.yaw) + dz * Math.sin(jw.yaw);
      const a = Math.atan2(right, fwd), r = Math.min(window.innerWidth, window.innerHeight) * 0.36;
      box.children[i].style.transform = `translate(-50%, -50%) translate(${Math.sin(a) * r}px, ${-Math.cos(a) * r}px) rotate(${a}rad)`;
    });
    // DASH shows its charges, SCOPE shows it is on, RELOAD pulses on an empty magazine (touch only)
    if (document.body.classList.contains('touch')) {
      const j = g.juno, db = this.dashBtn ||= document.getElementById('dash-btn');
      const full = j.dashes >= g.maxDashes, charge = full ? 1 : 1 - Math.max(0, j.dashCd) / g.dashRecharge;
      const dk = `${j.dashes}|${charge.toFixed(2)}`;
      if (dk !== this.dashKey) {
        this.dashKey = dk;
        db.style.setProperty('--charge', charge.toFixed(3)); db.classList.toggle('empty', j.dashes <= 0);
        const label = g.maxDashes > 1 ? `DASH ${j.dashes}` : 'DASH';
        if (db.textContent !== label) db.textContent = label;
      }
      (this.scopeBtn ||= document.getElementById('scope-btn')).classList.toggle('on', document.body.classList.contains('scoped'));
      this.reloadBtn.classList.toggle('urgent', gun.mag === 0 && !(gun.reloading > 0));
    }
    // the FIRE button doubles as an ammo gauge on a phone: a ring for the magazine, blue while reloading
    if (document.body.classList.contains('touch')) {
      const fb = this.fireBtn ||= document.getElementById('attack-btn'), rl = gun.reloading > 0;
      const frac = rl ? 1 - gun.reloading / def.reload : gun.mag / def.mag, label = rl ? 'RELOAD' : 'FIRE';
      const key = `${label}|${frac.toFixed(2)}|${gun.mag <= Math.ceil(def.mag * 0.25)}`;
      if (key !== this.fireKey) {
        this.fireKey = key;
        fb.style.setProperty('--ammo', frac.toFixed(3));
        fb.classList.toggle('reloading', rl); fb.classList.toggle('low', !rl && gun.mag <= Math.ceil(def.mag * 0.25));
        if (fb.textContent !== label) fb.textContent = label;
      }
    }
    // the gun in the other slot
    const og = g.otherGun, oHtml = og && !g.gg ? `<b>X</b>${NAMES[og.id]} ${og.mag} / ${og.reserve === Infinity ? '∞' : og.reserve}` : '';
    if (oHtml !== this.otherHtml) { document.getElementById('ammo-other').innerHTML = oHtml; this.otherHtml = oHtml; }
    document.getElementById('swap-btn').classList.toggle('show', !!og && !g.gg);
    // stamina and dash charges
    const jn = g.juno, sf = document.getElementById('stamina-fill');
    sf.style.width = `${Math.round(jn.stamina * 100)}%`; sf.classList.toggle('low', jn.stamina < 0.2);
    const pips = Array.from({ length: g.maxDashes }, (_, i) => `<i class="${i < jn.dashes ? '' : 'used'}"></i>`).join('');
    if (pips !== this.pipsHtml) { document.getElementById('dash-pips').innerHTML = pips; this.pipsHtml = pips; }
    if (g.offer) { document.getElementById('offer-time').textContent = `next wave in ${Math.ceil(g.offer.t)} s`; this.refreshOffer(); }
    document.body.classList.toggle('scoped', !!g.juno.aiming);
    document.getElementById('scope-btn').classList.toggle('show', !!def.scope && document.body.classList.contains('touch'));
    const lv = g.gunUps[gun.id] || 0;
    this.ammoName.textContent = NAMES[gun.id] + (lv ? ' ' + '+'.repeat(lv) : '') + (def.scope ? ' · SCOPE' : '');
    this.ammoCount.textContent = gun.reserve === Infinity ? `${gun.mag} / ∞` : `${gun.mag} / ${gun.reserve}`;
    this.ammoCount.classList.toggle('low', gun.mag <= Math.ceil(def.mag * 0.25));
    this.reloadBar.style.width = gun.reloading > 0 ? `${(1 - gun.reloading / def.reload) * 100}%` : '0%';
    this.markTimer -= dt;
    this.cross.classList.toggle('hit', this.markTimer > 0);

    // the buy prompt speaks shooter: E or BUY, and gun names
    const pad = g.phase === 'playing' ? g.padUnder(g.juno) : null;
    const touch = document.body.classList.contains('touch');
    if (pad) { this.padPrompt.textContent = `${touch ? 'BUY' : 'E'} to open the GUN STORE`; this.padPrompt.classList.remove('poor'); }
    // power-up station pads
    const pow = g.phase === 'playing' && !pad ? g.powerPadUnder(g.juno) : null;
    if (pow) {
      const P = CONFIG.powerups[pow.power], rich = g.juno.coins >= P.cost;
      this.padPrompt.textContent = rich ? `${touch ? 'BUY' : 'E'} for ${P.name} · ${P.cost} coins (${P.text})` : `${P.name} costs ${P.cost} coins`;
      this.padPrompt.classList.toggle('poor', !rich);
      this.padPrompt.classList.add('show');
    }
    // the mystery box and the perk machine
    const special = g.phase === 'playing' && !pad && !pow ? (g.onPad(g.juno, MYSTERY_PAD) ? 'mystery' : g.onPad(g.juno, PERK_PAD) ? 'perk' : null) : null;
    if (special) {
      const rich = special === 'mystery' ? g.juno.coins >= CONFIG.mystery.cost : true;
      this.padPrompt.textContent = special === 'mystery' ? (rich ? `${touch ? 'BUY' : 'E'} for a random gun · ${CONFIG.mystery.cost} coins` : `The mystery box costs ${CONFIG.mystery.cost} coins`) : `${touch ? 'BUY' : 'E'} to open the PERKS machine`;
      this.padPrompt.classList.toggle('poor', !rich);
      this.padPrompt.classList.add('show');
    }
    // the first Screamer of a run gets a warning
    if (!this.seen.screamer && g.fighters.some((f) => f.kind === 'screamer')) { this.seen.screamer = true; this.show('SCREAMER! SHOOT IT FIRST'); }
    if (g.time < 0.5) this.seen = {};
    // supply crate progress and perk chips
    const cb = document.getElementById('crate-bar');
    cb.hidden = !(g.crate && g.crate.progress > 0);
    if (g.crate) document.getElementById('crate-fill').style.width = `${Math.round(g.crate.progress * 100)}%`;
    const chips = Object.keys(g.perks).filter((k) => CONFIG.perks[k]).map((k) => `<span class="${k === 'revive' && g.perks.reviveUsed ? 'used' : ''}" style="--c:#${CONFIG.perks[k].color.toString(16).padStart(6, '0')}">${CONFIG.perks[k].name}</span>`).join('');
    if (chips !== this.chipsHtml) { document.getElementById('perk-chips').innerHTML = chips; this.chipsHtml = chips; }
    // the upgrade bench
    const bench = g.phase === 'playing' && !pad && !pow && !special && g.onUpgradePad(g.juno);
    if (bench) {
      const u = g.nextUpgrade(), rich = u && g.juno.coins >= u.cost;
      this.padPrompt.textContent = !u ? `${NAMES[gun.id]} is fully upgraded` : rich ? `${touch ? 'BUY' : 'E'} to upgrade ${NAMES[gun.id]}: ${u.name} · ${u.cost} coins (${u.text})` : `${NAMES[gun.id]} ${u.name} costs ${u.cost} coins`;
      this.padPrompt.classList.toggle('poor', !rich);
      this.padPrompt.classList.add('show');
    }
    this.buyBtn.classList.toggle('show', (!!pad || !!pow || bench || !!special) && touch);
    // active power-ups and the seconds left
    if (!this.powersEl) { this.powersEl = document.createElement('div'); this.powersEl.id = 'powers'; document.getElementById('hud').appendChild(this.powersEl); }
    const live = Object.entries(g.powers).filter(([, t]) => t > 0);
    const html = live.map(([k, t]) => `<span style="--c:#${CONFIG.powerups[k].color.toString(16).padStart(6, '0')}">${CONFIG.powerups[k].name} ${Math.ceil(t)}</span>`).join('');
    if (html !== this.powersHtml) { this.powersEl.innerHTML = html; this.powersHtml = html; }
    this.reloadBtn.classList.toggle('show', touch && gun.mag < def.mag && gun.reserve > 0 && !(gun.reloading > 0));
    this.aimHint.classList.toggle('show', !touch && !this.input.locked && !this.input.bot);
  }
}
