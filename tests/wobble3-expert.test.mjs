// The expert bridges (wobble3-expert.js) and what is different about them in the rules: tickets, parcels, less time. Every one can be
// done in as few trips as its third star asks for by thinking about the dots, even if somebody is no faster and no more exact than a
// child of nearly six; and not by tapping anybody or by sending everybody at once.
import { test } from 'node:test';
import assert from 'node:assert';
import { Bridge, FOLK, DT, WET } from '../wobble3-sim.js';
import { groupOf, play as walk } from '../wobble3-solve.js';
import { EXPERT, expertById } from '../wobble3-expert.js';
import { LEVELS, PLACES } from '../wobble3-levels.js';
import { child, flood, level, thinker } from './wobble3-child.mjs';
import { rng } from '../puzzles.js';

const run = (b, s, f) => { for (let i = 0; i < s / DT && !b.over; i++) { b.step(); f?.(); } return b; };

test('a ticket for every trip: later ones wait at the gate, and without tickets it is out', () => {
  const l = [], b = new Bridge({ l: 'mouse mouse mouse', r: '', bears: 40, tickets: 2, best: 2 }, (n, x) => { if (['ticket', 'trip', 'out'].includes(n)) l.push(`${n}${typeof x === 'number' ? x : ''}`); });
  b.send(0); run(b, 2); assert.equal(b.trips, 1); b.send(1); run(b, 1.5); assert.deepEqual([b.trips, b.folk[1].st], [1, 'on'], 'nobody is across yet: they go together');
  while (b.folk[0].st !== 'home') b.step();
  b.send(2); run(b, 0.6); assert.equal(b.folk[2].st, 'ready', 'the gate is shut'); assert.equal(b.folk[1].st, 'on');
  while (b.folk[1].st !== 'home') b.step();
  run(b, 1); assert.deepEqual([b.trips, b.folk[2].st], [2, 'on']); run(b, 12);
  assert.ok(b.over && !b.out); assert.deepEqual(b.stars, [true, true, true]); assert.deepEqual(l, ['ticket1', 'trip1', 'ticket2', 'trip2']);
  // one ticket too few
  const c = new Bridge({ l: 'mouse mouse', r: '', bears: 40, tickets: 1 }); c.send(0); run(c, 12); assert.ok(c.out && !c.over); assert.ok(!c.send(1), 'nobody goes without a ticket');
  // a splash costs the ticket of that trip
  const d = new Bridge({ l: 'elephant', r: 'mouse', bears: 3, tickets: 2 }); d.send(0); while (!d.splashes) d.step(); run(d, WET + 0.3); assert.deepEqual([d.trips, d.out, d.folk[0].st], [1, false, 'wait']);
  d.send(0); while (d.splashes < 2) d.step(); run(d, WET + 0.3); assert.ok(d.out);
  // and a normal bridge knows nothing of all this
  const n = new Bridge({ l: 'mouse mouse mouse', r: '', bears: 40 }); for (const i of [0, 1, 2]) { n.send(i); run(n, 12); } assert.ok(n.over && !n.out && n.trips === 3);
});

test('parcels weigh something or nothing, and it tips sooner', () => {
  const b = new Bridge({ l: 'mouse mouse', r: 'calf', packs: [3, null, 0], bears: 20 }); assert.deepEqual(b.folk.map((f) => [f.m, f.pack]), [[FOLK.mouse.m + 3, 3], [FOLK.mouse.m, null], [FOLK.calf.m, 0]]);
  const at = (hold) => { const q = new Bridge({ hang: [5], bears: 5, ...(hold ? { hold } : {}) }); q.hang(0, 4); let from = null; while (!q.splashes) { q.step(); if (q.creaking) from ??= q.t; } return q.t - from; };
  assert.ok(Math.abs(at(2) - 2) < 0.05 && Math.abs(at() - 3) < 0.05);
});

