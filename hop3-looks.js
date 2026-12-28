/*
 * hop3-looks.js — what things look like in Fruit Hop, made of simple shapes: the fruit with their faces, spiky things,
 * trampolines, platforms, what you ride on, the glass at the counter. Runners are in hop3-runners.js.
 *
 * Everything looks to -y (towards you): x to the right, y away from you, z up. It stands on z = 0, sizes are in metres.
 *   FRUIT[id], SPIKES[place], SEASPIKE, COIN, HEART, GOLD, TRAMP        lists of parts (see roll3-things.js)
 *   topParts(place, long, moves)                                        a platform: its top is at z = 0
 *   RIDE[kind](d, P, o)                                                 adds a dinosaur, a cart, ... to the picture
 *   glassParts(layers, o)                                               a tall glass, filled in layers
 */
import { MAT, setPose, nod, lean, shade } from './roll3-things.js';
import { box, orb, rod, spike } from './hop3-land.js';

const { gloss: G, soft: S, wood: W, swirl: SW, metal: MT, glow: GL, cloud: CL } = MAT;
export const INK = '#23253f';
export const TAU = Math.PI * 2;
export const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
export const both = (f) => [-1, 1].flatMap(f);
const V = (r) => (Array.isArray(r) ? r : [r, r, r]);
/** Rounder than orb: for what you see from close by. */
export const ball = (x, y, z, r, c, mat = G, more) => ({ m: 'ball', p: [x, y, z], s: V(r), c, mat, ...more });
/** Rougher: for small things. */
export const wee = (x, y, z, r, c, mat = G, more) => ({ m: 'blob', p: [x, y, z], s: V(r), c, mat, ...more });
/** A cone that points to you, and a bit up (a). */
export const nose = (a = 0) => [0, Math.PI / 2 + a];

/* ---------- faces ---------- */
export const eyes = (y, z, g = 0.13, r = 0.068, x = 0) => both((s) => [orb(x + s * g, y, z, [r, r * 0.6, r * 1.28], INK, G), wee(x + s * g + r * 0.32, y - r * 0.5, z + r * 0.52, r * 0.38, '#ffffff', GL)]);
export const smile = (y, z, w = 0.052, x = 0) => [wee(x, y - 0.006, z - w * 0.34, [w * 0.62, w * 0.42, w * 0.34], '#8a2440'), ...both((s) => [wee(x + s * w * 0.78, y + 0.004, z - w * 0.06, [w * 0.44, w * 0.38, w * 0.3], '#8a2440', G, { turn: [1, -s * 0.6] })])];
export const blush = (y, z, g = 0.23, r = 0.05) => both((s) => [wee(s * g, y, z, [r, r * 0.5, r * 0.66], '#ff9db4', S)]);
const face = (y, z, g, r) => [...eyes(y, z, g, r), ...smile(y - 0.015, z - 0.13)];
const cross = (y, z, g = 0.12, r = 0.075) => both((s) => [orb(s * g, y, z, [r, r * 0.6, r], '#ffffff', G), orb(s * g * 0.86, y - r * 0.5, z - r * 0.1, [r * 0.5, r * 0.35, r * 0.6], INK, G), box(s * g, y - r * 0.42, z + r * 0.75, r * 1.15, r * 0.35, r * 0.28, INK, G, [1, -s * 0.42])]);

