// A robot that plays the 3D levels of Roll Along. It keeps many balls going at once, tries nine ways to steer from
// each, and carries on with the ones that get furthest, so it finds a way through anything that has one.
import { newRun, step, cloneRun, STEP } from '../roll3-sim.js';

const h = Math.SQRT1_2;
export const MOVES = [[0, 1], [0.38, 0.92], [-0.38, 0.92], [h, h], [-h, h], [1, 0], [-1, 0], [0, 0], [0, -1]];
const SLICE = 20; // steps in one move (a sixth of a second)

/** How far along the level the ball is: a side road counts by where the main road is nearest, a maze by how much of it is done. */
function far(run) {
  if (run.road) return along(run.track, run.ball);
  for (const t of (run.track.mazes ||= run.track.things.filter((q) => q.maze))) if (run.s > t.s - 0.5 && run.s < t.s + t.deep + 0.5) return t.along(run) ?? run.s;
  return run.s;
}
/** The paint on the ball: how good it is for the next gate that is still shut. */
const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
function painted(run, at) {
  const gates = (run.track.gates ||= run.track.things.filter((q) => q.gate && !q.road).sort((a, b) => a.s - b.s)), next = gates.find((g) => !run.D[g.open]);
  let v = 30 * gates.filter((g) => run.D[g.open]).length;
  if (next && next.s - at < 40) { const good = bits(run.paint & next.gate), bad = bits(run.paint & ~next.gate); v += bad ? 0 : (16 * good) / bits(next.gate); }
  return v;
}
function along(track, b) {
  const P = track.main.P;
  let d = 1e9, s = 0;
  for (let i = 0; i < P.length; i += 4) { const e = (P[i].x - b.x) ** 2 + (P[i].y - b.y) ** 2 + (P[i].z - b.z) ** 2; if (e < d) { d = e; s = P[i].s; } }
  return s;
}
/** A ball at the start, or at a checkpoint. */
function begin(track, { from = 0, help = false, quick = false, pace = 1 }) {
  const run = newRun(track);
  run.help = help;
  run.pace = pace;
  run.quick = quick; // (doesn't look at the coins and gems: faster)
  if (from) { run.checkAt = from; run.wait = 0.001; step(run, 0, 0); }
  return run;
}
/** Going slowly (pace below 1), some places still need all the speed there is: running away, falling tiles, belts. */
function setPace(run, pace) {
  if (pace === 1) return;
  const zones = (run.track.hurry ||= [
    ...run.track.things.filter((t) => !t.road && (t.kind === 'chaser' || t.kind === 'tiles')).map((t) => [t.s - 4, t.s + (t.o.run || 20) + 3]),
    ...run.track.main.segs.filter((g) => g.surf === 'belt' || g.surf === 'sticky').map((g) => [g.s0 - 2, g.s1 + 1]),
  ]);
  run.pace = !run.road && zones.some(([a, b]) => run.s > a && run.s < b) ? 1 : pace;
}
/**
 * Finds the moves that finish the level (or reach a gem: { gem: i }) from the start or a checkpoint (from).
 * Gives { ok, moves, time, run }; moves are numbers into MOVES, one for every SLICE steps.
 */
