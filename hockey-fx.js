/*
 * hockey-fx.js — the sparks of air hockey: bits that fly, rings on the table, the light behind the puck, a puck dropping into
 * the goal, and the party when somebody scores (confetti, balloons, stars, ... : PARTIES in hockey-kit.js).
 *
 *   const fx = new Sparks(calm)      calm: this person asked for less movement on the screen
 *   fx.party(kind, { x, y, nx, ny }, { k, boom })   out of a goal, along (nx, ny); k: how big; boom(): a firework went off
 *   fx.step(dt)                      moves everything along
 *   fx.more(d)                       draws what is solid (balloons); the rest goes in the picture as fx.bits, fx.rings, fx.falling
 */
import { MAT, shade } from './roll3-things.js';
import { clamp, lerp, smooth } from './hockey-math.js';

const TAU = Math.PI * 2, rnd = (a = 1, b = -a) => b + Math.random() * (a - b), pick = (l) => l[Math.floor(Math.random() * l.length)];
export const HUES = ['#ff5b5b', '#ff9a3c', '#ffd23f', '#4fd46a', '#3fa7ff', '#8a5cff', '#ff5fa2'];
const MANY = 640;

export class Sparks {
  constructor(calm = false) { Object.assign(this, { calm, bits: [], rings: [], falling: [], balloons: [], soon: [] }); }
  clear() { for (const k of ['bits', 'rings', 'falling', 'balloons', 'soon']) this[k].length = 0; }
  /** Something to do in a moment. */
  after(s, f) { this.soon.push({ s, f }); }

