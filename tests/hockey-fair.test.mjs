// Air hockey is fair to a little one: pretend children (hockey-kids.mjs) play all 24 tables on Slow. They can win on every one, every
// match comes to an end, and the special star can be earned everywhere. (Fast and Zoom: hockey-fast.test.mjs, so that both run
// at the same time.)
import { test } from 'node:test';
import assert from 'node:assert';
import { PLACES, LIVES, TO, tableFor } from '../hockey-around.js';
import { Sim } from '../hockey-sim.js';
import { KIDS, season, all, say } from './hockey-kids.mjs';

test('Slow: a two-year-old who only chases the puck wins nearly every match, on every table', () => {
  const S = season('slow', 'two', 4, 211);
  assert.ok(all(S) > 0.88, `won ${Math.round(all(S) * 100)}%`);
  assert.equal(say(S, (s) => s.won < 0.5), '', 'too hard');
  assert.equal(S.filter((s) => s.t > 260).map((s) => `${s.id} ${Math.round(s.t)} s`).join(), '', 'too long');
});

test('Slow: an almost four-year-old wins everywhere, and finds the special stars', () => {
  const S = season('slow', 'four', 3, 503);
  assert.ok(all(S) > 0.97, `won ${Math.round(all(S) * 100)}%`);
  assert.equal(say(S, (s) => s.won < 0.6), '', 'too hard');
  assert.equal(S.filter((s) => !s.star).map((s) => s.id).join(), '', 'the star is never earned');
});

test('round one iPad: every game comes to an end, on every table, with two, three and four', () => {
  let n = 0;
  for (const P of PLACES) for (const sides of [[0, 2], [0, 1], [0, 1, 2], [1, 2, 3], [0, 1, 2, 3]]) {
    const T = tableFor(P, sides), many = sides.length > 2;
    if (!P.all && !T.ends) continue; // (only for two across)
    for (const [speed, h] of [['slow', 6.6], ['fast', 8.6]]) {
      const sim = new Sim({ table: T.table, h, seats: sides.map((side, i) => ({ side, robot: KIDS[['four', 'six', 'two', 'four'][i]] })), speed, to: TO, lives: many ? LIVES : 0, tune: 0.45, seed: 31, first: n++ % sides.length });
      while (sim.state !== 'over' && sim.t < 600) sim.step();
      assert.equal(sim.state, 'over', `${P.id} with ${sides.length}, ${speed}`);
    }
  }
});
