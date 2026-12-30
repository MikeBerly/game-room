/*
 * hop3-numbers.js — the Number Road of Fruit Hop: twelve missions for whoever loves numbers.
 *
 *   seq: [1, 2, 3...]     the fruit carry numbers, and all of them have to be found. One that was missed comes again later
 *   quiz: 'how'           a question, and two balloons with a number each: one up high (hop!), one down low (don't)
 *
 * Nothing is lost here and nothing can go wrong: a wrong balloon only says what it was, and the question comes back. The
 * questions grow with the player: five levels of each kind (see ask), up after a good round, down after a hard one.
 *
 * NumOrder   what has been found, with the same face as an order (hop3-orders.js)
 * NumRoad    the road of a mission. x is the next number, y a plain fruit, Q a pair of balloons
 */
import { LETTER, fruitById, word } from './hop3-fruit.js';
import { Road } from './hop3-road.js';
import { HIGH, LOW } from './hop3-sim.js';
import { rng } from './puzzles.js';

const range = (a, b, d = 1) => Array.from({ length: Math.floor((b - a) / d) + 1 }, (_, i) => a + i * d), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const TOPLEVEL = 5;
export const say = (n) => (n <= 20 ? word(n) : String(n));
const count = (f, n) => `${say(n)} ${n === 1 ? fruitById[f].name.toLowerCase() : fruitById[f].many}`;

/* ---------- questions ---------- */
/**
 * One question: { kind, ask (spoken), show (what stands on the card), ok, no, tell (what is said when it was right) }
 * level: 0 to 5. r: a random number maker. was: the last answer (not the same again).
 */
export function question(kind, level = 0, r = Math.random, was = null) {
  const L = clamp(Math.round(level), 0, TOPLEVEL), int = (a, b) => a + Math.floor(r() * (b - a + 1)), one = (l) => l[Math.floor(r() * l.length)];
  const near = (n, d, lo, hi) => { const l = [n - d, n + d].filter((v) => v >= lo && v <= hi); return one(l.length ? l : [n + d]); };
  for (let i = 0; i < 40; i++) {
    let q;
    if (kind === 'how') {
      const [lo, hi, d] = [[1, 4, 2], [2, 6, 1], [3, 8, 1], [5, 10, 1], [8, 15, 1], [11, 20, 1]][L], n = int(lo, hi), f = one(['apple', 'banana', 'strawberry', 'orange', 'pear']);
      q = { ask: `How many ${fruitById[f].many}?`, show: { f, n }, ok: n, no: near(n, L ? one([d, d + 1]) : d, 1, hi + 2), tell: `${count(f, n)}!` };
    } else if (kind === 'next') {
      const [lo, hi] = [[1, 5], [2, 9], [6, 17], [15, 37], [30, 87], [80, 97]][L], a = int(lo, hi), n = a + 3;
      q = { ask: `${say(a)}, ${say(a + 1)}, ${say(a + 2)}. What comes next?`, show: { row: [a, a + 1, a + 2, null] }, ok: n, no: L ? near(n, one([1, 2]), 1, 101) : n + one([2, 3]), tell: `${say(a + 2)}, ${say(n)}!` };
      if (q.no === a + 2 && L < 3) q.no = n + 1;
    } else if (kind === 'big') {
      const [lo, hi, d] = [[1, 9, 4], [1, 10, 2], [4, 20, 3], [10, 50, 5], [20, 99, 5], [12, 98, 0]][L], a = int(lo, hi), b = L === 5 ? (a % 10) * 10 + Math.floor(a / 10) : int(lo, hi);
      if (a === b || Math.abs(a - b) < d || Math.min(a, b) < 1) continue;
      const small = L > 1 && r() < 0.35, ok = small ? Math.min(a, b) : Math.max(a, b), no = a + b - ok;
      q = { ask: `Which number is ${small ? 'smaller' : 'bigger'}: ${say(a)}, or ${say(b)}?`, show: { two: [a, b], small }, ok, no, tell: `${say(ok)} is ${small ? 'smaller' : 'bigger'} than ${say(no)}!` };
    } else if (kind === 'more') {
      const [lo, hi, l] = [[1, 5, [1]], [2, 9, [1]], [2, 10, [1, -1]], [9, 19, [1, -1]], [3, 18, [2, -2, 1]], [10, 90, [10, -10]]][L], d = one(l), a = L === 5 ? int(2, 8) * 10 : int(lo, hi), n = a + d;
      q = { ask: `${Math.abs(d) === 1 ? 'one' : say(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than ${say(a)}?`, show: { from: a, d }, ok: n, no: n + (d > 0 ? one([-2 * d, d]) : one([-2 * d, d])), tell: `${say(a)}, ${say(n)}!` };
      if (q.no < 0) q.no = n + Math.abs(d);
    } else {
      const [lo, hi] = [[2, 4], [3, 6], [5, 10], [6, 10], [9, 15], [12, 20]][L], n = int(lo, hi), a = int(Math.max(1, n - 10), Math.min(n - 1, 10)), b = n - a;
      q = { ask: `${say(a)} and ${say(b)}. How many together?`, show: { plus: [a, b], dots: L < 4 }, ok: n, no: near(n, one([1, 2]), 1, 22), tell: `${say(a)} and ${say(b)} make ${say(n)}!` };
    }
    if (q.ok === was && i < 30) continue;
    return { kind, ...q, ask: q.ask[0].toUpperCase() + q.ask.slice(1), tell: q.tell[0].toUpperCase() + q.tell.slice(1) };
  }
  return null;
}

