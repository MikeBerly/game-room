/*
 * wobble3-solve.js — works out who can cross together (for the help button, and to prove that every bridge can be done
 * without a single creak).
 *
 *   groupFor(b)        the best thing to do now: { who: [{ id, wait }], hang: { [weight]: spot | null }, later?: { … } } or null
 *   solve(level)       a whole bridge: the groups one after the other, or null
 *   steer(b, who)      where a careful player would stand now
 *   run(b, groups)     plays them
 */
import { Bridge, HALF, SPOTS, WALK, DT, LEAN, PLANK, spotX, stepped } from './wobble3-sim.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), WAITS = [0, 1.2, 2.4, 3.6, 4.8];

/** Where to stand so that the bridge is level (or leans the way a round thing has to roll). */
export function steer(b, ahead = 0.45, lean = 0) {
  const p = b.post(b.t + ahead), M = b.meM, me = b.me;
  let q = b.load() - (b.wetT > 0 ? 0 : me.reduce((a, m) => a + M * (m.x - b.post()), 0));
  for (const f of b.folk) if (f.st === 'on' && !f.halt) { const x = f.x + f.vx * ahead; q += f.m * (stepped(x) * (x - p) - stepped(f.x) * (f.x - b.post())); }
  const w0 = b.wind(), w1 = b.wind(b.t + ahead + 0.2);
  if (w1) q += w1.dir * w1.push * w1.k - (w0.k ? w0.dir * w0.push * w0.k : 0);
  const r = b.folk.find((f) => f.roll && (f.st === 'on' || f.st === 'ready')), want = r ? 0.6 * b.bears * r.dir : lean;
  let need = (want - q) / M;
  if (me.length === 1) return [clamp(p + need, me[0].lo, me[0].hi)];
  need += 2 * p - me[0].home - me[1].home;
  const l = clamp(me[0].home + need / 2, me[0].lo, me[0].hi), rr = clamp(me[1].home + need - (l - me[0].home), me[1].lo, me[1].hi);
  return [clamp(me[0].home + need - (rr - me[1].home), me[0].lo, me[0].hi), rr];
}

