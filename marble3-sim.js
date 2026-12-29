/*
 * marble3-sim.js — the rules of the 3D Marble Run: the pieces, and how marbles roll through a machine. No drawing here, so
 * robots can play every puzzle.
 *
 * Every piece catches a marble generously and always sends it off in the same way, however it came in. So you can learn what a
 * piece does and plan with it, and a near miss still counts. Small fixed steps, and only + - * / and square roots: a run goes
 * the same way on every iPad. (Machines saved by the first Marble Run keep its rules: marble-sim.js.)
 *
 * The board is w x h squares, y going down, with a wooden frame round it: marbles bounce off its sides, and on the floor they
 * have missed. A piece is { k: kind, x, y, r: which way round, c: colour }, x, y its top left square.
 *
 *   const m = new Machine({ w, h, items, send: 'rb' })     send: the marbles, one after the other: p plain, r red, b blue, …
 *   m.step(ev)          one small step (DT); ev(name, piece, marble, how hard)
 *   m.marbles           [{ x, y, c, state: 'wait' | 'air' | 'ride' | 'hold' | 'gone' | 'cup' | 'out', … }]
 *   m.over, m.won       nothing moves any more; every bucket has what it wants
 */
export const W = 12, H = 8, R = 0.27, DT = 1 / 120, G = 15;
const VMAX = 11.5, TOL = 0.42, GAP = 1.4;
/** The colours a marble can have. */
export const COLOURS = { p: 'plain', r: 'red', b: 'blue', g: 'green', y: 'yellow', v: 'purple', o: 'orange' };

const mirror = (w, pts) => pts.map(([x, y]) => [w - x, y]);
const flat = (n, y) => [[0, y], [n, y]];
/** Speeds that go dx squares across (landing as high as it started) and h squares up. */
const arc = (dx, h) => { const vy = Math.sqrt(2 * G * h); return [(dx * G) / (2 * vy), -vy]; };
// A quarter circle that catches a falling marble and sends it off to the side.
const ARC = [[0.12, 0], [0.16, 0.5], [0.3, 0.95], [0.55, 1.32], [0.9, 1.6], [1.35, 1.78], [2, 1.86]];
const SLIDE = [[0, 0.15], [0.9, 0.86], [1.7, 1.42], [2.3, 1.7], [3, 1.86]];
const side = (r) => (r ? -1 : 1);

/**
 * The pieces. w, h: squares covered. turns: how many ways round. top(r): the line a marble rolls on, from where it starts to
 * where it leaves (it can land anywhere on it). v: how fast it leaves that. mouth: [x, y, how wide], where a marble falls in.
 * out(r): how it is sent off, and at: from where. box: it is solid all round.
 */
export const KINDS = {
  /* things to roll on */
  ramp: { w: 2, h: 1, turns: 2, name: 'Ramp', v: 3.2, top: (r) => (r ? [[2, 0.2], [0, 0.88]] : [[0, 0.2], [2, 0.88]]) },
  long: { w: 4, h: 1, turns: 2, name: 'Long ramp', v: 3.2, top: (r) => (r ? [[4, 0.2], [0, 0.88]] : [[0, 0.2], [4, 0.88]]) },
  slide: { w: 3, h: 2, turns: 2, name: 'Slide', v: 5.6, top: (r) => (r ? mirror(3, SLIDE) : SLIDE) },
  curve: { w: 2, h: 2, turns: 2, name: 'Curve', v: 6.4, top: (r) => (r ? mirror(2, ARC) : ARC) },
  belt: { w: 3, h: 1, turns: 2, name: 'Belt', v: 2.4, even: true, top: (r) => (r ? flat(3, 0.5).reverse() : flat(3, 0.5)) },
  jelly: { w: 2, h: 1, turns: 2, name: 'Jelly ramp', v: 3.2, tint: true, top: (r) => (r ? [[2, 0.2], [0, 0.88]] : [[0, 0.2], [2, 0.88]]) },
  loop: { w: 3, h: 3, turns: 2, name: 'Loop', v: 6.4 },
  /* things that jump */
  tramp: { w: 2, h: 1, turns: 4, name: 'Trampoline', mouth: [1, 0.33, 0.9], at: [1, 0.33], out: (r) => arc([5, 3, -3, -5][r], 3) },
  bell: { w: 1, h: 1, turns: 2, name: 'Bell', mouth: [0.5, 0.12, 0.5], at: [0.5, 0.06], out: (r) => arc(2 * side(r), 1) },
  button: { w: 1, h: 1, turns: 2, name: 'Button', tint: true, mouth: [0.5, 0.2, 0.5], at: [0.5, 0.16], out: (r) => arc(2 * side(r), 1) },
  rocket: { w: 2, h: 2, turns: 4, name: 'Rocket', box: true, mouth: [1, 0.35, 0.9], at: [1, 0.6], wait: 0.7, out: (r) => [arc(9, 3), [9.5, -4], [-9.5, -4], arc(-9, 3)][r] },
  seesaw: { w: 4, h: 2, turns: 2, name: 'See-saw' },
  /* things that carry, blow and hold */
  fan: { w: 1, h: 1, turns: 2, name: 'Fan', box: true },
  lift: { w: 1, h: 4, turns: 2, name: 'Lift' },
  magnet: { w: 1, h: 1, turns: 1, name: 'Magnet' },
  door: { w: 1, h: 1, turns: 1, name: 'Magic door' },
  exit: { w: 1, h: 1, turns: 1, name: 'Way out' },
  /* things that sort */
  funnel: { w: 3, h: 1, turns: 1, name: 'Funnel', mouth: [1.5, 0.12, 1.5], out: () => [0, 1.6] },
  flip: { w: 2, h: 2, turns: 2, name: 'Switch', mouth: [1, 0.25, 0.9] },
  twin: { w: 2, h: 2, turns: 1, name: 'Doubler', mouth: [1, 0.25, 0.9] },
  pot: { w: 1, h: 1, turns: 1, name: 'Paint pot', tint: true, box: true, mouth: [0.5, 0.1, 0.5], out: () => [0, 1.6] },
  trap: { w: 2, h: 1, turns: 1, name: 'Trapdoor', tint: true, mouth: [1, 0.23, 1], out: () => [0, 1] },
  domino: { w: 4, h: 1, turns: 1, name: 'Dominoes', tint: true },
  /* the rest */
  wall: { w: 1, h: 1, turns: 1, name: 'Bricks', box: true },
  cup: { w: 2, h: 1, turns: 1, name: 'Bucket', cup: true, mouth: [1, 0.2, 0.95] },
  gate: { w: 3, h: 1, turns: 1, name: 'Gate', cup: true, mouth: [1.5, 0.12, 1.5] }, // (in the tower that never ends: a wide bucket, and the next marble's start)
  start: { w: 1, h: 1, turns: 1, name: 'Start' },
  /* a track of any shape: { k: 'way', x, y, w, h, pts, v, out } */
  way: { w: 1, h: 1, turns: 1, name: 'Track' },
};
export const FAN_REACH = 4, PULL = 1.7;
export const sizeOf = (p) => (p.k === 'way' ? p : KINDS[p.k]);
export const covers = (p, x, y) => { const s = sizeOf(p); return x >= p.x && y >= p.y && x < p.x + s.w && y < p.y + s.h; };
export const onBoard = (p, w = W, h = H) => { const s = sizeOf(p); return p.x >= 0 && p.y >= 0 && p.x + s.w <= w && p.y + s.h <= h; };
export function fits(items, p, but = null, w = W, h = H) {
  if (!onBoard(p, w, h)) return false;
  const a = sizeOf(p);
  return !items.some((q) => { const b = sizeOf(q); return q !== but && p.x < q.x + b.w && q.x < p.x + a.w && p.y < q.y + b.h && q.y < p.y + a.h; });
}

