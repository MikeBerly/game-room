/*
 * hop3-land.js — the eight places of Fruit Hop, and the Number Road: the ground along the road, the water in the holes, the country behind it,
 * and what stands there. It is built in pieces while you run: near ones (NEAR metres) and wide ones further off (FAR).
 *
 * x is along the run, y away from you, z up. The road is 2.7 wide, round y = 0.
 *   THEMES[place]                              colours and light (as in rescue3-places.js), and what grows there
 *   nearPiece(plan, theme, i) / farPiece(...)  { land, idx, wet, wetIdx, alive }: two meshes, and the things that move.
 *                                              They come in small steps (yield), so that no picture has to wait for them
 */
import { Big } from './roll3-draw.js';
import { MAT } from './roll3-things.js';
import { SCENERY } from './roll3-props.js';
import { MORE } from './rescue3-scenery.js';
import { PLACES } from './rescue3-places.js';
import { SEA } from './hop3-sim.js';
import { rng } from './puzzles.js';

export const NEAR = 16, FAR = 48, WIDE = 1.35; // WIDE: half the road
const { gloss: G, soft: S, wood: W, swirl: SW, metal: MT, glow: GL, cloud: CL } = MAT;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
const hash = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 17.3) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, k), hash(i + 1, j, k), a), lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat(), both = (f) => [-1, 1].flatMap(f), pick = (r, l) => l[Math.floor(r() * l.length)];
export const box = (x, y, z, sx, sy, sz, c, mat = 0, turn) => ({ m: 'box', p: [x, y, z], s: [sx, sy, sz], c, mat, turn });
export const orb = (x, y, z, r, c, mat = S, more) => ({ m: 'orb', p: [x, y, z], s: Array.isArray(r) ? r : [r, r, r], c, mat, ...more });
export const rod = (x, y, z, r, l, c, mat = G, turn) => ({ m: 'rod', p: [x, y, z], s: [r, r, l], c, mat, turn });
export const spike = (x, y, z, r, l, c, mat = G, turn) => ({ m: 'spike', p: [x, y, z], s: [r, r, l], c, mat, turn });

