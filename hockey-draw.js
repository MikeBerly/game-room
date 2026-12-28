/*
 * hockey-draw.js — draws air hockey in 3D, with the drawer of Roll Along (roll3-draw.js): the table, the goals, the
 * pucks, the paddles, the world around it, and the camera. What is on the table is drawn by hockey-looks.js, the ones you
 * play against by hockey-folk.js. Nothing here changes how the game plays.
 *
 *   const d = new Rink(canvas)            throws if this device can't do it (then hockey-flat.js draws it)
 *   d.scene(look, { w, h, colors })       builds the table and the world round it (once per match)
 *   d.camera({ top, tilt })               where to look from so that the whole table fits: from your end, or from above
 *   d.picture(sim, { t, folk, fx, ... })  one picture
 *   d.place(px, py) → [x, y]              the place on the table under a finger
 *   d.spot(x, y, z) → [px, py]            where something is on the screen
 */
import { Draw, Big, rgb, lookAt } from './roll3-draw.js';
import { MAT, shade } from './roll3-things.js';
import { SCENERY } from './roll3-props.js';
import { CORNER, PUCK, clamp, lerp, smooth, seeded, fromSide, RIGHT, IN } from './hockey-math.js';
import { LOOKS, THING_LOOKS, paintTop } from './hockey-looks.js';
import { drawFolk, drawFans } from './hockey-folk.js';
import { drawPuck, drawPaddle, picturesOf } from './hockey-kit.js';

const TAU = Math.PI * 2, G = MAT.gloss, DOWN = -4.6; // the ground
export const RAIL = 0.31; // half a rail
const part = (m, p, s, c, mat = 0, more) => ({ m, p, s, c, mat, ...more });
/** Lighter (k over 0) or darker colours. */
export const mixUp = (c, k) => { const v = rgb(c), to = k > 0 ? 1 : 0, a = Math.abs(k); return '#' + [0, 1, 2].map((i) => Math.round(lerp(v[i], to, a) * 255).toString(16).padStart(2, '0')).join(''); };

/** Little arrows in a goal, lighting up one after the other: in here! */
const arrows = (d, P, y, c, k, t) => { const on = Math.max(0, Math.sin(t * 3)); for (const x of [-1, 1]) d.add(P, part('box', [x * k * 0.62, y, -0.268], [k * 0.8, 0.05, 0.01], c, MAT.glow, { turn: [2, x * 0.5] }), 1, null, on); };

export class Rink extends Draw {
  constructor(cv) {
    super(cv);
    this.P = new Float64Array(12);
    this.names = [];
    this.pics([]);
    this.cam = { eye: [0, -20, 16], look: [0, 0, 0], up: [0, 0, 1], fov: 0.6 };
    this.shake = 0;
  }
  /** The pictures on things (numbers, faces): which ones there will be. */
  pics(names) { const all = [...new Set([...this.names, ...names])]; if (all.length === this.names.length && all.length) return; this.names = all; const p = picturesOf(all); this.picAt = p.at; this.paint(this.picTex, p.cv); }
  /** A pose: a place, turned round, and how big. */
  at(x, y, z = 0, turn = 0, k = 1) {
    const P = this.P, c = Math.cos(turn) * k, s = Math.sin(turn) * k;
    P[0] = x; P[1] = y; P[2] = z; P[3] = c; P[4] = s; P[5] = 0; P[6] = -s; P[7] = c; P[8] = 0; P[9] = 0; P[10] = 0; P[11] = k;
    return P;
  }
  add(pose, q, k = 1, c = null, glow = 0) {
    super.add(pose, q, k, c, glow);
    if (this.mirror) this.again(this.models[q.m]);
  }
  put(name, ...a) { super.put(name, ...a); if (this.mirror) this.again(this.models[name]); }
  /** The table shines: whatever stands on it is there once more, upside down below. */
  again(m) {
    const F = 18;
    if ((m.count + 1) * F > m.list.length) { const b = new Float32Array(m.list.length * 2); b.set(m.list); m.list = b; }
    const o = m.count * F, L = m.list;
    L.copyWithin(o, o - F, o);
    L[o + 2] *= -1; L[o + 6] *= -1; L[o + 10] *= -1; L[o + 11] *= -1;
    L[o + 17] = Math.max(L[o + 17], 0.5);
    m.count++;
  }

