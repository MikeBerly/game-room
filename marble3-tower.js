/*
 * marble3-tower.js — the rules of Keep it rolling: a tower that never ends. No drawing here, so robots can play it.
 *
 * The tower is made of sections (marble3-sections.js), each six rows high. The marble waits a moment in a gate, rolls over the
 * pieces that are there, and falls through a gap. One of three pieces, put into the gap in time, brings it into the next gate.
 * If not, it falls into the net: one marble less, and the next one starts from that gate. You can work one section ahead.
 *
 *   const t = new Tower({ seed, way })     the same seed: the same tower
 *   t.step(dt, ev)                         ev(name, part, marble, value): as in marble3-sim.js, and go, gate, miss, more, star, over
 *   t.site                                 the section where something has to be built now, or null
 *   t.put(piece), t.take(piece)            x, y as in the whole tower (row 0 is the first gate); true if it works now
 */
import { DT, Machine, fits, sizeOf, touches } from './marble3-sim.js';
import { parse, parseHand } from './marble3-text.js';
import { SECTIONS } from './marble3-sections.js';

export const TW = 10, TH = 6, ZONE = [3, 5], BALLS = 3, MOST = 5, STARS_FOR = 8, PER_PLACE = 8;
/** hold: how long the gate keeps the marble, speed, over: after so many sections it is as hard as it gets. */
export const PACE = {
  wait: { hold: [1.2, 0.8], speed: [0.7, 0.85], over: 90, waits: true, hard: 0.35 },
  slow: { hold: [7.5, 0.4], speed: [0.72, 1.12], over: 46, hard: 0.9 },
  fast: { hold: [4, 0], speed: [0.92, 1.4], over: 36, hard: 1 },
};
export const rng = (seed) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const lerp = (a, b, k) => a + (b - a) * k, clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
let sorted = null;
/** The sections, by the gate they start from and by how hard they are. */
export function catalogue() {
  if (!sorted) {
    sorted = Array.from({ length: 8 }, () => [[], [], []]);
    SECTIONS.forEach((l, n) => { const [c, gx, on, give, x1, star, best, sb] = l.split('|'); sorted[+gx][+c].push({ n, c: +c, gx: +gx, on, give, x1: +x1, star: star ? star.split(',').map(Number) : null, best, sb: sb || best }); });
  }
  return sorted;
}
const down = (p, y) => ({ ...p, y: p.y + y });
const NOP = () => {};

export class Tower {
  constructor({ seed = 1, way = 'slow', balls = BALLS } = {}) {
    Object.assign(this, { way: PACE[way] || PACE.slow, r: rng(seed), list: [], at: 0, balls, stars: 0, m: 0, t: 0, over: false, streak: 0, best: 0, missed: 0, acc: 0, rolling: false, used: [], wait: 0 });
    this.places = Math.floor(this.r() * 8);
    this.grow(3);
    this.hold = this.full = this.holdOf(0) + 1;
  }
  get u() { return clamp01(this.at / this.way.over); }
  holdOf(i) { const u = clamp01(i / this.way.over); return lerp(this.way.hold[0], this.way.hold[1], Math.sqrt(u) * 0.6 + u * 0.4); }
  get speed() { return lerp(...this.way.speed, this.u) + Math.min(0.7, Math.max(0, this.at - this.way.over) * 0.008); }
  /** Which place that is: they change every few sections. */
  placeOf(i) { return (this.places + Math.floor(i / PER_PLACE)) % 8; }

