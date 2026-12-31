/*
 * drawing-board.js — the paper and pens of 🖍️ Draw & guess (drawing.js).
 *
 * A picture is a list of marks, painted in order, so it looks the same on every iPad:
 *   { c, w, p: [x, y, x, y, …], o?, j? }   a line (c: a color or 'rainbow'; o: how far along the rainbow it starts; j: it goes on from the mark before)
 *   { f: 1, c, p: [x, y] }                 the bucket, tipped out there
 *   { s, w, p: [x, y] }                    a stamp (STAMPS)
 * on paper 1000 wide and 750 high (500 for a third of a silly creature). new Paper(canvas).show(marks) paints it; new Pad(box, …) is a
 * paper with everything to draw with. dotsFor(word) and partDots(…) make the dots to trace, which only the child who draws sees.
 */
import { DG_WORDS, dice, mix } from './drawing-words.js';

export const INK = ['#1f2937', '#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#8b5a2b', 'rainbow'];
const NAMES = ['black', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'rainbow'], WHITE = '#ffffff';
const SIZES = [8, 16, 32], S = 1.5; // (S: canvas dots for each step on the paper; the same everywhere, so the bucket fills the same everywhere)
const RAINBOW = 'conic-gradient(#ef4444,#f97316,#facc15,#22c55e,#3b82f6,#a855f7,#ec4899,#ef4444)';
const hue = (d) => `hsl(${Math.round(d) % 360} 90% 55%)`;
const lengthOf = (p) => { let d = 0; for (let i = 2; i < p.length; i += 2) d += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return d; };

/* ---------- stamps, drawn here so they look alike everywhere ---------- */
const O = (g, x, y, r, fill, ry = r) => { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fillStyle = fill; g.fill(); }, D = '#1f2937';
const edge = (g, w = 0.09) => { g.lineWidth = w; g.strokeStyle = D; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
export const STAMPS = { // (each one about 2 wide, around 0, 0)
  eye: (g) => { O(g, 0, 0, 0.8, '#fff'); edge(g); O(g, 0.15, 0.12, 0.42, D); O(g, 0.3, -0.05, 0.13, '#fff'); },
  smile: (g) => { g.beginPath(); g.arc(0, -0.45, 0.95, 0.35, Math.PI - 0.35); edge(g, 0.2); },
  teeth: (g) => { g.beginPath(); g.roundRect(-1, -0.42, 2, 0.84, 0.35); g.fillStyle = '#fff'; g.fill(); edge(g); g.beginPath(); for (const x of [-0.5, 0, 0.5]) g.moveTo(x, -0.42), g.lineTo(x, 0.42); g.moveTo(-1, 0); g.lineTo(1, 0); edge(g, 0.07); },
  nose: (g) => { O(g, 0, 0, 0.6, '#ef4444'); edge(g); O(g, -0.2, -0.22, 0.14, '#fff'); },
  moustache: (g) => { for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, -0.1); g.bezierCurveTo(0.25 * k, -0.6, 0.75 * k, -0.35, 1.05 * k, -0.3); g.bezierCurveTo(0.9 * k, 0.5, 0.15 * k, 0.45, 0, 0.1); g.fillStyle = '#5b3a1e'; g.fill(); } },
  bow: (g) => { for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(0.95 * k, -0.6); g.quadraticCurveTo(1.15 * k, 0, 0.95 * k, 0.6); g.closePath(); g.fillStyle = '#ec4899'; g.fill(); edge(g); } O(g, 0, 0, 0.25, '#f9a8d4'); edge(g); },
  spots: (g) => { for (const [x, y, r] of [[-0.6, -0.4, 0.26], [0.35, -0.6, 0.2], [0.05, 0.05, 0.3], [0.7, 0.2, 0.22], [-0.5, 0.55, 0.22], [0.3, 0.7, 0.18]]) O(g, x, y, r, '#a855f7'); },
  heart: (g) => { g.beginPath(); g.moveTo(0, 0.8); g.bezierCurveTo(-1.4, -0.2, -0.7, -1.1, 0, -0.4); g.bezierCurveTo(0.7, -1.1, 1.4, -0.2, 0, 0.8); g.fillStyle = '#ef4444'; g.fill(); edge(g); },
  star: (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 0.42 : 0.95; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#facc15'; g.fill(); edge(g); },
  flower: (g) => { for (let i = 0; i < 6; i++) { O(g, Math.cos(i * 1.047) * 0.55, Math.sin(i * 1.047) * 0.55, 0.36, '#f9a8d4'); edge(g, 0.06); } O(g, 0, 0, 0.34, '#facc15'); edge(g, 0.06); },
};
const stampSize = (w) => w * 1.6 + 22;

