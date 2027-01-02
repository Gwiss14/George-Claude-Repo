// Checks the one-file page (dist-single/wrapped.html) in the pre-installed Chromium: the power-up machine,
// gun upgrades and the rifle scope, power-ups dropped by zombies, the deals after a wave, the zombie bodies,
// XP and the ARMORY, the runner / boomer / tank zombies, the graveyard map, and bot runs on both maps.   npm run build:single && node tests/run-feature-tests.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const OUT = new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const PAGE = 'file://' + new URL('../dist-single/wrapped.html', import.meta.url).pathname;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = false;
const fail = (m) => { failed = true; console.log('FAIL', m); };
const watch = (page) => { const e = []; page.on('pageerror', (x) => e.push(String(x))); page.on('console', (m) => m.type() === 'error' && e.push(m.text())); return () => e.filter((x) => !/net::|fonts|sw\.js/.test(x)); };
const out = {};
// ONLY=7c,7d runs just those sections, so parts of this long suite can run side by side
const want = (id) => !process.env.ONLY || process.env.ONLY.split(',').includes(id);

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = watch(page);
await page.goto(PAGE + '?fresh');
await page.waitForFunction(() => window.__game && window.__view.zombies.ready, null, { timeout: 60000 });
const ev = (f, a) => page.evaluate(f, a);
const simWait = (sec) => ev((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), sec);
// stand somewhere with no enemies and no wave coming, holding a gun, with coins
const stand = (x, z, gun = 'pistol', coins = 100) => ev(([x, z, gun, coins]) => {
  const g = window.__game, j = g.juno; g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); g.waveTimer = 999; g.closeOffer();
  if (g.gun.id !== gun) g.gun = g.makeGun(gun); j.coins = coins; j.x = j.px = x; j.z = j.pz = z;
}, [x, z, gun, coins]);
const press = async (key) => { await page.keyboard.press(key); await simWait(0.1); };

if (want('1')) { // sections 1 to 5 build on each other
// ---- 1. power-up machine: each pad sells its power-up ----
out.machine = {};
for (const [k, x] of [['rapid', -2.7], ['damage', -1.8], ['speed', -0.9]]) {
  await stand(x, 3.5); await simWait(0.1); await press('KeyE');
  out.machine[k] = await ev((k) => ({ left: +window.__game.powers[k].toFixed(1), coins: window.__game.juno.coins }), k);
  if (!(out.machine[k].left > 15 && out.machine[k].coins < 100)) fail(`machine did not sell ${k}: ${JSON.stringify(out.machine[k])}`);
}
await stand(-3.6, 3.5); await ev(() => { window.__game.juno.hp = 30; }); await simWait(0.1); await press('KeyE');
out.machine.health = await ev(() => window.__game.juno.hp);
if (out.machine.health !== 70) fail(`health pack: hp ${out.machine.health}`);
await stand(-2.7, 3.5, 'pistol', 2); await ev(() => { window.__game.powers.rapid = 0; }); await press('KeyE');
if (await ev(() => window.__game.powers.rapid) !== 0) fail('the machine sold rapid fire without enough coins');

// ---- 2. gun upgrades: rifle SCOPE, then AP ROUNDS, then maxed; the scope zooms ----
await stand(0.25, 3.5, 'rifle'); await simWait(0.1);
out.benchPrompt = await page.textContent('#pad-prompt');
await press('KeyE'); const lv1 = await ev(() => ({ lv: window.__game.gunUps.rifle, scope: !!window.__game.gunDef.scope }));
await press('KeyE'); const lv2 = await ev(() => ({ lv: window.__game.gunUps.rifle, pierce: window.__game.gunDef.pierce, coins: window.__game.juno.coins }));
await press('KeyE'); const lv3 = await ev(() => ({ lv: window.__game.gunUps.rifle, coins: window.__game.juno.coins }));
out.upgrades = { lv1, lv2, lv3 };
if (!(lv1.lv === 1 && lv1.scope && lv2.lv === 2 && lv2.pierce === 6 && lv3.lv === 2 && lv3.coins === lv2.coins)) fail(`rifle upgrades: ${JSON.stringify(out.upgrades)}`);
await stand(0, 0, 'rifle'); await ev(() => { window.__input.state.yaw = Math.PI; });
await press('KeyQ'); await simWait(0.2);
out.scoped = await ev(() => ({ aiming: window.__game.juno.aiming, fov: window.__view.camera.fov, ring: document.body.classList.contains('scoped'), gunShown: window.__view.hand.visible }));
await page.screenshot({ path: OUT + 'scope.png' });
await press('KeyQ'); await simWait(0.2);
out.unscoped = await ev(() => ({ aiming: window.__game.juno.aiming, fov: window.__view.camera.fov }));
if (!(out.scoped.aiming && out.scoped.fov < 30 && out.scoped.ring && !out.scoped.gunShown && !out.unscoped.aiming && out.unscoped.fov === 75)) fail(`scope: ${JSON.stringify([out.scoped, out.unscoped])}`);
await stand(0, 0, 'pistol'); await ev(() => { window.__input.state.yaw = Math.PI; });
await press('KeyQ'); await simWait(0.2);
if (await ev(() => window.__game.juno.aiming)) fail('a gun without a scope could scope in');
await press('KeyQ');

// ---- 3. a power-up dropped by a zombie is picked up by walking over it ----
await stand(0, 0); await ev(() => { const g = window.__game; g.pickups = []; g.powers.damage = 0; g.maybeDrop({ kind: 'grudge', x: 1.5, z: 0 }); });
out.dropped = await ev(() => window.__game.pickups.map((p) => p.power));
await ev(() => { const j = window.__game.juno; j.hp = 50; j.x = j.px = 1.5; }); await simWait(0.2);
out.picked = await ev(() => ({ left: window.__game.pickups.length, hp: window.__game.juno.hp, powers: { ...window.__game.powers } }));
if (out.dropped.length !== 1 || out.picked.left !== 0) fail(`drop: ${JSON.stringify([out.dropped, out.picked])}`);

// ---- 4. deals after a wave: they open, sell, hold the next wave, and Enter starts it ----
await ev(() => { const g = window.__game; g.waveTimer = 0.01; g.juno.coins = 40; g.juno.x = g.juno.px = 0; g.juno.z = g.juno.pz = 0; });
await page.waitForFunction(() => window.__game.liveEnemies().length > 0, null, { timeout: 20000 });
await simWait(1.5);
const zombieBodies = await ev(() => [...window.__view.fighters.values()].filter((v) => v.zombie).length);
await ev(() => { const g = window.__game, j = g.juno, e = g.liveEnemies()[0]; window.__input.state.yaw = Math.atan2(e.x - j.x, e.z - j.z); });
await simWait(0.3);
await page.screenshot({ path: OUT + 'zombies.png' });
if (zombieBodies < 1) fail('enemies are not wearing zombie bodies');
await ev(() => { const g = window.__game; g.queue = []; for (const e of g.liveEnemies()) g.applyShot(e, 9999, false, g.gunDef, 1, { x: e.x, y: 1, z: e.z }); });
await page.waitForFunction(() => !!window.__game.offer, null, { timeout: 20000 });
out.offer = await ev(() => ({ items: window.__game.offer.items.map((i) => `${i.kind}:${i.key || ''}:${i.cost}`), panel: !document.getElementById('offer').hidden }));
await page.screenshot({ path: OUT + 'deals.png' });
await press('Digit1');
const sold = await ev(() => window.__game.offer.items[0].sold);
await simWait(3);
const held = await ev(() => !window.__game.waveActive);
await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__game.waveActive, null, { timeout: 30000 }).catch(() => {});
out.afterDeals = await ev(() => ({ offer: !!window.__game.offer, panel: !document.getElementById('offer').hidden, wave: window.__game.waveIndex + 1, active: window.__game.waveActive }));
if (!(out.offer.items.length === 3 && out.offer.panel && sold && held && out.afterDeals.active && !out.afterDeals.panel)) fail(`deals: ${JSON.stringify([out.offer, sold, held, out.afterDeals])}`);
// ---- 5. XP, levels and the ARMORY (skins and mods), kept after a reload ----
await ev(() => { const g = window.__game; g.closeOffer(); g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); g.queue = []; g.waveActive = false; g.waveTimer = 999; });
const xp0 = await ev(() => ({ level: window.__profile.level, xp: window.__profile.xp }));
await ev(() => { const g = window.__game; g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; g.applyShot(e, 9999, false, g.gunDef, 1, { x: e.x, y: 1, z: e.z }); });
const xp1 = await ev(() => ({ level: window.__profile.level, xp: window.__profile.xp }));
out.xpForKill = (xp1.level - xp0.level) * 1000 + xp1.xp - xp0.xp;
if (out.xpForKill !== 10) fail(`a zombie kill gave ${out.xpForKill} XP, not 10`);
await ev(() => window.__profile.add(5000, 'test')); // straight to level 11
await simWait(0.6);
out.levelUp = { level: await ev(() => window.__profile.level), banner: await page.textContent('#banner'), hud: await page.textContent('#xp-level') };
if (!(out.levelUp.level >= 5 && /LEVEL \d+!/.test(out.levelUp.banner) && out.levelUp.hud === `LV ${out.levelUp.level}`)) fail(`level up: ${JSON.stringify(out.levelUp)}`);
// open the ARMORY with G: the run pauses
await page.keyboard.press('KeyG'); await page.waitForTimeout(300);
const t0 = await ev(() => window.__game.time); await page.waitForTimeout(500); const t1 = await ev(() => window.__game.time);
out.armory = { open: await page.isVisible('#armory'), paused: t1 === t0 };
await page.click('#armory-guns [data-gun="pistol"]');
await page.click('#armory .skin[data-skin="desert"]');
await page.click('#armory .mod[data-slot="mag"][data-mod="extended"]');
out.armory.goldLocked = await page.isDisabled('#armory .skin[data-skin="galaxy"]'); // level 15: still locked
await page.click('#armory-guns [data-gun="smg"]');
await page.click('#armory .mod[data-slot="sight"][data-mod="scope"]');
await page.waitForTimeout(400);
await page.screenshot({ path: OUT + 'armory.png' });
await page.keyboard.press('KeyG'); await page.waitForTimeout(300);
const t2 = await ev(() => window.__game.time); await page.waitForTimeout(400);
out.armory.closed = !(await page.isVisible('#armory')); out.armory.resumed = (await ev(() => window.__game.time)) > t2;
out.armory.effects = await ev(() => { const g = window.__game; g.gun = g.makeGun('pistol'); return { pistolMag: g.gunDef.mag, smgScope: !!g.defFor('smg').scope, loadout: window.__profile.loadout('pistol') }; });
await simWait(0.2);
out.armory.dressed = await ev(() => window.__view.gunModel('pistol').userData.dressed);
await page.screenshot({ path: OUT + 'skin-in-hand.png' });
const A = out.armory;
if (!(A.open && A.paused && A.closed && A.resumed)) fail(`armory open/pause: ${JSON.stringify(A)}`);
if (!(A.goldLocked && A.effects.pistolMag === 15 && A.effects.smgScope && A.effects.loadout.skin === 'desert' && /desert/.test(A.dressed || ''))) fail(`armory choices: ${JSON.stringify(A)}`);
out.errors = errors();
if (out.errors.length) fail(`errors: ${out.errors}`);
// kept after a reload; perks at level 13: 10 coins, +20 health, an SMG in hand
await ev(() => { window.__profile.data.level = 13; window.__profile.save(); });
await page.goto(PAGE); // without ?fresh, so the saved profile is read back
await page.waitForFunction(() => window.__game && window.__profile);
out.kept = await ev(() => ({ level: window.__profile.level, skin: window.__profile.loadout('pistol').skin, mag: window.__profile.loadout('pistol').mag, coins: window.__game.juno.coins, maxHp: window.__game.juno.maxHp, gun: window.__game.gun.id }));
if (!(out.kept.level === 13 && out.kept.skin === 'desert' && out.kept.mag === 'extended' && out.kept.coins === 10 && out.kept.maxHp === 120 && out.kept.gun === 'smg')) fail(`after reload: ${JSON.stringify(out.kept)}`);
await page.close();

}