/* ---------- the fruit ---------- */
const stem = (x, z, l = 0.1, c = '#7d5230') => rod(x, 0, z, 0.034, l, c, S, [1, 0.18]);
const leaf = (x, z, k = 1, c = '#4fc25a') => orb(x, 0, z, [0.17 * k, 0.09 * k, 0.055 * k], c, G, { turn: [1, -0.35] });
const appleOf = (c, c2, l = '#4fc25a') => [ball(0, 0, 0.43, [0.46, 0.44, 0.43], c), orb(0, 0, 0.78, [0.2, 0.2, 0.06], c2, S), stem(0.03, 0.9, 0.11), leaf(0.19, 0.94, 1, l), ...face(-0.395, 0.5)];
export const FRUIT = {
  apple: appleOf('#ff3b38', '#c92a2a'),
  orange: [ball(0, 0, 0.44, 0.44, '#ff951a'), rod(0, 0, 0.885, 0.05, 0.02, '#6b8f2a', S), leaf(0.16, 0.92), ...face(-0.4, 0.5)],
  melon: [ball(0, 0, 0.63, [0.74, 0.64, 0.63], '#58c25a'), ...many(5, (i) => [ball(0, 0, 0.63, [0.742, 0.15, 0.662], '#2f8f42', G, { turn: [0, (i * Math.PI) / 5 + 0.3] })]), ...eyes(-0.635, 0.78, 0.2, 0.1), ...smile(-0.67, 0.6, 0.1), ...blush(-0.6, 0.64, 0.36, 0.07)],
  pineapple: [
    ball(0, 0, 0.44, [0.4, 0.4, 0.44], '#ffb52e'), ...many(4, (r) => many(8, (i) => { const z = 0.14 + r * 0.2, q = 0.4 * Math.sqrt(Math.max(0, 1 - ((z - 0.44) / 0.44) ** 2)), a = ((i + (r % 2) / 2) / 8) * TAU; return [{ m: 'spike', p: [Math.sin(a) * q, Math.cos(a) * q, z], s: [0.075, 0.075, 0.07], c: '#d97a1c', mat: G, turn: [1, 0] }]; })),
    ...many(6, (i) => { const a = (i / 6) * TAU; return [orb(Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0.98, [0.08, 0.08, 0.24], i % 2 ? '#3fae58' : '#57c76a', G, { turn: [1, Math.sin(a) * 0.5] })]; }), orb(0, 0, 1.06, [0.08, 0.08, 0.28], '#3fae58', G), ...cross(-0.39, 0.52),
  ],
  coconut: [ball(0, 0, 0.44, 0.44, '#8f5d36', S), ...many(7, (i) => [wee(Math.sin(i * 2.4) * 0.3, Math.cos(i * 2.4) * 0.3, 0.75 - (i % 3) * 0.04, [0.09, 0.09, 0.05], '#a97548', S)]), ...eyes(-0.4, 0.5, 0.12, 0.075), wee(0, -0.425, 0.36, [0.06, 0.03, 0.06], '#5a3820')],
  banana: [...many(10, (i) => { const a = -1.2 + i * 0.262, k = Math.abs(i - 4.6); return [ball(Math.sin(a) * 0.5, 0, 0.62 - Math.cos(a) * 0.47, [0.13, 0.155 - k * 0.012, 0.15 - k * 0.011], i === 0 || i === 9 ? '#7d5f26' : i === 1 || i === 8 ? '#e8d23c' : '#ffe044')]; }), ...eyes(-0.15, 0.25, 0.1, 0.05), ...smile(-0.16, 0.14, 0.042)],
  strawberry: [ball(0, 0, 0.5, [0.38, 0.37, 0.27], '#ff3355'), { m: 'cone', p: [0, 0, 0.24], s: [0.365, 0.355, 0.25], c: '#ff3355', mat: G, turn: [0, Math.PI] }, ...many(10, (i) => { const a = i * 2.4, z = 0.24 + (i % 3) * 0.17, q = [0.24, 0.33, 0.365][i % 3]; return [wee(Math.sin(a) * q, Math.cos(a) * q, z, [0.022, 0.022, 0.034], '#ffe9a0')]; }), ...many(6, (i) => { const a = (i / 6) * TAU; return [orb(Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0.76, [0.13, 0.13, 0.04], i % 2 ? '#43ad5c' : '#57c76a')]; }), stem(0, 0.84, 0.07, '#43ad5c'), ...face(-0.345, 0.55, 0.12, 0.06)],
  lemon: [ball(0, 0, 0.42, [0.44, 0.38, 0.38], '#ffe83a'), ...both((s) => [orb(s * 0.44, 0, 0.42, [0.1, 0.1, 0.1], '#f5d62a', G)]), leaf(0.1, 0.84), ...face(-0.35, 0.48)],
  peach: [ball(-0.06, 0, 0.43, [0.4, 0.42, 0.43], '#ffab7a'), ball(0.07, 0, 0.43, [0.39, 0.42, 0.42], '#ff9d7e'), stem(0, 0.88, 0.07), leaf(0.17, 0.92, 1.1), ...eyes(-0.4, 0.5), ...smile(-0.42, 0.37), ...blush(-0.37, 0.41)],
  cherries: [...both((s) => [ball(s * 0.25, 0, 0.29, 0.285, '#e01f4c'), rod(s * 0.13, 0, 0.72, 0.022, 0.24, '#5d9a3a', S, [1, -s * 0.52]), ...eyes(-0.255, 0.34, 0.075, 0.046, s * 0.25), ...smile(-0.27, 0.24, 0.035, s * 0.25)]), leaf(0.16, 0.95, 1.1)],
  kiwi: [ball(0, 0.02, 0.43, [0.46, 0.38, 0.43], '#9b7440', S), orb(0, -0.2, 0.43, [0.405, 0.2, 0.38], '#a6dc4e', G), orb(0, -0.345, 0.38, [0.13, 0.07, 0.14], '#f4f8d0', G), ...many(9, (i) => { const a = (i / 9) * TAU + 0.35; return [wee(Math.sin(a) * 0.22, -0.375, 0.39 + Math.cos(a) * 0.2, [0.018, 0.02, 0.034], '#2c2a24')]; }), ...eyes(-0.375, 0.55, 0.12, 0.06)],
  mango: [ball(0, 0, 0.43, [0.45, 0.37, 0.41], '#ffb020', G, { turn: [1, -0.35] }), ball(0.09, 0.02, 0.5, [0.37, 0.33, 0.35], '#ff7a3c', G, { turn: [1, -0.35] }), stem(0.12, 0.9, 0.06), leaf(0.28, 0.9, 1.1), ...eyes(-0.345, 0.5), ...smile(-0.365, 0.36)],
  blueberries: [...[[-0.23, 0, 0.26, 0.26], [0.23, 0.02, 0.26, 0.26], [0, 0.02, 0.5, 0.24]].map(([x, y, z, r]) => ball(x, y, z, r, '#5a63e6')), ...[[-0.23, 0.47], [0.23, 0.47], [0, 0.73]].flatMap(([x, z]) => many(5, (i) => [wee(x + Math.sin(i * 1.257) * 0.07, Math.cos(i * 1.257) * 0.07, z, [0.035, 0.035, 0.04], '#3a3fae')])), ...both((s) => [...eyes(-0.24, 0.3, 0.07, 0.042, s * 0.23), ...smile(-0.25, 0.2, 0.032, s * 0.23)])],
  avocado: [ball(0, 0.04, 0.37, [0.43, 0.32, 0.37], '#3f7d3a', S), ball(0, 0.04, 0.64, [0.27, 0.25, 0.25], '#3f7d3a', S), orb(0, -0.14, 0.37, [0.36, 0.2, 0.31], '#dcea8e', G), orb(0, -0.13, 0.63, [0.2, 0.16, 0.19], '#dcea8e', G), ball(0, -0.27, 0.29, [0.17, 0.14, 0.17], '#9a6238'), ...eyes(-0.27, 0.62, 0.085, 0.05), ...smile(-0.32, 0.52, 0.036)],
  pear: [ball(0, 0, 0.39, [0.43, 0.42, 0.39], '#cde055'), ball(0, 0, 0.7, [0.26, 0.26, 0.27], '#d6e763'), stem(0.02, 1.0, 0.09), leaf(0.17, 1.0), ...eyes(-0.24, 0.72, 0.1, 0.058), ...smile(-0.3, 0.6)],
  tomato: [ball(0, 0, 0.4, [0.47, 0.46, 0.4], '#ff4b2f'), ...many(6, (i) => { const a = (i / 6) * TAU; return [orb(Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0.79, [0.12, 0.12, 0.03], '#43ad5c')]; }), stem(0, 0.86, 0.06, '#43ad5c'), ...face(-0.42, 0.46)],
};
/** The colours inside, for the pieces that fly when it is squashed. */
export const FLESH = { melon: ['#ff5468', '#ff7a88', '#58c25a', '#ffffff'], apple: ['#fff3d0', '#ff4a40', '#ffe3a8'], orange: ['#ffb24a', '#ff951a', '#ffd9a0'], coconut: ['#ffffff', '#8f5d36', '#fff6e6'], banana: ['#fff3b8', '#ffe044', '#f5d62a'], kiwi: ['#a6dc4e', '#f4f8d0', '#9b7440'], avocado: ['#dcea8e', '#3f7d3a', '#a8d65c'], lemon: ['#fff6a8', '#ffe83a', '#ffffff'] };
export const GOLD = [...appleOf('#ffcf2e', '#e0a100', '#fff0a0')];
export const COIN = [{ m: 'coin', p: [0, 0, 0], s: [0.21, 0.21, 0.24], c: '#ffc928', mat: G, turn: [0, Math.PI / 2] }];
export const HEART = [...both((s) => [ball(s * 0.13, 0, 0.12, [0.17, 0.12, 0.17], '#ff4d7d')]), { m: 'cone', p: [0, 0, -0.1], s: [0.275, 0.115, 0.2], c: '#ff4d7d', mat: G, turn: [1, Math.PI] }, wee(-0.17, -0.1, 0.17, [0.04, 0.03, 0.055], '#ffffff', GL)];

