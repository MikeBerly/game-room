/*
 * wobble3-stage.js — the Wobble Bridge on the screen: draws the river, the bridge and everybody on it, moves them along
 * between where they were and where they should be, looks at it with the camera, and makes the sparks and sounds. The rules
 * are in wobble3-sim.js; what happens when is up to the ways to play.
 *
 *   const st = new WobbleStage(box, { audio, calm })        puts its canvas at the back of the box; throws if it can't
 *   st.scene({ place, plank, hooks, wheels })               another river; everybody goes
 *   st.th, st.px                                            how the bridge leans (the right side down), where its post is
 *   st.actor(key, { who, m, … })                            somebody: walk(x, y, z), leap(…), ride(u, …), or put there with set()
 *   st.load(key, n)                                         a weight (or a balloon, n < 0): hook(i), or loose at x, y, z
 *   st.paint = (d, st) => …                                 more to draw
 *   st.frame(dt, ms)                                        moves everything and draws one picture
 *   st.at(px, py, y)                                        which place [x, z] that is on the screen, y deep
 *   st.spot(x, y, z)                                        where a place is on the screen, in px
 */
import { MarbleStage } from './marble3-stage.js';
import { MarbleDraw } from './marble3-draw.js';
import { drawRunner } from './hop3-runners.js';
import { MAT } from './roll3-things.js';
import { buildRiver, THEMES, TOP, SEA, EDGE, STEP } from './wobble3-land.js';
import { bridgeParts, postParts, HOOKS, RAILS, weight, balloon, heightOf, HATS, hatById, GULL, CLOUD, cheeks, FLOAT, BALL, rollR, DOTS, INK, box, ball, orb, rod, ring, star, clamp, lerp, smooth, many, TAU } from './wobble3-looks.js';
import { WobbleSounds } from './wobble3-sound.js';
import { GAP, HALF, LEAN } from './wobble3-sim.js';

const { gloss: G, soft: S, glow: GL } = MAT;
const rnd = (a = 1, b = -a) => b + Math.random() * (a - b), pick = (l) => l[Math.floor(Math.random() * l.length)];
export const SURF = TOP + 0.03, DEEP = -1.16; // the top of the planks; how far in front the weights hang
/** How big somebody is, by how heavy. */
export const SIZE = [0.6, 0.66, 0.84, 1.0, 1.13, 1.26, 1.4];
export const HUES = ['#ff5b5b', '#ff9a3c', '#ffd23f', '#4fd46a', '#3fa7ff', '#8a5cff', '#ff5fa2'];
/** A white label with so many dots. */
const dotCell = (n) => ({ name: `d${n}`, size: 128, draw(g, s) {
  const w = n > 3 ? 0.62 : 0.3 + n * 0.17, h = n > 3 ? 0.5 : 0.3, r = s * (h / 2), x = s * (0.5 - w / 2), y = s * (0.5 - h / 2);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#1d2142'; g.lineWidth = s * 0.03; g.beginPath(); g.roundRect ? g.roundRect(x, y, s * w, s * h, Math.min(r, s * 0.15)) : g.rect(x, y, s * w, s * h); g.fill(); g.stroke();
  g.fillStyle = '#1d2142';
  const P = n > 3 ? DOTS[n].map(([a, b]) => [0.5 + a * 0.44, 0.5 - b * 0.28]) : many(n, (i) => [[0.5 + (i - (n - 1) / 2) * 0.17, 0.5]]);
  for (const [a, b] of P) { g.beginPath(); g.arc(a * s, b * s, s * 0.062, 0, 7); g.fill(); }
} });