// ---- 6. more zombie types: they join the waves; a boomer's blast; a tank shrugs off knockdowns ----
if (want('6')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh');
  await p.waitForFunction(() => window.__game && window.__view.zombies.ready, null, { timeout: 60000 });
  const z = await p.evaluate(() => {
    const g = window.__game, G = g.constructor, j = g.juno, r = {};
    const count = (n) => { const c = {}; for (const k of G.roster(n)) c[k] = (c[k] || 0) + 1; return c; };
    r.wave2 = count(2); r.wave4 = count(4); r.wave8 = count(8); r.wave10 = count(10);
    g.waveTimer = 999; g.waveIndex = 0;
    const put = (kind, x, z) => { g.spawnEnemy(kind); const e = g.fighters[g.fighters.length - 1]; e.x = e.px = x; e.z = e.pz = z; e.state = 'circle'; e.cooldown = 99; return e; };
    // shot dead next to another zombie and near Juno: both are hurt, less than by its own attack
    j.x = j.px = 0; j.z = j.pz = 0; j.hp = 100; j.invuln = 0;
    const b = put('boomer', 1.5, 0), near = put('crow', 2.6, 0), far = put('crow', 7, 3);
    g.applyShot(b, 999, false, g.gunDef, 1, { x: b.x, y: 1, z: b.z });
    r.shotBoomer = { junoHp: j.hp, nearDead: near.state === 'defeated', farHp: far.hp, farMax: far.maxHp };
    // a tank is not knocked down by a shotgun blast that floors a regular zombie
    const t = put('tank', -3, -3), c = put('crow', 5, -3);
    const shotgun = { ...window.__config.guns.shotgun };
    g.applyShot(t, 20, false, shotgun, 8, { x: t.x, y: 1, z: t.z }); g.applyShot(c, 20, false, shotgun, 8, { x: c.x, y: 1, z: c.z });
    r.knock = { tank: t.state, crow: c.state, tankHp: t.maxHp };
    // a boomer that reaches Juno blows itself up
    j.hp = 100; j.invuln = 0; j.state = 'idle'; j.kx = j.kz = 0; // stop the slide from the first blast
    const b2 = put('boomer', j.x + 0.9, j.z); b2.yaw = Math.atan2(j.x - b2.x, j.z - b2.z);
    g.startAttack(b2, 'boomerBlast'); b2.attackCount = 1;
    r.b2 = b2.uid;
    return r;
  });
  await p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), 1.2);
  z.selfBlast = await p.evaluate((uid) => ({ junoHp: window.__game.juno.hp, gone: !window.__game.fighters.some((f) => f.uid === uid && f.state !== 'defeated') }), z.b2);
  out.zombies = z; out.zombies.errors = errs();
  const kinds = (c) => (c.crow || 0) + (c.crow_elite || 0);
  if (z.wave2.runner || !z.wave4.runner || !z.wave4.boomer || z.wave4.tank || !z.wave8.tank || !z.wave8.boomer || !z.wave8.runner || !z.wave10.tank || !z.wave10.reaper || kinds(z.wave8) < 1 || kinds(z.wave10) < 1) fail(`rosters: ${JSON.stringify([z.wave2, z.wave4, z.wave8, z.wave10])}`);
  if (!(z.shotBoomer.junoHp < 100 && z.shotBoomer.junoHp >= 86 && z.shotBoomer.nearDead && z.shotBoomer.farHp === z.shotBoomer.farMax)) fail(`shot boomer: ${JSON.stringify(z.shotBoomer)}`);
  if (!(z.knock.crow === 'knocked_down' && z.knock.tank !== 'knocked_down' && z.knock.tankHp >= 170)) fail(`tank: ${JSON.stringify(z.knock)}`);
  if (!(z.selfBlast.gone && z.selfBlast.junoHp <= 85)) fail(`boomer attack: ${JSON.stringify(z.selfBlast)}`);
  if (z.errors.length) fail(`zombie type errors: ${z.errors}`);
  await p.close();
}

// ---- 7. the graveyard map: picked in the MAP chooser, laid out inside its walls, playable by the bot ----
if (want('7')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh');
  await p.waitForFunction(() => window.__game && window.__map === 'rooftop');
  await p.keyboard.press('KeyM');
  const chooser = await p.isVisible('#maps');
  await Promise.all([p.waitForNavigation(), p.click('#maps-list [data-map="graveyard"]')]);
  await p.waitForFunction(() => window.__game && window.__view.zombies.ready, null, { timeout: 60000 });
  await p.click('#maps-close', { force: true }); // the lobby opens on the new map: PLAY
  const g = await p.evaluate(() => {
    const g = window.__game, A = window.__config.arena, hw = A.width / 2 - A.wallThickness, hd = A.depth / 2 - A.wallThickness;
    const inside = (o, m = 0) => Math.abs(o.x) <= hw - m && Math.abs(o.z) <= hd - m;
    g.waveIndex = 0; const spawned = []; for (let i = 0; i < 6; i++) { g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; spawned.push(g.penetration(e) <= 0.005 && inside(e)); }
    g.fighters = g.fighters.filter((f) => f.team !== 'enemy');
    return { map: window.__map, saved: window.__profile.data.map, button: document.getElementById('map-btn').textContent, arena: [A.width, A.depth], solids: g.solids.length,
      solidsInside: g.solids.every((s) => inside(s)), junoFree: g.penetration(g.juno) <= 0, spawnsOk: spawned.every(Boolean),
      padsInside: [...Array(5)].every((_, i) => true), fog: window.__view.scene.fog.far };
  });
  // the pads work here too: stand on the upgrade pad and the first power-up pad
  const pads = await p.evaluate(() => { const g = window.__game, j = g.juno; g.waveTimer = 999; j.coins = 50;
    const on = (x, z) => { j.x = j.px = x; j.z = j.pz = z; return [g.powerPadUnder(j)?.power || null, g.onUpgradePad(j), !!g.padUnder(j), g.penetration(j) <= 0]; };
    return { power: on(-4.35, 6.5), bench: on(-0.5, 6.5), rack: on(7.0, -6.6) }; });
  await p.evaluate(() => { const j = window.__game.juno; j.x = j.px = 0; j.z = j.pz = 6; window.__input.state.yaw = Math.PI; });
  await p.waitForTimeout(600);
  await p.screenshot({ path: OUT + 'graveyard.png' });
  out.graveyard = { chooser, ...g, pads, errors: errs() };
  if (!(chooser && g.map === 'graveyard' && g.saved === 'graveyard' && /GRAVEYARD/.test(g.button) && g.arena[0] === 22 && g.solids >= 18 && g.solidsInside && g.junoFree && g.spawnsOk && g.fog < 60)) fail(`graveyard: ${JSON.stringify(g)}`);
  if (!(pads.power[0] === 'health' && pads.power[3] && pads.bench[1] && pads.bench[3] && pads.rack[2] && pads.rack[3])) fail(`graveyard pads: ${JSON.stringify(pads)}`);
  if (out.graveyard.errors.length) fail(`graveyard errors: ${out.graveyard.errors}`);
  await p.close();
  const q = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const e2 = watch(q);
  await q.goto(PAGE + '?bot=good&speed=6&waves=5&fresh&map=graveyard');
  await q.waitForFunction(() => window.__botReport && window.__botReport.done, null, { timeout: 600000 });
  out.graveyardBot = await q.evaluate(() => ({ result: window.__botReport.result, waves: window.__botReport.wavesCleared, maxPenetration: window.__botReport.maxPenetration }));
  out.graveyardBot.errors = e2();
  if (out.graveyardBot.waves < 5) fail(`graveyard bot cleared only ${out.graveyardBot.waves} waves`);
  if (out.graveyardBot.errors.length) fail(`graveyard bot errors: ${out.graveyardBot.errors}`);
  await q.close();
}

