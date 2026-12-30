/*
 * wobble3-heap.js — the rules of Pile them up, without a picture. A balloon brings one animal after the other; you choose which
 * hook place they land on (eight columns, up to TALL high). The bridge is the same scale as always (wobble3-sim.js). A row that is
 * full goes home, so it never ends; it gets harder because heavier ones come and the bridge bears less. It is over when it tips.
 *
 *   const h = new Heap({ seed, way, two }, ev)
 *   h.aim(i)        above which column the balloon waits        h.swap(k)     take the k-th of the next ones instead
 *   h.drop()        let go                                      h.b.walk(x)   my own character helps
 *   h.step()        one step of DT                              h.n           how many have landed
 * turns: for two who take turns, and nobody walks: then the bridge only depends on what lies where (the same on two iPads). When
 * it creaks nothing more comes, and it tips.
 * With the same seed the same animals come, in the same order.
 */
import { Bridge, DT, SPOTS, FOLK, TIP, LEAN, spotX } from './wobble3-sim.js';
import { rng } from './puzzles.js';

export const TALL = 5, NEXT = 3, FALL = 0.55;
/** wait: seconds until the balloon lets go by itself (n: how many there are already). */
export const SPEED = { wait: () => 0, slow: (n) => Math.max(5.5, 9 - n * 0.06), fast: (n) => Math.max(2.6, 5 - n * 0.045) };
const BY = {}; for (const [who, f] of Object.entries(FOLK)) if (!f.roll && who !== 'egg') (BY[f.m] ||= []).push(who);
/** What the bridge bears after n of them. */
export const bearsAt = (n) => 5 + 9 * Math.exp(-n / 30);

export const bearsTurn = (n) => 6 + 13 * Math.exp(-n / 26);

export class Heap {
  constructor({ seed = 1, way = 'slow', turns = false, two = turns, bears = turns ? bearsTurn : bearsAt, birds = !turns } = {}, ev = () => {}) {
    this.turns = turns; this.drops = 0;
    this.R = rng(seed); this.way = way; this.ev = ev; this.bearsAt = bears;
    this.b = new Bridge({ bears: bears(0), me: 2, ...(birds ? { gull: { first: 9e9, every: 34, m: 2, stay: 9, spots: [-4, 3, 4, -3, 2] } } : {}) }, (n, x) => this.on(n, x), { two });
    this.cols = Object.fromEntries(SPOTS.map((i) => [i, []])); this.list = []; this.falls = [];
    Object.assign(this, { n: 0, made: 0, rows: 0, t: 0, over: false, at: 1, left: null, gap: 0.6, best: 0 });
    while (this.list.length <= NEXT) this.list.push(this.make());
  }
  /** Another animal: little ones first, then heavier and heavier. */
  make() {
    const n = this.made++, r = this.R(), P = n < 3 ? [0.5, 1] : n < 9 ? [0.3, 0.75, 1] : n < 18 ? [0.2, 0.55, 0.85, 1] : n < 30 ? [0.15, 0.42, 0.7, 0.88, 1] : [0.12, 0.34, 0.58, 0.78, 0.92, 1], m = P.findIndex((p) => r < p) + 1;
    return { id: n, who: BY[m][Math.floor(this.R() * BY[m].length)], m };
  }
  get now() { return this.gap > 0 || this.over ? null : this.list[0]; }
  get next() { return this.list.slice(1); }
  /** Can another one land there? */
  free(i) { return SPOTS.includes(i) && this.cols[i].length + this.falls.filter((f) => f.i === i).length < TALL; }
  aim(i) { if (SPOTS.includes(i)) this.at = i; }
  swap(k) { if (!this.now || !this.list[k]) return false; const [a] = this.list.splice(k, 1); this.list.unshift(a); this.ev('swap', a); return true; }
  drop(i = this.at) {
    const a = this.now;
    if (!a || !this.free(i) || this.b.wetT > 0) return false;
    this.list.shift(); this.list.push(this.make());
    this.falls.push({ ...a, i, t: 0 }); this.gap = 0.75; this.at = i; this.drops++; this.ev('drop', a, i);
    return true;
  }
  /** What the animals push, together. */
  load() { let q = 0; for (const i of SPOTS) for (const a of this.cols[i]) q += a.m * spotX(i); return q; }
  /** Where the bridge would come to rest with the next one on column i. */
  rest(i, m = this.list[0]?.m || 0) { return this.b.rest(m * spotX(i)); }
  step() {
    if (this.over) { this.b.step(); return; }
    this.t += DT;
    for (const f of [...this.falls]) { f.t += DT; if (f.t >= FALL) { this.falls.splice(this.falls.indexOf(f), 1); this.land(f); } }
    const hold = this.turns && (this.falls.length || this.b.creaking || Math.abs(this.b.rest()) > LEAN);
    if (this.gap > 0) { if (!hold) this.gap -= DT; if (this.gap <= 0) { this.gap = 0; this.left = SPEED[this.way]?.(this.n) || null; this.ev('come', this.list[0]); } } else if (this.left != null) {
      const was = this.left; this.left -= DT;
      if (Math.floor(was) !== Math.floor(this.left) && this.left < 3 && this.left > 0) this.ev('hurry', this.left);
      if (this.left <= 0 && !this.drop()) { const i = SPOTS.filter((s) => this.free(s)).sort((a, c) => Math.abs(a - this.at) - Math.abs(c - this.at))[0]; if (i != null) this.drop(i); }
    }
    this.b.step();
  }
  land(f) {
    const a = { id: f.id, who: f.who, m: f.m, i: f.i, h: this.cols[f.i].length };
    this.cols[f.i].push(a); this.n++;
    this.ev('land', a);
    if (SPOTS.every((i) => this.cols[i].length)) { const row = SPOTS.map((i) => this.cols[i].shift()); this.rows++; this.ev('row', row); }
    if (this.n === 14 && this.b.L.gull) this.b.L.gull.first = this.b.t + 5; // (now the seagull knows about it)
    this.weigh();
  }
  weigh() { this.b.extra = this.load(); this.b.bears = this.bearsAt(this.n); }
  on(name, x) { if (!this.b) return; if (name === 'splash') this.over = true; this.ev(name, x); }

  /* ---------- as text, for the other iPad ---------- */
  pack() { return { n: this.n, c: SPOTS.map((i) => this.cols[i].map((a) => a.id).join(',')).join('|') }; }
}
export { DT, SPOTS, TIP, spotX };