/** Nobody knows yet how heavy. */
const askCell = { name: 'd?', size: 128, draw(g, s) {
  g.fillStyle = '#ffd23f'; g.strokeStyle = '#1d2142'; g.lineWidth = s * 0.035; g.beginPath(); g.arc(s / 2, s / 2, s * 0.24, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#1d2142'; g.font = `900 ${s * 0.38}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', s / 2, s * 0.525);
} };
/** A parcel on the head: they all look the same. */
const PARCEL = [box(0, 0, 0.2, 0.27, 0.24, 0.2, '#e6b679', S), box(0, 0, 0.2, 0.06, 0.247, 0.206, '#ff4d6d', G), box(0, 0, 0.2, 0.277, 0.05, 0.206, '#ff4d6d', G), ...[-1, 1].map((s) => orb(s * 0.1, 0, 0.45, [0.11, 0.05, 0.07], '#ff4d6d', G))];

/* ---------- drawing ---------- */
/** Round things that are small on the screen get by with fewer corners: [up to how many px across half of it, the simpler model]. */
const PLAIN = { ball: [[15, 'orb'], [40, 'bead']], orb: [[9, 'blob']], cyl: [[15, 'rod']], cone: [[12, 'spike']], ring: [[24, 'hoop']], rod: [[4, 'peg']] }, plain = new WeakMap();
class WobbleDraw extends MarbleDraw {
  add(pose, q, k = 1, c = null, glow = 0) {
    const l = PLAIN[q.m];
    if (l && this.dots) {
      const r = Math.max(q.s[0], q.s[1], q.m === 'ball' || q.m === 'orb' ? q.s[2] : 0) * k * Math.hypot(pose[3], pose[4], pose[5]) * this.dots;
      for (const [px, m] of l) if (r < px) { let o = plain.get(q); if (!o) plain.set(q, (o = {})); q = o[m] || (o[m] = { ...q, m }); break; }
    }
    super.add(pose, q, k, c, glow);
  }
  place(id) {
    this.ox = 0; this.oz = 0; this.w = 16; this.h = 8;
    if (!this.places.has(id)) {
      const P = buildRiver(id);
      this.places.set(id, { key: id, id, T: THEMES[id] || THEMES.garden, land: this.mesh(P.big, P.idx), n: P.idx.length, wet: P.wetIdx.length ? this.mesh(P.wet, P.wetIdx) : null, m: P.wetIdx.length, alive: P.alive });
      while (this.places.size > 3) { const [k, q] = this.places.entries().next().value; this.places.delete(k); this.drop(q); }
    } else { const q = this.places.get(id); this.places.delete(id); this.places.set(id, q); }
    return (this.now = this.places.get(id));
  }
  frame(st, cam) {
    if (this.lost || this.g.isContextLost() || !this.now) return false;
    const L = this.now, T = L.T, t = st.t;
    this.fov = cam.fov; this.eye = cam.eye; this.from(cam); this.later.length = 0;
    this.dots = this.cv.height / (2 * Math.tan(cam.fov / 2) * Math.hypot(...cam.eye.map((v, i) => v - cam.look[i]))); // px for one step, in the middle
    for (const a of L.alive) for (const m of a.moves) { m.pose(t + a.ph, this.A, a.f, a.k); for (const e of m.look) this.add(this.A, e, a.k); }
    st.draw(this);
    this.show(T, cam, { t, mid: [0, 0.4, -0.6], half: 11.5, shade: [], solid: [[L.land, 0, L.n], L.wet && [L.wet, 0, L.m]], bits: st.bits, thin: this.later.length ? () => { for (const { P, pose, q, k, glow } of this.later) this.add(P || pose, q, k || 1, null, glow || q.hot || 0); } : null });
    return true;
  }
}

/* ---------- somebody ---------- */
class Actor {
  constructor(st, o) { Object.assign(this, { st, who: 'mouse', m: 1, k: null, x: 0, y: 0, z: TOP, yaw: Math.PI, step: 0, still: 1, wave: 0, dance: 0, hold: 0, sit: 0, flat: 0, tilt: 0, wet: 0, pips: 0, glow: 0, hat: '', pic: null, u: null, go: null, jump: null, mood: '', since: 0, face: Math.PI, dizzy: 0, speed: 3.6, vx: 0 }, o); this.k ??= SIZE[this.m] || 1; this.ph = Math.random() * 9; }
  set(x, y, z) { Object.assign(this, { x, y, z, go: null, jump: null, u: null }); return this; }
  walk(x, y, z) { if (this.jump) { this.next = [x, y, z]; return this; } if (this.go && this.go[0] === x && this.go[1] === y) return this; this.u = null; this.go = [x, y, z]; return this; }
  /** In a bow to a place, turning over if flip. */
  leap(x, y, z, { dur = 0.7, high = 1.2, flip = 0, then = null } = {}) { this.u = null; this.go = null; this.jump = { from: [this.x, this.y, this.z], to: [x, y, z], t: 0, dur, high, flip, then }; return this; }
  /** On the bridge: u along it, y deep, up above it. */
  ride(u, y = 0, up = 0) { this.go = this.jump = null; this.u = u; this.ry = y; this.up = up; return this; }
  move(dt) {
    const { st } = this, k = 1 - Math.exp(-dt * 10);
    let speed = 0;
    if (this.u != null) { const was = this.lastU ?? this.u; speed = dt ? (this.u - was) / dt : 0; this.lastU = this.u; const p = st.pos(this.u, this.up, this.ry); this.x = p[0]; this.y = p[1]; this.z = p[2]; this.tilt = st.th; }
    else {
      this.lastU = null; this.tilt += (0 - this.tilt) * k;
      if (this.jump) {
        const j = this.jump; j.t += dt; const u = Math.min(1, j.t / j.dur);
        this.x = lerp(j.from[0], j.to[0], u); this.y = lerp(j.from[1], j.to[1], u); this.z = lerp(j.from[2], j.to[2], u) + Math.sin(u * Math.PI) * j.high;
        if (u >= 1) { this.jump = null; this.flat = 1; j.then?.(this); if (this.next && !this.jump) { const n = this.next; this.next = null; this.walk(...n); } }
      } else if (this.go) {
        const [x, y, z] = this.go, dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy), s = Math.min(d, this.speed * dt);
        if (d < 0.02) { this.x = x; this.y = y; this.z = z; this.go = null; } else { this.x += (dx / d) * s; this.y += (dy / d) * s; this.z += (z - this.z) * k; speed = (dx / d) * this.speed || this.speed * 0.5; if (Math.abs(dx) < 0.1) speed = this.speed * 0.6; }
      }
    }
    this.vx = speed;
    const busy = Math.abs(speed) > 0.08;
    this.step += Math.abs(speed) * dt * (1.25 / Math.max(0.5, this.k)); this.still += ((busy ? 0 : 1) - this.still) * k;
    const to = busy ? (speed > 0 ? Math.PI - 1.0 : Math.PI + 1.0) : this.face;
    this.yaw += (to - this.yaw) * k; this.flat *= Math.exp(-dt * 9);
  }
}

