// Fruit Hop's orders with pretend children (hop3-robot.mjs): they know what to do, but tap a bit too early or too late, and don't
// always see it coming. Everybody gets home with every order, and the later places are harder. (The endless road: hop3-far.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert';
import { LEVELS, Order, OrderRoad } from '../hop3-orders.js';
import { play, KIDS } from './hop3-robot.mjs';

/** One go at an order. */
const go = (l, way, kid, seed) => { const order = new Order(l), run = play(new OrderRoad(l, { way, order }), { kid: KIDS[kid], seed: seed * 13 + l.n, order, to: 400, live: true }); assert.ok(run.state === 'won' && order.done, `${l.id}, ${way}, ${kid}: not home`); return run; };

test('almost six and Fast: home with every order, and the last places are the hardest', () => {
  const some = (from, to, n) => { let sum = 0; for (const l of LEVELS.slice(from, to)) for (let s = 1; s <= n; s++) sum += go(l, 'fast', 'six', s).bumps; return sum / (to - from) / n; };
  const first = some(0, 6, 2), last = some(18, 24, 2);
  some(6, 18, 1);
  assert.ok(first < 1.6, `the first six: ${first} bumps`);
  assert.ok(last > first + 0.8, `the last six: ${last}`);
});
test('almost four and Easy: home with every order, and not too long', () => {
  for (const l of LEVELS) { const run = go(l, 'easy', 'four', 1); assert.ok(run.t < (l.n < 23 ? 120 : 170), `${l.id}: ${run.t} s`); }
});
