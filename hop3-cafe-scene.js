/*
 * hop3-cafe-scene.js — what the Smoothie Café looks like: a wooden terrace beside the road, three guests, and the presents.
 *
 * A present: { at: [x, y, z] where it stands, hit: how high its middle is (for the finger), look: parts that never move,
 * draw(d, q) what moves, tap(st, q) what happens when it is tapped }. q: { x, y, z, t: the time, u: 1 just after a tap and
 * then down to 0 (life: in how many seconds), n: how often it was tapped }.
 *
 * new CafeScene({ gifts, guests })   guests: [{ who, done, juice }]
 *   draw(d, st), thin(d, st)         adds it all to the picture     frame(dt, st)      what flies about
 *   tap(st, x, y)                    a finger: the present it hit, a guest, or null
 *   gain(id)                         a new one comes flying in
 */
import { MAT, lean, nod } from './roll3-things.js';
import { stall, orb, rod, box, spike } from './hop3-land.js';
import { TABLE, STRAW, INK, layersOf, many, both, eyes, smile, blush } from './hop3-looks.js';
import { drawFriend, tallOf } from './rescue3-friends.js';

const { gloss: G, soft: S, wood: W, metal: MT, glow: GL, swirl: SW } = MAT, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); }, rnd = (a, b = -a) => b + Math.random() * (a - b), pick = (l) => l[Math.floor(Math.random() * l.length)];
const BRIGHT = ['#ff5f7a', '#ffb43f', '#ffe14d', '#4fd46a', '#3fa7ff', '#a06bff'], DECK = 0.16;
export const WIDE = 6.9; // half the terrace
const hoop = (x, y, z, r, c, mat = G, turn, k = 1) => ({ m: 'hoop', p: [x, y, z], s: [r, r, r * k], c, mat, turn }), cyl = (x, y, z, r, h, c, mat = G, turn) => ({ m: 'cyl', p: [x, y, z], s: [r, r, h], c, mat, turn }), cone = (x, y, z, r, l, c, mat = G, turn) => ({ m: 'cone', p: [x, y, z], s: [r, r, l], c, mat, turn });
const spark = (st, x, y, z, n, c, v = 2.4) => st.burst(n, (i) => ({ x: x + rnd(0.2), y: y + rnd(0.1), z: z + rnd(0.2), vx: rnd(v), vy: rnd(v * 0.3), vz: rnd(v, 0.4), g: 3, s: rnd(0.16, 0.08), s1: 0.02, c: Array.isArray(c) ? c[i % c.length] : c, k: 1, vr: rnd(8), life: rnd(0.9, 0.5) }));
/** Notes that float up. */
const notes = (st, x, y, z, n = 2) => st.burst(n, (i) => ({ x: x + rnd(0.3), y, z: z + 0.2 * i, vx: rnd(0.5), vz: rnd(1.6, 1), s: 0.2, s1: 0.1, c: BRIGHT[Math.floor(rnd(6, 0))], k: 1, vr: rnd(3), life: 1.1 }));

const TREES = '#8a5a34';
/** The path of the little train: round the terrace. a: metres. */
const RAIL = { x: WIDE - 0.45, y0: 1.95, y1: 7.0 }, LAP = 2 * (2 * RAIL.x + RAIL.y1 - RAIL.y0);
function railAt(a) {
  const w = 2 * RAIL.x, h = RAIL.y1 - RAIL.y0; let s = ((a % LAP) + LAP) % LAP;
  if (s < w) return [-RAIL.x + s, RAIL.y0, 0]; s -= w;
  if (s < h) return [RAIL.x, RAIL.y0 + s, 1]; s -= h;
  if (s < w) return [RAIL.x - s, RAIL.y1, 2]; s -= w;
  return [-RAIL.x, RAIL.y1 - s, 3];
}
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12], SONG = [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0]; // (twinkle, twinkle: one note for every tap)

