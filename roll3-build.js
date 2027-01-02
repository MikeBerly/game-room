/*
 * roll3-build.js — turns a level (roll3-levels.js) into a track the rules (roll3-sim.js) can play and the pictures
 * (roll3-draw.js) can show.
 *
 * A level is { id, name, em, world, make(b) }: make lays the road and puts things on it with the Builder below.
 * Places are given from where the road ends right now: put('hammer', 6, 0) stands 6 further on, in the middle.
 */
import { Road, Solid, sweep, seeded, lerp, R, PIPE_R } from './roll3-road.js';
import { KINDS } from './roll3-things.js';
import { TRICKS, mazeSize, mazeAt } from './roll3-tricks.js';
import { FIRE } from './roll3-fire.js';
import { G } from './roll3-sim.js';

export class Builder {
  constructor(def, theme) {
    this.def = def;
    this.theme = theme;
    this.road = new Road({ w: 5, look: theme.look });
    this.road.n = 0;
    this.roads = [this.road];
    this.todo = [];
    this.coinsAt = [];
    this.gemsAt = [];
    this.checks = [{ s: 2.5 }];
    this.props = [];
    this.flags = {};
    this.afterwards = [];
    this.r = seeded(def.seed || [...def.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1e6, 7));
  }
  get s() { return this.road.s; }
  go(len, o) { this.road.go(len, o); return this; }
  gap(len, dz, o) { this.road.gap(len, dz, o); return this; }
  disc(r, o) { this.road.disc(r, o); return this; }
  /** Changes how the road looks and feels from here on: { rail, surf, kind, color, ... } */
  look(o) { this.road.look = { ...this.road.look, ...o }; return this; }
  /** Puts a thing `ahead` of the end of the road, x to the side. */
  put(kind, ahead = 0, x = 0, o = {}) { this.todo.push({ kind, road: this.road, s: this.s + ahead, x, o }); return this; }
  /** Coins: n of them from `ahead`, every `gap`; x can move over (x to x2), or wave; h is how high. arc: a jump's curve. */
  coins(ahead, n = 5, o = {}) {
    const { x = 0, x2 = x, gap = 1.6, h = 0.75, arc = 0, wave = 0, ring = 0 } = o;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0, a = (i / n) * Math.PI * 2;
      if (ring) this.coinsAt.push({ road: this.road, s: this.s + ahead + Math.cos(a) * ring, x: x + Math.sin(a) * ring, h });
      else this.coinsAt.push({ road: this.road, s: this.s + ahead + i * gap, x: lerp(x, x2, u) + Math.sin(u * Math.PI * 2) * wave, h: h + arc * 4 * u * (1 - u) });
    }
    return this;
  }
  gem(ahead, x = 0, h = 0.9) { this.gemsAt.push({ road: this.road, s: this.s + ahead, x, h }); return this; }
  check(ahead = 0) { this.checks.push({ s: this.s + ahead }); return this; }
  /** Scenery: a kind from roll3-draw.js, beside or under the road. */
  prop(kind, ahead, x, h = 0, o = {}) { this.props.push({ kind, road: this.road, s: this.s + ahead, x, h, ...o }); return this; }
  finish(ahead = 0) { this.finishAt = this.s + ahead; return this; }
  /** Does something once the whole main road is there. */
  later(fn) { this.afterwards.push(fn); return this; }
  /** Lays a level: everything in def.make. */
  lay(def) { def.make(this); for (const fn of this.afterwards.splice(0)) fn(); return this; }
  /** A second road that starts `ahead` and x to the side, turned `dir` degrees; lay(b) builds it. */
  branch(ahead, x, dir, h, lay, w = 3) {
    const main = this.road, f = main.at(this.s + ahead - 0.001, x, h);
    const side = new Road({ at: [f.x, f.y, f.z], w, look: { ...this.theme.look, rail: '' } });
    side.a = Math.atan2(f.tx, f.ty) + (dir * Math.PI) / 180;
    side.n = this.roads.length;
    this.roads.push(side);
    this.road = side;
    lay(this);
    this.road = main;
    return this;
  }
}

// Things to ride on that are put in a gap are level with the road the gap starts from (not halfway up to the other side).
const LEVEL = new Set(['mover', 'tilt', 'turn', 'log', 'swing', 'bridge', 'dominoes', 'fan', 'spring', 'cannon', 'memory', 'blink', 'rafts']);

