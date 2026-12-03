import test from 'node:test';
import assert from 'node:assert/strict';
import { SimFeed } from '../src/sim.js';
import { Engine } from '../src/engine.js';
import { INSTRUMENTS } from '../src/instruments.js';

for (const inst of INSTRUMENTS.filter((i) => i.kind !== 'live' && i.kind !== 'bridge')) {
  test(`${inst.id}: sim book is sane and engine records columns`, () => {
    const feed = new SimFeed({ tick: inst.tick, start: inst.start, scale: inst.scale, seed: 3 });
    const e = new Engine(feed); let trades = 0; const orig = feed.onTrade; feed.onTrade = (...a) => { trades++; orig(...a); };
    for (let i = 0; i < 400; i++) { feed.step(); if (i % 2) e.snapshot(1000 + i * 125); }
    const c = e.cols.at(-1);
    assert.ok(e.cols.length > 150);
    assert.ok(c.ask === c.bid + 1, 'one-tick spread');
    const price = c.bid * inst.tick;
    assert.ok(Math.abs(price / inst.start - 1) < 0.05, `price ${price} drifted from ${inst.start}`);
    assert.ok(trades > 50 && e.cvd !== 0);
    assert.ok(c.lq.some((v) => v > 0));
  });
}