/* ---------- things of our own ---------- */
const FRUITY = ['#ff4a40', '#ff9a1f', '#ffe14d', '#9ad14a', '#ff6fae', '#b06cff'];
/** A market stall: a counter with fruit under a striped awning (fruits: which colours). It looks to -y. */
export function stall(r, c = pick(r, ['#ff5f7a', '#3f9cff', '#35c27a', '#ffb43f', '#a06bff']), lit = false, fruits = null) {
  return [
    box(0, 0, 0.5, 1.5, 0.5, 0.5, '#fff6e6', G), ...many(6, (i) => [box(-1.25 + i * 0.5, -0.52, 0.45, 0.12, 0.03, 0.42, c, G)]), box(0, -0.05, 1.04, 1.62, 0.62, 0.06, '#c98f55', W),
    ...both((s) => [rod(s * 1.45, 0.4, 1.5, 0.05, 1.5, '#ffffff'), rod(s * 1.45, -0.5, 1.35, 0.05, 1.35, '#ffffff')]),
    ...many(7, (i) => [box(-1.35 + i * 0.45, -0.1, 2.82, 0.225, 0.78, 0.05, i % 2 ? '#ffffff' : c, G, [0, 0.2]), orb(-1.35 + i * 0.45, -0.86, 2.62, [0.225, 0.05, 0.14], i % 2 ? '#ffffff' : c, G)]),
    ...many(3, (k) => { const f = fruits ? fruits[k % fruits.length] : pick(r, FRUITY); return [box(-0.95 + k * 0.95, -0.1, 1.16, 0.42, 0.36, 0.08, '#a8713f', W), ...many(5, (i) => [orb(-1.2 + k * 0.95 + (i % 3) * 0.25, -0.2 + Math.floor(i / 3) * 0.25, 1.32 + (i > 2 ? 0.08 : 0), 0.14, f, G)])]; }),
    ...(lit ? [orb(0, -0.35, 2.35, [0.17, 0.17, 0.2], '#ffe9a0', GL)] : []),
  ];
}
const OWN = {
  stall: (r) => stall(r), nightstall: (r) => stall(r, undefined, true),
  /** An island that floats in the sky. */
  isle: (r) => { const c = pick(r, ['#8fdc6a', '#a4e272', '#ffb8e2', '#c9b8ff']); return [orb(0, 0, 0, [2.1, 1.7, 0.5], c), { m: 'rock', p: [0, 0, -1.1], s: [1.7, 1.4, 1.3], c: '#b9a48c', mat: S }, spike(0, 0, -2.5, 1.1, 1.1, '#a58f78', S, [0, Math.PI]), ...(r() < 0.6 ? [rod(0.5, 0.1, 0.9, 0.13, 0.6, '#a5713f', W), orb(0.5, 0.1, 1.9, 0.85, pick(r, ['#57c24a', '#ff8fc4', '#ffd23f']))] : [orb(-0.6, 0, 0.6, 0.4, '#ffffff', CL), orb(0.5, -0.3, 0.55, 0.25, '#ff6fae', G)])]; },
  /** Glowing stones on the wall and on the ground of the mine. */
  gems: (r) => { const [c, lite] = pick(r, [['#25c8ea', '#9df4ff'], ['#f052c0', '#ffb3ec'], ['#7fdc3c', '#d6ff9a'], ['#ffb52e', '#ffe89a'], ['#9a6bff', '#d6c2ff']]); return [[0, 0.1, 1.15, 0.36, 0], [-0.44, 0, 0.8, 0.26, -0.42], [0.46, 0.05, 0.9, 0.27, 0.36], [-0.2, -0.28, 0.5, 0.2, -0.16], [0.24, -0.26, 0.42, 0.18, 0.3], [-0.8, 0.1, 0.4, 0.17, -0.7]].map(([x, y, l, w, a], i) => ({ m: 'gem', p: [x, y, l * 0.55], s: [w, w, l], c: i % 3 === 1 ? lite : c, mat: G, turn: [1, Math.PI - a] })); },
  stalactite: (r) => { const c = pick(r, ['#6a5a94', '#5a4c84', '#7a68a8']); return many(3, (i) => { const l = [1.7, 1.1, 0.8][i]; return [spike([0, 0.75, -0.6][i], i * 0.2, -l, 0.42 - i * 0.07, l, c, S, [1, Math.PI])]; }); },
  lantern: (r) => { const c = pick(r, ['#ff8a6a', '#ffd05a', '#ff7fb8', '#7be0ff']); return [orb(0, 0, 0.36, [0.36, 0.36, 0.34], c, GL), ...many(3, (i) => [{ m: 'hoop', p: [0, 0, 0.2 + i * 0.16], s: [[0.31, 0.365, 0.31][i], [0.31, 0.365, 0.31][i], 0.06], c: '#ffffff', mat: G }]), rod(0, 0, 0.04, 0.2, 0.04, '#8a4a3a', W), rod(0, 0, 0.7, 0.16, 0.035, '#8a4a3a', W)]; },
  pot: (r) => [rod(0, 0, 0.24, 0.3, 0.24, '#ff9a6a', G), rod(0, 0, 0.47, 0.35, 0.05, '#ffb48a', G), ...many(5, (i) => [orb(Math.sin(i * 1.257) * 0.2, Math.cos(i * 1.257) * 0.2, 0.74 + (i % 2) * 0.12, 0.17, pick(r, ['#ff6fae', '#ffd23f', '#ff8a4a', '#a06bff']), G), orb(Math.sin(i * 1.257 + 0.6) * 0.24, Math.cos(i * 1.257 + 0.6) * 0.24, 0.6, 0.14, '#4fbf6a')])],
  minelamp: () => [box(0, 0, 1.6, 0.07, 0.07, 1.6, '#8a5a35', W), box(0, -0.3, 3.1, 0.06, 0.4, 0.06, '#8a5a35', W), orb(0, -0.6, 2.75, [0.16, 0.16, 0.2], '#ffd97a', GL), rod(0, -0.6, 2.98, 0.12, 0.05, '#4a4a5c', MT)],
  beams: () => [...both((s) => [box(s * 1.7, 0, 2.3, 0.16, 0.16, 2.3, '#9a6a3f', W)]), box(0, 0, 4.5, 2.1, 0.17, 0.18, '#a8743f', W), ...both((s) => [box(s * 1.25, 0, 3.95, 0.09, 0.09, 0.62, '#8a5a35', W, [1, -s * 0.8])])],
  barrow: (r) => [box(0, 0, 0.55, 0.6, 0.4, 0.25, '#8a90a4', MT), ...both((s) => [rod(s * 0.4, 0, 0.2, 0.2, 0.05, '#4a4a5c', MT, [0, Math.PI / 2])]), ...many(5, (i) => [{ m: 'gem', p: [-0.35 + (i % 3) * 0.33, (i % 2) * 0.2 - 0.1, 0.9], s: [0.15, 0.15, 0.2], c: pick(r, ['#38e8ff', '#ff6bd6', '#ffd23f']), mat: GL }])],
  crate: (r) => { const f = pick(r, FRUITY); return [box(0, 0, 0.3, 0.6, 0.42, 0.28, '#c08a50', W), box(0, -0.43, 0.32, 0.6, 0.02, 0.06, '#8a5a35', W), ...many(6, (i) => [orb(-0.36 + (i % 3) * 0.36, -0.14 + Math.floor(i / 3) * 0.3, 0.68, 0.2, f, G)])]; },
  fence: () => [...many(4, (i) => [box(-1.2 + i * 0.8, 0, 0.42, 0.07, 0.05, 0.42, '#ffffff', W)]), ...[0.35, 0.65].map((z) => box(0, 0, z, 1.4, 0.04, 0.06, '#ffffff', W))],
  cactus: () => [rod(0, 0, 0.7, 0.24, 0.65, '#4fae52'), orb(0, 0, 1.35, 0.24, '#4fae52'), rod(0.4, 0, 0.75, 0.13, 0.25, '#4fae52'), orb(0.4, 0, 1.02, 0.13, '#4fae52'), rod(0.25, 0, 0.55, 0.12, 0.2, '#4fae52', G, [1, Math.PI / 2]), orb(0, -0.05, 1.6, 0.12, '#ff6fae', G)],
  glowtree: (r) => { const c = pick(r, ['#7b5cd6', '#4a6bd0', '#a05cc4']); return [rod(0, 0, 0.8, 0.14, 0.8, '#4a3f6a', W), orb(0, 0, 2.1, [0.95, 0.95, 0.9], c), ...many(8, (i) => [orb(Math.sin(i * 0.79) * 0.9, Math.cos(i * 0.79) * 0.9, 1.7 + (i % 3) * 0.35, 0.07, pick(r, ['#ffe27a', '#ff9be6', '#8ff0ff']), GL)])]; },
};
const thing = (kind, r, pal) => (OWN[kind] || MORE[kind] || SCENERY[kind])(r, pal);

