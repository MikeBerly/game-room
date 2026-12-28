// A robot that plays the 3D levels of Roll Along. It keeps many balls going at once, tries nine ways to steer from
// each, and carries on with the ones that get furthest, so it finds a way through anything that has one.
import { newRun, step, cloneRun, STEP } from '../roll3-sim.js';

const h = Math.SQRT1_2;
export const MOVES = [[0, 1], [0.38, 0.92], [-0.38, 0.92], [h, h], [-h, h], [1, 0], [-1, 0], [0, 0], [0, -1]];
const SLICE = 20; // steps in one move (a sixth of a second)

/** How far along the level the ball is, counting side roads by where the main road is nearest. */
const far = (run) => (run.road === 0 ? run.s : along(run.track, run.ball));
function along(track, b) {
  const P = track.main.P;
  let d = 1e9, s = 0;
  for (let i = 0; i < P.length; i += 4) { const e = (P[i].x - b.x) ** 2 + (P[i].y - b.y) ** 2 + (P[i].z - b.z) ** 2; if (e < d) { d = e; s = P[i].s; } }
  return s;
}
/** A ball at the start, or at a checkpoint. */
function begin(track, { from = 0, help = false, quick = false }) {
  const run = newRun(track);
  run.help = help;
  run.quick = quick; // (doesn't look at the coins and gems: faster)
  if (from) { run.checkAt = from; run.wait = 0.001; step(run, 0, 0); }
  return run;
}
/**
 * Finds the moves that finish the level (or reach a gem: { gem: i }) from the start or a checkpoint (from).
 * Gives { ok, moves, time, run }; moves are numbers into MOVES, one for every SLICE steps.
 */
export function solve(track, { from = 0, gem = null, width = 36, limit = 150, help = false } = {}) {
  const first = begin(track, { from, help, quick: gem == null });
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
  const score = (r) => (goal ? toGem(r) : far(r) + (r.mode === 'roll' ? 0 : 12)) + flags.reduce((n, q) => n + (r.D[q] ? 30 : 0), 0) + (r.ball.on ? 0.3 : r.mode !== 'roll' || r.h > 0.2 ? 0 : r.h > -1.5 ? -9 : -40) - (Math.abs(r.x) / (r.hw || 1)) * 0.25;
  let beam = [{ r: first, prev: null, m: -1, v: score(first) }];
  const max = Math.ceil(limit / (SLICE * STEP));
  for (let k = 0; k < max; k++) {
    const next = [];
    for (const n of beam) for (let m = 0; m < MOVES.length; m++) {
      if (n.r.mode !== 'roll' && m) break; // nothing to steer in a cannon or a tube
      const r = cloneRun(n.r), [x, y] = MOVES[m], falls = r.falls;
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
    let others = 0; // some that took a side road keep going too
    for (const n of next) {
      if (n.r.road !== lead && others >= width / 3) continue;
      const b = n.r.ball, key = `${Math.round(n.v * 0.8)}|${Math.round(n.r.x * 1.2)}|${Math.round(Math.hypot(b.vx, b.vy) / 4)}|${n.r.mode}`, c = seen.get(key) || 0;
      if (c >= 1) continue;
      seen.set(key, c + 1);
      if (n.r.road !== lead) { others++; keep.push(n); continue; }
      if (keep.length - others < width * 0.6) { keep.push(n); continue; }
      const behind = Math.floor((next[0].v - n.v) / 1.3);
      if (keep.length - others < width && n.r.ball.on && (back[behind] = (back[behind] || 0) + 1) <= 2) keep.push(n);
    }
    beam = keep;
  }
  return { ok: false, why: 'too slow', at: Math.max(...beam.map((n) => n.r.s)), run: beam[0].r };
}
/** Plays recorded moves from the start (or a checkpoint); each(run) is called after every step. */
export function replay(track, moves, { each, ev, from = 0, help = false, quick = false } = {}) {
  const run = begin(track, { from, help, quick });
  for (const m of moves) for (let i = 0; i < SLICE && run.state === 'play'; i++) { step(run, ...MOVES[m], ev); each?.(run); }
  return run;
}
