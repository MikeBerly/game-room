/*
 * rescue3-stage.js — the picture of Rescue Team: Roll Along's stage (roll3-play.js) with friends who wait, float along in
 * bubbles and dance when they're home, the sparks and splashes of the machines, and a camera that shows a bit more.
 *
 *   const st = new RescueStage(host, { audio, calm, sharp })     then as with Stage: start(def), move(dt, go, ev), draw(dt)
 *   st.honk('neenaw')        a horn: everyone who waits hops
 *   st.folk.all              the friends: [{ name, n, state: 'wait' | 'ride' | 'home', at: [x, y, z], tall }]
 *   st.point(x, y, z)        where that is in the picture: [x, y, in front of you]
 *   st.rider = 'beep'        somebody stands on the ball; st.waits: they turn round and wave, because something is shut
 *   st.fireworks()
 */
import { Stage } from './roll3-play.js';
import { Camera } from './roll3-draw.js';
import { R, clamp, lerp, smooth } from './roll3-road.js';
import { setPose } from './roll3-things.js';
import { RescueSounds } from './rescue3-sound.js';
import { drawFriend, stand, tallOf } from './rescue3-friends.js';

const rnd = (a = 1, b = -a) => b + Math.random() * (a - b), TAU = Math.PI * 2;
const turnBy = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const SMALL = 0.56; // how big a friend is in a bubble
const SEATS = [[-1.5, -0.25, 0.5], [1.5, -0.25, 0.5], [-1.75, -1.9, 0.45], [1.75, -1.9, 0.45], [0, -2.6, 0.2]]; // round the ball: right, forward, up
const YARD = [[-2.7, 5.6], [0, 6.3], [2.7, 5.6], [-3.9, 3.4], [3.9, 3.4]]; // on the yard, after the finish

