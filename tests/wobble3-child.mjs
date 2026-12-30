// Pretend children for the Wobble Bridge. child({ late, off, pick }) gives a player: play(level, player, seed) → how it went.
//   late: seconds until they react; off: how exactly they stand where they want to; pick: how they choose who goes
import { Bridge, HALF, SPOTS, spotX } from '../wobble3-sim.js';
import { rng } from '../puzzles.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function play(L, mind, seed = 1, { two = false, limit = 240 } = {}) {
  const b = new Bridge(L, () => {}, { two }), R = rng(seed * 7 + 3), act = mind(R, L);
  while (!b.over && b.t < limit) { act(b); b.step(); }
  return { done: b.over, dry: b.over && !b.wet, stars: b.over ? b.stars.filter(Boolean).length : 0, crown: b.over && b.crown, wet: b.splashes, creaks: b.creaks, t: b.t };
}
/** pick: 'any' (whoever, a new one every few seconds), 'one' (one at a time), 'match' (as heavy as each other, from both sides, or little ones alone) */
export function child({ late = 0.7, off = 0.5, pick = 'any', every = 3, walks = true, hangs = 0.6, star = true } = {}) {
  return (R, L) => {
    const seen = [];
    let next = 1 + R(), aim = 0, look = 0, hangAt = 2;
    return (b) => {
      seen.push({ t: b.t, th: b.th, me: b.me[0].x, bird: b.gull?.st === 'sit', wind: b.wind() });
      while (seen.length > 1 && seen[1].t <= b.t - late) seen.shift();
      const s = seen[0];
      if (s.bird && R() < 0.02) b.shoo();
      // walks up while it leans, and stops when it is level: a bit too late each time
      if (walks && b.t > look) {
        look = b.t + 0.2;
        const ball = b.folk.find((f) => f.roll && (f.st === 'on' || f.st === 'ready')), th = s.th - (ball ? ball.dir * 0.1 : 0);
        if (Math.abs(th) > 0.05) aim = clamp(b.me[0].x - Math.sign(th) * (0.5 + 14 * Math.abs(th)) + (R() - 0.5) * off, -HALF, HALF);
        else if (star && b.star && !b.star.got && Math.abs(th) < 0.04 && R() < 0.1) aim = b.star.x;
        else aim = b.me[0].x;
        b.walk(aim);
      }
      // hangs a weight on the high side when it leans for longer, takes one off the low side
      if (b.hung.length && b.t > hangAt && Math.abs(s.th) > 0.1 && R() < hangs) {
        hangAt = b.t + 2 + R() * 1.5;
        const up = -Math.sign(s.th), low = b.hung.find((h) => h.at != null && Math.sign(h.at) * Math.sign(h.n) === -up), free = b.hung.find((h) => h.at == null);
        if (low) b.hang(low.id, null); else if (free) { const sp = SPOTS.filter((i) => Math.sign(i) * Math.sign(free.n) === up); b.hang(free.id, sp[Math.floor(R() * sp.length)]); }
      }
      if (b.t < next || b.wetT > 0) return;
      const wait = b.folk.filter((f) => f.st === 'wait'), busy = b.folk.some((f) => f.st === 'on' || f.st === 'ready');
      if (!wait.length) return;
      if (pick === 'any') { b.send(wait[Math.floor(R() * wait.length)].id); next = b.t + every * (0.6 + R() * 0.8); return; }
      if (busy) return;
      next = b.t + 0.7 + R();
      if (pick === 'one') { b.send(wait[Math.floor(R() * wait.length)].id); return; }
      // the two that go best together
      const roll = wait.find((f) => f.roll), l = wait.filter((f) => f.side === 'l' && !f.roll), r = wait.filter((f) => f.side === 'r' && !f.roll);
      let best = null;
      for (const a of l) for (const c of r) { const d = Math.abs(a.m - c.m) + (a.v !== c.v ? 1 : 0), v = d * 3 - a.m; if (!best || v < best.v) best = { v, d, a, c }; }
      if (best && best.d <= 1) { b.send(best.a.id); b.send(best.c.id); return; }
      if (roll) { b.send(roll.id); return; }
      // a big one: as many little ones against it
      const big = [...wait].sort((a, c) => c.m - a.m)[0], other = wait.filter((f) => f.side !== big.side && !f.roll).sort((a, c) => c.m - a.m), set = [];
      let sum = 0; for (const f of other) if (sum + f.m <= big.m) { set.push(f); sum += f.m; }
      if (big.m > 3 && set.length) { b.send(big.id); for (const f of set) b.send(f.id); return; }
      b.send([...wait].sort((a, c) => a.m - c.m)[0].id);
    };
  };
}
export const KIDS = {
  'almost 4, anybody': child({ late: 0.9, off: 1.2, pick: 'any', every: 3.2, hangs: 0.4 }),
  'almost 6, anybody': child({ late: 0.6, off: 0.6, pick: 'any', every: 3 }),
  'almost 6, one by one': child({ late: 0.6, off: 0.6, pick: 'one' }),
  'almost 6, thinks': child({ late: 0.6, off: 0.6, pick: 'match' }),
  'grown-up': child({ late: 0.35, off: 0.2, pick: 'match' }),
};
export { spotX };