// ---- 7b. the other maps: laid out inside their walls, pads reachable, playable by the bot ----
out.maps = {};
for (const map of want('7b') ? ['junkyard', 'arctic', 'desert', 'city'] : []) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh&map=' + map);
  await p.waitForFunction(() => window.__game && window.__view.zombies.ready, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    const g = window.__game, j = g.juno, L = window.__layout, A = window.__config.arena, hw = A.width / 2 - A.wallThickness, hd = A.depth / 2 - A.wallThickness;
    const inside = (o) => Math.abs(o.x) <= hw && Math.abs(o.z) <= hd;
    g.waveTimer = 999; g.waveIndex = 0;
    const spawns = []; for (let i = 0; i < L.SPAWN_X.length; i++) { g.spawnEnemy('grudge'); const e = g.fighters[g.fighters.length - 1]; const at = g.penetration(e) <= 0.005; e.x = e.entryX; e.z = e.entryZ; spawns.push(at && inside(e) && g.penetration(e) <= 0.005); }
    g.fighters = g.fighters.filter((f) => f.team !== 'enemy');
    const free = (o) => { j.x = j.px = o.x; j.z = j.pz = o.z; return inside(o) && g.penetration(j) <= 0; };
    const start = g.penetration(j) <= 0;
    return { map: window.__map, arena: [A.width, A.depth], solids: g.solids.length, solidsInside: g.solids.every(inside), start, spawns: spawns.every(Boolean),
      pads: [...L.WEAPON_PADS, ...L.POWER_PADS, L.UPGRADE_PAD].every(free), props: window.__view.props.length };
  });
  await p.evaluate(() => { const j = window.__game.juno, A = window.__config.arena; j.x = j.px = 0; j.z = j.pz = A.depth / 2 - 2; window.__input.state.yaw = Math.PI; });
  await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + map + '.png' });
  r.errors = errs();
  await p.close();
  const q = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const e2 = watch(q);
  await q.goto(PAGE + `?bot=good&speed=6&waves=4&fresh&map=${map}`);
  await q.waitForFunction(() => window.__botReport && window.__botReport.done, null, { timeout: 600000 });
  r.bot = await q.evaluate(() => window.__botReport.wavesCleared); r.botErrors = e2();
  await q.close();
  out.maps[map] = r;
  if (!(r.map === map && r.solids >= 14 && r.solidsInside && r.start && r.spawns && r.pads && r.bot >= 4) || r.errors.length || r.botErrors.length) fail(`${map}: ${JSON.stringify(r)}`);
}

// ---- 7c. movement: sprint with stamina, jump over a swipe, dash with charges ----
if (want('7c')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh&map=graveyard'); // the biggest floor to run on
  await p.waitForFunction(() => window.__game);
  const wait = (sec) => p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), sec);
  const reset = () => p.evaluate(() => { const g = window.__game, j = g.juno; g.waveTimer = 999; g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); j.x = j.px = 0; j.z = j.pz = 6; j.stamina = 1; j.dashes = 2; window.__input.state.yaw = Math.PI; });
  const run = async (keys, sec) => { await reset(); const z0 = await p.evaluate(() => window.__game.juno.z); for (const k of keys) await p.keyboard.down(k); await wait(sec); const r = await p.evaluate(() => ({ z: window.__game.juno.z, stamina: window.__game.juno.stamina })); for (const k of keys) await p.keyboard.up(k); return { dist: +(z0 - r.z).toFixed(2), stamina: +r.stamina.toFixed(2) }; };
  const walk = await run(['KeyW'], 1), sprint = await run(['KeyW', 'ShiftLeft'], 1);
  // jump: up and back down; a swipe that would land misses while she is high
  await reset();
  await p.keyboard.press('Space'); await wait(0.3);
  const air = await p.evaluate(() => { const g = window.__game, j = g.juno, hp = j.hp; g.waveIndex = 0; g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; e.x = e.px = j.x; e.z = e.pz = j.z - 0.8; e.yaw = 0; e.state = 'circle';
    g.meleeCheck = true; const dodged = !g.canBeHit(j); g.meleeCheck = false; g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); return { y: +j.y.toFixed(2), dodged, eye: +g.eye().y.toFixed(2) }; });
  await wait(0.8);
  const landed = await p.evaluate(() => window.__game.juno.y);
  // dash: C moves her fast, uses a charge, is safe for a moment; a third dash has to wait for a recharge
  await reset(); await p.keyboard.down('KeyW'); await wait(0.05);
  const d0 = await p.evaluate(() => window.__game.juno.z);
  await p.keyboard.press('KeyC'); await wait(0.1);
  const mid = await p.evaluate(() => ({ safe: !window.__game.canBeHit(window.__game.juno), dashes: window.__game.juno.dashes }));
  await wait(0.2);
  const d1 = await p.evaluate(() => window.__game.juno.z);
  await p.keyboard.press('KeyC'); await wait(0.3); await p.keyboard.press('KeyC'); await wait(0.1);
  const after = await p.evaluate(() => ({ dashes: window.__game.juno.dashes, count: window.__game.juno.dashCount }));
  await p.keyboard.up('KeyW');
  await wait(3);
  const recharged = await p.evaluate(() => window.__game.juno.dashes);
  out.movement = { walk, sprint, air, landed, dash: { moved: +(d0 - d1).toFixed(2), ...mid }, after, recharged, pips: await p.locator('#dash-pips i').count(), errors: errs() };
  const M = out.movement;
  if (!(sprint.dist > walk.dist * 1.4 && sprint.stamina < 0.85 && walk.stamina === 1)) fail(`sprint: ${JSON.stringify([walk, sprint])}`);
  if (!(air.y > 0.5 && air.dodged && air.eye > 2 && landed === 0)) fail(`jump: ${JSON.stringify([air, landed])}`);
  if (!(M.dash.moved > 2.5 && M.dash.safe && M.dash.dashes === 1 && after.count === 2 && after.dashes === 0 && recharged >= 1 && M.pips === 2)) fail(`dash: ${JSON.stringify(M)}`);
  if (M.errors.length) fail(`movement errors: ${M.errors}`);
  await p.close();
}

// ---- 7d. new guns (revolver, flamethrower, Tesla gun) and the second boss (the Reaper) ----
if (want('7d')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh');
  await p.waitForFunction(() => window.__game && window.__view.zombies.ready, null, { timeout: 60000 });
  const wait = (sec) => p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), sec);
  const clear = () => p.evaluate(() => { const g = window.__game, j = g.juno; g.waveTimer = 999; g.waveIndex = 0; g.closeOffer(); g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); j.x = j.px = 0; j.z = j.pz = 1; j.hp = j.maxHp; window.__input.state.yaw = Math.PI; window.__input.state.pitch = -0.15; });
  // a row of still zombies north of Juno, the first 3 m away, 2 m apart
  const row = (n) => p.evaluate((n) => { const g = window.__game, j = g.juno; for (let i = 0; i < n; i++) { g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; e.x = e.px = 0; e.z = e.pz = j.z - 3 - i * 2; e.state = 'circle'; e.cooldown = 999; e.hp = e.maxHp = 200; } }, n);
  // buying from the new pads
  await clear();
  const bought = await p.evaluate(() => { const g = window.__game, j = g.juno, r = {}; g.wavesCleared = 9; j.coins = 200;
    const pad = window.__layout.WEAPON_PADS[0]; j.x = j.px = pad.x; j.z = j.pz = pad.z;
    for (const w of ['revolver', 'flamethrower', 'tesla']) { g.buyGun(w); r[w] = g.gun.id === w && g.penetration(j) <= 0; }
    return { ...r, pads: window.__layout.WEAPON_PADS.length, shown: window.__view.padWeapons.length }; });
  // revolver: one heavy shot
  await clear(); await row(1);
  await p.evaluate(() => { window.__game.gun = window.__game.makeGun('revolver'); }); await wait(0.1);
  const rev = await p.evaluate(() => { const g = window.__game, e = g.liveEnemies()[0]; e.x = e.px = g.juno.x; /* it may have strafed on a slow machine */ g.tryFire(); return { dmg: e.maxHp - e.hp, mag: g.gun.mag }; });
  // flamethrower: sets it on fire; it keeps losing health after the trigger is let go
  await clear(); await row(1);
  await p.evaluate(() => { window.__game.gun = window.__game.makeGun('flamethrower'); }); await wait(0.1);
  await p.evaluate(() => { const g = window.__game; for (const e of g.liveEnemies()) e.x = e.px = g.juno.x; }); /* back in line: they strafe while a slow machine catches up */ await p.keyboard.down('KeyF'); await wait(0.5); await p.keyboard.up('KeyF'); await wait(0.1);
  const f1 = await p.evaluate(() => { const e = window.__game.liveEnemies()[0]; return { hp: e.hp, burning: e.burnT > 0 }; });
  await wait(1.6);
  const f2 = await p.evaluate(() => window.__game.liveEnemies()[0].hp);
  // Tesla gun: one shot, the bolt jumps down the row
  await clear(); await row(4);
  await p.evaluate(() => { const g = window.__game; g.gun = g.makeGun('tesla'); window.__arcs = []; g.on((e) => { if (e.type === 'arc') window.__arcs.push(e.points.length); }); }); await wait(0.1);
  const tes = await p.evaluate(() => { const g = window.__game; g.tryFire(); return { hurt: g.liveEnemies().map((e) => Math.round(e.maxHp - e.hp)), arcs: window.__arcs }; });
  await p.screenshot({ path: OUT + 'tesla.png' });
  // the Reaper: takes every other boss wave, calls runners, enrages at half health
  await clear();
  const boss = await p.evaluate(() => { const g = window.__game, G = g.constructor, j = g.juno; j.z = j.pz = 3;
    g.spawnEnemy('reaper'); const b = g.fighters[g.fighters.length - 1]; b.x = b.px = 0; b.z = b.pz = -2; b.state = 'circle'; b.cooldown = 999; window.__boss = b;
    return { w5: G.roster(5)[0], w10: G.roster(10)[0], w15: G.roster(15)[0], w20: G.roster(20)[0], hp: b.maxHp }; });
  await wait(4.2);
  const summoned = await p.evaluate(() => ({ runners: window.__game.fighters.filter((f) => f.kind === 'runner' && f.summonedBy === window.__boss.uid).length, bar: document.querySelector('#boss .name').textContent, shown: getComputedStyle(document.getElementById('boss')).display !== 'none' }));
  await p.evaluate(() => { const b = window.__boss; b.hp = b.maxHp * 0.45; }); await wait(0.5);
  const enraged = await p.evaluate(() => ({ enraged: !!window.__boss.enraged, banner: document.getElementById('banner').textContent }));
  await p.evaluate(() => { const g = window.__game, j = g.juno, b = window.__boss; window.__input.state.yaw = Math.atan2(b.x - j.x, b.z - j.z); window.__input.state.pitch = 0; }); await wait(0.3);
  await p.screenshot({ path: OUT + 'reaper.png' });
  out.guns = { bought, rev, flame: [f1, f2], tes }; out.reaper = { ...boss, summoned, enraged, errors: errs() };
  if (!(bought.revolver && bought.flamethrower && bought.tesla && bought.pads === 1 && bought.shown === 1)) fail(`new gun pads: ${JSON.stringify(bought)}`);
  if (!(rev.dmg >= 34 && rev.mag === 5)) fail(`revolver: ${JSON.stringify(rev)}`);
  if (!(f1.burning && f1.hp < 200 && f2 < f1.hp - 8)) fail(`flamethrower: ${JSON.stringify([f1, f2])}`);
  if (!(tes.hurt.length === 4 && tes.hurt.every((d) => d > 0) && tes.hurt[0] > tes.hurt[3] && tes.arcs[0] === 4)) fail(`tesla: ${JSON.stringify(tes)}`);
  if (!(boss.w5 === 'grudge' && boss.w10 === 'reaper' && boss.w15 === 'grudge' && boss.w20 === 'reaper')) fail(`boss turns: ${JSON.stringify(boss)}`);
  if (!(summoned.runners >= 2 && summoned.bar === 'THE REAPER' && summoned.shown && enraged.enraged && /ENRAGED/.test(enraged.banner))) fail(`reaper: ${JSON.stringify([summoned, enraged])}`);
  if (out.reaper.errors.length) fail(`guns/boss errors: ${out.reaper.errors}`);
  await p.close();
}