/* ---------- painting ---------- */
function line(g, m) {
  const p = m.p, rain = m.c === 'rainbow';
  g.lineWidth = m.w;
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = rain ? hue(m.o || 0) : m.c;
  if (p.length < 4) { g.beginPath(); g.arc(p[0], p[1], m.w / 2, 0, 7); g.fill(); return; }
  if (rain) {
    for (let i = 2, d = m.o || 0; i < p.length; i += 2) { d += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) * 0.6; g.strokeStyle = hue(d); g.beginPath(); g.moveTo(p[i - 2], p[i - 1]); g.lineTo(p[i], p[i + 1]); g.stroke(); }
    return;
  }
  // (rounded off, so that a quick little hand doesn't draw corners)
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  g.lineTo(p.at(-2), p.at(-1));
  g.stroke();
}
// The bucket. Little gaps in a line don't let it out: it runs on a coarse grid, where lines are a bit thicker than they look.
function pour(g, m, W, H) {
  const w = W * S, h = H * S, img = g.getImageData(0, 0, w, h), px = img.data, C = 3, cw = w / C, ch = h / C, n = cw * ch;
  const at = (x, y) => (y * w + x) * 4, cx = Math.min(cw - 1, Math.floor((m.p[0] * S) / C)), cy = Math.min(ch - 1, Math.floor((m.p[1] * S) / C)), seed = cy * cw + cx;
  const s = at(Math.min(w - 1, Math.round(m.p[0] * S)), Math.min(h - 1, Math.round(m.p[1] * S))), [r0, g0, b0] = [px[s], px[s + 1], px[s + 2]];
  const same = (i) => Math.abs(px[i] - r0) + Math.abs(px[i + 1] - g0) + Math.abs(px[i + 2] - b0) < 80;
  const wall = new Uint8Array(n);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (!same(at(x * C + 1, y * C + 1))) wall[y * cw + x] = 1;
  const grow = (a) => { const b = a.slice(); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (a[y * cw + x]) { if (x) b[y * cw + x - 1] = 1; if (x < cw - 1) b[y * cw + x + 1] = 1; if (y) b[y * cw + x - cw] = 1; if (y < ch - 1) b[y * cw + x + cw] = 1; } return b; };
  const flood = (shut) => { const on = new Uint8Array(n), q = [seed]; on[seed] = 1; while (q.length) { const i = q.pop(), x = i % cw; for (const j of [x ? i - 1 : -1, x < cw - 1 ? i + 1 : -1, i - cw, i + cw]) if (j >= 0 && j < n && !on[j] && !shut[j]) (on[j] = 1), q.push(j); } return on; };
  let shut = wall, k = 0, on;
  for (; k < 4; k++) shut = grow(shut);
  while (k && shut[seed]) { shut = wall; k--; for (let i = 0; i < k; i++) shut = grow(shut); } // (a small space: a finer hand)
  on = flood(shut);
  for (let i = 0; i < k + 1; i++) { on = grow(on); if (i < k) for (let j = 0; j < n; j++) if (wall[j]) on[j] = 0; }
  const paint = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on[Math.floor(y / C) * cw + Math.floor(x / C)] && same(at(x, y))) paint[y * w + x] = 1;
  const rain = m.c === 'rainbow', c = rain ? null : [1, 3, 5].map((i) => parseInt(m.c.slice(i, i + 2), 16));
  const tones = rain && Array.from({ length: 360 }, (_, a) => { const f = (q) => { const t = (q + a / 30) % 12; return Math.round(255 * (0.55 - 0.405 * Math.max(-1, Math.min(t - 3, 9 - t, 1)))); }; return [f(0), f(8), f(4)]; });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!paint[i] && !(x && paint[i - 1]) && !(x < w - 1 && paint[i + 1]) && !paint[i - w] && !paint[i + w]) continue; // (one dot further, under the line's soft edge)
    const t = rain ? tones[Math.floor((x + y) * 0.4) % 360] : c;
    px[i * 4] = t[0]; px[i * 4 + 1] = t[1]; px[i * 4 + 2] = t[2];
  }
  g.putImageData(img, 0, 0);
}
function mark(g, m, W, H) {
  if (!m?.p || m.p.length < 2) return;
  if (m.f) return pour(g, m, W, H);
  g.save();
  g.scale(S, S);
  if (m.s) { const z = stampSize(m.w); g.translate(m.p[0], m.p[1]); g.scale(z, z); STAMPS[m.s]?.(g); } else line(g, m);
  g.restore();
}
const sign = (m) => `${m.c || m.s}|${m.w || 0}|${m.p.length}|${m.p[0]}|${m.p[1]}|${m.p.at(-1)}`;
export class Paper {
  constructor(canvas, H = 750) {
    Object.assign(canvas, { width: 1000 * S, height: H * S });
    this.cv = canvas; this.g = canvas.getContext('2d'); this.H = H; this.done = null; this.key = null;
    this.under = document.createElement('canvas'); // everything but the last mark, which may still be growing
    Object.assign(this.under, { width: 1000 * S, height: H * S });
    this.u = this.under.getContext('2d');
  }
  show(marks) {
    const list = marks.filter((m) => m?.p?.length), signs = list.map(sign), key = signs.join(' ');
    if (key === this.key) return;
    this.key = key;
    const keep = Math.max(0, list.length - 1);
    if (!this.done || this.done.length > keep || this.done.some((s, i) => s !== signs[i])) { this.u.fillStyle = WHITE; this.u.fillRect(0, 0, 1000 * S, this.H * S); this.done = []; }
    for (let i = this.done.length; i < keep; i++) { mark(this.u, list[i], 1000, this.H); this.done.push(signs[i]); }
    this.g.drawImage(this.under, 0, 0);
    if (list.length) mark(this.g, list.at(-1), 1000, this.H);
  }
}

