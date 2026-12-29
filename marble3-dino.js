/*
 * marble3-dino.js — Dino drop, for the smallest. Every tap drops a marble, and a finger that stays drops one after the other.
 * Big dinosaurs do something nice with them. Nothing can go wrong, and nothing has to be done:
 *
 *   Brachiosaurus   they slide down its neck and its tail into the nest, and the eggs hatch
 *   T. rex          eats them all, until it has to burp
 *   Stegosaurus     its plates ring, each one higher than the one before
 *   Volcano         swallows them, rumbles, and throws them all out again
 *
 * A marble that falls on the ground makes a flower grow. How they roll: marble3-sim.js, on tracks along the dinosaurs' backs.
 */
import { Machine, DT, G as FALL, R } from './marble3-sim.js';
import { GROUND } from './marble3-land.js';
import { MAT } from './roll3-things.js';
import { drawFriend } from './rescue3-friends.js';
import { drawMarble, ball as ballOf, orb as orbOf, box, rodY, rodD, shade, clamp, lerp, smooth, many, TAU, HUE } from './marble3-looks.js';
import { Big } from './roll3-draw.js';

const { gloss: G, soft: S, glow: GL } = MAT, W = 15, H = 9, INK = '#1d2142', CREAM = '#fff3dc', COLOURS = ['r', 'b', 'g', 'y', 'v', 'o'];
const pick = (l) => l[Math.floor(Math.random() * l.length)], any = (a, b) => a + Math.random() * (b - a), both = (f) => [-1, 1].flatMap(f);
const turned = (r) => (Array.isArray(r) ? [r[0], r[2], r[1]] : r); // (sizes here are: how wide, how high, how deep)
const ball = (x, y, d, r, c, m) => ballOf(x, y, d, turned(r), c, m), orb = (x, y, d, r, c, m) => orbOf(x, y, d, turned(r), c, m);
const spike = (x, y, d, r, h, c, mat = G, a = 0, flat = 1) => ({ m: 'cone', p: [x, d, -y], s: [r, r * flat, h], c, mat, ...(a ? { turn: [1, a] } : {}) });