// ---- 7e. RUSH mode: clock, score and multiplier, everything unlocked, ends on time, best score kept ----
if (want('7e')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh&mode=rush');
  await p.waitForFunction(() => window.__game && window.__game.rush);
  const wait = (sec) => p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec || g.phase !== 'playing' ? res() : requestAnimationFrame(f)); f(); }), sec);
  await wait(2.5);
  const start = await p.evaluate(() => { const g = window.__game; return { label: document.getElementById('map-btn').textContent, hud: document.getElementById('wave').textContent, coins: g.juno.coins, tesla: g.unlocked('tesla'), spawned: g.liveEnemies().length, t: g.rush.t }; });
  // two kills in a row: the second is worth double; then the streak runs out
  const kills = await p.evaluate(() => { const g = window.__game, r = g.rush, shoot = () => { const e = g.liveEnemies().find((x) => x.kind === 'crow') || g.liveEnemies()[0]; const pts = window.__config.rush.points[e.kind]; const before = r.score; g.applyShot(e, 9999, false, g.gunDef, 1, { x: e.x, y: 1, z: e.z }); return (r.score - before) / pts; };
    while (g.liveEnemies().length < 2) g.spawnEnemy('crow');
    return { first: shoot(), second: shoot(), mult: r.mult }; });
  await wait(3.4);
  const decayed = await p.evaluate(() => window.__game.rush.mult);
  // the clock runs out
  await p.evaluate(() => { window.__game.rush.t = 0.3; });
  await p.waitForFunction(() => window.__game.phase === 'won', null, { timeout: 20000 });
  await p.waitForSelector('#end.show', { timeout: 20000 });
  await p.waitForTimeout(300);
  const end = await p.evaluate(() => ({ title: document.getElementById('end-title').textContent, sub: document.getElementById('end-sub').textContent, score: window.__game.rush.score, best: Number(localStorage.getItem('rts-rush-best-rooftop')), alive: window.__game.liveEnemies().length }));
  await p.screenshot({ path: OUT + 'rush-end.png' });
  // back to WAVES from the chooser: a normal run starts, guns are locked again
  await p.click('#end-restart'); await p.keyboard.press('KeyM');
  const chooser = await p.evaluate(() => [...document.querySelectorAll('#modes-list button')].map((b) => b.dataset.mode + (b.classList.contains('on') ? '*' : '')));
  await p.click('#modes-list [data-mode="waves"]'); await p.click('#maps-close', { force: true }); await p.waitForTimeout(200);
  const back = await p.evaluate(() => ({ rush: !!window.__game.rush, tesla: window.__game.unlocked('tesla'), label: document.getElementById('map-btn').textContent, saved: window.__profile.data.mode, panel: !document.getElementById('maps').hidden }));
  out.rush = { start, kills, decayed, end, chooser, back, errors: errs() };
  if (!(/RUSH/.test(start.label) && /RUSH 2:5/.test(start.hud) && start.coins === 15 && start.tesla && start.spawned >= 1)) fail(`rush start: ${JSON.stringify(start)}`);
  if (!(kills.first === 1 && kills.second === 2 && kills.mult === 3 && decayed === 1)) fail(`rush multiplier: ${JSON.stringify([kills, decayed])}`);
  if (!(/Time/.test(end.title) && end.sub.includes(`Score ${end.score}`) && /NEW BEST/.test(end.sub) && end.best === end.score && end.score > 0 && end.alive === 0)) fail(`rush end: ${JSON.stringify(end)}`);
  if (!(chooser.includes('rush*') && !back.rush && !back.tesla && /WAVES/.test(back.label) && back.saved === 'waves' && !back.panel)) fail(`mode switch: ${JSON.stringify([chooser, back])}`);
  if (out.rush.errors.length) fail(`rush errors: ${out.rush.errors}`);
  await p.close();
  // the bot plays a whole RUSH run (it may be knocked out: the run must simply end cleanly with a score)
  const q = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const e2 = watch(q);
  await q.goto(PAGE + '?bot=good&speed=6&waves=99&fresh&mode=rush');
  await q.waitForFunction(() => window.__game && window.__game.phase !== 'playing', null, { timeout: 600000 });
  await q.waitForTimeout(500);
  out.rushBot = await q.evaluate(() => ({ phase: window.__game.phase, score: window.__game.rush.score, kills: window.__game.rush.kills, left: Math.round(window.__game.rush.t), bestMult: window.__game.rush.bestMult, banked: !!window.__game.rush.banked }));
  out.rushBot.errors = e2();
  if (!(out.rushBot.score > 1500 && out.rushBot.banked) || out.rushBot.errors.length) fail(`rush bot: ${JSON.stringify(out.rushBot)}`);
  await q.close();
}