/** The same machine the other way round. */
export const turned = (items, w = W) => items.map((p) => { const n = KINDS[p.k].turns, q = { ...p, x: w - p.x - sizeOf(p).w }; if (n > 1) q.r = n - 1 - (p.r || 0); return q; });

/* ---------- getting a piece ready ---------- */
/** A line to roll on, from point to point, with where the middle of the marble goes. */
function surface(pts, ox, oy) {
  const segs = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const ax = pts[i][0] + ox, ay = pts[i][1] + oy, bx = pts[i + 1][0] + ox, by = pts[i + 1][1] + oy, dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy), tx = dx / L, ty = dy / L;
    let nx = ty, ny = -tx; // the side that looks up
    if (ny > 0 || (ny === 0 && nx * dx < 0)) { nx = -nx; ny = -ny; }
    segs.push({ ax, ay, bx, by, tx, ty, nx, ny, L });
  }
  return segs;
}
const line = (ax, ay, bx, by) => ({ ax, ay, bx, by });
function make(it) {
  const K = KINDS[it.k], { x, y, r = 0 } = it, s = sizeOf(it), p = { it, i: 0, k: it.k, c: it.c || null, r, x, y, w: s.w, h: s.h, K, tops: null, solid: [], mouth: null, out: null, at: null, n: 0, on: 0, t: -9, sits: -1, tip: -9, go: -1, done: -1, gone: false };
  const top = it.k === 'way' ? it.pts : K.top?.(r);
  if (top) {
    p.tops = surface(top, x, y);
    p.v = it.v || K.v;
    const e = p.tops[p.tops.length - 1];
    p.out = it.out || [e.tx * p.v, e.ty * p.v];
  }
  if (K.mouth) { p.mouth = [x + K.mouth[0], y + K.mouth[1], K.mouth[2]]; p.out = K.out?.(r); p.at = K.at ? [x + K.at[0], y + K.at[1]] : null; }
  if (K.box) p.solid.push(line(x, y + 0.15, x, y + s.h), line(x + s.w, y + 0.15, x + s.w, y + s.h), line(x + 0.1, y + s.h, x + s.w - 0.1, y + s.h));
  const k = it.k;
  if (k === 'wall') { p.tops = surface(flat(1, 0), x, y); p.v = 1.8; }
  else if (k === 'fan') { p.tops = surface(flat(1, 0.05), x, y); p.v = 1.8; }
  else if (k === 'domino') { p.tops = surface(flat(4, 0.88), x, y); p.v = 2.6; }
  else if (k === 'cup') p.solid.push(line(x + 0.08, y + 0.1, x + 0.3, y + 0.92), line(x + 1.92, y + 0.1, x + 1.7, y + 0.92));
  else if (k === 'funnel' || k === 'gate') p.solid.push(line(x, y + 0.2, x + 1.02, y + 0.95), line(x + 3, y + 0.2, x + 1.98, y + 0.95));
  else if (k === 'tramp') p.solid.push(line(x + 0.15, y + 0.72, x + 1.85, y + 0.72));
  else if (k === 'flip' || k === 'twin') p.solid.push(line(x + 0.06, y + 0.3, x + 0.06, y + 1.05), line(x + 1.94, y + 0.3, x + 1.94, y + 1.05));
  else if (k === 'seesaw') p.solid.push(line(x + 1.9, y + 1.3, x + 2.1, y + 1.3));
  // where a marble that comes down on the rim touches it
  if (p.mouth && p.solid.length && k !== 'tramp') p.rim = Math.min(...p.solid.map((q) => q.ay)) - R - 0.01;
  return p;
}
/** Where the marble's middle is when it lies on a line. */
const above = (q, u) => [q.ax + q.tx * u + q.nx * R, q.ay + q.ty * u + q.ny * R];
/** How the see-saw lies: the height of its left and right end, over how far it has tipped (0: the spoon is down). */
export const plank = (u) => [1.55 - u * 1.0, 0.55 + u * 1.0];
export const tipped = (p, t) => clamp01((t - p.tip) / 0.16) * (1 - clamp01((t - p.tip - 0.75) / 0.4));
const seeX = (p, q) => p.x + (p.r ? 1 - q : q) * 4, seeY = (p, q, u) => { const [a, b] = plank(u); return p.y + a + (b - a) * q - R; };

