/*
 * marble3-solve.js — a robot that finds out how a puzzle of the Marble Run can be done. It is used to make the puzzles, to
 * prove that every one can be done, and by the lamp in the game: "can the machine on the board still be finished, and how?"
 *
 * It builds the way a marble goes: a piece only changes what happens after the marble has touched it. So the next piece is
 * always one that is touched after the last one, and the machine only has to run on from there.
 *
 *   solve({ w, h, items, give, send, stars }, { most, all, count, nodes }) → { found: [{ put, stars, won }], tried, full }
 *     give: the pieces in the hand [{ k, c }]; put: the pieces laid; all: with all the stars; full: it has tried everything
 */
import { KINDS, Machine, fits, touches, run, W, H, PULL, FAN_REACH, sizeOf } from './marble3-sim.js';

const keyOf = (p) => p.k + (p.c || '') + (p.d ?? '');
/** The kinds in the hand, and how many of each. */
export function hand(give) { const m = new Map(); for (const g of give) { const k = keyOf(g); if (m.has(k)) m.get(k).n++; else m.set(k, { g, n: 1 }); } return m; }

/** Runs on to the end. Says when `watch` is touched, how it was then, and the ways through the air from there. */
function goOn(m, stars, got, watch, maxT, enough) {
  let snap = null, g = got, hit = !watch, n = 0;
  const all = (1 << stars.length) - 1, air = [], ev = (name, p) => { if (p === watch) hit = true; };
  while (!m.over && m.t < maxT) {
    m.step(ev);
    if (hit && !snap) snap = { m: m.fork(), got: g };
    if (g !== all) for (const q of m.marbles) if (q.state === 'air' || q.state === 'ride') for (let i = 0; i < stars.length; i++) if (!(g & (1 << i)) && touches(q, stars[i])) g |= 1 << i;
    if (snap && ++n % 3 === 0) for (const q of m.marbles) if (q.state === 'air') air.push(q.x, q.y, q.vy);
    if (m.won && (g === all || (g & enough) === enough)) break;
  }
  return { snap, got: g, air };
}
/** Where a piece could be put so that a marble on this way through the air would meet it. */
export function spots(p, air, w, h, doors = []) {
  const s = sizeOf(p), out = new Set(), add = (x, y) => { if (x >= 0 && y >= 0 && x + s.w <= w && y + s.h <= h) out.add(y * 64 + x); };
  if (p.k === 'exit') { if (doors.length) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add(x, y); return out; }
  let lx = -9, ly = -9;
  for (let i = 0; i < air.length; i += 3) {
    const x = air[i], y = air[i + 1], fx = Math.floor(x * 4), fy = Math.floor(y * 4);
    if (fx === lx && fy === ly) continue;
    lx = fx; ly = fy;
    if (p.k === 'fan') { const row = Math.floor(y); for (const yy of [row, row - 1, row + 1]) if (Math.abs(yy + 0.5 - y) < 0.65) for (let d = 1; d <= FAN_REACH + 1; d++) add(Math.floor(p.r ? x + d : x - d), yy); continue; }
    if (p.k === 'magnet') { for (let a = Math.floor(x - 2.3); a <= x + 1.3; a++) for (let b = Math.floor(y - 2.6); b <= y + 0.8; b++) { const dx = a + 0.5 - x, dy = b + 0.75 - y; if (dx * dx + dy * dy < PULL * PULL + 0.4) add(a, b); } continue; }
    for (let a = Math.floor(x + 0.45) - s.w; a <= x + 0.45; a++) for (let b = Math.floor(y + 0.35) - s.h; b <= y + 0.35; b++) add(a, b);
  }
  return out;
}
const near = (v) => Math.round(v * 20);
/** What decides how it goes on: where the marbles are, what is left in the hand, what has changed. */
function stateKey(m, got, rest, put, exact) {
  let s = got + '|', busy = 0;
  for (const q of m.marbles) { if (q.state === 'cup' || q.state === 'out') continue; busy++; s += q.state === 'wait' ? `w${near(q.at - m.t)};` : `${q.c}${q.state}${near(q.x)},${near(q.y)},${near(q.vx)},${near(q.vy)}${q.on ? q.on.k + q.on.x + ',' + q.on.y + 'r' + q.on.r : ''};`; }
  for (const p of m.parts) { if (p.k === 'cup') s += `c${p.n}`; else if (p.k === 'flip' && p.on % 2) s += `f${p.x},${p.y}`; }
  s += Object.keys(m.open).join('') + '|';
  for (const [k, r] of rest) s += k + r.n + ',';
  if (exact && busy > 1) s += '|' + put.map((p) => keyOf(p) + p.x + ',' + p.y + ',' + (p.r || 0)).sort().join(' ');
  return s;
}

/** Tries what can be tried, the shortest machines first. give is what is still in the hand; items is all that is on the board. */
export function* solving(def, { most = 4, all = false, count = Infinity, nodes = 1e6, exact = false, maxT = 30, every = 400, tired = 14 } = {}) {
  const { w = W, h = H, items, give, send = 'p', gap, stars = [] } = def, full = (1 << stars.length) - 1, need = all ? full : 0, seen = new Set(), found = [];
  const m0 = new Machine({ w, h, items, send, gap, tired }), first = goOn(m0, stars, 0, null, maxT, need);
  let layer = [{ ...first, put: [], rest: hand(give) }], tried = 0;
  if (m0.won && (!all || first.got === full)) return { found: [{ put: [], stars: first.got, t: m0.t }], tried, full: true };
  for (let depth = 1; depth <= most && layer.length; depth++) {
    const next = [];
    for (const n of layer) {
      const now = [...items, ...n.put], doors = now.filter((p) => p.k === 'door');
      for (const [k, { g, n: many }] of n.rest) for (let r = 0; r < KINDS[g.k].turns; r++) for (const s of spots({ ...g, x: 0, y: 0, r }, n.air, w, h, doors)) {
        const p = { ...g, x: s % 64, y: s >> 6, r };
        if (!fits(now, p, null, w, h)) continue;
        if (++tried % every === 0) { const stop = yield { tried, depth, found }; if (stop) return { found, tried, full: false }; }
        if (tried > nodes) return { found, tried, full: false };
        const m = n.snap.m.fork(), part = m.add(p), on = goOn(m, stars, n.snap.got, part, maxT, need);
        if (!on.snap) continue; // it isn't touched: of no use
        const put = [...n.put, p];
        if (m.won && (!all || on.got === full)) {
          // (with more than one marble a piece laid later can be in the way of an earlier one: so once more, from the start)
          const v = run({ w, h, items: [...items, ...put], send, gap }, { stars });
          if (v.won && (!all || v.stars.size === stars.length)) { found.push({ put, stars: on.got, t: v.t }); if (found.length >= count) return { found, tried, full: false }; }
          continue;
        }
        if (depth === most) continue;
        const rest = new Map(n.rest);
        if (many > 1) rest.set(k, { g, n: many - 1 }); else rest.delete(k);
        if (!rest.size) continue;
        const key = stateKey(on.snap.m, on.snap.got, rest, put, exact);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ ...on, put, rest });
      }
    }
    layer = next;
  }
  return { found, tried, full: true };
}
export function solve(def, opts) { const g = solving(def, opts); for (;;) { const r = g.next(); if (r.done) return r.value; } }
