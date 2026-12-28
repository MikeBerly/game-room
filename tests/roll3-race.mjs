// The silver, gold and champion balls to race in the 3D levels of Roll Along: the robot plays each level three more
// times, slowly enough to come in just under the time for the medal, and where it went is written to ../roll3-racers.js.
//   node tests/roll3-race.mjs              every level that has none yet, or has changed (a few minutes each)
//   node tests/roll3-race.mjs toy1 dream3  only these, again
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS3, WORLDS3 } from '../roll3-levels.js';
import { buildLevel } from '../roll3-build.js';
import { themeOf } from '../roll3-themes.js';
import { RACERS } from '../roll3-racers.js';
import { STEP } from '../roll3-sim.js';
import { solve, replay } from './roll3-bot.mjs';

const MOVES = new URL('./roll3-moves.json', import.meta.url), OUT = new URL('../roll3-racers.js', import.meta.url), EVERY = 0.4;
const saved = JSON.parse(readFileSync(MOVES)), safe = new Set(WORLDS3.filter((w) => w.safe).map((w) => w.n));

/**
 * Where a run went: every 0.4 s how far it moved in tenths (right, forward, up), one byte each, written as base64.
 * until: when it should come in. A run that's too fast is slowed down where the ball rolls (it doesn't fly slower).
 */
function write(track, moves, pace, until) {
  const on = [];
  replay(track, moves, { pace, quick: true, each: (r) => on.push(r.ball.on && r.mode === 'roll') });
  for (let i = 0, j; i < on.length; i = j) { for (j = i; j < on.length && on[j] === on[i];) j++; if (!on[i] && (j - i) * STEP < 0.25) on.fill(true, i, j); } // (a little hop isn't a flight)
  const rolls = on.filter(Boolean).length * STEP, slow = until ? 1 + (until - on.length * STEP) / rolls : 1;
  const at = [], add = (b) => at.push(...[b.x, b.y, b.z].map((v) => Math.round(v * 10)));
  let next = 0, clock = 0, i = 0;
  const run = replay(track, moves, { pace, quick: true, each: (r) => { if (clock >= next) { add(r.ball); next += EVERY; } clock += STEP * (on[i++] ? slow : 1); } });
  add(run.ball);
  const steps = at.map((v, i) => v - (i < 3 ? 0 : at[i - 3])), far = steps.slice(3).find((v) => Math.abs(v) > 127);
  if (far) throw new Error('moves too far in one step: ' + far);
  return { t: until || Math.round(run.time * 100) / 100, from: at.slice(0, 3), g: Buffer.from(Int8Array.from(steps.slice(3)).buffer).toString('base64') };
}
function race(id) {
  const def = LEVELS3.find((l) => l.id === id), track = buildLevel(def, themeOf(def)), best = saved[id].time, out = [], notes = [];
  for (const [limit, low, first] of [[def.medals[1], 0.88, 0.5], [def.medals[0], 0.92, 0.72], [best * 1.15 + 0.5, 0.95, 0.86]]) {
    let slow = 0.3, fast = 1, pace = first, good = null;
    for (let i = 0; i < 6; i++) {
      const r = solve(track, { pace, limit: limit * 1.04, quick: true });
      if (r.ok && r.time <= limit) { if (!good || r.time > good.r.time) good = { r, pace }; if (r.time >= limit * low) break; fast = pace; } else slow = pace;
      pace = (slow + fast) / 2;
    }
    good ||= { r: { moves: [...saved[id].go].map(Number), time: best }, pace: 1 };
    out.push(write(track, good.r.moves, good.pace, out.length < 2 && limit));
    notes.push(`${good.r.time.toFixed(1)}/${limit.toFixed(1)} (${good.pace.toFixed(2)})`);
  }
  return { id, out, notes, key: saved[id].time };
}

if (!isMainThread) parentPort.postMessage(race(workerData));
else {
  const only = process.argv.slice(2), all = { ...RACERS }, todo = LEVELS3.filter((l) => !safe.has(l.world) && saved[l.id] && (only.length ? only.includes(l.id) : all[l.id]?.[3] !== saved[l.id].time)).map((l) => l.id);
  const keep = () => writeFileSync(OUT, `// The balls to race for a medal in the 3D levels: silver, gold and champion. For each: how long it takes, where it
// starts, and how far it moves every ${EVERY} seconds. Written by tests/roll3-race.mjs from the robot's runs.
export const EVERY = ${EVERY};
export const RACERS = {
${LEVELS3.filter((l) => all[l.id]).map((l) => `  ${l.id}: ${JSON.stringify(all[l.id])},`).join('\n')}
};
`);
  const next = () => new Promise((ok) => {
    const id = todo.shift();
    if (!id) return ok();
    new Worker(new URL(import.meta.url), { workerData: id }).once('message', (r) => { all[id] = [...r.out.map((q) => [q.t, ...q.from, q.g]), r.key]; keep(); console.log(id.padEnd(7), r.notes.join('  ')); ok(next()); }).once('error', (e) => { console.log(id, 'FAILED', e.message); ok(next()); });
  });
  await Promise.all([0, 1, 2, 3].map(next));
  keep();
  process.exit(0);
}