export const THINGS = {
  lights: {
    at: [0, 2.2, 4.35], hit: 0, wide: 5, life: 5,
    look: both((s) => [rod(s * 6.5, 0, -2.1, 0.07, 2.2, '#ffffff'), orb(s * 6.5, 0, 0.15, 0.14, '#ffd23f', G)]),
    draw(d, q) { for (let i = 0; i <= 26; i++) { const u = i / 26, a = u * 2 * Math.PI, z = q.z - 0.55 * Math.abs(Math.sin(a)) + 0.1, on = q.u > 0 ? (Math.floor(q.t * 7 + i) % 3 ? 0.25 : 1.4) : 0.55 + 0.3 * Math.sin(q.t * 2 + i); d.put('blob', q.x + lerp(-6.5, 6.5, u), q.y, z, 0.12, 0, 0, 0, 0.12, 0, 0, 0, 0.16, BRIGHT[(i + (q.u > 0 ? Math.floor(q.t * 5) : 0)) % 6], GL, on); if (i < 26) { const z2 = q.z - 0.55 * Math.abs(Math.sin(((i + 1) / 26) * TAU)) + 0.1; d.put('peg', q.x + lerp(-6.5, 6.5, u + 0.5 / 26), q.y, (z + z2) / 2 + 0.17, 0, 0, 0.012, 0, 0.012, 0, 0.255, 0, (z2 - z) / 2, '#ffffff', S); } } },
    tap(st) { st.snd.play('gold'); },
  },
  flowers: {
    at: [5.95, 2.75], hit: 0.7, life: 1,
    look: [cyl(0, 0, 0.26, 0.34, 0.27, '#ff9a5c'), hoop(0, 0, 0.5, 0.33, '#ffb47f')], twins: [[-5.95, 2.75]],
    draw(d, q) { for (const [X, Y] of [[q.x, q.y], [q.x - 11.9, q.y]]) for (let i = 0; i < 5; i++) { const a = i * 1.26, sway = Math.sin(q.t * 1.6 + i) * 0.04 + Math.sin(q.t * 18) * 0.06 * q.u, x = X + Math.sin(a) * 0.2 + sway, y = Y + Math.cos(a) * 0.14, z = q.z + 0.95 + (i % 2) * 0.2 + q.u * 0.15, c = BRIGHT[(i + q.n) % 6]; d.put('peg', x - sway * 0.5, y, z - 0.25, 0.03, 0, 0, 0, 0.03, 0, sway, 0, 0.25, '#4fae4a', S); for (let j = 0; j < 5; j++) { const b = j * 1.257 + q.t * q.u * 5; d.put('blob', x + Math.sin(b) * 0.11, y - 0.02, z + Math.cos(b) * 0.11, 0.075, 0, 0, 0, 0.05, 0, 0, 0, 0.075, c, S, 0.1); } d.put('blob', x, y - 0.07, z, 0.07, 0, 0, 0, 0.04, 0, 0, 0, 0.07, '#ffd23f', G, 0.1); } },
    tap(st, q) { st.snd.play('heart'); spark(st, q.x, q.y - 0.3, 1.2, 12, BRIGHT); spark(st, q.x - 11.9, q.y - 0.3, 1.2, 12, BRIGHT); },
  },
  bell: {
    at: [2.25, 3.2], hit: 1.9, life: 1.2,
    look: [rod(0, 0, 1.15, 0.055, 1.15, '#ffffff'), rod(-0.2, 0, 2.28, 0.045, 0.22, '#ffffff', 0, [1, Math.PI / 2]), orb(0, 0, 2.32, 0.09, '#ff5f7a', G), cyl(0, 0, 0.04, 0.25, 0.05, '#c98f55', W)],
    draw(d, q) { d.stand(q.x - 0.36, q.y, q.z + 2.2, Math.PI); lean(d.P, Math.sin(q.t * 13) * 0.7 * q.u); d.model(BELL); },
    tap(st, q) { st.snd.play('bell'); setTimeout(() => st.snd.play('bell'), 160); st.ringOf?.(q.x, q.y, q.z + 1.9, '#ffd23f'); },
  },
  bubbles: {
    at: [-4.85, 2.55], hit: 0.6, life: 2.4,
    look: [box(0, 0, 0.34, 0.4, 0.3, 0.34, '#5bc8ff'), box(0, -0.31, 0.36, 0.26, 0.03, 0.2, '#ffffff', G), cyl(0, 0, 0.78, 0.2, 0.12, '#ff8fc4'), hoop(0, 0, 0.92, 0.2, '#ffffff'), ...eyes(-0.35, 0.42, 0.11, 0.05), ...smile(-0.35, 0.27, 0.05)],
    frame(st, q, dt) { if (Math.random() < dt * (q.u > 0 ? 26 : 1.6)) st.bubbles.push({ x: q.x + rnd(0.12), y: q.y, z: q.z + 1, vx: rnd(0.55), vy: rnd(0.25), vz: rnd(1.3, 0.7), r: rnd(0.24, 0.09), t: 0, life: rnd(5, 3), ph: rnd(6, 0) }); },
    tap(st) { for (let i = 0; i < 5; i++) st.snd.play('blop', i + 1); },
  },
  piano: {
    at: [1.75, 2.75], hit: 0.8, life: 0.5,
    look: [box(0, 0.15, 0.62, 0.72, 0.24, 0.62, '#ff8fc4'), box(0, 0.15, 1.27, 0.78, 0.3, 0.05, '#ffffff', G), box(0, -0.22, 0.62, 0.72, 0.2, 0.07, '#e0709f'), box(0, -0.12, 1.02, 0.5, 0.03, 0.17, '#fff6e0', G), ...both((s) => [rod(s * 0.62, -0.34, 0.28, 0.05, 0.28, '#ffffff')])],
    draw(d, q) { const k = SONG[(q.n + SONG.length - 1) % SONG.length]; for (let i = 0; i < 8; i++) { const dn = q.u > 0 && i === k ? 0.05 : 0; d.put('box', q.x - 0.56 + i * 0.16, q.y - 0.26, q.z + 0.73 - dn, 0.07, 0, 0, 0, 0.16, 0, 0, 0, 0.03, dn ? BRIGHT[i % 6] : '#ffffff', G, dn ? 0.5 : 0); if (![2, 6, 7].includes(i)) d.put('box', q.x - 0.48 + i * 0.16, q.y - 0.2, q.z + 0.79, 0.035, 0, 0, 0, 0.1, 0, 0, 0, 0.025, INK, G); } },
    tap(st, q) { const n = SONG[(q.n - 1) % SONG.length]; st.snd.play('piano', SCALE[n]); notes(st, q.x + rnd(0.4), q.y - 0.3, q.z + 1.4, 1); },
  },
  drum: {
    at: [4.75, 2.65], hit: 0.6, life: 0.4,
    look: [cyl(0, 0, 0.36, 0.5, 0.36, '#ff5f7a'), ...many(8, (i) => { const a = i * 0.785; return [spike(Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.36, 0.03, 0.33, '#ffe14d', G)]; }), hoop(0, 0, 0.72, 0.5, '#ffffff'), hoop(0, 0, 0.04, 0.5, '#ffffff')],
    draw(d, q) { const p = q.u * q.u; d.put('cyl', q.x, q.y, q.z + 0.71 - p * 0.05, 0.48, 0, 0, 0, 0.48, 0, 0, 0, 0.03, '#fff8ea', S); for (const e of [-1, 1]) { const a = (q.n % 2 ? 1 : -1) === e ? p : 0, z = q.z + 1.05 - a * 0.25; d.put('peg', q.x + e * 0.38, q.y - 0.2, z, 0.03, 0, 0, 0, 0.03, 0, -e * 0.2, 0.1, 0.2 - a * 0.1, '#e0b070', W); d.put('blob', q.x + e * 0.19, q.y - 0.1, z - 0.18, 0.07, 0, 0, 0, 0.07, 0, 0, 0, 0.07, '#ffffff', G); } },
    tap(st, q) { st.snd.play('drum', q.n); st.ringOf?.(q.x, q.y, q.z + 0.8, '#ffe14d'); },
  },
  train: {
    at: [-3, 1.95], hit: 0.3, life: 3,
    follow: (q) => { const [x, y] = railAt(q.go || 0); return [x, y]; },
    look: [],
    draw(d, q) {
      for (const y of [RAIL.y0, RAIL.y1]) d.put('box', q.X, y, DECK + 0.02, RAIL.x, 0, 0, 0, 0.05, 0, 0, 0, 0.015, '#a8b0c8', MT);
      for (const x of [-RAIL.x, RAIL.x]) d.put('box', q.X + x, (RAIL.y0 + RAIL.y1) / 2, DECK + 0.02, 0.05, 0, 0, 0, (RAIL.y1 - RAIL.y0) / 2, 0, 0, 0, 0.015, '#a8b0c8', MT);
      for (let i = 0; i < 4; i++) { const [x, y, side] = railAt((q.go || 0) - i * 0.62), a = [0, 1, 2, 3][side] * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), z = DECK + 0.04 + Math.abs(Math.sin(q.t * 9 + i)) * 0.015, Q = [q.X + x, y, z, c, s, 0, -s, c, 0, 0, 0, 1]; d.P.set(Q); d.model(i ? CARS[(i - 1) % 3] : LOCO); }
    },
    frame(st, q, dt) { q.go = (q.go || 0) + dt * (q.u > 0 ? 4.6 : 1.3); if (Math.random() < dt * (q.u > 0 ? 9 : 2)) { const [x, y] = railAt(q.go); st.bit({ x: q.X + x, y, z: DECK + 0.65, vz: rnd(0.9, 0.5), s: 0.1, s1: 0.32, a: 0.7, c: '#ffffff', life: 1.1 }); } },
    tap(st) { st.snd.play('toot'); },
  },
  fish: {
    at: [-1.7, 2.8], hit: 1.25, life: 1.1,
    look: [cyl(0, 0, 0.42, 0.13, 0.42, '#ffffff'), cyl(0, 0, 0.04, 0.32, 0.05, '#ffffff'), cyl(0, 0, 0.86, 0.36, 0.04, '#ffb43f')],
    draw(d, q) { const j = q.u > 0 ? Math.sin((1 - q.u) * Math.PI) : 0, a = q.t * 1.1, x = q.x + Math.sin(a) * 0.17, z = q.z + 1.22 + Math.sin(q.t * 2) * 0.04 + j * 0.85, f = Math.cos(a) >= 0 ? 1 : -1; d.put('orb', x, q.y, z, 0.14 * f, 0, j * 0.1, 0, 0.07, 0, -j * 0.1, 0, 0.1, '#ff8a2a', G, 0.15); d.put('cone', x - f * 0.17, q.y, z, 0, 0, 0.09, 0, 0.03, 0, f * -0.09, 0, 0, '#ffb43f', G, 0.1); d.put('blob', x + f * 0.08, q.y - 0.06, z + 0.03, 0.025, 0, 0, 0, 0.02, 0, 0, 0, 0.03, INK, G); d.put('blob', q.x + 0.15, q.y + 0.05, q.z + 1.05, 0.04, 0, 0, 0, 0.04, 0, 0, 0, 0.14, '#4fd46a', S); },
    thin(d, q) { d.put('orb', q.x, q.y, q.z + 1.22, 0.38, 0, 0, 0, 0.38, 0, 0, 0, 0.34, '#bfeaff', MAT.glass, 0.05); },
    tap(st, q) { st.snd.play('splash', 0.6); spark(st, q.x, q.y - 0.2, q.z + 1.6, 9, '#9fe0ff', 1.6); },
  },
  parasol: {
    at: [3.95, 4.55], hit: 2.2, life: 2,
    look: [rod(0, 0, 1.3, 0.05, 1.3, '#ffffff'), cyl(0, 0, 0.05, 0.4, 0.06, '#8a90a4', MT), ...TABLE.map((p) => ({ ...p, p: [p.p[0], p.p[1], p.p[2]] }))],
    draw(d, q) { const a = q.t * 0.12 + (1 - q.u) * (1 - q.u) * 0 + (q.turn || 0); for (let i = 0; i < 10; i++) { const b = a + i * 0.628, c = Math.cos(b), s = Math.sin(b); d.put('orb', q.x + s * 0.72, q.y + c * 0.72, q.z + 2.52 - 0.1, c * 0.27, -s * 0.27, 0, s * 0.78, c * 0.78, -0.3, 0, 0, 0.07, i % 2 ? '#ffffff' : '#ff5f7a', S, 0.05); } d.put('blob', q.x, q.y, q.z + 2.78, 0.09, 0, 0, 0, 0.09, 0, 0, 0, 0.12, '#ffd23f', G); },
    frame(st, q, dt) { q.turn = (q.turn || 0) + dt * q.u * 7; },
    tap(st) { st.snd.play('whirr', 0.7); },
  },
  popcorn: {
    at: [-4.6, 4.7], hit: 1.2, life: 1.8,
    look: [box(0, 0, 0.42, 0.48, 0.36, 0.42, '#ff4b5f'), ...many(4, (i) => [box(-0.36 + i * 0.24, -0.37, 0.42, 0.06, 0.02, 0.4, '#ffffff', G)]), ...both((s) => [rod(s * 0.42, -0.3, 1.25, 0.03, 0.42, '#ffd23f'), rod(s * 0.42, 0.3, 1.25, 0.03, 0.42, '#ffd23f')]), box(0, 0, 1.72, 0.54, 0.42, 0.06, '#ff4b5f', G), { m: 'roof', p: [0, 0, 1.92], s: [0.5, 0.4, 0.16], c: '#ffffff', mat: G }, orb(0, 0, 0.95, [0.4, 0.3, 0.2], '#fff3c4'), ...many(9, (i) => [orb(-0.3 + (i % 5) * 0.15, -0.16 + Math.floor(i / 5) * 0.2, 1.08 + (i % 2) * 0.06, 0.1, i % 3 ? '#fffbe8' : '#ffe9a0')])],
    draw(d, q) { for (let i = 0; i < 6; i++) { const u = (q.t * (q.u > 0 ? 2.6 : 0.9) + i * 0.37) % 1; d.put('blob', q.x + Math.sin(i * 2.4) * 0.26, q.y - 0.1, q.z + 1.1 + Math.sin(u * Math.PI) * 0.45, 0.07, 0, 0, 0, 0.07, 0, 0, 0, 0.06, '#fffbe8', S, 0.1); } },
    frame(st, q, dt) { if (q.u > 0 && Math.random() < dt * 24) st.bit({ x: q.x + rnd(0.2), y: q.y - 0.3, z: q.z + 1.8, vx: rnd(2.2), vy: -rnd(1, 0.2), vz: rnd(4, 2.2), g: 7, s: 0.11, s1: 0.1, c: '#fffbe8', life: 1.2 }); if (q.u > 0 && Math.random() < dt * 12) st.snd.play('tick', Math.floor(rnd(12, 0))); },
    tap(st) { st.snd.play('pop'); },
  },
  disco: {
    at: [0, 3.4, 4.05], hit: 0, life: 7,
    look: [rod(0, 0, 0.62, 0.02, 0.5, '#ffffff')],
    draw(d, q) { const v = q.t * (q.u > 0 ? 2.6 : 0.5); d.put('ball', q.x, q.y, q.z, 0.42, 0, 0, 0, 0.42, 0, 0, 0, 0.42, '#cfd8ea', MT, 0.1); for (let j = 0; j < 5; j++) for (let i = 0; i < 10; i++) { const a = v + i * 0.628 + j * 0.3, h = -0.8 + j * 0.4, w = Math.sqrt(1 - h * h) * 0.42, on = (i * 3 + j * 5 + Math.floor(q.t * 5)) % 7 === 0; if (Math.cos(a) > 0.2) continue; d.put('blob', q.x + Math.sin(a) * w, q.y + Math.cos(a) * w, q.z + h * 0.42, 0.055, 0, 0, 0, 0.03, 0, 0, 0, 0.055, on || q.u > 0 ? BRIGHT[(i + j + Math.floor(q.t * 4)) % 6] : '#ffffff', GL, on ? 1.2 : q.u > 0 ? 0.7 : 0.25); } },
    frame(st, q, dt) { if (q.u > 0 && Math.random() < dt * 22) st.bit({ x: q.X + rnd(6), y: rnd(5, 0), z: 0.3 + rnd(0.1), s: rnd(0.34, 0.2), s1: 0.1, a: 0.8, c: pick(BRIGHT), life: 0.6 }); },
    tap(st) { st.snd.play('best'); },
  },
  cake: {
    at: [0.95, 4.35, 1.28], hit: 0.3, life: 6,
    look: [cyl(0, 0, 0.02, 0.36, 0.03, '#ffffff'), cyl(0, 0, 0.16, 0.3, 0.12, '#ffd0e4', S), cyl(0, 0, 0.3, 0.31, 0.04, '#ffffff', S), cyl(0, 0, 0.42, 0.2, 0.09, '#ffe9a0', S), cyl(0, 0, 0.52, 0.21, 0.03, '#ffffff', S), ...many(6, (i) => [orb(Math.sin(i * 1.047) * 0.25, Math.cos(i * 1.047) * 0.25, 0.37, 0.05, '#ff4b5f', G)])],
    draw(d, q) { for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.6, x = q.x + Math.sin(a) * 0.12, y = q.y + Math.cos(a) * 0.1; d.put('peg', x, y, q.z + 0.64, 0.02, 0, 0, 0, 0.02, 0, 0, 0, 0.09, BRIGHT[i], G); if (q.u > 0) { const k = 1 + Math.sin(q.t * 17 + i * 2) * 0.2; d.put('blob', x, y, q.z + 0.79, 0.035, 0, 0, 0, 0.035, 0, 0, 0, 0.065 * k, '#ffd23f', GL, 1); } } },
    tap(st, q) { st.snd.play('done'); spark(st, q.x, q.y - 0.2, q.z + 0.9, 14, BRIGHT); },
  },
  dino: {
    at: [5.85, 6.3], hit: 1.4, life: 1.3,
    look: [], who: 'trex',
    draw(d, q) { d.stand(q.x, q.y, q.z, Math.PI + 0.35); nod(d.P, -0.25 * Math.sin(q.u * Math.PI)); drawFriend(d, 'trex', d.P, 1.5 + 0.12 * Math.sin(q.u * Math.PI), { t: q.t, wave: q.u > 0 ? 1 : 0, solid: true }); },
    tap(st) { st.snd.play('roar'); st.shake = 0.5; },
  },
  fountain: {
    at: [-3.1, 6.35], hit: 0.9, life: 2.6,
    look: [cyl(0, 0, 0.16, 0.95, 0.16, '#d9e2f2'), hoop(0, 0, 0.32, 0.92, '#ffffff'), cyl(0, 0, 0.3, 0.86, 0.03, '#5fc8ff'), rod(0, 0, 0.62, 0.1, 0.36, '#d9e2f2', G), cyl(0, 0, 0.96, 0.4, 0.05, '#ffffff'), cyl(0, 0, 1, 0.34, 0.03, '#8fdcff')],
    draw(d, q) { const h = 0.75 + Math.sin(q.u * Math.PI) * 1.6; for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { const u = (q.t * 0.9 + i / 6) % 1, a = j * 0.898, r = u * 0.75; d.put('blob', q.x + Math.sin(a) * r, q.y + Math.cos(a) * r * 0.9, q.z + 1.05 + h * 4 * u * (1 - u) - u * 0.7, 0.05, 0, 0, 0, 0.05, 0, 0, 0, 0.07, i % 2 ? '#bfeaff' : '#ffffff', GL, 0.25); } },
    tap(st, q) { st.snd.play('splash', 1); st.ringOf?.(q.x, q.y, q.z + 0.4, '#9fe0ff'); },
  },
  balloons: {
    at: [-6.35, 4.3], hit: 2.6, life: 1,
    look: [cyl(0, 0, 0.1, 0.2, 0.1, '#ffd23f')],
    draw(d, q) { for (let i = 0; i < 6; i++) { const [x, z] = [[0, 2.9], [-0.42, 2.6], [0.42, 2.62], [-0.22, 3.25], [0.25, 3.3], [0, 2.35]][i], s = Math.sin(q.t * 1.3 + i) * 0.06, up = Math.sin(q.u * Math.PI) * 0.5, c = BRIGHT[(i + q.n) % 6], X = q.x + x + s, Z = q.z + z + up; d.put('orb', X, q.y + (i % 2) * 0.2, Z, 0.27, 0, 0, 0, 0.27, 0, 0, 0, 0.33, c, G, 0.08); d.put('peg', (X + q.x) / 2, q.y, (Z + q.z) / 2, 0.01, 0, 0, 0, 0.01, 0, (X - q.x) / 2, 0, (Z - q.z - 0.3) / 2, '#ffffff', S); } },
    tap(st, q) { st.snd.play('pop'); spark(st, q.x, q.y - 0.3, q.z + 2.8, 14, BRIGHT); },
  },
  horse: {
    at: [-5.55, 0.35, 0], hit: 0.7, life: 3,
    look: [],
    draw(d, q) { d.stand(q.x, q.y, 0.02, Math.PI); lean(d.P, Math.sin(q.t * 5) * 0.28 * Math.min(1, q.u * 2) + Math.sin(q.t * 1.3) * 0.03); d.model(HORSE); },
    tap(st) { st.snd.play('clop'); },
  },
  robot: {
    at: [5.6, 0.5, 0], hit: 1, life: 2.2,
    look: [],
    draw(d, q) { d.stand(q.x, q.y, 0.02, Math.PI + (1 - smooth(1 - q.u)) * TAU); drawFriend(d, 'robot', d.P, 0.95, { t: q.t, dance: q.u > 0 ? 0.6 : 0, wave: 1, solid: true }); const x = q.x - 0.62; d.put('cyl', x, q.y - 0.15, 1.02, 0.3, 0, 0, 0, 0.3, 0, 0, 0, 0.03, '#d9e2f2', MT); d.put('cyl', x - 0.08, q.y - 0.15, 1.2, 0.08, 0, 0, 0, 0.08, 0, 0, 0, 0.16, '#ff8fc4', G); d.put('cyl', x + 0.13, q.y - 0.15, 1.17, 0.07, 0, 0, 0, 0.07, 0, 0, 0, 0.13, '#9be15d', G); },
    tap(st) { st.snd.play('beep'); },
  },
  bird: {
    at: [-5.9, 6.3], hit: 2.2, life: 2,
    look: [rod(0, 0, 0.95, 0.07, 0.95, TREES, W), box(0, 0, 2.2, 0.36, 0.3, 0.34, '#7fd0ff', W), { m: 'roof', p: [0, 0, 2.72], s: [0.5, 0.42, 0.24], c: '#ff5f7a', mat: G }, cyl(0, -0.3, 2.24, 0.16, 0.02, INK, S, [0, Math.PI / 2]), rod(0, -0.38, 1.98, 0.03, 0.12, TREES, W, [0, Math.PI / 2])],
    draw(d, q) { const o = clamp(Math.sin(q.u * Math.PI) * 1.6, 0, 1), z = q.z + 2.26 + Math.sin(q.t * 11) * 0.03 * o; d.stand(q.x, q.y - 0.12 - o * 0.42, z, Math.PI); d.model(BIRD); },
    tap(st, q) { st.snd.play('tweet'); notes(st, q.x, q.y - 0.7, q.z + 2.6, 3); },
  },
  wheels: {
    at: [6.45, 3.9], hit: 1.6, life: 3,
    look: [rod(0, 0, 0.85, 0.04, 0.85, '#ffffff')], twins: [],
    draw(d, q) { for (let w = 0; w < 3; w++) { const X = q.x - [0, 0.5, 0.15][w], Y = q.y + [0, 0.35, 0.8][w], Z = q.z + [1.75, 1.4, 2.15][w]; if (w) d.put('peg', X, Y, (Z + q.z) / 2, 0.035, 0, 0, 0, 0.035, 0, 0, 0, (Z - q.z) / 2, '#ffffff', S); for (let i = 0; i < 5; i++) { const a = (q.turn || 0) * (1 + w * 0.2) + i * 1.257, s = Math.sin(a), c = Math.cos(a); d.put('orb', X + s * 0.24, Y - 0.1, Z + c * 0.24, c * 0.11, 0, -s * 0.11, 0, 0.03, 0, s * 0.25, 0, c * 0.25, BRIGHT[(i + w * 2) % 6], G, 0.05); } d.put('blob', X, Y - 0.14, Z, 0.07, 0, 0, 0, 0.05, 0, 0, 0, 0.07, '#ffffff', G); } },
    frame(st, q, dt) { q.turn = (q.turn || 0) + dt * (1 + q.u * 16); },
    tap(st) { st.snd.play('glide'); },
  },
  icecream: {
    at: [2.85, 6.55], hit: 1.9, life: 1,
    look: [],
    draw(d, q) { d.stand(q.x, q.y, q.z, Math.PI); lean(d.P, Math.sin(q.t * 15) * 0.13 * q.u + Math.sin(q.t * 1.2) * 0.02); d.model(CONE, 1 + Math.sin(q.u * Math.PI) * 0.08); },
    tap(st, q) { st.snd.play('slurp'); spark(st, q.x, q.y - 0.6, q.z + 2.6, 12, ['#ff5f7a', '#ffe14d', '#3fa7ff', '#ffffff']); },
  },
  radio: {
    at: [-0.95, 4.35, 1.28], hit: 0.3, life: 8,
    look: [box(0, 0, 0.2, 0.36, 0.14, 0.2, '#ffb43f', G), cyl(-0.18, -0.15, 0.2, 0.12, 0.02, '#3b3f5c', S, [0, Math.PI / 2]), box(0.14, -0.15, 0.26, 0.13, 0.02, 0.07, '#fff6e0', G), orb(0.08, -0.16, 0.1, 0.035, '#ff4b5f', G), orb(0.2, -0.16, 0.1, 0.035, '#3fa7ff', G), rod(0.26, 0, 0.6, 0.012, 0.24, '#d9e2f2', MT, [1, 0.3])],
    frame(st, q, dt) { if (Math.random() < dt * (q.u > 0 ? 3 : 0.5)) notes(st, q.x, q.y - 0.2, q.z + 0.6, 1); },
    tap(st, q) { st.snd.tune(['orchard', 'beach', 'jungle', 'dino', 'snow', 'market', 'clouds', 'numbers'][q.n % 8]); st.snd.play('swap'); },
  },
  kite: {
    at: [-2.4, 9.5, 6.2], hit: 0, life: 2.4,
    look: [],
    draw(d, q) { const a = (1 - q.u) * TAU * (q.u > 0 ? 1 : 0), x = q.x + Math.sin(q.t * 0.7) * 0.5 + Math.sin(a) * 1.1, z = q.z + Math.sin(q.t * 1.1) * 0.25 + (1 - Math.cos(a)) * 0.7; d.stand(x, q.y, z, Math.PI); lean(d.P, Math.sin(q.t * 0.9) * 0.18 + a); d.model(KITE); let px = x, pz = z - 0.75; for (let i = 0; i < 6; i++) { px += Math.sin(q.t * 3 - i * 0.9) * 0.13; pz -= 0.24; d.put('blob', px, q.y, pz, 0.1, 0, 0, 0, 0.03, 0, 0, 0, 0.05, BRIGHT[i], G, 0.1); } },
    tap(st) { st.snd.play('glide'); st.snd.play('double'); },
  },
  rainbow: {
    at: [0, 11, 0], hit: 6.4, wide: 6, life: 2.5,
    look: [],
    draw(d, q) { for (let j = 0; j < 6; j++) { const R = 9.6 - j * 0.42; for (let i = 0; i < 22; i++) { const a = ((i + 0.5) / 22) * Math.PI, s = Math.sin(a), c = Math.cos(a), hot = q.u > 0 ? Math.max(0, Math.sin(q.t * 9 - i * 0.7 + j)) : 0; d.put('box', q.x - c * R, q.y, -1.2 + s * R * 0.86, s * R * 0.076, 0, c * R * 0.07, 0, 0.1, 0, -c * 0.21, 0, s * 0.21, ['#ff5f5f', '#ff9a3c', '#ffe14d', '#4fd46a', '#3fa7ff', '#a06bff'][j], S, 0.35 + hot * 0.6); } } },
    tap(st) { st.snd.play('gate'); },
  },
  fireworks: {
    at: [6.4, 5.4], hit: 0.6, life: 3.2,
    look: [cyl(0, 0, 0.12, 0.34, 0.12, '#3b3f5c'), ...many(3, (i) => { const x = -0.18 + i * 0.18; return [rod(x, 0, 0.55, 0.075, 0.3, BRIGHT[i * 2], G), cone(x, 0, 0.93, 0.09, 0.1, '#ffffff')]; })],
    frame(st, q, dt) {
      q.wait = (q.wait ?? 0) - dt;
      if (q.u > 0 && q.wait < 0) { q.wait = 0.5; const x = q.X + rnd(6), z = rnd(7.4, 5.2), c = pick(BRIGHT), c2 = pick(BRIGHT); st.snd.play('boom'); for (let i = 0; i < 44; i++) { const a = i * 2.39996, w = Math.sqrt((i + 0.5) / 44) * 4.6; st.bit({ x, y: 9, z, vx: Math.sin(a) * w, vz: Math.cos(a) * w, g: 1.7, drag: 1.1, s: 0.24, s1: 0.05, c: i % 2 ? c : c2, life: rnd(1.5, 1) }); } }
    },
    tap(st) { st.snd.play('toss'); },
  },
};
const BELL = [cone(0, 0, -0.24, 0.24, 0.24, '#ffc928', G), orb(0, 0, -0.08, 0.13, '#ffc928', G), hoop(0, 0, -0.44, 0.24, '#ffd95a'), orb(0, 0, -0.52, 0.07, '#d99a00', G)];
const LOCO = [box(0, 0, 0.17, 0.27, 0.14, 0.07, '#3b3f5c'), { m: 'cyl', p: [0.08, 0, 0.32], s: [0.12, 0.12, 0.2], c: '#ff4b5f', mat: G, turn: [1, Math.PI / 2] }, box(-0.17, 0, 0.38, 0.11, 0.14, 0.18, '#3fa7ff'), box(-0.17, 0, 0.58, 0.14, 0.17, 0.03, '#ffd23f', G), rod(0.18, 0, 0.5, 0.04, 0.1, '#3b3f5c', G), ...both((s) => [-0.16, 0.02, 0.19].flatMap((x) => [cyl(x, s * 0.14, 0.1, 0.08, 0.03, '#ffd23f', G, [0, Math.PI / 2])]))];
const CARS = ['#ffb43f', '#4fd46a', '#a06bff'].map((c) => [box(0, 0, 0.23, 0.24, 0.15, 0.12, c), ...many(4, (i) => [orb(-0.12 + (i % 2) * 0.22, -0.05 + Math.floor(i / 2) * 0.12, 0.38, 0.09, ['#ff4a40', '#ff9a1f', '#9ad14a', '#ffe14d'][i], G)]), ...both((s) => [-0.13, 0.13].flatMap((x) => [cyl(x, s * 0.14, 0.09, 0.07, 0.03, '#3b3f5c', G, [0, Math.PI / 2])]))]);
const HORSE = [orb(0, 0, 0.72, [0.42, 0.22, 0.24], '#e8b070', W), orb(0.42, 0, 1.08, [0.2, 0.15, 0.17], '#e8b070', W), orb(0.34, 0, 0.92, [0.15, 0.13, 0.25], '#e8b070', W, { turn: [1, 0.5] }), orb(0.6, 0, 1.02, [0.12, 0.12, 0.1], '#ffe0b8', W), ...both((s) => [orb(0.46, s * 0.14, 1.13, 0.035, INK, G), spike(0.32, s * 0.08, 1.3, 0.05, 0.09, '#e8b070', W), rod(-0.24, s * 0.16, 0.36, 0.05, 0.26, '#d99a55', W), rod(0.22, s * 0.16, 0.36, 0.05, 0.26, '#d99a55', W), ...many(7, (i) => { const u = (i - 3) / 3; return [rod(u * 0.62, s * 0.17, 0.06 + u * u * 0.13, 0.045, 0.118, '#ff5f7a', G, [1, Math.PI / 2 - u * 0.42])]; })]), ...many(5, (i) => [orb(0.24 - i * 0.05, 0, 1.24 - i * 0.12, 0.09, '#ffffff')]), orb(-0.46, 0, 0.72, [0.12, 0.08, 0.2], '#ffffff'), orb(0, 0, 0.94, [0.2, 0.24, 0.06], '#3fa7ff')];
const BIRD = [orb(0, 0, 0, [0.13, 0.13, 0.14], '#ffd23f'), { m: 'spike', p: [0, -0.16, 0], s: [0.04, 0.04, 0.07], c: '#ff8a2a', mat: G, turn: [0, Math.PI / 2] }, ...both((s) => [orb(s * 0.05, -0.11, 0.05, 0.022, INK, G), orb(s * 0.13, 0.02, -0.02, [0.04, 0.09, 0.07], '#ffb43f')])];
const CONE = [{ m: 'cone', p: [0, 0, 0.95], s: [0.62, 0.62, 0.95], c: '#e8a85a', mat: W, turn: [1, Math.PI] }, ...many(4, (i) => [hoop(0, 0, 0.55 + i * 0.38, (0.55 + i * 0.38) * 0.318, '#c98438', W, undefined, 0.35)]), orb(0, 0, 2.05, [0.72, 0.72, 0.42], '#ffd0e4'), orb(0, 0, 2.5, [0.55, 0.55, 0.36], '#fff6ea'), orb(0, 0, 2.86, [0.34, 0.34, 0.3], '#ffb0d0'), orb(0.02, 0, 3.2, 0.15, '#ff3b4a', G), rod(0.06, 0, 3.4, 0.015, 0.1, '#4fae4a', G, [1, 0.3]), ...eyes(-0.72, 2.08, 0.2, 0.08), ...smile(-0.73, 1.92, 0.08), ...blush(-0.68, 1.97, 0.36, 0.08), ...many(12, (i) => { const a = i * 2.4; return [orb(Math.sin(a) * 0.5, -0.12 - Math.abs(Math.cos(a)) * 0.38, 2.42 + (i % 4) * 0.12, [0.03, 0.03, 0.06], BRIGHT[i % 6], G)]; })];
const KITE = [{ m: 'cone', p: [0, 0, 0.3], s: [0.5, 0.03, 0.32], c: '#ff5f7a', mat: G }, { m: 'cone', p: [0, 0, -0.36], s: [0.5, 0.03, 0.36], c: '#3fa7ff', mat: G, turn: [1, Math.PI] }, rod(0, -0.03, -0.05, 0.02, 0.64, '#ffffff'), box(0, -0.03, -0.01, 0.5, 0.02, 0.02, '#ffffff', G)];

