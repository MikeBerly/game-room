/*
 * marble3-stage.js — the Marble Run on the screen: runs the machine (marble3-sim.js), draws it (marble3-draw.js), looks at it
 * with the camera, and makes the sparks and the sounds. Putting pieces down with the finger is in marble3-bench.js.
 *
 *   const st = new MarbleStage(box, { audio, calm })    puts its canvas at the back of the box; throws if it can't
 *   st.scene({ place, w, h, items, send, stars, … })    a board with its pieces, lying still
 *   st.lay(items)                                       the pieces have changed
 *   st.go(ev) / st.halt()                               the marbles roll; everything goes back
 *   st.frame(dt, ms, ev)                                moves everything along and draws one picture; ev(name, part, marble, value)
 *   st.board(px, py)                                    which place on the board is there, in squares
 *   st.card({ place, items, … }, w, h, done)            a picture of a machine, for a card: done(canvas) when it is ready
 *   st.stop()                                           lets go of everything
 */
import { MarbleDraw, bare } from './marble3-draw.js';
import { GROUND } from './marble3-land.js';
import { MarbleSounds } from './marble3-sound.js';
import { Machine, DT, R, KINDS, sizeOf, touches } from './marble3-sim.js';
import { HUE, clamp, lerp, smooth, TAU } from './marble3-looks.js';
import { paintBall } from './roll3-balls.js';

const SHARP = [2, 1.6, 1.3, 1.05, 0.85, 0.7]; // dots per px, from the sharpest picture to the fastest
const rnd = (a = 1, b = -a) => b + Math.random() * (a - b), pick = (l) => l[Math.floor(Math.random() * l.length)];
export const HUES = ['#ff5b5b', '#ff9a3c', '#ffd23f', '#4fd46a', '#3fa7ff', '#8a5cff', '#ff5fa2'];
export const FRAME = 0.53; // how wide the wooden frame is, in squares

export class MarbleStage {
  constructor(host, { audio = () => null, calm = false, sharp = 0 } = {}) {
    Object.assign(this, {
      host, calm, snd: new MarbleSounds(audio), t: 0, dt: 0, clock: 0, speed: 1, bits: [], soon: [], cells: [], cards: [], parts: [], marbles: [], stars: [], dots: [], ghosts: [], hands: [], tray: null, friend: null, m: null, running: false,
      shake: 0, quiet: false, room: null, look: null, lean: [0, 0], w: 12, h: 8, ball: '', walls: null, way: [], plan: null, still: 0,
    });
    this.sharp = clamp(sharp, 0, SHARP.length - 1); this.slowest = SHARP.length; this.ms = 16; this.frames = 0;
    this.make();
  }
  make() {
    this.cv = document.createElement('canvas'); this.cv.className = 'roll3-canvas'; this.cv.setAttribute('aria-hidden', 'true'); this.host.prepend(this.cv);
    try { this.d = new MarbleDraw(this.cv); } catch (e) { this.cv.remove(); throw e; }
    if (this.cells.length) this.d.pics(this.cells);
    if (this.ball) this.d.setBall(paintBall(this.ball));
  }
  /** The iPad took the drawing away (it does that to apps in the background): start again with a new canvas. */
  revive() {
    const now = performance.now();
    if (now - (this.triedAt || -9e9) < 1000) return;
    this.triedAt = now;
    this.cv.remove();
    try { this.make(); } catch { return; }
    if (this.at) this.d.place(...this.at);
  }
  stop() { this.snd.hush?.(); this.d.dispose(); this.cv.remove(); this.cards.length = 0; this.m = null; }
  size() { return [this.host.clientWidth || innerWidth, this.host.clientHeight || innerHeight]; }
  /** Pictures for the scene: they stay when the drawing is made again. */
  pics(list) { for (const q of list) { const c = typeof q === 'string' ? { name: q, size: 96 } : q; if (!this.cells.some((o) => o.name === c.name) || c.again) { this.cells = this.cells.filter((o) => o.name !== c.name); this.cells.push(c); } } this.d.pics(list); }
  /** Which marble rolls when it has no colour of its own. */
  marble(id) { if (id === this.ball) return; this.ball = id; this.d.setBall(paintBall(id)); }