// ---- 7f. mouse fixes, zombies from every side, wave twists ----
if (want('7f')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh');
  await p.waitForFunction(() => window.__game && window.__view.zombies.ready, null, { timeout: 60000 });
  const wait = (sec) => p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), sec);
  await p.evaluate(() => { const g = window.__game; g.waveTimer = 999; });
  const st = () => p.evaluate(() => ({ yaw: window.__input.state.yaw, mag: window.__game.gun.mag, locked: window.__input.locked }));
  // (this browser gives no mouse lock, like some embedded views) dragging aims and does not shoot
  // captured mouse: the first click only captures (no shot); movement aims; one huge jump is ignored; the button fires
  await p.mouse.move(640, 360); await p.mouse.down(); await p.mouse.up();
  await p.waitForFunction(() => window.__input.locked, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(150); // capture is not instant
  const a0 = await st();
  const firstClickShots = await p.evaluate(() => window.__config.guns.pistol.mag - window.__game.gun.mag);
  const move = (dx) => p.evaluate((dx) => { window.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: 0 })); return window.__input.state.yaw; }, dx);
  for (let i = 0; i < 5; i++) await move(24);
  const a1 = await st();
  await move(900); const afterJump = (await st()).yaw;
  await p.mouse.down(); await wait(0.6); await p.mouse.up(); await wait(0.1);
  const a2 = await st();
  // not captured (some embedded views refuse it): dragging aims without shooting, a click shoots once, holding still does not
  await p.evaluate(() => { document.exitPointerLock(); window.__view.renderer.domElement.requestPointerLock = undefined; window.__game.gun.mag = 10; window.__game.gun.reloading = 0; });
  await p.waitForTimeout(200);
  await p.mouse.move(640, 360); await p.mouse.down(); await p.mouse.up(); await wait(0.2); // the click that tries to capture
  const b0 = await st();
  await p.mouse.down(); await p.mouse.move(760, 360, { steps: 6 }); await wait(0.2); await p.mouse.up(); await wait(0.2);
  const b1 = await st();
  await p.mouse.move(640, 360); await p.mouse.down(); await p.mouse.up(); await wait(0.3);
  const b2 = await st();
  await p.mouse.down(); await wait(0.8); const b3 = await st(); await p.mouse.up();
  // ] raises the sensitivity and it is remembered
  await p.keyboard.press('BracketRight'); await wait(0.1);
  const sens = await p.evaluate(() => ({ now: window.__input.sens, saved: Number(localStorage.getItem('rts-sens')), banner: document.getElementById('banner').textContent }));
  await p.keyboard.press('BracketLeft');
  out.mouse = { captured: { was: a0.locked, firstClickShots, turned: +(a1.yaw - a0.yaw).toFixed(3), jumpIgnored: afterJump === a1.yaw, shotsHeld: a1.mag - a2.mag },
    free: { was: !b0.locked, dragTurned: +(b1.yaw - b0.yaw).toFixed(3), shotsWhileDragging: b0.mag - b1.mag, shotsOnClick: b1.mag - b2.mag, shotsWhileHeld: b2.mag - b3.mag }, sens };
  const M = out.mouse;
  if (!(M.captured.was && M.captured.firstClickShots === 0 && Math.abs(M.captured.turned) > 0.2 && M.captured.jumpIgnored && M.captured.shotsHeld >= 2)) fail(`mouse (captured): ${JSON.stringify(M.captured)}`);
  if (!(M.free.was && Math.abs(M.free.dragTurned) > 0.2 && M.free.shotsWhileDragging === 0 && M.free.shotsOnClick === 1 && M.free.shotsWhileHeld === 0)) fail(`mouse (not captured): ${JSON.stringify(M.free)}`);
  if (!(sens.now > 1.1 && sens.saved === sens.now && /SENSITIVITY/.test(sens.banner))) fail(`sensitivity: ${JSON.stringify(sens)}`);

  // zombies from every side, from wave 2: never inside anything, never next to Juno, each with a warning arrow
  const sides = await p.evaluate(() => { const g = window.__game, j = g.juno, S = window.__config.sides, r = { n: 0, sides: {}, bad: 0, wave1: 0 };
    g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); j.x = j.px = 0; j.z = j.pz = 0;
    g.waveIndex = 0; for (let i = 0; i < 20; i++) { g.spawnEnemy('crow'); if (g.fighters[g.fighters.length - 1].side) r.wave1++; }
    g.fighters = g.fighters.filter((f) => f.team !== 'enemy');
    g.waveIndex = 7;
    for (let i = 0; i < 60; i++) { g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; if (!e.side) { g.fighters.pop(); continue; }
      r.n++; r.sides[e.side] = (r.sides[e.side] || 0) + 1;
      if (g.penetration(e) > 0.005 || Math.hypot(e.x - j.x, e.z - j.z) < S.minDist || g.penetration({ x: e.entryX, z: e.entryZ, radius: e.radius }) > 0.005) r.bad++;
      if (i > 3) g.fighters.pop(); }
    return r; });
  await wait(0.3);
  sides.arrows = await p.locator('#warns i').count();
  await p.screenshot({ path: OUT + 'side-arrows.png' });
  out.sides = sides;
  if (!(sides.wave1 === 0 && sides.n >= 15 && Object.keys(sides.sides).length === 3 && sides.bad === 0 && sides.arrows >= 1)) fail(`side spawns: ${JSON.stringify(sides)}`);

  // twists: wave 3 gets one; each does what it says; it ends with the wave
  const tw = await p.evaluate(() => { const g = window.__game, j = g.juno, C = window.__config, r = {};
    g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); g.coins = [];
    window.__tw = []; g.on((e) => { if (e.type === 'twist') window.__tw.push(e.twist); });
    g.startWave(1); r.wave2 = g.twist; g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); g.queue = [];
    g.startWave(2); r.wave3 = g.twist; r.chip = document.getElementById('twist').textContent; g.startWave(4); r.wave5boss = g.twist;
    g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); g.queue = []; g.waveActive = false; g.waveTimer = 999; g.waveIndex = 2;
    const base = C.enemies.crow.health * (1 + C.waves.healthGrowth * 2);
    g.twist = 'glass'; g.spawnEnemy('crow'); const e = g.fighters.pop(); r.glass = { hp: e.maxHp, base: Math.round(base), dmg: e.dmgMul };
    g.twist = 'gold'; g.coins = []; g.dropCoins(0, 0, 3); r.gold = g.coins.length; g.coins = [];
    g.twist = 'heads'; r.heads = [C.twists.list.heads.head, C.twists.list.heads.body];
    g.twist = 'fog'; return r; });
  await wait(2.5);
  tw.fogFar = await p.evaluate(() => Math.round(window.__view.scene.fog.far));
  await p.screenshot({ path: OUT + 'twist-fog.png' });
  // MOON JUMP: much higher than a normal jump (about 1 m)
  await p.evaluate(() => { const g = window.__game; g.twist = 'moon'; g.juno.x = g.juno.px = 0; g.juno.z = g.juno.pz = 0; window.__peak = 0; g.on(() => {}); });
  await p.keyboard.press('Space');
  for (let i = 0; i < 14; i++) { await wait(0.15); await p.evaluate(() => { window.__peak = Math.max(window.__peak, window.__game.juno.y); }); }
  tw.moonPeak = await p.evaluate(() => +window.__peak.toFixed(2));
  await p.evaluate(() => { window.__game.twist = null; });
  out.twists = tw; out.twists.errors = errs();
  if (!(tw.wave2 === null && tw.wave3 && tw.chip && tw.wave5boss === null)) fail(`twist picking: ${JSON.stringify(tw)}`);
  if (!(Math.abs(tw.glass.hp - tw.glass.base / 2) <= 1 && tw.glass.dmg > 2 && tw.gold === 9 && tw.fogFar < 20 && tw.moonPeak > 2.2)) fail(`twist effects: ${JSON.stringify(tw)}`);
  if (tw.errors.length) fail(`mouse/sides/twists errors: ${tw.errors}`);
  await p.close();
}

