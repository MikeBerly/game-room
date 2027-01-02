/*
 * roll3-play.js — the 3D worlds of Roll Along on the screen: moves the ball (roll3-sim.js), draws the picture
 * (roll3-draw.js), and makes the sparks, the flying blocks and the sounds. The menus, the saving and the win screen
 * are in roll.js.
 *
 *   canPlay3()                               can this device draw it?
 *   const st = new Stage(box, { audio, calm })   puts its canvas at the back of the box; throws if it can't
 *   st.start(def, { ball, trail, help })     builds a level, ball at the start; gives the run
 *   st.preview(def, { from, to, part })      flies along a level (behind the menu), or round and round one piece of it;
 *                                            part: how much of the height the picture gets (the road maker is below it)
 *   st.move(dt, go, ev)                      steers and rolls; ev(name, data) hears what happens
 *   st.draw(dt, { ghosts, mates })           one picture (ghosts: see-through balls; mates: balls of others rolling along, { x, y, z, color, near })
 *   st.over(ctx, w, h, { ... })              what goes on top: the hat, names, how far along, coins flying to the purse
 *   st.finger()                              where the ball is on the screen: { x, y, r }
 *   st.fade                                  0 to 1: how white the picture is (between two worlds)
 *   st.stop()                                lets go of everything
 */
import { Draw, Camera } from './roll3-draw.js';
import { buildLevel } from './roll3-build.js';
import { newRun, step, shove, STEP } from './roll3-sim.js';
import { setPose, ball as part, box, cyl, MAT } from './roll3-things.js';
import { PAINTS, HUES } from './roll3-tricks.js';
import { themeOf } from './roll3-themes.js';
import { paintBall } from './roll3-balls.js';
import { R, clamp, lerp, smooth } from './roll3-road.js';
import { Sounds } from './roll3-sound.js';

const TAU = Math.PI * 2, rnd = (a = 1, b = -a) => b + Math.random() * (a - b);
const PARTY = ['#ff6b4a', '#ffd23f', '#3fa7ff', '#2ec27e', '#ff5fa2', '#8a5cff'];
const DUST = { toy: '#f6dfb8', sweet: '#fff0f8', snow: '#ffffff', bots: '#e8e4f0', space: '#9fd8ff', dino: '#f3dfae', dream: '#ffffff', dragon: '#ffc58a' };
const SHARP = [2, 1.6, 1.3, 1.05, 0.85, 0.7]; // dots per px, from the sharpest picture to the fastest
const FALL = 18;

