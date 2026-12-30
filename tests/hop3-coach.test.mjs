// Somebody who is still learning Fruit Hop (hop3-coach.js, and way.wise in hop3-sim.js): on Easy one tap too many spoils nothing, one
// that comes too early is kept, and with the lesson a child who double-taps, forgets to tap and mistimes hardly bumps into anything.
import { test } from 'node:test';
import assert from 'node:assert';
import { Road } from '../hop3-road.js';
import { LEVELS, Order, OrderRoad } from '../hop3-orders.js';
import { newRun, step, sizeOf, placeOf, floorAt, HW, PH } from '../hop3-sim.js';
import { Coach, wayFor, startLevel } from '../hop3-coach.js';
import { NUMBERS } from '../hop3-numbers.js';
import { rng } from '../puzzles.js';

const lay = (words, way = 'easy') => { const r = new Road(way); r.add(words); return r; };
/** Taps at these beats. */
function go(words, taps, { way = 'easy', level = 0, to = 9 } = {}) {
  const road = lay(words, way), run = newRun(road, { way: way === 'easy' ? wayFor('easy', level) : way }), names = [], l = [...taps];
  while (run.b < to && run.state === 'play') { const tap = l.length > 0 && run.b >= l[0]; if (tap) l.shift(); step(run, 1 / 90, tap, (n) => n !== 'beat' && names.push(n)); }
  return { run, names };
}

test('on Easy a second tap in the air doesn\u2019t carry anybody past the fruit; on Fast it does', () => {
  for (const second of [3.55, 3.7, 3.85, 4.1, 4.3]) for (const level of [0, 1, 2, 3]) {
    const { run, names } = go('. . . . a . . . . . . .', [3.3, second], { level, to: 6 });
    assert.deepEqual([run.squashed, run.bumps, names.includes('double')], [1, 0, false], `tapped again at ${second}, level ${level}: ${names}`);
  }
  const fast = go('. . . . a . . . . . . .', [3.3, 3.7], { way: 'fast', to: 6 });
  assert.deepEqual([fast.run.squashed, fast.names.includes('double')], [0, true]);
});
test('who can glide does so wherever nothing is lost, and not past a fruit', () => {
  const g = (words) => { const road = lay(words), run = newRun(road, { way: wayFor('easy', 0), power: 'glide' }), names = [], l = [3.3, 3.7]; while (run.b < 7) { const tap = l.length > 0 && run.b >= l[0]; if (tap) l.shift(); step(run, 1 / 90, tap, (n) => names.push(n)); } return names; };
  assert.ok(g('. . . . . . . . . . .').includes('glide'));
  const n = g('. . . . a . . . . . . .'); assert.ok(n.includes('squash') && !n.includes('glide'), `${n}`);
});
test('mad tapping in the air: still on the fruit', () => {
  const { run } = go('. . . . a . . . . . . .', [3.3, 3.45, 3.6, 3.75, 3.9, 4.02], { to: 4.6 });
  assert.deepEqual([run.squashed, run.bumps], [1, 0]);
});
test('but where a second hop helps, it is a real one: over a wide hole, and up to a golden apple', () => {
  const hole = go('. . . ~ ~ . . . . .', [2.7, 3.5], { to: 7 });
  assert.ok(hole.names.includes('double') && hole.run.bumps === 0 && !hole.names.includes('fall'), `${hole.names}`);
  const gold = go('. . . . .+4.3G . . . . .', [3.1, 3.6], { to: 7 });
  assert.ok(gold.names.includes('double') && gold.run.gold === 1, `${gold.names}`);
});
test('a tap that comes too early for a good hop is kept until it fits', () => {
  let kept = 0;
  for (const level of [0, 1, 2, 3]) {
    for (let b = 2.5; b < 3.75; b += 0.05) { const { run, names } = go('. . . . a . . . . . . .', [b], { level, to: 5 }); assert.deepEqual([run.bumps, level, b.toFixed(2)], [0, level, b.toFixed(2)], `${names}`); kept += names.includes('ready') ? 1 : 0; }
  }
  assert.ok(kept > 0, 'some of them are kept (and others stretched or shortened)');
});

