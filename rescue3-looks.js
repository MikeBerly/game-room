/*
 * rescue3-looks.js — how the machines of Rescue Team look: bridges, ferries, gates, fires, the fire engine, the digger...
 * (what they do is in rescue3-machines.js). All of it is made of parts, as in roll3-things.js.
 *
 * Each look has make({...}) and gives { bodies, deco, fx }: bodies move (or hold a picture), deco never moves, and
 * fx(stage, run, dt) makes sparks, smoke and splashes. u(run) is how far the machine is: 0 to 1, or 0 to n when it goes in
 * n steps. Places are seen from where the road ends: x to the right, y forward, z up, and the road's top is z = 0.
 */
import { MAT, box, cyl, ball, cone, ring, pic, setPose, fixed, lean, nod, spinUp, shade } from './roll3-things.js';
import { clamp, lerp, smooth, seeded } from './roll3-road.js';

const { gloss: G, soft: S, wood: W, swirl: SW, metal: MT, glow: GL } = MAT, TAU = Math.PI * 2;
const AX = [1, Math.PI / 2], AY = [0, Math.PI / 2]; // a cylinder that lies along x, along y
export const GREEN = '#37e06a', RED = '#ff4338';
const INK = '#1d2142';
const orb = (x, y, z, r, c, mat = S, more) => ({ m: 'orb', p: [x, y, z], s: Array.isArray(r) ? r : [r, r, r], c, mat, ...more });
const rod = (x, y, z, r, l, c, mat = G, turn) => ({ m: 'rod', p: [x, y, z], s: [r, r, l], c, mat, turn });
/** A pole from a to b. */
const pole = (a, b, r, c, mat = G) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, n = d.map((v) => v / L), k = Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  let e = [k[1] * n[2] - k[2] * n[1], k[2] * n[0] - k[0] * n[2], k[0] * n[1] - k[1] * n[0]]; const m = Math.hypot(...e); e = e.map((v) => v / m);
  return { m: 'rod', p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [r, r, L / 2], c, mat, dir: [...e, n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0], ...n] };
};
/** The same for one that moves: puts a pose on a pole (made of STICK) between two places. */
const STICK = (c, mat = G) => [{ m: 'rod', p: [0, 0, 0], s: [1, 1, 1], c, mat }];
const w3 = (f, [x, y, z]) => [f.x + f.rx * x + f.tx * y + f.nx * z, f.y + f.ry * x + f.ty * y + f.ny * z, f.z + f.rz * x + f.tz * y + f.nz * z];
function between(q, f, a, b, r) {
  const A = w3(f, a), B = w3(f, b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d) || 1, n = d.map((v) => v / L), k = Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  let e = [k[1] * n[2] - k[2] * n[1], k[2] * n[0] - k[0] * n[2], k[0] * n[1] - k[1] * n[0]]; const m = Math.hypot(...e); e = e.map((v) => v / m);
  const h = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
  for (let i = 0; i < 3; i++) { q[i] = (A[i] + B[i]) / 2; q[3 + i] = e[i] * r; q[6 + i] = h[i] * r; q[9 + i] = (n[i] * L) / 2; }
  return q;
}
const show = (look, pose, more) => ({ pose, shapes: [], look, ...more });
const still = (f, look, more) => ({ pose: fixed(f), still: true, shapes: [], look, ...more });
const grow = (q, k) => { for (let i = 3; i < 12; i++) q[i] *= k; return q; };
const both = (fn) => [-1, 1].flatMap(fn);
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flat();
/** The same directions, somewhere else (turn: a half turn, for what is seen from the other side). */
export function moved(f, x, y, z = 0, turn = 0) {
  const c = Math.cos(turn), s = Math.sin(turn);
  return { ...f, x: f.x + f.rx * x + f.tx * y + f.nx * z, y: f.y + f.ry * x + f.ty * y + f.ny * z, z: f.z + f.rz * x + f.tz * y + f.nz * z,
    rx: f.rx * c - f.tx * s, ry: f.ry * c - f.ty * s, rz: f.rz * c - f.tz * s, tx: f.tx * c + f.rx * s, ty: f.ty * c + f.ry * s, tz: f.tz * c + f.rz * s };
}
/** Falls, and bounces a little: 0 to 1. */
const drop = (v) => { if (v >= 1) return 1; const a = v * 1.4; return a < 1 ? a * a : 1 - Math.sin(((a - 1) / 0.4) * Math.PI) * 0.09; };
/** A place beside the road as a point for sparks. */
const at3 = (f, x, y, z) => { const [a, b, c] = w3(f, [x, y, z]); return { x: a, y: b, z: c }; };
const rnd = (a = 1, b = -a) => b + Math.random() * (a - b);
const puff = (st, p, c = '#ffffff', k = 1) => st.bit(p, { vx: rnd(0.5), vy: rnd(0.5), vz: rnd(1.6, 0.8), drag: 0.6, s: 0.2 * k, s1: rnd(0.8, 0.5) * k, a: 0.7, c, k: 11, life: rnd(1.3, 0.8) });
const splash = (st, p, n = 3, k = 1) => { for (let i = 0; i < n; i++) st.bit({ x: p.x + rnd(0.5), y: p.y + rnd(0.5), z: p.z }, { vx: rnd(1.6 * k), vy: rnd(1.6 * k), vz: rnd(4 * k, 1.4), g: 11, s: rnd(0.17, 0.08), s1: 0.05, c: i % 2 ? '#ffffff' : '#bfe8ff', k: 0, life: rnd(0.8, 0.5) }); };

/* ---------- signs, lights and barriers ---------- */
/** A round sign with the machine's picture, in the colour of the helper's button. */
const sign = (x, y, z, color, em, r = 0.62) => [cyl(x, y + 0.03, z, r + 0.09, 0.05, '#ffffff', { mat: G, turn: AY }), cyl(x, y, z, r, 0.07, color, { mat: G, turn: AY }), pic(x, y - 0.085, z, r * 0.68, r * 0.68, em)];
/** A barrier: its arm is down and the light is red, or up and green. up(run): 0 to 1. There's a sign in front of it. */
export function barrier(f, { w, up, side = 1, color, em, light, sign: told = true }) {
  const X = side * (w + 0.66), len = w * 2 + 0.3;
  return [
    show([cyl((-side * len) / 2 - side * 0.14, 0, 0, 0.11, len / 2, RED, { mat: SW, turn: AX }), ball(-side * (len + 0.16), 0, 0, 0.17, '#ffffff', { mat: G }), box(side * 0.28, 0, 0, 0.22, 0.16, 0.22, RED, { mat: G })], (t, run, q) => lean(setPose(q, f, X, 0, 0.8), -side * smooth(up(run)) * 1.3)),
    still(f, [cyl(X, 0, 1.05, 0.15, 1.2, '#f4f6fb', { mat: G }), cyl(X, 0, 0, 0.32, 0.16, '#59627d'), box(X, -0.02, 1.62, 0.26, 0.2, 0.26, '#2b3050', { mat: G })]),
    still(f, [ball(X, -0.2, 1.62, [0.19, 0.12, 0.19], '#ffffff', { mat: G, glow: true })], { lit: light }),
    ...(told ? [still(f, [cyl(X + side * 0.75, -1.5, 1, 0.09, 1.3, '#f4f6fb', { mat: G }), ...sign(X + side * 0.75, -1.62, 2.55, color, em, 0.72)])] : []),
  ];
}
/** The start: a little wall behind you, with flags. */
export const signpost = (f, C) => [box(0, 0, 0.12, f.hw, 0.14, 0.24, C.post, { mat: G }), ...both((s) => [cyl(s * f.hw, 0, 0.9, 0.12, 1, '#ffffff', { mat: G }), ball(s * f.hw, 0, 2, 0.24, C.hot, { mat: G })])];
/** One piece of the fence round an island: a is where on the circle, clockwise from ahead. */
export const sideRails = ({ a, r, l, C, look }) => {
  const x = Math.sin(a) * r, y = Math.cos(a) * r, turn = [2, -a], c = look === 'rope' ? '#fff3dc' : C.rail;
  return look === 'stone' ? [{ ...orb(x, y, 0.1, [l * 1.1, 0.3, 0.42], C.rock), turn }] : [{ ...box(x, y, 0.42, l, 0.07, 0.09, c, { mat: G }), turn }, rod(Math.sin(a + l / r) * r, Math.cos(a + l / r) * r, 0.2, 0.1, 0.38, C.post)];
};

/* ---------- little animals and vehicles ---------- */
const eyes = (x, y, z, r, gap, more = 1) => both((s) => [orb(x + s * gap, y, z, [r, r * 0.6, r * 1.15], '#ffffff', G), orb(x + s * gap, y - r * 0.45, z, [r * 0.55, r * 0.4, r * 0.7], INK, G)].slice(0, more ? 2 : 1));
const duck = (c = '#ffd23f') => [orb(0, 0.05, 0.4, [0.42, 0.52, 0.36], c), orb(0, 0.5, 0.56, [0.16, 0.22, 0.12], c), orb(0, -0.28, 0.88, 0.3, c), cone(0, -0.6, 0.84, 0.13, 0.16, '#ff8a2a', { mat: G, turn: AY }), ...both((s) => [orb(s * 0.13, -0.52, 0.97, [0.06, 0.05, 0.08], INK, G), orb(s * 0.4, 0.05, 0.45, [0.1, 0.32, 0.2], shade(c, 0.92)), orb(s * 0.16, -0.05, 0.05, [0.12, 0.2, 0.05], '#ff8a2a', G)])];
const crab = (c = '#ff5f4a') => [orb(0, 0, 0.42, [0.56, 0.4, 0.3], c), ...eyes(0, -0.26, 0.86, 0.13, 0.2), ...both((s) => [rod(s * 0.2, -0.18, 0.68, 0.05, 0.16, c), orb(s * 0.74, -0.34, 0.62, [0.24, 0.16, 0.2], c), orb(s * 0.86, -0.42, 0.8, [0.1, 0.1, 0.16], c), ...[-0.22, 0.02, 0.26].map((y) => rod(s * 0.6, y, 0.2, 0.05, 0.26, shade(c, 0.85), S, [1, s * 0.7]))])];
const penguin = () => [orb(0, 0, 0.55, [0.42, 0.38, 0.56], '#33406b'), orb(0, -0.14, 0.5, [0.32, 0.28, 0.46], '#ffffff'), orb(0, -0.02, 1.16, 0.32, '#33406b'), orb(0, -0.16, 1.1, [0.24, 0.2, 0.2], '#ffffff'), ...eyes(0, -0.32, 1.22, 0.08, 0.12), cone(0, -0.42, 1.1, 0.08, 0.12, '#ff9a2a', { mat: G, turn: AY }), ...both((s) => [orb(s * 0.42, 0, 0.6, [0.09, 0.18, 0.34], '#33406b'), orb(s * 0.16, -0.24, 0.04, [0.14, 0.22, 0.06], '#ff9a2a', G)])];
const slime = (c = '#7be05a') => [orb(0, 0, 0.36, [0.6, 0.55, 0.44], c, G), ...eyes(0, -0.44, 0.52, 0.13, 0.18), orb(0, -0.5, 0.26, [0.13, 0.05, 0.07], '#2f6b2a', G), orb(-0.24, -0.3, 0.72, [0.1, 0.05, 0.07], '#ffffff', G)];
const wheel = (x, y, r = 0.42, w = 0.17) => [cyl(x, y, r, r, w, '#2f3548', { mat: S, turn: AX }), cyl(x, y, r, r * 0.52, w + 0.03, '#e9edf6', { mat: G, turn: AX })];
/** A truck beside the road, seen from behind it: `add` stands on its back. Along y, its front is ahead. */
const truck = (c, more = [], cab = c) => [box(0, -0.35, 0.95, 0.82, 1.35, 0.42, c, { mat: G }), box(0, 1.32, 1.18, 0.82, 0.55, 0.68, cab, { mat: G }), box(0, 1.62, 1.42, 0.7, 0.3, 0.3, '#bfe8ff', { mat: G }), box(0, 1.9, 0.72, 0.86, 0.08, 0.14, '#e9edf6', { mat: MT }), box(0, -0.35, 0.62, 0.86, 1.4, 0.1, '#e9edf6', { mat: G }), ...both((s) => [...wheel(s * 0.78, 1.2), ...wheel(s * 0.78, -1), orb(s * 0.56, 1.95, 0.98, [0.13, 0.06, 0.13], '#fff6c8', GL)]), ...more];
const beacon = (f, x, y, z, a = '#ff4338', b = '#4f8fff') => both((s) => [still(f, [orb(x + s * 0.32, y, z, [0.17, 0.17, 0.15], s < 0 ? a : b, G, { glow: true })], { lit: (run) => ((Math.floor(run.clock * 4) & 1) === (s < 0 ? 0 : 1) ? (s < 0 ? a : b) : 0) })]);

