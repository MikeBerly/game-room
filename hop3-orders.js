/*
 * hop3-orders.js — the orders of Fruit Hop: 24 animals in eight places who want a smoothie, and what goes into it.
 *
 *   want: { a: 3, b: 2 }   so many of each            row: 'abab'          in this order, one layer on the other
 *   any: 8, not: 'b'       eight fruits, no bananas   sum: 10, times: 2    numbers that make ten, two glasses of it
 *
 * Order      what is in the glass: take(fruit, number) and spill()
 * OrderRoad  the road of an order (hop3-road.js says how it is written). There, x is always a fruit that is still needed and
 *            y one that isn't: so whoever misses some finds more of them, and nobody comes home with a glass half full.
 */
import { LETTER, fruitById, some, word } from './hop3-fruit.js';
import { Road } from './hop3-road.js';
import { rng } from './puzzles.js';

/* ---------- the glass ---------- */
export class Order {
  constructor(def) { this.def = def; this.glass = []; if (def.want) this.want = Object.fromEntries(Object.entries(def.want).map(([k, n]) => [LETTER[k], n])); if (def.row) this.row = [...def.row].map((k) => LETTER[k]); this.no = def.not ? LETTER[def.not] : null; }
  copy() { const o = Object.create(Order.prototype); return Object.assign(o, this, { glass: this.glass.slice() }); }
  /** How many are in it (or how much, in sums). */
  get count() { let n = 0; for (const q of this.glass) n += q.n; return n; }
  got(f) { let n = 0; for (const q of this.glass) if (q.f === f) n += q.n; return n; }
  get size() { const d = this.def; return this.want ? Object.values(this.want).reduce((s, n) => s + n, 0) : this.row ? this.row.length : d.any || d.sum * (d.times || 1); }
  get done() { return this.count >= this.size; }
  /** In sums: how much is still missing in this glass. */
  get rest() { return this.done ? 0 : this.def.sum - (this.count % this.def.sum); }
  /** Which fruit comes next (in a row). */
  get next() { return this.row?.[this.glass.length] || null; }
  /** 1: it belongs in the glass, -1: hands off, 0: neither. */
  wants(f, n = 0) {
    if (f === this.no) return -1;
    if (this.done) return 0;
    if (this.want) return this.got(f) < (this.want[f] || 0) ? 1 : 0;
    if (this.row) return this.next === f ? 1 : 0;
    if (this.def.sum) return n && n <= this.rest ? 1 : 0;
    return 1;
  }
  /** Squashed. Returns { in: it went in, n: how many there are now, why: if not, why not ('no' | 'full' | 'later' | 'much') } */
  take(f, n = 0) {
    const w = this.wants(f, n);
    if (w < 0) { const had = this.spill(); return { in: false, why: 'no', had }; }
    if (!w) return { in: false, why: this.done ? 'full' : this.row ? 'later' : this.def.sum ? 'much' : 'other' };
    const before = this.def.sum ? this.count % this.def.sum : 0, add = this.def.sum ? n : fruitById[f].adds;
    this.glass.push({ f, n: this.want ? Math.min(add, this.want[f] - this.got(f)) : this.def.sum ? n : 1 });
    const sum = this.def.sum, full = sum && this.count % sum === 0;
    return { in: true, n: this.want ? this.got(f) : sum ? before + n : this.count, before, all: this.want ? this.got(f) >= this.want[f] : full, done: this.done, glass: full ? this.count / sum : 0 };
  }
  /** The last one falls out. (In sums a glass that was full stays full; lid: near the end nothing falls out any more.) */
  spill() { if (this.done || this.lid || !this.glass.length || (this.def.sum && this.count % this.def.sum === 0)) return null; return this.glass.pop(); }
  /** What the animal says. */
  ask() {
    const d = this.def;
    if (this.want) { const l = Object.entries(this.want).map(([f, n]) => some(f, n)); return `${l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0]}, please!`; }
    if (this.row) return `${this.row.map((f, i) => (i ? (i === this.row.length - 1 ? 'and then ' : 'then ') : 'First ') + a(f)).join(', ')}, please!`;
    if (d.sum) return `Numbers that make ${word(d.sum)}, please! ${d.times > 1 ? `${word(d.times)} glasses!` : ''}`.trim();
    return `${word(d.any)} fruits, please. But no ${fruitById[this.no].many}!`;
  }
}
const a = (f) => { const n = fruitById[f].name.toLowerCase().replace(' fruit', ''); return fruitById[f].many === n ? n : `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`; };

