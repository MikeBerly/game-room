/*
 * hockey-things.js — what can be on an air hockey table: bumpers, a train, eggs, tails, a volcano, jelly rails, syrup,
 * spinners, a candy wall, ice blocks, penguins, wind, belts, gates, sliding goals, planets, portals, moons, arrows, clouds
 * and surprise bubbles; and for the other games: number signs, stars to pick up and plain bars. How they look: hockey-looks.js.
 *
 * Each makes a thing: { kind, shapes?, step?(sim, h), hit?(sim, puck, shape, speed), zone?(sim, puck, h), rail?(sim, puck, side) }
 *   shapes   what a puck bounces off (hockey-math.js), with e (how lively), kick (leaves at least this fast), vx, vy or
 *            w round cx, cy (how it moves), off (not there now), split (a wedge at the front: pushes to the side)
 *   zone     what it does to a puck that is over it; rail: another kind of rail here
 */
import { PUCK, STEP, clamp, smooth, apart, fromSide } from './hockey-math.js';

const TAU = Math.PI * 2;
/** Nothing here now, so something may appear? */
const free = (sim, x, y, r) => sim.pucks.every((p) => p.air > 0 || Math.hypot(p.x - x, p.y - y) > r + p.r + 0.1) && sim.players.every((p) => p.out || p.none || Math.hypot(p.x - x, p.y - y) > r + p.R + 0.05);
const by = (sim, p) => sim.players.find((q) => q.side === p.last && !q.mate) || null;
const mine = (sim, p) => p.last != null && p.last === sim.players[0].side;
/** Counts for the special star; a puck pressed against something counts once, not over and over. */
const did = (sim, k) => { const at = (sim.didAt ||= {}); if (sim.t - (at[k] ?? -9) > 0.18) sim.deeds[k] = (sim.deeds[k] || 0) + 1; at[k] = sim.t; };

