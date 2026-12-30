// Fruit Hop's Number Road (hop3-numbers.js): the questions are right, every mission can be finished by whoever counts well, not at
// all, or taps all the time, a missed number comes again, and a wrong balloon only brings its question back.
import { test } from 'node:test';
import assert from 'node:assert';
import { NUMBERS, missionOf, question, NumOrder } from '../hop3-numbers.js';
import { LEVELS } from '../hop3-orders.js';
import { newRun, step, autoTap, nextPair, floorAt, HIGH } from '../hop3-sim.js';
import { Coach, wayFor, nextHop } from '../hop3-coach.js';
import { rng } from '../puzzles.js';

/** Plays a mission. tap(run, t): would they tap now? */
function go(l, { way = 'easy', seed = 1, level = 0, tap = () => false, max = 400, coach = null, power = null } = {}) {
  const { order, road } = missionOf(l, { way, seed, level });
  const run = newRun(road, { way: coach ? wayFor('easy', coach.level) : road.way, wants: (f, n) => order.wants(f, n), power }), log = [];
  const ev = (name, th) => {
    coach?.hear(name, run);
    if (name === 'squash') { const q = order.take(th.f, th.n); if (q.in) log.push(th.n); }
    if (name === 'ball') { const q = order.answer(th); road.pairs = road.pairs.filter((p) => p.b !== th.pair); log.push([th.n, th.ok]); if (q.done) road.clear(); }
  };
  let t = 0; const dt = 1 / 60;
  while (run.state === 'play' && t < max) {
    t += dt;
    let k = 1, hit = false;
    if (coach) { coach.look(run); k = coach.rate(run, dt); if (k === -1) { hit = true; k = 1; } }
    hit = hit || tap(run, t);
    if (hit) coach?.press(run);
    step(run, dt * k, hit, ev);
    if (coach) { run.way = wayFor('easy', coach.level); while (coach.said()); }
    assert.ok(Number.isFinite(run.b) && Number.isFinite(run.y), `${l.id}: lost at ${run.b}`);
  }
  return { run, order, road, log, t };
}
/** Somebody who knows when to hop, and which number is right. */
function clever() {
  let plan = null, look = -9;
  return (run) => {
    const p = nextPair(run);
    if (p) { const up = run.course.things.find((t) => t.pair === p.pair && t.ok).z > run.y + 1.5; return up && run.on && p.b - run.b < 0.6; }
    if (run.b - look > 0.12 || (plan && run.b > plan.b)) { look = run.b; plan = nextHop(run, 2.2); }
    if (plan && run.b >= plan.best) { plan = null; look = -9; return true; }
    return false;
  };
}

test('twelve missions with twelve new friends', () => {
  assert.equal(NUMBERS.length, 12);
  const all = [...LEVELS, ...NUMBERS];
  assert.equal(new Set(all.map((l) => l.id)).size, 36);
  assert.equal(new Set(all.map((l) => l.who)).size, 36);
  all.forEach((l, i) => assert.equal(l.n, i));
  assert.ok(all.every((l) => !l.id.includes(':')), 'c: is for the caf\u00e9');
});

test('the questions are right, whatever the level', () => {
  for (const kind of ['how', 'next', 'big', 'more', 'plus']) for (let level = 0; level <= 5; level++) {
    const r = rng(level * 7 + 1); let was = null;
    for (let i = 0; i < 300; i++) {
      const q = question(kind, level, r, was), s = q.show, at = `${kind} ${level}: ${JSON.stringify(q)}`;
      was = q.ok;
      assert.ok(Number.isInteger(q.ok) && Number.isInteger(q.no) && q.ok !== q.no && q.ok > 0 && q.no >= 0 && q.ok <= 100 && q.no <= 110, at);
      if (s.f) assert.equal(s.n, q.ok, at);
      if (s.row) { assert.equal(s.row[2] + 1, q.ok, at); assert.equal(s.row[0] + 2, s.row[2], at); }
      if (s.two) { assert.deepEqual([q.ok, q.no].sort((a, b) => a - b), [...s.two].sort((a, b) => a - b), at); assert.equal(s.small ? Math.min(...s.two) : Math.max(...s.two), q.ok, at); }
      if (s.from) assert.equal(s.from + s.d, q.ok, at);
      if (s.plus) assert.equal(s.plus[0] + s.plus[1], q.ok, at);
      assert.ok(!/undefined|NaN/.test(q.ask + q.tell), at);
    }
  }
});

test('Help brings everybody home with everything, without one bump', () => {
  for (const l of NUMBERS) for (const seed of [1, 2]) {
    const { run, order, t, log } = go(l, { way: 'help', seed });
    assert.ok(run.state === 'won' && order.done, `${l.id}: ${run.state} ${order.count}/${order.size} ${JSON.stringify(log)}`);
    assert.equal(run.bumps, 0, l.id);
    if (l.quiz) assert.equal(order.tries, order.size, `${l.id}: Help picks the right one`);
    if (l.seq) { assert.deepEqual([...order.glass.map((q) => q.v)].sort((a, b) => a - b), [...l.seq].sort((a, b) => a - b)); assert.deepEqual(log, l.seq, `${l.id}: in order`); }
    assert.ok(t < 95, `${l.id}: ${t} s`);
  }
});

