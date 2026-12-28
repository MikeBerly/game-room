/*
 * roll3-build.js — turns a level (roll3-levels.js) into a track the rules (roll3-sim.js) can play and the pictures
 * (roll3-draw.js) can show.
 *
 * A level is { id, name, em, world, make(b) }: make lays the road and puts things on it with the Builder below.
 * Places are given from where the road ends right now: put('hammer', 6, 0) stands 6 further on, in the middle.
 */
import { Road, Solid, sweep, seeded, lerp, R, PIPE_R } from './roll3-road.js';
import { KINDS } from './roll3-things.js';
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
const LEVEL = new Set(['mover', 'tilt', 'turn', 'log', 'swing', 'bridge', 'dominoes', 'fan', 'spring', 'cannon']);

export function buildLevel(def, theme) {
  const b = new Builder(def, theme);
  def.make(b);
  let slots = 0;
  const kit = { pal: theme.pal, g: theme.g || 1, slot: () => slots++, flag: (id) => (b.flags[id] ??= slots++) };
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
      if (LEVEL.has(kind) && f.seg.kind === 'gap') { const g = f.seg; f = { ...road.at(g.s1, x, o.h || 0), s, seg: g }; const p = road.P[g.i0], d = s - g.s0, a = Math.atan2(f.tx, f.ty); f.x = p.x + Math.sin(a) * d + f.rx * x; f.y = p.y + Math.cos(a) * d + f.ry * x; f.z = p.z + (o.h || 0); }
      f.road = road;
      if (o.dir) { const c = Math.cos((o.dir * Math.PI) / 180), q = Math.sin((o.dir * Math.PI) / 180), { rx, ry, rz, tx, ty, tz } = f; Object.assign(f, { rx: rx * c - tx * q, ry: ry * c - ty * q, rz: rz * c - tz * q, tx: tx * c + rx * q, ty: ty * c + ry * q, tz: tz * c + rz * q }); }
      f.hw = o.hw ?? road.at(s + 0.01).hw;
      const t = KINDS[kind](o, f, kit), m = t.mid || [0, 0, 0];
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
  track.solid.close();
  // the helper's rainbow bridges, over every gap
  const br = new Solid();
  for (const road of b.roads) for (const seg of road.segs) {
    if (seg.kind !== 'gap') continue;
    seg.bridged = true;
    for (let i = seg.i0; i < seg.i1; i++) { const p = road.P[i], q = road.P[i + 1], at = (o, x) => [o.x + o.rx * x, o.y + o.ry * x, o.z + o.rz * x]; br.quad(at(p, -p.hw), at(p, p.hw), at(q, q.hw), at(q, -q.hw), seg); }
  }
  track.bridge = br.kind.length ? br.close() : null;
  return track;
}
export { G };