/* ---------- what has been found ---------- */
export class NumOrder {
  constructor(def, { level = 0, seed = 1 } = {}) { Object.assign(this, { def, num: true, level, glass: [], right: 0, tries: 0, back: [], r: rng((seed >>> 0) || 1), no: null }); this.seq = def.seq || null; this.list = def.quiz ? Array.from({ length: this.size + 5 }, () => this.make()) : []; }
  make() { const q = question(this.def.quiz, this.level, this.r, this.last); this.last = q.ok; return q; }
  /** Every number that can turn up: for the pictures. */
  get numbers() { return this.seq || [...new Set(this.list.flatMap((q) => [q.ok, q.no]))]; }
  copy() { const o = Object.create(NumOrder.prototype); return Object.assign(o, this, { glass: this.glass.slice(), back: this.back.slice(), list: this.list.slice() }); }
  get count() { return this.glass.length; }
  get size() { return this.seq ? this.seq.length : this.def.ask || 5; }
  get done() { return this.count >= this.size; }
  has(n) { return this.glass.some((q) => q.v === n); }
  got() { return this.count; }
  /** The number that comes next. */
  get next() { return this.seq ? this.seq.find((n) => !this.has(n)) ?? null : null; }
  wants(f, n = 0) { return this.seq && n && this.seq.includes(n) && !this.has(n) ? 1 : 0; }
  take(f, n = 0) {
    if (!this.wants(f, n)) return { in: false, why: 'other' };
    this.glass.push({ f, n: 1, v: n });
    return { in: true, n, done: this.done, all: false, glass: 0 };
  }
  /** A question for the next pair of balloons: one that went wrong comes back first. */
  fresh() { return this.back.shift() || this.list.shift() || this.make(); }
  /** A balloon has burst. th: { ok, n, q } */
  answer(th) {
    this.tries++;
    if (!th.ok) { this.back.push(th.q); return { ok: false, q: th.q }; }
    this.glass.push({ f: th.f, n: 1, v: th.n });
    return { ok: true, q: th.q, done: this.done };
  }
  spill() { return null; } // (here nothing is ever lost)
  ask() { return this.def.say; }
}

