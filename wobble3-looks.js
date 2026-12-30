/*
 * wobble3-looks.js — what the things of the Wobble Bridge look like: eight kinds of planks, twelve hats, the post, weights and
 * balloons, the raft, the seagull, the cloud. Lists of parts for roll3-draw.js, round their own middle: x right, y away from
 * you, z up.
 *
 *   PLANKS, HATS      what you can win: { id, em, name, need }      (the first ones are those of the first Wobble Bridge)
 *   bridgeParts(id)   the bridge, lying level, with its middle at 0       postParts(id, h)   what it stands on
 */
import { MAT } from './roll3-things.js';
import { shade, clamp, lerp, smooth, many, TAU } from './marble3-looks.js';
import { HALF, SPOTS, GAP } from './wobble3-sim.js';

const { gloss: G, soft: S, wood: W, metal: MT, glow: GL, swirl: SW } = MAT;
export const INK = '#23253f', RAIN = ['#ff6b6b', '#ff9f43', '#ffd23f', '#5cd65c', '#4fc3ff', '#8f7bff', '#ff8fc4'];
const V = (r) => (Array.isArray(r) ? r : [r, r, r]), X = [1, Math.PI / 2], Y = [0, Math.PI / 2];
export const box = (x, y, z, sx, sy, sz, c, mat = G, turn) => ({ m: 'box', p: [x, y, z], s: [sx, sy, sz], c, mat, turn });
export const ball = (x, y, z, r, c, mat = G, turn) => ({ m: 'ball', p: [x, y, z], s: V(r), c, mat, turn });
export const orb = (x, y, z, r, c, mat = S, turn) => ({ m: 'orb', p: [x, y, z], s: V(r), c, mat, turn });
export const rod = (x, y, z, r, l, c, mat = G, turn) => ({ m: 'cyl', p: [x, y, z], s: [r, r, l], c, mat, turn });
export const ring = (x, y, z, r, c, h = 0.3, mat = G, turn) => ({ m: 'ring', p: [x, y, z], s: [r, r, h], c, mat, turn });
export const cone = (x, y, z, r, l, c, mat = G, turn) => ({ m: 'cone', p: [x, y, z], s: [r, r, l], c, mat, turn });
export const star = (x, y, z, r, c = '#ffd02e', mat = G, turn) => ({ m: 'star', p: [x, y, z], s: [r, r * 0.8, r], c, mat, turn });
const hash = (i, k = 0) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return n - Math.floor(n); };

