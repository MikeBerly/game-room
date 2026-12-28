// How a finger rolls the ball (roll-steer.js), and the helper that keeps it on the track.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WAYS, wayById, pointing } from '../roll-steer.js';
import { TRACKS, buildTrack, newRun, stepRun } from '../roll.js';

const ball = { x: 400, y: 500, r: 30 };

test('every way to roll has a name, a picture and something to say', () => {
  assert.deepEqual(WAYS.map((w) => w.id), ['point', 'swipe', 'stick']);
  for (const w of WAYS) assert.ok(w.name && w.em && w.about && w.say, w.id);
  assert.equal(wayById(undefined).id, 'point');
});

test('pointing: the ball goes toward the finger, faster when it is further away', () => {
  const up = pointing({ x: 400, y: 300 }, ball), right = pointing({ x: 600, y: 500 }, ball), near = pointing({ x: 445, y: 500 }, ball);
  assert.ok(up.y > 0.9 && Math.abs(up.x) < 0.01);
  assert.ok(right.x > 0.9 && Math.abs(right.y) < 0.01);
  assert.ok(near.x > 0.1 && near.x < 0.5, `a finger just beside the ball rolls it slowly (${near.x})`);
  const back = pointing({ x: 300, y: 600 }, ball);
  assert.ok(back.x < 0 && back.y < 0);
  for (let a = 0; a < 6.3; a += 0.1) for (const d of [40, 90, 400, 2000]) {
    const p = pointing({ x: 400 + Math.cos(a) * d, y: 500 + Math.sin(a) * d }, ball);
    assert.ok(Math.hypot(p.x, p.y) <= 1.0001);
  }
});

test('pointing: a finger on the ball stops it', () => {
  assert.deepEqual(pointing({ x: 404, y: 495 }, ball), { x: 0, y: 0, brake: true });
});

// Rolls around at full speed, changing its mind all the time, bumping into every edge.
function wander(def, seconds, seed) {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const run = newRun(buildTrack(def)), seen = {};
  run.help = true;
  let a = 0, left = 0;
  for (let t = 0; t < seconds && run.state === 'play'; t += 1 / 60) {
    if ((left -= 1 / 60) < 0) { left = 0.2 + r() * 1.4; a = Math.PI / 2 + (r() - 0.5) * 5; }
    stepRun(run, Math.cos(a), Math.sin(a), 1 / 60, (e) => { seen[e] = (seen[e] || 0) + 1; });
  }
  return { run, seen };
}
test('with the helper on, the ball never rolls off the edge', () => {
  const fell = [];
  for (const def of TRACKS) for (const seed of [11, 222, 3333]) {
    const { seen } = wander(def, 40, seed);
    if (seen.fall) fell.push(`${def.id} ${seed}: ${seen.fall}`);
  }
  assert.deepEqual(fell, []);
});
