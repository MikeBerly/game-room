/*
 * hockey-robots.js — how the others play air hockey: guard the goal, get behind the puck, and hit it. They see the table a
 * moment late, guess where the puck will be, and miss a little, each in their own way (a style):
 *
 *   react  how late they see things (s)        v, acc   how fast their paddle moves, and gets going
 *   miss   how far off they guess              power    how hard they hit
 *   aim    how crooked they shoot (radians)    bank     how often they shoot off a side rail
 *   out    how far out they guard              rest     how long they need after a shot
 *   smart  how often they shoot past your paddle, at the open side of the goal
 *
 * Every speed changes the numbers (LEVELS), and sim.ease makes everything kinder (1) or harder (-1). The tests use the same code for pretend children ({ child: true }): their numbers are never changed.
 */
import { PUCK, clamp, lerp, toSide, fromSide, turnTo, inside } from './hockey-math.js';

export const LEVELS = [
  { react: 1.7, v: 0.5, acc: 0.45, power: 0.56, miss: 1.5, aim: 1.6, bank: 0.4, rest: 1.8, smart: 0.3 },
  { react: 1.14, v: 0.9, acc: 0.92, power: 0.92, miss: 1.18, aim: 1.15, bank: 1, rest: 1.2, smart: 0.9 },
  { react: 0.72, v: 1.65, acc: 2, power: 1.5, miss: 0.75, aim: 0.7, bank: 1.3, rest: 0.55, smart: 1.4 },
];
/** Anything between and beyond the three: at(0) is Slow's, at(1) Fast's, at(2) Zoom's. (So somebody can be good on Slow, too.) */
export function levelAt(n) {
  const i = clamp(Math.floor(n), 0, LEVELS.length - 2), a = LEVELS[i], b = LEVELS[i + 1], out = {};
  for (const k of Object.keys(a)) out[k] = a[k] * (b[k] / a[k]) ** (n - i);
  return out;
}
const PLAIN = { react: 0.22, v: 13, acc: 90, power: 13, miss: 0.6, aim: 0.2, bank: 0.15, out: 2.2, rest: 0.5, smart: 0.5 };

/** Straight on for t seconds, off the rails. */
const fold = (v, L) => { const k = (((v + L) % (4 * L)) + 4 * L) % (4 * L); return (k > 2 * L ? 4 * L - k : k) - L; };
export function ahead(sim, q, t, o = {}) {
  o.x = fold(q.x + q.vx * t, sim.w - PUCK); o.y = fold(q.y + q.vy * t, sim.h - PUCK);
  return o;
}
const bell = (rnd) => (rnd() + rnd() + rnd() - 1.5) * 1.15; // mostly small, sometimes near 1.7

function skill(sim, p) {
  const s = { ...PLAIN, ...p.robot };
  if (s.child) return s;
  if (s.at != null) { const L = levelAt(s.at); for (const n of Object.keys(L)) s[n] *= L[n]; return s; } // (always the same, however you play: hockey-quick.js)
  const L = LEVELS[sim.speed.robot], e = clamp(sim.ease || 0, -1, 1.2), k = Math.max(0, e), g = Math.max(0, -e);
  for (const n of Object.keys(L)) s[n] *= L[n];
  s.react *= 1 + 0.6 * k - 0.25 * g; s.miss *= 1 + 0.9 * k - 0.3 * g; s.aim *= 1 + 0.5 * k; s.rest *= 1 + k - 0.4 * g;
  s.v *= 1 - 0.32 * k + 0.2 * g; s.power *= 1 - 0.28 * k + 0.12 * g; s.smart *= 1 - 0.6 * k;
  return s;
}

