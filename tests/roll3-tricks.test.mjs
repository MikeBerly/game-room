// The tricks of Dream Sky in Roll Along (and in the road pieces): every painted gate can be opened with the paint before
// it, no checkpoint comes between them, every maze has a way through, the tunes can be played; and the balls to race for
// a medal roll along the road and come in on time.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { LEVELS3, WORLDS3 } from '../roll3-levels.js';
import { PIECES, pieceRoad } from '../roll3-pieces.js';
import { buildLevel } from '../roll3-build.js';
import { themeOf } from '../roll3-themes.js';
import { seeded } from '../roll3-road.js';
import { newRun, step } from '../roll3-sim.js';
import { mixPaint, paintBit, PAINTS, growMaze } from '../roll3-tricks.js';
import { TUNES, tuneOf, Sounds } from '../roll3-sound.js';
import { racer, along, RACES } from '../roll3-race.js';
import { replay } from './roll3-bot.mjs';

const build = (def) => ({ id: def.id, track: buildLevel(def, themeOf(def)) });
// Dream Sky, and the thinking pieces: easy and hard, both ways, with different dice
const roads = LEVELS3.filter((l) => l.theme === 'dream').map(build);
for (const p of PIECES.filter((q) => q.g === 5)) for (const k of [0, 0.5, 0.95, 1.3]) for (const [side, seed] of [[-1, 7], [1, 1234]]) roads.push(build(pieceRoad({ id: `${p.id}, ${k} hard, ${side}`, theme: 'dream', list: [[p.id, side], ['coins', 1], [p.id, side]], k, seed, pile: null })));

test('paint: two colours mix, a third starts again', () => {
  const mix = (...names) => PAINTS[names.reduce((n, c) => mixPaint(n, paintBit(c)), 0)][0];
  assert.deepEqual([mix('red'), mix('red', 'red'), mix('red', 'yellow'), mix('yellow', 'blue'), mix('blue', 'red')], ['red', 'red', 'orange', 'green', 'purple']);
  assert.deepEqual([mix('red', 'yellow', 'blue'), mix('red', 'yellow', 'yellow')], ['blue', 'yellow'], 'so any colour can be had again');
});

test('every gate can be opened with the paint before it, and no checkpoint comes between them', () => {
  let gates = 0;
  for (const { id, track } of roads) {
    const checks = track.checks.map((c) => c.s), at = (t) => (t.road ? track.main.P.reduce((n, p) => { const d = Math.hypot(p.x - t.f.x, p.y - t.f.y, p.z - t.f.z); return d < n[0] ? [d, p.s] : n; }, [1e9, 0])[1] : t.s);
    const paints = track.things.filter((t) => t.paint).map((t) => ({ s: at(t), paint: t.paint }));
    let last = -99;
    for (const g of track.things.filter((t) => t.gate).sort((a, b) => a.s - b.s)) {
      gates++;
      const mine = paints.filter((p) => p.s > last && p.s < g.s), first = Math.min(...mine.map((p) => p.s));
      assert.deepEqual(checks.filter((s) => s > first && s < g.s + 1), [], `${id}: a checkpoint washes the paint off before the gate at ${g.s}`);
      for (const start of [0, 1, 2, 4, 3, 5, 6]) { // whatever is on the ball already
        const can = new Set([start]);
        for (const c of can) for (const p of mine) can.add(mixPaint(c, p.paint));
        assert.ok(can.has(g.gate), `${id}: no way to be ${PAINTS[g.gate][0]} at ${g.s}`);
      }
      last = g.s;
    }
  }
  assert.ok(gates > 20, `${gates} gates`);
});

test('at a gate with the wrong paint: it says so, and if they stay there it brings them back to where the paint is', () => {
  for (const { id, track } of roads) {
    const paints = track.things.filter((t) => t.paint && !t.road).map((t) => t.s);
    let last = -99;
    for (const g of track.things.filter((t) => t.gate).sort((a, b) => a.s - b.s)) {
      const run = newRun(track), f = track.main.at(g.s - 2, 0, 0.55), first = Math.min(...paints.filter((s) => s > last && s < g.s)), heard = [], what = `${id}, the gate at ${g.s.toFixed(0)}`;
      Object.assign(run.ball, { x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, on: true });
      Object.assign(run, { i: track.main.index(g.s - 2), dir: [f.tx, f.ty, f.tz], up: [f.nx, f.ny, f.nz], nearT: 0, paint: [1, 2, 4].find((c) => c !== g.gate) });
      for (let i = 0; i < 120 * 12 && !heard.includes('redo'); i++) step(run, 0, i % 60 < 40 ? 0.6 : -0.3, (name) => heard.push(name)); // (bumps against it again and again)
      assert.deepEqual(heard.filter((n) => ['notyet', 'redo', 'open', 'fall'].includes(n)), ['notyet', 'redo'], what);
      assert.equal(run.paint, 0, what);
      for (let i = 0; i < 120; i++) step(run, 0, 0);
      assert.ok(run.ball.on && !run.falls && run.s < first - 2 && run.s > last, `${what}: back at ${run.s.toFixed(1)}, the paint is at ${first.toFixed(1)}`);
      last = g.s;
    }
  }
});

