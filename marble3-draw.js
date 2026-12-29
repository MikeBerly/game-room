/*
 * marble3-draw.js — the picture of the 3D Marble Run: the place, the board with its pieces, the marbles, the tray below, the
 * dots that show the way. It draws what the stage (marble3-stage.js) says; the rules are in marble3-sim.js.
 *
 *   const d = new MarbleDraw(canvas)
 *   d.place(id, { w, h, board })      builds a place with a board of w by h squares (kept, so going back is quick)
 *   d.pics([...])                     the pictures it needs: 'n3' (a number), 'm3' (a number on a marble), '×2', '🐻', or
 *                                     { name, size, draw(g, s) }
 *   d.frame(st, cam)                  one picture; st says what there is (see below)
 *   d.photo(st, cam, px, py)          the same, as a canvas of its own (for the cards)
 *
 * st: { T the theme, t the time, parts (pieces: of a running machine, or lying still), clock (the time of the machine),
 *   marbles, stars, dots, hand (the piece at the finger), wells (where it would go), ghosts (see-through pieces), tray, bits,
 *   friend, solid (meshes of a way to play), more(d) }
 */
import { Draw } from './roll3-draw.js';
import { MAT } from './roll3-things.js';
import { drawFriend } from './rescue3-friends.js';
import { sizeOf, KINDS, R } from './marble3-sim.js';
import { BRICKS, HUE, drawMarble, drawPiece, loopDepth, still, shade, box, rodD, clamp, lerp, THIN } from './marble3-looks.js';
import { THEMES, buildPlace } from './marble3-land.js';

const { gloss: G, soft: S, glow: GL, metal: MT } = MAT, SEE = 21;
const LITE = { orb: 'blob', rod: 'peg', ball: 'orb', cyl: 'rod', cone: 'spike' };

export class MarbleDraw extends Draw {
  constructor(cv) {
    super(cv);
    Object.assign(this, { P: new Float64Array(12), A: new Float64Array(12), Q: Array.from({ length: 12 }, () => new Float64Array(12)), q: 0, later: [], cells: [], places: new Map(), now: null, ox: 6, oz: 8 });
    this.pics([]);
  }

