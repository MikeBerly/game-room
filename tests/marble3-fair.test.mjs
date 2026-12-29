// Is the Marble Run fair? The tower of Keep it rolling (marble3-tower.js), section by section and with a robot that climbs it, and
// pretend children of different ages in the tower and at the puzzles: they get somewhere, and it gets harder bit by bit.
import { test } from 'node:test';
import assert from 'node:assert';
import { KINDS, Machine, fits, run, sizeOf, touches } from '../marble3-sim.js';
import { parse, parseHand } from '../marble3-text.js';
import { BALLS, MOST, PACE, TH, TW, Tower, ZONE, catalogue } from '../marble3-tower.js';
import { LEVELS3, setup } from '../marble3-levels.js';
import { PLACES3 } from '../marble3-land.js';
import { solve } from '../marble3-solve.js';
import { climber, puzzler } from './marble3-child.mjs';

const mid = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1], avg = (l) => l.reduce((a, b) => a + b, 0) / l.length;
/** One marble through a section, with these pieces in the gap. */
function through(q, put) {
  const m = new Machine({ w: TW, h: TH + 1, items: [{ k: 'start', x: q.gx + 1, y: 0 }, ...parse(q.on), { k: 'gate', x: q.x1, y: TH }, ...put], send: 'p', first: 0.02 }), o = m.marbles[0];
  let star = false;
  while (!m.over && m.t < 14 && o.state !== 'cup' && o.state !== 'out') { m.step(); if (q.star && touches(o, q.star)) star = true; }
  return { ok: o.state === 'cup', star, t: m.t };
}

test('every gap in the tower can be closed in several ways, the star can be had, and nothing works by itself', () => {
  const all = catalogue().flat(2), ways = [[], [], []];
  assert.ok(all.length > 400, `${all.length} sections`);
  assert.deepEqual(catalogue().map((l) => l.every((k) => k.length > 12)), Array(8).fill(true), 'enough of them for each gate');
  for (const q of all) {
    const id = `${q.n}: ${q.on} | ${q.give}`, on = [{ k: 'start', x: q.gx + 1, y: 0 }, ...parse(q.on), { k: 'gate', x: q.x1, y: TH }], give = parseHand(q.give);
    assert.equal(give.length, 3, id);
    assert.equal(through(q, []).ok, false, `${id} works by itself`);
    for (const a of [parse(q.best), parse(q.sb)]) { assert.ok(give.some((g) => g.k === a[0].k) && fits(on, a[0], null, TW, TH + 1) && a[0].y >= ZONE[0] && a[0].y + sizeOf(a[0]).h <= ZONE[1] + 1, id); const r = through(q, a); assert.ok(r.ok && r.t < 12, id); }
    if (q.star) assert.ok(through(q, parse(q.sb)).star, `${id}: the star`);
    if (q.n % 6) continue; // (counting every spot takes a while: a sixth of them)
    let n = 0;
    for (const g of give) for (let r = 0; r < KINDS[g.k].turns; r++) { const s = sizeOf({ ...g, r }); for (let y = ZONE[0]; y + s.h <= ZONE[1] + 1; y++) for (let x = 0; x + s.w <= TW; x++) { const p = { ...g, x, y, r }; if (fits(on, p, null, TW, TH + 1) && through(q, [p]).ok) n++; } }
    assert.ok(n >= [10, 5, 3][q.c], `${id}: only ${n} spots`);
    ways[q.c].push(n);
  }
  assert.ok(avg(ways[0]) > avg(ways[1]) && avg(ways[1]) > avg(ways[2]), 'and it gets harder');
});

test('a robot climbs the tower as far as it likes, at every speed', () => {
  for (const way of Object.keys(PACE)) for (const seed of [1, 2, 3, 77]) {
    const t = new Tower({ seed, way });
    while (!t.over && t.at < 150 && t.t < 3000) { const q = t.site; if (q) assert.ok(t.put({ ...q.sb }, q), `${way} ${seed}: section ${q.i} ${q.n}`); t.step(1 / 20); }
    assert.deepEqual([t.over, t.at, t.missed, t.metres], [false, 150, 0, 900], `${way} ${seed}`);
    assert.equal(t.balls, MOST, 'the stars bring more marbles');
    assert.ok(new Set(t.list.map((s) => s.place)).size >= 1);
  }
});