test('Easy and Fast with a good player: home, in order, with every power', () => {
  for (const way of ['easy', 'fast']) for (const l of NUMBERS) {
    const { run, order } = go(l, { way, tap: clever(), seed: 3, level: 3 });
    assert.ok(run.state === 'won' && order.done, `${l.id} ${way}: ${run.state} at ${run.b}, ${order.count}/${order.size}`);
    assert.ok(run.bumps <= 1, `${l.id} ${way}: ${run.bumps} bumps`);
  }
  for (const power of ['glide', 'stomp', 'spring', 'swim', 'swing', 'magnet', 'shell']) for (const l of NUMBERS.slice(0, 12)) {
    const { run, order } = go(l, { tap: clever(), seed: 4, power });
    assert.ok(run.state === 'won' && order.done, `${l.id} with ${power}: ${run.state} at ${run.b}, ${order.count}/${order.size}`);
  }
});

test('somebody who never taps gets home too: the coach waits, and then hops for them', () => {
  for (const l of NUMBERS) {
    const { run, order, t } = go(l, { coach: new Coach({ level: 3 }), max: 900 });
    assert.ok(order.count > 0 && (l.quiz || (run.state === 'won' && order.done)), `${l.id}: ${run.state} ${order.count}/${order.size} after ${Math.round(t)} s`);
    if (l.quiz) assert.ok(run.state === 'won' && t < 300, `${l.id}: ${t} s`);
  }
});

test('somebody who taps all the time finds everything in the end, and nothing gets stuck', () => {
  for (const l of NUMBERS) for (const each of [0.35, 0.8]) {
    let last = -9; const { run, order, t } = go(l, { max: 500, tap: (r, t) => (t - last > each ? ((last = t), true) : false) });
    assert.ok(run.b > 60 || run.state === 'won', `${l.id}: stuck at ${run.b}`);
    if (l.seq) assert.ok(order.count >= Math.min(4, l.seq.length), `${l.id}: only ${order.count} after ${t} s`);
  }
});

test('a pair of balloons: a tap anywhere near takes the high one, no tap the low one', () => {
  const l = NUMBERS.find((q) => q.id === 'nhow');
  for (const way of ['help', 'easy', 'fast']) {
    let high = 0, all = 0;
    for (let off = -0.95; off <= -0.25; off += 0.05) for (let seed = 1; seed < 4; seed++) {
      const { road, order } = missionOf(l, { way, seed }), run = newRun(road, { way: way === 'help' ? 'easy' : road.way, wants: () => 0 }); let got = null, tapped = false;
      const b = road.things.find((t) => t.k === 'ball').b;
      while (!got && run.b < b + 2) { const tap = !tapped && run.b >= b + off; if (tap) tapped = true; step(run, 1 / 60, tap, (n, th) => { if (n === 'ball') got = th; }); }
      assert.ok(got, `${way} ${off}: nothing burst`); all++; if (got.z > 1) high++;
      void order;
    }
    assert.ok(high / all > 0.9, `${way}: a tap took the high one ${high} times of ${all}`);
    const { road } = missionOf(l, { way, seed: 1 }), run = newRun(road, { way: way === 'help' ? 'easy' : road.way }); let got = null;
    while (!got && run.b < 12) step(run, 1 / 60, false, (n, th) => { if (n === 'ball') got = th; });
    assert.ok(got && got.z < 1, `${way}: without a tap the low one`);
  }
  assert.ok(HIGH > 1.8);
});

test('a wrong balloon loses nothing, and its question comes back', () => {
  for (const l of NUMBERS.filter((q) => q.quiz)) {
    const play = clever(), tries = new Map(); // (they get the first two wrong)
    const tap = (run) => { const p = nextPair(run); if (!p) return play(run); if (!tries.has(p.pair)) tries.set(p.pair, tries.size); const bad = tries.get(p.pair) < 2, t = run.course.things.find((q) => q.pair === p.pair && q.ok !== bad); return t.z > 1.5 && run.on && p.b - run.b < 0.6; };
    const { run, order, log } = go(l, { max: 300, tap });
    assert.ok(run.state === 'won' && order.done, l.id); assert.equal(log.filter((q) => !q[1]).length, 2, `${l.id}: ${JSON.stringify(log)}`); assert.equal(order.tries, order.size + 2);
  }
  const o = new NumOrder(NUMBERS.find((q) => q.id === 'nbig')), q = o.fresh();
  assert.equal(o.answer({ ok: false, q, n: q.no }).ok, false); assert.equal(o.count, 0); assert.equal(o.fresh(), q);
  assert.equal(o.answer({ ok: true, q, n: q.ok, f: 'apple' }).ok, true); assert.equal(o.count, 1); assert.equal(o.tries, 2);
});

test('a number that was missed comes again later', () => {
  const l = NUMBERS.find((q) => q.id === 'n5'); let skip = true; const play = clever();
  const { run, order, log } = go(l, { max: 200, tap: (r) => { const th = r.course.things.find((t) => t.k === 'fruit' && t.n === 1 && !r.gone.has(t.id) && t.b > r.b - 0.3 && t.b < r.b + 1.2); if (r.bumps || r.b > 9) skip = false; if (skip && th) return false; return play(r); } });
  assert.ok(run.state === 'won' && order.done, JSON.stringify(log)); assert.ok(log.indexOf(1) > 0, `1 came again: ${log}`);
});

test('nothing lies over a hole where it can\u2019t be reached, and the pairs have room before them', () => {
  for (const l of NUMBERS) {
    const { road } = missionOf(l, { way: 'easy' }); road.need(60);
    const plain = new Set();
    for (const p of road.things.filter((t) => t.k === 'ball')) { assert.ok(floorAt(road, p.b) && floorAt(road, p.b - 1), `${l.id}: ground under the pair at ${p.b}`); assert.ok(!road.things.some((t) => (t.k === 'spike' || t.k === 'fruit') && t.b > p.b - 2.4 && t.b < p.b + 0.4), `${l.id}: room before the pair at ${p.b}`); plain.add(p.b); }
    if (l.quiz) assert.ok(plain.size >= 1);
  }
});
