/*
 * rescue3-build.js — lays out the missions of Rescue Team, and holds the rules that Roll Along doesn't have.
 *
 * A mission is made of pieces (class Lay): road, a bridge, a ferry, a friend on an island... The roads are Roll Along's
 * (roll3-road.js, roll3-build.js) and so is the way the ball rolls (roll3-sim.js); what the helper works is in
 * rescue3-machines.js. What is different here:
 *   - there are walls you can't see along every road, so the ball can't fall off
 *   - every machine moves all the time, not only the ones near the ball
 *   - forward (run.dir, for the steering and the camera) always points to what is next: into a side road where a friend is
 *     waiting, and back out again once the friend is found. So keeping a finger ahead of the ball gets you everywhere
 *
 *   const def = mission({ id, name, place, friends, lay(t) { t.bridge().island()... } })
 *   buildLevel(def, def.place)  → a track with track.team, a Team
 */
import { RAIL_W, R, clamp, smooth } from './roll3-road.js';
import { MACHINES } from './rescue3-machines.js';
import { ITEMS, FETCH } from './rescue3-looks.js';

export const COLORS = ['#ff8a1f', '#2f8fff', '#ff5fa2', '#8a5cff', '#12b5a0', '#f5b400'];
const HX = 1.65, HY = 1.75, EDGE = 0.06, DOCK = (HY + EDGE) * 2; // a platform, and how much of a gap it needs at both ends together

/* ---------- laying the road ---------- */
export class Lay {
  constructor(b, def) { this.b = b; this.def = def; this.machines = 0; this.found = 0; this.tint = def.tint || 0; b.sides = []; }
  get s() { return this.b.s; }
  road(len = 7, o = {}) { this.b.go(len, { rail: 'lr', bank: 0, ...o }); return this; }
  turn(deg, len = 4 + Math.abs(deg) * 0.17) { return this.road(len, { turn: deg }); }
  hill(dz, len = 6 + Math.abs(dz) * 2) { return this.road(len, { dz }); }
  /** What a machine needs to know: its button (id), its colour. */
  take(o, own) { return { id: 's' + this.machines++, color: own || COLORS[this.tint++ % COLORS.length], level: true, ...o }; }
  /** Road after a machine, with a checkpoint on it. */
  after(len = 5) { this.road(len); this.b.check(-len + 1.7); return this; }
  who() { const n = this.found++; return { n, who: this.def.friends[n] }; }

  bridge({ len = 5.4, lead = 5, ...o } = {}) { this.road(lead).b.put('bridge', 0, 0, this.take({ len, ...o })).gap(len, 0, { under: 'river' }); return this.after(); }
  /** Two bridges on one button: when one is there, the other isn't. */
  swap({ len = 4.6, mid = 5.4, lead = 5, ...o } = {}) {
    const q = this.take({ len, ...o });
    this.road(lead).b.put('bridge', 0, 0, q).gap(len, 0, { under: 'river' });
    this.road(mid).b.put('bridge', 0, 0, { ...q, flip: true }).gap(len, 0, { under: 'river' });
    return this.after();
  }
  /** Rides `len` further (across: to the side, up: higher). arc: over a hill in the air; bow: round to the side. */
  ride({ len = 7, across = 0, up = 0, lead = 5, under = 'river', ...o } = {}) { this.road(lead).b.put('ride', 0, 0, this.take({ to: [across, len, up], hx: HX, hy: HY, ...o })).gap(len + DOCK, up, { shift: across, under }); return this.after(5.5); }
  lift(up = 2.7, o = {}) { return this.ride({ look: 'lift', len: 0, up, under: 'dry', ...o }); }
  /** A lift with numbered floors. ledges: [[floor, side], ...] where friends are waiting (floors are counted from 0). */
  floors({ n = 3, high = 2.7, exit = n - 1, ledges = [], lead = 5, r = 2.9, ...o } = {}) {
    const b = this.road(lead).b, q = this.take({ n, high, exit, ledges: ledges.map(([floor, side]) => ({ floor, side })), hx: HX, hy: HY, ...o }), s = b.s;
    for (const [floor, side] of ledges) b.branch(HY + EDGE, side * (HX + 0.1), side * 90, floor * high, (e) => { b.sides.push({ n: e.road.n, s: s + HY, side, floor, id: q.id, f: this.found }); this.spot(e.go(1.3, { rail: 'lr' }), r); }, 3.4);
    b.put('floors', 0, 0, q).gap(DOCK, exit * high, { under: 'dry' });
    return this.after();
  }
  gate({ lead = 5, ...o } = {}) { this.road(lead).b.put('gate', 0, 0, this.take(o)); return this.after(); }
  clear(what, n = 3, { lead = 5, ...o } = {}) { this.road(lead).b.put('clear', 0, 0, this.take({ what, n, ...o }, ITEMS[what].color)); return this.road(Math.ceil(n / 3) * 1.7).after(); }
  lock(n, what = 'duck', { lead = 5, ...o } = {}) { this.road(lead).b.put('lock', 0, 0, this.take({ n, what, ...o })); return this.after(); }
  boing({ to = 11, up = 0, lead = 6, ...o } = {}) { this.road(lead).b.put('boing', -1.6, 0, this.take({ to, dz: up, ...o })).gap(to - 1.6 - 2.6, up, { under: 'river' }); return this.after(6); }

