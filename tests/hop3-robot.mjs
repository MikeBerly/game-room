/*
 * Robots for Fruit Hop (hop3-sim.js).
 *
 * best(road, opts)     looks for the best way to play a road: no bumps first, then golden apples and a full glass. It tries a
 *                      tap at every eighth of a beat and keeps the most promising runs. Returns { run, taps, order }.
 * play(road, opts)     plays it with a pretend child: they know what to do, but tap a bit too early or too late.
 */
import { newRun, step, autoTap, WAYS } from '../hop3-sim.js';
import { rng } from '../puzzles.js';

const FINE = 5; // sim steps for one decision
export const copy = (run) => ({ ...run, gone: new Set(run.gone), order: run.order?.copy() });
/** Tells the order what happens. */
const hear = (run) => (name, th, by) => {
  const o = run.order;
  if (!o) return;
  if (name === 'squash') o.take(th.f, th.n, by);
  else if ((name === 'bump' || name === 'fall') && !run.way.help) o.spill();
};
/** The search tries every tap for what it does by itself (way.wise off: that asks "what if?" at every tap, which is slow). */
const plain = (run) => { if (run.way.wise) run.way = { ...run.way, wise: false, early: 0 }; return run; };
const start = (road, { way = road.way, hearts = null, order = null, live = false, power = null } = {}) => { const run = newRun(road, { way, hearts, power }); run.order = live ? order : order?.copy(); // (live: the road watches this very glass)
  run.wants = (f, n) => (run.order ? run.order.wants(f, n) : 0); return run; };
/** A copy must ask its own order, not the one it was copied from. */
const twin = (run) => { const c = copy(run); if (c.order) c.wants = (f, n) => c.order.wants(f, n); return c; };
function go(run, tap, dt) { const ev = hear(run); for (let i = 0; i < FINE; i++) step(run, dt * run.course.T(run.b), tap && i === 0, ev); }

const key = (r) => [r.on ? 1 : 0, Math.round(r.y * 6), Math.round(r.vy * 1.5), r.jumps, r.arc ? Math.round(r.arc.g) : 0, r.buf > 0 ? 1 : 0, r.top ? 1 : 0, r.ride ? 1 : 0, r.vine ? 1 : 0, r.bubble ? 1 : 0, r.bumps, r.gold, r.order ? r.order.count : 0, [...r.gone].filter((id) => id > (r.course.things[r.i]?.id || 0)).join()].join('|');
const worth = (r, w) => -r.bumps * w.bump + r.gold * w.gold + r.squashed * w.squash + (r.order ? r.order.count * w.order : 0) + r.best * w.chain + (r.chain % 10 || (r.chain ? 10 : 0)) * (r.keep || 0) + r.coins * 0.02 - r.nTaps * w.tap;
const W = { bump: 100, gold: 40, squash: 0.2, order: 6, chain: 0, tap: 0.03 };

export function best(road, { to = null, wide = 60, weigh = {}, from = null, real = false, ...opts } = {}) { // (real: with all that Easy does for you; slow)
  const w = { ...W, ...weigh }, dt = 1 / (8 * FINE);
  const first = (real ? (q) => q : plain)(from ? twin(from) : start(road, opts));
  first.nTaps ??= 0; first.taps = null;
  let runs = [first];
  const over = (r) => r.state !== 'play' || (to != null && r.b >= to);
  for (let guard = 0; guard < 8 * 900 && !over(runs[0]); guard++) {
    const next = new Map();
    for (const r of runs) for (const tap of r.vine || r.bubble ? (r.vine ? [0, 1] : [0]) : [0, 1]) {
      if (tap && !r.on && r.jumps >= 2 && !r.vine && !(r.vy < 0)) continue;
      const c = twin(r);
      if (tap) { c.taps = { b: r.b, was: r.taps }; c.nTaps++; }
      go(c, tap, dt);
      const k = key(c), v = worth(c, w), o = next.get(k);
      if (!o || v > o.v) next.set(k, { c, v });
    }
    runs = [...next.values()].sort((p, q) => q.v - p.v).slice(0, wide).map((q) => q.c);
  }
  const run = runs.sort((p, q) => worth(q, w) - worth(p, w))[0], taps = [];
  for (let t = run.taps; t; t = t.was) taps.unshift(t.b);
  return { run, taps, order: run.order };
}

/** The same taps in a real run, with everything Easy does for you. */
export function replay(road, taps, { to = null, ...opts } = {}) {
  const run = start(road, opts), dt = 1 / (8 * FINE), l = [...taps];
  while (run.state === 'play' && (to == null || run.b < to)) { const tap = l.length && run.b >= l[0] - 1e-6; if (tap) l.shift(); go(run, tap, dt); }
  return { run, order: run.order };
}