export function buildLevel(def, theme) {
  const b = new Builder(def, theme).lay(def);
  let slots = 0;
  const kit = { pal: theme.pal, g: theme.g || 1, water: theme.water, deep: theme.land?.deep, slot: () => slots++, flag: (id) => (b.flags[id] ??= slots++) };
  for (const road of b.roads) { // the lowest the road gets nearby: a ball below that has fallen off
    const P = road.P, n = P.length;
    road.low = new Float64Array(n);
    for (let i = 0; i < n; i++) { let z = P[i].z; for (let j = i; j < n && P[j].s < P[i].s + 22; j++) z = Math.min(z, P[j].z); for (let j = i; j >= 0 && P[j].s > P[i].s - 12; j--) z = Math.min(z, P[j].z); road.low[i] = z; }
  }
  // (in a half pipe the floor curves up at the sides)
  const up = (c) => { const g = c.road.at(c.s).seg, r = g.r || PIPE_R; return g.kind === 'pipe' ? r - Math.sqrt(Math.max(0, r * r - c.x * c.x)) : 0; };
  const track = {
    def, theme, g: theme.g || 1, roads: b.roads, main: b.roads[0], solid: new Solid(), bridge: null, checks: b.checks, finish: b.finishAt ?? b.roads[0].s - 4, length: b.roads[0].s,
    things: b.todo.map(({ kind, road, s, x, o }) => {
      let f = road.at(s, x, o.h || 0);
      if ((LEVEL.has(kind) || o.level) && f.seg.kind === 'gap') { const g = f.seg; f = { ...road.at(g.s1, x, o.h || 0), s, seg: g }; const p = road.P[g.i0], d = s - g.s0, a = Math.atan2(f.tx, f.ty); f.x = p.x + Math.sin(a) * d + f.rx * x; f.y = p.y + Math.cos(a) * d + f.ry * x; f.z = p.z + (o.h || 0); }
      f.road = road;
      if (o.dir) { const c = Math.cos((o.dir * Math.PI) / 180), q = Math.sin((o.dir * Math.PI) / 180), { rx, ry, rz, tx, ty, tz } = f; Object.assign(f, { rx: rx * c - tx * q, ry: ry * c - ty * q, rz: rz * c - tz * q, tx: tx * c + rx * q, ty: ty * c + ry * q, tz: tz * c + rz * q }); }
      f.hw = o.hw ?? road.at(s + 0.01).hw;
      const t = (def.kinds?.[kind] || KINDS[kind] || TRICKS[kind] || FIRE[kind])(o, f, kit), m = t.mid || [0, 0, 0];
      for (const w of t.bodies || []) {
        // how far the ball's middle can be from the body's and still touch it
        w.reach2 = (Math.max(0.1, ...w.shapes.map((h) => Math.hypot(h.x || 0, h.y || 0, h.z || 0) + (h.k === 'box' ? Math.hypot(h.hx, h.hy, h.hz) : h.k === 'ring' ? h.r + h.t : Math.hypot(h.r, h.k === 'ball' ? 0 : h.l + (h.k === 'cap' ? h.r : 0))))) + R + 0.05) ** 2;
      }
      return Object.assign(t, { kind, o, f, s, x, road: road.n, cx: f.x + f.rx * m[0] + f.tx * m[1] + f.nx * m[2], cy: f.y + f.ry * m[0] + f.ty * m[1] + f.ny * m[2], cz: f.z + f.rz * m[0] + f.tz * m[1] + f.nz * m[2] });
    }),
    coins: b.coinsAt.map((c) => { const f = c.road.at(c.s, c.x, c.h + up(c)); return { x: f.x, y: f.y, z: f.z, s: c.s, road: c.road.n }; }),
    gems: b.gemsAt.map((c) => { const f = c.road.at(c.s, c.x, c.h + up(c)); return { x: f.x, y: f.y, z: f.z, s: c.s, road: c.road.n }; }),
    props: b.props,
  };
  track.slots = Math.max(1, slots);
  // coins (and a gem) along the way a spring or a cannon sends you
  for (const t of track.things) if (t.flight) {
    const n = t.o.coins || 0;
    for (let i = 0; i < n; i++) track.coins.push({ ...t.flight(0.22 + (0.66 * i) / Math.max(1, n - 1)), s: t.s, road: t.road });
    if (t.o.gem) track.gems.push({ ...t.flight(typeof t.o.gem === 'number' && t.o.gem < 1 ? t.o.gem : 0.5), s: t.s, road: t.road, air: true, by: t.slots[0] });
  }
  for (const c of track.checks) c.f = track.main.at(c.s);
  for (const road of b.roads) sweep(road, track.solid, null);
  def.solid?.(track, b);
  track.solid.close();
  // the helper's rainbow bridges, over every gap
  const br = new Solid();
  for (const road of b.roads) for (const seg of road.segs) {
    if (seg.kind !== 'gap') continue;
    seg.bridged = true;
    for (let i = seg.i0; i < seg.i1; i++) { const p = road.P[i], q = road.P[i + 1], at = (o, x) => [o.x + o.rx * x, o.y + o.ry * x, o.z + o.rz * x]; br.quad(at(p, -p.hw), at(p, p.hw), at(q, q.hw), at(q, -q.hw), seg); }
  }
  track.bridge = br.kind.length ? br.close() : null;
  def.ready?.(track, b);
  return track;
}