const A = {}, B = {};
export function think(sim, p, h) {
  const b = p.brain, t = sim.t, { w, h: H, rnd } = sim;
  if (t < (b.tick || 0)) return;
  b.tick = t + 1 / 60;
  if (!(t < b.again)) { b.S = skill(sim, p); b.again = t + 0.4; b.seen ||= []; }
  const S = b.S, deep = p.side % 2 ? w : H, wide = p.side % 2 ? H : w;
  // what the table looked like a moment ago
  b.seen.push({ t, list: sim.pucks.filter((q) => !(q.air > 0.12)).map(({ id, x, y, vx, vy, touched, last }) => ({ id, x, y, vx, vy, touched, last })) });
  while (b.seen.length > 1 && b.seen[1].t <= t - S.react) b.seen.shift();
  const then = b.seen[0], lag = t - then.t, me = toSide(p.side, p.x, p.y, w, H);
  const go = (u, d, v = S.v, acc = S.acc) => { const q = fromSide(p.side, u, d, w, H); inside(p.zone, q.x, q.y, A); p.tx = A.x; p.ty = A.y; b.v = v; b.acc = acc; };

  // in the middle of a shot
  if (b.plan) {
    const P = b.plan, q = then.list.find((k) => k.id === P.id), real = sim.pucks.find((k) => k.id === P.id);
    if (!real || (real.last === p.side && real.touched > P.at) || t > P.hit + 0.4) { b.plan = null; b.rest = t + S.rest * (0.6 + 0.8 * rnd()); }
    else {
      if (q && q.touched >= P.seen && !P.swing) { ahead(sim, q, Math.max(0, P.hit - then.t), B); P.x = lerp(P.x, B.x, 0.5); P.y = lerp(P.y, B.y, 0.5); }
      const back = p.R + PUCK + 0.3, sx = P.x - P.dx * back, sy = P.y - P.dy * back, near = Math.hypot(sx - p.x, sy - p.y);
      if (!P.swing && (P.still ? near < 0.25 : t > P.hit - 0.42 / S.power * 1.6)) { P.swing = true; P.hit = Math.max(P.hit, t + 0.05); }
      inside(p.zone, P.swing ? P.x + P.dx * 0.9 : sx, P.swing ? P.y + P.dy * 0.9 : sy, A);
      p.tx = A.x; p.ty = A.y; b.v = P.swing ? S.power : S.v; b.acc = P.swing ? S.power * 14 : S.acc;
      return;
    }
  }

  // which puck matters most: the one that gets here first
  let q = null, best = 1e9;
  for (const k of then.list) {
    ahead(sim, k, lag, B);
    const at = toSide(p.side, B.x, B.y, w, H), v = turnTo(p.side, k.vx, k.vy), s = v.d < -0.6 ? at.d / -v.d : at.d < deep ? 3 + at.d * 0.3 : 20 + at.d;
    if (p.mate !== undefined && sim.players.some((o) => o !== p && o.side === p.side) && Math.sign(at.u) !== (p.mate ? 1 : -1) && Math.abs(at.u) > 0.6 && at.d < deep) continue; // (the other paddle's)
    if (s < best) { best = s; q = { ...k, x: B.x, y: B.y, u: at.u, d: at.d, vu: v.u, vd: v.d }; }
  }
  const idle = Math.sin(t * 1.4 + p.i * 2) * 0.22, lim = p.goal.g + 0.35, mid = p.goal.c + (p.mate ? 1.4 : sim.players.some((o) => o !== p && o.side === p.side) ? -1.4 : 0);
  if (!q) return go(mid + idle, S.out);

  // is there a shot?
  const speed = Math.hypot(q.vx, q.vy), far = toSide(p.side, p.zone[2][0], p.zone[2][1], w, H).d + p.R + 0.15; // (the middle line belongs to both)
  if (t > (b.rest || 0) && !(q.d < me.d - 0.25 && Math.abs(q.u - me.u) < p.R + 0.5)) {
    const foes = sim.foes(p), foe = foes[Math.floor(rnd() * foes.length)];
    if (foe) {
      const still = speed < 1.3, open = rnd() < S.smart ? -Math.sign(toSide(foe.side, foe.x, foe.y, w, H).u - foe.goal.c || rnd() - 0.5) * foe.goal.g * 0.6 : (rnd() - 0.5) * foe.goal.g;
      let G = fromSide(foe.side, clamp(foe.goal.c + open, -foe.goal.g, foe.goal.g), 0, w, H);
      if (rnd() < S.bank && foe.side % 2 === p.side % 2) G = p.side % 2 ? { x: G.x, y: (rnd() < 0.5 ? -1 : 1) * 2 * (H - PUCK) - G.y } : { x: (rnd() < 0.5 ? -1 : 1) * 2 * (w - PUCK) - G.x, y: G.y };
      const turn = bell(rnd) * S.aim;
      for (let T = still ? 0.02 : 0.05; T < 1.3; T += 0.05) {
        ahead(sim, q, T, B);
        const at = toSide(p.side, B.x, B.y, w, H);
        if (at.d > far || at.d < 0.5) { if (still) break; continue; }
        const a = Math.atan2(G.x - B.x, G.y - B.y) + turn, dx = Math.sin(a), dy = Math.cos(a), back = p.R + PUCK + 0.3;
        inside(p.zone, B.x - dx * back, B.y - dy * back, A);
        const need = Math.hypot(A.x - p.x, A.y - p.y) / (S.v * 0.8) + 0.08;
        if (!still && need > T) continue;
        b.plan = { id: q.id, x: B.x, y: B.y, dx, dy, at: t, seen: q.touched, hit: t + (still ? need + 0.25 : T), still, swing: false };
        return;
      }
    }
  }

  // guard the goal
  if (q.d < me.d - 0.1 && q.d < deep * 0.6) { // it got behind: round it, back to the goal
    const beside = Math.abs(q.u - me.u) < p.R + PUCK + 0.15;
    return go(beside ? q.u + (Math.sign(me.u - q.u) || 1) * (p.R + PUCK + 0.35) : clamp(q.u * 0.6, -lim, lim), Math.max(p.R, q.d - 0.6));
  }
  if (q.touched !== b.shot) { b.shot = q.touched; b.err = bell(rnd) * S.miss * clamp(speed / sim.base, 0.25, 1.2); }
  let u = mid + (q.u - mid) * 0.35 + idle;
  if (q.vd < -0.8) { ahead(sim, q, Math.max(0, (q.d - S.out) / -q.vd), B); u = toSide(p.side, B.x, B.y, w, H).u + b.err; }
  go(clamp(u, p.goal.c - lim, p.goal.c + lim), S.out);
}
