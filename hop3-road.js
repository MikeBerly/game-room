/*
 * hop3-road.js — the roads of Fruit Hop, written like music: one word for every beat.
 *
 *   .  the road, with nothing on it      a b c...  a fruit (LETTER in hop3-fruit.js; a3: with a 3 on it)
 *   ~  a hole, or the sea                ~a        a fruit that floats there
 *   /  \  the road goes up or down 1 m   ^         something spiky     T  a trampoline     H  a heart     *  coins
 *   .=2a   and above it a platform (1, 2 or 3 steps up) with an apple on it      =2~  one that goes up and down
 *   .+3G   and something in the air, 3 metres up (G: a golden apple)
 *   a,  a;   coins show the way of the next hop (, one beat   ; two beats)
 *   <dino a a >   what is between them is ridden (dino, cart, sled, board, fly, vine)
 *   x y z w   any fruit: which one is chosen when the road is laid      Q   two balloons with a number each (hop3-numbers.js)
 *
 * Road    lays them down for the run (hop3-sim.js) and for the picture (hop3-stage.js).
 * endless(...)   the road that never ends: place after place, harder and harder.
 */
import { LETTER, fruitById, FRUITS } from './hop3-fruit.js';
import { WAYS, HW, SEA } from './hop3-sim.js';
import { rng } from './puzzles.js';

export const STEP = 1.15; // how high one step of a platform is
export const EDGE = 0.2; // a hole is this much smaller, on both sides, than the beats it takes
const TOKEN = /^([~/\\]?)([a-z^TH*.Q]?)(\d*)([,;]?)(?:=(\d)(~?)([a-z^TGH*]?)(\d*)([,;]?))?(?:\+(\d(?:\.\d)?)([a-zG*H^]))?$/;
const HOW = { orange: 'roll', strawberry: 'hop', coconut: 'fall' };
const KIND = { '^': 'spike', T: 'tramp', H: 'heart', G: 'gold', '*': 'coin' };

const FLOAT = { '^': SEA - 0.2, T: SEA + 0.1, '*': SEA + 0.1 }, EARLY = { board: 1, vine: 1.5 }; // (off a surfboard or a vine before the land comes)

/** The eight places, in the order they come. */
export const PLACES = [
  { id: 'orchard', name: 'Orchard', em: '🍎' },
  { id: 'beach', name: 'Beach', em: '🏖️' },
  { id: 'jungle', name: 'Jungle', em: '🌴' },
  { id: 'dino', name: 'Dinosaur Valley', em: '🦕' },
  { id: 'snow', name: 'Snowy Hills', em: '❄️' },
  { id: 'market', name: 'Night Market', em: '🏮' },
  { id: 'clouds', name: 'Cloud Garden', em: '☁️' },
  { id: 'mine', name: 'Crystal Mine', em: '💎' },
];
/** Only for the missions with numbers: the long run doesn't come by. */
export const NUMBER_LAND = { id: 'numbers', name: 'Number Road', em: '🔢' };
export const placeById = Object.fromEntries([...PLACES, NUMBER_LAND].map((p) => [p.id, p]));

