// Quick match (and 2 to 4 players): the peppers mean what they say. Pretend children (hockey-ladder.mjs) play all eight characters:
// more peppers are harder, on every speed, for a four-year-old and for a six-year-old; there is somebody to beat and somebody to work
// for at any speed; nobody goes easier because you are behind; and every match comes to an end.
import { test } from 'node:test';
import assert from 'node:assert';
import { Sim } from '../hockey-sim.js';
import { RIVALS, PEPPERS, STRONG, asStrong } from '../hockey-tables.js';
import { PLACES } from '../hockey-around.js';
import { KIDS } from './hockey-kids.mjs';
import { against, quick } from './hockey-ladder.mjs';

const SOME = PLACES.filter((p) => ['plain', 'bear2', 'dino3', 'penguin1', 'alien2', 'unicorn3'].includes(p.id));
/** For one to four peppers: how often this child wins, and their share of the goals. */
const ladder = (speed, kid) => [1, 2, 3, 4].map((n) => {
  const R = RIVALS.filter((r) => PEPPERS[r.id] === n).map((r) => against(r.id, speed, kid, 1, SOME));
  return { won: R.reduce((a, r) => a + r.won, 0) / R.length, share: R.reduce((a, r) => a + r.share, 0) / R.length };
});
const say = (L) => L.map((q) => `${Math.round(q.won * 100)}% (${q.share.toFixed(2)})`).join(', ');
const steps = (L, what) => L.slice(1).forEach((q, i) => assert.ok(q.share < L[i].share, `${what}: ${say(L)}`));

test('the strengths go up from one to the next, and nobody is missing', () => {
  assert.deepEqual(RIVALS.map((r) => PEPPERS[r.id]), [1, 1, 2, 2, 3, 3, 4, 4]);
  for (const speed of ['slow', 'fast', 'zoom']) assert.ok(RIVALS.every((r) => Number.isFinite(STRONG[speed][r.id])), speed);
});

test('Slow: a four-year-old beats the easy ones, and a six-year-old has somebody to work for', () => {
  const four = ladder('slow', 'four'), six = ladder('slow', 'six');
  steps(four, 'four'); steps(six, 'six');
  assert.ok(four[0].won > 0.85 && four[3].won < 0.35, `four: ${say(four)}`);
  assert.ok(six[0].won > 0.9 && six[3].won < 0.6, `six: ${say(six)}`);
});

test('Fast: somebody a four-year-old can beat, and somebody who is hard for a six-year-old', () => {
  const four = ladder('fast', 'four'), six = ladder('fast', 'six');
  steps(four, 'four'); steps(six, 'six');
  assert.ok(four[0].won > 0.7 && four[3].won < 0.35, `four: ${say(four)}`);
  assert.ok(six[0].won > 0.8 && six[3].won < 0.65, `six: ${say(six)}`);
});

test('Zoom: from one a six-year-old can beat to one who is hard for anybody', () => {
  const six = ladder('zoom', 'six');
  steps(six, 'six');
  assert.ok(six[0].won > 0.6 && six[3].won < 0.4, `six: ${say(six)}`);
});

test('every table can be played with every length, and comes to an end', () => {
  PLACES.forEach((p, i) => { const s = quick(RIVALS[i % 8].id, p, ['slow', 'fast', 'zoom'][i % 3], 'six', 5 + i, [3, 5, 10][(i + 1) % 3]); assert.equal(s.state, 'over', p.id); });
  // (magic doors: a puck that went straight in and out, in and out, was never seen again)
  const p = PLACES.find((q) => q.id === 'alien2');
  for (const [kid, seed] of [['four', 17], ['six', 17]]) assert.equal(quick('dragon', p, 'slow', kid, seed).state, 'over');
});

test('they stay as good as they are, also when you are behind', () => {
  const at = (even) => { const s = new Sim({ table: {}, seats: [{ side: 0, robot: KIDS.six }, { side: 2, robot: asStrong('bear', 'slow') }], speed: 'slow', even, seed: 3 }); s.score[1] = 3; s.goal(s.players[0], s.puck(0, 0, {})); return s.ease; };
  assert.equal(at(true), 0);
  assert.ok(at(false) > 0.5, 'as in the other matches');
});

test('kids together: it is over when the last of the others is out, or the last kid', () => {
  const play = (outs, teams = true) => {
    const s = new Sim({ table: {}, seats: [{ side: 0, robot: KIDS.four }, { side: 1, robot: KIDS.four }, { side: 2, robot: asStrong('dragon', 'fast') }], lives: 1, teams });
    for (const i of outs) s.goal(s.players[i], s.puck(0, 0, {}));
    return [s.state === 'over', s.winner];
  };
  assert.deepEqual(play([2]), [true, 0]);
  assert.deepEqual(play([0]), [false, null], 'the other one goes on');
  assert.deepEqual(play([0, 2]), [true, 1]);
  assert.deepEqual(play([0, 1]), [true, 2]);
  assert.deepEqual(play([2], false), [false, null], 'everybody alone');
});