/** All the pushes that the weights can give together, each with the first way to hang them: [push, { id: spot }]. */
function pushes(b) {
  const made = new Map([[0, {}]]);
  for (const h of b.hung) for (const [v, c] of [...made]) for (const i of SPOTS) { if (Object.values(c).includes(i)) continue; const u = Math.round((v + h.n * spotX(i)) * 100) / 100; if (Math.abs(u) < 34 && !made.has(u)) made.set(u, { ...c, [h.id]: i }); }
  return [...made].sort((a, c) => Math.abs(a[0]) - Math.abs(c[0]));
}
/** Who waits, everybody of one kind only once. */
function* choose(list, max) {
  const n = list.length;
  function* go(i, got) {
    if (got.length) yield got;
    if (got.length >= max) return;
    const seen = new Set();
    for (let j = i; j < n; j++) { const k = list[j].side + list[j].who; if (seen.has(k)) continue; seen.add(k); yield* go(j + 1, [...got, list[j]]); }
  }
  yield* go(0, []);
}
/** The groups that might work, without the wobble: quick to work out. Best first. */
function* groups(b, { max = 4, tries = 4000, loose = false } = {}) {
  const wait = b.folk.filter((f) => f.st === 'wait').sort((a, c) => c.m - a.m), P = pushes(b), p = typeof b.L.post === 'number' ? b.L.post : 0, reach = b.meM * HALF, tol = b.bears * (loose ? 1.05 : 0.86);
  const base = -PLANK * p + b.sleep.reduce((a, s) => a + s.m * (s.x - p), 0) - b.me.length * b.meM * p, found = [];
  // round things go alone, with a weight where they should roll to if it helps
  const near = (v) => P.reduce((a, c) => (Math.abs(c[0] - v) < Math.abs(a[0] - v) - 0.01 ? c : a))[1];
  for (const r of wait.filter((f) => f.roll)) [{}, near(-base), near(-base + r.dir * 0.4 * b.bears), near(-base + r.dir * 0.8 * b.bears)].forEach((hang, i) => { if (!i || Object.keys(hang).length) found.push({ score: 50 - r.m - i, who: [{ id: r.id, wait: 0 }], hang }); });
  let n = 0;
  for (const g of choose(wait.filter((f) => !f.roll), max)) {
    if (n > tries) break;
    // the first one starts now; the others now or a bit later (behind each other on the same side)
    const go = (i, w) => {
      if (i === g.length) {
        n++;
        const T = Math.max(...g.map((f, j) => w[j] + (2 * HALF + 0.3) / (WALK * f.v))), lo = [], hi = [];
        for (let t = 0; t <= T; t += 0.3) { let q = base; g.forEach((f, j) => { const u = t - w[j]; if (u >= 0) { const x = f.dir * (WALK * f.v * u - HALF); if (Math.abs(x) <= HALF + 0.25) q += f.m * stepped(x) * (x - p); } }); lo.push(-reach - tol - q); hi.push(reach + tol - q); }
        const fits = (a, z) => { let l = -99, h = 99; for (let i2 = a; i2 < z; i2++) { l = Math.max(l, lo[i2]); h = Math.min(h, hi[i2]); } return l <= h ? P.filter(([v]) => v >= l && v <= h).map((q) => [q, Math.min(v2(q, h), v2(q, l))]).sort((a2, c) => c[1] - a2[1]).slice(0, 2).map((q) => q[0]) : []; };
        const v2 = ([v], e) => Math.min(Math.abs(e - v), 6) - Math.abs(v) * 0.05;
        const size = g.reduce((a, f) => a + f.m, 0) + g.length, late = w.reduce((a, c) => a + c, 0);
        const all = fits(0, lo.length);
        for (const [v, c] of all) found.push({ score: size * 2 - late * 0.25 - Object.keys(c).length * 1.5 - (v === 0 ? 0 : 1), who: g.map((f, j) => ({ id: f.id, wait: w[j] })), hang: c });
        if (!all.length && P.length > 1) for (const cut of [0.35, 0.5, 0.65]) { const k = Math.round(lo.length * cut), a = fits(0, k)[0], z = fits(k, lo.length)[0]; if (a && z) { found.push({ score: size * 2 - late * 0.25 - 8, who: g.map((f, j) => ({ id: f.id, wait: w[j] })), hang: a[1], later: { at: k * 0.3, hang: z[1] } }); break; } }
        return;
      }
      const same = g.slice(0, i).map((f, j) => [f, w[j]]).filter(([f]) => f.side === g[i].side), from = same.length ? Math.max(...same.map(([f, q]) => q + 1.2 / Math.min(1, f.v))) : 0;
      for (const q of i ? WAITS : [0]) if (q >= from - 0.01) go(i + 1, [...w, q]);
    };
    go(0, []);
  }
  found.sort((a, c) => c.score - a.score);
  yield* found;
}

/** Hangs the weights like this (first off what is in the way). */
export function hangAll(b, hang) { for (const h of b.hung) if (h.at != null && h.at !== (hang[h.id] ?? null)) b.hang(h.id, null); for (const h of b.hung) b.hang(h.id, hang[h.id] ?? null); }