export function solve(track, { from = 0, gem = null, width = 36, limit = 150, help = false, pace = 1 } = {}) {
  const first = begin(track, { from, help, pace, quick: gem == null });
  const goal = gem != null ? track.gems[gem] : null, done = (r) => (goal ? r.gems[gem] : r.state === 'won');
  // a gem on a side road: first to where that road leaves, then along it
  const side = goal && goal.road ? track.roads[goal.road] : null, mouth = side && side.P[Math.min(4, side.P.length - 1)], leaves = side ? along(track, side.P[0]) : 0;
  const toGem = (r) => {
    // a gem in the air: get launched by the spring or the cannon under it
    if (goal.air) return r.D[goal.by] ? 50 - Math.hypot(r.ball.x - goal.x, r.ball.y - goal.y, r.ball.z - goal.z) : -Math.abs(goal.s - far(r));
    if (side) return r.road === goal.road ? -Math.abs(goal.s - r.s) : -goal.s - Math.abs(leaves - far(r)) - Math.hypot(r.ball.x - mouth.x, r.ball.y - mouth.y) * 0.5;
    const ds = Math.abs(goal.s - far(r));
    return ds > 9 ? -ds - 9 : -Math.hypot(r.ball.x - goal.x, r.ball.y - goal.y, (r.ball.z - goal.z) * 0.7);
  };
  const flags = track.things.filter((t) => (t.kind === 'key' || t.kind === 'button') && (!goal || t.s < goal.s)).map((t) => t.slots[0]);
  // (in a cannon or a tube it is well on its way, even while it isn't moving yet; far below the road it is lost)
  const on = (r) => { const at = far(r); return at + (r.mode === 'roll' ? 0 : 12) + painted(r, at); };
  const score = (r) => (goal ? toGem(r) : on(r)) + flags.reduce((n, q) => n + (r.D[q] ? 30 : 0), 0) + (r.ball.on ? 0.3 : r.mode !== 'roll' || r.h > 0.2 ? 0 : r.h > -1.5 ? -9 : -40) - (Math.abs(r.x) / (r.hw || 1)) * 0.25;
  let beam = [{ r: first, prev: null, m: -1, v: score(first) }];
  const max = Math.ceil(limit / (SLICE * STEP));
  for (let k = 0; k < max; k++) {
    const next = [];
    for (const n of beam) for (let m = 0; m < MOVES.length; m++) {
      if (n.r.mode !== 'roll' && m && !(goal && n.r.mode === 'glide')) break; // nothing to steer in a cannon or a tube (nor, unless it is after a gem, in the air)
      const r = cloneRun(n.r), [x, y] = MOVES[m], falls = r.falls;
      setPace(r, pace);
      for (let i = 0; i < SLICE && !done(r); i++) step(r, x, y);
      if (r.falls > falls && !done(r)) continue;
      const node = { r, prev: n, m, v: score(r) };
      if (done(r)) { const moves = []; for (let q = node; q.prev; q = q.prev) moves.unshift(q.m); return { ok: true, moves, time: r.time, clock: r.clock, run: r }; }
      next.push(node);
    }
    if (!next.length) return { ok: false, why: 'fell', at: beam[0]?.r.s, run: beam[0]?.r };
    // the best ones, but not all in the same spot; and a few that hang back, for things that take waiting
    next.sort((a, b) => b.v - a.v);
    const seen = new Map(), keep = [], lead = next[0].r.road, back = [];
    const took = {}; // some that took a side road keep going too: a few on every stretch of it
    let others = 0;
    for (const n of next) {
      const stretch = `${n.r.road}|${Math.floor(n.r.s / 9)}`;
      if (n.r.road !== lead && (took[stretch] || 0) >= width / 9) continue;
      const b = n.r.ball, key = `${Math.round(n.v * 0.8)}|${Math.round(n.r.x * 1.2)}|${Math.round(Math.hypot(b.vx, b.vy) / 4)}|${n.r.mode}|${n.r.paint}`, c = seen.get(key) || 0;
      if (c >= 1) continue;
      seen.set(key, c + 1);
      if (n.r.road !== lead) { others++; took[stretch] = (took[stretch] || 0) + 1; keep.push(n); continue; }
      if (keep.length - others < width * 0.6) { keep.push(n); continue; }
      const behind = Math.floor((next[0].v - n.v) / 1.3);
      if (keep.length - others < width && n.r.ball.on && (back[behind] = (back[behind] || 0) + 1) <= 2) keep.push(n);
    }
    beam = keep;
  }
  return { ok: false, why: 'too slow', at: Math.max(...beam.map((n) => n.r.s)), run: beam[0].r };
}
/** Plays recorded moves from the start (or a checkpoint); each(run) is called after every step. */
export function replay(track, moves, { each, ev, from = 0, help = false, quick = false, pace = 1 } = {}) {
  const run = begin(track, { from, help, quick, pace });
  for (const m of moves) { setPace(run, pace); for (let i = 0; i < SLICE && run.state === 'play'; i++) { step(run, ...MOVES[m], ev); each?.(run); } }
  return run;
}
