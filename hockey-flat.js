/*
 * hockey-flat.js — draws air hockey flat, from straight above, with simple shapes. For a device that can't do the 3D picture (it has
 * the same parts as Rink in hockey-draw.js, so hockey-play.js doesn't know the difference), and for the small pictures of the
 * trick shots on the menu.
 *
 *   new Flat(canvas)            instead of new Rink(canvas)
 *   things(g, sim, t)           draws what is on the table; g is in table units already (x right, y up)
 *   thumb(sim, L, o)            a small picture of a whole table, as an address for an <img>
 */
import { LOOKS, paintTop } from './hockey-looks.js';
import { SURPRISES } from './hockey-things.js';
import { picturesOf, kitById } from './hockey-kit.js';
import { CORNER, PUCK, clamp, fromSide, RIGHT, IN } from './hockey-math.js';

const TAU = Math.PI * 2, CANDY = ['#ff5fa2', '#ffcf3d', '#5fc3ff', '#7dd957', '#a06bff', '#ff8a4a', '#ff5b5b'];
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const loop = (g, x, y, r, c, w = 0.12) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
const line = (g, ax, ay, bx, by, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
const slab = (g, x, y, hx, hy, c, r = 0.14) => { g.fillStyle = c; round(g, x - hx, y - hy, hx * 2, hy * 2, r); g.fill(); };
function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
/** Words and emoji the right way up (the table's y goes up, the screen's goes down). */
const word = (g, s, x, y, k, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(0.02, -0.02); g.font = `${k * 50}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1d2142'; g.fillText(s, 0, k * 3); g.restore(); };
const star = (g, x, y, r, c, a = 0) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const q = a + (i / 10) * TAU, k = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.sin(q) * k, y + Math.cos(q) * k); } g.closePath(); g.fill(); };
const arrow = (g, x, y, dx, dy, k, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + dx * k, y + dy * k); g.lineTo(x - dx * k * 0.6 - dy * k * 0.8, y - dy * k * 0.6 + dx * k * 0.8); g.lineTo(x - dx * k * 0.6 + dy * k * 0.8, y - dy * k * 0.6 - dx * k * 0.8); g.closePath(); g.fill(); };

const HOW = {
  bumper(g, q) { disc(g, q.x, q.y, q.r, q.look === 'gear' ? '#e0903a' : q.look === 'star' ? '#8f7bff' : q.c || (q.x < 0 ? '#ff5b5b' : '#3f8cff')); if (q.look === 'star') star(g, q.x, q.y, q.r * 0.75, '#ffd23f'); else disc(g, q.x, q.y, q.r * 0.66, q.look === 'gear' ? '#ffb43f' : '#fff7e8'); },
  train(g, q, sim) { for (const s of [-1, 1]) line(g, -sim.w, q.y + s * 0.3, sim.w, q.y + s * 0.3, 0.08, '#8a93a8'); q.shapes.forEach((s, i) => { if (!s.off) { slab(g, s.x, s.y, q.len / 2 - 0.06, 0.52, ['#ff4d4d', '#ffc93c', '#3f8cff', '#35c27a'][i % 4], 0.3); disc(g, s.x, s.y, 0.26, i ? '#fff' : '#2b3354'); } }); },
  eggs(g, q) { for (const e of q.list) { if (!e.hp) continue; disc(g, e.x, e.y, 0.6 * e.up, '#fffaf0'); loop(g, e.x, e.y, 0.58 * e.up, ['#7dd957', '#5fc3ff', '#ff8fc4', '#ffc93c', '#b58af0'][e.i % 5], 0.14); if (e.hp === 1) line(g, e.x - 0.3, e.y, e.x + 0.3, e.y + 0.1, 0.07, '#5a4632'); } },
  tail(g, q) { const s = q.shapes[0], c = q.side === 3 ? '#5fc77a' : '#58b8e0'; line(g, s.ax, s.ay, s.bx, s.by, q.r * 2, c); disc(g, s.ax, s.ay, 0.6, c); },
  volcano(g, q, sim, t) { disc(g, q.x, q.y, q.r, '#9a6248'); disc(g, q.x, q.y, 0.6, '#7a4a38'); disc(g, q.x, q.y, 0.44 + (q.warn ? Math.sin(t * 30) * 0.06 : 0), q.warn ? '#ffd23f' : '#ff7a2a'); },
  jelly(g, q, sim) { const x = q.side === 1 ? sim.w : -sim.w; line(g, x, q.y - q.half, x, q.y + q.half, 0.62, q.c || (q.side === 1 ? '#ff4d8d' : '#8a5cff')); },
  syrup(g, q) { disc(g, q.x, q.y, q.r, '#e08a2acc'); },
  spinner(g, q) { for (const s of q.shapes) { line(g, s.ax, s.ay, s.bx, s.by, 0.34, q.look === 'sword' ? '#aab6cc' : q.look === 'star' ? '#8fd0ff' : '#fff8ef'); for (const [x, y] of [[s.ax, s.ay], [s.bx, s.by]]) q.look === 'star' ? star(g, x, y, 0.4, '#ffd23f') : disc(g, x, y, q.look === 'sword' ? 0.16 : 0.36, q.look === 'sword' ? '#e6ecf8' : '#ff4d8d'); } disc(g, q.x, q.y, 0.2, '#ffc93c'); },
  wall(g, q) { for (const b of q.list || []) if (b.hp) slab(g, b.x, b.y, (q.hx || 0.6) * b.up, q.hy, q.look === 'stone' ? '#9488b8' : CANDY[b.i % 7]); },
  blocks(g, q) { for (const b of q.list || []) if (b.hp) slab(g, b.x, b.y, q.side % 2 ? q.hy : q.hx - 0.05, q.side % 2 ? q.hx - 0.05 : q.hy, b.hp < b.max ? '#bfeaffcc' : '#7fd4f8dd'); },
  parade(g, q) { for (const k of q.list) if (!k.s.off) { disc(g, k.X, q.y, q.r, '#2b3354'); disc(g, k.X, q.y, q.r * 0.62, '#ffffff'); arrow(g, k.X + q.dir * 0.3, q.y, q.dir, 0, 0.16, '#ff8a1f'); } },
  wind(g, q, sim, t) { const s = q.now || 0.0001; g.globalAlpha = 0.25 + Math.abs(s) * 0.6; for (let i = 0; i < 6; i++) { const x = ((((i * 1.9 + t * 3 * Math.sign(s)) % (sim.w * 2)) + sim.w * 2) % (sim.w * 2)) - sim.w, y = (i - 2.5) * 2.4; line(g, x - 0.6, y, x + 0.6, y, 0.1, '#ffffff'); } g.globalAlpha = 1; },
  belt(g, q, sim, t) { slab(g, q.x, q.y, q.hx, q.hy, '#8a93a855'); const n = Math.round((q.dx ? q.hx : q.hy) * 1.2), L = (q.dx ? q.hx : q.hy) * 2; for (let i = 0; i < n; i++) { const u = ((i / n + t * 0.2) % 1) * L - L / 2; arrow(g, q.x + q.dx * u, q.y + q.dy * u, q.dx, q.dy, 0.3, '#ffb43f'); } },
  gates(g, q) { for (const d of q.list || []) if (d.up > 0.05) slab(g, d.x, q.y, (q.hx || 1) - 0.05, q.hy * d.up, '#ff8a3d'); },
  planet(g, q) { disc(g, q.x, q.y, q.far, '#b58af022'); disc(g, q.x, q.y, q.r, '#ff9ac8'); g.save(); g.translate(q.x, q.y); g.scale(1, 0.36); loop(g, 0, 0, q.r * 1.5, '#ffe14d', 0.24); g.restore(); },
  portals(g, q, sim, t) { [q.a, q.b].forEach(([x, y], i) => { disc(g, x, y, q.r, q.c[i]); loop(g, x, y, q.r * (0.4 + 0.25 * Math.sin(t * 3 + i)), '#ffffff', 0.12); }); },
  moons(g, q) { for (const s of q.shapes) q.look === 'fire' ? disc(g, s.x, s.y, q.r, '#ff5a3a') : disc(g, s.x, s.y, q.r, '#fff3c4'); },
  boost(g, q) { slab(g, q.x, q.y, q.hx, q.hy, '#ff8fd088'); for (const u of [-0.45, 0.35]) arrow(g, q.x + q.dx * u, q.y + q.dy * u, q.dx, q.dy, 0.5, '#ffffff'); },
  clouds(g, q) { g.globalAlpha = 0.86; for (const c of q.list) for (const [x, y, r] of [[0, 0, 0.62], [0.55, 0.1, 0.44], [-0.55, 0.05, 0.46], [0.2, 0.32, 0.42]]) disc(g, c.x + x * c.r, c.y + y * c.r, r * c.r, '#ffffff'); g.globalAlpha = 1; },
  surprises(g, q) { for (const b of q.list) if (!b.gone) { disc(g, b.X, b.Y, b.r, '#ffffffb0'); loop(g, b.X, b.Y, b.r, '#8fd8ff'); word(g, SURPRISES[b.kind].em, b.X, b.Y, 0.95); } },
  signs(g, q, sim, t, pic) { for (const b of q.list) if (b.up > 0) { slab(g, b.x, b.y, (b.hx - 0.1) * b.up, 0.62, b.c || CANDY[(b.i + b.j * 2) % 7]); disc(g, b.x, b.y, 0.72 * b.up, '#fff'); pic?.(g, b.pic, b.x, b.y, 0.62 * b.up); if (b.glow) loop(g, b.x, b.y, 0.9, '#ffd23f', 0.2); } },
  curtain(g, q, sim, t) { const C = ['#ff5b6e', '#ff9a3d', '#ffd83d', '#5fd068', '#4fb8ff', '#8b7bff', '#ff7ad1'], k = (sim.w * 2) / 14; g.globalAlpha = 0.85; for (let i = 0; i < 14; i++) slab(g, -sim.w + k * (i + 0.5), q.y + 0.6 + Math.sin(t * 2 + i) * 0.05, k * 0.47, 0.6, C[i % 7], 0.1); g.globalAlpha = 1; },
  gems(g, q, sim, t) { for (const s of q.list) if (s.got == null) star(g, s.x, s.y, 0.62, '#ffb800', Math.sin(t * 2 + s.i) * 0.2); },
  bar(g, q) { line(g, q.ax, q.ay, q.bx, q.by, q.r * 2, q.c || '#8a5cff'); },
};
/** What is on the table; pic(g, name, x, y, half): how to draw a picture that isn't an emoji. */
export function things(g, sim, t = 0, pic = null) { for (const q of sim.things) HOW[q.kind]?.(g, q, sim, t, pic); }
const spots = (w, h, m) => (g) => round(g, -w - m, -h - m, (w + m) * 2, (h + m) * 2, CORNER + m);
/** The rails, and a gap with a bright floor for every goal. rail(x, y): the colour there. */
function edge(g, sim, rail, w, h) {
  g.lineWidth = 0.62;
  for (const [y0, y1] of [[-h - 2, 0], [0, h + 2]]) { g.save(); g.beginPath(); g.rect(-w - 2, y0, w * 2 + 4, y1 - y0); g.clip(); g.strokeStyle = rail(0, y0 < 0 ? -h : h); spots(w, h, 0.31)(g); g.stroke(); g.restore(); }
  for (let s = 0; s < 4; s++) {
    const own = sim.at(s), G = own?.goal;
    if (!own) continue;
    const c = own.color || '#ffd23f', a = fromSide(s, G.c - G.g, -0.31, w, h), b = fromSide(s, G.c + G.g, -0.31, w, h);
    if (s % 2) line(g, s === 1 ? w + 0.31 : -w - 0.31, -h + CORNER, s === 1 ? w + 0.31 : -w - 0.31, h - CORNER, 0.62, c);
    if (sim.table.shut) continue;
    g.lineCap = 'butt'; g.strokeStyle = '#232a52'; g.lineWidth = 0.66; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    for (const q of [a, b]) disc(g, q.x, q.y, 0.36, '#ffffff');
    if (G.shut) { const x = fromSide(s, G.c - G.g, 0.05, w, h), y = fromSide(s, G.c + G.g, 0.05, w, h); line(g, x.x, x.y, y.x, y.y, 0.2, '#5fd8ff'); }
  }
}

export class Flat {
  constructor(cv) {
    this.cv = cv; this.g2 = cv.getContext('2d');
    if (!this.g2) throw new Error('no canvas');
    Object.assign(this, { flat: true, lost: false, size: [1, 1], names: [], w: 5, h: 8, turn: 0, L: LOOKS.toy, home: { eye: [0, 0, 30], look: [0, 0, 0], up: [0, 1, 0], fov: 0.6 } });
    this.cam = this.home;
  }
  pics(names) { const all = [...new Set([...this.names, ...names])]; if (all.length === this.names.length) return; this.names = all; this.book = picturesOf(all); }
  resize(w, h, k = 1) { this.size = [w, h]; this.k = k; const W = Math.round(w * k), H = Math.round(h * k); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } }
  scene(look, { w = 5, h = 8, colors = [], emblem = '' } = {}) { this.L = LOOKS[look] || LOOKS.toy; Object.assign(this, { w, h, colors }); this.top = paintTop(this.L, { w, h, emblem, colors, above: true }); }
  camera({ pad = [0.02, 0.02, 0.02], turn = 0, tilt = 60, only = null } = {}) {
    if (only) { // (a part of the table)
      const [W, H] = this.size, x = Math.max(...only.map((q) => Math.abs(q[0]))), y0 = Math.min(...only.map((q) => q[1])), y1 = Math.max(...only.map((q) => q[1] + q[2] * 0.6));
      this.turn = 0; this.s = Math.min(W / (x * 2), H / (y1 - y0)); this.mid = [W / 2, H / 2 + ((y0 + y1) / 2) * this.s];
      return this.home;
    }
    const [W, H] = this.size, side = Math.abs(Math.sin(turn)) > 0.5, m = 1.05, a = side ? this.h + m : this.w + m, b = side ? this.w + m : this.h + m, top = tilt > 89 ? pad[1] : Math.max(pad[1], 0.02);
    this.turn = turn; this.s = Math.min((W * (1 - pad[0] * 2)) / (a * 2), (H * (1 - top - pad[2])) / (b * 2));
    this.mid = [W / 2, (H * (1 + top - pad[2])) / 2];
    return this.home;
  }
  /** From the screen to the table, and back. (turn: which way is up, as for the camera above the table) */
  place(px, py) { const x = (px - this.mid[0]) / this.s, y = (this.mid[1] - py) / this.s, c = Math.cos(this.turn), s = Math.sin(this.turn); return [x * c + y * s, y * c - x * s]; }
  spot(x, y) { const c = Math.cos(this.turn), s = Math.sin(this.turn); return [this.mid[0] + (x * c - y * s) * this.s, this.mid[1] - (y * c + x * s) * this.s]; }
  picture(sim, o) {
    const g = this.g2, { L, w, h } = this, c = this.colors, t = o.t, S = this.s * this.k, cs = Math.cos(this.turn), sn = Math.sin(this.turn);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = L.theme?.sky?.mid || '#dfe9ff'; g.fillRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(S * cs, -S * sn, -S * sn, -S * cs, this.mid[0] * this.k, this.mid[1] * this.k);
    const rail = (x, y) => c[y < 0 ? 0 : 2] || c.find(Boolean) || '#8b5cf6';
    g.save(); spots(w, h, 0)(g); g.clip(); g.scale(1, -1); g.drawImage(this.top, -w, -h, w * 2, h * 2); g.restore();
    const pic = (q, name, x, y, r, a = 0) => { const at = this.book?.at[name]; if (!at) return; const cv = this.book.cv; q.save(); q.translate(x, y); q.rotate(a); q.scale(1, -1); q.drawImage(cv, at[0] * cv.width, at[1] * cv.height, at[2] * cv.width, at[2] * cv.height, -r, -r, r * 2, r * 2); q.restore(); };
    things(g, sim, t, pic);
    edge(g, sim, rail, w, h);
    for (const r of o.fx?.rings || []) { g.globalAlpha = clamp(r.a, 0, 1); loop(g, r.x, r.y, r.r, r.c, r.fat ? 0.2 : 0.1); g.globalAlpha = 1; }
    for (const p of sim.players) {
      if (p.out || p.none) continue;
      if (p.guard) { disc(g, p.guard.x || 0, p.guard.y ?? -99, p.guard.R, '#ffd23f'); if (p.guard.y != null) word(g, '🦆', p.guard.x, p.guard.y, 1); }
      const col = p.frozen > sim.t ? '#a8e4ff' : p.fire > sim.t ? '#ff8a1f' : p.color || '#3b82f6';
      disc(g, p.x, p.y, p.R, col); disc(g, p.x, p.y, p.R * 0.78, '#ffffff'); disc(g, p.x, p.y, p.R * 0.68, col); disc(g, p.x, p.y, p.R * 0.58, '#ffffff');
      const k = o.kits?.[p.i], a = Math.atan2(-IN[p.side][0], IN[p.side][1]);
      if (k?.pic) pic(g, k.pic, p.x, p.y, p.R * 0.5, a);
    }
    for (const p of [...sim.pucks, ...(o.fx?.falling || [])]) this.puck(g, p, kitById('puck', o.puck), sim, pic);
    for (const b of o.fx?.bits || []) { g.globalAlpha = clamp(b.a, 0, 1); disc(g, b.x, b.y + b.z * 0.25, b.s, b.c); }
    g.globalAlpha = 1;
    o.more?.(this); o.see?.(this);
    return true;
  }
  /** (The 3D extras are not drawn here; whoever draws something of their own asks for `flat`.) */
  at() { return null; }
  add() {}
  put() {}
  puck(g, p, k, sim, pic) {
    const r = p.r * (1 + (p.z || 0) * 0.14), hot = p.hot > sim.t;
    g.save(); g.globalAlpha = 0.18; disc(g, p.x + 0.1 + (p.z || 0) * 0.1, p.y - 0.12 - (p.z || 0) * 0.1, r, '#000000'); g.restore();
    disc(g, p.x, p.y, r, p.gold ? '#ffc61a' : hot ? '#ff7a1a' : p.lava ? '#ff5a1f' : k.c); loop(g, p.x, p.y, r * 0.76, p.gold ? '#fff3b0' : k.ring, 0.08);
    if (p.gold || (k.em && !p.lava)) word(g, p.gold ? '⭐' : k.em, p.x, p.y, r * 1.3);
  }
  dispose() { this.lost = true; }
}

/** A small picture of a table. more(g): something else on it, such as the puck. */
export function thumb(sim, look, { px = 11, more = () => {} } = {}) {
  const L = LOOKS[look] || LOOKS.toy, { w, h } = sim, cv = document.createElement('canvas');
  cv.width = Math.round((w + 0.7) * 2 * px); cv.height = Math.round((h + 0.7) * 2 * px);
  const g = cv.getContext('2d');
  g.setTransform(px, 0, 0, -px, cv.width / 2, cv.height / 2);
  g.fillStyle = L.top; spots(w, h, 0)(g); g.fill();
  things(g, sim, 0);
  edge(g, sim, () => L.trim, w, h);
  more(g);
  return cv.toDataURL();
}
export const drawPlain = (g, x, y, c = '#ff3b5c') => { disc(g, x, y, PUCK * 1.25, c); loop(g, x, y, PUCK * 0.8, '#ffffff', 0.12); };
export { line as drawLine, star as drawStar };