/* ---------- the stage ---------- */
export class WobbleStage extends MarbleStage {
  constructor(host, o = {}) {
    super(host, o);
    this.snd = new WobbleSounds(o.audio || (() => null));
    Object.assign(this, { th: 0, px: 0, plank: 'wood', actors: new Map(), loads: new Map(), m: {}, paint: null, aim: null, cloud: null, gull: null, hooks: false, wheels: false, danger: 0, zoom: 0, lift: 0, placeId: 'garden', starAt: null });
    this.pics([...[1, 2, 3, 4, 5, 6].map(dotCell), askCell]);
  }
  make() {
    this.cv = document.createElement('canvas'); this.cv.className = 'roll3-canvas'; this.cv.setAttribute('aria-hidden', 'true'); this.host.prepend(this.cv);
    try { this.d = new WobbleDraw(this.cv); } catch (e) { this.cv.remove(); throw e; }
    if (this.cells.length) this.d.pics(this.cells);
  }
  scene({ place = 'garden', plank = this.plank, hooks = false, wheels = false, tune = place } = {}) {
    if (this.easy && this.sharp > 0 && this.sharp - 1 < this.slowest) this.sharp--;
    this.easy = false;
    this.at0 = [place]; this.T = this.d.place(place).T; this.placeId = place;
    this.actors.clear(); this.loads.clear(); this.bits.length = this.soon.length = 0;
    Object.assign(this, { plank, hooks, wheels, th: 0, px: 0, aim: null, cloud: null, gull: null, paint: null, danger: 0, shake: 0, starAt: null, raft: null, zoom: 0 });
    this.snd.tune(tune); this.shape = ''; this.camera(0);
  }
  revive() {
    const now = performance.now();
    if (now - (this.triedAt || -9e9) < 1000) return;
    this.triedAt = now; this.cv.remove();
    try { this.make(); } catch { return; }
    if (this.at0) this.d.place(...this.at0);
  }
  key() { return this.at0?.[0]; }
  actor(key, o) { if (o === null) { this.actors.delete(key); return null; } let a = this.actors.get(key); if (!a && o) { a = new Actor(this, o); this.actors.set(key, a); } else if (a && o) Object.assign(a, o); return a; }
  /** A weight or balloon: { n, hook, x, y, z }: hangs on a hook, or lies at a place; held: at the finger. */
  loadOf(key, o) { if (o === null) { this.loads.delete(key); return null; } let q = this.loads.get(key); if (!q) { q = { n: 1, hook: null, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, a: 0, w: 0, held: false, glow: 0, ...o }; this.loads.set(key, q); } else if (o) Object.assign(q, o); return q; }

