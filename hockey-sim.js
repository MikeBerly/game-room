/*
 * hockey-sim.js — the rules of air hockey, without a screen: the pucks, the paddles, the goals and the score. It has its own
 * random numbers and always moves in the same small steps (STEP), so the tests can play thousands of matches.
 * (Places, sides and shapes: hockey-math.js. What is on the tables: hockey-things.js. Robots: hockey-robots.js.)
 *
 *   const sim = new Sim({ table, seats, speed, to, lives, seed, first, tune, w, h })
 *     table   { things: [[kind, options], ...], quick, drag, lively, heat, phases } (see hockey-tables.js)
 *             solo: no new pucks by itself, and a puck may lie still (wakes: but not where nobody can get it)
 *     seats   [{ side, robot?: style, R?, goal?, help?, mate? }]; a side without a seat is a plain rail. help: the puck
 *             leans a little towards the goal, and a small friend guards yours. mate: a second paddle on that side.
 *             none: only a goal, nobody with a paddle (trick shots)
 *     to      goals to win; or lives: how many goals each can let in before they are out
 *     first   who starts (default: the first person)
 *     teams   with lives: true = the kids play together against the robots
 *     even    true: robots stay as good as they are, also when you are behind
 *     tune    how kind (1) or hard (-1) the robots are; when you are behind they get kinder by themselves (SPEEDS.kind)
 *   sim.aim(i, x, y)      where player i's finger is (i: in the order of the seats)
 *   sim.step(ev)          one STEP; ev(name, data) hears what happens (hit, rail, post, goal, serve, thing, ...)
 *   sim.pucks, sim.players, sim.things, sim.score, sim.left (lives), sim.state ('serve' | 'play' | 'over'), sim.winner
 */
import { STEP, PUCK, PADDLE, CORNER, IN, clamp, seeded, toSide, fromSide, turnTo, turnFrom, apart, near, inside } from './hockey-math.js';
import { THINGS } from './hockey-things.js';
import { think } from './hockey-robots.js';

/** max: how fast the puck can go. R: how big your paddle is. goals: half of [yours, the robot's]. kind: how much robots ease off for every goal you are behind. */
export const SPEEDS = {
  slow: { id: 'slow', em: '🐢', name: 'Slow', max: 10, R: 1, goals: [1.6, 2.2], robot: 0, kind: 0.25 },
  fast: { id: 'fast', em: '🐇', name: 'Fast', max: 17, R: 0.84, goals: [1.9, 1.9], robot: 1, kind: 0.2 },
  zoom: { id: 'zoom', em: '🚀', name: 'Zoom', max: 25, R: 0.8, goals: [1.9, 1.9], robot: 2, kind: 0 },
};
/** After this many seconds (longer in a match to ten) both goals slowly grow and broken ice stays broken, so that every match comes to an end. */
export const LATE = 150;
const nothing = () => {}, T0 = { x: 0, y: 0 };

export class Sim {
  constructor({ table = {}, seats, speed = 'fast', to = 5, lives = 0, seed = 1, first = null, tune = 0, teams = false, even = false, w = 5, h = 8 } = {}) {
    Object.assign(this, { w, h, table, to, lives, teams, even, tune, ease: tune, late0: LATE * (lives ? 1 : clamp(to / 5, 1, 2)), speed: SPEEDS[speed] || SPEEDS.fast, t: 0, rnd: seeded(seed), ev: nothing });
    this.base = this.max = this.speed.max * (table.quick || 1);
    this.drag = table.drag ?? 0.1;
    this.wind = [0, 0];
    this.players = seats.map((q, i) => {
      const st = q.robot, lim = q.side % 2 ? w : h, R = q.R || (st && !st.child ? PADDLE * (st.R || 1) : this.speed.R), g = q.goal || (st && !st.child ? this.speed.goals[1] * (st.goal || 1) : this.speed.goals[0]);
      const home = fromSide(q.side, q.mate ? 2 : seats.some((k) => k !== q && k.side === q.side) ? -2 : 0, Math.min(2.2, lim * 0.35), w, h);
      return { i, side: q.side, robot: st || null, kid: !st || !!st.child, seat: q, mate: !!q.mate, none: !!q.none, help: !!q.help, guard: q.help ? { u: 0, R: 0.55, hit: -9 } : null, x: home.x, y: home.y, tx: home.x, ty: home.y, vx: 0, vy: 0, R, R0: R, out: false, let: 0, goal: { g, g0: g, c: 0, shut: null }, big: 0, wide: 0, frozen: 0, fire: 0, brain: {} };
    });
    this.score = this.players.map(() => 0);
    this.left = this.players.map(() => lives);
    this.deeds = {}; // what the first player has done, for the special star
    this.pucks = [];
    this.things = [];
    this.set(table.things);
    this.zones();
    this.state = 'serve';
    this.winner = null;
    this.rally = this.best = 0;
    this.serveTo = first ?? (this.players.find((p) => !p.robot)?.i ?? 0);
    this.wait = 1.1;
  }
  set(list = []) { this.things = list.map(([kind, o]) => ({ ...THINGS[kind](o || {}, this), since: this.t })); }
  at(side) { return this.players.find((p) => p.side === side && !p.out && !p.mate); }
  foes(p) { return this.players.filter((q) => q.side !== p.side && !q.out && !q.mate); }

