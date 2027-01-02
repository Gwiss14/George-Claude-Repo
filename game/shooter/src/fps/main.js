import '../style.css';
import { hapticsFor } from '../app/app.js';
import './fps.css';
import './setup.js';
import { CONFIG } from '../config.js';
import { FpsGame } from './fpsGame.js';
import { FpsView } from './fpsView.js';
import { FpsInput } from './fpsInput.js';
import { FpsHud } from './fpsHud.js';
import { Debug } from '../ui/debug.js';
import { Profile, XP } from './progress.js';
import { Armory } from './armory.js';
import { Feel } from './feel.js';
import { LobbyHero } from './heroView.js';
import { WEAPON_PADS, SPAWN_X } from '../game/level.js';
import { POWER_PADS, UPGRADE_PAD, MODES, MYSTERY_PAD, PERK_PAD } from './setup.js';
import { MAPS, MAP_SOLID_HEIGHT, applyMap } from './maps.js';

const params = new URLSearchParams(location.search);
if (params.has('speed')) CONFIG.sim.timeScale = Number(params.get('speed')) || 1;

const profile = new Profile();
if (params.has('fresh')) profile.reset(); // start over at level 1 (tests)
// the map: ?map=... in the address, else the one picked last time. Set up before the game and view exist.
const mapId = MAPS[params.get('map')] ? params.get('map') : MAPS[profile.data.map] ? profile.data.map : 'rooftop';
const mapEnv = applyMap(mapId);
Object.assign(FpsGame.solidHeight, MAP_SOLID_HEIGHT);
FpsView.mapEnv = mapEnv;
// the game mode: ?mode=... in the address, else the one picked last time
let modeId = MODES[params.get('mode')] ? params.get('mode') : MODES[profile.data.mode] ? profile.data.mode : 'waves';
// each mode keeps its own best on each map: best wave (WAVES, BOSS RUSH), best score (RUSH), best time (GUN GAME)
const waveKey = (mode) => (mode === 'boss' || mode === 'bots' ? `trs-best-wave-fps-${mode}-${mapId}` : mapId === 'rooftop' ? 'trs-best-wave-fps' : `trs-best-wave-fps-${mapId}`);
const applyMode = () => { FpsGame.mode = modeId; FpsGame.bestKey = waveKey(modeId); };
applyMode();
const rushKey = `rts-rush-best-${mapId}`, ggKey = `rts-gg-best-${mapId}`;
const stored = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const rushBest = () => stored(rushKey);
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const modeBest = (id) => (id === 'rush' ? (rushBest() ? ` · best ${rushBest()}` : '') : id === 'gungame' ? (stored(ggKey) ? ` · best ${clock(stored(ggKey))}` : '') : stored(waveKey(id)) ? ` · best wave ${stored(waveKey(id))}` : '');
const game = new FpsGame();
game.profile = profile;
game.reset(); // again, now that perks and saved mods can apply
const view = new FpsView(document.getElementById('app'), game);
view.profile = profile;
const restart = () => game.reset();
const debug = new Debug(game, view, restart);
const input = new FpsInput({ canvas: view.renderer.domElement, onDebug: () => debug.toggle() });
const hud = new FpsHud(game, restart, view, input, profile);
input.onSens = (v) => hud.show(`MOUSE SENSITIVITY ${Math.round(v * 100)}%`);
// closing a panel with a click hands the mouse straight back to aiming (no extra click, no stray shot)
for (const id of ['offer-go', 'armory-close', 'maps-close', 'end-restart']) document.getElementById(id).addEventListener('click', () => input.lock());
const armory = new Armory(profile);
const feel = new Feel({ game, view, hud, input });