/* ---------- the road ---------- */
const MORE = ['. . x . . x . .', '. x x . . x . .', '. . x . x . . .'];
export class OrderRoad extends Road {
  /**
   * order: the glass it watches, so that the road can bring what is missing. Without it the road is always the same (two
   * iPads must have the same one); then the end comes when somebody calls finish().
   */
  constructor(level, { way = 'easy', order = null, seed = 0 } = {}) {
    super(way, level.pace || 1);
    Object.assign(this, { level, order, i: 0, now: 0, sent: [], r: rng((seed || 0) + level.n * 101 + 7), last: null });
    this.calm = !!level.sum;
    this.glass = new Order(level);
    this.kinds = level.want ? Object.keys(level.want).map((k) => LETTER[k]) : level.row ? [...new Set([...level.row])].map((k) => LETTER[k]) : [...(level.fruit || 'aek')].map((k) => LETTER[k]);
    const me = this;
    this.picks = { get x() { return me.x(); }, get y() { return me.y(); } };
    this.enter(level.place);
    this.add('. . . .');
    this.need(24);
  }
  one(k, ...rest) { const t = super.one(k, ...rest); if (t?.k === 'fruit' && k !== 'y') this.sent.push({ b: t.b, f: t.f, n: t.n || 1 }); return t; }
  /** The fruit that is needed now, counting those that are already on the road. */
  x() {
    const { level, r } = this, o = this.order || (this.dry ||= new Order(level)), ahead = this.order ? this.sent.filter((q) => q.b > this.now - 0.3) : this.sent;
    if (level.sum) {
      const max = level.max || 5, f = this.kinds[Math.floor(r() * this.kinds.length)], S = level.sum;
      let rest = o.done ? S : o.rest;
      for (const q of ahead) if (q.n <= rest) rest = rest - q.n || S; // (if they take all of those that fit)
      const n = rest <= max && (rest < 3 || r() < 0.6) ? rest : 1 + Math.floor(r() * Math.min(max, rest - (rest > 1 ? 1 : 0)));
      return [f, n];
    }
    if (level.row) return this.layer(o, ahead);
    if (level.want) {
      const kinds = this.kinds.length > 1 ? this.kinds.filter((f) => f !== 'melon') : this.kinds, on = (f) => ahead.reduce((s, q) => s + (q.f === f ? fruitById[f].adds : 0), 0);
      const left = (f) => o.want[f] - (this.order ? o.got(f) : 0) - on(f), top = Math.max(...kinds.map(left)), l = kinds.filter((f) => (top > 0 ? left(f) === top : this.order && !o.done ? o.got(f) < o.want[f] : true));
      const c = l.length ? l : kinds, f = c.find((q) => q !== this.last && c.length > 1) || c[0];
      return (this.last = f);
    }
    return this.kinds[Math.floor(r() * this.kinds.length)];
  }
  /** Which layer comes next, if they take all that fit from what is on the road. */
  layer(o, ahead) {
    const R = o.row;
    let k = o.done ? 0 : o.glass.length;
    for (const q of ahead) if (q.f === R[k]) k = (k + 1) % R.length || (o.done || !this.order ? 0 : o.glass.length);
    return R[k];
  }
  /** One that isn't needed. */
  y() {
    const { level, r } = this;
    if (level.not) return LETTER[level.not];
    if (level.sum) { const n = 1 + Math.floor(r() * (level.max || 5)); return [this.kinds[Math.floor(r() * this.kinds.length)], n]; }
    if (level.row) { const o = this.order || (this.dry ||= new Order(level)), no = this.layer(o, this.order ? this.sent.filter((q) => q.b > this.now - 0.3) : this.sent), l = this.kinds.filter((f) => f !== no); return l[Math.floor(r() * l.length)]; }
    const l = [...(level.other || 'le')].map((k) => LETTER[k]).filter((f) => !this.kinds.includes(f));
    return l[Math.floor(r() * l.length)] || 'lemon';
  }
  need(b) {
    this.now = b - 24;
    if (this.order) this.sent = this.sent.filter((q) => q.b > this.now - 3);
    while (this.end == null && this.at < this.now + (this.order ? 12 : 30)) {
      const R = this.level.road;
      if (this.i < R.length) this.add(R[this.i++], this.picks);
      else if (this.order?.done) this.finish();
      else { if (this.order) this.order.lid = true; const m = this.level.more || MORE; this.add(m[(this.i++ - R.length) % m.length], this.picks); }
    }
  }
  /** Home: the counter where the animal waits. */
  finish() { const a = this.at; this.add('. . . . . . . . . . . .'); this.end = a + 2.5; }
}
/** How many beats it is without anything extra. */
export const longOf = (level) => level.road.join(' ').split(/\s+/).filter((t) => t && !/^[<>]/.test(t)).length + 6;