  bit(p, o) { if (this.bits.length < MANY) { const q = { x: p.x, y: p.y, z: p.z || 0.2, vx: 0, vy: 0, vz: 0, s: 0.12, c: '#ffffff', a: 1, r: 0, vr: 0, k: 0, life: 0.8, t: 0, g: 0, drag: 0, ...o }; q.s0 = q.s; q.a0 = q.a; q.s1 ??= q.s; this.bits.push(q); } }
  burst(p, n, f) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) this.bit(p, f(i)); }
  /** A ring that grows on the table. */
  ring(x, y, c, { r0 = 0.35, r1 = 1.5, life = 0.32, a = 0.75, fat = false, z = 0 } = {}) { if (this.rings.length < 40) this.rings.push({ x, y, z, c, r0, r1, r: r0, life, a0: a, a, fat, t: 0 }); }

  /* ---------- while the puck is played ---------- */
  /** Hit by a paddle: k is how hard (0 to 1). */
  hit(x, y, vx, vy, c, k) {
    const v = Math.hypot(vx, vy) || 1, ux = vx / v, uy = vy / v;
    this.ring(x, y, c, { r1: 0.7 + k * 1.5, life: 0.2 + k * 0.2, a: 0.4 + k * 0.5, fat: k > 0.7 });
    this.burst({ x, y, z: 0.3 }, Math.round(2 + k * 15), () => { const w = rnd(5, 1.5) * (0.4 + k), s = rnd(2.4) * (0.5 + k); return { vx: ux * w - uy * s, vy: uy * w + ux * s, vz: rnd(4.5, 0.6) * (0.4 + k), g: 13, drag: 1.4, s: rnd(0.16, 0.08) * (0.8 + k * 0.6), s1: 0.03, c: Math.random() < 0.45 ? '#ffffff' : c, k: k > 0.6 && Math.random() < 0.4 ? 2 : 0, r: rnd(3), vr: rnd(7), life: rnd(0.5, 0.25) }; });
  }
  /** Off a rail or something on the table, out along (nx, ny). */
  knock(x, y, nx, ny, c, k) {
    if (k > 0.35) this.ring(x, y, c, { r0: 0.2, r1: 0.4 + k * 0.8, life: 0.22, a: 0.6 * k });
    this.burst({ x, y, z: 0.3 }, Math.round(1 + k * 8), () => ({ vx: nx * rnd(3.4, 0.6) + rnd(1.6), vy: ny * rnd(3.4, 0.6) + rnd(1.6), vz: rnd(3.2, 0.5), g: 12, s: rnd(0.12, 0.06), s1: 0.02, c, life: rnd(0.42, 0.22) }));
  }
  /** Bits of something that broke. */
  crumbs(x, y, list, n, { up = 5, v = 3.4, k = 1, s = 0.17 } = {}) { this.burst({ x, y, z: 0.4 }, n, () => ({ vx: rnd(v), vy: rnd(v), vz: rnd(up, 1), g: 13, s: rnd(s, s * 0.5), c: pick(list), k, r: rnd(3), vr: rnd(9), life: rnd(0.85, 0.5) })); }
  puff(x, y, c, n = 8, k = 1) { this.burst({ x, y, z: 0.25 }, n, (i) => { const a = (i / n) * TAU + rnd(0.3); return { vx: Math.cos(a) * rnd(2.6, 1.4) * k, vy: Math.sin(a) * rnd(2.6, 1.4) * k, vz: rnd(1.2, 0.2), drag: 3, s: 0.16, s1: rnd(0.5, 0.3) * k, a: 0.5, c, k: 11, life: rnd(0.55, 0.35) }; }); }
  twinkle(x, y, c, n = 10, z = 0.4) { this.burst({ x, y, z }, n, () => ({ x: x + rnd(0.5), y: y + rnd(0.5), vx: rnd(1.2), vy: rnd(1.2), vz: rnd(3, 0.8), g: 2, s: rnd(0.34, 0.16), s1: 0.04, c: Math.random() < 0.5 ? c : '#ffffff', k: pick([2, 3]), r: rnd(3), vr: rnd(5), life: rnd(0.9, 0.5) })); }

  /** The light behind a puck: every bit of the way it goes. c: the colour of whoever hit it. */
  trail(p, sim, c, dt) {
    const v = Math.hypot(p.vx, p.vy);
    if (p.air > 0 || v < 3) return;
    p.way = (p.way || 0) + v * dt;
    const hot = p.hot > sim.t, step = hot || p.gold || p.lava ? 0.22 : 0.34;
    if (p.way < step) return;
    p.way %= step;
    const k = clamp(v / sim.base, 0.25, 1.2), at = { x: p.x - (p.vx / v) * 0.25, y: p.y - (p.vy / v) * 0.25, z: 0.14 };
    if (hot || p.lava) this.bit({ x: at.x + rnd(0.16), y: at.y + rnd(0.16), z: 0.25 }, { vx: p.vx * 0.1 + rnd(0.5), vy: p.vy * 0.1 + rnd(0.5), vz: rnd(2, 0.6), s: 0.42, s1: 0.08, a: 0.7, c: pick(p.lava && !hot ? ['#ff5a1f', '#ff8a1f'] : ['#ff8a1f', '#ffd23f', '#ff5a3a']), life: 0.4 });
    else if (p.gold) this.bit({ x: at.x + rnd(0.2), y: at.y + rnd(0.2), z: 0.3 }, { vz: rnd(1.4, 0.3), s: 0.3, s1: 0.03, c: Math.random() < 0.6 ? '#ffd23f' : '#ffffff', k: pick([2, 3]), r: rnd(3), vr: rnd(4), life: 0.6 });
    this.bit(at, { s: 0.34 * k, s1: 0.04, a: 0.42 * k, c, k: 11, life: 0.2 + 0.16 * k });
  }
  /** It went in: slides on into the goal, and drops. */
  drop(p) { const v = Math.hypot(p.vx, p.vy) || 1, m = Math.min(1, 7 / v); this.falling.push({ ...p, gone: false, air: 0, z: 0, vx: p.vx * m, vy: p.vy * m, vz: 0, t: 0, hot: 0 }); }

  /* ---------- parties ---------- */
  party(kind, { x, y, nx, ny }, { k = 1, w = 1.7, boom = () => {} } = {}) {
    const n = Math.round(54 * k), tx = -ny, ty = nx, from = () => { const u = rnd(w); return { x: x + tx * u - nx * 0.3, y: y + ty * u - ny * 0.3, z: 0.4 }; };
    const spout = (f) => { const all = this.calm ? Math.ceil(n / 3) : n; for (let i = 0; i < all; i++) { const v = rnd(5.4, 0.8), s = rnd(2.6), o = f(i); this.bit(from(), { vx: nx * v + tx * s, vy: ny * v + ty * s, vz: rnd(8.6, 3), g: 8, drag: 1, ...o }); } };
    if (kind === 'balloons') {
      for (let i = 0; i < (this.calm ? 5 : Math.round(11 * k)); i++) { const p = from(); this.balloons.push({ x: p.x + tx * rnd(1.4), y: p.y + ty * rnd(1.4) + ny * rnd(3, 0), z: -0.6 - i * 0.32, vz: rnd(4, 2.7), c: HUES[i % 7], w: rnd(3), s: rnd(0.6, 0.44), t: 0 }); }
      spout((i) => (i % 3 ? null : { c: HUES[i % 7], k: 1, s: rnd(0.15, 0.09), r: rnd(3), vr: rnd(11), life: rnd(1.5, 0.9) }) || { c: '#ffffff', k: 1, s: 0.1, vr: rnd(9), life: 1 });
    } else if (kind === 'stars') spout((i) => ({ c: i % 3 ? '#ffd23f' : '#ffffff', k: i % 4 === 3 ? 3 : 2, s: rnd(0.36, 0.18), s1: 0.06, r: rnd(3), vr: rnd(7), life: rnd(1.7, 1) }));
    else if (kind === 'hearts') spout((i) => ({ c: pick(['#ff4d8d', '#ff8fc4', '#ff5b5b', '#ffb3d9']), k: 5, g: 3.2, vz: rnd(6, 2), s: rnd(0.34, 0.18), s1: 0.12, r: rnd(0.5), vr: rnd(1), life: rnd(2, 1.1) }));
    else if (kind === 'bubbles') spout(() => ({ c: pick(['#8fe0ff', '#ffffff', '#ffb3e6', '#c6b3ff']), k: 4, g: -0.4, drag: 1.6, vz: rnd(4.4, 1.4), s: rnd(0.36, 0.14), life: rnd(2.4, 1.3) }));
    else if (kind === 'snow') {
      spout(() => ({ c: '#ffffff', k: 11, g: 4, s: 0.2, s1: 0.5, a: 0.7, life: rnd(0.9, 0.5) }));
      for (let i = 0; i < n * (this.calm ? 0.4 : 1.5); i++) this.bit({ x: rnd(5.5), y: rnd(8), z: rnd(9, 4) }, { vx: rnd(0.5), vy: rnd(0.5), vz: rnd(-1.6, -3), c: pick(['#ffffff', '#e4f6ff', '#bfe6ff']), k: 7, s: rnd(0.3, 0.16), r: rnd(3), vr: rnd(2), life: rnd(2.6, 1.6) });
    } else if (kind === 'fireworks') {
      const one = (at) => this.after(at, () => {
        const p = { x: x * 0.5 + rnd(4), y: y * 0.6 + rnd(3), z: rnd(6, 3.4) }, c = pick(HUES), m = this.calm ? 12 : 34;
        for (let i = 0; i < m; i++) { const a = (i / m) * TAU, u = rnd(1), v = rnd(5.2, 4.2); this.bit(p, { vx: Math.cos(a) * v * Math.sqrt(1 - u * u * 0.6), vy: Math.sin(a) * v * 0.7, vz: u * v, g: 3, drag: 1.9, s: 0.26, s1: 0.03, c: i % 4 ? c : '#ffffff', k: i % 2 ? 0 : 2, r: rnd(3), vr: rnd(4), life: rnd(1.1, 0.7) }); }
        boom();
      });
      for (let i = 0; i < Math.round(4 * k) + 1; i++) one(i * 0.24);
    } else if (kind === 'coins') spout((i) => (i % 6 ? { c: i % 2 ? '#ffc61a' : '#ffd84a', k: 9, g: 11, vz: rnd(10, 4), s: rnd(0.26, 0.18), life: rnd(1.6, 1) } : { c: pick(['#38e8ff', '#ff6bd6', '#8dff5a']), k: 10, g: 10, vz: rnd(9, 4), s: 0.24, life: 1.4 }));
    else spout((i) => ({ c: HUES[i % 7], k: 1, s: rnd(0.2, 0.11), r: rnd(3), vr: rnd(12), life: rnd(2, 1.1) }));
    if (kind !== 'snow') for (let i = 0; i < (this.calm ? 2 : 8 * k); i++) this.bit(from(), { vx: nx * rnd(2, 0), vy: ny * rnd(2, 0), vz: rnd(4, 1), s: 0.55, s1: 0.05, c: '#fff6c8', k: 3, life: rnd(0.7, 0.3) });
  }

  step(dt) {
    for (let i = this.soon.length - 1; i >= 0; i--) { const q = this.soon[i]; if ((q.s -= dt) <= 0) { this.soon.splice(i, 1); q.f(); } }
    const B = this.bits;
    for (let i = B.length - 1; i >= 0; i--) {
      const p = B[i];
      p.t += dt;
      if (p.t >= p.life) { B[i] = B[B.length - 1]; B.pop(); continue; }
      const q = p.drag ? Math.exp(-p.drag * dt) : 1, u = p.t / p.life;
      p.vz -= p.g * dt;
      p.vx *= q; p.vy *= q; p.vz *= q;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      if (p.z < 0.06 && p.vz < 0 && p.g > 0 && Math.abs(p.x) < 5.4 && Math.abs(p.y) < 8.4) { p.z = 0.06; p.vz *= -0.35; p.vx *= 0.6; p.vy *= 0.6; } // (bounces on the table)
      p.s = lerp(p.s0, p.s1, u);
      p.a = p.a0 * (u < 0.5 ? 1 : 1 - smooth((u - 0.5) * 2));
    }
    this.rings = this.rings.filter((r) => { r.t += dt; const u = r.t / r.life; r.r = lerp(r.r0, r.r1, 1 - (1 - u) ** 2); r.a = r.a0 * (1 - u); return u < 1; });
    this.falling = this.falling.filter((p) => { p.t += dt; p.vz -= (p.t > 0.09 ? 16 : 0) * dt; const q = Math.exp(-2.4 * dt); p.vx *= q; p.vy *= q; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += 7 * dt; return p.t < 0.75; });
    this.balloons = this.balloons.filter((b) => { b.t += dt; b.z += b.vz * dt; b.x += Math.sin(b.t * 2.2 + b.w) * 0.6 * dt; return b.z < 13; });
  }
  more(d) {
    for (const b of this.balloons) {
      const P = d.at(b.x, b.y, b.z, 0, 1), s = b.s, G = MAT.gloss;
      d.add(P, { m: 'orb', p: [0, 0, 0], s: [s, s, s * 1.2], c: b.c, mat: G }, 1, null, 0.15);
      d.add(P, { m: 'cone', p: [0, 0, -s * 1.24], s: [s * 0.18, s * 0.18, s * 0.14], c: shade(b.c, 0.85), mat: G });
      d.add(P, { m: 'cyl', p: [0, 0, -s * 2], s: [0.018, 0.018, s * 0.75], c: '#ffffff', mat: G });
    }
  }
}
