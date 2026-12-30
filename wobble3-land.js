/*
 * wobble3-land.js — the places of the Wobble Bridge: a river with a high bank on each side, and what stands behind it. Built
 * once as meshes, from the same skies, trees and houses as Marble Run (marble3-land.js), so they cost nothing to draw.
 *
 *   buildRiver(id)   { big, idx, wet, wetIdx, alive } for the place, as buildPlace gives them
 * x to the right along the bridge, y away from you, z up. The bridge lies at z = TOP from x = -5.2 to 5.2.
 */
import { THEMES as BASE, make, put, poseAt, none, sheet, spread, room, GROUND } from './marble3-land.js';
import { MAT } from './roll3-things.js';
import { rng } from './puzzles.js';
import { shade, clamp, lerp, smooth, many } from './marble3-looks.js';

const { gloss: G, soft: S, wood: W, glow: GL, metal: MT, swirl: SW } = MAT;
export const TOP = -0.9, SEA = -3.15, EDGE = 5.45, STEP = 0.8; // STEP: how high the place is where they wait for the others, behind
const LAWN = -2.35;
const box = (x, y, z, sx, sy, sz, c, mat = S, turn) => ({ m: 'box', p: [x, y, z], s: [sx, sy, sz], c, mat, turn });
const orb = (x, y, z, r, c, mat = S) => ({ m: 'orb', p: [x, y, z], s: Array.isArray(r) ? r : [r, r, r], c, mat });
const rod = (x, y, z, r, l, c, mat = G, turn) => ({ m: 'cyl', p: [x, y, z], s: [r, r, l], c, mat, turn });
const hash = (i, k) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, h = (a, b) => hash(a + b * 57.3, k), a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), b); };

/* ---------- the places ---------- */
/** bank: top, soil, and how it is made; water; on: what floats on the water */
export const THEMES = {
  ...BASE,
  mill: make({ shape: 'land', dots: '#6a5cff', sky: { top: '#6f8fe8', mid: '#ffe2b8', low: '#ffc79a' }, sunColor: '#ffe9c8', land: { top: '#b9cf52', top2: '#e6c65a', rock: '#b98a5c', sand: '#e6cc94' }, near: ['sunflower', 'flower', 'sunflower', 'mushroom'], mid: ['windmill', 'sunflower', 'haybale', 'fence', 'kite', 'sunflower'], far: ['windmill', 'silo', 'haybale', 'tree', 'windmill', 'barn'], peak: ['peakgreen'], air: ['balloon', 'cloud3', 'kite'], hills: 3.6, friend: 'goat' }),
};
for (const [id, t] of Object.entries(THEMES)) if (!t.id) t.id = id;
export const BANK = {
  garden: { top: '#7fd05a', soil: '#c99663', water: '#3f9fe6', on: 'lily' },
  beach: { top: '#f3dca4', soil: '#d9b27a', water: '#25aadf', on: 'buoys' },
  sweets: { top: '#ff9fcb', soil: '#a8683f', water: '#6fc6f2', on: 'sprinkles', drip: true, mat: G },
  toy: { top: '#ffd05a', soil: '#e88a4a', water: '#58bdf2', on: 'ducks', blocks: true, mat: G },
  dino: { top: '#8fd05c', soil: '#b98a5c', water: '#35a9c4', on: 'lily', rough: true },
  snow: { top: '#f6fbff', soil: '#9cc4ea', water: '#4f9fd8', on: 'floes', mat: S },
  mill: { top: '#bcd052', soil: '#b9855a', water: '#4a9ad6', on: 'leaves' },
  space: { top: '#b4a8dc', soil: '#7a6cb4', water: '#5b46c8', on: 'glow', rough: true },
};

