// Fruit Hop: the rules (hop3-sim.js), how the roads are written (hop3-road.js), what goes into the glass (hop3-orders.js), throwing
// (hop3-throw.js), and that several iPads fill the same glass (hop3-duo.js). Robots and pretend children play it in hop3-fair.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { newRun, step, floorAt, zOf, topZ, WAYS, UP } from '../hop3-sim.js';
import { Road, endless, PLACES, PIECES, ROWS, RIDES, STEP, placeById } from '../hop3-road.js';
import { Order, OrderRoad, LEVELS, levelById } from '../hop3-orders.js';
import { FRUITS, LETTER, fruitById, some, word } from '../hop3-fruit.js';
import { ThrowRoad, basketFor } from '../hop3-throw.js';
import { forAll, together } from '../hop3-duo.js';
import { RUNNERS, runnerById } from '../hop3-runners.js';
import { seedOf } from '../hop3.js';

const BASKET = FRUITS.map((f) => f.id);
/** A road that is written down here, with plenty of plain road behind it. */
const lay = (text, way = 'easy') => { const r = new Road(way); r.enter('orchard'); r.add('. .'); r.add(text); r.add('. '.repeat(14)); return r; };
/** Runs along it, tapping at these beats (the road starts at beat 2). Returns the run, and what happened: [[name, beat, thing], ...] */
function go(road, taps = [], { to = road.at - 8, dt = 1 / 120, each = null, ...opts } = {}) {
  const run = newRun(road, opts), log = [];
  let n = 0;
  while (run.b < to && run.state === 'play') { const tap = n < taps.length && run.b >= taps[n]; if (tap) n++; step(run, dt, tap, (name, a, b) => log.push([name, Math.round(run.b * 100) / 100, a, b])); each?.(run); }
  return { run, log, all: (name) => log.filter((q) => q[0] === name), names: log.filter((q) => q[0] !== 'beat').map((q) => q[0]) };
}

test('a hop takes one beat and goes two metres up, however fast it goes', () => {
  for (const way of ['easy', 'fast']) {
    let high = 0;
    const { all } = go(lay('. . . . . .', way), [3], { way, each: (r) => { high = Math.max(high, r.y); } }), beat = all('land')[0][1] - all('hop')[0][1];
    assert.ok(Math.abs(high - UP) < 0.02, `${way}: ${high}`);
    assert.ok(Math.abs(beat - 1) < 0.03, `${way}: ${beat}`);
  }
  assert.ok(WAYS.easy.T > WAYS.fast.T && WAYS.easy.D / WAYS.easy.T < WAYS.fast.D / WAYS.fast.T, 'Easy is slower');
  assert.ok(WAYS.help.w > WAYS.easy.w && WAYS.easy.w > WAYS.fast.w, 'and an unexact tap is helped more');
});

test('landing on a fruit squashes it and bounces you on; running into it hurts', () => {
  const on = go(lay('. . a . . . .'), [3], { hearts: 3 });
  assert.deepEqual(on.names.slice(0, 4), ['hop', 'squash', 'bounce', 'unchain']);
  assert.deepEqual([on.run.squashed, on.run.bumps, on.run.hearts], [1, 0, 3]);
  const into = go(lay('. . a . . . .'), [], { hearts: 3 });
  assert.deepEqual([into.run.squashed, into.run.bumps, into.run.hearts], [0, 1, 2]);
  // three hearts, and then it's over
  const three = go(lay('. . a . . . a . . . a . . . a . .'), [], { hearts: 3 });
  assert.deepEqual([three.run.bumps, three.run.hearts, three.run.state], [3, 0, 'over']);
  // without hearts (an order) nothing ever ends early
  assert.equal(go(lay('. . a . . . a . . . a . . . a . .'), []).run.state, 'play');
});

test('nobody wants to land on a pineapple', () => {
  for (const spiky of ['p', '^']) {
    const { run, all } = go(lay(`. . . ${spiky} . . . .`), [4], { way: 'fast', hearts: 3 });
    assert.deepEqual([run.squashed, run.bumps, all('bump').length], [0, 1, 1], spiky);
    assert.equal(go(lay(`. . . ${spiky} . . . .`), [4.5], { way: 'fast', hearts: 3 }).run.bumps, 0, `over the ${spiky}`);
  }
});

