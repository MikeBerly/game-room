// The 3D worlds of Roll Along: every level can be finished without falling (with the helper on too), every gem can be
// reached, the ball ends in the blocks, and no road runs through another. The robot's moves are played back, which is
// quick; if they no longer work because a level changed, it looks for a new way (slow: then run roll3-record.mjs).
import { test } from 'node:test';
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import { LEVELS3, WORLDS3 } from '../roll3-levels.js';
import { TRACKS, TOGETHER_TRACKS } from '../roll-tracks.js';
import { buildLevel } from '../roll3-build.js';
import { themeOf } from '../roll3-themes.js';
import { step } from '../roll3-sim.js';
import { homeStretch } from '../roll3-play.js';
import { COIN_BALLS } from '../roll3-balls.js';
import { solve, replay } from './roll3-bot.mjs';
import { hunt } from './roll3-record.mjs';

const moves = JSON.parse(readFileSync(new URL('./roll3-moves.json', import.meta.url)));
const digits = (s) => [...(s || '')].map(Number);

test('six worlds of six levels, each with a name of its own, a picture and medal times', () => {
  for (const w of WORLDS3) assert.equal(LEVELS3.filter((l) => l.world === w.n).length, 6, w.name);
  const ids = [...LEVELS3, ...TRACKS, ...TOGETHER_TRACKS].map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length, 'an id is used twice');
  for (const l of LEVELS3) {
    assert.ok(l.name && l.em, `${l.id} has a name`);
    assert.ok(l.medals?.[0] < l.medals?.[1], `${l.id} has gold and silver times`);
    assert.ok(existsSync(new URL(`../roll3-${l.theme}.webp`, import.meta.url)), `there is a picture for ${l.theme}`);
  }
});

for (const def of LEVELS3)
  test(`${def.id}: ${def.name}`, () => {
    const track = buildLevel(def, themeOf(def)), rec = moves[def.id];
    let run = replay(track, digits(rec?.go));
    if (run.state !== 'won' || run.falls) { const r = solve(track, { limit: 200 }); assert.ok(r.ok, `can't be finished: ${r.why} at ${r.at}`); run = replay(track, r.moves); }
    assert.equal(run.falls, 0, 'the robot fell off');
    assert.ok(run.time < def.medals[0], `gold is under ${def.medals[0]}, the robot needs ${run.time.toFixed(1)}`);

    // over the line: into the blocks, without falling off the end
    const won = run.clock, ball = run.ball;
    let hit = null, low = 9;
    for (let i = 0; i < 120 * 5; i++) {
      const { x, y, brake } = homeStretch(run, won, hit);
      run.brake = brake;
      step(run, x, y, (n, d) => { if (n === 'smash' && d.th.final) hit ??= run.clock; });
      low = Math.min(low, run.h);
    }
    assert.ok(hit, 'the ball never got to the blocks');
    assert.ok(low > -0.3 && run.road === 0, `the ball went off the end (${low.toFixed(1)})`);
    assert.ok(Math.hypot(ball.vx, ball.vy, ball.vz) < 1, 'the ball never stopped');

    // the helper keeps it on the road
    let help = replay(track, digits(rec?.help), { help: true });
    if (help.state !== 'won' || help.falls) { const r = solve(track, { help: true, limit: 200 }); assert.ok(r.ok, `can't be finished with the helper: ${r.why} at ${r.at}`); help = r.run; }
    assert.equal(help.falls, 0, 'fell off with the helper on');

    // gems
    assert.equal(track.gems.length, 3);
    track.gems.forEach((_, i) => {
      const g = rec?.gems[i];
      if (g && replay(track, digits(g.go), { from: g.from }).gems[i]) return;
      assert.ok(hunt(track, i), `gem ${i + 1} can't be reached`);
    });
    assert.deepEqual(crossings(track), [], 'roads run through each other');
  });

test('coin balls cost more and more', () => COIN_BALLS.forEach((b, i) => i && assert.ok(b.price > COIN_BALLS[i - 1].price, b.id)));

/** Where two pieces of road are too close (loops aside: those cross on purpose). */
function crossings(track) {
  const all = track.roads.flatMap((r) => r.P.filter((p, i) => i % 2 === 0 && p.seg.kind !== 'gap' && !p.seg.loop).map((p) => ({ p, r }))), cells = new Map(), found = [];
  const at = (x, y) => `${x},${y}`, cell = (v) => Math.floor(v / 6);
  for (const q of all) { const k = at(cell(q.p.x), cell(q.p.y)); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); }
  const leaves = (r) => { let d = 1e9, s = 0; for (const p of track.main.P) { const e = Math.hypot(p.x - r.P[0].x, p.y - r.P[0].y, p.z - r.P[0].z); if (e < d) { d = e; s = p.s; } } return s; };
  for (const a of all) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of cells.get(at(cell(a.p.x) + i, cell(a.p.y) + j)) || []) {
    if (a.r.n > b.r.n || (a.r === b.r && b.p.s - a.p.s < 14)) continue;
    if (Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) > a.p.hw + b.p.hw + 0.6 || Math.abs(b.p.z - a.p.z) > 5.5) continue;
    if (a.r !== b.r) { // a side road is close to the main one where it leaves and where it comes back
      if ([b.r.P[0], b.r.P.at(-1)].some((e) => Math.hypot(e.x - b.p.x, e.y - b.p.y) < 12)) continue;
      if (a.r.n === 0 && Math.abs(a.p.s - leaves(b.r)) < b.r.P.at(-1).s + 12) continue;
    }
    const where = `${Math.round(a.p.s / 8) * 8} and ${Math.round(b.p.s / 8) * 8}`;
    if (!found.includes(where)) found.push(where);
  }
  return found;
}