  /* ---------- where each paddle may go ---------- */
  /** Your half; with neighbours round the corner: the part that is nearest to you. */
  zones() {
    const { w, h } = this, on = [0, 1, 2, 3].map((s) => this.at(s)), pair = on.filter(Boolean).length < 3 && !((on[0] || on[2]) && (on[1] || on[3]));
    for (const p of this.players) {
      const s = p.side, a = s % 2 ? h : w, deep = s % 2 ? w : h, m = p.R, L = on[(s + 3) % 4], Q = on[(s + 1) % 4], far = pair ? deep - m : deep * 0.9 - m * 0.3;
      // (towards a neighbour the edge runs from the corner to the middle)
      const cut = (d) => Math.max(0.4, a * (1 - (d / deep) * 0.96) - m * 0.15), side = (n, d) => (n ? Math.min(a - m, cut(d)) : a - m);
      let P = [[-side(L, m), m], [side(Q, m), m], [side(Q, far), far], [-side(L, far), far]];
      if (this.players.some((q) => q !== p && q.side === s && !q.out)) P = P.map(([u, d]) => [p.mate ? Math.max(m * 0.5, u) : Math.min(-m * 0.5, u), d]); // (two on one side: each has half of it)
      p.zone = P.map(([u, d]) => { const q = fromSide(s, u, d, w, h); return [q.x, q.y]; });
    }
  }
  /** Who can get to this place? */
  reach(x, y, r = PUCK) {
    for (const p of this.players) if (!p.out && !p.none) { inside(p.zone, x, y, T0); if (Math.hypot(T0.x - x, T0.y - y) < p.R + r - 0.06) return p; }
    return null;
  }
  /** Keeps a paddle in its zone and out of the bends in the corners. */
  hold(p, x, y) {
    inside(p.zone, x, y, T0);
    const cx = this.w - CORNER, cy = this.h - CORNER, dx = T0.x - Math.sign(T0.x) * cx, dy = T0.y - Math.sign(T0.y) * cy, lim = Math.max(0, CORNER - p.R), d = Math.hypot(dx, dy);
    if (Math.abs(T0.x) > cx && Math.abs(T0.y) > cy && d > lim) { T0.x += dx * (lim / d - 1); T0.y += dy * (lim / d - 1); }
    return T0;
  }
  aim(i, x, y) {
    const p = this.players[i];
    if (!p || p.robot || p.out) return;
    this.hold(p, x, y);
    p.tx = T0.x; p.ty = T0.y;
  }

  /* ---------- pucks ---------- */
  puck(x, y, o = {}) {
    const p = { id: (this.n = (this.n || 0) + 1), x, y, vx: 0, vy: 0, z: 0, a: 0, w: 0, r: PUCK, air: 0, last: null, touched: this.t, banks: 0, through: 0, gold: 0, hot: 0, lost: 0, slow: 0, knocks: 0, stay: 0, ax: null, ay: 0, born: this.t, ...o };
    if (p.air && !p.fly) { p.drop = p.air; p.top = p.top ?? 5; p.z = p.top; }
    this.pucks.push(p);
    return p;
  }
  /** A new puck drops in front of whoever let the last one in, where there is room for it. */
  serve() {
    let q = this.players[this.serveTo];
    if (!q || q.out) q = this.players.find((p) => !p.out);
    const d = (q.side % 2 ? this.w : this.h) * 0.56;
    let best = null, most = -9;
    for (const u of [0, 1.6, -1.6, 2.6, -2.6]) {
      const c = fromSide(q.side, u, d, this.w, this.h);
      let room = Math.min(2.5, Math.hypot(c.x - q.x, c.y - q.y) - q.R - PUCK) - Math.abs(u) * 0.12;
      for (const t of this.things) for (const s of t.shapes || []) if (!s.off) room = Math.min(room, apart(s, c.x, c.y) - PUCK);
      if (room > most + 0.01) { most = room; best = c; }
    }
    this.puck(best.x, best.y, { air: 0.42 });
    this.state = 'play';
    this.rally = 0;
    this.ev('serve', { q, x: best.x, y: best.y });
  }

