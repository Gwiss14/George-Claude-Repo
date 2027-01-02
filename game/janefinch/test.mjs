// Checks for the patched page: node test.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(path.join(here, 'jane-and-finch.html')).href;
const shots = process.env.SHOTS;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => m.type() === 'error' && !/Failed to load resource|fonts/.test(m.text()) && errors.push(m.text()));
let fails = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); cond || fails++; };
const until = (fn, arg, ms = 15000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

// buttons pulse, so Playwright never sees them as stable: click through the DOM
const tap = sel => page.evaluate(q => document.querySelector(q).click(), sel);
const PART = process.env.PART; // main | bot | unset for both
if (PART !== 'bot') {
await page.goto(url);
await until(() => window.__run && window.__ui);
ok('title shows the pass button', (await page.textContent('#pass-btn')).includes('PASS · TIER 0'));

await tap('#play-btn');
await until(() => __run.phase === 'play');
await page.evaluate(() => { setInterval(() => { __run.juno.hp = __run.juno.maxHp; }, 50); });
ok('a round starts with 2 rerolls', await page.evaluate(() => __run.rerolls === 2));

// chest
await page.evaluate(() => __run.drop(__run.juno, 'chest'));
ok('chest gives a free upgrade pick', await until(() => __run.phase === 'levelup' && document.getElementById('levelup-title').textContent.startsWith('CHEST')));
if (shots) await page.screenshot({ path: `${shots}/chest.png` });
ok('reroll button shows the count', (await page.textContent('#reroll-btn')).includes('2 LEFT'));
await tap('#reroll-btn');
ok('reroll spends one and deals again', await until(() => __run.rerolls === 1 && __run.phase === 'levelup' && document.querySelectorAll('#cards .card').length === 3));
await tap('#cards .card');
ok('picking a card resumes the round', await until(() => __run.phase === 'play' && __run.stats.chests === 1));

// evolution
const evo = await page.evaluate(() => {
  const r = __run, before = r.dmgMul;
  Object.assign(r.juno.ups, { haymaker: 3, crit: 2 });
  const base = r.dmgMul;
  r.choices = ['crit']; r.phase = 'levelup'; r.pendingLevels = 1; r.choose('crit');
  return { evo: r.evos.dragon, ratio: r.dmgMul / base, banner: document.getElementById('banner').textContent, phase: r.phase };
});
ok('two level-3 skills evolve', evo.evo === 1 && Math.abs(evo.ratio - 1.5) < 1e-6 && /DRAGON ROUNDS/.test(evo.banner), JSON.stringify(evo));
const hint = await page.evaluate(() => { __run.choices = ['quick', 'multi', 'crit']; __ui.showLevelUp(__run, __run.choices); const t = document.getElementById('cards').textContent; __ui.hideLevelUp(); return t; });
ok('cards say what evolves', /Evolves into Bullet Storm/.test(hint) && !/Dragon Rounds/.test(hint));

// bomb and magnet
ok('zombies arrive', await until(() => __run.enemies.filter(e => !e.dead).length >= 3, null, 30000));
const bomb = await page.evaluate(async () => {
  const r = __run, j = r.juno;
  for (const e of r.enemies) if (!e.dead) { e.x = j.x + 3; e.z = j.z + 3; }
  const k0 = r.kills; r.drop(j, 'bomb');
  await new Promise(res => setTimeout(res, 1500));
  return r.kills - k0;
});
ok('bomb clears the zombies near Juno', bomb >= 3, `kills ${bomb}`);
const vac = await page.evaluate(async () => {
  const r = __run, j = r.juno;
  for (let i = 0; i < 6; i++) r.coins.push({ x: j.x + 12, z: j.z + (i - 3), px: 0, pz: 0, y: 0, py: 0, vx: 0, vz: 0, vy: 0, value: 1, age: 1 });
  const b0 = r.bank; r.drop(j, 'vac');
  await new Promise(res => setTimeout(res, 2500));
  return { gained: r.bank - b0, vac: r.vac };
});
ok('magnet pulls far coins in', vac.gained > 1.5, JSON.stringify(vac));
if (shots) { await page.evaluate(() => { const j = __run.juno; __run.drop({ x: j.x + 2, z: j.z }, 'chest'); __run.coins.at(-1).vx = 0; __run.coins.at(-1).vz = 0; }); await page.waitForTimeout(250); await page.screenshot({ path: `${shots}/drop.png` }); }

// results and pass
const res = await page.evaluate(() => { __run.phase = 'dead'; __ui.showResults(__run, false); return { xp: __ui.save.pass.xp, text: document.getElementById('res-pass').textContent, m: __ui.save.pass.m.length }; });
ok('a round earns pass XP', res.xp > 0 && /PASS \+\d+ XP/.test(res.text) && res.m === 3, JSON.stringify(res));
await page.evaluate(() => { __ui.save.pass.xp = 150 * 8 + 20; __ui.showTitle(); });
ok('title shows tier and rewards waiting', /TIER 8/.test(await page.textContent('#pass-btn')) && (await page.textContent('#pass-btn .pip')).trim() === '8');
await tap('#pass-btn');
if (shots) await page.screenshot({ path: `${shots}/pass.png` });
ok('pass screen lists 100 tiers and 3 missions', await page.evaluate(() => document.querySelectorAll('#pass-list .shop-row').length === 100 && document.querySelectorAll('#pass-missions .mission').length === 3));
ok('tier 9 is locked', await page.evaluate(() => document.getElementById('pass-9').disabled));
const bank0 = await page.evaluate(() => __ui.save.bank);
await tap('#pass-1');
ok('claiming tier 1 pays 40 coins once', await page.evaluate(b => __ui.save.bank === b + 40 && document.getElementById('pass-1').disabled, bank0));
await tap('#pass-3'); await tap('#pass-8');
ok('claims are saved', await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('jf-save')).pass; return p.claimed[1] && p.claimed[3] && p.claimed[8]; }));
await tap('#pass-close'); await tap('#locker-btn'); await tap('#lk-hat');
ok('claimed hat can be worn, unclaimed one is locked', await page.evaluate(() => document.getElementById('look-hat-beanie').textContent === 'EQUIP' && document.getElementById('look-hat-headset').textContent === 'PASS 12' && document.getElementById('look-hat-headset').disabled));
await tap('#look-hat-beanie');
ok('hat is equipped', await page.evaluate(() => __ui.save.look.hat === 'beanie' && !!__view.hat));
if (shots) await page.screenshot({ path: `${shots}/locker.png` });
await tap('#locker-close'); await tap('#play-btn');
ok('tier 8 perk gives a third reroll', await until(() => __run.phase === 'play' && __run.rerolls === 3));