/** The friends of a mission: where they are and what they do. */
class Folk {
  constructor(st) {
    this.st = st;
    this.team = st.track.team;
    this.all = this.team.friends.map((t, n) => ({ t, n, name: t.who?.[0] || 'kitten', tall: tallOf(t.who?.[0]), state: 'wait', at: [0, 0, 0], v: [0, 0, 0], a: null, seat: -1, k: 1, bub: 0, hop: 0, since: 0, P: new Float64Array(12) }));
    this.count = 0;
  }
  /** How big they are now. */
  static size(q) { return q.k; }
  take(n, at = this.st.run.clock) { const q = this.all[n]; if (q.state !== 'wait') return q; q.state = 'ride'; q.seat = this.count++; q.since = at; q.from = [...q.at]; return q; }
  update(dt) {
    const st = this.st, run = st.run, b = run.ball, D = st.cam.d || run.dir, m = Math.hypot(D[0], D[1]) || 1, fx = D[0] / m, fy = D[1] / m;
    for (const q of this.all) {
      if (q.t.got(run) && q.state === 'wait') this.take(q.n);
      const want = Math.atan2(b.x - q.at[0], b.y - q.at[1]);
      if (q.state === 'wait') {
        const p = q.t.where(run);
        q.at[0] = p[0]; q.at[1] = p[1]; q.at[2] = p[2];
        q.a = q.a == null ? want : q.a + clamp(turnBy(want - q.a), -4 * dt, 4 * dt);
        q.far = Math.hypot(b.x - p[0], b.y - p[1]);
        q.k = 1; q.bub = 0;
        const sliding = q.t.by && run.D[q.t.by.slots[2]] > 0;
        q.wave += ((q.far < 24 || sliding ? 1 : 0.25) - (q.wave || 0)) * Math.min(1, dt * 4); if (Number.isNaN(q.wave)) q.wave = 0;
        q.hop = Math.max(0, q.hop - dt * 1.6);
        q.dance = q.far < 6 && !sliding ? 0.6 : 0;
      } else if (q.state === 'ride') {
        if (run.state === 'won' && run.clock - st.wonAt > 0.6 + q.seat * 0.75) { q.state = 'home'; q.from = [...q.at]; q.since = run.clock; q.fromA = q.a; st.snd.play('plop'); st.popped(q); continue; }
        const [x, y, z] = SEATS[q.seat % 5], T = run.clock, tx = b.x + fy * x + fx * y, ty = b.y - fx * x + fy * y, tz = b.z - R + z + Math.sin(T * 2.2 + q.seat * 2) * 0.09, u = clamp((T - q.since) / 0.7, 0, 1);
        q.bub = smooth(u);
        q.k = lerp(1, SMALL, smooth(u));
        // a soft spring: they float after the ball
        const k = 26, c = 8.5, far = Math.hypot(tx - q.at[0], ty - q.at[1], tz - q.at[2]);
        if (far > 25) { q.at = [tx, ty, tz]; q.v = [0, 0, 0]; }
        const steps = Math.max(1, Math.ceil(dt / 0.02)), h = dt / steps;
        for (let i = 0; i < steps; i++) for (let j = 0; j < 3; j++) { const to = [tx, ty, tz][j]; q.v[j] += ((to - q.at[j]) * k - (q.v[j] - [b.vx, b.vy, b.vz][j] * 0.75) * c) * h; q.at[j] += q.v[j] * h; }
        // looking where they go, and a bit at you
        const go = Math.atan2(-fx, -fy) + (x < 0 ? 0.55 : x > 0 ? -0.55 : 0.2) + Math.sin(T * 0.9 + q.n) * 0.25;
        q.a = q.a == null ? go : q.a + clamp(turnBy(go - q.a), -5 * dt, 5 * dt);
        q.wave = u < 1 ? 1 : Math.max(0, Math.sin(T * 0.6 + q.n * 2) - 0.8) * 5; q.hop = Math.max(0, q.hop - dt * 1.6); q.dance = 0;
      } else { // home: out of the bubble, onto the yard, and dance
        const f = st.track.main.at(st.track.finish), [x, y] = YARD[q.seat % 5], u = clamp((run.clock - q.since) / 0.9, 0, 1), e = smooth(u), back = Math.atan2(-f.tx, -f.ty);
        const to = [f.x + f.rx * x + f.tx * y, f.y + f.ry * x + f.ty * y, f.z];
        for (let j = 0; j < 3; j++) q.at[j] = lerp(q.from[j], to[j], e) + (j === 2 ? Math.sin(u * Math.PI) * 1.9 : 0);
        q.a = q.fromA + turnBy(back - q.fromA) * e;
        q.k = lerp(SMALL, 1.25, e); q.bub = 0; q.wave = 1; q.dance = u >= 1 ? 1 : 0; q.hop = 0;
      }
    }
  }
  draw(d) {
    const t = this.st.run.clock, E = this.st.cam.eye;
    for (const q of this.all) {
      if ((q.at[0] - E[0]) ** 2 + (q.at[1] - E[1]) ** 2 > 10000) continue;
      stand(q.P, q.at[0], q.at[1], q.at[2] + (q.state === 'ride' ? 0.12 : 0), q.a || 0);
      drawFriend(d, q.name, q.P, q.k, { t: t + q.n * 1.7, wave: q.wave || 0, dance: q.dance || 0, jump: q.hop > 0 ? Math.abs(Math.sin(q.hop * 7)) * 0.8 : 0, solid: q.state !== 'wait', lite: q.state === 'wait' && q.far > 26 });
    }
  }
  /** Their bubbles, that you can see through. */
  bubbles(d) { for (const q of this.all) if (q.bub > 0.02) { const r = (q.tall * SMALL * 0.5 + 0.2) * q.bub, w = 1 + Math.sin(this.st.run.clock * 3 + q.n) * 0.025; d.put('ball', q.at[0], q.at[1], q.at[2] + q.tall * SMALL * 0.5 + 0.12, r * w, 0, 0, 0, r * w, 0, 0, 0, r * (2 - w), '#dff4ff', 24, 0); } }
}

/** A bit further back and higher than in Roll Along, so you can see what is coming. */
class TeamCamera extends Camera {
  follow(run, dt, w, h, calm) {
    const T = run.track.team, on = this.ride = T?.list.find((c) => c.t.on?.(run)) || null, tall = clamp((h / w - 0.8) * 1.3, 0, 1), k = this.on ? 1 - Math.exp(-2 * dt) : 1;
    super.follow(run, dt, w, h, calm);
    const wide = on ? (on.m.kind === 'floors' ? 2.6 : 2) : run.track.def.park ? 3 : 0, won = run.state === 'won' ? 1 : 0;
    this.more = (this.more || 0) + (wide - (this.more || 0)) * k;
    this.end = (this.end || 0) + (won - (this.end || 0)) * (this.on ? 1 - Math.exp(-1.6 * dt) : 1);
    const d = this.d, back = 0.9 + this.more - this.end * 0.6, up = 0.75 + this.more * 0.55 - this.end * 0.4 + tall * 0.6, ahead = 1.1 + this.end * 3.2;
    for (let i = 0; i < 3; i++) { this.eye[i] += -d[i] * back + this.u[i] * up; this.look[i] += d[i] * ahead + this.u[i] * this.end * 0.5; }
  }
}