/* ---------- the bridge ---------- */
export const PLANKS = [
  { id: 'wood', em: '🪵', name: 'Wood', need: 0, c: () => '#d9944f', mat: W, side: '#a86f38', rail: '#fff4dc', knob: '#ffd23f', post: '#ff6b5b' },
  { id: 'rainbow', em: '🌈', name: 'Rainbow', need: 12, c: (i) => RAIN[i % 7], mat: G, side: '#ffffff', rail: '#ffffff', knob: '#ffd23f', post: '#8f7bff' },
  { id: 'candy', em: '🍭', name: 'Candy', need: 24, c: (i) => (i % 2 ? '#ff8fc4' : '#fff4fa'), mat: SW, side: '#ff5fa2', rail: '#ffffff', knob: '#ff5b7a', post: '#6fd6c0' },
  { id: 'gold', em: '✨', name: 'Gold', need: 45, c: (i) => (i % 2 ? '#ffd23f' : '#ffc21f'), mat: MT, side: '#d99a10', rail: '#fff3b0', knob: '#ffffff', post: '#5b6bd0' },
  { id: 'ice', em: '🧊', name: 'Ice', need: 60, c: (i) => ['#c9ecff', '#b4e2ff', '#dcf4ff'][i % 3], mat: G, side: '#7cc4f0', rail: '#ffffff', knob: '#e8f8ff', post: '#4f9fd8' },
  { id: 'bones', em: '🦴', name: 'Dino bones', need: 80, c: (i) => ['#fff6e0', '#f6ead0'][i % 2], mat: S, side: '#d9c49a', rail: '#fff6e0', knob: '#ff8a3a', post: '#6ab84e', bones: true },
  { id: 'steel', em: '🤖', name: 'Robot', need: 100, c: (i) => (i % 4 < 2 ? '#a9bce4' : '#8fa4d0'), mat: MT, side: '#ffd23f', rail: '#38e8ff', knob: '#ff5a4a', post: '#4a5688', glow: true },
  { id: 'night', em: '🌠', name: 'Starry night', need: 130, c: (i) => ['#2b3a86', '#33449a', '#26337a'][i % 3], mat: G, side: '#1d2660', rail: '#ffe27a', knob: '#ffe27a', post: '#7a4bff', stars: true, glow: true },
  { id: 'piano', em: '🎹', name: 'Piano', need: 160, c: (i) => (i % 2 ? '#2b3040' : '#ffffff'), mat: G, side: '#8a1f3c', rail: '#ffd23f', knob: '#ffd23f', post: '#2b3040' },
  { id: 'lava', em: '🌋', name: 'Lava', need: 200, c: (i) => ['#5a2a2f', '#ff6a1f', '#4a2329', '#6b3036'][i % 4], mat: G, side: '#3a1a20', rail: '#ff9a2a', knob: '#ffd23f', post: '#4a2329', glow: true },
];
export const plankById = Object.fromEntries(PLANKS.map((p) => [p.id, p]));
const made = new Map(), keep = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); };
const LONG = HALF + 0.18;
export const bridgeParts = (id) => keep(`b${id}`, () => {
  const q = plankById[id] || PLANKS[0], n = 18, w = LONG / n, l = [];
  for (const y of [-0.98, 0.98]) l.push(box(0, y, -0.21, LONG, 0.1, 0.13, q.side, q.mat === W ? W : G));
  for (let i = 0; i < n; i++) {
    const x = -LONG + (i + 0.5) * w * 2;
    if (q.bones) l.push(rod(x, 0, -0.05, 0.15, 1.05, q.c(i), S, Y), ...[-1, 1].flatMap((s) => [-1, 1].map((e) => orb(x + e * 0.09, s * 1.08, -0.05, 0.14, q.c(i)))));
    else l.push(box(x, 0, -0.05, w - 0.03, 1.14, 0.075, q.mat === W ? shade(q.c(i), 0.94 + 0.14 * hash(i, 9)) : q.c(i), q.mat));
    if (q.stars && i % 2) l.push(star(x, -0.7 + 1.3 * hash(i, 4), 0.035, 0.12, '#ffe27a', GL, Y));
  }
  // the rail behind them, and a mark for every hook
  for (let i = 0; i < 9; i++) { const x = -LONG + 0.12 + (i * (2 * LONG - 0.24)) / 8; l.push(rod(x, 1.08, 0.36, 0.055, 0.36, q.rail, q.glow ? GL : G), ball(x, 1.08, 0.76, 0.1, q.knob)); }
  l.push(rod(0, 1.08, 0.62, 0.042, LONG - 0.1, q.rail, q.glow ? GL : G, X), rod(0, 1.08, 0.34, 0.03, LONG - 0.1, q.rail, q.glow ? GL : G, X));
  return l;
});
/** The hooks: only where something can hang. */
export const HOOKS = SPOTS.flatMap((i) => [rod(i * GAP, -1.12, -0.24, 0.11, 0.05, '#ffffff', G, Y), rod(i * GAP, -1.19, -0.24, 0.05, 0.04, '#5b6795', MT, Y), { m: 'loop', p: [i * GAP, -1.16, -0.43], s: [0.11, 0.11, 0.55], c: '#5b6795', mat: MT, turn: Y }]);
/** The post, from the axle (0) down to the bottom of the river. wheels: it rolls. */
export const postParts = (id, h = 2.55, wheels = false) => keep(`p${id}${h}${wheels}`, () => {
  const c = (plankById[id] || PLANKS[0]).post, d = shade(c, 0.84), z = -h / 2 - 0.06;
  return [...[-1, 1].flatMap((s) => [-1, 1].map((y) => box(s * 0.42, y * 0.85, z, 0.16, 0.14, h / 2 + 0.12, c, G, [1, -s * 0.3]))), box(0, -0.86, z - 0.15, 0.56, 0.12, 0.11, d), box(0, 0.86, z - 0.15, 0.56, 0.12, 0.11, d),
    rod(0, 0, 0, 0.27, 1.24, '#ffd23f', G, Y), rod(0, -1.24, 0, 0.15, 0.06, '#ffffff', G, Y),
    ...(wheels ? [box(0, -0.86, -h + 0.42, 1.0, 0.16, 0.12, d), box(0, 0.86, -h + 0.42, 1.0, 0.16, 0.12, d), ...[-0.8, 0.8].flatMap((x) => [rod(x, -1.1, -h + 0.34, 0.27, 0.09, '#3a4470', G, Y), rod(x, -1.2, -h + 0.34, 0.11, 0.05, '#ffd23f', G, Y)])] : [])];
});
export const RAILS = [rod(0, -1.1, 0, 0.07, 3.1, '#ffffff', G, X), rod(0, 0.9, 0, 0.07, 3.1, '#ffffff', G, X), ...many(8, (i) => [box(-2.8 + i * 0.8, -0.1, -0.09, 0.1, 1.3, 0.05, '#d9944f', W)])];

