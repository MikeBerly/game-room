// Rescue Team: every mission and many surprises can be finished, but not without the one who presses; a finger that is only ever
// ahead of the ball gets everywhere; there are words for everything; the friends from the first Rescue Team are still home; and the
// park. (What small children do: rescue-stuck.test.mjs. Two iPads: rescue-duo.test.mjs, rescue-pads.test.mjs. The app: rescue-app.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert';
import { play, home, name } from './rescue-kids.mjs';
import { MISSIONS, WORLDS, missionById, levelOf, surprise } from '../rescue3-missions.js';
import { FRIENDS } from '../rescue3-friends.js';
import { MACHINES } from '../rescue3-machines.js';
import { askFor, nameOf, pleaseFor } from '../rescue3-words.js';
import { EVERYONE, PARK, TILES } from '../rescue3-park.js';
import { HORNS } from '../rescue3-sound.js';
import { buildLevel } from '../roll3-build.js';
import { newRun, step, STEP } from '../roll3-sim.js';
import { homeOf } from '../rescue3.js';
import { RESCUES as OLD } from '../rescue-tracks.js';

const levels = MISSIONS.map(levelOf);

test('24 missions in eight places, with 72 friends to rescue', () => {
  assert.equal(WORLDS.length, 8);
  assert.equal(MISSIONS.length, 24);
  assert.equal(new Set(MISSIONS.map((m) => m.id)).size, 24);
  assert.equal(EVERYONE.length, 72);
  assert.equal(new Set(EVERYONE.map((q) => q.name)).size, 72, 'each of them only once');
  for (const m of MISSIONS) {
    assert.equal(m.friends.length, 3, m.id);
    assert.ok(m.call && m.name, m.id);
    for (const [f, words] of m.friends) assert.ok(FRIENDS[f]?.say && /^(a|an|the) /.test(words), `${m.id}: ${f}, ${words}`);
  }
  for (const m of OLD) assert.ok(missionById(m.id), `${m.id}: from the first Rescue Team, and its friends are still home`);
});

test('Beep and a helper finish every mission with all three friends', () => {
  let long = 0;
  for (const d of levels) long = Math.max(long, home(d, {}, true).clock);
  assert.ok(long < 110, `the longest takes ${long.toFixed(0)} seconds`);
});
test('no mission can be finished when nobody presses', () => { for (const d of levels) { const o = play(d, { presses: 'none', most: 60 }); assert.equal(o.state, 'play', name(d, o.at)); assert.equal(o.falls, 0); } });
test('a finger that is only ever ahead of the ball finishes every mission too, with everybody', () => { for (const d of levels) home(d, { rolls: 'ahead' }, true); });
test('surprise rescues: always the same one for the same number, and all of them can be finished', () => {
  const what = (seed) => { const d = surprise(seed, { up: 6 }), track = buildLevel(d, d.place); return JSON.stringify([d.friends, track.length, track.team.list.map((c) => [c.m.id, c.m.look, c.m.n, c.at])]); };
  assert.equal(what(5), what(5));
  assert.notEqual(what(5), what(6));
  for (let i = 1; i <= 36; i++) home(surprise(i * 37, { up: [3, 5, 8, 10][i % 4] }), { rolls: i % 2 ? 'robot' : 'ahead' }, true);
});
test('there is a word for every button and something to say for every press', () => {
  const kinds = new Set();
  for (const d of [...levels, ...Array.from({ length: 40 }, (_, i) => surprise(i + 500))]) {
    for (const [m, key, o] of play(d, { presses: 'chaos', seed: 9, most: 60 }).said) assert.ok(o.say, `${d.id}: ${m.kind} ${m.look} ${key}`);
    for (const { m } of buildLevel(d, d.place).team.list) {
      kinds.add(`${m.kind} ${m.look}`);
      for (const text of [nameOf(m), askFor(m, 0), askFor(m, 1, { away: true }), pleaseFor(m, 0)]) assert.ok(text && !/undefined|NaN/.test(text), `${m.kind} ${m.look}: ${text}`);
      assert.notEqual(nameOf(m), 'Press', `${m.kind} ${m.look}`);
      assert.ok(m.em, `${m.kind} ${m.look}`);
    }
  }
  assert.ok(kinds.size > 45, `${kinds.size} different machines`);
  for (const k of ['bridge', 'ride', 'floors', 'gate', 'clear', 'lock', 'fetch', 'boing', 'friend']) assert.ok(MACHINES[k], k);
});

test('who is home: also those who were rescued in the first Rescue Team, which only counted them', () => {
  assert.equal(homeOf({}).size, 0);
  assert.deepStrictEqual([...homeOf({ 'rt-kittens': 3 })], ['rt-kittens_0', 'rt-kittens_1']);
  assert.deepStrictEqual([...homeOf({ 'rt-kittens': 2, 'rt-kittens_2': 1 })], ['rt-kittens_2']);
  assert.deepStrictEqual([...homeOf({ 'rt-farm_1': 1 })], ['rt-farm_1']);
  assert.equal(homeOf(Object.fromEntries(MISSIONS.map((m) => [m.id, 4]))).size, 72);
});

test('horns: the first one from the start, and the last one for everybody', () => {
  const need = Object.values(HORNS).map((h) => h.need);
  assert.equal(need[0], 0);
  assert.equal(Math.max(...need), 72);
  for (let i = 2; i < need.length; i++) assert.ok(need[i] > need[i - 1] && need[i] - need[i - 1] <= 9, `${need}`);
});

test("the friends' park: whoever is home joins the parade, and the numbers can be counted to ten", () => {
  const lost = new Set(['rt-kittens_1', 'rt-snow_2']), run = newRun(buildLevel({ ...PARK, home: (key) => !lost.has(key) }, PARK.place)), team = run.track.team, heard = {};
  run.pace = 0.74;
  const go = ([x, y], done) => { for (let t = 0; !done() && t < 40; t += STEP) { const b = run.ball, dx = x - b.x, dy = y - b.y, m = Math.hypot(dx, dy) || 1; step(run, (dx / m) * 0.8 - b.vx * 0.05, (dy / m) * 0.8 - b.vy * 0.05, (e) => (heard[e] = (heard[e] || 0) + 1)); } assert.ok(done(), `${x}, ${y}`); };
  EVERYONE.forEach((q, i) => { if (!lost.has(q.key)) go(q.spot, () => team.line.includes(i)); });
  assert.equal(team.line.length, 70);
  assert.equal(heard.all, 1);
  TILES.forEach((p, i) => go(p, () => team.lit[i] || heard.ten));
  assert.equal(heard.ten, 1);
  assert.equal(run.falls, 0);
});