test('forty of them, one for every normal bridge, all with everything they need', () => {
  assert.equal(EXPERT.length, LEVELS.length); assert.equal(new Set(EXPERT.map((q) => q.name)).size, 40);
  EXPERT.forEach((q, n) => {
    const l = q.l.split(' '), r = q.r.split(' '), all = [...l, ...r];
    assert.deepEqual([q.id, q.n, q.place, q.no], [`${LEVELS[n].id}x`, n, LEVELS[n].place, LEVELS[n].no]); assert.equal(expertById[q.id], q);
    assert.ok(all.every((w) => FOLK[w]), q.id); assert.ok(l.length <= 4 && r.length <= 4 && all.length >= 4);
    assert.ok((q.tickets === q.best + 1 || (q.tickets === q.best + 2 && all.some((w) => FOLK[w].roll))) && q.best >= 2 && q.hold >= 1.8 && q.hold < 3); assert.ok(!q.star && !q.packs || q.packs.length === all.length);
    assert.deepEqual(q.trips.flat().sort((a, b) => a - b), all.map((_, i) => i), 'the way that is written down has everybody in it once'); assert.equal(q.trips.length, q.best);
    if (q.packs) assert.ok(q.packs.every((p, i) => p == null || (p >= 0 && p <= 3 && !FOLK[all[i]].roll && FOLK[all[i]].m + p <= 6)), `${q.id}: never heavier than six dots`);
  });
  for (const p of PLACES) { const n = EXPERT.filter((q) => q.place === p.id).map((q) => q.l.split(' ').length + q.r.split(' ').length); assert.ok(n[4] >= n[0], 'they grow'); }
  assert.equal(EXPERT.filter((q) => q.packs).length, 24);
});

for (const half of [0, 1]) test(`every expert bridge can be done in so few trips without a creak (${half + 1} of 2)`, () => {
  for (const L of EXPERT.filter((q) => q.n % 2 === half)) {
    const b = new Bridge(L); level(b);
    for (const ids of L.trips) { const g = groupOf(b.copy(), ids); assert.ok(g, `${L.id}: ${ids}`); assert.ok(walk(b, g), `${L.id}: ${ids}`); run(b, 0.5); }
    assert.ok(b.over && b.crown && b.trips === L.best, `${L.id} ${b.trips} ${b.creaks}`);
  }
});

const often = (L, mind, n) => { let ok = 0, all = 0; for (let s = 1; s <= n; s++) { const b = new Bridge(L), act = mind(rng(s * 23 + 5), L); while (!b.over && !b.out && b.t < 160) { act(b); b.step(); } if (b.over) { ok++; if (b.stars.every(Boolean)) all++; } } return [ok / n, all / n]; };
for (const part of [0, 1, 2, 3]) test(`it takes thinking, not luck and not fast fingers (${part + 1} of 4)`, () => {
  const sum = [0, 0, 0], late = { late: 0.6, off: 0.6 };
  for (const L of EXPERT.filter((q) => q.n % 4 === part)) {
    const [thinks, three] = often(L, thinker(), 10), [any] = often(L, child({ ...late, pick: 'any', every: 3 }), 20), [all] = often(L, flood(), 6);
    assert.ok(thinks >= 0.5 && three >= 0.2, `${L.id}: too hard, even for somebody who knows the dots and thinks (${thinks}, ${three})`);
    assert.ok(all <= 0.5, `${L.id}: everybody at once works (${all})`); assert.ok(thinks - any >= 0.2, `${L.id}: tapping anybody is as good (${any})`);
    [thinks, any, all].forEach((v, i) => { sum[i] += v / 10; });
  }
  assert.ok(sum[0] > 0.8 && sum[1] < 0.3 && sum[2] < 0.15, `${sum}`);
});

test('nobody shows their dots: whoever finds them out by sending two, and thinks, gets across within a few rounds; the light bulb always helps', () => {
  let rounds = 0;
  for (const L of EXPERT.filter((q) => q.no === 1 + (q.n >> 3) % 5 || q.no === 5)) {
    const known = new Set(), R = rng(L.n * 7 + 2); let n = 0, over = false;
    while (!over && n < 8) { const b = new Bridge(L), act = thinker({ known, help: n >= 5 })(R, L); if (n >= 3) b.folk.forEach((f) => known.add(f.id)); while (!b.over && !b.out && b.t < 160) { act(b); b.step(); } over = b.over; n++; }
    assert.ok(over, `${L.id}: ${n} rounds`); rounds += n;
  }
  assert.ok(rounds / 14 < 4.2, `${rounds}`);
});