/* ---------- bridges ---------- */
/** A deck from y0 to y1, its top level with the road, with low edges. */
const deck = (w, y0, y1, c, edge, mat = W) => [box(0, (y0 + y1) / 2, -0.13, w, (y1 - y0) / 2, 0.12, c, { mat }), ...both((s) => [box(s * (w + 0.08), (y0 + y1) / 2, 0.05, 0.11, (y1 - y0) / 2, 0.24, edge, { mat: G })])];
const slats = (w, y0, y1, c, gap = 0.72) => many(Math.max(0, Math.round((y1 - y0) / gap) - 1), (i) => [box(0, lerp(y0, y1, (i + 1) / Math.round((y1 - y0) / gap)), -0.004, w, 0.022, 0.006, c)]);
const abutment = (w, L, down, c) => [0, L].flatMap((y) => [box(0, y + (y ? 0.55 : -0.55), -0.55 - down / 2, w + 0.45, 0.5, down / 2 + 0.3, c, { mat: S })]);
/** Pieces of a bridge that come one at a time. piece(i, l): its parts, l long, round its own middle. */
const steps = (piece, come, frame) => ({ f, L, w, n, u, color, C, down }) => {
  const l = L / n;
  return { bodies: many(n, (i) => [show(piece(i, l, w, color, C), (t, run, q) => come(setPose(q, f, 0, (i + 0.5) * l, 0), clamp(u(run) - i, 0, 1), f, i, down, t), { off: (run) => u(run) <= i })]), deco: [...abutment(w, L, down, C.rock), ...(frame ? frame(w, L, C, down) : [])] };
};
const shift = (q, f, x, y, z) => { q[0] += f.rx * x + f.tx * y + f.nx * z; q[1] += f.ry * x + f.ty * y + f.ny * z; q[2] += f.rz * x + f.tz * y + f.nz * z; return q; };
const digit = (i, k = 0.46, z = 0.012) => pic(0, 0, z, k, k, `n${i + 1}`, { flat: true });
const RAINBOW = ['#ff5f5f', '#ff9a3c', '#ffd23f', '#4fd46a', '#3fb8ff', '#8a7bff', '#ff7ac0', '#5fe0d0'];
/** An animal that comes up with the bridge on its back. art(w, L, color): its parts, round the middle of the gap. */
const beast = (em, say, art, spray) => ({
  em, say, T: 1.7,
  make({ f, L, w, u, color, C, down }) {
    const z = (run) => -(1 - smooth(u(run))) * (down + 3.2), parts = art(w, L, color, C, down);
    let wet = 0;
    return {
      bodies: [show([...parts, ...both((s) => [box(s * (w + 0.08), 0, 0.06, 0.12, L / 2, 0.22, color, { mat: G })]), box(0, 0, -0.1, w, L / 2, 0.1, '#fff3dc', { mat: W }), ...slats(w, -L / 2, L / 2, '#d9b98a')], (t, run, q) => setPose(q, f, 0, L / 2, z(run)), { off: (run) => u(run) <= 0 })],
      deco: abutment(w, L, down, C.rock),
      fx(st, run, dt) {
        const v = u(run);
        if (v > 0 && v < 1) for (let i = 0; i < 2; i++) splash(st, at3(f, rnd(3.5), L / 2 + rnd(L / 2), -down), 2);
        else if (v === 1 && spray && (wet -= dt) < 0) { wet = 2.6 + Math.random() * 2; const p = at3(f, ...spray(L)); for (let i = 0; i < 26; i++) st.bit(p, { vx: rnd(1.5), vy: rnd(1.5), vz: rnd(7.5, 4.5), g: 9, s: rnd(0.2, 0.09), s1: 0.08, a: 0.85, c: i % 3 ? '#cdeeff' : '#ffffff', k: 0, life: rnd(1.5, 0.9) }); }
      },
    };
  },
});
const smile = (x, y, z, w, c = INK) => many(7, (i) => [orb(x + ((i - 3) / 3) * w, y - 0.02 + ((i - 3) ** 2) * 0.006, z + ((i - 3) ** 2 / 9) * w * 0.42, 0.05, c, G)]);

export const DECKS = {
  draw: { // two halves that fold down
    em: '🌉', say: ['Bridge down!', 'Bridge up!'],
    make({ f, L, w, u, color, C, down }) {
      const h = L / 2, back = moved(f, 0, L, 0, Math.PI), half = [...deck(w, 0.02, h - 0.03, C.wood, color), ...slats(w, 0, h, shade(C.wood, 0.72))], a = (run) => (1 - smooth(u(run))) * 1.24;
      return {
        bodies: [f, back].map((e) => show(half, (t, run, q) => nod(setPose(q, e), a(run)))),
        deco: [...abutment(w, L, down, C.rock), ...[-0.35, L + 0.35].flatMap((y) => both((s) => [box(s * (w + 0.72), y, 0.8, 0.34, 0.4, 1.7, C.wall, { mat: S }), { m: 'roof', p: [s * (w + 0.72), y, 2.78], s: [0.46, 0.52, 0.3], c: color, mat: G }]))],
      };
    },
  },
  rise: { // comes up out of the water
    em: '🌉', say: ['Bridge up!', 'Bridge down.'],
    make({ f, L, w, u, color, C, down }) {
      const rail = both((s) => [box(s * (w + 0.1), L / 2, 0.62, 0.06, L / 2 - 0.1, 0.05, '#ffffff', { mat: G }), ...many(Math.max(2, Math.round(L / 1.4)), (i, n = Math.max(2, Math.round(L / 1.4))) => [rod(s * (w + 0.1), 0.2 + ((L - 0.4) * i) / (n - 1), 0.36, 0.06, 0.3, '#ffffff')])]);
      return {
        bodies: [show([...deck(w, 0.03, L - 0.03, C.wood, color), ...slats(w, 0, L, shade(C.wood, 0.72)), ...rail, ...both((s) => [box(s * (w - 0.4), L / 2, -0.55 - down / 2, 0.2, 0.24, down / 2 + 0.3, shade(C.wood, 0.8), { mat: W })])], (t, run, q) => setPose(q, f, 0, 0, -(1 - smooth(u(run))) * (down + 1.4)))],
        deco: abutment(w, L, down, C.rock),
        fx(st, run) { const v = u(run); if (v > 0.02 && v < 0.98 && Math.random() < 0.7) splash(st, at3(f, rnd(w + 0.4), rnd(L, 0), -down), 2); },
      };
    },
  },
  plank: { // one plank for every tap
    em: '🔨', done: 'The bridge is ready!',
    make: steps((i, l, w, color, C) => [box(0, 0, -0.11, w, l / 2 - 0.04, 0.1, i % 2 ? C.wood : shade(C.wood, 1.12), { mat: W }), ...both((s) => [box(s * (w + 0.04), 0, 0.04, 0.13, l / 2 - 0.04, 0.2, color, { mat: G })]), digit(i, Math.min(0.5, l * 0.36))],
      (q, v, f) => nod(shift(q, f, 0, 0, (1 - drop(v)) * 3.2), (1 - drop(v)) * 0.35), (w, L, C, down) => both((s) => [box(s * (w - 0.3), L / 2, -0.42, 0.16, L / 2 + 0.3, 0.18, C.post, { mat: G }), ...[0.3, 0.7].map((k) => rod(s * (w - 0.3), L * k, -0.5 - down / 2, 0.16, down / 2 + 0.6, C.post))])),
  },
  tile: { // number tiles that turn over
    em: '🔢', done: 'You made a number bridge!',
    make: steps((i, l, w, color, C) => [box(0, 0, -0.13, w + 0.1, l / 2 - 0.05, 0.12, RAINBOW[i % 8], { mat: G }), ...both((s) => [box(s * (w + 0.08), 0, 0.05, 0.1, l / 2 - 0.05, 0.2, '#ffffff', { mat: G })]), cyl(0, 0, 0.001, Math.min(0.72, l * 0.44), 0.012, '#ffffff', { mat: G }), digit(i, Math.min(0.58, l * 0.38), 0.022)],
      (q, v) => nod(q, (1 - drop(v)) * 1.9), (w, L, C, down) => both((s) => [cyl(s * (w - 0.5), L / 2, -0.5, 0.12, L / 2 + 0.3, '#ffffff', { mat: G, turn: AY })])),
  },
  turtle: { // turtles come up, side by side
    em: '🐢', done: 'All the turtles are here!',
    make: steps((i, l, w, color) => [
      box(0, 0, -0.18, w - 0.05, l / 2 - 0.06, 0.17, ['#4fae5a', '#5fbf6a'][i % 2], { mat: S }), ball(0, 0, -0.42, [w + 0.12, l / 2 + 0.05, 0.32], '#e8d48a', { mat: S }), ...both((s) => [box(s * (w + 0.04), 0, 0.03, 0.12, l / 2 - 0.1, 0.16, color, { mat: G }), ...both((e) => [orb(s * (w * 0.8), e * l * 0.44, -0.5, [0.6, 0.3, 0.12], '#8fd46a')])]),
      orb((i % 2 ? 1 : -1) * (w + 0.62), -l * 0.12, -0.12, [0.42, 0.38, 0.36], '#8fd46a'), ...eyes((i % 2 ? 1 : -1) * (w + 0.66), -l * 0.12 - 0.3, 0.02, 0.1, 0.15), cyl(0, 0, 0.0, Math.min(0.66, l * 0.42), 0.012, '#fff3dc'), digit(i, Math.min(0.5, l * 0.34), 0.02)],
    (q, v, f, i, down) => shift(q, f, 0, 0, -(1 - smooth(v)) * (down + 1.1))),
  },
  ice: { // ice floes float in
    em: '🧊', done: 'The ice is ready!',
    make: steps((i, l, w, color) => [box(0, 0, -0.2, w + 0.12, l / 2 - 0.03, 0.19, i % 2 ? '#eefaff' : '#d9f2ff', { mat: G }), { m: 'rock', p: [0, 0, -0.62], s: [w + 0.3, l / 2 + 0.05, 0.42], c: '#a9dcf5', mat: G }, ...both((s) => [box(s * (w + 0.06), 0, 0.06, 0.13, l / 2 - 0.08, 0.2, color, { mat: G })]), digit(i, Math.min(0.5, l * 0.36))],
      (q, v, f, i) => shift(q, f, (i % 2 ? 1 : -1) * (1 - smooth(v)) * 9, 0, 0)),
  },
  light: { // a bridge of light
    em: '✨', say: ['Lights on!', 'Lights off.'], done: 'The light bridge is ready!', T: 1.2,
    make({ f, L, w, n, u, color, C, down }) {
      const N = n > 1 ? n : Math.round(L), l = L / N;
      return {
        bodies: many(N, (i) => [show([box(0, 0, -0.07, w, l / 2 - 0.04, 0.06, RAINBOW[i % 8], { mat: GL }), ...both((s) => [box(s * (w + 0.06), 0, 0.06, 0.08, l / 2 - 0.04, 0.14, '#ffffff', { mat: GL })]), ...(n > 1 ? [digit(i, 0.48)] : [])], (t, run, q) => { const v = clamp((u(run) / n) * N - i, 0, 1); setPose(q, f, 0, (i + 0.5) * l, 0); return grow(q, 0.3 + 0.7 * drop(v)); }, { off: (run) => (u(run) / n) * N <= i })]),
        deco: [-0.3, L + 0.3].flatMap((y) => both((s) => [cyl(s * (w + 0.7), y, 0.7, 0.24, 1.1, C.post, { mat: MT }), ball(s * (w + 0.7), y, 1.95, 0.32, color, { mat: GL })])),
        fx(st, run) { const v = u(run); if (v > 0 && v < n && Math.random() < 0.6) st.bit(at3(f, rnd(w), (v / n) * L, 0.1), { vz: rnd(2.4, 0.8), s: 0.22, s1: 0.03, c: RAINBOW[Math.floor(Math.random() * 8)], k: 3, life: 0.6 }); },
      };
    },
  },
  log: { // a tree that comes down
    em: '🌲', say: ['Timber!', 'Up it goes!'], T: 1.5,
    make({ f, L, w, u, C, color, down }) {
      const back = moved(f, 0, L, 0, Math.PI), r = w / 3, bark = '#a5713f', look = [box(0, L / 2, -0.06, w, L / 2, 0.055, '#c9965a', { mat: W }), ...[-1, 0, 1].flatMap((i) => [cyl(i * r * 2, L / 2, -r - 0.06, r, L / 2 - 0.02, i ? bark : shade(bark, 1.12), { mat: W, turn: AY }), cyl(i * r * 2, L - 0.02, -r - 0.06, r * 0.86, 0.02, '#f0d2a0', { mat: G, turn: AY })]), ...[0.24, 0.76].map((k) => box(0, L * k, 0.0, w + 0.06, 0.1, 0.04, color, { mat: G })), ...both((s) => [box(s * (w + 0.06), L / 2, 0.05, 0.09, L / 2 - 0.1, 0.16, '#7d5230', { mat: W }), orb(s * (w + 0.3), L * 0.55, 0, [0.5, 0.7, 0.3], '#4fae5a'), orb(s * (w + 0.36), L * 0.32, -0.1, [0.4, 0.55, 0.3], '#5fc06a')])];
      return { bodies: [show(look, (t, run, q) => nod(setPose(q, back), (1 - drop(u(run))) * 1.45))], deco: abutment(w, L, down, C.rock) };
    },
  },
  swing: { // turns round on its pillar
    em: '🔄', say: ['Turn it round!', 'And back!'], T: 1.7,
    make: ({ f, L, w, u, color, C, down }) => ({
      bodies: [show([...deck(w, -L / 2 + 0.04, L / 2 - 0.04, C.wood, color), ...slats(w, -L / 2, L / 2, shade(C.wood, 0.72)), cyl(0, 0, -0.36, 1.1, 0.14, color, { mat: G }), ...both((s) => [box(s * (w + 0.08), 0, 0.62, 0.06, L / 2 - 0.1, 0.05, '#ffffff', { mat: G }), ...both((e) => [rod(s * (w + 0.08), e * (L / 2 - 0.2), 0.36, 0.06, 0.3, '#ffffff')])])], (t, run, q) => spinUp(setPose(q, f, 0, L / 2, 0), (1 - smooth(u(run))) * 1.5708))],
      deco: [...abutment(w, L, down, C.rock), cyl(0, L / 2, -0.5 - (down + 1) / 2, 0.8, (down + 1) / 2, C.rock, { mat: S })],
    }),
  },
  whale: beast('🐋', ['Whale up!', 'Bye bye, whale!'], (w, L, color) => {
    const y = L / 2 - 0.3, c = '#4b8fe2';
    return [ball(0, 0, -1.7, [5.4, y, 1.52], c, { mat: S }), ball(-0.6, -0.1, -2.05, [4.6, y + 0.03, 1.2], '#e4f3ff', { mat: S }), ...[5.3, 5.9].map((x, i) => orb(x, 0, -1.2 + i * 0.6, [0.8, 0.6, 0.6], c)), ...both((s) => [{ ...orb(6.5, s * 0.75, -0.2, [0.45, 0.95, 0.16], c), turn: [2, s * 0.5] }]),
      orb(-3.6, -y * 0.72, -1.15, [0.32, 0.2, 0.36], '#ffffff', G), orb(-3.65, -y * 0.72 - 0.16, -1.14, [0.17, 0.1, 0.21], INK, G), orb(-3.6, -y * 0.72 - 0.24, -1.05, 0.05, '#ffffff', GL), orb(-3, -y * 0.86, -1.5, [0.3, 0.08, 0.18], '#ff9ab0'), ...smile(-4.05, -y * 0.62 - 0.1, -1.72, 0.55), { ...orb(-1.6, -y * 0.95, -2.1, [0.9, 0.5, 0.16], shade(c, 0.88)), turn: [1, 0.4] }];
  }, () => [-3.3, 0, 0]),
  longneck: beast('🦕', ['Longneck, up!', 'Bye bye, longneck!'], (w, L, color, C, down) => {
    const y = L / 2 - 0.3, c = '#62c47a', l = '#fff0c4', X = -w - 1.2;
    return [ball(0, 0, -1.6, [w + 1.5, y, 1.45], c, { mat: S }), ball(0, -0.15, -1.95, [w + 1.1, y, 1.15], l, { mat: S }), ...both((s) => both((e) => [rod(s * (w + 0.3), e * y * 0.6, -2.6, 0.5, 1.2, c, S)])), ...many(6, (i) => [orb(X - Math.sin(i * 0.5) * 0.8, -y * 0.3, -0.7 + i * 0.68, [0.62 - i * 0.04, 0.6 - i * 0.04, 0.55], c)]),
      orb(X - 0.6, -y * 0.3 - 0.28, 3.3, [0.62, 0.78, 0.52], c), orb(X - 0.6, -y * 0.3 - 0.86, 3.16, [0.46, 0.42, 0.34], shade(c, 1.14)), ...eyes(X - 0.6, -y * 0.3 - 0.8, 3.62, 0.17, 0.3), ...smile(X - 0.6, -y * 0.3 - 1.26, 3.0, 0.24), ...[0, 1, 2].map((i) => orb(w + 1.7 + i * 0.7, 0, -1.5 - i * 0.18, [0.7 - i * 0.16, 0.5 - i * 0.12, 0.5 - i * 0.12], c)), ...many(3, (i) => [orb(X - 0.1 - i * 0.2, -y * 0.3 + 0.5, 0.4 + i * 1, [0.12, 0.2, 0.2], '#ff9a4a', G)])];
  }),
  elephant: beast('🐘', ['Elephant, up!', 'Bye bye, elephant!'], (w, L, color) => {
    const y = L / 2 - 0.3, c = '#8fa3c4', X = -w - 1.5, Y = -y * 0.35;
    return [ball(0, 0, -1.6, [w + 1.2, y, 1.45], c, { mat: S }), ...both((s) => both((e) => [rod(s * w, e * y * 0.6, -2.7, 0.62, 1.2, c, S)])), ball(X, Y, -0.25, [1.15, 1.05, 1.1], c, { mat: S }), ...both((s) => [orb(X + s * 1.25, Y + 0.25, -0.1, [0.85, 0.2, 1], c), orb(X + s * 1.27, Y + 0.12, -0.12, [0.6, 0.12, 0.74], '#ffc2cf'), orb(X + s * 0.36, Y - 0.95, -0.72, [0.1, 0.34, 0.1], '#fffbe8', G)]),
      ...eyes(X, Y - 0.92, 0.12, 0.17, 0.42), ...many(7, (i) => [orb(X, Y - 1.1 - Math.sin(i * 0.45) * 0.75, -0.55 + (i * i) * 0.062 - i * 0.12, 0.3 - i * 0.02, i % 2 ? shade(c, 0.94) : c)]), orb(X, Y - 0.98, -0.72, [0.22, 0.1, 0.07], '#d95f7a')];
  }, () => [-3.6, -1.6, 1.2]),
  croc: beast('🐊', ['Hello, crocodile!', 'Bye bye, crocodile!'], (w, L, color) => {
    const y = L / 2 - 0.3, c = '#6cb85a', X = -w - 0.9;
    return [ball(0, 0, -0.95, [w + 1.6, y, 0.85], c, { mat: S }), ball(0, -0.1, -1.2, [w + 1.3, y, 0.7], '#e8f0b0', { mat: S }), ball(X - 0.7, -y * 0.3, -0.75, [1.1, 0.95, 0.62], c, { mat: S }), box(X - 2.4, -y * 0.3, -0.82, 1.1, 0.62, 0.2, c, { mat: S }), box(X - 2.35, -y * 0.3, -1.12, 1.05, 0.56, 0.12, '#e8f0b0', { mat: S }), ...both((s) => [orb(X - 3.25, -y * 0.3 + s * 0.3, -0.55, [0.16, 0.16, 0.13], c), orb(X - 0.8, -y * 0.3 + s * 0.42, -0.12, 0.3, c), orb(X - 0.95, -y * 0.3 + s * 0.42 - 0.12, -0.02, [0.2, 0.2, 0.2], '#ffffff', G), orb(X - 1.05, -y * 0.3 + s * 0.42 - 0.24, 0, [0.1, 0.1, 0.12], INK, G)]),
      ...many(5, (i) => [cone(X - 1.6 - i * 0.4, -y * 0.3 - 0.6, -1.02, 0.09, 0.1, '#ffffff', { mat: G, turn: [0, Math.PI] })]), ...[0, 1, 2, 3].map((i) => orb(w + 1.7 + i * 0.75, i * 0.18, -1 - i * 0.05, [0.7, 0.62 - i * 0.12, 0.42 - i * 0.07], c)), ...many(6, (i) => [cone(w + 0.5 + i * 0.6, y * 0.1 + i * 0.05, -0.2 - i * 0.1, 0.18, 0.18, shade(c, 0.8), { mat: S })])];
  }),
};

