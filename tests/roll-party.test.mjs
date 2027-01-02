// The rules of Roll together (roll-party.js): fair starts, the cup's races and points, hearts.
import { test } from 'node:test';
import assert from 'node:assert';
import { MOST_WAIT, cupRaces, firstPace, headStarts, heartsLeft, learn, racePoints, standings } from '../roll-party.js';

test('head starts: nobody waits without a reason, and never too long', () => {
  assert.deepEqual(headStarts(['a', 'b', 'c'], {}, 40), { a: 0, b: 0, c: 0 });
  assert.deepEqual(headStarts(['a'], { a: 1 }, 40), { a: 0 });
  const h = headStarts(['a', 'b', 'c'], { a: 1, b: 1.5 }, 40);
  assert.deepEqual(h, { a: 18, b: 0, c: 9 }, 'somebody new goes with the middle');
  assert.equal(headStarts(['a', 'b'], { a: 1, b: 6 }, 60).a, MOST_WAIT);
  assert.equal(headStarts(['a', 'b'], { a: 1, b: 1.02 }, 40).a, 0);
});
test('after a few races everybody comes home at about the same time', () => {
  const real = { shae: 1.3, ellis: 2.6, dad: 0.9 }, ids = Object.keys(real), pace = {}, gaps = [], plain = [];
  let seed = 3;
  const wob = () => 0.9 + ((seed = (seed * 16807) % 2147483647) / 2147483647) * 0.2;
  for (let i = 0; i < 12; i++) { const par = 30 + (i % 3) * 5, h = headStarts(ids, pace, par), t = ids.map((id) => real[id] * par * wob()); gaps.push(Math.max(...ids.map((id, j) => h[id] + t[j])) - Math.min(...ids.map((id, j) => h[id] + t[j]))); plain.push(Math.max(...t) - Math.min(...t)); ids.forEach((id, j) => (pace[id] = learn(pace[id], t[j], par))); }
  assert.ok(gaps[0] > 40, `the first race: ${gaps[0]}`);
  // everybody rolls a little faster or slower each time, and nobody waits longer than MOST_WAIT, so not exactly together
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  assert.ok(mean(gaps.slice(3)) < mean(plain.slice(3)) / 3, `${gaps.map(Math.round)} and without: ${plain.map(Math.round)}`);
});
test('a pace: from the best times, and only sensible ones', () => {
  assert.equal(firstPace({}, () => 30), 0);
  assert.equal(firstPace({ a: 30, b: 60, c: 45 }, () => 30), 1.8);
  assert.equal(firstPace({ gone: 30 }, () => NaN), 0);
  assert.equal(learn(0, 500, 30), 6);
  assert.equal(learn(1, 60, 30), 1.5);
  assert.equal(learn(1, 0, 30), 1);
});
test('a cup: everybody’s pick once, then surprises, never fewer than three races', () => {
  const pool = ['p', 'q', 'r', 'a'].map((id) => ({ id })), p = (id) => ({ id });
  for (let s = 0; s < 40; s++) {
    const c = cupRaces({ x: p('a'), y: p('b') }, ['x', 'y', 'z'], pool, s).map((q) => q.id);
    assert.equal(c.length, 3); assert.equal(new Set(c).size, 3); assert.ok(c.includes('a') && c.includes('b'));
  }
  assert.equal(cupRaces({}, ['x', 'y'], pool, 1).length, 3);
  assert.equal(cupRaces({ 1: p('a'), 2: p('b'), 3: p('c'), 4: p('d') }, ['1', '2', '3', '4'], pool, 1).length, 4);
});
test('points: 5, 3, 2; one more for the most coins, unless all have as many; none for who did not get home', () => {
  const done = { a: { t: 20, w: 50 }, b: { t: 45, w: 45 }, c: { t: 60 } }, n = { a: 5, b: 9, c: 9, d: 1 };
  const r = racePoints(['a', 'b', 'c', 'd'], done, (id) => n[id]);
  assert.deepEqual([r.b.pts, r.a.pts, r.c.pts, r.d.pts], [6, 3, 3, 0]);
  assert.deepEqual(Object.values(racePoints(['a', 'b'], done, () => 4)).map((q) => q.pts), [3, 5]);
  assert.deepEqual(standings(['a', 'b', 'c'], { a: 3, b: 7, c: 7 }).map((q) => [q.id, q.place]), [['b', 0], ['c', 0], ['a', 2]]);
});
test('hearts: three and one each, one for each world, less the falls', () => {
  assert.equal(heartsLeft(3, 0, {}), 6);
  assert.equal(heartsLeft(3, 2, { a: 3, b: 4, c: null }), 1);
});
