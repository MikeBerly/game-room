// Air hockey's trick shots: every table can be done in one shot with all three stars (the shot is written down with it), the same
// shot always goes the same way, a small slip still goes in, and just shooting straight ahead is not enough.
import { test } from 'node:test';
import assert from 'node:assert';
import { TRICKS, fly, wayOf, tableOf, ready, MOST } from '../hockey-tricks.js';
import { THINGS } from '../hockey-things.js';
import { RIVALS } from '../hockey-tables.js';
import { Sim } from '../hockey-sim.js';

test('every table has a shot that gets all three stars', () => {
  assert.equal(TRICKS.length, RIVALS.length * 4);
  assert.equal(new Set(TRICKS.map((q) => q.id)).size, TRICKS.length);
  for (const q of TRICKS) {
    for (const [kind] of q.things) assert.ok(THINGS[kind], `${q.id}: ${kind}`);
    const r = fly(q, ...q.sol);
    assert.ok(r.goal, `${q.id} ${q.name}: not in`);
    assert.equal(r.stars, 3, `${q.id} ${q.name}`);
    assert.ok(r.t < MOST - 0.4, `${q.id}: ${r.t.toFixed(1)} s`);
  }
});

test('the same pull always does the same', () => {
  for (const q of TRICKS) assert.deepEqual(fly(q, ...q.sol), fly(q, ...q.sol));
});

test('a finger that is a little off still scores somewhere near', () => {
  for (const q of TRICKS) {
    const [a, p] = q.sol, near = [-1.5, -1, -0.5, 0.5, 1, 1.5].filter((d) => fly(q, a + d, p).goal).length;
    assert.ok(near >= 1, `${q.id} ${q.name}: only exactly ${a}`);
  }
});

test('the first is easy, and later ones want more than a straight shot', () => {
  const straight = (q) => [-1, 0, 1].some((d) => [0.7, 1].some((p) => { const r = fly(q, d, p); return r.goal && r.stars === 3; }));
  assert.ok([1, 2, 3].some((d) => fly(TRICKS[0], d, 1).goal));
  assert.equal(TRICKS.slice(1).filter(straight).map((q) => q.id).join(), 's2'); // (Knock knock: a surprise, not a riddle)
});

test('the dots show where the puck will really go', () => {
  for (const q of TRICKS) {
    const [a, p] = q.sol, dots = wayOf(q, a, p, 8), path = fly(q, a, p, { every: 1 }).path.filter(Boolean); // (nothing while it is between two magic doors)
    assert.ok(dots.length > 3, q.id);
    for (const [x, y] of dots) assert.ok(path.some(([u, v]) => Math.hypot(u - x, v - y) < 0.12), `${q.id}: a dot at ${x.toFixed(1)}, ${y.toFixed(1)}`);
  }
});

test('the puck, the goal and the stars are on the table, with nothing on top of them', () => {
  for (const q of TRICKS) {
    const sim = new Sim(tableOf(q)), p = ready(sim, q);
    assert.ok(Math.abs(p.x) < 4.6 && p.y < -3 && p.y > -7.6, `${q.id}: the puck`);
    assert.ok(Math.abs(q.goal[1]) + q.goal[0] < 3.6, `${q.id}: the goal runs into the corner`);
    assert.equal(q.stars.length, 3);
    for (const [x, y] of q.stars) assert.ok(Math.abs(x) <= 4.7 && Math.abs(y) <= 7.7 && Math.hypot(x - p.x, y - p.y) > 0.9, `${q.id}: a star at ${x}, ${y}`);
    for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(q.stars[i][0] - q.stars[j][0], q.stars[i][1] - q.stars[j][1]) > 0.9, `${q.id}: two stars in one place`);
  }
});
