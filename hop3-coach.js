/*
 * hop3-coach.js — shows somebody who is new to Fruit Hop when to hop. (On Easy, for who plays alone.)
 *
 * The one thing to learn is that you hop a step before the fruit, not when it is right in front of your nose. So a hop mat
 * lies on the road where the tap belongs, with a dotted line from there to where you land. In the beginning the world waits
 * at the end of the mat until the tap comes. Who hops by themselves again and again gets less and less of it; who keeps
 * bumping into things gets it back. There is nothing to read and nothing to choose.
 *
 *   level 3  the mat, and the world waits for the tap        2  the mat, and the world slows down there for a moment
 *         1  only the mat                                    0  nothing any more
 *
 * Some streams are too wide for one hop. There the mat has two dots instead of one: tap, and tap again in the air, where a ring
 * with a dot hangs. (Everywhere else a second tap does nothing but a somersault: way.wise in hop3-sim.js.)
 *
 *   const coach = new Coach({ level, log, wait })      wait: false: only mats (in the long run nobody waits)
 *   coach.look(run)            at every moment: where is the next hop? mark: what to draw (see nextHop), last: the one before
 *   coach.rate(run, dt)        how fast the world goes now (1: as always, 0: it waits, -1: nobody taps, so show them)
 *   coach.press(run)           somebody taps, just before the run hears it. True: right on the mat
 *   coach.hear(name)           what happened in the run ('bump', 'fall')
 *   coach.said()               what is worth saying: 'tap', 'soon', 'slow', 'better', 'alone', 'help', 'two' (a mat for two taps is
 *                              coming), 'one' (they tap twice all the time, and here comes a mat for one), 'both' (well done), or null
 */
import { step, WAYS, pretend } from './hop3-sim.js';

export const TOP = 3;
/** What a tap may be off by, in beats, while somebody learns (hop3-sim.js explains w, avoid, late, soft, early and kind). */
const KIND = { 3: { w: 0.62, avoid: 0.7, late: 0.3, soft: 0.8, kind: true, early: 0.8 }, 2: { w: 0.52, avoid: 0.55, late: 0.24, soft: 0.7, kind: true, early: 0.65 }, 1: { w: 0.42, avoid: 0.42, late: 0.2, soft: 0.65, early: 0.5 }, 0: {} };
export const wayFor = (way, level) => ({ ...WAYS[way], ...(KIND[level] || {}) });
const LONG = { 3: 0.34, 2: 0.32, 1: 0.27 }; // half a mat, in beats
const FAR = 4, FINE = 0.1, TURN = 0.05; // how far it looks ahead, how closely, and one moment of the pretend run (beats)

const HURT = new Set(['bump', 'fall']), twin = pretend; // (being safe just after a bump doesn't make it right to run into the next one)
const pass = (run, tap = false, ev) => step(run, TURN * run.course.T(run.b), tap, ev);
const likes = (run, th) => (run.wants ? run.wants(th.f, th.n) : 1);
/** What a run hears: { hurt, got, down: where they first come down } */
function ears(run) {
  const q = { hurt: null, got: 0, down: null };
  q.ev = (n, th) => {
    if (HURT.has(n) || (n === 'squash' && likes(run, th) < 0)) q.hurt ||= { n, th, b: run.b };
    else if (n === 'squash') { q.got++; q.down ||= { b: th.b, y: run.y, th }; } else if (n === 'land' || n === 'clunk') q.down ||= { b: run.b, y: run.y };
  };
  return q;
}
/**
 * The next hop that has to come: { a, b: the stretch of the road where a tap is right, best: the middle of it, at: its place
 * { b, y, on }, to: where they come down { b, y }, path: points of the way there, bad: what happens otherwise, taps: 1, or 2 when
 * one hop isn't enough, then: where the second tap belongs { b, y } } or null.
 */