  /* ---------- a board ---------- */
  /**
   * place, w, h; items: all the pieces on the board; send, gap: the marbles; stars: [[x, y], …];
   * friend: null for nobody; board: { legs, top, foot } or null for none; room: how much of the screen is for other things
   */
  scene({ place = 'toy', w = 12, h = 8, items = [], send = 'p', gap, stars = [], friend, board = {}, room = null, seed = 5, tune = place }) {
    if (this.easy && this.sharp > 0 && this.sharp - 1 < this.slowest) this.sharp--; // (it ran smoothly: try a sharper picture)
    this.easy = false;
    this.at = [place, { w, h, board, seed }];
    this.T = this.d.place(...this.at).T; this.placeId = place;
    Object.assign(this, { w, h, send, gap, room, running: false, plan: null, hands: [], tray: null, look: null, speed: 1, shake: 0, more: null, solid: null, ghosts: [], dots: [], way: [], marks: null, still: 0 });
    this.bits.length = this.soon.length = 0;
    this.stars = stars.map(([x, y]) => ({ x, y, got: 0 }));
    const who = friend === undefined ? this.T.friend : friend;
    this.friend = who ? { who, x: 0, y: 0, z: 0, k: 1.5, look: Math.PI - 0.38, wave: 0, dance: 0, jump: 0, head: 0, mood: 'hello', since: this.t } : null;
    this.snd.tune(tune);
    this.lay(items);
    this.layout(); this.camera(0);
  }
  /** The pieces lying on the board. (The marbles wait in the start.) */
  lay(items) {
    this.items = items; this.walls = null;
    const put = new Map(this.parts.map((p) => [p.it, p.put]));
    this.m = new Machine({ w: this.w, h: this.h, items, send: this.send, gap: this.gap });
    this.parts = this.m.parts; this.marbles = this.m.marbles; this.clock = 0; this.running = false;
    for (const p of this.parts) if (put.get(p.it) != null) p.put = put.get(p.it);
  }
  part(it) { return this.parts.find((p) => p.it === it); }
  /** It was just put down. */
  land(it) { const p = this.part(it), s = sizeOf(it); if (!p) return; p.put = this.t; const [x, y, z] = this.d.world(it.x + s.w / 2, it.y + s.h / 2, 0.3); this.burst(8, (i) => { const a = (i / 8) * TAU; return { x: x + Math.cos(a) * s.w * 0.4, y, z: z + Math.sin(a) * s.h * 0.4, vx: Math.cos(a) * 1.4, vz: Math.sin(a) * 1.4, drag: 3, s: 0.12, s1: 0.3, a: 0.55, c: '#ffffff', life: 0.4 }; }); }