/* ---------- dinosaurs are rows of balls ---------- */
const curve = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
/** A few [x, y, how thick] become a smooth row of them. */
export function spine(list, per = 4) {
  const out = [], n = list.length - 1;
  for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) out.push([0, 1, 2].map((j) => curve(list[Math.max(0, i - 1)][j], list[i][j], list[i + 1][j], list[Math.min(n, i + 2)][j], k / per)));
  return [...out, list[n]];
}
/** The line along its back, where the marbles roll. */
export const ridge = (row) => row.map(([x, y, r], i) => { const a = row[Math.max(0, i - 1)], b = row[Math.min(row.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x + ((b[1] - a[1]) / L) * r, y - ((b[0] - a[0]) / L) * r]; });
const flesh = (row, c, light) => [...row.map(([x, y, r]) => ball(x, y, 0, [r, r, r * 0.94], c, S)), ...(light ? row.map(([x, y, r]) => orb(x - 0.02, y + r * 0.3, -r * 0.33, [r * 0.8, r * 0.72, r * 0.68], light)) : [])];
const leg = (x, d, y0, r, c) => [rodY(x, (y0 + H - 0.2) / 2, d, r, (H - 0.2 - y0) / 2, c, S), ball(x - r * 0.18, H - 0.2, d - 0.05, [r * 1.3, 0.26, r * 1.35], c, S), ...[-1, 0, 1].map((i) => orb(x - r * 0.95 + Math.abs(i) * 0.1, H - 0.12, d + i * r * 0.62 - 0.12, [r * 0.3, 0.13, r * 0.26], CREAM, G))];
/** An eye that looks at the marbles. */
const eye = (x, y, d, r, [ex, ey], shut) => (shut ? [orb(x, y, d, [r, r, r * 0.7], '#ffffff', G), box(x, y + r * 0.1, d - r * 0.72, r * 0.8, r * 0.13, 0.02, INK, S)] : [orb(x, y, d, [r, r, r * 0.7], '#ffffff', G), orb(x + ex * r * 0.36, y + ey * r * 0.36, d - r * 0.42, [r * 0.58, r * 0.62, r * 0.4], INK, G), orb(x + ex * r * 0.36 - r * 0.2, y + ey * r * 0.36 - r * 0.24, d - r * 0.8, r * 0.17, '#ffffff', GL)]);
const smile = (x, y, d, w, up = 0.35) => many(7, (i) => { const u = (i - 3) / 3; return [orb(x + u * w, y - u * u * w * up, d + Math.abs(u) * 0.03, 0.045, INK, S)]; });
const hop = (x0, y0, x1, y1, high) => { const vy = Math.sqrt(2 * FALL * Math.max(high, y0 - y1 + 0.3)), t = (vy + Math.sqrt(Math.max(0.01, vy * vy + 2 * FALL * (y1 - y0)))) / FALL; return [(x1 - x0) / t, -vy]; };
const track = (pts, v, out) => ({ k: 'way', x: 0, y: 0, w: W, h: H, pts, v, out });

/* ---------- the babies ---------- */
const BABIES = [['longneck', 'Brachiosaurus'], ['trex', 'T. rex'], ['threehorn', 'Triceratops'], ['plateback', 'Stegosaurus'], ['flyer', 'Pteranodon'], ['duckbill', 'duck-bill'], ['raptor', 'raptor'], ['clubtail', 'Ankylosaurus']];
const P12 = new Float64Array(12);
function baby(d, who, x, y, deep, k, look, o) { const a = Math.PI + look, s = Math.sin(a), c = Math.cos(a), P = P12; P[0] = x - d.ox; P[1] = deep; P[2] = d.oz - y; P[3] = -c; P[4] = s; P[5] = 0; P[6] = -s; P[7] = -c; P[8] = 0; P[9] = 0; P[10] = 0; P[11] = 1; drawFriend(d, who, P, k, o); }

/* ---------- Brachiosaurus ---------- */
const NECK = spine([[2.55, 1.35, 0.36], [2.9, 2.1, 0.4], [3.25, 3.0, 0.48], [3.85, 3.95, 0.66], [4.8, 4.85, 1.0], [6.05, 5.35, 1.3], [7.45, 5.4, 1.32], [8.7, 5.5, 1.02], [9.8, 5.95, 0.68], [10.8, 6.5, 0.44], [11.6, 6.85, 0.3], [12.3, 6.9, 0.2], [12.75, 6.6, 0.13]]);
const GREEN = '#5fc98a', GREEN2 = '#d6f5a8';
function brachio(q) {
  let eggs = [], full = 0, all = 0;
  const newEggs = () => { eggs = [0, 1, 2].map((i) => ({ i, x: 13.05 + i * 0.66, n: 0, wob: -9, open: 0, who: null })); };
  newEggs();
  return {
    id: 'brachio', name: 'Brachiosaurus', em: '🦕', say: 'Brachiosaurus! Tap, tap, tap!',
    items: () => [track([[1.45, 1.05], [2.05, 0.64], [2.72, 0.95], ...ridge(NECK).slice(3)], 5.2, [1.2, -4.4])],
    body: (x, y) => NECK.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 < r * r) || (Math.abs(x - 2) < 0.8 && Math.abs(y - 1.15) < 0.5),
    tick() {
      for (const m of q.m.marbles) if (m.state === 'air' && m.y > 7.75 && m.x > 12.35 && m.vy > 0) { m.state = 'out'; m.end = q.m.t - 2; q.st.puff(m.x, 7.9, 5); this.nest(); }
      if (all && q.t > all) { all = 0; newEggs(); q.G.play('pick'); }
    },
    nest() {
      const e = eggs.find((o) => !o.open); q.G.play('tok'); q.happy = q.t;
      if (!e) return;
      e.n++; e.wob = q.t; full++;
      if (e.n < 3) return;
      const free = BABIES.filter(([w]) => !eggs.some((o) => o.who === w)), [who, name] = pick(free);
      e.open = q.t; e.who = who; q.G.play('crack'); q.st.pop(e.x, 7.6, CREAM, 14); q.st.hearts(e.x, 7.2, 6);
      if (eggs.every((o) => o.open)) { all = q.t + 7; q.G.play('best'); q.st.confetti(12, 6, 50, 0, -7); q.G.say(`A baby ${name}! Hooray, all the eggs!`); } else q.G.say(`A baby ${name}!`);
    },
    draw(d, t) {
      const g = q.giggle(), look = q.look(2, 1), P = d.at(g * 0.05, 0, 0), add = (l) => d.model(P, l);
      add(BRACHIO);
      add([...eye(1.93, 0.98, -0.36, 0.2, look, q.blink() || g), ...smile(1.55, 1.3, -0.4, 0.24)]);
      if (g) add([orb(1.55, 1.42, -0.36, [0.17, 0.13, 0.12], '#a3324f')]);
      // the nest
      const N = d.at(0, 0, 0);
      d.model(N, NEST);
      for (const e of eggs) {
        const u = t - e.wob, a = u < 0.6 ? Math.sin(u * 26) * 0.16 * (1 - u / 0.6) : 0, E = d.sub(d.at(e.x, 8.35, -0.1 + (e.i === 1 ? -0.34 : 0)), 0, 0, 0, a);
        if (!e.open) { d.model(E, [ball(0, -0.32, 0, [0.31, 0.42, 0.31], CREAM), ...[[-0.1, -0.5, 0], [0.13, -0.3, 1], [-0.12, -0.16, 1], [0.06, -0.62, 1]].map(([x, y, c]) => orb(x, y, -0.27, [0.07, 0.07, 0.05], [e.i === 0 ? '#7ac8ff' : '#ffa8c8', '#ffcf6a'][c]))]); if (e.n) d.model(E, many(e.n * 2 + 1, (i) => [box(-0.2 + i * 0.09, -0.36 + (i % 2) * 0.09, -0.33, 0.062, 0.016, 0.012, '#8a6238', S, i % 2 ? 0.8 : -0.8)])); }
        else { const v = t - e.open, up = smooth(v / 0.4), big = all ? 1 : 0; d.model(E, [ball(0, -0.05, 0, [0.31, 0.2, 0.31], CREAM)]); baby(d, e.who, e.x, 8.3, -0.1 + (e.i === 1 ? -0.34 : 0), 0.62 * up, 0.1, { t, wave: v < 2.5 || big ? 1 : 0, dance: big, jump: big ? Math.abs(Math.sin(t * 7 + e.i)) * 0.3 : v < 0.7 ? Math.sin((v / 0.7) * Math.PI) * 0.5 : 0, look: 0 }); }
      }
    },
  };
}
const BRACHIO = [
  ...flesh(spine(NECK, 2), GREEN, GREEN2), ...leg(5.35, 0.55, 5.6, 0.42, shade(GREEN, 0.84)), ...leg(8.25, 0.55, 5.7, 0.44, shade(GREEN, 0.84)), ...leg(5.0, -0.5, 5.4, 0.46, GREEN), ...leg(7.75, -0.5, 5.5, 0.48, GREEN),
  ball(2.05, 1.12, 0, [0.66, 0.46, 0.44], GREEN, S), orb(1.6, 1.25, -0.04, [0.4, 0.28, 0.36], '#8fdfa8'), ...both((s) => [orb(1.32, 1.12, s * 0.12 - 0.12, [0.05, 0.05, 0.05], '#2f8a58')]), orb(2.12, 1.28, -0.38, [0.13, 0.09, 0.07], '#ff9ab0'), orb(2.1, 0.68, 0, [0.22, 0.12, 0.2], '#4fb87a'),
  ...[[5.4, 4.45, 0.23], [6.3, 4.6, 0.29], [7.35, 4.5, 0.25], [8.3, 4.85, 0.2], [6.85, 4.95, 0.18], [4.5, 4.3, 0.16], [9.35, 5.55, 0.14], [3.5, 3.2, 0.12], [3.05, 2.35, 0.1]].map(([x, y, r]) => { const c = NECK.reduce((a, b) => ((b[0] - x) ** 2 + (b[1] - y) ** 2 < (a[0] - x) ** 2 + (a[1] - y) ** 2 ? b : a)), h = Math.sqrt(Math.max(0.01, c[2] ** 2 - (c[0] - x) ** 2 - (c[1] - y) ** 2)); return orb(x, y, -h * 0.93, [r, r, 0.07], '#3fa86e'); }),
];
const NEST = [...many(16, (i) => { const a = (i / 16) * TAU; return [ball(13.7 + Math.cos(a) * 1.05, 8.62 + (i % 3) * 0.05, Math.sin(a) * 0.62 - 0.1, [0.34, 0.2, 0.2], i % 2 ? '#b98a4e' : '#9a6f3c', S), box(13.7 + Math.cos(a) * 1.12, 8.5, Math.sin(a) * 0.68 - 0.1, 0.36, 0.035, 0.04, '#d8b06a', S, (i % 5) * 0.2 - 0.4)]; }), orb(13.7, 8.55, -0.05, [1, 0.16, 0.6], '#e8cf8a')];

