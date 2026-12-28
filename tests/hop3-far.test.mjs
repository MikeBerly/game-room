// "Run as long as you can" in Fruit Hop with pretend children (hop3-robot.mjs) and three hearts: a good long run for everybody, a
// little further on Easy than on Fast, and whoever gets better gets further. (Orders: hop3-kids.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert';
import { endless } from '../hop3-road.js';
import { play, KIDS } from './hop3-robot.mjs';

const mid = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
/** How many metres they get: the middle one of so many runs. */
const far = (way, kid, n) => mid(Array.from({ length: n }, (_, i) => { const road = endless({ seed: (i + 1) * 7 + 1, way }), run = play(road, { kid: KIDS[kid], seed: i + 1, hearts: 3, to: 1000 }); return run.b * road.D0; }));

test('how far they get', () => {
  const f6 = far('fast', 'six', 9), e6 = far('easy', 'six', 5), e4 = far('easy', 'four', 11), f4 = far('fast', 'four', 11), g = far('fast', 'grown', 5);
  const all = `almost six ${f6 | 0} (Easy ${e6 | 0}), almost four on Easy ${e4 | 0} (Fast ${f4 | 0}), a grown-up ${g | 0}`;
  assert.ok(f6 > 500 && f6 < 1300, all);
  assert.ok(e6 > f6 * 1.15, all);
  assert.ok(e4 > 350 && e4 > f4 * 1.1, all);
  assert.ok(g > f6 * 1.15 && g < 3500, all);
});