/* ---------- things that prick ---------- */
/** Spikes all round a ball: n of them, r: how far out they start, l: how long. */
const prickles = (n, z, r, l, w, c, from = -0.2, mat = G) => many(n, (i) => { const u = from + ((i + 0.5) / n) * (1 - from), a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - u * u)), D = [Math.sin(a) * q, Math.cos(a) * q, u], k = r + l; return [{ m: 'spike', p: [D[0] * k, D[1] * k, z + D[2] * k], s: [w, w, l], c, mat, dir: aim(D) }]; });
/** Right, forward and up of something that points along D. */
export function aim(D) {
  const a = Math.abs(D[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1], r = [D[1] * a[2] - D[2] * a[1], D[2] * a[0] - D[0] * a[2], D[0] * a[1] - D[1] * a[0]], m = Math.hypot(...r) || 1, R = r.map((v) => v / m);
  return [...R, D[1] * R[2] - D[2] * R[1], D[2] * R[0] - D[0] * R[2], D[0] * R[1] - D[1] * R[0], ...D];
}
const cactus = [rod(0, 0, 0.55, 0.23, 0.42, '#4fae52', G), orb(0, 0, 0.97, 0.23, '#4fae52', G), ...both((s) => [rod(s * 0.3, 0, 0.55 + s * 0.08, 0.09, 0.14, '#5cbf5c', G, [1, Math.PI / 2]), rod(s * 0.42, 0, 0.68 + s * 0.08, 0.1, 0.14, '#5cbf5c', G), orb(s * 0.42, 0, 0.83 + s * 0.08, 0.1, '#5cbf5c', G)]), ...many(16, (i) => { const a = i * 2.4, z = 0.25 + (i % 5) * 0.18; return [spike(Math.sin(a) * 0.25, Math.cos(a) * 0.25, z, 0.022, 0.07, '#fffbe0', G, [1, Math.sin(a) * 1.4])]; }), wee(0.04, -0.03, 1.2, 0.1, '#ff6fae'), ...cross(-0.215, 0.72, 0.09, 0.06)];
export const SPIKES = {
  orchard: [ball(0, 0.03, 0.42, [0.4, 0.38, 0.38], '#7a5638', S), ...prickles(30, 0.44, 0.3, 0.17, 0.06, '#5a3d28', -0.12), orb(0, -0.3, 0.36, [0.24, 0.2, 0.2], '#f0cfa6', S), wee(0, -0.5, 0.36, 0.055, INK), ...cross(-0.44, 0.47, 0.1, 0.058), ...both((s) => [orb(s * 0.17, -0.12, 0.05, [0.09, 0.13, 0.06], '#f0cfa6', S)])],
  beach: cactus, dino: cactus,
  jungle: [ball(0, 0, 0.46, 0.34, '#3a7d4f', S), ...prickles(28, 0.46, 0.28, 0.2, 0.06, '#b04ad6', -0.35), ...cross(-0.34, 0.5, 0.12, 0.075)],
  snow: many(6, (i) => { const [x, y, h, r, t] = [[0, 0, 1.2, 0.2, 0], [-0.24, -0.05, 0.86, 0.15, -0.22], [0.25, 0, 0.92, 0.16, 0.22], [0.1, -0.2, 0.62, 0.13, 0.1], [-0.12, 0.18, 0.7, 0.14, -0.1], [-0.36, 0.05, 0.42, 0.1, -0.4]][i]; return [{ m: 'spike', p: [x + (Math.sin(t) * h) / 2, y, (Math.cos(t) * h) / 2], s: [r, r, h / 2], c: i % 2 ? '#a8e4ff' : '#d4f4ff', mat: G, turn: [1, t] }]; }).concat(cross(-0.2, 0.42, 0.09, 0.06)),
  market: [{ m: 'rod', p: [0, 0, 0.16], s: [0.26, 0.26, 0.16], c: '#ff7a5a', mat: G }, rod(0, 0, 0.32, 0.3, 0.04, '#ff9a7a', G), ...cactus.map((q) => ({ ...q, p: [q.p[0] * 0.8, q.p[1] * 0.8, 0.22 + q.p[2] * 0.78], s: q.s.map((v) => v * 0.8) }))],
  clouds: [...[[0, 0, 0.72, 0.36], [-0.3, 0, 0.6, 0.26], [0.32, 0, 0.62, 0.27], [0.08, 0.1, 0.9, 0.25]].map(([x, y, z, r]) => ball(x, y, z, r, '#7a7f9e', S)), ...cross(-0.33, 0.72, 0.13, 0.08), ...[[-0.2, 0.26, 0.3], [0.05, 0.2, -0.25], [0.28, 0.28, 0.25]].map(([x, z, t]) => ({ m: 'spike', p: [x, 0, z], s: [0.085, 0.06, 0.24], c: '#ffd83a', mat: GL, turn: [1, Math.PI + t] }))],
  mine: many(5, (i) => { const [x, y, h, r, t] = [[0, 0, 1.2, 0.17, 0], [-0.22, -0.04, 0.84, 0.14, -0.28], [0.23, 0, 0.92, 0.14, 0.26], [0.06, -0.2, 0.6, 0.12, 0.06], [-0.05, 0.2, 0.7, 0.12, -0.1]][i]; return [{ m: 'spike', p: [x + (Math.sin(t) * h) / 2, y, (Math.cos(t) * h) / 2], s: [r, r, h / 2], c: i % 2 ? '#ff4f7d' : '#ff2f5f', mat: G, turn: [1, t], hot: 0.32 }]; }).concat(cross(-0.2, 0.4, 0.09, 0.06)),
};
/** In the water. */
export const SEASPIKE = [ball(0, 0, 0.5, 0.33, '#5b3f8f', S), ...prickles(34, 0.5, 0.27, 0.19, 0.045, '#7a57b8', -0.75), ...cross(-0.33, 0.56, 0.12, 0.08)];

/* ---------- trampolines and platforms ---------- */
/** down: how far it is pressed in (0 to 1). */
export const TRAMP = (down = 0, c = '#ff5fa2') => [
  ...[[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]].map(([x, y]) => rod(x, y, 0.14, 0.045, 0.14, '#5a6382', MT)), { m: 'ring', p: [0, 0, 0.29], s: [0.53, 0.45, 0.26], c, mat: G },
  { m: 'cyl', p: [0, 0, 0.3 - down * 0.2], s: [0.5, 0.42, 0.025], c: '#3b4a8a', mat: S }, { m: 'star', p: [0, 0, 0.335 - down * 0.2], s: [0.26, 0.05, 0.22], c: '#ffd23f', mat: G, turn: [0, Math.PI / 2] },
];
export const FLOATER = [{ m: 'ring', p: [0, 0, 0.12], s: [0.62, 0.55, 0.5], c: '#ff6b5a', mat: G }, ...many(4, (i) => { const a = i * 1.571 + 0.78; return [orb(Math.sin(a) * 0.62, Math.cos(a) * 0.55, 0.12, [0.2, 0.18, 0.17], '#ffffff', G)]; })];
export const PUFF = [orb(0, 0, -0.1, [0.62, 0.5, 0.24], '#ffffff', CL), orb(-0.42, 0, -0.14, [0.34, 0.32, 0.2], '#fff2fa', CL), orb(0.42, 0, -0.14, [0.34, 0.32, 0.2], '#f0f4ff', CL)];
const row = (long, step, f) => { const n = Math.max(1, Math.round(long / step)), w = long / n; return many(n, (i) => f(-long / 2 + (i + 0.5) * w, w / 2, i)); };
const posts = (long, c, r = 0.1, mat = W, more = () => []) => both((s) => both((e) => [rod(s * (long / 2 - 0.22), e * 0.62, -2.9, r, 2.8, c, mat), ...more(s * (long / 2 - 0.22), e * 0.62)]));
const TOPS = {
  orchard: (L) => [...row(L, 0.52, (x, w, i) => [box(x, 0, -0.09, w * 0.96, 0.86, 0.09, i % 2 ? '#d9a463' : '#c98f50', W)]), ...both((e) => [box(0, e * 0.7, -0.24, L / 2 - 0.05, 0.07, 0.08, '#a8713f', W)]), ...row(L, 0.9, (x, w, i) => [orb(x, -0.86, -0.14, [0.2, 0.1, 0.1], '#57c24a', S), wee(x + 0.12, -0.95, -0.1, 0.055, ['#ff6fae', '#ffd23f', '#ffffff'][i % 3])]), ...posts(L, '#a8713f')],
  beach: (L) => [...row(L, 0.46, (x, w, i) => [box(x, 0, -0.08, w * 0.94, 0.86, 0.08, i % 2 ? '#e8c79a' : '#dbb583', W)]), box(0, -0.8, -0.22, L / 2, 0.05, 0.07, '#ffffff', G), ...posts(L, '#c9a272', 0.12, W, (x, y) => [rod(x, y, -0.3, 0.14, 0.09, '#ffffff', G)])],
  jungle: (L) => [...[-0.6, -0.2, 0.2, 0.6].map((y, i) => rod(0, y, -0.16, 0.2, L / 2, i % 2 ? '#8fc25a' : '#7fb34d', G, [1, Math.PI / 2])), ...both((s) => [box(s * (L / 2 - 0.3), 0, -0.13, 0.07, 0.86, 0.19, '#e8d29a', S)]), ...row(L, 1.1, (x, w, i) => [orb(x, -0.78, -0.42, [0.13, 0.05, 0.3], i % 2 ? '#3fae58' : '#57c24a', G)]), ...posts(L, '#8fc25a', 0.1, G)],
  dino: (L) => [...row(L, 1.15, (x, w, i) => [box(x, 0, -0.15, w * 0.97, 0.88, 0.15, i % 2 ? '#e0bd8c' : '#d1a976', S)]), ...row(L, 1.15, (x) => [{ m: 'rock', p: [x, -0.3, -0.38], s: [0.36, 0.4, 0.22], c: '#b98f62', mat: S }]), ...posts(L, '#c79a6b', 0.2, S)],
  snow: (L) => [box(0, 0, -0.2, L / 2, 0.86, 0.16, '#a8e0ff', G), box(0, 0, -0.04, L / 2 + 0.04, 0.9, 0.045, '#ffffff', S), ...row(L, 0.42, (x, w, i) => [spike(x, -0.8, -0.46 - (i % 3) * 0.05, 0.075, 0.12 + (i % 3) * 0.05, '#d4f4ff', G, [1, Math.PI])]), ...posts(L, '#bfe8ff', 0.15, G)],
  market: (L) => [...row(L, 0.5, (x, w, i) => [box(x, 0, -0.07, w, 0.9, 0.07, i % 2 ? '#fff6ea' : '#ff5f7a', G), orb(x, -0.9, -0.2, [w, 0.05, 0.13], i % 2 ? '#fff6ea' : '#ff5f7a', G)]), ...row(L, 1.5, (x, w, i) => [rod(x, -0.8, -0.48, 0.012, 0.16, '#ffffff', G), orb(x, -0.8, -0.72, [0.12, 0.12, 0.15], ['#ffd23f', '#7be0ff', '#ff9be6'][i % 3], GL)]), ...posts(L, '#ffffff', 0.07, G)],
  clouds: (L) => [...row(L, 0.72, (x, w, i) => [orb(x, 0, -0.3, [w * 1.35, 0.95, 0.3], i % 2 ? '#fff2fa' : '#ffffff', CL), orb(x, -0.6, -0.42, [w * 1.1, 0.4, 0.22], '#e8ecff', CL)])],
  mine: (L) => [...row(L, 0.56, (x, w, i) => [box(x, 0, -0.09, w * 0.95, 0.86, 0.09, i % 2 ? '#a8784a' : '#96683c', W)]), ...both((s) => both((e) => [rod(s * (L / 2 - 0.15), e * 0.72, 3, 0.03, 3, '#8a90a4', MT)])), box(0, -0.84, -0.12, L / 2, 0.03, 0.05, '#c7a14a', MT)],
};
/** Balloons carry the platforms that move. */
const LIFT = (L) => both((s) => [rod(s * (L / 2 - 0.15), 0.78, 0.75, 0.014, 0.75, '#ffffff', G), orb(s * (L / 2 - 0.15), 0.8, 1.85, [0.42, 0.42, 0.5], s < 0 ? '#ff6b8a' : '#5fc3ff', G), spike(s * (L / 2 - 0.15), 0.8, 1.4, 0.13, 0.09, s < 0 ? '#ff6b8a' : '#5fc3ff', G, [1, Math.PI])]);
const made = new Map();
export function topParts(place, long, moves = false) {
  const L = Math.round(long * 20) / 20, key = `${place}${L}${moves}`;
  if (!made.has(key)) { const l = (TOPS[place] || TOPS.orchard)(L); made.set(key, moves ? [...l.filter((q) => q.s[2] < 1.5), ...LIFT(L)] : l); }
  return made.get(key);
}

/* ---------- to ride on ---------- */
const Q = new Float64Array(12), FR = {};
/** The frame of a pose, to hang something on it. */
export const frameOf = (P) => Object.assign(FR, { x: P[0], y: P[1], z: P[2], rx: P[3], ry: P[4], rz: P[5], tx: P[6], ty: P[7], tz: P[8], nx: P[9], ny: P[10], nz: P[11] });
/** Parts that hang at a place on a pose, turned by turn(pose). */
export function bone(d, P, at, parts, k = 1, turn = null, glow = 0, dark = null) { setPose(Q, frameOf(P), at[0] * k, at[1] * k, at[2] * k); turn?.(Q); for (const q of parts) d.add(Q, q, k, dark, q.hot || glow); }

const DC = '#ff9a5a', DD = '#e8803f', DL = '#fff3cf';
const DINO = {
  body: [ball(0, 0.05, 1.12, [0.62, 1.02, 0.6], DC, S), orb(0, 0.0, 0.86, [0.5, 0.86, 0.42], DL, S), orb(0, 1.05, 1.12, [0.34, 0.5, 0.3], DC, S), orb(0, 1.5, 1.2, [0.2, 0.42, 0.17], DC, S), orb(0, 1.86, 1.32, [0.1, 0.24, 0.09], DC, S), ...many(5, (i) => [wee(((i % 2) - 0.5) * 0.62, 0.6 - i * 0.24, 1.6 - Math.abs(i - 2) * 0.05, [0.11, 0.13, 0.06], DD, S)]),
    ball(0, -0.04, 1.68, [0.4, 0.44, 0.12], '#c2415a', S), ball(0, -0.04, 1.76, [0.33, 0.36, 0.1], '#ff6b8a', S), ...both((s) => [box(s * 0.55, -0.04, 1.36, 0.03, 0.09, 0.32, '#c2415a', S)])], // (with a saddle)
  head: [ball(0, -0.22, 0.02, [0.42, 0.5, 0.42], DC, S), orb(0, -0.58, -0.12, [0.26, 0.24, 0.24], DL, S), orb(0, 0.16, 0.24, [0.74, 0.13, 0.62], DD, S), orb(0, 0.1, 0.24, [0.6, 0.12, 0.5], '#ffc48a', S), ...both((s) => [spike(s * 0.24, -0.42, 0.5, 0.085, 0.3, '#fffbe8', G, [0, 0.9]), ...[0, 1, 2].map((i) => wee(s * (0.66 - i * 0.2), 0.12, 0.38 + i * 0.19, 0.075, DL, S))]), spike(0, -0.74, 0.16, 0.07, 0.17, '#fffbe8', G, [0, 0.8]), ...eyes(-0.6, 0.12, 0.27, 0.075), wee(0, -0.81, -0.14, [0.07, 0.03, 0.035], '#8a2440')],
  leg: [rod(0, 0, -0.26, 0.17, 0.3, DC, S), orb(0, -0.04, -0.54, [0.19, 0.23, 0.12], DD, S), ...[-1, 0, 1].map((i) => wee(i * 0.1, -0.24, -0.58, [0.05, 0.05, 0.05], DL, S))],
};
const CART = {
  box: [...both((s) => [box(s * 0.44, 0, 0.62, 0.05, 0.72, 0.3, '#8f6a44', W), box(s * 0.46, 0, 0.9, 0.055, 0.76, 0.045, '#8a90a4', MT)]), ...both((s) => [box(0, s * 0.72, 0.62, 0.48, 0.05, 0.3, '#a8784a', W), box(0, s * 0.74, 0.9, 0.5, 0.05, 0.045, '#8a90a4', MT)]), box(0, 0, 0.34, 0.44, 0.74, 0.05, '#5a6382', MT), orb(0, -0.86, 0.72, [0.12, 0.09, 0.12], '#ffe27a', GL), ...many(7, (i) => [{ m: 'gem', p: [(i % 2 ? 1 : -1) * 0.3, 0.5 - i * 0.16, 0.86], s: [0.1, 0.1, 0.13], c: ['#38e8ff', '#ff6bd6', '#ffd23f'][i % 3], mat: G, hot: 0.4 }])],
  wheel: [{ m: 'cyl', p: [0, 0, 0], s: [0.21, 0.21, 0.05], c: '#4a5474', mat: MT, turn: [1, Math.PI / 2] }, { m: 'cyl', p: [0, 0, 0], s: [0.1, 0.1, 0.06], c: '#c7ccda', mat: MT, turn: [1, Math.PI / 2] }, box(0, 0, 0, 0.056, 0.17, 0.025, '#c7ccda', MT), box(0, 0, 0, 0.056, 0.025, 0.17, '#c7ccda', MT)],
};
const SLED = [...both((s) => [box(s * 0.3, 0.1, 0.05, 0.035, 0.85, 0.035, '#ff5f5f', G), ...many(4, (i) => [box(s * 0.3, -0.8 - Math.sin(i * 0.5) * 0.18, 0.08 + (1 - Math.cos(i * 0.5)) * 0.24, 0.035, 0.06, 0.05, '#ff5f5f', G, [0, -i * 0.5])]), ...[-0.45, 0.55].map((y) => box(s * 0.3, y, 0.15, 0.03, 0.04, 0.1, '#c98f50', W))]), ...many(4, (i) => [box(-0.3 + i * 0.2, 0.05, 0.27, 0.09, 0.82, 0.03, i % 2 ? '#d9a463' : '#c98f50', W)])];
const BOARD = [ball(0, 0, 0.13, [0.44, 1.35, 0.075], '#ffd23f'), ball(0, 0, 0.15, [0.12, 1.3, 0.07], '#ff5f7a'), ...both((s) => [ball(s * 0.24, 0, 0.142, [0.05, 1.12, 0.07], '#ffffff')]), spike(0, 1.0, -0.05, 0.12, 0.16, '#3fa7ff', G, [0, Math.PI - 0.3])];
const BALLOONS = many(7, (i) => { const [x, y, z, r] = [[0, 0, 2.75, 0.42], [-0.5, 0, 2.5, 0.38], [0.5, 0.05, 2.5, 0.38], [-0.25, 0.3, 2.95, 0.36], [0.28, -0.25, 2.9, 0.36], [-0.3, -0.32, 2.35, 0.32], [0.3, 0.36, 2.35, 0.32]][i], c = ['#ff5b5b', '#ffd23f', '#3fa7ff', '#4fd46a', '#ff8fd0', '#8a5cff', '#ff9a3c'][i], l = Math.hypot(x, y, z - 1.45), D = [x / l, y / l, (z - 1.45) / l]; return [ball(x, y, z, [r, r, r * 1.16], c), spike(x * 0.94, y * 0.94, z - r * 1.17, 0.09, 0.05, c, G), { m: 'peg', p: [x / 2, y / 2, (z + 1.3) / 2], s: [0.01, 0.01, l / 2 - 0.1], c: '#ffffff', mat: G, dir: aim(D) }]; });
/** o: t (time), go (how far it ran, in metres), air (0 or 1). P: where it stands, looking the way it goes. */
export const RIDE = {
  dino(d, P, { t, go, air = 0 }) {
    const w = go * 2.1, bob = air ? 0.05 : Math.abs(Math.sin(w)) * 0.07, B = P.slice(); B[2] += bob;
    nod(B, air ? 0.12 : Math.sin(w * 2) * 0.03);
    bone(d, B, [0, 0, 0], DINO.body); bone(d, B, [0, -0.98, 1.36], DINO.head, 1, (o) => { nod(o, Math.sin(w * 2 + 0.6) * 0.06); lean(o, Math.sin(t * 1.7) * 0.04); });
    [[-0.38, -0.55, 0], [0.38, -0.55, 1], [-0.38, 0.62, 1], [0.38, 0.62, 0]].forEach(([x, y, h]) => bone(d, B, [x, y, 0.72], DINO.leg, 1, (o) => nod(o, air ? (y < 0 ? 0.6 : -0.7) : Math.sin(w + h * Math.PI) * 0.62)));
  },
  cart(d, P, { go }) { bone(d, P, [0, 0, 0], CART.box); for (const x of [-1, 1]) for (const y of [-0.42, 0.42]) bone(d, P, [x * 0.4, y, 0.21], CART.wheel, 1, (o) => nod(o, -go * 4.7)); },
  sled(d, P) { bone(d, P, [0, 0, 0], SLED); },
  board(d, P, { t }) { const B = P.slice(); lean(B, Math.sin(t * 3.1) * 0.09); nod(B, 0.07 + Math.sin(t * 2.2) * 0.05); bone(d, B, [0, 0, 0], BOARD); },
  fly(d, P, { t }) { const B = P.slice(); lean(B, Math.sin(t * 1.9) * 0.07); bone(d, B, [0, 0, 0], BALLOONS); },
};
/** A vine from the hands up into the trees. */
export function drawVine(d, hand, from, c = '#4a9a3f') {
  const D = [from[0] - hand[0], from[1] - hand[1], from[2] - hand[2]], l = Math.hypot(...D), U = D.map((v) => v / l), P = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], dir = aim(U), n = 9;
  P[0] = hand[0] + D[0] * 0.42; P[1] = hand[1] + D[1] * 0.42; P[2] = hand[2] + D[2] * 0.42;
  d.add(P, { m: 'rod', p: [0, 0, 0], s: [0.055, 0.055, l * 0.58], c, mat: S, dir });
  for (let i = 0; i < n; i++) { const u = (i / n) * 0.8 - 0.05, s = i % 2 ? 1 : -1; P[0] = hand[0] + D[0] * u; P[1] = hand[1] + D[1] * u; P[2] = hand[2] + D[2] * u; d.add(P, orb(s * 0.17, 0, 0, [0.17, 0.07, 0.09], i % 3 ? '#57c24a' : '#7bd86a', G, { turn: [1, s * 0.5] })); }
}