/* ---------- the road ---------- */
const MORE = ['. . x . . . x .', '. . x . . . . .'], MOREQ = ['. . . . . . Q . '];
export class NumRoad extends Road {
  constructor(level, { way = 'easy', order = null, seed = 0 } = {}) {
    super(way, level.pace || 1);
    Object.assign(this, { level, order, i: 0, now: 0, sent: [], r: rng((seed || 0) + level.n * 71 + 3), pairs: [], calm: true });
    this.dry = order ? null : new NumOrder(level);
    this.kinds = [...(level.fruit || 'aek')].map((k) => LETTER[k]);
    const me = this;
    this.picks = { get x() { return me.x(); }, get y() { return me.kind(); } };
    this.enter(level.place);
    this.add('. . . .');
    this.need(24);
  }
  kind() { return this.kinds[Math.floor(this.r() * this.kinds.length)]; }
  /** The next number that is neither found nor lying on the road already. */
  x() {
    const o = this.order || this.dry, n = o.seq?.find((v) => !o.has(v) && !this.sent.some((q) => q.n === v)), f = n == null ? this.kind() : this.kinds[o.seq.indexOf(n) % this.kinds.length];
    return n == null ? f : [f, n];
  }
  one(k, b, z, ...rest) {
    if (k === 'Q') return this.quiz(b, z);
    const t = super.one(k, b, z, ...rest);
    if (t?.k === 'fruit' && t.n) this.sent.push({ b: t.b, n: t.n });
    return t;
  }
  quiz(b, z) {
    const o = this.order || this.dry;
    if (o.done) return null;
    const q = o.fresh(), up = this.r() < 0.5, pair = b, f = this.kind();
    this.thing('ball', b, z + (up ? HIGH : LOW), { n: q.ok, ok: true, pair, q, f, hue: Math.floor(this.r() * 6) });
    this.thing('ball', b, z + (up ? LOW : HIGH), { n: q.no, ok: false, pair, q, f, hue: Math.floor(this.r() * 6) });
    this.pairs.push({ b, q });
    return null;
  }
  need(b) {
    this.now = b - 24;
    if (this.order) { this.sent = this.sent.filter((q) => q.b > this.now - 0.4); this.pairs = this.pairs.filter((q) => q.b > this.now - 0.4); }
    while (this.end == null && this.at < this.now + (this.order ? 12 : 30)) {
      const R = this.level.road;
      if (this.i < R.length) this.add(R[this.i++], this.picks);
      else if ((this.order || this.dry).done || !this.order) this.finish();
      else { const m = this.level.more || (this.level.quiz ? MOREQ : MORE); this.add(m[(this.i++ - R.length) % m.length].trim(), this.picks); }
    }
  }
  /** Everything is found: no more questions, and home. */
  clear() { this.things = this.things.filter((t) => t.k !== 'ball' || t.b < this.now); this.pairs.length = 0; }
  finish() { this.finishAt(this.at); }
}