// 100 tiers, store looks, curse, elites, new modes
const pass = await page.evaluate(() => {
  const F = __PASSFN, T = __PASS.tiers, L = __LOOKS;
  let total = 0; for (let i = 1; i <= 100; i++) total += F.need(i);
  const looks = T.filter(t => t.look), bad = looks.filter(t => { const [c, id] = t.look.split('.'); return !L[c][id] || L[c][id].pass !== T.indexOf(t) + 1; });
  const all = Object.values(L).flatMap(q => Object.values(q));
  return { n: T.length, total, looks: looks.length, bad: bad.length, coins: T.reduce((a, t) => a + (t.coins || 0), 0), perks: T.filter(t => t.perk).length,
    items: all.length, cost: all.filter(i => i.cost).length, rank: all.filter(i => i.rank).length, passOnly: all.filter(i => i.pass).length,
    t20: F.pos({ xp: 3000 }).tier, t100: F.pos({ xp: total }).tier, t99: F.pos({ xp: total - 1 }).tier, last: T[99] };
});
ok('pass has 100 tiers that add up', pass.n === 100 && pass.bad === 0 && pass.looks === 49 && pass.passOnly === 49 && pass.t20 === 20 && pass.t100 === 100 && pass.t99 === 99, JSON.stringify(pass));
const slow = await page.evaluate(() => {
  const mk = () => ({ pass: { xp: 3000, claimed: {}, day: '', m: [] } }), run = { kills: 0, time: 0, bank: 0, juno: { level: 1 }, mode: { id: 'classic' }, phase: 'dead' };
  const n = mk(), r = __PASSFN.finish(n, run, 2850, false); return { xp: r.xp, total: n.pass.xp, tier: __PASSFN.tier({ xp: 3000 }) };
});
ok('a round pays a quarter of its XP to the pass and keeps old tiers', slow.xp === 713 && slow.total === 3713 && slow.tier === 20, JSON.stringify(slow));
await page.evaluate(() => { __run.phase = 'dead'; __ui.save.pass.xp = 5000; __ui.save.bank = 5000; __ui.showTitle(); document.querySelector('#pass-btn').click(); });
const before = await page.evaluate(() => ({ ready: __PASSFN.ready(__ui.save), bank: __ui.save.bank }));
await tap('#pass-all');
ok('claim all takes every waiting reward', await page.evaluate(b => __PASSFN.ready(__ui.save) === 0 && __ui.save.bank > b.bank && document.getElementById('pass-all').hidden, before), JSON.stringify(before));
await tap('#pass-close'); await tap('#shop-btn'); await tap('#tab-looks');
const shop = await page.evaluate(() => { const rows = [...document.querySelectorAll('#shop-list .shop-row')]; const b = rows[0].querySelector('button'); const bank = __ui.save.bank; const id = b.id; b.click(); return { rows: rows.length, id, paid: bank - __ui.save.bank, own: Object.keys(__ui.save.owned).length }; });
ok('store sells looks', shop.rows === 23 && shop.paid > 0 && shop.own >= 1, JSON.stringify(shop));
await tap('#shop-close');
await tap('#curse-up'); await tap('#curse-up'); await tap('#curse-up'); await tap('#curse-up');
ok('curse stops at the highest unlocked level', await page.evaluate(() => __ui.save.curse === 3 && document.getElementById('curse-up').disabled && /CURSE 3/.test(document.getElementById('curse-n').textContent)));
await tap('#play-btn');
await until(() => __run.phase === 'play');
const hard = await page.evaluate(async () => {
  const r = __run; r.time = 61; r.eliteT = 0;
  await new Promise(res => setTimeout(res, 800));
  const el = r.enemies.find(e => e.elite), plain = r.enemies.find(e => !e.elite && e.kind === (el && el.kind));
  const out = { hard: r.hard, elite: !!el, ratio: el && plain ? el.maxHp / plain.maxHp : 0, hp: r.juno.maxHp };
  if (el) { const c0 = r.coins.filter(c => c.drop === 'chest').length; r.damage(el, 1e6, 0, 0, 1, 'test'); out.chest = r.coins.filter(c => c.drop === 'chest').length - c0; out.elites = r.stats.elites; }
  r.phase = 'won'; __ui.showResults(r, true);
  return { ...out, max: __ui.save.curseMax, text: document.getElementById('res-pass').textContent };
});
ok('curse 3 makes zombies tougher and pays more', Math.abs(hard.hard.hp - 1.36) < 1e-9 && Math.abs(hard.hard.pay - 1.45) < 1e-9 && hard.hard.speed > 1.11, JSON.stringify(hard.hard));
ok('an elite spawns, is tougher, and drops a chest', hard.elite && hard.chest === 1 && hard.elites === 1, JSON.stringify(hard));
ok('winning on the top curse unlocks the next', hard.max === 4 && /CURSE 4 UNLOCKED/.test(hard.text), hard.text);
await page.evaluate(() => { __ui.save.curse = 0; __ui.showTitle(); document.querySelector('#modes-btn').click(); });
ok('twelve modes are listed', await page.evaluate(() => document.querySelectorAll('#mode-list .shop-row').length === 12 && /Changes every day/.test(document.getElementById('mode-daily').textContent)));
for (const [id, check] of [['hyper', 'r.speed / 5.2 > 1.45 && r.hard.speed === 1.6'], ['hurry', 'r.mode.clock === 2'], ['elite', 'r.mode.eliteEvery === 8'], ['daily', 'r.mode.length === 180']]) {
  await page.evaluate(i => { __ui.showTitle(); document.querySelector('#modes-btn').click(); document.querySelector('#mode-' + i).click(); document.querySelector('#play-btn').click(); }, id);
  await until(i => __run.phase === 'play' && __run.mode.id === i, id);
  const t0 = await page.evaluate(() => __run.time); await page.waitForTimeout(1500);
  ok(`mode ${id} runs`, await page.evaluate(new Function('t0', `const r = __run; return r.time > t0 && (${check});`), t0));
  await page.evaluate(() => { __run.phase = 'dead'; });
}
await page.evaluate(() => { __ui.save.mode = 'classic'; __ui.showTitle(); });