/* ---------- T. rex ---------- */
const REX = '#ff8a4a', REX2 = '#ffe2a8', X0 = 7.5;
const LEAF = [[0.5, 1.25], [1.7, 1.02], [3.1, 1.2], [4.3, 1.7], [5.2, 2.35]], FULL = 9;
function rex(q) {
  let tummy = [], bite = -9, rumble = 0, burp = -9;
  return {
    id: 'rex', name: 'T. rex', em: '🦖', say: 'T. rex is hungry! Feed the T. rex!',
    items: () => [track(LEAF, 4.4, [2.6, -1.4]), track(LEAF.map(([x, y]) => [W - x, y]), 4.4, [-2.6, -1.4])],
    body: (x, y) => Math.hypot((x - X0) / 2.4, (y - 6.3) / 2.4) < 1 || Math.hypot((x - X0) / 2.1, (y - 1.9) / 1.2) < 1,
    up: false,
    tick() {
      if (!rumble) for (const m of q.m.marbles) if (m.state === 'air' && m.vy > 0 && m.y > 2.75 && m.y < 3.5 && Math.abs(m.x - X0) < 2) { m.state = 'out'; m.end = -99; tummy.push({ c: m.c, t: q.t }); bite = q.t; q.G.play('gulp'); if (tummy.length === 4) q.G.aside('Yum, yum!'); if (tummy.length >= FULL) { rumble = q.t + 1.5; q.G.play('rumble'); q.G.say('Uh-oh!'); } break; }
      if (rumble) { q.st.shake = 0.35; if (q.t > rumble) { rumble = 0; burp = q.t; q.G.play('burp'); q.G.shout('<b>BUUURP!</b>', 'gold', 1500); q.st.shake = 1; q.st.puff(X0, 2.4, 16, 2.6); for (let i = 0; i < 18; i++) q.throwUp(X0 + any(-0.8, 0.8), 2.7, any(-6, 6), any(-11.5, -7.5), tummy[i % tummy.length].c); tummy = []; q.st.after(1.3, () => q.G.say('Excuse me!')); } }
    },
    draw(d, t) {
      const g = q.giggle(), look = q.look(X0, 1.2), shake = rumble ? Math.sin(t * 40) * 0.05 : g * 0.06, P = d.at(shake, 0, 0), add = (l) => d.model(P, l), chew = t - bite, open = burp > t - 1.1 ? 1.25 : rumble ? 0.1 : chew < 0.3 ? 1 - Math.sin((chew / 0.3) * Math.PI) * 0.7 : 1, up = (1 - open) * 0.62, belly = 1 + 0.02 * Math.sin(t * 2.2) + (chew < 0.5 ? 0.04 * Math.sin(chew * 18) * (1 - chew * 2) : 0) + (rumble ? 0.05 * Math.sin(t * 30) : 0);
      add(PALMS); add(REXBODY);
      // the tummy with a window
      add([ball(X0, 6.35, 0.5, [2.3 * belly, 2.25 * belly, 1.35], REX, S), orb(X0, 6.55, 0.1, [1.85 * belly, 1.8 * belly, 1.12], REX2), rodD(X0, 6.5, -1.02, 1.42, 0.1, '#ffffff'), rodD(X0, 6.5, -1.08, 1.27, 0.1, '#5a3a78', S)]);
      tummy.forEach((m, i) => { const row = [0, 0, 0, 0, 1, 1, 1, 2, 2][i], k = [0, 1, 2, 3, 0, 1, 2, 0, 1][i], n = [4, 3, 2][row], u = smooth((t - m.t - 0.15) / 0.35), x = X0 + (k - (n - 1) / 2) * 0.58 + (rumble ? Math.sin(t * 50 + i) * 0.06 : 0), y = 7.35 - row * 0.5 - (n === 4 && (k === 0 || k === 3) ? 0.16 : 0); if (u > 0) drawMarble(d, x + shake, lerp(5.35, y, u), -1.32, m.c, i * 1.3 + u * 3, { k: 1.08 }); });
      add([orb(X0 - 0.65, 5.85, -1.36, [0.24, 0.12, 0.04], '#ffffff', GL)]);
      // the head: the top is behind the marbles, the jaw in front of them
      const T = d.sub(P, 0, up * 0.5, 0, 0);
      d.model(T, REXTOP); d.model(T, both((s) => eye(X0 + s * 0.86, 0.92, 0.55, 0.46, look, q.blink() || rumble && Math.sin(t * 9) > 0)));
      const J = d.sub(P, 0, -up * 0.35, 0, 0);
      d.model(J, REXJAW);
      // small arms
      for (const s of [-1, 1]) { const A = d.sub(P, X0 + s * 2.0, 4.75, -0.55, s * (0.5 + 0.35 * Math.sin(t * (chew < 1 ? 14 : 2.4)))); d.model(A, [orb(-s * 0.25, 0.12, 0, [0.42, 0.2, 0.2], REX), ...[-1, 1].map((e) => orb(-s * 0.68, 0.12 + e * 0.1, -0.02, [0.14, 0.08, 0.1], CREAM, G))]); }
    },
  };
}
const REXBODY = [
  ...spine([[9.0, 7.5, 1.0], [10.6, 7.9, 0.75], [12.0, 7.75, 0.5], [13.1, 7.1, 0.3], [13.6, 6.35, 0.14]]).map(([x, y, r]) => ball(x, y, 1.3, [r, r, r * 0.9], REX, S)),
  ...[10.2, 11.2, 12.1, 12.9].map((x, i) => spike(x, 7.0 - i * 0.02 - [0.2, 0.18, 0.16, 0.42][i], 1.3, 0.24, 0.26, '#ffcf3f', G, i * 0.05)),
  ...both((s) => [ball(X0 + s * 1.95, 7.6, 0.2, [0.95, 1.15, 0.95], shade(REX, 0.95), S), ball(X0 + s * 2.05, H - 0.24, -0.35, [0.85, 0.32, 0.95], REX, S), ...[-1, 0, 1].map((i) => spike(X0 + s * 2.05 + i * 0.42, H - 0.2, -1.25, 0.15, 0.16, CREAM, G))]),
  ball(X0, 4.2, 0.7, [1.5, 1.0, 1.1], REX, S),
];
const REXTOP = [
  ball(X0, 1.85, 1.45, [2.1, 1.05, 1.0], REX, S), orb(X0, 2.2, 1.15, [1.75, 0.62, 0.82], shade(REX, 1.08)), ...both((s) => [ball(X0 + s * 0.86, 0.95, 0.95, [0.62, 0.6, 0.5], REX, S), orb(X0 + s * 0.42, 1.72, 0.5, [0.12, 0.09, 0.07], '#b04a20'), orb(X0 + s * 1.5, 1.75, 0.62, [0.3, 0.2, 0.1], '#ff7a8a')]),
  ...[-0.5, 0, 0.5].map((x) => spike(X0 + x, 0.62 - (x ? 0 : 0.12), 1.2, 0.2, 0.26, '#ffcf3f', G)),
  orb(X0, 2.72, 1.25, [1.65, 0.3, 0.75], '#8a2438'), ...many(7, (i) => { const u = (i - 3) / 3; return [spike(X0 + u * 1.55, 2.86 - Math.abs(u) * 0.12, 0.52 + u * u * 0.5, 0.15, -0.21, '#ffffff', G)]; }),
];
const REXJAW = [
  ball(X0, 3.75, 0.25, [2.05, 0.78, 1.15], REX, S), orb(X0, 3.95, 0.02, [1.6, 0.62, 1.02], REX2), orb(X0, 3.25, 0.3, [1.72, 0.2, 0.86], '#8a2438'), orb(X0, 3.2, 0.3, [0.95, 0.16, 0.6], '#ff7a9a'),
  ...many(9, (i) => { const u = (i - 4) / 4, a = u * 1.25; return [spike(X0 + Math.sin(a) * 1.82, 3.12, 0.25 - Math.cos(a) * 0.92, 0.15, 0.2, '#ffffff', G)]; }),
];
const PALMS = [-1, 1].flatMap((s) => { const X = (x) => X0 + s * (x - X0); return [
  ...many(9, (i) => [rodY(X(0.95 + Math.sin(i * 0.35) * 0.14), 8.7 - i * 0.86, 0.75, 0.27 - i * 0.009, 0.46, i % 2 ? '#b07a44' : '#c08a52', S)]),
  ...LEAF.slice(1).flatMap((q, i) => { const p = LEAF[i], n = 4; return many(n, (k) => { const u = (k + 0.5) / n, x = lerp(p[0], q[0], u), y = lerp(p[1], q[1], u), a = Math.atan2(q[1] - p[1], q[0] - p[0]); return [box(X(x), y + 0.08, 0.05, 0.2, 0.08, 0.34, '#3fae4e', S, s * a), orb(X(x), y + 0.3, -0.12, [0.12, 0.34, 0.09], k % 2 ? '#57c45e' : '#49b754'), orb(X(x + 0.08), y + 0.1, 0.42, [0.16, 0.12, 0.32], '#6fd46a')]; }); }),
  ...many(5, (i) => [orb(X(0.7 + i * 0.12), 0.95 + (i % 2) * 0.12, 0.9 - i * 0.12, [0.22, 0.22, 0.22], '#8a5a34')]), ...[[-0.9, 0.9, 0.5], [-0.5, 0.35, 0.9], [0.4, 0.1, 1.4]].map(([x, y, a]) => orb(X(0.6 + x * 0.6), 0.6 + y * 0.4, 1.0, [0.9, 0.16, 0.3], '#46b050')),
]; });

