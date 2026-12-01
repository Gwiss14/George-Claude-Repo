// FIRE button on a phone (iPhone 14 held sideways, real touch events): run `npm run build:single` first.
//   node tests/run-touch-tests.mjs
import { createRequire } from 'module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const PAGE = 'file://' + new URL('../dist-single/wrapped.html', import.meta.url).pathname;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ ...devices['iPhone 14 landscape'] });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
let failed = false; const check = (ok, m) => { console.log(ok ? 'ok  ' : 'FAIL', m); if (!ok) failed = true; };
await page.goto(PAGE + '?fresh&nolobby');
const f = page.frames().find((x) => x !== page.mainFrame()) || page.mainFrame();
await f.waitForFunction(() => window.__game && window.__input);
await page.waitForTimeout(1500);
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
const r = await f.evaluate(() => { const el = document.getElementById('attack-btn'), b = el.getBoundingClientRect(), fr = window.frameElement?.getBoundingClientRect() || { left: 0, top: 0 };
  const boxes = ['jump-btn', 'dash-btn', 'reload-btn', 'buy-btn', 'scope-btn', 'swap-btn'].map((id) => document.getElementById(id).getBoundingClientRect()).filter((q) => q.width);
  return { x: b.left + b.width / 2 + fr.left, y: b.top + b.height / 2 + fr.top, w: b.width, bottom: innerHeight - b.bottom, top: Math.min(...boxes.map((q) => q.top)),
    overlap: boxes.some((q) => q.left < b.right && q.right > b.left && q.top < b.bottom && q.bottom > b.top) }; });
const st = () => f.evaluate(() => { const el = document.getElementById('attack-btn'); return { fire: window.__input.touchFire, yaw: window.__input.state.yaw, mag: window.__game.gun.mag, cls: el.className, ammo: +el.style.getPropertyValue('--ammo') }; });
check(r.w >= 100, `FIRE is at least 100 px wide (${r.w})`);
check(!r.overlap, 'no other button overlaps FIRE');
check(r.top > 80, `the small buttons stay below the top bar on a sideways phone (top ${Math.round(r.top)})`);
const a = await st();
await touch('touchStart', [[r.x, r.y]]);
await f.waitForFunction((m) => window.__game.gun.mag < m, a.mag, { timeout: 5000 }).catch(() => {});
const b = await st();
check(b.fire && b.mag < a.mag && b.cls.includes('down'), 'touching FIRE shoots and shows pressed');
for (let i = 1; i <= 10; i++) { await touch('touchMove', [[r.x - i * 15, r.y - i * 4]]); await page.waitForTimeout(30); }
const c = await st();
check(c.fire, 'sliding the thumb off FIRE keeps shooting');
check(Math.abs(c.yaw - b.yaw) > 0.2, 'dragging from FIRE turns the view');
check(c.ammo < 1 && /low|reloading/.test(c.cls), `the ring on FIRE follows the magazine (${c.ammo})`);
await touch('touchEnd', []); await page.waitForTimeout(200);
check(!(await st()).fire, 'lifting the thumb stops shooting');
await touch('touchStart', [[r.x - r.w / 2 - 12, r.y]]); await page.waitForTimeout(100);
check((await st()).fire, 'a touch 12 px outside the circle still fires'); await touch('touchEnd', []);
await touch('touchStart', [[120, 280]]); await touch('touchMove', [[160, 250]]);
await touch('touchStart', [[160, 250], [r.x, r.y]]); await page.waitForTimeout(150);
check((await st()).fire, 'FIRE works while another finger is on the move stick'); await touch('touchEnd', []);
await page.waitForTimeout(150); check(!(await st()).fire, 'nothing is left firing');
await f.evaluate(() => { window.__game.gun.mag = 0; window.__input.state.reloadPresses++; }); await page.waitForTimeout(400);
const d = await f.evaluate(() => document.getElementById('attack-btn').textContent);
check(d === 'RELOAD', `FIRE reads RELOAD while reloading (${d})`);
// the small buttons: a press counts once, survives the thumb rolling off, and a drag from one still aims
const centre = (id) => f.evaluate((id) => { const b = document.getElementById(id).getBoundingClientRect(), fr = window.frameElement?.getBoundingClientRect() || { left: 0, top: 0 }; return { x: b.left + b.width / 2 + fr.left, y: b.top + b.height / 2 + fr.top, w: b.width }; }, id);
const sizes = await f.evaluate(() => ['jump-btn', 'dash-btn', 'reload-btn', 'buy-btn', 'scope-btn', 'swap-btn'].map((id) => { const el = document.getElementById(id); el.classList.add('show'); return el.getBoundingClientRect().width; }));
check(sizes.every((w) => w >= 72), `every small button is at least 72 px (${sizes.join(', ')})`);
const J = await centre('jump-btn');
const j0 = await f.evaluate(() => ({ jumps: window.__game.juno.jumps, yaw: window.__input.state.yaw }));
await touch('touchStart', [[J.x, J.y]]);
for (let i = 1; i <= 8; i++) { await touch('touchMove', [[J.x - i * 12, J.y]]); await page.waitForTimeout(25); }
const j1 = await f.evaluate(() => ({ jumps: window.__game.juno.jumps, yaw: window.__input.state.yaw, down: document.getElementById('jump-btn').classList.contains('down') }));
check(j1.jumps === j0.jumps + 1, `JUMP jumps once (${j1.jumps - j0.jumps})`);
check(j1.down && Math.abs(j1.yaw - j0.yaw) > 0.1, 'JUMP stays pressed when the thumb rolls off, and the drag aims');
await touch('touchEnd', []); await page.waitForTimeout(100);
check(!(await f.evaluate(() => document.getElementById('jump-btn').classList.contains('down'))), 'JUMP releases on lift');
const D = await centre('dash-btn');
const d0 = await f.evaluate(() => window.__game.juno.dashes);
await touch('touchStart', [[D.x + D.w / 2 + 6, D.y]]); await page.waitForTimeout(120); await touch('touchEnd', []);
const d1 = await f.evaluate(() => ({ n: window.__game.juno.dashes, txt: document.getElementById('dash-btn').textContent, charge: +document.getElementById('dash-btn').style.getPropertyValue('--charge') }));
check(d1.n === d0 - 1, 'a touch 6 px outside DASH still dashes');
check(d1.txt === `DASH ${d1.n}` && d1.charge < 1, `DASH shows charges left and the recharge (${d1.txt}, ${d1.charge})`);
await page.waitForTimeout(600);
await f.evaluate(() => { const g = window.__game; g.giveGun('rifle'); g.gunUpgrades ? 0 : 0; });
check(errs.length === 0, `no page errors (${errs.length})`);
await browser.close(); process.exit(failed ? 1 : 0);