  /** The end of a side road: a round place with a fence, and a friend on it. */
  spot(e, r) { e.put('rim', r, 0, { r, doors: [180], look: this.def.place?.fence }).put('friend', r + 0.55, 0, this.who()).disc(r); }
  /** A friend at the side. how: 'bridge', 'ride' or 'lift' (up: how high), with what that needs. */
  island({ side = 1, how = 'bridge', len = 4.8, up = 0, r = 3, lead = 4.5, ...o } = {}) {
    const b = this.road(lead).b, q = this.take(o), hx = 1.4;
    b.branch(1.7, side * b.road.w * 0.5, side * 90, 0, (e) => {
      b.sides.push({ n: e.road.n, s: this.main + 1.7, side, id: q.id, f: this.found });
      e.go(1.7, { rail: 'lr' });
      if (how === 'bridge') e.put('bridge', 0, 0, { len, ...q }).gap(len, 0, { under: 'pond' });
      else e.put('ride', 0, 0, { ...(how === 'lift' ? { look: 'lift' } : {}), to: [0, how === 'lift' ? 0 : len, up], hx, hy: HY, ...q }).gap((how === 'lift' ? 0 : len) + DOCK, up, { under: how === 'lift' ? 'dry' : 'pond' });
      this.spot(e, r);
    }, 3.4);
    this.road(3.4, { rail: side > 0 ? 'l' : 'r' });
    return this.after(4.5);
  }
  get main() { return this.b.roads[0].s; }
  ledge({ up = 2.6, ...o } = {}) { return this.island({ how: 'lift', up, ...o }); }
  /** A friend high up or far off, brought to the road by a machine. */
  fetch(look, { side = 1, lead = 5, ...o } = {}) {
    const q = this.take({ look, side, ...o }, FETCH[look].color);
    this.road(lead).b.put('fetch', 0, 0, q).put('friend', 0, 0, { ...this.who(), by: q.id });
    return this.after(6);
  }
  /** The last stretch, and the yard of the rescue station. */
  home() {
    this.road(5).road(4, { w: 10 });
    this.b.finish(-0.6);
    this.road(11).b.put('back', -0.3, 0, { hw: 5 }).put('station', 0, 0);
    return this;
  }
}

/* ---------- the rules ---------- */
const turnBy = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
export class Team {
  constructor(track, b) {
    const T = track.things;
    this.track = track;
    this.flags = b.flags;
    this.things = T.filter((t) => t.tick);
    this.friends = T.filter((t) => t.friend != null).sort((a, c) => a.friend - c.friend);
    this.sides = b.sides.map((q) => ({ ...q, friend: this.friends[q.f] }));
    for (const t of this.friends) { t.by = t.o.by ? T.find((q) => q.m?.id === t.o.by) : null; if (t.by) t.by.who = t; t.sd = this.sides.find((q) => q.friend === t) || null; }
    /** Every machine in the order you come to it: at is how far along the main road. */
    this.list = T.filter((t) => t.m).map((t) => { const sd = t.road ? this.sides.find((q) => q.n === t.road) : null; return { t, m: t.m, sd, at: sd ? sd.s : t.s, friend: sd ? sd.friend : this.friends.find((q) => q.by === t) || null, ledges: this.sides.filter((q) => q.floor != null && q.id === t.m.id) }; }).sort((a, c) => a.at - c.at);
    this.byRoad = track.roads.map((_, n) => this.sides.find((q) => q.n === n) || null);
  }
  /** One small step: everything moves, wherever the ball is. */
  tick(run, dt, ev) {
    if (!run.begun) { run.begun = true; for (const t of this.things) t.begin?.(run); }
    for (const t of this.things) t.tick(run, dt, ev);
    run.watch?.pull(run, dt); // (on the iPad of a helper: the ball goes where it goes on the other one, rescue3-duo.js)
    // back on the lift from a floor: it goes on with the main road
    if (run.road) for (const c of this.list) if (c.ledges.length && c.t.on(run) && run.s < 0.05) { run.road = 0; run.i = this.track.main.index(c.t.s + HY); }
  }
  got(run) { return this.friends.map((t) => t.got(run)); }