/* ---------- sending a finished picture in one piece ---------- */
export function pack(marks, most = 60000) {
  let list = marks, s = JSON.stringify(list);
  for (let i = 0; i < 5 && s.length > most; i++) { list = list.map((m) => (m.p.length < 12 ? m : { ...m, p: m.p.filter((_, k) => k >= m.p.length - 2 || (k >> 1) % 2 === 0) })); s = JSON.stringify(list); }
  while (s.length > most && list.length > 1) { list = list.slice(0, Math.floor(list.length * 0.8)); s = JSON.stringify(list); }
  return s;
}
export const unpack = (s) => { try { return JSON.parse(s) || []; } catch { return []; } };

/* ---------- dots to trace ---------- */
const DOTS = '#7c3aed';
function dotted(g, p, shut = false) {
  g.save();
  Object.assign(g, { strokeStyle: DOTS, lineWidth: 9, lineCap: 'round', lineJoin: 'round', globalAlpha: 0.6 });
  g.setLineDash([0.1, 21]);
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  if (shut) g.closePath();
  g.stroke();
  g.restore();
}
// The edges of a picture, as rings of points, found on a small copy of it.
function rings(px, w, h) {
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] > 110, seen = new Set(), out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!on(x, y) || on(x, y - 1) || seen.has(`${x},${y},0`)) continue;
    // walk along the edge, keeping the picture on the right: dir 0 → right, 1 ↓, 2 ←, 3 ↑
    let cx = x, cy = y, d = 0;
    const p = [];
    for (let k = 0; k < 6000; k++) {
      const id = `${cx},${cy},${d}`;
      if (seen.has(id)) break;
      seen.add(id);
      p.push([cx, cy]);
      const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][d];
      cx += dx; cy += dy;
      const [ahead, left] = [[[0, 0], [0, -1]], [[-1, 0], [0, 0]], [[-1, -1], [-1, 0]], [[0, -1], [-1, -1]]][d].map(([a, b]) => on(cx + a, cy + b));
      if (left) d = (d + 3) % 4; else if (!ahead) d = (d + 1) % 4;
    }
    if (p.length > 34) out.push(p);
  }
  // (the big shapes only: nobody can trace every spoke of a wheel)
  const long = Math.max(0, ...out.map((p) => p.length));
  return out.filter((p) => p.length > long * 0.12).sort((p, q) => q.length - p.length).slice(0, 7);
}
const soft = (p, n) => { for (let k = 0; k < n; k++) p = p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + q[0] * 2 + b[0]) / 4, (a[1] + q[1] * 2 + b[1]) / 4]; }); return p; };
/** Dots around a word's picture, with the picture itself very faint, painted on `canvas` (which lies on top of the paper). */
export function dotsFor(canvas, word) {
  const [, pic, , , dino] = DG_WORDS[word] || [], g = canvas.getContext('2d'), Z = 600;
  Object.assign(canvas, { width: 1000, height: 750 });
  const paint = (draw) => {
    const big = Object.assign(document.createElement('canvas'), { width: Z, height: Z }), small = Object.assign(document.createElement('canvas'), { width: 200, height: 200 });
    draw(big.getContext('2d'));
    const q = small.getContext('2d', { willReadFrequently: true });
    q.drawImage(big, 0, 0, 200, 200);
    g.clearRect(0, 0, 1000, 750);
    g.globalAlpha = 0.17;
    g.drawImage(big, 200, 75);
    g.globalAlpha = 1;
    const list = rings(q.getImageData(0, 0, 200, 200).data, 200, 200);
    for (const p of list) dotted(g, soft(p, 5).flatMap(([x, y]) => [200 + x * 3, 75 + y * 3]), true);
    canvas.dataset.rings = list.length;
  };
  if (dino) {
    const im = new Image();
    im.onload = () => paint((b) => b.drawImage(im, 0, 66, Z, Z * (238 / 304)));
    im.src = `data:image/svg+xml;utf8,${encodeURIComponent(pic.replace('<svg ', '<svg width="608" height="476" '))}`;
  } else paint((b) => { b.font = `${Z * 0.8}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText(pic, Z / 2, Z * 0.53); });
}

/* ---------- a silly creature's three parts (paper 500 high): where they join, shapes to trace, and a part for whoever went home ---------- */
export const PART_H = 500;
const NECK = [430, 570], HIPS = [360, 640], N = NECK, P = HIPS;
const arc = (cx, cy, rx, ry, from, to, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)]; }).flat();
const both = (p) => { const out = [...p]; for (let i = p.length - 2; i >= 0; i -= 2) out.push(1000 - p[i], p[i + 1]); return out; }; // the same again, mirrored
// each: { line: [outlines], pour: [x, y], stamps: [[stamp, size, x, y]] }
const SHAPES = [
  [ // heads: the neck is at the bottom
    { line: [[N[0], 500, ...arc(500, 250, 200, 180, 112, 428), N[1], 500], [420, 85, 380, 20], [580, 85, 620, 20]], pour: [500, 250], stamps: [['eye', 32, 425, 220], ['eye', 32, 575, 220], ['smile', 32, 500, 335]] },
    { line: [both([N[0], 500, N[0], 420, 290, 420, 290, 100, 500, 100]), [500, 100, 500, 35]], pour: [500, 380], stamps: [['eye', 32, 410, 210], ['eye', 32, 590, 210], ['teeth', 32, 500, 330], ['nose', 8, 500, 32]] },
    { line: [both([N[0], 500, N[0], 425, 320, 370, 285, 250, 290, 50, 400, 135, 500, 125])], pour: [500, 420], stamps: [['eye', 32, 500, 200], ['nose', 16, 500, 290], ['moustache', 32, 500, 350]] },
  ],
  [ // middles: neck at the top, hips at the bottom
    { line: [both([P[0], 500, 300, 400, 270, 250, 330, 110, N[0], 50, N[0], 0]), [285, 200, 190, 130, 110, 60], [715, 200, 810, 130, 890, 60]], pour: [500, 250], stamps: [['spots', 32, 500, 200], ['spots', 32, 500, 360]] },
    { line: [both([P[0], 500, P[0], 450, 290, 450, 290, 60, N[0], 60, N[0], 0]), [290, 150, 190, 210, 230, 290, 120, 350], [710, 150, 810, 210, 770, 290, 880, 350]], pour: [500, 300], stamps: [['bow', 32, 500, 120], ['star', 32, 500, 290]] },
    { line: [both([P[0], 500, 210, 390, 190, 220, 320, 80, N[0], 50, N[0], 0]), [200, 260, 60, 190, 90, 330, 215, 370], [800, 260, 940, 190, 910, 330, 785, 370]], pour: [500, 300], stamps: [['heart', 32, 500, 250]] },
  ],
  [ // legs: the hips are at the top
    { line: [both([P[0], 0, P[0], 380, 260, 400, 260, 460, 440, 460, 440, 160, 500, 150])], pour: [500, 80], stamps: [['spots', 16, 400, 260], ['spots', 16, 600, 260]] },
    { line: [both([P[0], 0, 320, 200, 230, 400, 290, 450, 370, 400, 420, 240, 450, 420, 500, 450])], pour: [500, 120], stamps: [['flower', 16, 500, 130]] },
    { line: [both([P[0], 0, 250, 330, 500, 330]), arc(350, 400, 62, 62, 0, 360), arc(650, 400, 62, 62, 0, 360)], pour: [500, 180], stamps: [['star', 32, 500, 170], ['spots', 8, 350, 400], ['spots', 8, 650, 400]] },
  ],
];
const shapeOf = (part, seed) => SHAPES[part][Math.floor(dice(`${seed}/shape${part}`)() * 3)];
/** Where this part has to join on (for everyone), and with `whole` a shape to trace. */
export function partDots(canvas, part, seed, whole) {
  Object.assign(canvas, { width: 1000, height: PART_H });
  const g = canvas.getContext('2d'), tick = (x, y) => { g.strokeStyle = DOTS; g.lineWidth = 12; g.lineCap = 'round'; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y ? y - 34 : 34); g.stroke(); };
  for (const [ends, y] of [[part === 0 ? NECK : part === 1 ? HIPS : null, PART_H], [part === 1 ? NECK : part === 2 ? HIPS : null, 0]]) ends?.forEach((x) => tick(x, y));
  if (whole) for (const l of shapeOf(part, seed).line) dotted(g, l);
}
/** A part drawn by the iPad, for somebody who had to go or whose paper stayed empty. */
export function robotPart(part, seed) {
  const sh = shapeOf(part, seed), c = mix(INK.slice(1, 9), dice(`${seed}/c${part}`))[0];
  return [...sh.line.map((p) => ({ c: INK[0], w: 16, p })), { f: 1, c, p: sh.pour }, ...sh.stamps.map(([s, w, x, y]) => ({ s, w, p: [x, y] }))];
}

/* ---------- a prize for everybody's picture: whatever it has more of than the others ---------- */
const PRIZES = [
  ['🌈', 'Most colorful', (m) => new Set(m.filter((x) => x.c && x.c !== WHITE).map((x) => x.c)).size + m.filter((x) => x.c === 'rainbow').length * 0.5],
  ['🪣', 'Best coloring in', (m) => m.filter((x) => x.f).length],
  ['🔍', 'Most little details', (m) => m.filter((x) => !x.f && !x.j).length],
  ['🐘', 'Biggest and boldest', (m) => { const p = m.flatMap((x) => x.p), xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2); return p.length ? ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))) / 1e5 + 1 : 0; }],
  ['🎭', 'Funniest extras', (m) => m.filter((x) => x.s).length],
  ['〰️', 'Best squiggles', (m) => m.reduce((n, x) => n + (x.s || x.f ? 0 : lengthOf(x.p)), 0) / 1000],
];
const SPARE = [['🌟', 'Superstar artist'], ['✨', 'Neat and lovely'], ['🎨', 'Most original'], ['👏', 'Wow! What a picture'], ['🥰', 'Cutest picture'], ['🚀', 'Out of this world']];
/** { id: [emoji, words] } for { id: marks } */
export function prizes(pics, seed) {
  const ids = Object.keys(pics).sort(), out = {}, won = new Set(), bids = [];
  for (const [i, [, , f]] of PRIZES.entries()) { const v = ids.map((id) => f(pics[id])); ids.forEach((id, k) => { const best = Math.max(0, ...v.filter((_, q) => q !== k)); if (v[k] > best) bids.push([v[k] / (best + 0.5), i, id]); }); }
  for (const [, i, id] of bids.sort((a, b) => b[0] - a[0] || a[1] - b[1])) if (!out[id] && !won.has(i)) { out[id] = PRIZES[i].slice(0, 2); won.add(i); }
  const spare = mix(SPARE, dice(`${seed}/prize`));
  for (const id of ids) out[id] ||= spare.pop() || SPARE[0];
  return out;
}

/* ---------- paper with everything to draw with ---------- */
const kept = { ink: 0, size: 1, tool: 'pen', stamp: 'eye' }; // (the same pen in the next round)
export class Pad {
  /**
   * box: where it goes. H: how high the paper is. marks: what's on it already ([{ i, …mark }]). onMark(mark, done): a new mark, or more of the
   * same; onGone([i, …]): undone; onClear(from): everything before mark `from` is wiped (undo brings it back). hide: stamps to leave out.
   * join: the paper's edges (0, H) where the next part goes on: a line that starts or stops close to one runs up to it, so the bucket can't leak out there.
   */
  constructor(box, { H = 750, marks = [], from = 0, onMark = () => {}, onGone = () => {}, onClear = () => {}, hide = [], extra = '', side = '', join = [], every = () => 1000 }) {
    Object.assign(this, { box, H, join, marks: [...marks], from, wiped: [], onMark, onGone, onClear, every, now: null, timer: null });
    const b = (cls, data, html, label) => `<button class="dw-tool ${cls}" ${data} aria-label="${label}">${html}</button>`;
    box.innerHTML = `<div class="dw-work${H < 700 ? ' wide' : ''}">
      <div class="dw-pens"><div class="dw-inks">${INK.map((c, i) => `<button class="dw-ink" data-ink="${i}" style="background:${c === 'rainbow' ? RAINBOW : c}" aria-label="${NAMES[i]}"></button>`).join('')}</div>
        <div class="dw-sizes">${SIZES.map((w, i) => `<button class="dw-tool dw-size" data-size="${i}" aria-label="${['thin', 'medium', 'thick'][i]}"><i style="width:${w * 0.8 + 3}px;height:${w * 0.8 + 3}px"></i></button>`).join('')}</div></div>
      <div class="dw-paper" style="--w:1000;--h:${H}"><canvas class="dw-cv"></canvas><canvas class="dw-dots"></canvas></div>
      <div class="dw-side"><div class="dw-tools">${b('', 'data-tool="pen"', '🖍️', 'Draw')}${b('', 'data-tool="fill"', '🪣', 'Fill')}${b('', 'data-tool="stamp"', '👀', 'Stamps')}${b('', 'data-tool="rub"', '🧽', 'Rub out')}${b('', 'data-undo', '↩️', 'Undo')}${b('', 'data-wipe', '🗑️', 'Start again')}${extra}</div>
        <div class="dw-stamps" hidden>${Object.keys(STAMPS).filter((s) => !hide.includes(s)).map((s) => `<button class="dw-tool" data-stamp="${s}" aria-label="${s}"><canvas width="88" height="88"></canvas></button>`).join('')}</div>${side}</div></div>`;
    for (const e of box.querySelectorAll('[data-stamp]')) { const g = e.firstChild.getContext('2d'); g.translate(44, 44); g.scale(34, 34); STAMPS[e.dataset.stamp](g); }
    this.paper = new Paper(box.querySelector('.dw-cv'), H);
    this.dots = box.querySelector('.dw-dots');
    if (hide.includes(kept.stamp)) kept.stamp = Object.keys(STAMPS).find((q) => !hide.includes(q));
    this.lit();
    this.paint();
    const cv = this.paper.cv;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', (e) => this.down(e));
    cv.addEventListener('pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, (e) => this.up(e));
    box.addEventListener('click', (e) => this.tap(e));
  }
  get list() { return this.marks.filter((m) => m.i >= this.from); }
  next() { return Math.max(this.from, ...this.marks.map((m) => m.i + 1), 0); }
  lit() {
    const on = (sel, f) => this.box.querySelectorAll(sel).forEach((e) => { const y = f(e.dataset); e.classList.toggle('on', y); e.setAttribute('aria-pressed', y); });
    on('[data-ink]', (d) => Number(d.ink) === kept.ink && kept.tool !== 'rub' && kept.tool !== 'stamp');
    on('[data-size]', (d) => Number(d.size) === kept.size);
    on('[data-tool]', (d) => d.tool === kept.tool);
    on('[data-stamp]', (d) => d.stamp === kept.stamp);
    this.box.querySelector('.dw-stamps').hidden = kept.tool !== 'stamp';
  }
  tap(e) {
    const t = e.target.closest('button'), d = t?.dataset;
    if (!d) return;
    if ('ink' in d) { kept.ink = Number(d.ink); if (kept.tool === 'rub' || kept.tool === 'stamp') kept.tool = 'pen'; }
    else if ('size' in d) kept.size = Number(d.size);
    else if ('tool' in d) kept.tool = d.tool;
    else if ('stamp' in d) kept.stamp = d.stamp;
    else if ('undo' in d) return this.undo();
    else if ('wipe' in d) return this.wipe();
    else return;
    this.lit();
  }
  undo() {
    const l = this.list;
    if (!l.length) { if (this.wiped.length) { this.from = this.wiped.pop(); this.onClear(this.from); this.paint(); } return; }
    const gone = [];
    for (let k = l.length - 1; k >= 0; k--) { gone.push(l[k].i); if (!l[k].j) break; }
    this.marks = this.marks.filter((m) => !gone.includes(m.i));
    this.onGone(gone);
    this.paint();
  }
  wipe() {
    if (!this.list.length) return;
    this.wiped.push(this.from);
    this.from = this.next();
    this.onClear(this.from);
    this.paint();
  }
  edge(y) { return this.join.find((q) => Math.abs(q - y) < 60); }
  spot(e) { const b = this.paper.cv.getBoundingClientRect(), k = (v, m) => Math.max(0, Math.min(m, Math.round(v * m))); return [k((e.clientX - b.left) / b.width, 1000), k((e.clientY - b.top) / b.height, this.H)]; }
  down(e) {
    if (this.off || this.now) return; // (one finger at a time: a resting palm doesn't draw)
    e.preventDefault();
    const p = this.spot(e), i = this.next(), w = SIZES[kept.size], c = INK[kept.ink];
    if (kept.tool === 'fill' || kept.tool === 'stamp') {
      const m = kept.tool === 'fill' ? { i, f: 1, c, p } : { i, s: kept.stamp, w, p };
      this.marks.push(m);
      this.paint();
      return this.onMark(m, true);
    }
    try { this.paper.cv.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ }
    this.finger = e.pointerId;
    this.now = { i, c: kept.tool === 'rub' ? WHITE : c, w: kept.tool === 'rub' ? w * 2 : w, p };
    const to = kept.tool === 'rub' ? undefined : this.edge(p[1]);
    if (to !== undefined && to !== p[1]) p.unshift(p[0], to);
    this.marks.push(this.now);
    this.paint();
  }
  move(e) {
    if (!this.now || e.pointerId !== this.finger) return;
    for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = this.spot(q), p = this.now.p;
      if (Math.hypot(x - p.at(-2), y - p.at(-1)) < 6) continue;
      p.push(x, y);
      if (p.length >= 300) this.further();
    }
    this.later ||= requestAnimationFrame(() => { this.later = 0; this.paint(); });
    this.timer ||= setTimeout(() => { this.timer = null; if (this.now) this.onMark(this.now, false); }, this.every());
  }
  // A very long line goes on in a new mark, so that what is sent each time stays small.
  further() {
    const m = this.now;
    this.onMark(m, true);
    this.now = { i: m.i + 1, c: m.c, w: m.w, p: m.p.slice(-2), j: 1, ...(m.c === 'rainbow' ? { o: Math.round((m.o || 0) + lengthOf(m.p) * 0.6) } : {}) };
    this.marks.push(this.now);
  }
  up(e) {
    if (!this.now || (e && e.pointerId !== this.finger)) return;
    clearTimeout(this.timer);
    this.timer = null;
    const m = this.now, to = m.c === WHITE || m.p.length < 6 ? undefined : this.edge(m.p.at(-1));
    this.now = null;
    if (to !== undefined && to !== m.p.at(-1)) m.p.push(m.p.at(-2), to);
    this.paint();
    this.onMark(m, true);
  }
  paint() { this.paper.show(this.list); }
  /** The picture so far, ready to send. */
  picture(most) { return pack(this.list.map(({ i, ...m }) => m), most); }
  stop() { this.up(); this.off = true; cancelAnimationFrame(this.later); clearTimeout(this.timer); }
}