/* ---------- the places ---------- */
const make = (base, q) => ({ ...base, ...q, sky: { ...base.sky, ...q.sky }, road: { ...base.road, ...q.road }, land: q.land === null ? null : { ...base.land, ...q.land }, pal: { ...base.pal, ...q.pal } });
/**
 * front: small things between you and the road; near: behind it; mid: trees and such; far: over the water; peak: at the
 * horizon; wet: on the water; air: in the sky; hills: how high the country is; shape: 'land', 'beach', 'sky' or 'cave'.
 */
export const THEMES = {
  orchard: make(PLACES.farm, { shape: 'land', front: ['flower', 'flower', 'mushroom', 'flower'], near: ['flower', 'crate', 'flower', 'fence', 'sunflower', 'haybale'], mid: ['appletree', 'appletree', 'bush', 'appletree', 'sheep', 'appletree'], far: ['appletree', 'tree', 'appletree', 'tree', 'appletree', 'cow', 'sheep', 'appletree', 'haybale'], rare: ['windmill', 'barn', 'silo', 'barn', 'windmill'], peak: ['peakgreen'], wet: ['boat'], air: ['cloud3', 'cloud3', 'balloon'], hills: 5, dust: '#e3cda0', sunPower: 1.02, land: { top: '#74c94e', top2: '#8fd65c' } }),
  beach: make(PLACES.sea, { shape: 'beach', land: { top: '#f7e3b2', top2: '#efd497', sand: '#e9cd94', kind: 1 }, sunPower: 1.0, front: ['shell', 'starfish', 'sandcastle', 'shell'], near: ['shell', 'starfish', 'sandcastle', 'seagrass'], mid: ['palm', 'umbrella', 'palm', 'hut', 'umbrella'], far: ['palm', 'hut', 'palm', 'lighthouse', 'palm'], peak: null, wet: ['boat', 'dolphin', 'ship', 'searock', 'buoy', 'boat'], air: ['gull', 'cloud3', 'gull', 'cloud3'], hills: 3, dust: '#fff6da' }),
  jungle: make(PLACES.jungle, { shape: 'land', front: ['fern', 'bloom', 'mushroom'], near: ['fern', 'bloom', 'bigleaf', 'fern', 'mushroom'], mid: ['bigtree', 'bananas', 'palm', 'bigleaf', 'bigtree'], far: ['bigtree', 'bigtree', 'palm', 'bigtree', 'bigleaf'], rare: ['treehouse', 'ruin', 'treehouse'], peak: ['peakgreen'], wet: ['searock', 'seagrass'], air: ['parrot', 'cloud3', 'parrot'], hills: 7, dust: '#d8e0b0' }),
  dino: make(PLACES.dino, { shape: 'land', front: ['fern', 'egg', 'fern'], near: ['fern', 'egg', 'fern', 'nest', 'bone', 'mushroom'], mid: ['palm', 'fern', 'bananas', 'palm', 'bigleaf'], far: ['palm', 'fern', 'palm', 'bananas', 'palm', 'fern'], farN: 17, rare: ['longneck', 'bigvolcano', 'longneck', 'ribs', 'longneck', 'plateback'], rareN: 5, sunPower: 1.02, land: { top: '#8fcf56', top2: '#b4d968' }, peak: ['peakred'], wet: ['searock'], air: ['flyer', 'cloud3', 'flyer'], hills: 6, dust: '#f3dfae' }),
  snow: make(PLACES.snow, { shape: 'land', sunPower: 0.86, land: { top: '#e9f2ff', top2: '#dbe8fb' }, front: ['pine', 'iceberg', 'snowman', 'pine'], near: ['pine', 'snowman', 'sledge', 'pine'], mid: ['bigpine', 'pine', 'bigpine', 'igloo', 'bigpine'], far: ['bigpine', 'bigpine', 'pine', 'bigpine'], rare: ['lodge', 'igloo', 'lodge'], peak: ['peaksnow'], wet: ['floe', 'penguin', 'floe'], air: ['cloud3'], hills: 7, dust: '#ffffff' }),
  market: make(PLACES.town, {
    shape: 'land', sky: { top: '#141a4c', mid: '#8a58b0', low: '#3a2f78', stars: true }, sun: [0.3, -0.55, 0.75], sunColor: '#ffe0d0', sunPower: 0.92, up: '#b4acf4', upPower: 0.66, down: '#8a5cae', downPower: 0.6, fog: 0.0085,
    road: { style: 9, a: '#e8c8a8', b: '#d8b090', side: '#8a6a9c', under: '#4a3f78', edge: '#ffd47a' }, land: { top: '#8a80c4', top2: '#9a90d0', rock: '#6a5f9c', sand: '#8a80c4', water: '#3a5fc0', kind: 4 }, pal: { wall: '#ffd9a0', rock: '#5a4f8c', hot: '#ff6a7a' },
    front: ['lantern', 'pot', 'lantern', 'crate'], near: ['crate', 'lamppost', 'pot', 'bench', 'lantern'], mid: ['nightstall', 'nightstall', 'glowtree', 'nightstall'], far: ['home', 'shop', 'glowtree', 'home', 'glowtree', 'flats'], peak: null, wet: null, air: [], hills: 2, dust: '#f0e0f0', lights: true,
  }),
  clouds: make(PLACES.numbers, {
    shape: 'sky', sky: { top: '#4f9bff', mid: '#ffe6f4', low: '#ffd0e8' }, road: { style: 5, a: '#ffffff', b: '#ffffff', side: '#e8dcff', under: '#d8c8f8', edge: '#ffffff' }, land: null, sunColor: '#fff2e0', fog: 0.0075,
    front: [], near: [], mid: [], far: [], peak: null, wet: null, air: ['isle', 'cloud3', 'isle', 'cloud3', 'balloon', 'cloud3'], hills: 0, dust: '#ffffff',
  }),
  mine: make(PLACES.lava, {
    shape: 'cave', sky: { top: '#0c0a24', mid: '#2a1c4c', low: '#120c30', stars: true }, sun: [0.25, -0.55, 0.8], sunColor: '#ffe2c0', sunPower: 0.95, up: '#a890e0', upPower: 0.6, down: '#6a4a8c', downPower: 0.6, fog: 0.012,
    road: { style: 6, a: '#8a76a8', b: '#6f5c90', side: '#4f3f70', under: '#3a2e58', edge: '#b49ce0' }, land: { top: '#6a5a90', top2: '#5a4a80', rock: '#4a3c70', sand: '#5fd8d0', water: '#38c8d8', wet: 2, kind: 3 }, pal: { rock: '#5a4a80' },
    front: ['gems', 'gems', 'barrow'], near: ['gems', 'minelamp', 'gems', 'barrow', 'gems'], mid: ['beams', 'gems', 'gems', 'beams'], far: [], peak: null, wet: null, air: [], hills: 0, dust: '#b8a8e0',
  }),
  numbers: make(PLACES.numbers, {
    shape: 'land', front: ['flower', 'dice', 'flower'], near: ['dice', 'pencil', 'ladybird', 'flower', 'dice'], mid: ['numblock', 'abacus', 'pencil', 'numblock', 'candytree'], far: ['numblock', 'candytree', 'candytree', 'abacus', 'pencil', 'numblock'],
    rare: ['abacus', 'numblock', 'abacus'], peak: ['peakpastel'], wet: ['buoy'], air: ['numball', 'cloud3', 'numball'], hills: 4, dust: '#ffffff',
  }),
};
for (const [id, t] of Object.entries(THEMES)) t.id = id;