/** Plays one group on the bridge b until everybody of it is across. True if it never creaked and nobody turned back. */
export function play(b, g, { creak = false, each = null } = {}) {
  const from = b.t, was = b.creaks, ids = g.who.map((w) => w.id);
  hangAll(b, g.hang);
  const todo = [...g.who].sort((a, c) => a.wait - c.wait);
  let start = null, switched = !g.later;
  while (b.t - from < 40) {
    // first get to the right place, then send
    // (and lean a bit towards the other side before somebody heavy steps on)
    const soon = todo.filter((w) => (start == null ? w.wait < 0.3 : w.wait - (b.t - start) < 0.9)).concat(b.queue.map((id) => ({ id }))).reduce((a, w) => { const f = b.folk[w.id]; return f.roll ? a : a - f.dir * f.m * 4; }, 0);
    const at = steer(b, 0.45, clamp(-0.5 * soon, -0.72 * b.bears, 0.72 * b.bears));
    at.forEach((x, i) => b.walk(x, i));
    if (start == null && b.t - from > (g.rest || 0) && (b.t - from > 2.2 + (g.rest || 0) || (Math.abs(b.th - b.rest()) < 0.03 && b.me.every((m, i) => Math.abs(m.x - at[i]) < 0.3)))) start = b.t;
    if (start != null) while (todo.length && b.t - start >= todo[0].wait) b.send(todo.shift().id);
    if (!switched && start != null && b.t - start >= g.later.at) { switched = true; hangAll(b, g.later.hang); }
    if (b.gull?.st === 'sit') b.shoo();
    b.step(); each?.(b);
    if (!creak && b.creaks > was) return false;
    if (b.wetT > 0) return false;
    if (!todo.length && ids.every((i) => b.folk[i].st === 'home')) return true;
    if (!todo.length && ids.every((i) => b.folk[i].st === 'home' || b.folk[i].st === 'wait')) return false;
  }
  return false;
}
/** What to do now: the first group that works when it is tried out. */
export function groupFor(b, { look = 60, max = 4, creak = false } = {}) {
  let n = 0;
  for (const loose of [false, true]) for (const g of groups(b, { max, loose })) {
    if (n++ > look * (loose ? 2 : 1)) break;
    for (const rest of b.L.wind || Array.isArray(b.L.post) ? [0, 3, 6, 9] : [0]) if (play(b.copy(), { ...g, rest }, { creak })) return { ...g, rest };
  }
  return null;
}
/** The whole bridge without a creak: [group, …], or null. With the star (fetched when the bridge is empty, or on the way). */
export function solve(L, { two = false, look = 40, max = 4, deep = 4000 } = {}) {
  let n = 0;
  const dead = new Set();
  const go = (b, list) => {
    if (b.over) return list;
    const key = b.folk.filter((f) => f.st !== 'home').map((f) => f.side + f.who).sort().join();
    if (dead.has(key)) return null;
    for (const loose of [false, true]) { let tried = 0; for (const g of groups(b, { max, loose })) {
      if (tried++ > look || n++ > deep) break;
      for (const rest of L.wind || Array.isArray(L.post) ? [0, 3, 6, 9] : [0]) { const c = b.copy(), q = { ...g, rest }; if (!play(c, q)) continue; const r = go(c, [...list, q]); if (r) return r; break; }
    } }
    dead.add(key);
    return null;
  };
  return go(new Bridge(L, () => {}, { two }), []);
}
/** Can the star be fetched without a creak, while the bridge is empty? Returns how the weights hang then, or null. */
export function fetchStar(L, { two = false } = {}) {
  if (L.star == null) return {};
  for (const [, c] of pushes(new Bridge(L))) {
    const b = new Bridge(L, () => {}, { two });
    for (const [id, i] of Object.entries(c)) b.hang(+id, i);
    const m = b.me.length === 1 ? 0 : L.star < 0 ? 0 : 1;
    for (let i = 0; i < 60 * 12 && !b.star.got; i++) { const s = steer(b); if (b.t < 1.4) s.forEach((x, k) => b.walk(x, k)); else { b.walk(L.star, m); if (b.me.length > 1) b.walk(clamp(-L.star, b.me[1 - m].lo, b.me[1 - m].hi), 1 - m); } if (b.gull?.st === 'sit') b.shoo(); b.step(); }
    if (b.star.got && !b.creaks) return c;
  }
  return null;
}
export { DT };