test('a tap that is a bit too early or too late still lands on it, more so on Easy', () => {
  const ok = (way) => { let n = 0; for (let d = -0.6; d <= 0.6; d += 0.05) { const { run } = go(lay('. . . a . . . .', way), [4 + d], { way }); if (run.squashed && !run.bumps) n++; } return n * 0.05; };
  const [easy, fast] = [ok('easy'), ok('fast')];
  assert.ok(easy > fast + 0.15 && fast > 0.4, `${easy} of a beat on Easy, ${fast} on Fast`);
});

test('from fruit to fruit without touching the ground: ten in a row win a heart back', () => {
  const road = lay('. a . . . a b a b a b a b a b a b . . .'), { run, all } = go(road, [6], { hearts: 3 }); // (into the first one)
  assert.equal(run.bumps, 1);
  assert.equal(run.best, 12);
  assert.deepEqual(all('ten').map((q) => [q[2], q[3]]), [[10, true]]);
  assert.equal(run.hearts, 3);
  // with all three hearts: ten coins
  const full = go(lay('. . a b a b a b a b a b . . .'), [3], { hearts: 3 });
  assert.deepEqual([full.run.hearts, full.run.coins, full.all('ten')[0][3]], [3, 10, false]);
});

test('over the sea, from fruit to fruit; in the water a bubble comes, and on it goes', () => {
  const dry = go(lay('. . ~a ~b ~a . . .'), [3], { hearts: 3 });
  assert.deepEqual([dry.run.bumps, dry.run.squashed], [0, 3]);
  const wet = go(lay('. . ~ ~ ~ . . .'), [], { hearts: 3 });
  assert.deepEqual(wet.names.filter((n) => ['fall', 'pop', 'bump'].includes(n)), ['fall', 'pop']);
  assert.deepEqual([wet.run.hearts, wet.run.state, wet.run.on], [2, 'play', true]);
});

test('a second hop in the air, and a tap just as you land is a big bounce', () => {
  const twice = go(lay('. . . . . . . .', 'fast'), [3, 3.7], { way: 'fast' }); // (on Easy only where it helps: hop3-coach.test.mjs)
  assert.deepEqual(twice.names.slice(0, 3), ['hop', 'double', 'land']);
  assert.ok(twice.all('land')[0][1] > 4.4, 'further than one hop');
  const big = go(lay('. . a . . . . .'), [3, 4.05]), small = go(lay('. . a . . . . .'), [3]);
  assert.ok(big.names.includes('super'));
  assert.ok(big.all('land')[0][1] - small.all('land')[0][1] > 0.8);
  // and not a third one
  assert.equal(go(lay('. . . . . . . .', 'fast'), [3, 3.4, 3.8, 4.1], { way: 'fast' }).names.filter((n) => n === 'double').length, 1);
});

test('trampolines, platforms that go up and down, coins, hearts and golden apples', () => {
  const { run, names } = go(lay('. . T .+4G . . .'), [3]);
  assert.ok(names.includes('tramp') && run.gold === 1, 'a trampoline throws you up to the golden apple');
  assert.equal(go(lay('. . . . H . .'), [], { hearts: 3 }).run.coins, 5, 'a heart too many: coins');
  assert.equal(go(lay('. . * . . .')).run.coins, 3);
  const road = lay('. . .=1 .=1 .=1 . . .'), top = road.tops[0];
  assert.deepEqual([road.tops.length, top.b - top.a, top.z], [1, 3, STEP]);
  const up = go(road, [3], { to: 5 });
  assert.equal(up.run.top, top);
  assert.ok(Math.abs(up.run.y - STEP) < 1e-6);
  const moving = lay('. . .=2~ . .').tops[0], l = [0, 1, 2, 3].map((q) => topZ(moving, moving.b0 + q));
  assert.ok(Math.max(...l) - Math.min(...l) > 1, `it moves: ${l}`);
});

