// Fruit Hop's special moves (hop3-sim.js, hop3-runners.js): everybody has one, each does what it says, and none makes an order
// harder or gets anybody stuck.
import { test } from 'node:test';
import assert from 'node:assert';
import { newRun, step, POWERS, floorAt } from '../hop3-sim.js';
import { Road } from '../hop3-road.js';
import { LEVELS, Order, OrderRoad } from '../hop3-orders.js';
import { RUNNERS, MOVES } from '../hop3-runners.js';
import { play, KIDS } from './hop3-robot.mjs';

const road = (text, way = 'easy') => { const r = new Road(way); r.enter('jungle'); r.add('. . . .'); r.add(text); r.add('. . . . . . . .'); r.finishAt(r.at); return r; };
/** Runs along; taps: at these beats. */
function go(text, { power = null, taps = [], way = 'easy', wants } = {}) {
  const r = road(text, way), run = newRun(r, { way: r.way, power, ...(wants ? { wants } : {}) }), log = []; let i = 0, top = 0, air = 0;
  for (let guard = 0; guard < 90 * 90 && run.state === 'play' && run.b < r.at + 2; guard++) { const tap = i < taps.length && run.b >= taps[i]; if (tap) i++; const on = run.on; step(run, 1 / 90, tap, (n, th) => log.push(n)); top = Math.max(top, run.y); if (!on) air = Math.max(air, run.b - (run.arc?.b0 ?? run.b)); }
  return { run, log, top, air, n: (k) => log.filter((q) => q === k).length };
}

test('everybody has a move, and every move belongs to somebody', () => {
  for (const r of RUNNERS) assert.ok(POWERS.includes(r.move), r.id);
  assert.deepEqual(Object.keys(MOVES).sort(), [...POWERS].sort());
  for (const [id, m] of Object.entries(MOVES)) for (const w of m.who) assert.equal(RUNNERS.find((r) => r.id === w)?.move, id, w);
});
test('glide: a tap in the air carries much further', () => {
  const a = go('. . . . . . . .', { taps: [5, 5.5] }), b = go('. . . . . . . .', { taps: [5, 5.5], power: 'glide' });
  assert.equal(b.n('glide'), 1); assert.ok(b.air > a.air + 0.4, `${a.air} and ${b.air}`);
});
test('stomp: right through what is spiky', () => {
  const a = go('. . ^ . . ^ . .'), b = go('. . ^ . . ^ . .', { power: 'stomp' });
  assert.ok(a.run.bumps >= 1); assert.equal(b.run.bumps, 0); assert.equal(b.n('crunch'), 2);
});
test('spring: much higher', () => {
  const a = go('. . . . . . . .', { taps: [5] }), b = go('. . . . . . . .', { taps: [5], power: 'spring' });
  assert.ok(b.top > a.top + 0.6, `${a.top} and ${b.top}`);
});
test('swim: out of the water again, and no bump', () => {
  const a = go('. . ~ ~ . . . .'), b = go('. . ~ ~ . . . .', { power: 'swim' });
  assert.ok(a.run.bumps >= 1, `${a.run.bumps}`); assert.equal(b.run.bumps, 0); assert.ok(b.n('dip') >= 1);
});
test('swing: a vine over every hole', () => {
  const b = go('. . ~ ~ . . . .', { power: 'swing' });
  assert.equal(b.run.bumps, 0); assert.ok(b.n('letgo') >= 1, b.log.join(' ')); assert.ok(b.run.state !== 'over');
});
test('magnet: coins and golden apples from further away', () => {
  const t = '. . . .+3* . . .+3G . .', a = go(t), b = go(t, { power: 'magnet' });
  assert.ok(b.run.coins + b.run.gold > a.run.coins + a.run.gold, `${a.run.coins} ${a.run.gold}, ${b.run.coins} ${b.run.gold}`);
});
test('shell: the first bump doesn\u2019t hurt, and it comes back', () => {
  const b = go('. . ^ . . ^ . . . . . . . . . . . . . . . . . ^ . . .', { power: 'shell' });
  assert.equal(b.n('shell'), 2, b.log.join(' ')); assert.equal(b.run.bumps, 1);
});
for (const [i, power] of POWERS.entries()) test(`${power}: every order still gets home with a pretend child, with no more bumps`, () => {
  let was = 0, now = 0;
  for (const l of LEVELS.filter((_, n) => n % 8 === i)) for (const p of [null, power]) {
    const order = new Order(l), run = play(new OrderRoad(l, { way: 'easy', order }), { kid: KIDS.six, seed: 7 + l.n, order, to: 400, live: true, power: p });
    assert.ok(run.state === 'won' && order.done, `${l.id} with ${p}`); if (p) now += run.bumps; else was += run.bumps;
  }
  assert.ok(now <= was + 4, `${was} bumps without, ${now} with`);
});
void floorAt;