// ---- 7g. the five ideas: Screamer, supply crate, mystery box, Grudge's charge, perks; and the lobby ----
if (want('7g')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh&map=graveyard'); // room to charge
  await p.waitForFunction(() => window.__game && window.__view.zombies.ready, null, { timeout: 60000 });
  const wait = (sec) => p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), sec);
  const clear = (x = 0, z = 3) => p.evaluate(([x, z]) => { const g = window.__game, j = g.juno; g.waveTimer = 999; g.waveIndex = 0; g.closeOffer(); g.crate = null; g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); j.x = j.px = x; j.z = j.pz = z; j.hp = j.maxHp; j.invuln = 0; j.kx = j.kz = 0; j.state = 'idle'; window.__input.state.yaw = Math.PI; }, [x, z]);
  await p.evaluate(() => { window.__evs = []; window.__game.on((e) => window.__evs.push(e)); });
  const put = (kind, x, z) => p.evaluate(([kind, x, z]) => { const g = window.__game; g.spawnEnemy(kind); const e = g.fighters[g.fighters.length - 1]; e.x = e.px = x; e.z = e.pz = z; e.state = 'circle'; e.cooldown = 999; e.side = null; return e.uid; }, [kind, x, z]);
  const of = (uid) => p.evaluate((uid) => { const e = window.__game.fighters.find((f) => f.uid === uid); return e && { hp: e.hp, maxHp: e.maxHp, buffed: !!e.buffed, state: e.state, token: e.token, x: e.x, z: e.z, charge: e.charge && e.charge.phase }; }, uid);

  // 1. Screamer: heals and speeds up zombies near it, not far ones; stops when it is dead
  await clear();
  const scr = await put('screamer', 0, -4), nearZ = await put('crow', 1.5, -4), farZ = await put('crow', 9, 5);
  await p.evaluate(([a, b]) => { for (const u of [a, b]) { const e = window.__game.fighters.find((f) => f.uid === u); e.hp = 10; } }, [nearZ, farZ]);
  await wait(1.2);
  const s1 = { near: await of(nearZ), far: await of(farZ), scr: await of(scr) };
  await p.evaluate((u) => { const g = window.__game, e = g.fighters.find((f) => f.uid === u); g.applyShot(e, 999, false, g.gunDef, 1, { x: e.x, y: 1, z: e.z }); }, scr);
  await wait(0.3);
  const s2 = await of(nearZ);
  const roster5 = await p.evaluate(() => { let n = 0; for (let i = 0; i < 20; i++) if (window.__game.constructor.roster(6).includes('screamer')) n++; return n; });
  out.screamer = { s1, afterDeath: s2.buffed, roster5 };
  if (!(s1.near.buffed && s1.near.hp > 13 && !s1.far.buffed && s1.far.hp === 10 && !s1.scr.token && !s2.buffed && roster5 === 20)) fail(`screamer: ${JSON.stringify(out.screamer)}`);

  // 2. supply crate: lands away from Juno; standing next to it for 4 s opens it; walking off lets the progress fall
  await clear();
  const crate = await p.evaluate(() => { const g = window.__game, j = g.juno; g.dropCrate(); const c = g.crate; return { dist: Math.hypot(c.x - j.x, c.z - j.z), free: g.penetration({ x: c.x, z: c.z, radius: 1 }) <= 0 }; });
  await p.evaluate(() => { const g = window.__game, j = g.juno; j.x = j.px = g.crate.x + 1.2; j.z = j.pz = g.crate.z; if (g.penetration(j) > 0) { j.x = j.px = g.crate.x - 1.2; } });
  await wait(2); const half = await p.evaluate(() => window.__game.crate.progress);
  await p.screenshot({ path: OUT + 'crate.png' });
  const beforeLeaving = await p.evaluate(() => { const g = window.__game, j = g.juno; j.sx = j.x; j.x = j.px = j.x + 6 > 9 ? j.x - 6 : j.x + 6; return g.crate.progress; }); await wait(1);
  const fell = await p.evaluate(() => window.__game.crate.progress);
  await p.evaluate(() => { const g = window.__game, j = g.juno; j.x = j.px = j.sx; j.coins = 0; }); await wait(4.4);
  const opened = await p.evaluate(() => ({ gone: !window.__game.crate, prize: (window.__evs.find((e) => e.type === 'crateOpen') || {}).prize }));
  out.crate = { ...crate, half: +half.toFixed(2), before: +beforeLeaving.toFixed(2), fell: +fell.toFixed(2), opened };
  if (!(crate.dist >= 5 && crate.free && half > 0.4 && half < 0.6 && fell < beforeLeaving && opened.gone && opened.prize)) fail(`crate: ${JSON.stringify(out.crate)}`);

  // 3. mystery box: 15 coins for a random gun; a jackpot comes fully upgraded
  await clear();
  const myst = await p.evaluate(() => { const g = window.__game, j = g.juno, L = window.__layout, r = {}; g.gun = g.makeGun('pistol'); g.gunUps = {};
    j.x = j.px = L.MYSTERY_PAD.x; j.z = j.pz = L.MYSTERY_PAD.z; j.coins = 10; r.poor = g.tryMystery(); j.coins = 40;
    r.ok = g.tryMystery(); r.gun = g.gun.id; r.coins = j.coins; window.__config.mystery.jackpot = 1; g.tryMystery(); r.jackGun = g.gun.id; r.jackUps = g.gunUps[g.gun.id]; window.__config.mystery.jackpot = 0.1;
    r.onPad = g.onPad(j, L.MYSTERY_PAD) && g.penetration(j) <= 0; return r; });
  await p.evaluate(() => { window.__game.juno.coins = 40; }); await wait(0.2); myst.prompt = await p.textContent('#pad-prompt');
  out.mystery = myst;
  if (!(!myst.poor && myst.ok && myst.gun !== 'pistol' && myst.coins === 25 && myst.jackUps === 2 && myst.jackGun !== myst.gun && myst.onPad && /random gun/.test(myst.prompt))) fail(`mystery box: ${JSON.stringify(myst)}`);

  // 5. perks: E at the machine opens the menu (the run waits); each perk does what it says
  await clear();
  await p.evaluate(() => { const g = window.__game, j = g.juno, L = window.__layout; j.x = j.px = L.PERK_PAD.x; j.z = j.pz = L.PERK_PAD.z; j.coins = 200; g.gun = g.makeGun('pistol'); });
  await wait(0.2); await p.keyboard.press('KeyE'); await p.waitForSelector('#perks:not([hidden])');
  const t0 = await p.evaluate(() => window.__game.time); await p.waitForTimeout(400);
  const paused = (await p.evaluate(() => window.__game.time)) === t0;
  const before = await p.evaluate(() => ({ maxHp: window.__game.juno.maxHp, reload: window.__game.gunDef.reload, dashes: window.__game.maxDashes }));
  for (const id of ['reload', 'dash', 'tough', 'magnet', 'revive']) await p.click(`#perks-list [data-perk="${id}"]`);
  await p.screenshot({ path: OUT + 'perks.png' });
  await p.click('#perks-close'); await wait(0.2);
  const perks = await p.evaluate(() => { const g = window.__game, j = g.juno, r = { maxHp: j.maxHp, reload: g.gunDef.reload, dashes: g.maxDashes, magnet: window.__config.coins.magnetRadius, coins: j.coins, chips: document.querySelectorAll('#perk-chips span').length, pips: document.querySelectorAll('#dash-pips i').length };
    g.hurtJuno(999, { vx: 1, vz: 0, push: 1, owner: 0 }); r.revived = { hp: j.hp, phase: g.phase }; j.invuln = 0; j.state = 'idle';
    g.hurtJuno(999, { vx: 1, vz: 0, push: 1, owner: 0 }); r.second = g.phase; return r; });
  out.perks = { paused, before, perks };
  if (!(paused && perks.maxHp === before.maxHp + 40 && Math.abs(perks.reload - before.reload * 0.6) < 0.01 && perks.dashes === before.dashes + 1 && perks.magnet === 6 && perks.coins === 200 - 96 && perks.chips === 5 && perks.pips === 3 && perks.revived.hp === 50 && perks.revived.phase === 'playing' && perks.second === 'lost')) fail(`perks: ${JSON.stringify(out.perks)}`);

  // 4. Grudge's charge: standing still gets you run over; stepping aside makes him crash and stun himself
  await p.evaluate(() => window.__game.reset());
  await clear(0, 5);
  const g1 = await put('grudge', 0, -4);
  await p.evaluate((u) => { const e = window.__game.fighters.find((f) => f.uid === u); e.chargeT = 0; e.cooldown = 0; window.__evs.length = 0; }, g1);
  await wait(0.5);
  const warned = await p.evaluate(() => ({ warn: window.__evs.some((e) => e.type === 'chargeWarn'), banner: document.getElementById('banner').textContent }));
  await p.screenshot({ path: OUT + 'charge.png' });
  await wait(2.2);
  const ranOver = await p.evaluate(() => ({ hp: window.__game.juno.hp, state: window.__game.juno.state }));
  await p.evaluate(() => window.__game.reset());
  await clear(0, 5);
  const g2 = await put('grudge', 0, -1); // 6 m from Juno, 8.7 m from the south wall: a miss ends in the wall
  await p.evaluate((u) => { const e = window.__game.fighters.find((f) => f.uid === u); e.chargeT = 0; e.cooldown = 0; window.__evs.length = 0; }, g2);
  await p.waitForFunction((u) => { const e = window.__game.fighters.find((f) => f.uid === u); return e.charge && e.charge.phase === 'run'; }, g2, { timeout: 20000 });
  await p.evaluate(() => { const j = window.__game.juno; j.x = j.px = 6; }); // step well out of the lane
  await p.waitForFunction(() => window.__evs.some((e) => e.type === 'chargeCrash'), null, { timeout: 20000 }).catch(() => {});
  const crash = await p.evaluate((u) => { const g = window.__game, e = g.fighters.find((f) => f.uid === u), hp0 = e.hp; g.applyShot(e, 20, false, g.gunDef, 1, { x: e.x, y: 1, z: e.z }); return { phase: e.charge && e.charge.phase, took: hp0 - e.hp, junoHp: g.juno.hp, crashed: window.__evs.some((x) => x.type === 'chargeCrash') }; }, g2);
  out.charge = { warned, ranOver, crash };
  if (!(warned.warn && /CHARGES/.test(warned.banner) && ranOver.hp <= 74 && crash.crashed && crash.phase === 'stun' && crash.took === 30 && crash.junoHp === 100)) fail(`grudge charge: ${JSON.stringify(out.charge)}`);
  out.ideasErrors = errs();
  if (out.ideasErrors.length) fail(`five ideas errors: ${out.ideasErrors}`);
  await p.close();

  // the lobby: opens on launch with the run waiting; PLAY starts it; M brings it back as RESUME
  const q = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const e2 = watch(q);
  await q.goto(PAGE);
  await q.waitForFunction(() => window.__game && window.__lobby);
  const lobby = await q.evaluate(() => ({ open: window.__lobby.open, shown: !document.getElementById('maps').hidden, title: document.querySelector('#maps h1').textContent, modes: document.querySelectorAll('#modes-list button').length, maps: document.querySelectorAll('#maps-list button').length, play: document.getElementById('maps-close').textContent, level: document.getElementById('lobby-level').textContent }));
  await q.waitForTimeout(600);
  const waiting = await q.evaluate(() => window.__game.time);
  await q.screenshot({ path: OUT + 'lobby.png' });
  await q.click('#modes-list [data-mode="rush"]');
  const picked = await q.evaluate(() => ({ stillOpen: window.__lobby.open, rush: !!window.__game.rush }));
  await q.click('#maps-close', { force: true }); await q.waitForTimeout(2000);
  const playing = await q.evaluate(() => ({ open: window.__lobby.open, time: window.__game.time }));
  await q.keyboard.press('KeyM'); await q.waitForTimeout(100);
  const again = await q.evaluate(() => ({ open: window.__lobby.open, play: document.getElementById('maps-close').textContent }));
  await q.click('#lobby-armory'); const armoryOpen = await q.isVisible('#armory');
  out.lobby = { lobby, waiting, picked, playing, again, armoryOpen, errors: e2() };
  if (!(lobby.open && lobby.shown && /ROOFTOP/.test(lobby.title) && lobby.modes === 5 && lobby.maps === 6 && lobby.play === 'PLAY' && waiting === 0 && picked.stillOpen && picked.rush && !playing.open && playing.time > 0.2 && again.open && again.play === 'RESUME' && armoryOpen)) fail(`lobby: ${JSON.stringify(out.lobby)}`);
  if (out.lobby.errors.length) fail(`lobby errors: ${out.lobby.errors}`);
  await q.close();
}