  /* ---------- where things are ---------- */
  /** A place on the bridge: u along it, up above it, y deep. */
  pos(u, up = 0, y = 0) { const c = Math.cos(this.th), s = Math.sin(this.th), p = this.px; return [p + (u - p) * c + up * s, y, SURF - (u - p) * s + up * c]; }
  tilted(u, up = 0, y = 0, a = this.th, k = 1) { const P = this.d.P, c = Math.cos(a) * k, s = Math.sin(a) * k, [x, yy, z] = this.pos(u, up, y); P[0] = x; P[1] = yy; P[2] = z; P[3] = c; P[4] = 0; P[5] = -s; P[6] = 0; P[7] = k; P[8] = 0; P[9] = s; P[10] = 0; P[11] = c; return P; }
  pose(x, y, z, a = 0, k = 1, yaw = 0) { const P = this.d.P, c = Math.cos(a) * k, s = Math.sin(a) * k, u = Math.cos(yaw), v = Math.sin(yaw); P[0] = x; P[1] = y; P[2] = z; P[3] = c * u; P[4] = v * k; P[5] = -s * u; P[6] = -c * v; P[7] = u * k; P[8] = s * v; P[9] = s; P[10] = 0; P[11] = c; return P; }
  spot(x, y, z) { return this.d.spot(x, y, z); }
  at(sx, sy, depth = 0) {
    const { eye: E, look: L, fov } = this.cam, [W, H] = this.size(), f = [L[0] - E[0], L[1] - E[1], L[2] - E[2]], n = Math.hypot(...f);
    for (let i = 0; i < 3; i++) f[i] /= n;
    const m = Math.hypot(f[1], f[0]), r = [f[1] / m, -f[0] / m, 0], u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]], t = Math.tan(fov / 2), a = ((sx / W) * 2 - 1) * t * (W / H), b = (1 - (sy / H) * 2) * t;
    const v = [0, 1, 2].map((i) => f[i] + r[i] * a + u[i] * b), k = (depth - E[1]) / v[1];
    return [E[0] + v[0] * k, E[2] + v[2] * k];
  }
  /** How many px one square is, at the bridge. */
  get unit() { return this.view.H / (2 * this.view.half); }

  /* ---------- the camera ---------- */
  layout() {
    const [W, H] = this.size(), up = W < H * 1.02, wide = this.room?.wide ?? 8.45, D = 21, half = Math.max(this.room?.tall ?? 4.7, (wide * H) / W);
    this.shape = `${W}x${H}`; this.up = up;
    this.view = { W, H, D, half, up, foot: 0, ez: up ? 3.9 : 3.0, lz: (this.room?.lz ?? (up ? -0.9 : -0.55)) };
  }
  camera(dt) {
    const [W, H] = this.size();
    if (this.shape !== `${W}x${H}`) this.layout();
    const V = this.view;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const k = 1 - Math.exp(-dt * 2), ax = this.calm ? 0 : Math.sin(this.t * 0.2) * 0.5 + (this.eyeX || 0);
    this.lean[0] += (ax - this.lean[0]) * k; this.lift += ((this.high || 0) - this.lift) * k; this.zoomed = (this.zoomed || 0) + ((this.zoom || 0) - (this.zoomed || 0)) * k;
    const sh = this.calm ? 0 : this.shake * 0.16, sx = Math.sin(this.t * 41) * sh, sz = Math.cos(this.t * 37) * sh, half = V.half * (1 - this.zoomed) + this.lift * 0.55;
    this.cam = { eye: [this.lean[0] + sx, -V.D, V.ez + this.lift + sz], look: [this.lean[0] * 0.25 + sx, 0, V.lz + this.lift * 0.9 + sz], up: [0, 0, 1], fov: 2 * Math.atan(half / Math.hypot(V.D, V.ez - V.lz)) };
  }

  /* ---------- one picture ---------- */
  frame(dt, ms = 16) {
    if (!this.at0) return false;
    if (this.d.lost) { this.revive(); if (this.d.lost) return false; }
    dt = Math.min(dt, 0.06); this.kept = (this.kept || 0) + dt;
    if (this.quiet && (this.skipped = !this.skipped)) return true;
    dt = Math.min(0.06, this.kept); this.kept = 0; this.dt = dt; this.t += dt;
    for (let i = this.soon.length - 1; i >= 0; i--) if ((this.soon[i].s -= dt) <= 0) { const q = this.soon[i]; this.soon.splice(i, 1); q.f(); }
    this.tick?.(dt);
    for (const a of this.actors.values()) a.move(dt);
    for (const q of this.loads.values()) this.swing(q, dt);
    this.juice(dt); this.camera(dt); this.photos();
    const ok = this.show();
    if (!this.quiet) this.pace(ms);
    return ok;
  }
  show() {
    if (!this.at0 || this.d.lost) return false;
    const [w, h] = this.size();
    if (this.shape !== `${w}x${h}`) this.camera(0);
    if (this.d.now?.key !== this.key()) this.d.place(...this.at0);
    const S1 = [2, 1.6, 1.3, 1.05, 0.85, 0.7];
    this.d.resize(w, h, this.quiet ? Math.min(1, S1[this.sharp]) : Math.min(window.devicePixelRatio || 1, S1[this.sharp]));
    return this.d.frame(this, this.cam);
  }
  photos() { const c = this.cards.shift(); if (c) c(); }

  /* ---------- weights ---------- */
  /** Where a hook is now. */
  hookAt(i) { return this.pos(i * GAP, -0.5, DEEP); }
  swing(q, dt) {
    if (q.hook != null && !q.held) {
      const up = q.n < 0, [x, y, z] = up ? this.pos(q.hook * GAP, 0, 1.12) : this.hookAt(q.hook), k = 1 - Math.exp(-dt * 16);
      const vx = dt ? (x - (q.hx ?? x)) / dt : 0; q.hx = x;
      q.w += (-26 * q.a - 1.5 * q.w - vx * 1.6) * dt; q.a += q.w * dt; // it swings
      q.x += (x - q.x) * k; q.y += (y - q.y) * k; q.z += (z - q.z) * k;
      return;
    }
    q.hx = null; q.w += (-40 * q.a - 5 * q.w) * dt; q.a += q.w * dt;
    const k = 1 - Math.exp(-dt * (q.held ? 26 : 9)), was = q.x;
    q.x += (q.tx - q.x) * k; q.y += (q.ty - q.y) * k; q.z += (q.tz - q.z) * k;
    if (q.held && dt) q.w -= ((q.x - was) / dt) * dt * 2.2;
  }

  /* ---------- drawing it all ---------- */
  draw(d) {
    const { t, th } = this;
    // the post, and the bridge on it
    d.model(this.pose(this.px, 0, SURF - 0.32), postParts(this.plank, 2.55, this.wheels));
    if (this.wheels) d.model(this.pose(0, 0, SEA + 0.06), RAILS);
    const B = this.tilted(0); d.model(B, bridgeParts(this.plank)); if (this.hooks) d.model(B, HOOKS);
    // the line where it will come to rest
    if (this.aim) { const { a, c } = this.aim, C = Math.cos(a), N = Math.sin(a), Q = this.pose(0, 0, 0).slice(); Q[0] = Q[1] = Q[2] = 0; for (let i = 0; i < 25; i++) { const u = -HALF - 0.2 + (i * (2 * HALF + 0.4)) / 24 - this.px; d.later.push({ P: Q, q: { ...orb(this.px + u * C, -1.42, SURF - 0.05 - u * N, 0.1, c, GL), hot: 0.7 } }); } }
    for (const q of this.loads.values()) this.drawLoad(d, q);
    if (this.starAt) this.drawStar(d, this.starAt);
    for (const a of this.actors.values()) this.drawActor(d, a);
    if (this.gull) this.drawGull(d, this.gull);
    if (this.cloud) this.drawCloud(d, this.cloud);
    this.paint?.(d, this);
    void t; void th;
  }
  drawLoad(d, q) {
    const glow = q.glow ? 0.18 + 0.14 * Math.sin(this.t * 7) : q.held ? 0.05 : 0, k = q.k || 1;
    if (q.n < 0) { // a balloon on a string: the string starts where it hangs
      const n = -q.n, long = q.hook != null && !q.held ? 2.5 + n * 0.1 : q.held ? 0.5 : 0.75, sway = Math.sin(this.t * 1.3 + q.n + (q.hook || 0)) * 0.05 + q.a * 0.4, bx = q.x + Math.sin(sway) * long, bz = q.z + Math.cos(sway) * long, r = 0.52 + n * 0.09;
      d.model(this.pose(q.x, q.y, q.z, sway), [rod(0, 0, long / 2, 0.02, long / 2, '#ffffff', G)]);
      d.model(this.pose(bx, q.y, bz + r * 1.2, sway * 0.6, k), balloon(n), k, glow); return;
    }
    const hung = q.hook != null && !q.held, rope = hung ? 0.14 : 0, a = q.a;
    d.model(this.pose(q.x + Math.sin(-a) * rope, q.y, q.z - rope + (hung ? 0.06 : 0), -a, k), weight(q.n), k, glow);
  }
  drawActor(d, a) {
    if (a.hide) return;
    const { t } = this, c = Math.cos(a.tilt), s = Math.sin(a.tilt), P = d.A, yaw = a.who === 'me' ? Math.PI : a.yaw, sy = Math.sin(yaw), cy = Math.cos(yaw);
    const shake = a.hold ? Math.sin(t * 26 + a.ph) * 0.035 : 0, j = a.jump, hop = a.hop ? Math.abs(Math.sin(t * 6 + a.ph)) * a.hop : 0;
    if (a.roll) return this.drawBall(d, a);
    const X = [-cy, sy, 0], Y = [-sy, -cy, 0], tilt = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
    [...[a.x + shake, a.y, a.z + hop + (a.wet ? -0.62 * a.k : 0)], ...tilt(X), ...tilt(Y), ...tilt([0, 0, 1])].forEach((v, i) => { P[i] = v; });
    if (a.wet) { P[2] += Math.sin(t * 3 + a.ph) * 0.06; d.model(this.pose(a.x, a.y, SEA + 0.1 + Math.sin(t * 3 + a.ph) * 0.05, Math.sin(t * 2 + a.ph) * 0.08, a.k * 1.15), FLOAT, a.k * 1.15); }
    const breathe = a.sit === 'sleep' ? 0.1 + 0.08 * Math.sin(t * 1.6) : 0;
    drawRunner(d, a.who, P, { t: t + a.ph, step: a.step, still: a.still, wave: Math.max(a.wave, a.hold ? 0.8 : 0), dance: a.dance, sit: a.sit ? 1 : 0, dizzy: a.dizzy, k: a.k, flat: Math.max(a.flat, breathe), pic: a.pic, air: j ? 1 : 0, up: j ? 1 - (2 * j.t) / j.dur : 0, flip: j?.flip ? smooth(j.t / j.dur) * j.flip : 0 });
    const high = (a.tall || (a.who === 'me' ? a.pic?.h || 1.62 : 1.5)) * a.k;
    if (a.hat && !j?.flip) { const H = hatById[a.hat], up = a.who === 'me' ? high * (a.pic?.top ?? 0.93) : HEAD[a.who] ? HEAD[a.who] * a.k : high * 0.99, z = up + (a.still < 0.6 ? Math.abs(Math.sin(a.step * Math.PI)) * 0.05 : 0); if (H) { const Q = d.Q[0], hk = a.k * (a.who === 'me' ? 1.05 : 1); Q.set(P); for (let i = 0; i < 3; i++) { Q[i] += P[9 + i] * z; for (const e of [3, 6, 9]) Q[e + i] *= hk; } if (a.who === 'me') Q[1] -= 0.02; d.model(Q, H.parts, hk); } }
    const top = high + (a.pack != null ? 0.42 : 0);
    if (a.pack != null && !j?.flip) { const Q = d.Q[0], z = (HEAD[a.who] ? HEAD[a.who] * a.k : high * 0.97) + (a.still < 0.6 ? Math.abs(Math.sin(a.step * Math.PI)) * 0.05 : 0); Q.set(P); for (let i = 0; i < 3; i++) Q[i] += P[9 + i] * z; d.model(Q, PARCEL); }
    if (a.pips) this.label(d, `d${a.pips}`, a.x + s * (top + 0.36), a.y - 0.1, a.z + hop + c * (top + 0.4), 0.86);
    if (a.sit === 'sleep') for (let i = 0; i < 2; i++) { const u = (t * 0.4 + i / 2) % 1; this.label(d, '💤', a.x + 0.35 + u * 0.5, a.y - 0.2, a.z + high * 0.75 + u * 0.9, 0.34 * Math.sin(u * Math.PI) + 0.05); }
    if (a.glow) { const u = 0.5 + 0.5 * Math.sin(t * 6); d.model(this.pose(a.x, a.y, a.z + 0.05), [ring(0, 0, 0, 0.62 * a.k + 0.05 * u, '#ffd23f', 0.3, GL)], 1, 0.5); d.model(this.pose(a.x, a.y - 0.2, a.z + high + 0.95 + 0.14 * u), ARROW, 1, 0.4); }
    return undefined;
  }
  drawBall(d, a) { const r = rollR[a.who], up = a.u != null ? r : r, s = Math.sin(a.tilt), c = Math.cos(a.tilt); a.spin = (a.spin || 0) + (a.vx * (this.dt || 0)) / r; d.model(this.pose(a.x + s * up, a.y, a.z + c * up + (a.hop ? Math.abs(Math.sin(this.t * 6)) * a.hop : 0), a.spin), BALL[a.who]); if (a.pips) this.label(d, `d${a.pips}`, a.x, a.y - 0.1, a.z + r * 2 + 0.42, 0.86); if (a.glow) d.model(this.pose(a.x, a.y - 0.2, a.z + r * 2 + 0.9 + 0.1 * Math.sin(this.t * 6)), ARROW, 1, 0.4); }
  /** A small picture that always looks at you. */
  label(d, name, x, y, z, w) { d.later.push({ P: Float64Array.from(this.pose(x, y, z)), q: { m: 'pic', p: [0, 0, 0], s: [w / 2, 1, w / 2], c: '#ffffff', pic: name, mat: MAT.pic, hot: 0.5 } }); }
  drawStar(d, q) {
    const { t } = this, [x, y, z] = q.got ? q.now || q.from : [...this.pos(q.x, 0, -0.62)].map((v, i) => (i === 2 ? v + 2.15 + Math.sin(t * 2.4) * 0.09 : v)), a = q.got ? t * 9 : Math.sin(t * 1.6) * 0.5, k = q.k ?? 1;
    if (k <= 0.02) return;
    d.model(this.pose(x, y, z, 0, k, a), STAR, k, 0.25 + 0.1 * Math.sin(t * 4));
  }
  drawGull(d, g) {
    const { t } = this, F = Math.sin(t * (g.fly ? 15 : 3)) * (g.fly ? 0.7 : 0.05) + (g.fly ? 0 : -0.9), k = 1.25;
    d.model(this.pose(g.x, g.y, g.z, g.fly ? 0 : this.th, k), GULL.body, k);
    for (const s of [-1, 1]) { const P = this.pose(g.x, g.y, g.z + 0.42 * k, s * -F, k); if (s < 0) for (let i = 3; i < 6; i++) P[i] = -P[i]; const Q = d.Q[1]; Q.set(P); for (let i = 0; i < 3; i++) Q[i] += 0; d.model(Q, GULL.wing.map((q) => q), k); }
  }
  drawCloud(d, c) { const k = c.k ?? 1, u = c.puff || 0; d.model(this.pose(c.x, c.y ?? 0, c.z + Math.sin(this.t * 1.7) * 0.06, c.a || 0, k * (1 + 0.1 * u)), CLOUD, k); d.model(this.pose(c.x, c.y ?? 0, c.z + Math.sin(this.t * 1.7) * 0.06, c.a || 0, k * (1 + 0.1 * u)), cheeks(u), k); }

  /* ---------- sparks, at a place ---------- */
  pop3(x, y, z, c = '#ffd23f', n = 14) { this.burst(n, (i) => ({ x: x + rnd(0.3), y: y - 0.2, z: z + rnd(0.2), vx: rnd(2.8), vz: rnd(4.6, 1), g: 8, s: rnd(0.16, 0.08), c: i % 3 ? c : '#ffffff', k: i % 4 === 0 ? 2 : 0, r: rnd(3), vr: rnd(8), life: rnd(0.9, 0.5) })); }
  twinkle3(x, y, z, c = '#ffd23f', n = 12) { this.burst(n, () => ({ x: x + rnd(0.3), y: y - 0.3, z: z + rnd(0.3), vx: rnd(2.6), vz: rnd(3, -1.6), g: 2, s: rnd(0.22, 0.1), s1: 0.03, c: Math.random() < 0.6 ? c : '#ffffff', k: 2, r: rnd(3), vr: rnd(5), life: rnd(0.8, 0.4) })); }
  dust(x, y, z, n = 5) { this.burst(n, () => ({ x: x + rnd(0.2), y: y + rnd(0.2), z: z + 0.05, vx: rnd(1.1), vz: rnd(0.8, 0.1), drag: 2.5, s: 0.09, s1: rnd(0.24, 0.14), a: 0.5, c: '#ffffff', life: rnd(0.45, 0.28) })); }
  splashAt(x, y, k = 1) { this.burst(Math.round(26 * k), () => ({ x: x + rnd(0.5 * k), y: y + rnd(0.4), z: SEA + 0.1, vx: rnd(2.6), vy: rnd(1), vz: rnd(6.4 * k, 2), g: 11, s: rnd(0.2, 0.09), s1: 0.05, c: pick(['#ffffff', '#d5f1ff', '#a8dcfa']), life: rnd(0.95, 0.5) })); this.burst(14, (i) => { const a = (i / 14) * TAU; return { x: x + Math.cos(a) * 0.4, y: y + Math.sin(a) * 0.3, z: SEA + 0.12, vx: Math.cos(a) * 3, vy: Math.sin(a) * 1.6, drag: 2, s: 0.17, s1: 0.08, c: '#ffffff', a: 0.9, life: 0.6 }; }); }
  party(n = 90) { this.burst(n, (i) => ({ x: rnd(7), y: rnd(1.5, -2), z: rnd(5.5, 3.2), vx: rnd(1.4), vz: rnd(0.4, -1.4), g: 1.6, drag: 0.5, s: rnd(0.18, 0.1), s1: 0.1, c: HUES[i % 7], k: i % 3 === 0 ? 2 : 1, r: rnd(3), vr: rnd(7), life: rnd(3, 1.6) })); }
  hearts3(x, y, z, n = 6) { this.burst(n, () => ({ x: x + rnd(0.5), y: y - 0.3, z: z + rnd(0.2), vx: rnd(0.8), vz: rnd(2, 0.8), s: rnd(0.28, 0.16), s1: 0.12, c: pick(['#ff4d7d', '#ff8fb0', '#ffb3d0']), k: 5, life: rnd(1.4, 0.8) })); }
  blow(dir, k) { // streaks of wind, coming down on that side
    if (Math.random() < 0.55 * k) this.bit({ x: dir * rnd(5.4, 2.6), y: rnd(0.6), z: 2.4, vx: rnd(0.5), vz: -7, s: 0.07, s1: 0.05, c: '#ffffff', a: 0.75, k: 0, life: 0.42 });
    if (Math.random() < 0.2 * k) this.bit({ x: dir * rnd(5.4, 3), y: rnd(0.6), z: 2.2, vx: rnd(1.2), vz: -4.6, s: 0.13, s1: 0.1, c: pick(['#ff9a3c', '#ffd23f', '#8fd05c']), k: 1, r: rnd(3), vr: rnd(6), life: 0.7 });
  }
}
const STAR = [star(0, 0, 0, 0.42, '#ffcf2a', G), orb(-0.12, -0.33, 0.13, [0.07, 0.03, 0.1], '#ffffff', GL)];
const ARROW = [box(0, 0, 0.24, 0.1, 0.09, 0.17, '#ffd23f', GL), { m: 'cone', p: [0, 0, -0.06], s: [0.27, 0.12, 0.17], c: '#ffd23f', mat: GL, turn: [1, Math.PI] }];
/** How high the top of the head is, where it isn't at the usual height (for hats). */
const HEAD = { bunny: 1.12, longneck: 1.5, unicorn: 1.2, elephant: 1.3, lion: 1.4 };
export { Actor, TOP, SEA, EDGE, STEP, LEAN, HATS, INK, ball, drawRunner };