  /* ---------- the marbles roll ---------- */
  /** How it is going to end: whether it is won, and when. (The same machine always goes the same way.) */
  foresee(items = this.items) {
    const m = new Machine({ w: this.w, h: this.h, items, send: this.send, gap: this.gap }), got = this.stars.map(() => 0), touched = new Set();
    let won = null, cup = null;
    const ev = (name, p) => { if (p) touched.add(p.it); if (name === 'cup') cup = p.it; if (name === 'won') won = m.t; };
    while (!m.over && m.t < 90) { m.step(ev); for (const q of m.marbles) if (q.state === 'air' || q.state === 'ride') this.stars.forEach((s, i) => { if (!got[i] && touches(q, [s.x, s.y])) got[i] = m.t; }); }
    return { won: m.won, at: won, cup: m.won ? cup : null, t: m.t, got, touched, m };
  }
  go(ev = null) {
    this.lay(this.items);
    this.plan = this.foresee();
    this.running = true; this.heard = new Set(); this.hear = ev; this.way = []; this.dots = []; this.speed = 1; this.slow = 1; this.over = false; this.snd.at = 0; this.still = 0;
    for (const s of this.stars) s.got = 0;
    if (this.friend) this.mood('watch');
  }
  /** Everything goes back to where it was; the way the marbles took stays on the board. */
  halt() {
    this.running = false; this.plan = null; this.look = null; this.speed = 1;
    this.lay(this.items);
    for (const s of this.stars) s.got = 0;
    for (const q of this.dots) q.a = 0.85;
    if (this.friend) this.mood('idle');
  }
  move(dt) {
    const p = this.plan;
    // the last moment before it is done: slowly, and close
    let want = this.speed;
    if (p?.won && !this.calm) { const left = p.at - this.clock; if (left < 0.62 && left > -0.12) want = 0.42; if (left < 1.1 && left > 0 && !this.look) { const [x, , z] = this.d.world(p.cup.x + 1, p.cup.y + 0.1); this.look = { x, z, k: 1.32, u: 0, dur: 1.0 }; } }
    this.slow += (want - this.slow) * (1 - Math.exp(-dt * 9));
    const m = this.m, to = this.clock + dt * this.slow;
    while (m.t < to && !m.over) { m.step(this.on); this.trail(); this.reach(); }
    this.clock = m.over ? to : m.t;
    this.marbles = m.marbles;
    for (const q of this.parts) if (q.k === 'trap') q.open = m.open[q.c];
  }
  /** Dots behind each marble, so you see the way it took. */
  trail() {
    for (const m of this.m.marbles) {
      if (m.state !== 'air' && m.state !== 'ride') continue;
      const w = (this.way[m.i] ||= { x: -9, y: -9 });
      if ((m.x - w.x) ** 2 + (m.y - w.y) ** 2 < 0.17) continue;
      if (w.x > -5 && this.dots.length < 900) this.dots.push({ x: w.x, y: w.y, c: m.c === 'p' ? this.T.dots : HUE[m.c], a: 1 });
      w.x = m.x; w.y = m.y;
    }
  }
  /** Has a marble got to a star? */
  reach() {
    this.stars.forEach((s, i) => { if (s.got) return; for (const m of this.m.marbles) if ((m.state === 'air' || m.state === 'ride') && touches(m, [s.x, s.y])) { s.got = this.t || 1e-6; const n = this.stars.filter((q) => q.got).length; if (!this.quiet) this.snd.play('star', n - 1); this.twinkle(s.x, s.y, 14, '#ffd23f', 0.24); this.tell('star', null, m, i); return; } });
  }
  tell(name, p, m, v) { this.hear?.(name, p, m, v); }