// ---- 7h. levels 16 to 30, BOSS RUSH and GUN GAME ----
if (want('7h')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh');
  await p.waitForFunction(() => window.__game && window.__profile);
  // level 15 is no longer the cap; 30 is; the new unlocks arrive on the way and work
  const lv = await p.evaluate(() => { const P = window.__profile, g = window.__game, r = {};
    P.data.level = 15; P.data.xp = 0; P.add(99999, 'test'); r.cap = P.level; r.xpAtCap = P.xp;
    r.equip = [P.equip('pistol', 'skin', 'king'), P.equip('pistol', 'barrel', 'heavy'), P.equip('pistol', 'mag', 'drum'), P.equip('pistol', 'sight', 'holo')];
    g.reset(); const base = window.__config.guns.pistol, d = g.defFor('pistol'); // (a level 30 run starts with an SMG in hand)
    r.gun = { dmg: +(d.damage / base.damage).toFixed(2), mag: d.mag, spread: +(d.spread / base.spread).toFixed(2) };
    r.dashes = g.maxDashes; g.coins = []; g.dropCoins(0, 0, 4); r.coins = g.coins.length; g.coins = [];
    g.juno.hp = 50; return r; });
  await p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; g.waveTimer = 999; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), 2);
  lv.regen = await p.evaluate(() => +window.__game.juno.hp.toFixed(1));
  await p.keyboard.press('KeyG'); await p.waitForTimeout(300);
  lv.skinsShown = await p.locator('#armory .skin').count(); lv.locked = await p.locator('#armory .skin.locked').count();
  await p.screenshot({ path: OUT + 'armory-30.png' });
  out.levels = lv;
  if (!(lv.cap === 30 && lv.xpAtCap === 0 && lv.equip.every(Boolean) && lv.gun.dmg === 1.25 && lv.gun.mag === 20 && lv.gun.spread === 0.7 && lv.dashes === 3 && lv.coins === 5 && lv.regen > 51.5 && lv.skinsShown === 18 && lv.locked === 0)) fail(`levels: ${JSON.stringify(lv)}`);
  await p.close();

  // BOSS RUSH: bosses take turns, then both; guns unlocked; its own best wave
  const q = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const e2 = watch(q);
  await q.goto(PAGE + '?fresh&mode=boss');
  await q.waitForFunction(() => window.__game && window.__game.mode === 'boss');
  await q.waitForFunction(() => window.__game.liveEnemies().length > 0, null, { timeout: 20000 });
  const boss = await q.evaluate(() => { const g = window.__game, G = g.constructor; return { w1: G.roster(1), w2: G.roster(2), w4: G.roster(4), live: g.liveEnemies().map((e) => e.kind), coins: g.juno.coins, minigun: g.unlocked('minigun'), key: G.bestKey, twist: g.twist, label: document.getElementById('map-btn').textContent }; });
  out.bossRush = { ...boss, errors: e2() };
  if (!(boss.w1.join() === 'grudge' && boss.w2[0] === 'reaper' && boss.w2.includes('runner') && boss.w4.slice(0, 2).join() === 'grudge,reaper' && boss.live.includes('grudge') && boss.coins === 30 && boss.minigun && /boss/.test(boss.key) && /BOSS RUSH/.test(boss.label)) || out.bossRush.errors.length) fail(`boss rush: ${JSON.stringify(out.bossRush)}`);
  await q.close();

  // GUN GAME: 5 kills hand over the next gun; the last kill with the last gun wins and the time is kept
  const r = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const e3 = watch(r);
  await r.goto(PAGE + '?fresh&mode=gungame');
  await r.waitForFunction(() => window.__game && window.__game.gg);
  const kill = (n) => r.evaluate((n) => { const g = window.__game; for (let i = 0; i < n && g.phase === 'playing'; i++) { g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; g.applyShot(e, 9999, false, g.gunDef, 1, { x: e.x, y: 1, z: e.z }); } }, n);
  const gg0 = await r.evaluate(() => ({ gun: window.__game.gun.id, canBuy: window.__game.unlocked('smg'), coins: window.__game.juno.coins }));
  await kill(4); const gg1 = await r.evaluate(() => window.__game.gun.id);
  await kill(1); const gg2 = await r.evaluate(() => ({ gun: window.__game.gun.id, reserve: window.__game.gun.reserve, hud: document.getElementById('wave').textContent }));
  await r.waitForTimeout(700);
  await kill(5 * 11 - 1); const gg3 = await r.evaluate(() => ({ gun: window.__game.gun.id, phase: window.__game.phase }));
  await kill(1);
  await r.waitForSelector('#end.show', { timeout: 20000 }); await r.waitForTimeout(300);
  const gg4 = await r.evaluate(() => ({ phase: window.__game.phase, title: document.getElementById('end-title').textContent, sub: document.getElementById('end-sub').textContent, best: Number(localStorage.getItem('rts-gg-best-rooftop')) }));
  await r.screenshot({ path: OUT + 'gungame-end.png' });
  out.gunGame = { gg0, gg1, gg2, gg3, gg4, errors: e3() };
  const ggChecks = { start: gg0.gun === 'pistol' && !gg0.canBuy, fourKills: gg1 === 'pistol', fifthKill: gg2.gun === 'revolver', ammo: gg2.reserve === Infinity || gg2.reserve === null, hud: gg2.hud.includes('gun 2/12'),
    lastGun: gg3.gun === 'minigun' && gg3.phase === 'playing', won: gg4.phase === 'won', title: /Gun master/.test(gg4.title), sub: /All 12 guns/.test(gg4.sub), best: gg4.best > 0, noErrors: !out.gunGame.errors.length };
  if (Object.values(ggChecks).includes(false)) fail(`gun game: ${JSON.stringify(ggChecks)} ${JSON.stringify(out.gunGame)}`);
  await r.close();
}

// ---- 7i. two gun slots ----
if (want('7i')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh');
  await p.waitForFunction(() => window.__game);
  const wait = (sec) => p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), sec);
  const st = () => p.evaluate(() => { const g = window.__game; return { hand: g.gun.id, other: g.otherGun ? g.otherGun.id : null, hud: document.getElementById('ammo-other').textContent, name: document.getElementById('ammo-name').textContent }; });
  const buy = (w) => p.evaluate((w) => { const g = window.__game, j = g.juno; g.waveTimer = 999; g.wavesCleared = 9; j.coins = 99; g.buyGun(w); }, w);
  await p.evaluate(() => { window.__game.waveTimer = 999; });
  const s0 = await st();
  await p.keyboard.press('KeyX'); await wait(0.1); const s0x = await st();           // nothing to swap to yet
  await buy('smg'); await wait(0.1); const s1 = await st();                           // fills the empty slot, comes to hand
  await p.keyboard.press('KeyX'); await wait(0.1); const s2 = await st();             // back to the pistol
  const cool = await p.evaluate(() => { const g = window.__game; g.swapGun(); const c = g.gun.cooldown > 0; g.swapGun(); return c; });                // a moment before it can fire
  await p.keyboard.press('Digit2'); await wait(0.1); const s3 = await st();           // by number
  await p.keyboard.press('Digit1'); await wait(0.5);
  await buy('shotgun'); await wait(0.1); const s4 = await st();                       // both slots full: replaces the one in hand (the pistol)
  await p.evaluate(() => { const g = window.__game; g.gun.mag = 0; g.gun.reserve = 0; }); await wait(0.2); const s5 = await st(); // shotgun dry: dropped, SMG comes up
  await p.evaluate(() => { const g = window.__game; g.gun.mag = 0; g.gun.reserve = 0; }); await wait(0.2); const s6 = await st(); // SMG dry too: back to the pistol
  // the mouse wheel: down = slot 2, up = slot 1; several events from one scroll do not flip back and forth
  await p.evaluate(() => { const g = window.__game; g.slots = [g.makeGun('pistol'), g.makeGun('smg')]; g.active = 0; });
  await p.mouse.move(640, 360);
  const w = [];
  for (let i = 0; i < 4; i++) await p.mouse.wheel(0, 60);
  await wait(0.4); w.push((await st()).hand);
  for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -60);
  await wait(0.4); w.push((await st()).hand);
  out.twoGuns = { s0, s0x, s1, s2, cool, s3, s4, s5, s6, wheel: w, errors: errs() };
  if (w.join() !== 'smg,pistol') fail(`mouse wheel: ${JSON.stringify(w)}`);
  const ok = s0.hand === 'pistol' && s0.other === null && s0x.hand === 'pistol' && s1.hand === 'smg' && s1.other === 'pistol' && /PISTOL/.test(s1.hud) && /SMG/.test(s1.name)
    && s2.hand === 'pistol' && s2.other === 'smg' && cool && s3.hand === 'smg' && s4.hand === 'shotgun' && s4.other === 'smg' && s5.hand === 'smg' && s5.other === null && s6.hand === 'pistol' && s6.other === null;
  if (!ok || out.twoGuns.errors.length) fail(`two guns: ${JSON.stringify(out.twoGuns)}`);
  await p.close();
}