/** The best way that really works: road and order are made anew for every try. */
export function solve(road, order, { to, wide = 90, weigh = { order: 3 } }) {
  const good = (r) => !r.run.bumps && r.run.gold > 0 && r.order.done, plan = best(road(), { to, order: order(), wide, weigh });
  if (!WAYS[plan.run.course.way].wise) return plan;
  const now = replay(road(), plan.taps, { to, order: order() });
  return good(now) ? now : best(road(), { to, order: order(), wide: 40, weigh, real: true }); // (Easy took one of those taps for a somersault)
}

/* ---------- pretend children ---------- */
/** err: how far off their taps are (seconds); slip: how often they don't see it coming; air: how often they don't think of
 *  tapping in the air when that is needed; far: how many beats they look ahead; keep: how much they want to bounce on and on
 *  (ten in a row win a heart back, when they play with hearts); late: by how much they tap too late, always. */
export const KIDS = {
  three: { err: 0.3, slip: 0.2, air: 0.7, far: 1.6 },
  four: { err: 0.19, slip: 0.1, air: 0.4, far: 2 },
  six: { err: 0.085, slip: 0.03, air: 0.08, far: 3, keep: 0.8 },
  grown: { err: 0.045, slip: 0.01, air: 0.02, far: 3.5, keep: 0.8 },
};
/** Does a run from here stay safe for a while, with the best taps? */
function fine(run, to, wide = 14) { const r = best(run.course, { from: run, to, wide }).run; return { ok: r.bumps === run.bumps && r.state !== 'over', worth: worth(r, W), r }; }
/** The next tap: { b: the middle of the time when it is right, wide: how long that is } or null when none is needed. */
export function nextTap(run, far = 3) {
  const to = run.b + far, idle = plain(twin(run)), dt = 1 / (8 * FINE);
  idle.nTaps = 0;
  const plan = best(run.course, { from: idle, to, wide: 16 }), first = plan.taps[0];
  if (first == null || first > run.b + 1) return { b: null };
  // walk on without a tap; at each moment, how good would it be to tap now?
  const tries = [];
  while (idle.b < first + 0.8) {
    const c = twin(idle), b = c.b, on = c.on;
    c.nTaps = 0;
    go(c, 1, dt);
    const q = c.state === 'over' || c.bumps > run.bumps ? { ok: false, worth: -999 } : fine(c, to, 8);
    tries.push({ b, on, ok: q.ok, v: q.worth });
    go(idle, 0, dt);
    if (idle.bumps > run.bumps || idle.state === 'over') break;
    if (!q.ok && b > first + 0.1) break;
  }
  const hurt = idle.bumps > run.bumps || idle.state === 'over', top = Math.max(...tries.map((t) => t.v));
  if (!hurt && fine(idle, to, 8).worth >= top - 0.15) return { b: null };
  // the longest row of moments that are (nearly) as good as the best
  let bestRow = null, row = null;
  for (const t of tries) { if (t.ok && t.v >= top - 1.5) { row = row || { a: t.b, b: t.b, air: 0 }; row.b = t.b; row.air += t.on ? 0 : 1; if (!bestRow || row.b - row.a > bestRow.b - bestRow.a) bestRow = row; } else row = null; }
  return bestRow ? { b: (bestRow.a + bestRow.b) / 2, wide: bestRow.b - bestRow.a + 1 / 8, air: bestRow.air > ((bestRow.b - bestRow.a) * 8 + 1) / 2 } : { b: null, lost: true };
}
/** Plays it like a child would. Returns the run, with how often they tapped. */
export function play(road, { kid = KIDS.six, seed = 1, to = null, watch = null, ...opts } = {}) {
  const run = start(road, opts), r = rng(seed), gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) * 1.414; };
  const dt = 1 / 40;
  if (run.hearts != null) run.keep = kid.keep || 0;
  let plan = null, look = 0, n = 0, slipUntil = -9;
  run.nTaps = 0;
  for (let guard = 0; guard < 40 * 1400 && run.state === 'play' && (to == null || run.b < to); guard++) {
    const T = road.T(run.b);
    if (!plan && run.b >= look && !run.bubble) {
      const q = nextTap(run, kid.far);
      if (q.b == null) look = run.b + 0.4;
      else if (r() < (q.air ? Math.max(kid.air, kid.slip) : kid.slip)) { slipUntil = q.b + 0.45; look = slipUntil; } // didn't see it
      else plan = { b: Math.max(run.b, q.b + ((kid.late || 0) + gauss() * kid.err) / T) };
    }
    const tap = plan && run.b >= plan.b;
    if (tap) { plan = null; look = run.b + 0.12; n++; }
    step(run, dt * T, !!tap, hear(run));
    watch?.(run);
  }
  run.nTaps = n;
  return run;
}
/** With the helper on, and a child who never taps. */
export function alone(road, { to = null, ...opts } = {}) {
  const run = start(road, { ...opts, way: 'help' });
  for (let guard = 0; guard < 40 * 1400 && run.state === 'play' && (to == null || run.b < to); guard++) step(run, road.T(run.b) / 40, false, hear(run));
  return run;
}
export { autoTap, start };