  /* ---------- what happens on the way ---------- */
  on = (name, p, m, v) => {
    const s = this.snd, see = this.room?.see, far = !!see && (m ? m.x < see[0] - 0.4 || m.x > see[1] + 0.4 : p ? p.x < see[0] - 1 || p.x > see[1] : false), loud = !this.quiet && !far, play = (n, k) => loud && s.play(n, k), x = m?.x ?? 0, y = m?.y ?? 0;
    // every new piece plays the next note of the tune
    if (p && !this.heard.has(p) && !['cup', 'spit', 'over'].includes(name)) { this.heard.add(p); if (p.k !== 'wall' && p.k !== 'fan') { if (loud) s.next(1); else if (far) s.at++; } }
    switch (name) {
      case 'drop': play('drop'); this.puff(x, y + 0.4, 4); { const q = this.parts.find((o) => o.k === 'start' && Math.abs(o.x + 0.5 - m.x) < 0.1); if (q) q.t = this.clock; } break;
      case 'land': play('tok', clamp((v || 2) / 6, 0.35, 1)); this.puff(x, y + R, 3, 0.8); break;
      case 'bump': play('bump', clamp((v || 1) / 4, 0.25, 1)); break;
      case 'dip': play('boing'); this.ring(x, y + 0.2, '#8dffb8', 1); break;
      case 'ding': play('ding'); this.notes(x, y); break;
      case 'press': play('press'); this.ring(x, y + 0.2, HUE[p.c] || '#ff6b6b', 0.9); break;
      case 'open': if (v) { play('open'); this.shake = Math.max(this.shake, 0.25); for (const q of this.parts) if (q.k === 'trap' && q.c === (p?.c)) this.twinkle(q.x + 1, q.y + 0.4, 10, HUE[q.c], 0.2); } break;
      case 'load': play('load'); break;
      case 'boom': play('boom'); this.shake = Math.max(this.shake, 0.7); this.confetti(x, y, 26, m.vx, m.vy); break;
      case 'dive': play('dive'); break;
      case 'paint': play('paint'); this.splash(x, y - 0.35, HUE[p.c]); break;
      case 'flip': play('flip'); break;
      case 'twin': play('twin'); this.twinkle(x, y + 0.6, 10, '#ff8fc4', 0.2); break;
      case 'hold': play('hold'); break;
      case 'slip': play('slip'); break;
      case 'door': play('door'); this.swirl(p.x + 0.5, p.y + 0.5, '#9b6bff'); break;
      case 'exit': play('exit'); this.swirl(x, y, '#3fd6c8'); break;
      case 'lift': play('lift'); break;
      case 'liftOut': play('liftOut'); break;
      case 'grab': play('grab'); this.ring(p.x + 0.5, p.y + 1.1, '#ff8f9c', 0.9); break;
      case 'let': play('let'); break;
      case 'loop': play('loop'); this.shake = Math.max(this.shake, 0.15); break;
      case 'slow': play('slow'); break;
      case 'tip': play('tip'); this.shake = Math.max(this.shake, 0.2); break;
      case 'fling': play('fling'); this.ring(x, y, '#c9a8ff', 1); break;
      case 'domino': play('domino', 1.4); break;
      case 'sink': play('sink'); this.splash(x, y, HUE[p.c], 6); break;
      case 'spit': play('spit'); this.puff(x, y, 5); break;
      case 'whoosh': play('whoosh'); break;
      case 'floor': play('floor'); this.puff(x, y + R, 9, 1.3); break;
      case 'stuck': case 'dizzy': play('oh'); this.puff(x, y, 6); break;
      case 'cup': { play('cup', [p.n, p.want]); if (loud) s.next(0.8); this.shake = Math.max(this.shake, 0.18); this.pop(p.x + 1, p.y + 0.1, HUE[p.c] || '#ffc21f', p.n >= p.want ? 22 : 10); if (this.friend) this.mood('cheer'); break; }
      case 'won': play('won'); this.confetti(this.plan?.cup ? this.plan.cup.x + 1 : this.w / 2, this.plan?.cup ? this.plan.cup.y : this.h / 2, 60, 0, -7); if (this.friend) this.mood('dance'); break;
      default:
    }
    this.tell(name, p, m, v);
  };

