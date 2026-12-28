// A pretend child plays Roll Along's 3D levels: slow to react, a wobbly finger, and now and then not looking. The robot
// (roll3-bot.mjs) shows that a level can be done; this one shows where it's harder than it was meant to be.
//   node tests/roll3-child.mjs six toy1 dream3     an almost six-year-old plays these five times each (no ids: all)
//   node tests/roll3-child.mjs four+help dino1     an almost four-year-old, with the helper
// It prints how often they fell, and the stretches where they fell most (as falls each time, where, and what is there).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS3, WORLDS3 } from '../roll3-levels.js';
import { buildLevel } from '../roll3-build.js';
import { themeOf } from '../roll3-themes.js';
import { newRun, step, cloneRun, STEP } from '../roll3-sim.js';
import { seeded } from '../roll3-road.js';

/**
 * delay: how long the hand is behind the eye. every: how often they change their mind. wobble: how far off they point.
 * lapse: how often they look away for a moment. look: how far ahead they think (all in seconds, but for the wobble).
 */
export const CHILDREN = {
  six: { delay: 0.26, every: 0.22, wobble: 0.24, lapse: 0.05, look: 0.9 },
  four: { delay: 0.4, every: 0.34, wobble: 0.42, lapse: 0.13, look: 0.75 },
};
const D = Math.SQRT1_2, FIRST = [[0, 1], [0, 0.55], [0.38, 0.92], [-0.38, 0.92], [D, D], [-D, D], [1, 0], [-1, 0], [0, 0], [0, -1]], THEN = [[0, 1], [D, D], [-D, D], [0, 0]];
const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);

/** Where on the main road the ball is, when it's on another one. */
function beside(track, b) {
  let d = 1e9, s = 0;
  for (let i = 0; i < track.main.P.length; i += 4) { const p = track.main.P[i], e = (p.x - b.x) ** 2 + (p.y - b.y) ** 2 + (p.z - b.z) ** 2; if (e < d) { d = e; s = p.s; } }
  return s;
}
/** On memory tiles: how far along the way that was shown (they remember it, so only the wobble counts). */
function onTiles(run, know) {
  for (const { t, way, deep } of know.tiles) {
    if (run.road || run.s < t.s - 0.4 || run.s > t.s + deep + 0.2) continue;
    let d = 1e9, at = 0;
    for (let i = 0; i + 1 < way.length; i++) {
      const [ax, ay] = way[i], ex = way[i + 1][0] - ax, ey = way[i + 1][1] - ay, u = Math.max(0, Math.min(1, ((run.ball.x - ax) * ex + (run.ball.y - ay) * ey) / (ex * ex + ey * ey))), e = Math.hypot(run.ball.x - ax - ex * u, run.ball.y - ay - ey * u);
      if (e < d - 1e-6) { d = e; at = i + u; }
    }
    return at > way.length - 1.02 ? run.s : t.s + ((at + 0.5) / way.length) * deep - d * 1.2;
  }
}
/** What they know about a road from looking at it: gates, mazes, the lit tiles, keys. */
function look(track) {
  const main = track.things.filter((t) => !t.road), at = (b) => { const q = b.pose(0, { D: [] }, new Float64Array(12)); return [q[0], q[1]]; };
  return {
    gates: main.filter((t) => t.gate).sort((a, b) => a.s - b.s), mazes: main.filter((t) => t.maze), keys: track.things.filter((t) => t.kind === 'key' || t.kind === 'button').map((t) => t.slots[0]),
    tiles: main.filter((t) => t.memory).map((t) => { const gap = track.main.segs.find((g) => g.kind === 'gap' && Math.abs(g.s0 - t.s) < 0.6); return { t, deep: gap.s1 - t.s, way: t.bodies.filter((b) => b.good).sort((a, b) => a.at - b.at).map(at) }; }),
  };
}
/** How well things are going: further is better, and so are the middle of the road, the right paint and a key. */
function score(run, know) {
  const maze = !run.road && know.mazes.find((t) => run.s > t.s - 0.5 && run.s < t.s + t.deep + 0.5), at = run.road ? beside(run.track, run.ball) : onTiles(run, know) ?? (maze ? maze.along(run) ?? run.s : run.s);
  const next = know.gates.find((g) => !run.D[g.open]);
  let v = at + 30 * know.gates.filter((g) => run.D[g.open]).length + 30 * know.keys.filter((k) => run.D[k]).length + (run.mode === 'roll' ? 0 : 12);
  if (next && next.s - at < 40 && !bits(run.paint & ~next.gate)) v += (16 * bits(run.paint & next.gate)) / bits(next.gate);
  return v - (maze ? 0 : 1.2 * (run.x / (run.hw || 1)) ** 2) + (run.ball.on ? 0.3 : run.mode !== 'roll' || run.h > 0.2 ? 0 : run.h > -1.5 ? -9 : -40);
}