let can = null;
export function canPlay3() {
  if (can == null) {
    try {
      const g = document.createElement('canvas').getContext('webgl2');
      can = !!g;
      g?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { can = false; }
  }
  return can;
}

/** Over the finish line the ball goes on by itself: into the blocks, then it stops. */
export function homeStretch(run, wonAt, hitAt) {
  const on = hitAt == null ? run.clock - wonAt < 3.5 : run.clock - hitAt < 0.35;
  return { x: on ? clamp(-run.x * 0.6, -0.8, 0.8) : 0, y: on ? 1 : 0, brake: !on };
}

export class Stage {
  constructor(host, { audio = () => null, calm = false, sharp = 0 } = {}) {
    Object.assign(this, { host, calm, snd: new Sounds(audio), cam: new Camera(), track: null, run: null, def: null, fly: null, ballId: null });
    this.bits = []; this.pieces = []; this.coins2d = []; this.marks = []; this.flakes = null;
    this.M = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    this.sharp = clamp(sharp, 0, SHARP.length - 1); this.slowest = SHARP.length; this.ms = 16; this.frames = 0;
    this.make();
  }
  make() {
    this.cv = document.createElement('canvas');
    this.cv.className = 'roll3-canvas';
    this.cv.setAttribute('aria-hidden', 'true');
    this.host.prepend(this.cv);
    this.fill(this.part || 1);
    try { this.d = new Draw(this.cv); } catch (e) { this.cv.remove(); throw e; }
  }
  /** The iPad took the drawing away (it does that to apps in the background): start again with a new canvas. */
  revive() {
    const now = performance.now();
    if (now - (this.triedAt || -9e9) < 1000) return;
    this.triedAt = now;
    this.cv.remove();
    try { this.make(); } catch { return; }
    if (this.track) this.d.load(this.track);
    const id = this.ballId;
    this.ballId = null;
    if (id) this.wear(id);
  }
  stop() { this.snd.stop(); this.d.dispose(); this.cv.remove(); this.track = this.run = null; }
  wear(id) { if (id !== this.ballId) { this.ballId = id; this.d.setBall(paintBall(id)); } }

  /* ---------- starting ---------- */
  load(def) {
    if (this.def === def && this.track) return;
    this.def = def;
    this.track = buildLevel(def, themeOf(def));
    this.d.load(this.track);
    this.flakes = null;
  }
  start(def, { ball = '#ff6b4a', trail = '', help = false } = {}) {
    this.fill(1);
    this.load(def);
    this.wear(ball);
    this.trail = ball === 'fire' && !trail ? 'fire' : trail;
    const run = this.run = newRun(this.track);
    run.help = help;
    Object.assign(this, { fly: null, left: 0, slow: 0, wipe: 0, popAt: 0, flat: 0, wonAt: null, hitAt: null, idle: 0, trailT: 0, hue: 0, dustT: 0, windAt: -9, asked: new Set(), heard: new Map(), frames: 0 });
    this.bits.length = this.pieces.length = this.coins2d.length = this.marks.length = 0;
    // (a level that ran smoothly: try a sharper picture next time)
    if (this.easy && this.sharp > 0 && this.sharp - 1 < this.slowest) this.sharp--;
    this.easy = false;
    this.face();
    this.cam.snap();
    this.cam.shake = 0;
    const [w, h] = this.size();
    this.cam.follow(run, 0, w, h, this.calm);
    if (!this.calm) this.cam.pull = 7; // (starts far back, and comes in)
    this.look();
    return run;
  }
  /** Out of the rainbow ring and straight into this level: already rolling. */
  dash(v = 9) {
    const run = this.run, b = run.ball, f = this.track.main.at(run.s);
    Object.assign(b, { x: f.x + f.nx * R, y: f.y + f.ny * R, z: f.z + f.nz * R, vx: f.tx * v, vy: f.ty * v, vz: f.tz * v });
    run.started = true;
    this.cam.pull = 0;
  }
  /** Behind the menu: glides along the level by itself. */
  preview(def, { from = 5, to = 0, part = 1 } = {}) {
    this.load(def);
    this.run = newRun(this.track);
    this.fly = { s: from, from, to: to || this.track.finish, near: part < 1 };
    this.fill(part);
    this.wipe = 0;
    this.bits.length = this.pieces.length = this.coins2d.length = 0;
    this.cam.snap();
    this.snd.hush();
  }
  size() { return [this.host.clientWidth || innerWidth, Math.round((this.host.clientHeight || innerHeight) * (this.part || 1))]; }
  fill(part) { this.part = part; this.cv.style.height = part < 1 ? `${part * 100}%` : ''; }
  /** Turns the ball so its picture faces you. */
  face() { const f = this.track.main.at(this.run.s); this.M = [f.rx, f.ry, f.rz, f.tx, f.ty, f.tz, f.nx, f.ny, f.nz]; }

  /* ---------- rolling ---------- */
  move(dt, go, ev = () => {}) {
    const run = this.run;
    if (!run || this.fly) return;
    if (this.slow > 0) { this.slow -= dt; dt *= lerp(1, 0.3, smooth(this.slow / 0.4)); } // slow motion, just for the big smash
    this.left = Math.min(0.055, this.left + dt);
    let { x, y } = go;
    run.free = !!go.free;
    run.brake = !!go.brake;
    if (run.state === 'won') {
      ({ x, y, brake: run.brake } = this.last(run));
      run.free = false;
    } else if (go.push) shove(run, go.push[0], go.push[1]);
    const busy = Math.abs(go.x) + Math.abs(go.y) > 0.05 || go.push || run.wait || run.mode !== 'roll' || Math.hypot(run.ball.vx, run.ball.vy, run.ball.vz) > 1.6;
    this.idle = busy || run.state !== 'play' ? 0 : this.idle + dt;
    const hear = (n, d) => { this.hear(n, d); ev(n, d); };
    while (this.left >= STEP) {
      this.left -= STEP;
      step(run, x, y, hear);
      this.turn(STEP);
    }
    if (run.state === 'play') this.ask(ev);
    this.around();
  }
  /** The colour of the dust here. */
  get dust() { return DUST[this.def.theme]; }
  /** Which way the ball goes after the finish. */
  last(run) { return homeStretch(run, this.wonAt, this.hitAt); }
  /** Turns the ball's picture as it rolls. */
  turn(dt) {
    const b = this.run.ball, w = Math.hypot(b.wx, b.wy, b.wz), M = this.M;
    if (w < 0.01) return;
    const a = w * dt, c = Math.cos(a), s = Math.sin(a), x = b.wx / w, y = b.wy / w, z = b.wz / w;
    for (let i = 0; i < 9; i += 3) {
      const p = M[i], q = M[i + 1], r = M[i + 2], d = (p * x + q * y + r * z) * (1 - c);
      M[i] = p * c + (y * r - z * q) * s + x * d; M[i + 1] = q * c + (z * p - x * r) * s + y * d; M[i + 2] = r * c + (x * q - y * p) * s + z * d;
    }
    // (tiny mistakes add up: keep the three directions square)
    const n = (i) => { const m = Math.hypot(M[i], M[i + 1], M[i + 2]) || 1; M[i] /= m; M[i + 1] /= m; M[i + 2] /= m; };
    n(0);
    const e = M[0] * M[3] + M[1] * M[4] + M[2] * M[5];
    for (let i = 0; i < 3; i++) M[3 + i] -= e * M[i];
    n(3);
    M[6] = M[1] * M[5] - M[2] * M[4]; M[7] = M[2] * M[3] - M[0] * M[5]; M[8] = M[0] * M[4] - M[1] * M[3];
  }
  /** Number doors and painted gates: says what to look for as the ball comes near. */
  ask(ev) {
    const run = this.run;
    for (const th of this.track.things) {
      const q = th.quiz;
      if (!(q || th.gate) || run.road !== th.road || this.asked.has(th) || run.D[th.slots[0]]) continue;
      const d = th.s - run.s;
      if (d < 1 || d > (q ? 20 : th.ask)) continue;
      this.asked.add(th);
      if (q) ev('ask', { want: q.opts[q.ok], opts: q.opts, sum: q.sum }); else ev('gate', { want: th.gate, hint: th.hint });
    }
  }

  /* ---------- what happens ---------- */
  hear(name, d) {
    const run = this.run, b = run.ball, S = this.snd, cam = this.cam;
    if (name === 'coin') {
      S.play('coin');
      this.burst(d, 4, () => ({ vx: rnd(1.6), vy: rnd(1.6), vz: rnd(3, 0.6), s: 0.16, s1: 0.03, c: '#ffe27a', k: 3, life: 0.45, r: rnd(1) }));
      this.toPurse(d);
    } else if (name === 'gem') {
      S.play('gem');
      const c = ['#38e8ff', '#ff6bd6', '#8dff5a'][this.track.gems.indexOf(d) % 3];
      this.burst(d, 30, (i) => { const a = (i / 30) * TAU, v = rnd(5, 3); return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(5, 1), g: 7, drag: 1.5, s: rnd(0.24, 0.12), s1: 0.04, c: i % 3 ? c : '#ffffff', k: i % 3 === 1 ? 10 : 2, r: rnd(3), vr: rnd(6), life: rnd(1.1, 0.7) }; });
    } else if (name === 'check') {
      S.play('check');
      const f = this.track.checks[d]?.f;
      if (f) for (const sg of [-1, 1]) this.party(f, sg * f.hw, 2.8, 16, -sg);
    } else if (name === 'finish') {
      this.wonAt = run.clock;
      S.play('win');
      const f = this.track.main.at(this.track.finish);
      for (const sg of [-1, 1]) for (const h of [0.4, 2.8]) this.party(f, sg * (f.hw + 0.2), h, 34, -sg, 1.5);
    } else if (name === 'land') {
      S.play('land', d);
      this.flat = Math.max(this.flat, clamp(d / 18, 0, 0.6));
      if (d > 7) cam.shake = Math.max(cam.shake, clamp((d - 6) / 14, 0, 0.6));
      this.ring(10 + Math.min(12, d), clamp(d / 8, 0.6, 1.8));
    } else if (name === 'knock') { S.play('knock', d); if (d > 5) cam.shake = Math.max(cam.shake, 0.35); if (d > 3) this.stars(5); }
    else if (name === 'bump') { S.play('bump'); this.stars(9); cam.shake = Math.max(cam.shake, 0.25); }
    else if (name === 'squash') { S.play('squash'); cam.shake = 0.9; this.stars(12); }
    else if (name === 'fall') S.play('fall');
    else if (name === 'respawn' || name === 'redo') { S.play('respawn'); this.popAt = run.clock; this.wipe = 1; cam.snap(); this.face(); this.asked.clear(); this.flat = 0; this.pieces = this.pieces.filter((p) => p.t > 0); this.burst(b, 16, (i) => ({ vx: Math.cos(i * 0.4) * 2.4, vy: Math.sin(i * 0.4) * 2.4, vz: 0.6, s: 0.2, s1: 0.02, c: '#ffffff', k: 3, life: 0.6 })); }
    else if (name === 'smash') this.smash(d);
    else if (name === 'boom') { S.play('boom'); cam.shake = 1; this.burst(b, 34, () => { const v = Math.hypot(b.vx, b.vy, b.vz) || 1, q = rnd(7, 1); return { vx: (b.vx / v) * q + rnd(2), vy: (b.vy / v) * q + rnd(2), vz: (b.vz / v) * q + rnd(1.4), drag: 2.2, s: rnd(0.35, 0.2), s1: rnd(1.1, 0.6), a: 0.85, c: Math.random() < 0.3 ? '#ffd27a' : '#ffffff', k: 11, life: rnd(1.1, 0.6) }; }); }
    else if (name === 'spring') { S.play('spring'); this.ring(14, 1.2); }
    else if (name === 'boost') { S.play('boost'); this.burst(b, 12, () => ({ vx: -b.vx * 0.2 + rnd(1.5), vy: -b.vy * 0.2 + rnd(1.5), vz: rnd(2, 0.3), s: 0.2, s1: 0.04, c: '#ffb03a', k: 3, life: 0.5 })); }
    else if (name === 'wind') { if (run.clock - this.windAt > 0.7) { S.play('wind'); this.windAt = run.clock; } }
    else if (name === 'hoop') { S.play('hoop'); for (let i = 0; i < 5; i++) this.toPurse({ x: b.x + rnd(0.8), y: b.y + rnd(0.8), z: b.z + rnd(0.8) }, i * 0.06); this.stars(10); }
    else if (name === 'crack') { S.play('crack'); this.burst({ x: b.x, y: b.y, z: b.z - R }, 5, () => ({ vx: rnd(1.4), vy: rnd(1.4), vz: rnd(2, 0.4), g: 9, s: 0.09, c: this.track.theme.pal.crack, k: 1, r: rnd(3), vr: rnd(8), life: 0.6 })); }
    else if (name === 'topple') S.play('topple', d.topples);
    else if (name === 'right') { S.play('right'); this.burst(d, 26, () => ({ vx: rnd(4), vy: rnd(4), vz: rnd(6, 1), g: 8, s: rnd(0.26, 0.14), c: PARTY[Math.floor(Math.random() * 6)], k: 2, r: rnd(3), vr: rnd(7), life: rnd(1.2, 0.8) })); }
    else if (name === 'num') { S.play('num', d); this.stars(8); }
    else if (name === 'key') { S.play('key'); this.stars(14); }
    else if (name === 'chase') { S.play('chase'); cam.shake = 0.7; }
    else if (name === 'tile') { S.play('tile', d); const low = { x: b.x, y: b.y, z: b.z - R }; this.burst(low, 12, (i) => { const a = (i / 12) * TAU; return { vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, vz: rnd(2, 0.5), g: 4, s: 0.2, s1: 0.05, c: HUES[d % 7], k: 2, r: rnd(3), vr: rnd(5), life: rnd(0.7, 0.45) }; }); }
    else if (name === 'fake') { S.play('fake'); this.ring(10, 0.8); }
    else if (name === 'paint') {
      const c = PAINTS[d][1];
      S.play('paint');
      this.flat = Math.max(this.flat, 0.3);
      this.burst({ x: b.x, y: b.y, z: b.z - R * 0.6 }, 26, (i) => { const a = (i / 26) * TAU, v = rnd(4.4, 1.8); return { vx: Math.cos(a) * v + b.vx * 0.4, vy: Math.sin(a) * v + b.vy * 0.4, vz: rnd(5.5, 2), g: 14, s: rnd(0.2, 0.1), s1: 0.06, c, k: 9, life: rnd(0.8, 0.5) }; });
    } else if (name === 'open') { S.play('open'); this.burst(b, 26, (i) => ({ vx: rnd(4) + b.vx * 0.5, vy: rnd(4) + b.vy * 0.5, vz: rnd(6, 1.5), g: 8, s: rnd(0.24, 0.13), c: i % 3 ? PAINTS[d][1] : '#ffffff', k: 2, r: rnd(3), vr: rnd(7), life: rnd(1.1, 0.7) })); }
    else if (name === 'notyet') S.play('wrong');
    else if (name === 'wings') { S.play('wings'); this.stars(16); }
    else if (name === 'landed') S.play('landed');
    else if (name === 'pop') {
      S.play('pop');
      this.burst(d, 20, () => ({ vx: rnd(5), vy: rnd(5), vz: rnd(5), g: 7, drag: 2, s: rnd(0.2, 0.1), s1: 0.05, c: Math.random() < 0.7 ? d.c : '#ffffff', k: Math.random() < 0.5 ? 1 : 0, r: rnd(3), vr: rnd(9), life: rnd(0.8, 0.45) }));
      for (let i = 0; i < 2; i++) this.toPurse({ x: d.x + rnd(0.4), y: d.y + rnd(0.4), z: d.z }, i * 0.08);
    } else if (name === 'perfect') { S.play('perfect'); this.stars(34); for (let i = 0; i < 12; i++) this.toPurse({ x: b.x + rnd(1), y: b.y + rnd(1), z: b.z + rnd(1, 0) }, i * 0.05); }
    else if (name === 'thud' || name === 'click' || name === 'shut' || name === 'tube' || name === 'tubeOut' || name === 'load' || name === 'wrong' || name === 'caught') S.play(name, d);
  }
  /** Blocks fly: each one goes when its time comes, tumbles, and bounces on the road. */
  smash({ th, list }) {
    const run = this.run, f = th.f, now = run.clock;
    this.snd.play('smash', list.map((q) => q.t - now));
    this.cam.shake = Math.max(this.cam.shake, clamp(0.35 + list.length * 0.03, 0, 1));
    if (th.final && this.hitAt == null) { this.hitAt = now; if (!this.calm) this.slow = 1.15; }
    for (const q of list) {
      if (this.pieces.length > 170) break;
      const P = setPose(new Float64Array(12), f, ...th.where(q.i)), h = th.half(q.i), k = rnd(0.45, 0.15);
      this.pieces.push({ P, look: th.look[q.i], at: q.t, t: 0, f, half: Math.max(0.3, (h[0] + h[1] + h[2]) / 3), life: rnd(3.8, 2.6), v: [q.v[0] * rnd(1.1, 0.75) + rnd(1.1), q.v[1] * rnd(1.1, 0.75) + rnd(1.1), Math.abs(q.v[2]) * rnd(1.4, 0.8) + rnd(2.4, 0.2)], w: [rnd(9), rnd(9), rnd(5)], k: 1, bounce: k });
      this.toPurse({ x: P[0], y: P[1], z: P[2] + 0.4 }, Math.max(0, q.t - now) + Math.random() * 0.35, true);
    }
    const b = run.ball;
    this.burst(b, 16, () => ({ vx: b.vx * 0.3 + rnd(3), vy: b.vy * 0.3 + rnd(3), vz: rnd(4, 0.5), drag: 1.6, s: rnd(0.24, 0.12), s1: 0.5, a: 0.38, c: this.dust, k: 11, life: rnd(0.7, 0.35) }));
  }

  /* ---------- sparks ---------- */
  bit(p, o) { if (this.bits.length < 620) { const q = { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, s: 0.12, c: '#ffffff', a: 1, r: 0, vr: 0, k: 0, life: 0.8, t: 0, g: 0, drag: 0, ...o }; q.s0 = q.s; q.a0 = q.a; q.s1 ??= q.s; this.bits.push(q); } }
  burst(p, n, f) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) this.bit(p, f(i)); }
  stars(n) { const b = this.run.ball; this.burst(b, n, () => ({ vx: rnd(4), vy: rnd(4), vz: rnd(4.5, 0), g: 6, drag: 1, s: rnd(0.24, 0.12), s1: 0.05, c: Math.random() < 0.5 ? '#ffe14a' : '#ffffff', k: 2, r: rnd(3), vr: rnd(8), life: rnd(0.75, 0.45) })); }
  /** A ring of dust round the ball where it lands. */
  ring(n, v) {
    const b = this.run.ball, u = this.run.up, c = this.dust;
    this.burst({ x: b.x - u[0] * R * 0.8, y: b.y - u[1] * R * 0.8, z: b.z - u[2] * R * 0.8 }, n, (i) => { const a = (i / n) * TAU; return { vx: Math.cos(a) * 3 * v + b.vx * 0.3, vy: Math.sin(a) * 3 * v + b.vy * 0.3, vz: rnd(1, 0.2), drag: 3.5, s: 0.14, s1: rnd(0.45, 0.25), a: 0.55, c, k: 11, life: rnd(0.6, 0.35) }; });
  }
  /** Confetti from the side of the road. */
  party(f, x, h, n, side, k = 1) {
    const P = setPose([], f, x, 0, h), p = { x: P[0], y: P[1], z: P[2] };
    this.burst(p, n, (i) => { const v = rnd(4.4, 1) * k * side, a = rnd(5.5, 1.5) * k, u = rnd(3) + 2.4; return { vx: f.rx * v + f.tx * u, vy: f.ry * v + f.ty * u, vz: a, g: 7, drag: 1.1, s: rnd(0.15, 0.09), c: PARTY[i % 6], k: 1, r: rnd(3), vr: rnd(12), life: rnd(1.9, 1.1) }; });
  }
  /** A coin that flies up to the purse. */
  toPurse(p, wait = 0, extra = false) { if (this.coins2d.length < 90) this.coins2d.push({ x: p.x, y: p.y, z: p.z, t: -wait, from: null, extra }); }
  follow(dt) {
    const run = this.run, b = run.ball, kind = this.trail, v = Math.hypot(b.vx, b.vy, b.vz), rolling = b.on && !run.wait && run.mode === 'roll', behind = { x: b.x - (b.vx / (v || 1)) * 0.35, y: b.y - (b.vy / (v || 1)) * 0.35, z: b.z - (b.vz / (v || 1)) * 0.35 };
    if (v < 1 || run.wait || run.mode === 'load') return;
    this.dustT -= dt * v;
    if (rolling && this.dustT <= 0 && v > 5) { // what the road kicks up
      const s = run.seg?.surf, snow = this.def.theme === 'snow';
      this.dustT = snow ? 0.5 : 1.1;
      const low = { x: behind.x - run.up[0] * R * 0.85, y: behind.y - run.up[1] * R * 0.85, z: behind.z - run.up[2] * R * 0.85 };
      if (s === 'ice') this.bit(low, { vx: rnd(0.8), vy: rnd(0.8), vz: rnd(1.2, 0.2), s: 0.13, s1: 0.02, c: '#ffffff', k: 3, life: 0.4 });
      else if (s === 'sticky') this.bit(low, { vx: rnd(1), vy: rnd(1), vz: rnd(2.2, 0.8), g: 9, s: 0.09, c: this.track.theme.pal.sticky || '#8a5230', life: 0.5 });
      else this.bit(low, { vx: b.vx * 0.15 + rnd(0.7), vy: b.vy * 0.15 + rnd(0.7), vz: rnd(snow ? 1.8 : 0.9, 0.2), drag: 2, g: snow ? 3 : 0, s: snow ? 0.12 : 0.1, s1: snow ? 0.2 : 0.3, a: snow ? 0.8 : 0.35, c: this.dust, k: 11, life: rnd(0.55, 0.3) });
    }
    if (run.fast > run.clock && v > 10) this.bit(behind, { vx: b.vx * 0.3 + rnd(0.6), vy: b.vy * 0.3 + rnd(0.6), vz: b.vz * 0.3 + rnd(0.6), s: 0.3, s1: 0.04, a: 0.6, c: Math.random() < 0.5 ? '#ffb03a' : '#ff7a3a', life: 0.32 });
    if (!kind) return;
    this.trailT -= dt;
    if (this.trailT > 0) return;
    this.trailT = { fire: 0.012, comet: 0.012, rainbow: 0.016, sparkle: 0.035, bubbles: 0.07, hearts: 0.085, snow: 0.07, coins: 0.09, gems: 0.09, notes: 0.11, flowers: 0.09 }[kind] ?? 0.06;
    const p = { x: behind.x + rnd(0.16), y: behind.y + rnd(0.16), z: behind.z + rnd(0.16) }, spin = { r: rnd(3), vr: rnd(3) }, float = { vx: rnd(0.4), vy: rnd(0.4), vz: rnd(0.9, 0.3) };
    if (kind === 'fire') this.bit(p, { vz: rnd(1.6, 0.6), s: 0.34, s1: 0.06, a: 0.75, c: Math.random() < 0.5 ? '#ff8a1f' : '#ffd23f', life: 0.42 });
    else if (kind === 'comet') this.bit(p, { s: 0.36, s1: 0.03, a: 0.6, c: Math.random() < 0.3 ? '#ffffff' : '#8fd0ff', life: 0.6 });
    else if (kind === 'rainbow') { this.hue = (this.hue + 1) % 7; const w = (this.hue - 3) * 0.13, d = run.dir, u = run.up, rx = d[1] * u[2] - d[2] * u[1], ry = d[2] * u[0] - d[0] * u[2]; this.bit({ x: behind.x + rx * w, y: behind.y + ry * w, z: behind.z }, { s: 0.15, s1: 0.1, a: 0.95, c: ['#ff5f5f', '#ff9a3c', '#ffd93c', '#4fd46a', '#3fa7ff', '#6a6bff', '#c05cff'][this.hue], k: 11, life: 0.8 }); }
    else if (kind === 'sparkle') this.bit(p, { ...float, ...spin, s: 0.26, s1: 0.03, c: Math.random() < 0.6 ? '#ffe97a' : '#ffffff', k: 3, life: 0.8 });
    else if (kind === 'bubbles') this.bit(p, { ...float, vz: rnd(1.6, 0.8), s: rnd(0.2, 0.09), c: '#ffffff', k: 4, life: 1.2 });
    else if (kind === 'hearts') this.bit(p, { ...float, vz: rnd(1.3, 0.5), r: rnd(0.4), s: rnd(0.24, 0.15), s1: 0.08, c: Math.random() < 0.5 ? '#ff4d8d' : '#ff8fc4', k: 5, life: 1 });
    else if (kind === 'snow') this.bit(p, { ...float, ...spin, vz: rnd(0.4, -0.4), s: rnd(0.24, 0.14), c: '#ffffff', k: 7, life: 1.2 });
    else if (kind === 'coins') this.bit(p, { ...float, vz: rnd(2.6, 1.2), g: 7, s: 0.17, c: '#ffc61a', k: 9, life: 0.8 });
    else if (kind === 'gems') this.bit(p, { ...float, vz: rnd(2, 0.8), g: 5, ...spin, s: 0.18, c: ['#38e8ff', '#ff6bd6', '#8dff5a'][Math.floor(Math.random() * 3)], k: 10, life: 0.9 });
    else if (kind === 'notes') this.bit(p, { ...float, vz: rnd(1.5, 0.8), r: rnd(0.35), s: 0.24, c: PARTY[Math.floor(Math.random() * 6)], k: 8, life: 1.1 });
    else if (kind === 'flowers') this.bit(p, { ...float, ...spin, vz: rnd(0.8, 0.1), s: 0.2, c: ['#ffffff', '#ff8fc4', '#c7a6ff', '#ffb86b'][Math.floor(Math.random() * 4)], k: 6, life: 1.1 });
  }
  /** A painted ball leaves a track on the road. */
  track3() {
    const run = this.run, b = run.ball, D = run.dir, n = [b.nx, b.ny, b.nz], m = this.markAt;
    if (!run.paint || !b.on || run.on || run.mode !== 'roll' || run.wait) return; // (run.on: the thing it rides on)
    if (m && (b.x - m[0]) ** 2 + (b.y - m[1]) ** 2 + (b.z - m[2]) ** 2 < 0.16) return;
    this.markAt = [b.x, b.y, b.z];
    const d = D[0] * n[0] + D[1] * n[1] + D[2] * n[2], f = D.map((c, i) => c - n[i] * d), l = Math.hypot(...f) || 1, [tx, ty, tz] = f.map((c) => c / l), h = -R + 0.008 + Math.random() * 0.006;
    this.marks.push({ P: [b.x + n[0] * h, b.y + n[1] * h, b.z + n[2] * h, ty * n[2] - tz * n[1], tz * n[0] - tx * n[2], tx * n[1] - ty * n[0], tx, ty, tz, ...n], q: cyl(rnd(0.1), 0, 0, rnd(0.34, 0.22), 0.01, PAINTS[run.paint][1], { mat: MAT.gloss }) });
    if (this.marks.length > 110) this.marks.shift();
  }
  /** Moves the sparks and the flying blocks along. */
  drift(dt) {
    const B = this.bits;
    for (let i = B.length - 1; i >= 0; i--) {
      const p = B[i];
      p.t += dt;
      if (p.t >= p.life) { B[i] = B[B.length - 1]; B.pop(); continue; }
      const q = p.drag ? Math.exp(-p.drag * dt) : 1, u = p.t / p.life;
      p.vz -= p.g * dt;
      p.vx *= q; p.vy *= q; p.vz *= q;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      p.s = lerp(p.s0, p.s1, u);
      p.a = p.a0 * (u < 0.5 ? 1 : 1 - smooth((u - 0.5) * 2));
    }
    const clock = this.run.clock, D = this.pieces;
    for (let i = D.length - 1; i >= 0; i--) {
      const p = D[i], P = p.P, v = p.v, f = p.f;
      if (clock < p.at) continue;
      p.t += dt;
      if (p.t > p.life) { D[i] = D[D.length - 1]; D.pop(); continue; }
      p.k = clamp((p.life - p.t) / 0.5, 0.01, 1);
      if (p.rest) continue;
      v[2] -= FALL * dt;
      for (let j = 0; j < 3; j++) P[j] += v[j] * dt;
      const w = Math.hypot(...p.w), a = w * dt, c = Math.cos(a), s = Math.sin(a);
      if (w > 0.05) { const [x, y, z] = p.w.map((q) => q / w); for (let j = 3; j < 12; j += 3) { const l = P[j], m = P[j + 1], n = P[j + 2], d = (l * x + m * y + n * z) * (1 - c); P[j] = l * c + (y * n - z * m) * s + x * d; P[j + 1] = m * c + (z * l - x * n) * s + y * d; P[j + 2] = n * c + (x * m - y * l) * s + z * d; } }
      const dx = P[0] - f.x, dy = P[1] - f.y, dz = P[2] - f.z, h = dx * f.nx + dy * f.ny + dz * f.nz - p.half, side = Math.abs(dx * f.rx + dy * f.ry + dz * f.rz), vn = v[0] * f.nx + v[1] * f.ny + v[2] * f.nz;
      if (h < 0 && h > -0.7 && vn < 0 && side < f.hw + 0.2) { // on the road: bounce, and slow down
        if (vn < -2.5 && Math.random() < 0.25) this.snd.play('clack', clamp(-vn / 9, 0.2, 1));
        for (const [j, n] of [[0, f.nx], [1, f.ny], [2, f.nz]]) { P[j] -= n * h; v[j] = (v[j] - n * vn) * 0.72 - n * vn * p.bounce; }
        p.w = p.w.map((q) => q * 0.62);
        if (vn > -1.2 && Math.hypot(...v) < 0.7) p.rest = true;
      }
    }
  }

  /* ---------- things nearby: their sounds, dust and wind ---------- */
  around() {
    const run = this.run, b = run.ball, t = run.clock, P = this.pose ||= new Float64Array(12);
    let big = 0;
    for (const th of this.track.things) {
      if (th.memory) { // the tiles are shown one by one, each with its note
        const n = th.note(t, run);
        if (n >= 0 && n !== this.heard.get(th)) this.snd.play('shown', [n, clamp(1.3 - Math.hypot(th.f.x - b.x, th.f.y - b.y) / 18, 0.25, 1)]);
        this.heard.set(th, n);
      }
      if (!th.sound && (!th.air || !th.air.on)) continue;
      const dist = Math.hypot(th.f.x - b.x, th.f.y - b.y, th.f.z - b.z);
      if (th.sound === 'rumble') {
        if (dist > th.reach + 16) continue;
        for (const w of th.bodies) { w.pose(t, run, P); big = Math.max(big, 0.75 * (1 - Math.hypot(P[0] - b.x, P[1] - b.y, P[2] - b.z) / 13)); }
      } else if (th.sound === 'chase') { const s = th.chase(t, run); if (s > 0) big = Math.max(big, 1.2 * (1 - Math.abs(run.s - s) / 17)); } else if (dist < 17) {
        const was = this.heard.get(th);
        if (th.press) {
          const v = th.press(t);
          if (v > 0.97 && was !== undefined && was <= 0.97) { this.snd.near(th.sound, dist); if (th.sound === 'stomp' && dist < 12) { this.cam.shake = Math.max(this.cam.shake, 0.55 * (1 - dist / 12)); const f = th.f, c = this.dust; this.burst(f, 12, (i) => { const a = (i / 12) * TAU; return { vx: Math.cos(a) * 4.5, vy: Math.sin(a) * 4.5, vz: rnd(1, 0.2), drag: 3, s: 0.2, s1: 0.5, a: 0.6, c, k: 11, life: 0.5 }; }); } }
          this.heard.set(th, v);
        } else if (th.beat) {
          const n = Math.floor(t / th.beat + (th.o.ph || 0) * 2);
          if (was !== undefined && n !== was) this.snd.near(th.sound, dist);
          this.heard.set(th, n);
        } else if (th.near) {
          const on = th.near(t);
          if (on && was === false) { this.snd.near('bell', dist * 0.7); this.snd.near('toot', dist * 0.7); }
          this.heard.set(th, on);
          if (on && dist < 14) big = Math.max(big, 0.3);
        }
      }
      if (th.air && dist < 26 && th.air.on(t) && Math.random() < 0.45) { // wind you can see
        const { hx, hy, hz, push } = th.air, f = th.f, x = rnd(hx * 0.8), y = rnd(hy * 0.8), z = push[2] > 0 ? rnd(1, 0) : rnd(hz * 0.8, 0.3), Q = setPose(P, f, push[2] > 0 ? x : -Math.sign(push[0]) * hx, y, z), v = push[2] > 0 ? 7 : 6.5;
        this.bit({ x: Q[0], y: Q[1], z: Q[2] }, push[2] > 0 ? { vz: v, s: 0.1, s1: 0.2, a: 0.5, c: '#ffffff', k: 11, life: Math.min(1, hz / v) } : { vx: f.rx * Math.sign(push[0]) * v, vy: f.ry * Math.sign(push[0]) * v, vz: 0, s: 0.1, s1: 0.2, a: 0.5, c: '#ffffff', k: 11, life: (hx * 2) / v });
      }
    }
    this.big = big;
  }

  /* ---------- the picture ---------- */
  /** Things that move but aren't obstacles: flying blocks, fan blades, the lights at a railway. */
  extras(d) {
    this.spread = clamp((this.spread || 0) + (this.run.mode === 'glide' ? 0.09 : -0.12), 0, 1);
    if (this.spread > 0) this.wings(d, this.spread);
    const t = this.run.clock, P = this.pose2 ||= new Float64Array(12), E = this.cam.eye;
    for (const p of this.pieces) if (t >= p.at) for (const q of p.look) d.add(p.P, q, p.k);
    for (const m of this.mates || []) if (!m.near) d.add([m.x, m.y, m.z, 1, 0, 0, 0, 1, 0, 0, 0, 1], part(0, 0, 0, R, m.color, { mat: MAT.gloss }));
    for (const p of this.marks) if ((p.P[0] - E[0]) ** 2 + (p.P[1] - E[1]) ** 2 < 2500) d.add(p.P, p.q);
    for (const th of this.track.things) {
      if (!th.fan && !th.lamps) continue;
      if ((th.cx - E[0]) ** 2 + (th.cy - E[1]) ** 2 + (th.cz - E[2]) ** 2 > 4900) continue;
      setPose(P, th.f);
      const C = this.track.theme.pal;
      if (th.fan) {
        const { p, axis, r } = th.fan, on = th.air.on(t);
        th.turned = (th.turned || 0) + Math.min(0.1, t - (th.turnedAt ?? t)) * (on ? 19 : 2);
        th.turnedAt = t;
        for (let i = 0; i < 4; i++) { const a = th.turned + (i * TAU) / 4, c = Math.cos(a) * r * 0.5, s = Math.sin(a) * r * 0.5; d.add(P, axis === 2 ? { m: 'box', p: [p[0] + c, p[1] + s, p[2]], s: [r * 0.46, r * 0.17, 0.03], c: C.trim, mat: 9, turn: [2, a] } : { m: 'box', p: [p[0], p[1] + c, p[2] + s], s: [0.03, r * 0.46, r * 0.17], c: C.trim, mat: 9, turn: [0, a] }); }
      }
      if (th.lamps) {
        const on = th.near(t), flip = Math.floor(t * 4) % 2;
        for (const [x, y, z] of th.lamps) {
          d.add(P, cyl(x, y, z + 0.9, 0.09, 0.95, '#ffffff'));
          d.add(P, box(x, y, z + 2, 0.55, 0.1, 0.26, '#2b3050'));
          for (const s of [-1, 1]) { const lit = on && (flip ? s > 0 : s < 0); d.add(P, part(x + s * 0.28, y - 0.12, z + 2, 0.19, lit ? '#ff3b30' : '#6a2530'), 1, null, lit ? 0.9 : 0); }
        }
      }
    }
  }
  /** The wings on the ball: they flap, faster on the way up, and lean into the turns. */
  wings(d, k) {
    const run = this.run, b = run.ball, t = run.clock, u = run.up, D = run.dir, r = [D[1] * u[2] - D[2] * u[1], D[2] * u[0] - D[0] * u[2], D[0] * u[1] - D[1] * u[0]];
    const lean = (this.lean = lerp(this.lean || 0, clamp((run.gvx || 0) * 0.06, -0.5, 0.5), 0.12)), c = Math.cos(lean), s = Math.sin(lean), P = this.pose3 ||= new Float64Array(12), beat = Math.sin(t * (9 + clamp(run.gvh || 0, -3, 5)));
    for (let i = 0; i < 3; i++) { P[i] = [b.x, b.y, b.z][i]; P[3 + i] = r[i] * c - u[i] * s; P[6 + i] = D[i]; P[9 + i] = u[i] * c + r[i] * s; }
    if (beat > 0.6 && !this.flapped) this.snd.play('flap');
    this.flapped = beat > 0.6;
    const a = 0.2 + beat * 0.5, ca = Math.cos(a), sa = Math.sin(a);
    for (const sd of [-1, 1]) for (const [L, w, y, z, c] of [[1.5, 0.25, 0.12, 0.06, '#ffffff'], [1.2, 0.23, -0.16, 0.02, '#fff0b8'], [0.82, 0.2, -0.4, -0.02, '#ffd84a']]) {
      const at = 0.36 + L * 0.5 * k; // (feathers of one wing: the longest in front)
      d.add(P, part(sd * at * ca, y, 0.12 + z + at * sa, [L * 0.54 * k, w, 0.08], c, { mat: MAT.gloss, turn: [1, -sd * a] }));
    }
  }
  draw(dt, { ghosts = [], mates = [] } = {}) {
    this.mates = mates;
    if (mates.length) ghosts = ghosts.concat(mates.filter((m) => m.near));
    const run = this.run, [W, H] = this.size();
    if (!run || !this.track) return false;
    if (this.d.lost) { this.revive(); if (this.d.lost) return false; }
    const cam = this.cam, soft = this.calm;
    if (this.fly) { // behind the menu: half as often, and not so sharp
      const F = this.fly, v = F.near ? 7.5 : 4.5;
      this.skip = !F.near && !this.skip;
      this.held = (this.held || 0) + dt;
      if (this.skip) return true;
      dt = Math.min(0.1, this.held); this.held = 0;
      F.s += dt * v;
      const back = F.s > F.to;
      if (back) F.s = F.from;
      const L = this.track.main, f = L.at(F.s), b = run.ball, m = f.seg.surf === 'magnet';
      run.clock += dt; run.s = F.s; run.i = L.index(run.s); run.seg = f.seg; run.x = 0; run.road = 0;
      Object.assign(b, { x: f.x + f.nx * R, y: f.y + f.ny * R, z: f.z + f.nz * R, vx: f.tx * v, vy: f.ty * v, vz: f.tz * v, on: true });
      run.dir = [f.tx, f.ty, f.tz]; run.up = m ? [f.nx, f.ny, f.nz] : [0, 0, 1];
      if (back) cam.snap();
    } else {
      const b0 = run.ball;
      this.track3();
      this.follow(dt * (this.slow > 0 ? 0.4 : 1));
      this.drift(dt * (this.slow > 0 ? 0.4 : 1));
      const note = this.snd.frame(run, this.big);
      if (note >= 0) this.bit({ x: b0.x + rnd(0.3), y: b0.y + rnd(0.3), z: b0.z + 0.5 }, { vx: b0.vx * 0.35 + rnd(0.7), vy: b0.vy * 0.35 + rnd(0.7), vz: rnd(2.4, 1.5), r: rnd(0.35), s: 0.27, s1: 0.2, c: HUES[note % 7], k: 8, life: 1 });
      if (run.mode === 'glide' && Math.random() < 0.6) this.bit({ x: b0.x + rnd(0.7), y: b0.y + rnd(0.7), z: b0.z + rnd(0.4) }, { vz: rnd(0.5), s: 0.2, s1: 0.02, c: Math.random() < 0.6 ? '#ffe97a' : '#ffffff', k: 3, r: rnd(3), life: 0.7 });
    }
    if (this.track.theme.fall === 'snow') this.snow(dt);
    else if (this.track.theme.fall === 'embers') this.embers(dt);
    // the ball drops out of the picture: stay, and watch it go
    if (run.wait > 0) { const b = [run.ball.x, run.ball.y, run.ball.z], k = 1 - Math.exp(-5 * dt); for (let i = 0; i < 3; i++) cam.look[i] += (b[i] - cam.look[i]) * k; this.wipe = smooth((0.3 - run.wait) / 0.26); } else { cam.follow(run, dt, W, H, soft); this.wipe = Math.max(0, this.wipe - dt * 3.4); }
    // how sharp: less so when this iPad can't keep up
    const k = Math.min(window.devicePixelRatio || 1, this.fly && !this.fly.near ? 1 : SHARP[this.sharp]);
    this.d.resize(W, H, k);
    this.look();
    this.flat = Math.max(0, this.flat - dt * 3.2);
    const since = run.clock - this.popAt, pop = this.popAt && since < 0.45 ? 1 + Math.sin(since * 16) * 0.35 * (1 - since / 0.45) - (since < 0.08 ? 0.7 * (1 - since / 0.08) : 0) : 1;
    const bits = this.flakes ? this.bits.concat(this.flakes) : this.bits;
    return this.d.frame(run, cam, { ball: { squash: Math.max(run.ball.squash, this.flat), k: pop, hide: !!this.fly, paint: PAINTS[run.paint]?.[1] }, spin: this.M, ghosts, fx: { bits, pieces: (d) => { if (!this.fly || this.lively) this.extras(d); }, thin: this.thin && ((d) => this.thin(d)) } });
  }
  look() { this.d.fov = this.cam.fov; }
  /** Call once a frame while playing, with how long the last one took: keeps the game smooth. */
  pace(ms) {
    if (this.fly || document.hidden || ms > 250) return false;
    this.frames++;
    this.ms += (ms - this.ms) * 0.04;
    if (this.frames < 90) return false;
    if (this.ms > 21.5 && this.sharp < SHARP.length - 1) { this.sharp++; this.slowest = Math.min(this.slowest, this.sharp - 1); this.frames = 30; this.ms = 17; return true; }
    if (this.frames > 500) this.easy = this.ms < 17.4;
    return false;
  }
  /** Sparks that rise from the lava. */
  embers(dt) {
    const E = this.cam.eye, wrap = (v, m, r) => (v < m - r ? v + r * 2 : v > m + r ? v - r * 2 : v);
    if (this.falls !== 'embers' || !this.flakes) { this.falls = 'embers'; this.flakes = Array.from({ length: this.calm ? 14 : 44 }, (_, i) => ({ x: E[0] + rnd(15), y: E[1] + rnd(15), z: E[2] + rnd(9), s: rnd(0.07, 0.03), c: i % 3 ? '#ffb04a' : '#ff7a2a', a: 0.85, k: 0, r: 0, w: rnd(3) })); }
    for (const p of this.flakes) { p.z += dt * (0.7 + p.s * 14); p.x = wrap(p.x + Math.sin(this.run.clock * 1.3 + p.w) * dt * 0.8, E[0], 15); p.y = wrap(p.y, E[1], 15); p.z = wrap(p.z, E[2], 9); }
  }
  snow(dt) {
    if (this.falls !== 'snow') { this.falls = 'snow'; this.flakes = null; }
    const E = this.cam.eye, F = this.flakes ||= Array.from({ length: this.calm ? 24 : 80 }, () => ({ x: E[0] + rnd(15), y: E[1] + rnd(15), z: E[2] + rnd(9), s: rnd(0.075, 0.035), c: '#ffffff', a: 0.9, k: 0, r: 0, w: rnd(3) }));
    const wrap = (v, m, r) => (v < m - r ? v + r * 2 : v > m + r ? v - r * 2 : v);
    for (const p of F) { p.z -= dt * (1.1 + p.s * 10); p.x += Math.sin(this.run.clock + p.w) * dt * 0.5; p.x = wrap(p.x, E[0], 15); p.y = wrap(p.y, E[1], 15); p.z = wrap(p.z, E[2], 9); }
  }

  /* ---------- on top of the picture ---------- */
  spot(x, y, z) { return this.d.spot(x, y, z); }
  finger() {
    const b = this.run?.ball;
    if (!b || this.fly || this.run.wait) return null;
    const [x, y, w] = this.d.spot(b.x, b.y, b.z);
    return w < 0.5 ? null : { x, y, r: this.d.scale(w) * R };
  }
  /** o: purse {x, y} (where coins fly to), top(x, y, r, tilt) draws the hat or the character, way: how they steer. */
  over(ctx, W, H, o = {}) {
    const run = this.run, b = run.ball, u = run.up;
    if (this.fly) return;
    // the hat or the character, standing on the ball whichever way is up
    if (!run.wait && run.mode !== 'load' && run.mode !== 'tube' && o.top) {
      const [x, y, w] = this.spot(b.x, b.y, b.z), [x2, y2] = this.spot(b.x + u[0] * R, b.y + u[1] * R, b.z + u[2] * R), r = this.d.scale(w) * R;
      if (w > 0.5) o.top(x + (x2 - x) * 0.86, y + (y2 - y) * 0.86, r, Math.atan2(x2 - x, y - y2));
    }
    const wipe = Math.max(this.wipe, this.fade || 0);
    if (wipe > 0.01) { ctx.globalAlpha = Math.min(1, wipe); ctx.fillStyle = this.fade ? '#ffffff' : this.track.theme.cloud || '#8d7fe0'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    this.hint(ctx, W, H, o.way);
    // coins on their way to the purse
    const T = o.purse || { x: W / 2, y: 30 };
    for (let i = this.coins2d.length - 1; i >= 0; i--) {
      const c = this.coins2d[i], was = c.t;
      c.t += o.dt || 0.016;
      if (c.t < 0) continue;
      if (!c.from) { const [x, y, w] = this.spot(c.x, c.y, c.z); if (w < 0.5) { this.coins2d.splice(i, 1); continue; } c.from = [x, y, this.d.scale(w) * 0.4]; }
      const p = clamp(c.t / 0.5, 0, 1), e = p * p * (3 - 2 * p), [x, y, s] = c.from, r = lerp(clamp(s, 8, 30), 11, e), X = lerp(x, T.x, e), Y = lerp(y, T.y, e) - Math.sin(p * Math.PI) * 40;
      if (p >= 1) { this.coins2d.splice(i, 1); o.landed?.(c.extra); continue; }
      ctx.fillStyle = '#e09a00'; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffcf2e'; ctx.beginPath(); ctx.arc(X, Y, r * 0.84, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(X - r * 0.28, Y - r * 0.28, r * 0.28, 0, 7); ctx.fill();
    }
  }
  /** Nobody is steering: a hand shows what to do. */
  hint(ctx, W, H, way) {
    const wait = this.run.started ? 4.5 : 1.4, a = clamp((this.idle - wait) * 2, 0, 1), F = this.finger();
    if (!a || !F || !way) return;
    const t = (performance.now() / 1000) % 1.8, u = smooth(t / 1.1), far = Math.min(H * 0.24, 190), show = a * (t < 0.15 ? t / 0.15 : t > 1.5 ? (1.8 - t) / 0.3 : 1);
    let x = F.x, y = F.y - F.r;
    if (way === 'point') y = F.y - F.r - 24 - far * 0.75; else if (way === 'swipe') y = F.y - F.r * 0.4 - far * u; else { x = F.x + Math.min(150, W * 0.2); y = H * 0.78 - far * 0.5 * u; }
    ctx.save();
    ctx.globalAlpha = show;
    if (way === 'point') { ctx.fillStyle = '#ffffff'; for (let i = 1; i <= 4; i++) { const q = lerp(F.y - F.r - 6, y + 40, i / 5); ctx.globalAlpha = show * clamp(u * 5 - i + 1, 0, 1); ctx.beginPath(); ctx.arc(x, q, 5 + i, 0, 7); ctx.fill(); } ctx.globalAlpha = show; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 30 + Math.sin(t * 7) * 4, 0, 7); ctx.stroke(); }
    if (way === 'stick') { ctx.fillStyle = '#ffffff55'; ctx.beginPath(); ctx.arc(x, H * 0.78, 70, 0, 7); ctx.fill(); }
    ctx.font = '58px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('👆', x + 4, y - 6);
    ctx.restore();
  }
  hush() { this.snd.hush(); }
}
