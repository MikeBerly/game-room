/*
 * roll3-balls.js — what the balls look like in the 3D worlds: each one is painted on a flat picture that is then
 * wrapped round the ball (left to right goes round, top to bottom goes from pole to pole; the middle faces you).
 *
 *   paintBall(id) → canvas          id: a colour ('#ff6b4a'), an old style ('rainbow') or a coin ball ('beach')
 *   ballPic(id, px) → data URL      a small round picture of it, for the shop
 *   ballTint(id) → '#rrggbb'        its main colour
 *
 * COIN_BALLS are bought with the coins found in the 3D worlds.
 */
import { seeded } from './roll3-road.js';

const W = 512, H = 256, TAU = Math.PI * 2;
export const COIN_BALLS = [
  { id: 'beach', name: 'Beach ball', price: 60 },
  { id: 'melon', name: 'Watermelon', price: 80 },
  { id: 'soccer', name: 'Soccer ball', price: 100 },
  { id: 'bug', name: 'Ladybug', price: 120 },
  { id: 'swirl', name: 'Candy swirl', price: 140 },
  { id: 'cat', name: 'Kitty', price: 160 },
  { id: 'hoops', name: 'Basketball', price: 180 },
  { id: 'donut', name: 'Donut', price: 200 },
  { id: 'numbers', name: 'Numbers', price: 220 },
  { id: 'berry', name: 'Strawberry', price: 240 },
  { id: 'panda', name: 'Panda', price: 260 },
  { id: 'dinoegg', name: 'Dino egg', price: 280 },
  { id: 'bee', name: 'Bumblebee', price: 300 },
  { id: 'monster', name: 'Monster', price: 330 },
  { id: 'cookie', name: 'Cookie', price: 360 },
  { id: 'zebra', name: 'Zebra', price: 390 },
  { id: 'pumpkin', name: 'Pumpkin', price: 420 },
  { id: 'robot', name: 'Robot', price: 460 },
  { id: 'hearts', name: 'Hearts', price: 500 },
  { id: 'lava', name: 'Lava', price: 550 },
  { id: 'unicorn', name: 'Unicorn', price: 600 },
  { id: 'night', name: 'Night sky', price: 700 },
  { id: 'opal', name: 'Magic pearl', price: 850 },
  { id: 'king', name: 'Royal ball', price: 1000 },
];
export const coinBall = (id) => COIN_BALLS.find((b) => b.id === id);

