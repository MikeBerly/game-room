/*
 * hop3-stage.js — Fruit Hop on the screen: moves the runners (hop3-sim.js), draws the picture (hop3-draw.js), follows them
 * with the camera, and makes the juice, the sparks and the sounds. The menus, the glass and the saving are in hop3.js.
 *
 *   const st = new HopStage(box, { audio, calm })     puts its canvas at the back of the box; throws if it can't
 *   st.start({ road, way, runners: [{ id, who, y, hearts, wants, hero }], home, flags, stones })    a new run
 *   st.preview(place, runner)                         behind the menu: somebody runs along, and nothing makes a sound
 *   st.tap(i)                                         runner i taps
 *   st.frame(dt, ms, ev)                              moves everything along and draws one picture; ev(name, data, runner)
 *   st.finish(home)                                   the counter: the glass is filled, whirled and drunk
 *   st.spot(x, y, z)                                  where that is on the screen
 *   st.stop()                                         lets go of everything
 */
import { HopDraw, RUN, ROCKET } from './hop3-draw.js';
import { FRUIT, FLESH, INK, GLASS, COIN, GOLD, HEART, smoothie } from './hop3-looks.js';
import { THEMES, orb, NEAR } from './hop3-land.js';
import { HopSounds } from './hop3-sound.js';
import { newRun, step, floorAt, zOf, topZ, placeOf, sizeOf, SEA } from './hop3-sim.js';
import { fruitById } from './hop3-fruit.js';
import { MAT } from './roll3-things.js';
import { heroOf, drawHero, heroReady } from './hero.js';