/* ---------- who wants what ---------- */
const L = (place, id, name, who, order, road, more = {}) => ({ id, place, name, who, ...order, road, ...more });
export const LEVELS = [
  /* the Orchard: land on them and they bounce you on */
  L('orchard', 'splash', 'Apple Splash', 'kitten', { want: { a: 5 } }, [
    '. x, . . . x, . .', '. . x x . . . .', '. * . x . . x .', '. . x, .=2* .=2G .=2* . .', '. . x x x . . .', '. . x . . * . .',
  ], { tip: 'Tap to hop on the apples!' }),
  L('orchard', 'roller', 'Rolling Orange', 'duck', { want: { o: 6 } }, [
    '. . x . . . x .', '. . . ~ . . x .', '. x . . x . . .', '. . T .+4G . . x .', '. x . . ~ . x .', '. . x . x . x .', '. x . . x . . .',
  ], { tip: 'Here they come rolling!' }),
  L('orchard', 'punch', 'Garden Punch', 'piglet', { want: { a: 4, o: 4 } }, [
    '. . x x . . x .', '. . p . . x . .', '. x . . p . x .', '. . x x x . . .', '. . x .=2* .=2 .=2+4G .=2 .', '. p . . x x . .', '. x . x . p . .', '. . x x . . x .',
  ], { tip: 'Ouch, pineapples! Hop right over them.' }),
  /* the Beach: from fruit to fruit over the sea */
  L('beach', 'boat', 'Banana Boat', 'crab', { want: { b: 8 } }, [
    '. . x . . x . .', '. . ~ . . x . .', '. . ~x . . x . .', '. x x; .+4G x . . .', '. . ~x ~x . . . .', '. x . ~ . . x .', '. . ~x ~x ~x . . .', '. . x . x . . .',
  ], { tip: 'Hop on them to get across!' }),
  L('beach', 'wave', 'Melon Wave', 'otter', { want: { m: 4, b: 4 } }, [
    '. . x . . x . .', '. . m; . . x . .', '. . <board ~ ~m ~ ~* ~x ~ ~^ ~ ~m ~ ~x ~ > . .', '. . ~x ~x . . . .', '. . m . m . . x .', '. . <board ~x ~ ~^+2G ~ ~m ~ ~x ~ ~m ~ > . . .', '. m . m . . x .', '. . x x . . . .',
  ], { tip: 'Tap when you are on the surfboard, and it jumps!' }),
  L('beach', 'sunset', 'Sunset Stripes', 'turtle', { row: 'bobob' }, [
    '. . x . . x . .', '. . .=1 .=1 .=2 .=2 y=2x .', '. . ~x ~x . . x .', '. x . ~ . . x .', '. x y; .+4G x . . .', '. . .=1 .=1 .=2 .=2 y=2x .', '. . ~x ~y ~x . . .', '. x . x . . . .',
  ], { tip: 'One after the other. Look which one comes next!' }),
  /* the Jungle: swinging, and coconuts from the sky */
  L('jungle', 'swing', 'Coconut Swing', 'monkey', { want: { c: 7 } }, [
    '. . x . . . x .', '. . <vine ~ ~+2* ~ > . . . x', '. . ^ . . x . .', '. x . . x . . .', '. . <vine ~ ~+2* ~ > .+4G . . x', '. . x . x . . .', '. ^ . . x . x .', '. x . . ~ . x .',
  ], { tip: 'Tap at the end of the swing, and you fly further!' }),
  L('jungle', 'nobanana', 'No Bananas!', 'sloth', { any: 10, not: 'b', fruit: 'gka' }, [
    '. . x . . x . .', '. . y . . x . .', '. x . . y . x .', '. . <vine ~ ~+2* ~ > . x . .', '. . x y . . x .', '. x x . y . x .', '. . x .=2 .=2 .=2^ .=2G .', '. y . x . y . x', '. . ~x ~x ~x . . .', '. x . y . x x .',
  ], { tip: 'Not on the bananas! Hop over them.' }),
  L('jungle', 'parrot', 'Parrot Layers', 'parrot', { row: 'gkcgkc' }, [
    '. . x . . x . .', '. . .=1 .=1 .=2 .=2 y=2x .', '. . ^ . x . ^ .', '. . <vine ~ ~ ~ > ~x . . x .', '. . .=1 .=2 .=3 .=3G .=3 .', '. . .=2 .=2 y=2x . . .', '. x ^ . x . . .', '. . ~x ~y ~x . . .', '. . x . x ^ . .',
  ]),
  /* Dinosaur Valley: riding through the watermelons */
  L('dino', 'crunch', 'Dino Crunch', 'trex', { want: { m: 10 } }, [
    '. . . m . . . .', '. . <dino . m . m . m . m . m . > . . .', '. . m . . T .+4G . . m .', '. . <dino . m m . ^ . m . ~ . m m . > . . .', '. m . . m . . .',
  ], { more: ['. . m . . m . .'], tip: 'Climb on! The dinosaur runs through everything.' }),
  L('dino', 'five', 'Make Five', 'raptor', { sum: 5, times: 3, max: 3, fruit: 'egt' }, [
    '. . x . . x . .', '. . y . . x . .', '. x . . x . . y', '. . T .=3 .=3G .=3 . .', '. . .=1 .=1 .=2 .=2 y=2x .', '. x . . y . x .', '. . x . x . . .', '. x . . x . y .', '. . x . . x . .',
  ], { tip: 'Hop on the numbers that make five!' }),
  L('dino', 'fizz', 'Volcano Fizz', 'longneck', { want: { g: 6, t: 5 } }, [
    '. . x . x . . .', '. . T . . x . .', '. x ^ . . x . .', '. . T ~ ~T ~ . x', '. . x .=2 .=2x .=2 ^ .', '. . <dino . x . ^ x . ~ . x x . ~ .+4G . > . . .', '. . ~x ~ ~x . . .', '. x x . ^ . x .', '. x . ^ . x x .',
  ]),
  /* the Snowy Hills: up and down, and strawberries that can't sit still */
  L('snow', 'berries', 'Strawberry Snow', 'penguin', { want: { s: 8 } }, [
    '. . x . . . x .', '. / . x . \\ . .', '. . x . x . . .', '. . <sled / \\ . ~ . x . . x . > . .', '. x . . ~ . x .', '. . x; .+4G x . . .', '. / x . ^ . \\ .', '. . x . x . x .',
  ], { tip: 'They jump! Tap when they come down.' }),
  L('snow', 'twins', 'Cherry Twins', 'polarbear', { want: { h: 16 } }, [
    '. . x . . x . .', '. / x . \\ . x .', '. . ~x ~x . . . .', '. . ^ . x . ^ .', '. . <sled . x . / \\ . ^ . x . ~ . > . .', '. . x ^ . . x .', '. . .=1 .=2 .=3 .=3G .=2 .', '. x . x . x . .', '. . ~x ~ ~x . . .',
  ], { tip: 'Cherries come in twos: two, four, six!' }),
  L('snow', 'frosty', 'Frosty Stripes', 'husky', { row: 'susuus' }, [
    '. . x . x . . .', '. . .=1 .=1 .=2 .=2 y=2x .', '. / x ^ . \\ x .', '. . ~x ~ ~x . . .', '. . <sled . ^ . x . ~ . ^ .+2G . x . > . .', '. x y ^ x . . .', '. . .=2 .=2 x=2y . . .', '. x . x ^ x . .', '. / ^ . x . ^ \\',
  ], { pace: 0.96 }),
  /* the Night Market: from roof to roof */
  L('market', 'roofs', 'Rooftop Lemonade', 'cat', { want: { l: 9 } }, [
    '. . x . . T . .', '. . T .=3 .=3x .=3 . .', '. . .=1 .=1x .=1 . x .', '. . x .=2~ .=2~x .=2~ . .', '. . T ~ ~x ~ ~T ~ . .', '. . T .=3 .=3 .=3+6G .=3 .', '. x ^ . x x . .', '. . x ~ ~=2~x ~ . x', '. . T . . x . x',
  ], { pace: 0.95, tip: 'Up on the roofs with the trampolines!' }),
  L('market', 'ten', 'Make Ten', 'owl', { sum: 10, times: 2, max: 6, fruit: 'lekg' }, [
    '. . x . y . . .', '. . .=2 .=2 y=2x . . .', '. x . ^ . x . .', '. . T .=3 .=3x .=3 y .', '. x y . . x . .', '. . .=2 .=2 x=2y . . .', '. . x ^ y . . .', '. . T .=3 .=3^ .=3G .=3 .', '. x . y ^ x . .', '. . ~x ~ ~x . . .',
  ], { pace: 0.94, tip: 'Hop on the numbers that make ten!' }),
  L('market', 'lantern', 'Lantern Layers', 'tiger', { row: 'lehleh' }, [
    '. . x . x . . .', '. . .=2 .=2 y=2x . . .', '. x ^ x . . . .', '. . T ~ ~x ~ ~T ~ . .', '. . .=2~ .=2~ x=2~y . . .', '. y ^ x . ^ . .', '. . T; ^+4* ~ ~=3 ~=3G ~ . .', '. x y ^ x . . .', '. . ~x ~ ~y ~x . .', '. . .=2 .=2 y=2x ^ . .',
  ], { pace: 0.92 }),
  /* the Cloud Garden: nothing under your feet */
  L('clouds', 'sky', 'Sky Juice', 'flamingo', { want: { e: 7, u: 6 } }, [
    '. . x . x . . .', '. . <fly ~+2* ~+3x ~+3* ~+2x ~+2* ~+3x ~+4* ~+4x ~+3* ~+2x > . . .', '. . ~x ~x ~x . . .', '. . x ~ ~=1 ~ ~x . .', '. . <fly ~+3x ~+4x ~+3* ~+2x ~+2* ~+1x ~+2* ~+3x ~+4x ~+5G ~+3* > . . .', '. x ^ x . . x .', '. . ~x ~ ~x ~x . .',
  ], { pace: 0.94, tip: 'Tap, tap, tap to fly up!' }),
  L('clouds', 'hopper', 'Cloud Hopper', 'snowowl', { want: { r: 8, k: 7 } }, [
    '. . ~x ~x ~x ~x . .', '. . ~x ~ ~x ~x . .', '. . ~T ~ ~x ~x ~ ~x . .', '. . ~=1 ~ ~=1 ~x ~x . .', '. . ~x ~x; ~+4G ~x ~x . .', '. . ~x ~^ ~x ~x . .', '. . ~x ~x ~ ~x ~x ~ ~x . .', '. . ~m ~ ~x ~^ ~x . .', '. . ~x ~ ~T ~ ~x . .',
  ], { pace: 0.92 }),
  L('clouds', 'rainbow', 'Rainbow Juice', 'unicorn', { row: 'tolkus' }, [
    '. . x . x . . .', '. . .=2 .=2 y=2x . . .', '. . ~x ~ ~x ~ . .', '. . <fly ~+2* ~+4x ~+2y ~+2* ~+2x ~+4y ~+4* ~+4x > . . .', '. x ^ y ^ x . .', '. . ~T ~ ~x ~^ ~x . .', '. . .=2 .=2 x=2y ^ . .', '. . ~x ~x ~ ~=3 ~=3G ~ . .', '. . ~x ~^ ~x ~ ~x . .', '. . ~x ~ ~x ~ ~x . .',
  ], { pace: 0.9 }),
  /* the Crystal Mine: everything at once */
  L('mine', 'miner', 'Miner\u2019s Mix', 'robot', { want: { a: 6, k: 6 } }, [
    '. . x . ^ . x .', '. . <cart . ~ . x . ^ . ~ . x x . > . . .', '. . x ^ x . . .', '. ^ . ^ . x x .', '. . ~x ~ ~x ~x . .', '. . <cart . ^ . ~ .+2* ^ . ~+2G . x . ~ . x > . . .', '. x x ^ x x . .', '. x ^ . ~ . x .', '. . ~x ~^ ~x ~ ~x . .',
  ], { pace: 0.9, tip: 'Tap to make the cart jump!' }),
  L('mine', 'twenty', 'Make Twenty', 'wolf', { sum: 20, times: 2, max: 9, fruit: 'aukv' }, [
    '. . x . y . x .', '. . .=2 .=2 y=2x ^ . .', '. x ^ y . . x .', '. . ~x ~ ~y ~x . .', '. . <cart . x . ~ . y . ^ . x . > . .', '. x y ^ x . . .', '. . .=2 .=2^ x=2y . ^ .', '. . ~x ~^ ~x ~ ~y . .', '. . x; ^+4* ~ ~=3 ~=3G ~ . .', '. x ^ x ^ y . .', '. . x . y ^ x .',
  ], { pace: 0.88 }),
  L('mine', 'crown', 'The Crystal Crown', 'lion', { row: 'akuvakuv' }, [
    '. x ^ x . ^ . .', '. . ~x ~ ~x ~^ ~x . .', '. . .=2 .=2^ y=2x ^ . .', '. ^ x ^ y ^ x .', '. . <cart . ^ . ~ . x . ~ . ^ . ~ . x > . . .', '. . ~x ~^ ~y ~ ~x ~ ~x . .', '. x y ^ x y ^ x .', '. . ~T ~ ~x ~^ ~=3 ~=3^ ~=3G ~ . .', '. ^ x ^ ~x ~ ~x ~^ ~x . ^ .', '. . .=2~ .=2~^ x=2~y . ^ .', '. x ^ x ^ x ^ x .', '. . ~x ~ ~x ~ ~x ~ ~x . .',
  ], { pace: 0.85 }),
].map((q, n) => ({ ...q, n, i: n % 3 }));
export const levelById = Object.fromEntries(LEVELS.map((q) => [q.id, q]));
