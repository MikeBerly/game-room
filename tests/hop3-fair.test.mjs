// Fruit Hop is fair: the best robot gets all three stars on all 24 orders, on Easy and on Fast, and runs along the endless road
// without a bump; with the helper on nothing goes wrong, whether nobody taps or somebody taps like mad. (How far children get:
// hop3-kids.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert';
import { newRun, step } from '../hop3-sim.js';
import { endless } from '../hop3-road.js';
import { LEVELS, Order, OrderRoad, longOf } from '../hop3-orders.js';
import { FRUITS } from '../hop3-fruit.js';
import { rng } from '../puzzles.js';
import { best } from './hop3-robot.mjs';

const BASKET = FRUITS.map((f) => f.id);

for (const way of ['easy', 'fast']) test(`all three stars can be won on every order, ${way}`, () => {
  for (const l of LEVELS) {
    const to = longOf(l) - 2, { run, order } = best(new OrderRoad(l, { way }), { to, order: new Order(l), wide: 90, weigh: { order: 3 } });
    assert.deepEqual([run.bumps, run.gold > 0, order.done], [0, true, true], `${l.id}: ${run.bumps} bumps, ${run.gold} golden apples, ${order.count} of ${order.size}`);
  }
});

for (const way of ['easy', 'fast']) test(`the endless road can always be run without a bump, ${way}`, () => {
  for (const seed of [3, 71]) {
    const { run } = best(endless({ seed, way, basket: BASKET }), { to: 520, hearts: 3, wide: 60 });
    assert.deepEqual([run.bumps, run.state], [0, 'play'], `road ${seed}, at beat ${run.b}`);
  }
});

/** A run with the helper on, with so many taps a second at any odd moment. */
function mash(road, { seed, rate, order = null, to = 400 }) {
  const run = newRun(road, { way: 'help', wants: order && ((f, n) => order.wants(f, n)) }), r = rng(seed);
  let sad = 0;
  for (let i = 0; i < 60 * 500 && run.state === 'play' && run.b < to; i++) step(run, 1 / 60, r() < rate / 60, (name, th) => { if (name === 'squash') order?.take(th.f, th.n); if (['bump', 'fall', 'over'].includes(name)) sad++; });
  return { run, sad };
}
test('with the helper everybody gets home with the right glass, and nothing hurts', () => {
  for (const rate of [0, 1.2, 5]) for (const l of LEVELS) {
    const order = new Order(l), { run, sad } = mash(new OrderRoad(l, { way: 'help', order }), { seed: l.n + rate * 100, rate, order });
    assert.deepEqual([run.state, order.done, sad, run.bumps], ['won', true, 0, 0], `${l.id}, ${rate} taps a second`);
  }
});
test('with the helper the endless road goes on as long as they like', () => {
  for (const rate of [0, 1.2, 5]) for (let seed = 1; seed <= 8; seed++) {
    const { run, sad } = mash(endless({ seed: seed * 13, way: 'help', basket: BASKET }), { seed, rate, to: 640 });
    assert.deepEqual([run.state, sad, run.bumps], ['play', 0, 0], `road ${seed * 13}, ${rate} taps a second`);
    assert.ok(run.squashed > 100);
  }
});
