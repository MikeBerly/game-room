// Fruit Hop's café (hop3-cafe.js): three guests a day, orders that grow with the child and can always be finished with all three
// stars, and presents that stay.
import { test } from 'node:test';
import assert from 'node:assert';
import { guestOrder, cafeOf, GIFTS, SPOTS, TOP, SEATS, OPENS } from '../hop3-cafe.js';
import { THINGS } from '../hop3-cafe-scene.js';
import { hopBook } from '../hop3-save.js';
import { LEVELS, Order, OrderRoad, longOf } from '../hop3-orders.js';
import { NUMBERS } from '../hop3-numbers.js';
import { fruitById } from '../hop3-fruit.js';
import { newRun, step } from '../hop3-sim.js';
import { solve, play, KIDS } from './hop3-robot.mjs';

const book = (bring = 0) => { const all = {}, b = hopBook({ kid: { id: 'ana', name: 'Ana' }, device: { get: (k) => (all[k] === undefined ? null : structuredClone(all[k])), set(k, v) { all[k] = structuredClone(v); return true; } }, live: null, others: () => [], hero: null, onCleanup() {}, changed() {} }); for (const l of LEVELS.slice(0, bring)) b.star(l.id, 1); return b; };
const some = (seed, level) => guestOrder({ who: 'kitten', level, seed, id: 'c:0' });
/** How much there is to do. */
const size = (l) => new Order(l).size;

test('24 presents: each is drawn, has its own place, and stands somewhere on the terrace', () => {
  assert.equal(GIFTS.length, 24);
  assert.deepEqual(GIFTS.map((g) => g.id).sort(), Object.keys(THINGS).sort());
  for (const g of GIFTS) { const t = THINGS[g.id]; assert.ok(t.hit >= 0 && Math.abs(t.at[0]) < 7.2, g.id); assert.ok(g.name && g.em, g.id); }
  assert.equal(new Set(GIFTS.map((g) => g.em)).size, 24);
  assert.deepEqual(SPOTS.map((p) => !!p.name), SPOTS.map(() => true));
});

test('the same guest on the same day wants the same; orders grow, and every kind turns up', () => {
  assert.deepEqual(some(5, 12), some(5, 12));
  const mean = (L) => { let n = 0; for (let s = 1; s <= 200; s++) { const l = some(s, L); if (!l.sum) n += size(l); else n += 8; } return n / 200; };
  const m = [0, 6, 12, 18, 24, 30].map(mean);
  for (let i = 1; i < m.length; i++) assert.ok(m[i] > m[i - 1], `longer and longer: ${m.map((q) => q.toFixed(1))}`);
  assert.ok(m[0] < 6 && m[5] < 15, `${m}`);
  const kinds = new Set(); for (let s = 1; s <= 200; s++) { const l = some(s, 20); kinds.add(l.row ? 'row' : l.sum ? 'sum' : l.not ? 'not' : Object.keys(l.want).length); }
  assert.deepEqual([...kinds].map(String).sort(), ['2', '3', 'not', 'row', 'sum']);
  for (let s = 1; s <= 60; s++) assert.equal(Object.keys(some(s, s % 2).want).length, 1, 'the first ones want one kind of fruit');
});

test('Help brings every order home, without one bump', () => {
  for (let L = 0; L <= TOP; L++) for (let s = 1; s <= 4; s++) {
    const l = some(s * 977 + L, L), order = new Order(l), run = newRun(new OrderRoad(l, { way: 'help', order }), { way: 'help', wants: (f, n) => order.wants(f, n) });
    let t = 0;
    for (; t < 60 * 260 && run.state === 'play'; t++) step(run, 1 / 60, false, (n, th) => n === 'squash' && order.take(th.f, th.n));
    assert.deepEqual([run.state, order.done, run.bumps], ['won', true, 0], `level ${L}, ${s}: ${JSON.stringify(l)}`);
    assert.ok(t / 60 < 150, `level ${L}, ${s}: ${t / 60} s`);
    for (const c of Object.keys(l.want || {})) assert.ok(order.want[Object.keys(order.want)[0]] && fruitById[Object.keys(order.want)[0]], c);
  }
});