export class Machine {
  constructor({ w = W, h = H, items = [], send = 'p', gap = GAP, first = 0.35, tired = 60 } = {}) {
    Object.assign(this, { w, h, gap, tired, t: 0, quiet: 0, over: false, won: false, marbles: [], open: {}, parts: [], cells: new Map(), late: [], winds: [], cups: [], shelf: new Set() });
    for (const it of items) this.add(it);
    // the marbles wait at the start. (More than one start: each says itself what comes out of it)
    const starts = this.parts.filter((p) => p.k === 'start').sort((a, b) => a.y * 64 + a.x - b.y * 64 - b.x);
    for (const s of starts) {
      const list = s.it.send ?? send;
      for (let i = 0; i < list.length; i++) this.marbles.push(this.marble(list[i], s.x + 0.5, s.y + 0.5, first + (s.it.after || 0) + i * (s.it.gap || gap), i));
    }
    this.marbles.sort((a, b) => a.at - b.at);
    this.marbles.forEach((m, i) => { m.i = i; });
    this.wants();
  }
  marble(c, x, y, at = 0, n = 0) { return { i: 0, n, c, x, y, vx: 0, vy: 0, at, state: 'wait', on: null, last: null, lastT: -9, wind: null, pulled: null, floor: -1, back: 0, pts: null, k: 0, v: 0, vt: 0, quick: 5, out: null, then: null, dir: 0, wait: 0, turn: 0, hops: 0, free: 0, slot: 0, spat: 0, end: 0, wet: -9, sx: x, sy: y, st: 0 }; }
  /** What the buckets want. One that doesn't say how many wants all the marbles of its colour; one that says 0 takes any number. */
  wants() {
    this.cups = this.parts.filter((p) => p.K.cup && !p.gone);
    for (const c of this.cups) {
      if (c.it.n != null) { c.want = c.it.n || 1; c.all = !c.it.n; continue; }
      const same = this.marbles.filter((m) => !c.c || m.c === c.c).length, sib = this.cups.filter((q) => q.c === c.c && q.it.n == null).length;
      c.want = Math.max(1, Math.floor(same / sib));
    }
  }
  /* ---------- pieces come and go ---------- */
  add(it) {
    const p = make(it), m = p.k === 'magnet' ? 2 : 1;
    p.i = this.parts.length;
    this.parts.push(p);
    const first = (a, b) => this.parts[a].y * 64 + this.parts[a].x - this.parts[b].y * 64 - this.parts[b].x; // (it never matters which piece was laid first)
    for (let y = p.y - m; y < p.y + p.h + m; y++) for (let x = p.x - m; x < p.x + p.w + m; x++) { const key = y * 64 + x, l = this.cells.get(key); this.cells.set(key, l ? [...l, p.i].sort(first) : [p.i]); }
    if (p.k === 'door' || p.k === 'exit') this.pair();
    if (p.k === 'fan' || p.k === 'wall') { this.shelf = new Set(this.shelf).add(p.y * 64 + p.x); this.gusts(); }
    return p;
  }
  remove(it) {
    const p = this.partOf(it);
    if (!p) return;
    p.gone = true;
    for (const [k, l] of this.cells) if (l.includes(p.i)) { const m = l.filter((i) => i !== p.i); if (m.length) this.cells.set(k, m); else this.cells.delete(k); }
    if (p.k === 'door' || p.k === 'exit') this.pair();
    if (p.k === 'fan' || p.k === 'wall') { this.shelf = new Set(this.shelf); this.shelf.delete(p.y * 64 + p.x); this.gusts(); }
  }
  pair() { for (const p of this.parts) if (p.k === 'door') p.to = this.parts.find((q) => q.k === 'exit' && !q.gone && (q.it.d || 0) === (p.it.d || 0))?.i ?? -1; }
  /** How far each fan blows: up to the first bricks. */
  gusts() {
    this.winds = this.parts.filter((p) => p.k === 'fan' && !p.gone).sort((a, b) => a.y * 64 + a.x - b.y * 64 - b.x).map((p) => {
      const d = side(p.r);
      let n = FAN_REACH;
      for (const q of this.parts) if (q.k === 'wall' && !q.gone && q.y === p.y) { const far = d > 0 ? q.x - p.x - 1 : p.x - q.x - 1; if (far >= 0 && far < n) n = far; }
      return { i: p.i, d, a: d > 0 ? p.x + 1 : p.x - n, b: d > 0 ? p.x + 1 + n : p.x, y: p.y + 0.5, n };
    });
  }
  partOf(it) { return this.parts.find((p) => p.it === it && !p.gone); }
  /** A copy that can go another way from here on. */
  fork() {
    const c = Object.assign(Object.create(Machine.prototype), this);
    c.parts = this.parts.map((p) => ({ ...p }));
    c.marbles = this.marbles.map((m) => ({ ...m, on: m.on && c.parts[m.on.i], last: m.last && c.parts[m.last.i], pulled: m.pulled && c.parts[m.pulled.i] }));
    c.late = this.late.map((q) => ({ ...q }));
    c.cells = new Map(this.cells);
    c.open = { ...this.open };
    c.cups = this.cups.map((p) => c.parts[p.i]);
    return c;
  }