// the hero: his own body, outfits repaint him, another hat replaces the bowler, and the umbrella levels when a round starts
const hero = await page.evaluate(async () => {
  const v = __view, H = v.hero, old = []; v.juno.userData.parts.pose.traverse(o => { if (o.isMesh && o.visible && !H.group.getObjectById(o.id)) old.push(o.name || o.type); });
  const all = H.geometry.index.count; v.applyLook({}); const plain = [H.uniforms.uCoat.value.w, H.geometry.drawRange.count, !!v.hat];
  v.applyLook({ outfit: 'crimson', hat: 'cone', gun: 'gold' }); const dressed = [H.uniforms.uCoat.value.w, H.uniforms.uLegs.value.w, H.uniforms.uBrolly.value.w, H.geometry.drawRange.count, !!v.hat]; v.applyLook(__ui.save.look);
  return { old: old.length, all, plain, dressed, up: H.uniforms.uGun.value.x };
});
ok('the hero replaces the old body', hero.old === 0 && hero.all === 24000, JSON.stringify(hero));
ok('outfits, gun colours and hats change him', hero.plain[0] === 0 && hero.plain[1] === hero.all && !hero.plain[2] && hero.dressed.slice(0, 3).every(x => x === 1) && hero.dressed[3] < hero.all && hero.dressed[4]);