const SHARP = [2, 1.6, 1.3, 1.05, 0.85, 0.7]; // dots per px, from the sharpest picture to the fastest
const TAU = Math.PI * 2, rnd = (a = 1, b = -a) => b + Math.random() * (a - b), pick = (l) => l[Math.floor(Math.random() * l.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
export const HUES = ['#ff5b5b', '#ff9a3c', '#ffd23f', '#4fd46a', '#3fa7ff', '#8a5cff', '#ff5fa2'];
const HALF = [orb(0, 0, 0, [0.62, 0.55, 0.3], '#4fb552', MAT.gloss), orb(0, 0, 0.1, [0.55, 0.49, 0.24], '#ff5468', MAT.gloss), ...Array.from({ length: 6 }, (_, i) => orb(Math.sin(i * 1.05) * 0.3, Math.cos(i * 1.05) * 0.27, 0.33, [0.04, 0.04, 0.05], INK, MAT.gloss))];

/** My own character as a picture with a white edge, like a sticker. */
export function heroCell(kid, name = `me:${kid.id}`, size = 420) {
  const h = heroOf(kid.id);
  return {
    name, size, h: h.kind === 'emoji' ? 1.15 : 1.62, ready: heroReady(h),
    draw(g, s) {
      const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = s;
      const p = a.getContext('2d'), q = b.getContext('2d'), edge = s * 0.018;
      if (h.kind === 'emoji') { p.translate(s, 0); p.scale(-1, 1); } // (animals and cars look to the left there, and we run to the right)
      drawHero(p, h, kid.avatar, s / 2, s * (h.kind === 'emoji' ? 1.0 : 0.975), s * (h.kind === 'emoji' ? 1.24 : 0.95));
      q.drawImage(a, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#ffffff'; q.fillRect(0, 0, s, s);
      for (let i = 0; i < 16; i++) g.drawImage(b, Math.sin((i / 16) * TAU) * edge, Math.cos((i / 16) * TAU) * edge);
      g.drawImage(a, 0, 0);
    },
  };
}

export class HopStage {
  constructor(host, { audio = () => null, calm = false, sharp = 0 } = {}) {
    Object.assign(this, { host, calm, snd: new HopSounds(audio), t: 0, runners: [], bits: [], drops: [], puddles: [], flat: [], pulls: [], rate: 1, coach: null, numK: 1, press: new Map(), spring: new Map(), soon: [], flags: [], home: null, shake: 0, kick: 0, quiet: false, mode: 'side', lead: 5, back: 0, wideX: 24, b: 0, road: null, cells: [] });
    this.sharp = clamp(sharp, 0, SHARP.length - 1); this.slowest = SHARP.length; this.ms = 16; this.frames = 0;
    this.gone = (th) => this.runners.length > 0 && this.runners.every((r) => r.wait || r.run.gone.has(th.id));
    this.make();
  }
  make() {
    this.cv = document.createElement('canvas'); this.cv.className = 'roll3-canvas'; this.cv.setAttribute('aria-hidden', 'true'); this.host.prepend(this.cv);
    try { this.d = new HopDraw(this.cv); } catch (e) { this.cv.remove(); throw e; }
    if (this.cells.length) this.d.pics(this.cells);
  }
  /** The iPad took the drawing away (it does that to apps in the background): start again with a new canvas. */
  revive() {
    const now = performance.now();
    if (now - (this.triedAt || -9e9) < 1000) return;
    this.triedAt = now;
    this.cv.remove();
    try { this.make(); } catch { return; }
    if (this.road) { this.d.world(this.road, this.seed); this.d.build(this.road.X(this.b), Infinity); }
  }
  stop() { this.snd.hush?.(); this.d.dispose(); this.cv.remove(); this.runners = []; this.road = null; }
  size() { return [this.host.clientWidth || innerWidth, this.host.clientHeight || innerHeight]; }
  /** Pictures for the scene: they stay when the drawing is made again. */
  pics(list) { for (const q of list) { const c = typeof q === 'string' ? { name: q, size: 96 } : q; if (!this.cells.some((o) => o.name === c.name) || c.again) { this.cells = this.cells.filter((o) => o.name !== c.name); this.cells.push(c); } } this.d.pics(list); }

  /* ---------- a new run ---------- */
  start({ road, seed = 1, runners, home = null, flags = [], stones = false, tune, pics = [], b0 = 0, coach = null, numK = 1 }) {
    Object.assign(this, { road, seed, home: null, homeOf: home, guest: null, party: null, hurry: false, flags, stones, quiet: false, mode: 'side', from: null, shake: 0, kick: 0, b: b0, high: 0, still: false, place: null, cut: null, rate: 1, coach, numK, scene: null });
    for (const l of ['bits', 'drops', 'puddles', 'flat', 'pulls', 'soon']) this[l].length = 0;
    this.press.clear(); this.spring.clear();
    this.lag = Math.max(0, ...runners.map((q) => q.lag || 0));
    this.runners = runners.map((q, i) => ({ i, k: 1, y: 0, y0: q.y || 0, flat: 0, flip: 0, flipT: null, wave: 0, dance: 0, dizzy: 0, blink: !this.calm, turn: RUN, press: false, sound: true, ...q, run: q.run || newRun(road, { way: q.way || road.way, hearts: q.hearts ?? null, wants: q.wants || null, lag: q.lag || 0, power: q.power || null }) }));
    this.wants = this.runners[0]?.show ? (th) => this.runners[0].show(th) : null;
    if (this.easy && this.sharp > 0 && this.sharp - 1 < this.slowest) this.sharp--; // (it ran smoothly: try a sharper picture)
    this.easy = false;
    this.pics([...road.places.map((p) => p.em).filter(Boolean), ...pics]);
    this.d.world(road, seed);
    this.enter();
    if (tune) this.snd.tune(tune);
    this.camera(0);
    this.d.build(road.X(b0), 90);
    return this.runners.map((r) => r.run);
  }
  /** Behind the menu. */
  preview(road, runner, seed = 3) { this.start({ road, seed, runners: [{ ...runner, way: 'help', sound: false }] }); this.quiet = true; this.mode = 'menu'; this.camera(0); }
  /** Which place we are in now. */
  enter() {
    const p = this.road.placeAt(this.b);
    if (p === this.place) return false;
    this.place = p; this.snd.tune(p.id); this.snd.at = 0;
    return true;
  }
  /** A fruit is thrown in, from in front of the picture (that is where the one who throws sits) to its place on the road. */
  throwIn(th) { th.t0 = this.t; th.dur = this.calm ? 0.3 : 0.62; th.from = [this.road.X(th.b) - 1.5, -8, this.high - 1.2]; this.after(th.dur, () => { this.puff(this.road.X(th.b), 0, th.z, 6, 0.9); if (!this.quiet) this.snd.play('land'); }); }
  /** The friend's runner on this iPad bumped into something on theirs. */
  wobble(i) { const r = this.runners[i]; if (!r || r.wait) return; r.dizzy = 1; r.run.safe = Math.max(r.run.safe, 1.4); r.blink = !this.calm; const x = this.road.X(r.run.b); this.burst(6, () => ({ x, y: r.y - 0.2, z: r.run.y + 1, vx: rnd(3), vy: rnd(1), vz: rnd(3, 0.6), g: 6, s: rnd(0.22, 0.12), c: '#ffd23f', k: 2, vr: rnd(9), life: rnd(0.8, 0.5) })); }
  tap(i = 0) { const r = this.runners[i]; if (r) r.press = true; }
  after(s, f) { this.soon.push({ s, f }); }

  /* ---------- one picture ---------- */
  frame(dt, ms = 16, ev = () => {}) {
    if (!this.road) return false;
    if (this.d.lost) { this.revive(); if (this.d.lost) return false; }
    if (this.quiet) { this.skipped = !this.skipped; this.kept = (this.kept || 0) + dt; if (this.skipped) return true; dt = this.kept; this.kept = 0; } // (behind the menu: half as often)
    dt = Math.min(dt, 0.06);
    this.t += dt;
    for (let i = this.soon.length - 1; i >= 0; i--) if ((this.soon[i].s -= dt) <= 0) { const q = this.soon[i]; this.soon.splice(i, 1); q.f(); }
    if (!this.still) this.move(dt, ev);
    this.homeAt(); this.partying(dt); this.guests(dt); this.scene?.frame(dt, this);
    this.juice(dt);
    this.camera(dt);
    const ok = this.show();
    if (!this.quiet) this.pace(ms);
    return ok;
  }
  /** Draws what is there now. (Also while the game is paused: the iPad may be turned.) */
  show() {
    if (!this.road || this.d.lost) return false;
    const [w, h] = this.size();
    if (this.shape !== `${w}x${h}`) this.camera(0);
    this.d.resize(w, h, this.quiet ? Math.min(1, SHARP[this.sharp]) : Math.min(window.devicePixelRatio || 1, SHARP[this.sharp]));
    if (this.road.cutAt !== this.cut) { this.cut = this.road.cutAt; if (this.cut != null) this.d.redo(this.road.X(this.cut)); }
    this.d.build(this.road.X(this.b), this.quiet ? 4 : this.still ? 9 : 2.5);
    return this.d.frame(this, this.cam);
  }
  /** Whoever stood at the start jumps for joy, then stays behind. */
  guests() {
    const g = this.guest;
    if (!g) return;
    g.jump = Math.max(0, Math.sin(this.t * 5)) * (g.bye ? 0.45 : 0.18);
    if (this.road.X(this.b) > g.x + 22) this.guest = null;
  }
  /** Drops the sharpness when the pictures come too slowly, and tries again later. */
  pace(ms) {
    if (document.hidden || ms > 250) return;
    this.frames++;
    this.ms += (ms - this.ms) * 0.04;
    if (this.frames < 90) return;
    if (this.ms > 21.5 && this.sharp < SHARP.length - 1) { this.sharp++; this.slowest = Math.min(this.slowest, this.sharp - 1); this.frames = 30; this.ms = 17; return; }
    if (this.frames > 500) this.easy = this.ms < 17.4;
  }
  move(dt, ev) {
    for (const r of this.runners) { if (this.rate < 0.6) r.jog = (r.jog || 0) + dt * (1 - this.rate) * 4.6; r.shell = Math.max(0, (r.shell || 0) - dt * 1.4); } // (the world waits: they run on the spot)
    dt *= this.rate;
    const n = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / n;
    for (let i = 0; i < n; i++) for (const r of this.runners) {
      if (r.hide || r.wait) continue;
      const press = r.press; r.press = false;
      r.before?.(r, h);
      step(r.run, h, press, (name, a, b) => this.hear(r, name, a, b, ev));
    }
    const lead = this.runners.reduce((a, r) => (!r.wait && (!a || r.run.lag < a.run.lag) ? r : a), null) || this.runners[0];
    this.b = lead ? lead.run.b + (lead.run.state === 'won' ? 0 : lead.run.lag) : this.b;
    // whoever is out of hearts floats along in a bubble
    for (const r of this.runners) if (r.float && r !== lead) { const q = r.run; q.b = this.b - q.lag; q.on = false; q.arc = q.top = q.ride = q.vine = q.bubble = null; q.vy = 0; q.safe = 0; q.y += (Math.max(lead.run.y * 0.5, this.ground(q.b)) + 1.5 + Math.sin(this.t * 1.9) * 0.16 - q.y) * (1 - Math.exp(-2.4 * dt)); r.wave = 1; }
    if (this.enter() && this.b > 1) ev('place', this.place);
    for (const r of this.runners) {
      const lane = r.run.ride?.k === 'cart' ? 0 : r.run.ride?.k === 'dino' ? r.y0 * 1.7 : r.y0;
      if (r.y !== lane) r.y += (lane - r.y) * (1 - Math.exp(-9 * dt));
      r.flat = Math.max(0, r.flat - dt * 5.5);
      if (r.flipT != null) { r.flipT += dt / r.flipD; r.flip = smooth(r.flipT); if (r.flipT >= 1) { r.flipT = null; r.flip = 0; } }
      r.dizzy = Math.max(0, r.dizzy - dt * 0.9);
      const run = r.run, on = run.on && run.state === 'play' && !run.top;
      if (on && !run.ride && !this.quiet) { r.dust = (r.dust || 0) + dt; if (r.dust > 0.16) { r.dust = 0; this.puff(this.road.X(run.b) - 0.2, r.y, run.y + 0.05, 1, 0.5); } }
      if (run.ride && !this.quiet) this.riding(r, dt);
    }
  }
  riding(r, dt) {
    const run = r.run, k = run.ride.k, x = this.road.X(run.b);
    r.way = (r.way || 0) + dt;
    if (k === 'board' && r.way > 0.03) { r.way = 0; if (run.on) for (let i = 0; i < 2; i++) this.bit({ x: x - 1 + rnd(0.3), y: r.y + rnd(0.4), z: SEA + 0.1, vx: -rnd(2.4, 0.8), vz: rnd(3.2, 1.4), vy: rnd(1.2), g: 9, s: rnd(0.2, 0.1), c: pick(['#ffffff', '#dff6ff', '#bfeaff']), life: rnd(0.6, 0.35) }); }
    if (k === 'sled' && r.way > 0.05) { r.way = 0; if (run.on) this.bit({ x: x - 0.8, y: r.y + rnd(0.4), z: run.low + 0.08, vx: -rnd(1.8, 0.5), vz: rnd(2, 0.7), vy: rnd(0.8), g: 6, s: rnd(0.17, 0.08), c: '#ffffff', life: rnd(0.6, 0.35) }); }
    if (k === 'cart' && r.way > 0.14) { r.way = 0; if (run.on) { this.snd.play('rail'); for (let i = 0; i < 2; i++) this.bit({ x: x - 0.4 + rnd(0.3), y: r.y - 0.45, z: run.low + 0.08, vx: -rnd(3, 1), vz: rnd(2, 0.5), g: 10, s: rnd(0.08, 0.04), c: pick(['#ffe27a', '#ffb43f', '#ffffff']), life: rnd(0.35, 0.2) }); } }
    if (k === 'dino') { const s = Math.floor((x * 2.1) / Math.PI); if (s !== r.steps && run.on) { r.steps = s; this.snd.play('stomp', 0.6); this.puff(x + rnd(0.6), r.y, run.low, 2, 0.9); this.shake = Math.max(this.shake, 0.16); } }
  }

  /* ---------- what happens ---------- */
  hear(r, name, a, b, ev) {
    const run = r.run, road = this.road, x = road.X(run.b), y = r.y, z = run.y, loud = r.sound && !this.quiet, play = (n, v) => loud && this.snd.play(n, v), turn = (d, beats = 1) => { r.flipT = 0; r.flipD = d * beats * road.T(run.b); };
    if (name === 'beat') { if (loud && r === this.runners[0] && run.state === 'play') this.snd.beat(a); }
    else if (name === 'hop') { r.flat = 0; if (run.ride) { play(run.ride.k === 'board' ? 'splash' : 'hop', 0.5); if (run.ride.k === 'dino') play('roar'); } else { play('hop'); if (loud) this.snd.next(0.55); this.puff(x, y, z, 4, 0.8); } }
    else if (name === 'double') { turn(0.75); play('double'); this.ringOf(x, y, z + 0.2, '#ffffff'); }
    else if (name === 'flip') { turn(0.7); play('double'); this.twinkle(x, y, z + 0.8, 5); }
    else if (name === 'ready') { r.flat = 1; play('blop', 2); } // (a tap that came too early: down on their knees, and off in a moment)
    else if (name === 'flap') { play('flap'); this.puff(x, y, z - 0.1, 3, 0.7); }
    else if (name === 'super') { turn(0.9, 1); play('super'); this.kick = 1; this.twinkle(x, y, z + 0.4, 12); this.ringOf(x, y, z + 0.1, '#ffe27a'); }
    else if (name === 'land') { r.flat = 1; play('land'); this.puff(x, y, z, 5, 0.9); }
    else if (name === 'clunk') { play(run.ride?.k === 'board' ? 'splash' : 'stomp', 0.6); if (run.ride?.k === 'board') this.splash(x, y, 0.7); else this.puff(x, y, run.low, 6, 1); }
    else if (name === 'squash') this.squash(r, a, b, loud);
    else if (name === 'tramp') { this.press.set(a.id, this.t); play('tramp'); if (loud) this.snd.next(1); this.kick = Math.max(this.kick, 0.7); this.ringOf(road.X(a.b), 0, a.z + 0.4, '#ff8fc4'); }
    else if (name === 'glide') { play('flap'); play('double'); this.puff(x, y, z + 0.2, 5, 0.8); this.ringOf(x, y, z + 0.3, '#dff6ff'); }
    else if (name === 'shell') { turn(1.1); r.shell = 1; play('tramp'); this.ringOf(x, y, z + 0.6, '#7be0ff', 1.7); this.twinkle(x, y, z + 0.7, 10, '#7be0ff'); }
    else if (name === 'ball') { const X = road.X(a.b), h = a.z + 0.45, c = ['#ff5f7a', '#ff9a3c', '#ffc53a', '#4fc46a', '#3fa7ff', '#a06bff'][a.hue % 6]; play('pop'); this.burst(14, (i) => ({ x: X + Math.sin(i) * 0.35, y: -0.2, z: h + Math.cos(i) * 0.35, vx: Math.sin(i * 1.7) * 3.4 + 2, vz: Math.cos(i * 1.7) * 3.4, g: 5, s: rnd(0.22, 0.1), s1: 0.05, c, k: 1, vr: rnd(9), life: rnd(0.7, 0.4) })); if (a.ok) this.confetti(X, -0.2, h, 34); }
    else if (name === 'coin') { play('coin'); const [q, h] = placeOf(road, a, run.b); if (run.power === 'magnet') this.pull(r, road.X(q), h + 0.3, COIN); this.twinkle(road.X(q), 0, h + 0.3, 3, '#ffe27a', 0.12); }
    else if (name === 'gold') { play('gold'); if (run.power === 'magnet') this.pull(r, road.X(a.b), a.z, GOLD); const h = a.z + 0.5, X = road.X(a.b); this.twinkle(X, 0, h, 22, '#ffd23f', 0.22); this.ringOf(X, 0, h, '#ffd23f', 1.9); }
    else if (name === 'heart' || name === 'bonus') { play('heart'); if (run.power === 'magnet') this.pull(r, road.X(a.b), a.z, HEART); for (let i = 0; i < 9; i++) this.bit({ x: x + rnd(0.3), y: y - 0.2, z: z + 0.9 + rnd(0.3), vx: rnd(1.5) + 2.5, vy: rnd(0.8), vz: rnd(3.2, 1), g: 2, s: rnd(0.26, 0.14), c: pick(['#ff4d7d', '#ff8fb0', '#ffffff']), k: 5, life: rnd(1.1, 0.7) }); }
    else if (name === 'bump') { play('bonk'); r.dizzy = 1; if (loud) this.shake = Math.max(this.shake, 0.75); this.burst(9, () => ({ x: x + 0.3, y: y - 0.2, z: z + 0.8, vx: rnd(3.4), vy: rnd(1.5), vz: rnd(3.4, 0.6), g: 6, s: rnd(0.24, 0.13), c: pick(['#ffd23f', '#ffffff', '#ff9a3c']), k: 2, vr: rnd(9), life: rnd(0.8, 0.5) })); }
    else if (name === 'crunch') { play('crunch'); if (loud) this.shake = Math.max(this.shake, 0.3); this.crumble(road.X(a.b), a.z + 0.4, a.k === 'fruit' ? '#ffd23f' : a.z < -0.5 ? '#7a57b8' : pick(['#8a5a3a', '#5a9e4c', '#b0a090'])); }
    else if (name === 'fall') { play('splash', 1.2); this.splash(x, y, 1.3); if (loud) this.shake = Math.max(this.shake, 0.4); }
    else if (name === 'dip') { turn(0.9, 1.2); play('splash', 1); this.splash(x, y, 1.1); }
    else if (name === 'pop') { play('pop'); this.burst(10, (i) => ({ x: x + Math.sin(i) * 0.8, y, z: z + 0.7 + Math.cos(i) * 0.8, vx: Math.sin(i) * 2, vz: Math.cos(i) * 2, s: 0.12, c: '#dff4ff', k: 4, life: 0.5 })); }
    else if (name === 'mount') { play({ dino: 'roar', cart: 'rail', sled: 'glide', board: 'splash', fly: 'flap' }[a.k], 0.7); this.twinkle(x, y, z + 0.5, 8); }
    else if (name === 'vine') play('vine');
    else if (name === 'letgo') { turn(0.9, a.far ? 1.6 : 1); play(a.far ? 'super' : 'double'); }
    else if (name === 'off') { turn(0.9, 1.1); play('double'); }
    else if (name === 'finish') { r.flat = 0; }
    ev(name, a, r, b);
  }
  /** Something that was too far away comes flying (for who has a magnet). */
  pull(r, x, z, parts) { if (Math.abs(x - this.road.X(r.run.b)) > 0.7 || Math.abs(z - r.run.y - 0.5) > 0.9) this.pulls.push({ x, z, parts, i: r.i, t: this.t }); }
  /** The best bit. by: what squashed it (feet, or what they ride on). */
  squash(r, th, by, loud) {
    const run = r.run, road = this.road, f = fruitById[th.f], [q, z] = placeOf(road, th, run.b), x = road.X(q), big = f.r > 0.6 ? 1.7 : 1, wet = z < -0.5, top = z + f.h, y = r.y * 0.6, C = [f.juice, f.juice, ...(FLESH[th.f] || [f.juice, '#ffffff'])], ride = !!by;
    if (loud) { this.snd.play('squash', big); this.snd.next(1.15); }
    this.kick = Math.max(this.kick, 0.25 * big);
    if (big > 1 && loud) this.shake = Math.max(this.shake, 0.22);
    const many = Math.round((this.calm ? 8 : 17) * big);
    for (let i = 0; i < many; i++) { const a = rnd(TAU, 0), v = rnd(4.4, 1.6) * (0.8 + big * 0.2); this.drop({ x: x + Math.sin(a) * f.r * 0.5, y: y + Math.cos(a) * f.r * 0.4, z: z + f.h * 0.4, vx: Math.sin(a) * v + (ride ? 5 : 1.2), vy: Math.cos(a) * v * 0.6 - 0.8, vz: rnd(6.4, 2) * (0.75 + big * 0.25), s: rnd(0.11, 0.045) * (0.85 + big * 0.15), c: pick(C), g: 15, floor: wet ? SEA : z, wet }); }
    if (th.f === 'melon') for (let i = 0; i < 2; i++) this.drop({ x: x + rnd(0.2), y: y - 0.2, z: z + 0.7, vx: (ride ? 7 : 1.5) + (i ? 1.6 : -2.6), vy: rnd(-0.6, -2.4), vz: rnd(8, 5.6), s: 0.85, parts: HALF, a: rnd(3), va: rnd(9, 4) * (i ? 1 : -1), g: 15, floor: -9, life: 1.5 });
    if (this.runners.some((o) => o !== r && !o.wait && !o.run.gone.has(th.id) && o.run.b < th.b + 0.1)) this.spring.set(th.id, this.t); // (the other one still wants to hop on it: it jumps up again)
    else if (!ride) this.flat.push({ x, y: 0, z: wet ? z + 0.1 : z, parts: FRUIT[th.f], t: this.t });
    if (wet) this.splash(x, y, 0.6 * big);
    else if (z < this.ground(q) + 0.12 || run.top) { this.puddles.push({ x, y, z: Math.max(z, this.ground(q)), c: f.juice, k: 0.62 * big, t: this.t, end: this.t + 5 }); if (this.puddles.length > 14) this.puddles.shift(); }
    this.bit({ x, y: y - 0.3, z: top, s: 0.5 * big, s1: 2.6 * big, c: f.juice, a: 0.4, k: 0, life: 0.2 });
  }
  ground(b) { const f = floorAt(this.road, b); return f ? zOf(f, b) : SEA; }

  /* ---------- sparks and drops ---------- */
  bit(o) { if (this.bits.length > 420) return; const q = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s: 0.12, c: '#ffffff', a: 1, r: 0, vr: 0, k: 0, life: 0.7, t: 0, ...o }; q.s0 = q.s; q.a0 = q.a; q.s1 ??= q.s * 0.35; this.bits.push(q); }
  burst(n, f) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) this.bit(f(i)); }
  drop(o) { if (this.drops.length < 150) this.drops.push({ vx: 0, vy: 0, vz: 0, g: 14, floor: -9, ...o, end: this.t + (o.life || rnd(1.3, 0.7)) }); }
  puff(x, y, z, n, k = 1) { const c = THEMES[this.place?.id]?.dust || '#ffffff'; this.burst(n, () => ({ x: x + rnd(0.25), y: y + rnd(0.3), z: z + 0.08, vx: rnd(1.1) - 0.8, vy: rnd(0.6), vz: rnd(1, 0.2), drag: 2.5, s: 0.13 * k, s1: rnd(0.4, 0.24) * k, a: 0.5, c, life: rnd(0.5, 0.3) })); }
  twinkle(x, y, z, n = 8, c = '#ffffff', s = 0.2) { this.burst(n, () => ({ x: x + rnd(0.35), y: y + rnd(0.3) - 0.2, z: z + rnd(0.35), vx: rnd(2.2), vy: rnd(1), vz: rnd(3, -0.6), g: 2.4, s: rnd(s, s * 0.5), s1: 0.03, c: Math.random() < 0.55 ? c : pick(['#ffffff', '#fff3a0']), k: pick([2, 3]), r: rnd(3), vr: rnd(6), life: rnd(0.9, 0.45) })); }
  ringOf(x, y, z, c, k = 1.3) { this.burst(12, (i) => { const a = (i / 12) * TAU, v = 2.6 * k; return { x, y, z, vx: Math.sin(a) * v, vy: Math.cos(a) * v * 0.7, drag: 2, s: 0.15, s1: 0.03, c, a: 0.9, life: 0.42 }; }); }
  splash(x, y, k = 1) { this.burst(Math.round(16 * k), (i) => { const a = (i / 16) * TAU, v = rnd(2.6, 1) * k; return { x: x + Math.sin(a) * 0.3 * k, y: y + Math.cos(a) * 0.25, z: SEA + 0.1, vx: Math.sin(a) * v, vy: Math.cos(a) * v * 0.6, vz: rnd(5.4, 2.4) * Math.sqrt(k), g: 13, s: rnd(0.2, 0.1), c: pick(['#ffffff', '#dff6ff', '#aee6ff']), life: rnd(0.8, 0.5) }; }); }
  crumble(x, z, c) { for (let i = 0; i < 14; i++) this.drop({ x: x + rnd(0.4), y: rnd(0.4), z: z + rnd(0.3), vx: rnd(8, 1), vy: rnd(2.4), vz: rnd(7, 2), s: rnd(0.13, 0.06), c, g: 15, floor: z - 0.4 }); }
  confetti(x, y, z, n = 40) { this.burst(n, (i) => ({ x: x + rnd(1.4), y: y + rnd(0.6), z: z + rnd(0.4), vx: rnd(3.4), vy: rnd(1.6) - 0.6, vz: rnd(8, 3.4), g: 7, drag: 1, s: rnd(0.17, 0.09), s1: 0.08, c: HUES[i % 7], k: i % 5 === 4 ? 2 : 1, r: rnd(3), vr: rnd(11), life: rnd(2.2, 1.2) })); }
  hearts(x, y, z, n = 10) { this.burst(n, () => ({ x: x + rnd(0.6), y: y + rnd(0.3) - 0.3, z: z + rnd(0.3), vx: rnd(0.8), vz: rnd(2.2, 0.8), g: -0.4, s: rnd(0.3, 0.16), s1: 0.12, c: pick(['#ff4d7d', '#ff8fb0', '#ffb3d0']), k: 5, life: rnd(1.6, 0.9) })); }
  juice(dt) {
    const B = this.bits, D = this.drops, t = this.t;
    for (let i = B.length - 1; i >= 0; i--) {
      const p = B[i];
      p.t += dt;
      if (p.t >= p.life) { B[i] = B[B.length - 1]; B.pop(); continue; }
      const u = p.t / p.life, q = p.drag ? Math.exp(-p.drag * dt) : 1;
      p.vz -= p.g * dt; p.vx *= q; p.vy *= q; p.vz *= p.drag ? q : 1;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt; p.s = lerp(p.s0, p.s1, u); p.a = p.a0 * (u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1);
    }
    for (let i = D.length - 1; i >= 0; i--) {
      const p = D[i];
      p.vz -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.va) p.a += p.va * dt;
      if (p.z < p.floor + 0.03 && p.vz < 0) { if (p.wet || Math.abs(p.y) > 1.5) p.end = Math.min(p.end, t); else { p.z = p.floor + 0.03; p.vx *= 0.25; p.vy *= 0.25; p.vz = p.vz < -3 ? -p.vz * 0.2 : 0; if (!p.vz) p.g = 0; } }
      if (p.end <= t) { D[i] = D[D.length - 1]; D.pop(); }
    }
    if (this.pulls.length && this.pulls[0].t + 0.28 < t) this.pulls.shift();
    for (const l of [this.puddles, this.flat]) for (let i = l.length - 1; i >= 0; i--) if ((l[i].end || l[i].t + 0.3) < t) l.splice(i, 1);
  }

  /* ---------- the camera: from the side, a bit from the left, so you see what is coming ---------- */
  camera(dt) {
    const [w, h] = this.size(), A = w / h, run = this.runners[0]?.run;
    this.shape = `${w}x${h}`;
    if (!this.road) return;
    const x = this.road.X(this.b), low = this.runners.length ? Math.max(...this.runners.map((r) => (r.hide || r.run.bubble ? 0 : r.run.y))) : 0, f = this.ground(this.b), g = run?.ride?.k === 'board' ? -0.6 : f < -0.5 ? this.high * 0.9 : f, want = low - g > 1.5 ? g + (low - g - 1.5) * 0.72 : g;
    this.high += (want - this.high) * (dt ? 1 - Math.exp(-3.6 * dt) : 1);
    this.kick = Math.max(0, this.kick - dt * 1.6); this.shake = Math.max(0, this.shake - dt * 2.6);
    const tan = clamp(0.445 / A, 0.3, 0.72);  // (always wide enough to see three beats ahead)
    const side = { d: 12.5, turn: 0.35, up: 2.0, look: 1.5 + this.high + (A < 1 ? 0.9 : 0), fov: 2 * Math.atan(tan) };
    const al = Math.atan(tan * A), left = 12.5 * Math.tan(al - 0.35); // how far the picture goes to the left of where the camera is
    const behind = this.lag * this.road.D0; // (whoever runs behind has to be in the picture too)
    side.x = x + left - (A > 1.7 ? 4.2 : 2.7) - behind * 0.6;
    this.wideX = 12.5 * Math.tan(Math.min(1.35, al + 0.35)) + 10; this.back = 6; this.lead = 6; this.wide = A > 1.7;
    let c = side;
    if (this.mode === 'menu') c = { ...side, d: 11, x: x + left - 3.4 + Math.sin(this.t * 0.2) * 0.8, look: side.look + 0.5 };
    if (this.mode === 'hello') c = { d: 9, turn: 0.1, up: 1.1, look: f + (A > 1.1 ? 1.75 : 2.2), fov: 2 * Math.atan(clamp(0.34 / A, 0.25, 0.66)), x: x - 0.15 - Math.min(0.5, behind * 0.3) };
    if (this.mode === 'home' && this.home) c = { d: 9 + behind * 0.6, turn: 0.14, up: 1.3, look: this.home.z + (A > 1.1 ? 1.6 : 2), fov: 2 * Math.atan(clamp(0.36 / A, 0.26, 0.66)), x: this.home.x - 1.2 - behind * 0.45 };
    if (this.mode === 'home' && this.home?.rocket) { c.d += 2.6; c.x += 0.9; c.look += 0.7 + Math.min(6, (this.home.up || 0) * 0.55); }
    if (this.mode === 'card' && this.home) c = { d: 9 + behind * 0.6, turn: 0.14, up: 1.5, look: this.home.z + (A > 1.1 ? -0.05 : 0.5), fov: 2 * Math.atan(clamp(0.38 / A, 0.29, 0.66)), x: this.home.x - 1.2 - behind * 0.45 }; // (they stand above the card with the stars)
    if (this.mode === 'cafe') { const half = A > 1 ? 7.05 : 5.4, tanV = clamp(half / 13.5 / A, 0.3, 0.86); c = { d: 13.5, turn: 0, up: 4.6, look: A > 1 ? 2.75 + (tanV - 0.39) * 5 : 2.2, fov: 2 * Math.atan(tanV), x: Math.sin(this.t * 0.16) * 0.3 }; this.wideX = 22; this.back = 14; } // (the order cards are below the terrace)
    if (this.mode === 'out') c = { d: 8, turn: 0.25, up: 1.3, look: this.high + (A > 1.1 ? 1.9 : 2.3), fov: 2 * Math.atan(clamp(0.34 / A, 0.26, 0.62)), x: x - 2 - behind * 0.5 };
    if (this.from) { const u = clamp((this.t - this.at) / this.dur, 0, 1), k = smooth(u); if (u >= 1) this.from = null; else c = Object.fromEntries(Object.keys(c).map((q) => [q, lerp(q === 'x' ? this.from.x + (this.mode === 'side' ? x - this.fromX : 0) : this.from[q], c[q], k)])); }
    this.now = c; this.nowX = x;
    const s = this.calm ? 0 : this.shake * this.shake * 0.22, j = () => rnd(1) * s, kick = this.calm ? 0 : this.kick * this.kick * 0.035;
    this.cam = { eye: [c.x + j(), -c.d, c.look + c.up + j()], look: [c.x + Math.tan(c.turn) * c.d + j() * 0.5, 0, c.look + j() * 0.5], up: [0, 0, 1], fov: c.fov * (1 + kick) };
  }
  /** Another way of looking: 'side' (to play), 'hello' (from the front), 'home' (the counter), 'menu'. */
  go(mode, dur = 0.8) { this.from = this.now ? { ...this.now } : null; this.fromX = this.nowX; this.at = this.t; this.dur = dur; this.mode = mode; }
  spot(x, y, z) { return this.d.spot(x, y, z); }
  /** Where a runner's head is on the screen. */
  headOf(i = 0) { const r = this.runners[i]; return this.spot(this.road.X(r.run.b), r.y, r.run.y + 1.5 * r.k); }

  /* ---------- whoever ordered it: at the start, and at the counter ---------- */
  /** They stand next to each other and look at you: the animal says what it wants. */
  hello(who) { this.still = true; this.mode = 'hello'; this.from = null; this.guest = { who, x: 1.55, y: 0.1, look: Math.PI + 0.3, wave: 1, jump: 0 }; for (const r of this.runners) { r.turn = Math.PI - 0.3; r.wave = 1; } this.camera(0); }
  /** Off they go. */
  off(dur = 1.3) {
    if (this.guest) { this.guest.bye = this.t; this.guest.wave = 1; }
    for (const r of this.runners) { r.turn = RUN; r.wave = 0; }
    this.go('side', dur); this.still = false;
  }
  /** The counter where it waits: as soon as we know where the road ends. */
  homeAt() {
    const e = this.road.end;
    if (this.home || e == null || !this.homeOf) return;
    const x = this.road.X(e + 1.15) + 1.5, f = floorAt(this.road, e + 1.3);
    this.home = { x, z: f ? zOf(f, e + 1.3) : 0, layers: [], wave: 0.5, dance: 0, jump: 0, c: '#ff5f7a', ...this.homeOf };
  }
  /**
   * The end of an order: what they took goes into the glass, is whirled into a smoothie, and drunk.
   * list: [{ f: fruit, n: how many }]. ev: 'pour' (i, n of it), 'whirr', 'done', 'slurp', 'aah', 'end'
   */
  finish(list, ev = () => {}) {
    this.homeAt();
    const size = Math.max(1, list.reduce((n, q) => n + q.n, 0)), gap = clamp(2.5 / list.length, 0.13, 0.36), pour = 1 + gap * list.length;
    this.go('home', 1);
    this.party = { t: 0, i: 0, list, size, gap, ev, did: new Set(), whirr: pour + 0.35, done: pour + 1.75, drink: pour + 2.7, aah: pour + 3.75, end: pour + 5 };
    if (this.home?.rocket) Object.assign(this.party, { drink: 1e9, aah: 1e9, fuel: pour + 2.1, count: pour + 3.1, lift: pour + 3.1 + 5 * 0.85, end: pour + 3.1 + 5 * 0.85 + 3.6 });
    if (this.home) { this.home.into = smoothie(list.map((q) => fruitById[q.f].juice)); this.home.wave = 0; }
    return this.party.end;
  }
  partying(dt) {
    const p = this.party, h = this.home;
    if (!p || !h) return;
    p.t += dt * (this.hurry ? 2.8 : 1);
    const once = (name, at, f) => { if (p.t >= at && !p.did.has(name)) { p.did.add(name); f?.(); p.ev(name); } }, top = h.z + 0.84 + GLASS.h + 0.1;
    while (p.i < p.list.length && p.t > 1 + p.i * p.gap) {
      const q = p.list[p.i++], f = fruitById[q.f], n = p.i;
      this.drop({ x: h.x, y: 0.12, z: top + 1.7, vz: -2.6, g: 12, s: 0.42 / Math.max(0.4, f.r), parts: FRUIT[q.f], a: rnd(0.5), va: rnd(5), life: 0.36 });
      this.after(0.33 / (this.hurry ? 2 : 1), () => { h.layers.push({ c: f.juice, h: 0, to: q.n / p.size }); this.snd.play('glass', [n, p.list.length]); p.ev('pour', n - 1, q); this.burst(7, () => ({ x: h.x + rnd(0.14), y: rnd(0.1), z: top - 0.1, vx: rnd(1.5), vy: rnd(0.8), vz: rnd(3, 1.4), g: 9, s: rnd(0.1, 0.05), c: f.juice, life: rnd(0.5, 0.3) })); });
    }
    for (const q of h.layers) if (p.t < p.drink) q.h += (q.to - q.h) * (1 - Math.exp(-dt * 11));
    once('whirr', p.whirr, () => { this.snd.play('whirr', 1.3); });
    if (p.t > p.whirr && p.t < p.done) { const u = (p.t - p.whirr) / 1.3; h.mix = smooth(u * 1.1); h.shake = Math.min(1, u * 5, (1 - u) * 6 + 0.01); h.jump = Math.abs(Math.sin(this.t * 7)) * 0.12; }
    once('done', p.done, () => { h.mix = 1; h.shake = 0; this.snd.play('done'); this.twinkle(h.x, -0.2, top, 22, '#ffd23f', 0.24); });
    if (p.t > p.done) { h.straw = Math.min(1, (p.t - p.done) / 0.4); h.jump = p.t < p.drink ? Math.abs(Math.sin((p.t - p.done) * 6)) * 0.4 : 0; }
    if (h.rocket && p.t > p.fuel) this.launch(p, h, dt, once);
    once('slurp', p.drink, () => { this.snd.play('slurp'); for (const q of h.layers) q.was = q.h; });
    if (p.t > p.drink && p.t < p.aah) { const u = clamp((p.t - p.drink) / 0.95, 0, 1); for (const q of h.layers) q.h = q.was * (1 - u * 0.94); h.look = Math.PI + 1.15; h.lean = 0.12 * Math.sin(u * Math.PI); }
    once('aah', p.aah, () => { h.look = undefined; h.lean = 0; h.dance = 1; h.wave = 1; this.snd.play('aah'); this.snd.play('cheer', 1); this.hearts(h.x + 1.45, -0.4, h.z + 1.9, 12); this.confetti(h.x + 0.2, -0.3, h.z + 1.2, 46); for (const r of this.runners) { r.dance = 1; r.wave = 1; r.turn = Math.PI + 0.1; } });
    once('end', p.end, null);
  }
  /** The countdown: the juice goes into the rocket, the friend climbs in, and off it goes. */
  launch(p, h, dt, once) {
    const X = h.x + ROCKET.x, u = clamp((p.t - p.fuel) / 0.8, 0, 1);
    h.straw = 0; h.jump = 0; h.fuel = u; h.gone = u >= 0.98; h.board = smooth((p.t - p.fuel - 0.1) / 0.8);
    for (let i = 5; i > 0; i--) if (p.t >= p.count + (5 - i) * 0.85 && !p.did.has(`c${i}`)) { p.did.add(`c${i}`); p.ev('count', i); }
    if (p.t > p.count + 1.7) { h.smoke = 1; if (Math.random() < dt * 34) this.bit({ x: X + rnd(0.5), y: ROCKET.y + rnd(0.3), z: h.z + 0.2, vx: rnd(2.6), vy: rnd(1), vz: rnd(0.8, 0.1), drag: 1.4, s: rnd(0.4, 0.2), s1: rnd(1, 0.6), a: 0.7, c: pick(['#ffffff', '#f0f0fa', '#ffe9d0']), life: rnd(1.3, 0.7) }); this.shake = Math.max(this.shake, 0.18); }
    once('lift', p.lift, () => { this.snd.play('rocket'); this.shake = 0.9; this.confetti(X - 1, -0.3, h.z + 1.6, 40); for (const r of this.runners) { r.wave = 1; r.dance = 1; r.turn = Math.PI + 0.1; } });
    if (p.t > p.lift) {
      const v = p.t - p.lift; h.up = 0.9 * v * v + 0.3 * v;
      if (Math.random() < dt * 60) this.bit({ x: X + rnd(0.16), y: ROCKET.y, z: h.z + h.up + 0.1, vx: rnd(0.8), vz: -rnd(5, 2), s: rnd(0.34, 0.18), s1: 0.06, a: 0.9, c: pick(['#ffd23f', '#ff9a3c', '#ff5f4a', '#ffffff']), life: rnd(0.7, 0.4) });
    }
  }
  /** Out of hearts: the camera comes closer, and the runner sits there with stars round the head. */
  over() { this.go('out', 0.9); this.snd.play('over'); for (const r of this.runners) r.blink = false; }
}
export { NEAR, topZ, sizeOf };