  /* ---------- one small step ---------- */
  step(ev = NOP) {
    if (this.over) return;
    this.t += DT;
    for (let i = 0; i < this.late.length; i++) if (this.late[i].t <= this.t) this.happen(this.late.splice(i--, 1)[0], ev);
    let busy = this.late.length > 0;
    for (let i = 0; i < this.marbles.length; i++) {
      const m = this.marbles[i];
      if (m.state === 'cup' || m.state === 'out' || m.state === 'hold') continue;
      busy = true;
      if (m.state === 'wait') { if (this.t < m.at) continue; m.state = 'air'; m.vy = 0.5; m.st = this.t; ev('drop', null, m); }
      if (m.state === 'gone') { if ((m.wait -= DT) <= 0) this.arrive(m, ev); }
      else if (m.state === 'ride') this.ride(m, ev);
      else this.fly(m, ev);
    }
    this.quiet = busy ? 0 : this.quiet + DT;
    if (!this.won && this.cups.length && this.cups.every((c) => c.n >= c.want)) { this.won = true; ev('won'); }
    if (this.quiet > 0.35 || this.t > 120) { this.over = true; ev('over'); }
  }
  /** Something that was to happen a bit later. */
  happen(q, ev) {
    const m = this.marbles[q.m], p = this.parts[q.p];
    if (m.state !== 'hold') return;
    if (q.what === 'slip') this.slip(m, p, ev);
    else if (q.what === 'fling') { p.sits = -1; m.x = seeX(p, 0.09); m.y = seeY(p, 0.09, 0) - 0.4; this.send(m, p, arc(p.r ? -7 : 7, 3.4), ev, 'fling'); m.lastT = this.t + 0.3; }
  }

