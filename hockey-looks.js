/*
 * hockey-looks.js — how the tables look: the world each one stands in (LOOKS), the picture on the table (paintTop), and
 * the things on it (THING_LOOKS, one for each kind in hockey-things.js). Drawn by hockey-draw.js.
 */
import { THEMES } from './roll3-themes.js';
import { MAT, shade } from './roll3-things.js';
import { clamp, lerp, smooth, seeded } from './hockey-math.js';
import { SURPRISES } from './hockey-things.js';

const TAU = Math.PI * 2, { gloss: G, soft: S, glow: GL, metal: MT, swirl: SW, wood: W } = MAT;
const theme = (id, more) => ({ ...THEMES[id], fog: 0.006, ...more });

/**
 * top, line, line2: the table and its lines. trim, body: its edge and sides. ground: what it stands on (null: it floats).
 * big, small: the scenery (roll3-props.js). glow: how much its lines shine. art(g, X, Y, u, r): draws on the table.
 */
export const LOOKS = {
  toy: {
    theme: theme('toy', { sky: { top: '#5aaaf5', mid: '#cfeeff', low: '#b9e4ff' } }), top: '#fff6e4', dots: '#ecdcbc', line: '#ff5b5b', line2: '#3f8cff', trim: '#ffc93c', body: '#c98a4e', bodyMat: W, ground: '#8fd08c', rug: ['#ff9a8a', '#fff1d6', '#7fb8ff', '#fff1d6'],
    big: ['blocks', 'house', 'tree', 'castle', 'tree', 'ferris', 'blocks'], small: ['drum', 'crayon', 'blocks', 'top', 'flower', 'bush'],
    art(g, X, Y, u, r) { const C = ['#ffd9d0', '#d3e8ff', '#fff0b8', '#d5f3d6']; for (let i = 0; i < 46; i++) { g.save(); g.translate(X(r() * 10 - 5), Y(r() * 16 - 8)); g.rotate(r() * 6); g.fillStyle = C[i % 4]; const k = u * (0.16 + r() * 0.14); i % 3 === 0 ? g.fillRect(-k, -k, k * 2, k * 2) : i % 3 === 1 ? disc(g, 0, 0, k) : tri(g, k * 1.3); g.restore(); } },
  },
  dino: {
    theme: theme('dino'), top: '#f8e6b6', dots: '#e6cb8f', line: '#57b84a', line2: '#ff8a3d', trim: '#6fc24a', body: '#a8713f', bodyMat: W, ground: '#7fc456', rug: ['#e8cf8e', '#f2dfa6'],
    big: ['palm', 'volcano', 'palm', 'threehorn', 'palm', 'plateback', 'tree'], small: ['fern', 'egg', 'fern', 'bone', 'mushroom', 'flower'],
    art(g, X, Y, u, r) { g.fillStyle = '#edd39a'; for (let i = 0; i < 20; i++) foot(g, X(r() * 9 - 4.5), Y(r() * 15 - 7.5), u * (0.3 + r() * 0.2), r() * 6.3); },
  },
  sweet: {
    theme: theme('sweet'), top: '#ffe9f4', dots: '#ffcfe4', line: '#ff5fa2', line2: '#8a5cff', trim: '#ffffff', body: '#8a5638', ground: '#ffcfe4', rug: ['#ffffff', '#ff9fcb', '#ffffff'],
    big: ['lollipop', 'icecream', 'cupcake', 'cake', 'donut', 'cane', 'lollipop'], small: ['gumdrop', 'cookie', 'gumdrop', 'cane', 'cupcake'],
    art(g, X, Y, u, r) { const C = ['#ffb3d4', '#a8e4ff', '#ffe08a', '#c6b3ff', '#bdf0b0']; g.lineCap = 'round'; g.lineWidth = u * 0.09; for (let i = 0; i < 120; i++) { const x = X(r() * 10 - 5), y = Y(r() * 16 - 8), a = r() * 6.3, k = u * 0.13; g.strokeStyle = C[i % 5]; g.beginPath(); g.moveTo(x - Math.cos(a) * k, y - Math.sin(a) * k); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); g.stroke(); } },
  },
  snow: {
    theme: theme('snow', { sky: { top: '#5b9be0', mid: '#d5ecfb', low: '#c4e2f5' } }), top: '#e8f6ff', dots: '#cfe6f6', line: '#ff5a5a', line2: '#3f8cff', trim: '#ffffff', body: '#5f9fd8', ground: '#d9ebf8', rug: ['#bfe2f7', '#d6eefb'],
    big: ['pine', 'igloo', 'pine', 'iceberg', 'snowman', 'pine', 'cabin'], small: ['pine', 'snowman', 'iceberg', 'pine'],
    art(g, X, Y, u, r) { g.lineWidth = u * 0.025; for (let i = 0; i < 46; i++) { const x = X(r() * 10 - 5), y = Y(r() * 16 - 8), k = u * (0.5 + r() * 1.5), a = r() * 6.3; g.strokeStyle = i % 2 ? '#ffffff' : '#cde5f5'; g.beginPath(); g.arc(x, y, k, a, a + 0.5 + r()); g.stroke(); } g.strokeStyle = '#ffffff'; g.lineWidth = u * 0.05; for (let i = 0; i < 12; i++) flake(g, X(r() * 9 - 4.5), Y(r() * 15 - 7.5), u * (0.2 + r() * 0.2)); },
  },
  bots: {
    theme: theme('bots'), top: '#dfe6f2', dots: '#c3cde0', line: '#ff6a3d', line2: '#2fb5b0', trim: '#ffb43f', body: '#4a5474', bodyMat: MT, ground: '#99a4c0', rug: ['#ffb43f', '#4a5474', '#6b769c'],
    big: ['gear', 'chimney', 'tank', 'arm', 'gear', 'robot'], small: ['crate', 'lamp', 'gear', 'crate', 'tank'],
    art(g, X, Y, u) { g.strokeStyle = '#c9d3e4'; g.lineWidth = u * 0.05; for (let y = -8; y <= 8; y += 2) { g.beginPath(); g.moveTo(X(-5), Y(y)); g.lineTo(X(5), Y(y)); g.stroke(); } for (const x of [-2.5, 2.5]) { g.beginPath(); g.moveTo(X(x), Y(-8)); g.lineTo(X(x), Y(8)); g.stroke(); } g.fillStyle = '#b3bfd6'; for (let y = -8; y < 8; y += 2) for (let x = -5; x < 5; x += 2.5) for (const [a, b] of [[0.25, 0.25], [2.25, 0.25], [0.25, 1.75], [2.25, 1.75]]) disc(g, X(x + a), Y(y + b), u * 0.06); },
  },
  space: {
    theme: theme('space', { sun: [0.35, -0.4, 0.85], fog: 0.006, sunPower: 1.15 }), top: '#17163f', dots: '#2c2b66', line: '#ff5fd2', line2: '#38e8ff', trim: '#8a7bff', body: '#3a3790', floats: true, glow: 0.9,
    big: ['planet', 'planet', 'moonlet', 'saucer', 'planet', 'rocket'], small: ['asteroid', 'star', 'moonlet', 'crystal'],
    art(g, X, Y, u, r) { for (let i = 0; i < 90; i++) { g.fillStyle = ['#8f8fe0', '#6f6fc4', '#ffffff', '#b8a0ff'][i % 4]; disc(g, X(r() * 10 - 5), Y(r() * 16 - 8), u * (0.015 + r() * 0.035)); } g.strokeStyle = '#3b3a86'; g.lineWidth = u * 0.03; for (const k of [2.6, 3.7, 4.8]) { g.beginPath(); g.ellipse(X(0), Y(0), u * k, u * k, 0, 0, TAU); g.stroke(); } },
  },
  dream: {
    theme: theme('dream'), top: '#fbf4ff', dots: '#e6d9f8', line: '#ff8fd0', line2: '#7fb8ff', trim: '#ffd84a', body: '#a08fe8', floats: true,
    big: ['rainbow', 'balloon', 'cloud', 'cloud', 'star', 'cloud'], small: ['cloud', 'star', 'cloud', 'crystal'],
    art(g, X, Y, u) { const C = ['#ffd0dc', '#ffe3c4', '#fff6c8', '#d3f3d0', '#cfe6ff', '#e2d4ff']; for (const s of [-1, 1]) C.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = u * 0.36; g.beginPath(); g.arc(X(0), Y(8 * s), u * (6.4 - i * 0.36), 0, TAU); g.stroke(); }); },
  },
  castle: {
    theme: { ...theme('toy'), sky: { top: '#1a1240', mid: '#ff9a5c', low: '#5a2a6a', stars: true }, sunColor: '#ffd0a0', sunPower: 1.1, up: '#e0c8ff', down: '#8a5a90', upPower: 0.66, cloud: null, fog: 0.006 }, top: '#33205c', dots: '#46307a', line: '#ffb52e', line2: '#ff6a4a', trim: '#ffc93c', body: '#6a4a9a', ground: '#6a4a94', rug: ['#ffc93c', '#b8304a', '#d1405a'], glow: 0.7,
    big: ['castle', 'tree', 'castle', 'pine', 'crystal'], small: ['lamp', 'bush', 'crystal', 'mushroom'],
    art(g, X, Y, u, r) { g.strokeStyle = '#3f2a6e'; g.lineWidth = u * 0.05; for (let i = 0; i < 16; i++) for (let j = 0; j < 7; j++) g.strokeRect(X(-5 + j * 1.7 - (i % 2) * 0.85), Y(8 - i), u * 1.7, u); },
  },
};
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const tri = (g, k) => { g.beginPath(); g.moveTo(0, -k); g.lineTo(k, k * 0.8); g.lineTo(-k, k * 0.8); g.fill(); };
const foot = (g, x, y, k, a) => { g.save(); g.translate(x, y); g.rotate(a); disc(g, 0, k * 0.35, k * 0.5); for (const d of [-0.5, 0, 0.5]) { g.save(); g.rotate(d); g.beginPath(); g.ellipse(0, -k * 0.55, k * 0.17, k * 0.45, 0, 0, TAU); g.fill(); g.restore(); } g.restore(); };
const flake = (g, x, y, k) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; g.beginPath(); g.moveTo(x - Math.cos(a) * k, y - Math.sin(a) * k); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); g.stroke(); } };