/* ---------- things to ride on ---------- */
const floor = (hx, hy, c, edge, mat = W) => [box(0, 0, -0.13, hx, hy, 0.12, c, { mat }), ...both((s) => [box(s * (hx + 0.1), 0, 0.12, 0.1, hy, 0.32, edge, { mat: G })])];
/** The little gates at both ends: they come up as it leaves. */
const ends = (hx, hy, color, pose, u) => both((e) => [show([box(0, e * (hy - 0.06), 0, hx, 0.05, 0.05, '#ffffff', { mat: G }), ...[-0.8, 0, 0.8].map((k) => rod(k * hx, e * (hy - 0.06), -0.2, 0.05, 0.22, color))], (t, run, q) => { const k = clamp((e < 0 ? u(run) : 1 - u(run)) * 9, 0, 1); return pose(-0.1 + 0.5 * smooth(k))(t, run, q); })]);
const ropes = (hx, hy, z, c = '#5b6480') => both((s) => both((e) => [pole([s * hx, e * hy * 0.92, 0.2], [s * 0.35, e * 0.35, z], 0.035, c)]));
const going = (u) => (run) => u(run) > 0 && u(run) < 1;
/** Something that flies and carries the platform on ropes. art(t, run) is drawn above it. */
const flying = (em, say, c, { z = 4.3, body, moving = [], fx, wait = 'Up, up and away!' }) => ({
  em, say, wait,
  make({ f, hx, hy, color, C, u, pose, busy }) {
    const tip = (t, run, q) => { const v = u(run); return nod(pose(z)(t, run, q), going(u)(run) ? -0.16 * Math.sin(Math.PI * v) : 0); };
    return {
      deck: [...floor(hx, hy, C.wood, color), ...ropes(hx, hy, z - 0.4)],
      bodies: [...ends(hx, hy, color, pose, u), show(body(color), tip), ...moving.map(({ look, turn }) => show(look(color), (t, run, q) => turn(tip(t, run, q), t, going(u)(run) || busy(run))))],
      fx: fx && ((st, run, dt) => fx(st, run, dt, pose(z)(run.clock, run, PF), going(u)(run))),
    };
  },
});
const PF = new Float64Array(12);
const here = (P, x, y, z) => ({ x: P[0] + P[3] * x + P[6] * y + P[9] * z, y: P[1] + P[4] * x + P[7] * y + P[10] * z, z: P[2] + P[5] * x + P[8] * y + P[11] * z });

