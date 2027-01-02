/*
 * roll3-props.js — the scenery beside and under the 3D roads of Roll Along: floating islands with trees, toys, sweets,
 * robots, planets and dinosaurs, clouds below, and pillars that hold the road up. None of it can be touched.
 *
 * Each piece of scenery is a list of parts (as in roll3-things.js), standing on its own middle, about a ball high.
 */
import { frame, clamp } from './roll3-road.js';
import { MAT } from './roll3-things.js';

const G = MAT.gloss, S = MAT.soft, W = MAT.wood, SW = MAT.swirl, MT = MAT.metal;
const b = (x, y, z, sx, sy, sz, c, mat = 0, turn) => ({ m: 'box', p: [x, y, z], s: [sx, sy, sz], c, mat, turn });
const o = (x, y, z, r, c, mat = S) => ({ m: 'orb', p: [x, y, z], s: Array.isArray(r) ? r : [r, r, r], c, mat });
const rod = (x, y, z, r, l, c, mat = 0, turn) => ({ m: 'rod', p: [x, y, z], s: [r, r, l], c, mat, turn });
const cone = (x, y, z, r, l, c, mat = 0, turn) => ({ m: 'spike', p: [x, y, z], s: [r, r, l], c, mat, turn });
const ring = (x, y, z, r, c, mat = G, turn, k = 1) => ({ m: 'hoop', p: [x, y, z], s: [r, r, r * k], c, mat, turn });
const X = [1, Math.PI / 2], Y = [0, Math.PI / 2];
const pick = (r, list) => list[Math.floor(r() * list.length)];