  /* ---------- one step ---------- */
  step(ev = nothing) {
    const h = STEP;
    this.ev = ev;
    this.t += h;
    if (this.t > this.late0 && !this.late && !this.table.solo && !this.table.shut) { this.late = 1; ev('late'); }
    for (const t of this.things) t.step?.(this, h);
    if (this.state === 'over') return;
    if (this.wait > 0 && (this.wait -= h) <= 0 && !this.pucks.length) this.serve();
    for (const p of this.players) if (!p.out && !p.none) this.paddle(p, h);
    for (let i = 0; i < this.pucks.length; i++) {
      this.slide(this.pucks[i], h);
      if (this.state === 'over') return;
    }
    if (this.pucks.some((p) => p.gone)) this.pucks = this.pucks.filter((p) => !p.gone);
    for (let i = 0; i < this.pucks.length; i++) for (let j = i + 1; j < this.pucks.length; j++) this.knock(this.pucks[i], this.pucks[j]);
    if (!this.pucks.length && this.state === 'play' && !this.table.solo) { this.state = 'serve'; this.wait = 0.9; }
  }

  paddle(p, h) {
    const t = this.t, R = p.R0 * (p.big > t ? 1.45 : 1), g = p.goal.g0 * (p.wide > t ? 1.4 : 1) * (this.late ? 1 + 0.45 * clamp((t - this.late0) / 60, 0, 1) : 1); // (powers wear off)
    if (p.R !== R) { p.R = Math.abs(R - p.R) < 0.01 ? R : p.R + Math.sign(R - p.R) * 2 * h; this.zones(); }
    if (p.goal.g !== g) p.goal.g += clamp(g - p.goal.g, -2 * h, 3 * h);
    if (p.goal.shut && p.goal.shut.until < t) p.goal.shut = null;
    if (p.guard) this.friend(p, h);
    if (p.robot) (p.robot.think || think)(this, p, h);
    if (p.frozen > t) { p.vx = p.vy = 0; return; }
    const x0 = p.x, y0 = p.y;
    let dx = p.tx - p.x, dy = p.ty - p.y;
    const far = Math.hypot(dx, dy);
    if (p.robot) { // gets going and slows down smoothly
      const acc = p.brain.acc || 60, v = Math.min(p.brain.v || 8, Math.sqrt(2 * acc * 0.7 * far)), k = far > 1e-6 ? v / far : 0, ex = dx * k - p.vx, ey = dy * k - p.vy, e = Math.hypot(ex, ey), m = e > acc * h ? (acc * h) / e : 1;
      dx = (p.vx + ex * m) * h; dy = (p.vy + ey * m) * h;
    } else { // follows the finger closely, without jumping
      const k = 1 - Math.exp(-42 * h), m = far * k > 60 * h ? (60 * h) / far : k;
      dx *= m; dy *= m;
    }
    this.hold(p, p.x + dx, p.y + dy);
    p.x = T0.x; p.y = T0.y;
    for (const q of this.things) if (q.shapes) for (const s of q.shapes) {
      if (s.off) continue;
      const a = apart(s, p.x, p.y) - p.R;
      if (a < 0) { p.x -= near.x * a; p.y -= near.y * a; }
    }
    p.vx = (p.x - x0) / h; p.vy = (p.y - y0) / h;
  }
  /** The helper's little friend, who slides to and fro in front of the goal. */
  friend(p, h) {
    const G = p.guard, lim = p.goal.g - G.R * 0.4;
    let to = 0, soon = 9;
    for (const q of this.pucks) { const a = toSide(p.side, q.x, q.y, this.w, this.h), v = turnTo(p.side, q.vx, q.vy); if (v.d < -0.5 && a.d / -v.d < soon) { soon = a.d / -v.d; to = a.u; } }
    G.u += clamp(clamp(to, -lim, lim) - G.u, -this.base * 0.16 * h, this.base * 0.16 * h);
    const c = fromSide(p.side, G.u + p.goal.c, G.R * 0.75, this.w, this.h);
    G.x = c.x; G.y = c.y;
  }

