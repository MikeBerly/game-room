/*
 * marble3-looks.js — how the pieces of the Marble Run look: lists of simple parts (see roll3-things.js) for the drawing code.
 * What they do is in marble3-sim.js; the shapes here follow its lines exactly.
 *
 * Everything is measured in squares from a piece's top left corner: x to the right, y down (as in the rules), and d: how far
 * behind the marbles (they roll at d = 0, the board stands at 0.55). A machine is drawn with
 *   drawPiece(draw, pose, part, look)     part: a piece of a running machine, or { it, k, x, y, r, c } for one that lies still
 */
import { MAT, shade } from './roll3-things.js';
import { KINDS, LOOP, R, plank, tipped } from './marble3-sim.js';

const { gloss: G, soft: S, glow: GL, metal: MT, wood: W, swirl: SW } = MAT, THIN = 21, TAU = Math.PI * 2, HP = Math.PI / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat(), V = (r) => (Array.isArray(r) ? r : [r, r, r]);
export { shade, clamp, lerp, smooth, many, TAU, THIN };

/** The colours marbles, buckets and gates come in. */
export const HUE = { p: '#f4f8ff', r: '#ff3b50', b: '#2f86ff', g: '#22b35e', y: '#ffc21f', v: '#8f55ff', o: '#ff8a1f' };
export const INK = '#2b3357', STEEL = '#7784ab';

/* ---------- parts, in squares ---------- */
export const box = (x, y, d, sx, sy, sd, c, mat = G, a = 0) => ({ m: 'box', p: [x, d, -y], s: [sx, sd, sy], c, mat, ...(a ? { turn: [1, -a] } : {}) });
export const ball = (x, y, d, r, c, mat = G) => ({ m: 'ball', p: [x, d, -y], s: V(r), c, mat });
export const orb = (x, y, d, r, c, mat = S) => ({ m: 'orb', p: [x, d, -y], s: V(r), c, mat });
/** A rod: along the board, up, or straight at you. */
export const rodX = (x, y, d, r, l, c, mat = G, a = 0) => ({ m: 'cyl', p: [x, d, -y], s: [r, r, l], c, mat, turn: [1, HP - a] });
export const rodY = (x, y, d, r, l, c, mat = G, a = 0) => ({ m: 'cyl', p: [x, d, -y], s: [r, r, l], c, mat, ...(a ? { turn: [1, -a] } : {}) });
export const rodD = (x, y, d, r, l, c, mat = G) => ({ m: 'cyl', p: [x, d, -y], s: [r, r, l], c, mat, turn: [0, HP] });
export const pic = (x, y, d, w, name, h = w) => ({ m: 'pic', p: [x, d, -y], s: [w, 1, h], c: '#ffffff', pic: name, mat: MAT.pic, hot: 0.55 });
export const star = (x, y, d, r, c = '#ffd02e', mat = G, a = 0) => ({ m: 'star', p: [x, d, -y], s: [r, r * 0.8, r], c, mat, ...(a ? { turn: [1, a] } : {}) });
/** The same thing the other way round, in a piece w wide. */
export const mirrored = (parts, w) => parts.map((q) => ({ ...q, p: [w - q.p[0], q.p[1], q.p[2]], ...(q.turn && q.turn[0] !== 0 ? { turn: [q.turn[0], -q.turn[1]] } : {}) }));

/** A plank from one point to another: marbles roll on the line itself. rail: with an edge at the back. */
export function bar(x0, y0, x1, y1, c, { d = 0, deep = 0.36, rail = true, caps = 3, mat = G, thick = 0.1 } = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0) / 2, a = Math.atan2(y1 - y0, x1 - x0), s = Math.sin(a), k = Math.cos(a), at = (u, h, dd, sx, sy, sd, col, m = mat) => box((x0 + x1) / 2 + k * u + s * h, (y0 + y1) / 2 + s * u - k * h, dd, sx, sy, sd, col, m, a);
  return [
    at(0, -thick, d, L, thick, deep, c),
    ...(rail ? [at(0, 0.09, d + deep - 0.05, L, 0.12, 0.05, shade(c, 1.12))] : []),
    ...(caps & 1 ? [rodD(x0 + s * -thick, y0 + k * thick, d, thick, deep, c, mat)] : []), ...(caps & 2 ? [rodD(x1 + s * -thick, y1 + k * thick, d, thick, deep, c, mat)] : []),
  ];
}
/** A track along points. */
export const trackOf = (pts, c, o = {}) => pts.slice(1).flatMap((q, i) => bar(...pts[i], ...q, c, { caps: i === 0 ? 3 : 2, ...o }));
/** Small arrows that say which way: n of them, s: 1 or -1, k: how big, a: which way (the way a clock goes; 0: to the right). */
const arrows = (x, y, d, n, s, c = '#ffffff', k = 1, a = 0) => {
  const t = s < 0 ? a + Math.PI : a, dx = Math.cos(t), dy = Math.sin(t);
  return many(n, (i) => { const u = (i - (n - 1) / 2) * 0.17 * k + 0.03 * k; return [1, -1].map((e) => box(x + dx * u - dy * 0.048 * e * k, y + dy * u + dx * 0.048 * e * k, d, 0.08 * k, 0.024 * k, 0.02, c, GL, t - e * 0.8)); });
};