export function nextHop(run, far = FAR) {
  if (run.state !== 'play' || run.bubble || run.vine || run.ride?.k === 'fly' || run.ride?.k === 'dino') return null;
  const idle = twin(run), I = ears(idle);
  while (idle.b < run.b + far && idle.state === 'play' && !I.hurt) pass(idle, false, I.ev);
  if (!I.hurt) return null;
  // walk on without a tap: at which moments would a tap be right?
  const bad = I.hurt, walk = twin(run), tries = [], feet = [];
  while (walk.b < bad.b - 0.02) {
    if (walk.b > bad.b - 2.1) {
      if (walk.on && !walk.ride) feet.push(twin(walk));
      const c = twin(walk), E = ears(c), t = { b: walk.b, y: walk.ride ? walk.low : walk.y, on: walk.on, pts: [] }, end = Math.max(bad.b + 0.7, walk.b + 1);
      pass(c, true, E.ev);
      while (c.b < end && c.state === 'play' && !E.hurt) { if (!E.down) t.pts.push([c.b, c.y]); pass(c, false, E.ev); }
      // (when one more hop is needed right after this one, it is good enough to get past what is in the way now)
      const past = !E.hurt || (E.hurt.b > bad.b + 0.15 && E.hurt.th !== bad.th && !(E.hurt.n === 'fall' && bad.n === 'fall' && !run.course.floor.some((f) => f.a > bad.b && f.a < E.hurt.b))); // (falling into the same water a bit later isn't past it)
      tries.push(Object.assign(t, { ok: past, v: (E.hurt ? 0 : 4) + E.got + (t.on ? 2 : 0), down: E.down }));
    }
    for (let q = 0; q < FINE - 1e-6; q += TURN) pass(walk);
  }
  if (feet.length && !tries.some((t) => t.ok && t.on)) { const q = twoTaps(feet, bad); if (q) return q; }
  // from the ground if it can be done (one more hop in the air is for later), and onto something rather than over it
  const top = Math.max(-1, ...tries.filter((t) => t.ok).map((t) => t.v));
  let row = null, long = null;
  for (const t of tries) { if (t.ok && t.v >= top) { (row ||= []).push(t); if (!long || row.length > long.length) long = row; } else row = null; }
  if (!long) return null;
  const mid = long[(long.length - 1) >> 1];
  return { a: long[0].b, b: long[long.length - 1].b + FINE, best: mid.b, at: { b: mid.b, y: mid.y, on: mid.on }, to: mid.down, path: mid.pts, bad, taps: 1 };
}
/** One hop isn't enough: from where on the ground would two taps do, and where is the second one? feet: the runs that stand there. */
function twoTaps(feet, bad) {
  const rows = [];
  for (const f of feet.filter((q) => q.b > bad.b - 1.3)) {
    const c = twin(f), E = ears(c), one = [], good = [];
    pass(c, true, E.ev);
    for (let i = 1; !E.hurt && !E.down && c.state === 'play' && c.b < f.b + 2; i++) {
      one.push([c.b, c.y]);
      if (i % 3 === 0 && c.b > f.b + 0.25) {
        const d = twin(c), F = ears(d), two = [];
        pass(d, true, F.ev);
        while (!F.hurt && d.state === 'play' && d.b < c.b + 3 && (!F.down || d.b < F.down.b + 0.4)) { if (!F.down) two.push([d.b, d.y]); pass(d, false, F.ev); }
        if (!F.hurt && F.down) good.push({ b: c.b, y: c.y, n: one.length, two, down: F.down });
      }
      pass(c, false, E.ev);
    }
    rows.push({ f, one, good });
  }
  const most = Math.max(0, ...rows.map((q) => q.good.length)), able = rows.filter((q) => q.good.length && q.good.length >= most - 1);
  if (!able.length) return null;
  const mid = able[(able.length - 1) >> 1], g = mid.good[(mid.good.length - 1) >> 1];
  return { a: able[0].f.b, b: able[able.length - 1].f.b + FINE, best: mid.f.b, at: { b: mid.f.b, y: mid.f.y, on: true }, to: g.down, path: [...mid.one.slice(0, g.n), ...g.two], bad, taps: 2, then: { b: g.b, y: g.y } };
}