/** The boards of the terrace. */
const BOARDS = [...many(11, (i) => [box(0, 1.98 + i * 0.5, DECK - 0.09, WIDE, 0.238, 0.09, i % 2 ? '#e2b27a' : '#d9a56b', W)]), box(0, 1.72, DECK - 0.1, WIDE + 0.04, 0.03, 0.1, '#a8713f', W), ...many(9, (i) => [rod(-WIDE + 0.12 + i * ((WIDE * 2 - 0.24) / 8), 7.18, 0.62, 0.05, 0.5, '#ffffff')]), box(0, 7.18, 1.1, WIDE, 0.05, 0.04, '#ffffff'), box(0, 7.18, 0.72, WIDE, 0.03, 0.03, '#ffffff')];
export const CHAIRS = [-3.35, 0, 3.35];

export class CafeScene {
  constructor({ gifts = [], guests = [], fruits = ['#ff4a40', '#ffe14d', '#9ad14a'] } = {}) {
    Object.assign(this, { X: 0, t: 0, fruits, q: {}, gifts: [], party: 0 });
    this.guests = guests.map((g, i) => ({ ...g, i, x: CHAIRS[i], y: 0.15, wave: 0, born: 0.25 + i * 0.28 }));
    for (const g of gifts) this.put(g);
  }
  put(id) { const T = THINGS[id]; if (!T || this.q[id]) return; const [x, y, z = DECK] = T.at; this.q[id] = { x: this.X + x, y, z, X: this.X, t: 0, u: 0, n: 0, in: 1 }; this.gifts.push(id); }
  /** A new one falls out of the sky into its place. */
  gain(id) { this.put(id); this.q[id].in = 0; }
  has(id) { return !!this.q[id]; }
  frame(dt, st) {
    this.t += dt;
    st.bubbles ||= [];
    for (const id of this.gifts) {
      const T = THINGS[id], q = this.q[id];
      q.t = this.t; q.u = Math.max(0, q.u - dt / T.life);
      if (q.in < 1) { const was = q.in; q.in = Math.min(1, q.in + dt / 0.75); if (q.in === 1 && was < 1) { st.snd.play('done'); st.shake = 0.3; const [x, y, z] = this.mid(id); st.confetti(x, y - 0.4, z, 60); st.ringOf?.(x, y, q.z + 0.1, '#ffffff'); } continue; }
      T.frame?.(st, q, dt);
    }
    for (const b of st.bubbles) { b.t += dt; b.x += (b.vx + Math.sin(b.t * 1.7 + b.ph) * 0.35) * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz *= 1 - dt * 0.15; }
    st.bubbles = st.bubbles.filter((b) => b.t < b.life || (Math.random() < 0.3 && st.snd.play('blop', 5) && false));
    this.party = this.q.disco?.u > 0 ? 1 : Math.max(0, this.party - dt * 2);
  }
  /** The middle of a present. */
  mid(id) { const T = THINGS[id], q = this.q[id], f = T.follow?.(q); return [f ? q.X + f[0] : q.x, f ? f[1] : q.y, q.z + T.hit]; }
  draw(d, st) {
    const X = this.X, t = this.t;
    d.stand(X, 0, 0, Math.PI); d.model(BOARDS);
    d.stand(X, 4.9, DECK, Math.PI); d.model((this.parts ||= stall(() => 0.5, '#ff5f7a', false, this.fruits)));
    for (const id of this.gifts) {
      const T = THINGS[id], q = this.q[id], z = q.z;
      if (q.in < 1) { const u = q.in; q.z = z + (1 - u * u) * 7; } // (still falling)
      if (T.look.length) { d.stand(q.x, q.y, q.z, Math.PI); d.model(T.look); for (const [x, y] of T.twins || []) { d.stand(X + x, y, q.z, Math.PI); d.model(T.look); } }
      T.draw?.(d, q);
      q.z = z;
    }
    for (const g of this.guests) {
      const u = smooth((t - g.born) / 0.9), x = X + g.x + (1 - u) * (13 + g.i * 2), run = u < 1 ? Math.abs(Math.sin(t * 9 + g.i)) * 0.8 : 0;
      d.stand(x + 0.98, g.y - 0.05, 0.02, Math.PI);
      if (u > 0.98) { d.model(TABLE, 0.9); if (g.done) { d.stand(x + 0.98, g.y - 0.05, 0.78, Math.PI); layersOf(d, d.P, g.layers ||= (g.juice || ['#ff8fa0']).map((c, _, l) => ({ c, h: 1 / l.length })), { k: 0.8, t }); d.model(STRAW, 0.8); } }
      d.stand(x, g.y, 0.02, u < 1 ? Math.PI * 1.5 : Math.PI + 0.12);
      drawFriend(d, g.who, d.P, 1, { t: t + g.i, dance: this.party ? 1 : g.done ? 0.28 : 0, jump: run + (g.jump || 0), wave: u < 1 || !g.done || g.wave > 0 ? 1 : 0, solid: true });
      g.wave = Math.max(0, g.wave - 0.02); g.jump = Math.max(0, (g.jump || 0) - 0.03);
    }
  }
  thin(d, st) {
    for (const id of this.gifts) if (this.q[id].in >= 1) THINGS[id].thin?.(d, this.q[id]);
    for (const b of st.bubbles || []) { const k = b.r * Math.min(1, b.t * 4); d.put('orb', b.x, b.y, b.z, k, 0, 0, 0, k, 0, 0, 0, k, '#e4f6ff', MAT.glass, 0.1); }
  }
  /** Where a guest's head is, and the ground in front of them. */
  head(i) { const g = this.guests[i]; return [this.X + g.x, g.y, tallOf(g.who) + 0.25]; }
  foot(i) { const g = this.guests[i]; return [this.X + g.x + 0.3, -1.75, 0]; }
  /** x, y: on the screen. Returns { gift } or { guest } or null. */
  tap(st, x, y, size = 60) {
    let best = null;
    const look = (what, p, r, id) => { const s = st.spot(...p); if (!s) return; const dx = Math.max(0, Math.abs(s[0] - x) - (what === 'gift' ? THINGS[id].wide || 0 : 0) * size), e = Math.hypot(dx, s[1] - y) / r; if (e < 1 && (!best || e < best.e)) best = { e, [what]: id }; };
    for (const id of this.gifts) look('gift', this.mid(id), size * (THINGS[id].wide ? 0.55 : 1), id);
    for (const g of this.guests) { const h = this.head(g.i); look('guest', [h[0], h[1], h[2] * 0.5], size * 1.15, g.i); }
    if (best?.gift) this.play(st, best.gift);
    return best;
  }
  /** What a present does. */
  play(st, id) { const T = THINGS[id], q = this.q[id]; if (!q || q.in < 1) return; q.n++; q.u = 1; T.tap(st, q); if (id === 'disco') this.party = 1; }
}
void SW;