/* ---------- what doesn't move of each piece (r = 0) ---------- */
const COL = { ramp: '#ff9a3c', long: '#ff6fa8', slide: '#e0569a', curve: '#8a5cff', belt: '#4a5478', loop: '#22b8a4', tramp: '#22b35e', seesaw: '#a06bff', fan: '#2f8fe8', lift: '#ffb43f', magnet: '#f0394d', funnel: '#1fa8e0', flip: '#ffb31f', twin: '#ff6fb8', popper: '#5b6bff' };
export const colourOf = (k) => COL[k] || '#8a93a8';
const spin = (r) => (r ? 1 : 0);
const STILL = {
  ramp: () => trackOf(KINDS.ramp.top(0), COL.ramp),
  long: () => trackOf(KINDS.long.top(0), COL.long),
  slide: () => trackOf(KINDS.slide.top(0), COL.slide),
  curve: () => [...trackOf(KINDS.curve.top(0), COL.curve, { rail: false }), ...trackOf(KINDS.curve.top(0), shade(COL.curve, 1.14), { rail: false, d: 0.33, deep: 0.05, thick: 0.02 }).map((q) => ({ ...q, p: [q.p[0] + 0.05, q.p[1], q.p[2] + 0.05] }))],
  jelly: () => [],
  belt: () => [box(1.5, 0.72, 0, 1.3, 0.2, 0.34, COL.belt), rodD(0.2, 0.72, 0, 0.2, 0.36, COL.belt), rodD(2.8, 0.72, 0, 0.2, 0.36, COL.belt), box(1.5, 0.72, -0.35, 1.3, 0.09, 0.02, '#ffd23f'), box(1.5, 0.42, 0.33, 1.42, 0.1, 0.03, '#8d99c4')],
  loop: () => [...bar(0, 2.93, 3, 2.93, COL.loop, { rail: false })],
  tramp: () => [...[-1, 1].flatMap((s) => [-0.22, 0.22].map((d) => rodY(1 + s * 0.66, 0.8, d, 0.05, 0.2, STEEL, MT)))],
  bell: () => [rodD(0.5, 0.5, 0.3, 0.05, 0.25, '#a8713f', W)],
  button: () => [],
  rocket: () => [box(1, 1.86, 0, 0.62, 0.14, 0.36, INK), rodD(1, 1.72, 0, 0.3, 0.4, '#ffd23f')],
  seesaw: () => [box(2, 1.86, 0, 0.46, 0.14, 0.34, shade(COL.seesaw, 0.8)), { m: 'cone', p: [2, 0, -1.5], s: [0.4, 0.34, 0.42], c: shade(COL.seesaw, 0.9), mat: G }, rodD(2, 1.08, 0, 0.14, 0.42, '#ffd23f')],
  fan: () => [box(0.5, 0.93, 0, 0.36, 0.07, 0.3, shade(COL.fan, 0.75)), rodY(0.42, 0.78, 0, 0.08, 0.14, shade(COL.fan, 0.85))],
  lift: () => [...[0.06, 0.94].map((x) => rodY(x, 1.98, 0.28, 0.06, 1.98, COL.lift)), box(0.5, 0.06, 0.24, 0.5, 0.07, 0.12, shade(COL.lift, 0.85)), box(0.5, 3.93, 0.02, 0.5, 0.08, 0.34, shade(COL.lift, 0.85)), box(0.5, 1.95, 0.4, 0.42, 1.9, 0.04, '#fff3d0', S), ...[0.1, 3.9].map((y) => rodD(0.5, y, 0.18, 0.2, 0.12, '#ffffff'))],
  magnet: () => [{ m: 'ring', p: [0.5, 0, -0.42], s: [0.34, 0.34, 0.62], c: COL.magnet, mat: G, turn: [0, HP] }, box(0.5, 0.16, 0, 0.42, 0.14, 0.24, COL.magnet), ...[0.16, 0.84].flatMap((x) => [box(x, 0.56, 0, 0.12, 0.16, 0.2, COL.magnet), box(x, 0.8, 0, 0.12, 0.1, 0.2, '#eef2fb', MT)]), rodD(0.5, 0.16, 0.35, 0.07, 0.2, STEEL, MT)],
  door: () => [], exit: () => [],
  funnel: () => [...bar(0, 0.06, 1.02, 0.95, COL.funnel, { rail: false }), ...bar(1.98, 0.95, 3, 0.06, COL.funnel, { rail: false }), box(1.5, 0.5, 0.36, 1.45, 0.42, 0.03, '#d6f1ff', S), box(1.02, 1.0, 0, 0.05, 0.12, 0.36, shade(COL.funnel, 0.85)), box(1.98, 1.0, 0, 0.05, 0.12, 0.36, shade(COL.funnel, 0.85))],
  flip: () => [...bar(0.06, 0.3, 0.62, 0.72, COL.flip, { rail: false }), ...bar(1.38, 0.72, 1.94, 0.3, COL.flip, { rail: false }), box(1, 1.05, 0.38, 0.95, 0.85, 0.04, '#fff0cc', S), ...bar(0.12, 1.86, 0.62, 1.22, COL.flip, { rail: false, thick: 0.07 }), ...bar(1.38, 1.22, 1.88, 1.86, COL.flip, { rail: false, thick: 0.07 })],
  twin: () => [...bar(0.06, 0.3, 0.62, 0.72, COL.twin, { rail: false }), ...bar(1.38, 0.72, 1.94, 0.3, COL.twin, { rail: false }), box(1, 1.0, 0.38, 0.95, 0.8, 0.04, '#ffe3f1', S), ...bar(0.12, 1.86, 0.62, 1.32, COL.twin, { rail: false, thick: 0.07 }), ...bar(1.38, 1.32, 1.88, 1.86, COL.twin, { rail: false, thick: 0.07 })],
  pot: () => [], trap: () => [], domino: () => [...bar(0, 0.88, 4, 0.88, '#8a93b8', { rail: false, thick: 0.05 })],
  start: () => [box(0.02, 0.4, 0, 0.09, 0.44, 0.4, '#8494d0', G, 0.3), box(0.98, 0.4, 0, 0.09, 0.44, 0.4, '#8494d0', G, -0.3), box(0.5, 0.42, 0.38, 0.52, 0.4, 0.06, '#6676b4'), box(0.17, 0.84, 0, 0.06, 0.08, 0.4, '#ffd23f'), box(0.83, 0.84, 0, 0.06, 0.08, 0.4, '#ffd23f')],
  cup: () => [], wall: () => [], way: () => [],
};
const cache = new Map();
/** The parts of a piece that stand still. */
export function still(p) {
  const key = `${p.k}${p.k === 'tramp' || p.k === 'rocket' ? 0 : spin(p.r)}`;
  let l = cache.get(key);
  if (!l) { l = STILL[p.k](); if (key.endsWith('1')) l = mirrored(l, KINDS[p.k].w); cache.set(key, l); }
  return l;
}