export class Road {
  constructor(way = 'easy', pace = 1) {
    const W = WAYS[way] || WAYS.easy;
    Object.assign(this, { way: W.id, pace, floor: [], tops: [], things: [], rides: [], places: [], signs: [], end: null, at: 0, z: 0, id: 0, T0: W.T * pace, D0: W.D, calm: false });
    this.ground(-10, -0.5, 0, 0);
  }
  T() { return this.T0; }
  D() { return this.D0; }
  X(b) { return b * this.D0; }
  /** The ground goes on from a to b. */
  ground(a, b, z0, z1 = z0) {
    const f = this.floor[this.floor.length - 1];
    if (f && f.z0 === f.z1 && z0 === z1 && f.z1 === z0 && Math.abs(f.b - a) < 1e-6) f.b = b; else this.floor.push({ a, b, z0, z1 });
  }
  thing(k, b, z, more = {}) { const t = { id: ++this.id, k, b, z, ...more }; this.things.push(t); return t; }
  fruit(f, b, z, on, n) {
    const spiky = fruitById[f].spiky;
    return this.thing('fruit', b, z, { f, ...(n ? { n } : {}), ...(on === 'sea' ? { how: 'bob' } : on === 'road' && !n && !this.calm && !spiky && HOW[f] ? { how: HOW[f] } : {}) });
  }
  /** Coins along the hop that starts here: n beats long. */
  arc(b, z, n, up) { for (let i = 1; i < n * 3 + 1; i++) { const t = i / (n * 3 + 1); this.thing('coin', b + t * n, z + 4 * up * t * (1 - t) + 0.25); } }
  one(k, b, z, n, on, pick) {
    if (!k || k === '.') return null;
    if (k === '*') { for (let i = -1; i < 2; i++) this.thing('coin', b + i * 0.27, z + 0.3); return null; }
    if (KIND[k]) return this.thing(KIND[k], b, z + (k === 'H' || k === 'G' ? 0.35 : 0));
    const q = pick[k] || LETTER[k], [f, num] = Array.isArray(q) ? q : [q, +n || 0]; // (in sums, the one who picks says which number is on it)
    if (!f) throw new Error(`What is a "${k}"?`);
    return this.fruit(f, b, z, on, num);
  }
  /** Lays a piece of road. pick: which fruit x, y, z and w are. */
  add(text, pick = {}) {
    let ride = null;
    for (const word of text.trim().split(/\s+/)) {
      const b = this.at;
      if (word[0] === '<') { ride = { k: word.slice(1), a: b - 0.45, b, z: this.z + 2.7 }; this.rides.push(ride); continue; }
      if (word === '>') { ride.b = b - (EARLY[ride.k] || 0.5); ride = null; continue; }
      const m = TOKEN.exec(word);
      if (!m) throw new Error(`What does "${word}" mean, in "${text}"?`);
      const [, g, k, n, arc, step, moves, k2, n2, arc2, high, k3] = m, z0 = this.z;
      if (g === '/' || g === '\\') this.z += g === '/' ? 1 : -1;
      if (g !== '~') this.ground(b - 0.5, b + 0.5, z0, this.z);
      const z = (z0 + this.z) / 2, th = this.one(k, b, g === '~' ? FLOAT[k] ?? SEA - 0.2 : z, n, g === '~' ? 'sea' : 'road', pick);
      const from = th ? th.z + (fruitById[th.f]?.h || 0) : z;
      if (arc) this.arc(b, from, arc === ',' ? 1 : 2, arc === ',' ? 1.7 : 3.1);
      if (step) {
        const h = this.z + step * STEP, t = this.tops[this.tops.length - 1];
        if (t && !moves && !t.amp && t.z === h && Math.abs(t.b - (b - 0.5)) < 1e-6) t.b = b + 0.5;
        else this.tops.push({ a: b - 0.5, b: b + 0.5, z: h, ...(moves ? { amp: 0.6, per: 4, b0: b } : {}) }); // (moving ones are half way up when you get there)
        this.one(k2, b, h, n2, 'top', pick);
        if (arc2) this.arc(b, h, arc2 === ',' ? 1 : 2, arc2 === ',' ? 1.7 : 3.1);
      }
      if (high) { if (k3 === '*') for (let i = -1; i < 2; i++) this.thing('coin', b + i * 0.27, this.z + +high); else if (KIND[k3]) this.thing(KIND[k3], b, this.z + +high); else Object.assign(this.one(k3, b, this.z + +high, '', 'air', pick), { how: 'air' }); }
      this.at++;
    }
    if (ride) throw new Error(`Nobody gets off in "${text}"`);
    this.trim();
    return this;
  }
  /** Holes are a bit narrower than their beats; coins and such in the right order. */
  trim() {
    const F = this.floor;
    for (let i = Math.max(1, F.length - 24); i < F.length; i++) if (F[i].a - F[i - 1].b > 0.5 && !F[i].cut) { F[i].cut = true; F[i].a -= EDGE; F[i - 1].b += EDGE; }
    this.things.sort((p, q) => p.b - q.b);
  }
  /** The road ends at b (or where it is already laid to, if that is nearer): what lies further on goes, and the straight bit home comes. */
  finishAt(b) {
    if (this.end != null) return;
    b = Math.ceil(b);
    while (this.at < b) this.add('.');
    if (this.at > b) {
      const x = b - 0.5, z = (f) => (f.z0 === f.z1 ? f.z0 : f.z0 + ((f.z1 - f.z0) * (Math.min(x, f.b) - f.a)) / (f.b - f.a));
      this.floor = this.floor.filter((f) => f.a < x - 0.01); this.tops = this.tops.filter((t) => t.a < x - 0.01); this.things = this.things.filter((t) => t.b < b - 0.3); this.rides = this.rides.filter((r) => r.b < x);
      const f = this.floor[this.floor.length - 1];
      this.z = z(f); if (f.b > x) { f.z1 = this.z; f.b = x; } for (const t of this.tops) t.b = Math.min(t.b, x);
      this.at = b; this.cutAt = x; // (so that the picture is built again from there: hop3-stage.js)
    }
    const a = this.at; this.add('. . . . . . . . . . . .'); this.end = a + 2.5;
  }
  /** A place starts here. */
  enter(id) { const last = this.places[this.places.length - 1], a = this.at - 0.5; if (last) last.b = a; this.places.push({ id, em: placeById[id]?.em, a: last ? a : -40, b: Infinity }); return this; }
  placeAt(b) { for (let i = this.places.length - 1; i >= 0; i--) if (this.places[i].a <= b) return this.places[i]; return this.places[0]; }
}
/** How far the feet may be from the middle of a fruit to land on it (in beats): for the tests. */
export const reach = (road, f) => (fruitById[f].r * 0.86 + HW) / road.D0;

