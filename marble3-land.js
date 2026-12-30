/*
 * marble3-land.js — the eight places of the Marble Run: their light and colours, the board that stands there, and what is
 * round it. Everything that stands still is one mesh, built once for each place.
 *
 * x goes to the right (0: the middle of the board), y away from you (0: where the marbles roll), z up (0: the board's floor).
 *   PLACES3 = [{ id, name, em, … }]                the places in order; THEMES[id]: how they look
 *   buildPlace(id, { w, h, board })                { big, idx, wet, wetIdx, alive: [{ pose, moves, … }] }
 */
import { Big } from './roll3-draw.js';
import { MAT, shade } from './roll3-things.js';
import { SCENERY } from './roll3-props.js';
import { MORE } from './rescue3-scenery.js';
import { PLACES } from './rescue3-places.js';
import { rng } from './puzzles.js';

const { gloss: G, soft: S, wood: W, swirl: SW, metal: MT, glow: GL, cloud: CL } = MAT, HP = Math.PI / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
const hash = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 17.3) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, k), hash(i + 1, j, k), a), lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat(), pick = (r, l) => l[Math.floor(r() * l.length)], both = (f) => [-1, 1].flatMap(f);
const box = (x, y, z, sx, sy, sz, c, mat = G, turn) => ({ m: 'box', p: [x, y, z], s: [sx, sy, sz], c, mat, turn });
const orb = (x, y, z, r, c, mat = S) => ({ m: 'orb', p: [x, y, z], s: Array.isArray(r) ? r : [r, r, r], c, mat });
const ball = (x, y, z, r, c, mat = G) => ({ m: 'ball', p: [x, y, z], s: Array.isArray(r) ? r : [r, r, r], c, mat });
const rod = (x, y, z, r, l, c, mat = G, turn) => ({ m: 'cyl', p: [x, y, z], s: [r, r, l], c, mat, turn });
const X = [1, HP], Y = [0, HP];

export const GROUND = -3.5; // how far the ground is below the board's floor
const SUN = [-0.33, -0.86, 0.56]; // (from above and in front, a bit from the left: pieces throw their shadow on the board)
const base = { fog: 0.0085, sun: SUN, sunColor: '#fff6e2', sunPower: 0.86, up: '#f2f5ff', upPower: 0.7, down: '#d9cbdc', downPower: 0.62, road: { style: 0, a: '#fff', b: '#fff', edge: '#fff' }, land: { kind: 0, top: '#94d85a', top2: '#c4e06a', rock: '#c49a68', sand: '#dcc088', water: '#4fb0e4' }, pal: PLACES.farm.pal };
export const make = (q) => ({ ...base, ...q, sky: { ...q.sky }, land: { ...base.land, ...q.land }, pal: { ...base.pal, ...q.pal } });