/** A child who looks at what comes next, taps more or less near, forgets it now and then, and often taps again in the air. */
function child(l, { near, err, twice, skip, mash }, { coach, seed }) {
  const order = new Order(l), road = new OrderRoad(l, { way: 'easy', order }), run = newRun(road, { way: wayFor('easy', coach?.level ?? 0), wants: (f, n) => order.wants(f, n) }), r = rng(seed), dt = 1 / 60;
  const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) * 1.414; };
  let t = 0, last = -9, was = null, want = 0, more = [], doubles = 0;
  const ev = (n, th) => { if (n === 'double') doubles++; if (n === 'squash') order.take(th.f, th.n); coach?.hear(n, run); };
  while (run.state === 'play' && t < 400) {
    t += dt;
    coach?.look(run);
    const rate = coach ? coach.rate(run, dt) : 1, T = road.T(run.b);
    let tap = false;
    if (run.on && t - last > 0.3) {
      let at = null;
      for (let i = run.i; i < road.things.length && road.things[i].b < run.b + 3; i++) { const th = road.things[i]; if (run.gone.has(th.id) || !['fruit', 'spike'].includes(th.k)) continue; const [x, z] = placeOf(road, th, run.b); if (x < run.b || z > run.y + PH || z + sizeOf(th).h < run.y) continue; at = { id: th.id, e: x - (sizeOf(th).r * 0.86 + HW) / road.D0 }; break; }
      const f = run.top || floorAt(road, run.b);
      if (f && !run.ride && !floorAt(road, f.b + 0.05) && (!at || f.b < at.e)) at = { id: `hole${f.b}`, e: f.b };
      if (at) { if (at.id !== was) { was = at.id; want = r() < skip ? -9 : near + gauss() * err; } if ((at.e - run.b) * T < want) tap = true; }
    }
    if (coach?.waiting && coach.held > 0.8 + 0.6 * r()) tap = true;
    if (r() < mash * dt) tap = true;
    if (more.length && t >= more[0]) { more.shift(); tap = true; } else if (tap && r() < twice) { more = [t + 0.16 + r() * 0.36]; if (r() < 0.35) more.push(more[0] + 0.2 + r() * 0.25); }
    if (rate === -1) tap = true;
    if (tap) { last = t; coach?.press(run); }
    if (coach) { run.way = wayFor('easy', coach.level); while (coach.said()); }
    step(run, dt * Math.max(0, rate), tap, ev);
  }
  assert.ok(run.state === 'won' && order.done, `${l.id}: home with a full glass`);
  return { bumps: run.bumps, doubles, t };
}
test('a child who double-taps, forgets to tap and mistimes: with the lesson hardly a bump, and hardly a second hop', () => {
  const LEARNS = { near: 0.3, err: 0.2, twice: 0.65, skip: 0.2, mash: 0.25 }, mean = (lesson) => { const s = { bumps: 0, doubles: 0, t: 0 }; let n = 0; for (const l of LEVELS.slice(0, 12)) for (const seed of [31, 62, 93]) { const q = child(l, LEARNS, { coach: lesson ? new Coach({ level: 3 }) : null, seed: seed + l.n }); n++; for (const k in s) s[k] += q[k]; } for (const k in s) s[k] /= n; return s; };
  const a = mean(true), b = mean(false), all = JSON.stringify([a, b]);
  assert.ok(a.bumps < 1 && a.doubles < 1.5 && a.t < 80, all);
  assert.ok(b.bumps > a.bumps * 3 && b.doubles < 3, all);
});
test('a wide stream needs two taps, whoever runs there: a mat with two dots, and a ring in the air', () => {
  const words = '. . . . . . ~ ~ . . . . . . .', far = (taps, level) => { const { run, names } = go(words, taps, { level, to: 9.6 }); return !names.includes('fall') && run.b > 9; };
  for (const level of [0, 1, 2, 3]) {
    let one = 0, two = 0;
    for (let b = 4.4; b < 5.9; b += 0.1) { one += far([b], level); for (let d = 0.3; d < 1.1; d += 0.1) two += far([b, b + d], level); }
    assert.ok(one === 0 && two > 25, `level ${level}: ${one} with one tap, ${two} with two`);
  }
  // somebody who doesn't tap: the coach waits on the mat and at the ring, and shows both taps
  const road = lay(words), run = newRun(road, { way: wayFor('easy', 3) }), c = new Coach({ level: 3 }), marks = [], said = [], names = [];
  for (let t = 0; t < 60 && run.b < 10; t += 1 / 60) { const m = c.look(run), rate = c.rate(run, 1 / 60); if (m && !marks.includes(m)) marks.push(m); if (rate === -1) c.press(run); step(run, Math.max(0, rate) / 60, rate === -1, (n) => { names.push(n); c.hear(n, run); }); for (let w = c.said(); w; w = c.said()) said.push(w); }
  assert.deepEqual([run.bumps, names.includes('double'), said.includes('two')], [0, true, true], `${names}`);
  const [a, b] = marks; assert.ok(a.taps === 2 && a.at.on && b.second && !b.at.on && Math.abs(a.then.y - b.at.y) < 1.2, 'the mat, then the ring');
});
test('one stream or fruit after the other: Number Road starts with one tap, brings two in slowly, and says so when somebody always taps twice', () => {
  const wide = (id) => NUMBERS.find((l) => l.id === id).road.filter((w) => /~ ~ /.test(w) && !w.includes('<')).length;
  assert.deepEqual([wide('n5'), wide('n10') > 0, wide('n10') < wide('ntwos'), wide('ntwos') >= 5], [0, true, true, true]);
  const c = new Coach({ level: 3 }), road = lay('. . . . a . . . . a . . . .'), run = newRun(road, { way: wayFor('easy', 3) }), said = [];
  for (let i = 0; i < 3; i++) c.hear('flip', run);
  c.look(run); for (let w = c.said(); w; w = c.said()) said.push(w);
  assert.deepEqual([said, c.mark.taps], [['one'], 1]);
});
test('who starts where: new, or bumping a lot, the whole lesson; who mostly gets home without a bump needs none', () => {
  assert.deepEqual([startLevel({ brought: 0 }), startLevel({ brought: 24, clean: 3 }), startLevel({ brought: 24, clean: 10 }), startLevel({ brought: 24, clean: 20 })], [3, 3, 2, 0]);
});
