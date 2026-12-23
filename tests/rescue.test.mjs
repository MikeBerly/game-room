// Every Rescue Team track can be finished with all three friends when the helper helps, and not without.
import { test } from 'node:test';
import assert from 'node:assert';
import { RESCUES } from '../rescue-tracks.js';
import { applySwitches } from '../rescue.js';
import { buildTrack, newRun, stepRun } from '../roll.js';
import { play } from './roll-bot.mjs';

for (const def of RESCUES) {
  test(def.name, () => {
    const r = play(def);
    assert.ok(r.ok, `not finished: ${r.why || 'ran out of time'} at step ${r.i} ${JSON.stringify(r.pt)} ball ${r.b}`);
    assert.equal(r.falls.length, 0, `fell off: ${JSON.stringify(r.falls)}`);
    assert.equal(r.gems, 3);
    assert.equal(def.friends.length, def.gems.length);
  });
  test(`${def.name}, no helper`, () => assert.ok(!play({ ...def, route: def.route.map(({ sw, ...q }) => q) }, { maxT: 90 }).ok));
}
test('a bridge stays up while the ball is on it', () => {
  const run = newRun(buildTrack(RESCUES[0])), p = run.track.movers[0];
  run.sw = { s0: true };
  for (let i = 0; i < 400; i++) stepRun(run, 0, 0, 1 / 180);
  Object.assign(run.ball, { x: (p.box[0] + p.box[2]) / 2, y: (p.box[1] + p.box[3]) / 2 });
  applySwitches(run, { s0: false });
  assert.equal(run.sw.s0, true);
  run.ball.y = p.box[3] + 2;
  applySwitches(run, { s0: false });
  assert.equal(run.sw.s0, false);
});