/* ---------- the road that never ends ---------- */
/**
 * Pieces of eight beats (or more), that start and end on the road, easy ones first: [how hard, the piece, only in this place].
 * x and y are fruit from the basket. How hard they are was measured: how often a pretend child of almost six (going fast) or
 * almost four (on Easy) bumps into something there (tests/hop3-robot.mjs), 10 being always.
 */
export const PIECES = [
  [0.3, '. . . x . . . .'], [0.3, '. . x . . x . .'], [0.8, '. . x, x, . . . .'], [0.9, '. . x y x y . .'], [0.9, '. . x, . . . x, .'], [1, '. . x y x . . .'], [1.1, '. . .=1 .=1x .=1 . x .'],
  [1.2, '. . T; . . x . .'], [1.2, '. . ~x . . x . .'], [1.2, '. x . . . x y .'], [1.3, '. . ~x, ~y . . . .'], [1.3, '. . / / x x \\ \\ .', 'snow'], [1.3, '. x m . x m . x .'], [1.4, '. T . T . x . .'],
  [1.4, '. . . ~ . . . .'], [1.4, '. . o . . o . .'], [1.4, '. . x, .=2* .=2* .=2* . .'], [1.5, '. . ~x ~y ~x . . .'], [1.5, '. . . ^ . . . .'], [1.5, '. . c . . c . .'], [1.5, '. . m . m . x .'],
  [1.6, '. . ~x .=1 ~x . . .'], [1.6, '. * . x x . . .'], [1.6, '. . m . m ~ ~x . .'], [1.6, '. . m; . x . . .'], [1.6, '. . s x s . . .'], [1.6, '. . x . y . . .'], [1.6, '. / x . \\ . x .', 'snow'],
  [1.6, '. x y x . . x .'], [1.7, '. . s . . s . .'], [1.8, '. . T ~ ~T ~ . .'], [1.8, '. . ~x ~y ~x ~y . .'], [1.8, '. . .=1 .=1^ .=1 . x .'], [1.8, '. . .=1 .=1 ~=1 ~ . .'], [1.8, '. . ~ . . x . .'],
  [1.8, '. o o . . o o .'], [2, '. . o x . o . .'], [2, '. . x .=1 .=1x .=1 . .'], [2, '. . x .=2 .=2x .=2* . .'], [2, '. x . y . x . .'], [2.2, '. . ~x ~y ~m ~ ~x . .'], 
  [2.2, '. . ~m ~ ~m ~ ~m ~ . .'], [2.2, '. x o ^ . x . .'], [2.3, '. ^ . . x y . .'], [2.3, '. x . o . . x .'], [2.4, '. . .=1 .=2 .=3 .=3H .=3 .'],
  [2.4, '. . .=2~ .=2~x .=2~ . x .'], [2.4, '. . T .=3* .=3 ~=3^ ~=3 . . .'], [2.4, '. . m; ~ ~x . . .'], [2.4, '. o ^ . . o . .'], [2.4, '. x . ~ . x . .'], [2.4, '. x y . x y . .'],
  [2.6, '. . x ^ . . . .'], [2.6, '. x .=2 .=2H .=2 ^ . .'], [2.6, '. x / . ~ . \\ x .', 'snow'], [2.9, '. . T; ^ x ^ . .'], [2.9, '. . ^ . . x . .'],
  [3, '. . ~=1 ~x ~ ~=1 ~x . .'], [3.2, '. . x y ^ x . .'], [3.2, '. / x ^ \\ x . .', 'snow'], [3.3, '. c . x . c . .'], [3.4, '. . ~x ~y ~ ~x . .'], [3.5, '. x x . ^ x x . .'], [3.5, '. x y . . ^ . .'],
  [3.7, '. . x .=2 .=2^ .=2x . .'], [3.7, '. . ~=1 ~ ~=1 ~ ~=1 .'], [3.7, '. / ^ . \\ . x .', 'snow'], [3.7, '. x . ^ . x . .'], [3.7, '. x ^ y . . x .'], [3.8, '. ^ . x ^ . x . .'], [4, '. . x; ^ y . . .'],
  [4.1, '. ^ . ^ . ^ . .'], [4.3, '. m ^ . x . ^ x . .'], [4.3, '. s . ^ . s ^ .'], [4.6, '. . x y ^ . . .'], [4.8, '. x . y ^ . x .'], [5, '. . x .=2^ .=2 .=2^ . . .'], [5.1, '. x x ^ . x x ^ . .'],
  [5.3, '. x ^ y ^ x . .'], [5.4, '. ^ x . ^ x . .'], [5.6, '. x ^ . y ^ x .'], [5.7, '. x y ^ x ^ y .'], [6.3, '. . x; . ^ x; . ^ x .'], [6.3, '. ^ . x y ^ . x .'], [6.8, '. x ^ m ^ x ^ y . .'],
  [7, '. . m ~ ~x ~ ~y . .'], [7, '. . ~T ~ ~^ ~x ~y . .'], [7.2, '. . ~x ~y ~ ~y ~x ~ ~x . .'], [7.2, '. . ~x; ~ ~y . . .'], [7.3, '. . ~T ~ ~x ~ ~T ~ . .'], 
  [7.7, '. . ~x ~^ ~y ~^ ~x . .'], [8.1, '. . ~x ~ ~y ~x ~ ~y . .'], [8.3, '. . ~x ~ ~y ~ ~x . .'], [8.6, '. . ~x ~ ~m ~ ~^ ~x . .'], [8.7, '. x ^ y ~ ~x ~^ ~y . .'], [9.3, '. . ~x ~^ ~y ~ ~x ~y ~^ ~x . .'],
  [10, '. ^ x ^ ~y ~ ~x ~^ ~y . ^ .'],
].map(([d, t, on]) => ({ d, t, on }));
/** Ten in a row without touching the ground win a heart: once in every place, there is a chance for it. */
export const ROWS = [
  [0, '. . x y x y x y x y x y . . .'], [0, '. . x y x y m . x y x y x y . . .'], [2.5, '. . ~x ~y ~x ~y ~x ~y ~x ~y ~x ~y . . .'], [2.5, '. . x y T . x y x y T . x y x y . . .'],
  [4, '. . x y x y x; . x y x y x y . . .'], [5, '. . x y x; . x y x; . x y x y . . .'], [6, '. . ~x ~y ~x ~y ~x; ~ ~y ~x ~y ~x ~y . . .'], [7, '. . x y x y ^ x y x y ^ x y x . . .'], [8, '. . ~x ~y ~x; ~^ ~y ~x ~y; ~^ ~x ~y ~x ~y . . .'],
].map(([d, t]) => ({ d, t }));