/* ---------- Stegosaurus ---------- */
const BACK = spine([[2.0, 7.15, 0.42], [2.8, 6.9, 0.55], [3.9, 6.25, 0.95], [5.4, 5.75, 1.5], [7.2, 5.65, 1.72], [8.9, 5.95, 1.42], [10.2, 6.5, 0.92], [11.4, 7.05, 0.58], [12.5, 7.35, 0.36], [13.5, 7.35, 0.2]]);
const BLUE = '#5aa9f0', BLUE2 = '#e2f3ff', PLATE = ['#ff5b6b', '#ff9a3c', '#ffd23f', '#4fd46a', '#35c3e8', '#8a6bff', '#ff7ac0'];
const backAt = (x) => { const l = ridge(BACK); for (let i = 0; i + 1 < l.length; i++) if (l[i][0] <= x && l[i + 1][0] > x) return lerp(l[i][1], l[i + 1][1], (x - l[i][0]) / (l[i + 1][0] - l[i][0])); return 7; };
const PLATES = [3.55, 4.75, 5.95, 7.15, 8.35, 9.55, 10.7].map((x, i) => { const h = [0.9, 1.25, 1.5, 1.6, 1.45, 1.15, 0.8][i]; return { x, h, i, y: backAt(x) - h * 0.92, base: backAt(x) }; });
/** Where they ring: the tips of the plates, and its head. (Pieces stand on whole squares; these are moved to the right place.) */
const RINGS = [...PLATES.map((p) => [p.x, p.y, 0.42]), [1.85, 6.4, 0.7]];
function stego(q) {
  let hit = PLATES.map(() => -9), nod = -9, run = 0;
  return {
    id: 'stego', name: 'Stegosaurus', em: '🎵', say: 'Stegosaurus! Make some music!',
    items: () => [...RINGS.map(([x, y]) => ({ k: 'bell', x: Math.floor(x - 0.5), y: Math.floor(y) })), track([[10.9, 6.42], ...ridge(BACK).filter(([x]) => x > 11.1)], 4.4, [2.2, -3.4])],
    ready(m) { const B = m.parts.filter((p) => p.k === 'bell'); B.forEach((p, i) => { const [x, y, half] = RINGS[i], n = PLATES[i + 1]; p.note = i; p.mouth = [x, y, half]; p.at = [x, y - 0.06]; p.out = i === 7 ? hop(x, y, PLATES[0].x, PLATES[0].y, 1.2) : n ? hop(x, y, n.x, n.y, 0.75) : hop(x, y, 12.0, 6.6, 0.6); }); },
    body: (x, y) => BACK.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 < r * r),
    on(name, p, m) {
      if (name === 'press') return true;
      if (name !== 'ding') return false;
      if (p.note === 7) { nod = q.t; q.G.play('boing'); return true; }
      hit[p.note] = q.t; q.G.play('num', p.note + 1); q.st.notes(m.x, m.y - 0.1); q.happy = q.t;
      if (p.note === 6 && ++run % 4 === 0) { q.st.confetti(8, 3, 30, 0, -6); q.G.aside(pick(['La la la!', 'What a song!', 'Bravo!'])); }
      return true;
    },
    tick() {},
    draw(d, t) {
      const g = q.giggle(), look = q.look(1.6, 6.9), P = d.at(g * 0.05, 0, 0), dance = t - q.happy < 1.2 ? 1 : 0;
      d.model(P, STEGO);
      const u = t - nod, N = d.sub(P, 0, (u < 0.5 ? Math.sin((u / 0.5) * Math.PI) * 0.22 : 0) + (dance ? Math.sin(t * 9) * 0.05 : 0), 0, 0);
      d.model(N, STEGOHEAD); d.model(N, [...eye(1.62, 6.82, -0.42, 0.19, look, q.blink() || g), ...smile(1.2, 7.2, -0.42, 0.25)]);
      for (const p of PLATES) {
        const v = t - hit[p.i], a = v < 0.5 ? Math.sin(v * 30) * 0.12 * (1 - v * 2) : 0, on = v < 0.45 ? 0.75 * (1 - v / 0.45) : 0, k = 1 + (v < 0.2 ? Math.sin((v / 0.2) * Math.PI) * 0.14 : 0), Q = d.sub(d.sub(P, p.x, p.base + 0.12, 0, a), 0, 0, 0, 0, k), h = p.h;
        for (const e of plate(h, PLATE[p.i])) d.add(Q, e, 1, null, on);
      }
    },
  };
}
const plate = (h, c) => [[0.42, 0.13, c, 0], [0.27, 0.12, shade(c, 1.22), -0.045]].flatMap(([w, deep, col, d]) => { const k = w / 0.42, m = h * 0.36; return [ball(0, -m, d, [h * w, h * 0.34 * k, deep], col, G), { m: 'cone', p: [0, d, m + h * 0.38 * k], s: [h * w * 0.94, deep * 0.94, h * 0.34 * k], c: col, mat: G }]; });
const STEGO = [
  ...flesh(spine(BACK, 2), BLUE, BLUE2), ...leg(4.9, 0.6, 6.4, 0.44, shade(BLUE, 0.84)), ...leg(9.2, 0.6, 6.4, 0.5, shade(BLUE, 0.84)), ...leg(4.4, -0.55, 6.3, 0.48, BLUE), ...leg(8.5, -0.6, 6.2, 0.56, BLUE),
  ...both((s) => [spike(13.1, 7.0, s * 0.2, 0.12, 0.4, CREAM, G, 0.5), spike(13.55, 7.05, s * 0.2, 0.11, 0.36, CREAM, G, 0.9)]),
  ...[[5.0, 5.4, 0.2], [6.3, 5.1, 0.26], [7.6, 5.0, 0.22], [8.7, 5.4, 0.2], [6.9, 5.55, 0.16], [4.1, 6.1, 0.14], [10.2, 6.3, 0.13]].map(([x, y, r]) => { const c = BACK.reduce((a, b) => ((b[0] - x) ** 2 + (b[1] - y) ** 2 < (a[0] - x) ** 2 + (a[1] - y) ** 2 ? b : a)), h = Math.sqrt(Math.max(0.01, c[2] ** 2 - (c[0] - x) ** 2 - (c[1] - y) ** 2)); return orb(x, y, -h * 0.93, [r, r, 0.07], '#3a86d0'); }),
];
const STEGOHEAD = [ball(1.75, 7.0, 0, [0.72, 0.5, 0.5], BLUE, S), orb(1.25, 7.12, -0.04, [0.42, 0.32, 0.4], '#8fc8ff'), ...both((s) => [orb(0.92, 7.02, s * 0.14 - 0.1, 0.05, '#2f6fb0')]), orb(1.85, 7.18, -0.44, [0.14, 0.1, 0.07], '#ff9ab0')];