export const RIDES = {
  raft: {
    em: '🛶', say: ['Off we go!', 'Coming back.'], wait: 'Splish, splash!',
    make({ f, hx, hy, L, color, C, u, pose, down }) {
      const n = 6, r = hx / n;
      return {
        deck: [box(0, 0, -0.05, hx, hy, 0.045, '#d9a866', { mat: W }), ...many(n, (i) => [cyl(-hx + r * (2 * i + 1), 0, -r - 0.06, r, hy - 0.03, i % 2 ? '#a5713f' : '#b98a50', { mat: W, turn: AY })]), ...[-0.7, 0.7].map((k) => box(0, k * hy, 0.0, hx + 0.05, 0.09, 0.03, color, { mat: G })), ...both((s) => [box(s * (hx + 0.08), 0, 0.12, 0.07, hy, 0.14, '#8f5f33', { mat: W })]), rod(hx + 0.1, 0.6, 1.2, 0.07, 1.4, '#8f5f33', W), box(hx - 0.28, 0.6, 2.2, 0.4, 0.03, 0.26, color, { mat: G }), box(0, 0, -down / 2 - 0.4, hx * 0.8, hy * 0.8, Math.max(0.05, down / 2 - 0.35), '#7d5230', { mat: W })],
        bodies: ends(hx, hy, color, pose, u),
        fx(st, run) { if (going(u)(run) && Math.random() < 0.5) splash(st, here(pose(-down)(run.clock, run, PF), rnd(hx), rnd(hy), 0), 1, 0.6); },
      };
    },
  },
  boat: {
    em: '⛴️', say: ['All aboard! Toot toot!', 'Coming back!'], wait: 'Toot toot!',
    make({ hx, hy, color, C, u, pose, down }) {
      let puffs = 0;
      const h = (down + 0.5) / 2, X = hx + 0.5;
      return {
        deck: [...floor(hx, hy, '#e8c48a', '#ffffff'), box(0, 0, -0.26 - h, hx + 0.95, hy - 0.02, h, color, { mat: G }), box(0, 0, -0.36, hx + 1, hy + 0.0, 0.1, '#ffffff', { mat: G }), ...both((s) => [box(s * X, 0, 0.02, 0.42, hy - 0.05, 0.28, '#ffffff', { mat: G }), ...[-0.9, 0, 0.9].map((k) => ring(s * (hx + 0.96), k, -h * 0.9, 0.2, '#ffd23f', { mat: G, turn: AX, s: [0.2, 0.2, 0.2] }))]),
          box(X + 0.02, 0.85, 0.95, 0.42, 0.55, 0.7, '#ffffff', { mat: G }), box(X + 0.02, 0.85, 1.22, 0.44, 0.42, 0.22, '#8fdcff', { mat: G }), box(X + 0.02, 0.85, 1.72, 0.5, 0.64, 0.08, color, { mat: G }), cyl(X, -0.55, 0.95, 0.27, 0.75, color, { mat: G }), cyl(X, -0.55, 1.45, 0.285, 0.12, '#ffffff', { mat: G }), cyl(X, -0.55, 1.72, 0.29, 0.06, INK, { mat: G })],
        bodies: ends(hx, hy, color, pose, u),
        fx(st, run, dt) {
          if (!going(u)(run)) return;
          const P = pose(0)(run.clock, run, PF);
          if ((puffs -= dt) < 0) { puffs = 0.16; puff(st, here(P, X, -0.55, 1.9), '#ffffff', 0.9); }
          if (Math.random() < 0.7) splash(st, here(P, (Math.random() < 0.5 ? -1 : 1) * (hx + 1), rnd(hy), -down), 1, 0.6);
        },
      };
    },
  },
  whale: {
    em: '🐋', say: ['Swim, whale, swim!', 'Coming back!'], wait: 'Splash!',
    make({ hx, hy, color, u, pose, down }) {
      let wet = 0;
      const c = '#4b8fe2';
      return {
        deck: [box(0, 0, -0.1, hx, hy, 0.1, '#fff3dc', { mat: W }), ...both((s) => [box(s * (hx + 0.08), 0, 0.1, 0.1, hy, 0.26, color, { mat: G })]), ball(0, 0.3, -1.5, [hx + 1.35, hy + 2.3, 1.35], c, { mat: S }), ball(0, 0.4, -1.8, [hx + 1.1, hy + 2.1, 1.15], '#e4f3ff', { mat: S }), ...both((s) => [orb(s * (hx + 0.85), 2.4, -0.9, [0.26, 0.3, 0.32], '#ffffff', G), orb(s * (hx + 1), 2.45, -0.88, [0.14, 0.2, 0.2], INK, G), { ...orb(s * (hx + 1.6), 0.2, -1.5, [0.95, 0.5, 0.14], shade(c, 0.88)), turn: [1, -s * 0.35] }, { ...orb(s * 0.75, -hy - 2.3, -0.75, [0.9, 0.5, 0.15], c), turn: [2, s * 0.45] }]), orb(0, -hy - 1.6, -1.05, [0.55, 0.9, 0.5], c)],
        bodies: ends(hx, hy, color, pose, u),
        fx(st, run, dt) {
          const P = pose(0)(run.clock, run, PF), on = going(u)(run);
          if (on && Math.random() < 0.6) splash(st, here(P, rnd(hx + 1), hy + rnd(1), -down), 1, 0.7);
          if ((wet -= dt * (on ? 2.4 : 1)) < 0) { wet = 3 + Math.random() * 2; for (let i = 0; i < 24; i++) st.bit(here(P, 0, hy + 1.1, -0.1), { vx: rnd(1.3), vy: rnd(1.3), vz: rnd(7, 4), g: 9, s: rnd(0.2, 0.09), s1: 0.08, a: 0.85, c: i % 3 ? '#cdeeff' : '#ffffff', k: 0, life: rnd(1.4, 0.8) }); }
        },
      };
    },
  },
  lift: {
    em: '🛗', say: ['Going up!', 'Going down.'], wait: 'Nearly there!',
    make({ hx, hy, to, color, C, u, pose, y0, down }) {
      const top = to[2] + 2.9, y = y0;
      return {
        deck: [...floor(hx, hy, '#e9edf6', color, MT), box(0, 0, -0.34, hx * 0.7, hy * 0.7, 0.1, color, { mat: G }), pic(0, 0, 0.012, 0.6, 0.6, 'up', { flat: true })],
        bodies: [...ends(hx, hy, color, pose, u), ...both((s) => [show([{ m: 'rod', p: [0, 0, 0], s: [0.04, 0.04, 1], c: '#5b6480', mat: MT }], (t, run, q) => { const P = pose(0)(t, run, PF), z = to[2] * smooth(u(run)); setPose(q, FR(P), s * (hx + 0.1), 0, (top - 0.3 - z) / 2 + 0.2); for (let i = 9; i < 12; i++) q[i] *= Math.max(0.05, (top - 0.3 - z) / 2 - 0.2); return q; })])],
        deco: both((s) => [box(s * (hx + 0.1), y, top / 2 - 0.4, 0.13, 0.13, top / 2 + 0.4, color, { mat: G }), box(s * (hx + 0.1), y, top, 0.36, 0.36, 0.14, C.post, { mat: G })]).concat([box(0, y, top + 0.12, hx + 0.5, 0.18, 0.12, C.post, { mat: G }), cyl(0, y - 0.02, top + 0.12, 0.4, 0.24, '#ffffff', { mat: G, turn: AY })]),
      };
    },
  },
  cable: {
    em: '🚡', say: ['Off we go!', 'Coming back.'], wait: 'Nearly there!',
    make({ hx, hy, to, L, color, C, u, pose, y0 }) {
      const H = 3.5, a = [0, -0.8, H - 0.1], b = [to[0], L + 0.8, to[2] + H - 0.1];
      return {
        deck: [...floor(hx, hy, C.wood, color), ...both((s) => [rod(s * (hx + 0.1), 0, H / 2, 0.08, H / 2 - 0.1, color)]), box(0, 0, H - 0.15, hx + 0.16, 0.09, 0.09, color, { mat: G }), cyl(0, 0, H, 0.24, 0.1, '#e9edf6', { mat: MT, turn: AX })],
        bodies: ends(hx, hy, color, pose, u),
        deco: [pole(a, b, 0.045, '#4a5068', MT), ...[a, b].flatMap(([x, y, z]) => [...both((s) => [box(x + s * (hx + 0.9), y, z - H / 2 - 0.1, 0.15, 0.15, H / 2 + 0.5, C.post, { mat: G })]), box(x, y, z + 0.2, hx + 1.1, 0.17, 0.14, C.post, { mat: G }), cyl(x, y, z + 0.08, 0.3, 0.12, '#e9edf6', { mat: MT, turn: AX })])],
      };
    },
  },
  crane: {
    em: '🏗️', say: ['Up and over!', 'Coming back.'], wait: 'Hold on tight!',
    make({ f, hx, hy, L, bow, arc, color, C, u, pose, at, down }) {
      const sg = -Math.sign(bow || 1), B = [sg * 4.6, L / 2, 0], H = 6.2 + arc, c = '#ffb81f', P = new Float64Array(3);
      const tip = (run) => { const q = at(u(run)); P[0] = q[0]; P[1] = q[1]; P[2] = H - 0.2; return P; };
      return {
        deck: [...floor(hx, hy, '#e9edf6', color, MT), ...ropes(hx, hy, 2.4), orb(0, 0, 2.5, [0.3, 0.3, 0.24], c, G)],
        bodies: [
          ...ends(hx, hy, color, pose, u),
          show(STICK('#3a4058', MT), (t, run, q) => { const p = tip(run), z = at(u(run))[2]; return between(q, f, [p[0], p[1], z + 2.6], [p[0], p[1], H - 0.2], 0.05); }),
          show(STICK(c), (t, run, q) => { const p = tip(run); return between(q, f, [B[0], B[1], H], [p[0], p[1], H], 0.2); }),
          show([box(0, 0, 0, 0.62, 0.62, 0.62, c, { mat: G }), box(0, 0.5, 0.1, 0.5, 0.2, 0.34, '#bfe8ff', { mat: G }), box(0, -1.3, 0.2, 0.5, 0.75, 0.4, '#59627d', { mat: G })], (t, run, q) => { const p = tip(run); return spinUp(setPose(q, f, B[0], B[1], H - 0.5), -Math.atan2(p[0] - B[0], p[1] - B[1])); }),
        ],
        deco: [box(B[0], B[1], (H - 1 - down) / 2 - 0.3, 0.4, 0.4, (H - 1 + down) / 2 + 0.3, c, { mat: G }), ...many(5, (i) => [box(B[0], B[1], -0.4 + i * 1.15, 0.44, 0.44, 0.07, '#ffffff', { mat: G })]), box(B[0], B[1], -down + 0.2, 1.2, 1.2, 0.5, '#59627d', { mat: S })],
      };
    },
  },
  heli: flying('🚁', ['Up, up and away!', 'Flying back!'], '#ff5a4a', {
    z: 4.3, wait: 'Wheee!',
    body: (c) => [ball(0, 0.2, 0.1, [0.78, 1.15, 0.72], c, { mat: G }), ball(0, 0.75, 0.16, [0.62, 0.72, 0.52], '#bfe8ff', { mat: G }), cyl(0, -1.55, 0.3, 0.16, 0.95, c, { mat: G, turn: AY }), box(0, -2.4, 0.62, 0.06, 0.28, 0.42, '#ffffff', { mat: G }), cyl(0, 0.1, 0.92, 0.1, 0.22, '#5b6480', { mat: MT }), ...both((s) => [cyl(s * 0.6, 0.15, -0.78, 0.07, 0.95, '#5b6480', { mat: MT, turn: AY }), rod(s * 0.5, 0.5, -0.55, 0.05, 0.24, '#5b6480', MT), rod(s * 0.5, -0.2, -0.55, 0.05, 0.24, '#5b6480', MT)])],
    moving: [{ look: () => [box(0, 0.1, 1.16, 2.5, 0.13, 0.03, '#59627d', { mat: G }), box(0, 0.1, 1.16, 0.13, 2.5, 0.03, '#59627d', { mat: G }), orb(0, 0.1, 1.2, 0.17, '#ffffff', G)], turn: (q, t, on) => spinUp(q, t * (on ? 17 : 5)) }, { look: () => [box(0.12, -2.4, 0.62, 0.03, 0.07, 0.5, '#59627d', { mat: G })], turn: (q, t) => q }],
  }),
  flyer: flying('🦅', ['Fly, fly, fly!', 'Flying back!'], '#ff9a6a', {
    z: 4.4, wait: 'Wheee!',
    body: () => [ball(0, 0, 0, [0.62, 1.2, 0.55], '#ff9a6a', { mat: S }), ball(0, -0.05, -0.18, [0.5, 1, 0.45], '#ffe4c4', { mat: S }), orb(0, 1.35, 0.32, [0.34, 0.6, 0.34], '#ff9a6a'), cone(0, 2.35, 0.25, 0.2, 0.7, '#ffd23f', { mat: G, turn: [0, -Math.PI / 2] }), cone(0, 0.9, 0.75, 0.17, 0.5, '#ff6a4a', { mat: G, turn: [0, 0.8] }), ...both((s) => [orb(s * 0.24, 1.62, 0.5, [0.12, 0.13, 0.15], '#ffffff', G), orb(s * 0.3, 1.7, 0.52, [0.07, 0.08, 0.1], INK, G), rod(s * 0.3, -0.5, -0.5, 0.07, 0.3, '#ff6a4a')])],
    moving: both((s) => [{ look: () => [box(s * 1.35, 0, 0, 1.15, 0.62, 0.05, '#ff9a6a', { mat: S }), box(s * 2.7, -0.18, 0, 0.6, 0.36, 0.045, '#ffb48a', { mat: S }), cyl(s * 1.5, 0.6, 0.02, 0.09, 1.5, '#ff6a4a', { mat: G, turn: AX })], turn: (q, t, on) => lean(q, s * Math.sin(t * (on ? 9 : 4)) * (on ? 0.55 : 0.22)) }]),
  }),
  balloon: flying('🎈', ['Up, up and away!', 'Floating back!'], '#ff5fa2', {
    z: 5.4, wait: 'Wheee!',
    body: (c) => [{ m: 'ball', p: [0, 0, 1.1], s: [2.05, 2.05, 2.25], c, mat: G }, ...many(6, (i) => [{ m: 'hoop', p: [0, 0, 1.1], s: [2.06, 2.26, 0.4], c: i % 2 ? '#ffffff' : '#ffd23f', mat: G, dir: [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6), 0, 0, 0, 1, Math.sin((i * Math.PI) / 6), -Math.cos((i * Math.PI) / 6), 0] }]), cyl(0, 0, -1.2, 0.62, 0.14, '#ffffff', { mat: G })],
    fx(st, run, dt, P, on) { if (on && Math.random() < 0.5) st.bit(here(P, rnd(0.2), rnd(0.2), -2.2), { vz: rnd(3.4, 2), s: 0.3, s1: 0.05, a: 0.9, c: Math.random() < 0.5 ? '#ffb03a' : '#ffe27a', life: 0.4 }); },
  }),
  ufo: {
    em: '🛸', say: ['Beam me up!', 'Coming back!'], wait: 'Beep boop!',
    make({ hx, hy, color, u, pose }) {
      return {
        deck: [cyl(0, 0, -0.16, 1, 0.15, '#c9d2ea', { mat: MT, s: [hx + 1.05, hy + 0.02, 0.15] }), box(0, 0, -0.1, hx, hy, 0.1, '#dfe6f8', { mat: G }), ball(0, 0, -0.42, [hx + 0.5, hy * 0.8, 0.42], color, { mat: G }), ...both((s) => [box(s * (hx + 0.06), 0, 0.14, 0.09, hy, 0.24, color, { mat: G }), rod(s * (hx + 0.62), 0, 0.55, 0.05, 0.55, '#c9d2ea', MT)]), orb(-hx - 0.62, 0, 1.2, 0.17, '#ff5fd2', GL), orb(hx + 0.62, 0, 1.2, 0.17, '#5dff9a', GL)],
        bodies: [...ends(hx, hy, color, pose, u), ...many(8, (i) => { const a = (i / 8) * TAU + 0.39; return [show([orb(Math.sin(a) * (hx + 0.85), Math.cos(a) * (hy - 0.12), -0.16, 0.15, '#fff2a0', G, { glow: true })], pose(), { lit: (run) => (Math.floor(run.clock * (going(u)(run) ? 9 : 3)) % 8 === i ? '#fff2a0' : 0) })]; })],
        fx(st, run) { if (going(u)(run)) { const P = pose(-0.6)(run.clock, run, PF), a = rnd(3.2); st.bit(here(P, Math.sin(a) * hx, Math.cos(a) * hy, 0), { vz: rnd(-0.6, -2), s: 0.2, s1: 0.03, c: Math.random() < 0.5 ? '#7dfcff' : '#ff9be6', k: 3, life: 0.6 }); } },
      };
    },
  },
  rocket: {
    em: '🚀', say: ['Blast off!', 'Coming back!'], wait: 'Wheee!',
    make({ hx, hy, color, C, u, pose, count }) {
      const X = hx + 0.78;
      return {
        deck: [...floor(hx, hy, '#dfe6f8', color, MT), box(0, 0, -0.34, hx + 0.5, 0.5, 0.1, '#59627d', { mat: MT }), ...both((s) => [cyl(s * X, 0, 0.45, 0.46, 1.15, '#ffffff', { mat: G }), cyl(s * X, 0, 0.75, 0.475, 0.2, color, { mat: G }), cone(s * X, 0, 2.15, 0.46, 0.56, color, { mat: G }), cyl(s * X, 0, -0.8, 0.34, 0.12, '#59627d', { mat: MT }), ...[0, 2.09, 4.19].map((a) => box(s * X + Math.sin(a) * 0.55, Math.cos(a) * 0.55, -0.35, 0.06, 0.26, 0.34, color, { mat: G, turn: [2, -a] })), orb(s * X, -0.44, 1.25, [0.2, 0.08, 0.2], '#7fd8ff', G)])],
        bodies: [
          ...ends(hx, hy, color, pose, u),
          ...both((s) => [show([cone(s * X, 0, -1.5, 0.36, 0.72, '#ff9a2a', { mat: GL, turn: [0, Math.PI] }), cone(s * X, 0, -1.3, 0.2, 0.5, '#fff2a0', { mat: GL, turn: [0, Math.PI] })], (t, run, q) => { pose()(t, run, q); const k = 0.85 + 0.25 * Math.sin(t * 40 + s); for (let i = 9; i < 12; i++) q[i] *= k; return q; }, { off: (run) => !going(u)(run) })]),
        ],
        fx(st, run) {
          if (!going(u)(run)) return;
          const P = pose(0)(run.clock, run, PF);
          for (const s of [-1, 1]) st.bit(here(P, s * X + rnd(0.2), rnd(0.2), -2), { vx: rnd(1), vy: rnd(1), vz: rnd(-1, -3), drag: 1.5, s: 0.26, s1: rnd(0.9, 0.5), a: 0.6, c: u(run) < 0.25 ? '#ffffff' : Math.random() < 0.5 ? '#ffb03a' : '#ffffff', k: 11, life: rnd(0.9, 0.5) });
        },
      };
    },
  },
  cart: {
    em: '🚂', say: ['All aboard! Choo choo!', 'Coming back!'], wait: 'Choo choo!',
    make({ f, hx, hy, L, to, color, C, u, pose, down }) {
      let puffs = 0;
      const X = hx + 0.62, roll = (run) => u(run) * Math.max(6, L) * 1.6;
      return {
        deck: [...floor(hx, hy, C.wood, color), box(0, 0, -0.34, hx + 0.1, hy - 0.05, 0.1, '#59627d', { mat: MT }), cyl(X, 0.3, 0.62, 0.42, 0.72, color, { mat: G, turn: AY }), box(X, -0.72, 0.85, 0.46, 0.42, 0.66, color, { mat: G }), box(X, -0.72, 1.6, 0.56, 0.54, 0.08, '#ffd23f', { mat: G }), cyl(X, 0.72, 1.25, 0.14, 0.28, '#59627d', { mat: MT }), cyl(X, 0.72, 1.5, 0.2, 0.06, '#59627d', { mat: MT }), orb(X, 0.2, 1.1, 0.15, '#ffd23f', G), box(X, 0.1, 0.12, 0.48, 1.3, 0.12, '#59627d', { mat: MT }), orb(X, 1.06, 0.66, [0.2, 0.08, 0.2], '#fff6c8', GL)],
        bodies: [...ends(hx, hy, color, pose, u), ...[-1.05, 1.05].flatMap((y) => both((s) => [show([cyl(0, 0, 0, 0.34, 0.08, '#3a4058', { mat: MT, turn: AX }), box(0, 0, 0, 0.1, 0.28, 0.05, '#e9edf6', { mat: G }), box(0, 0, 0, 0.1, 0.05, 0.28, '#e9edf6', { mat: G })], (t, run, q) => { pose()(t, run, q); shiftP(q, s * (hx - 0.1), y, -0.42); return nod(q, -roll(run)); })]))],
        deco: [...both((s) => [pole([s * (hx - 0.1), -0.1, -0.84], [to[0] + s * (hx - 0.1), L + 0.1, to[2] - 0.84], 0.08, '#59627d', MT)]), ...many(Math.floor(L / 0.9), (i) => { const k = (i + 0.5) / Math.floor(L / 0.9); return [box(to[0] * k, L * k, to[2] * k - 0.98, hx + 0.35, 0.16, 0.07, '#8f5f33', { mat: W })]; }), ...many(Math.max(1, Math.round(L / 3.4)), (i) => { const n = Math.max(1, Math.round(L / 3.4)), k = (i + 0.5) / n, h = to[2] * k + down; return both((s) => [box(to[0] * k + s * (hx - 0.1), L * k, to[2] * k - 1 - h / 2, 0.14, 0.14, h / 2 + 0.2, '#8f5f33', { mat: W })]); })],
        fx(st, run, dt) { if (going(u)(run) && (puffs -= dt) < 0) { puffs = 0.14; puff(st, here(pose(0)(run.clock, run, PF), X, 0.72, 1.7), '#ffffff', 0.9); } },
      };
    },
  },
};
// a pose as directions, and a step along its own directions
const FRO = {};
const FR = (P) => Object.assign(FRO, { x: P[0], y: P[1], z: P[2], rx: P[3], ry: P[4], rz: P[5], tx: P[6], ty: P[7], tz: P[8], nx: P[9], ny: P[10], nz: P[11] });
const shiftP = (q, x, y, z) => { for (let i = 0; i < 3; i++) q[i] += q[3 + i] * x + q[6 + i] * y + q[9 + i] * z; return q; };