function shade(hex, k) {
  const n = parseInt(hex.slice(1, 7), 16), f = (v) => Math.round(Math.max(0, Math.min(255, k > 1 ? v + (255 - v) * (k - 1) : v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
/** Something drawn at (u, v) as if on the ball: stretched sideways near the poles, and carried over the seam. */
function on(g, u, v, draw) {
  const k = 1 / Math.max(0.16, Math.sin(v * Math.PI));
  for (const s of [-1, 0, 1]) { const x = (u + s) * W; if (x < -160 || x > W + 160) continue; g.save(); g.translate(x, v * H); g.scale(k, 1); draw(g); g.restore(); }
}
const dot = (g, u, v, r, c) => on(g, u, v, () => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); });
const spread = (n, f) => { for (let i = 0; i < n; i++) f((i * 0.618034) % 1, Math.acos(1 - (2 * (i + 0.5)) / n) / Math.PI, i); };
const text = (g, u, v, t, px, c) => on(g, u, v, () => { g.font = `900 ${px}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, 0, 0); });
const bands = (g, list) => { let y = 0; for (const [h, c] of list) { g.fillStyle = c; g.fillRect(0, y * H, W, h * H + 1); y += h; } };
const wedges = (g, list, n = list.length) => { for (let i = 0; i < n; i++) { g.fillStyle = list[i % list.length]; g.fillRect((i / n) * W, 0, W / n + 1, H); } };
const cap = (g, c, h = 0.1) => { g.fillStyle = c; g.fillRect(0, 0, W, H * h); g.fillRect(0, H * (1 - h), W, H * h); };
/** Two eyes and a mouth in the middle (and the same on the back, so it always comes round again). */
function face(g, { eye = '#1d2142', mouth = 'smile', white = false, gap = 30, y = 0.45, r = 9 } = {}) {
  for (const u of [0.5, 0]) on(g, u, y, () => {
    for (const s of [-1, 1]) { if (white) { g.fillStyle = '#fff'; g.beginPath(); g.arc(s * gap, 0, r * 1.7, 0, 7); g.fill(); } g.fillStyle = eye; g.beginPath(); g.arc(s * gap, 0, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(s * gap - 3, -3, r * 0.32, 0, 7); g.fill(); }
    g.strokeStyle = eye; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath();
    if (mouth === 'smile') { g.arc(0, 16, 20, 0.35, Math.PI - 0.35); g.stroke(); } else if (mouth === 'cat') { g.arc(-8, 26, 8, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(8, 26, 8, 0, Math.PI); g.stroke(); }
  });
}
const noise = (g, seed, n, c, lo, hi, a = 1) => { const r = seeded(seed); g.globalAlpha = a; for (let i = 0; i < n; i++) dot(g, r(), 0.06 + r() * 0.88, lo + r() * (hi - lo), Array.isArray(c) ? c[Math.floor(r() * c.length)] : c); g.globalAlpha = 1; };
const star = (g, u, v, s, c) => on(g, u, v, () => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? s * 0.45 : s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
const heart = (g, u, v, s, c) => on(g, u, v, () => { g.fillStyle = c; g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 1.7, -s * 0.2, -s * 0.8, -s * 1.3, 0, -s * 0.45); g.bezierCurveTo(s * 0.8, -s * 1.3, s * 1.7, -s * 0.2, 0, s); g.fill(); });

const PAINT = {
  // the ones that were already in My Ball
  rainbow: (g) => { wedges(g, ['#ff5f5f', '#ff9a3c', '#ffd93c', '#4fd46a', '#3fa7ff', '#8a5cff', '#ff6fc0', '#ff5f5f'], 8); cap(g, '#ffffff', 0.07); },
  smiley: (g) => { fill(g, '#ffd23f'); face(g, { r: 11, gap: 28 }); },
  planet: (g) => { fill(g, '#3f8cff'); noise(g, 4, 26, ['#57c26a', '#6fd07c'], 14, 34); cap(g, '#f3fbff', 0.12); noise(g, 9, 14, '#ffffff', 8, 18, 0.55); },
  galaxy: (g) => { fill(g, '#2a1f5e'); noise(g, 3, 26, ['#5b3fa0', '#3a4bb0', '#a03f98'], 18, 44, 0.45); noise(g, 5, 90, ['#ffffff', '#ffe9a8', '#a8d8ff'], 1.2, 3.4); },
  disco: (g) => { const r = seeded(6), C = ['#e8ecf4', '#b8c0cc', '#98a2b4', '#ffd6f2', '#c8f0ff', '#fff3b8']; for (let y = 0; y < 12; y++) for (let x = 0; x < 24; x++) { g.fillStyle = C[Math.floor(r() * C.length)]; g.fillRect(x * (W / 24) + 1, y * (H / 12) + 1, W / 24 - 2, H / 12 - 2); } },
  fire: (g) => { fill(g, '#ff5a1f'); noise(g, 8, 44, ['#ff8a1f', '#ffc23a', '#ffe06a'], 10, 30, 0.8); noise(g, 2, 16, '#d92a0f', 10, 22, 0.6); },
  gold: (g) => { fill(g, '#f5b915'); spread(14, (u, v) => star(g, u, v, 20, '#ffe78a')); cap(g, '#d99a08', 0.05); },
  crystal: (g) => facets(g, '#7fd8ff', 7),
  treasure: (g) => { fill(g, '#a5622a'); bands(g, [[0.2, '#a5622a'], [0.06, '#f5c02a'], [0.48, '#b9733a'], [0.06, '#f5c02a'], [0.2, '#a5622a']]); for (let i = 0; i < 6; i++) { g.fillStyle = '#f5c02a'; g.fillRect((i / 6) * W, 0, 14, H); } dot(g, 0.54, 0.5, 20, '#ffe07a'); dot(g, 0.04, 0.5, 20, '#ffe07a'); },
  ruby: (g) => facets(g, '#ff2f62', 5),
  moon: (g) => { fill(g, '#c9cfe0'); noise(g, 12, 26, '#aab2c8', 8, 26); noise(g, 13, 14, '#dfe4f0', 6, 14); },
  // bought with coins
  beach: (g) => { wedges(g, ['#ff4d4d', '#ffffff', '#ffc93c', '#ffffff', '#3fa7ff', '#ffffff', '#35c27a', '#ffffff']); cap(g, '#ffffff', 0.06); },
  melon: (g) => { fill(g, '#5fc24a'); for (let i = 0; i < 9; i++) { g.strokeStyle = '#2f7d34'; g.lineWidth = 20; g.lineJoin = 'round'; g.beginPath(); for (let y = -10; y <= H + 10; y += 16) g.lineTo((i / 9) * W + 18 + Math.sin(y * 0.09 + i * 2) * 8, y); g.stroke(); } },
  soccer: (g) => { fill(g, '#ffffff'); const P = [[0.02, 0]]; for (let i = 0; i < 5; i++) P.push([i / 5, 0.352], [i / 5 + 0.1, 0.648]); P.push([0.5, 0.999], [0.5, 0.001]); g.strokeStyle = '#aab2c8'; g.lineWidth = 3; for (let i = 0; i < 5; i++) for (const [a, b, c, d] of [[i / 5, 0.352, i / 5 + 0.1, 0.648], [i / 5 + 0.1, 0.648, i / 5 + 0.2, 0.352], [i / 5, 0.352, i / 5, 0], [i / 5 + 0.1, 0.648, i / 5 + 0.1, 1]]) { g.beginPath(); g.moveTo(a * W, b * H); g.lineTo(c * W, d * H); g.stroke(); } for (const [u, v] of P) on(g, u, v, () => { g.fillStyle = '#23283f'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; g.lineTo(Math.cos(a) * 25, Math.sin(a) * 25); } g.fill(); }); },
  bug: (g) => { fill(g, '#ff3b3b'); g.fillStyle = '#23283f'; g.fillRect(0.245 * W, 0, 8, H); g.fillRect(0.745 * W, 0, 8, H); for (const [u, v] of [[0.12, 0.35], [0.12, 0.68], [0.35, 0.3], [0.36, 0.62], [0.64, 0.3], [0.63, 0.62], [0.88, 0.35], [0.88, 0.68]]) dot(g, u, v, 17, '#23283f'); for (const u of [0.5, 0]) { dot(g, u, 0.42, 46, '#23283f'); } face(g, { white: true, eye: '#23283f', gap: 19, y: 0.38, r: 6, mouth: '' }); },
  swirl: (g) => { const n = 10; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff4d7d'; g.beginPath(); for (let y = 0; y <= H; y += 8) g.lineTo(((i / n) + (y / H) * 0.45) * W, y); for (let y = H; y >= 0; y -= 8) g.lineTo((((i + 1) / n) + (y / H) * 0.45) * W + 1, y); g.fill(); g.beginPath(); for (let y = 0; y <= H; y += 8) g.lineTo(((i / n) + (y / H) * 0.45 - 1) * W, y); for (let y = H; y >= 0; y -= 8) g.lineTo((((i + 1) / n) + (y / H) * 0.45 - 1) * W + 1, y); g.fill(); } },
  cat: (g) => { fill(g, '#ffa94d'); for (const u of [0.18, 0.25, 0.32, 0.68, 0.75, 0.82]) { g.fillStyle = '#e07f22'; g.fillRect(u * W, H * 0.12, 12, H * 0.5); } for (const u of [0.5, 0]) { dot(g, u, 0.6, 38, '#fff3dc'); on(g, u, 0.5, () => { g.fillStyle = '#ff7a9a'; g.beginPath(); g.moveTo(-8, 4); g.lineTo(8, 4); g.lineTo(0, 13); g.fill(); g.strokeStyle = '#a65a18'; g.lineWidth = 3; for (const s of [-1, 1]) for (const d of [0, 10]) { g.beginPath(); g.moveTo(s * 26, 16 + d * 0.7); g.lineTo(s * 58, 10 + d * 1.6); g.stroke(); } }); for (const s of [-1, 1]) on(g, u + s * 0.075, 0.2, () => { g.fillStyle = '#e07f22'; g.beginPath(); g.moveTo(-18, 14); g.lineTo(s * 6, -24); g.lineTo(18, 14); g.fill(); }); } face(g, { mouth: 'cat', y: 0.42, eye: '#2b5a2a' }); },
  hoops: (g) => { fill(g, '#ff8a2a'); g.strokeStyle = '#33241c'; g.lineWidth = 7; for (const u of [0, 0.25, 0.5, 0.75, 1]) { g.beginPath(); g.moveTo(u * W, 0); g.lineTo(u * W, H); g.stroke(); } g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); for (const u of [0.125, 0.625]) { g.beginPath(); g.ellipse(u * W, H / 2, 46, 84, 0, 0, 7); g.stroke(); } },
  donut: (g) => { fill(g, '#e0a562'); g.fillStyle = '#ff8fc4'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * 0.6 + Math.sin((x / W) * TAU * 6) * 14); g.lineTo(W, 0); g.fill(); const r = seeded(4); for (let i = 0; i < 70; i++) { const u = r(), v = 0.06 + r() * 0.44; on(g, u, v, () => { g.rotate(r() * 6); g.fillStyle = ['#fff', '#ffe14d', '#57c8ff', '#8a5cff', '#6fdc7a'][i % 5]; g.fillRect(-7, -2.5, 14, 5); }); } },
  numbers: (g) => { wedges(g, ['#fff3cf', '#d9f2ff', '#ffe0ee', '#e2f8d8']); const C = ['#ff4d4d', '#3f8cff', '#35a85a', '#a04dff', '#ff8a1f']; for (let i = 0; i < 6; i++) { text(g, i / 6 + 0.083, 0.36, String(i + 1), 66, C[i % 5]); text(g, i / 6, 0.68, String(((i + 6) % 10)), 58, C[(i + 2) % 5]); } text(g, 0.5, 0.1, '9', 34, '#ff4d4d'); },
  berry: (g) => { fill(g, '#ff3352'); spread(40, (u, v) => { if (v > 0.24) on(g, u, v, () => { g.fillStyle = '#ffe07a'; g.beginPath(); g.ellipse(0, 0, 3.6, 6, 0, 0, 7); g.fill(); }); }); g.fillStyle = '#3fae4a'; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 16; i++) g.lineTo((i / 16) * W, i % 2 ? H * 0.12 : H * 0.29); g.lineTo(W, 0); g.fill(); },
  panda: (g) => { fill(g, '#ffffff'); for (const u of [0.5, 0]) { for (const s of [-1, 1]) { on(g, u + s * 0.062, 0.45, () => { g.rotate(s * 0.4); g.fillStyle = '#23283f'; g.beginPath(); g.ellipse(0, 0, 17, 23, 0, 0, 7); g.fill(); }); dot(g, u + s * 0.1, 0.19, 24, '#23283f'); } } g.fillStyle = '#23283f'; g.fillRect(0, H * 0.76, W, H * 0.24); face(g, { eye: '#ffffff', r: 7, gap: 29, y: 0.45, mouth: '' }); for (const u of [0.5, 0]) { dot(g, u, 0.56, 9, '#23283f'); on(g, u, 0.58, () => { g.strokeStyle = '#23283f'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(0, 6, 13, 0.4, Math.PI - 0.4); g.stroke(); }); } },
  dinoegg: (g) => { fill(g, '#fff0c9'); noise(g, 21, 26, ['#6fd07c', '#3fae6a', '#8fe0a0'], 9, 25); cap(g, '#fff7e2', 0.05); },
  bee: (g) => { bands(g, [[0.12, '#33241c'], [0.14, '#ffd23f'], [0.1, '#33241c'], [0.34, '#ffd23f'], [0.1, '#33241c'], [0.1, '#ffd23f'], [0.1, '#33241c']]); face(g, { y: 0.5, r: 9, gap: 26 }); for (const u of [0.25, 0.75]) for (const s of [-1, 1]) on(g, u + s * 0.05, 0.4, () => { g.fillStyle = '#ffffffcc'; g.beginPath(); g.ellipse(0, 0, 20, 34, s * 0.6, 0, 7); g.fill(); }); },
  monster: (g) => { fill(g, '#ff7ab8'); noise(g, 31, 20, ['#ff5aa4', '#ff9ccb'], 8, 20); for (const u of [0.5, 0]) { for (const [d, v, r] of [[-0.062, 0.42, 21], [0, 0.33, 25], [0.062, 0.42, 21]]) { dot(g, u + d, v, r, '#ffffff'); dot(g, u + d, v + 0.012, r * 0.5, '#1d2142'); dot(g, u + d - 0.007, v - 0.012, r * 0.18, '#ffffff'); } on(g, u, 0.66, () => { g.fillStyle = '#4a1f4a'; g.beginPath(); g.arc(0, -8, 34, 0, Math.PI); g.fill(); g.fillStyle = '#ffffff'; for (const x of [-20, 0, 20]) { g.beginPath(); g.moveTo(x - 8, -8); g.lineTo(x + 8, -8); g.lineTo(x, 6); g.fill(); } }); } },
  cookie: (g) => { fill(g, '#dba765'); noise(g, 41, 30, '#c98f4d', 6, 16, 0.6); spread(26, (u, v, i) => dot(g, u, v, 9 + (i % 3) * 2, '#55321f')); },
  zebra: (g) => { fill(g, '#ffffff'); for (let i = 0; i < 15; i++) { g.strokeStyle = '#23283f'; g.lineWidth = 9 + (i % 3) * 3; g.beginPath(); for (let y = -8; y <= H + 8; y += 12) g.lineTo((i / 15) * W + 12 + Math.sin(y * 0.05 + i * 1.7) * 13, y); g.stroke(); } },
  pumpkin: (g) => { fill(g, '#ff8a1f'); for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#ff9a3a' : '#ee7410'; g.fillRect((i / 12) * W, 0, W / 12, H); } for (const u of [0.5, 0]) on(g, u, 0.48, () => { g.fillStyle = '#4a2408'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 34, 0); g.lineTo(s * 12, 0); g.lineTo(s * 23, -20); g.fill(); } g.beginPath(); g.moveTo(-36, 16); g.quadraticCurveTo(0, 56, 36, 16); g.lineTo(20, 24); g.lineTo(12, 18); g.lineTo(0, 28); g.lineTo(-12, 18); g.lineTo(-20, 24); g.fill(); }); g.fillStyle = '#4f9a3a'; g.fillRect(0, 0, W, H * 0.09); },
  robot: (g) => { fill(g, '#aeb9d0'); g.strokeStyle = '#7d88a3'; g.lineWidth = 4; for (const v of [0.22, 0.78]) { g.beginPath(); g.moveTo(0, v * H); g.lineTo(W, v * H); g.stroke(); } for (let i = 0; i < 12; i++) { dot(g, i / 12, 0.15, 4, '#7d88a3'); dot(g, i / 12, 0.85, 4, '#7d88a3'); } for (const u of [0.5, 0]) on(g, u, 0.48, () => { g.fillStyle = '#23304f'; g.beginPath(); g.roundRect?.(-58, -40, 116, 78, 18); g.fill(); g.fillStyle = '#5ff0ff'; for (const s of [-1, 1]) { g.beginPath(); g.roundRect?.(s * 26 - 12, -22, 24, 24, 7); g.fill(); } g.fillRect(-24, 16, 48, 8); }); for (const u of [0.25, 0.75]) dot(g, u, 0.5, 22, '#ff8a2a'); },
  hearts: (g) => { fill(g, '#ffd6e8'); spread(20, (u, v, i) => heart(g, u, v, 14 + (i % 3) * 3, ['#ff3b6b', '#ff7ab0', '#d92a8a'][i % 3])); },
  lava: (g) => { fill(g, '#2b1a1a'); const r = seeded(17); g.lineCap = 'round'; for (let i = 0; i < 26; i++) { let x = r() * W, y = r() * H; for (const [w, c] of [[11, '#ff4a0f'], [5, '#ffd23f']]) { const q = seeded(100 + i); let a = x, b = y; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a, b); for (let j = 0; j < 4; j++) { a += (q() - 0.5) * 90; b += (q() - 0.5) * 60; g.lineTo(a, b); } g.stroke(); } } },
  unicorn: (g) => { fill(g, '#ffffff'); ['#ff8fc4', '#ffb86b', '#ffe66b', '#8fe09a', '#8fcfff', '#c7a6ff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, H * (0.03 + i * 0.035), W, H * 0.036); }); face(g, { y: 0.5, gap: 28 }); for (const u of [0.5, 0]) { for (const s of [-1, 1]) dot(g, u + s * 0.1, 0.6, 12, '#ffc6dd'); star(g, u, 0.32, 17, '#ffd23f'); } spread(12, (u, v) => { if (Math.abs(u - 0.5) > 0.16 && u > 0.14 && u < 0.86 && v > 0.3) star(g, u, v, 9, '#ffc6f0'); }); },
  night: (g) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0d1640'); q.addColorStop(0.6, '#3a4f9f'); q.addColorStop(1, '#7a5cc0'); g.fillStyle = q; g.fillRect(0, 0, W, H); spread(46, (u, v, i) => star(g, u, v, 3 + (i % 4) * 2.4, '#fff2a8')); for (const u of [0.5, 0]) { dot(g, u, 0.45, 32, '#fff2c0'); dot(g, u + 0.032, 0.41, 27, '#2a3a80'); } },
  opal: (g) => { fill(g, '#f3f0ff'); noise(g, 51, 40, ['#ffd0ec', '#c8f4ff', '#d9ffd8', '#fff3c0', '#dccfff'], 22, 50, 0.55); noise(g, 52, 30, '#ffffff', 2, 6, 0.9); },
  king: (g) => { fill(g, '#6a2fc0'); bands(g, [[0.4, '#6a2fc0'], [0.2, '#ffc93c'], [0.4, '#6a2fc0']]); g.fillStyle = '#ffc93c'; g.beginPath(); g.moveTo(0, H * 0.42); for (let i = 0; i <= 16; i++) g.lineTo((i / 16) * W, H * (i % 2 ? 0.24 : 0.42)); g.lineTo(W, H * 0.42); g.fill(); for (let i = 0; i < 8; i++) { dot(g, (i + 0.5) / 8, 0.23, 7, '#ffffff'); dot(g, (i + 0.5) / 8, 0.5, 11, ['#ff3b6b', '#38c8ff', '#4fdc7a', '#ff8a1f'][i % 4]); star(g, i / 8, 0.75, 12, '#ffc93c'); } },
};
function facets(g, c, seed) {
  const r = seeded(seed), n = 16, m = 8, P = [];
  for (let y = 0; y <= m; y++) for (let x = 0; x <= n; x++) P.push([(x + (y % 2) * 0.5) * (W / n), y * (H / m)]);
  for (let y = 0; y < m; y++) for (let x = -1; x < n; x++) for (const t of [0, 1]) { const at = (i, j) => [(i + (j % 2) * 0.5) * (W / n), j * (H / m)], a = t ? [at(x, y), at(x + 1, y), at(x + (y % 2), y + 1)] : [at(x + 1, y), at(x + (y % 2), y + 1), at(x + 1 + (y % 2), y + 1)]; g.fillStyle = shade(c, 0.75 + r() * 0.75); g.strokeStyle = g.fillStyle; g.beginPath(); a.forEach((p) => g.lineTo(...p)); g.closePath(); g.fill(); g.stroke(); }
}
/** Another game brings its own: draw(g, part) paints it on 512 x 256; what comes after a colon in the id is the part. */
export const addBall = (id, draw) => { PAINT[id] = draw; };
export const paintKit = { W, H, TAU, fill, on, dot, spread, noise, cap, face, star };
const made = new Map();
export function paintBall(id) {
  if (made.has(id)) return made.get(id);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const [name, part] = (id || '').split(':');
  if (PAINT[name]) PAINT[name](g, part);
  else { const c = /^#/.test(id || '') ? id : '#ff6b4a'; fill(g, c); spread(9, (u, v) => dot(g, u, v, 17, shade(c, 1.55))); g.fillStyle = shade(c, 0.8); g.fillRect(0, H * 0.47, W, H * 0.06); }
  made.set(id, cv);
  return cv;
}
const tints = new Map();
/** The one colour that says most about a ball (for a friend's see-through ball). */
export function ballTint(id) {
  if (/^#/.test(id)) return id;
  if (!tints.has(id)) {
    const D = paintBall(id).getContext('2d').getImageData(0, 0, W, H).data, q = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < D.length; i += 4 * 331) { n++; for (let k = 0; k < 3; k++) q[k] += D[i + k]; }
    tints.set(id, '#' + q.map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join(''));
  }
  return tints.get(id);
}
const pics = new Map();
export function ballPic(id, px = 72) {
  const key = id + px;
  if (pics.has(key)) return pics.get(key);
  const src = paintBall(id).getContext('2d').getImageData(0, 0, W, H).data, cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const g = cv.getContext('2d'), out = g.createImageData(px, px), D = out.data, tilt = 0.25, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const a = ((x + 0.5) / px) * 2.04 - 1.02, b = 1.02 - ((y + 0.5) / px) * 2.04, q = a * a + b * b, o = (y * px + x) * 4;
    if (q > 1.04) continue;
    const c = Math.sqrt(Math.max(0, 1 - q)), z = b * ct + c * st, f = c * ct - b * st;
    const u = (Math.atan2(a, f) / TAU + 0.5) * W, v = (Math.acos(Math.max(-1, Math.min(1, z))) / Math.PI) * H, i = (Math.min(H - 1, v | 0) * W + ((u | 0) % W)) * 4;
    const l = 0.62 + 0.45 * Math.max(0, -a * 0.35 + b * 0.55 + c * 0.75), hi = Math.max(0, -a * 0.4 + b * 0.55 + c * 0.73) ** 40 * 170;
    for (let k = 0; k < 3; k++) D[o + k] = Math.min(255, src[i + k] * l + hi);
    D[o + 3] = 255 * Math.max(0, Math.min(1, (1.0 - Math.sqrt(q)) * px * 0.5 + 0.5));
  }
  g.putImageData(out, 0, 0);
  const url = cv.toDataURL();
  pics.set(key, url);
  return url;
}