export const THEMES = {
  toy: make({ shape: 'room', panel: '#ecdcbf', holes: '#cfb68a', frame: '#dc9f5a', dots: '#6a5cff', sky: { top: '#a9d4f2', mid: '#c4e4f7', low: '#e7cfae' }, friend: 'bunny' }),
  garden: make({ shape: 'land', panel: '#d3e6ca', holes: '#a9cb98', frame: '#c98f55', dots: '#6a5cff', sky: { top: '#4fa8ff', mid: '#fff3d6', low: '#bfe6ff' }, near: ['flower', 'flower', 'mushroom', 'sunflower', 'flower'], mid: ['appletree', 'bush', 'sheep', 'appletree', 'haybale', 'fence'], far: ['tree', 'appletree', 'barn', 'tree', 'windmill', 'appletree', 'tree'], peak: ['peakgreen'], air: ['cloud3'], hills: 3, friend: 'fox' }),
  beach: make({ shape: 'beach', panel: '#c6def0', holes: '#9dc3da', frame: '#e3ba7c', dots: '#6a5cff', sky: { top: '#2f9cf0', mid: '#e4f8ff', low: '#8fdcf0' }, land: { top: '#f7e3b2', top2: '#efd497', sand: '#e9cd94', rock: '#d8bc84', water: '#22a8dc', kind: 1 }, near: ['shell', 'starfish', 'sandcastle', 'shell'], mid: ['palm', 'umbrella', 'palm', 'hut'], far: ['palm', 'hut'], wet: ['boat', 'dolphin', 'ship', 'boat', 'searock'], air: ['gull', 'cloud3'], hills: 0.4, friend: 'crab' }),
  sweets: make({ shape: 'land', panel: '#f3d2e4', holes: '#dfa3c5', frame: '#ff8fc4', candy: true, dots: '#7a4bff', sky: { top: '#ff9fd0', mid: '#fff0dc', low: '#ffd6ea' }, land: { top: '#ffc4de', top2: '#ffd9a8', rock: '#e8a878', sand: '#fff0d8', kind: 2 }, near: ['gumdrop', 'cupcake', 'cane', 'donut', 'gumdrop'], mid: ['lollipop', 'icecream', 'cane', 'candytree', 'cake'], far: ['candytree', 'cake', 'lollipop', 'icecream', 'candytree'], peak: ['peakpastel'], air: ['cloud3', 'balloon'], hills: 3, friend: 'pig' }),
  dino: make({ shape: 'land', panel: '#ead8b4', holes: '#cbad78', frame: '#a8744a', bones: true, dots: '#6a5cff', sky: { top: '#4aa8ec', mid: '#fff0d0', low: '#b8e0d0' }, land: { top: '#8fd05c', top2: '#bcd864', rock: '#c08a5c', sand: '#ecd498' }, near: ['fern', 'egg', 'fern', 'bone', 'nest'], mid: ['palm', 'fern', 'threehorn', 'bananas', 'palm'], far: ['longneck', 'palm', 'bigvolcano', 'plateback', 'palm', 'longneck', 'ribs'], peak: ['peakred'], air: ['flyer', 'cloud3'], hills: 3.4, friend: 'threehorn' }),
  snow: make({ shape: 'land', panel: '#cfe0f3', holes: '#a2c1e2', frame: '#8cbce8', snowy: true, dots: '#6a5cff', sky: { top: '#5aa9e8', mid: '#eaf6ff', low: '#c8e4fa' }, sunPower: 0.88, land: { top: '#eef5ff', top2: '#dfeafb', rock: '#a9c4e4', sand: '#e4f0ff', kind: 2 }, near: ['snowman', 'pine', 'sledge', 'iceberg'], mid: ['bigpine', 'igloo', 'bigpine', 'snowman', 'pine'], far: ['bigpine', 'lodge', 'bigpine', 'bigpine', 'igloo'], peak: ['peaksnow'], air: ['cloud3'], hills: 3.4, flakes: true, friend: 'penguin' }),
  space: make({ shape: 'moon', panel: '#3d3b80', holes: '#6d6ab8', frame: '#8f9ad6', dots: '#ffe27a', dark: true, sky: { top: '#0a0a2c', mid: '#33206a', low: '#160c3c', stars: true }, sunColor: '#fff4ff', sunPower: 1.05, up: '#c8c4ff', upPower: 0.72, down: '#8a78c8', downPower: 0.6, land: { top: '#aaa0d0', top2: '#9088bc', rock: '#7468a4', sand: '#9a90c4', kind: 3 }, near: ['moonrock', 'crystal', 'flag', 'moonrock'], mid: ['moondome', 'rover', 'crystal', 'dish'], far: ['moondome', 'rocket', 'crystal', 'dish'], peak: ['peakmoon'], air: ['planet', 'saucer', 'asteroid', 'planet'], hills: 3, friend: 'spacemonkey' }),
  factory: make({ shape: 'works', panel: '#4a5688', holes: '#7a88bd', frame: '#7d8bbb', steel: true, dots: '#ffe27a', dark: true, sky: { top: '#1a1f4a', mid: '#2e3670', low: '#232a58' }, sunColor: '#ffeccc', sunPower: 1.0, up: '#c2ccff', upPower: 0.66, down: '#7a70b4', downPower: 0.56, friend: 'beep' }),
};
for (const [id, t] of Object.entries(THEMES)) t.id = id;