  /* ---------- on a piece ---------- */
  /** From here on it goes along these points, faster or slower until it goes vt. Then: sent off, or what `then` says. */
  along(m, p, pts, { v = 0.6, vt = 3.2, quick = 5, out = null, then = null } = {}) {
    m.state = 'ride'; m.on = p; m.pts = pts; m.k = 0; m.v = v; m.vt = vt; m.quick = quick; m.out = out; m.then = then; m.wind = null; m.floor = -1;
  }
  ride(m, ev) {
    m.v += (m.vt - m.v) * m.quick * DT;
    let go = m.v * DT;
    while (go > 0) {
      const q = m.pts[m.k + 1];
      if (!q) break;
      const dx = q[0] - m.x, dy = q[1] - m.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d <= go) { m.turn += dx / R; m.x = q[0]; m.y = q[1]; m.k++; go -= d; } else { const u = go / d; m.x += dx * u; m.y += dy * u; m.turn += (dx * u) / R; m.vx = (dx / d) * m.v; m.vy = (dy / d) * m.v; go = 0; }
    }
    if (m.k + 1 >= m.pts.length) { if (m.then) this.arrive(m, ev); else this.send(m, m.on, m.out, ev); }
  }
  /** It has come to the end of its points, or has waited long enough. */
  arrive(m, ev) {
    const p = m.on, then = m.then;
    m.then = null;
    switch (then) {
      case 'jump': this.send(m, p, p.out, ev, p.k === 'tramp' ? 'boing' : 'hop'); break;
      case 'load': m.state = 'gone'; m.wait = p.K.wait; m.then = 'fire'; break;
      case 'fire': m.x = p.at[0]; m.y = p.at[1]; p.shot = this.t; this.send(m, p, p.out, ev, 'boom'); break;
      case 'paint': m.c = p.c; m.wet = this.t; ev('paint', p, m); this.along(m, p, [[m.x, m.y], [p.x + 0.5, p.y + 1.05]], { v: 2, vt: 2, out: p.out }); break;
      case 'flip': { const d = (p.r + p.on) % 2 ? 1 : -1; p.on++; p.t = this.t; ev('flip', p, m, d); this.chute(m, p, d); break; }
      case 'twin': {
        const b = { ...this.marble(m.c, m.x, m.y, this.t, m.n), i: this.marbles.length, twin: m.i, turn: m.turn, hops: m.hops };
        this.marbles.push(b); ev('twin', p, m); this.chute(m, p, -1); this.chute(b, p, 1); break;
      }
      case 'wait': if (this.open[p.c]) this.slip(m, p, ev); else { m.state = 'hold'; ev('hold', p, m); } break;
      case 'up': this.send(m, p, [side(p.r) * 3, -1], ev, 'liftOut'); break;
      case 'held': m.state = 'gone'; m.wait = 0.55; m.then = 'let'; break;
      case 'let': p.free = this.t; this.send(m, p, [0, 0.6], ev, 'let'); break;
      case 'exit': { const e = this.parts[p.to]; if (!e) { this.send(m, p, [0, 1], ev, 'exit'); break; } m.x = e.x + 0.5; m.y = e.y + 0.5; e.t = this.t; this.send(m, e, [0, 1], ev, 'exit'); break; }
      case 'sit': m.state = 'hold'; ev('hold', p, m); break;
      case 'back': { const d = side(p.r), a = d > 0 ? p.x : p.x + 3, cx = p.x + 1.5, cy = p.y + 1.56; this.along(m, p, [[m.x, m.y], [cx + d * LOOP[1][0] * LQ, cy + LOOP[1][1] * LQ], [cx, cy + LQ], [a, p.y + 2.93 - R]], { v: 0.8, vt: 2.6, quick: 3, out: [-d * 2.4, 0.4] }); break; }
      case 'last': if (p.c && p.done < 0) this.press(p.c, ev, p); this.send(m, p, [m.dir * 2.4, 0.4], ev); break;
      default: this.send(m, p, m.out || [0, 1], ev);
    }
  }
  /** Down the left or the right side of a switch. */
  chute(m, p, d) { this.along(m, p, [[m.x, m.y], [p.x + 1 + d * 0.42, p.y + 0.95], [p.x + 1 + d * 0.86, p.y + 1.5]], { v: 2.6, vt: 2.8, out: [d * 2.4, 1.6] }); }
  /** Off it goes through the air. */
  send(m, p, [vx, vy], ev, name = 'off') {
    m.state = 'air'; m.on = null; m.floor = -1; m.vx = vx; m.vy = vy; m.last = p; m.lastT = this.t; m.sx = m.x; m.sy = m.y; m.st = this.t;
    ev(name, p, m);
    if (++m.hops > this.tired) { m.state = 'out'; m.end = this.t; ev('dizzy', p, m); }
  }

  /* ---------- through the air ---------- */
  fly(m, ev) {
    const way = m.vx < 0 ? -1 : 1;
    if (m.floor < 0) m.vy += G * DT; else { m.vx += (way * 1.8 - m.vx) * 0.03; m.vy = 0; } // (along the top of bricks it rolls)
    // the wind of a fan carries it along to the end of its reach
    let blown = null;
    for (const f of this.winds) if (m.x > f.a && m.x < f.b && m.y > f.y - 0.65 && m.y < f.y + 0.65) {
      blown = f;
      if (m.wind !== f) { m.wind = f; m.hops++; const p = this.parts[f.i]; p.t = this.t; m.floor = -1; ev('whoosh', p, m); }
      m.vx += (f.d * 4.4 - m.vx) * 0.09; m.vy += ((f.y - m.y) * 7 - m.vy) * 0.12;
    }
    if (!blown && m.wind) { const f = m.wind; m.wind = null; if ((m.x - (f.d > 0 ? f.b : f.a)) * f.d >= 0) { m.vx = f.d * 3.4; m.vy = 0.4; m.last = this.parts[f.i]; m.lastT = this.t; ev('off', m.last, m); } }
    const sp = m.vx * m.vx + m.vy * m.vy;
    if (sp > VMAX * VMAX) { const k = VMAX / Math.sqrt(sp); m.vx *= k; m.vy *= k; }
    const x0 = m.x, y0 = m.y;
    m.x += m.vx * DT; m.y += m.vy * DT;
    m.turn += (m.vx * DT) / R * 0.6;
    const near = this.cells.get(Math.floor(m.y) * 64 + Math.floor(m.x));
    if (near) for (let i = 0; i < near.length; i++) { const p = this.parts[near[i]]; if (p === m.last && this.t - m.lastT < 0.16) continue; if (this.meet(m, p, x0, y0, ev)) return; }
    // the frame
    if (m.x < R && m.vx < 0) { m.x = R; m.vx = Math.max(1.3, -m.vx * 0.45); m.last = null; ev('bump', null, m, 1); }
    else if (m.x > this.w - R && m.vx > 0) { m.x = this.w - R; m.vx = Math.min(-1.3, -m.vx * 0.45); m.last = null; ev('bump', null, m, 1); }
    if (m.y < R && m.vy < 0) { m.y = R; m.vy = -m.vy * 0.25; ev('bump', null, m, 1); }
    if (m.y > this.h - R) { m.y = this.h - R; m.state = 'out'; m.end = this.t; ev('floor', null, m); return; }
    if (m.floor >= 0) {
      m.y = m.floor - R;
      if ((m.vx < 0 ? -1 : 1) !== way && ++m.back > 5) { m.state = 'out'; m.end = this.t; ev('stuck', null, m); return; }
      const c = Math.floor(x0), on = m.floor * 64 + Math.floor(m.x);
      if (!this.shelf.has(on)) { m.last = this.parts.find((p) => !p.gone && p.x === c && p.y === m.floor && (p.k === 'wall' || p.k === 'fan')) || null; m.lastT = this.t; m.floor = -1; m.hops++; ev('off', m.last, m); }
    }
    // it never lies about: after a while it is nudged on
    const dx = m.x - m.sx, dy = m.y - m.sy;
    if (dx * dx + dy * dy > 0.12) { m.sx = m.x; m.sy = m.y; m.st = this.t; }
    else if (this.t - m.st > 0.9) { if (m.floor >= 0) { m.state = 'out'; m.end = this.t; ev('stuck', null, m); return; } m.vx = m.x < this.w / 2 ? 2 : -2; m.vy = -2; m.st = this.t; m.free = this.t + 0.25; }
  }
  /** The marble comes near a piece. True: the piece has it now. */
  meet(m, p, x0, y0, ev) {
    const k = p.k;
    if (k === 'start' || k === 'exit') return false;
    if (k === 'door') { const dx = m.x - p.x - 0.5, dy = m.y - p.y - 0.5; if (p.to < 0 || dx * dx + dy * dy > 0.36) return false; return this.through(m, p, ev); }
    if (k === 'lift') return this.lift(m, p, ev);
    if (k === 'magnet') return this.pull(m, p, ev);
    if (k === 'loop') return this.loop(m, p, y0, ev);
    if (k === 'seesaw' && this.seesaw(m, p, x0, y0, ev)) return true;
    if (m.floor >= 0) { // rolling along bricks, into something that stands there
      if (p.y === m.floor && (k === 'wall' || k === 'fan')) return false;
      if (m.floor === p.y + p.h && k === 'domino' && m.x > p.x - 0.34 && m.x < p.x + 4.34) { p.t = this.t; return this.dominoes(m, p, ev); }
      if (m.floor === p.y + 1 && (k === 'button' || k === 'bell')) { const u = m.x - p.x - 0.5; if (u > -0.2 && u < 0.2 && this.t - p.t > 0.4) { p.t = this.t; if (k === 'button') this.press(p.c, ev, p); ev(k === 'bell' ? 'ding' : 'press', p, m); } return false; }
    }
    // falling into it from above
    if (p.mouth) {
      const [mx, my, half] = p.mouth, open = k === 'trap' && this.open[p.c] != null;
      // (what comes down on the rim falls in as well: it never bounces off that and out)
      if (m.vy > 0 && ((y0 <= my && m.y > my) || (p.rim != null && y0 <= p.rim && m.y > p.rim))) { const u = m.x - mx; if (u > -half - 0.36 && u < half + 0.36) return open ? this.slip(m, p, ev) : this.enter(m, p, ev); }
      if (open) return false;
    }
    if (p.tops && m.vy > -0.5) {
      // (a curve stands up straight at its beginning: it also catches what comes down right beside its top)
      if (k === 'curve' && m.vy > 0) for (const e of [p.y - R, p.y + R]) if (y0 <= e && m.y > e) { const u = p.r ? p.x + 2 - m.x : m.x - p.x; if (u > -TOL && u < (e < p.y ? R : 0.4)) return this.land(m, p, 0, 0, ev); }
      for (let i = 0; i < p.tops.length; i++) {
        const q = p.tops[i], d0 = (x0 - q.ax) * q.nx + (y0 - q.ay) * q.ny, d1 = (m.x - q.ax) * q.nx + (m.y - q.ay) * q.ny;
        if ((d0 < R - 0.02 && !(i > 0 && d0 > -0.02)) || d1 >= R) continue;
        const u = (m.x - q.ax) * q.tx + (m.y - q.ay) * q.ty;
        if (u < (i ? -0.02 : -TOL / Math.max(0.6, q.tx * q.tx)) || u > q.L + (i < p.tops.length - 1 ? 0.02 : TOL)) continue;
        if (this.land(m, p, i, u < 0 ? 0 : u > q.L ? q.L : u, ev)) return true;
      }
    }
    if (m.free > this.t) return false;
    // from below, or from the side
    if (p.tops) for (const q of p.tops) if (this.knock(m, q, ev, p)) return false;
    for (const q of p.solid) if (this.knock(m, q, ev, p)) return false;
    return false;
  }
  /** Bounces off a hard edge. */
  knock(m, q, ev, p) {
    const ex = q.bx - q.ax, ey = q.by - q.ay;
    let u = ((m.x - q.ax) * ex + (m.y - q.ay) * ey) / (ex * ex + ey * ey);
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const dx = m.x - q.ax - ex * u, dy = m.y - q.ay - ey * u, d2 = dx * dx + dy * dy;
    if (d2 >= R * R || d2 === 0) return false;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = m.vx * nx + m.vy * ny;
    m.x += nx * (R - d); m.y += ny * (R - d);
    if (vn < 0) { m.vx -= 1.4 * vn * nx; m.vy -= 1.4 * vn * ny; if (vn < -0.8) ev('bump', p, m, -vn); }
    return true;
  }
  /** It lands on something to roll on. */
  land(m, p, i, u, ev) {
    const q = p.tops[i], hard = -(m.vx * q.nx + m.vy * q.ny), brick = p.k === 'wall' || p.k === 'fan';
    if (brick && this.shelf.has((p.y - 1) * 64 + p.x)) return false; // (there is another one on top of it)
    p.t = this.t;
    if (p.k === 'jelly' && m.c === p.c) { m.vx = 0; m.vy = 0.9; m.last = p; m.lastT = this.t + 0.2; ev('sink', p, m); return true; } // its own colour: it sinks through
    ev('land', p, m, hard);
    if (brick) { const d = m.vx > 0.3 ? 1 : m.vx < -0.3 ? -1 : m.x < p.x + 0.5 ? -1 : 1, v = m.vx * d; m.floor = p.y; m.y = p.y - R; m.vx = d * (v < 0.8 ? 0.8 : v > 1.8 ? 1.8 : v); m.vy = 0; return true; }
    if (p.k === 'domino') return this.dominoes(m, p, ev);
    const pts = [[m.x, m.y], above(q, u)];
    for (let j = i; j < p.tops.length; j++) { const s = p.tops[j], n = p.tops[j + 1]; if (n) { const [ax, ay] = above(s, s.L), [bx, by] = above(n, 0); pts.push([(ax + bx) / 2, (ay + by) / 2]); } else pts.push(above(s, s.L)); }
    const v = (m.vx * q.tx + m.vy * q.ty) * 0.6;
    this.along(m, p, pts, { v: v < 0.5 ? 0.5 : v > p.v ? p.v : v, vt: p.v, quick: p.k === 'curve' || p.k === 'slide' ? 7 : 5, out: p.out });
    return true;
  }
  /** It falls into something from above. */
  enter(m, p, ev) {
    const [mx, my] = p.mouth, k = p.k, was = p.t;
    p.t = this.t;
    if (p.K.cup) {
      if ((p.c && p.c !== m.c) || (p.n >= p.want && !p.all)) { // not this one: out it hops
        ev('spit', p, m); m.x = mx; m.y = my - 0.1; const d = p.x < 1 ? 1 : p.x + 3 > this.w ? -1 : m.i % 2 ? 1 : -1; this.send(m, p, [d * 3.1, -5.5], NOP); m.lastT = this.t + 0.5; if (++m.spat > 2) { m.state = 'out'; m.end = this.t; ev('dizzy', p, m); } return true; // (three times is enough)
      }
      p.n++; m.state = 'cup'; m.on = p; m.end = this.t; m.slot = p.n; m.vx = m.vy = 0; ev('cup', p, m); return true;
    }
    if (k === 'tramp' || k === 'bell' || k === 'button') {
      if (k === 'button') this.press(p.c, ev, p);
      ev(k === 'tramp' ? 'dip' : k === 'bell' ? 'ding' : 'press', p, m);
      this.along(m, p, [[m.x, m.y], [(m.x + p.at[0]) / 2, my + (k === 'tramp' ? 0.24 : 0.05)], [p.at[0], p.at[1]]], { v: 6, vt: 7, quick: 4, then: 'jump' });
    } else if (k === 'rocket') { ev('load', p, m); this.along(m, p, [[m.x, m.y], [mx, my], [mx, p.y + 1.1]], { v: 3, vt: 3, then: 'load' }); }
    else if (k === 'pot') { ev('dive', p, m); this.along(m, p, [[m.x, m.y], [mx, my + 0.1], [mx, p.y + 0.55]], { v: 2.4, vt: 2.4, then: 'paint' }); }
    else if (k === 'funnel') {
      const u = m.x - mx, pts = [[m.x, m.y]];
      ev('land', p, m, 2);
      if (u < -0.3 || u > 0.3) { const s = u < 0 ? -1 : 1, a = Math.min(1.5, u * s); pts.push([mx + s * Math.max(0.55, a - 0.1), p.y + 0.95 - Math.max(0, a - 0.58) * 0.88 - R * 1.1]); if (a > 0.7) pts.push([mx + s * 0.4, p.y + 0.66]); }
      pts.push([mx, p.y + 0.8], [mx, p.y + 1.1]);
      this.along(m, p, pts, { v: 2, vt: 2.8, out: p.out });
    } else if (k === 'flip' || k === 'twin') { ev('land', p, m, 2); this.along(m, p, [[m.x, m.y], [mx, my + 0.12]], { v: 3, vt: 3, then: k }); }
    else if (k === 'trap') { // it waits here until the door opens
      let n = 0;
      for (const q of this.marbles) if (q !== m && q.on === p && (q.state === 'hold' || q.state === 'ride')) n++;
      ev('land', p, m, 2);
      this.along(m, p, [[m.x, m.y], [n ? mx + (n % 2 ? -1 : 1) * 0.56 * Math.ceil(n / 2) : mx, p.y + 0.5 - R]], { v: 2, vt: 2, then: 'wait' });
    } else { p.t = was; return false; }
    return true;
  }
  /** Through an open trapdoor. */
  slip(m, p, ev) { this.along(m, p, [[m.x, m.y], [p.mouth[0], p.y + 0.9]], { v: 3, vt: 3, out: p.out }); ev('slip', p, m); return true; }
  /** Every trapdoor of this colour opens. */
  press(c, ev, by) {
    by.done = this.t;
    if (this.open[c] != null) return;
    this.open[c] = this.t;
    let any = false;
    for (const p of this.parts) if (p.k === 'trap' && p.c === c && !p.gone) {
      any = true; p.t = this.t;
      let n = 0;
      for (const m of this.marbles) if (m.on === p && m.state === 'hold') this.late.push({ t: this.t + 0.12 + n++ * 0.3, what: 'slip', m: m.i, p: p.i });
    }
    ev('open', by, null, any ? 1 : 0);
  }
  through(m, p, ev) {
    p.t = this.t;
    m.state = 'gone'; m.wait = 0.42; m.then = 'exit'; m.vx = m.vy = 0; m.on = p; m.x = p.x + 0.5; m.y = p.y + 0.5; m.wind = null;
    ev('door', p, m);
    return true;
  }
  lift(m, p, ev) {
    const x = m.x - p.x, y = m.y - p.y;
    if (x < -0.12 || x > 1.12 || y < 2.55 || y > 4.02) return false;
    p.t = this.t; ev('lift', p, m);
    const cx = p.x + 0.5;
    this.along(m, p, [[m.x, m.y], [cx, p.y + 3.55], [cx, p.y + 0.45]], { v: 2.2, vt: 3.6, quick: 3, then: 'up' });
    return true;
  }
  /** A magnet catches what flies by, and lets it drop straight down. */
  pull(m, p, ev) {
    const cx = p.x + 0.5, cy = p.y + 0.75, dx = m.x - cx, dy = m.y - cy;
    if (m.pulled === p || dx * dx + dy * dy > PULL * PULL || dy < -0.45) return false;
    m.pulled = p; p.t = this.t; ev('grab', p, m);
    this.along(m, p, [[m.x, m.y], [cx, p.y + 1.12]], { v: 5, vt: 7, then: 'held' });
    return true;
  }
  /** Round the loop, if it comes in fast enough. Too slow: it rolls back out again. */
  loop(m, p, y0, ev) {
    const d = side(p.r), a = d > 0 ? p.x : p.x + 3, y = m.y - p.y, u = (m.x - a) * d, cx = p.x + 1.5, cy = p.y + 1.56, low = p.y + 2.93 - R;
    if (u > -0.12 && u < 0.6 && m.vx * d > 0.4 && y > 1.25 && y < 3) {
      const pts = [[m.x, m.y], [a + d * 0.8, low], [cx, cy + LQ]];
      p.t = this.t;
      if (m.vx * d >= RUNUP) { ev('loop', p, m); for (let i = 1; i <= 16; i++) { const [s, c] = LOOP[i % 16]; pts.push([cx + d * s * LQ, cy + c * LQ]); } pts.push([a + d * 2.3, low], [a + d * 3, low]); this.along(m, p, pts, { v: 7, vt: 7, out: [d * 6.4, 0.4] }); }
      else { ev('slow', p, m); for (let i = 1; i <= 3; i++) { const [s, c] = LOOP[i]; pts.push([cx + d * s * LQ, cy + c * LQ]); } this.along(m, p, pts, { v: 3, vt: 1.2, quick: 2.5, then: 'back' }); }
      return true;
    }
    const over = m.x - p.x;
    if (m.vy > 0 && y0 <= low && m.y > low && over > -0.3 && over < 3.3) { const e = over < 1.5 ? -1 : 1; p.t = this.t; ev('land', p, m, 2); this.along(m, p, [[m.x, m.y], [over < 0 ? p.x : over > 3 ? p.x + 3 : m.x, low], [p.x + (e > 0 ? 3.02 : -0.02), low]], { v: 0.8, vt: 2.2, out: [e * 2.2, 0.3] }); return true; }
    // anywhere else it is a round thing to bounce off
    const dx = m.x - cx, dy = m.y - cy, d2 = dx * dx + dy * dy, rr = LQ + R * 2;
    if (d2 < rr * rr && d2 > (rr - 0.5) * (rr - 0.5)) { const l = Math.sqrt(d2), nx = dx / l, ny = dy / l, vn = m.vx * nx + m.vy * ny; m.x = cx + nx * rr; m.y = cy + ny * rr; if (vn < 0) { m.vx -= 1.4 * vn * nx; m.vy -= 1.4 * vn * ny; if (nx > -0.06 && nx < 0.06) m.vx += d * 0.8; ev('bump', p, m, -vn); } }
    return false;
  }
  /** One marble waits in the spoon. The next one lands on the other end, and up goes the first. */
  seesaw(m, p, x0, y0, ev) {
    const s = p.r ? -1 : 1, u = tipped(p, this.t), f = (p.r ? p.x + 4 - m.x : m.x - p.x) / 4, f0 = (p.r ? p.x + 4 - x0 : x0 - p.x) / 4;
    if (f < -0.08 || f > 1.08) return false;
    if (!(m.vy > 0 && y0 <= seeY(p, f0, u) + 0.02 && m.y > seeY(p, f, u))) return false;
    p.t = this.t;
    ev('land', p, m, 3);
    const at = (q, w, up = 0) => [seeX(p, q), seeY(p, q, w) - up];
    if (f < 0.5) { // into the spoon, if there is room
      if (p.sits >= 0) this.along(m, p, [[m.x, m.y], at(0.14, 0, 0.4), at(-0.04, 0, 0.3)], { v: 2, vt: 2.4, out: [-s * 2, 0.6] });
      else { p.sits = m.i; this.along(m, p, [[m.x, m.y], at(f, 0), at(0.09, 0)], { v: 1.4, vt: 2.6, then: 'sit' }); }
      return true;
    }
    p.tip = this.t; ev('tip', p, m);
    if (p.sits >= 0) this.late.push({ t: this.t + 0.1, what: 'fling', m: p.sits, p: p.i });
    this.along(m, p, [[m.x, m.y], at(f, 1), at(1.02, 1)], { v: 1.6, vt: 3, out: [s * 2.6, 0.8] });
    return true;
  }
  /** Rolls along and knocks them over, one after the other; the last one opens the trapdoors of its colour. */
  dominoes(m, p, ev) {
    const x = m.x - p.x, d = m.vx > 0.3 ? 1 : m.vx < -0.3 ? -1 : x < 2 ? 1 : -1, y = p.y + 0.88 - R;
    if (p.go < 0) { p.go = this.t; p.dir = d; p.from = x < 0 ? 0 : x > 4 ? 4 : x; ev('domino', p, m); }
    m.dir = d;
    this.along(m, p, [[m.x, m.y], [m.x + d * 0.05, y], [p.x + (d > 0 ? 4.02 : -0.02), y]], { v: 1.6, vt: 2.6, then: 'last' });
    return true;
  }
}
const NOP = () => {}, clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// Sixteen points round a circle, from the bottom: [across, down].
const S1 = 0.3826834, S2 = 0.7071068, S3 = 0.9238795;
const LQ = 1.1; // (how far from its middle the marble goes round the loop)
/** How fast a marble must come in to get round a loop. */
export const RUNUP = 4.6;
export const LOOP = [[0, 1], [S1, S3], [S2, S2], [S3, S1], [1, 0], [S3, -S1], [S2, -S2], [S1, -S3], [0, -1], [-S1, -S3], [-S2, -S2], [-S3, -S1], [-1, 0], [-S3, S1], [-S2, S2], [-S1, S3]];

