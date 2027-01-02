// BOT BATTLE and the hero, on the one-file page: node tests/run-bots-tests.mjs (after `npm run build:single`)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL0 = new URL('../dist-single/wrapped.html', import.meta.url).href;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0; const ok = (n, c, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}  ${typeof x === 'string' ? x : JSON.stringify(x)}`); if (!c) bad++; };
const errors = [];
const open = async (q) => { const p = await browser.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && !/fonts|net::ERR/.test(m.text()) && errors.push(m.text().slice(0, 300))); await p.goto(URL0 + q); await p.waitForFunction(() => window.__game && window.__view, null, { timeout: 60000 }); return p; };

const p = await open('?nolobby&fresh&mode=bots');
const r = await p.evaluate(() => { const G = __game.constructor, out = {}; for (const n of [1, 2, 4, 5, 8, 10]) out[n] = G.roster(n); return { out, mode: __game.mode, modes: Object.keys(__modes) }; });
const all = Object.values(r.out).flat();
ok('the mode is there and every wave is all robots', r.mode === 'bots' && r.modes.includes('bots') && all.every((k) => k.startsWith('bot_')), r.out);
ok('troopers first, hounds from wave 2, juggernauts from 4, the Overseer every 5th', r.out[1].every((k) => k === 'bot_trooper') && r.out[2].includes('bot_hound') && r.out[4].includes('bot_jugger') && r.out[5][0] === 'bot_overseer' && r.out[10][0] === 'bot_overseer');

// one trooper, straight ahead: it keeps its distance, aims, fires a flat bolt, and the bolt hurts
const calm = () => { const g = __game; g.waveTimer = 999; g.waveActive = false; g.queue = []; g.fighters = [g.juno]; g.projectiles = []; g.juno.hp = g.juno.maxHp; g.juno.state = 'idle'; g.waveIndex = 0; };
const shot = await p.evaluate((calmSrc) => {
  eval(`(${calmSrc})()`); const g = __game, j = g.juno, input = { forward: 0, strafe: 0, yaw: Math.PI, pitch: 0, fireHeld: false }, save = g.solids;
  const put = (kind, dx, dz) => { g.spawnEnemy(kind); const e = g.fighters.at(-1); e.x = e.px = j.x + dx; e.z = e.pz = j.z + dz; e.state = 'circle'; e.gunRest = 0.1; return e; };
  g.solids = []; j.x = 0; j.z = 2; j.yaw = Math.PI;
  let e = put('bot_trooper', 0, -5), ev = []; g.on((x) => ev.push(x.type)); const hp = j.hp; let aimT = 0, bolt = null;
  for (let i = 0; i < 60 * 8 && j.hp === hp; i++) { g.step(1 / 60, { ...input }); if (e.aimT > 0) aimT += 1 / 60; const b = g.projectiles.find((q) => q.bolt); if (b && !bolt) bolt = { speed: Math.hypot(b.vx, b.vz), y: b.y }; }
  const hit = { lost: hp - j.hp, state: j.state, aimT, bolt, aimed: ev.includes('botAim'), fired: ev.includes('bolt') };
  // behind your back it holds fire
  eval(`(${calmSrc})()`); e = put('bot_trooper', 0, 5); let behind = 0; for (let i = 0; i < 60 * 4; i++) { e.x = j.x; e.z = j.z + 5; g.step(1 / 60, { ...input }); behind += g.projectiles.filter((q) => q.bolt).length; }
  // and behind cover too
  eval(`(${calmSrc})()`); g.solids = [{ type: 'box', hx: 3, hz: 0.3, x: j.x, z: j.z - 2.5, id: 'water_tank' }]; const cover = g.clearShot({ x: j.x, z: j.z - 5 }, j); g.solids = []; const open = g.clearShot({ x: j.x, z: j.z - 5 }, j);
  // bursts
  const burst = (k) => { eval(`(${calmSrc})()`); const b = put(k, 0, -4.5); b.aimT = 0.99; b.token = false; g.updateBots(1 / 30); return g.projectiles.filter((q) => q.bolt).length; };
  const n = { jugger: burst('bot_jugger'), overseer: burst('bot_overseer') }; g.solids = save; eval(`(${calmSrc})()`); return { hit, behind, cover, open, n };
}, calm.toString());
ok('a trooper warns, fires a flat bolt, and it stings without taking control away', shot.hit.aimed && shot.hit.fired && shot.hit.aimT > 0.6 && shot.hit.bolt?.speed > 9 && shot.hit.lost > 0 && shot.hit.state !== 'hurt', shot.hit);
ok('no shots from behind you or through cover', shot.behind === 0 && shot.cover === false && shot.open === true, shot);
ok('bursts: juggernaut 3, Overseer 5', shot.n.jugger === 3 && shot.n.overseer === 5);

// each robot is drawn as itself, with the old body hidden; the hero's fist is on the gun
const drawn = await p.evaluate(async (calmSrc) => { eval(`(${calmSrc})()`); const g = __game, kinds = ['bot_trooper', 'bot_hound', 'bot_mortar', 'bot_jugger', 'bot_overseer']; kinds.forEach((k, i) => { g.spawnEnemy(k); const e = g.fighters.at(-1); e.x = e.px = -3 + i * 1.5; e.z = e.pz = -2.5; });
  await new Promise((res) => setTimeout(res, 700)); const v = __view; const out = g.fighters.filter((f) => f.team === 'enemy').map((f) => { const z = v.fighters.get(f.uid).zombie; let tris = 0; z?.holder.traverse((o) => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; }); return { k: f.kind, tris: Math.round(tris) }; });
  return { out, fist: v.hand.children.includes(v.fist) && v.fist.children[0].geometry.index.count / 3 }; }, calm.toString());
ok('all five robots are drawn', drawn.out.length === 5 && drawn.out.every((o) => o.tris > 500), drawn.out);
ok("the hero's fist holds the gun", drawn.fist > 200, drawn.fist);
await p.close();

// the lobby shows the hero; BOT BATTLE can be picked there and a run starts in it
const l = await open('');
await l.waitForTimeout(1500);
const lob = await l.evaluate(() => { const c = document.getElementById('lobby-hero'), q = document.createElement('canvas'); q.width = 60; q.height = 50; return new Promise((res) => requestAnimationFrame(() => { q.getContext('2d').drawImage(c, 0, 0, 60, 50); const d = q.getContext('2d').getImageData(0, 0, 60, 50).data; let px = 0, lum = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { px++; lum += (d[i] + d[i + 1] + d[i + 2]) / 3; } const b = document.querySelector('[data-mode="bots"]'); b?.click(); document.getElementById('maps-close').click(); setTimeout(() => res({ px, lum: lum / px, mode: __game.mode, label: document.getElementById('map-btn').textContent, closed: document.getElementById('maps').hidden }), 300); })); });
ok('the hero stands in the lobby, properly lit', lob.px > 150 && lob.lum > 45, lob);
ok('BOT BATTLE starts from the lobby', lob.mode === 'bots' && /BOT BATTLE/.test(lob.label) && lob.closed);
await l.close();
ok('no page errors', errors.length === 0, errors.slice(0, 3));
await browser.close();
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
