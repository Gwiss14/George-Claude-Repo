import { SimFeed } from './sim.js';
import { BinanceFeed } from './binance.js';
import { BridgeFeed } from './bridge.js';
import { Engine } from './engine.js';
import { Renderer } from './render.js';
import { INSTRUMENTS, decimals } from './instruments.js';

const $ = (id) => document.getElementById(id);
const cv = $('chart'), sel = $('inst'), status = $('status');
let feed, engine, renderer, snapTimer;

INSTRUMENTS.forEach((i) => { const o = document.createElement('option'); o.value = i.id; o.textContent = i.label; sel.append(o); });

async function load(id) {
  const inst = INSTRUMENTS.find((i) => i.id === id);
  if (feed) feed.stop && feed.stop();
  clearInterval(snapTimer);
  status.textContent = 'connecting'; status.className = 'chip';
  try {
    if (inst.kind === 'live') {
      feed = new BinanceFeed({ symbol: inst.symbol, tick: inst.tick });
      feed.onStatus = (s) => { status.textContent = s; status.className = 'chip ' + (s === 'live' ? 'live' : 'warn'); };
      await feed.start();
    } else if (inst.kind === 'bridge') {
      const url = inst.url || prompt('WebSocket bridge URL', 'ws://localhost:8765'); if (!url) return load('ES');
      const tick = inst.url ? inst.tick : parseFloat(prompt('Tick size', String(inst.tick))) || inst.tick;
      feed = new BridgeFeed({ url, tick }); feed.onStatus = (s) => { status.textContent = s; status.className = 'chip ' + (s === 'live' ? 'live' : 'warn'); };
      await feed.start();
    } else {
      feed = new SimFeed({ tick: inst.tick, start: inst.start, scale: inst.scale, name: 'SIM ' + inst.id, seed: Date.now() });
      feed.start(); status.textContent = 'simulated'; status.className = 'chip sim';
    }
  } catch (err) {
    status.textContent = inst.url ? 'relay not running at ' + inst.url + '; showing the ES simulator' : 'failed: ' + err.message + '; showing the ES simulator'; status.className = 'chip warn';
    sel.value = 'ES'; return load('ES');
  }
  engine = new Engine(feed);
  const keep = renderer; // preserve view settings across instruments
  renderer = new Renderer(cv, engine);
  if (keep) Object.assign(renderer, { pxT: keep.pxT, colW: keep.colW, contrast: keep.contrast, bubble: keep.bubble, showProfile: keep.showProfile, showFootprint: keep.showFootprint, fpMs: keep.fpMs });
  renderer.resize();
  // warm start for simulators so the heatmap isn't empty
  if (feed instanceof SimFeed) { const N = 1600, t0 = Date.now(); for (let i = 0; i < N; i++) { engine.clock = t0 - (N - i) * 100; feed.step(); if (i % 5 === 0 || i % 5 === 2) engine.snapshot(engine.clock); } engine.clock = null; }
  snapTimer = setInterval(() => engine.snapshot(), engine.colMs);
  $('tickinfo').textContent = `tick ${inst.tick}`;
}

function frame() { renderer && renderer.draw(); requestAnimationFrame(frame); }
sel.onchange = () => load(sel.value);
$('pause').onclick = (e) => { renderer.setPaused(!renderer.paused); e.target.textContent = renderer.paused ? 'Resume' : 'Pause'; };
$('contrast').oninput = (e) => (renderer.contrast = +e.target.value);
$('bubbles').oninput = (e) => (renderer.bubble = +e.target.value);
$('profile').onclick = (e) => { renderer.showProfile = !renderer.showProfile; e.target.setAttribute('aria-pressed', renderer.showProfile); };
$('footprint').onclick = (e) => { renderer.showFootprint = !renderer.showFootprint; e.target.setAttribute('aria-pressed', renderer.showFootprint); };
$('fpint').onchange = (e) => (renderer.fpMs = +e.target.value);
$('follow').onclick = () => (renderer.follow = true);
addEventListener('resize', () => renderer && renderer.resize());
cv.addEventListener('mousemove', (e) => { const r = cv.getBoundingClientRect(); if (!renderer) return; const m = (renderer.mouse = { x: e.clientX - r.left, y: e.clientY - r.top }); if (drag) { renderer.viewC += (m.y - drag.y) / renderer.pxT; drag.y = m.y; renderer.follow = false; } });
cv.addEventListener('mouseleave', () => renderer && (renderer.mouse = null));
let drag = null;
cv.addEventListener('mousedown', (e) => { const r = cv.getBoundingClientRect(); drag = { y: e.clientY - r.top }; });
addEventListener('mouseup', () => (drag = null));
cv.addEventListener('dblclick', () => (renderer.follow = true));
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  const f = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  if (e.shiftKey || e.ctrlKey) renderer.colW = Math.min(12, Math.max(1, +(renderer.colW * f).toFixed(2)));
  else renderer.pxT = Math.min(40, Math.max(2, renderer.pxT * f));
}, { passive: false });
addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); $('pause').click(); } });
window.__bookmap = { get engine() { return engine; }, get renderer() { return renderer; } };
load('ES').then(frame);