/** Every kind of scenery: (random, the level's colours) → parts. */
export const SCENERY = {
  tree: (r) => { const c = pick(r, ['#57c24a', '#6fd156', '#43ad5c']); return [rod(0, 0, 0.5, 0.18, 0.55, '#a5713f', W), o(0, 0, 1.75, [0.95, 0.95, 1], c), o(0.45, 0.2, 1.35, 0.6, c), o(-0.45, -0.1, 1.45, 0.62, c)]; },
  bush: (r) => { const c = pick(r, ['#57c24a', '#7bd86a']); return [o(0, 0, 0.35, 0.6, c), o(0.5, 0.1, 0.25, 0.42, c), o(-0.45, 0, 0.28, 0.45, c)]; },
  flower: (r) => { const c = pick(r, ['#ff6fae', '#ffd23f', '#ff8a4a', '#a06bff']); return [rod(0, 0, 0.45, 0.06, 0.5, '#43ad5c'), ...[0, 1, 2, 3, 4].map((i) => o(Math.sin(i * 1.257) * 0.28, -0.02, 1.05 + Math.cos(i * 1.257) * 0.28, [0.2, 0.1, 0.2], c, G)), o(0, -0.05, 1.05, [0.17, 0.13, 0.17], '#fff2a8', G)]; },
  mushroom: (r) => { const c = pick(r, ['#ff5a5a', '#ff8fc4', '#8a5cff']); return [rod(0, 0, 0.45, 0.28, 0.5, '#fff3dc'), o(0, 0, 1.05, [0.85, 0.85, 0.55], c, G), o(0.35, -0.5, 1.3, 0.14, '#fff', G), o(-0.35, -0.45, 1.25, 0.12, '#fff', G), o(0.02, -0.25, 1.52, 0.13, '#fff', G)]; },
  // toys
  blocks: (r) => { const C = ['#ff5b5b', '#ffc93c', '#3fa7ff', '#35c27a', '#ff8fc4'], q = Math.floor(r() * 5), c = (i) => C[(q + i) % 5], cube = (x, y, z, k, i) => [b(x, y, z, k, k, k, c(i), G), b(x, y, z, k * 1.02, k * 0.72, k * 0.72, '#fff7e8'), b(x, y, z, k * 0.72, k * 1.02, k * 0.72, '#fff7e8'), b(x, y - k * 1.03, z, k * 0.34, 0.02, k * 0.42, c(i + 1), G)]; return [...cube(-0.6, 0, 0.55, 0.55, 0), ...cube(0.62, 0.1, 0.55, 0.55, 1), ...cube(0.05, 0.05, 1.66, 0.55, 2)]; },
  crayon: (r) => { const c = pick(r, ['#ff5b5b', '#3fa7ff', '#35c27a', '#ffc93c', '#a06bff']); return [rod(0, 0, 1.3, 0.34, 1.3, c, G), rod(0, 0, 1.2, 0.36, 0.75, '#fff7e8'), cone(0, 0, 2.95, 0.3, 0.38, c, G)]; },
  bear: (r) => { const c = pick(r, ['#b9793f', '#d79a5b', '#8f5a35']), l = '#f0cf9f'; return [o(0, 0, 0.75, [0.7, 0.6, 0.75], c), o(0, -0.42, 0.72, [0.42, 0.25, 0.48], l), o(0, -0.05, 1.8, [0.62, 0.55, 0.56], c), o(-0.46, 0, 2.27, 0.22, c), o(0.46, 0, 2.27, 0.22, c), o(0, -0.52, 1.68, [0.27, 0.18, 0.2], l), o(0, -0.7, 1.75, 0.08, '#3a2418', G), o(-0.22, -0.52, 1.95, 0.07, '#22140c', G), o(0.22, -0.52, 1.95, 0.07, '#22140c', G), o(-0.72, -0.2, 0.95, [0.2, 0.25, 0.42], c), o(0.72, -0.2, 0.95, [0.2, 0.25, 0.42], c), o(-0.36, -0.55, 0.18, [0.24, 0.4, 0.22], c), o(0.36, -0.55, 0.18, [0.24, 0.4, 0.22], c)]; },
  house: (r) => { const c = pick(r, ['#ffe08a', '#bfe6ff', '#ffc6d9', '#cdf2b8']), t = pick(r, ['#ff6b4a', '#3f8cff', '#8a5cff']); return [b(0, 0, 0.8, 1, 0.8, 0.8, c), { m: 'roof', p: [0, 0, 2.05], s: [1.25, 1.05, 0.5], c: t, mat: 0 }, b(0, -0.82, 0.45, 0.24, 0.04, 0.42, t, G), b(-0.6, -0.82, 0.95, 0.2, 0.04, 0.2, '#ffffff', G), b(0.6, -0.82, 0.95, 0.2, 0.04, 0.2, '#ffffff', G)]; },
  castle: (r, p) => { const c = p?.wall || '#fff2d9', t = p?.hot || '#ff6b4a', tw = (x, y, h) => [rod(x, y, h / 2, 0.55, h / 2, c), cone(x, y, h + 0.55, 0.72, 0.6, t, G), rod(x, y, h + 1.5, 0.04, 0.4, '#8a93a8'), b(x + 0.25, y, h + 1.72, 0.24, 0.02, 0.15, '#ffd23f', G)]; return [b(0, 0, 0.9, 1.7, 1.2, 0.9, c), b(0, -1.22, 0.55, 0.42, 0.05, 0.55, '#8a5a35', W), ...tw(-1.7, -1.1, 2.6), ...tw(1.7, -1.1, 2.6), ...tw(0, 0.4, 3.5)]; },
  drum: () => [rod(0, 0, 0.6, 0.85, 0.5, '#ff5b5b', G), rod(0, 0, 1.12, 0.9, 0.08, '#fff7e8', G), rod(0, 0, 0.1, 0.9, 0.08, '#fff7e8', G), ring(0, 0, 0.6, 0.8, '#ffd23f', G, null, 0.4)],
  robot: (r) => { const c = pick(r, ['#7cc8ff', '#ffb43f', '#9be15d', '#ff8fc4']); return [b(0, 0, 1.05, 0.6, 0.42, 0.55, c, G), b(0, 0, 2.05, 0.48, 0.4, 0.36, c, G), o(-0.18, -0.41, 2.1, 0.12, '#fff', G), o(0.18, -0.41, 2.1, 0.12, '#fff', G), o(-0.18, -0.52, 2.1, 0.055, '#1d2142', G), o(0.18, -0.52, 2.1, 0.055, '#1d2142', G), b(0, -0.42, 1.88, 0.2, 0.02, 0.04, '#1d2142'), rod(0, 0, 2.6, 0.04, 0.2, '#8a93a8'), o(0, 0, 2.86, 0.13, '#ff5b5b', G), b(-0.28, 0, 0.25, 0.17, 0.26, 0.26, '#8a93a8', MT), b(0.28, 0, 0.25, 0.17, 0.26, 0.26, '#8a93a8', MT), rod(-0.78, 0, 1.1, 0.12, 0.42, '#8a93a8', MT), rod(0.78, 0, 1.1, 0.12, 0.42, '#8a93a8', MT), b(0, -0.44, 1.12, 0.28, 0.02, 0.22, '#fff7e8', G)]; },
  top: (r) => { const c = pick(r, ['#ff5b5b', '#3fa7ff', '#a06bff']); return [cone(0, 0, 0.45, 0.7, 0.45, c, G, [0, Math.PI]), rod(0, 0, 1, 0.72, 0.12, '#ffd23f', G), o(0, 0, 1.12, [0.66, 0.66, 0.3], c, G), rod(0, 0, 1.6, 0.07, 0.35, '#8a93a8')]; },
  ferris: () => { const C = ['#ff5b5b', '#ffc93c', '#3fa7ff', '#35c27a', '#ff8fc4', '#a06bff', '#ff8a4a', '#57c8ff']; return [b(-0.8, 0, 1.3, 0.12, 0.14, 1.6, '#fff2d9', 0, [1, 0.42]), b(0.8, 0, 1.3, 0.12, 0.14, 1.6, '#fff2d9', 0, [1, -0.42]), ring(0, 0, 2.9, 2.1, '#fff2d9', G, Y, 0.35), o(0, 0, 2.9, 0.3, '#ff5b5b', G), ...C.flatMap((c, i) => { const a = (i / 8) * Math.PI * 2; return [b(Math.sin(a) * 1.05, 0, 2.9 + Math.cos(a) * 1.05, 0.05, 0.05, 1.05, '#fff2d9', 0, [1, a]), o(Math.sin(a) * 2.15, 0, 2.7 + Math.cos(a) * 2.15, [0.36, 0.36, 0.32], c, G)]; })]; },
  kite: (r) => { const c = pick(r, ['#ff5b5b', '#3fa7ff', '#ffc93c']); return [b(0, 0, 0, 0.8, 0.04, 0.8, c, G, [1, Math.PI / 4]), b(0, -0.03, 0, 0.04, 0.03, 1.12, '#ffffff'), b(0, -0.03, 0, 1.12, 0.03, 0.04, '#ffffff'), ...[0, 1, 2, 3].flatMap((i) => [-1, 1].map((d) => b(Math.sin(i * 1.4) * 0.2 + d * 0.13, 0, -1.4 - i * 0.45, 0.13, 0.03, 0.09, i % 2 ? '#ffffff' : c, G, [1, d * 0.4])))]; },
  balloon: (r) => { const c = pick(r, ['#ff5b5b', '#3fa7ff', '#ffc93c', '#a06bff', '#35c27a']); return [o(0, 0, 0, [0.8, 0.8, 0.95], c, G), cone(0, 0, -1, 0.14, 0.12, c, G), rod(0, 0, -2.2, 0.02, 1.1, '#ffffff')]; },
  rainbow: () => ['#ff5f5f', '#ffb13f', '#ffe14d', '#4fd46a', '#3fa7ff', '#a06bff'].map((c, i) => ring(0, 0, 0, 3.4 - i * 0.3, c, G, Y, 0.35)),
  // sweets
  lollipop: (r) => { const c = pick(r, ['#ff5fa2', '#57c8ff', '#8dd94a', '#ffb13f', '#a06bff']); return [rod(0, 0, 1.1, 0.09, 1.1, '#fff8ef'), rod(0, 0, 2.75, 0.85, 0.2, c, SW, Y)]; },
  cane: () => [rod(0, 0, 1.3, 0.2, 1.3, '#ff4d6d', SW), ring(0.45, 0, 2.6, 0.45, '#ff4d6d', SW, Y, 0.75)],
  icecream: (r) => { const C = ['#ffd6e8', '#fff3cf', '#c9f2d0', '#8a5a3a'], q = Math.floor(r() * 4); return [cone(0, 0, 0.95, 0.62, 0.95, '#e3a55a', W, [0, Math.PI]), o(0, 0, 2.05, 0.74, C[q], G), o(0, 0, 2.85, 0.56, C[(q + 1) % 4], G), o(0, 0, 3.45, 0.16, '#ff3b4e', G)]; },
  cupcake: (r) => { const c = pick(r, ['#ff9ccf', '#fff3f8', '#b8e6ff', '#c7a6ff']); return [cone(0, 0, 0.3, 0.95, 1.6, pick(r, ['#ffb13f', '#57c8ff', '#ff6b9d']), 0, [0, Math.PI]), o(0, 0, 1.05, [1, 1, 0.45], c, G), o(0, 0, 1.45, [0.72, 0.72, 0.4], c, G), o(0, 0, 1.8, [0.4, 0.4, 0.34], c, G), o(0, 0, 2.15, 0.17, '#ff3b4e', G)]; },
  gumdrop: (r) => [o(0, 0, 0.2, [0.8, 0.8, 0.95], pick(r, ['#ff5fa2', '#8dd94a', '#ffb13f', '#a06bff', '#57c8ff']), G)],
  donut: (r) => [ring(0, 0, 1.15, 0.9, '#d99a5b', G, Y, 1.05), ring(0, -0.09, 1.15, 0.9, pick(r, ['#ff8fc4', '#7a4a2e', '#8fdcff']), G, Y, 0.85)],
  cake: () => [rod(0, 0, 0.55, 1.5, 0.55, '#ffe0b8'), rod(0, 0, 1.12, 1.56, 0.14, '#ff8fc4', G), rod(0, 0, 1.65, 1.08, 0.45, '#fff3dc'), rod(0, 0, 2.12, 1.14, 0.13, '#8a5638', G), rod(0, 0, 2.55, 0.68, 0.36, '#ffe0b8'), rod(0, 0, 2.92, 0.74, 0.12, '#ffffff', G), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => o(Math.sin(i * 0.785) * 1.35, Math.cos(i * 0.785) * 1.35, 1.35, 0.17, i % 2 ? '#ff3b4e' : '#ffd84a', G)), ...[-0.3, 0.3].map((x) => rod(x, 0, 3.3, 0.07, 0.3, '#57c8ff', G)), ...[-0.3, 0.3].map((x) => o(x, 0, 3.75, [0.09, 0.09, 0.16], '#ffb43f', MAT.glow))],
  cookie: () => [rod(0, 0, 1, 1, 0.2, '#d9a15e', 0, Y), ...[[0.3, 1.3], [-0.4, 1.2], [0.1, 0.7], [-0.35, 0.6], [0.5, 0.8]].map(([x, z]) => o(x, -0.2, z, 0.13, '#5a3420', G))],
  // snow
  pine: (r) => { const c = pick(r, ['#2f8f63', '#3aa06b', '#2a7d63']); return [rod(0, 0, 0.35, 0.2, 0.4, '#8a5a35', W), ...[[1.05, 1.1, 0.75], [1.75, 0.85, 0.65], [2.4, 0.6, 0.6]].flatMap(([z, q, l]) => [cone(0, 0, z, q, l, c, S), cone(0, 0, z + l * 0.52, q * 0.52, l * 0.52, '#ffffff', S)])]; },
  snowman: () => [o(0, 0, 0.6, 0.75, '#ffffff'), o(0, 0, 1.6, 0.55, '#ffffff'), o(0, 0, 2.4, 0.42, '#ffffff'), cone(0, -0.55, 2.4, 0.09, 0.24, '#ff8a2a', G, [0, Math.PI / 2]), o(-0.15, -0.38, 2.52, 0.06, '#1d2142', G), o(0.15, -0.38, 2.52, 0.06, '#1d2142', G), rod(0, 0, 2.02, 0.44, 0.1, '#ff4d5e'), rod(0, 0, 2.8, 0.5, 0.04, '#2b3050'), rod(0, 0, 3.05, 0.32, 0.26, '#2b3050'), o(0, -0.52, 1.75, 0.06, '#1d2142', G), o(0, -0.55, 1.5, 0.06, '#1d2142', G)],
  penguin: () => [o(0, 0, 0.75, [0.55, 0.5, 0.8], '#2b3354'), o(0, -0.18, 0.68, [0.42, 0.38, 0.65], '#ffffff'), o(0, -0.05, 1.62, 0.42, '#2b3354'), o(-0.15, -0.36, 1.68, 0.1, '#ffffff', G), o(0.15, -0.36, 1.68, 0.1, '#ffffff', G), o(-0.15, -0.44, 1.68, 0.05, '#1d2142', G), o(0.15, -0.44, 1.68, 0.05, '#1d2142', G), cone(0, -0.52, 1.55, 0.1, 0.16, '#ffab2e', G, [0, Math.PI / 2]), o(-0.25, -0.35, 0.05, [0.2, 0.3, 0.08], '#ffab2e', G), o(0.25, -0.35, 0.05, [0.2, 0.3, 0.08], '#ffab2e', G), o(-0.58, 0, 0.85, [0.1, 0.22, 0.45], '#2b3354'), o(0.58, 0, 0.85, [0.1, 0.22, 0.45], '#2b3354')],
  iceberg: (r) => { const k = 0.8 + r() * 0.7; return [{ m: 'rock', p: [0, 0, k * 0.7], s: [1.1, 1, 1.3 * k], c: '#c5ecff', mat: G }, { m: 'rock', p: [0.9, 0.3, 0.35], s: [0.6, 0.6, 0.7], c: '#e6f8ff', mat: G }]; },
  cabin: () => [b(0, 0, 0.75, 1.1, 0.9, 0.75, '#a8713f', W), { m: 'roof', p: [0, 0, 1.95], s: [1.4, 1.2, 0.55], c: '#ffffff', mat: S }, b(0, -0.92, 0.5, 0.28, 0.04, 0.48, '#7d4a30', G), b(-0.65, -0.92, 0.9, 0.22, 0.04, 0.22, '#ffe9a0', MAT.glow), b(0.65, -0.92, 0.9, 0.22, 0.04, 0.22, '#ffe9a0', MAT.glow), rod(0.7, 0.3, 2.5, 0.2, 0.5, '#c65a4a')],
  igloo: () => [o(0, 0, 0.1, [1.3, 1.3, 1.15], '#eef9ff'), rod(0, -1.2, 0.35, 0.55, 0.45, '#dff3ff', 0, Y), rod(0, -1.62, 0.35, 0.4, 0.06, '#33507a', 0, Y)],
  // the factory
  gear: (r) => { const c = pick(r, ['#ffb43f', '#8a93a8', '#e0703a', '#5f9fd0']), n = 9; return [rod(0, 0, 1.4, 1.05, 0.2, c, MT, Y), rod(0, -0.05, 1.4, 0.4, 0.24, '#4a5068', MT, Y), ...Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return b(Math.sin(a) * 1.15, 0, 1.4 + Math.cos(a) * 1.15, 0.2, 0.2, 0.24, c, MT, [1, a]); })]; },
  chimney: () => [rod(0, 0, 1.7, 0.5, 1.7, '#c65a4a'), rod(0, 0, 3.3, 0.6, 0.14, '#ffe9c9'), rod(0, 0, 2.5, 0.52, 0.12, '#ffe9c9'), o(0.1, 0, 4, 0.5, '#ffffff'), o(0.5, 0, 4.6, 0.62, '#ffffff'), o(1.1, 0, 5.3, 0.72, '#ffffff')],
  crate: (r) => [b(0, 0, 0.6, 0.6, 0.6, 0.6, '#d9a15e', W), b(0, 0, 0.6, 0.63, 0.5, 0.1, '#a5713f', W), b(0, 0, 0.6, 0.5, 0.63, 0.1, '#a5713f', W), ...(r() < 0.6 ? [b(0.2, 0.1, 1.65, 0.45, 0.45, 0.45, '#7cc8ff', G)] : [])],
  tank: (r) => { const c = pick(r, ['#5fc3e0', '#ff9a4a', '#8bd36a']); return [rod(0, 0, 1.2, 0.85, 1, c, MT), o(0, 0, 2.2, [0.85, 0.85, 0.4], c, MT), rod(0, 0, 0.5, 0.88, 0.07, '#ffe14d', G), rod(0.85, 0, 1.6, 0.12, 0.9, '#8a93a8', MT)]; },
  lamp: () => [rod(0, 0, 1.4, 0.08, 1.4, '#4a5068', MT), o(0, 0, 2.95, 0.3, '#fff2a0', MAT.glow)],
  arm: () => [rod(0, 0, 0.25, 0.7, 0.25, '#ffb43f', G), b(0, 0, 1.2, 0.2, 0.2, 0.9, '#ff8a2a', G, [1, 0.35]), o(0.32, 0, 2.05, 0.3, '#4a5068', MT), b(0.95, 0, 2.35, 0.75, 0.16, 0.16, '#ff8a2a', G, [1, 0.4]), o(1.65, 0, 2.62, 0.22, '#4a5068', MT), b(1.7, 0, 2.2, 0.06, 0.16, 0.3, '#8a93a8', MT)],
  // space
  planet: (r) => { const [c, q] = pick(r, [['#ff9a4a', '#ffe0a0'], ['#57c8ff', '#d6f3ff'], ['#ff6bb5', '#ffd0e8'], ['#8dd94a', '#e8ffd0'], ['#a06bff', '#e0d0ff']]); return [{ m: 'ball', p: [0, 0, 0], s: [1, 1, 1], c, mat: S }, { m: 'hoop', p: [0, 0, 0], s: [1.65, 1.65, 0.12], c: q, mat: G, turn: [0, 0.4] }]; },
  moonlet: (r) => [{ m: 'ball', p: [0, 0, 0], s: [1, 1, 1], c: pick(r, ['#c9cfe0', '#e8c9a0', '#9fb8e8']), mat: S }],
  asteroid: () => [{ m: 'rock', p: [0, 0, 0], s: [1, 1, 0.85], c: '#8d84a8', mat: S }],
  crystal: (r) => { const c = pick(r, ['#38e8ff', '#ff6bd6', '#8dff5a', '#ffd23f']); return [[0, 0, 1.1, 0.36, 0], [0.5, 0.1, 0.75, 0.25, 0.4], [-0.45, 0, 0.8, 0.27, -0.35]].map(([x, y, l, q, a]) => ({ m: 'gem', p: [x, y, l], s: [q, q, l], c, mat: G, turn: [1, a] })); },
  saucer: (r) => { const c = pick(r, ['#9be15d', '#ff8fc4', '#7cc8ff']); return [o(0, 0, 0, [1.4, 1.4, 0.32], '#b8c0d4', MT), o(0, 0, 0.25, [0.7, 0.7, 0.6], c, G), ...[0, 1, 2, 3, 4, 5].map((i) => o(Math.sin(i * 1.047) * 1.1, Math.cos(i * 1.047) * 1.1, -0.1, 0.13, '#fff2a0', MAT.glow))]; },
  rocket: () => [rod(0, 0, 1.6, 0.55, 1.1, '#ffffff', G), cone(0, 0, 3.2, 0.55, 0.6, '#ff5b5b', G), rod(0, 0, 0.42, 0.42, 0.14, '#4a5068', MT), o(0, -0.5, 1.95, [0.24, 0.12, 0.24], '#57c8ff', G), ...[0, 2.09, 4.19].map((a) => b(Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0.75, 0.08, 0.35, 0.45, '#ff5b5b', G, [2, -a])), cone(0, 0, -0.15, 0.34, 0.5, '#ffb43f', MAT.glow, [0, Math.PI])],
  dome: () => [rod(0, 0, 0.2, 1.4, 0.2, '#8f9ad8', MT), o(0, 0, 0.35, [1.2, 1.2, 1.05], '#9fe8ff', G), rod(0, 0, 1.55, 0.05, 0.5, '#c9d2ff'), o(0, 0, 2.1, 0.14, '#ff4fb0', MAT.glow), rod(0, -1.15, 0.45, 0.4, 0.3, '#5b6bff', G, Y)],
  star: () => [{ m: 'star', p: [0, 0, 0], s: [1, 1, 1], c: '#ffd84a', mat: MAT.glow }],
  // long ago
  palm: () => [...[0, 1, 2, 3, 4].map((i) => rod(i * i * 0.05, 0, 0.35 + i * 0.62, 0.22 - i * 0.02, 0.36, i % 2 ? '#a9743f' : '#bd8650', W, [1, i * 0.09])), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.9; return { m: 'orb', p: [0.95 + Math.sin(a) * 0.9, Math.cos(a) * 0.9, 3.25], s: [0.3, 0.95, 0.1], c: i % 2 ? '#4fc25a' : '#3aa84e', mat: S, turn: [2, -a] }; }), o(0.85, -0.25, 3, 0.2, '#8a5a35'), o(1.15, 0.1, 2.98, 0.2, '#8a5a35')],
  longneck: (r) => { const c = pick(r, ['#5fc77a', '#58b8e0', '#b58ae8', '#ffa552']), l = '#fff3cf'; return [o(0, 0, 1.35, [1.35, 0.85, 0.85], c), o(0, -0.35, 1.15, [1, 0.6, 0.6], l), ...[[-0.7, -0.4], [0.7, -0.4], [-0.7, 0.4], [0.7, 0.4]].map(([x, y]) => rod(x, y, 0.45, 0.25, 0.5, c, S)), ...[0, 1, 2, 3, 4].map((i) => o(1.1 + i * 0.2, 0, 1.75 + i * 0.52, 0.42 - i * 0.03, c)), o(2.2, 0, 4.2, [0.55, 0.36, 0.34], c), o(2.4, -0.3, 4.32, 0.09, '#1d2142', G), ...[0, 1, 2, 3].map((i) => o(-1.3 - i * 0.42, 0, 1.2 - i * 0.18, 0.4 - i * 0.08, c)), ...[[-0.4, 1.95], [0.3, 2.05], [0, 1.7]].map(([x, z]) => o(x, -0.6, z - 0.2, [0.16, 0.12, 0.16], '#ffffff'))]; },
  threehorn: (r) => { const c = pick(r, ['#ff9a5a', '#e8c04a', '#7cb8ff']), l = '#fff3cf'; return [o(0, 0, 0.95, [1.15, 0.75, 0.72], c), ...[[-0.6, -0.35], [0.5, -0.35], [-0.6, 0.35], [0.5, 0.35]].map(([x, y]) => rod(x, y, 0.32, 0.22, 0.34, c, S)), o(1.35, 0, 1.2, [0.55, 0.46, 0.46], c), { m: 'orb', p: [0.98, 0, 1.55], s: [0.16, 0.85, 0.75], c: l, mat: S }, cone(1.7, -0.22, 1.75, 0.09, 0.32, '#fffbe8', G, [1, 0.6]), cone(1.7, 0.22, 1.75, 0.09, 0.32, '#fffbe8', G, [1, 0.6]), cone(1.92, 0, 1.4, 0.08, 0.18, '#fffbe8', G, [1, 0.7]), o(1.6, -0.38, 1.35, 0.08, '#1d2142', G), ...[0, 1, 2].map((i) => o(-1.1 - i * 0.35, 0, 0.8 - i * 0.12, 0.32 - i * 0.08, c))]; },
  plateback: (r) => { const c = pick(r, ['#8fc95a', '#5fb8c0', '#d98a5a']), p = pick(r, ['#ff9a4a', '#ffd23f', '#ff7a8a']); return [o(0, 0, 1, [1.35, 0.72, 0.85], c), ...[[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]].map(([x, y]) => rod(x, y, 0.32, 0.23, 0.36, c, S)), o(1.5, 0, 0.8, [0.5, 0.32, 0.3], c), o(1.75, -0.26, 0.92, 0.07, '#1d2142', G), ...[-0.95, -0.45, 0.05, 0.55, 1].map((x, i) => ({ m: 'gem', p: [x, 0, 1.95 - Math.abs(i - 2) * 0.17], s: [0.36, 0.1, 0.5], c: p, mat: G })), ...[0, 1, 2].map((i) => o(-1.4 - i * 0.4, 0, 0.9 - i * 0.1, 0.36 - i * 0.09, c)), cone(-2.4, 0, 0.95, 0.07, 0.25, '#fffbe8', G, [1, -0.8])]; },
  flyer: (r) => { const c = pick(r, ['#ff9a6a', '#8ab8ff', '#c79aff']); return [o(0, 0, 0, [0.32, 0.7, 0.28], c), o(0, 0.85, 0.12, [0.17, 0.42, 0.17], c), cone(0, 1.45, 0.1, 0.1, 0.35, '#ffd23f', G, [0, -Math.PI / 2]), cone(0, 0.5, 0.35, 0.1, 0.32, c, G, [0, 0.7]), b(-1.05, 0, 0.12, 0.85, 0.34, 0.04, c, 0, [1, 0.18]), b(1.05, 0, 0.12, 0.85, 0.34, 0.04, c, 0, [1, -0.18])]; },
  egg: (r) => { const c = pick(r, ['#fff3cf', '#d6f3ff', '#ffe0ee']), q = pick(r, ['#5fc77a', '#ff8a5a', '#8a5cff']); return [o(0, 0, 0.75, [0.62, 0.62, 0.82], c, G), o(0.2, -0.52, 0.9, [0.14, 0.08, 0.14], q, G), o(-0.25, -0.5, 0.6, [0.12, 0.08, 0.12], q, G), o(0.05, -0.46, 1.2, [0.11, 0.08, 0.1], q, G), o(0.36, -0.42, 0.5, [0.1, 0.08, 0.1], q, G)]; },
  // dragons
  spire: (r) => { const c = pick(r, ['#5d5080', '#6a5b90', '#4f4370']); return [{ m: 'rock', p: [0, 0, 0.9], s: [0.9, 0.85, 1.5], c, mat: S }, cone(0.1, 0, 2.5, 0.62, 1.5, c, S), cone(-0.6, 0.1, 1.2, 0.4, 1.0, c, S), cone(0.65, -0.1, 0.95, 0.34, 0.8, c, S), o(0.25, -0.62, 0.9, [0.12, 0.08, 0.3], '#ff8a2a', MAT.glow)]; },
  torch: () => [rod(0, 0, 0.8, 0.11, 0.8, '#8a5a3f', W), rod(0, 0, 1.62, 0.24, 0.12, '#4a3f66', G), o(0, 0, 1.95, [0.24, 0.24, 0.34], '#ff8a1f', MAT.glow), o(0, -0.08, 1.9, [0.14, 0.14, 0.22], '#ffe27a', MAT.glow)],
  dragon: (r) => { const c = pick(r, ['#3fc98a', '#5aa8f0', '#c07af0', '#f07a9a']), l = '#ffe9a8', t = '#ffc93c'; return [o(0, 0, 0.8, [0.85, 0.75, 0.82], c, G), o(0, -0.42, 0.75, [0.55, 0.42, 0.6], l, G), o(0, -0.25, 1.9, [0.56, 0.52, 0.5], c, G), o(0, -0.7, 1.78, [0.36, 0.3, 0.24], c, G), ...[-1, 1].flatMap((s) => [o(s * 0.25, -0.62, 2.16, 0.15, '#ffffff', G), o(s * 0.26, -0.74, 2.18, 0.08, '#2a2140', G), cone(s * 0.28, -0.05, 2.48, 0.1, 0.2, t, G), o(s * 0.5, -0.45, 0.16, [0.26, 0.36, 0.17], c, G), b(s * 1.15, 0.25, 1.5, 0.6, 0.05, 0.4, t, G, [1, s * -0.5])]), ...[0, 1, 2].map((i) => o(0.75 + i * 0.35, 0.3 + i * 0.1, 0.3 - i * 0.04, 0.3 - i * 0.07, c, G))]; },
  drake: (r) => { const c = pick(r, ['#3fc98a', '#5aa8f0', '#c07af0', '#f07a9a']); return [o(0, 0, 0, [0.34, 0.62, 0.32], c, G), o(0, 0.66, 0.22, [0.28, 0.34, 0.26], c, G), o(0, -0.75, 0, [0.14, 0.42, 0.13], c, G), ...[-1, 1].flatMap((s) => [b(s * 0.85, 0, 0.24, 0.62, 0.34, 0.035, '#ffc93c', G, [1, s * -0.25]), o(s * 0.14, 0.86, 0.34, 0.07, '#ffffff', G), cone(s * 0.13, 0.5, 0.52, 0.06, 0.13, '#ffe9a8', G)])]; },
  volcano: () => [cone(0, 0, 1.4, 2.4, 1.9, '#9a6248', S), rod(0, 0, 2.55, 0.78, 0.18, '#7a4a38', S), rod(0, 0, 2.7, 0.62, 0.08, '#ff7a2a', MAT.glow), o(0.3, 0, 3.3, 0.3, '#ff9a3a', MAT.glow), o(-0.35, 0.1, 3.8, 0.2, '#ffc23a', MAT.glow), o(0.1, 0, 4.4, 0.6, '#f4efe9'), o(-0.5, 0, 5.1, 0.75, '#f4efe9')],
  fern: () => [0, 1, 2, 3, 4, 5].map((i) => ({ m: 'orb', p: [Math.sin(i * 1.05) * 0.5, Math.cos(i * 1.05) * 0.5, 0.45], s: [0.16, 0.6, 0.08], c: i % 2 ? '#56c96a' : '#3fae58', mat: S, turn: [2, -i * 1.05] })),
  bone: () => [rod(0, 0, 0.45, 0.14, 0.7, '#fffbe8', G, X), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => o(x * 0.75, 0, 0.45 + z * 0.16, 0.2, '#fffbe8', G)))],
  cloud: (r) => { const n = 4 + Math.floor(r() * 3); return Array.from({ length: n }, (_, i) => o((i - (n - 1) / 2) * 0.75, (r() - 0.5) * 0.6, (r() - 0.3) * 0.35, [0.7 + r() * 0.35, 0.6 + r() * 0.2, 0.42 + r() * 0.2], '#ffffff', MAT.cloud)); },
};
/** Ground for the scenery to stand on: grass, icing, snow or metal on top, rock underneath. */
function island(r, T, k) {
  const { top, rock } = T.land;
  return [{ m: 'cyl', p: [0, 0, -0.16], s: [k, k, 0.2], c: top, mat: S }, { m: 'rock', p: [0, 0, -0.36 - k * 0.66], s: [k * 0.98, k * 0.98, k * 0.62], c: rock, mat: S }, ...(r() < 0.7 ? [{ m: 'rock', p: [k * 0.2, -k * 0.1, -k * 1.3], s: [k * 0.5, k * 0.5, k * 0.45], c: rock, mat: S }] : [])];
}
const poseAt = (x, y, z, a) => { const f = frame(a, 0, 0); return [x, y, z, f.rx, f.ry, f.rz, f.tx, f.ty, f.tz, f.nx, f.ny, f.nz]; };

