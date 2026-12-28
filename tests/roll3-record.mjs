// The robot plays every 3D level of Roll Along, hunts each gem, and plays again with the helper on. Its moves go in
// roll3-moves.json (roll3.test.mjs plays them back, which is quick) and the medal times in ../roll3-times.js.
//   node tests/roll3-record.mjs            every level (a few minutes)
//   node tests/roll3-record.mjs toy1 dino3 only these, after changing them
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { LEVELS3 } from '../roll3-levels.js';
import { buildLevel } from '../roll3-build.js';
import { themeOf } from '../roll3-themes.js';
import { solve } from './roll3-bot.mjs';

const OUT = new URL('./roll3-moves.json', import.meta.url), TIMES = new URL('../roll3-times.js', import.meta.url);

/** The last checkpoint before a gem (a gem on a side road: before that road leaves). */
export function checkBefore(track, gem) {
  const road = track.roads[gem.road], at = gem.road ? nearestS(track.main, road.P[0]) : gem.s;
  let from = 0;
  track.checks.forEach((c, i) => { if (c.s < at - 3) from = i; });
  return from;
}
function nearestS(main, c) {
  let d = 1e9, s = 0;
  for (const p of main.P) { const e = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); if (e < d) { d = e; s = p.s; } }
  return s;
}
/** Reaches a gem from the checkpoint before it, or failing that from the one before that. */
export function hunt(track, gem) {
  const from = checkBefore(track, track.gems[gem]);
  for (const f of from ? [from, from - 1] : [0]) {
    const r = solve(track, { gem, from: f, limit: f === from ? 40 : 60 });
    if (r.ok) return { from: f, go: r.moves.join('') };
  }
  return null;
}
function record(id) {
  const def = LEVELS3.find((l) => l.id === id), track = buildLevel(def, themeOf(def)), go = solve(track, { limit: 200 }), help = solve(track, { help: true, limit: 200 });
  return { id, time: go.ok ? Math.round(go.time * 10) / 10 : null, go: go.ok ? go.moves.join('') : null, help: help.ok ? help.moves.join('') : null, gems: track.gems.map((_, i) => hunt(track, i)) };
}

if (!isMainThread) parentPort.postMessage(record(workerData));
else if (process.argv[1]?.endsWith('roll3-record.mjs')) {
  const only = process.argv.slice(2), todo = LEVELS3.map((l) => l.id).filter((id) => !only.length || only.includes(id));
  const all = only.length && existsSync(OUT) ? JSON.parse(readFileSync(OUT)) : {};
  const next = () => new Promise((ok) => {
    const id = todo.shift();
    if (!id) return ok();
    new Worker(new URL(import.meta.url), { workerData: id }).once('message', ({ id: _, ...r }) => {
      all[id] = r;
      console.log(id.padEnd(7), r.time ? `${r.time}s` : 'CANNOT FINISH', r.help ? '' : 'NOT WITH THE HELPER', r.gems.map((g, i) => (g ? '' : `NO GEM ${i + 1}`)).join(' '));
      ok(next());
    });
  });
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, availableParallelism())) }, next));
  const sorted = LEVELS3.map((l) => l.id).filter((id) => all[id]);
  writeFileSync(OUT, `{\n${sorted.map((id) => `  "${id}": ${JSON.stringify(all[id])}`).join(',\n')}\n}\n`);
  writeFileSync(TIMES, `// How fast you have to be for a gold and a silver medal in the 3D worlds, in seconds. Written by tests/roll3-record.mjs,
// from how fast a robot gets to the end without missing a beat.
export const TIMES = {
${sorted.map((id) => `  ${id}: [${Math.round(all[id].time * 1.35 + 2)}, ${Math.round(all[id].time * 1.9 + 4)}],`).join('\n')}
};
`);
}