/* ---------- the volcano ---------- */
const HILL = [[6.25, 2.55], [5.75, 3.45], [5.0, 4.75], [4.0, 6.2], [2.8, 7.5], [1.7, 8.25]], HOT = 6;
function volcano(q) {
  let n = 0, rumble = 0, boom = -9, glow = 0;
  const kids = [['trex', 1.0, -0.9, 0.95, -0.4], ['threehorn', 3.0, -1.7, 0.85, -0.2], ['longneck', 12.3, -1.7, 0.95, 0.2], ['plateback', 14.1, -0.9, 0.9, 0.4]].map(([who, x, d, k, a]) => ({ who, x, d, k, a, up: -9 }));
  return {
    id: 'volcano', name: 'Volcano', em: '🌋', say: 'The volcano! Fill it up!',
    items: () => [track(HILL, 6, [-2.6, -3.2]), track(HILL.map(([x, y]) => [W - x, y]), 6, [2.6, -3.2])],
    body: (x, y) => y > 3 && Math.abs(x - X0) < ((y - 1.4) / 7.6) * 5.6,
    /** A tap on the mountain: one shoots out at the top. */
    poke() { q.G.play('plop'); q.st.puff(X0, 2.3, 8, 1.6); q.drop(X0 + any(-0.3, 0.3), 2.2, { vx: any(-3.4, 3.4), vy: any(-9, -7) }); },
    on(name, p, m) { if (name === 'floor') for (const k of kids) if (Math.abs(k.x - m.x) < 1.4) k.up = q.t; return false; },
    tick(dt) {
      if (!rumble) for (const m of q.m.marbles) if (m.state === 'air' && m.vy > 0 && m.y > 2.45 && m.y < 3.2 && Math.abs(m.x - X0) < 1.32) { m.state = 'out'; m.end = -99; n++; q.G.play('gulp'); q.st.splash(m.x, 2.3, '#ff8a2a', 6); if (n >= HOT) { rumble = q.t + 1.6; q.G.play('rumble'); q.G.say(pick(['Rumble, rumble!', 'Here it comes!'])); } break; }
      glow += ((n / HOT) - glow) * Math.min(1, dt * 3);
      if (rumble) { q.st.shake = 0.5; if (q.t > rumble) { rumble = 0; n = 0; boom = q.t; q.G.play('boom'); q.G.play('rumble'); q.G.shout('<b>BOOOM!</b>', 'gold', 1500); q.st.shake = 1.3; for (let i = 0; i < 22; i++) q.st.after(i * 0.07, () => { q.throwUp(X0 + any(-0.7, 0.7), 2.3, any(-5.5, 5.5), any(-12, -8), pick(COLOURS)); if (i % 3 === 0) { q.st.puff(X0, 2, 6, 2.4); q.st.splash(X0, 2.2, '#ff8a2a', 8); } }); for (const k of kids) k.up = q.t; } }
    },
    draw(d, t) {
      const shake = rumble ? Math.sin(t * 44) * 0.05 : 0, P = d.at(shake, 0, 0), hot = t - boom < 5 ? 1 - Math.max(0, (t - boom - 3) / 2) : 0;
      if (!d.hill) { const [B, I] = mountain(); d.hill = [d.mesh(B, I), 0, I.length]; }
      q.st.solid = [d.hill];
      d.model(P, MOUNTAIN);
      CRACKS.forEach((l, i) => { const on = clamp(glow * HOT - i, 0, 1), k = Math.max(on, hot); if (k > 0.02) d.model(P, l.map((e) => ({ ...e, c: i % 2 ? '#ff9a2a' : '#ffb93f' })), 1, k * (0.6 + 0.3 * Math.sin(t * 6 + i))); else d.model(P, l); });
      // the crater fills up, and runs over
      const y = lerp(2.75, 2.42, Math.max(glow, hot));
      d.model(P, [orb(X0, y, 0, [1.18, 0.1 + 0.12 * Math.max(glow, hot), 0.6], '#ff7a1f', GL), ...many(4, (i) => { const u = (t * 0.7 + i * 0.25) % 1; return [orb(X0 + Math.sin(i * 2.3) * 0.7, y - 0.05, -0.2 + 0.1 * i, 0.22 * Math.sin(u * Math.PI) * (0.4 + glow), '#ffd23f', GL)]; })], 1, 0.5);
      if (hot > 0) for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const u = i / 12, far = clamp((t - boom) * 0.5 - u, 0, 1); if (far <= 0) continue; const a = (s * (0.32 + 0.12 * Math.sin(i * 0.9)) * (i + 2)) / 4; const y = 2.75 + i * 0.42; d.model(P, [orb(X0 + a, y, onHill(a, y), [0.24 + 0.05 * Math.sin(t * 5 + i), 0.34, 0.16], i % 2 ? '#ff8a2a' : '#ffb43f', GL)], 1, 0.6 * hot); }
      if (q.t - (q.smoke || 0) > (rumble ? 0.08 : 0.5)) { q.smoke = q.t; q.st.puff(X0 + any(-0.4, 0.4), 2.2, 2, 1.7); }
      for (const k of kids) { const v = t - k.up, on = v < 0.9; baby(d, k.who, k.x, H - 0.05, k.d, k.k, k.a, { t, wave: on || hot ? 1 : 0, dance: hot ? 1 : 0, jump: hot ? Math.abs(Math.sin(t * 7 + k.x)) * 0.5 : on ? Math.sin((v / 0.9) * Math.PI) * 0.6 : 0, look: q.look(k.x, 7)[0] * 0.5 }); }
    },
  };
}
const MOUNTAIN = [
  ...many(13, (i) => { const x = X0 + (i - 6) * 1.02, q = Math.abs(i - 6) / 6; return [orb(x, H - 0.04, -2.35 + q * q * 1.6 - (i % 2) * 0.2, [0.62, 0.3, 0.4], i % 2 ? '#7cc850' : '#6ab844')]; }),
];
/** Something that lies on the front of it, that far to the side and that far down. */
const onHill = (a, y) => { const r = wide(y); return -(0.62 + r * 0.27) * Math.sqrt(Math.max(0, 1 - (a / r) ** 2)); };
/** Cracks in it, from the top down. */
const CRACKS_AT = [[-0.35, 1], [0.5, -1], [-0.95, 1], [1.0, 1], [0.1, -1], [-0.6, -1]];
/** The mountain is a mesh: rings round the middle, with bumps and gullies, but smooth where the marbles roll. */
const HOW = spine([[1.22, 2.5, 0], ...HILL.map(([x, y]) => [X0 - x, y, 0]), [7.1, 9.2, 0]], 5).filter(([, y], i, l) => !i || y > l[i - 1][1] + 0.02);
const wide = (y) => { for (let i = 0; i + 1 < HOW.length; i++) if (HOW[i + 1][1] >= y) return lerp(HOW[i][0], HOW[i + 1][0], clamp((y - HOW[i][1]) / (HOW[i + 1][1] - HOW[i][1]), 0, 1)); return 7; };
const CRACKS = CRACKS_AT.map(([a, s], i) => many(5, (j) => { const y = 3.0 + i * 0.16 + j * 0.42, x = a * (1 + (y - 2.6) * 0.42) + (j % 2 ? 0.13 : -0.13) * s; return [box(X0 + x, y, onHill(x, y) * 1.0 + 0.02, 0.055, 0.25, 0.07, '#5c3424', S, (j % 2 ? -0.55 : 0.55) * s)]; }));
function mountain() {
  const B = new Big(), I = [], N = 54, rows = [[0.7, 3.1], [1.0, 2.62], ...HOW], V = [], tone = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), cols = ['#6b3f2c', '#a4633f', '#c07f52', '#7fbf4f'].map(tone);
  const bump = (a, y) => Math.sin(a * 5 + y * 0.5) * 0.09 + Math.sin(a * 11 - y * 1.3) * 0.055 + Math.sin(a * 23 + y * 2.9) * 0.025;
  for (const [r, y] of rows) for (let i = 0; i < N; i++) { const a = (i / N) * TAU, s = Math.sin(a), c = Math.cos(a), k = 1 + bump(a, y) * c * c * Math.min(1, r / 2.4); V.push([X0 - W / 2 + s * r * k, -c * (0.62 + r * 0.27) * k, H + GROUND - y]); }
  const M = rows.length, at = (j, i) => V[clamp(j, 0, M - 1) * N + ((i + N) % N)];
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const p = at(j, i), u = [0, 1, 2].map((e) => at(j, i + 1)[e] - at(j, i - 1)[e]), v = [0, 1, 2].map((e) => at(j + 1, i)[e] - at(j - 1, i)[e]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n) || 1, y = rows[j][1], a = (i / N) * TAU;
    const t = clamp(0.55 + bump(a, y) * 3.4 + Math.sin(y * 3.1 + a * 2) * 0.1, 0, 1), up = smooth((3.7 - y) / 1.4), low = smooth((y - 8.05 + Math.sin(a * 9) * 0.25) / 0.7), c = [0, 1, 2].map((e) => lerp(lerp(lerp(cols[1][e] * 0.8, cols[2][e], t), cols[0][e], up * 0.8), cols[3][e], low));
    const f = Math.sign(n[0] * (p[0]) + n[1] * p[1]) || 1; B.v(p, n.map((e) => (e / L) * f), j < 2 ? cols[0].map((e) => e * 0.6) : c, 1, 0, 0, MAT.soft);
  }
  for (let j = 0; j + 1 < M; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + ((i + 1) % N), c = a + N, d = b + N; I.push(a, c, b, b, c, d, a, b, c, b, d, c); }
  return [B, I];
}