/** One bank, round the middle of its near edge: s = -1 left, 1 right. */
function bank(id, s) {
  const B = BANK[id], m = B.mat ?? S, w = 6, cx = s * w, l = [], h = (TOP - SEA) / 2 + 0.5, lite = (k) => shade(B.top, k), dark = (k) => shade(B.soil, k);
  l.push(box(cx, 0.1, -h - 0.12, w, 2.3, h, B.soil, m), box(cx, 0.1, -0.1, w + 0.08, 2.42, 0.14, B.top, m));
  // the step behind, where they wait for the others
  l.push(box(cx + s * 0.35, 3.75, STEP / 2 - 0.1, w, 1.35, STEP / 2 + 0.06, B.soil, m), box(cx + s * 0.35, 3.75, STEP - 0.12, w + 0.06, 1.45, 0.14, B.top, m));
  if (B.blocks) { // big toy blocks
    for (let i = 0; i < 6; i++) l.push(box(s * (0.98 + i * 1.98), -2.24, -0.98, 0.9, 0.06, 0.78, ['#ff6b6b', '#4fc3ff', '#6fd66a', '#a884ff', '#ffb43f', '#ff8fc4'][i], G), ...(i % 2 ? [orb(s * (0.98 + i * 1.98), -2.34, -0.98, [0.42, 0.05, 0.42], '#ffffff', G)] : [{ m: 'star', p: [s * (0.98 + i * 1.98), -2.34, -0.98], s: [0.5, 0.06, 0.5], c: '#ffffff', mat: G }]));
    for (let j = 0; j < 2; j++) l.push(box(-s * 0.02, -1.0 + j * 2.1, -0.98, 0.06, 0.9, 0.78, ['#a884ff', '#6fd66a'][j], G));
  } else {
    // icing, grass or snow hangs over the edge
    const n = 17;
    for (let i = 0; i < n; i++) { const x = s * (0.15 + i * 0.72), d = B.drip ? 0.3 + 0.42 * hash(i, 3) : 0.2 + 0.12 * hash(i, 3); l.push(orb(x, -2.3, -0.16 - d * 0.45, [0.42, 0.17, d], lite(0.95 + 0.1 * hash(i, 5)), m)); }
    for (let i = 0; i < 9; i++) { const y = -2.1 + i * 0.52, d = B.drip ? 0.28 + 0.4 * hash(i, 8) : 0.2 + 0.12 * hash(i, 8); l.push(orb(-s * 0.02, y, -0.16 - d * 0.45, [0.17, 0.32, d], lite(0.95 + 0.1 * hash(i, 9)), m)); }
    for (let i = 0; i < 14; i++) l.push(orb(s * (0.4 + i * 0.86), -2.2, -0.75 - hash(i, 11) * 1.3, [0.2 + 0.2 * hash(i, 12), 0.1, 0.14 + 0.1 * hash(i, 13)], B.drip ? '#7a4526' : dark(0.86 + 0.24 * hash(i, 14)), m));
    for (let i = 0; i < 5; i++) l.push(orb(s * 0.02, -1.7 + i * 0.9, -0.8 - hash(i, 21) * 1.2, [0.1, 0.24, 0.17], dark(0.86 + 0.2 * hash(i, 22)), m));
    if (B.drip) for (let i = 0; i < 26; i++) l.push(orb(s * (0.2 + hash(i, 31) * 11), -2.0 + hash(i, 32) * 4.1, 0.05, [0.09, 0.045, 0.03], ['#ffffff', '#ffd23f', '#7a5cf0', '#5cd6c0'][i % 4], G));
    if (B.rough) for (let i = 0; i < 7; i++) l.push(orb(s * (0.6 + i * 1.6), -2.1, -2.15, [0.6, 0.4, 0.42], dark(0.8 + 0.16 * hash(i, 41)), m));
  }
  // two posts where the bridge begins
  for (const y of [-1.25, 1.25]) l.push(rod(s * 0.32, y, 0.45, 0.13, 0.5, '#fff4dc', G), orb(s * 0.32, y, 1.02, 0.2, '#ffd23f', G));
  return l;
}
/** What floats on the river, in front. */
function floating(id, on) {
  const l = [], at = (i, k) => hash(i, k), spots = [[-6.3, -5.4], [-4.7, -3.9], [-2.9, -6.4], [3.1, -6.1], [4.9, -4.0], [6.4, -5.6], [-3.6, 3.4], [2.6, 4.2], [-1.0, 5.0], [0.6, -7.2]];
  spots.forEach(([x, y], i) => {
    if (on === 'lily') l.push([x, y, [rod(0, 0, 0, 0.46, 0.03, '#4fb457', S), rod(0.3, 0.3, 0, 0.3, 0.028, '#63c46a', S), ...(i % 2 ? [orb(0, 0, 0.1, [0.17, 0.17, 0.12], '#ff9fd0', G), orb(0, 0, 0.18, 0.07, '#fff3a0', G)] : [])]]);
    else if (on === 'buoys') { if (i % 3 === 0) l.push([x, y, [orb(0, 0, 0.05, [0.3, 0.3, 0.26], '#ff6b5a', G), rod(0, 0, 0.08, 0.31, 0.05, '#ffffff', G), rod(0, 0, 0.4, 0.04, 0.16, '#ffffff', G)]]); else l.push([x, y, [orb(0, 0, -0.1, [0.5, 0.34, 0.2], '#c8a878', S), orb(0.3, 0.1, -0.1, [0.3, 0.26, 0.2], '#b8986a', S)]]); }
    else if (on === 'sprinkles') l.push([x, y, i % 2 ? [{ m: 'ring', p: [0, 0, 0.1], s: [0.42, 0.42, 0.6], c: ['#ff8fc4', '#ffd23f', '#8be0b0'][i % 3], mat: G }] : [orb(0, 0, 0.02, [0.36, 0.3, 0.18], '#ffffff', S), orb(0.2, 0.1, 0.06, [0.22, 0.2, 0.16], '#ffe3f1', S)]]);
    else if (on === 'ducks') { if (i % 2) l.push([x, y, [orb(0, 0, 0.12, [0.34, 0.26, 0.22], '#ffd23f', G), orb(0.2, -0.02, 0.42, 0.19, '#ffd23f', G), orb(0.4, -0.02, 0.4, [0.1, 0.08, 0.05], '#ff8a3a', G), orb(0.26, -0.18, 0.47, 0.035, '#23253f', G)]]); else l.push([x, y, [{ m: 'ring', p: [0, 0, 0.08], s: [0.4, 0.4, 0.6], c: at(i, 1) > 0.5 ? '#ff8fc4' : '#8be07a', mat: G }]]); }
    else if (on === 'floes') l.push([x, y, [rod(0, 0, 0, 0.62 + 0.3 * at(i, 1), 0.09, '#f4faff', S), rod(0.4, 0.2, 0, 0.4, 0.08, '#e6f3ff', S)]]);
    else if (on === 'leaves') l.push([x, y, [orb(0, 0, 0.02, [0.24, 0.13, 0.03], ['#ff9a3c', '#ffd23f', '#e8604a'][i % 3], G), orb(0.4, 0.3, 0.02, [0.17, 0.1, 0.03], ['#ffd23f', '#e8604a', '#ff9a3c'][i % 3], G)]]);
    else l.push([x, y, [orb(0, 0, 0.0, [0.5, 0.42, 0.24], '#8f80cc', S), orb(0.05, 0, 0.18, [0.1, 0.1, 0.16], ['#7dffe0', '#ffe27a', '#ff9ff0'][i % 3], GL)]]);
  });
  return l;
}