/* ---------- weights and balloons ---------- */
export const HEAVY = { 1: ['#ffc928', 0.33], 2: ['#ff8a3a', 0.4], 3: ['#ff5b6b', 0.47], 4: ['#9b72ff', 0.53], 5: ['#3fa9f5', 0.58] };
export const DOTS = { 1: [[0, 0]], 2: [[-0.4, 0.4], [0.4, -0.4]], 3: [[-0.46, 0.46], [0, 0], [0.46, -0.46]], 4: [[-0.42, 0.42], [0.42, 0.42], [-0.42, -0.42], [0.42, -0.42]], 5: [[-0.47, 0.47], [0.47, 0.47], [0, 0], [-0.47, -0.47], [0.47, -0.47]], 6: [[-0.42, 0.52], [0.42, 0.52], [-0.42, 0], [0.42, 0], [-0.42, -0.52], [0.42, -0.52]] };
/** A weight with its ring on top: from 0 (the ring) down. */
export const weight = (n) => keep(`w${n}`, () => {
  const [c, r] = HEAVY[n] || HEAVY[1], d = shade(c, 0.84), z = -0.26 - r;
  return [{ m: 'loop', p: [0, 0, -0.12], s: [0.13, 0.13, 0.6], c: '#5b6795', mat: MT, turn: Y }, rod(0, 0, -0.25, 0.09, 0.05, '#5b6795', MT), box(0, 0, z, r, r * 0.92, r, c), ...[-1, 1].flatMap((s) => [box(s * r * 0.9, -r * 0.92, z, r * 0.13, 0.05, r, d), box(0, -r * 0.92, z + s * r * 0.9, r, 0.05, r * 0.13, d)]), ...DOTS[n].map(([a, b]) => orb(a * r, -r * 0.98, z + b * r, [r * 0.2, 0.05, r * 0.2], '#ffffff', G))];
});
export const heightOf = (n) => 0.26 + (HEAVY[n] || HEAVY[1])[1] * 2;
/** A balloon that lifts as much as n dots weigh, round its middle. */
export const balloon = (n) => keep(`a${n}`, () => { const c = { 1: '#ffd23f', 2: '#ff6b8a', 3: '#5ab8ff' }[n] || '#ff6b8a', r = 0.52 + n * 0.09; return [ball(0, 0, 0, [r, r, r * 1.14], c), orb(-r * 0.36, -r * 0.78, r * 0.44, [r * 0.17, r * 0.09, r * 0.27], '#ffffff', GL), cone(0, 0, -r * 1.2, r * 0.16, r * 0.14, shade(c, 0.8)), ...DOTS[n].map(([a, b]) => orb(a * r * 0.62, -r * 0.93, b * r * 0.62 - 0.03, [r * 0.15, 0.05, r * 0.15], '#ffffff', G))]; });
/** The raft with the things that wait: w is half its width. */
export const raft = (w) => keep(`r${w.toFixed(1)}`, () => [...[-0.55, 0.55].map((y) => rod(0, y, -0.06, 0.2, w + 0.12, '#8a5a30', W, X)), ...many(Math.round(w * 2 / 0.44), (i) => { const n = Math.round(w * 2 / 0.44); return [box(-w + (i + 0.5) * (2 * w / n), 0, 0.14, w / n - 0.03, 0.78, 0.07, shade('#d9a463', 0.94 + 0.12 * hash(i, 3)), W)]; }), ...[-1, 1].map((s) => rod(s * (w - 0.02), 0.66, 0.42, 0.06, 0.34, '#fff4dc', G)), ...[-1, 1].map((s) => ball(s * (w - 0.02), 0.66, 0.78, 0.11, '#ffd23f'))]);

