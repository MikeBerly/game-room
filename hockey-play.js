/*
 * hockey-play.js — air hockey on the screen: moves the match (hockey-sim.js), draws the picture (hockey-draw.js), follows the
 * fingers and the camera, and makes the sparks and the sounds. The menus, the score and the saving are in hockey.js.
 *
 *   const st = new Arena(box, { audio, calm, flat })   puts its canvas at the back of the box (flat: without 3D)
 *   st.start({ look, table, seats, speed, to, lives, tune, first, seed, w, h,      (as for the Sim)
 *              kits: [{ paddle, pic, color }], puck, party, who, above, turn, fill, half, emblem, fans })   a new match; gives the sim
 *   st.intro(long)                 the camera begins at the one across the table, who waves, and flies back
 *   st.preview()                   behind the menu: the camera swings round the table, and nothing makes a sound
 *   st.frame(dt, ms, ev)           moves everything along and draws one picture; ev(name, data) hears what happens
 *   st.replay(seconds, done)       the last seconds once more, slowly and from close by
 *   st.aim(i, px, py, lift)        player i's finger is here on the screen
 *   st.touch(el, seatAt)           fingers on this element move the paddles
 *   st.spot(x, y, z)               where something on the table is on the screen
 *   st.fresh()                     the same table once more, as it was at the start (trick shots)
 *     more for start(): tick(st)   before every step; false: nothing moves now. more(d, st), see(d, st): draw something as well.
 *                       half: only your half, up to the curtain (two iPads)
 *                       pull(what, px, py)   fingers go here instead of to the paddles. cheer: every goal is a good one
 *   st.stop()                      lets go of everything
 */
import { Rink } from './hockey-draw.js';
import { Flat } from './hockey-flat.js';
import { Sim } from './hockey-sim.js';
import { STEP, IN, clamp, lerp, smooth, toSide } from './hockey-math.js';
import { SURPRISES } from './hockey-things.js';
import { headOf } from './hockey-folk.js';
import { PUCKS } from './hockey-kit.js';
import { Sparks } from './hockey-fx.js';
import { HockeySounds } from './hockey-sound.js';
export { canPlay3 } from './roll3-play.js';

const SHARP = [2, 1.6, 1.3, 1.05, 0.85, 0.7]; // dots per px, from the sharpest picture to the fastest
const LIFT = 0.5; // the paddle is a little ahead of the finger, so you can see it
const FACE = [[-1.5, 10.6, 4.6], [1.5, 10.6, 4.6], [0, -9.45, 0]]; // (the one across the table must fit in the picture too)
const NEAR = { bumper: { gear: 'gear', star: 'starry', drum: 'drum' }, train: 'cars', tail: 'tail', planet: 'gong', moons: 'ping', gates: 'tock', volcano: 'drum', spinner: { sword: 'clang', lolly: 'tock', star: 'starry' } };
const SPARK = { bumper: '#ffd23f', train: '#ffffff', tail: '#ffe9a8', planet: '#ffb0e8', moons: '#fff3c4', spinner: '#ffffff', gates: '#ffb43f', volcano: '#ff8a3d', wall: '#ffffff', blocks: '#d8f6ff', parade: '#ffffff', eggs: '#fff3cf' };
const BREAK = { candy: ['#ff5fa2', '#ffcf3d', '#5fc3ff', '#7dd957', '#ffffff'], ice: ['#ffffff', '#bfeaff', '#8fd8ff'], stone: ['#a89cc8', '#c4badf', '#7a6ea0'] };
const copy = (v) => ({ eye: [...v.eye], look: [...v.look], up: [...v.up], fov: v.fov });