/* ---------- the ground ---------- */
/** The road in metres: pieces { a, b, z0, z1 }, and the holes between them. */
export class Plan {
  constructor(road) { this.road = road; this.n = 0; this.F = []; this.H = []; this.read(); }
  /** Reads what was laid since. */
  read() {
    const { road, F, H } = this;
    // (the last piece may still grow)
    if (F.length) { const q = road.floor[F.length - 1]; F[F.length - 1].b = road.X(q.b); }
    for (let i = F.length; i < road.floor.length; i++) {
      const q = road.floor[i], p = { a: road.X(q.a), b: road.X(q.b), z0: q.z0, z1: q.z1 }, was = F[i - 1];
      if (was && p.a - was.b > 0.3) H.push({ a: was.b, b: p.a, z0: was.z1, z1: p.z0 });
      F.push(p);
    }
  }
  near(list, x) { let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].b < x) lo = m + 1; else hi = m; } return lo; }
  /** How high the road is (over a hole: in between). */
  z(x) {
    const F = this.F, f = F[Math.min(F.length - 1, this.near(F, x))], was = F[Math.max(0, this.near(F, x) - 1)];
    if (x >= f.a) return x > f.b ? f.z1 : lerp(f.z0, f.z1, clamp((x - f.a) / (f.b - f.a), 0, 1));
    return lerp(was.z1, f.z0, clamp((x - was.b) / Math.max(0.01, f.a - was.b), 0, 1));
  }
  /** The hole at x, or null. */
  hole(x, more = 0) { const H = this.H; if (!H.length) return null; const h = H[this.near(H, x - more)]; return h && x > h.a - more && x < h.b + more ? h : null; }
  /** The holes between two places. */
  holes(a, b) { const H = this.H, l = []; for (let i = H.length ? this.near(H, a) : 0; i < H.length && H[i].a < b; i++) if (H[i].b > a) l.push(H[i]); return l; }
}
const poseAt = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [x, y, z, c, s, 0, -s, c, 0, 0, 0, 1]; };
const LITE = { orb: 'blob', rod: 'peg', ball: 'orb', cyl: 'rod', cone: 'spike' }, lite = (q) => (LITE[q.m] && q.mat !== SW ? { ...q, m: LITE[q.m] } : q);
/** One piece: two meshes to fill, and what moves. */
const piece = () => ({ land: new Big(), idx: [], wet: new Big(), wetIdx: [], alive: [] });
/** Stands something somewhere. Small far things are made of fewer corners. */
function put(P, T, r, kind, x, y, z, a, k, far) {
  const parts = thing(kind, r, T.pal), pose = poseAt(x, y, z, a);
  for (const q of parts) P.land.part(P.idx, pose, far ? lite(q) : q, k);
  if (parts.moves) P.alive.push({ x, y, k, f: { x, y, z, rx: pose[3], ry: pose[4], rz: 0, tx: pose[6], ty: pose[7], tz: 0, nx: 0, ny: 0, nz: 1 }, ph: r() * 9, moves: parts.moves.map((m) => ({ look: far ? m.look.map(lite) : m.look, pose: m.pose })) });
}
/** A sheet of ground over lines of x and y, and water where it is low enough. at(i, j) → [x, y, z] */
function sheet(P, T, xs, ys, at, seed) {
  const w = xs.length, h = ys.length, L = T.land, V = [], top = hex(L.top), top2 = hex(L.top2 || L.top), i0 = P.land.n, water = hex(L.water), at0 = new Map();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) V.push(at(xs[i], ys[j]));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const q = V[j * w + i], a = V[j * w + Math.max(0, i - 1)], b = V[j * w + Math.min(w - 1, i + 1)], c = V[Math.max(0, j - 1) * w + i], d = V[Math.min(h - 1, j + 1) * w + i];
    const gx = (b[2] - a[2]) / Math.max(0.05, b[0] - a[0]), gy = (d[2] - c[2]) / Math.max(0.05, d[1] - c[1]), m = Math.hypot(gx, gy, 1), t = smooth(noise(q[0] / 13, q[1] / 13, seed + 9) * 1.6 - 0.3);
    P.land.v(q, [-gx / m, -gy / m, 1 / m], [0, 1, 2].map((e) => lerp(top[e], top2[e], t)), 1, q[2] - SEA, 3, 22);
  }
  const v = (k) => { let i = at0.get(k); if (i == null) { const q = V[k]; at0.set(k, (i = P.wet.v([q[0], q[1], SEA], [0, 0, 1], water, 1, clamp(SEA - q[2], -2, 3), 0, 23))); } return i; };
  for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) {
    const a = j * w + i, b = a + 1, c = a + w + 1, d = a + w, z = [a, b, c, d].map((k) => V[k][2]);
    if (Math.abs(z[0] - z[2]) < Math.abs(z[1] - z[3])) P.idx.push(i0 + a, i0 + b, i0 + c, i0 + a, i0 + c, i0 + d); else P.idx.push(i0 + a, i0 + b, i0 + d, i0 + b, i0 + c, i0 + d);
    if (Math.min(...z) < SEA + 0.05) { const [e, f, g, k] = [a, b, c, d].map(v); P.wetIdx.push(e, f, g, e, g, k); }
  }
}
/** The road itself, and its edge. */
function ribbon(P, T, plan, x0, x1) {
  const R = T.road, top = hex(R.a), side = hex(R.side), hw = WIDE, a = hw / 16, L = P.land, sky = T.shape === 'sky', deep = sky ? 0.42 : 0.22;
  const quad = (p, q, r, s) => P.idx.push(p, q, r, p, r, s);
  for (const f of plan.F) {
    if (f.b <= x0 || f.a >= x1) continue;
    const u0 = Math.max(f.a, x0), u1 = Math.min(f.b, x1), z = (x) => lerp(f.z0, f.z1, clamp((x - f.a) / (f.b - f.a), 0, 1)), n = Math.max(1, Math.ceil((u1 - u0) / 4)), tilt = (f.z1 - f.z0) / (f.b - f.a), N = [-tilt, 0, 1];
    for (let i = 0; i < n; i++) {
      const a0 = lerp(u0, u1, i / n), a1 = lerp(u0, u1, (i + 1) / n), za = z(a0) + 0.02, zb = z(a1) + 0.02;
      quad(L.v([a0, -hw, za], N, top, a, -hw, a0, 1), L.v([a1, -hw, zb], N, top, a, -hw, a1, 1), L.v([a1, hw, zb], N, top, a, hw, a1, 1), L.v([a0, hw, za], N, top, a, hw, a0, 1));
      quad(L.v([a0, -hw, za - deep], [0, -1, 0], side, 1, a0, 0, S), L.v([a1, -hw, zb - deep], [0, -1, 0], side, 1, a1, 0, S), L.v([a1, -hw, zb], [0, -1, 0], side, 1, a1, 1, S), L.v([a0, -hw, za], [0, -1, 0], side, 1, a0, 1, S));
    }
    for (const [x, s] of [[f.a, -1], [f.b, 1]]) if (x > x0 && x <= x1 && plan.hole(x + s * 0.2)) { const e = z(x) + 0.02; quad(...[[-hw, e - deep], [hw, e - deep], [hw, e], [-hw, e]].map(([y, q]) => L.v([x, y, q], [s, 0, 0], side, 1, y, q, S))); }
  }
}