/** The big round things of the scenery are near here: they get a few more corners. */
const round = (P) => { const part = P.big.part; P.big.part = function (idx, pose, q, k = 1) { const big = (Math.max(q.s[0], q.s[2]) * k > 0.6); return part.call(this, idx, pose, big && q.m === 'orb' ? { ...q, m: 'bead' } : big && q.m === 'rod' && q.s[0] * k > 0.5 ? { ...q, m: 'cyl' } : q, k); }; return P; };
/** The whole place. */
export function buildRiver(id, seed = 7) {
  const T = THEMES[id] || THEMES.garden, B = BANK[id] || BANK.garden, P = round(none()), r = rng(seed * 7919 + id.length * 131 + id.charCodeAt(0));
  const add = (parts, x, y, z, k = 1, a = 0) => { for (const q of parts) P.big.part(P.idx, poseAt(x, y, z, a), q, k); };
  for (const s of [-1, 1]) add(bank(id, s), s * EDGE, 0, TOP);
  for (const [x, y, parts] of floating(id, B.on)) add(parts, x, y, SEA + 0.02);
  if (T.shape === 'room') { // indoors it is a paddling pool
    const Q = room(round(none()), T, r, 17);
    Q.wetIdx = []; Q.wet = P.wet;
    for (const q of [...bank(id, -1).map((e) => [e, -1]), ...bank(id, 1).map((e) => [e, 1])]) Q.big.part(Q.idx, poseAt(q[1] * EDGE, 0, TOP), q[0], 1);
    for (const [x, y, parts] of floating(id, B.on)) for (const e of parts) Q.big.part(Q.idx, poseAt(x, y, SEA + 0.02), e, 1);
    const xs = spread(-16, 16, 16), ys = [-15, -12, -9, -6, -4, -2, 0, 2, 4.2];
    sheet(Q, { land: { top: '#9ad8f7', top2: '#8acdf2', water: B.water } }, xs, ys, (x, y) => [x, y, SEA - 0.9], 3, SEA);
    for (const [z, c] of [[SEA - 0.1, '#ff8fc4'], [SEA + 0.16, '#ffffff'], [SEA + 0.42, '#ff8fc4']]) Q.big.part(Q.idx, poseAt(0, 4.35, z), rod(0, 0, 0, 0.17, 16, c, G, [1, Math.PI / 2]), 1);
    return Q;
  }
  const beach = T.shape === 'beach', wide = 95, k = seed;
  const at = (x, y) => {
    const ax = Math.abs(x), n = noise(x / 19, y / 19, k), m = noise(x / 6, y / 6, k + 4), away = smooth((Math.hypot(Math.max(0, ax - 10), Math.max(0, y - 9)) - 2) / 26);
    const side = smooth((ax - 5.75) / 0.5) * smooth((y + 2.0) / 0.4), back = smooth((y - 7.0 - 0.5 * Math.sin(x * 0.5)) / 1.2), dry = Math.max(side, back);
    let land = lerp(TOP - 0.3, LAWN, smooth((y - 5) / 6)) + (m - 0.5) * 0.3 * smooth((y - 7) / 4) + away * T.hills * (n * 1.7 + 0.1 + m * 0.25);
    if (beach) land -= smooth((y - 13 - n * 5) / 7) * 3.2; else land += smooth((y - 45) / 70) * T.hills * 1.4;
    return [x, y, lerp(SEA - 1.5, land, dry)];
  };
  const side = [5.75, 5.95, 6.15, 6.4, 7.2, 8.4, 10, 12, 14.5, 18, 23, 29, 37, 47, 60, 76, wide], xs = [...side.map((v) => -v).reverse(), -5.2, -3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9, 5.2, ...side];
  sheet(P, { land: { ...T.land, water: B.water } }, xs, [-26, -19, -14, -10, -7, -4.5, -2.6, -2.1, -1.8, -1.5, 0.5, 2.5, 4.5, 6, 6.8, 7.3, 7.8, 8.3, 8.9, 9.8, 11.5, 14, 17.5, 21.5, 26, 32, 40, 50, 63, 80, 104, 140], at, k, SEA);
  const high = (x, y) => at(x, y)[2], ok = (x, y) => high(x, y) > SEA + 0.4, spots = [], free = (x, y, d) => spots.every(([a, b, e]) => (a - x) ** 2 + (b - y) ** 2 > (d + e) ** 2);
  const stand = (kind, x, y, s, a, far) => { spots.push([x, y, 0.75 * s]); put(P, T, r, kind, x, y, high(x, y), a ?? (r() - 0.5) * 1.2, s, far); };
  // on the far shore, where you see it best
  let n = 0;
  for (const [x, y, s] of [[-3.4, 11.5, 1.05], [4.4, 11.8, 1.05], [-8.6, 10.4, 1.15], [9.6, 10.6, 1.15], [0.6, 14.5, 1.15], [-13, 11, 1.2], [14, 11.6, 1.2]]) if (ok(x, y)) stand(T.mid[n++ % T.mid.length], x, y, s);
  n = 0;
  for (const [x, y, s] of [[-1.6, 9.3, 0.62], [1.9, 9.2, 0.62], [-5.6, 9.2, 0.68], [6.4, 9.3, 0.68], [-10.6, 8.2, 0.72], [11.6, 8.4, 0.72]]) if (ok(x, y)) stand(T.near[n++ % T.near.length], x, y, s, (r() - 0.5) * 0.7);
  for (const s of [-1, 1]) for (const [x, y, k2] of [[2.4, 5.6, 0.62], [5.8, 5.7, 0.7]]) put(P, T, r, T.near[n++ % T.near.length], s * (EDGE + x), y, TOP - 0.25, (r() - 0.5) * 0.7, k2);
  for (let i = 0; i < 26; i++) { const y = lerp(13, 22, r()), x = (r() - 0.5) * 2 * lerp(14, 32, r()), s = lerp(0.95, 1.35, r()); if (free(x, y, s) && ok(x, y)) stand(T.mid[Math.floor(r() * T.mid.length)], x, y, s, undefined, y > 15); }
  for (let i = 0, t = 0; i < 34 && t < 200; t++) { const u = r(), y = lerp(22, 66, u), x = (r() - 0.5) * 2 * (16 + y * 0.9), s = lerp(1.3, 1.9, r()) * (1 + u * 0.5); if (free(x, y, s * 1.4) && ok(x, y)) { stand(T.far[Math.floor(r() * T.far.length)], x, y, s, undefined, true); i++; } }
  if (beach) for (let i = 0; i < 12; i++) { const y = lerp(30, 84, r()), x = (r() - 0.5) * 2 * (16 + y * 0.8); if (high(x, y) < SEA - 0.6) put(P, T, r, T.wet[Math.floor(r() * T.wet.length)], x, y, SEA, (r() - 0.5) * 2.4, lerp(1.2, 1.9, r()), true); }
  if (T.peak) for (let i = 0; i < 9; i++) { const x = lerp(-120, 120, (i + 0.2 + r() * 0.6) / 9), y = 104 + r() * 30; put(P, T, r, T.peak[Math.floor(r() * T.peak.length)], x, y, high(x, 104) - 6, r() * 6, 15 + r() * 10, true); }
  for (let i = 0; i < 10; i++) { const y = 34 + r() * 40, x = (r() - 0.5) * 2 * (18 + y * 0.7); put(P, T, r, T.air[Math.floor(r() * T.air.length)], x, y, 6 + y * lerp(0.1, 0.36, r()), (r() - 0.5) * 0.8, 1.3 + r() * 1.1, true); }
  return P;
}
export { GROUND, clamp, many, MT, W, SW };