// enemy models: five textured zombies with a baked walk, five robots, and the right one drawn for each enemy
await until(() => Object.values(__view.swarm.models).every(m => m.map.image?.width === 512));
const kinds = 'grunt,runner,thrower,brute,boss';
const look = await page.evaluate(() => { const W = __view.swarm, f = (S, tex) => Object.fromEntries(Object.entries(S).map(([k, m]) => { const g = m.mesh.geometry, p = g.attributes.position; return [k, { tris: m.tris || p.count / 3, tex: tex ? m.map.image?.width : 0, ok: ['position', 'normal'].every(a => g.attributes[a].array.every(Number.isFinite)) }]; })); return { z: f(W.models, 1), b: f(W.bots) }; });
ok('five textured zombie models', Object.keys(look.z).join() === kinds && Object.values(look.z).every(m => m.tris > 900 && m.tris < 4000 && m.tex === 512 && m.ok), JSON.stringify(look.z));
ok('five robot models', Object.keys(look.b).join() === kinds && Object.values(look.b).every(m => m.tris > 500 && m.tris < 3000 && m.ok), JSON.stringify(look.b));
for (const mode of ['classic', 'bots']) {
  await page.evaluate(m => { __ui.save.mode = m; __ui.save.curse = 0; __ui.showTitle(); document.querySelector('#play-btn').click(); }, mode); await until(m => __run.phase === 'play' && __run.mode.id === m, mode);
  const d = await page.evaluate(async () => {
    const r = __run; for (const k of ['grunt', 'runner', 'thrower', 'brute', 'boss']) r.addEnemy(k, 1);
    const want = {}; r.phase = 'frozen'; for (const e of r.enemies) want[e.kind] = (want[e.kind] || 0) + 1;
    await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
    const n = S => Object.fromEntries(Object.entries(S).map(([k, m]) => [k, m.mesh.count])); r.phase = 'dead'; return { want, z: n(__view.swarm.models), b: n(__view.swarm.bots) };
  });
  const on = mode === 'bots' ? d.b : d.z, off = mode === 'bots' ? d.z : d.b;
  ok(`${mode}: every enemy is drawn as a ${mode === 'bots' ? 'robot' : 'zombie'}`, Object.keys(on).every(k => on[k] === (d.want[k] || 0)) && Object.values(off).every(v => v === 0), JSON.stringify(d));
}
await page.evaluate(() => { __ui.showTitle(); document.querySelector('#play-btn').click(); }); await until(() => __run.phase === 'play');
ok('the umbrella levels to fight', await until(() => __view.hero.uniforms.uGun.value.x > 0.9));
const gun = await page.evaluate(() => {
  const r = __run, idle = { mx: 0, mz: 0, roll: 0 }; r.solids.length = 0; r.spawn = () => {}; r.fireGun = () => {}; r.enemies.length = 0; r.addEnemy('grunt', 1);
  const e = r.enemies[0], j = r.juno; e.x = e.px = j.x; e.z = e.pz = j.z - 5; e.rise = 0; e.fireT = .2; const hp = j.hp; let aimed = 0, bolt = null, hitAt = 0;
  for (let i = 0; i < 300 && !hitAt; i++) { r.hitstop = 0; r.step(1 / 60, idle); if (e.aim > 0) aimed++; bolt ||= r.shots.find(s => s.bolt) && { ...r.shots.find(s => s.bolt) }; if (j.hp < hp) hitAt = i; }
  const out = { aimed, bolt: bolt && { y: bolt.y, v: Math.hypot(bolt.vx, bolt.vz) }, lost: hp - j.hp };
  // the same shot is blocked by something solid in the way
  r.shots.length = 0; e.x = e.px = j.x; e.z = e.pz = j.z - 6; r.solids.push({ type: 'box', hx: 3, hz: .4, x: j.x, z: j.z - 3 }); out.clear = r.clearShot(e.x, e.z, j.x, j.z); return out;
});
ok('a trooper aims, then fires a flat bolt that can hit', gun.aimed >= 30 && gun.bolt && gun.bolt.y === 1 && gun.bolt.v > 6 && gun.lost > 0, JSON.stringify(gun));
ok('bots hold fire when something solid is in the way', gun.clear === false);
ok('bots off the screen do not shoot', await page.evaluate(() => { const r = __run, j = r.juno; return r.canSee(j.x, j.z) && !r.canSee(j.x + 60, j.z); }));
await page.evaluate(() => { __run.phase = 'dead'; __ui.save.mode = 'classic'; });
await page.evaluate(() => __ui.showTitle());