  /* ---------- small pictures ---------- */
  pics(list) {
    const have = new Set(this.cells.map((c) => c.name)), more = list.map((q) => (typeof q === 'string' ? { name: q, size: /^m\d/.test(q) ? 64 : 96 } : q)).filter((q) => q.name && (!have.has(q.name) || q.again));
    if (!more.length && this.sheet) return;
    this.cells = [...this.cells.filter((c) => !more.some((q) => q.name === c.name)), ...more];
    const size = 1024, cv = (this.sheet ||= document.createElement('canvas')), g = cv.getContext('2d'), at = {};
    cv.width = cv.height = size;
    let x = 0, y = 0, row = 0;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const c of [...this.cells].sort((a, b) => b.size - a.size)) {
      if (x + c.size > size) { x = 0; y += row + 2; row = 0; }
      if (y + c.size > size) break;
      row = Math.max(row, c.size);
      at[c.name] = [x / size, y / size, c.size / size];
      g.save(); g.beginPath(); g.rect(x, y, c.size, c.size); g.clip(); g.translate(x, y);
      const s = c.size, t = c.name.slice(1), round = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(s / 2, s / 2, s * r, 0, 7); g.fill(); }, font = (k) => { g.font = `900 ${s * k}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`; };
      if (c.draw) c.draw(g, s);
      else if (/^[nm]\d/.test(c.name)) { // a number on a round white plate
        round(0.49, '#1d2142'); round(0.42, '#ffffff'); font(t.length > 2 ? 0.42 : t.length > 1 ? 0.54 : 0.7); g.fillStyle = '#1d2142'; g.fillText(t, s / 2, s * 0.54);
      } else if (c.name[0] === '×') { round(0.49, '#ffffff'); font(0.52); g.fillStyle = '#d2307f'; g.fillText(c.name, s / 2, s * 0.53); }
      else { g.font = `${s * 0.78}px system-ui, sans-serif`; g.fillText(c.name, s / 2, s * 0.55); }
      g.restore();
      x += c.size + 2;
    }
    this.picAt = at;
    this.paint(this.picTex, cv);
  }

  /* ---------- the place ---------- */
  place(id, { w = 12, h = 8, board = {}, seed = 5 } = {}) {
    const key = `${id} ${w} ${h} ${JSON.stringify(board)} ${seed}`;
    this.ox = w / 2; this.oz = h; this.w = w; this.h = h;
    if (!this.places.has(key)) {
      const P = buildPlace(id, { w, h, board, seed });
      this.places.set(key, { key, id, T: THEMES[id] || THEMES.toy, land: this.mesh(P.big, P.idx), n: P.idx.length, wet: P.wetIdx.length ? this.mesh(P.wet, P.wetIdx) : null, m: P.wetIdx.length, alive: P.alive });
      while (this.places.size > 3) { const [k, q] = this.places.entries().next().value; this.places.delete(k); this.drop(q); } // (only the last few are kept)
    } else { const q = this.places.get(key); this.places.delete(key); this.places.set(key, q); }
    return (this.now = this.places.get(key));
  }
  drop(q) { const g = this.g; for (const m of [q.land, q.wet]) if (m) { g.deleteVertexArray(m.vao); g.deleteBuffer(m.vb); g.deleteBuffer(m.ib); } }

  /* ---------- where things are ---------- */
  /** A place on the board: x to the right, y down (in squares), d: how far behind the marbles. */
  world(x, y, d = 0) { return [x - this.ox, d, this.oz - y]; }
  at(x, y, d = 0, k = 1) { const P = this.P; P[0] = x - this.ox; P[1] = d; P[2] = this.oz - y; P[3] = k; P[4] = 0; P[5] = 0; P[6] = 0; P[7] = k; P[8] = 0; P[9] = 0; P[10] = 0; P[11] = k; return P; }
  /** A pose on top of another one: x, y, d along it, turned by a (the way a clock goes), and by yaw to the side. */
  sub(P, x, y, d = 0, a = 0, k = 1, yaw = 0) {
    const O = this.Q[(this.q = (this.q + 1) % this.Q.length)], c = Math.cos(a) * k, s = Math.sin(a) * k, u = Math.cos(yaw), v = Math.sin(yaw);
    for (let i = 0; i < 3; i++) {
      const r = P[3 + i], f = P[6 + i], z = P[9 + i];
      O[i] = P[i] + r * x + f * d - z * y;
      const rr = r * c - z * s, zz = r * s + z * c;
      O[3 + i] = rr * u + f * k * v; O[6 + i] = f * k * u - rr * v; O[9 + i] = zz;
    }
    return O;
  }
  model(P, parts, k = 1, glow = 0) { for (const q of parts) this.add(P, q, k, null, q.hot || glow); }
  /** The same parts, but you can see through them. */
  glass(P, parts, k = 1, c = null) { for (const q of parts) if (q.m !== 'pic') this.later.push({ P: P.slice(), q: { ...q, mat: SEE, ...(c ? { c } : {}) }, k }); }

  /* ---------- one picture ---------- */
  frame(st, cam) {
    if (this.lost || this.g.isContextLost() || !this.now) return false;
    const L = this.now, T = L.T, t = st.t, E = cam.eye;
    this.fov = cam.fov; this.eye = E;
    this.from(cam);
    this.later.length = 0;
    for (const a of L.alive) { const far = Math.hypot(a.f.x - E[0], a.f.y - E[1]); if (far > 130) continue; for (const m of a.moves) { m.pose(t + a.ph, this.A, a.f, a.k); for (const e of m.look) this.add(this.A, far > 45 && LITE[e.m] ? { ...e, m: LITE[e.m] } : e, a.k); } }
    this.board(st, T);
    st.more?.(this);
    if (st.friend) this.watcher(st.friend, t);
    const mid = st.mid || [0, 0.4, this.oz / 2 - 0.6], half = st.half || Math.max(this.w, this.h) / 2 + 3.4;
    this.show(T, cam, { t, mid, half, shade: st.solid || [], solid: [[L.land, 0, L.n], L.wet && [L.wet, 0, L.m], ...(st.solid || [])], bits: st.bits, clip: st.clip, thin: this.later.length || st.thin ? () => { for (const { P, q, k } of this.later) this.add(P, q, k); st.thin?.(this); } : null });
    return true;
  }
  watcher(f, t) {
    const P = this.P, a = f.look ?? Math.PI, s = Math.sin(a), c = Math.cos(a);
    P[0] = f.x; P[1] = f.y; P[2] = f.z; P[3] = -c; P[4] = s; P[5] = 0; P[6] = -s; P[7] = -c; P[8] = 0; P[9] = 0; P[10] = 0; P[11] = 1;
    drawFriend(this, f.who, P, f.k || 1, { t, wave: f.wave || 0, dance: f.dance || 0, jump: f.jump || 0, look: f.head || 0 });
  }
  board(st, T) {
    const t = st.t, clock = st.clock ?? 0;
    for (const p of st.parts || []) {
      if (p.gone || p.hide) continue;
      this.piece(st, p, p.clk ? p.clk.t : clock); // (clk: it belongs to another machine: the tower)
    }
    for (const q of st.ghosts || []) this.ghost(st, q);
    if (st.tray) for (const q of st.tray.rows || [st.tray]) this.tray(st, T, q);
    // the stars: they turn a bit, and are gone when a marble has been there
    for (const s of st.stars || []) {
      if (s.got) { const u = t - s.got; if (u > 0.45) { this.hollow(s, st); continue; } const k = 1 + u * 2.4; this.star(s.x, s.y - u * 1.6, k * (1 - smooth01((u - 0.2) / 0.25)), t * 9, 0.7); continue; }
      this.star(s.x, s.y + Math.sin(t * 2.2 + s.x) * 0.04, 1 + Math.sin(t * 3.4 + s.x * 2) * 0.04, Math.sin(t * 1.5 + s.x) * 0.5, 0.2);
    }
    for (const q of st.dots || []) this.dot(q);
    for (const m of st.marbles || []) this.marble(m, st);
    for (const h of st.hands || []) this.finger(st, h);
  }
  star(x, y, k, a, glow) { const [X, Y, Z] = this.world(x, y, -0.02), c = Math.cos(a) * 0.34 * k, s = Math.sin(a) * 0.34 * k; this.put('star', X, Y, Z, c, -s, 0, s * 0.8, c * 0.8, 0, 0, 0, 0.34 * k, '#ffcf2a', G, glow); }
  hollow(s, st) { if (st.running) return; const [X, Y, Z] = this.world(s.x, s.y, 0.5); this.put('star', X, Y, Z, 0.24, 0, 0, 0, 0.05, 0, 0, 0, 0.24, st.T?.dark ? '#6a78b0' : '#e0cf9c', S, 0); }
  dot({ x, y, r = 0.075, c = '#6a5cff', a = 1 }) { if (a < 0.99) this.later.push({ P: this.at(x, y, 0.36).slice(), q: { m: 'blob', p: [0, 0, 0], s: [r, r, r], c, mat: 17 }, k: 1 }); else { const [X, Y, Z] = this.world(x, y, 0.36); this.put('blob', X, Y, Z, r, 0, 0, 0, r * 0.7, 0, 0, 0, r, c, GL, 0.55); } }

  /* ---------- a piece ---------- */
  /** hop: it was just put down; lift: a bit in front of the board; k: how big. */
  piece(st, p, clock) {
    const q = p.it || p, s = sizeOf(q), u = p.put != null ? st.t - p.put : 9, pop = u < 0.35 ? 1 + 0.16 * Math.sin((u / 0.35) * Math.PI) * (1 - u) : 1, wig = p.shake ? Math.sin(st.t * 34) * 0.05 * p.shake : 0;
    let P = this.at(q.x + wig, q.y, 0);
    if (pop !== 1) P = this.sub(P, (s.w / 2) * (1 - pop), (s.h / 2) * (1 - pop), 0, 0, pop);
    if (p.k === 'wall') return this.model(P, this.brick(st, q));
    if (p.k === 'start') return this.start(st, P, p);
    drawPiece(this, P, p.K ? p : bare(p), { t: clock, T: st.t, glow: p.glow ? 0.16 + 0.12 * Math.sin(st.t * 7) : 0, want: p.want ?? q.n ?? 0 });
  }
  brick(st, q) {
    const set = (st.walls ||= new Set((st.parts || []).filter((p) => p.k === 'wall').map((p) => p.y * 64 + p.x))), top = !set.has((q.y - 1) * 64 + q.x), key = `${st.T.id}${q.x},${q.y},${top}`;
    const made = (this.brickSet ||= new Map());
    if (!made.has(key)) made.set(key, (BRICKS[st.T.id] || BRICKS.toy)(q.x, q.y, top));
    return made.get(key);
  }
  start(st, P, p) { this.model(P, still({ k: 'start' })); if (p.open) this.model(P, [box(0.5, 0.95, 0.1, 0.2, 0.03, 0.2, '#ffd23f')]); }
  ghost(st, q) { // where a piece should go: you can see through it
    const P = this.at(q.x, q.y, -0.02), k = 0.5 + 0.5 * Math.sin(st.t * 4);
    drawGlass(this, P, q, st);
    this.frameOf(q, sizeOf(q), '#ffd23f', 0.05 + 0.03 * k);
  }
  /** A line round some squares. */
  frameOf(q, s, c, th = 0.05, d = 0.44) {
    const x = q.x + s.w / 2, y = q.y + s.h / 2, P = this.at(0, 0, 0);
    for (const e of [-1, 1]) { this.add(P, box(x, y + e * (s.h / 2 - 0.06), d, s.w / 2 - 0.1, th, 0.02, c, GL), 1, null, 0.5); this.add(P, box(x + e * (s.w / 2 - 0.06), y, d, th, s.h / 2 - 0.1, 0.02, c, GL), 1, null, 0.5); for (const f of [-1, 1]) this.add(P, rodD(x + e * (s.w / 2 - 0.1), y + f * (s.h / 2 - 0.1), d, 0.045 + th, 0.02, c, GL), 1, null, 0.5); }
  }

  /* ---------- the piece at the finger ---------- */
  finger(st, h) {
    const s = sizeOf(h.p);
    if (h.at) this.frameOf(h.at, s, '#35c27a', h.hit ? 0.09 : 0.055);
    for (const q of h.dots || []) this.dot({ x: q.x, y: q.y, r: 0.085, c: '#1fb866' });
    const P = this.sub(this.at(h.x, h.y, h.at ? -0.4 : -0.9), 0, 0, 0, 0, h.k || 1);
    this.loose(st, P, h.p, h.hit ? 0.12 : 0.03);
  }
  /** A piece that isn't on the board: on the shelf or at the finger (bricks look the way they do in this place). */
  loose(st, P, p, glow) { if (p.k === 'wall') this.model(P, this.brick(st, { x: 2, y: -3 }), 1, glow); else drawPiece(this, P, bare(p), { t: 0, T: st.t, glow }); }

  /* ---------- the shelf with the pieces in the hand ---------- */
  tray(st, T, tray = st.tray) {
    const { x0, x1, y = -0.62, z, K = 1, list, planks } = tray, mat = T.candy ? MAT.swirl : T.steel ? MT : T.snowy ? G : MAT.wood, P = this.A, F = T.frame;
    P.set([0, y + 0.07 * K, z, K, 0, 0, 0, K, 0, 0, 0, K]);
    const part = (a, b, c, sx, sy, sz, col) => this.add(P, { m: 'box', p: [a, b, c], s: [sx, sy, sz], c: col, mat });
    if (tray.back) { const h = tray.back / 2, w = (x1 - x0) / 2 / K + 0.3; part((x0 + x1) / 2 / K, 0.9, h, w, 0.08, h, shade(F, 0.72)); }
    for (const q of planks || [{ x0, x1 }]) { const w = (q.x1 - q.x0) / 2 / K, m = (q.x0 + q.x1) / 2 / K; part(m, 0, -0.1, w, 0.75, 0.1, shade(F, 1.06)); part(m, -0.72, -0.02, w + 0.03, 0.06, 0.2, F); part(m, 0.72, 0.1, w + 0.03, 0.06, 0.32, F); }
    for (const q of list) {
      if (q.gone) continue;
      const s = sizeOf(q.p), k = q.k * K * (q.big || 1), O = this.at(0, 0, 0);
      if (q.card) { const c = Math.max(s.w * q.k, 1.2) / 2 + 0.2, h = Math.max(s.h * q.k, 0.9) / 2 + 0.14; this.add(P, { m: 'box', p: [q.x / K, 0.3, h + (q.lift || 0)], s: [c, 0.05, h], c: q.c || '#fffaf0', mat: S }, 1, null, q.glow ? 0.2 : 0); }
      O[0] = q.x - (s.w / 2) * k; O[1] = y; O[2] = z + (s.h - footOf(q.p)) * k + (q.lift || 0) * K; O[3] = k; O[7] = k; O[11] = k;
      this.loose(st, O, q.p, q.glow ? 0.14 + 0.1 * Math.sin(st.t * 7) : 0);
      if (q.n > 1) { O[0] = q.x + (s.w / 2) * k + 0.06 * K; O[1] = y - 0.55 * K; O[2] = z + (Math.min(0.95, s.h * q.k) + 0.04) * K; O[3] = O[7] = O[11] = K; this.add(O, { m: 'pic', p: [0, 0, 0], s: [0.27, 1, 0.27], c: '#ffffff', pic: `n${q.n}`, mat: MAT.pic }, 1, null, 0.5); }
    }
  }

  /* ---------- the marbles ---------- */
  marble(m, st) {
    if (m.state === 'gone' || m.state === 'wait' && !m.show) return;
    let { x, y } = m, d = m.d0 || 0, k = 1, flat = 0;
    if (m.state === 'wait' && m.row) { [x, y, d, k] = m.row; }
    if (m.state === 'ride' && m.on?.k === 'loop' && m.pts?.length > 12) d = loopDepth(clamp((m.k - 2) / 16, 0, 1)); // (into the loop at the front, out at the back)
    else if (m.last?.k === 'loop' && m.state === 'air' && (st.clock - m.lastT) < 0.3 && m.lastT > 0) d = loopDepth(1) * (1 - (st.clock - m.lastT) / 0.3);
    if (m.state === 'cup') { // it lies in its bucket, on top of the others
      const n = m.slot - 1, u = clamp((st.clock - m.end) / 0.22, 0, 1), c = m.on, row = Math.floor(n / 3), i = n % 3, X = c.x + 1 + [(-0.44), 0.44, 0][i] * (row % 2 ? 0.7 : 1), Y = c.y + 0.24 - row * 0.3 - (i === 2 ? 0.14 : 0);
      x = lerp(m.x, X, u); y = lerp(m.y, Y, u) - Math.sin(u * Math.PI) * 0.25; d = lerp(0, i === 2 ? -0.12 : 0.06, u);
    }
    if (m.state === 'out') { const u = st.clock - m.end; if (u > 1.2) return; k = 1 - smooth01((u - 0.5) / 0.7) * 0.98; flat = u < 0.12 ? 0.25 : 0; }
    drawMarble(this, x, y, d, m.c, m.turn, { k, n: m.num ?? null, flat, wet: st.clock - m.wet < 0.5 && m.wet > 0 ? 0.35 : 0 });
  }
  /** A picture of its own, for a card: as wide and high as asked, with nothing else in it. */
  photo(st, cam, w, h) {
    const was = [this.cv.width, this.cv.height, this.size], cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    this.cv.width = w; this.cv.height = h; this.size = [w, h];
    const ok = this.frame(st, cam);
    if (ok) cv.getContext('2d').drawImage(this.cv, 0, 0);
    this.cv.width = was[0]; this.cv.height = was[1]; this.size = was[2];
    return ok ? cv : null;
  }
}
const smooth01 = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
/** A piece that lies still, as drawPiece wants it. */
export const bare = (p) => ({ it: p, k: p.k, x: p.x, y: p.y, r: p.r || 0, c: p.c, n: 0, on: 0, t: -9, tip: -9, go: -1, done: -1, sits: -1 });
/** How far a piece stands above its lowest line. */
const footOf = (p) => ({ ramp: 0.0, long: 0.0, jelly: 0.0, slide: 0.0, curve: 0.02, belt: 0.06, loop: -0.02, tramp: 0, magnet: 0.08, door: 0.1, exit: 0.1, bell: 0.02 }[p.k] || 0);
/** The moving bits of a piece, see-through. */
function drawGlass(d, P, q, st) {
  const add = d.add, list = [];
  d.add = (O, part, k = 1) => { list.push({ P: Float64Array.from(O), q: part, k }); };
  drawPiece(d, P, bare(q), { t: 0, T: st.t, glow: 0 });
  delete d.add;
  for (const e of list) if (e.q.m !== 'pic') d.later.push({ P: e.P, q: { ...e.q, mat: SEE }, k: e.k });
}
export { KINDS };