/** The picture on top of the table: lines like a real air hockey table, the little holes, and something of its world. */
export function paintTop(L, { w, h, emblem = '', colors = [], above = false }) {
  const cv = document.createElement('canvas'), u = 1024 / (Math.max(w, h * 0.66) * 2);
  cv.width = Math.round(w * 2 * u); cv.height = Math.round(h * 2 * u);
  const g = cv.getContext('2d'), X = (x) => (x + w) * u, Y = (y) => (h - y) * u, r = seeded(17);
  g.fillStyle = L.top; g.fillRect(0, 0, cv.width, cv.height);
  g.save(); L.art?.(g, X, Y, u, r); g.restore();
  // the holes the air comes out of
  g.fillStyle = L.dots;
  for (let y = 0.5; y < h; y += 0.8) for (let x = 0.4; x < w; x += 0.8) for (const a of [-1, 1]) for (const b of [-1, 1]) disc(g, X(x * a), Y(y * b), u * 0.055);
  // lines
  const line = (c, k, path) => { g.strokeStyle = c; g.lineWidth = u * k; g.beginPath(); path(); g.stroke(); };
  g.lineCap = 'butt';
  if (colors[1] || colors[3]) { // for three or four: from the corners to the middle
    g.globalAlpha = 0.55;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) line(L.line, 0.1, () => { g.moveTo(X(a * w), Y(b * h)); g.lineTo(X(a * 1.5 * (w / Math.max(w, h))), Y(b * 1.5 * (h / Math.max(w, h)))); });
    g.globalAlpha = 1;
  } else line(L.line, 0.13, () => { g.moveTo(X(-w), Y(0)); g.lineTo(X(w), Y(0)); });
  g.fillStyle = L.top; disc(g, X(0), Y(0), u * 1.62);
  line(L.line, 0.13, () => g.arc(X(0), Y(0), u * 1.62, 0, TAU));
  const crease = (s) => { const c = colors[s]; if (!c) return; const [x, y] = [[0, -h], [w, 0], [0, h], [-w, 0]][s]; g.fillStyle = c; g.globalAlpha = L.glow ? 0.32 : 0.16; disc(g, X(x), Y(y), u * 2.7); g.globalAlpha = 1; line(L.line2, 0.11, () => g.arc(X(x), Y(y), u * 2.7, 0, TAU)); };
  for (let s = 0; s < 4; s++) crease(s);
  if (emblem) { g.font = `${Math.round(u * 1.95)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = L.glow ? 0.85 : 0.8; g.fillText(emblem, X(0), Y(0) + u * 0.12); g.globalAlpha = 1; }
  // soft edges, as if the rails throw a little shade
  for (const [x0, y0, x1, y1] of [[0, 0, u * 0.7, 0], [cv.width, 0, cv.width - u * 0.7, 0], [0, 0, 0, u * 0.7], [0, cv.height, 0, cv.height - u * 0.7]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, '#1d214230'); q.addColorStop(1, '#1d214200'); g.fillStyle = q; g.fillRect(0, 0, cv.width, cv.height); }
  return cv;
}

/* ---------- the things on the table ---------- */
const p = (m, at, s, c, mat = G, more) => ({ m, p: at, s, c, mat, ...more });
const FLAT = { turn: [0, -Math.PI / 2] }, UP = { turn: [0, -1.05] };
const lit = (t, o, k = 0.35) => clamp(1 - (o.simT - t.lit) / k, 0, 1);
const CANDY = ['#ff5fa2', '#ffcf3d', '#5fc3ff', '#7dd957', '#a06bff', '#ff8a4a', '#ff5b5b'];
/** An arrow flat on the table, pointing away. */
const shadeUp = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return '#' + v.map((n) => Math.round(n + (255 - n) * 0.28).toString(16).padStart(2, '0')).join(''); };
const arrow = (d, P, y, k, c, glow, a = 1) => { for (const s of [-1, 1]) d.add(P, p('box', [s * 0.24 * k, y - 0.02, 0.02], [0.36 * k, 0.09 * k, 0.012], c, GL, { turn: [2, s * -0.72] }), 1, null, glow * a); };

const BUBBLE = { big: '#ff9a3d', wall: '#4fb8ff', two: '#6fdc5a', gold: '#ffc61a', fire: '#ff5a3a', ice: '#58c8ff', wide: '#ff6bd6' };
export const THING_LOOKS = {
  curtain: {
    solid(d, t, sim, o) { for (const x of [-1, 1]) { d.add(d.at(x * (sim.w + 0.31), t.y, 0), p('cyl', [0, 0, 1.35], [0.16, 0.16, 1.3], '#ffffff', G)); d.add(d.at(x * (sim.w + 0.31), t.y, 2.72), p('ball', [0, 0, 0], [0.27, 0.27, 0.27], '#ffd23f', G)); } d.add(d.at(0, t.y, 2.62), p('cyl', [0, 0, 0], [0.09, 0.09, sim.w + 0.3], '#ffffff', G, { turn: [1, Math.PI / 2] })); },
    thin(d, t, sim, o) { // ribbons in all the colours of the rainbow; they swing where a puck went through
      const n = 16, C = ['#ff5b6e', '#ff9a3d', '#ffd83d', '#5fd068', '#4fb8ff', '#8b7bff', '#ff7ad1'], hw = (sim.w + 0.1) / n, age = o.simT - t.lit;
      for (let i = 0; i < n; i++) {
        const x = -sim.w + hw * (2 * i + 1) - 0.1, near = Math.max(0, 1 - Math.abs(x - (t.x ?? 99)) / 2.2) * Math.max(0, 1 - age / 1.1), a = Math.sin(o.t * 1.6 + i * 0.7) * 0.05 + near * Math.sin(age * 11) * 0.7, P = d.at(x, t.y, 2.58);
        const c = Math.cos(a), s = Math.sin(a), Y = [P[6], P[7], P[8]], Z = [P[9], P[10], P[11]];
        for (let k = 0; k < 3; k++) { P[6 + k] = Y[k] * c + Z[k] * s; P[9 + k] = Z[k] * c - Y[k] * s; }
        d.add(P, p('box', [0, 0, -1.25], [hw * 0.94, 0.035, 1.25], C[i % 7], 21), 1, null, 0.62 + 0.3 * near);
      }
    },
  },
  bumper: {
    solid(d, t, sim, o) {
      const k = lit(t, o), P = d.at(t.x, t.y, 0, t.look === 'gear' ? o.t * 0.7 : t.look === 'star' ? Math.sin(o.t) * 0.3 : 0), r = t.r * (1 + 0.12 * k), add = (e, g = 0) => d.add(P, e, 1, null, g);
      if (t.look === 'gear') {
        add(p('cyl', [0, 0, 0.3], [r * 0.86, r * 0.86, 0.3], '#ffb43f', MT), 0.5 * k);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; add(p('box', [Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9, 0.28], [0.13, 0.13, 0.24], '#e0903a', MT, { turn: [2, -a] })); }
        add(p('cyl', [0, 0, 0.62], [r * 0.4, r * 0.4, 0.08], '#4a5474', MT)); add(p('ball', [0, 0, 0.7], [r * 0.2, r * 0.2, 0.12], k ? '#fff2a0' : '#ff6a3d', GL));
      } else if (t.look === 'star') {
        add(p('cyl', [0, 0, 0.18], [r, r, 0.18], '#8f7bff'), 0.5 * k); add(p('hoop', [0, 0, 0.36], [r * 0.86, r * 0.86, 0.4], '#ffffff'), 0.4 * k);
        d.add(P, p('star', [0, 0, 0.62 + 0.15 * k], [r * 0.78, r * 0.78, r * 0.78], '#ffd23f', G, FLAT), 1, null, 0.15 + 0.6 * k);
      } else {
        add(p('cyl', [0, 0, 0.36], [r, r, 0.36], t.c || (t.x < 0 ? '#ff5b5b' : '#3f8cff')), 0.45 * k);
        for (const z of [0.07, 0.68]) add(p('hoop', [0, 0, z], [r * 0.96, r * 0.96, 0.3], '#ffd23f'), 0.4 * k);
        add(p('cyl', [0, 0, 0.72], [r * 0.86, r * 0.86, 0.05], '#fff7e8'), 0.6 * k);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; add(p('box', [Math.sin(a) * r, Math.cos(a) * r, 0.37], [0.04, 0.04, 0.26], '#ffffff', G, { turn: [0, i % 2 ? 0.3 : -0.3] })); }
      }
    },
  },
  train: {
    solid(d, t, sim, o) {
      const { w } = sim, y = t.y, C = ['#ff4d4d', '#ffc93c', '#3f8cff', '#35c27a', '#a06bff'];
      const P0 = d.at(0, y, 0);
      for (const s of [-1, 1]) d.add(P0, p('box', [0, s * 0.3, 0.018], [w, 0.045, 0.02], '#8a93a8', MT));
      for (let x = -w + 0.3; x < w; x += 0.62) d.add(P0, p('box', [x, 0, 0.008], [0.09, 0.45, 0.012], '#c98a4e', W));
      // tunnels
      for (const s of [-1, 1]) {
        const P = d.at(s * (w + 0.75), y, 0);
        d.add(P, p('cyl', [0, 0, 0.4], [1.08, 1.08, 0.62], '#8be06a', S, { turn: [1, Math.PI / 2] }));
        d.add(P, p('box', [0, 0, -0.3], [0.62, 1.08, 0.7], '#6fc24a', S));
        d.add(P, p('cyl', [-s * 0.56, 0, 0.42], [0.8, 0.8, 0.08], '#5a4632', 0, { turn: [1, Math.PI / 2] })); d.add(P, p('box', [-s * 0.56, 0, 0.0], [0.08, 0.8, 0.42], '#5a4632'));
        d.add(P, p('cyl', [-s * 0.6, 0, 0.42], [0.64, 0.64, 0.08], '#241c18', 0, { turn: [1, Math.PI / 2] })); d.add(P, p('box', [-s * 0.6, 0, 0], [0.08, 0.64, 0.42], '#241c18'));
      }
      const bump = lit(t, o, 0.3);
      t.shapes.forEach((s, i) => {
        if (s.off || Math.abs(s.x) > w + 0.5) return;
        const hop = t.wait > 0 ? 0 : Math.abs(Math.sin(o.simT * 7 + i)) * 0.03, P = d.at(s.x, y, 0.06 + hop + bump * 0.08, t.dir < 0 ? Math.PI : 0), c = C[i % 5], add = (e, g = 0) => d.add(P, e, 1, null, g);
        const l = t.len / 2 - 0.1;
        for (const x of [-l * 0.55, l * 0.55]) for (const q of [-1, 1]) add(p('cyl', [x, q * 0.5, 0.17], [0.19, 0.19, 0.06], '#2b3354', G, { turn: [0, Math.PI / 2] }));
        if (i === 0) {
          add(p('box', [0, 0, 0.32], [l, 0.44, 0.14], '#2b3354')); add(p('cyl', [0.14, 0, 0.66], [0.33, 0.33, l * 0.7], c, G, { turn: [1, Math.PI / 2] }));
          add(p('box', [-l * 0.62, 0, 0.82], [0.24, 0.44, 0.42], c)); add(p('box', [-l * 0.62, 0, 1.28], [0.32, 0.52, 0.06], '#ffd23f'));
          add(p('cyl', [0.34, 0, 1.08], [0.11, 0.11, 0.2], '#2b3354')); add(p('cone', [0.34, 0, 1.3], [0.2, 0.2, 0.1], '#ffd23f', G, { turn: [0, Math.PI] }));
          add(p('ball', [l * 0.86, 0, 0.66], [0.15, 0.2, 0.2], '#fff2a0', GL)); add(p('cone', [l, 0, 0.24], [0.32, 0.42, 0.16], '#ffd23f', G, { turn: [1, Math.PI / 2] }));
        } else {
          add(p('box', [0, 0, 0.42], [l, 0.46, 0.2], c)); add(p('box', [0, 0, 0.62], [l * 1.03, 0.49, 0.04], '#ffffff'));
          for (let k = 0; k < 5; k++) add(p('orb', [(k - 2) * l * 0.42, (k % 2 ? 1 : -1) * 0.17, 0.72], [0.19, 0.19, 0.16], CANDY[(k + i * 2) % 7]));
          add(p('box', [l + 0.09, 0, 0.3], [0.12, 0.05, 0.04], '#2b3354'));
        }
      });
    },
  },
  eggs: {
    solid(d, t, sim, o) {
      const C = ['#7dd957', '#5fc3ff', '#ff8fc4', '#ffc93c', '#b58af0'];
      for (const e of t.list) {
        const c = C[e.i % 5], hit = clamp(1 - (o.simT - e.hit) / 0.3, 0, 1);
        d.add(d.at(e.x, e.y, 0), p('hoop', [0, 0, 0.05], [0.56, 0.56, 0.3], '#c99a52', S)); // its nest
        if (e.hp) {
          const k = smooth(e.up), P = d.at(e.x + Math.sin(o.t * 40) * 0.05 * hit, e.y, 0.02, e.i, k);
          d.add(P, p('ball', [0, 0, 0.62], [0.5, 0.5, 0.66], '#fffaf0'), 1);
          for (const [a, z] of [[0.3, 0.8], [2.2, 0.5], [4.1, 0.75], [5.2, 0.4], [1.3, 1.02]]) d.add(P, p('orb', [Math.sin(a) * 0.42, Math.cos(a) * 0.42, z], [0.15, 0.15, 0.15], c));
          if (e.hp === 1) for (let i = 0; i < 7; i++) { const a = i * 0.5 - 4.4; d.add(P, p('box', [Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.66 + (i % 2 ? 0.09 : -0.09)], [0.15, 0.03, 0.035], '#5a4632', 0, { turn: [2, -a] })); }
        } else if (e.out < 2.6) { // out it runs, to the nearest rail and over it
          const s = e.x < 0 || (e.x === 0 && e.i % 2) ? -1 : 1, q = e.out, run = Math.max(0, q - 0.45), x = e.x + s * run * 3.2, up = q < 0.45 ? Math.sin((q / 0.45) * Math.PI) * 0.8 : Math.abs(Math.sin(run * 11)) * 0.16 + Math.max(0, Math.abs(x) - sim.w + 0.6) * 0.9, z = Math.abs(x) > sim.w + 1.4 ? -99 : up;
          for (const k of [-1, 1]) d.add(d.at(e.x + k * (0.3 + q * 0.5), e.y, Math.max(0.05, 0.4 - q)), p('orb', [0, 0, 0.12], [0.3, 0.36, 0.2], '#fffaf0'), Math.max(0, 1 - q * 0.5));
          babyDino(d, x, e.y, z, q < 0.45 ? 0 : s * Math.PI / 2, c, run * 11, 0.62);
        }
      }
    },
  },
  tail: {
    solid(d, t, sim, o) {
      const s = t.side === 3 ? 1 : -1, c = s > 0 ? '#5fc77a' : '#58b8e0', k = lit(t, o), n = 8, x0 = -s * sim.w;
      const B = d.at(x0 - s * 1.7, t.y, -0.3 + Math.sin(o.t * 2) * 0.05); // the rest of it stands beside the table
      d.add(B, p('ball', [0, 0, 0.35], [1.35, 1.05, 1.05], c, S)); d.add(B, p('orb', [0, -0.2, 0.05], [1.1, 0.95, 0.8], '#fff3cf', S));
      for (const [x, y] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) d.add(B, p('cyl', [x, y, -2.2], [0.34, 0.34, 1.9], c, S));
      for (let i = 0; i <= n; i++) {
        const u = i / n, a = t.a * (0.55 + 0.45 * u), l = (t.len + 0.9) * u - 0.9, r = lerp(0.62, t.r * 0.72, u) * (1 + 0.15 * k), x = x0 + s * Math.cos(a) * l, y = t.y + Math.sin(a) * l, P = d.at(x, y, 0.42 - 0.08 * u);
        d.add(P, p('ball', [0, 0, 0], [r, r, r * 0.95], c, S), 1, null, 0.3 * k);
        if (i % 2 === 0 && i < n) d.add(P, p('cone', [0, 0, r * 0.95], [r * 0.4, r * 0.4, 0.2], '#ffd23f'));
      }
    },
  },
  volcano: {
    solid(d, t, sim, o) {
      const w = t.warn ? Math.min(1, t.warn / 1.5) : 0, since = o.simT - t.boom, k = clamp(1 - since / 0.6, 0, 1), sh = w * 0.07, P = d.at(t.x + Math.sin(o.t * 61) * sh, t.y + Math.cos(o.t * 53) * sh, 0, 0, 1 + k * 0.1);
      d.add(P, p('cone', [0, 0, 0.42], [1.28, 1.28, 0.62], '#9a6248', S)); d.add(P, p('cyl', [0, 0, 0.06], [t.r, t.r, 0.06], '#8a5538', S));
      for (let i = 0; i < 7; i++) { const a = i * 0.9; d.add(P, p('rock', [Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0.16], [0.24, 0.24, 0.2], '#7a4a38', S)); }
      d.add(P, p('cyl', [0, 0, 0.78], [0.56, 0.56, 0.09], '#7a4a38', S)); d.add(P, p('cyl', [0, 0, 0.86], [0.44, 0.44, 0.04], w || k ? '#fff2a0' : '#ff7a2a', GL));
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5, l = 0.22 + 0.2 * Math.abs(Math.sin(i * 2)) + w * 0.25; d.add(P, p('orb', [Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0.68 - l * 0.5], [0.15, 0.15, l * 0.8], '#ff8a2a', GL)); }
    },
  },
  jelly: {
    thin(d, t, sim, o) {
      const s = t.side === 1 ? 1 : -1, n = Math.round(t.half * 2 / 0.6), k = clamp(1 - (o.simT - t.lit) / 0.7, 0, 1), c = t.c || (s > 0 ? '#ff4d8d' : '#8a5cff');
      for (let i = 0; i <= n; i++) {
        const y = t.y - t.half + (i / n) * t.half * 2, near = Math.exp(-((y - t.hitY) ** 2) / 0.8), b = 1 + Math.sin(o.t * 5 + i * 1.7) * 0.05 + k * near * Math.sin((o.simT - t.lit) * 34) * 0.6;
        d.add(d.at(s * (sim.w - 0.02), y, 0.36), p('ball', [0, 0, 0], [0.34 * b, 0.42, 0.42 * (2 - b)], c, 21), 1, null, 0.3 + 0.3 * k * near);
      }
    },
  },
  syrup: {
    solid(d, t, sim, o) {
      for (const [x, y, k] of [[0, 0, 0.86], [0.55, 0.45, 0.62], [-0.6, 0.35, 0.58], [0.15, -0.65, 0.6], [-0.35, -0.5, 0.5]]) d.add(d.at(t.x + x * t.r * 0.72, t.y + y * t.r * 0.72, 0), p('cyl', [0, 0, 0.012 + k * 0.004], [t.r * k * 0.72 + Math.sin(o.t * 1.5 + x * 5) * 0.02, t.r * k * 0.72, 0.012], '#e08a2a'), 1, null, 0.12);
    },
  },
  spinner: {
    solid(d, t, sim, o) {
      const k = lit(t, o), P0 = d.at(t.x, t.y, 0);
      d.add(P0, p('cyl', [0, 0, 0.3], [0.2, 0.2, 0.3], t.look === 'sword' ? '#8a93a8' : '#ffffff', t.look === 'sword' ? MT : G)); d.add(P0, p('loop', [0, 0, 0.02], [t.len + 0.42, t.len + 0.42, 0.3], '#ffffff', GL), 1, null, 0.2);
      for (let i = 0; i < t.n; i++) {
        const P = d.at(t.x, t.y, 0.34, t.a + (i * Math.PI) / t.n), add = (e, g = 0) => d.add(P, e, 1, null, g + 0.3 * k);
        if (t.look === 'sword') { add(p('box', [0, 0, 0], [t.len, t.r * 0.55, 0.1], '#e6ecf8', MT)); for (const s of [-1, 1]) { add(p('cone', [s * (t.len + 0.02), 0, 0], [t.r * 0.62, 0.1, 0.2], '#e6ecf8', MT, { turn: [1, s * Math.PI / 2] })); add(p('box', [s * 0.42, 0, 0], [0.07, 0.3, 0.14], '#ffc93c')); } add(p('ball', [0, 0, 0.12], [0.26, 0.26, 0.18], '#ff4d6a')); }
        else if (t.look === 'star') { add(p('cyl', [0, 0, 0], [0.12, 0.12, t.len], i ? '#8fd0ff' : '#ff8fd0', G, { turn: [1, Math.PI / 2] })); for (const s of [-1, 1]) add(p('star', [s * t.len, 0, 0.04], [0.36, 0.36, 0.36], '#ffd23f', G, FLAT), 0.25); }
        else { add(p('cyl', [0, 0, 0], [0.11, 0.11, t.len], '#fff8ef', G, { turn: [1, Math.PI / 2] })); for (const s of [-1, 1]) add(p('cyl', [s * (t.len - 0.05), 0, 0.02], [0.36, 0.36, 0.13], (t.x < 0) === (s > 0) ? '#ff4d8d' : '#57c8ff', SW)); }
      }
    },
  },
  wall: {
    solid(d, t, sim, o) {
      for (const b of t.list || []) {
        if (!b.hp) { d.add(d.at(b.x, b.y, 0), p('box', [0, 0, 0.012], [t.hx * 0.8, t.hy * 0.8, 0.012], t.look === 'stone' ? '#4a3a78' : '#ffc4de')); continue; }
        const k = clamp(1 - (o.simT - b.hit) / 0.25, 0, 1), P = d.at(b.x + Math.sin(o.t * 50) * 0.04 * k, b.y, 0.02, 0, smooth(b.up)), c = CANDY[b.i % 7];
        if (t.look === 'stone') { d.add(P, p('box', [0, 0, 0.4], [t.hx, t.hy, 0.4], b.i % 2 ? '#a89cc8' : '#9488b8', MAT.soft)); d.add(P, p('box', [0, 0, 0.78], [t.hx * 0.7, t.hy * 0.7, 0.06], '#c4badf')); }
        else { d.add(P, p('box', [0, 0, 0.36], [t.hx, t.hy, 0.36], c)); d.add(P, p('box', [0, 0, 0.7], [t.hx * 0.84, t.hy * 0.72, 0.05], '#ffffff'), 1, null, 0.1); d.add(P, p('ball', [0, 0, 0.78], [0.2, 0.2, 0.14], c)); }
      }
    },
  },
  blocks: {
    thin(d, t, sim, o) {
      const v = t.side % 2;
      for (const b of t.list || []) {
        if (!b.hp) continue;
        const k = clamp(1 - (o.simT - b.hit) / 0.25, 0, 1), P = d.at(b.x + Math.sin(o.t * 50) * 0.04 * k, b.y, 0.02, v ? Math.PI / 2 : 0, smooth(b.up)), cracked = b.hp < b.max;
        d.add(P, p('box', [0, 0, 0.36], [t.hx - 0.05, t.hy, 0.36], '#7fd4f8', 21), 1, null, 0.34 + 0.4 * k);
        d.add(P, p('box', [0, 0, 0.73], [t.hx - 0.12, t.hy - 0.07, 0.03], '#f0fbff', 21), 1, null, 0.5);
        if (cracked) for (const [x, a, l] of [[0, 0.6, 0.36], [0.16, -0.7, 0.22], [-0.2, -0.4, 0.26], [-0.08, 1.3, 0.2]]) d.add(P, p('box', [x, 0.02, 0.77], [l, 0.022, 0.015], '#2f7fb8', 0, { turn: [2, a] }));
      }
    },
  },
  parade: {
    solid(d, t, sim, o) {
      for (const s of [-1, 1]) { const P = d.at(s * (sim.w + 0.55), t.y, 0); d.add(P, p('ball', [0, 0, 0.1], [0.75, 0.85, 1.05], '#f4fbff', S)); d.add(P, p('ball', [-s * 0.4, 0, 0.32], [0.42, 0.55, 0.62], '#7fb4dc')); }
      for (const q of t.list) if (!q.s.off) {
        const f = clamp((o.simT - q.flop) / 1, 0, 1), down = f < 1 ? Math.sin(f * Math.PI) : 0;
        penguin(d, q.X, t.y, 0, t.dir > 0 ? -Math.PI / 2 : Math.PI / 2, q.walk ? Math.sin(o.simT * 9 + q.i * 2) : 0, down, f < 1 ? f * 9 : 0, 0.62, q.i);
      }
    },
  },
  wind: {
    solid(d, t, sim, o) { // little flags along the rails show which way it blows
      for (const s of [-1, 1]) for (const y of [-3.4, 0, 3.4]) {
        const P = d.at(s * (sim.w + 0.32), y, 0.4), k = t.now, a = Math.atan2(Math.sin(o.t * 9 + y) * 0.25, k || 0.001);
        d.add(P, p('rod', [0, 0, 0.7], [0.05, 0.05, 0.7], '#ffffff'));
        const n = Math.abs(k) > 0.1 ? 1 : 0.25;
        for (let i = 0; i < 3; i++) d.add(P, p('box', [Math.sign(k || 1) * (0.18 + i * 0.3) * n, Math.sin(o.t * 12 + i * 1.3) * 0.08 * n, 1.2 - (1 - n) * i * 0.2 - Math.abs(Math.sin(a)) * 0.04], [0.16, 0.03, 0.18 - i * 0.03], i % 2 ? '#ffffff' : '#ff5a5a'));
      }
    },
  },
  belt: {
    solid(d, t, sim, o) {
      const P = d.at(t.x, t.y, 0, Math.atan2(-t.dx, t.dy)), long = Math.abs(t.dy) > 0.5 ? t.hy : t.hx, wide = Math.abs(t.dy) > 0.5 ? t.hx : t.hy, n = Math.round(long / 0.62);
      d.add(P, p('box', [0, 0, 0.004], [wide, long, 0.01], '#5a668a'));
      for (const s of [-1, 1]) d.add(P, p('box', [s * wide, 0, 0.02], [0.06, long, 0.03], '#ffb43f'));
      for (let i = 0; i < n; i++) { const u = (i / n + (o.simT * t.v * 0.28) / (long * 2)) % 1, y = -long + 0.3 + u * (long * 2 - 0.6); arrow(d, P, y, 1.15, '#ffd07a', 0.5 * Math.min(1, u * 8, (1 - u) * 8) + 0.1); }
    },
  },
  gates: {
    solid(d, t, sim) {
      const P0 = d.at(0, t.y, 0);
      d.add(P0, p('box', [0, 0, 0.004], [sim.w, t.hy + 0.1, 0.008], '#4a5474', MT));
      for (const q of t.list || []) { const P = d.at(q.x, q.y, (q.up - 1) * 0.72); if (q.up > 0.02) { d.add(P, p('box', [0, 0, 0.36], [t.hx - 0.04, t.hy, 0.36], '#ffb43f', MAT.hazard)); d.add(P, p('box', [0, 0, 0.73], [t.hx - 0.1, t.hy * 0.6, 0.03], '#ff6a3d', GL)); } }
    },
  },
  planet: {
    solid(d, t, sim, o) {
      const k = lit(t, o), P = d.at(t.x, t.y, 0.5, o.t * 0.4, 1 + 0.1 * k);
      d.add(P, p('ball', [0, 0, 0], [t.r, t.r, t.r], '#ff9a4a', SW), 1, null, 0.25 + 0.4 * k);
      d.add(P, p('hoop', [0, 0, 0], [t.r * 1.55, t.r * 1.55, 0.12], '#ffe0a0', G, { turn: [0, 0.35 + Math.sin(o.t * 0.7) * 0.06] }), 1, null, 0.3);
      for (let i = 0; i < 3; i++) { const u = 1 - ((o.t * 0.35 + i / 3) % 1), r = lerp(t.r * 1.2, t.far * 0.82, u); d.add(d.at(t.x, t.y, 0.03), p('loop', [0, 0, 0], [r, r, 0.4], '#ffb870', GL), 1, null, 0.2); }
    },
  },
  portals: {
    solid(d, t, sim, o) {
      const k = clamp(1 - (o.simT - t.lit) / 0.5, 0, 1);
      [t.a, t.b].forEach(([x, y], i) => {
        const c = t.c[0], P = d.at(x, y, 0.02, -o.t * 2.2);
        d.add(P, p('cyl', [0, 0, 0.004], [t.r, t.r, 0.01], '#0b0b2e')); d.add(P, p('hoop', [0, 0, 0.05], [t.r * (0.92 + 0.12 * k), t.r * (0.92 + 0.12 * k), 0.3], c, G), 1, null, 0.7);
        for (let j = 0; j < 9; j++) { const u = j / 9, a = u * TAU * 1.6, r = t.r * (0.12 + u * 0.62); d.add(P, p('orb', [Math.cos(a) * r, Math.sin(a) * r, 0.03], [0.05 + u * 0.09, 0.05 + u * 0.09, 0.02], i ? '#ffffff' : c, GL), 1, null, 0.6); }
      });
    },
  },
  moons: {
    solid(d, t, sim, o) {
      for (const s of t.shapes) {
        const k = clamp(1 - (o.simT - (s.lit ?? -9)) / 0.35, 0, 1), P = d.at(s.x, s.y, 0.45, o.t);
        if (t.look === 'fire') { d.add(P, p('ball', [0, 0, 0], [t.r, t.r, t.r], '#ff7a1a'), 1, null, 0.7); for (let i = 0; i < 5; i++) { const a = i * 1.26 + o.t * 5; d.add(P, p('orb', [Math.cos(a) * t.r * 0.8, Math.sin(a) * t.r * 0.8, 0.12 + Math.sin(o.t * 9 + i) * 0.1], [0.17, 0.17, 0.24], i % 2 ? '#ffd23f' : '#ff9a1f', GL)); } }
        else { d.add(P, p('ball', [0, 0, 0], [t.r * (1 + 0.15 * k), t.r * (1 + 0.15 * k), t.r], '#c9cfe8', S), 1, null, 0.2 + 0.5 * k); for (const [a, z, q] of [[0.4, 0.2, 0.14], [2.4, 0.26, 0.1], [4.3, 0.1, 0.16]]) d.add(P, p('orb', [Math.cos(a) * t.r * 0.82, Math.sin(a) * t.r * 0.82, z], [q, q, q], '#9aa3c8', S)); }
      }
      d.add(d.at(t.x, t.y, 0.02), p('loop', [0, 0, 0], [t.R, t.R, 0.3], '#8f8fe0', GL), 1, null, 0.2);
      d.add(d.at(t.x, t.y, 0.4 + Math.sin(o.t * 2) * 0.05, o.t), t.look === 'fire' ? p('gem', [0, 0, 0.1], [0.42, 0.42, 0.55], '#ff4d6a') : p('star', [0, 0, 0], [0.45, 0.45, 0.45], '#ffd84a', GL, UP), 1, null, 0.4);
    },
  },
  boost: {
    solid(d, t, sim, o) {
      const k = clamp(1 - (o.simT - t.lit) / 0.5, 0, 1), P = d.at(t.x, t.y, 0, Math.atan2(-t.dx, t.dy)), C = ['#ff5f8f', '#ffb13f', '#5fd66a', '#3fa7ff'];
      d.add(P, p('box', [0, 0, 0.004], [t.hx, t.hy, 0.01], k ? '#fff6c8' : '#ffffff'), 1, null, 0.2 + 0.6 * k);
      for (let i = 0; i < 4; i++) { const on = Math.floor(o.t * 7) % 4 === i; arrow(d, P, -0.66 + i * 0.46, 1.3, C[i], on || k ? 0.9 : 0.25); }
    },
  },
  signs: {
    solid(d, t, sim, o) {
      const { w } = sim;
      for (const y of new Set(t.list.map((b) => b.y))) { const P = d.at(0, y, 0); d.add(P, p('box', [0, 0, 0.05], [w - 0.05, 0.44, 0.05], '#ffffff', W)); }
      for (const b of t.list) {
        if (b.up <= 0) continue;
        const k = smooth(b.up), hit = clamp(1 - (o.simT - b.hit) / 0.3, 0, 1), no = clamp(1 - (o.simT - b.no) / 0.6, 0, 1), c = b.c || CANDY[(b.i + b.j * 2) % 7], r = Math.min(1.25, b.hx * 0.95);
        const P = d.at(b.x + Math.sin(o.t * 38) * 0.09 * no, b.y, 0.04, 0, k * (1 + (b.glow || 0) * (0.06 + 0.05 * Math.sin(o.t * 5)))), up = (e, g = 0) => d.add(P, e, 1, null, g + 0.35 * hit + 0.35 * (b.glow || 0));
        // (a round board that leans back, so you look straight at it)
        const F = 0.8, ny = -Math.cos(F), nz = Math.sin(F), z = r * Math.cos(F) + 0.24, at = (q) => [0, 0.12 + ny * q, z + nz * q];
        up(p('box', [0, 0.02, 0.16], [b.hx - 0.1, 0.34, 0.16], c));
        up(p('cyl', at(0), [r, r, 0.12], c, G, { turn: [0, Math.PI / 2 - F] })); up(p('cyl', at(0.1), [r * 0.84, r * 0.84, 0.06], '#ffffff', G, { turn: [0, Math.PI / 2 - F] }));
        d.add(P, { m: 'pic', p: at(0.175), s: [r * 0.72, 1, r * 0.72], c: '#fff', pic: b.pic, mat: MAT.pic, turn: [0, -F] }, 1, null, 0.5);
      }
    },
  },
  gems: {
    solid(d, t, sim, o) {
      for (const g of t.list) {
        const q = g.got == null ? 0 : (o.simT - g.got) / 0.45;
        if (q >= 1) continue;
        const P = d.at(g.x, g.y, 0.42 + Math.sin(o.t * 2.6 + g.i * 2) * 0.07 + q * 1.8, q * 9 + Math.sin(o.t * 1.7 + g.i) * 0.5, 1 - q * 0.6);
        d.add(P, p('star', [0, 0, 0], [0.66, 0.66, 0.66], '#ffc61a', G, UP), 1, null, 0.45);
        if (!q) d.add(d.at(g.x, g.y, 0.015), p('loop', [0, 0, 0], [0.78, 0.78, 0.4], '#ffc61a', GL), 1, null, 0.4 + 0.3 * Math.sin(o.t * 3 + g.i));
      }
    },
  },
  bar: {
    solid(d, t, sim, o) {
      const dx = t.bx - t.ax, dy = t.by - t.ay, l = Math.hypot(dx, dy) / 2, k = lit(t, o), c = t.c || '#8a5cff', P = d.at((t.ax + t.bx) / 2, (t.ay + t.by) / 2, 0, Math.atan2(dy, dx)), add = (e, g = 0) => d.add(P, e, 1, null, g + 0.4 * k);
      add(p('box', [0, 0, 0.22], [l, t.r, 0.22], c)); add(p('cyl', [0, 0, 0.44], [t.r, t.r, l], shadeUp(c), G, { turn: [1, Math.PI / 2] }));
      for (const s of [-1, 1]) { add(p('cyl', [s * l, 0, 0.22], [t.r, t.r, 0.22], c)); add(p('orb', [s * l, 0, 0.46], [t.r * 1.15, t.r * 1.15, t.r * 1.15], '#ffd23f')); }
    },
  },
  clouds: {
    solid(d, t, sim, o) {
      d.mirror = false;
      for (const c of t.list) for (const [x, y, z, r] of [[0, 0, 0, 1], [0.95, 0.1, -0.15, 0.7], [-0.95, -0.05, -0.12, 0.74], [0.45, 0.5, 0.05, 0.72], [-0.45, 0.45, 0.1, 0.7], [0.4, -0.5, -0.15, 0.62], [-0.5, -0.5, -0.12, 0.64]]) d.add(d.at(c.x + x * c.r * 0.72, c.y + y * c.r * 0.72, 1.35 + z + Math.sin(o.t * 0.9 + c.i) * 0.08), p('ball', [0, 0, 0], [r * c.r * 0.52, r * c.r * 0.52, r * 0.42], '#ffffff', MAT.cloud));
      d.mirror = true;
    },
  },
  surprises: {
    solid(d, t, sim, o) {
      for (const b of t.list) if (!b.gone) { const k = smooth(b.age / 0.4) * (b.age > 11.6 ? 0.8 + 0.2 * Math.sin(o.t * 20) : 1); d.add(d.at(b.X, b.Y, 0.66 + Math.sin(o.t * 2.2 + b.ph) * 0.08, 0, k), { m: 'pic', p: [0, -0.06, 0.02], s: [0.52, 1, 0.52], c: '#fff', pic: SURPRISES[b.kind].em, mat: MAT.pic, turn: [0, o.above ? -Math.PI / 2 : -0.8] }, 1, null, 0.35); }
    },
    thin(d, t, sim, o) {
      for (const b of t.list) if (!b.gone) { const k = smooth(b.age / 0.4), q = 1 + Math.sin(o.t * 3 + b.ph) * 0.04, P = d.at(b.X, b.Y, 0.66 + Math.sin(o.t * 2.2 + b.ph) * 0.08, 0, k); d.add(P, p('ball', [0, 0, 0], [b.r * q, b.r * q, b.r * (2 - q)], BUBBLE[b.kind] || '#8fe0ff', 21), 1, null, 0.45); d.add(P, p('orb', [-0.26, -0.3, 0.5], [0.13, 0.08, 0.1], '#ffffff', 21), 1, null, 0.9); }
    },
  },
};

/** A baby dinosaur that runs: k is its size, step how far along its steps are. */
export function babyDino(d, x, y, z, turn, c, step, k) {
  const P = d.at(x, y, z, turn, k), add = (...q) => d.add(P, p(...q)), s = Math.sin(step);
  add('ball', [0, 0.1, 0.55], [0.4, 0.5, 0.42], c, S); add('orb', [0, -0.05, 0.45], [0.3, 0.4, 0.32], '#fff3cf', S);
  add('ball', [0, -0.42, 1.08], [0.36, 0.38, 0.33], c, S); add('orb', [0, -0.72, 1], [0.24, 0.2, 0.17], c, S);
  for (const q of [-1, 1]) { add('orb', [q * 0.2, -0.68, 1.22], [0.1, 0.08, 0.12], '#ffffff'); add('orb', [q * 0.2, -0.75, 1.22], [0.05, 0.05, 0.07], '#1d2142'); add('cyl', [q * 0.22, q * s * 0.22, 0.16], [0.13, 0.13, 0.18], c, S); }
  add('cone', [0, 0.72, 0.62], [0.22, 0.22, 0.42], c, S, { turn: [0, -1.9] });
  for (let i = 0; i < 3; i++) add('cone', [0, 0.02 + i * 0.26, 0.98 - i * 0.1], [0.09, 0.09, 0.13], '#ff8a3d');
}
/** A penguin: walk rocks it from side to side; down puts it on its tummy, and turn spins it. */
export function penguin(d, x, y, z, turn, walk, down, spin, k, i = 0) {
  const P = d.at(x, y, z + down * 0.2, turn + spin, k), a = walk * 0.14, ca = Math.cos(a), sa = Math.sin(a), n = down * 1.35, cn = Math.cos(n), sn = Math.sin(n);
  for (let j = 0; j < 3; j++) { const u = P[3 + j], v = P[9 + j]; P[3 + j] = u * ca + v * sa; P[9 + j] = v * ca - u * sa; }
  for (let j = 0; j < 3; j++) { const u = P[6 + j], v = P[9 + j]; P[6 + j] = u * cn + v * sn; P[9 + j] = v * cn - u * sn; }
  const add = (...q) => d.add(P, p(...q)), C = ['#ff5a5a', '#ffc93c', '#5fc3ff', '#8a5cff'][i % 4];
  add('ball', [0, 0, 0.72], [0.52, 0.48, 0.72], '#2b3354'); add('orb', [0, -0.17, 0.66], [0.4, 0.37, 0.58], '#ffffff'); add('ball', [0, -0.03, 1.5], [0.4, 0.4, 0.38], '#2b3354');
  add('cone', [0, -0.46, 1.46], [0.13, 0.1, 0.16], '#ff9a2a', G, { turn: [0, Math.PI / 2] });
  for (const q of [-1, 1]) { add('orb', [q * 0.15, -0.33, 1.6], [0.11, 0.09, 0.12], '#ffffff'); add('orb', [q * 0.15, -0.41, 1.6], [0.055, 0.05, 0.065], '#1d2142'); add('orb', [q * 0.55, 0, 0.8], [0.1, 0.22, 0.42], '#2b3354', G, { turn: [1, q * (-0.3 - down * 0.9)] }); add('orb', [q * 0.22, -0.2, 0.05], [0.2, 0.28, 0.07], '#ff9a2a'); }
  add('cyl', [0, 0, 1.2], [0.4, 0.38, 0.07], C);
}