// account save, against a stand-in for the page's db and user capabilities
const mk = async (cloudDoc) => {
  const pg = await browser.newPage({ viewport: { width: 844, height: 390 } });
  pg.on('pageerror', e => errors.push('cloud: ' + e));
  await pg.addInitScript(doc => {
    window.__cloud = { doc, sets: 0 };
    const ref = { get: async () => ({ exists: !!window.__cloud.doc, data: () => window.__cloud.doc }), set: async d => { window.__cloud.doc = d; window.__cloud.sets++; } };
    const caps = { db: { collection: p => ({ doc: k => (window.__cloud.path = p + '/' + k, ref) }) }, user: { id: async () => 'u1' } };
    window.claude = { use: async n => caps[n] || null };
  }, cloudDoc);
  await pg.goto(url);
  await pg.waitForFunction(() => window.__run && /Claude account/.test(document.getElementById('cloud').textContent), null, { timeout: 15000 }).catch(() => {});
  return pg;
};
const c1 = await mk(null);
ok('new account gets this device\'s progress', await c1.waitForFunction(() => __cloud.sets >= 1 && __cloud.path === 'data/users/u1/save' && __cloud.doc.save.gun === 'pistol', null, { timeout: 8000 }).then(() => true, () => false));
await c1.evaluate(() => { document.querySelector('#play-btn').click(); });
await c1.waitForFunction(() => __run.phase === 'play');
const want = await c1.evaluate(() => { const b = __ui.save.bank + 77; __run.bank = 77; __run.phase = 'dead'; __ui.showResults(__run, false); return b; });
ok('a finished round is saved to the account', await c1.waitForFunction(w => __cloud.doc.save.bank === w && __cloud.doc.save.pass.m.length === 3, want, { timeout: 8000 }).then(() => true, () => false));
const c2 = await mk({ at: Date.now() + 1e6, save: { bank: 4321, xp: 900, look: { hat: 'cone' }, owned: { 'hat.cone': 1 }, pass: { xp: 450, claimed: { 1: 1 }, day: '', m: [] } } });
ok('another device picks the account progress up', await c2.evaluate(() => __ui.save.bank === 4321 && document.getElementById('title-bank').textContent === '4321' && /TIER 3/.test(document.getElementById('pass-btn').textContent) && !!__view.hat && /Claude account/.test(document.getElementById('cloud').textContent)));
ok('without an account it says so', /this device only/.test(await page.textContent('#cloud')));

}
if (PART !== 'main') {
// a bot plays a whole fast round
const bot = await browser.newPage({ viewport: { width: 844, height: 390 } });
bot.on('pageerror', e => errors.push('bot: ' + e));
await bot.goto(url + '?bot=1&speed=8');
const done = await bot.waitForFunction(() => window.__botReport?.done, null, { timeout: 240000 }).then(() => true, () => false);
const rep = await bot.evaluate(() => ({ ...__botReport, chests: __run.stats.chests, evos: Object.keys(__run.evos), rerolls: __run.rerolls }));
ok('bot finishes a round', done, JSON.stringify({ result: rep.result, time: rep.time, kills: rep.kills, level: rep.level, chests: rep.chests, evos: rep.evos }));
}
ok('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