/** Is a marble on this star? */
export const touches = (m, [x, y]) => (m.x - x) * (m.x - x) + (m.y - y) * (m.y - y) < 0.36;

/** Runs a machine to its end: { won, t, stars: Set, touched: Map piece → when, paths: [[x, y], …] for each marble, m }. */
export function run(def, { stars = def.stars || [], maxT = 60, path = false } = {}) {
  const m = new Machine(def), got = new Set(), touched = new Map(), paths = [];
  const ev = (name, p) => { if (p && !touched.has(p.it)) touched.set(p.it, m.t); };
  let n = 0;
  while (!m.over && m.t < maxT) {
    m.step(ev);
    if (got.size < stars.length) for (const q of m.marbles) if (q.state === 'air' || q.state === 'ride') for (let i = 0; i < stars.length; i++) if (!got.has(i) && touches(q, stars[i])) got.add(i);
    if (path && n++ % 5 === 0) for (const q of m.marbles) if (q.state === 'air' || q.state === 'ride') (paths[q.i] ||= []).push([q.x, q.y, m.t, q.c]);
  }
  return { won: m.won, t: m.t, stars: got, touched, paths, m };
}

/** What a piece does: the way a marble goes over it and off again, for the dots while it is dragged: a list of [[x, y], …]. */
export function shows(p, { after = 0.62 } = {}) {
  const s = sizeOf(p), at = [p.x + s.w / 2, p.y - 0.6], from = p.r ? s.w - 0.4 : 0.4, ways = [];
  if (p.k === 'loop') { at[0] = p.x + (p.r ? 3.3 : -0.3); at[1] = p.y + 2.5; } else if (p.k === 'lift') at[1] = p.y + 3; else if (p.k === 'fan') { at[0] = p.x + (p.r ? -0.5 : 1.5); at[1] = p.y + 0.2; } else if (p.k === 'seesaw') at[0] = p.x + (p.r ? 0.6 : 3.4); else if (KINDS[p.k].top && p.k !== 'belt') at[0] = p.x + from; else if (p.k === 'magnet') at[1] = p.y + 1.8;
  for (const turn of p.k === 'flip' ? [0, 1] : [0]) {
    const m = new Machine({ w: 60, h: 60, items: [{ ...p, x: p.x + 20, y: p.y + 20 }], send: '' }), q = m.marble(p.k === 'jelly' ? '-' : 'p', at[0] + 20, at[1] + 20), pts = [], more = [];
    if (p.k === 'flip') m.parts[0].on = turn;
    q.state = 'air'; q.vy = 2;
    if (p.k === 'loop') { q.vx = p.r ? -6 : 6; q.vy = 0; }
    m.marbles.push(q);
    let off = null, on = false;
    for (let i = 0; i < 900 && (off == null || m.t < off + after); i++) {
      m.step((name) => { on = true; if (OFF.has(name)) off = m.t; });
      if (on && i % 6 === 0) m.marbles.forEach((b, j) => { if (b.state !== 'gone') (j ? more : pts).push([b.x - 20, b.y - 20]); });
    }
    ways.push(pts);
    if (more.length) ways.push(more);
  }
  return ways;
}
const OFF = new Set(['off', 'boing', 'hop', 'boom', 'liftOut', 'let', 'exit', 'fling']);