/** One go at a level. Tells whether they got there, how long it took, and where they fell: [checkpoint, how far along, which road]. */
export function play(track, who, { seed = 1000, help = false, limit = 260, most = 60 } = {}) {
  const kid = CHILDREN[who], rnd = seeded(seed), know = look(track), run = newRun(track), falls = [], coming = [];
  Object.assign(run, { help, quick: true });
  const go = (r, [x, y], sec) => { const was = r.falls; for (let i = 0; i < Math.round(sec / STEP) && r.state === 'play'; i++) { step(r, x, y); if (r.falls > was) return i * STEP; } return -1; };
  const choose = (now) => {
    const base = cloneRun(run);
    if (go(base, now, kid.delay * rnd()) >= 0) return [0, 0];
    let best = null, most = -1e9;
    for (const way of FIRST) {
      const a = cloneRun(base), t = go(a, way, 0.35);
      let v = t >= 0 ? -200 + t * 10 : a.state === 'won' ? 1e6 : -1e9;
      if (v === -1e9) for (const then of THEN) { const c = cloneRun(a), t2 = go(c, then, kid.look - 0.35); v = Math.max(v, t2 >= 0 ? -190 + t2 * 10 : c.state === 'won' ? 1e6 : score(c, know)); }
      if (v > most) { most = v; best = way; }
    }
    return best;
  };
  let t = 0, at = 0, now = [0, 0], last = [0, 0];
  while (run.state === 'play' && run.clock < limit && falls.length < most) {
    if (t >= at && !run.wait) {
      if (run.mode === 'roll' || run.mode === 'glide') {
        const [x, y] = choose(now), a = (rnd() + rnd() + rnd() + rnd() - 2) * kid.wobble, k = 1 - 0.3 * rnd();
        coming.push([t + kid.delay, [(x * Math.cos(a) - y * Math.sin(a)) * k, (x * Math.sin(a) + y * Math.cos(a)) * k]]);
      }
      at = t + kid.every * (0.7 + 0.6 * rnd()) + (rnd() < kid.lapse ? 0.4 + 0.7 * rnd() : 0);
    }
    while (coming.length && coming[0][0] <= t) now = coming.shift()[1];
    for (let i = 0; i < 4 && run.state === 'play'; i++) { if (!run.wait) last = [run.s, run.road]; step(run, ...now, (name) => name === 'fall' && falls.push([run.checkAt, ...last])); }
    if (run.wait) { coming.length = 0; now = [0, 0]; }
    t += 4 * STEP;
  }
  return { won: run.state === 'won', time: run.time, falls, where: `road ${run.road}, ${run.s.toFixed(0)} m, ${run.x.toFixed(1)} aside` };
}

function report({ id, who, help, times = 5 }) {
  const def = LEVELS3.find((l) => l.id === id), track = buildLevel(def, themeOf(def)), runs = Array.from({ length: times }, (_, i) => play(track, who, { seed: 1000 + i * 7919, help })), by = {}, mean = (f) => runs.reduce((n, r) => n + f(r), 0) / times;
  for (const r of runs) for (const [c, s, road] of r.falls) (by[road ? `${c} side` : c] ||= []).push(s);
  const parts = Object.entries(by).map(([c, at]) => ({ side: c.includes('side'), n: at.length / times, s: at.sort((a, b) => a - b)[at.length >> 1] })).filter((p) => p.n >= 1).sort((a, b) => b.n - a.n).slice(0, 4);
  const what = (s) => [...new Set(track.things.filter((t) => !t.road && Math.abs(t.s - s) < 6 && !['boost', 'hoop', 'flag', 'pop'].includes(t.kind)).map((t) => t.kind))].join(' and ') || track.main.at(s).seg.kind;
  const stuck = runs.filter((r) => !r.won).map((r) => r.where);
  return `${id.padEnd(7)} ${mean((r) => r.falls.length).toFixed(1).padStart(4)} falls in ${mean((r) => r.time).toFixed(0).padStart(3)} s${stuck.length ? `, ${stuck.length} OF ${times} NOT DONE (${stuck.join('; ')})` : ''}${parts.map((p) => `  | ${p.n.toFixed(1)} at ${p.s.toFixed(0)}${p.side ? ' on a side road' : `: ${what(p.s)}`}`).join('')}`;
}

if (!isMainThread && workerData?.child) parentPort.postMessage(report(workerData));
else if (process.argv[1]?.endsWith('roll3-child.mjs')) {
  const [name = 'six', ...ids] = process.argv.slice(2), who = name.replace('+help', ''), todo = LEVELS3.filter((l) => (ids.length ? ids.includes(l.id) : who === 'four' || !WORLDS3.find((w) => w.n === l.world).safe)).map((l) => l.id);
  const next = () => new Promise((ok) => {
    const id = todo.shift();
    if (!id) return ok();
    new Worker(new URL(import.meta.url), { workerData: { child: true, id, who, help: name.includes('+help') } }).once('message', (line) => { console.log(line); ok(next()); });
  });
  await Promise.all([0, 1, 2, 3].map(next));
}