  /* ---------- the way ---------- */
  /** The floor where the ball has to get off next. */
  goal(run, c) { return c.ledges.find((q) => !q.friend.got(run))?.floor ?? c.t.exit; }
  /** The side road it is on, or should turn into just now; way: 1 to the friend, -1 back. */
  leg(run) {
    const sd = this.byRoad[run.road];
    for (const c of this.list) if (c.ledges.length && c.t.on(run)) { // on a lift with floors
      const f = this.goal(run, c), to = c.ledges.find((q) => q.floor === f && !q.friend.got(run));
      return to && run.D[c.t.slots[1]] === f ? { sd: to, way: 1, from: c } : { sd: null, way: 1, on: c };
    }
    if (sd) return { sd, way: sd.friend.got(run) ? -1 : 1, in: true };
    for (const q of this.sides) if (q.floor == null && !q.friend.got(run)) { const d = run.s - q.s; if (d > -3.6 && d < 4.6) return { sd: q, way: 1, turn: smooth((d + 3.6) / 1.5) }; }
    return { sd: null, way: 1 };
  }
  /**
   * The place `d` further along the way, in P (x, y, z). stop: not past something that is still shut (P.left: how far
   * there is to go).
   */
  ahead(run, d, stop = false) {
    const l = this.leg(run), main = this.track.main, side = l.sd && this.track.roads[l.sd.n], P = this.P ||= {}, b = run.ball;
    let road = main, s = run.s, way = l.way, x = 0;
    if (l.sd && l.in) { road = side; } else if (l.sd) { road = side; s = l.from ? -1 : -Math.max(0.4, Math.hypot(run.s - l.sd.s, 1.2)); } else if (this.byRoad[run.road]) s = l.on ? l.on.t.s + HY : this.byRoad[run.road].s;
    let to = s + d * way;
    if (stop) { const h = this.hold(run, road.n, way); if (h != null && (way > 0 ? h < to : h > to)) to = h; }
    P.left = Math.abs(to - s);
    let f;
    if (road !== main && way > 0) { // to the friend
      const g = l.sd.friend, end = g.s;
      f = road.at(Math.min(to, end)); x = 0;
    } else if (road !== main && to < 0) { // back on the main road, or on the lift
      const m = l.sd;
      f = m.floor != null ? road.at(Math.max(to, -1.85)) : main.at(m.s + clamp(-to - 1, 0, 3));
    } else f = road.at(to);
    P.x = f.x + f.rx * x; P.y = f.y + f.ry * x; P.z = f.z;
    // still a way off from the side road: turn into it bit by bit
    if (l.turn != null && l.turn < 1) { const m = main.at(run.s + d); P.x = m.x + (P.x - m.x) * l.turn; P.y = m.y + (P.y - m.y) * l.turn; }
    P.close = Math.hypot(P.x - b.x, P.y - b.y);
    P.leg = l;
    return P;
  }
  /** How far along a road the ball can go now: where to wait for the next machine that is shut. (null: no waiting) */
  hold(run, n, way) {
    let best = null;
    for (const c of this.list) {
      let h = null;
      if (c.t.road === n && c.friend && !c.sd) h = c.friend.got(run) ? null : c.t.s; // someone is being fetched: wait for them
      else if (c.t.road === n && c.m.kind !== 'floors') h = c.m.hold(run, way);
      else if (c.m.kind === 'floors') {
        const sd = this.byRoad[n], at = run.D[c.t.slots[1]], still = c.t.still(run);
        if (n === c.t.road) h = c.m.hold(run, way, this.goal(run, c));
        else if (sd?.id === c.m.id) h = c.t.on(run) ? (at === sd.floor && still ? null : -1.8) : way < 0 && !(at === sd.floor && still) ? 1 : null;
      }
      if (h == null) continue;
      const behind = way > 0 ? h < run.s - 2.4 && !(c.t.on?.(run)) : h > run.s + 2.4 && !(c.t.on?.(run));
      if (!behind && (best == null || (way > 0 ? h < best : h > best))) best = h;
    }
    return best;
  }
  /** Turns forward to where the way goes, not too fast. */
  aim(run, dt) {
    const v = Math.hypot(run.ball.vx, run.ball.vy), P = this.ahead(run, 2.4 + clamp(v * 0.3, 0, 1.8)), b = run.ball, D = run.dir;
    // (on a lift with floors, and on the ledges beside it, it keeps looking along the main road: turning would only make you dizzy)
    const l = P.leg, tower = l.on?.ledges.length ? l.on : l.sd?.floor != null ? this.list.find((q) => q.m.id === l.sd.id) : null;
    run.lead = tower && l.sd && P.close > 0.5 ? [(P.x - b.x) / P.close, (P.y - b.y) / P.close] : null;
    const want = tower ? Math.atan2(tower.t.f.tx, tower.t.f.ty) : P.close > 0.8 ? Math.atan2(P.x - b.x, P.y - b.y) : null, now = Math.atan2(D[0], D[1]);
    if (want == null) return;
    const off = turnBy(want - now), a = now + clamp(off * 4.2, -2.7, 2.7) * dt;
    D[0] = Math.sin(a); D[1] = Math.cos(a); D[2] = 0;
  }