/* ---------- pieces with something that moves ---------- */
const RAIN = ['#ff5b5b', '#ff9a3c', '#ffd23f', '#4fd46a', '#3fa7ff', '#8a5cff', '#ff5fa2'];
const put = (d, P, list, k = 1, glow = 0) => { for (const q of list) d.add(P, q, k, null, q.hot || glow); };
const since = (t, at) => (at == null || at < -5 ? 99 : t - at);
/** A little shake after something has touched it: 1, then less and less. */
const shiver = (t, at, v = 26, f = 5) => { const u = since(t, at); return u > 1.4 ? 0 : Math.exp(-u * f) * Math.cos(u * v); };
const PLANK = [box(0, 0, 0, 2, 0.09, 0.3, COL.seesaw), box(0, -0.1, 0.27, 2, 0.09, 0.04, shade(COL.seesaw, 1.15))];

/**
 * What moves of each piece. d: the drawing, P: its pose (top left), p: the piece, o: { t: the time of the machine, T: time
 * that always goes on (for little movements), glow, next: which way a switch will go }
 */
const MOVES = {
  jelly(d, P, p, o) {
    const c = HUE[p.c] || HUE.r, u = shiver(o.t, p.t, 18, 3.5) * 0.09, [a, b] = KINDS.jelly.top(p.r);
    d.later.push(...bar(a[0], a[1] + u, b[0], b[1] + u, c, { mat: THIN, rail: false, thick: 0.14 }).map((q) => ({ P: P.slice(), q })));
    put(d, P, [a, b].flatMap(([x, y], i) => [rodD(x + (x > 1 ? -0.06 : 0.06), y + 0.16 + u, 0, 0.13, 0.38, shade(c, i ? 0.95 : 1.05))]));
    put(d, P, [ball(1, 0.7 + u, -0.42, 0.13, c)], 1, 0.12);
  },
  belt(d, P, p, o) { // small arrows run along it
    const s = p.r ? -1 : 1, u = ((o.T * 1.4) % 0.55) / 0.55;
    for (let i = 0; i < 5; i++) { const x = 0.18 + (i + (s > 0 ? u : 1 - u)) * 0.53; if (x < 2.84) put(d, P, [box(x, 0.515, 0, 0.1, 0.018, 0.32, i % 2 ? '#6b78a6' : '#7f8dbd')]); }
    put(d, P, arrows(1.5, 0.72, -0.38, 5, s, INK, 1.05));
  },
  loop(d, P, p, o) {
    const s = p.r ? -1 : 1, q = 1.1 + R + 0.06, cx = 1.5, cy = 1.56, n = 26, u = since(o.t, p.t), c = u < 1.2 ? shade(COL.loop, 1.25) : COL.loop;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = a + TAU / n / 2, dd = loopDepth(i / n) + 0.02, x = cx + s * Math.sin(a) * q, y = cy + Math.cos(a) * q;
      d.add(P, rodD(x, y, dd, 0.05, 0.33, i % 2 ? c : shade(c, 1.2)), 1);
      for (const e of [-0.3, 0.3]) d.add(P, box(cx + s * Math.sin(b) * q, cy + Math.cos(b) * q, dd + e, (q * TAU) / n / 2 + 0.03, 0.045, 0.04, shade(COL.loop, 0.85), G, -s * b), 1);
    }
    put(d, P, arrows(1.5, 1.56, 0.45, 3, s, '#ffffff', 2.2));
  },
  tramp(d, P, p, o) {
    const u = since(o.t, p.t), dip = u < 0.12 ? u / 0.12 : u < 1.2 ? Math.exp(-(u - 0.12) * 6) * Math.cos((u - 0.12) * 24) : 0, far = p.r === 0 || p.r === 3, s = p.r < 2 ? 1 : -1, tilt = s * (far ? 0.12 : 0.05);
    const at = { turn: [1, -tilt] }; // (it leans the way it throws)
    put(d, P, [{ m: 'ring', p: [1, 0, -0.6], s: [0.72, 0.36, 0.28], c: COL.tramp, mat: G, ...at }, { m: 'cyl', p: [1, 0, -0.6 - Math.max(-0.35, dip) * 0.16], s: [0.68, 0.32, 0.03], c: INK, mat: S, ...at }]);
    put(d, P, arrows(1, 0.86, -0.4, far ? 3 : 1, s, '#ffffff', 1.25));
  },
  bell(d, P, p, o) {
    const s = p.r ? -1 : 1, a = -s * 0.16 + shiver(o.t, p.t, 20, 2.6) * 0.5 * s, c = Math.cos(a), k = Math.sin(a), at = (x, y) => [0.5 + x * c + y * k, 0.36 + y * c - x * k];
    const b = (m, x, y, sz, col) => { const [X, Y] = at(x, y); return { m, p: [X, 0, -Y], s: sz, c: col, mat: G, turn: [1, a] }; };
    put(d, P, [b('ball', 0, 0.14, [0.3, 0.3, 0.28], '#ffc928'), b('cone', 0, 0.3, [0.4, 0.4, 0.24], '#ffc928'), b('ring', 0, 0.52, [0.33, 0.33, 0.2], '#e8a500'), b('orb', 0, 0.6, [0.09, 0.09, 0.09], '#b87800'), b('orb', 0, -0.13, [0.1, 0.1, 0.07], '#ffe69a')], 1, since(o.t, p.t) < 0.4 ? 0.25 : 0);
    put(d, P, arrows(0.5, 0.36, -0.42, 1, s, '#8a5a00', 1.2));
  },
  button(d, P, p, o) {
    const c = HUE[p.c] || HUE.r, on = p.done >= 0, u = on ? 1 : 0, s = p.r ? -1 : 1;
    put(d, P, [rodY(0.5, 0.88, 0, 0.46, 0.12, INK), rodY(0.5, 0.76, 0, 0.4, 0.05, '#ffffff')]);
    put(d, P, [ball(0.5, 0.74 + u * 0.12, 0, [0.35, 0.35, 0.3], c)], 1, on ? 0.45 : 0);
    put(d, P, arrows(0.5, 0.6 + u * 0.12, -0.36, 1, s, '#ffffff', 1.1));
  },
  rocket(d, P, p, o) { // a popper: a striped tube that shoots a marble (and confetti)
    const v = KINDS.rocket.out(p.r), L = Math.hypot(...v), dx = v[0] / L, dy = v[1] / L, a = Math.atan2(dx, -dy), u = since(o.t, p.shot), kick = u < 0.5 ? Math.exp(-u * 9) * 0.22 : 0, fat = since(o.t, p.t) < 0.9 && u > 0.9 ? 1 + 0.06 * Math.sin(o.t * 40) : 1;
    const x = 1 - dx * kick, y = 1.28 - dy * kick, seg = (h, r, l, c) => ({ m: 'cyl', p: [x + dx * h, 0, -(y + dy * h)], s: [r * fat, r * fat, l], c, mat: G, turn: [1, a] });
    put(d, P, [{ m: 'ball', p: [x - dx * 0.16, 0, -(y - dy * 0.16)], s: [0.42 * fat, 0.42 * fat, 0.42 * fat], c: COL.popper, mat: G }, seg(0.08, 0.41, 0.14, COL.popper), seg(0.3, 0.4, 0.1, '#ffffff'), seg(0.5, 0.41, 0.12, '#ff5fa2'), seg(0.68, 0.4, 0.08, '#ffffff'), seg(0.84, 0.44, 0.1, '#ffd23f'), star(x - dx * 0.12, y - dy * 0.12, -0.42, 0.2)]);
    // the funnel it falls into
    put(d, P, [box(0.42, 0.4, 0.05, 0.05, 0.2, 0.3, '#aab4ff', G, -0.75), box(1.58, 0.4, 0.05, 0.05, 0.2, 0.3, '#aab4ff', G, 0.75), box(1, 0.44, 0.36, 0.5, 0.18, 0.03, '#c9d0ff')]);
  },
  seesaw(d, P, p, o) {
    const u = tipped(p, o.t), [l, r] = plank(u), a = Math.atan2(r - l, 4) * (p.r ? -1 : 1), y = (l + r) / 2, s = p.r ? -1 : 1, Q = d.sub(P, 2, y + 0.09, 0, a);
    put(d, Q, PLANK);
    // the spoon where a marble waits
    put(d, Q, [{ m: 'ring', p: [-1.64 * s, 0, 0.12], s: [0.3, 0.3, 0.22], c: '#ffd23f', mat: G }, box(1.62 * s, -0.13, 0, 0.3, 0.05, 0.3, '#ffd23f'), ...arrows(1.62 * s, 0.01, -0.33, 1, 1, '#ffffff', 1.1, HP)]);
  },
  fan(d, P, p, o) {
    const s = p.r ? -1 : 1, a = o.T * 13, yaw = -s * 0.9, c = Math.cos(yaw), k = Math.sin(yaw), Q = d.sub(P, 0.5, 0.42, 0, 0, 1, yaw);
    put(d, Q, [{ m: 'ring', p: [0, 0, 0], s: [0.38, 0.38, 0.34], c: COL.fan, mat: G, turn: [0, HP] }, ...many(4, (i) => [{ m: 'orb', p: [Math.sin(a + i * HP) * 0.19, 0, Math.cos(a + i * HP) * 0.19], s: [0.14, 0.03, 0.14], c: '#ffffff', mat: G }]), orb(0, 0, -0.05, 0.1, '#ffd23f', G)]);
  },
  lift(d, P, p, o) { // little shelves go up, round and round
    const s = p.r ? -1 : 1, u = (o.T * (since(o.t, p.t) < 1.4 ? 1.7 : 0.5)) % 0.9;
    for (let i = 0; i < 5; i++) { const y = 3.8 - i * 0.9 - (p.lift ??= 0, u); if (y > 0.2) put(d, P, [box(0.5, y, 0.12, 0.34, 0.045, 0.2, '#ffffff')]); }
    put(d, P, [...arrows(0.5, 0.32, -0.12, 3, s, '#ff5b3a', 1.35), ...arrows(0.5, 2.0, 0.33, 3, 1, '#ffb43f', 1.9, -HP), ...arrows(0.5, 3.0, 0.33, 3, 1, '#ffb43f', 1.9, -HP)]);
  },
  magnet(d, P, p, o) {
    const u = since(o.t, p.t);
    if (u < 0.75) for (let i = 0; i < 3; i++) { const k = ((o.T * 1.6 + i / 3) % 1); d.add(P, { m: 'loop', p: [0.5, 0.05, -1.0], s: [1.25 * (1 - k) + 0.2, 1.25 * (1 - k) + 0.2, 1], c: '#ff9db0', mat: GL, turn: [0, HP] }, 1, null, 0.5); }
  },
  door(d, P, p, o) { hole(d, P, p, o, '#8a4bff', '#d8b8ff'); },
  exit(d, P, p, o) { hole(d, P, p, o, '#12a9c4', '#a8f0ff'); },
  flip(d, P, p, o) {
    // the flap closes the side where the next marble will not go
    const next = (p.r + (p.on || 0)) % 2 ? 1 : -1, u = smooth(since(o.t, p.t) / 0.16), was = p.on ? -next : next, a = lerp(was, next, u) * 0.62;
    const Q = d.sub(P, 1, 1.32, 0, a);
    put(d, Q, [box(0, -0.4, 0, 0.055, 0.46, 0.3, '#ff5b3a'), orb(0, -0.86, 0, 0.09, '#ff5b3a', G)]);
    put(d, P, [rodD(1, 1.32, 0, 0.17, 0.4, '#7a4bff'), rodD(1, 1.32, -0.05, 0.07, 0.4, '#ffffff'), ...arrows(1 + next * 0.56, 1.0, -0.38, 1, next, '#ff5b3a', 1.6, next * 0.9)]);
  },
  twin(d, P, p, o) {
    const u = since(o.t, p.t), k = 1 + (u < 0.4 ? Math.sin(u * 8) * 0.12 : 0);
    put(d, P, [box(1, 1.02, 0, 0.42 * k, 0.3 * k, 0.34, COL.twin), pic(1, 1.02, -0.36, 0.3 * k, '×2')]);
  },
  pot(d, P, p, o) {
    const c = HUE[p.c] || HUE.b, u = shiver(o.t, p.t, 22, 4) * 0.05;
    put(d, P, [{ m: 'cyl', p: [0.5, 0, -0.56], s: [0.4 + u, 0.36, 0.36 - u], c: '#eef2fb', mat: MT }, { m: 'ring', p: [0.5, 0, -0.2], s: [0.36 + u, 0.33, 0.24], c: '#c9d2e6', mat: MT }, { m: 'cyl', p: [0.5, 0, -0.24], s: [0.34, 0.31, 0.05], c, mat: G }, box(0.5, 0.6, 0, 0.42 + u, 0.14, 0.375, c), rodY(0.5, 0.95, 0, 0.22, 0.07, shade(c, 0.8))]);
    put(d, P, [[-0.3, 0.17], [-0.12, 0.28], [0.08, 0.14], [0.27, 0.23]].flatMap(([x, l]) => [box(0.5 + x, 0.24 + l / 2, -0.33 + x * x, 0.055, l / 2, 0.05, c), orb(0.5 + x, 0.24 + l, -0.33 + x * x, 0.062, c, G)]));
  },
  trap(d, P, p, o) {
    const c = HUE[p.c] || HUE.r, open = p.open != null ? smooth(since(o.t, p.open) / 0.18) : 0;
    put(d, P, [rodD(0.05, 0.62, 0, 0.12, 0.4, INK), rodD(1.95, 0.62, 0, 0.12, 0.4, INK)]);
    for (const s of [-1, 1]) { const Q = d.sub(P, 1 + s * 0.95, 0.6, 0, -s * open * 1.35); put(d, Q, [box(-s * 0.46, 0.0, 0, 0.46, 0.09, 0.36, c), box(-s * 0.46, 0.0, -0.36, 0.4, 0.045, 0.02, '#ffffff')]); }
    if (open < 0.5) put(d, P, [box(1, 0.6, -0.4, 0.13, 0.11, 0.05, '#ffd23f'), { m: 'hoop', p: [1, -0.4, -0.47], s: [0.085, 0.085, 0.1], c: '#e8eefc', mat: MT, turn: [0, HP] }]);
  },
  domino(d, P, p, o) {
    const n = 8, done = p.go >= 0, dir = p.dir || 1;
    for (let i = 0; i < n; i++) {
      const x = 0.25 + i * 0.5, from = p.from ?? 0, far = done ? (x - from) * dir : -1, u = done && far > -0.25 ? clamp((o.t - p.go - far / 2.6) / 0.16, 0, 1) : 0, a = u * u * dir * 1.12;
      const Q = d.sub(P, x + dir * 0.06, 0.88, 0.16, a); // (they fall over round their foot)
      put(d, Q, [box(-dir * 0.06, -0.34, 0, 0.065, 0.34, 0.17, RAIN[i % 7]), orb(-dir * 0.06, -0.5, -0.17, 0.045, '#ffffff', G), orb(-dir * 0.06, -0.2, -0.17, 0.045, '#ffffff', G)]);
    }
    if (p.c) for (const x of [0.02, 3.98]) put(d, P, [rodY(x, 0.6, 0.2, 0.035, 0.3, STEEL, MT), ball(x, 0.28, 0.2, 0.12, HUE[p.c])], 1, p.done >= 0 ? 0.5 : 0);
  },
  cup(d, P, p, o) {
    const c = HUE[p.c] || '#ffb31f', e = shade(c, 0.82), got = since(o.t, p.t), k = got < 0.5 ? 1 + 0.07 * Math.sin(got * 22) * Math.exp(-got * 6) : 1, full = p.want && p.n >= p.want;
    put(d, P, [{ m: 'barrel', p: [1, 0, -0.52], s: [0.95 * k, 0.5, 0.52 / k], c, mat: G, turn: [0, HP] }, { m: 'ring', p: [1, 0, -0.1], s: [0.84 * k, 0.52, 0.22], c: e, mat: G }, rodY(1, 0.96, 0, 0.8, 0.045, e)], 1, full ? 0.18 : 0);
    // how many it wants, or (Fix it) how many are in
    const n = p.count ?? (o.want > 1 ? o.want : 0);
    put(d, P, [n ? pic(1, 0.58, -0.56, 0.3, `n${n}`) : star(1, 0.58, -0.52, 0.25, '#fff6d8')]);
  },
  way(d, P, p) { put(d, P, (p.it.parts ||= trackOf(p.it.pts, p.it.col || '#ffb31f'))); },
};
function hole(d, P, p, o, c, lite) {
  const s = o.T * 2.6, on = since(o.t, p.t), k = 1 + (on < 0.5 ? Math.sin(on * 12) * 0.12 * (1 - on * 2) : 0), pair = p.it?.d || 0, C = pair ? RAIN[(pair * 2 + 1) % 7] : c;
  put(d, P, [rodD(0.5, 0.5, 0.38, 0.4 * k, 0.1, shade(C, 0.45)), { m: 'ring', p: [0.5, 0.18, -0.5], s: [0.37 * k, 0.37 * k, 0.44], c: C, mat: G, turn: [0, HP] }], 1, on < 0.5 ? 0.3 : 0);
  for (let i = 0; i < 9; i++) { const r = 0.05 + (i / 9) * 0.27, a = (p.k === 'exit' ? -s : s) - i * 0.62; for (const e of [0, Math.PI]) d.add(P, orb(0.5 + Math.sin(a + e) * r, 0.5 + Math.cos(a + e) * r, 0.26, 0.035 + i * 0.006, lite, GL), 1, null, 0.4); }
}
/** Where the marble is in a loop, seen from the side: it goes in at the front and comes out at the back. (0 to 1: once round) */
export const loopDepth = (u) => (u - 0.5) * 0.62;