/* ---------- flowers grow where a marble falls down ---------- */
const PETALS = ['#ff6f9c', '#ffb43f', '#b58aff', '#5ac8ff', '#ff7a5a', '#ffffff'];
function flower(d, f, t) {
  const u = t - f.t, k = f.k * (u < 0.5 ? smooth(u / 0.5) * (1 + Math.sin(clamp(u * 2, 0, 1) * Math.PI) * 0.25) : 1), b = t - f.hit, P = d.sub(d.sub(d.at(f.x, H, f.d), 0, 0, 0, Math.sin(t * 1.4 + f.x * 3) * 0.05 + (b < 0.6 ? Math.sin(b * 26) * 0.3 * (1 - b / 0.6) : 0)), 0, 0, 0, 0, Math.max(0.01, k));
  if (f.what === 0) return d.model(P, [rodY(0, -0.32, 0, 0.045, 0.32, '#4aa84e', S), orb(0.15, -0.22, 0, [0.17, 0.06, 0.08], '#5cc060'), ...many(6, (i) => { const a = (i / 6) * TAU; return [orb(Math.sin(a) * 0.17, -0.74 + Math.cos(a) * 0.17, -0.03, [0.13, 0.13, 0.07], f.c)]; }), orb(0, -0.74, -0.09, [0.12, 0.12, 0.08], '#ffd23f', G)]);
  if (f.what === 1) return d.model(P, [rodY(0, -0.2, 0, 0.12, 0.22, CREAM, S), ball(0, -0.44, 0, [0.38, 0.24, 0.36], f.c === '#ffffff' ? '#ff5b5b' : f.c), ...[[-0.15, -0.52], [0.14, -0.47], [0.0, -0.62]].map(([x, y]) => orb(x, y, -0.27, [0.07, 0.06, 0.05], '#ffffff', G))]);
  return d.model(P, many(5, (i) => { const a = (i - 2) * 0.42; return [orb(Math.sin(a) * 0.3, -0.1 - Math.cos(a) * 0.32, 0, [0.09, 0.4, 0.06], i % 2 ? '#57bf5a' : '#44a84c')].map((o) => ({ ...o, turn: [1, a] })); }));
}