/* ---------- Pile them up ---------- */
import { Heap, SPOTS as COLS, DT } from '../wobble3-heap.js';
/** late: seconds between two looks; off: how wrong they judge the balance; near: 'any' column, or the 'best' one; moves: do they walk. */
export function piler({ late = 0.7, off = 3, pick = 'best', think = 2, moves = true } = {}) {
  return (R) => { let wait = think, look = 0;
    return (h) => {
      const { b } = h;
      look -= DT; wait -= DT;
      if (look <= 0) { look = late; if (b.gull?.st === 'sit') b.shoo(); if (moves) { const q = b.load() - b.meM * b.me[0].x; b.walk(Math.max(-5, Math.min(5, (-q + (R() - 0.5) * 2 * off) / b.meM))); } }
      if (!h.now) { wait = think * (0.6 + R() * 0.8); return; }
      if (wait > 0) return;
      const free = COLS.filter((i) => h.free(i)), miss = (i) => Math.abs(h.load() + h.list[0].m * i * 1.2 + (R() - 0.5) * 2 * off * 2);
      h.drop(pick === 'any' ? free[Math.floor(R() * free.length)] : free.map((i) => [miss(i) - (h.cols[i].length ? 0 : 1.5), i]).sort((a, c) => a[0] - c[0])[0][1]);
    }; };
}
export function pile(mind, { seed = 1, way = 'slow', limit = 900, ...o } = {}) { const h = new Heap({ seed, way, ...o }), R = rng(seed * 13 + 5), act = mind(R); while (!h.over && h.t < limit) { act(h); h.step(); } return { n: h.n, t: h.t, rows: h.rows, over: h.over }; }
export const PILERS = { 'any, still': piler({ pick: 'any', moves: false, think: 1.5 }), 'any, walks': piler({ pick: 'any', late: 1.1, off: 5 }), 'nearly 6': piler({ late: 0.9, off: 5, think: 2.5 }), 'good': piler({ late: 0.5, off: 2.5, think: 2 }), 'grown-up': piler({ late: 0.3, off: 1, think: 1.5 }) };
/** Taking turns: off: how wrong they judge what lies there (0: exactly); near: do they look at all. */
export function turns({ off = 4, any = false, seed = 1, limit = 200 } = {}) {
  const h = new Heap({ seed, way: 'wait', turns: true }), R = rng(seed * 17 + 3);
  while (!h.over && h.n < limit && h.t < 3000) { if (h.now) { const free = COLS.filter((i) => h.free(i)), miss = (k, i) => Math.abs(h.load() + h.list[k].m * i * 1.2 + (R() - 0.5) * 2 * off) - (h.cols[i].length ? 0 : 1.2); if (any) h.drop(free[Math.floor(R() * free.length)]); else { const [, k, i] = [0, 1, 2].flatMap((q) => free.map((c) => [miss(q, c) + q * 0.6, q, c])).sort((a, c) => a[0] - c[0])[0]; if (k) h.swap(k); h.drop(i); } } h.step(); }
  return h.n;
}