const LOG = 8; // how many hops it remembers
export class Coach {
  constructor({ level = TOP, log = [], wait = true } = {}) { Object.assign(this, { level, log: log.slice(-LOG), wait, mark: null, last: null, t: 0, held: 0, now: 1, words: [], row: 0, again: -9, soon: -9, key: '', extra: 0, pair: null, twos: 0 }); }
  get on() { return this.level > 0; }
  /** Is the world standing still? */
  get waiting() { return this.now < 0.25; }
  look(run) {
    if (!this.on || run.state !== 'play') { this.mark = null; return null; }
    const m = this.mark, key = `${run.squashed}|${run.jumps}|${run.on}|${run.bumps}|${run.ride?.k || ''}|${run.top ? 1 : 0}`;
    if (m && run.b > m.bad.b + 0.5) { if (!m.off) this.note('none'); this.mark = null; } // (past it, somehow)
    if (key === this.key && (this.mark || run.b < this.again)) return this.mark;
    this.key = key; this.again = run.b + 0.35;
    const q = nextHop(run);
    if (!q) return (this.mark = null);
    const h = LONG[this.level], old = this.mark;
    if (!old && this.pair && !q.at.on) q.second = true; // (the ring in the air that belongs to the last mat)
    if (!old && q.at.on) { if (q.taps === 2) this.words.push('two'); else if (this.extra >= 3) { this.extra = 0; this.words.push('one'); } }
    // (the same hop as before, a bit closer now: it stays where it was)
    if (old && Math.abs(q.best - old.best) < 0.12 && old.at.on === q.at.on) return old;
    return (this.mark = { ...q, from: Math.max(q.a, q.best - h), end: Math.min(q.b, q.best + h), born: old ? old.born : this.t, late: false });
  }
  rate(run, dt) {
    this.t += dt;
    const m = this.mark;
    let r = 1;
    if (this.on && this.wait && m && this.level > 1 && run.b >= m.best - 0.2) {
      const left = m.end - 0.06 - run.b, u = Math.max(0, Math.min(1, left / Math.max(0.1, m.end - m.best)));
      r = this.still(m) ? (left < 0.012 ? 0 : 0.14 + 0.86 * u) : this.held > 1 ? 1 : 0.38 + 0.62 * u;
      if (r < 0.75) { this.held += dt; if (this.held > 0.25) m.late = true; }
      if (this.held > 0.75 && !m.told) { m.told = true; this.words.push('tap'); }
      if (this.still(m) && this.held > 5) { this.held = 0; m.shown = true; return -1; }
    } else this.held = 0;
    this.now = r === 0 ? 0 : this.now + (r - this.now) * Math.min(1, dt * (r > this.now ? 14 : 10));
    if (m && this.still(m) && this.wait && this.on) this.now = Math.min(this.now, Math.max(0, (m.end - 0.05 - run.b) * run.course.T(run.b)) / Math.max(dt, 0.004)); // (never past the end of the mat)
    return this.now;
  }
  /** Does the world stand still at the end of this mat? (At the ring in the air also for who is further: two taps are new.) */
  still(m) { return this.level > 2 || (!!m.second && this.twos < 4); }
  press(run) {
    const m = this.mark;
    this.held = 0;
    if (!this.on || !m || m.off) return false;
    if (run.b < m.a - 0.03) { this.soon = run.b; return false; }
    if (run.b > m.b + 0.02) return false;
    m.off = true; m.hit = this.t; this.last = m; this.mark = null; this.key = '';
    if (m.second && !m.shown) { this.twos++; this.words.push('both'); }
    this.pair = m.taps === 2 ? m : null;
    this.note(m.shown ? 'none' : m.late || run.b > m.end + 0.03 ? 'late' : 'own');
    return !m.shown;
  }
  hear(name, run) {
    if (name === 'flip') this.extra++; else if (name === 'land' || name === 'squash') this.pair = null;
    if (!HURT.has(name)) return;
    const m = this.mark;
    if (m && !m.off) { m.off = true; this.mark = null; this.key = ''; }
    if (this.on) this.words.push(run && run.b - this.soon < 2.2 ? 'soon' : 'slow');
    this.note('bump');
  }
  /** One more hop: 'own' (on the mat, by themselves), 'late' (the world had to wait), 'none' (no tap at all), 'bump'. */
  note(how) {
    this.log.push(how); if (this.log.length > LOG) this.log.shift();
    this.row = how === 'own' ? this.row + 1 : 0;
    const n = (k) => this.log.filter((q) => q === k).length, L = this.level, to = (l, w) => { this.level = l; this.log = []; this.row = 0; this.words.push(w); this.changed = true; };
    if (L > 0 && this.row >= 4 && n('own') >= (L > 2 ? 5 : 6)) to(L - 1, L > 1 ? 'better' : 'alone');
    else if (L < TOP && n('bump') + n('none') >= (L ? 3 : 4)) to(L + 1, 'help');
  }
  said() { return this.words.shift() || null; }
}
/** Where somebody starts who never had it: how many orders they brought, and how many of those without a bump. */
export const startLevel = ({ brought = 0, clean = 0 } = {}) => (brought < 2 ? 3 : clean / brought >= 0.6 ? 0 : clean / brought >= 0.35 ? 2 : 3);