  /**
   * What a finger's push (to the right, ahead) becomes: where forward doesn't turn along (beside a lift with floors), a push
   * ahead bends to where the way goes, so that a finger ahead of the ball gets you everywhere there as well.
   */
  guide(run, x, y) {
    const L = run.lead, a = Math.hypot(x, y), D = run.dir, G = this.G ||= [0, 0];
    G[0] = x; G[1] = y;
    if (!L || a < 0.05) return G;
    const r = L[0] * D[1] - L[1] * D[0], f = L[0] * D[0] + L[1] * D[1], c = (x * r + y * f) / a;
    if (c < -0.4) return G; // (the other way: they mean it)
    const k = 0.08 + 0.92 * Math.max(0, c), u = (x / a) * k + r * 0.75, v = (y / a) * k + f * 0.75, n = Math.hypot(u, v) || 1;
    G[0] = (u / n) * a; G[1] = (v / n) * a;
    return G;
  }

  /* ---------- what the helper can do ---------- */
  /** The machines to work now, the next one first. */
  near(run, far = 15) {
    const sd = this.byRoad[run.road], S = sd ? sd.s : run.s, out = [];
    for (const c of this.list) {
      const { t, m } = c;
      if (out.some((q) => q.m.id === m.id)) continue;
      if (c.sd) { if (c.friend.got(run) ? sd !== c.sd : S - c.at > 6) continue; } else if (c.friend) { if (c.friend.got(run) || S - c.at > 9) continue; } else if (sd ? sd.id !== m.id && t.s < S + 2 : S > t.s + t.len + 0.9 && !(t.on?.(run))) continue;
      if (c.at - S > far || (sd && sd.id !== m.id)) continue;
      out.push(c);
    }
    return out;
  }
  /** The key to press now for this machine, or null. */
  need(run, c) {
    const sd = this.byRoad[run.road];
    if (c.m.kind === 'floors') return c.m.need(run, 1, this.goal(run, c), sd?.id === c.m.id ? sd.floor : 0);
    return c.m.need(run, c.sd && c.friend.got(run) ? -1 : 1);
  }
  press(run, c, key) { return c.m.press(run, key); }
  /** The numbers that say what the helper has pressed: { id: number }, and setting them. */
  asked(run) { const o = {}; for (const id in this.flags) if (run.D[this.flags[id]]) o[id] = run.D[this.flags[id]]; return o; }
  ask(run, o) { for (const id in o) if (id in this.flags) run.D[this.flags[id]] = o[id]; }
}

/** Walls above the kerbs, that nobody sees. */
function walls(track) {
  const at = (p, x, h) => [p.x + p.rx * x + p.nx * h, p.y + p.ry * x + p.ny * h, p.z + p.rz * x + p.nz * h];
  for (const road of track.roads) for (const seg of road.segs) {
    if (seg.kind !== 'flat') continue;
    for (const [c, k] of [['l', -1], ['r', 1]]) if (seg.rail.includes(c)) for (let i = seg.i0; i < seg.i1; i++) {
      const p = road.P[i], q = road.P[i + 1], a = k * (p.hw - RAIL_W), e = k * (q.hw - RAIL_W);
      track.solid.quad(at(p, a, 0.2), at(q, e, 0.2), at(q, e, 3.6), at(p, a, 3.6), seg);
    }
  }
}
/** Makes a level (for buildLevel) from a mission. */
export function mission(q) {
  const def = {
    seed: [...q.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 11), kinds: MACHINES, solid: walls, ready: (track, b) => { track.team = new Team(track, b); },
    make(b) { const t = new Lay(b, def); b.put('back', 0.2, 0, {}); t.road(5); q.lay(t); t.home(); },
    ...q,
  };
  return def;
}
export { R };