/** Every place in a maze that can be reached from the way in, and whether that's the way out too. */
function explore(rows) {
  const g = [...rows].reverse(), W = g[0].length, start = [[...g[0]].findIndex((q) => q !== '#'), 0], seen = new Set([String(start)]), todo = [start];
  while (todo.length) { const [c, r] = todo.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ((g[r + j]?.[c + i] ?? '#') !== '#' && !seen.has(`${c + i},${r + j}`)) { seen.add(`${c + i},${r + j}`); todo.push([c + i, r + j]); } }
  const open = g.reduce((n, l) => n + [...l].filter((q) => q !== '#').length, 0);
  return { out: [...seen].some((q) => q.endsWith(`,${g.length - 1}`)), all: seen.size === open, even: g.every((l) => l.length === W), ends: [g[0], g.at(-1)].map((l) => [...l].filter((q) => q !== '#').length) };
}
test('every maze has a way through, and everything in it can be reached', () => {
  const good = { out: true, all: true, even: true, ends: [1, 1] };
  let n = 0;
  for (const { id, track } of roads) for (const m of track.things.filter((t) => t.kind === 'maze')) { assert.deepEqual(explore(m.o.rows), good, `${id}\n${m.o.rows.join('\n')}`); n++; }
  assert.ok(n > 10, `${n} mazes`);
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const r = seeded(i * 7919 + 13), key = i % 2 === 1, rows = growMaze(r, 3 + (i % 3), 3 + (i % 2), { key });
    assert.deepEqual(explore(rows), good, rows.join('\n'));
    assert.ok(rows.join('').split('k').length <= 2);
    seen.add(rows.join('/'));
  }
  assert.ok(seen.size > 200, `${seen.size} different mazes`);
});

test('the tunes can be played, and every road of Dream Sky has one of its own', () => {
  for (const [name, t] of Object.entries(TUNES)) {
    const words = t.notes.split(/\s+/), notes = tuneOf(name).map(([n]) => n).filter((n) => n != null);
    assert.equal(notes.length, words.filter((w) => w !== '-').length, `${name}: a note that isn't one`);
    assert.equal((words.length - (t.from || 0)) / t.per, t.chords.split(' ').length, `${name}: a chord for every ${t.per} of its ${words.length} bars`);
    assert.ok(Math.min(...notes) >= -12 && Math.max(...notes) <= 24, `${name} is too low or too high`);
  }
  const used = LEVELS3.filter((l) => l.theme === 'dream').map((l) => l.tune);
  assert.deepEqual([...used].sort(), Object.keys(TUNES).sort());
});

test('the ball plays the tune as it rolls', () => {
  const moves = JSON.parse(readFileSync(new URL('./roll3-moves.json', import.meta.url))), snd = new Sounds(() => null), heard = [];
  snd.play = (name, bar) => name === 'bar' && heard.push(bar);
  const { track } = roads.find((r) => r.id === 'dream1');
  replay(track, [...moves.dream1.go].map(Number), { quick: true, each: (r) => snd.music(r) });
  assert.deepEqual(heard.filter(([n]) => n != null).slice(0, 7).map(([n]) => n), [0, 0, 7, 7, 9, 9, 7], 'twinkle, twinkle, little star');
  assert.ok(heard.length > track.finish * 0.35, `${heard.length} bars on ${track.finish} of road`);
});

test('a ball to race for every medal: along the road, there on time, each faster than the one before', async () => {
  const safe = WORLDS3.filter((w) => w.safe).map((w) => w.n);
  for (const def of LEVELS3) {
    if (safe.includes(def.world)) { assert.equal(await racer(def, 0), null, `${def.id}: nobody is timed there`); continue; }
    const { track } = build(def), end = track.main.at(track.finish), again = `(after changing a level: node tests/roll3-race.mjs ${def.id})`, times = [];
    for (let which = 0; which < RACES.length; which++) {
      const r = await racer(def, which);
      assert.ok(r, `${def.id} has no ${RACES[which].name} ${again}`);
      times.push(r.t);
      if (which < 2) assert.equal(r.t, def.medals[1 - which]);
      assert.ok(Math.abs(r.g.length / 3 - r.t / 0.15) < 2.1, 'one place every 0.15 s');
      const [x, y, z] = r.g.slice(-3).map((v) => v / 10);
      assert.ok(Math.hypot(x - end.x, y - end.y, z - end.z) < 4, `${def.id}: the ${RACES[which].name} doesn't get to the end ${again}`);
      const way = along(track.main, r.g);
      assert.ok(way.every((s, i) => !i || s >= way[i - 1]) && way.at(-1) > track.finish - 14, `${def.id}: the ${RACES[which].name} loses the road ${again}`);
      for (let i = 3; i < r.g.length; i++) assert.ok(Math.abs(r.g[i] - r.g[i - 3]) < 45, `${def.id}: the ${RACES[which].name} jumps ${again}`);
    }
    assert.ok(times[0] > times[1] && times[1] > times[2], `${def.id}: ${times.join(' > ')}`);
  }
});