/* ---------- bits of road used again and again ---------- */
/** A boost pad, a ramp, and a jump over `gap`, with coins where the ball flies (and a gem, `gem` along and a bit higher). */
export const jump = (b, gap = 6, { dz = -0.4, up = 22, run = 5, n = 6, w, boost = true, gem = 0, gx = 0 } = {}) => {
  if (boost) b.put('boost', 1.7, 0, { hx: Math.max(1.5, b.road.w / 2 - 0.35) }); // (as wide as the road: nobody misses it)
  b.go(run).go(4.5, { pitch: up });
  const g = 18 * (b.theme.g || 1), t = Math.tan((up * Math.PI) / 180), v = Math.cos((up * Math.PI) / 180) * 13.9, h = (y) => 0.6 + y * t - (g * y * y) / (2 * v * v) - (dz * y) / gap;
  for (let i = 0; i < n; i++) { const y = 0.6 + (i * (gap - 0.6)) / Math.max(1, n - 1); b.coins(y, 1, { h: h(y) }); }
  if (gem) b.gem(gem, gx, h(gem) + 0.8);
  return b.gap(gap, dz, w ? { w } : {});
};
/** A platform that carries the ball `to` further on. */
export const ferry = (b, to = 8, o = {}) => b.put('mover', 1.7, 0, { to: [0, to, 0], ...o }).gap(to + 3.5);
export const lift = (b, up, o = {}) => b.put('mover', 1.7, 0, { to: [0, 2.6, up], ride: true, rail: 'lr', ...o }).gap(6, up);
/** The end: a run-up, the finish line, and a pile to smash. */
export const end = (b, list, { w = 6.5, at = 7.5, more = 11 } = {}) => b.put('boost', 6, 0, { hx: 2 }).coins(1, 5, { gap: 1 }).go(16, { w }).finish(-1.5).put('bricks', at, 0, { list, final: true }).go(at + more, { rail: '' });
/**
 * A second way: leaves to one side (-1 left, 1 right) and comes back; lay(b) puts things on its middle part. It joins the
 * main road again as high as that is by then, and a kerb on the far side stops a ball that rolls straight across. (There
 * must be flat road to come back to: about its own length further on.)
 */
export const detour = (b, ahead, side, lay, { out = 8, dir = 38, w = 2.4, mid = 10, from = 1.6, ...o } = {}) => b.branch(ahead, side * from, side * dir, -0.02, (q) => {
  q.go(out, { turn: -side * dir, bank: 0 });
  if (lay) lay(q); else q.go(mid, o);
  const road = q.road, main = b.roads[0], s0 = main.s, turn = -side * dir * 0.5, bank = 0, forks = (b.forks ||= []);
  forks.push({ s: s0 + ahead, side });
  // (up or down first, so that it's level where the two roads meet)
  const home = (r, dz) => r.go(out * 0.6, { turn, bank, dz }).go(out * 0.4, { turn, bank }).go(2.2);
  q.later(() => {
    const way = home(Object.assign(new Road({ at: road.pos, w }), { a: road.a, s: road.s }), 0), d = (p) => Math.hypot(p.x - way.x, p.y - way.y);
    const long = way.s, p = main.P.filter((c) => c.s > s0 + long * 0.7 && c.s < s0 + long * 1.2).reduce((a, c) => (d(c) < d(a) ? c : a));
    home(road, p.z - 0.02 - road.z);
    // a kerb on the far side, so nobody rolls straight over (unless another side road comes in there)
    if (!forks.some((f) => f.side !== side && Math.abs(f.s - s0 - ahead) < 20)) q.todo.push({ kind: 'wall', road: main, s: p.s + 1, x: -side * (p.hw - 0.14), o: { hx: 0.14, hy: 3.6, hz: 0.32, c: b.theme.pal.trim } });
  });
}, w);
/** Tiles to remember: way is which column each row is left by (see memory in roll3-tricks.js). */
export const recall = (b, way, o = {}) => b.put('memory', 0, 0, { way, ...o }).gap(way.length * (o.size || 1.9));
/** Clouds that come and go. */
export const clouds = (b, n = 4, o = {}) => b.put('blink', 0, 0, { n, ...o }).gap(n * ((o.hy || 1.5) * 2 + (o.gap ?? 0.5)) - (o.gap ?? 0.5) + 0.3, o.dz || 0);
/**
 * A gate, and the paints for it before it: rows of puddles from left to right, such as ['red', 'blue', 'yellow'].
 * (A checkpoint washes the paint off: never put one between the puddles and their gate.)
 */