export const THINGS = {
  /** A round bouncy bumper. go: { ax, ay, P, ph } it moves round and round (or to and fro). */
  bumper: ({ x, y, r = 0.8, kick = 9, c = null, go = null, look = 'drum' }) => {
    const s = { s: 'o', x, y, r, e: 0.9, kick, vx: 0, vy: 0 };
    return {
      kind: 'bumper', x, y, r, c, look, lit: -9, shapes: [s],
      step(sim) {
        if (!go) return;
        const a = (sim.t / go.P + (go.ph || 0)) * TAU, k = TAU / go.P;
        s.x = this.x = x + go.ax * Math.sin(a); s.y = this.y = y + go.ay * Math.cos(a);
        s.vx = go.ax * k * Math.cos(a); s.vy = -go.ay * k * Math.sin(a);
      },
      hit(sim, p) { this.lit = sim.t; if (mine(sim, p)) did(sim, 'bumper'); },
    };
  },

  /** A toy train that crosses the table, waits in its tunnel, and comes back. */
  train: ({ y = 0, cars = 3, v = 2.8, rest = 3, r = 0.62, len = 1.55 }) => {
    const T = cars * len, shapes = Array.from({ length: cars }, () => ({ s: 'l', ax: 0, ay: y, bx: 0, by: y, x: 0, y, r, e: 0.7, kick: 2, split: true, off: true, vx: 0 }));
    return {
      kind: 'train', y, cars, r, len, dir: 1, x: null, shapes, wait: 2, lit: -9,
      step(sim, h) {
        const end = sim.w + 1.1;
        if (this.x == null) this.x = -end;
        if (this.wait > 0) { if ((this.wait -= h) <= 0) sim.ev('toot', { t: this }); }
        else { this.x += this.dir * v * h; if (this.dir * this.x > end + T) { this.dir *= -1; this.x = this.dir * -end; this.wait = rest; } }
        const go = this.wait > 0 ? 0 : this.dir * v;
        shapes.forEach((s, i) => { // x is where the front is; the cars follow
          const m = this.x - this.dir * (i + 0.5) * len, k = len / 2 - r + 0.04;
          s.x = m; s.ax = m - k; s.bx = m + k; s.vx = go; s.off = Math.abs(m) > sim.w + 0.75;
        });
      },
      hit(sim, p) { this.lit = sim.t; if (mine(sim, p)) did(sim, 'train'); },
    };
  },

  /** Eggs: hit one twice and a baby dinosaur hatches and runs off. When all have hatched, new ones come. */
  eggs: ({ at }) => {
    const list = at.map(([x, y], i) => ({ x, y, i, hp: 2, up: 1, hit: -9, out: 0, s: { s: 'o', x, y, r: 0.6, e: 0.7 } }));
    return {
      kind: 'eggs', list, shapes: list.map((e) => e.s), n: 0, again: 0,
      step(sim, h) {
        for (const e of list) {
          if (!e.hp && e.out < 3) e.out += h;
          if (e.hp && e.up < 1) e.up = Math.min(1, e.up + h * 2.5);
          e.s.off = !e.hp;
        }
        if (this.again && sim.t > this.again) {
          const e = list.find((k) => !k.hp && free(sim, k.x, k.y, 0.6));
          if (e) { e.hp = 2; e.up = 0; e.out = 0; e.s.off = false; }
          if (list.every((k) => k.hp)) this.again = 0; else this.again = sim.t + 0.25;
        }
      },
      hit(sim, p, s, v) {
        const e = list.find((k) => k.s === s);
        if (v < 0.8 || sim.t - e.hit < 0.12) return;
        e.hit = sim.t;
        if (--e.hp > 0) return sim.ev('crack', { x: e.x, y: e.y });
        s.off = true; e.out = 0.001; this.n++;
        did(sim, 'hatch');
        sim.ev('hatch', { x: e.x, y: e.y, n: this.n });
        if (list.every((k) => !k.hp)) this.again = sim.t + 7;
      },
    };
  },

  /** A long tail that sweeps in from the rail. */
  tail: ({ side = 3, y = 0, len = 3, r = 0.34, P = 4.6, ph = 0, A = 0.95 }) => {
    const s = { s: 'l', ax: 0, ay: y, bx: 0, by: y, x: 0, y, r, e: 0.8, w: 0, cx: 0, cy: y };
    return {
      kind: 'tail', side, y, len, r, a: 0, shapes: [s], lit: -9,
      step(sim) {
        const d = side === 3 ? 1 : -1, X = -d * sim.w, q = (sim.t / P + ph) * TAU;
        this.a = A * Math.sin(q);
        s.ax = s.cx = X; s.x = X; s.bx = X + d * Math.cos(this.a) * len; s.by = y + Math.sin(this.a) * len;
        s.w = d * A * Math.cos(q) * (TAU / P);
      },
      hit(sim, p) { this.lit = sim.t; if (mine(sim, p)) did(sim, 'tail'); },
    };
  },

  /** A volcano in the middle that throws out more pucks: one to each side. */
  volcano: ({ x = 0, y = 0, r = 1.25, every = 15, first = 7 }) => ({
    kind: 'volcano', x, y, r, next: first, warn: 0, boom: -9, shapes: [{ s: 'o', x, y, r, e: 0.9, kick: 4 }],
    step(sim, h) {
      if (sim.state !== 'play') { if (this.warn) { this.warn = 0; this.next = Math.max(this.next, sim.t + 3); } return; }
      if (this.warn) {
        this.warn += h;
        if (this.warn < 1.5) return;
        this.warn = 0; this.boom = sim.t; this.next = sim.t + every;
        for (const d of [-1, 1]) {
          const u = (sim.rnd() - 0.5) * 5, v = d * (3.4 + sim.rnd() * 1.2), T = 0.85;
          sim.puck(x, y, { air: T, fly: T, top: 3.4, vx: (u - x) / T, vy: (v - y) / T, lava: true, life: 24 });
        }
        sim.ev('boom', { x, y });
      } else if (sim.t > this.next) {
        if (sim.pucks.length > 1) { this.next = sim.t + 3; return; }
        this.warn = h; sim.ev('rumble', { x, y });
      }
    },
    zone(sim, p, h) { if (p.lava && p.life && (p.life -= h) <= 0 && sim.pucks.length > 1) { p.gone = true; sim.ev('fizz', { p }); } },
  }),

  /** Part of a side rail is jelly: the puck comes off it faster. */
  jelly: ({ side, y = 0, half = 1.6, c = null }) => ({
    kind: 'jelly', side, y, half, c, lit: -9, hitY: 0,
    rail(sim, p, s) {
      if (s !== side || Math.abs(p.y - y) > half) return null;
      this.lit = sim.t; this.hitY = p.y;
      if (mine(sim, p)) did(sim, 'jelly');
      sim.ev('boing', { x: p.x, y: p.y, v: 1 });
      return { e: 1.1, kick: 8.5 };
    },
  }),

  /** A sticky puddle: everything goes slowly through it. */
  syrup: ({ x = 0, y = 0, r = 1.5, k = 2.4 }) => ({
    kind: 'syrup', x, y, r,
    zone(sim, p, h) {
      if ((p.x - x) ** 2 + (p.y - y) ** 2 > r * r) return;
      const m = 1 - k * h, v = Math.hypot(p.vx, p.vy);
      if (v > 2) { p.vx *= m; p.vy *= m; }
      p.goo = sim.t;
    },
  }),

  /** A bar (or a cross) that goes round and round. */
  spinner: ({ x, y, len = 1.45, v = 1.7, n = 1, r = 0.26, c = null, look = 'lolly' }) => {
    const shapes = Array.from({ length: n }, () => ({ s: 'l', ax: 0, ay: 0, bx: 0, by: 0, x, y, r, e: 0.85, w: v, cx: x, cy: y }));
    return {
      kind: 'spinner', x, y, len, n, r, c, look, a: 0, shapes, lit: -9,
      step(sim, h) {
        this.a += v * h;
        shapes.forEach((s, i) => { const a = this.a + (i * Math.PI) / n, dx = Math.cos(a) * len, dy = Math.sin(a) * len; s.ax = x - dx; s.ay = y - dy; s.bx = x + dx; s.by = y + dy; });
      },
      hit(sim, p) { this.lit = sim.t; if (mine(sim, p)) did(sim, 'spin'); },
    };
  },

  /** Blocks across the table: each breaks when it is hit, and grows back after a while. */
  wall: ({ y = 0, n = 7, hp = 1, hy = 0.4, again = 9, look = 'candy' }) => {
    let list = null;
    return {
      kind: 'wall', y, look, hy, shapes: [],
      step(sim, h) {
        if (!list) {
          const gap = (sim.w * 2) / n;
          list = this.list = Array.from({ length: n }, (_, i) => ({ i, x: -sim.w + gap * (i + 0.5), y, hp, max: hp, up: 1, hit: -9, back: 0 }));
          this.hx = gap / 2 - 0.06;
          this.shapes = list.map((b) => (b.s = { s: 'b', x: b.x, y, hx: this.hx - 0.08, hy: hy - 0.08, r: 0.08, e: 0.85 }));
        }
        for (const b of list) {
          if (b.hp && b.up < 1) b.up = Math.min(1, b.up + h * 3);
          if (!b.hp && sim.t > b.back && free(sim, b.x, b.y, 0.75)) { b.hp = b.max; b.up = 0; b.s.off = false; sim.ev('grow', { x: b.x, y: b.y }); }
        }
      },
      hit(sim, p, s, v) {
        const b = list.find((k) => k.s === s);
        if (v < 0.8 || sim.t - b.hit < 0.1) return;
        b.hit = sim.t;
        if (--b.hp > 0) return sim.ev('crack', { x: b.x, y: b.y, ice: look === 'ice' });
        s.off = true; b.back = sim.t + again;
        if (mine(sim, p)) did(sim, 'break');
        sim.ev('smash', { x: b.x, y: b.y, look, i: b.i });
      },
    };
  },

  /** Ice blocks in front of a goal: break one to get through. All come back after a goal there. */
  blocks: ({ side, n = 3, hp = 2, again = 20 }) => {
    let list = null;
    return {
      kind: 'blocks', side, shapes: [],
      step(sim, h) {
        if (!list) {
          const g = GOALW(sim, side) + 0.12, hx = g / n;
          this.hx = hx; this.hy = 0.3;
          if (!sim.speed.robot) { hp = 1; again *= 2; } // (on Slow one hit is enough)
          list = this.list = Array.from({ length: n }, (_, i) => { const q = fromSide(side, -g + hx * (2 * i + 1), 0.45, sim.w, sim.h); return { i, x: q.x, y: q.y, hp, max: hp, up: 1, hit: -9, back: 0 }; });
          this.shapes = list.map((b) => (b.s = { s: 'b', x: b.x, y: b.y, hx: (side % 2 ? 0.3 : hx) - 0.09, hy: (side % 2 ? hx : 0.3) - 0.09, r: 0.07, e: 0.8 }));
        }
        for (const b of list) {
          if (b.hp && b.up < 1) b.up = Math.min(1, b.up + h * 3);
          if (!b.hp && sim.t > b.back && !sim.late && free(sim, b.x, b.y, 0.6)) { b.hp = b.max; b.up = 0; b.s.off = false; sim.ev('grow', { x: b.x, y: b.y }); }
        }
      },
      hit(sim, p, s, v) {
        const b = list.find((k) => k.s === s);
        if (v < 1.2 || sim.t - b.hit < 0.1) return;
        b.hit = sim.t;
        b.hp -= p.hot > sim.t ? 2 : 1;
        if (b.hp > 0) return sim.ev('crack', { x: b.x, y: b.y, ice: true });
        b.hp = 0; s.off = true; b.back = sim.t + again;
        if (mine(sim, p) && side !== sim.players[0].side) did(sim, 'break');
        sim.ev('smash', { x: b.x, y: b.y, look: 'ice', i: b.i });
      },
      goal(sim, own) { if (own.side === side) for (const b of list) b.back = Math.min(b.back, sim.t + 0.6); },
    };
  },

  /** Penguins waddling across, one behind the other. A hit one flops over for a moment. */
  parade: ({ y = 0, n = 4, v = 1.35, gap = 2.9, r = 0.52, dir = 1, look = 'penguin' }, sim) => {
    if (!sim.speed.robot && n > 2) { n = 2; gap = 5; } // (fewer in the way on Slow)
    const list = Array.from({ length: n }, (_, i) => ({ i, x: -i * gap - 1, flop: -9, s: { s: 'o', x: 0, y, r, e: 0.75, split: true, vx: 0 } }));
    return {
      kind: 'parade', y, r, dir, look, list, shapes: list.map((q) => q.s),
      step(sim, h) {
        const W = Math.max(sim.w * 2 + 2, n * gap);
        for (const q of list) {
          const down = sim.t - q.flop < 1, ahead = list.some((k) => { const d = (k.x - q.x + W) % W; return k !== q && d > 0 && d < r * 2 + 0.15; });
          const go = down || ahead ? 0 : v;
          q.x += go * h;
          if (q.x > sim.w + 1) q.x -= W;
          q.X = dir * q.x; q.walk = go > 0;
          q.s.x = q.X; q.s.vx = dir * go; q.s.off = Math.abs(q.x) > sim.w + 0.45;
        }
      },
      hit(sim, p, s, v) {
        const q = list.find((k) => k.s === s);
        if (v < 1.5 || sim.t - q.flop < 1) return;
        q.flop = sim.t; q.side = Math.sign(q.X - p.x) || 1;
        if (mine(sim, p)) did(sim, 'flop');
        sim.ev('flop', { x: q.X, y, look });
      },
    };
  },

  /** Wind across the table: first one way, a rest, then the other. */
  wind: ({ a = 4.2, P = 9 }) => ({
    kind: 'wind', now: 0, was: 0,
    step(sim) {
      const q = (sim.t / P) % 1, k = q < 0.36 ? smooth(q / 0.08) * smooth((0.36 - q) / 0.08) : q > 0.5 && q < 0.86 ? -smooth((q - 0.5) / 0.08) * smooth((0.86 - q) / 0.08) : 0;
      this.now = k; sim.wind[0] = a * k * (sim.speed.robot ? 1 : 0.55);
      const s = Math.sign(Math.round(k * 2)); if (s && s !== this.was) sim.ev('wind', { dir: s }); this.was = s;
    },
  }),

  /** A belt that carries the puck along. */
  belt: ({ x, y, hx = 0.9, hy = 4, dx = 0, dy = 1, v = 7 }) => ({
    kind: 'belt', x, y, hx, hy, dx, dy, v,
    zone(sim, p, h) {
      if (Math.abs(p.x - x) > hx || Math.abs(p.y - y) > hy) return;
      const now = p.vx * dx + p.vy * dy;
      if (now < v) { const a = Math.min(v - now, 15 * h); p.vx += dx * a; p.vy += dy * a; }
      p.belt = sim.t;
    },
  }),

  /** Doors in a wall across the middle: the outer ones open, then the middle one, and so on. */
  gates: ({ y = 0, n = 5, P = 6.4, hy = 0.26 }) => {
    let list = null;
    return {
      kind: 'gates', y, hy, shapes: [],
      step(sim, h) {
        if (!list) {
          const gap = (sim.w * 2) / n;
          this.hx = gap / 2;
          list = this.list = Array.from({ length: n }, (_, i) => ({ i, x: -sim.w + gap * (i + 0.5), y, up: i % 2, want: i % 2 }));
          this.shapes = list.map((d) => (d.s = { s: 'b', x: d.x, y, hx: gap / 2 - 0.05, hy: hy - 0.05, r: 0.05, e: 0.9, off: !d.up }));
        }
        const flip = Math.floor(sim.t / P * 2) % 2;
        for (const d of list) {
          d.want = (d.i + flip) % 2;
          // (a door only comes up when nothing is on it)
          const ok = !d.want || d.up > 0.5 || free(sim, d.x, y, this.hx * 0.8 + 0.1);
          if (ok) d.up = clamp(d.up + (d.want ? 1 : -1) * h * 3.2, 0, 1);
          const off = d.up < 0.5;
          if (off !== !!d.s.off) { d.s.off = off; if (d.i === (flip ? 0 : 1)) sim.ev('door', { up: !off, x: d.x, y }); }
        }
      },
      hit(sim) { this.lit = sim.t; },
    };
  },

  /** The goals slide from side to side. */
  goals: ({ A = 1.5, P = 6 }) => ({
    kind: 'goals',
    step(sim) { for (const p of sim.players) if (!p.mate) { const lim = Math.max(0, sim.w - 1.55 - p.goal.g); p.goal.c = clamp(A, -lim, lim) * Math.sin((sim.t / P) * TAU); } },
  }),

  /** A planet that pulls the puck. */
  planet: ({ x = 0, y = 0, r = 0.95, g = 30, far = 4.2, look = 'ringed' }) => ({
    kind: 'planet', x, y, r, far, look, lit: -9, shapes: [{ s: 'o', x, y, r, e: 0.95, kick: 5.5 }],
    zone(sim, p, h) {
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d > far || d < 0.01) return;
      const a = (g / (d * d + 1)) * smooth((far - d) / 1.2) * h;
      p.vx += (dx / d) * a; p.vy += (dy / d) * a;
      p.pull = sim.t;
    },
    hit(sim, p) { this.lit = sim.t; if (mine(sim, p)) did(sim, 'planet'); },
  }),

  /** Two magic doors: in at one, out at the other, going the same way. */
  portals: ({ a, b, r = 0.85, c = ['#ff8a3d', '#3fa7ff'] }) => ({
    kind: 'portals', a, b, r, c, lit: -9,
    zone(sim, p) {
      const at = [a, b].findIndex(([x, y]) => (p.x - x) ** 2 + (p.y - y) ** 2 < (r * 0.72) ** 2);
      if (at < 0) { if (p.door === this) p.door = null; return; }
      if (p.door === this) return;
      const from = at ? b : a, to = at ? a : b;
      p.x = to[0] + (p.x - from[0]) * 0.5; p.y = to[1] + (p.y - from[1]) * 0.5;
      p.door = this; p.through++; this.lit = sim.t;
      if (sim.t - p.touched > 3) { // (straight in and out again, round and round, and nobody can get it: it comes out at an angle)
        const a = (0.25 + sim.rnd() * 0.45) * (sim.rnd() < 0.5 ? -1 : 1), { vx, vy } = p;
        p.vx = vx * Math.cos(a) - vy * Math.sin(a); p.vy = vx * Math.sin(a) + vy * Math.cos(a);
      }
      if (mine(sim, p)) did(sim, 'warp');
      sim.ev('portal', { from, to, p });
    },
  }),

  /** Little moons going round the middle. */
  moons: ({ x = 0, y = 0, R = 2.4, n = 3, P = 7, r = 0.5, kick = 5, look = 'moon' }) => {
    const shapes = Array.from({ length: n }, () => ({ s: 'o', x: 0, y: 0, r, e: 0.9, kick, w: TAU / P, cx: x, cy: y }));
    return {
      kind: 'moons', x, y, R, n, r, look, a: 0, shapes, lit: -9,
      step(sim, h) { this.a += (TAU / P) * h; shapes.forEach((s, i) => { const a = this.a + (i / n) * TAU; s.x = x + Math.cos(a) * R; s.y = y + Math.sin(a) * R; }); },
      hit(sim, p, s) { s.lit = sim.t; if (mine(sim, p)) did(sim, 'moon'); },
    };
  },

  /** An arrow that shoots the puck along. */
  boost: ({ x, y, dx = 0, dy = 1, hx = 0.75, hy = 1 }) => ({
    kind: 'boost', x, y, dx, dy, hx, hy, lit: -9,
    zone(sim, p) {
      if (Math.abs(p.x - x) > hx || Math.abs(p.y - y) > hy || (p.zapBy === this && p.zap > sim.t - 0.6)) return;
      p.zap = this.lit = sim.t; p.zapBy = this;
      const v = sim.max * 1.05, along = p.vx * dx + p.vy * dy, sx = p.vx - dx * along, sy = p.vy - dy * along;
      p.vx = dx * v + sx * 0.55; p.vy = dy * v + sy * 0.55;
      if (mine(sim, p)) did(sim, 'boost');
      sim.ev('boost', { x, y, p });
    },
  }),

  /**
   * Signs to shoot at (number shoot): one row or more across the whole table, without gaps. They say when they are hit
   * ('sign') and the game decides what happens. The table slopes a little, so the puck always comes back.
   */
  signs: ({ y = 7.05, slope = 2.6 }) => ({
    kind: 'signs', y, slope, list: [], shapes: [], sway: 0,
    /** rows: [[pic, pic, ...], ...], the front row first. */
    show(sim, rows, { gap = 2.05, sway = 0 } = {}) {
      this.sway = sway;
      this.list = rows.flatMap((row, j) => row.map((pic, i) => {
        const each = Math.min(3.1, (sim.w * 2) / row.length), x = (i - (row.length - 1) / 2) * each;
        return { pic, i, j, x, x0: x, y: y - (rows.length - 1 - j) * gap, hx: each / 2, up: 0, on: true, hit: -9, no: -9, s: { s: 'b', x, y: y - (rows.length - 1 - j) * gap, hx: each / 2 - 0.1, hy: 0.38, r: 0.08, e: 0.75, off: true } };
      }));
      this.shapes = this.list.map((b) => b.s);
    },
    drop(b) { b.on = false; b.s.off = true; },
    step(sim, h) {
      for (const b of this.list) {
        if (this.sway) { const a = sim.t * 0.8, m = this.sway; b.x = b.x0 + Math.sin(a) * m; b.s.x = b.x; b.s.vx = Math.cos(a) * 0.8 * m; }
        if (b.on && b.up < 1 && (b.up > 0 || free(sim, b.x, b.y, 0.9))) { b.up = Math.min(1, b.up + h * 3.4); b.s.off = false; }
        if (!b.on && b.up > 0) b.up = Math.max(0, b.up - h * 5);
      }
    },
    hit(sim, p, s, v) {
      const b = this.list.find((k) => k.s === s);
      if (!b?.on || v < 0.5 || sim.t - b.hit < 0.25) return;
      b.hit = sim.t;
      sim.ev('sign', { t: this, b, p, v });
    },
    zone(sim, p, h) {
      if (p.y > -3.4) p.vy -= slope * h; // (downhill, back to you)
      else if (Math.abs(p.vy) > 1 && sim.t - p.touched > 0.5) { p.vx *= 1 - 0.7 * h; p.vy *= 1 - 0.7 * h; }
    },
  }),

  /** Stars to pick up on the way (trick shots). */
  gems: ({ at }) => ({
    kind: 'gems', list: at.map(([x, y], i) => ({ x, y, i, got: null })),
    zone(sim, p) {
      for (const g of this.list) if (g.got == null && (p.x - g.x) ** 2 + (p.y - g.y) ** 2 < 0.8 * 0.8) { g.got = sim.t; sim.ev('gem', { g, n: this.list.filter((k) => k.got != null).length, x: g.x, y: g.y }); }
    },
  }),

  /** A plain bar that stands still. */
  bar: ({ ax, ay, bx, by, r = 0.24, c = null, e = 0.92 }) => ({ kind: 'bar', ax, ay, bx, by, r, c, lit: -9, shapes: [{ s: 'l', ax, ay, bx, by, x: (ax + bx) / 2, y: (ay + by) / 2, r, e }], hit(sim) { this.lit = sim.t; } }),

  /** Clouds that drift over the table and hide the puck. (Only something to look at.) */
  clouds: ({ n = 2, v = 0.7, r = 1.7 }) => {
    const list = Array.from({ length: n }, (_, i) => ({ x: 0, y: (i - (n - 1) / 2) * 3.4, i, r }));
    return { kind: 'clouds', list, step(sim) { for (const c of list) c.x = Math.sin((sim.t * v) / 3.2 + c.i * 2.4) * (sim.w - 1.4); } };
  },

  /** Bubbles with a surprise, for whoever sends the puck through one. */
  /** Between two iPads: a puck that goes through is on the other one's table then ('over'). shut: a wall, when nobody is there. */
  curtain: ({ y = 0.15 }) => ({
    kind: 'curtain', y, shut: true, lit: -9,
    zone(sim, p) {
      if (p.y < y || p.vy <= 0) return;
      this.lit = sim.t; this.x = p.x;
      if (this.shut) { p.y = y; p.vy = -p.vy * 0.92; sim.ev('rail', { p, v: -p.vy, x: p.x, y, nx: 0, ny: -1 }); return; }
      p.gone = true;
      sim.ev('over', { p });
    },
  }),
  surprises: ({ every = 8, first = 5, mid = 0, kinds = ['big', 'wall', 'two', 'gold', 'fire', 'ice', 'wide'] }) => ({
    kind: 'surprises', list: [], next: first, bag: [],
    step(sim, h) {
      for (const b of this.list) { b.age += h; b.X = b.x + Math.sin(b.age * 0.8 + b.ph) * 0.5; b.Y = b.y + Math.sin(b.age * 0.55 + b.ph * 2) * 0.35; }
      this.list = this.list.filter((b) => !b.gone && b.age < 13);
      if (sim.state !== 'play' || sim.t < this.next) return;
      this.next = sim.t + every * (0.8 + sim.rnd() * 0.5);
      if (this.list.length > 1) return;
      if (!this.bag.length) { this.bag = [...kinds]; for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(sim.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
      for (let i = 0; i < 12; i++) {
        const x = (sim.rnd() - 0.5) * (sim.w * 2 - 2.6), y = mid + (sim.rnd() - 0.5) * 3.4;
        if (sim.things.some((t) => (t.shapes || []).some((s) => !s.off && apart(s, x, y) < 1)) || this.list.some((b) => Math.hypot(b.x - x, b.y - y) < 2)) continue;
        const b = { x, y, X: x, Y: y, kind: this.bag.pop(), age: 0, ph: sim.rnd() * 6, r: 0.75 };
        this.list.push(b);
        sim.ev('bubble', { b });
        return;
      }
    },
    zone(sim, p) {
      for (const b of this.list) {
        if (b.gone || b.age < 0.35 || (p.x - b.X) ** 2 + (p.y - b.Y) ** 2 > (b.r + p.r * 0.6) ** 2) continue;
        const q = by(sim, p);
        if (!q) continue; // nobody has touched this puck yet
        b.gone = true;
        const robot = q.robot && !q.robot.child;
        sim.ev('pop', { x: b.X, y: b.Y, kind: b.kind, q, lost: robot && sim.speed.robot === 0 });
        if (robot && sim.speed.robot === 0) continue; // (on Slow the surprises are all yours)
        if (mine(sim, p)) did(sim, 'pop');
        if (b.kind === 'two') { sim.puck(b.X, b.Y, { vx: -p.vx * 0.5, vy: p.vy * 0.8 || 4, last: p.last, touched: sim.t }); sim.ev('gift', { q, kind: 'two' }); }
        else if (b.kind === 'gold') { p.gold = 1; sim.ev('gift', { q, kind: 'gold', p }); }
        // (a little one never has to stand still)
        else sim.give(q, b.kind === 'ice' && robot ? 'big' : b.kind);
      }
    },
  }),
};
const GOALW = (sim, side) => sim.players.find((p) => p.side === side && !p.mate)?.goal.g0 || 1.9;
export const SURPRISES = {
  big: { em: '💪', name: 'Giant paddle!' }, wall: { em: '🛡️', name: 'Shield!' }, two: { em: '✌️', name: 'Two pucks!' }, gold: { em: '⭐', name: 'Golden puck! It counts for two!' },
  fire: { em: '🔥', name: 'Fire shot!' }, ice: { em: '❄️', name: 'Frozen!' }, wide: { em: '🥅', name: 'Giant goal!' },
};
export { PUCK, STEP };