/** What only one place has, once each time you come by. */
export const RIDES = {
  orchard: ['. . x, .=2* .=2x .=2* .=2H . .', '. . T; . .=3* .=3H .=3* . . .'],
  beach: ['. . <board ~ ~m ~ ~x ~ ~^ ~ ~m ~m ~ ~* ~ > . .', '. . <board ~* ~x ~ ~^ ~ ~y ~x ~ ~^ ~ ~m ~ > . .'],
  jungle: ['. . <vine ~ ~+2* ~ > . . x . <vine ~ ~+2* ~ > . .', '. . <vine ~ ~ ~ > ~x . . c . c . .'],
  dino: ['. . . <dino . m . m m . x y x . ^ . m m m . > . . .', '. . . <dino . m m . ~ . m . ^ m . ~ . m m > . . .'],
  snow: ['. . / <sled / \\ \\ . x y . ^ . / . ~ . \\ x . > . .', '. . <sled . ~ . x x . / / \\ \\ . ^ . m . > . .'],
  market: ['. . T; . .=3* .=3x .=3* ~ ~T; ~ . . .', '. . .=1 ~=2~ ~=2~x ~=2~ ~=1 . . .'],
  clouds: ['. . <fly ~+2* ~+3x ~+3* ~+2y ~+2* ~+3x ~+4* ~+3y ~+2x ~+2* > . . .', '. . <fly ~+3x ~+4x ~+3x ~+2* ~+1y ~+2* ~+3H ~+2* ~+1x > . . .'],
  mine: ['. . <cart . ~ . m . ^ . ~ . x x . ^ . ~ . > . .', '. . <cart . ^ . ~ . m m . ~ . ^ . ~ . x . > . .'],
};
/** What the ground is like: how often there are holes, slopes and spikes in a place. */
const LIKES = {
  orchard: () => 1,
  beach: (p) => (/~/.test(p.t) ? 3 : 1),
  jungle: (p) => (/\^/.test(p.t) ? 2 : 1),
  dino: (p) => (/T|m/.test(p.t) ? 2.5 : 1),
  snow: (p) => (/s|o/.test(p.t) ? 3 : 1),
  market: (p) => (/=|T/.test(p.t) ? 3 : 1),
  clouds: (p) => (/~|=/.test(p.t) ? 3 : 0.7),
  mine: (p) => (/\^|~/.test(p.t) ? 1.8 : 1),
};
export const PLACE_LONG = 250; // metres
/** How hard it is after so many metres. It climbs quickly at first; from where most children run out of hearts on it climbs slowly, so
 *  that whoever gets better also gets further. */