/* ---------- a number block: as many crates on top of each other ---------- */
const CR = 0.21;
export const BLOCK = CR * 2;
export const tower = (n, c = '#ffb43f') => keep(`t${n}${c}`, () => many(n, (i) => { const z = CR + i * CR * 2, d = shade(c, i % 2 ? 0.93 : 1); return [box(0, 0, z, 0.46, 0.42, CR - 0.012, d, G), box(0, -0.42, z, 0.36, 0.03, CR - 0.07, shade(d, 1.1), G)]; }));

/* ---------- hats: 0 is the top of the head ---------- */
const petals = (c, m) => [...many(6, (i) => [orb(Math.sin(i * 1.047) * 0.1, Math.cos(i * 1.047) * 0.02 - 0.02, Math.cos(i * 1.047) * 0.1, [0.07, 0.04, 0.07], c, G)]), orb(0, -0.06, 0, 0.055, m, G)];
const at = (l, x, y, z) => l.map((q) => ({ ...q, p: [q.p[0] + x, q.p[1] + y, q.p[2] + z] }));
export const HATS = [
  { id: '', em: '🚫', name: 'No hat', need: 0, parts: [] },
  { id: '🎩', em: '🎩', name: 'Top hat', need: 3, parts: [rod(0, 0, 0, 0.36, 0.03, '#2b3357'), rod(0, 0, 0.24, 0.23, 0.23, '#2b3357'), rod(0, 0, 0.08, 0.24, 0.05, '#ff5b7a')] },
  { id: '🧢', em: '🧢', name: 'Cap', need: 9, parts: [ball(0, 0, 0.0, [0.32, 0.32, 0.25], '#3f9cff'), box(0, -0.36, 0.0, 0.2, 0.17, 0.03, '#2f7fe0'), orb(0, 0, 0.25, 0.045, '#ffffff', G)] },
  { id: '👒', em: '👒', name: 'Sun hat', need: 15, parts: [rod(0, 0, 0, 0.52, 0.03, '#f6dc8c', S), ball(0, 0, 0.04, [0.3, 0.3, 0.24], '#f6dc8c', S), rod(0, 0, 0.07, 0.305, 0.045, '#ff8fc4'), ...at(petals('#ffffff', '#ffd23f'), 0.16, -0.3, 0.09)] },
  { id: '🎀', em: '🎀', name: 'Bow', need: 21, parts: [...[-1, 1].map((s) => cone(s * 0.19, -0.06, 0.1, 0.19, 0.17, '#ff5fa2', G, [1, -s * Math.PI / 2])), orb(0, -0.08, 0.1, 0.09, '#ff8fc4', G)] },
  { id: '👑', em: '👑', name: 'Crown', need: 30, parts: [rod(0, 0, 0.08, 0.29, 0.1, '#ffc928', MT), ...many(7, (i) => { const a = (i / 7) * TAU; return [cone(Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0.27, 0.08, 0.12, '#ffc928', MT), orb(Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0.4, 0.045, i % 2 ? '#ff5b7a' : '#4fc3ff', G)]; })] },
  { id: '🎓', em: '🎓', name: 'School hat', need: 40, parts: [rod(0, 0, 0.03, 0.27, 0.1, '#2b3357'), box(0, 0, 0.16, 0.36, 0.36, 0.025, '#2b3357', G, [2, 0.5]), rod(0.24, -0.2, 0.06, 0.018, 0.12, '#ffd23f'), orb(0.24, -0.2, -0.07, 0.045, '#ffd23f', G)] },
  { id: '⛑️', em: '👷', name: 'Builder hat', need: 50, parts: [ball(0, 0, 0, [0.34, 0.36, 0.29], '#ffc21f'), rod(0, -0.04, 0.0, 0.42, 0.025, '#ffc21f'), box(0, 0, 0.24, 0.05, 0.27, 0.06, '#ffffff')] },
  { id: '🌟', em: '🌟', name: 'Star', need: 66, parts: [rod(0, 0, 0.12, 0.018, 0.13, '#ffffff', MT), star(0, 0, 0.42, 0.27, '#ffd02e', GL)] },
  { id: 'party', em: '🥳', name: 'Party hat', need: 85, parts: [cone(0, 0, 0.3, 0.27, 0.34, '#8f7bff', SW), orb(0, 0, 0.66, 0.09, '#ffd23f', G)] },
  { id: 'wizard', em: '🧙', name: 'Wizard hat', need: 105, parts: [rod(0, 0, 0, 0.48, 0.03, '#4a3aa8'), cone(0, 0, 0.42, 0.29, 0.44, '#4a3aa8', G, [1, 0.12]), rod(0, 0, 0.06, 0.295, 0.05, '#ffd23f'), star(0.05, -0.23, 0.32, 0.1, '#ffe27a', GL), star(-0.1, -0.17, 0.5, 0.06, '#ffe27a', GL)] },
  { id: 'flowers', em: '💐', name: 'Flower crown', need: 125, parts: [ring(0, 0, 0.02, 0.29, '#5cb85c', 0.5), ...many(7, (i) => { const a = -1.35 + i * 0.45; return at(petals(RAIN[i], '#fff3a0'), Math.sin(a) * 0.3, -Math.cos(a) * 0.3, 0.06); })] },
  { id: 'dino', em: '🦖', name: 'Dino hood', need: 145, parts: [ball(0, 0.02, 0, [0.35, 0.36, 0.3], '#5cb85c', S), ...[-0.24, -0.08, 0.1, 0.26].map((y, i) => cone(0, y, 0.33 - Math.abs(y) * 0.35, 0.1, 0.13, i % 2 ? '#ffd23f' : '#ff9f43')), ...[-1, 1].map((e) => orb(e * 0.17, -0.27, 0.16, 0.075, '#ffffff', G)), ...[-1, 1].map((e) => orb(e * 0.17, -0.335, 0.165, 0.035, INK, G))] },
  { id: 'cake', em: '🎂', name: 'Birthday cake', need: 180, parts: [rod(0, 0, 0.07, 0.33, 0.09, '#ffb3d1', S), rod(0, 0, 0.19, 0.335, 0.035, '#ffffff', G), rod(0, 0, 0.3, 0.23, 0.08, '#fff0b8', S), rod(0, 0, 0.4, 0.235, 0.03, '#ff8fc4', G), ...many(8, (i) => { const a = (i / 8) * TAU; return [orb(Math.sin(a) * 0.29, Math.cos(a) * 0.29, 0.25, 0.045, RAIN[i % 7], G)]; }), rod(0, 0, 0.52, 0.03, 0.1, '#5ab8ff', G), orb(0, 0, 0.67, [0.045, 0.045, 0.075], '#ffc21f', GL)] },
  { id: 'rocket', em: '🚀', name: 'Rocket', need: 220, parts: [rod(0, 0, 0.3, 0.17, 0.2, '#ffffff', G), cone(0, 0, 0.64, 0.17, 0.15, '#ff5b5b', G), orb(0, -0.15, 0.36, 0.075, '#5ab8ff', G), ...many(3, (i) => { const a = (i / 3) * TAU + 0.5; return [box(Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.15, 0.06, 0.06, 0.13, '#ff5b5b')]; }), cone(0, 0, 0.04, 0.1, 0.09, '#ffc21f', GL, [1, Math.PI])] },
];
export const hatById = Object.fromEntries(HATS.map((h) => [h.id, h]));