/* ---------- the board ---------- */
/** The board itself, as parts round its middle: a panel with small holes in a frame, on two legs. */
export function boardParts(T, w, h, { legs = true, top = true, foot = true } = {}) {
  const t = 0.26, U = w / 2, H = h / 2, F = T.frame, mat = T.candy ? SW : T.steel ? MT : T.snowy ? G : W, lite = shade(F, 1.12), l = [];
  l.push(box(0, 0.63, H, U + 0.1, 0.08, H + 0.1, T.panel, 0));
  for (const s of [-1, 1]) l.push(box(s * (U + t), 0.16, H, t, 0.5, H + t * 2, F, mat));
  l.push(box(0, 0.16, -t, U + t * 2, 0.5, t, F, mat));
  if (top) l.push(box(0, 0.16, h + t, U + t * 2, 0.5, t, F, mat));
  for (let i = 1; i < w; i++) for (let j = 1; j < h; j++) l.push({ m: 'peg', p: [i - U, 0.545, h - j], s: [0.05, 0.05, 0.02], c: T.holes, mat: S, turn: Y });
  const corner = [[-1, 0], [1, 0], ...(top ? [[-1, 1], [1, 1]] : [])].map(([s, q]) => [s * (U + t), q ? h + t : -t]);
  if (T.bones) for (const [x, z] of corner) l.push(rod(x, -0.4, z, 0.1, 0.26, '#fff6e0', S, X), ...both((s) => both((q) => [orb(x + s * 0.26, -0.4, z + q * 0.09, 0.12, '#fff6e0')])));
  else if (T.candy) for (const [x, z] of corner) l.push(ball(x, -0.3, z, [0.34, 0.22, 0.34], '#ffd23f'), ball(x, -0.42, z, [0.2, 0.18, 0.2], '#ffffff'));
  else if (T.snowy) { for (const [x, z] of corner) l.push({ m: 'gem', p: [x, -0.42, z], s: [0.2, 0.12, 0.26], c: '#ffffff', mat: G }); if (top) l.push(...many(Math.ceil(w * 1.4), (i) => { const x = lerp(-U - t, U + t, (i + 0.5) / Math.ceil(w * 1.4)); return [orb(x, 0.1, h + t * 2 + 0.02, [0.52, 0.5, 0.15 + 0.07 * hash(i, 1, 2)], '#ffffff')]; })); }
  else if (T.steel || T.dark) for (const [x, z] of corner) l.push(rod(x, -0.36, z, 0.17, 0.05, '#ffd23f', MT, Y), box(x, -0.42, z, 0.12, 0.02, 0.03, '#5b6b95', MT, [1, 0.7]));
  else for (const [x, z] of corner) l.push(rod(x, -0.36, z, 0.13, 0.04, lite, MT, Y));
  if (T.id === 'garden') for (const [x, z] of corner) l.push(...many(6, (i) => [orb(x + Math.sin(i * 1.05) * 0.17, -0.42, z + Math.cos(i * 1.05) * 0.17, [0.11, 0.05, 0.11], ['#ff8fc4', '#ffffff', '#ff9a3c', '#c99bff'][(x > 0 ? 1 : 0) + (z > 1 ? 2 : 0)], G)]), orb(x, -0.45, z, 0.09, '#ffd23f', G));
  if (T.id === 'beach') for (const [x, z] of corner) l.push({ m: 'star', p: [x, -0.4, z], s: [0.28, 0.14, 0.28], c: '#ff7f6a', mat: S });
  if (legs) for (const s of [-1, 1]) l.push(box(s * (U - 0.6), 0.55, (GROUND - 0.4 - t) / 2, 0.24, 0.2, -(GROUND - 0.4 + t) / 2 + 0.1, shade(F, 0.86), mat), ...(foot ? [box(s * (U - 0.6), 0.3, GROUND + 0.07, 0.34, 0.95, 0.1, shade(F, 0.8), mat)] : []));
  return l;
}