/* ---------- home: the glass on its table ---------- */
export const TABLE = [ball(0, 0, 0.78, [0.72, 0.6, 0.07], '#d9a463', W), rod(0, 0, 0.4, 0.13, 0.38, '#a8713f', W), orb(0, 0, 0.04, [0.42, 0.36, 0.07], '#a8713f', W)];
/** How big the glass is: how wide (from the middle), where the bottom is, how high. */
export const GLASS = { r: 0.3, z: 0.08, h: 0.92 };
/**
 * What is in the glass, from the bottom up: [{ c, h }] (h: which part of the glass). mix: 0 to 1, how far it is stirred
 * together (into the colour `into`); t: time.
 */
export function layersOf(d, P, layers, { k = 1, mix = 0, into = '#ff8fa0', t = 0 } = {}) {
  let z = GLASS.z;
  const stir = mix > 0 && mix < 1;
  layers.forEach((q, i) => {
    const h = q.h * GLASS.h, wob = stir ? Math.sin(t * 22 + i * 1.7) * 0.05 * h : 0;
    const lo = i ? 0.1 : 0, r = GLASS.r * (0.935 - i * 0.0018); // (their edges are round: each one starts a bit inside the one below, and is a hair thinner, so that the two don't flicker)
    if (h > 0.004) d.add(P, { m: 'cyl', p: [0, 0, z + (h - lo) / 2 + wob], s: [r, r, (h + lo) / 2], c: mix > 0 ? blend(q.c, into, mix) : q.c, mat: G }, k, null, 0.1);
    z += h;
  });
  return z;
}
/** The glass itself: see-through, so it goes in thin(). */
export function glassOver(d, P, k = 1) { d.add(P, { m: 'cyl', p: [0, 0, GLASS.h / 2 + GLASS.z + 0.06], s: [GLASS.r, GLASS.r, GLASS.h / 2 + 0.08], c: '#dff4ff', mat: MAT.glass }, k); d.add(P, { m: 'loop', p: [0, 0, GLASS.h + GLASS.z + 0.13], s: [GLASS.r * 1.01, GLASS.r * 1.01, 0.7], c: '#ffffff', mat: G }, k); d.add(P, { m: 'cyl', p: [0, 0, 0.04], s: [GLASS.r * 1.02, GLASS.r * 1.02, 0.04], c: '#cfeaff', mat: G }, k); }
export const STRAW = [rod(0.1, 0, 0.98, 0.036, 0.52, '#ff5f7a', SW, [1, 0.16]), { m: 'cyl', p: [-0.27, -0.02, 1.13], s: [0.17, 0.17, 0.025], c: '#ffb52e', mat: G, turn: [0, Math.PI / 2] }, { m: 'cyl', p: [-0.27, -0.02, 1.13], s: [0.13, 0.13, 0.029], c: '#ffe3a0', mat: G, turn: [0, Math.PI / 2] }];
const hexOf = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function blend(a, b, k) { const p = hexOf(a), q = hexOf(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
/** What colour a smoothie of these colours gets. */
export function smoothie(list) { if (!list.length) return '#ffb0b8'; const s = [0, 0, 0]; for (const c of list) hexOf(c).forEach((v, i) => { s[i] += v * v; }); return '#' + s.map((v) => Math.round(Math.sqrt(v / list.length)).toString(16).padStart(2, '0')).join(''); }
export { shade };