// ---- 7j. the gun store menu, and the assault rifle, crossbow and cryo gun ----
if (want('7j')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh');
  await p.waitForFunction(() => window.__game && window.__view.zombies.ready, null, { timeout: 60000 });
  const wait = (sec) => p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), sec);
  // E at the rack opens the store; the run waits; locked guns say which wave; buying fills the second slot
  await p.evaluate(() => { const g = window.__game, j = g.juno, pad = window.__layout.WEAPON_PADS[0]; g.waveTimer = 999; j.coins = 40; j.x = j.px = pad.x; j.z = j.pz = pad.z; });
  await wait(0.2);
  const prompt = await p.textContent('#pad-prompt');
  await p.keyboard.press('KeyE'); await p.waitForSelector('#guns:not([hidden])');
  const t0 = await p.evaluate(() => window.__game.time); await p.waitForTimeout(400);
  const store = await p.evaluate((t0) => ({ paused: window.__game.time === t0, items: document.querySelectorAll('#guns-list button').length, smgOpen: !document.querySelector('[data-gun="smg"]').disabled,
    minigun: document.querySelector('[data-gun="minigun"]').textContent, minigunLocked: document.querySelector('[data-gun="minigun"]').disabled }), t0);
  await p.screenshot({ path: OUT + 'gun-store.png' });
  await p.click('#guns-list [data-gun="smg"]');
  const afterBuy = await p.evaluate(() => ({ hand: window.__game.gun.id, other: window.__game.otherGun.id, coins: window.__game.juno.coins, held: document.querySelector('[data-gun="smg"]').className, label: document.querySelector('[data-gun="smg"]').textContent }));
  await p.evaluate(() => { window.__game.gun.reserve = 5; }); await p.click('#guns-list [data-gun="smg"]'); // buying a gun you carry refills it
  const refill = await p.evaluate(() => ({ reserve: window.__game.gun.reserve, coins: window.__game.juno.coins, slots: window.__game.slots.filter(Boolean).length }));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const closed = await p.evaluate(() => document.getElementById('guns').hidden);
  // the three new guns
  const clear = () => p.evaluate(() => { const g = window.__game, j = g.juno; g.waveTimer = 999; g.waveIndex = 0; g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); j.x = j.px = 0; j.z = j.pz = 1; window.__input.state.yaw = Math.PI; window.__input.state.pitch = -0.15; });
  const row = (n) => p.evaluate((n) => { const g = window.__game, j = g.juno; for (let i = 0; i < n; i++) { g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; e.x = e.px = 0; e.z = e.pz = j.z - 3 - i * 1.5; e.state = 'circle'; e.cooldown = 999; e.hp = e.maxHp = 200; e.side = null; } }, n);
  await clear();
  await p.evaluate(() => { window.__game.gun = window.__game.makeGun('crossbow'); }); await wait(0.1);
  // placed and shot in the same instant: left alone, the zombies strafe out of the line
  const xbow = await p.evaluate(() => { const g = window.__game, j = g.juno; for (let i = 0; i < 3; i++) { g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; e.x = e.px = 0; e.z = e.pz = j.z - 3 - i * 1.5; e.state = 'circle'; e.hp = e.maxHp = 200; e.side = null; }
    g.tryFire(); return g.liveEnemies().map((e) => [e.maxHp - e.hp, e.state]); });
  await clear(); await row(1);
  await p.evaluate(() => { window.__game.gun = window.__game.makeGun('cryo'); }); await wait(0.1);
  await p.evaluate(() => { const g = window.__game; for (const e of g.liveEnemies()) e.x = e.px = g.juno.x; }); /* back in line: they strafe while a slow machine catches up */ await p.keyboard.down('KeyF'); await wait(0.4); await p.keyboard.up('KeyF');
  const cryo = await p.evaluate(() => { const g = window.__game, e = g.liveEnemies()[0]; e.state = 'approach'; e.nextAttack = 'crowJab'; e.token = true; e.cooldown = 0; return { chilled: e.chillT > 0, mul: e.chillMul }; });
  await wait(0.5);
  cryo.speed = await p.evaluate(() => +window.__game.liveEnemies()[0].speedNow.toFixed(2));
  await clear(); await row(1);
  await p.evaluate(() => { window.__game.gun = window.__game.makeGun('assault'); }); await wait(0.1);
  await p.evaluate(() => { const g = window.__game; for (const e of g.liveEnemies()) e.x = e.px = g.juno.x; }); /* back in line: they strafe while a slow machine catches up */ await p.keyboard.down('KeyF'); await wait(1); await p.keyboard.up('KeyF');
  const ar = await p.evaluate(() => ({ shots: 30 - window.__game.gun.mag, dealt: 200 - window.__game.liveEnemies()[0].hp }));
  const tabs = await p.evaluate(() => Object.keys(window.__config.guns).length);
  out.gunStore = { prompt, store, afterBuy, refill, closed, xbow, cryo, ar, tabs, errors: errs() };
  const S = out.gunStore;
  if (!(/GUN STORE/.test(prompt) && store.paused && store.items === 11 && store.smgOpen && store.minigunLocked && /wave 9/.test(store.minigun) && afterBuy.hand === 'smg' && afterBuy.other === 'pistol' && afterBuy.coins === 32 && /held/.test(afterBuy.held) && /REFILL/.test(afterBuy.label) && refill.reserve === 120 && refill.coins === 24 && refill.slots === 2 && closed)) fail(`gun store: ${JSON.stringify(S)}`);
  if (!(xbow.length === 3 && xbow.every(([d, st]) => d >= 80 && st === 'knocked_down'))) fail(`crossbow: ${JSON.stringify(xbow)}`);
  if (!(cryo.chilled && cryo.mul === 0.4 && cryo.speed > 0.3 && cryo.speed < 1.5)) fail(`cryo gun: ${JSON.stringify(cryo)}`);
  if (!(ar.shots >= 6 && ar.shots <= 10 && ar.dealt >= 26 && tabs === 12 /* the target strafes, so not every shot lands */)) fail(`assault rifle: ${JSON.stringify([ar, tabs])}`);
  if (S.errors.length) fail(`gun store errors: ${S.errors}`);
  await p.close();
}

// ---- 7k. feel: radar, damage arcs and numbers, kill streaks, low health, settings ----
if (want('7k')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?fresh');
  await p.waitForFunction(() => window.__game && window.__feel && window.__view.zombies.ready, null, { timeout: 60000 });
  const wait = (sec) => p.evaluate((sec) => new Promise((res) => { const g = window.__game, t0 = g.time; const f = () => (g.time - t0 >= sec ? res() : requestAnimationFrame(f)); f(); }), sec);
  // zombies ahead, behind and to the right show on the radar where they are
  await p.evaluate(() => { const g = window.__game, j = g.juno; g.waveTimer = 999; g.waveIndex = 0; g.fighters = g.fighters.filter((f) => f.team !== 'enemy'); j.x = j.px = 0; j.z = j.pz = 0; window.__input.state.yaw = Math.PI;
    for (const [x, z] of [[0, -5], [0, 4], [4, 0]]) { g.spawnEnemy('crow'); const e = g.fighters[g.fighters.length - 1]; e.x = e.px = x; e.z = e.pz = z; e.state = 'circle'; e.cooldown = 999; e.side = null; e.speedHold = true; } });
  await wait(0.15);
  const radar = await p.evaluate(() => { const c = document.getElementById('radar'), x = c.getContext('2d'), R = c.width / 2, k = (R - 6) / 14;
    const red = (px, py) => { const d = x.getImageData(Math.round(px) - 3, Math.round(py) - 3, 7, 7).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 120 && d[i + 2] < 120) n++; return n > 3; };
    const g = window.__game, j = g.juno, es = g.liveEnemies(), at = (e) => { const a = window.__feel.bearing(e.x, e.z), dd = Math.hypot(e.x - j.x, e.z - j.z) * k; return red(R + Math.sin(a) * dd, R - Math.cos(a) * dd); };
    // facing north (-z): the zombie at z -5 is ahead (up), z +4 behind (down), and x +4 is to the west of north-facing... the bearing says which side
    return { dots: es.map(at), ahead: +window.__feel.bearing(0, -5).toFixed(2), behind: +Math.abs(window.__feel.bearing(0, 4)).toFixed(2), side: +window.__feel.bearing(4, 0).toFixed(2) }; });
  // hurt from behind: a damage arc appears; low health turns the edge red
  await p.evaluate(() => { const g = window.__game, j = g.juno, e = g.liveEnemies().find((f) => f.z > 3); j.invuln = 0; g.hurtJuno(75, { vx: 0, vz: -1, push: 0.1, owner: e.uid }); });
  await wait(0.2);
  const hurt = await p.evaluate(() => ({ arcs: document.querySelectorAll('#arcs i').length, low: document.getElementById('lowhp').classList.contains('show'), hp: window.__game.juno.hp }));
  await p.screenshot({ path: OUT + 'feel.png' });
  // three quick kills: damage numbers, and a streak callout
  await p.evaluate(() => { const g = window.__game; const side = g.liveEnemies().find((e) => e.x > 2); if (side) { side.x = side.px = 2; side.z = side.pz = -5; } /* the one at the screen edge comes into view, or its number is sometimes not drawn */ for (const e of g.liveEnemies()) g.applyShot(e, 999, false, g.gunDef, 1, { x: e.x, y: 1.2, z: e.z }); });
  await wait(0.35);
  const kills = await p.evaluate(() => ({ streak: document.getElementById('streak').textContent, shown: document.getElementById('streak').classList.contains('show'), numbers: document.querySelectorAll('.pop.dmg').length }));
  // settings in the lobby change the game and are remembered
  await p.keyboard.press('KeyM'); await p.waitForSelector('#maps:not([hidden])');
  await p.evaluate(() => { for (const [id, v] of [['set-sens', 1.8], ['set-fov', 90], ['set-vol', 0.25]]) { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); } });
  const set = await p.evaluate(() => ({ sens: window.__input.sens, fov: window.__config.fps.fov, vol: window.__view.sfx.volume, label: document.getElementById('set-fov-val').textContent, saved: JSON.parse(localStorage.getItem('rts-settings')) }));
  await p.screenshot({ path: OUT + 'settings.png' });
  await p.click('#maps-close', { force: true }); await wait(0.3);
  const fovNow = await p.evaluate(() => window.__view.camera.fov);
  out.feel = { radar, hurt, kills, set, fovNow, errors: errs() };
  const F = out.feel;
  if (!(radar.dots.every(Boolean) && radar.ahead === 0 && radar.behind > 3 && Math.abs(Math.abs(radar.side) - 1.57) < 0.02)) fail(`radar: ${JSON.stringify(radar)}`);
  if (!(hurt.arcs === 1 && hurt.low && hurt.hp === 25)) fail(`damage arc / low health: ${JSON.stringify(hurt)}`);
  if (!(kills.streak === 'TRIPLE KILL' && kills.shown && kills.numbers >= 2 /* the third zombie is behind the camera: no number is drawn there */)) fail(`streak / numbers: ${JSON.stringify(kills)}`);
  if (!(set.sens === 1.8 && set.fov === 90 && set.vol === 0.25 && set.label === '90°' && set.saved.fov === 90 && Math.abs(fovNow - 90) < 1)) fail(`settings: ${JSON.stringify([set, fovNow])}`);
  if (F.errors.length) fail(`feel errors: ${F.errors}`);
  await p.close();
}

// ---- 8. the good bot plays 6 waves (wave 5 is the boss), buying guns, upgrades and deals ----
if (want('8')) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = watch(p);
  await p.goto(PAGE + '?bot=good&speed=6&waves=6&fresh');
  await p.waitForFunction(() => window.__botReport && window.__botReport.done, null, { timeout: 600000 });
  out.bot = await p.evaluate(() => ({ result: window.__botReport.result, waves: window.__botReport.wavesCleared, upgrades: window.__game.gunUps }));
  out.bot.errors = errs();
  if (out.bot.waves < 6) fail(`bot cleared only ${out.bot.waves} waves`);
  if (out.bot.errors.length) fail(`bot run errors: ${out.bot.errors}`);
}

await browser.close();
console.log(JSON.stringify(out, null, 1));
console.log(failed ? '\nSOME CHECKS FAILED' : '\nALL CHECKS PASSED');
process.exit(failed ? 1 : 0);