export class Arena {
  constructor(host, { audio = () => null, calm = false, sharp = 0, flat = false } = {}) {
    Object.assign(this, { host, calm, flat, snd: new HockeySounds(audio), fx: new Sparks(calm), t: 0, sim: null, o: {}, log: [], n: 0, left: 0, hold: 0, shake: 0, mode: 'home', fingers: new Map(), said: new Map() });
    this.sharp = clamp(sharp, 0, SHARP.length - 1); this.slowest = SHARP.length; this.ms = 16; this.frames = 0;
    this.make();
  }
  make() {
    const sheet = () => { this.cv = document.createElement('canvas'); this.cv.className = 'roll3-canvas'; this.cv.setAttribute('aria-hidden', 'true'); this.host.prepend(this.cv); };
    sheet();
    try { if (this.flat) throw new Error('flat, please'); this.d = new Rink(this.cv); } catch { this.cv.remove(); sheet(); this.d = new Flat(this.cv); this.flat = true; } // (no 3D here: drawn flat, from above)
    this.d.pics([...Object.values(SURPRISES).map((q) => q.em), ...PUCKS.map((q) => q.em).filter(Boolean), '⭐']);
    this.built = '';
  }
  /** The iPad took the drawing away (it does that to apps in the background): start again with a new canvas. */
  revive() {
    const now = performance.now();
    if (now - (this.triedAt || -9e9) < 1000) return;
    this.triedAt = now;
    this.cv.remove();
    try { this.make(); } catch { return; }
    if (this.sim) this.build();
  }
  stop() { this.snd.stop(); this.d.dispose(); this.cv.remove(); this.sim = null; this.un?.(); }
  size() { return [this.host.clientWidth || innerWidth, this.host.clientHeight || innerHeight]; }

  /* ---------- a new match ---------- */
  start(o) {
    this.o = { look: 'toy', table: {}, w: 5, h: 8, kits: [], puck: 'classic', party: 'confetti', emblem: '', turn: 0, tilt: null, ...o };
    const q = this.o;
    this.params = { table: q.table, seats: q.seats, speed: q.speed, to: q.to, lives: q.lives, tune: q.tune, teams: q.teams, even: q.even, first: q.first, w: q.w, h: q.h, seed: q.seed ?? Math.floor(Math.random() * 1e9) };
    this.sim = this.dress(new Sim(this.params));
    Object.assign(this, { log: [], n: 0, landed: 0, left: 0, hold: 0, shake: 0, re: null, quiet: false, till: null, back: null });
    this.fx.clear();
    this.fingers.clear();
    const far = this.sim.players.filter((p) => p.side === 2).map((p) => p.i);
    this.folk = q.who ? [{ who: q.who, hands: far, glad: -99, sad: -99, wave: -99 }] : [];
    const near = this.sim.players[0], foe = this.sim.players.find((p) => p.side === 2);
    this.fans = q.fans === false || q.above ? null : { near: -99, far: -99, colors: [near?.color || '#3b82f6', foe?.color || '#ff7a3d'] };
    if (this.easy && this.sharp > 0 && this.sharp - 1 < this.slowest) this.sharp--; // (it ran smoothly: try a sharper picture)
    this.easy = false;
    this.build();
    this.go('home', 0);
    return this.sim;
  }
  fresh() { this.sim = this.dress(new Sim(this.params)); this.left = this.hold = 0; return this.sim; }
  /** The colours of the players. */
  dress(sim) { sim.players.forEach((p, i) => (p.color = this.o.kits[i]?.color || (p.robot ? '#ff7a3d' : '#3b82f6'))); return sim; }
  build() {
    const q = this.o, colors = [0, 1, 2, 3].map((s) => this.sim.players.find((p) => p.side === s && !p.mate)?.color || null), key = JSON.stringify([q.look, q.w, q.h, colors, !!q.above, q.emblem]);
    this.d.pics(q.kits.map((k) => k?.pic).filter(Boolean));
    if (key !== this.built) { this.built = key; this.d.scene(q.look, { w: q.w, h: q.h, colors, above: !!q.above, emblem: q.emblem }); }
    this.fit();
  }

