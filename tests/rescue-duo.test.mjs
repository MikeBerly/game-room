// Rescue Team on two iPads, the rules only (rescue3-duo.js): the ball is in the same place on both, everybody comes home on both, and
// there is little to send. (With the real screens: rescue-pads.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert';
import { playTwo, name } from './rescue-kids.mjs';
import { levelOf, missionById } from '../rescue3-missions.js';

test('two iPads: they stay together with little to send, also on a slow network and with a helper who presses anything', () => {
  const ids = ['kittens', 'farm', 'harbour', 'jungle', 'dig', 'snow', 'treetops', 'legs'].map((id) => levelOf(missionById(`rt-${id}`)));
  let sent = 0;
  ids.forEach((d, i) => {
    for (const how of [{ rolls: 'toddler' }, { rolls: 'wobbly', slow: true }, { rolls: 'robot', presses: 'chaos' }]) {
      const o = playTwo(d, { ...how, seed: i + 1 });
      for (const q of [o.a, o.b]) assert.ok(q.state === 'won' && !q.falls, name(d, { how, ...o }));
      assert.equal(o.a.got, o.b.got, d.id);
      if (!how.presses) assert.ok(o.a.got === '111', name(d, { how, ...o }));
      assert.ok(o.off < (how.slow ? 4 : 1.5), name(d, { how, ...o }));
      sent = Math.max(sent, o.sent);
    }
  });
  assert.ok(sent < 60, `at most ${sent.toFixed(0)} a minute for the ball`);
});