/* ---------- a lift with numbered floors ---------- */
export function tower({ f, hx, hy, y0, n, high, color, C, pose, doors, u, look }) {
  const top = (n - 1) * high + 2.9, X = hx + 0.34, side = doors.find((d) => d.x)?.x === 1 ? -1 : 1; // (the numbers are on the side without a door)
  return {
    deck: [box(0, 0, -0.13, hx, hy, 0.12, '#eef1f8', { mat: G }), box(0, 0, -0.32, hx * 0.8, hy * 0.8, 0.08, color, { mat: G }), ...many(4, (i) => { const a = [[-1, 0], [1, 0], [0, 1], [0, -1]][i]; return [box(a[0] * (hx - 0.05), a[1] * (hy - 0.05), 0.02, a[0] ? 0.05 : hx, a[0] ? hy : 0.05, 0.05, color, { mat: G })]; })],
    bodies: [
      // the number of the floor on the lift itself, and a board of floors beside it: the one it is at is lit
      ...many(n, (i) => [show([pic(0, 0, 0.012, 0.62, 0.62, `n${i + 1}`, { flat: true })], pose(), { off: (run) => Math.round(u(run)) !== i })]),
      ...many(n, (i) => [
        still(moved(f, side * (X + 0.72), y0 - hy - 0.1, i * high + 1.25), [cyl(0, 0, 0, 0.66, 0.08, RAINBOW[i % 8], { mat: G, turn: AY, glow: true }), pic(0, -0.1, 0, 0.5, 0.5, `n${i + 1}`)], { lit: (run) => (Math.abs(u(run) - i) < 0.3 ? '#ffffff' : 0) }),
      ]),
    ],
    deco: [
      ...both((s) => both((e) => [box(s * X, y0 + e * (hy - 0.05), top / 2 - 0.3, 0.12, 0.12, top / 2 + 0.3, C.post, { mat: G })])),
      ...both((s) => [box(s * X, y0, top + 0.02, 0.16, hy + 0.15, 0.13, C.post, { mat: G })]), ...both((e) => [box(0, y0 + e * (hy - 0.05), top + 0.02, X + 0.14, 0.16, 0.13, C.post, { mat: G })]),
      { m: 'roof', p: [0, y0, top + 0.72], s: [X + 0.4, hy + 0.4, 0.58], c: color, mat: G },
      box(side * (X + 0.72), y0 - hy + 0.05, ((n - 1) * high + 2.2) / 2, 0.2, 0.08, ((n - 1) * high + 2.6) / 2, '#ffffff', { mat: G }),
    ],
  };
}

/* ---------- gates ---------- */
const gateSign = (f, w, color, em, light, z = 4) => [still(f, sign(0, -0.62, z, color, em, 0.7)), ...both((s) => [still(f, [ball(s * 1.12, -0.6, z, [0.22, 0.16, 0.22], '#ffffff', { mat: G, glow: true })], { lit: light })])];
const towers = (w, c, top, h = 3.4) => both((s) => [box(s * (w + 0.72), 0, h / 2 - 0.3, 0.62, 0.62, h / 2 + 0.3, c, { mat: S }), ...top(s * (w + 0.72), h)]);
const slide = (look, z) => ({ f, u }) => [show(look, (t, run, q) => setPose(q, f, 0, 0, z(smooth(u(run)))))];
export const GATES = {
  castle: {
    em: '🏰', say: ['Gate open!', 'Gate shut.'],
    make({ f, w, u, color, em, C, light }) {
      const n = Math.max(4, Math.round(w * 2)), bars = [...many(n, (i) => [rod(-w + ((i + 0.5) / n) * w * 2, 0, 1.5, 0.09, 1.45, '#6d7690', MT), cone(-w + ((i + 0.5) / n) * w * 2, 0, 0.12, 0.13, 0.14, '#6d7690', { mat: MT, turn: [0, Math.PI] })]), ...[0.7, 1.6, 2.5].map((z) => box(0, 0, z, w, 0.06, 0.08, '#8a93a8', { mat: MT }))];
      return { bodies: [show(bars, (t, run, q) => setPose(q, f, 0, 0, smooth(u(run)) * 2.75)), ...gateSign(f, w, color, em, light, 3.95)], deco: [...towers(w, C.wall, (x, h) => [cone(x, 0, h + 0.62, 0.95, 0.72, color, { mat: G })], 4.1), box(0, 0, 3.95, w + 0.3, 0.5, 0.62, C.wall, { mat: S }), ...many(5, (i) => [box((i - 2) * (w * 0.46), 0, 4.72, 0.26, 0.5, 0.2, C.wall, { mat: S })])] };
    },
  },
  barn: {
    em: '🚪', say: ['Doors open!', 'Doors shut.'],
    make({ f, w, u, color, em, C, light }) {
      const door = (s) => [box(-s * w * 0.5, 0, 1.45, w * 0.5 - 0.03, 0.09, 1.42, color, { mat: G }), box(-s * w * 0.5, -0.1, 1.45, w * 0.5 - 0.06, 0.03, 0.1, '#ffffff', { mat: G }), ...[0.16, 2.74].map((z) => box(-s * w * 0.5, -0.1, z, w * 0.5 - 0.06, 0.03, 0.1, '#ffffff', { mat: G })), ...[0.06, w - 0.06].map((x) => box(-s * x, -0.1, 1.45, 0.07, 0.03, 1.4, '#ffffff', { mat: G })), orb(-s * (w - 0.24), -0.18, 1.45, 0.11, '#ffd23f', G)];
      return { bodies: [...both((s) => [show(door(s), (t, run, q) => spinUp(setPose(q, f, s * w, 0, 0), -s * smooth(u(run)) * 1.75))]), ...gateSign(f, w, color, em, light, 3.75)], deco: [...towers(w, '#d9564a', () => [], 3.4), box(0, 0, 3.6, w + 1.34, 0.62, 0.5, '#d9564a', { mat: S }), { m: 'roof', p: [0, 0, 4.85], s: [w + 1.7, 0.95, 0.75], c: '#fff3dc', mat: S }] };
    },
  },
  roller: {
    em: '🚧', say: ['Door up!', 'Door down.'],
    make({ f, w, u, color, em, C, light }) {
      const look = many(6, (i) => [box(0, 0, -0.25 - i * 0.5, w, 0.09, 0.235, i % 2 ? '#ffffff' : color, { mat: G })]);
      return { bodies: [show(look, (t, run, q) => { setPose(q, f, 0, 0, 3.05); const k = 1 - 0.93 * smooth(u(run)); for (let i = 9; i < 12; i++) q[i] *= k; return q; }), ...gateSign(f, w, color, em, light, 3.75)], deco: [...towers(w, C.wall, (x, h) => [box(x, 0, h + 0.1, 0.72, 0.72, 0.12, C.post, { mat: G })], 3.4), box(0, 0, 3.6, w + 1.34, 0.6, 0.52, C.wall, { mat: S }), cyl(0, 0, 3.18, 0.32, w, '#8a93a8', { mat: MT, turn: AX })] };
    },
  },
  laser: {
    em: '🔦', say: ['Beams off!', 'Beams on.'],
    make({ f, w, u, color, em, C, light }) {
      return { bodies: [...many(5, (i) => [show([cyl(0, 0, 0.35 + i * 0.55, 0.075, w + 0.1, i % 2 ? '#ff5fd2' : '#ff7a3d', { mat: GL, turn: AX })], fixed(f), { hide: (run) => (u(run) * 5 > 4 - i ? 0 : 1) })]), ...gateSign(f, w, color, em, light, 3.75)], deco: [...towers(w, C.post, (x, h) => [ball(x, 0, h + 0.2, 0.5, color, { mat: G }), ...many(5, (i) => [ball(x - Math.sign(x) * 0.6, 0, 0.35 + i * 0.55, 0.16, '#ffd23f', { mat: G })])], 3.2), box(0, 0, 3.6, w + 1.1, 0.4, 0.26, C.post, { mat: G })] };
    },
  },
  vines: {
    em: '🌿', say: ['Open, leaves!', 'Leaves shut.'],
    make({ f, w, u, color, em, C, light }) {
      const r = seeded(9), side = (s) => many(12, (i) => { const x = s * (0.18 + ((i % 4) / 3.4) * w), z = 0.45 + Math.floor(i / 4) * 0.95 + r() * 0.3; return [orb(x, (r() - 0.5) * 0.3, z, [0.5, 0.2, 0.62], ['#3fae58', '#57c24a', '#2f8f4a'][i % 3])]; }).concat(many(3, (i) => [orb(s * (0.4 + i * w * 0.32), -0.26, 0.8 + (i % 2) * 1.2, [0.16, 0.08, 0.16], ['#ff6fae', '#ffd23f', '#ffffff'][i], G)]));
      return { bodies: [...both((s) => [show(side(s), (t, run, q) => { const k = smooth(u(run)); setPose(q, f, s * k * (w - 0.1), 0, 0); for (let i = 3; i < 6; i++) q[i] *= 1 - k * 0.8; return q; })]), ...gateSign(f, w, color, em, light, 3.8)], deco: [...towers(w, '#8f6a44', (x, h) => [orb(x, 0, h + 0.2, [1, 0.9, 0.7], '#3fae58')], 3.5), cyl(0, 0, 3.7, 0.34, w + 0.9, '#8f6a44', { mat: W, turn: AX }), ...many(6, (i) => [orb((i - 2.5) * w * 0.42, -0.1, 4.05, [0.6, 0.5, 0.4], i % 2 ? '#57c24a' : '#3fae58')])] };
    },
  },
  ice: {
    em: '❄️', say: ['The ice melts!', 'Ice again!'],
    make({ f, w, u, color, em, C, light }) {
      const n = Math.max(3, Math.round(w * 1.4)), l = (w * 2) / n, look = many(n * 3, (i) => { const c = i % n, z = Math.floor(i / n); return [box(-w + (c + 0.5) * l + (z % 2 ? 0.12 : -0.12), 0, 0.48 + z * 0.94, l / 2 - 0.02, 0.28, 0.45, ['#c5ecff', '#e6f8ff', '#a9def7'][(c + z) % 3], { mat: G })]; });
      return { bodies: [show(look, (t, run, q) => setPose(q, f, 0, 0, -smooth(u(run)) * 3.3)), ...gateSign(f, w, color, em, light, 3.8)], deco: [...towers(w, '#dff3ff', (x, h) => [cone(x, 0, h + 0.55, 0.8, 0.7, '#ffffff', { mat: S })], 3.5), box(0, 0, 3.7, w + 0.9, 0.4, 0.3, '#ffffff', { mat: S }), ...many(6, (i) => [cone((i - 2.5) * w * 0.38, 0, 3.12, 0.13, 0.34, '#c5ecff', { mat: G, turn: [0, Math.PI] })])], fx(st, run) { const v = u(run); if (v > 0 && v < 1 && Math.random() < 0.7) puff(st, at3(f, rnd(w), 0, 0.2), '#ffffff', 0.7); } };
    },
  },
  bone: {
    em: '🦴', say: ['Bones up!', 'Bones down.'],
    make({ f, w, u, color, em, C, light }) {
      const n = Math.max(3, Math.round(w * 1.5)), bone = (x) => [rod(x, 0, 1.4, 0.15, 1.1, '#fffbe8'), ...both((s) => both((e) => [orb(x + s * 0.15, 0, 1.4 + e * 1.15, 0.2, '#fffbe8', G)]))];
      return { bodies: [show(many(n, (i) => bone(-w + ((i + 0.5) / n) * w * 2)), (t, run, q) => setPose(q, f, 0, 0, smooth(u(run)) * 2.8)), ...gateSign(f, w, color, em, light, 3.95)], deco: [...towers(w, '#c98f5a', (x, h) => [{ m: 'rock', p: [x, 0, h + 0.2], s: [0.85, 0.8, 0.6], c: '#b8794a', mat: S }], 3.9), { m: 'rock', p: [0, 0.1, 3.95], s: [w + 1, 0.6, 0.6], c: '#c98f5a', mat: S }, ...both((s) => [cone(s * 1.9, -0.4, 4.6, 0.2, 0.55, '#fffbe8', { mat: G, turn: [1, s * 0.5] })])] };
    },
  },
};