/* ---------- things of our own ---------- */
const TOYS = ['#ff6b6b', '#ffb43f', '#4fc3ff', '#6fd66a', '#a884ff', '#ff8fc4'];
const OWN = {
  window: () => [box(0, 0, 0, 2.2, 0.12, 1.75, '#ffffff', W), box(0, -0.07, 0, 1.95, 0.1, 1.5, '#8fd0ff', GL), orb(0.95, -0.2, 0.75, [0.4, 0.05, 0.4], '#fff3a0', GL), ...[[-1.1, 0.4, 0.42], [-0.75, 0.55, 0.36], [-0.4, 0.38, 0.34]].map(([x, z, r]) => orb(x, -0.2, z, [r, 0.05, r * 0.72], '#ffffff', GL)), orb(-1.2, -0.17, -1.35, [1.2, 0.05, 0.72], '#8fd86a', GL), orb(0.9, -0.17, -1.45, [1.5, 0.05, 0.75], '#a4e272', GL), box(0, -0.22, 0, 0.07, 0.06, 1.55, '#ffffff', W), box(0, -0.22, 0, 2.0, 0.06, 0.07, '#ffffff', W), box(0, -0.35, -1.75, 2.4, 0.35, 0.1, '#ffffff', W), ...both((s) => [box(s * 2.15, -0.3, 0.05, 0.42, 0.16, 1.95, '#ff9ab0', S), box(s * 1.98, -0.42, -0.3, 0.2, 0.12, 1.5, '#ffb4c4', S)]), rod(0, -0.35, 2.05, 0.07, 2.8, '#d79a55', W, X)],
  books: (r) => [box(0, 0, 1.5, 1.6, 0.5, 1.5, '#d79a55', W), ...[0.55, 1.5, 2.45].flatMap((z, k) => [box(0, -0.12, z, 1.45, 0.45, 0.4, '#a8713f', W), ...many(8, (i) => { const hh = 0.24 + r() * 0.12; return i === 6 && k === 1 ? [ball(-1.2 + i * 0.35, -0.5, z - 0.18, 0.2, pick(r, TOYS))] : [box(-1.25 + i * 0.34, -0.45, z - 0.38 + hh, 0.12 + r() * 0.03, 0.18, hh, pick(r, TOYS), G, r() < 0.2 ? [1, 0.18] : undefined)]; })])],
  train: () => [box(0, 0, 0.42, 0.62, 0.36, 0.2, '#ff5b5b'), rod(0.25, 0, 0.78, 0.26, 0.42, '#4fc3ff', G, X), box(-0.4, 0, 0.95, 0.27, 0.34, 0.36, '#ffd23f'), box(-0.4, 0, 1.35, 0.34, 0.4, 0.05, '#ff5b5b'), rod(0.5, 0, 1.12, 0.08, 0.16, '#5b6b95'), ...[-0.4, 0, 0.4].flatMap((x) => both((s) => [rod(x, s * 0.38, 0.2, 0.2, 0.05, '#3a4470', G, Y)])), ...[-1.55, -2.95].flatMap((x, i) => [box(x, 0, 0.5, 0.55, 0.34, 0.26, ['#6fd66a', '#a884ff'][i]), ...many(3, (k) => [ball(x - 0.32 + k * 0.32, 0, 0.86, 0.17, TOYS[(k + i * 2) % 6])]), ...[-0.3, 0.3].flatMap((e) => both((s) => [rod(x + e, s * 0.38, 0.2, 0.18, 0.05, '#3a4470', G, Y)]))])],
  bigball: (r) => [ball(0, 0, 0.8, 0.8, '#ff6b6b'), ...many(3, (i) => [{ m: 'ring', p: [0, 0, 0.8], s: [0.64, 0.64, 0.3], c: ['#ffffff', '#ffd23f', '#4fc3ff'][i], mat: G, turn: [1, i * 1.05] }])],
  cog: () => { const l = [rod(0, 0, 0, 0.82, 0.16, '#8d99c4', MT, Y), rod(0, -0.12, 0, 0.5, 0.12, '#5b6795', MT, Y), rod(0, -0.2, 0, 0.18, 0.14, '#ffd23f', G, Y), ...many(10, (i) => { const a = (i / 10) * Math.PI * 2; return [box(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9, 0.13, 0.14, 0.16, '#8d99c4', MT, [1, -a])]; })]; return l; },
  pipes: () => [...[0, 0.55, 1.1].flatMap((x, i) => [rod(x, 0, 3.6, 0.2, 3.8, ['#ff9a5c', '#7fd0e8', '#ffd23f'][i], MT), ...[1.2, 4.4].map((z) => rod(x, 0, z, 0.27, 0.12, '#5b6795', MT))])],
  lampbig: () => [rod(0, 0, 1.4, 0.04, 1.6, '#3a4270', MT), { m: 'cone', p: [0, 0, 0], s: [0.75, 0.75, 0.34], c: '#ffb43f', mat: G }, orb(0, 0, -0.28, [0.4, 0.4, 0.26], '#fff2b8', GL)],
  nightwin: (r) => [box(0, 0, 0, 1.35, 0.1, 1.6, '#5b6795', MT), box(0, -0.06, 0, 1.2, 0.1, 1.45, '#141a4c', GL), ...many(9, () => [orb(-1.05 + r() * 2.1, -0.18, -1.2 + r() * 2.5, 0.035 + r() * 0.03, '#ffffff', GL)]), orb(0.5, -0.17, 0.75, [0.34, 0.03, 0.34], '#fff3b8', GL), box(0, -0.2, 0, 0.05, 0.05, 1.45, '#5b6795', MT), box(0, -0.2, 0, 1.2, 0.05, 0.05, '#5b6795', MT)],
  barrels: (r) => [[-0.55, 0, 0], [0.55, 0.1, 0], [0, 0.05, 1.15]].flatMap(([x, y, z], i) => [rod(x, y, z + 0.55, 0.48, 0.55, ['#ff6b6b', '#4fc3ff', '#ffd23f'][i], MT), ...[0.2, 0.9].map((q) => rod(x, y, z + q, 0.5, 0.04, '#eef2fb', MT))]),
  dials: () => [box(0, 0, 1.0, 0.9, 0.4, 1.0, '#6d7aa6', MT), box(0, -0.42, 1.25, 0.72, 0.03, 0.5, '#3a4270', G), ...many(3, (i) => [orb(-0.45 + i * 0.45, -0.46, 1.42, 0.13, ['#5dff9a', '#ffd23f', '#ff6b6b'][i], GL)]), ...many(3, (i) => [box(-0.45 + i * 0.45, -0.5, 1.02, 0.05, 0.06, 0.15, '#eef2fb', MT, [1, 0.4 - i * 0.4])]), rod(0.6, 0, 2.3, 0.1, 0.35, '#ff9a5c', MT)],
  fence: () => [...many(4, (i) => [box(-1.2 + i * 0.8, 0, 0.42, 0.07, 0.05, 0.42, '#ffffff', W)]), ...[0.35, 0.65].map((z) => box(0, 0, z, 1.4, 0.04, 0.06, '#ffffff', W))],
};
export const thing = (kind, r, pal) => (OWN[kind] || MORE[kind] || SCENERY[kind])(r, pal);