/** Everything beside the road of a level: gives [how far along, pose, part, size]. */
export function* props(track, r) {
  const T = track.theme, all = track.roads.flatMap((q) => q.P.filter((_, i) => i % 2 === 0)), main = track.main;
  // clear of every road? (nothing may stand on it, hide it, or hang in front of the camera)
  // (a flight needs more room: a big cloud beside it would hide the rings)
  const clear = (x, y, z, k, tall) => all.every((p) => { const d = Math.hypot(p.x - x, p.y - y), up = p.z - z, air = p.seg.kind === 'air'; return d > k * (air ? 1.65 : 1) + p.hw + 1.1 || (up > tall + 1.5 && up > (air ? 9 : 5)) || up < -24; });
  for (const p of track.props) {
    const f = p.road.at(p.s, p.x, p.h), a = Math.atan2(f.tx, f.ty) + ((p.dir || 0) * Math.PI) / 180, pose = poseAt(f.x, f.y, f.z, a);
    if (p.land) for (const q of island(r, T, p.land)) yield [p.s, pose, q, 1];
    for (const q of SCENERY[p.kind](r, T.pal)) yield [p.s, pose, q, p.k || 1];
  }
  const step = T.busy || 9;
  for (let s = -8; s < track.length + 25; s += step * (0.6 + r() * 0.8)) for (const side of [-1, 1]) {
    if (r() < 0.22) continue;
    const f = main.at(clamp(s, 0, track.length)), a = Math.atan2(f.tx, f.ty), over = s - clamp(s, 0, track.length), k = 1.7 + r() * 2.3, d = f.hw + k + 2 + r() * 11, z = f.z - 2.5 - r() * 7;
    const x = f.x + Math.cos(a) * d * side + Math.sin(a) * over, y = f.y - Math.sin(a) * d * side + Math.cos(a) * over;
    if (T.float) { // no ground up here: things just hang in the air
      const kind = pick(r, T.float), size = kind === 'planet' || kind === 'moonlet' ? 1.5 + r() * 4 : 0.7 + r() * 1, h = f.z - 9 + r() * 17, e = d + size * 1.6;
      const X2 = f.x + Math.cos(a) * e * side + Math.sin(a) * over, Y2 = f.y - Math.sin(a) * e * side + Math.cos(a) * over;
      if (clear(X2, Y2, h, size * 1.7, 0)) { const pose = poseAt(X2, Y2, h, a + (r() - 0.5) * 2); for (const q of SCENERY[kind](r, T.pal)) yield [s, pose, q, size]; }
      if (r() < 0.5) continue;
    }
    if (!clear(x, y, z, k, 5)) continue;
    const pose = poseAt(x, y, z, a + (side > 0 ? -0.5 : 0.5) + (r() - 0.5));
    for (const q of island(r, T, k)) yield [s, pose, q, 1];
    const n = k > 2.8 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const w = (i / n) * 6.28 + r() * 1.4, e = k * (n === 1 ? 0 : 0.5), size = (0.75 + r() * 0.5) * (i ? 0.85 : 1.1);
      const at = poseAt(x + Math.sin(w) * e, y + Math.cos(w) * e, z, a + (side > 0 ? -0.6 : 0.6) + (r() - 0.5) * 0.8);
      for (const q of SCENERY[pick(r, i ? T.small : T.big)](r, T.pal)) yield [s, at, q, size];
    }
  }
  if (T.air) for (let s = 14; s < track.length + 20; s += 22 + r() * 20) {
    const f = main.at(clamp(s, 0, track.length)), a = Math.atan2(f.tx, f.ty), side = r() < 0.5 ? -1 : 1, d = f.hw + 5 + r() * 9, z = f.z + 2 + r() * 6, k = 0.9 + r() * 0.8, x = f.x + Math.cos(a) * d * side, y = f.y - Math.sin(a) * d * side;
    if (!clear(x, y, z, k * 2, 3)) continue;
    const pose = poseAt(x, y, z, a + (r() - 0.5) * 1.5);
    for (const q of SCENERY[pick(r, T.air)](r, T.pal)) yield [s, pose, q, k];
  }
  // a sea of clouds, and a few up beside the road
  if (T.cloud) for (let s = -20; s < track.length + 60; s += 7) {
    const f = main.at(clamp(s, 0, track.length)), a = Math.atan2(f.tx, f.ty), over = s - clamp(s, 0, track.length);
    for (let i = 0; i < 2; i++) {
      const d = (r() - 0.5) * 70, low = r() < 0.8 && !T.sea, z = low ? f.z - 13 - r() * 9 : f.z + 1 + r() * 9, k = low ? 3 + r() * 4 : 1.4 + r() * 1.6, x = f.x + Math.cos(a) * d + Math.sin(a) * over, y = f.y - Math.sin(a) * d + Math.cos(a) * over;
      if (!clear(x, y, z, k * 1.8 + (low ? 0 : 6), 0)) continue;
      const pose = poseAt(x, y, z, r() * 6);
      for (const q of SCENERY.cloud(r)) yield [s, pose, { ...q, c: T.cloud }, k];
    }
  }
}
/** Posts that hold the road up, going down into the clouds. */
export function pillar(track, r, add) {
  const T = track.theme, kind = T.pillars, all = track.roads.flatMap((q) => q.P);
  for (const road of track.roads) for (let s = 5; s < road.s; s += 10 + r() * 3) {
    const f = road.at(s);
    if (f.seg.kind === 'gap' || f.seg.kind === 'air' || f.seg.kind === 'tube' || f.nz < 0.93 || Math.abs(f.tz) > 0.4) continue;
    if (all.some((p) => p.z < f.z - 2 && Math.hypot(p.x - f.x, p.y - f.y) < p.hw + 2.5)) continue;
    const a = Math.atan2(f.tx, f.ty), pose = poseAt(f.x, f.y, f.z - (f.seg.kind === 'pipe' ? 0.2 : 0.55), a), L = 11, at = road === track.main ? s : s + (road.s0 || 0), put = (q) => add(at, pose, q, 1), c = T.pillarColors[Math.floor(r() * T.pillarColors.length)];
    if (kind === 'post') { put(rod(0, 0, -L, 0.42, L, c, T.pillarMat ?? G)); put(rod(0, 0, -0.35, 0.7, 0.35, T.pal.trim, G)); }
    else if (kind === 'cane') { put(rod(0, 0, -L, 0.45, L, c, SW)); put(o(0, 0, -0.3, [0.85, 0.85, 0.4], '#ffffff', G)); }
    else if (kind === 'rock') { put({ m: 'rock', p: [0, 0, -1.2], s: [1.5, 1.4, 1.4], c, mat: S }); put({ m: 'rock', p: [0.2, 0.1, -4], s: [1.1, 1.1, 2.6], c, mat: S }); put({ m: 'rock', p: [-0.1, 0, -8.5], s: [1.5, 1.4, 3.6], c, mat: S }); }
    else { for (const x of [-0.9, 0.9]) put(b(x, 0, -L, 0.14, 0.14, L, c, MT)); for (let i = 0; i < 6; i++) put(b(0, 0, -1.2 - i * 2.6, 1.25, 0.09, 0.09, c, MT, [1, i % 2 ? 0.75 : -0.75])); }
  }
}