/* ---------- the rest ---------- */
export const GULL = { body: [ball(0, 0, 0.3, [0.24, 0.36, 0.22], '#ffffff'), orb(0, 0.36, 0.32, [0.12, 0.2, 0.06], '#8f9bb5', G), ball(0, -0.26, 0.56, 0.19, '#ffffff'), cone(0, -0.5, 0.54, 0.07, 0.13, '#ff9a2a', G, [0, Math.PI / 2]), ...[-1, 1].flatMap((s) => [orb(s * 0.1, -0.41, 0.62, [0.035, 0.03, 0.05], INK, G), rod(s * 0.08, 0, 0.06, 0.02, 0.09, '#ff9a2a')])], wing: [orb(0.28, 0.02, 0, [0.32, 0.2, 0.045], '#c3cde0', G), orb(0.56, 0.06, 0, [0.14, 0.13, 0.035], '#4a5270', G)] };
export const CLOUD = [orb(0, 0, 0, [0.85, 0.55, 0.62], '#ffffff', S), orb(-0.7, 0.1, -0.1, [0.5, 0.42, 0.42], '#f4f8ff', S), orb(0.72, 0.1, -0.08, [0.52, 0.42, 0.44], '#f4f8ff', S), orb(-0.3, 0.1, 0.38, [0.46, 0.4, 0.4], '#ffffff', S), orb(0.34, 0.1, 0.3, [0.44, 0.4, 0.38], '#ffffff', S), ...[-1, 1].flatMap((s) => [orb(s * 0.26, -0.5, 0.12, [0.07, 0.05, 0.11], INK, G), orb(s * 0.28, -0.55, 0.16, 0.026, '#ffffff', GL)])];
export const cheeks = (k) => [...[-1, 1].map((s) => orb(s * (0.42 + 0.06 * k), -0.46, -0.1, [0.16 + 0.12 * k, 0.1 + 0.1 * k, 0.13 + 0.1 * k], '#ffb3c6', S)), { m: 'ring', p: [0, -0.56, -0.2], s: [0.1 + 0.05 * k, 0.1 + 0.05 * k, 0.4], c: '#7a86a8', mat: G, turn: Y }];
export const FLOAT = [{ m: 'ring', p: [0, 0, 0], s: [0.56, 0.56, 0.72], c: '#ff6b5a', mat: G }, ...many(4, (i) => { const a = i * 1.571 + 0.78; return [ball(Math.sin(a) * 0.56, Math.cos(a) * 0.56, 0, [0.2, 0.2, 0.145], '#ffffff')]; })];
/** Round things that roll across: a beach ball and a melon, round their middle. */
export const BALL = { ball: [ball(0, 0, 0, 0.42, '#ffffff'), ...many(6, (i) => { const a = (i / 6) * TAU; return [orb(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17, [0.21, 0.43, 0.17], ['#ff5b6b', '#ffd23f', '#3fa9f5'][i % 3], G, [1, -a])]; }), rod(0, -0.42, 0, 0.09, 0.02, '#ffffff', G, Y)], melon: [ball(0, 0, 0, [0.56, 0.6, 0.56], '#4fb552'), ...many(7, (i) => { const a = (i / 7) * TAU; return [orb(Math.cos(a) * 0.41, 0, Math.sin(a) * 0.41, [0.17, 0.5, 0.07], '#2f8a3f', G, [1, Math.PI / 2 - a])]; }), rod(0, -0.59, 0, 0.08, 0.03, '#d8f0a0', G, Y)] };
export const rollR = { ball: 0.42, melon: 0.56 };
export { shade, clamp, lerp, smooth, many, TAU };