  slide(p, h) {
    const { w, h: H, t } = this;
    if (p.air > 0) { // falling onto the table, or thrown up by something
      p.air -= h;
      p.x = clamp(p.x + p.vx * h, -w + p.r, w - p.r); p.y = clamp(p.y + p.vy * h, -H + p.r, H - p.r);
      const u = p.fly ? 1 - p.air / p.fly : 0;
      p.z = Math.max(0, p.fly ? p.top * 4 * u * (1 - u) : p.top * (p.air / p.drop) ** 2);
      if (p.air <= 0) { p.air = p.z = 0; p.fly = 0; if (this.table.landing) { p.vx *= 0.5; p.vy *= 0.5; } this.ev('land', { p }); }
      return;
    }
    p.vx += this.wind[0] * h; p.vy += this.wind[1] * h;
    for (const q of this.things) q.zone?.(this, p, h);
    if (p.gone) return;
    // (over the limit it slows down softly: a hard hit is a little faster at first)
    const v = Math.hypot(p.vx, p.vy), max = this.max * (p.hot > t ? 1.4 : 1), k = Math.max(0, 1 - this.drag * h) * (v > max ? 1 - ((v - max) / v) * Math.min(1, 14 * h) : 1);
    p.vx *= k; p.vy *= k;
    p.x += p.vx * h; p.y += p.vy * h;
    p.a += p.w * h; p.w *= 1 - 0.5 * h;
    for (const q of this.things) if (q.shapes) for (const s of q.shapes) {
      if (s.off) continue;
      const a = apart(s, p.x, p.y) - p.r;
      if (a >= 0) continue;
      let nx = near.x, ny = near.y;
      const o = s.w || 0, vx = (s.vx || 0) - o * (near.py - (s.cy ?? s.y)), vy = (s.vy || 0) + o * (near.px - (s.cx ?? s.x));
      if (s.split && Math.abs(ny) < 0.55 && nx * vx > 0) { ny = 0.55 * (Math.sign(p.y - s.y) || 1); nx = Math.sign(nx) * 0.835; } // (pushed aside, not along in front)
      p.x -= nx * a; p.y -= ny * a;
      const hard = this.bounce(p, nx, ny, vx, vy, s.e ?? 0.9, s.kick || 0);
      if (hard > 0.05) { q.hit?.(this, p, s, hard); this.ev('thing', { t: q, s, p, v: hard, x: p.x - nx * p.r, y: p.y - ny * p.r }); }
      if (p.gone) return;
    }
    this.rails(p);
    if (p.gone) return;
    for (const q of this.players) {
      if (q.out || q.none) continue;
      if (q.guard) { // the little friend in the goal
        const G = q.guard, dx = p.x - G.x, dy = p.y - G.y, d = Math.hypot(dx, dy) || 1, m = G.R + p.r;
        if (d < m) { p.x = G.x + (dx / d) * m; p.y = G.y + (dy / d) * m; if (this.bounce(p, dx / d, dy / d, 0, 0, 0.8, 3.5) > 0.3) { G.hit = t; this.ev('saved', { p, q }); } }
      }
      const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy), m = q.R + p.r;
      if (d >= m) continue;
      const nx = d > 1e-9 ? dx / d : 0, ny = d > 1e-9 ? dy / d : 1;
      p.x = q.x + nx * m; p.y = q.y + ny * m;
      this.strike(p, q, nx, ny);
      // squeezed against a rail: the paddle has to give way
      this.rails(p);
      if (p.gone) return;
      const ex = p.x - q.x, ey = p.y - q.y, e = Math.hypot(ex, ey);
      if (e < m - 1e-6 && e > 1e-9) { q.x -= ex * ((m - e) / e); q.y -= ey * ((m - e) / e); }
    }
    this.wake(p, h);
  }

  strike(p, q, nx, ny) {
    const t = this.t, was = Math.hypot(p.vx, p.vy), lim = Math.min(1, (this.max * 1.15) / (Math.hypot(q.vx, q.vy) || 1)), vx = q.vx * lim, vy = q.vy * lim;
    const hard = this.bounce(p, nx, ny, vx, vy, 0.82, 0);
    if (hard <= 0.05) return;
    const push = vx * nx + vy * ny, first = p.last !== q.side || t - p.touched > 0.15;
    p.last = q.side; p.touched = t; p.by = q.i;
    if (first) {
      p.banks = p.through = 0;
      this.rally++;
      if (this.table.heat) this.max = this.base * Math.min(this.table.heat, 1 + (this.rally - 1) * 0.045);
    }
    if (q.kid && push > 0.8 && turnTo(q.side, p.vx, p.vy).d > 0.3) {
      // even a small push sends it over to the other side; with the helper it leans towards the goal
      const low = this.max * (q.help ? 0.62 : 0.3), foe = q.help && this.players.length === 2 ? this.players[1 - q.i] : null;
      let s = Math.hypot(p.vx, p.vy);
      if (s < low) { p.vx *= low / s; p.vy *= low / s; s = low; }
      if (foe) {
        const g = fromSide(foe.side, foe.goal.c, 0, this.w, this.h), a = Math.atan2(p.vx, p.vy), b = Math.atan2(g.x - p.x, g.y - p.y), k = clamp((((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * 0.4, -0.4, 0.4);
        p.vx = Math.sin(a + k) * s; p.vy = Math.cos(a + k) * s;
      }
    }
    if (q.fire > t && push > 1) { q.fire = 0; p.hot = t + 2.5; const k = (this.max * 1.35) / (Math.hypot(p.vx, p.vy) || 1); p.vx *= k; p.vy *= k; this.ev('fire', { p, q }); }
    // a tiny turn on every hit, so nothing settles into the same path for ever
    const a = (this.rnd() - 0.5) * 0.05, c = Math.cos(a), s = Math.sin(a), X = p.vx;
    p.vx = X * c - p.vy * s; p.vy = X * s + p.vy * c;
    if (first || hard > 2.5) this.ev('hit', { p, q, v: hard, was, x: p.x - nx * p.r, y: p.y - ny * p.r });
  }

  /** Off something that moves with (vx, vy), out along (nx, ny). Gives how hard it hit. */
  bounce(p, nx, ny, vx, vy, e, kick) {
    const rel = (p.vx - vx) * nx + (p.vy - vy) * ny;
    if (rel < 0) { p.vx -= (1 + e) * rel * nx; p.vy -= (1 + e) * rel * ny; }
    if (kick) { const o = (p.vx - vx) * nx + (p.vy - vy) * ny; if (o < kick) { p.vx += (kick - o) * nx; p.vy += (kick - o) * ny; } }
    if (rel < 0) p.knocks++;
    if (rel < 0) p.w = clamp(p.w * 0.7 + ((p.vx - vx) * -ny + (p.vy - vy) * nx) * 0.5, -18, 18);
    return rel < 0 ? -rel : 0;
  }

  /** The rails, the bent corners and the goals. */
  rails(p) {
    const { w, h } = this, r = p.r, cx = w - CORNER, cy = h - CORNER, ax = Math.abs(p.x), ay = Math.abs(p.y);
    if (ax > cx && ay > cy) {
      const sx = Math.sign(p.x), sy = Math.sign(p.y), dx = p.x - sx * cx, dy = p.y - sy * cy, d = Math.hypot(dx, dy);
      if (d > CORNER - r) { const nx = -dx / d, ny = -dy / d; p.x = sx * cx - nx * (CORNER - r); p.y = sy * cy - ny * (CORNER - r); this.rail(p, nx, ny, 4); }
      return;
    }
    for (let s = 0; s < 4; s++) {
      const { u, d } = toSide(s, p.x, p.y, w, h);
      if (d >= r) continue;
      const own = this.at(s), G = this.table.shut ? null : own?.goal, off = G ? u - G.c : 0, n = IN[s];
      if (G && Math.abs(off) < G.g) {
        if (G.shut) { // a shield across the goal
          const f = fromSide(s, u, r, w, h);
          p.x = f.x; p.y = f.y;
          if (this.bounce(p, n[0], n[1], 0, 0, 0.95, 3) > 1) { if (--G.shut.hp <= 0) G.shut = null; this.ev('shield', { p, own, broken: !G.shut }); }
        } else if (d < -r * 0.9) return this.goal(own, p);
        else {
          const e = Math.sign(off) || 1, dx = off - e * G.g, dd = Math.hypot(dx, d) || 1e-6;
          if (d > 0 && dd < r) { // the end of the rail, beside the goal
            const m = turnFrom(s, dx / dd, d / dd), f = fromSide(s, G.c + e * G.g + (dx / dd) * r, (d / dd) * r, w, h);
            p.x = f.x; p.y = f.y;
            const hard = this.bounce(p, m.x, m.y, 0, 0, 0.85, 0);
            if (hard > 1) this.ev('post', { p, v: hard, own });
          } else if (d <= 0 && Math.abs(off) > G.g - r) { // already in: there is only one way left
            const f = fromSide(s, G.c + e * Math.max(0, G.g - r), d, w, h), v = turnTo(s, p.vx, p.vy);
            p.x = f.x; p.y = f.y;
            if (v.u * e > 0) { const m = turnFrom(s, -v.u * 0.4, v.d); p.vx = m.x; p.vy = m.y; }
          }
        }
        continue;
      }
      const f = fromSide(s, u, r, w, h);
      p.x = f.x; p.y = f.y;
      this.rail(p, n[0], n[1], s);
    }
  }
  rail(p, nx, ny, s) {
    let e = this.table.lively ?? 0.9, kick = 0;
    for (const t of this.things) { const o = t.rail?.(this, p, s); if (o) { e = o.e; kick = o.kick; } }
    const hard = this.bounce(p, nx, ny, 0, 0, e, kick);
    if (hard > 0.4) { p.banks++; this.ev('rail', { p, v: hard, s, x: p.x - nx * p.r, y: p.y - ny * p.r, nx, ny }); }
  }
  knock(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
    if (a.air > 0 || b.air > 0 || d >= m || !d) return;
    const nx = dx / d, ny = dy / d, half = (m - d) / 2, rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    a.x -= nx * half; a.y -= ny * half; b.x += nx * half; b.y += ny * half;
    if (rel < 0) { const k = rel * 0.95; a.vx += k * nx; a.vy += k * ny; b.vx -= k * nx; b.vy -= k * ny; if (rel < -1) this.ev('knock', { a, b, v: -rel, x: a.x + nx * a.r, y: a.y + ny * a.r }); }
  }

  /** A puck where nobody can get it, or that has gone to sleep, is blown back into play by the table; one that is stuck jumps out. */
  wake(p, h) {
    if (this.table.solo && !this.table.wakes) return;
    const v = Math.hypot(p.vx, p.vy), who = this.reach(p.x, p.y, p.r);
    if (p.ax == null || (p.x - p.ax) ** 2 + (p.y - p.ay) ** 2 > 0.8) { p.ax = p.x; p.ay = p.y; p.stay = p.knocks = 0; } else p.stay += h;
    if (p.stay > 1 && p.knocks > 14) return this.free(p, who); // (between a paddle, a rail and a penguin, say)
    p.lost = who ? 0 : p.lost + h;
    p.slow = v < 0.35 ? p.slow + h : 0;
    if (this.t - p.touched > 6.5) { // nobody has hit it for a while (from rail to rail between the two halves): it leans to one side
      const q = this.players.reduce((a, k) => (k.out || k.mate ? a : !a || (k.kid && !a.kid) || (k.kid === a.kid && toSide(k.side, p.x, p.y, this.w, this.h).d < toSide(a.side, p.x, p.y, this.w, this.h).d) ? k : a), null), n = q && turnFrom(q.side, 0, -1);
      if (n) { p.vx += n.x * 3 * h; p.vy += n.y * 3 * h; }
    }
    if (!(p.lost > 1.6 || (p.slow > 0.8 && !who) || p.slow > (who?.robot && !who.robot.child ? 2.5 : 12))) return;
    const to = who || this.players.find((q) => !q.out && q.kid) || this.players.find((q) => !q.out);
    if (!to) return;
    const c = to.zone.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]), dx = c[0] - p.x + (this.rnd() - 0.5) * 2, dy = c[1] - p.y, d = Math.hypot(dx, dy) || 1;
    if (v > 1) { p.vx += (dx / d) * 9 * h; p.vy += (dy / d) * 9 * h; return; } // (from side to side in the middle: it leans one way)
    p.vx = (dx / d) * 3.4; p.vy = (dy / d) * 3.4; p.slow = 0;
    this.ev('puff', { p });
  }

  /** A stuck puck hops over to where there is room, in front of whoever is nearest. */
  free(p, who) {
    const { w, h, rnd } = this, q = who || this.players.find((k) => !k.out && !k.none), side = q ? q.side : 0;
    let best = null, most = -9;
    for (let i = 0; i < 8; i++) {
      const c = fromSide(side, (rnd() - 0.5) * 5, (side % 2 ? w : h) * (0.45 + rnd() * 0.35), w, h);
      let room = Math.min(2, ...this.players.map((k) => (k.out ? 9 : Math.hypot(c.x - k.x, c.y - k.y) - k.R - p.r)));
      for (const t of this.things) for (const s of t.shapes || []) if (!s.off) room = Math.min(room, apart(s, c.x, c.y) - p.r);
      if (room > most) { most = room; best = c; }
    }
    p.air = p.fly = 0.7; p.top = 1.7; p.z = 0; p.ax = null; p.lost = p.slow = 0;
    p.vx = (best.x - p.x) / 0.7; p.vy = (best.y - p.y) / 0.7;
    this.ev('hop', { p, x: p.x, y: p.y });
  }

  /* ---------- goals ---------- */
  goal(own, p) {
    p.gone = true;
    own.let++;
    const foes = this.foes(own), by = foes.length === 1 ? foes[0] : foes.find((q) => q.side === p.last) || null, n = p.gold ? 2 : 1;
    let done = false;
    if (this.lives) {
      if (!(this.left[own.i] = Math.max(0, this.left[own.i] - 1))) { own.out = true; this.zones(); }
      const still = this.players.filter((q) => !q.out);
      if (still.length <= 1 || (this.teams && still.every((q) => q.kid === still[0].kid))) { done = true; this.winner = still[0]?.i ?? null; }
    } else if (by) {
      this.score[by.i] = Math.min(this.to, this.score[by.i] + n);
      if (this.score[by.i] >= this.to) { done = true; this.winner = by.i; }
    }
    if (by?.i === 0) {
      const did = (k) => { this.deeds[k] = (this.deeds[k] || 0) + 1; };
      did('goal');
      if (p.banks) did('bank');
      if (p.through) did('through');
      if (p.gold) did('gold');
      if (p.hot > this.t) did('hot');
      if (p.lava) did('lava');
      if (this.lastBy === 0) did('row');
    }
    this.best = Math.max(this.best, this.rally);
    this.rally = 0;
    this.max = this.base;
    for (const t of this.things) t.goal?.(this, own, by, p);
    this.lastBy = by ? by.i : null;
    if (!this.lives && !this.even) { const kid = this.players.find((q) => q.kid), foe = this.players.find((q) => !q.kid); if (kid && foe) this.ease = clamp(this.tune + (this.score[foe.i] - this.score[kid.i]) * this.speed.kind, -0.7, 1.2); }
    this.serveTo = own.i;
    if (done) { this.state = 'over'; this.pucks = []; }
    else if (this.pucks.every((q) => q.gone)) { this.state = 'serve'; this.wait = 1.7; }
    this.ev('goal', { own, by, n, p, oops: p.last === own.side, done });
    // the grand final changes as the goals go in
    const all = this.score.reduce((a, b) => a + b, 0), next = this.table.phases?.filter(([k]) => k <= all).at(-1);
    if (!done && next && next !== this.phase) { this.phase = next; this.set(next[1]); this.zones(); this.ev('phase', { name: next[2] }); }
  }

  /** A surprise from a bubble, for player p. */
  give(p, kind) {
    const t = this.t;
    if (kind === 'big') p.big = t + 11;
    else if (kind === 'wall') p.goal.shut = { until: t + 14, hp: 2 };
    else if (kind === 'fire') p.fire = t + 20;
    else if (kind === 'ice') this.foes(p).forEach((q) => (q.frozen = t + 2.6));
    else if (kind === 'wide') this.foes(p).forEach((q) => (q.wide = t + 12));
    this.ev('gift', { q: p, kind });
  }
}