export class RescueStage extends Stage {
  constructor(host, o = {}) { super(host, o); this.snd = new RescueSounds(o.audio || (() => null)); this.cam = new TeamCamera(); this.lively = true; }
  start(def, o = {}) { const run = super.start(def, { ...o, help: false }); this.waits = false; this.turned = 0; this.folk = this.crowd(def); this.honkAt = -9; this.cam.ride = null; this.cam.more = this.cam.end = 0; this.folk.update(0.001); return run; }
  crowd(def) { return def.crowd ? def.crowd(this) : new Folk(this); } // (the park has its own: rescue3-park.js)
  preview(def, o) { this.rider = null; super.preview(def, o); this.folk = this.crowd(def); this.folk.update(0.001); }
  get dust() { return this.track.theme.dust; }
  /** The last bit: onto the yard, and stop. */
  last(run) { const left = this.track.finish + 2.1 - run.s, v = Math.hypot(run.ball.vx, run.ball.vy); return { x: clamp(-run.x * 0.5, -0.5, 0.5), y: left > 0.3 && v < 1 + left * 2.2 ? 0.55 : 0, brake: left < 0.3 || v > 1.5 + left * 2.4 }; }

  hear(name, d) {
    const run = this.run, b = run.ball;
    if (name === 'machine') {
      const f = d.t.f, far = Math.hypot(f.x - b.x, f.y - b.y);
      this.snd.machine(d.t.m, d.what, d.i, clamp(1.35 - far / 24, 0, 1));
      if ((d.what === 'ready' || d.what === 'there') && far < 26) { const [x, y, z] = d.t.mid || [0, 0, 0]; if (d.what === 'ready') this.glitter(setPose([], f, x, y, z + 1.2), 14); }
      if (d.what === 'boing') this.ring(12, 1.1);
    } else if (name === 'friend') {
      const q = this.folk.take(d.friend, run.clock);
      this.snd.play('bubble', q.seat);
      this.glitter(q.at, 26, ['#ff6fa8', '#ffd23f', '#ffffff', '#8fe3ff']);
      for (let i = 0; i < 7; i++) this.bit({ x: q.at[0] + rnd(0.6), y: q.at[1] + rnd(0.6), z: q.at[2] + 1.2 }, { vx: rnd(1.2), vy: rnd(1.2), vz: rnd(2.6, 1.2), r: rnd(0.4), s: rnd(0.3, 0.18), s1: 0.1, c: i % 2 ? '#ff4d8d' : '#ff8fc4', k: 5, life: rnd(1.5, 1) });
    } else if (name === 'finish') {
      this.wonAt = run.clock;
      this.snd.play('home');
      const f = this.track.main.at(this.track.finish);
      for (const sg of [-1, 1]) for (const [y, h] of [[0, 2.6], [7, 1.2]]) this.party(this.track.main.at(Math.min(this.track.length - 1, this.track.finish + y)), sg * (f.hw + 0.2), h, 30, -sg, 1.5);
    } else if (name === 'knock' && d < 4) return; // (a soft bump against a barrier makes no fuss)
    else super.hear(name, d);
  }
  glitter(p, n, cs = ['#ffe14a', '#ffffff', '#ffe14a']) { this.burst({ x: p[0], y: p[1], z: p[2] }, n, () => ({ vx: rnd(3.4), vy: rnd(3.4), vz: rnd(4.6, 0.6), g: 6, drag: 1, s: rnd(0.26, 0.13), s1: 0.05, c: cs[Math.floor(Math.random() * cs.length)], k: 2, r: rnd(3), vr: rnd(8), life: rnd(1, 0.6) })); }
  /** A bubble bursts. */
  popped(q) { const p = { x: q.at[0], y: q.at[1], z: q.at[2] + 0.6 }; this.burst(p, 16, (i) => { const a = (i / 16) * TAU; return { vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, vz: rnd(2.4, -0.6), drag: 2.5, s: 0.13, s1: 0.03, c: '#dff4ff', k: 4, life: rnd(0.6, 0.4) }; }); }
  honk(id) {
    const run = this.run, b = run.ball;
    this.snd.play('horn', id);
    this.honkAt = run.clock;
    for (const q of this.folk?.all || []) if (q.state !== 'home') q.hop = 0.9 + Math.random() * 0.3;
    for (let i = 0; i < 6; i++) this.bit({ x: b.x + rnd(0.4), y: b.y + rnd(0.4), z: b.z + 0.7 }, { vx: rnd(1.8), vy: rnd(1.8), vz: rnd(3.4, 1.6), r: rnd(0.4), s: 0.28, s1: 0.18, c: ['#ff5f5f', '#ffd23f', '#3fb8ff', '#8a7bff'][i % 4], k: 8, life: 1.1 });
  }
  extras(d) {
    super.extras(d);
    this.folk?.draw(d);
    const run = this.run, b = run?.ball;
    if (!this.rider || !run || this.fly) return;
    // the robot on the ball: looks where it's going, and round at you when it needs a button
    const D = this.cam.d || run.dir, won = run.state === 'won', turn = (this.turned = (this.turned || 0) + ((this.waits || won ? 1 : 0) - (this.turned || 0)) * 0.09), v = Math.hypot(b.vx, b.vy);
    stand(this.onTop ||= new Float64Array(12), b.x, b.y, b.z + R * 0.93, Math.atan2(D[0], D[1]) + turn * Math.PI);
    drawFriend(d, this.rider, this.onTop, 0.6, { t: run.clock, wave: turn > 0.6 ? 1 : 0, dance: won ? 1 : clamp(v / 9, 0, 0.4), solid: true });
  }
  fireworks() {
    const run = this.run, b = run.ball, D = this.cam.d || [0, 1, 0];
    for (let i = 0; i < 7; i++) {
      const p = { x: b.x + D[0] * rnd(16, 7) + rnd(8), y: b.y + D[1] * rnd(16, 7) + rnd(8), z: b.z + rnd(7.5, 4) }, c = ['#ff5f5f', '#ffd23f', '#3fb8ff', '#8a7bff', '#5fd068', '#ff6fc0', '#ffffff'][i];
      setTimeout(() => { if (!this.run) return; this.snd.play('pop'); this.burst(p, 34, (j) => { const a = j * 2.4, h = 1 - (2 * (j + 0.5)) / 34, r = Math.sqrt(1 - h * h); return { vx: Math.cos(a) * r * 5.4, vy: Math.sin(a) * r * 5.4, vz: h * 5.4, g: 3, drag: 1.1, s: rnd(0.3, 0.18), s1: 0.05, c: j % 4 ? c : '#ffffff', k: 2, life: rnd(1.7, 1.1) }; }); }, i * 260);
    }
  }
  thin(d) { this.folk?.bubbles(d); }
  draw(dt, o) {
    const run = this.run;
    if (run && this.track && !this.fly) {
      this.folk.update(Math.min(dt, 0.1));
      const E = this.cam.eye, P = this.at3 ||= [];
      for (const t of this.track.team.things) if (t.fx && (t.cx - E[0]) ** 2 + (t.cy - E[1]) ** 2 < 2600) t.fx(this, run, dt);
      // friends in bubbles now and then lose a little one
      if (Math.random() < dt * 1.2) for (const q of this.folk.all) if (q.state === 'ride' && Math.random() < 0.4) { P[0] = q.at[0] + rnd(0.3); this.bit({ x: P[0], y: q.at[1] + rnd(0.3), z: q.at[2] + 0.9 }, { vx: rnd(0.3), vy: rnd(0.3), vz: rnd(0.9, 0.4), s: rnd(0.14, 0.07), c: '#ffffff', k: 4, life: 1.1 }); }
    } else if (run && this.track) this.folk?.update(0.001);
    return super.draw(dt, o);
  }
  point(x, y, z) { return this.d.spot(x, y, z); }
}