/* ---------- the missions ---------- */
const L = (id, name, who, place, def, road, more = {}) => ({ id, name, who, place, tab: 'numbers', num: true, ...def, road, ...more });
export const NUMBERS = [
  L('n5', 'One to Five', 'frog', 'numbers', { seq: range(1, 5), fruit: 'aeo', say: 'Let\u2019s count to five!' }, [
    '. . x . . . . .', '. . x . . . . .', '. x . . . x . .', '. . . .=2* .=2G .=2* . .', '. . x . . . * .',
  ], { pace: 1.15, tip: 'Hop on the numbers, one after the other!' }),
  L('n10', 'Count to Ten', 'spots10', 'numbers', { seq: range(1, 10), fruit: 'sgk', say: 'Let\u2019s count to ten!' }, [
    '. . x . . . x .', '. . . x . . . .', '. . x x . . . .', '. x . . . ~ . .', '. . . . ~ ~ . . .', '. . x . . x . .', '. . . ~ ~ . x . .', '. . x .=2* .=2G .=2* . .', '. . x x . . . .',
  ], { pace: 1.1 }),
  L('nhow', 'How Many?', 'fox', 'orchard', { quiz: 'how', ask: 5, fruit: 'aeo', say: 'Can you count? Hop up to the high balloon, or stay low!' }, [
    '. . . . . . . Q', '. . y . . . . . . Q', '. . . . .=2* .=2G .=2* . . . . Q', '. . y . . . . . . Q', '. . * . . . . . Q',
  ], { pace: 1.12, tip: 'Tap: you jump to the high one. Don\u2019t tap: you run into the low one.' }),
  L('nrocket', 'Countdown', 'spacedog', 'numbers', { seq: range(1, 10).reverse(), fruit: 'tgk', rocket: true, say: 'My rocket needs juice! Count down from ten!' }, [
    '. . x . . x . .', '. . x x . . . .', '. . . ~ ~ . x . .', '. . ^ . . x . .', '. . T .+4G . . x .', '. . x x . . . .', '. x . . ~ . x .', '. . x . . * . .',
  ], { pace: 1.05 }),
  L('nnext', 'What Comes Next?', 'ant', 'beach', { quiz: 'next', ask: 6, fruit: 'bga', say: 'I walk in a row. Which number comes next?' }, [
    '. . . . . . . Q', '. . y . . . . . . Q', '. . y y . . . . . . Q', '. . . ~ . . . . . Q', '. . y; .+4G y . . . . . . Q', '. . y . . . . . . Q',
  ], { pace: 1.1 }),
  L('ntwos', 'Two by Two', 'bunny', 'snow', { seq: range(2, 20, 2), fruit: 'h', say: 'I hop in twos! Tap, tap, over the water! Two, four, six\u2026' }, [
    '. . . . ~ ~ . x . .', '. . . ~ ~ . x . .', '. . x . . . . .', '. . . ~ ~ . x . .', '. . . ~ ~ . x . .', '. . x .=2* .=2G .=2* . .', '. . . ~ ~ . x . .', '. . x . . x . .',
  ], { pace: 1.1, more: ['. . . ~ ~ . x . .', '. . x . . . . .'] }),
  L('nbig', 'The Bigger One', 'elephant', 'jungle', { quiz: 'big', ask: 6, fruit: 'bgc', say: 'I like big numbers! Which one is bigger?' }, [
    '. . . . . . . Q', '. . y . . . . . . Q', '. . . ^ . . . . . Q', '. . <vine ~ ~+2* ~ > . . . . . . Q', '. . . .=2* .=2G .=2* . . . . Q', '. . y y . . . . . . Q',
  ], { pace: 1.08 }),
  L('nfives', 'High Five!', 'starfish', 'beach', { seq: range(5, 50, 5), fruit: 'smo', say: 'I have five arms! Count in fives with me!' }, [
    '. . x . . . x .', '. . x . . ~ . .', '. . . ~ ~ . x . .', '. . T .+4G . . x .', '. . x x . . . .', '. . ^ . . x . .', '. x . . . x . .',
  ], { pace: 1.02 }),
  L('nmore', 'One More!', 'moonmouse', 'market', { quiz: 'more', ask: 6, fruit: 'lek', say: 'One more, please! Which number is that?' }, [
    '. . . . . . . Q', '. . y . . . . . . Q', '. . T . . . . . . Q', '. . y . ^ . . . . . Q', '. . T .=3* .=3G .=3* . . . . Q', '. . y y . . . . . . Q',
  ], { pace: 1.06 }),
  L('ntens', 'All the Way to 100', 'octopus', 'clouds', { seq: range(10, 100, 10), fruit: 'eur', say: 'Ten, twenty, thirty\u2026 all the way to one hundred!' }, [
    '. . x . . . x .', '. . . ~ ~ . x . .', '. . <fly ~+2* ~+3x ~+3* ~+2x ~+4* ~+4G ~+2* > . . .', '. . x . . ^ . .', '. . x x . . . .', '. x . . ~ . x .', '. . x . . . . .',
  ], { pace: 1 }),
  L('nplus', 'Plus, Plus, Plus', 'alien', 'numbers', { quiz: 'plus', ask: 6, fruit: 'tuv', say: 'Beep! How many are there together?' }, [
    '. . . . . . . Q', '. . y . . . . . . Q', '. . ~y . . . . . . Q', '. . . .=1 .=2* .=3G .=3 . . . . Q', '. . y ^ . . . . . . Q', '. . y y . . . . . . Q',
  ], { pace: 1.06 }),
  L('ntwenty', 'Up to Twenty', 'threehorn', 'dino', { seq: range(1, 20), fruit: 'agt', say: 'The big one! Can you count all the way to twenty?' }, [
    '. . x . . x . .', '. . x x . . . .', '. x . ^ . . x .', '. . x x . . x .', '. . <dino . x . . x . x . x . > . . .', '. . x . ~ . x .', '. . x .=2* .=2G .=2* . .', '. x x . . x . .', '. . x . ~ . x .', '. . x . x . x .',
  ], { pace: 0.98 }),
].map((q, n) => ({ ...q, n: 24 + n, i: n }));
export const numberById = Object.fromEntries(NUMBERS.map((q) => [q.id, q]));
/** Everything that is needed for a mission: the glass and the road. */
export const missionOf = (l, { way = 'easy', level = 0, seed = 1 } = {}) => { const order = new NumOrder(l, { level, seed }); return { order, road: new NumRoad(l, { way, order, seed }) }; };