test('the same seed is the same tower; without any help it is over after three marbles, and one that waits does wait', () => {
  const text = (t) => t.list.map((s) => `${s.gx}${JSON.stringify(s.items)}${JSON.stringify(s.give)}`).join(), a = new Tower({ seed: 5 }), b = new Tower({ seed: 5 }), c = new Tower({ seed: 6 });
  for (const t of [a, b, c]) t.grow(30);
  assert.equal(text(a), text(b)); assert.notEqual(text(a), text(c));
  const t = new Tower({ seed: 4, way: 'slow' }); let missed = 0;
  while (!t.over && t.t < 200) t.step(1 / 30, (n) => { if (n === 'miss') missed++; });
  assert.deepEqual([t.over, missed], [true, BALLS]);
  const w = new Tower({ seed: 4, way: 'wait' });
  for (let i = 0; i < 60 * 30; i++) w.step(1 / 30);
  assert.deepEqual([w.over, w.missed, w.rolling], [false, 0, false]);
});

test('pretend children in the tower: the quicker they are the further they get, and everybody gets somewhere', () => {
  const KIDS = { quick: { see: 1.3, move: 1.2, right: 0.72, slip: 0.05 }, later: { see: 2, move: 1.6, right: 0.6, slip: 0.1 }, first: { see: 3, move: 2.1, right: 0.45, slip: 0.15 }, small: { see: 4, move: 3, right: 0.3, slip: 0.25 } }, m = {};
  for (const [k, o] of Object.entries(KIDS)) for (const way of Object.keys(PACE)) m[`${k} ${way}`] = mid(Array.from({ length: 16 }, (_, i) => climber({ seed: i + 1, way, ...o, most: way === 'wait' ? 300 : 900 }).metres));
  const say = JSON.stringify(m);
  for (const way of ['slow', 'fast']) assert.ok(m[`quick ${way}`] > m[`later ${way}`] && m[`later ${way}`] > m[`first ${way}`] && m[`first ${way}`] > m[`small ${way}`], say);
  assert.ok(m['small wait'] >= 100, `the marble waits for a small one: ${say}`);
  assert.ok(m['first slow'] >= 90 && m['first slow'] <= 600, say);
  assert.ok(m['quick fast'] < 900, `also a quick one meets their match: ${say}`);
});

for (const [half, list] of [['first four', PLACES3.slice(0, 4)], ['last four', PLACES3.slice(4)]]) test(`pretend children at the puzzles, the ${half} places: the first ones go well, and the last ones are hard`, () => {
  const tries = (id) => { const l = LEVELS3.find((q) => q.id === id), { fixed, give } = setup(l); return Array.from({ length: 6 }, (_, i) => puzzler({ items: fixed, give, send: l.send, stars: l.stars }, { seed: 100 + i, most: 30 })); }, said = [];
  let easy = 0, hard = 0;
  for (const p of list) {
    const a = tries(`${p.id}1`), b = tries(`${p.id}2`), z = tries(`${p.id}6`), n = [a, b, z].map((l) => avg(l.map((r) => r.tries)));
    said.push(`${p.id} ${n.map((v) => v.toFixed(1)).join('/')}`);
    assert.ok(a.filter((r) => !r.gave).length >= 5, `${p.id}1 is too hard for the first one: ${n[0]}`);
    assert.ok(n[0] < 10, `${p.id}1: ${n[0]}`);
    assert.ok(n[0] < n[2], `${p.id}: the last one is harder`);
    easy += n[0]; hard += n[2];
  }
  assert.ok(hard > easy * 2.5, said.join(', '));
});

test('most puzzles have many answers: a robot finds four of them at once', () => {
  const n = LEVELS3.map((l) => { const { fixed, give } = setup(l); return [l.id, solve({ items: fixed, give, send: l.send }, { most: l.crown, count: 4, nodes: 3000 }).found.length]; });
  assert.ok(n.filter(([, k]) => k >= 4).length >= 32, JSON.stringify(n)); // (the others are the hard ones at the end, and some that take longer to find)
});