/** Draws one piece of a machine. */
export function drawPiece(d, P, p, o) {
  put(d, P, still(p), 1, o.glow || 0);
  MOVES[p.k]?.(d, P, p, o);
}

/* ---------- bricks, a different kind in every place ---------- */
const BL = ['#ff6b6b', '#ffb43f', '#4fc3ff', '#6fd66a', '#a884ff', '#ff8fc4'];
const h3 = (x, y, k = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
const cube = (c, mat = G) => [box(0.5, 0.5, 0.06, 0.485, 0.485, 0.42, c, mat)];
export const BRICKS = {
  toy: (x, y) => { const c = BL[Math.floor(h3(x, y) * 6)], w = Math.floor(h3(x, y, 2) * 4); return [...cube(c), box(0.5, 0.5, -0.37, 0.35, 0.35, 0.015, shade(c, 1.16)), ...[[star(0.5, 0.5, -0.38, 0.2, '#ffffff')], [ball(0.5, 0.5, -0.37, [0.19, 0.05, 0.19], '#ffffff')], [box(0.5, 0.5, -0.38, 0.15, 0.15, 0.03, '#ffffff', G, 0.785)], many(3, (i) => [ball(0.5 + Math.sin((i * TAU) / 3) * 0.13, 0.52 - Math.cos((i * TAU) / 3) * 0.13, -0.37, [0.075, 0.04, 0.075], '#ffffff')])][w]]; },
  garden: (x, y, top) => [box(0.5, 0.52, 0.06, 0.49, 0.48, 0.4, '#4aa84e', S), ...many(5, (i) => [orb(0.14 + h3(x, y, i) * 0.72, 0.16 + h3(x, y, i + 9) * 0.68, -0.3, [0.2, 0.12, 0.2], ['#5cbf5c', '#6fd06a', '#49a34f'][i % 3])]), ...(h3(x, y, 20) < 0.45 ? [orb(0.3 + h3(x, y, 21) * 0.4, 0.3 + h3(x, y, 22) * 0.4, -0.44, 0.09, ['#ff8fc4', '#ffffff', '#ffd23f'][Math.floor(h3(x, y, 23) * 3)], G)] : []), ...(top ? [orb(0.25, 0.06, -0.05, [0.26, 0.3, 0.1], '#6fd06a'), orb(0.74, 0.06, 0.05, [0.26, 0.3, 0.1], '#5cbf5c')] : [])],
  beach: (x, y, top) => [box(0.5, 0.5, 0.06, 0.49, 0.49, 0.42, '#edc987', S), box(0.5, 0.94, 0.05, 0.495, 0.04, 0.43, '#d9ae66', S), ...many(4, (i) => [orb(h3(x, y, i) * 0.8 + 0.1, h3(x, y, i + 5) * 0.7 + 0.12, -0.35, 0.028, ['#c99a55', '#fff3d6'][i % 2])]), ...(h3(x, y, 11) < 0.3 ? [box(0.5, 0.5, -0.36, 0.13, 0.2, 0.02, '#8a6238', S)] : []), ...(top ? [box(0.2, 0.07, -0.26, 0.11, 0.06, 0.08, '#f6dba2', S), box(0.8, 0.07, -0.26, 0.11, 0.06, 0.08, '#f6dba2', S)] : [])],
  sweets: (x, y, top) => { const c = ['#c98a5a', '#e8b27a', '#c98a5a'][y % 3]; return [box(0.5, 0.5, 0.06, 0.49, 0.49, 0.42, c, S), box(0.5, 0.55, 0.05, 0.495, 0.07, 0.43, '#fff4e4', S), ...(top ? [box(0.5, 0.08, 0.05, 0.5, 0.09, 0.44, '#ff8fc4', G), ...many(3, (i) => [orb(0.18 + i * 0.32, 0.2 + h3(x, y, i) * 0.08, -0.36, [0.13, 0.08, 0.13], '#ff8fc4', G)]), ...many(3, (i) => [box(0.15 + h3(x, y, i + 3) * 0.7, 0.04 + h3(x, y, i) * 0.2, -0.42, 0.05, 0.017, 0.02, RAIN[Math.floor(h3(x, y, i + 7) * 7)], G, h3(x, y, i) * 3)])] : [])]; },
  dino: (x, y, top) => [box(0.5, 0.5, 0.06, 0.488, 0.488, 0.4, ['#b98a5c', '#a97a4e', '#c49a6a'][Math.floor(h3(x, y) * 3)], S), ...many(2, (i) => [orb(0.25 + h3(x, y, i) * 0.5, 0.25 + h3(x, y, i + 4) * 0.5, -0.32, [0.2, 0.06, 0.14], '#cda678')]), ...(h3(x, y, 9) < 0.28 ? [orb(0.5, 0.5, -0.36, [0.16, 0.05, 0.16], '#fff3d6'), orb(0.5, 0.5, -0.4, [0.09, 0.05, 0.09], '#b98a5c')] : []), ...(top ? [box(0.5, 0.05, 0.05, 0.49, 0.06, 0.42, '#7cc45a', S), ...many(3, (i) => [orb(0.18 + i * 0.32, 0.14, -0.34, [0.1, 0.05, 0.1], '#7cc45a')])] : [])],
  snow: (x, y, top) => [box(0.5, 0.5, 0.06, 0.485, 0.485, 0.42, ['#9fd4f7', '#b2def9', '#8fc9f2'][Math.floor(h3(x, y) * 3)], G), box(0.3, 0.32, -0.37, 0.16, 0.035, 0.01, '#ffffff', GL, -0.8), ...(top ? [box(0.5, 0.07, 0.05, 0.5, 0.09, 0.45, '#ffffff', S), ...many(3, (i) => [orb(0.17 + i * 0.33, 0.19, -0.36, [0.15, 0.09, 0.08 + h3(x, y, i) * 0.09], '#ffffff')])] : [])],
  space: (x, y) => [box(0.5, 0.5, 0.06, 0.488, 0.488, 0.4, ['#8f86bd', '#7f76ae', '#9b93c8'][Math.floor(h3(x, y) * 3)], S), ...many(3, (i) => [orb(0.2 + h3(x, y, i) * 0.6, 0.2 + h3(x, y, i + 6) * 0.6, -0.33, [0.09 + h3(x, y, i + 3) * 0.07, 0.03, 0.09 + h3(x, y, i + 3) * 0.07], '#6a61a0')]), ...(h3(x, y, 13) < 0.3 ? [{ m: 'gem', p: [0.5, -0.36, -0.5], s: [0.13, 0.08, 0.18], c: '#5ff0ff', mat: GL }] : [])],
  factory: (x, y) => [box(0.5, 0.5, 0.06, 0.488, 0.488, 0.42, '#6d7aa6', MT), box(0.5, 0.5, -0.37, 0.36, 0.36, 0.015, '#8794bf', MT), ...[0.12, 0.88].flatMap((a) => [0.12, 0.88].map((b) => orb(a, b, -0.37, 0.045, '#c9d2ec', G))), ...(h3(x, y, 3) < 0.3 ? [box(0.5, 0.5, -0.39, 0.3, 0.09, 0.01, '#ffd23f', MAT.hazard)] : [])],
};

/* ---------- marbles ---------- */
/** One marble. m: { x, y, c, turn }, look: { skin: has it a painted ball, n: a number on it }. */
export function drawMarble(d, x, y, dd, c, turn, { k = 1, n = null, wet = 0, flat = 0 } = {}) {
  const q = R * k, w = d.world(x, y, dd), a = turn, s = Math.sin(a), e = Math.cos(a), g = 1 + flat;
  // (the turn is round the axis that points at you; it stands a little turned so that you see its pattern)
  d.put('ball', w[0], w[1], w[2], q * e * g, 0, -q * s, 0, q, 0, (q * s) / g, 0, (q * e) / g, c === 'p' ? '#ffffff' : HUE[c] || HUE.r, 16, wet);
  if (n != null) { const P = d.at(x, y, dd); d.add(P, { m: 'pic', p: [0, -q * 1.02, 0], s: [q * 0.74, 1, q * 0.74], c: '#ffffff', pic: `m${n}`, mat: MAT.pic }, 1, null, 0.5); }
  else d.put('orb', w[0] - q * 0.36, w[1] - q * 0.8, w[2] + q * 0.42, q * 0.17, 0, 0, 0, q * 0.1, 0, 0, 0, q * 0.12, '#ffffff', GL, 0.9);
}