/* ---------- the game ---------- */
export function dinoMode(G) {
  const { $, saved } = G, SCENES = [brachio, rex, stego, volcano];
  let st = null, b = null, q = null, C = null, off = [], held = new Map(), lazy = 0;
  /** What a scene may use. */
  function world() {
    const w = {
      G, st, t: 0, m: null, happy: -9, tick: -9, thrown: [], flowers: [], near: null, blinks: any(1, 4),
      giggle: () => { const u = w.t - w.tick; return u < 0.8 ? Math.sin(u * 34) * (1 - u / 0.8) : 0; },
      blink: () => { if (w.t > w.blinks + 0.14) w.blinks = w.t + any(1.4, 5); return w.t > w.blinks; },
      /** Which way to look to see the last marble. */
      look: (x, y) => { const m = w.near; if (!m) return [Math.sin(w.t * 0.6) * 0.5, 0.1]; const a = m.x - x, c = m.y - y, l = Math.hypot(a, c) || 1; return [a / l, c / l]; },
      drop(x, y, { vx = 0, vy = 0.5, c } = {}) { const M = w.m, m = M.marble(c || (Math.random() < 0.2 ? 'p' : pick(COLOURS)), clamp(x, R, W - R), clamp(y, R, H - 0.6), M.t, 0); Object.assign(m, { state: 'air', i: M.marbles.length, vx, vy, st: M.t, free: vy < -1 ? M.t + (-vy * 1.7) / FALL : 0 }); M.marbles.push(m); w.near = m; return m; },
      /** Marbles that fly out: they only fall, in front of everything. */
      throwUp(x, y, vx, vy, c) { if (w.thrown.length < 60) w.thrown.push({ x, y, vx, vy, c, d: any(-2, -1.3), turn: 0, n: 0 }); },
    };
    return w;
  }
  function start(i = saved.dino || 0) {
    st = G.stage(); b = G.bench(); b.open = false; saved.dino = i % SCENES.length; G.book.keep();
    q = world(); C = SCENES[saved.dino](q);
    st.marble(G.marbleOf(G.kid));
    st.arrange = () => { st.view.ez += GROUND; }; // (the dinosaurs stand on the ground, not on a board)
    st.scene({ place: 'dino', w: W, h: H, board: null, items: [], friend: null, room: innerWidth < innerHeight * 1.08 ? { head: innerHeight * 0.38, foot: innerHeight * 0.05 } : { head: 2, foot: innerHeight * 0.045 }, seed: 11 });
    q.m = new Machine({ w: W, h: H, items: C.items(), tired: 40 }); C.ready?.(q.m);
    st.m = q.m; st.parts = []; st.heard = new Set(); st.hear = null; st.more = draw; st.busy = true;
    lazy = 0; held.clear();
    G.hud({ go: false, help: false, undo: false, quick: false, plate: false, side: false });
    const n = SCENES[(saved.dino + 1) % SCENES.length](world());
    $('over').innerHTML = `<button class="mb3-dn" data-dino="next" aria-label="${n.name}"><span>${n.em}</span><i>▶</i></button>`;
    G.shout(`<b>${C.name}</b>`, 'place dino', 2200); G.say(C.say);
    listen();
  }
  /* fingers: as many as they like */
  function listen() {
    off.forEach((f) => f()); off = [];
    const pad = $('pad'), at = (e) => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, on = (n, f) => { pad.addEventListener(n, f); off.push(() => pad.removeEventListener(n, f)); };
    on('pointermove', (e) => { const h = held.get(e.pointerId); if (h) [h.x, h.y] = at(e); });
    for (const n of ['pointerup', 'pointercancel']) on(n, (e) => held.delete(e.pointerId));
  }
  function tapAt(sx, sy, e) { held.set(e.pointerId, { x: sx, y: sy, wait: 0.34 }); tap(sx, sy, true); }
  function tap(sx, sy, first) {
    const [x, y] = st.board(sx, sy); lazy = 0;
    if (q.m.marbles.length > 44) return;
    if (C.body(x, y)) {
      if (first) { q.tick = q.t; if (C.id !== 'volcano') G.play(pick(['pick', 'boing', 'toot'])); if (C.id === 'rex' && Math.random() < 0.3) G.play('roar'); }
      if (C.poke) return C.poke();
      const up = Math.min(y, H - 1); q.drop(clamp(x, 0.5, W - 0.5), up, { vy: -Math.sqrt(2 * FALL * Math.max(1.2, up - 1.1)) * 0.97, vx: any(-0.4, 0.4) }).d0 = -1.7; // (it hops up from the finger)
    } else q.drop(x, Math.min(y, H - 0.7));
    st.puff(x, y, 5); if (first) G.play('drop');
  }
  const hear = (name, p, m, v) => {
    if (C.on?.(name, p, m, v)) return;
    if (name === 'floor') { grow(m.x); G.play('snap'); return; }
    if (name === 'land') { if (Math.random() < 0.7) st.snd.next(0.5); return; }
    if (name === 'off' || name === 'hop' || name === 'over' || name === 'won') return;
    st.on(name, p, m, v);
  };
  function grow(x) {
    const F = q.flowers, near = F.find((f) => Math.abs(f.x - x) < 0.5);
    if (near) { near.hit = q.t; near.k = Math.min(1.5, near.k + 0.12); st.twinkle(near.x, H - 0.8, 6, near.c, 0.16); return; }
    F.push({ x: clamp(x, 0.4, W - 0.4), d: any(-2.6, -1.5), t: q.t, hit: -9, what: Math.random() < 0.6 ? 0 : Math.random() < 0.6 ? 1 : 2, c: pick(PETALS), k: any(0.9, 1.2) });
    if (F.length > 20) F.shift();
  }
  function draw(d) {
    st.mid = [0, 0.3, H / 2 - 0.5 + GROUND];
    C.draw(d, q.t);
    for (const f of q.flowers) flower(d, f, q.t);
    for (const m of q.thrown) { const [X, Y, Z] = d.world(m.x, m.y, m.d); d.put('orb', X, Y, Z, R, 0, 0, 0, R, 0, 0, 0, R, HUE[m.c] || '#ffffff', MAT.gloss, 0); d.put('blob', X - 0.1, Y - 0.22, Z + 0.11, 0.05, 0, 0, 0, 0.03, 0, 0, 0, 0.04, '#ffffff', GL, 0.9); }
  }
  return {
    start, tapAt, get scene() { return C; }, get q() { return q; }, live: true, title: () => 'Dino drop', open: null,
    stop() { off.forEach((f) => f()); off = []; held.clear(); if (st) { st.more = null; st.arrange = () => b.arrange(); } $('over').innerHTML = ''; },
    frame(dt) {
      q.t += dt; q.acc = Math.min(0.1, (q.acc || 0) + dt);
      const M = q.m;
      while (q.acc >= DT) { q.acc -= DT; M.over = false; M.quiet = 0; M.step(hear); }
      // a finger that stays: one marble after the other
      for (const h of held.values()) if ((h.wait -= dt) <= 0) { h.wait = 0.2; tap(h.x, h.y, false); }
      // nobody there? then one comes by itself
      if ((lazy += dt) > 7) { lazy = 3.5; q.drop(any(2, W - 2), 0.4); }
      for (let i = q.thrown.length - 1; i >= 0; i--) { const m = q.thrown[i]; m.vy += FALL * dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.y > H - R && m.vy > 0) { if (m.n++ < 1 && m.vy > 5) { m.y = H - R; m.vy *= -0.42; m.vx *= 0.7; } else { q.thrown.splice(i, 1); if (Math.random() < 0.35 && m.x > 0 && m.x < W) grow(m.x); } } else if (m.x < -3 || m.x > W + 3) q.thrown.splice(i, 1); }
      for (const m of M.marbles) if (m.d0) m.d0 = m.vy < 0 && m.state === 'air' ? m.d0 : m.d0 * Math.exp(-dt * 14);
      M.marbles = M.marbles.filter((m) => !(m.state === 'out' && M.t - m.end > 0.7)); M.marbles.forEach((m, i) => { m.i = i; });
      if (q.near && !M.marbles.includes(q.near)) q.near = M.marbles[M.marbles.length - 1] || null;
      C.tick(dt);
      st.marbles = M.marbles; st.clock = M.t; st.d.oz = H + GROUND; st.busy = true;
    },
    click(el, d) { if (d.dino === 'next') { start(saved.dino + 1); return true; } return false; },
    away() { held.clear(); },
  };
}
export { BABIES, W as DINO_W, H as DINO_H };
