// The pieces of 3D road for the Forever Road and the road maker: each can be done, easy and hard, on earth and in
// space; they fit together in any order; and the road of the day is the same for everybody and never runs into itself.
// The robot's moves are played back; if a piece changed and they no longer work, it looks for new ones (slow: then run
// node tests/roll3-record.mjs pieces).
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { PIECES, PILES, pieceRoad, foreverRoad, layout, crossings, split } from '../roll3-pieces.js';
import { madeRoad, newRoad, card, LOOKS } from '../roll3-maker.js';
import { buildLevel } from '../roll3-build.js';
import { THEMES, themeOf } from '../roll3-themes.js';
import { solve, replay } from './roll3-bot.mjs';
import { PARTS_TO_TRY, partToTry } from './roll3-record.mjs';

const moves = JSON.parse(readFileSync(new URL('./roll3-pieces.json', import.meta.url)));

test('every piece can be done, and whole stretches of the Forever Road', () => {
  for (const id of PARTS_TO_TRY) {
    const def = partToTry(id), track = buildLevel(def, themeOf(def)), run = replay(track, [...(moves[id] || '')].map(Number), { quick: true });
    if (run.state === 'won' && !run.falls) continue;
    const r = solve(track, { limit: 120 });
    assert.ok(r.ok, `${id}: ${r.why} at ${r.at}`);
  }
});

test('pieces start and end on plain, flat, straight road, so they fit together in any order', () => {
  for (const p of PIECES) for (const side of [-1, 1]) for (const k of [0, 0.5, 1.3]) {
    const def = pieceRoad({ id: 'one', theme: 'toy', list: [[p.id, side]], k, pile: null }), [road] = layout(def), end = road.at(def.marks[1] - 0.01), what = `${p.id} ${side} ${k}`;
    assert.ok(Math.abs(end.tz) < 0.02 && end.nz > 0.999, `${what} ends flat`);
    assert.ok(Math.abs(end.hw - 2.5) < 0.01, `${what} ends 5 wide`);
    assert.equal(end.seg.kind, 'flat', what);
    assert.equal(end.seg.surf, 'normal', what);
  }
  assert.equal(new Set(PIECES.map((p) => p.id)).size, PIECES.length);
  assert.equal(new Set(PIECES.map((p) => p.em)).size, PIECES.length, 'two pieces have the same picture');
});

test('the Forever Road: new every day, the same for everybody, never into itself, harder and harder', () => {
  const what = (d) => layout(d)[0].P.map((p) => p.x.toFixed(1)).join();
  assert.equal(what(foreverRoad('2027-03-01', 2)), what(foreverRoad('2027-03-01', 2)));
  assert.notEqual(what(foreverRoad('2027-03-01', 2)), what(foreverRoad('2027-03-02', 2)));
  for (let d = 0; d < 40; d++) for (let n = 0; n < 9; n++) {
    const day = new Date(Date.UTC(2027, 0, 1 + d * 9)).toISOString().slice(0, 10), def = foreverRoad(day, n), roads = layout(def);
    assert.deepEqual(crossings(roads), [], `${day}, stretch ${n}`);
    assert.ok(roads[0].s > 120 && roads[0].s < 400, `${day}, stretch ${n}: ${roads[0].s} long`);
    if (n) assert.notEqual(def.theme, foreverRoad(day, n - 1).theme, 'each stretch is another world');
  }
});

test('a friend\'s flag stands where they got to', () => {
  const track = buildLevel(foreverRoad('2027-03-01', 1, [{ s: 88, id: 'ana', color: '#ff0000' }]), themeOf({ theme: 'toy' })), flag = track.things.find((t) => t.kind === 'flag');
  assert.deepEqual([flag.s, flag.o.id], [88, 'ana']);
});

test('built roads: the id goes with what is on them, and anything unknown is left out', () => {
  const r = { ...newRoad('Road 1'), list: ['jump', 'curve<', 'loop'] }, id = madeRoad(r).id;
  assert.equal(madeRoad({ ...r, name: 'Other', theme: 'snow', mood: 'night' }).id, id, 'looks do not change the way it rolls');
  for (const other of [{ list: ['jump', 'curve', 'loop'] }, { k: 0 }, { pile: 'pins' }, { theme: 'space' }]) assert.notEqual(madeRoad({ ...r, ...other }).id, id, JSON.stringify(other));
  assert.deepEqual(split('curve<'), ['curve', -1]);
  assert.equal(layout(madeRoad({ ...r, list: ['jump', 'from-a-newer-version', 'curve<', 'loop'] }))[0].s, layout(madeRoad(r))[0].s);
  assert.equal(card(r).match(/<i/g).length, 3);
  assert.ok(crossings(layout(madeRoad({ ...r, list: Array(5).fill('curve') }))).length, 'round in a circle: it runs into itself');
  for (const [theme] of LOOKS) assert.ok(THEMES[theme], theme);
  for (const pile of Object.keys(PILES)) { const def = madeRoad({ ...r, pile, list: ['coins'] }), track = buildLevel(def, themeOf(def)); assert.ok(solve(track, { limit: 40, width: 12 }).ok, pile); }
});