/* ---------- putting a place together ---------- */
export const poseAt = (x, y, z, a = 0) => { const c = Math.cos(a), s = Math.sin(a); return [x, y, z, c, s, 0, -s, c, 0, 0, 0, 1]; };
const LITE = { orb: 'blob', rod: 'peg', ball: 'orb', cyl: 'rod', cone: 'spike' }, lite = (q) => (LITE[q.m] && q.mat !== SW ? { ...q, m: LITE[q.m] } : q);
export const none = () => ({ big: new Big(), idx: [], wet: new Big(), wetIdx: [], alive: [] });
export function put(P, T, r, kind, x, y, z, a, k, far) {
  const parts = thing(kind, r, T.pal), pose = poseAt(x, y, z, a);
  for (const q of parts) P.big.part(P.idx, pose, far ? lite(q) : q, k);
  if (parts.moves) P.alive.push({ f: { x, y, z, rx: pose[3], ry: pose[4], rz: 0, tx: pose[6], ty: pose[7], tz: 0, nx: 0, ny: 0, nz: 1 }, k, ph: r() * 9, moves: parts.moves });
}
export function sheet(P, T, xs, ys, at, seed, sea) {
  const w = xs.length, h = ys.length, L = T.land, V = [], top = hex(L.top), top2 = hex(L.top2), i0 = P.big.n, water = hex(L.water), known = new Map();
  for (const y of ys) for (const x of xs) V.push(at(x, y));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const q = V[j * w + i], a = V[j * w + Math.max(0, i - 1)], b = V[j * w + Math.min(w - 1, i + 1)], c = V[Math.max(0, j - 1) * w + i], d = V[Math.min(h - 1, j + 1) * w + i];
    const gx = (b[2] - a[2]) / Math.max(0.05, b[0] - a[0]), gy = (d[2] - c[2]) / Math.max(0.05, d[1] - c[1]), m = Math.hypot(gx, gy, 1), t = smooth(noise(q[0] / 13, q[1] / 13, seed + 9) * 1.6 - 0.3);
    P.big.v(q, [-gx / m, -gy / m, 1 / m], [0, 1, 2].map((e) => lerp(top[e], top2[e], t)), 1, sea == null ? 5 : q[2] - sea, 3, 22);
  }
  const v = (k) => { let i = known.get(k); if (i == null) { const q = V[k]; known.set(k, (i = P.wet.v([q[0], q[1], sea], [0, 0, 1], water, 1, clamp(sea - q[2], -2, 3), 0, 23))); } return i; };
  for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) {
    const a = j * w + i, b = a + 1, c = a + w + 1, d = a + w;
    P.idx.push(i0 + a, i0 + b, i0 + c, i0 + a, i0 + c, i0 + d);
    if (sea != null && Math.min(V[a][2], V[b][2], V[c][2], V[d][2]) < sea + 0.05) { const [e, f, g, k] = [a, b, c, d].map(v); P.wetIdx.push(e, f, g, e, g, k); }
  }
}
export const spread = (a, b, n, p = 1) => Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1; return lerp(a, b, (Math.sign(u) * Math.abs(u) ** p + 1) / 2); });