/* ---------- things to count, sitting over a gate ---------- */
const TOKENS = {
  duck: (i) => duck(['#ffd23f', '#ffffff', '#ff9ac0', '#8fdcff', '#a8e06a', '#ffb86b', '#c9a6ff', '#ffd23f', '#ffffff', '#ff9ac0'][i % 10]),
  penguin: () => penguin(), crab: (i) => crab(['#ff5f4a', '#ffa23f', '#ff7ac0'][i % 3]), slime: (i) => slime(['#7be05a', '#5fd8ff', '#ff8fd8', '#ffd23f'][i % 4]),
  apple: () => [orb(0, 0, 0.45, [0.46, 0.44, 0.44], '#ff3f3f', G), rod(0.03, 0, 0.98, 0.04, 0.14, '#7d5230'), orb(0.2, 0, 1, [0.2, 0.1, 0.09], '#4fc25a', G), orb(-0.18, -0.36, 0.62, [0.1, 0.05, 0.13], '#ffd0d0', G)],
  egg: (i) => [orb(0, 0, 0.55, [0.42, 0.42, 0.55], ['#fff3cf', '#d6f3ff', '#ffe0ee', '#e6ffd6'][i % 4], G), orb(0.14, -0.36, 0.7, [0.11, 0.06, 0.11], ['#5fc77a', '#ff8a5a', '#8a5cff', '#ffb43f'][i % 4], G), orb(-0.16, -0.37, 0.42, [0.09, 0.06, 0.09], ['#5fc77a', '#ff8a5a', '#8a5cff', '#ffb43f'][i % 4], G), orb(0.05, -0.26, 0.96, [0.08, 0.06, 0.07], ['#5fc77a', '#ff8a5a', '#8a5cff', '#ffb43f'][i % 4], G)],
  star: (i) => [{ m: 'star', p: [0, 0, 0.62], s: [0.55, 0.55, 0.55], c: RAINBOW[(i + 2) % 8], mat: G }, orb(-0.13, -0.22, 0.68, [0.05, 0.05, 0.07], INK, G), orb(0.13, -0.22, 0.68, [0.05, 0.05, 0.07], INK, G)],
  bird: (i) => { const c = ['#4fb0ff', '#ff6f6f', '#ffd23f', '#8fd46a', '#c79aff'][i % 5]; return [orb(0, 0, 0.42, [0.38, 0.42, 0.4], c), orb(0, -0.2, 0.36, [0.26, 0.26, 0.3], '#ffffff'), cone(0, -0.5, 0.55, 0.1, 0.13, '#ff9a2a', { mat: G, turn: AY }), ...both((s) => [orb(s * 0.15, -0.36, 0.66, [0.06, 0.05, 0.08], INK, G), orb(s * 0.36, 0.05, 0.42, [0.1, 0.28, 0.2], shade(c, 0.85))]), cone(0, 0.5, 0.5, 0.14, 0.22, c, { mat: S, turn: [0, -1.2] })]; },
  balloon: (i) => [orb(0, 0, 0.8, [0.42, 0.42, 0.5], RAINBOW[i % 8], G), cone(0, 0, 0.28, 0.08, 0.06, RAINBOW[i % 8], { mat: G }), rod(0, 0, 0.1, 0.02, 0.16, '#ffffff'), orb(-0.16, -0.32, 0.98, [0.09, 0.05, 0.12], '#ffffff', G)],
};
/** A gate with a shelf over it: n things sit there to be counted. hop(run, i): how high one of them jumps. */
export function shelf({ f, n, what, w, u, hop, color, em, C, light }) {
  const two = n > 6, per = two ? Math.ceil(n / 2) : n, gap = Math.min(1.15, (w * 2 + 1.1) / per), k = Math.min(0.86, gap * 0.82), look = many(6, (i) => [box(0, 0, -0.24 - i * 0.48, w, 0.09, 0.225, i % 2 ? '#ffffff' : color, { mat: G })]);
  return {
    bodies: [
      show(look, (t, run, q) => { setPose(q, f, 0, 0, 2.95); const e = 1 - 0.93 * smooth(u(run)); for (let i = 9; i < 12; i++) q[i] *= e; return q; }),
      ...many(n, (i) => { const row = two && i >= per ? 1 : 0, c = row ? n - per : per, x = ((row ? i - per : i) - (c - 1) / 2) * gap; return [show(TOKENS[what](i), (t, run, q) => { setPose(q, f, x, -0.5 + row * 0.55, 3.42 + row * 0.8 + hop(run, i) * 0.55 + (run.D && u(run) > 0 ? Math.abs(Math.sin(t * 5 + i)) * 0.12 : 0)); return grow(q, k); })]; }),
      still(f, [pic(0, -0.12, 1.55, 0.62, 0.62, '❓')], { off: (run) => u(run) > 0.02 }),
      ...both((s) => [still(f, [ball(s * (w + 0.72), -0.7, 1.9, [0.24, 0.16, 0.24], '#ffffff', { mat: G, glow: true })], { lit: light })]),
      still(f, sign(-w - 0.72, -0.68, 2.75, color, em, 0.5)),
    ],
    deco: [...towers(w, C.wall, () => [], 3.3), box(0, -0.15, 3.24, w + 1.35, 0.95, 0.16, C.post, { mat: G }), ...(two ? [box(0, 0.25, 3.72, w + 1, 0.4, 0.42, C.post, { mat: G })] : []), cyl(0, 0, 3.02, 0.22, w, '#8a93a8', { mat: MT, turn: AX })],
  };
}

/* ---------- boing ---------- */
export function pad({ color, em, press, f, count, C }) {
  return {
    bodies: [{ pose: (t, run, q) => setPose(q, f, 0, 0, 0.02), still: true, shapes: [], squish: press, look: [cyl(0, 0, 0.05, 1.15, 0.05, color, { mat: G }), cyl(0, 0, 0.1, 0.92, 0.03, '#ffffff', { mat: SW }), pic(0, 0, 0.15, 0.6, 0.6, 'up', { flat: true })] }, still(f, [...sign(-f.hw - 0.4, 0, 2.3, color, em), cyl(-f.hw - 0.4, 0, 0.9, 0.12, 0.9, '#ffffff', { mat: G })])],
    deco: [cyl(0, 0, -0.02, 1.3, 0.05, C.post, { mat: G })],
  };
}

/* ---------- things in the way ---------- */
/** v(run, i): how far item i is gone, 0 to 1. */
const gone = (u, i) => (run) => clamp(u(run) - i, 0, 1);
/** Walks off the road by itself when it's asked to. art(i): how it looks; way: how it moves. */
const walkers = (art, { hopY = 0.16, lean: sway = 0.18, far = 2.1, turn = true } = {}) => ({ f, n, spots, u, side, hw }) => ({
  bodies: many(n, (i) => {
    const [x, y] = spots[i], s = i % 2 ? -side : side, X = s * (hw + far + (i % 3) * 0.5), v = gone(u, i);
    return [show(art(i), (t, run, q) => { const k = v(run), m = k > 0 && k < 1, st = Math.sin(k * 26); setPose(q, f, lerp(x, X, smooth(k)), y + (i % 2) * 0.3 * k, m ? Math.abs(st) * hopY : 0); if (turn && m) spinUp(q, s * 1.35); return lean(q, m ? st * sway : Math.sin(t * 2 + i) * 0.04); })];
  }),
});
const road = (f, x, y, z) => at3(f, x, y, z);

/** One tongue of a flame, that comes to a point; and those of one fire: [aside, on, how wide, how high, colour, leaning]. */
const tongue = (r, h, c) => [ball(0, 0, r * 0.9, r, c, { mat: GL }), cone(0, 0, r * 1.4 + h, r * 0.87, h, c, { mat: GL })];
const TONGUES = [[0, 0.1, 0.5, 0.52, '#ff5a1c', 0], [0.36, 0.12, 0.3, 0.34, '#ff7d1f', 0.2], [-0.36, 0.1, 0.31, 0.4, '#ff7d1f', -0.2], [0.02, -0.26, 0.33, 0.36, '#ffb21f', 0.04], [0, -0.44, 0.2, 0.22, '#fff0a0', -0.03]];

export const ITEMS = {
  fire: {
    em: '🚒', color: '#ff4b3a', done: 'All out! Well done!', full: 'All out!', T: 0.85,
    make({ f, n, spots, u, side, hw, color }) {
      const X = side * (hw + 1.9), Y = -1.6, nozzle = [X - side * 0.4, Y + 0.6, 2.5];
      const T = moved(f, X, Y, -0.35);
      return {
        bodies: [
          ...many(n, (i) => {
            const [x, y] = spots[i], v = gone(u, i), hide = (run) => 1 - smooth(v(run));
            return [
              show([...[[0.34, 0.2], [-0.32, 0.22], [0, -0.42]].map(([a, b], j) => cyl(a, b, 0.12, 0.13, 0.46, j === 1 ? '#7d5230' : '#6b4426', { mat: W, turn: j % 2 ? AX : AY })), orb(0, 0, 0.08, [0.62, 0.55, 0.12], '#4a3428')], (t, run, q) => setPose(q, f, x, y, 0), { hide }),
              ...TONGUES.map(([dx, dy, r, h, c, w], j) => show(tongue(r, h, c), (t, run, q) => { const p = t * (7 + j * 1.3) + i * 2.1 + j * 1.9, a = 1 + 0.16 * Math.sin(p) + 0.08 * Math.sin(p * 1.9 + 1); lean(setPose(q, f, x + dx + Math.sin(p * 0.6) * 0.03, y + dy, 0.1), w + Math.sin(p * 0.7) * 0.13); for (let e = 9; e < 12; e++) q[e] *= a; return q; }, { hide })),
            ];
          }),
          show([cyl(0, 0.5, 0, 0.13, 0.5, '#e9edf6', { mat: MT, turn: AY }), orb(0, 0, 0, 0.24, color, G)], (t, run, q) => { const i = Math.min(n - 1, Math.floor(u(run))), [x, y] = spots[i]; return nod(spinUp(setPose(q, f, ...nozzle), -Math.atan2(x - nozzle[0], y - nozzle[1])), 0.25); }),
          ...beacon(T, 0, 1.3, 2),
        ],
        deco: truck(color, [box(0, -0.45, 1.5, 0.5, 1.15, 0.05, '#e9edf6', { mat: MT }), ...many(5, (i) => [box(0, -1.3 + i * 0.42, 1.56, 0.44, 0.05, 0.05, '#ffffff', { mat: G })]), rod(-side * 0.4, 0.6, 1.9, 0.14, 0.7, '#e9edf6', MT), ...both((s) => [box(s * 0.84, -0.4, 1.05, 0.02, 0.9, 0.1, '#ffd23f', { mat: G })])]).map((q) => ({ ...q, p: [q.p[0] + X, q.p[1] + Y, q.p[2] - 0.35] })),
        fx(st, run) {
          const a = u(run), i = Math.floor(a), b = spots[Math.min(i, n - 1)], k = a - i;
          if (a > 0 && a < n && k > 0 && k < 0.9) { // the water
            const p = road(f, ...nozzle), q = road(f, b[0], b[1], 0.4), T0 = 0.42;
            for (let j = 0; j < 3; j++) st.bit(p, { vx: (q.x - p.x) / T0 + rnd(0.5), vy: (q.y - p.y) / T0 + rnd(0.5), vz: (q.z - p.z) / T0 + 0.5 * 14 * T0 + rnd(0.5), g: 14, s: rnd(0.2, 0.12), s1: 0.12, a: 0.9, c: j ? '#8fd8ff' : '#ffffff', k: 0, life: T0 });
            if (k > 0.35) puff(st, road(f, b[0] + rnd(0.3), b[1] + rnd(0.3), 0.6), '#ffffff', 0.8);
          } else if (a < n && Math.random() < 0.14) { const j = Math.min(n - 1, Math.ceil(a) + Math.floor(Math.random() * (n - Math.ceil(a)))), p = road(f, spots[j][0] + rnd(0.2), spots[j][1], 1.7); if (Math.random() < 0.5) puff(st, p, '#8d8794', 0.6); else st.bit(p, { vx: rnd(0.4), vy: rnd(0.4), vz: rnd(2.6, 1.4), s: rnd(0.12, 0.07), s1: 0.02, c: '#ffc23f', k: 2, life: rnd(0.8, 0.5) }); }
        },
      };
    },
  },
  rock: {
    em: '🚜', color: '#ffae1f', done: 'The road is clear!', full: 'All clear!', T: 1.1,
    make({ f, n, spots, u, side, hw, color, C }) {
      const X = side * (hw + 2.3), Y = -0.6, base = [X, Y, 1.5], pile = (i) => [side * (hw + 1.3 + (i % 2) * 0.9), 2.2 + Math.floor(i / 2) * 1.1 + (i % 2) * 0.5, 0.15];
      const lift = (i, v) => { const [x, y] = spots[i], p = pile(i), k = smooth((v - 0.35) / 0.65); return [lerp(x, p[0], k), lerp(y, p[1], k), lerp(0.55, p[2], k) + Math.sin(Math.PI * k) * 2.2]; };
      const hand = (run) => { const a = u(run), i = Math.min(n - 1, Math.floor(a)), v = a - Math.floor(a), rest = [X - side * 0.9, Y + 1.8, 1.7]; if (a === Math.floor(a)) return rest; const [x, y] = spots[i]; if (v < 0.35) { const k = smooth(v / 0.35); return [lerp(rest[0], x, k), lerp(rest[1], y, k), lerp(rest[2], 1.25, k)]; } const p = lift(i, v), k = smooth((v - 0.85) / 0.15); return [lerp(p[0], rest[0], k), lerp(p[1], rest[1], k), lerp(p[2] + 0.75, rest[2], k)]; };
      const elbow = (h) => [(base[0] + h[0]) / 2, (base[1] + h[1]) / 2, Math.max(base[2], h[2]) + 1.7];
      return {
        bodies: [
          ...many(n, (i) => { const v = gone(u, i), k = 0.72 + (i % 3) * 0.07; return [show([{ m: 'rock', p: [0, 0, 0], s: [k, k * 0.92, k * 0.86], c: C.rock, mat: S }, { m: 'rock', p: [0.35, -0.2, -0.3], s: [k * 0.5, k * 0.5, k * 0.45], c: shade(C.rock, 0.88), mat: S }], (t, run, q) => { const e = v(run), p = e < 0.35 ? [...spots[i], 0.5] : lift(i, e); return spinUp(setPose(q, f, ...p), i * 1.9 + e * 2); })]; }),
          show(STICK(color), (t, run, q) => between(q, f, base, elbow(hand(run)), 0.17)), show(STICK(color), (t, run, q) => { const h = hand(run); return between(q, f, elbow(h), h, 0.14); }),
          show([box(0, 0, 0.05, 0.42, 0.3, 0.24, '#59627d', { mat: MT }), ...[-0.28, 0, 0.28].map((x) => cone(x, -0.1, -0.24, 0.07, 0.12, '#e9edf6', { mat: MT, turn: [0, Math.PI] }))], (t, run, q) => setPose(q, f, ...hand(run))),
          show([box(0, -0.2, 0, 0.72, 0.95, 0.42, color, { mat: G }), box(0, 0.35, 0.72, 0.6, 0.55, 0.5, '#bfe8ff', { mat: G }), box(0, 0.35, 1.28, 0.68, 0.64, 0.08, color, { mat: G }), box(0, -1, 0.25, 0.6, 0.24, 0.5, '#59627d', { mat: G })], (t, run, q) => { const h = hand(run); return spinUp(setPose(q, f, X, Y, 0.85), -Math.atan2(h[0] - X, h[1] - Y)); }),
        ],
        deco: both((s) => [box(X + s * 0.62, Y, 0.02, 0.26, 1.15, 0.36, '#3a4058', { mat: S }), ...both((e) => [cyl(X + s * 0.62, Y + e * 0.8, 0.02, 0.34, 0.28, '#59627d', { mat: MT, turn: AX })])]),
        fx(st, run) { const a = u(run), i = Math.floor(a), v = a - i; if (v > 0.3 && v < 0.4) puff(st, road(f, ...spots[Math.min(i, n - 1)], 0.2), '#e8d8b8', 0.8); },
      };
    },
  },
  snow: {
    em: '❄️', color: '#2f8fff', done: 'The road is clear!', full: 'All clear!', T: 0.9,
    make({ f, n, spots, u, side, hw, color }) {
      const X = side * (hw + 1.5);
      return {
        bodies: [
          ...many(n, (i) => { const [x, y] = spots[i], v = gone(u, i); return [show([orb(0, 0, 0.25, [0.78, 0.72, 0.62], '#ffffff'), orb(0.42, -0.25, 0.1, [0.5, 0.45, 0.4], '#eef8ff'), orb(-0.4, 0.2, 0.12, [0.52, 0.48, 0.42], '#f6fbff')], (t, run, q) => { const k = smooth(v(run)); return grow(setPose(q, f, lerp(x, -side * (hw + 1.4), k), y, Math.sin(Math.PI * k) * 0.9 - k * 0.3), 1 - 0.35 * k); })]; }),
          // the snow plough drives along beside the road, and pushes the snow over
          show(truck(color, [box(0, -0.4, 1.55, 0.7, 1, 0.25, '#8f97ad', { mat: MT }), orb(0, 1.2, 1.98, [0.16, 0.16, 0.14], '#ffae1f', GL), box(0, 2.35, 0.55, 1.15, 0.1, 0.42, '#ffd23f', { mat: G }), box(0, 2.2, 0.55, 0.3, 0.2, 0.14, '#59627d', { mat: MT })]), (t, run, q) => { const a = u(run), y = (k) => (k < n ? spots[Math.max(0, k)][1] : spots[n - 1][1] + 1) - 2.4, i = Math.floor(a); return setPose(q, f, X, lerp(i ? y(i - 1) : -4.5, y(i), smooth((a - i) * 2.2)), -0.35); }),
        ],
        fx(st, run) { const a = u(run), i = Math.floor(a), v = a - i; if (v > 0 && v < 0.7) { const [x, y] = spots[Math.min(i, n - 1)], p = road(f, lerp(x, -side * (hw + 1.4), smooth(v)), y, 0.4); for (let j = 0; j < 2; j++) st.bit(p, { vx: -side * f.rx * rnd(5, 2) + rnd(1), vy: -side * f.ry * rnd(5, 2) + rnd(1), vz: rnd(4, 1.5), g: 9, s: rnd(0.22, 0.1), s1: 0.08, c: '#ffffff', k: 0, life: 0.7 }); } },
      };
    },
  },
  hay: {
    em: '🚜', color: '#e8453c', done: 'The road is clear!', full: 'All clear!', T: 0.9,
    make({ f, n, spots, u, side, hw, color }) {
      const X = side * (hw + 1.7);
      return {
        bodies: [
          ...many(n, (i) => { const [x, y] = spots[i], v = gone(u, i), far = -side * (hw + 1.6 + (i % 2) * 0.9); return [show([cyl(0, 0, 0, 0.66, 0.5, '#e8c04a', { mat: S, turn: AY }), cyl(0, 0, 0, 0.5, 0.515, '#d3a632', { mat: S, turn: AY }), cyl(0, 0, 0, 0.3, 0.53, '#e8c04a', { mat: S, turn: AY }), ...[-0.22, 0.22].map((d) => ring(0, d, 0, 0.6, '#c98f2a', { mat: G, turn: AY, s: [0.53, 0.53, 0.2] }))], (t, run, q) => { const k = smooth(v(run)), X1 = lerp(x, far, k); return lean(setPose(q, f, X1, y, 0.66 - 0.35 * smooth((k - 0.6) / 0.4)), (x - X1) / 0.66); })]; }),
          show([box(0, -0.1, 0.95, 0.42, 1.1, 0.3, color, { mat: G }), box(0, -0.75, 1.55, 0.55, 0.5, 0.42, '#bfe8ff', { mat: G }), box(0, -0.75, 2.02, 0.64, 0.6, 0.07, color, { mat: G }), ...both((s) => [...wheel(s * 0.66, -0.75, 0.72, 0.2), ...wheel(s * 0.52, 0.8, 0.42, 0.15)]), cyl(0.24, 0.5, 1.55, 0.07, 0.4, '#59627d', { mat: MT }), box(0, 1.35, 0.7, 0.95, 0.16, 0.24, '#ffd23f', { mat: G })], (t, run, q) => { const a = u(run), y = (k) => (k < n ? spots[Math.max(0, k)][1] : spots[n - 1][1] + 1) - 1.3, i = Math.floor(a); return setPose(q, f, X, lerp(i ? y(i - 1) : -4, y(i), smooth((a - i) * 2.2)), -0.35); }),
        ],
      };
    },
  },
  duck: { em: '📣', color: '#ff8a1f', done: 'Thank you, ducks!', full: 'Bye bye, ducks!', T: 1.2, sound: 'honk', make: walkers((i) => duck(i % 3 === 1 ? '#ffffff' : '#ffd23f')) },
  crab: { em: '📣', color: '#ff5fa2', done: 'Thank you, crabs!', full: 'Bye bye, crabs!', T: 1.1, sound: 'honk', make: walkers((i) => crab(['#ff5f4a', '#ffa23f', '#ff7ac0'][i % 3]), { turn: false, hopY: 0.1 }) },
  penguin: { em: '📣', color: '#8a5cff', done: 'Thank you, penguins!', full: 'Bye bye, penguins!', T: 1.2, sound: 'honk', make: walkers(() => penguin(), { sway: 0.26 }) },
  slime: { em: '📣', color: '#14b8a6', done: 'Thank you, jellies!', full: 'Bye bye, jellies!', T: 1, sound: 'honk', make: walkers((i) => slime(['#7be05a', '#5fd8ff', '#ff8fd8'][i % 3]), { hopY: 0.7, sway: 0.05, turn: false }) },
  balloon: {
    em: '📌', color: '#ff5fa2', done: 'Pop! All gone!', full: 'All popped!', T: 0.35,
    make({ f, n, spots, u }) { // the numbers count down: the highest goes first
      return {
        bodies: many(n, (i) => { const [x, y] = spots[i], v = gone(u, i), c = RAINBOW[(n - 1 - i) % 8]; return [show([orb(0, 0, 1.15, [0.62, 0.62, 0.74], c, G), cone(0, 0, 0.38, 0.12, 0.09, c, { mat: G }), rod(0, 0, 0.16, 0.025, 0.2, '#ffffff'), cyl(0, 0, 0.02, 0.22, 0.03, '#ffffff', { mat: G }), pic(0, -0.64, 1.18, 0.42, 0.42, `n${n - i}`)], (t, run, q) => { setPose(q, f, x, y, 0); return lean(q, Math.sin(t * 1.7 + i) * 0.06); }, { hide: (run) => (v(run) > 0.25 ? 0 : 1 + v(run)) })]; }),
      };
    },
    popped: (n, i) => RAINBOW[(n - 1 - i) % 8],
  },
};

