// Pretend children for the Wobble Bridge. child({ late, off, pick }) gives a player: play(level, player, seed) → how it went.
//   late: seconds until they react; off: how exactly they stand where they want to; pick: how they choose who goes
import { Bridge, HALF, SPOTS, spotX } from '../wobble3-sim.js';
import { easier, groupOf, steer, strongFor } from '../wobble3-solve.js';
import { rng } from '../puzzles.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function play(L, mind, seed = 1, { two = false, limit = 240 } = {}) {
  const b = new Bridge(L, () => {}, { two }), R = rng(seed * 7 + 3), act = mind(R, L);
  while (!b.over && b.t < limit) { act(b); b.step(); }
  return { done: b.over, dry: b.over && !b.wet, stars: b.over ? b.stars.filter(Boolean).length : 0, crown: b.over && b.crown, wet: b.splashes, creaks: b.creaks, t: b.t };
}
/** pick: 'any' (whoever, a new one every few seconds), 'one' (one at a time), 'match' (as heavy as each other, from both sides, or little ones alone), 'none' (only walks) */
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
      if (pick === 'none' || b.t < next || b.wetT > 0) return;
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
/** Somebody little who taps anybody, and after three splashes gets the help by itself (wobble3-play.js): taps the ones with the
 *  arrow, sooner or later. others: how often they tap somebody else twice, so that this one goes instead. */
export function helped({ late = 0.9, off = 1.2, others = 0.12, ...o } = {}) {
  return (R, L) => {
    const wild = child({ late, off, pick: 'any', every: 3.2, hangs: 0.4, ...o })(R, L), legs = child({ late, off, pick: 'none', hangs: 0, star: false })(R, L);
    let todo = null, free = 0;
    return (b) => {
      if (b.splashes < 3) return wild(b);
      legs(b);
      if (b.wetT > 0) { todo = null; free = b.t; return; }
      const busy = b.on.length || b.queue.length;
      if (busy) free = b.t;
      if (!todo && !busy && !b.creaking && b.t - free > 0.8) {
        b.bears = Math.max(b.bears, easier(L, b.splashes)); const g = strongFor(b, { sure: 0.8 }); if (!g) return; b.bears = g.bears;
        let t = b.t + 1.5 + R() * 1.5; todo = [];
        for (const h of b.hung) { const at = g.hang[h.id] ?? null; if ((h.at ?? null) !== at) { todo.push({ t, h: h.id, at }); t += 1.6 + R() * 1.6; } }
        const wait = b.folk.filter((f) => f.st === 'wait'), wrong = R() < others ? wait[Math.floor(R() * wait.length)].id : null, t0 = t;
        g.who.forEach((w, i) => { t = Math.max(t, t0 + w.wait + 0.3); todo.push({ t, id: i || wrong == null ? w.id : wrong }); t += 0.35 + R() * 0.9; });
      }
      while (todo?.length && b.t >= todo[0].t) { const q = todo.shift(); q.h != null ? b.hang(q.h, q.at) : b.send(q.id); }
      if (todo && !todo.length) todo = null;
    };
  };
}
/* The expert bridges. */
/** Puts everybody's own character where it is level before anybody goes (if somebody sleeps on it). */
export function level(b) { steer(b, 0).forEach((x, i) => { b.me[i].x = b.me[i].to = x; }); b.th = b.rest(); return b; }
const some = (l, most = 4) => { const out = []; for (let m = 1; m < 1 << l.length; m++) { const g = l.filter((_, i) => m & (1 << i)); if (g.length <= most) out.push(g); } return out; };
/** Who goes together if you only look at the dots: as many on both sides (one more or less is fine), or somebody little alone. */
export const fair = (g) => (g.length === 1 ? !!g[0].roll || g[0].m <= 2 : !g.some((f) => f.roll) && Math.abs(g.reduce((a, f) => a + (f.side === 'l' ? f.m : -f.m), 0)) <= 1);
/** Every way to get them all across like that in at most n trips. */
export function ways(folk, n) {
  if (!folk.length) return [[]]; if (!n) return [];
  return some(folk).filter((g) => g.includes(folk[0]) && fair(g)).flatMap((g) => ways(folk.filter((f) => !g.includes(f)), n - 1).map((q) => [g, ...q]));
}
/** Somebody who thinks about the dots and about who is left over, but reacts late and stands not quite right. known: whose dots they
 *  have seen (nobody yet: they first send two to find out); help: they use the light bulb. */
