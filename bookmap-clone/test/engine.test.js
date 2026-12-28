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

test('volume profile: POC and 70% value area', () => {
  const e = new Engine(new SimFeed({ tick: 0.25, start: 6000, seed: 1 }));
  for (const [p, sz, side] of [[100, 50, 'buy'], [100, 30, 'sell'], [101, 10, 'buy'], [99, 8, 'sell'], [105, 2, 'buy']]) e.addTrade(p, sz, side, 1000);
  const pf = e.profile();
  assert.equal(pf.poc, 100); assert.equal(pf.max, 80); assert.equal(pf.total, 100);
  assert.ok(pf.val <= 100 && pf.vah >= 100 && pf.vah < 105, 'value area excludes the outlier');
  e.addTrade(105, 500, 'buy', 1001);
  assert.equal(e.profile().poc, 105, 'cache refreshes when trades change');
});

test('footprint candles bucket trades by time and price', () => {
  const e = new Engine(new SimFeed({ tick: 0.25, start: 6000, seed: 1 }));
  for (const [t, p, sz, side] of [[1000, 100, 4, 'buy'], [1500, 100, 6, 'sell'], [2000, 101, 3, 'buy'], [31000, 99, 5, 'sell']]) e.addTrade(p, sz, side, t);
  const cs = e.footprint(30000);
  assert.equal(cs.length, 2);
  const c = cs[0];
  assert.deepEqual([c.open, c.high, c.low, c.close], [100, 101, 100, 101]);
  assert.deepEqual(c.rows.get(100), { buy: 4, sell: 6 });
  assert.equal(c.poc, 100); assert.equal(c.buy - c.sell, 1);
  assert.equal(e.footprint(60000).length, 1, 'interval change rebuilds the cache');
});