/* ---------- a friend who is high up or far off ---------- */
const TOP = 5.4;
export const FETCH = {
  ladder: { // a fire engine's ladder grows with every tap, up to the tree top
    n: 3, em: '🚒', color: '#ff4b3a', T: 0.6, slide: 1.5, done: 'Down you come! Wheee!',
    make({ f, n, side, u, color, hw }) {
      const X = side * (hw + 1.5), foot = [X, -0.9, 1.5], top = [side * (hw + 5.4), 1.2, TOP], T = moved(f, X, -1.2, -0.35), at = (k) => top.map((v, i) => lerp(foot[i], v, k));
      return {
        where(p, slid) { const k = 1 - smooth(slid / 0.72), q = at(k); if (slid < 0.72) return [q[0], q[1], q[2] + (slid ? 0.2 : 0), 0]; const e = (slid - 0.72) / 0.28; return [lerp(foot[0], side * 1.35, e), lerp(foot[1], 0, e), lerp(foot[2] + 0.2, 0, e) + Math.sin(e * Math.PI) * 0.8, 0]; },
        bodies: [
          ...[-1, 1].map((s) => show(STICK('#e9edf6', MT), (t, run, q) => { const k = 0.3 + (0.7 * u(run)) / n, e = at(Math.min(0.985, k)); return between(q, f, [foot[0], foot[1] + s * 0.32, foot[2]], [e[0], e[1] + s * 0.32, e[2]], 0.07); })),
          ...many(12, (i) => [show([box(0, 0, 0, 0.05, 0.32, 0.05, '#ffffff', { mat: G })], (t, run, q) => setPose(q, f, ...at((i + 1) / 12.6)), { off: (run) => (i + 1) / 12.6 > 0.3 + (0.7 * u(run)) / n })]), ...beacon(T, 0, 1.3, 2),
        ],
        deco: [...truck(color, [box(0, -0.35, 1.5, 0.6, 1.1, 0.1, '#e9edf6', { mat: MT })]).map((q) => ({ ...q, p: [q.p[0] + X, q.p[1] - 1.2, q.p[2] - 0.35] })), rod(side * (hw + 5.9), 1.7, 1.8, 0.42, 3, '#a5713f', W), orb(side * (hw + 6.3), 2.4, 5.3, [1.9, 1.7, 1.3], '#57c24a'), orb(side * (hw + 7.2), 1.6, 4.5, [1.4, 1.3, 1], '#43ad5c'), orb(side * (hw + 5.4), 1.2, TOP - 0.45, [1.1, 1, 0.42], '#6fd156')],
      };
    },
  },
  basket: { // a basket on a rope: one turn of the handle for every tap
    n: 4, em: '🧺', color: '#ff8a1f', T: 0.6, slide: 0.8, done: 'Hop out!',
    make({ f, n, side, u, color, hw, C }) {
      const X = side * (hw + 1.3), z = (p) => lerp(TOP - 0.6, 0.35, smooth(p));
      return {
        where: (p, slid) => { const e = smooth(slid); return [lerp(X, side * 1.35, e), 0, lerp(z(p), 0, e) + Math.sin(e * Math.PI) * 0.9, 0]; },
        bodies: [
          show([cyl(0, 0, -0.1, 0.72, 0.12, '#d9a15e', { mat: W }), ring(0, 0, 0.42, 0.66, '#c98f4a', { mat: W }), ...many(8, (i) => [rod(Math.sin((i / 8) * TAU) * 0.68, Math.cos((i / 8) * TAU) * 0.68, 0.16, 0.06, 0.28, '#d9a15e', W)])], (t, run, q) => setPose(q, f, X, 0, z(u(run) / n))),
          show(STICK('#8f5f33'), (t, run, q) => between(q, f, [X, 0, z(u(run) / n) + 0.4], [X, 0, TOP + 1.9], 0.04)),
          show([cyl(0, 0, 0, 0.44, 0.1, color, { mat: G, turn: AY }), box(0.2, -0.1, 0, 0.32, 0.05, 0.06, '#ffffff', { mat: G }), orb(0.5, -0.16, 0, 0.12, '#ffd23f', G)], (t, run, q) => lean(setPose(q, f, X + side * 1.1, -0.35, 1.5), -u(run) * TAU)),
        ],
        deco: [rod(X + side * 1.6, 0.3, 3, 0.4, 3.7, '#a5713f', W), cyl(X + side * 0.5, 0.1, TOP + 1.9, 0.13, 1.3, '#8f5f33', { mat: W, turn: AX }), box(X + side * 1.7, 0.3, TOP - 0.6, 1.3, 1.1, 0.12, '#c98f4a', { mat: W }), box(X + side * 2, 0.4, TOP + 0.35, 0.95, 0.85, 0.85, '#e8b06a', { mat: W }), { m: 'roof', p: [X + side * 2, 0.4, TOP + 1.65], s: [1.25, 1.15, 0.55], c: color, mat: G }, orb(X + side * 2.4, 1, TOP + 3, [1.9, 1.7, 1.1], '#43ad5c'), orb(X + side * 1.2, 1.2, TOP + 2.7, [1.2, 1.1, 0.8], '#57c24a')],
      };
    },
  },
  neck: { // a longneck puts its head down, and the friend slides along its neck
    n: 1, em: '🦕', color: '#35b06a', T: 1.9, slide: 1.1, done: 'Head down! Slide!',
    make({ f, side, u, hw }) {
      const X = side * (hw + 4.6), c = '#62c47a', J = [X - side * 0.9, 0, 1.9], a = (p) => lerp(1.32, -0.16, smooth(p)), L = 4.4;
      const head = (p, k = 1) => { const e = a(p); return [J[0] - side * Math.cos(e) * L * k, J[1], J[2] + Math.sin(e) * L * k]; };
      return {
        where(p, slid) { const h = head(p), e = smooth(slid); return [lerp(h[0], side * 1.35, e), lerp(h[1], 0, e), lerp(h[2] + 0.5, 0, e) + Math.sin(e * Math.PI) * 0.5, 0]; },
        bodies: [
          ...many(9, (i) => [show([orb(0, 0, 0, [0.72 - i * 0.03, 0.7 - i * 0.03, 0.6], c)], (t, run, q) => setPose(q, f, ...head(u(run), (i / 9) ** 1.05)))]),
          show([orb(0, 0, 0, [0.7, 0.62, 0.5], c), orb(-side * 0.55, 0, -0.08, [0.46, 0.46, 0.34], shade(c, 1.14)), ...both((s) => [orb(-side * 0.1, s * 0.46, 0.24, [0.17, 0.12, 0.2], '#ffffff', G), orb(-side * 0.14, s * 0.56, 0.24, [0.1, 0.07, 0.13], INK, G)])], (t, run, q) => setPose(q, f, ...head(u(run)))),
        ],
        deco: [ball(X + side * 0.9, 0, 1, [2, 1.35, 1.35], c, { mat: S }), ball(X + side * 0.8, -0.15, 0.75, [1.7, 1.25, 1.1], '#fff0c4', { mat: S }), ...both((s) => both((e) => [rod(X + side * 0.9 + s * 1.05, e * 0.75, -0.2, 0.42, 0.9, c, S)])), ...many(4, (i) => [orb(X + side * (3 + i * 0.7), 0.1 * i, 0.9 - i * 0.2, [0.7 - i * 0.1, 0.55 - i * 0.1, 0.5 - i * 0.09], c)])],
      };
    },
  },
  slide: { // the gate of a slide opens
    n: 1, em: '🎢', color: '#8a5cff', T: 0.5, slide: 2.1, done: 'Wheee!',
    make({ f, side, u, color, hw }) {
      const C0 = [side * (hw + 3.1), 0.4], R0 = 1.35, turns = 1.5, z = (k) => lerp(TOP - 1.2, 0.35, k), at = (k) => { const e = Math.min(1, k / 0.86), b = (side > 0 ? 1 : -1) * (Math.PI * 2 * turns * e - Math.PI * (turns * 2 - 1.5)); return [C0[0] + Math.sin(b) * R0, C0[1] + Math.cos(b) * R0, z(e)]; };
      const bits = many(26, (i) => { const k = (i / 25) * 0.86, p = at(k), q = at(k + 0.02), d = Math.atan2(q[0] - p[0], q[1] - p[1]); return [{ ...box(p[0], p[1], p[2] - 0.08, 0.5, 0.32, 0.06, i % 2 ? '#ffd23f' : '#ffb43f', { mat: G }), turn: [2, -d] }]; });
      return {
        where(p, slid) { if (slid < 0.8) { const q = at((slid / 0.8) * 0.86); return [...q, 0]; } const q = at(0.86), e = (slid - 0.8) / 0.2; return [lerp(q[0], side * 1.35, e), lerp(q[1], 0, e), lerp(q[2], 0, e) + Math.sin(e * Math.PI) * 0.4, 0]; },
        bodies: [show([box(0, 0, 0.45, 0.5, 0.06, 0.4, color, { mat: G })], (t, run, q) => { const p = at(0), e = at(0.03); return spinUp(setPose(q, f, p[0], p[1], p[2] - smooth(u(run)) * 0.9), -Math.atan2(e[0] - p[0], e[1] - p[1])); })],
        deco: [...bits, cyl(...C0, (TOP - 1.2) / 2, 0.3, (TOP - 1) / 2 + 0.3, '#ffffff', { mat: G }), cyl(...C0, TOP - 1.35, 1.75, 0.09, color, { mat: G }), cone(...C0, TOP + 1.5, 1.7, 0.75, '#ff5fa2', { mat: G }), ...many(6, (i) => [rod(C0[0] + Math.sin(i * 1.047 + 0.5) * 1.6, C0[1] + Math.cos(i * 1.047 + 0.5) * 1.6, TOP - 0.2, 0.06, 1.05, '#ffffff')])],
      };
    },
  },
  heli: { // a helicopter fetches them from a mountain top
    n: 1, em: '🚁', color: '#2f8fff', T: 2.6, slide: 0.7, done: 'Up, up and down again!',
    make({ f, side, u, color, hw, C }) {
      const top = [side * (hw + 8.5), 3.4, 5.6], end = [side * 1.35, 0, 0.1], pad0 = [side * (hw + 2.4), -1.2, 0.2];
      const way = (p) => { // to the top, then to the road
        const k = p < 0.42 ? smooth(p / 0.42) : smooth((p - 0.42) / 0.58), A = p < 0.42 ? pad0 : top, B = p < 0.42 ? top : end, up = p < 0.42 ? 2.2 : 1.6;
        return [lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k) + Math.sin(Math.PI * k) * up];
      };
      const hang = (p) => (p > 0 ? 2.5 : 0.9), at = (run) => { const p = u(run), q = way(p); return [q[0], q[1], q[2] + lerp(0.9, hang(p), smooth(p * 12))]; };
      return {
        where: (p) => { const q = p < 0.42 ? top : way(p); return [q[0], q[1], q[2], 0]; },
        bodies: [
          show(RIDES_HELI(color), (t, run, q) => { const p = at(run); return spinUp(setPose(q, f, ...p), side * (u(run) < 0.42 ? -1.2 : 1.2) * (u(run) > 0 && u(run) < 1 ? 1 : 0)); }),
          show([box(0, 0.1, 1.16, 2.1, 0.12, 0.03, '#59627d', { mat: G }), box(0, 0.1, 1.16, 0.12, 2.1, 0.03, '#59627d', { mat: G })], (t, run, q) => spinUp(setPose(q, f, ...at(run)), t * (u(run) > 0 ? 17 : 3))),
          show(STICK('#8f5f33'), (t, run, q) => { const p = at(run); return between(q, f, [p[0], p[1], p[2] - 0.7], [p[0], p[1], p[2] - 1.5], 0.05); }, { off: (run) => u(run) < 0.05 }),
        ],
        deco: [cyl(...pad0.slice(0, 2), -0.12, 1.5, 0.2, '#ffffff', { mat: G }), cyl(...pad0.slice(0, 2), -0.08, 1.2, 0.2, color, { mat: G }), { m: 'rock', p: [top[0], top[1] + 0.6, top[2] - 3.7], s: [3.2, 2.9, 3.6], c: C.rock, mat: S }, { m: 'rock', p: [top[0] + side * 2.4, top[1] + 1.4, 0.6], s: [2.6, 2.6, 2.6], c: shade(C.rock, 0.9), mat: S }, orb(top[0], top[1] + 0.4, top[2] - 0.55, [1.5, 1.35, 0.5], C.cap || '#8fd46a')],
      };
    },
  },
  balloon: { // floating on a balloon: pull the string, one tap at a time
    n: 5, em: '🎈', color: '#ff5fa2', T: 0.55, slide: 0.6, done: 'Got you!',
    make({ f, n, side, u, color, hw }) {
      const X = side * (hw + 1.1), z = (p) => lerp(TOP + 0.4, 0.9, p);
      return {
        where: (p, slid) => { const e = smooth(slid); return [lerp(X, side * 1.35, e), 0, lerp(z(p), 0, e), 0]; },
        bodies: [
          show([orb(0, 0, 2.6, [0.95, 0.95, 1.12], color, G), cone(0, 0, 1.42, 0.16, 0.12, color, { mat: G }), rod(0, 0, 0.95, 0.03, 0.5, '#ffffff'), orb(-0.36, -0.72, 3.05, [0.17, 0.1, 0.24], '#ffffff', G)], (t, run, q) => lean(setPose(q, f, X, 0, z(u(run) / n)), Math.sin(t * 1.3) * 0.05)),
          show(STICK('#ffffff'), (t, run, q) => between(q, f, [X, 0, 0.7], [X, 0, z(u(run) / n)], 0.03)),
        ],
        deco: [rod(X, 0, 0.1, 0.2, 0.62, '#8f5f33', W), cyl(X, 0, 0.62, 0.36, 0.12, color, { mat: G, turn: AX }), ...both((s) => [cyl(X + s * 0.18, 0, 0.62, 0.5, 0.05, '#ffffff', { mat: G, turn: AX })])],
      };
    },
  },
  dig: { // stuck in the sand (or the snow): dig them out
    n: 3, em: '⛏️', color: '#ffae1f', T: 0.55, slide: 0.5, done: 'There you are!',
    make({ f, n, side, u, color, hw, C }) {
      const X = side * (f.hw - 1.15), c = C.dirt || '#e0bd80';
      return {
        where: (p, slid) => [lerp(X, side * 1.3, smooth(slid)), 0, lerp(-1.1, 0, smooth(p)), 0],
        bodies: many(n, (i) => [show([orb(0, 0, 0, [1.15 - i * 0.12, 1.05 - i * 0.1, 0.5], c), orb(0.4 * (i % 2 ? 1 : -1), -0.4, 0.05, [0.5, 0.45, 0.32], shade(c, 1.07))], (t, run, q) => setPose(q, f, X, 0, 0.1 + (n - 1 - i) * 0.42), { hide: (run) => 1 - smooth(clamp(u(run) - i, 0, 1)) })]),
        fx(st, run) { const a = u(run), i = Math.floor(a); if (a > i) { const p = at3(f, X, 0, 0.5 + (n - 1 - i) * 0.4); st.bit(p, { vx: rnd(3.4), vy: rnd(3.4), vz: rnd(5, 2), g: 11, s: rnd(0.2, 0.09), s1: 0.06, c, k: 0, life: 0.7 }); } },
      };
    },
  },
};
function RIDES_HELI(c) { return [ball(0, 0.2, 0.1, [0.72, 1.05, 0.66], c, { mat: G }), ball(0, 0.72, 0.14, [0.56, 0.64, 0.46], '#bfe8ff', { mat: G }), cyl(0, -1.4, 0.26, 0.14, 0.85, c, { mat: G, turn: AY }), box(0, -2.15, 0.54, 0.05, 0.25, 0.36, '#ffffff', { mat: G }), cyl(0, 0.1, 0.9, 0.09, 0.22, '#5b6480', { mat: MT }), ...both((s) => [cyl(s * 0.55, 0.15, -0.72, 0.06, 0.85, '#5b6480', { mat: MT, turn: AY }), rod(s * 0.46, 0.5, -0.5, 0.05, 0.22, '#5b6480', MT)])]; }