export const thinker = ({ late = 0.6, off = 0.6, known = null, help = false } = {}) => (R, L) => {
  const legs = child({ late, off, pick: 'none', hangs: 0, star: false })(R, L), todo = [], sure = (f) => !known || known.has(f.id); let next = 1.5, hung = false;
  return (b) => {
    legs(b);
    if (known) for (const f of b.folk) if (f.st === 'home' || f.st === 'swim') known.add(f.id);
    if (b.wetT > 0) { todo.length = 0; next = b.t + 2.5; hung = false; return; }
    for (const q of [...todo]) if (b.t >= q.t) { b.send(q.id); todo.splice(todo.indexOf(q), 1); }
    if (todo.length || b.on.length || b.queue.length) { next = b.t + 1 + R() * 1.5; return; }
    const w = b.folk.filter((f) => f.st === 'wait'); if (b.t < next || !w.length) return;
    // first the weights, so that it is about level without anybody
    if (!hung && b.hung.length) { hung = true; const base = () => b.load() - b.meM * (b.me[0].x - b.post()); for (const h of b.hung) b.hang(h.id, null); for (const h of [...b.hung].sort((x, y) => Math.abs(y.n) - Math.abs(x.n))) { let best = null, m = Math.abs(base()) - 0.6; for (const i of SPOTS) if (b.at(i) == null) { const v = Math.abs(base() + h.n * spotX(i)); if (v < m) { m = v; best = i; } } if (best != null) b.hang(h.id, best); } next = b.t + 1.5; return; }
    const go = (g) => { let t = b.t + 0.2; for (const f of [...g].sort((x, y) => y.m - x.m)) { todo.push({ id: f.id, t }); t += 0.25 + R() * 0.45; } next = b.t + 3; };
    if (help) { const t = L.trips.find((q) => q.every((i) => b.folk[i].st === 'wait')), g = t && (groupOf(b.copy(), t) || groupOf(b.copy(), t, { creak: true })); if (g) { for (const h of b.hung) b.hang(h.id, g.hang[h.id] ?? null); for (const q of g.who) todo.push({ id: q.id, t: b.t + 1.5 + q.wait + R() * 0.5 }); next = b.t + 3; return; } }
    const no = w.filter((f) => !sure(f) && !f.roll);
    if (no.length) { const one = (s) => { const l = no.filter((f) => f.side === s); return l[Math.floor(R() * l.length)]; }; return go([one('l'), one('r')].filter(Boolean)); }
    let all = []; for (let n = 1; n <= L.tickets - b.trips && !all.length; n++) all = ways(w, n); // (in as few trips as possible)
    go(all.length ? all[Math.floor(R() * all.length)].sort((x, y) => y.length - x.length)[0] : some(w).filter(fair).sort((x, y) => y.length - x.length)[0] || [w[Math.floor(R() * w.length)]]);
  };
};
/** Everybody at once, every time the bridge is empty. */
export const flood = () => (R, L) => { const legs = child({ late: 0.5, off: 0.5, pick: 'none' })(R, L); return (b) => { legs(b); if (!(b.wetT > 0) && !b.on.length && !b.queue.length && b.t > 1) for (const f of b.folk) if (f.st === 'wait') b.send(f.id); }; };
export const KIDS = {
  'almost 4, helped': helped(),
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