test('rides: the dinosaur runs through everything, the rest jump, and balloons go up when you tap', () => {
  const dino = go(lay('. . <dino . m . ^ . p . a . > . . .'), []);
  assert.deepEqual([dino.run.bumps, dino.run.squashed], [0, 3]);
  assert.equal(dino.all('crunch').length, 1);
  const cart = (taps) => go(lay('. . <cart . . . ^ . . . > . . .'), taps).run.bumps;
  assert.deepEqual([cart([]), cart([6.4])], [1, 0]);
  for (const k of ['sled', 'board']) assert.equal(go(lay(k === 'board' ? '. . <board ~ ~ ~a ~ ~ ~ > . . .' : '. . <sled . . a . . . > . . .'), []).run.squashed, 1, k);
  let up = 0, down = 9;
  go(lay('. . <fly ~ ~ ~ ~ ~ ~ ~ > . . . .'), [5, 5.4, 5.8, 6.2, 6.6], { each: (r) => { if (r.ride) up = Math.max(up, r.y); } });
  go(lay('. . <fly ~ ~ ~ ~ ~ ~ ~ > . . . .'), [], { each: (r) => { if (r.ride && r.b > 7) down = Math.min(down, r.y); } });
  assert.ok(up > 4 && down < 1.5, `${up} ${down}`);
  const vine = (taps) => go(lay('. . <vine ~ ~ ~ > . . . . .'), taps);
  assert.ok(vine([5.2]).all('land')[0][1] - vine([]).all('land')[0][1] > 0.6, 'a tap at the end of the swing: further');
  for (const k of ['dino', 'cart', 'sled', 'board', 'fly', 'vine']) assert.ok(readFileSync(new URL('../hop3-draw.js', import.meta.url), 'utf8').includes(k), `${k} is drawn`);
});

test('with the helper nothing goes wrong, and a tap does no harm', () => {
  const text = '. . x . ^ . x . . ~ . . ~x ~y ~ ~x . . x y ^ x . . T ~ ~T ~ . .', road = () => { const r = new Road('help'); r.enter('orchard'); r.add('. .'); r.add(text, { x: 'apple', y: 'banana' }); r.add('. '.repeat(14)); return r; };
  const alone = go(road(), [], { way: 'help' });
  assert.deepEqual([alone.run.bumps, alone.run.state], [0, 'play']);
  assert.ok(alone.names.includes('self'));
  for (let s = 1; s < 9; s++) { const taps = Array.from({ length: 60 }, (_, i) => i * 0.31 * s * 0.6 + 0.1); assert.equal(go(road(), taps, { way: 'help' }).run.bumps, 0, `with ${taps.length} taps`); }
});

test('one runs half a beat behind the other: the same road, and home at the same place', () => {
  const road = lay('. . a . . a . .'); road.finishAt(road.at);
  const end = (lag) => { const run = newRun(road, { lag }); for (let i = 0; i < 4000; i++) step(run, 1 / 60, run.on && road.things.some((t) => t.k === 'fruit' && !run.gone.has(t.id) && t.b - run.b < 1 && t.b > run.b)); return run; };
  const [a, b] = [end(0), end(0.5)];
  assert.equal(newRun(road, { lag: 0.5 }).b, -0.5);
  assert.deepEqual([a.state, b.state, a.squashed, b.squashed, a.bumps, b.bumps], ['won', 'won', 2, 2, 0, 0]);
  assert.ok(Math.abs(a.b - b.b - 0.5) < 0.01, 'beside each other at the counter');
});

test('how a road is written: holes, hills, numbers; what makes no sense is an error', () => {
  const r = new Road('easy'); r.enter('orchard');
  r.add('. . ~ ~ . / . \\ . a3 b, .');
  assert.equal(floorAt(r, 2.5), null);
  assert.equal(zOf(floorAt(r, 6), 6), 1);
  assert.equal(zOf(floorAt(r, 9), 9), 0);
  assert.deepEqual([r.things[0].f, r.things[0].n], ['apple', 3]);
  assert.ok(r.things.filter((t) => t.k === 'coin').length >= 3, 'coins show the way');
  assert.throws(() => new Road('easy').add('. ? .'), /What does "\?" mean/);
  assert.throws(() => new Road('easy').add('. <dino . .'), /Nobody gets off/);
  assert.throws(() => new Road('easy').add('. x .'), /What is a "x"/);
  // the end: what lies further on goes
  const e = lay('. . a . a . a . a . a'), n = e.things.length;
  e.finishAt(8);
  assert.ok(e.things.length < n && e.things.every((t) => t.b < 8) && floorAt(e, 14) && e.end > 8);
});