  /* ---------- sparks: in squares on the board ---------- */
  bit(o) { if (this.bits.length > 420) return; const q = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s: 0.12, c: '#ffffff', a: 1, r: 0, vr: 0, k: 0, life: 0.7, t: 0, ...o }; q.s0 = q.s; q.a0 = q.a; q.s1 ??= q.s * 0.35; this.bits.push(q); }
  burst(n, f) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) this.bit(f(i)); }
  puff(x, y, n, k = 1) { const [X, , Z] = this.d.world(x, y); this.burst(n, () => ({ x: X + rnd(0.16), y: rnd(0.15) - 0.2, z: Z + rnd(0.05), vx: rnd(1.1), vz: rnd(0.9, 0.1), drag: 2.5, s: 0.09 * k, s1: rnd(0.26, 0.16) * k, a: 0.5, c: this.T?.dark ? '#c9cfff' : '#ffffff', life: rnd(0.45, 0.28) })); }
  ring(x, y, c, k = 1) { const [X, , Z] = this.d.world(x, y); this.burst(12, (i) => { const a = (i / 12) * TAU; return { x: X, y: -0.3, z: Z, vx: Math.cos(a) * 3 * k, vz: Math.sin(a) * 3 * k, drag: 3, s: 0.12, s1: 0.03, c, a: 0.95, life: 0.42 }; }); }
  twinkle(x, y, n = 10, c = '#ffd23f', s = 0.2) { const [X, , Z] = this.d.world(x, y); this.burst(n, () => ({ x: X + rnd(0.2), y: -0.35 + rnd(0.1), z: Z + rnd(0.2), vx: rnd(2.6), vz: rnd(3, -1.6), g: 2.6, s: rnd(s, s * 0.5), s1: 0.03, c: Math.random() < 0.6 ? c : pick(['#ffffff', '#fff3a0']), k: pick([2, 3]), r: rnd(3), vr: rnd(6), life: rnd(0.9, 0.5) })); }
  notes(x, y) { const [X, , Z] = this.d.world(x, y); this.burst(4, () => ({ x: X + rnd(0.3), y: -0.5, z: Z + 0.2, vx: rnd(0.9), vz: rnd(2, 1), s: 0.24, s1: 0.16, c: pick(HUES), k: 8, life: rnd(1.1, 0.7) })); }
  swirl(x, y, c) { const [X, , Z] = this.d.world(x, y); this.burst(14, (i) => { const a = (i / 14) * TAU; return { x: X + Math.cos(a) * 0.5, y: -0.3, z: Z + Math.sin(a) * 0.5, vx: Math.cos(a + 1.4) * 1.8, vz: Math.sin(a + 1.4) * 1.8, drag: 2, s: 0.14, s1: 0.03, c: i % 3 ? c : '#ffffff', life: 0.5 }; }); }
  splash(x, y, c, n = 14) { const [X, , Z] = this.d.world(x, y); this.burst(n, () => ({ x: X + rnd(0.2), y: -0.2 + rnd(0.2), z: Z, vx: rnd(2.4), vy: rnd(0.4, -1), vz: rnd(4.4, 1.6), g: 12, s: rnd(0.13, 0.07), c, life: rnd(0.6, 0.35) })); }
  pop(x, y, c, n = 14) { const [X, , Z] = this.d.world(x, y); this.burst(n, (i) => ({ x: X + rnd(0.6), y: -0.3, z: Z, vx: rnd(2.6), vz: rnd(5.4, 2.4), g: 9, s: rnd(0.16, 0.08), c: i % 3 ? c : '#ffffff', k: i % 4 === 0 ? 2 : 0, r: rnd(3), vr: rnd(8), life: rnd(0.9, 0.5) })); }
  confetti(x, y, n = 40, vx = 0, vy = -6) { const [X, , Z] = this.d.world(x, y); this.burst(n, (i) => ({ x: X + rnd(0.6), y: -0.4 + rnd(0.2), z: Z + rnd(0.2), vx: vx * 0.3 + rnd(3.4), vy: rnd(0.4, -1.4), vz: -vy * 0.7 + rnd(3.4, -0.6), g: 7, drag: 1, s: rnd(0.17, 0.09), s1: 0.08, c: HUES[i % 7], k: i % 5 === 4 ? 2 : 1, r: rnd(3), vr: rnd(11), life: rnd(2.1, 1.1) })); }
  hearts(x, y, n = 8) { const [X, , Z] = this.d.world(x, y); this.burst(n, () => ({ x: X + rnd(0.6), y: -0.6, z: Z + rnd(0.3), vx: rnd(0.8), vz: rnd(2.2, 0.8), s: rnd(0.3, 0.16), s1: 0.12, c: pick(['#ff4d7d', '#ff8fb0', '#ffb3d0']), k: 5, life: rnd(1.6, 0.9) })); }
  juice(dt) {
    const B = this.bits;
    for (let i = B.length - 1; i >= 0; i--) {
      const p = B[i];
      p.t += dt;
      if (p.t >= p.life) { B[i] = B[B.length - 1]; B.pop(); continue; }
      const u = p.t / p.life, q = p.drag ? Math.exp(-p.drag * dt) : 1;
      p.vz -= p.g * dt; p.vx *= q; p.vy *= q; p.vz *= p.drag ? q : 1;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt; p.s = lerp(p.s0, p.s1, u); p.a = p.a0 * (u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1);
    }
  }
  after(s, f) { this.soon.push({ s, f }); }

  /* ---------- the friend beside the board ---------- */
  mood(m) { const f = this.friend; if (!f || f.mood === m && m !== 'cheer') return; f.mood = m; f.since = this.t; }
  moods(dt) {
    const f = this.friend;
    if (!f) return;
    const u = this.t - f.since, to = (k, v, s = 8) => { f[k] += (v - f[k]) * (1 - Math.exp(-s * dt)); };
    let wave = 0, dance = 0, jump = 0, head = 0;
    if (f.mood === 'hello') { wave = u < 2.4 ? 1 : 0; if (u > 2.6) this.mood('idle'); }
    else if (f.mood === 'idle') { const v = (this.t * 0.11 + f.x) % 1; wave = v > 0.94 ? 0.8 : 0; head = Math.sin(this.t * 0.7) * 0.18; }
    else if (f.mood === 'watch') { const m = this.marbles.find((q) => q.state === 'air' || q.state === 'ride'); head = m ? clamp((this.d.world(m.x, m.y)[0] - f.x) * 0.06, -0.6, 0.6) : 0; }
    else if (f.mood === 'cheer') { jump = u < 0.9 ? Math.abs(Math.sin(u * 7)) * 0.35 : 0; wave = 1; if (u > 1) this.mood(this.running && !this.m.over ? 'watch' : 'idle'); }
    else if (f.mood === 'dance') { dance = 1; jump = Math.abs(Math.sin(u * 6.4)) * 0.4; }
    else if (f.mood === 'oh') { head = 0; if (u > 1.4) this.mood('idle'); }
    to('wave', wave); to('dance', dance); to('head', head, 5); f.jump = jump;
  }

  /* ---------- where the board is on the screen ---------- */
  /** The board as big as it can be, the shelf with the pieces below it. */
  layout() {
    const [W, H] = this.size(), up = W < H * 1.08, { w, h } = this, q = this.room || {};
    this.shape = `${W}x${H}`; this.up = up;
    const foot = q.foot ?? (up ? clamp(H * 0.25, 150, 290) : clamp(H * 0.2, 84, 168)), head = q.head ?? (up ? 78 : 5), side = q.side ?? (up ? 4 : clamp(W * 0.07, 50, 84));
    // (see: only so much of it, as [from, to], right up to the edge of the screen where the other iPad goes on: join 'left' or 'right')
    const see = q.see, px = Math.max(6, Math.min(see ? (W - side) / (see[1] - see[0] + FRAME) : (W - side * 2) / (w + FRAME * 2), (H - head - foot) / (h + FRAME * 2))), spare = H - head - foot - (h + FRAME * 2) * px;
    const left = see ? (q.join === 'right' ? W - see[1] * px : -see[0] * px) : W / 2 - (w / 2) * px + (q.shift || 0), top = head + FRAME * px + Math.max(0, spare) * (up ? 0.3 : 0.5);
    const D = Math.max(19, H / 2 / (px * 0.32)), f = px * D;
    this.view = { W, H, px, left, top, right: left + w * px, a: left + (see ? see[0] : 0) * px, b: left + (see ? see[1] : w) * px, bottom: top + h * px, D, f, ex: (W / 2 - left) / px - w / 2, ez: h - (H / 2 - top) / px, fov: 2 * Math.atan(H / 2 / f), foot };
    // the friend stands at the bottom left, in front of everything (it is the one to ask for help)
    const F = this.friend;
    if (F) { const y = Math.min(-1.5, this.front(H - 5) - 0.4), s = f / (D + y), k = q.friend ?? (up ? clamp((H * 0.115) / s / 1.95, 0.6, 4) : clamp((foot + 44) / s / 1.95, 0.6, 4)); F.k = k; F.y = y; F.x = this.view.ex + ((q.fx ?? (up ? k * s * 0.72 + 6 : Math.max(k * s * 0.62, 54))) - W / 2) / s; F.z = this.view.ez - (H / 2 - 5) / s; F.look = Math.PI - 0.38; }
    this.arrange?.(); // (the shelf: marble3-bench.js)
  }
  /** How far in front something has to be so that the ground doesn't hide it, that low on the screen. (Upright screens show a lot of ground.) */
  front(sy) { const { H, D, f, ez } = this.view, low = sy - H / 2; return low <= 0 ? 0 : Math.min(0, ((ez - GROUND - 0.35) * f) / low - D); }
  camera(dt) {
    const [W, H] = this.size();
    if (this.shape !== `${W}x${H}`) this.layout();
    const V = this.view, L = this.look;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    // it leans a little towards the marble, so you see how deep everything is
    const m = this.running ? this.marbles.find((q) => q.state === 'air' || q.state === 'ride') : null, a = this.calm || this.hands.length || this.room?.see ? 0 : 1, wx = m ? (this.d.world(m.x, m.y)[0] - V.ex) * 0.2 * a : Math.sin(this.t * 0.22) * 0.5 * a, wz = m ? (this.d.world(m.x, m.y)[2] - V.ez) * 0.16 * a : 0, s = 1 - Math.exp(-dt * 1.7);
    this.lean[0] += (wx - this.lean[0]) * s; this.lean[1] += (wz - this.lean[1]) * s;
    let { ex, ez, D } = V, k = 1;
    if (L) { L.u = clamp(L.u + (dt / L.dur) * (L.back ? -1 : 1), 0, 1); const u = smooth(L.u); k = lerp(1, L.k, u); ex = lerp(ex, lerp(ex, L.x, 0.62), u); ez = lerp(ez, lerp(ez, L.z, 0.62), u); if (L.back && L.u <= 0) this.look = null; }
    const j = this.calm ? 0 : this.shake * this.shake * 0.12, x = ex + rnd(j), z = ez + rnd(j);
    this.cam = { eye: [x + this.lean[0], -D / k, z + this.lean[1]], look: [x, 0, z], up: [0, 0, 1], fov: V.fov };
    this.mid = [0, 0.3, this.h / 2 - 0.8]; this.half = Math.max(this.w / 2, this.h / 2 + 1.4) + 2.4;
  }
  /** Which place that is on the screen: [x, y] in squares on the board, or at another depth. */
  board(sx, sy, d = 0) {
    const { eye: E, look: L, fov } = this.cam, [W, H] = this.size(), f = [L[0] - E[0], L[1] - E[1], L[2] - E[2]], n = Math.hypot(...f);
    for (let i = 0; i < 3; i++) f[i] /= n;
    const m = Math.hypot(f[1], f[0]), r = [f[1] / m, -f[0] / m, 0], u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]], t = Math.tan(fov / 2), a = ((sx / W) * 2 - 1) * t * (W / H), b = (1 - (sy / H) * 2) * t;
    const v = [0, 1, 2].map((i) => f[i] + r[i] * a + u[i] * b), k = (d - E[1]) / v[1];
    return [E[0] + v[0] * k + this.d.ox, this.d.oz - E[2] - v[2] * k];
  }
  /** Where a place on the board is on the screen, in px. */
  spot(x, y, d = 0) { return this.d.spot(...this.d.world(x, y, d)); }

  /* ---------- one picture ---------- */
  frame(dt, ms = 16) {
    if (!this.m) return false;
    if (this.d.lost) { this.revive(); if (this.d.lost) return false; }
    dt = Math.min(dt, 0.06);
    // nothing moves, or it is only behind the menu: half as often
    const busy = this.running || this.hands.length || this.bits.length || this.soon.length || this.look || this.busy;
    this.kept = (this.kept || 0) + dt;
    if ((!busy || this.quiet) && (this.skipped = !this.skipped)) return true;
    dt = Math.min(0.06, this.kept); this.kept = 0; this.dt = dt;
    this.t += dt;
    for (let i = this.soon.length - 1; i >= 0; i--) if ((this.soon[i].s -= dt) <= 0) { const q = this.soon[i]; this.soon.splice(i, 1); q.f(); }
    if (this.running) this.move(dt);
    this.tick?.(dt);
    this.moods(dt); this.juice(dt); this.camera(dt);
    this.photos();
    const ok = this.show();
    if (!this.quiet) this.pace(ms);
    return ok;
  }
  /** Draws what is there now. (Also while the game is paused: the iPad may be turned.) */
  show() {
    if (!this.m || this.d.lost) return false;
    const [w, h] = this.size();
    if (this.shape !== `${w}x${h}`) this.camera(0);
    if (this.d.now?.key !== this.key()) this.d.place(...this.at);
    this.d.resize(w, h, this.quiet ? Math.min(1, SHARP[this.sharp]) : Math.min(window.devicePixelRatio || 1, SHARP[this.sharp]));
    this.queue();
    return this.d.frame(this, this.cam);
  }
  /** The marbles that wait: the next one in the start, the others in a row along the top of the frame. */
  queue(list = this.marbles, dt = this.dt) {
    const n = {}, k = 1 - Math.exp(-(dt || 0.016) * 11);
    for (const m of list) {
      m.show = m.state === 'wait' && !m.hidden;
      if (!m.show) continue;
      const s = `${m.x},${m.y}`, i = (n[s] = (n[s] || 0) + 1) - 1, e = m.x < this.w / 2 ? 1 : -1, to = i ? [m.x + e * (0.62 + (i - 1) * 0.5), m.y - 0.78, -0.56, 0.78] : [m.x, m.y, 0, 1];
      if (!m.row) m.row = to; else for (let j = 0; j < 4; j++) m.row[j] += (to[j] - m.row[j]) * k;
    }
  }
  key() { const [id, o] = this.at; return `${id} ${o.w} ${o.h} ${JSON.stringify(o.board)} ${o.seed}`; }
  /** Drops the sharpness when the pictures come too slowly, and tries again later. */
  pace(ms) {
    if (document.hidden || ms > 250) return;
    this.frames++;
    this.ms += (ms - this.ms) * 0.04;
    if (this.frames < 90) return;
    if (this.ms > 21.5 && this.sharp < SHARP.length - 1) { this.sharp++; this.slowest = Math.min(this.slowest, this.sharp - 1); this.frames = 30; this.ms = 17; return; }
    if (this.frames > 500) this.easy = this.ms < 17.4;
  }

  /* ---------- pictures of machines, for the cards ---------- */
  /** They are made one at a time, between two pictures of the game. near: shows only this much of it: [x, y, w, h]. */
  card(q, w, h, done) { this.cards.push({ q, w, h, done }); }
  photos() {
    const c = this.cards.shift();
    if (!c) return;
    const { q, w: W, h: H } = c, w = q.w || 12, h = q.h || 8, near = q.near || [-FRAME, -FRAME, w + FRAME * 2, h + FRAME * 2], items = q.items || [], d = this.d;
    try {
      d.place(q.place || 'toy', { w, h, board: q.board === undefined ? {} : q.board, seed: 5 });
      const px = q.fill === 'in' ? Math.min(W / near[2], H / near[3]) : Math.max(W / near[2], H / near[3]), D = Math.max(19, H / 2 / (px * 0.34)), ex = near[0] + near[2] / 2 - w / 2, ez = h - near[1] - near[3] / 2;
      const m = new Machine({ w, h, items, send: q.send || 'p' }), st = { T: d.now.T, t: 1.4, clock: 0, parts: m.parts, marbles: m.marbles.map((o) => Object.assign(o, { show: true })), stars: (q.stars || []).map(([x, y]) => ({ x, y })), dots: q.dots || [], ghosts: [], bits: q.bits || [], more: q.more, friend: q.friend || null };
      this.queue(st.marbles, 9);
      if (q.at) { while (m.t < q.at && !m.over) m.step(); st.clock = m.t; st.marbles = m.marbles; for (const p of m.parts) if (p.k === 'trap') p.open = m.open[p.c]; this.queue(st.marbles, 9); }
      const cv = d.photo(st, { eye: [ex + (q.lean?.[0] ?? 0.8), -D, ez + (q.lean?.[1] ?? 0.9)], look: [ex, 0, ez], up: [0, 0, 1], fov: 2 * Math.atan(H / 2 / (px * D)) }, W, H);
      if (cv) c.done(cv);
    } catch (e) { console.warn('Marble Run', e); }
    d.place(...this.at);
  }
}
export { bare, KINDS, DT };
