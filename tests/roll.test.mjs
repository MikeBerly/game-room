// Every Roll Along track can be finished. Long tracks run in their own test, so a failure names the track.
import { test } from 'node:test';
import assert from 'node:assert';
import { TRACKS } from '../roll-tracks.js';
import { play } from './roll-bot.mjs';

for (const def of TRACKS.filter((t) => t.world >= 5)) {
  test(`${def.world}: ${def.name}`, () => {
    const r = play(def);
    assert.ok(r.ok, `not finished: ${r.why || 'ran out of time'} at step ${r.i}`);
    assert.equal(r.falls.length, 0, 'the bot fell off');
    assert.equal(r.gems, r.ngems, 'every gem can be reached');
    if (r.hasChest) assert.ok(r.chest, 'the present can be reached');
  });
}