test('the glass: so many of each, in a row, sums, and what they do not like', () => {
  const o = new Order({ want: { a: 2, b: 1 } });
  assert.equal(o.ask(), 'two apples and one banana, please!');
  assert.deepEqual([o.take('apple').n, o.take('lemon').why, o.take('apple').all, o.take('apple').why, o.done], [1, 'other', true, 'other', false]);
  assert.deepEqual(o.spill(), { f: 'apple', n: 1 });
  o.take('banana');
  assert.equal(o.take('apple').done, true);
  assert.equal(o.spill(), null, 'nothing falls out of a full glass');
  assert.equal(o.take('apple').why, 'full');
  const two = new Order({ want: { h: 4 } });
  assert.deepEqual([two.take('cherries').n, two.take('cherries').done], [2, true], 'cherries come in twos');
  const row = new Order({ row: 'aba' });
  assert.match(row.ask(), /^First an apple, then a banana, and then an apple, please!$/);
  assert.deepEqual([row.take('banana').why, row.take('apple').in, row.take('apple').why, row.next], ['later', true, 'later', 'banana']);
  const sum = new Order({ sum: 5, times: 2 });
  assert.equal(sum.ask(), 'Numbers that make five, please! two glasses!');
  assert.deepEqual([sum.take('apple', 3).n, sum.take('apple', 4).why, sum.rest, sum.take('mango', 2).glass, sum.done, sum.spill()], [3, 'much', 2, 1, false, null]);
  sum.take('apple', 5);
  assert.ok(sum.done);
  const no = new Order({ any: 3, not: 'b' });
  assert.equal(no.ask(), 'three fruits, please. But no bananas!');
  no.take('apple');
  const oops = no.take('banana');
  assert.deepEqual([oops.why, oops.had.f, no.count], ['no', 'apple', 0]);
  assert.deepEqual([some('peach', 1), some('peach', 4), word(12), word(400)], ['one peach', 'four peaches', 'twelve', '400']);
});

test('24 orders: three in each place, everybody orders once, and all of it can be drawn and said', () => {
  assert.equal(LEVELS.length, 24);
  assert.deepEqual(LEVELS.map((l) => l.place), PLACES.flatMap((p) => [p.id, p.id, p.id]));
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, 24);
  assert.equal(new Set(LEVELS.map((l) => l.who)).size, 24);
  assert.equal(new Set(LEVELS.map((l) => l.name)).size, 24);
  for (const l of LEVELS) {
    assert.equal(runnerById[l.who]?.order, l.id, `${l.who} runs with you after ${l.name}`);
    for (const k of [...Object.keys(l.want || {}), ...(l.row || ''), ...(l.fruit || ''), ...(l.not || '')]) assert.ok(fruitById[LETTER[k]], `${l.id}: ${k}`);
    assert.doesNotMatch(new Order(l).ask(), /undefined|NaN/, l.id);
    for (const way of ['help', 'easy', 'fast']) { const r = new OrderRoad(l, { way }); for (let b = 0; b < 200; b += 7) r.need(b); assert.ok(r.at > 150, `${l.id} goes on until the glass is full`); assert.ok(r.things.filter((t) => t.k === 'gold').length >= 1, `${l.id}: a golden apple`); }
  }
  const PIC = readFileSync(new URL('../hop3-looks.js', import.meta.url), 'utf8');
  for (const f of FRUITS) assert.match(PIC, new RegExp(`\\b${f.id}: `), `${f.name} can be drawn`);
  assert.equal(RUNNERS.length, 42); // (30, and the twelve of Number Road)
});

test('the road brings what is still missing: whoever misses some gets more of them', () => {
  for (const id of ['splash', 'sunset', 'five', 'nobanana', 'crown']) {
    const l = levelById[id], order = new Order(l), road = new OrderRoad(l, { way: 'help', order }), run = newRun(road, { way: 'help', wants: (f, n) => order.wants(f, n) });
    let skip = 0;
    for (let i = 0; i < 60 * 400 && run.state !== 'won'; i++) step(run, 1 / 60, false, (name, th) => { if (name === 'squash' && skip++ % 3) order.take(th.f, th.n); }); // (every third one doesn't count)
    assert.ok(order.done && run.state === 'won', `${id}: ${order.count} of ${order.size}`);
  }
});