const HARD = { help: (m) => Math.min(2.4, 0.4 + m / 500), easy: (m) => (m < 700 ? 0.4 + m / 165 + Math.max(0, m - 350) / 200 : Math.min(9.4, 6.4 + (m - 700) / 280)), fast: (m) => (m < 570 ? 0.8 + m / 92 : Math.min(10, 7 + (m - 570) / 480)) };
/** How much faster it goes after so many metres (1: as at the start). */
const FASTER = { help: () => 1, easy: (m) => 1 - 0.3 * (1 - Math.exp(-m / 1000)), fast: (m) => 1 - 0.34 * (1 - Math.exp(-m / 900)) };

/** seed: which road. basket: ids of the fruit that may be on it. */
export function endless({ seed = 1, way = 'easy', basket = [] } = {}) {
  const road = new Road(way), r = rng(seed >>> 0 || 1), D = road.D0;
  const one = (list) => list[Math.floor(r() * list.length)];
  const mine = FRUITS.filter((f) => basket.includes(f.id)), fruit = mine.filter((f) => f.n === 1 && !f.spiky && !HOW[f.id]).map((f) => f.id);
  if (fruit.length < 2) for (const f of ['apple', 'banana']) if (!fruit.includes(f)) fruit.push(f);
  const hard = HARD[road.way], faster = FASTER[road.way];
  // (the time a beat takes shrinks along the road: B adds it up so that everybody is at the same beat at the same moment)
  road.T = (b) => road.T0 * faster(Math.max(0, b) * D);
  road.X = (b) => b * D;
  const long = Math.round(PLACE_LONG / D);
  let n = 0, left = 0, ridden = true, rowed = true, last = '';
  const enter = () => { road.enter(n < PLACES.length ? PLACES[n].id : one(PLACES.filter((p) => p.id !== road.places[road.places.length - 1].id)).id); road.signs.push({ b: road.at, n }); n++; left = n > PLACES.length ? Math.round(long * 0.6) : long; ridden = rowed = false; };
  enter();
  road.add('. . . .');
  const lay = (t) => {
    const a = one(fruit), c = one(fruit.filter((f) => f !== a)), old = road.at;
    road.add(t, { x: a, y: c, z: one(fruit), w: one(fruit) });
    left -= road.at - old;
  };
  road.need = (b) => {
    while (road.at < b) {
      const m = road.at * D, d = hard(m), place = road.places[road.places.length - 1].id;
      if (left <= 0) { road.add('. . *'); enter(); road.add('. . .'); continue; }
      if (!ridden && left < long * 0.62) { ridden = true; lay(one(RIDES[place])); continue; }
      if (!rowed && left < (n === 1 ? 0.2 : 0.3) * long) { rowed = true; const l = ROWS.filter((p) => p.d <= d); lay(one(l.slice(-4)).t); continue; }
      const like = LIKES[place], can = PIECES.filter((p) => p.t !== last && (!p.on || p.on === place) && p.d <= d + 0.25 && p.d >= Math.min(d - 3.4, 5.4));
      const w = can.map((p) => like(p) * (0.35 + Math.max(0, 1 - Math.abs(p.d - d + 0.6) / 2.6)));
      let q = r() * w.reduce((s, v) => s + v, 0), i = 0;
      while (i < can.length - 1 && (q -= w[i]) > 0) i++;
      last = can[i].t;
      lay(last);
    }
    // (what is far behind isn't needed any more)
  };
  road.need(30);
  return road;
}