/** Everything that stands in a place, with a board of w by h squares in the middle (board: null for none). */
export function buildPlace(id, { w = 12, h = 8, board = {}, seed = 5 } = {}) {
  const T = THEMES[id] || THEMES.toy, P = none(), r = rng(seed * 7919 + id.length * 131 + id.charCodeAt(0)), U = w / 2;
  if (board) for (const q of boardParts(T, w, h, board)) P.big.part(P.idx, poseAt(0, 0, 0), q);
  if (T.shape === 'room' || T.shape === 'works') return room(P, T, r, w);
  // out of doors
  const beach = T.shape === 'beach', sea = beach ? GROUND - 1.1 : null, k = seed % 97, wide = 95;
  const at = (x, y) => {
    const n = noise(x / 19, y / 19, k), m = noise(x / 6, y / 6, k + 4), away = smooth((Math.hypot(Math.max(0, Math.abs(x) - U - 1), Math.max(0, y - 3)) - 2) / 26);
    let z = GROUND - 0.02 + (m - 0.5) * 0.35 * smooth((Math.abs(y - 0.3) + Math.max(0, Math.abs(x) - U) * 0.6 - 1.2) / 2) + away * T.hills * (n * 1.7 + 0.1 + m * 0.25);
    if (beach) z -= smooth((y - 7 - n * 5) / 7) * 2.6;
    else z += smooth((y - 45) / 70) * T.hills * 1.4;
    return [x, y, z];
  };
  sheet(P, T, spread(-wide, wide, 46, 1.7), [-26, -20, -15, -12, -9.5, -7.5, -6, -4.6, -3.4, -2.4, -1.4, -0.4, 0.6, 1.8, 3.2, 4.8, 6.6, 8.6, 11, 14, 17.5, 21.5, 26, 32, 40, 50, 63, 80, 104, 140], at, k, sea);
  const high = (x, y) => at(x, y)[2], ok = (x, y) => sea == null || high(x, y) > sea + 0.35;
  const spots = [], free = (x, y, d) => spots.every(([a, b, e]) => (a - x) ** 2 + (b - y) ** 2 > (d + e) ** 2);
  const stand = (kind, x, y, s, a, far) => { spots.push([x, y, 0.75 * s]); put(P, T, r, kind, x, y, high(x, y), a ?? (r() - 0.5) * 1.2, s, far); };
  // beside the board, where you see it best: something nice on each side
  let n = 0;
  for (const [x, y, s] of [[-U - 2.6, 1.6, 1], [U + 3.4, 2.4, 1], [-U - 4.6, 4.2, 1.15], [U + 5.6, 5, 1.15], [-U - 7.4, 2.2, 1.1], [U + 8.4, 2, 1.1], [-U - 10.4, 5.5, 1.2], [U + 11.4, 6, 1.2]]) if (ok(x, y)) stand(T.mid[n++ % T.mid.length], x, y, s);
  n = 0;
  for (const [x, y, s] of [[-U - 1.5, -1.7, 0.62], [U + 2.5, -0.9, 0.6], [-U - 3.1, -0.7, 0.72], [U + 4.1, -1.9, 0.68], [-U + 1.2, -3.2, 0.5], [U - 4, -3.5, 0.5], [-U - 5.4, -2, 0.75], [U + 6.4, -1.4, 0.75], [-1.2, -4.4, 0.46], [U - 1.3, -4.6, 0.5], [-U - 1.9, -4.7, 0.55]]) stand(T.near[n++ % T.near.length], x, y, s, (r() - 0.5) * 0.7);
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 2 * lerp(16, 34, r()), y = lerp(6, 15, r()), s = lerp(0.95, 1.35, r()); if (free(x, y, s) && ok(x, y)) stand(pick(r, T.mid), x, y, s, undefined, y > 10); }
  for (let i = 0, t = 0; i < 34 && t < 200; t++) { const u = r(), y = lerp(16, 62, u), x = (r() - 0.5) * 2 * (16 + y * 0.9), s = lerp(1.3, 1.9, r()) * (1 + u * 0.5); if (free(x, y, s * 1.4) && ok(x, y)) { stand(pick(r, T.far), x, y, s, undefined, true); i++; } }
  if (beach) for (let i = 0; i < 11; i++) { const y = lerp(24, 78, r()), x = (r() - 0.5) * 2 * (16 + y * 0.8); if (high(x, y) < sea - 0.6) put(P, T, r, pick(r, T.wet), x, y, sea, (r() - 0.5) * 2.4, lerp(1.2, 1.9, r()), true); }
  if (T.peak) for (let i = 0; i < 9; i++) { const x = lerp(-120, 120, (i + 0.2 + r() * 0.6) / 9), y = 100 + r() * 30; put(P, T, r, pick(r, T.peak), x, y, high(x, 104) - 6, r() * 6, 15 + r() * 10, true); }
  for (let i = 0; i < 10; i++) { const y = 30 + r() * 40, x = (r() - 0.5) * 2 * (18 + y * 0.7); put(P, T, r, pick(r, T.air), x, y, 6 + y * lerp(0.12, 0.42, r()), (r() - 0.5) * 0.8, 1.3 + r() * 1.1, true); }
  return P;
}
/** Indoors: a playroom, or a workshop at night. */
export function room(P, T, r, w) {
  const U = w / 2, works = T.shape === 'works', B = 6.5, top = 13, add = (list, x, y, z, k = 1, a = 0) => { for (const q of list) P.big.part(P.idx, poseAt(x, y, z, a), q, k); };
  // the floor, plank by plank (or plate by plate), and the wall
  if (works) { for (let i = -9; i < 9; i++) for (let j = -7; j < 3; j++) add([box(0, 0, -0.1, 1.48, 1.48, 0.1, (i + j) % 2 ? '#3c4676' : '#434e80', MT)], i * 3 + 1.5, j * 3 + 1, GROUND); }
  else for (let i = -22; i < 22; i++) add([box(0, 0, -0.1, 0.58, 14.5, 0.1, ['#e2b27a', '#d9a76c', '#e8bb86', '#dcab70'][Math.floor(hash(i, 3, 1) * 4)], W)], i * 1.2, -7.6, GROUND);
  add([box(0, 0.1, top / 2, 30, 0.1, top / 2 + 0.2, works ? '#343d70' : '#a8d8f0', 0), box(0, -0.06, 0.32, 30, 0.06, 0.34, works ? '#232a58' : '#ffffff', works ? MT : W)], 0, B, GROUND);
  if (works) {
    for (let i = -9; i <= 9; i++) add([box(0, 0, top / 2, 0.12, 0.06, top / 2, '#2b3362', MT)], i * 2.6, B - 0.1, GROUND);
    for (const [x, z, k] of [[-U - 3.2, 6.6, 1.5], [-U - 1.0, 9.7, 1.05], [U + 2.4, 8.6, 1.7], [U + 5.4, 6.1, 1.2], [-1.5, 10.6, 1.25], [2.2, 11.0, 0.9]]) P.alive.push({ f: { x, y: B - 0.55, z: GROUND + z, rx: 1, ry: 0, rz: 0, tx: 0, ty: 1, tz: 0, nx: 0, ny: 0, nz: 1 }, k, ph: 0, moves: [{ look: OWN.cog(), pose: (t, o, f) => { const a = (t * 0.5 * (Math.round(z * 10) % 2 ? 1 : -1)) / k, c = Math.cos(a), s = Math.sin(a); o.set([f.x, f.y, f.z, c, 0, s, 0, 1, 0, -s, 0, c]); return o; } }] });
    add(OWN.pipes(), -U - 6.2, B - 0.6, GROUND); add(OWN.pipes(), U + 7.6, B - 0.6, GROUND);
    for (const x of [-U - 8.6, U + 10.6]) add(OWN.nightwin(r), x, B - 0.15, GROUND + 7.6);
    for (const [x, y, z] of [[-U - 1.7, 1.6, 9.0], [U + 1.9, 1.6, 9.2], [-U - 7, 2.6, 9.4], [U + 7.4, 2.4, 9.3]]) add(OWN.lampbig(), x, y, z + 0.6);
    add(OWN.barrels(r), -U - 2.5, 1.8, GROUND, 1.05); add(OWN.dials(), U + 3.6, 2.6, GROUND, 1.1, -0.2); add(OWN.dials(), -U - 5.4, 3.4, GROUND, 1.15, 0.25); add(OWN.barrels(r), U + 6.9, 3.2, GROUND, 1.1);
    return P;
  }
  // stars on the wallpaper, two windows, a shelf, and toys
  for (let i = -11; i <= 11; i++) for (let j = 0; j < 6; j++) { const x = i * 2.3 + (j % 2) * 1.15, z = 1.8 + j * 1.9; add([{ m: 'star', p: [0, 0, 0], s: [0.17, 0.03, 0.17], c: (i + j) % 3 ? '#c4e6f7' : '#fff3c4', mat: S }], x, B - 0.02, GROUND + z); }
  for (const x of [-U - 5.6, 0.4, U + 6.6]) add(OWN.window(), x, B - 0.1, GROUND + 9.6, 1.25);
  add([{ m: 'cyl', p: [0, 0, 0.03], s: [9.4, 5.6, 0.03], c: '#8fc7f0', mat: S }, { m: 'cyl', p: [0, 0, 0.05], s: [8.4, 4.9, 0.03], c: '#ffffff', mat: S }, { m: 'cyl', p: [0, 0, 0.07], s: [7.8, 4.45, 0.03], c: '#ffb3c6', mat: S }], 0, -0.6, GROUND);
  add(OWN.books(r), -U - 3.3, B - 1.1, GROUND, 1.25); add(OWN.books(r), U + 4.4, B - 1.1, GROUND, 1.25); add(OWN.books(r), U + 10, B - 1.1, GROUND, 1.25); add(OWN.books(r), -U - 9.4, B - 1.1, GROUND, 1.25);
  add(OWN.train(), U + 4.6, -0.5, GROUND, 0.95, -0.35); add(OWN.bigball(r), -U - 2.1, 0.8, GROUND, 0.85);
  for (const [kind, x, y, k, a] of [['bear', U + 2.3, 2.2, 1.15, -0.2], ['blocks', -U - 4.1, 1.8, 1.1, 0.3], ['drum', -U - 6.2, 0.4, 1, 0], ['robot', U + 7.2, 1.8, 1.1, -0.3], ['castle', -U - 8.8, 2.8, 1.1, 0.2], ['top', -U - 1.7, -2.3, 0.7, 0], ['crayon', U + 1.4, -3.2, 0.7, 0.6]]) put(P, T, r, kind, x, y, GROUND, a, k);
  return P;
}
/** The places in order, with what is new in each. */
export const PLACES3 = [
  { id: 'toy', name: 'Toy room', em: '🧸' }, { id: 'garden', name: 'Garden', em: '🌻' }, { id: 'beach', name: 'Beach', em: '🏖️' }, { id: 'sweets', name: 'Sweet land', em: '🍭' },
  { id: 'dino', name: 'Dino valley', em: '🦕' }, { id: 'snow', name: 'Snow', em: '⛄' }, { id: 'space', name: 'Space', em: '🚀' }, { id: 'factory', name: 'Night factory', em: '⚙️' },
];