// MAP chooser: pick a map; the page reloads into it (a run in progress is given up)
const mapsEl = document.getElementById('maps');
const mapChooser = { open: false };
const lobbyHero = new LobbyHero(document.getElementById('lobby-hero'));
// The lobby (player asked: "add a lobby with game modes"): title, level, PLAY, ARMORY, modes and maps.
// It opens when the game loads (not for test runs: ?fresh, ?bot or ?nolobby), with M, and from the end screen.
const showMaps = (on) => {
  mapChooser.open = on; mapsEl.hidden = !on;
  lobbyHero.show(on);
  if (!on) return;
  try { document.exitPointerLock?.(); } catch { /* fine */ }
  document.getElementById('lobby-level').textContent = `LEVEL ${profile.level}`;
  document.getElementById('lobby-xp-fill').style.width = profile.level >= XP.maxLevel ? '100%' : `${Math.min(100, (profile.xp / profile.need) * 100)}%`;
  document.getElementById('lobby-xp-text').textContent = profile.level >= XP.maxLevel ? 'MAX LEVEL' : `${profile.xp} / ${profile.need} XP`;
  document.getElementById('maps-close').textContent = game.time > 0.5 && game.phase === 'playing' ? 'RESUME' : 'PLAY';
  drawModes();
};
const label = () => { document.getElementById('map-btn').textContent = `${MAPS[mapId].name} · ${MODES[modeId].name}`; };
label();
// modes switch at once (a new run starts); maps reload the page
const modesEl = document.getElementById('modes-list');
const drawModes = () => {
  modesEl.innerHTML = Object.entries(MODES).map(([id, m]) => `<button data-mode="${id}" class="${id === modeId ? 'on' : ''}"><b>${m.name}</b><span>${m.text}</span><small>${id === modeId ? 'SELECTED' : 'SELECT'}${modeBest(id)}</small></button>`).join('');
  for (const b of modesEl.querySelectorAll('button')) b.addEventListener('click', () => {
    if (b.dataset.mode !== modeId) { modeId = b.dataset.mode; profile.data.mode = modeId; profile.save(); applyMode(); game.reset(); label(); }
    drawModes(); document.getElementById('maps-close').textContent = 'PLAY';
  });
};
drawModes();
document.getElementById('map-btn').addEventListener('click', (e) => { e.stopPropagation(); showMaps(true); });
document.getElementById('maps-close').addEventListener('click', () => { if (game.phase !== 'playing') game.reset(); showMaps(false); });
document.getElementById('lobby-armory').addEventListener('click', () => armory.show());
document.getElementById('end-lobby').addEventListener('click', (e) => { e.stopPropagation(); showMaps(true); });
window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) showMaps(!mapChooser.open); else if (e.code === 'Escape') showMaps(false); });
document.getElementById('maps-list').innerHTML = Object.entries(MAPS).map(([id, m]) => {
  let best = 0; try { best = Number(localStorage.getItem(id === 'rooftop' ? 'trs-best-wave-fps' : `trs-best-wave-fps-${id}`)) || 0; } catch { /* no storage */ }
  return `<button data-map="${id}" class="${id === mapId ? 'on' : ''}"><i class="${id}"></i><b>${m.name}</b><span>${m.text}</span><small>${id === mapId ? 'SELECTED' : 'LOAD THIS MAP'}${best ? ` · best wave ${best}` : ''}</small></button>`;
}).join('');
for (const b of document.querySelectorAll('#maps-list button')) b.addEventListener('click', () => {
  const id = b.dataset.map;
  if (id === mapId) return;
  profile.data.map = id; profile.save();
  const u = new URL(location.href);
  u.searchParams.delete('fresh');
  if (u.protocol === 'about:') { location.reload(); return; }
  u.searchParams.set('map', id);
  location.replace(u.href);
});

// XP: every knocked-out zombie, more for headshots and the boss, and a bonus for each cleared wave
game.on((ev) => {
  if (ev.type === 'hit' && ev.targetTeam === 'enemy' && ev.defeated) {
    const f = game.fighters.find((x) => x.uid === ev.target);
    profile.add(Math.round(((XP.kill[f?.kind] || 10) + (ev.head ? XP.headshot : 0)) * (game.twistDef?.xp || 1)), 'kill');
  }
  if (ev.type === 'waveClear') profile.add(XP.wave * ev.wave, 'wave');
  // RUSH: the score is kept if it is the best on this map, and pays bonus XP, when the run ends either way
  if ((ev.type === 'rushEnd' || ev.type === 'lost') && game.rush && !game.rush.banked) {
    game.rush.banked = true;
    if (game.gg) { // GUN GAME: the best is the shortest finishing time
      const old = stored(ggKey), t = game.gg.time;
      game.rush.newBest = !!t && (!old || t < old); game.rush.best = t ? (old ? Math.min(old, t) : t) : old;
      if (t) { try { localStorage.setItem(ggKey, String(+game.rush.best.toFixed(1))); } catch { /* no storage */ } }
    } else {
      game.rush.best = Math.max(rushBest(), game.rush.score); game.rush.newBest = game.rush.score > rushBest();
      try { localStorage.setItem(rushKey, String(game.rush.best)); } catch { /* no storage */ }
    }
    game.rush.xp = Math.round(game.rush.score * CONFIG.rush.xpPerPoint);
    if (game.rush.xp) profile.add(game.rush.xp, 'score');
  }
});
hapticsFor(game);
if (params.has('debug')) debug.toggle(true);

if (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) document.body.classList.add('touch');
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.add('touch'); });
document.getElementById('end-restart').addEventListener('click', () => {
  try { view.renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* fine without */ }
});

let bot = null;
if (params.get('bot')) {
  const { FpsBot } = await import('./fpsBot.js');
  bot = new FpsBot(params.get('bot'), game, input, Number(params.get('waves')) || 6);
}

// Fixed gameplay steps; rendering interpolates between the last two steps.
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const step = 1 / CONFIG.sim.hz;
  acc += dt * CONFIG.sim.timeScale * game.timeWarp;
  const maxSteps = Math.ceil(14 * CONFIG.sim.timeScale);
  let n = 0;
  if (!bot) input.sample(dt);
  if (armory.open || mapChooser.open || hud.perkOpen || hud.gunOpen) acc = 0; // the run waits while the ARMORY or the map chooser is open
  while (acc >= step && n < maxSteps) {
    if (bot) { bot.think(step); input.sample(step); }
    game.step(step, input.state);
    acc -= step;
    n++;
  }
  if (n >= maxSteps) acc = 0;
  input.lookMul = game.juno.aiming ? CONFIG.fps.scopeFov / CONFIG.fps.fov : 1; // slower aim through the scope
  view.render(acc / step, dt, now / 1000);
  hud.update(dt);
  feel.update(dt);
  debug.update(dt);
}
requestAnimationFrame(frame);
if (!params.has('fresh') && !params.has('bot') && !params.has('nolobby')) showMaps(true);

Object.assign(window, { __game: game, __view: view, __input: input, __config: CONFIG, __profile: profile, __armory: armory, __map: mapId, __modes: MODES, __lobby: mapChooser, __feel: feel, __layout: { WEAPON_PADS, POWER_PADS, UPGRADE_PAD, SPAWN_X, MYSTERY_PAD, PERK_PAD }, __hud: hud });