for (const way of ['easy', 'fast']) test(`all three stars can be won, ${way}`, () => {
  for (let L = way === 'easy' ? 0 : 1; L <= TOP; L += 3) {
    const l = some(L * 31 + 7, L), { run, order } = solve(() => new OrderRoad(l, { way }), () => new Order(l), { to: longOf(l) - 2 });
    assert.deepEqual([run.bumps, run.gold > 0, order.done], [0, true, true], `level ${L}: ${run.bumps} bumps, ${run.gold} golden apples, ${order.count} of ${order.size}: ${JSON.stringify(l)}`);
  }
});

test('pretend children get home too: almost four on Easy, almost six on Fast', () => {
  for (const [way, kid, levels] of [['easy', 'four', [0, 5, 10, 16]], ['fast', 'six', [3, 12, 20, 30]]]) for (const L of levels) {
    const l = some(L + 400, L), order = new Order(l), run = play(new OrderRoad(l, { way, order }), { kid: KIDS[kid], seed: L + 3, order, to: 400, live: true });
    assert.ok(run.state === 'won' && order.done && run.t < 170, `${way}, level ${L}: ${run.state} after ${run.t} s`);
  }
});

test('a day in the café: it opens after three smoothies, three guests, a present for each, and new guests tomorrow', () => {
  let day = '2026-12-30';
  const b = book(OPENS - 1), c = cafeOf(b, 'ana', () => day);
  assert.deepEqual([c.open, c.missing, c.left], [false, 1, 0]);
  for (const l of LEVELS.slice(2, 9)) b.star(l.id, 1);
  assert.deepEqual([c.open, c.missing, c.left], [true, 0, 3]);
  const first = c.guests.map((g) => g.who), came = new Set(LEVELS.slice(0, 9).map((l) => l.who));
  assert.ok(new Set(first).size === SEATS && first.every((w) => came.has(w)), `${first}`);
  b.star(NUMBERS[0].id, 1);
  assert.deepEqual(c.guests.map((g) => g.who), first, 'a new friend changes nobody today');
  const was = c.order(0);
  for (let i = 0; i < SEATS; i++) {
    const three = c.choice();
    assert.equal(new Set(three.map((g) => g.id)).size, 3);
    assert.deepEqual(c.choice(), three, 'the same three until one is taken');
    assert.deepEqual(c.serve(i, { bumps: 0, way: 'easy' }), { gift: true, harder: true });
    assert.ok(c.take(three[1].id));
    assert.deepEqual([c.left, c.gifts.length], [2 - i, i + 1]);
  }
  assert.deepEqual(c.order(0), was, 'what was ordered today stays the same');
  assert.equal(c.serve(0, {}).gift, false, 'one present each');
  const more = c.order(c.extra);
  assert.ok(!first.includes(more.who), 'then somebody else comes');
  assert.equal(c.serve(c.extra, { bumps: 9 }).gift, false);
  assert.notDeepEqual(c.order(c.extra), more, 'and then another one');
  day = '2026-12-31';
  assert.deepEqual([c.left, c.extra], [3, SEATS]);
  assert.ok(c.guests.every((g) => !first.includes(g.who)), 'others than yesterday');
  assert.equal(c.gifts.length, 3, 'the presents stay');
});

test('the orders follow the child: up without bumps, down after many, and the helper changes nothing', () => {
  const b = book(8), c = cafeOf(b, 'ana', () => '2026-12-30'), at = c.level;
  c.serve(0, { bumps: 0 }); assert.equal(c.level, at + 2);
  c.serve(1, { bumps: 2 }); assert.equal(c.level, at + 3);
  c.serve(2, { bumps: 5 }); assert.equal(c.level, at + 3);
  c.serve(3, { bumps: 12 }); assert.equal(c.level, at + 2);
  c.serve(4, { bumps: 0, way: 'help' }); assert.equal(c.level, at + 2);
  for (let i = 0; i < 40; i++) c.serve(5 + i, { bumps: 0 });
  assert.equal(c.level, TOP);
});

test('places open with the presents, and after the last present there are only coins', () => {
  const b = book(24), c = cafeOf(b, 'ana', () => '2026-12-30');
  assert.deepEqual([c.place, c.spots.filter((p) => p.open).length], ['orchard', 1]);
  c.place = 'dino'; assert.equal(c.place, 'orchard', 'not open yet');
  GIFTS.forEach((g) => c.take(g.id));
  assert.equal(c.place, 'dino'); assert.equal(c.spots.filter((p) => p.open).length, SPOTS.length);
  assert.deepEqual([c.choice(), c.serve(0, {}).gift], [[], false]);
  assert.equal(b.stars, 24, 'presents are not stars');
});