export const colours = (b, want, rows, o = {}) => {
  rows.forEach((row, i) => row.forEach((c, j) => c && b.put('paint', 4 + i * 4.2, (j - (row.length - 1) / 2) * (row.length > 2 ? 1.62 : 2.1), { c, r: row.length > 2 ? 0.78 : 0.95 })));
  return b.go(4 + rows.length * 4.2, { rail: 'lr' }).put('gate', 3.5, 0, { want, ask: rows.length > 1 ? 27 : 20, redo: 9 + rows.length * 4.2, ...o }).go(8, { rail: 'lr' });
};
/**
 * A maze of hedges, as text: '#' is a hedge, the top row is the far side; every other column and row is a thin one.
 * k: a key (the way out is locked until it's found), g: a gem, o: a coin.
 */
export const maze = (b, rows, o = {}) => {
  const [w, len] = mazeSize(rows), H = rows.length, key = rows.some((l) => l.includes('k')) ? o.id || `maze${b.todo.length}` : null, x = (c) => mazeAt(c) - w / 2;
  b.go(o.before || 7, { w, rail: 'lr' }).put('maze', 0, 0, { rows, key });
  rows.forEach((l, i) => [...l].forEach((q, c) => { const y = mazeAt(H - 1 - i); if (q === 'k') b.put('key', y, x(c), { id: key }); else if (q === 'g') b.gem(y, x(c)); else if (q === 'o') b.coins(y, 1, { x: x(c) }); }));
  if (key) b.put('door', len - 0.3, x([...rows[0]].findIndex((q) => q !== '#')), { on: key, key: 1, hx: 1.15 });
  return b.go(len, { w }).go(o.after || 8, { w: 5, rail: 'lr' });
};
/**
 * Wings, and a flight. parts: the way through the air, [[length, { turn, dz }], ...]; list: what hangs along it,
 * [[how far in, to the side, higher, 'ring' | 'pop' | 'gem'], ...]. It lands on `land` of road.
 */
export const fly = (b, parts, list = [], { land = 12, ...o } = {}) => {
  const s0 = b.s;
  b.go(1).todo.push({ kind: 'wings', road: b.road, s: b.s - 0.4, x: 0, o });
  for (const [len, q] of parts) b.go(len, { rail: '', ...q, kind: 'air', w: 9 });
  for (const [at, x = 0, h = 0, what = 'ring'] of list) { const a = s0 + 1 + at - b.s; if (what === 'gem') b.gem(a, x, h + 1); else b.put(what === 'pop' ? 'pop' : 'hoop', a, x, { h: h + 1, r: 1.6 }); }
  return b.go(land, { w: 5 });
};
/**
 * Rows of fire, as text, the nearest first: a letter for each place from left to right. All the same letters burn
 * together: a and b take turns, c and d come between them, and . is no fire.
 */
export const flames = (b, rows, { P = 3, gap = 3.6, before = 6, after = 3, wide = 1.65, w = 5, ...o } = {}) => {
  rows.forEach((row, i) => [...row].forEach((c, j) => c !== '.' && b.put('vent', before + i * gap, (j - (row.length - 1) / 2) * wide, { P, ph: { a: 0, b: 0.5, c: 0.25, d: 0.75 }[c], quiet: row.slice(0, j).includes(c) })));
  return b.go(before + (rows.length - 1) * gap + after, { w, ...o });
};
/** Rafts that drift over the lava. */
export const rafts = (b, n = 3, o = {}) => b.put('rafts', 0, 0, { n, ...o }).gap(n * ((o.hy || 1.5) * 2 + (o.gap ?? 0.22)) + 0.1, o.dz || 0);
/** A ledge beside the road with a gem on it. */
export const nook = (b, ahead, x, side, len = 4.5) => b.branch(ahead, x, side * 75, -0.02, (q) => q.go(len, { w: 2.2 }).gem(-1, 0), 2.2);
export { G };