  /* ---------- the sections ---------- */
  grow(n) {
    while (this.list.length < n) {
      const i = this.list.length, r = this.r, gx = i ? this.list[i - 1].gate.x : 1 + Math.floor(r() * 6), u = clamp01(i / this.way.over) * this.way.hard, v = r(), c = i < 4 ? 0 : v < u * 0.75 ? 2 : v < 0.2 + u * 1.3 ? 1 : 0;
      const l = catalogue()[gx][c], free = l.filter((q) => !this.used.includes(q.n)), q = (free.length ? free : l)[Math.floor(r() * (free.length || l.length))], y = i * TH, best = parse(q.best)[0];
      this.used.push(q.n); if (this.used.length > 60) this.used.shift();
      const give = parseHand(q.give).map((p) => { const n = { tramp: 4, rocket: 4, magnet: 1, wall: 1 }[p.k] || 2, right = p.k === best.k && c < 2; return { ...p, r: right ? best.r || 0 : Math.floor(r() * n) }; });
      this.list.push({ i, y, c, gx, start: { k: 'start', x: gx + 1, y }, items: parse(q.on).map((p) => down(p, y)), gate: { k: 'gate', x: q.x1, y: y + TH }, give, star: q.star && { x: q.star[0], y: q.star[1] + y, got: 0 }, best: down(best, y), sb: down(parse(q.sb)[0], y), put: [], m: null, ok: false, line: null, state: 'new' });
    }
  }
  /** Everything that is in a section now. */
  all(s) { return [...s.items, s.gate, ...s.put]; }
  machine(s) { return new Machine({ w: TW, h: s.y + TH + 1, items: [s.start, ...this.all(s)], send: 'p', first: 0.02 }); }
  get now() { return this.list[this.at]; }
  /** The machine of a section, as it stands there. */
  made(s) { return (s.m ||= this.machine(s)); }
  /** Where the marble will go in a section, from now on: { ok, path, t }. (With another piece in it, if there is one.) */
  foresee(s, more = null, without = null) {
    const live = this.rolling && s === this.now;
    let m;
    if (live) { m = s.m.fork(); if (without) m.remove(without); if (more) m.add(more); } else m = new Machine({ w: TW, h: s.y + TH + 1, items: [s.start, ...this.all(s).filter((p) => p !== without), ...(more ? [more] : [])], send: 'p', first: 0.02 });
    const q = m.marbles[0], path = [], t0 = m.t, touched = new Set();
    let n = 0;
    while (!m.over && m.t < t0 + 14 && q.state !== 'cup' && q.state !== 'out') { m.step((e, p) => { if (p) touched.add(p.it); }); if (n++ % 5 === 0 && (q.state === 'air' || q.state === 'ride')) path.push([q.x, q.y]); }
    return { ok: q.state === 'cup', path, t: m.t - t0, touched };
  }
  look(s) { const f = this.foresee(s); s.ok = f.ok; s.line = f.path; s.left = f.t; return f.ok; }
  /** Where something has to be built: here, or one section ahead. */
  get site() {
    if (this.over) return null;
    for (let i = this.at; i <= this.at + 1; i++) { const s = this.list[i]; if (s.line == null) this.look(s); if (!s.ok && !(i === this.at && this.lost(s))) return s; }
    return null;
  }
  /** Too late for this one? */
  lost(s) { if (!this.rolling || s !== this.now) return false; const m = s.m.marbles[0]; return m.state === 'out' || (!s.ok && m.y > s.y + ZONE[1] + 0.8); }
  /** May a piece go there? */
  free(s, p, but = null) { const h = sizeOf(p).h; return p.y >= s.y + ZONE[0] && p.y + h <= s.y + ZONE[1] + 1 && fits(this.all(s), p, but, TW, s.y + TH + 1) && !this.near(s, p); }
  /** (not on top of the marble) */
  near(s, p) { if (!this.rolling || s !== this.now) return false; const m = s.m.marbles[0], z = sizeOf(p); return m.x > p.x - 0.3 && m.x < p.x + z.w + 0.3 && m.y > p.y - 0.3 && m.y < p.y + z.h + 0.3; }
  /** Has the marble been on it already? Then it stays. */
  held(s, p) { return this.rolling && s === this.now && (s.m.partOf(p)?.t ?? -9) > -5; }
  put(p, s = this.site) { if (!s || !this.free(s, p)) return null; s.put.push(p); this.change(s, () => s.m.add(p)); return s.ok; }
  take(p, s = this.list.find((q) => q.put.includes(p))) { if (!s || this.held(s, p)) return false; s.put.splice(s.put.indexOf(p), 1); this.change(s, () => s.m.remove(p)); return true; }
  change(s, live) { if (this.rolling && s === this.now) live(); else s.m = null; this.look(s); }

  /* ---------- it rolls ---------- */
  step(dt, ev = NOP) {
    if (this.over) return;
    this.t += dt;
    const s = this.now;
    if (!this.rolling) { // in the gate
      if (s.line == null) this.look(s);
      this.wait += dt;
      this.hold -= dt;
      if (this.way.waits && !s.ok) this.hold = Math.max(this.hold, 0.7);
      if (this.hold > 0) return;
      this.made(s); this.rolling = true; this.acc = 0; this.wait = 0; s.state = 'run';
      ev('go', null, s.m.marbles[0], s);
    }
    this.acc += dt * this.speed;
    const q = this.made(s).marbles[0];
    while (this.acc >= DT) {
      this.acc -= DT;
      s.m.step((n, p, m, v) => { if (n !== 'won' && n !== 'over' && n !== 'cup' && n !== 'floor') ev(n, p, m, v); });
      if (q.y > this.m) this.m = Math.min(q.y, s.y + TH);
      if (s.star && !s.star.got && (q.state === 'air' || q.state === 'ride') && touches(q, [s.star.x, s.star.y])) {
        s.star.got = 1; this.stars++; ev('star', null, q, this.stars);
        if (this.stars % STARS_FOR === 0 && this.balls < MOST) { this.balls++; ev('more', null, q, this.balls); }
      }
      if (q.state === 'cup' || q.state === 'out' || s.m.over) { this.next(q.state === 'cup', q, ev); return; }
    }
  }
  /** Into the next gate, or into the net. */
  next(ok, q, ev) {
    const s = this.now;
    this.rolling = false; s.state = ok ? 'done' : 'missed'; s.end = this.t;
    if (ok) { this.streak++; this.best = Math.max(this.best, this.streak); } else { this.streak = 0; this.missed++; this.balls--; }
    this.m = Math.max(this.m, s.y + (ok ? TH : Math.min(TH, q.y - s.y)));
    if (!ok && this.balls <= 0) { this.over = true; ev('miss', null, q, s); ev('over', null, q, s); return; }
    this.at++; this.grow(this.at + 3);
    this.hold = this.full = this.holdOf(this.at) + (ok ? 0 : 1.6);
    ev(ok ? 'gate' : 'miss', null, q, s);
  }
  get metres() { return Math.floor(this.m); }
}