test('the long run: the same number is the same road; all eight places, then mixed; every piece makes sense', () => {
  const list = (o, to = 900) => { const r = endless({ way: 'fast', basket: BASKET, ...o }); for (let b = 30; b < to; b += 24) r.need(b); return r; };
  const text = (r) => JSON.stringify([r.things.slice(0, 400), r.floor.slice(0, 100)]);
  assert.equal(text(list({ seed: 5 })), text(list({ seed: 5 })));
  assert.notEqual(text(list({ seed: 5 })), text(list({ seed: 6 })));
  const r = list({ seed: 9 }), places = r.places.map((p) => p.id);
  assert.deepEqual(places.slice(0, 8), PLACES.map((p) => p.id));
  assert.ok(places.length > 12, 'and on it goes');
  places.forEach((p, i) => i && assert.notEqual(p, places[i - 1]));
  assert.ok(r.X(r.places[8].a) > 1900, `new places for ${r.X(r.places[8].a)} metres`);
  assert.ok(r.T(800) < r.T(0) * 0.75, 'it gets faster');
  for (const p of PIECES) assert.doesNotThrow(() => lay(p.t.replace(/\bx\b|(?<=[~=\d])x|x(?=[,;])/g, 'a').replace(/y/g, 'b').replace(/z|w/g, 'c')), p.t);
  // in every place there is a row of ten
  const fruit = r.things.filter((t) => t.k === 'fruit' && !fruitById[t.f].spiky);
  for (const p of r.places.slice(0, 8)) { let n = 0, best = 0, last = -9; for (const t of fruit) if (t.b >= p.a && t.b < p.b) { n = t.b - last <= 2.01 ? n + 1 : 1; best = Math.max(best, n); last = t.b; } assert.ok(best >= 10, `${p.id}: ${best} in a row`); }
  assert.ok(ROWS.length > 5 && Object.keys(RIDES).every((p) => placeById[p]));
});

test("today's road has the same number everywhere, and another one tomorrow", () => {
  assert.equal(seedOf('2026-12-28'), seedOf('2026-12-28'));
  const l = Array.from({ length: 60 }, (_, i) => seedOf(`2027-01-${i}`));
  assert.equal(new Set(l).size, 60);
  assert.ok(l.every((n) => Number.isInteger(n) && n > 0));
});

test('throwing: they land where there is room, one that fits is always there, and it always ends', () => {
  let seed = 1;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const way of ['help', 'easy', 'fast']) for (const l of LEVELS) {
    const order = new Order(l), road = new ThrowRoad(l, { way, order, seed: l.n * 3 + 1 }), run = newRun(road, { way: 'help', wants: (f, n) => order.wants(f, n) });
    let next = 1.5, t = 0;
    while (run.state !== 'won' && t < 240) {
      t += 1 / 60;
      step(run, 1 / 60, false, (name, a) => { if (name === 'squash') order.take(a.f, a.n); });
      if (t < next || order.done) continue;
      next = t + 0.7 + r() * 1.2;
      const c = basketFor(l, order, road.ahead(run.b, run.gone), r), fits = c.filter((q) => order.wants(q.f, q.n) > 0);
      assert.ok(fits.length || road.ahead(run.b, run.gone).length, `${l.id}: nothing to throw that fits`);
      const q = r() < 0.8 && fits.length ? fits[Math.floor(r() * fits.length)] : c[Math.floor(r() * c.length)], th = road.toss(run.b, q.f, q.n);
      if (th) assert.ok(th.b > run.b + 1.9 && th.b < run.b + 11 && floorAt(road, th.b), `${l.id}: ${th.b} for one at ${run.b}`);
    }
    assert.deepEqual([run.state, run.bumps, order.done], ['won', 0, true], `${way} ${l.id}`);
  }
});

test('several iPads: a bigger glass, and the same one for everybody', () => {
  for (const l of LEVELS) { assert.equal(forAll(l, 1), l); assert.equal(new Order(forAll(l, 2)).size, new Order(l).size * 2, l.id); assert.equal(new Order(forAll(l, 3)).size, new Order(l).size * 3, l.id); }
  const nr = (f) => FRUITS.findIndex((q) => q.id === f), l = levelById.sunset; // banana, orange, banana, orange, banana
  const got = { leo: [6, nr('orange'), 0, 9.5, nr('orange'), 0], ana: [4, nr('banana'), 0, 8, nr('banana'), 0, 12, nr('banana'), 0] };
  const a = together(l, got), b = together(l, { ana: got.ana, leo: got.leo });
  assert.deepEqual(a.glass.map((q) => q.f), ['banana', 'orange', 'banana', 'orange', 'banana']);
  assert.deepEqual(a.glass, b.glass);
  // both took the same one at the same moment: one of them counts
  const twice = together(l, { ana: [4, nr('banana'), 0], leo: [4, nr('banana'), 0] });
  assert.deepEqual(twice.list.map((q) => [q.id, q.in]), [['ana', true], ['leo', false]]);
  assert.equal(together(l, { ana: [4, 99, 0] }).glass.length, 0, 'something unknown does no harm');
});