/** The ground along the road from i * NEAR on. */
export function* nearPiece(plan, T, i, seed = 1) {
  const P = piece(), x0 = i * NEAR, x1 = x0 + NEAR, r = rng((seed * 7919 + i * 104729) >>> 0), k = seed % 97, hl = plan.holes(x0 - 3, x1 + 3), sea = T.shape === 'beach', cave = T.shape === 'cave';
  ribbon(P, T, plan, x0, x1);
  yield;
  const fl = plan.road.flat, flat = (x) => !!fl && x > fl[0] && x < fl[1]; // (where the café stands)
  const free = (x, m = 0.8) => !plan.hole(x, m), high = (x) => plan.z(x);
  if (T.shape === 'sky') { // puffs of cloud hold the road up
    for (const f of plan.F) for (let x = Math.max(f.a, x0) + 0.35; x < Math.min(f.b, x1); x += 1.05) if (x >= x0) for (const s of [-1, 1]) { const q = 0.62 + r() * 0.42, z = high(x); P.land.part(P.idx, poseAt(x + r() * 0.3, s * (1 + r() * 0.35), z - 0.42 - q * 0.42, 0), orb(0, 0, 0, [q * 1.25, q, q * 0.8], pick(r, ['#ffffff', '#fff2fa', '#f0f4ff']), CL)); }
    return P;
  }
  // lines close to the edges of a hole, so that its banks are steep
  const xs = [], edge = hl.flatMap((h) => [h.a - 0.02, h.a + 0.32, h.b - 0.32, h.b + 0.02]);
  for (let x = x0; x <= x1 + 1e-6; x += 1) if (x === x0 || x === x1 || edge.every((e) => Math.abs(e - x) > 0.3)) xs.push(x);
  xs.push(...edge.filter((e) => e > x0 + 0.02 && e < x1 - 0.02));
  xs.sort((a, b) => a - b);
  const ys = sea ? [-15, -11, -8.4, -7, -6, -5, -4, -3, -2.2, -WIDE, WIDE, 2.2, 3.2, 4.4, 5.6, 6.8, 8, 9.4] : cave ? [-11, -7.5, -6, -4.6, -3.4, -2.4, -WIDE, WIDE, 2.3, 3.4, 4.6, 5.8, 6.8, 7.5, 8, 8.6, 9.4] : [-12, -8, -6.4, -5, -3.8, -2.8, -2, -WIDE, WIDE, 2, 2.9, 4, 5.2, 6.4, 7.6, 8.6, 9.4];
  const wob = (x, y) => { const off = smooth((Math.abs(y) - WIDE) / 1.6); if (!off) return 0; let d = 0; for (const h of hl) { const q = Math.min(Math.abs(x - h.a), Math.abs(x - h.b)); if (x > h.a - 1.6 && x < h.b + 1.6) d += (noise(y * 0.42, h.a * 0.31, k) - 0.5) * 2 * smooth(1 - q / 2.6) * Math.min(1.1, (h.b - h.a) * 0.4 + 0.4); } return d * off; };
  const at = (x, y) => {
    const base = high(x) - 0.03, e = Math.abs(y) - WIDE, n = noise(x * 0.33, y * 0.33, k) * (flat(x) ? 0.12 : 1);
    let z = base;
    if (e > 0) {
      if (cave) z = base + smooth(e / 3) * (n - 0.45) * 0.5 + (y > 0 ? smooth((y - 6.2) / 2.2) * (8.5 + n * 4) : 0);
      else if (y > 0) z = base + smooth(e / 4) * (n * 0.9 - 0.12) - smooth((y - (sea ? 4.2 : 6.4) - n * 1.2) / (sea ? 3.4 : 2.6)) * (base - SEA + 1.7);
      else z = base - Math.min(e, 5) * 0.05 + smooth(e / 3) * (n - 0.5) * 0.3 - (sea ? smooth((-y - 4.3 - n * 1.4) / 3) * (base - SEA + 1.6) : 0);
    } else z = base - 0.05;
    const h = plan.hole(x);
    if (h && !(cave && y > 5.6)) z = Math.min(z, lerp(z, SEA - 0.75 - n * 0.3, clamp(Math.min(x - h.a, h.b - x) / 0.3, 0, 1)));
    return [x + wob(x, y), y, z];
  };
  sheet(P, T, xs, ys, at, k);
  yield;
  // what stands there
  const R = plan.road, home = R.end == null ? 1e9 : R.X(R.end), stage = (x, y) => (flat(x) && y > 0) || (y < 0 && ((x > -4 && x < 4.4) || (x > home - 1.5 && x < home + 9))); // (nothing in front of those who talk to you)
  const on = function* (kinds, step, lo, hi, k0, k1, a) { if (!kinds?.length) return; for (let x = x0 + step * r(); x < x1; x += step * (0.7 + r() * 0.6)) { const y = lerp(lo, hi, r()), q = lerp(k0, k1, r()); if (!free(x, 1.1 * q + 0.3) || stage(x, y)) continue; const z = at(x, y)[2]; if (z < SEA + 0.35) continue; put(P, T, r, pick(r, kinds), x, y, z - 0.05, a ?? (r() - 0.5) * 0.9, q); yield; } };
  yield* on(T.front, 3.4, -4.6, -2.5, 0.34, 0.5);
  yield* on(T.near, 3.1, 2.3, 3.1, 0.6, 0.85);
  yield* on(T.mid, 4.6, sea ? 3.6 : 4.8, sea ? 4.6 : 6.6, 0.95, 1.25, T.lights ? 0 : undefined);
  if (cave) for (let q = 0; q < 7; q++) { const x = lerp(x0, x1, r()), y = lerp(7, 8.4, r()), z = at(x, y)[2]; put(P, T, r, 'gems', x, y - 0.2, z, (r() - 0.5) * 2, 0.9 + r() * 0.8); yield; }
  if (cave) for (let q = 0; q < 4; q++) { put(P, T, r, 'stalactite', lerp(x0, x1, (q + r()) / 4), 5.2 + r() * 1.6, 9.6 + r() * 1.4, 0, 0.8 + r() * 0.9); yield; }
  if (T.lights) for (let x = x0; x < x1 - 0.1; x += 8) for (let q = 0; q <= 10 && !flat(x) && !flat(x + 8); q++) { const u = q / 10; P.land.part(P.idx, poseAt(x + u * 8, 2.9, 4.5 - Math.sin(u * Math.PI) * 1.1 + high(x) * 0.5, 0), q % 10 ? orb(0, 0, 0, [0.15, 0.15, 0.19], FRUITY[q % 6], GL) : rod(0, 0, -2, 0.05, 2.1, '#4a4474', MT)); if (q < 10) P.land.part(P.idx, poseAt(x + u * 8 + 0.4, 2.9, 4.66 - Math.sin((u + 0.05) * Math.PI) * 1.1 + high(x) * 0.5, 0), box(0, 0, 0, 0.42, 0.012, 0.012, '#2a2650', 0, [1, Math.cos((u + 0.05) * Math.PI) * 0.42])); }
  return P;
}
/** The country behind, from i * FAR on. */
export function* farPiece(plan, T, i, seed = 1) {
  const P = piece(), x0 = i * FAR, x1 = x0 + FAR, r = rng((seed * 6151 + i * 24593 + 17) >>> 0), k = (seed % 89) + 3, sky = T.shape === 'sky', H = T.hills || 0;
  if (T.shape === 'cave') return P;
  if (!sky) {
    const xs = Array.from({ length: 13 }, (_, q) => x0 + q * 4), ys = [9.4, 11, 13, 15, 17.5, 21, 26, 32, 40, 50, 63, 80, 104, 140], sea = T.shape === 'beach';
    const at = (x, y) => {
      const n = noise(x / 19, y / 19, k), m = noise(x / 7.5, y / 7.5, k + 4), shore = sea ? 24 + noise(x / 26, 1, k) * 40 : 13.4 + noise(x / 11, 2, k) * 3;
      let z = lerp(SEA - 1.7, SEA + 0.75 + m * 0.6, smooth((y - shore) / 3.4));
      z += H * smooth((y - shore - 3) / 34) * (n * 1.5 + m * 0.35 - 0.3) + (sea ? 0 : smooth((y - 55) / 60) * H * 0.9);
      if (sea) { const isle = smooth((noise(x / 21, y / 24, k + 7) - 0.6) / 0.16); z = lerp(SEA - 1.7, z + 0.3, isle * smooth((y - 20) / 8) * smooth((100 - y) / 20)); }
      return [x, y, z];
    };
    sheet(P, T, xs, ys, at, k);
    yield;
    const h = (x, y) => at(x, y)[2], taken = [];
    const place = function* (kinds, n, lo, hi, k0, k1, wet) { if (!kinds?.length) return; for (let q = 0, t = 0; q < n && t < n * 6; t++) { const x = lerp(x0 + 1, x1 - 1, r()), u = r(), y = lerp(lo, hi, u * u * 0.6 + u * 0.4), z = h(x, y), s = lerp(k0, k1, r()) * (1 + (y - lo) / 90); if ((wet ? z > SEA - 0.7 : z < SEA + 0.5) || taken.some(([a, b, c]) => (a - x) ** 2 + (b - y) ** 2 < (c + s * 1.5) ** 2)) continue; taken.push([x, y, s * 1.5]); put(P, T, r, pick(r, kinds), x, y, wet ? SEA : z - 0.08, T.lights ? (r() - 0.5) * 0.3 : (r() - 0.5) * 2, s, y > 20); q++; yield; } };
    yield* place(T.rare, T.rareN || 4, 18, 58, 1.25, 1.6);
    yield* place(T.far, T.farN || (sea ? 16 : 23), 15, 62, 1.2, 1.7);
    yield* place(T.wet, sea ? 9 : 2, 10.5, sea ? 58 : 14, 0.9, 1.3, true);
    if (T.peak) for (let q = 0; q < 2; q++) { const x = lerp(x0, x1, (q + 0.2 + r() * 0.6) / 2), y = 112 + r() * 24; put(P, T, r, pick(r, T.peak), x, y, h(x, 104) - 5, r() * 6, 15 + r() * 9, true); yield; }
  }
  const flying = [];
  for (let q = 0; T.air?.length && q < (sky ? 9 : 3); q++) { const kind = T.air[Math.floor(r() * T.air.length)], y = sky ? 9 + r() * 46 : 16 + r() * 34, x = lerp(x0, x1, r()); if (!sky && flying.some((e) => Math.abs(e - x) < 11)) continue; flying.push(x); put(P, T, r, kind, x, y, sky ? (r() - 0.42) * (9 + y * 0.32) : 9 + r() * 9, (r() - 0.5) * 0.8, (kind === 'cloud3' ? 1.3 : 1) * (0.9 + r() * 0.7) * (1 + y / 60), true); yield; }
  return P;
}
