/*
 * hop3-throw.js — one throws the fruit, the other hops on them. The road is nearly empty: a hole or something spiky now and
 * then, a trampoline with the golden apple. Everything for the glass comes from the one who throws.
 *
 *   const road = new ThrowRoad(level, { way, order, seed })
 *   road.toss(b, fruit, n)     puts one on the next free beat for whoever is at beat b now. Returns it, or null if there is no room
 *   basketFor(level, order, ahead)    what the one who throws can choose from: [{ f, n }]
 */
import { LETTER, fruitById } from './hop3-fruit.js';
import { Road } from './hop3-road.js';
import { floorAt, zOf } from './hop3-sim.js';
import { rng } from './puzzles.js';

const PLAIN = ['. . . . . . . .', '. . . . * . . .'], GOLD = '. . . T .+4G . . . . .';
const BY = {
  orchard: ['. . . ~ . . . .', '. . . T . . . .'], beach: ['. . . ~ . . . .', '. . . ~ . . . ~ . .'], jungle: ['. . . ^ . . . .', '. . . ~ . . . .'], dino: ['. . . T . . . .', '. . . ^ . . . .'],
  snow: ['. / . . . . \\ .', '. . . ^ . . . .', '. \\ . . . / . .'], market: ['. . . T . . . .', '. . . ^ . . . ~ . .'], clouds: ['. . . ~ . . . ~ . .', '. . . ^ . . . ~ . .'], mine: ['. . . ^ . . . ^ . .', '. . . ~ . . . ^ . .'],
};
const FAR = 10; // so many beats ahead, at most

export class ThrowRoad extends Road {
  /** order: whose glass decides when they are home. Without it (another iPad decides) finishAt() has to be called. */
  constructor(level, { way = 'easy', order = null, seed = 0 } = {}) {
    super(way, Math.max(0.94, level.pace || 1));
    Object.assign(this, { level, order, i: 0, r: rng((seed || 0) + level.n * 57 + 11), calm: true });
    this.enter(level.place);
    this.add('. . . . . .');
    this.need(24);
  }
  need(b) {
    const now = b - 24;
    if (this.end == null && this.order?.done) return this.finishAt(now + 9);
    while (this.end == null && this.at < now + 15) {
      const l = BY[this.level.place], i = this.i++, one = (q) => q[Math.floor(this.r() * q.length)];
      this.add(i % 4 === 1 ? GOLD : i % 2 ? one(PLAIN) : one(l));
    }
    return undefined;
  }
  /** Can one lie there, so that whoever lands on it also comes down well? */
  free(b, f) {
    const n = fruitById[f]?.n || 1;
    for (let q = b - 1; q <= b + n; q++) { const g = floorAt(this, q); if (!g || g.z0 !== g.z1) return false; }
    if (this.tops.some((t) => t.a < b + n + 0.5 && t.b > b - 1)) return false;
    return !this.things.some((t) => (t.k === 'spike' || t.k === 'tramp' ? t.b > b - 1.5 && t.b < b + n + 0.5 : (t.k === 'fruit' || t.k === 'gold') && Math.abs(t.b - b) < 0.9));
  }
  /** at: exactly there, if it can be (another iPad says where). */
  toss(b, f, n = 0, at = null) {
    if (this.end != null) return null;
    const from = at != null && at > b + 1.9 ? at : Math.ceil(b + 2.7);
    for (let q = from; q < Math.min(b + FAR, this.at - 1.5); q++) {
      if (!this.free(q, f)) continue;
      const g = floorAt(this, q), t = this.thing('fruit', q, zOf(g, q), { f, ...(n ? { n } : {}), thrown: true });
      this.things.sort((x, y) => x.b - y.b);
      return t;
    }
    return null;
  }
  /** What was thrown and is still to come. */
  ahead(b, gone = null) { return this.things.filter((t) => t.thrown && t.b > b - 0.2 && !gone?.has(t.id)); }
}

/** ahead: what lies on the road already: { f, n }. r: a dice. */
export function basketFor(level, order, ahead = [], r = Math.random) {
  if (level.sum) {
    const S = level.sum, max = level.max || 5, kinds = [...(level.fruit || 'aek')].map((k) => LETTER[k]);
    let rest = order.done ? S : order.rest;
    for (const q of ahead) if (q.n && q.n <= rest) rest = rest - q.n || S;
    // one that fits, for sure: just right if it can be; and two others
    const right = rest <= max ? rest : 1 + Math.floor(r() * max), l = [right];
    for (let i = 0; l.length < Math.min(3, max) && i < 60; i++) { const n = 1 + Math.floor(r() * max); if (!l.includes(n)) l.push(n); }
    return l.sort((a, b) => a - b).map((n, i) => ({ f: kinds[i % kinds.length], n }));
  }
  const want = level.want ? Object.keys(level.want) : level.row ? [...new Set([...level.row])] : [...(level.fruit || 'aek')], others = [...(level.not || level.other || 'leo'), ...'abk'].filter((k) => !want.includes(k));
  const n = level.row ? 0 : level.not ? 1 : Math.max(1, 3 - want.length);
  return [...want, ...others.slice(0, n)].sort((a, b) => 'aobmcgektslhurkv'.indexOf(a) - 'aobmcgektslhurkv'.indexOf(b)).map((k) => ({ f: LETTER[k], n: 0 }));
}