  /* ---------- the camera ---------- */
  /** Finds the best place to stand for this screen: the one that shows the table biggest. */
  fit() {
    const [W, H] = this.size(), q = this.o, d = this.d;
    d.resize(W, H, Math.min(window.devicePixelRatio || 1, SHARP[this.sharp]));
    this.shape = `${W}x${H}`;
    if (q.fill) q.turn = W > H ? Math.PI / 2 : 0; // (a wide screen: the table lies down)
    if (q.half) { // my half, the curtain, and room for whoever is behind it (head: how high up they come)
      const only = [[-5.9, -8.9, 0], [5.9, -8.9, 0], [-5.6, 0, 2.7], [5.6, 0, 2.7]];
      if (H > W) { d.camera({ tilt: 66, fov: 0.62, pad: [0.01, 0.01, 0.112], only, low: true }); this.head = Math.min(d.head || 7, 9.5); }
      else {
        let best = null;
        only.push([0, 0.3, (this.head = 5.6)]);
        for (let tilt = 40; tilt <= 62; tilt += 2) { const v = d.camera({ tilt, fov: 0.62, pad: [0.01, 0.01, 0.01], only }), D = Math.hypot(v.eye[1] - v.look[1], v.eye[2]), size = Math.sin((tilt * Math.PI) / 180) / (D * D); if (!best || size > best.size) best = { size, tilt }; }
        d.camera({ tilt: best.tilt, fov: 0.62, pad: [0.01, 0.01, 0.01], only });
      }
    } else if (q.above) d.camera({ tilt: 90, fov: 0.3, pad: q.pad || [0.004, 0.004, 0.004], turn: q.turn });
    else {
      const tall = H > W, more = q.who || q.front ? (q.front || FACE) : [[0, -9.45, 0]], pad = q.pad || (tall ? [0.015, 0.075, 0.025] : [0.02, 0.015, 0.03]);
      let best = null;
      for (let tilt = 42; tilt <= 62; tilt += 2.5) {
        const v = d.camera({ tilt, fov: 0.62, pad, more }), D = Math.hypot(v.eye[1] - v.look[1], v.eye[2]), a = (tilt * Math.PI) / 180, size = (1 / D) * (Math.sin(a) / D) * (tall ? 1 : 1 - (tilt - 42) * 0.004);
        if (!best || size > best.size) best = { size, tilt, pad, more };
      }
      d.camera({ tilt: best.tilt, fov: 0.62, pad: best.pad, more: best.more });
    }
    if (!this.cam) this.cam = d.cam = copy(d.home);
  }
  /** Another way of looking: 'home' (to play), 'folk' (at the one across), 'goal', 'end', 'orbit' (behind the menu), 'replay'. */
  go(mode, dur = 0.6) { this.mode = mode; this.from = this.cam ? copy(this.cam) : null; this.at = this.t; this.dur = dur; }
  look(mode) {
    const H = this.d.home, t = this.t, tall = this.d.size[1] > this.d.size[0] ? 1.35 : 1, h = this.o.h, near = (v, k) => ({ eye: H.eye.map((a, i) => lerp(a, v.eye[i], k)), look: H.look.map((a, i) => lerp(a, v.look[i], k)), up: H.up, fov: H.fov });
    const top = this.o.who ? headOf(this.o.who) * 1.22 - 1.55 : 1.5; // (where their face is; the net must not hide it)
    if (mode === 'folk') { const a = -0.42 + (t - this.at) * 0.05; return { eye: [Math.sin(a) * 6.6 * tall, h + 2.6 - Math.cos(a) * 7.2 * tall, 5.6 - Math.min(2, top) * 0.9], look: [0, h + 2.4, top * 0.8 + 0.3], up: [0, 0, 1], fov: 0.62 }; }
    if (mode === 'goal') return near({ eye: [0, -3, 7], look: [0, h + 1.4, 1] }, 0.42);
    if (mode === 'end') { const a = Math.sin((t - this.at) * 0.35) * 0.5; return { eye: [Math.sin(a) * 10.4 * tall, h + 1.6 - Math.cos(a) * 10.6 * tall, 6.6 - Math.min(2, top) * 0.8], look: [0, h + 1.8, top * 0.7 - 2.1], up: [0, 0, 1], fov: 0.62 }; } // (low: the card with the score comes over the table)
    if (mode === 'orbit') { const a = Math.sin(t * 0.16) * 0.62, D = 18.5 * tall; return { eye: [Math.sin(a) * D, -Math.cos(a) * D * 0.86, 10.5], look: [0, 1.6, 0], up: [0, 0, 1], fov: 0.62 }; }
    if (mode === 'replay') {
      const p = this.sim.pucks.reduce((a, q) => (!a || q.y > a.y ? q : a), null) || this.fx.falling[0], F = this.chase, G = this.sim.players.find((q) => q.side === 2)?.goal.c || 0;
      if (p) { F.x += (p.x - F.x) * 0.09; F.y += (Math.min(p.y, h) - F.y) * 0.09; }
      const up = Math.max(0, top - 1.6); // (a tall one across the table: from a little higher and further away)
      return { eye: [F.x * 0.5 + F.s * 3.4, F.y - (6.8 + up) * tall, 4.1 + up * 0.5], look: [lerp(F.x, G, 0.5), lerp(F.y, h, 0.5), 0.7 + up * 0.5], up: [0, 0, 1], fov: 0.62 };
    }
    return H;
  }
  camera(dt) {
    const [W, H] = this.size();
    if (this.shape !== `${W}x${H}`) { this.fit(); if (this.mode === 'home') this.from = copy(this.d.home); }
    const to = this.look(this.mode), u = this.dur > 0 && this.from ? smooth((this.t - this.at) / this.dur) : 1, F = this.from, C = this.cam;
    for (const k of ['eye', 'look', 'up']) for (let i = 0; i < 3; i++) C[k][i] = u >= 1 ? to[k][i] : lerp(F[k][i], to[k][i], u);
    C.fov = u >= 1 ? to.fov : lerp(F.fov, to.fov, u);
    if (this.mode === 'home' && !this.o.above && !this.calm && !this.o.still) { // leans a little to where the puck is
      const p = this.sim.pucks[0], x = p ? clamp(p.x, -4, 4) : 0;
      this.lean = (this.lean || 0) + (x - (this.lean || 0)) * (1 - Math.exp(-1.6 * dt));
      C.eye[0] += this.lean * 0.13 * u;
    }
    this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.shake && !this.calm) { const k = this.shake ** 2 * (this.o.above ? 0.14 : 0.34), t = this.t; C.eye[0] += Math.sin(t * 61) * k; C.look[0] += Math.sin(t * 47 + 1) * k * 0.6; C.look[1] += Math.sin(t * 53 + 2) * k * 0.6; }
    this.d.cam = C;
    if (this.mode === 'home' && this.fingers.size && F && u > 0.5 && this.t - this.at < this.dur + 0.1) for (const f of this.fingers.values()) this.aim(f.i, ...f.q); // (it has moved, a resting finger hasn't)
  }
  bump(k) { this.shake = Math.max(this.shake, k); }
  intro(long = true) {
    if (this.calm || !this.folk.length) return this.go('home', 0);
    this.cam = this.d.cam = copy(this.look('folk'));
    this.go('folk', 0);
    this.folk[0].wave = this.t + 0.2;
    this.till = this.t + (long ? 2.1 : 1.1);
    this.sim.wait = long ? 3.3 : 2.2;
    this.snd.play('match');
  }
  /** Straight to the game. */
  skip() { if (this.mode === 'folk') { this.till = null; this.go('home', 0.5); this.sim.wait = Math.min(this.sim.wait, 0.7); return true; } if (this.re) { this.endReplay(); return true; } return false; }
  preview() { this.quiet = true; this.snd.hush(); this.go('orbit', 0); }

  /* ---------- fingers ---------- */
  aim(i, px, py, lift = LIFT) {
    if (!this.sim || this.re || this.quiet) return;
    const p = this.sim.players[i];
    if (!p || p.robot) return;
    const [x, y] = this.d.place(px, py), n = IN[p.side];
    this.put(i, x + n[0] * lift, y + n[1] * lift);
  }
  /** The same, somewhere on the table. */
  put(i, x, y) { this.sim.aim(i, x, y); if (!this.o.half) this.log.push([this.n, i, x, y]); } // (kept for watching the last goal again)
  /** Whose finger is this? The person whose side it is nearest to. */
  seatAt(px, py) {
    const people = this.sim.players.filter((p) => !p.robot && !p.out);
    if (people.length < 2) return people[0]?.i ?? null;
    const [x, y] = this.d.place(px, py), { w, h } = this.sim;
    return people.map((p) => { const a = toSide(p.side, x, y, w, h); return [a.d + Math.max(0, Math.abs(a.u) - (p.side % 2 ? h : w) * 0.6), p.i]; }).sort((a, b) => a[0] - b[0])[0][1];
  }
  touch(el) {
    const F = this.fingers, spot = (e) => { const r = this.host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' ? 0 : LIFT]; };
    const down = (e) => {
      e.preventDefault();
      if (!this.sim || this.quiet) return;
      const q = spot(e), hello = this.mode === 'folk';
      if (this.skip() && !hello) return; // (a tap ends the replay, or the hello: that finger may go on and play)
      if (this.o.pull) { if (this.puller == null) { this.puller = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch {} this.busy = this.t; this.o.pull('down', q[0], q[1]); } return; }
      const i = this.seatAt(q[0], q[1]);
      if (i == null) return;
      try { el.setPointerCapture(e.pointerId); } catch {}
      F.delete(e.pointerId);
      F.set(e.pointerId, { i, q });
      this.busy = this.t;
      if (!hello) this.aim(i, ...q);
    };
    const move = (e) => {
      if (this.puller != null || this.o.pull) { if (this.puller === e.pointerId && this.o.pull) { const q = spot(e); this.busy = this.t; this.o.pull('move', q[0], q[1]); } return; }
      let f = F.get(e.pointerId);
      if (!f && e.pointerType === 'mouse' && this.sim && !this.quiet && this.sim.players.filter((p) => !p.robot).length === 1) { f = { i: this.sim.players.find((p) => !p.robot).i, q: null }; } // (a mouse needn't be pressed)
      if (!f) return;
      f.q = spot(e);
      if ([...F.values()].reverse().find((k) => k.i === f.i) !== f && F.has(e.pointerId)) return; // (the last finger down is the one that counts)
      this.busy = this.t;
      this.aim(f.i, ...f.q);
    };
    const up = (e) => {
      if (this.puller === e.pointerId) { this.puller = null; const q = spot(e); this.o.pull?.(e.type === 'pointercancel' ? 'cancel' : 'up', q[0], q[1]); return; }
      const f = F.get(e.pointerId);
      if (!f) return;
      F.delete(e.pointerId);
      const still = [...F.values()].reverse().find((k) => k.i === f.i);
      if (still) this.aim(still.i, ...still.q);
    };
    const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up };
    for (const [k, f] of Object.entries(on)) el.addEventListener(k, f);
    this.un = () => { for (const [k, f] of Object.entries(on)) el.removeEventListener(k, f); };
  }

  /* ---------- one picture ---------- */
  frame(dt, ms = 16, ev = () => {}) {
    if (!this.sim) return false;
    if (this.d.lost) { this.revive(); if (this.d.lost) return false; }
    if (this.quiet) { this.skipped = !this.skipped; this.kept = (this.kept || 0) + dt; if (this.skipped) return true; dt = Math.min(0.06, this.kept); this.kept = 0; } // (behind the menu: half as often)
    this.t += dt;
    if (this.till && this.t > this.till) { this.till = null; this.go('home', 0.9); }
    if (this.back && this.t > this.back) { this.back = null; if (this.mode === 'goal') this.go('home', 0.55); }
    this.move(dt, ev);
    this.fx.step(dt);
    const sim = this.sim;
    if (!this.quiet) {
      const p = sim.pucks[0], windy = sim.things.find((t) => t.kind === 'wind');
      this.snd.slide(p && !(p.air > 0) && sim.state === 'play' ? Math.hypot(p.vx, p.vy) * (this.re ? 0.4 : 1) : 0, windy?.now || 0);
    }
    this.camera(dt);
    const ok = this.show();
    if (!this.quiet && !this.re) this.pace(ms);
    return ok;
  }
  /** Draws what is there now. (Also while the game is paused: the iPad may be turned, or have thrown the picture away.) */
  show() {
    if (!this.sim || this.d.lost) return false;
    const sim = this.sim;
    if (this.shape !== `${this.size().join('x')}`) this.camera(0);
    this.d.resize(...this.size(), this.quiet ? Math.min(1, SHARP[this.sharp]) : Math.min(window.devicePixelRatio || 1, SHARP[this.sharp]));
    const o = { t: this.t, simT: sim.t, you: this.mode === 'folk' || this.mode === 'end' ? this.cam.eye : null, above: this.o.above, turn: this.o.turn, kits: this.o.kits, puck: this.o.puck, folk: this.folk, fans: this.fans, fx: this.fx, more: (d) => { this.fx.more(d); this.o.more?.(d, this); }, see: this.o.see && ((d) => this.o.see(d, this)) };
    return this.d.picture(sim, o);
  }
  move(dt, ev) {
    if (this.hold > 0) { this.hold -= dt; return; } // (a hard hit: everything stands still for a blink)
    const re = this.re, rate = re ? (re.n > re.goal ? 0.6 : lerp(0.34, 0.62, smooth((re.goal - re.n) * STEP - 0.5))) : 1;
    this.left = Math.min(0.06, this.left + dt * rate);
    while (this.left >= STEP) {
      this.left -= STEP;
      if (re) { re.feed(re.n); re.n++; this.sim.step((n, d) => this.hear(n, d)); if (re.n >= re.end) { this.endReplay(); return; } continue; }
      if (this.o.tick?.(this) === false) continue;
      this.n++;
      this.sim.step((n, d) => { this.hear(n, d); ev(n, d); });
      if (this.hold > 0) break;
    }
    for (const p of this.sim.pucks) this.fx.trail(p, this.sim, this.colorOf(p), dt * rate);
  }
  colorOf(p) { return this.sim.players.find((q) => q.side === p.last)?.color || (this.d.L?.glow ? '#ffffff' : '#9fb4d8'); }
  /** Keeps the game smooth: a less sharp picture when this iPad can't keep up. */
  pace(ms) {
    if (document.hidden || ms > 250) return;
    this.frames++;
    this.ms += (ms - this.ms) * 0.04;
    if (this.frames < 90) return;
    if (this.ms > 21.5 && this.sharp < SHARP.length - 1) { this.sharp++; this.slowest = Math.min(this.slowest, this.sharp - 1); this.frames = 30; this.ms = 17; }
    else if (this.frames > 500) this.easy = this.ms < 17.4;
  }

  /* ---------- once more, slowly ---------- */
  /** Plays the whole match again without a picture (it goes the same way every time), up to a few seconds before the end. */
  replay(sec, done) {
    if (this.calm || this.re) return done();
    const goal = this.wonAt || this.n, from = Math.max(0, this.landed || 0, goal - Math.round(sec / STEP)), sim = this.dress(new Sim(this.params)), log = this.log;
    let j = 0;
    const feed = (n) => { while (j < log.length && log[j][0] <= n) { const q = log[j++]; sim.aim(q[1], q[2], q[3]); } };
    for (let n = 0; n < from; n++) { feed(n); sim.step(); }
    this.re = { was: this.sim, n: from, goal, end: goal + Math.round(0.75 / STEP), feed, done };
    this.sim = sim;
    this.fx.clear();
    const p = sim.pucks[0];
    this.chase = { x: p?.x || 0, y: p?.y || 0, s: (p?.x || 0) > 0 ? -1 : 1 };
    this.folk.forEach((f) => Object.assign(f, { glad: -99, sad: -99, end: null }));
    this.go('replay', 0);
    this.snd.play('back');
  }
  endReplay() {
    const re = this.re;
    if (!re) return;
    this.sim = re.was; this.re = null;
    this.go('end', 0.8);
    re.done();
  }

  /* ---------- what happens: sparks and sounds ---------- */
  play(name, v, gap = 0.05) { // (the same sound twice at once is only loud)
    if (this.quiet || this.t - (this.said.get(name) ?? -9) < gap) return;
    this.said.set(name, this.t);
    this.snd.play(name, v);
  }
  hear(name, d) {
    const S = this.sim, fx = this.fx, many = S.players.filter((p) => !p.robot && !p.none).length > 1;
    if (name === 'hit') {
      const k = clamp(d.v / (S.base * 1.5), 0, 1);
      d.q.hitAt = this.t;
      this.play('hit', { v: k, mine: !d.q.robot });
      fx.hit(d.x, d.y, d.p.vx, d.p.vy, d.q.color, k);
      if (k > 0.62) { this.bump(k * 0.42); if (!many && !this.calm && !this.quiet && !d.q.robot) this.hold = 0.034; }
    } else if (name === 'rail') { const k = clamp(d.v / S.base, 0, 1); this.play('rail', k); fx.knock(d.x, d.y, d.nx, d.ny, this.colorOf(d.p), k * 0.9); if (k > 0.8) this.bump(0.2); }
    else if (name === 'post') { this.play('post'); fx.knock(d.p.x, d.p.y, 0, 0, '#ffffff', 0.7); this.bump(0.3); }
    else if (name === 'thing') {
      const kind = d.t.kind, s = NEAR[kind], n = typeof s === 'object' ? s[d.t.look] : s, k = clamp(d.v / S.base, 0.2, 1), l = Math.hypot(d.p.x - d.x, d.p.y - d.y) || 1;
      if (n) this.play(n, k, 0.07);
      fx.knock(d.x, d.y, (d.p.x - d.x) / l, (d.p.y - d.y) / l, SPARK[kind] || '#ffffff', kind === 'bumper' || kind === 'planet' ? 0.95 : k * 0.8);
    } else if (name === 'goal') this.goal(d);
    else if (name === 'serve') { this.play('drop'); if (!this.whistled) { this.whistled = true; } if (S.to && !S.lives && S.score.some((n) => n === S.to - 1)) this.play('claps', 0, 3); }
    else if (name === 'land') { if (!this.re && !d.p.lava) this.landed = this.n; this.play('land'); fx.ring(d.p.x, d.p.y, d.p.lava ? '#ff7a2a' : '#ffffff', { r1: 1.3, life: 0.3 }); fx.puff(d.p.x, d.p.y, d.p.lava ? '#ff9a4a' : '#ffffff', 6, 0.7); }
    else if (name === 'knock') { this.play('knockout'); fx.knock(d.x, d.y, 0, 0, '#ffffff', 0.6); }
    else if (name === 'puff') { this.play('puff'); fx.puff(d.p.x, d.p.y, '#ffffff', 9); }
    else if (name === 'hop') { this.play('boing'); fx.puff(d.x, d.y, '#ffffff', 9); fx.ring(d.x, d.y, '#ffffff', { r1: 1.5, life: 0.35 }); }
    else if (name === 'toot') this.play('toot', 0.8);
    else if (name === 'crack') { this.play('crackle', !!d.ice); fx.crumbs(d.x, d.y, d.ice ? BREAK.ice : ['#fff3cf', '#ffe0a0'], 5, { up: 3, v: 2, s: 0.1 }); }
    else if (name === 'hatch') { this.play('hatch'); fx.crumbs(d.x, d.y, ['#fff7e0', '#ffe9b8', '#8fd48a'], 14); fx.twinkle(d.x, d.y, '#ffd23f', 10); }
    else if (name === 'smash') { this.play('shatter', d.look === 'ice'); fx.crumbs(d.x, d.y, BREAK[d.look] || BREAK.candy, 18); fx.puff(d.x, d.y, '#ffffff', 6, 0.8); this.bump(0.28); }
    else if (name === 'grow') this.play('grow');
    else if (name === 'flop') { this.play('squeak'); fx.puff(d.x, d.y, '#ffffff', 7, 0.8); }
    else if (name === 'door') this.play('slam');
    else if (name === 'wind') this.play('gust', 0, 1);
    else if (name === 'rumble') { this.play('rumble'); this.bump(0.35); }
    else if (name === 'boom') { this.play('erupt'); this.bump(0.8); fx.crumbs(d.x, d.y, ['#ff5a1f', '#ffb02e', '#ffd23f'], 26, { up: 11, v: 3, k: 0, s: 0.3 }); fx.ring(d.x, d.y, '#ff8a2f', { r0: 1.2, r1: 4, life: 0.5, fat: true }); }
    else if (name === 'fizz') { this.play('fizz'); fx.puff(d.p.x, d.p.y, '#8a8a9a', 7, 0.7); }
    else if (name === 'portal') { this.play('zwip'); for (const [x, y] of [d.from, d.to]) { fx.ring(x, y, '#ffffff', { r0: 0.3, r1: 1.7, life: 0.4 }); fx.twinkle(x, y, '#c6a0ff', 6); } }
    else if (name === 'boost') { this.play('zoom'); fx.puff(d.x, d.y, '#ffffff', 8); fx.ring(d.x, d.y, '#ffd23f', { r1: 1.8 }); }
    else if (name === 'boing') { this.play('boing', 0, 0.08); fx.crumbs(d.x, d.y, ['#ff8fc4', '#ffc1de', '#ffffff'], 5, { up: 3, v: 2.4, k: 0, s: 0.12 }); }
    else if (name === 'bubble') this.play('blub');
    else if (name === 'pop') { this.play(d.lost ? 'pop' : 'gift'); fx.twinkle(d.x, d.y, '#ffd23f', 16); fx.ring(d.x, d.y, '#ffffff', { r0: 0.6, r1: 2, life: 0.35 }); }
    else if (name === 'gift') { if (d.kind === 'ice') this.play('freeze'); else if (d.kind === 'fire') this.play('fire'); else if (d.kind === 'wall') this.play('shield'); }
    else if (name === 'fire') { this.play('fire'); this.bump(0.7); fx.crumbs(d.p.x, d.p.y, ['#ff8a1f', '#ffd23f', '#ff5a3a'], 18, { k: 0, s: 0.26 }); }
    else if (name === 'saved') { this.play('quack'); fx.twinkle(d.p.x, d.p.y, '#ffd23f', 7); }
    else if (name === 'shield') { this.play(d.broken ? 'shatter' : 'shield', true); fx.crumbs(d.p.x, d.p.y, ['#5fd8ff', '#ffffff'], d.broken ? 16 : 6); }
    else if (name === 'over') { this.play('zwip'); fx.ring(d.p.x, d.p.y, '#ffffff', { r0: 0.4, r1: 1.8, life: 0.4 }); fx.twinkle(d.p.x, d.p.y, '#ffd23f', 12); }
    else if (name === 'sign') fx.ring(d.p.x, d.p.y, '#ffffff', { r1: 1.4, life: 0.3 });
    else if (name === 'gem') { this.play('star', d.n - 1, 0); fx.twinkle(d.x, d.y, '#ffd23f', 18); fx.ring(d.x, d.y, '#ffd23f', { r0: 0.5, r1: 2, life: 0.4, fat: true }); }
    else if (name === 'phase') { this.play('match'); this.bump(0.5); fx.party('confetti', { x: 0, y: 0, nx: 0, ny: 0.4 }, { k: 0.8, w: 4 }); }
  }
  goal({ own, by, p, oops, done }) {
    const kid = this.o.cheer || (by && !by.robot && !by.none), n = IN[own.side], side = own.side, at = { x: side === 1 ? this.sim.w : side === 3 ? -this.sim.w : p.x, y: side === 0 ? -this.sim.h : side === 2 ? this.sim.h : p.y, nx: n[0], ny: n[1] };
    own.lit = this.t;
    if (!this.re) this.wonAt = this.n;
    this.fx.drop(p);
    this.bump(kid ? 0.75 : 0.35);
    const many = this.sim.players.filter((q) => !q.robot && !q.none).length > 1, cheers = kid || many;
    if (this.fans) { if (by?.side === 2) this.fans.far = this.t; else if (by || kid) this.fans.near = this.t; }
    for (const f of this.folk) { if (this.o.cheer || (by?.side === 2 && !kid)) f.glad = this.t; else if (own.side === 2) f.sad = this.t; }
    if (cheers) {
      this.play('goal', done ? 1.2 : 1);
      this.fx.party(by?.robot ? 'confetti' : this.o.party, at, { k: done ? 1.5 : 1, boom: () => this.play('pop', 0, 0.03) });
    } else { this.play('letin'); this.fx.puff(at.x, at.y, '#ffffff', 8); }
    if (oops && !kid) this.play('aww');
    if (kid && !this.o.above && !this.re && !this.quiet && this.mode === 'home' && !done && !this.o.still) { this.go('goal', 0.4); this.back = this.t + 0.95; }
  }
  /** Everybody is happy about something: the one across, and the people watching. */
  hooray(all = false) { this.folk.forEach((f) => (f.glad = this.t)); if (this.fans) { this.fans.near = this.t; if (all) this.fans.far = this.t; } }
  /** The match is over: a party for whoever won. */
  end(won) {
    this.folk.forEach((f) => (f.end = won && !this.o.cheer ? 'lost' : 'won'));
    if (this.fans) this.fans[won ? 'near' : 'far'] = this.t + 0.6;
    this.go('end', 1.1);
    if (won) for (let i = 0; i < 3; i++) this.fx.after(0.5 + i * 0.8, () => { this.fx.party(this.o.party, { x: (i - 1) * 3, y: 3, nx: 0, ny: 0.6 }, { k: 0.8, w: 2.6, boom: () => this.play('pop', 0, 0.03) }); if (this.fans) this.fans.near = this.t; });
  }
  spot(x, y, z = 0) { return this.d.spot(x, y, z); }
  hush() { this.snd.hush(); }
}