  /* ---------- the table and the world round it ---------- */
  scene(name, { w = 5, h = 8, colors = [], above = false, seed = 3, emblem = '' } = {}) {
    const g = this.g, L = LOOKS[name] || LOOKS.toy;
    Object.assign(this, { w, h, L, T: L.theme, above, colors });
    if (this.still) { g.deleteVertexArray(this.still.vao); g.deleteBuffer(this.still.vb); g.deleteBuffer(this.still.ib); }
    const big = new Big(), list = [], P = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], add = (q, pose = P, k = 1) => big.part(list, pose, q, k), r = seeded(seed + name.length * 31);
    // the bends in the corners, and the side of the table all the way round
    const bend = Array.from({ length: 11 }, (_, i) => (i / 10) * (Math.PI / 2)), at = (sx, sy, a) => [sx * (w - CORNER + Math.sin(a) * CORNER), sy * (h - CORNER + Math.cos(a) * CORNER), sx * Math.sin(a), sy * Math.cos(a)];
    const PROFILE = [[0, -0.12, -1, 0], [0, 0.2, -1, 0], ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); return [RAIL + Math.cos(a) * RAIL, 0.2 + Math.sin(a) * RAIL, Math.cos(a), Math.sin(a)]; }), [RAIL * 2, -0.4, 1, 0]];
    const sweep = (path, prof, col, mat) => {
      let last = null;
      for (const [x, y, nx, ny] of path) {
        const c = rgb(col(x, y)), row = prof.map(([o, z, no, nz]) => big.v([x + nx * o, y + ny * o, z], [nx * no, ny * no, nz], c, 1, 0, 0, mat));
        if (last) for (let i = 0; i + 1 < row.length; i++) list.push(last[i], row[i], row[i + 1], last[i], row[i + 1], last[i + 1]);
        last = row;
      }
    };
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) sweep(bend.map((a) => at(sx, sy, a)), PROFILE, (x, y) => this.railColor(x, y), G);
    const round = [[1, 1, 0], [1, -1, 1], [-1, -1, 0], [-1, 1, 1]].flatMap(([sx, sy, back]) => { const q = bend.map((a) => at(sx, sy, a)); return back ? q.reverse() : q; });
    round.push(round[0]);
    sweep(round, [[RAIL * 2, -0.36, 1, 0], [RAIL * 2 + 0.1, -0.42, 0, 1], [RAIL * 2 + 0.1, -0.7, 1, 0]], () => L.trim, G);
    sweep(round, [[RAIL * 2, -0.7, 1, 0], [RAIL * 2 - 0.25, -1.7, 0.95, -0.3]], () => L.body, L.bodyMat ?? 0);
    add(part('box', [0, 0, -1.72], [w + 0.3, h + 0.3, 0.05], shade(L.body, 0.7)));
    add(part('box', [0, 0, -1.3], [w + 0.35, h + 0.35, 0.05], mixUp(L.top, -0.35)));
    if (!L.floats) for (const x of [-1, 1]) for (const y of [-1, 1]) add(part('cyl', [x * (w - 0.7), y * (h - 0.9), (DOWN - 1.7) / 2], [0.38, 0.38, (-1.7 - DOWN) / 2], shade(L.body, 0.85), G));
    // the ground, and what stands on it
    const disc = (rx, ry, z, col) => { const c = rgb(col), n = 56, mid = big.v([0, 0, z], [0, 0, 1], c, 1, 0, 0, MAT.soft), rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, x = Math.sin(a) * rx, y = Math.cos(a) * ry; return big.v([x, y, z], [0, 0, 1], c, 1, x * 0.6, y * 0.6, MAT.soft); }); rim.forEach((v, i) => list.push(mid, rim[(i + 1) % n], v)); };
    if (L.ground) disc(95, 95, DOWN, L.ground);
    (L.rug || []).forEach((c, i, all) => { const k = 1 - i / (all.length + 1.2); disc(15 * k, 17 * k, DOWN + 0.05 + i * 0.05, c); });
    const spots = [];
    const free = (x, y, q) => (Math.abs(x) > w + (above ? 1.6 : 3.8) + q || Math.abs(y) > h + 2.4 + q) && (above || !(Math.abs(x) < 3 + q + (y - h) * 0.12 && y > h && y < h + 20)) && spots.every(([a, b, c]) => Math.hypot(a - x, b - y) > c + q);
    for (let i = 0, n = 0; i < 400 && n < (above ? 14 : 30); i++) {
      const far = r() < 0.55, x = (r() - 0.5) * (above ? 26 : far ? 62 : 34), y = above ? (r() - 0.5) * 30 : far ? h + 4 + r() * 26 : -h + r() * (h * 2 + 8), k = (L.floats ? 1 : far ? 1.5 : 1.15) * (0.8 + r() * 0.6), q = 1.4 * k;
      if (!free(x, y, q)) continue;
      const kinds = far || r() < 0.4 ? L.big : L.small, kind = kinds[Math.floor(r() * kinds.length)], z = L.floats ? DOWN - 3 + r() * (far ? 9 : 2) : DOWN, a = (r() - 0.5) * 0.9 + (x > 0 ? -0.25 : 0.25), c = Math.cos(a), s = Math.sin(a);
      if (!SCENERY[kind]) continue;
      for (const p of SCENERY[kind](r, this.T.pal)) add(p, [x, y, z, c, s, 0, -s, c, 0, 0, 0, 1], L.floats && far ? k * 1.4 : k);
      spots.push([x, y, q]); n++;
    }
    for (const [kind, x, y, z, k, a = 0] of L.extra || []) for (const p of SCENERY[kind](r, this.T.pal)) add(p, [x, y, z, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1], k);
    this.still = this.mesh(big, list);
    this.stillN = list.length;
    this.paint(this.ballTex, paintTop(L, { w, h, emblem, colors, above }));
    this.pics(L.pics || []);
  }
  /** Whose part of the rails this is. */
  railColor(x, y) {
    const c = this.colors, { w, h } = this, own = [y / h < 0 ? c[0] : null, x > 0 ? c[1] : null, y > 0 ? c[2] : null, x < 0 ? c[3] : null];
    if (c[1] || c[3]) { const d = [[-y / h, 0], [x / w, 1], [y / h, 2], [-x / w, 3]].filter(([, i]) => c[i]).sort((a, b) => b[0] - a[0]); return c[d[0][1]]; }
    return own[y < 0 ? 0 : 2] || c.find(Boolean) || '#8b5cf6';
  }

  /* ---------- the camera ---------- */
  /**
   * Finds where to stand so the whole table is in the picture. tilt: how steeply it looks down (degrees); pad: how much
   * room to leave at the edges [left and right, top, bottom] (parts of the screen); more: other places that must be seen;
   * only: just these places; low: as low on the screen as it goes (a tall screen). `head` is how high something in the middle can be then.
   */
  camera({ tilt = 50, fov = 0.6, pad = [0.03, 0.1, 0.05], more = [], turn = 0, only = null, low = false } = {}) {
    const [W, H] = this.size, asp = W / H, a = (tilt * Math.PI) / 180, f = [0, Math.cos(a), -Math.sin(a)], u = [0, Math.sin(a), Math.cos(a)], tv = Math.tan(fov / 2), th = tv * asp, m = RAIL * 2 + 0.15, { w, h } = this;
    const pts = only || [...[-1, 1].flatMap((x) => [-1, 1].map((y) => [x * (w + m), y * (h + m), 0.3])), ...more];
    if (tilt > 89) { // straight above: turned, and as near as possible
      const c = Math.cos(turn), k = Math.sin(turn);
      let D = 0;
      for (const [x, y, z] of pts) D = Math.max(D, z + Math.abs(x * c - y * k) / (th * (1 - 2 * pad[0])), z + Math.abs(x * k + y * c) / (tv * (1 - 2 * Math.max(pad[1], pad[2]))));
      return (this.home = { eye: [0, 0, D], look: [0, 0, 0], up: [k, c, 0], fov });
    }
    if (low) {
      const far = (y0) => pts.reduce((D, [x, y, z]) => Math.max(D, Math.abs(x) / (th * (1 - 2 * pad[0])) - (y - y0) * f[1] - z * f[2]), 0), edge = (y0, D) => Math.min(...pts.map(([, y, z]) => ((y - y0) * u[1] + z * u[2]) / (tv * (D + (y - y0) * f[1] + z * f[2]))));
      let y0 = -h * 1.4;
      while (y0 < h && edge(y0 + 0.1, far(y0 + 0.1)) > 2 * pad[2] - 1) y0 += 0.1;
      const D = far(y0), q = (1 - 2 * pad[1]) * tv;
      this.head = (q * (D - y0 * f[1]) + y0 * u[1]) / (u[2] - q * f[2]);
      return (this.home = { eye: [0, y0 - f[1] * D, -f[2] * D], look: [0, y0, 0], up: [0, 0, 1], fov });
    }
    let best = null;
    // the nearest place where everything fits; it slides along until top and bottom fit equally well
    const need = (y0) => {
      let D = 0;
      for (const [x, y, z] of pts) {
        const dy = y - y0, up = dy * u[1] + z * u[2], on = dy * f[1] + z * f[2], lx = 1 - 2 * pad[0], top = 1 - 2 * pad[1], low = 1 - 2 * pad[2];
        D = Math.max(D, Math.abs(x) / (th * lx) - on, (up > 0 ? up / (tv * top) : -up / (tv * low)) - on);
      }
      return D;
    };
    for (let y0 = -h; y0 <= h; y0 += 0.25) { const D = need(y0); if (!best || D < best.D - 1e-6) best = { D, y0 }; }
    // (when the width decides, look at the middle of what must be seen)
    const same = []; for (let y0 = -h; y0 <= h; y0 += 0.25) if (need(y0) < best.D + 0.05) same.push(y0);
    const y0 = same[Math.floor(same.length / 2)], D = need(y0);
    return (this.home = { eye: [0, y0 - f[1] * D, -f[2] * D], look: [0, y0, 0], up: [0, 0, 1], fov });
  }
  /** The place on the table under a point of the screen (at height z), as seen from home: a camera that looks round doesn't move it. */
  place(px, py, z = 0) {
    const [W, H] = this.size, C = this.home || this.cam, v = lookAt(C.eye, C.look, C.up), E = C.eye, t = Math.tan(C.fov / 2), X = ((px / W) * 2 - 1) * t * (W / H), Y = (1 - (py / H) * 2) * t, d = [0, 1, 2].map((i) => v.f[i] + v.r[i] * X + v.u[i] * Y);
    if (d[2] > -1e-3) d[2] = -1e-3;
    const k = (z - E[2]) / d[2];
    return [E[0] + d[0] * k, E[1] + d[1] * k];
  }

  /* ---------- the picture ---------- */
  /**
   * o: { t (seconds, for things that move by themselves), kits: how each player's paddle looks, puck: which puck,
   *      folk: [{ who, ... }] (hockey-folk.js), fx: { bits, rings, falling }, dim }
   */
  picture(sim, o) {
    if (this.lost || this.g.isContextLost()) return false;
    const { w, h, L, T } = this, cam = this.cam;
    this.from(cam);
    this.mirror = false;
    // rails, goals
    for (let s = 0; s < 4; s++) this.side(sim, s, o);
    this.mirror = L.shine !== false;
    for (const t of sim.things) THING_LOOKS[t.kind]?.solid?.(this, t, sim, o);
    for (const p of sim.players) if (!p.out && !p.none) drawPaddle(this, p, o.kits?.[p.i] || {}, o, sim);
    for (const p of sim.pucks) drawPuck(this, p, o.puck, o, sim);
    this.mirror = false;
    for (const q of o.fx?.falling || []) drawPuck(this, q, o.puck, o, sim);
    for (const f of o.folk || []) drawFolk(this, f, o, sim);
    if (o.fans) drawFans(this, o, sim);
    o.more?.(this);
    return this.show(T, cam, {
      t: o.t, half: Math.max(w, h) + 3.2, mid: [0, 0.6, 0],
      shade: [[this.still, 0, this.stillN]], solid: [[this.still, 0, this.stillN]],
      thin: () => {
        this.put('pic', 0, 0, 0, w + 0.02, 0, 0, 0, 0, -1, 0, h + 0.02, 0, '#ffffff', 20, L.glow || 0);
        for (const t of sim.things) THING_LOOKS[t.kind]?.thin?.(this, t, sim, o);
        for (const p of sim.players) if (!p.out && !p.mate && p.goal.shut) this.shield(sim, p, o);
        for (const q of o.fx?.rings || []) this.put(q.fat ? 'hoop' : 'loop', q.x, q.y, 0.05 + (q.z || 0), q.r, 0, 0, 0, q.r, 0, 0, 0, q.fat ? 0.12 : 1, q.c, 21, q.a ?? 0.6);
        o.see?.(this);
      },
      bits: o.fx?.bits,
    });
  }
  /** One side of the table: its rail, with a goal in it if somebody plays there. */
  side(sim, s, o) {
    const { w, h, above } = this, a = (s % 2 ? h : w) - CORNER, own = sim.at(s), [rx, ry] = RIGHT[s], [ix, iy] = IN[s], turn = Math.atan2(ry, rx);
    const rail = (u0, u1, c) => {
      if (u1 - u0 < 0.02) return;
      const q = fromSide(s, (u0 + u1) / 2, -RAIL, w, h), P = this.at(q.x, q.y, 0, turn), l = (u1 - u0) / 2 + 0.07; // (a little longer: no seams)
      this.add(P, part('box', [0, 0, -0.1], [l, RAIL, 0.3], c, G));
      this.add(P, part('cyl', [0, 0, 0.2], [RAIL, RAIL, l], c, G, { turn: [1, Math.PI / 2] }));
    };
    const G0 = own && !sim.table.shut ? own.goal : null;
    if (!G0) {
      // a plain rail; along the sides of a table for two it changes colour in the middle
      const p = fromSide(s, -a * 0.5, 0, w, h), q = fromSide(s, a * 0.5, 0, w, h), c1 = this.railColor(p.x, p.y), c2 = this.railColor(q.x, q.y);
      if (c1 === c2) rail(-a, a, c1); else { rail(-a, 0, c1); rail(0, a, c2); }
      return;
    }
    const c = this.colors[s] || own.color || '#8b5cf6', g = G0.g, m = G0.c, far = s === 2 && !above, P0 = fromSide(s, m, 0, w, h), flash = Math.max(0, 1 - (o.t - (own.lit ?? -9)) / 1.1), top = far ? 1.5 : 0.62;
    rail(-a, m - g, c); rail(m + g, a, c);
    const P = this.at(P0.x, P0.y, 0, turn), add = (...q) => this.add(P, part(...q)), lite = mixUp(c, 0.45);
    const light = (...q) => this.add(P, part(...q), 1, null, 0.25 + 0.75 * flash);
    for (const x of [-1, 1]) {
      light('cyl', [x * (g + 0.12), -0.2, top / 2 - 0.05], [0.17, 0.17, top / 2 + 0.05], flash > 0 && Math.sin(o.t * 26) > 0 ? '#fff2a0' : lite, G);
      light('ball', [x * (g + 0.12), -0.2, top], [0.25, 0.25, 0.25], '#ffffff', G);
      add('box', [x * (g + 0.12), -0.8, -0.12], [0.1, 0.52, 0.42], c, G);
    }
    add('box', [0, -0.68, -0.34], [g + 0.1, 0.7, 0.06], '#232a52');
    for (let i = 0; i < 3; i++) arrows(this, P, -0.35 - i * 0.34, lite, g * 0.22, o.t * 2.2 - i * 0.5);
    add('cyl', [0, -1.32, 0.02], [0.17, 0.17, g + 0.24], c, G, { turn: [1, Math.PI / 2] }); add('box', [0, -1.32, -0.28], [g + 0.24, 0.12, 0.28], c, G);
    if (far) { // a net, from the bar down to the back
      light('cyl', [0, -0.2, top], [0.13, 0.13, g + 0.12], lite, G, { turn: [1, Math.PI / 2] });
      const n = Math.round(g * 3.4), z1 = 0.3, y1 = -1.3, len = Math.hypot(y1 + 0.2, top - z1), a = Math.atan2(top - z1, -0.2 - y1);
      for (let i = 0; i <= n; i++) add('box', [-g + (2 * g * i) / n, (y1 - 0.2) / 2, (top + z1) / 2], [0.022, len / 2, 0.022], '#ffffff', 0, { turn: [0, a] });
      for (let i = 1; i < 4; i++) { const k = i / 4; add('box', [0, lerp(-0.2, y1, k), lerp(top, z1, k)], [g, 0.022, 0.022], '#ffffff'); }
    }
    // a line of light across the goal
    this.add(P, part('box', [0, 0.02, 0.012], [g, 0.05, 0.012], lite, MAT.glow));
    if (own.guard) this.guard(own, c, o);
  }
  /** The helper's little friend: a duck. */
  guard(p, c, o) {
    const q = p.guard, hop = Math.max(0, 1 - (o.simT - q.hit) / 0.4), [ix, iy] = IN[p.side], P = this.at(q.x || 0, q.y ?? -99, Math.sin(hop * Math.PI) * 0.5, Math.atan2(-ix, iy) + Math.PI), y = '#ffd23f', add = (...a) => this.add(P, part(...a), 1 + hop * 0.12);
    add('orb', [0, 0, 0.36], [0.5, 0.52, 0.36], y, G); add('orb', [0, -0.18, 0.86], [0.33, 0.33, 0.32], y, G);
    add('orb', [0, -0.5, 0.8], [0.17, 0.16, 0.07], '#ff8a1f', G);
    for (const x of [-1, 1]) { add('orb', [x * 0.14, -0.43, 0.95], [0.055, 0.05, 0.07], '#1d2142', G); add('orb', [x * 0.46, 0.05, 0.4], [0.12, 0.3, 0.2], '#ffc21f', G); }
  }
  shield(sim, p, o) {
    const g = p.goal, q = fromSide(p.side, g.c, 0.02, this.w, this.h), [rx, ry] = RIGHT[p.side], k = g.shut.hp > 1 ? 1 : 0.7 + 0.3 * Math.sin(o.t * 9), P = this.at(q.x, q.y, 0, Math.atan2(ry, rx));
    this.add(P, part('box', [0, 0, 0.42], [g.g, 0.09, 0.42], '#5fd8ff', 21), 1, null, 0.45 * k);
    for (const x of [-0.66, 0, 0.66]) this.add(P, part('box', [x * g.g, 0, 0.42], [0.04, 0.1, 0.42], '#d8f6ff', 21), 1, null, 0.6 * k);
  }
}
export { PUCK, clamp, smooth };