/* ---------- home ---------- */
/** The rescue station: three doors with numbers, a tower with a siren, flags over the yard, and the rescue team's own vehicles. */
export function station({ f, hw, C, u, floor }) {
  const doors = [['#ff5a4a', '1'], ['#ffc53a', '2'], ['#2f8fff', '3']], X = 3.5, Y = 1.6, H = 3.1, wall = '#fff6e6', trim = '#e8453c', open = (run) => smooth(u(run));
  const left = moved(f, -hw - 2.6, -5.5, -0.3, 0.5), right = moved(f, hw + 2.6, -5.5, -0.3, -0.5), flags = many(13, (i) => { const k = (i + 0.5) / 13, x = lerp(-hw, hw, k), z = 6.3 - Math.sin(k * Math.PI) * 0.7; return [{ m: 'spike', p: [x, -11.6, z - 0.3], s: [0.24, 0.05, 0.3], c: RAINBOW[i % 7], mat: G, turn: [1, Math.PI] }]; });
  return {
    bodies: [
      ...doors.flatMap(([c, n], i) => { const x = (i - 1) * X; return [
        show([box(0, 0, H / 2 - 0.15, 1.42, 0.08, H / 2 - 0.12, c, { mat: G }), ...many(5, (j) => [box(0, -0.09, 0.4 + j * 0.56, 1.42, 0.03, 0.035, shade(c, 0.8), { mat: G })]), cyl(0, -0.1, 1.75, 0.62, 0.05, '#ffffff', { mat: G, turn: AY }), pic(0, -0.17, 1.75, 0.44, 0.44, 'n' + n)], (t, run, q) => { const v = 1 - open(run) * 0.9; setPose(q, f, x, Y - 0.05, -0.3 + (H - 0.27) * (1 - v)); for (let j = 9; j < 12; j++) q[j] *= v; return q; }), // (rolled up)
      ]; }),
      still(f, [ring(0, Y - 0.62, 5.1, 0.72, '#ffffff', { mat: G, turn: AY }), ...many(4, (i) => [orb(Math.sin(i * 1.571 + 0.785) * 0.72, Y - 0.62, 5.1 + Math.cos(i * 1.571 + 0.785) * 0.72, [0.24, 0.24, 0.24], trim, G)]), pic(0, Y - 0.6, 5.1, 0.4, 0.4, '⭐')]),
      show([orb(0, 0, 0, [0.42, 0.42, 0.36], '#ff4338', G, { glow: true })], (t, run, q) => setPose(q, f, -7.1, Y + 1.7, 8.55), { lit: (run) => (run.state === 'won' && Math.sin(run.clock * 9) > 0 ? '#ff4338' : 0) }),
      ...[[left, '#ff4b3a', [box(0, -0.45, 1.5, 0.5, 1.15, 0.05, '#e9edf6', { mat: MT }), ...many(5, (i) => [box(0, -1.3 + i * 0.42, 1.56, 0.44, 0.05, 0.05, '#ffffff', { mat: G })])]], [right, '#2f8fff', [box(0, -0.6, 1.62, 0.7, 1, 0.3, '#ffffff', { mat: G })]]].flatMap(([g, c, more]) => [still(g, truck(c, more)), ...beacon(g, 0, 1.3, 2)]),
    ],
    deco: [
      ...(floor ? [box(0, 4, -0.62, 9.5, 5.4, 0.3, C.post, { mat: G }), ...both((s) => [box(s * (hw + 3), -5.5, -0.62, 2.7, 4.4, 0.3, C.post, { mat: G })])] : []),
      box(0, Y + 2.9, H / 2 + 0.5, 6.1, 2.6, H / 2 + 0.9, wall, { mat: S }), // the house
      ...[-1.5, -0.5, 0.5, 1.5].map((i) => box(i * X, Y + 0.16, H / 2 - 0.3, 0.34, 0.26, H / 2, wall, { mat: S })), box(0, Y + 0.14, H + 0.25, 6.1, 0.28, 0.55, trim, { mat: G }), box(0, Y + 0.02, H + 0.25, 6.12, 0.2, 0.1, '#ffffff', { mat: G }),
      ...[-1, 0, 1].map((i) => box(i * X, Y + 0.32, H / 2 - 0.3, 1.45, 0.05, H / 2 - 0.1, '#3a3f5c', { mat: S })),
      box(0, Y + 2.9, H + 1.5, 6.3, 2.8, 0.14, trim, { mat: G }), ...[-2.4, 2.4].map((x) => box(x, Y - 0.35, 4.95, 0.09, 0.09, 0.5, '#59627d', { mat: G })), box(0, Y - 0.32, 5.1, 1.2, 0.1, 1, trim, { mat: G }),
      box(-7.1, Y + 1.7, 3.6, 1.05, 1.05, 4.2, wall, { mat: S }), box(-7.1, Y + 1.7, 7.9, 1.25, 1.25, 0.2, trim, { mat: G }), ...[2.4, 4.4, 6.3].map((z) => box(-7.1, Y + 0.62, z, 0.42, 0.06, 0.5, '#8fd8ff', { mat: G })),
      ...both((s) => [cyl(s * hw, -11.6, 3, 0.13, 3.4, '#ffffff', { mat: G }), ball(s * hw, -11.6, 6.5, 0.28, C.hot, { mat: G })]), ...many(12, (i) => { const at = (k) => [lerp(-hw, hw, k), -11.6, 6.3 - Math.sin(k * Math.PI) * 0.7]; return [pole(at(i / 12), at((i + 1) / 12), 0.03, '#ffffff')]; }), ...flags,
    ],
    fx(st, run) { if (run.state === 'won' && u(run) < 1 && Math.random() < 0.5) puff(st, at3(f, rnd(5), Y - 0.3, 0.3), '#ffffff', 0.9); },
  };
}
export { duck, crab, penguin, slime, truck, wheel, TOKENS, pole, orb, rod, sign, RAINBOW, INK };
