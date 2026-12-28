/*
 * rescue3-friends.js — the 72 friends of Rescue Team, made of simple shapes: kittens, dinosaurs, ladybirds with spots...
 * They wave when they need help, float along in bubbles, and dance when they are home.
 *
 *   FRIENDS[name] = { say, float, k, make() }        say: the sound they make; float: they swim or fly; k: how big; arm: how
 *                                                  far they swing their arms
 *   folk(name)                                       the pieces: { body, head, armL, armR, tail: { at, parts, ... } }
 *   drawFriend(d, name, P, k, move)                  adds a friend to the picture (d: Draw, P: a pose, 12 numbers; k: size)
 *                                                    move: { t (time), wave, dance, tilt, look, jump } from 0 to 1
 *
 * Seen from the front they look at you: x to the right, y away from you, z up. They stand on z = 0, about 1.8 high.
 */
import { MAT, setPose, lean, nod, spinUp, shade } from './roll3-things.js';
import { pole } from './rescue3-looks.js';

const { gloss: G, soft: S, glow: GL, metal: MT } = MAT, INK = '#23253f', TAU = Math.PI * 2;
const both = (fn) => [-1, 1].flatMap(fn);
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flat();
const V = (r) => (Array.isArray(r) ? r : [r, r, r]);
const o = (x, y, z, r, c, mat = S, more) => ({ m: 'orb', p: [x, y, z], s: V(r), c, mat, ...more });
const big = (x, y, z, r, c, mat = S) => ({ m: 'ball', p: [x, y, z], s: V(r), c, mat });
const wee = (x, y, z, r, c, mat = S, more) => ({ m: 'blob', p: [x, y, z], s: V(r), c, mat, ...more });
const rod = (x, y, z, r, l, c, mat = S, turn) => ({ m: 'peg', p: [x, y, z], s: [r, r, l], c, mat, turn });
const spike = (x, y, z, r, l, c, mat = S, turn) => ({ m: 'spike', p: [x, y, z], s: [...(Array.isArray(r) ? r : [r, r]), l], c, mat, turn });
const box = (x, y, z, s, c, mat = G, turn) => ({ m: 'box', p: [x, y, z], s, c, mat, turn });
/** Pointing towards you, and a bit up (a) or down. */
const nose = (a = 0) => [0, Math.PI / 2 + a];
/** A string of balls: from the first place to the last, getting thinner (r0 to r1). */
const chain = (P, r0, r1, c, tip) => many(P.length, (i) => { const k = P.length > 1 ? i / (P.length - 1) : 0, r = r0 + (r1 - r0) * k; return [o(...P[i], r, tip && i >= P.length - 1 ? tip : c)]; });

/* ---------- faces ---------- */
const eyes = (x, y, z, r = 0.09, c = INK) => both((s) => [o(s * x, y, z, [r, r * 0.6, r * 1.2], c, G), wee(s * x + r * 0.3, y - r * 0.5, z + r * 0.5, r * 0.34, '#ffffff', GL)]);
/** White eyes with a black dot. */
const goggles = (x, y, z, r) => both((s) => [o(s * x, y, z, [r, r * 0.65, r * 1.1], '#ffffff', G), o(s * x * 0.92, y - r * 0.5, z, [r * 0.52, r * 0.35, r * 0.68], INK, G), wee(s * x * 0.92 + r * 0.2, y - r * 0.78, z + r * 0.3, r * 0.2, '#ffffff', GL)]);
const blush = (x, y, z, r = 0.08) => both((s) => [wee(s * x, y, z, [r, r * 0.5, r * 0.7], '#ff9db4')]);
const mouth = (y, z, w = 0.06, c = '#8a3550') => [wee(0, y, z, [w, w * 0.5, w * 0.75], c, G)];
/* ---------- ears and tails (e: the colour inside, d: the tips) ---------- */
const EARS = {
  cat: (c, e) => both((s) => [spike(s * 0.31, 0.03, 0.8, [0.18, 0.1], 0.21, c, S, [1, s * 0.22]), spike(s * 0.31, -0.04, 0.78, [0.1, 0.06], 0.14, e, S, [1, s * 0.22])]),
  fox: (c, e, d) => both((s) => [spike(s * 0.33, 0.03, 0.86, [0.2, 0.1], 0.3, c, S, [1, s * 0.2]), spike(s * 0.33, -0.04, 0.82, [0.12, 0.06], 0.2, e, S, [1, s * 0.2]), spike(s * 0.385, 0.035, 1.1, [0.075, 0.05], 0.08, d || c, S, [1, s * 0.2])]),
  round: (c, e) => both((s) => [o(s * 0.37, 0.03, 0.73, [0.17, 0.09, 0.17], c), o(s * 0.37, -0.04, 0.72, [0.1, 0.05, 0.1], e)]),
  mouse: (c, e) => both((s) => [o(s * 0.44, 0.05, 0.75, [0.29, 0.07, 0.29], c), o(s * 0.44, -0.01, 0.74, [0.2, 0.05, 0.2], e)]),
  long: (c, e) => both((s) => [o(s * 0.2, 0.05, 1.08, [0.115, 0.08, 0.4], c, S, { turn: [1, s * 0.16] }), o(s * 0.2, -0.01, 1.07, [0.065, 0.05, 0.3], e, S, { turn: [1, s * 0.16] })]),
  flop: (c) => both((s) => [o(s * 0.49, -0.02, 0.42, [0.12, 0.2, 0.32], c, S, { turn: [1, -s * 0.22] })]),
  perky: (c, e) => both((s) => [spike(s * 0.3, 0.03, 0.82, [0.16, 0.1], 0.25, c, S, [1, s * 0.12]), spike(s * 0.3, -0.04, 0.79, [0.09, 0.06], 0.16, e, S, [1, s * 0.12])]),
  koala: (c, e) => both((s) => [o(s * 0.53, 0.03, 0.62, [0.26, 0.13, 0.26], c), o(s * 0.53, -0.06, 0.6, [0.17, 0.08, 0.17], e)]),
  elephant: (c, e) => both((s) => [o(s * 0.7, 0.08, 0.42, [0.38, 0.08, 0.42], c, S, { turn: [2, s * 0.3] }), o(s * 0.7, 0, 0.42, [0.27, 0.06, 0.31], e, S, { turn: [2, s * 0.3] })]),
  horse: (c, e) => both((s) => [spike(s * 0.24, 0.03, 0.9, [0.1, 0.08], 0.2, c, S, [1, s * 0.15]), spike(s * 0.24, -0.03, 0.88, [0.055, 0.05], 0.13, e, S, [1, s * 0.15])]),
  side: (c, e) => both((s) => [o(s * 0.6, 0.03, 0.5, [0.2, 0.07, 0.1], c, S, { turn: [1, s * 0.3] }), o(s * 0.6, -0.02, 0.5, [0.13, 0.05, 0.055], e, S, { turn: [1, s * 0.3] })]),
  pig: (c, e) => both((s) => [spike(s * 0.31, -0.08, 0.8, [0.15, 0.08], 0.17, c, S, [0, 0.5]), spike(s * 0.31, -0.14, 0.79, [0.09, 0.05], 0.11, e, S, [0, 0.5])]),
  tiny: (c) => both((s) => [o(s * 0.34, 0.02, 0.76, 0.1, c)]),
  none: () => [],
};
const TAILS = {
  cat: (c, d) => chain([[0, 0.06, 0], [0.05, 0.2, 0.06], [0.1, 0.3, 0.2], [0.12, 0.32, 0.38], [0.08, 0.28, 0.54]], 0.08, 0.07, c, d),
  dog: (c, d) => chain([[0, 0.05, 0.04], [0, 0.16, 0.16], [0, 0.2, 0.3]], 0.1, 0.06, c, d),
  husky: (c, d) => chain([[0, 0.08, 0.08], [0, 0.2, 0.28], [0, 0.12, 0.46]], 0.16, 0.13, c, d),
  fox: (c, d) => [o(0, 0.3, 0.16, [0.18, 0.36, 0.19], c, S, { turn: [0, 0.5] }), o(0, 0.58, 0.32, [0.13, 0.17, 0.13], d, S, { turn: [0, 0.5] })],
  fluff: (c) => [o(0, 0.06, 0, 0.16, c)],
  pig: (c) => chain([[0, 0.04, 0.06], [0.06, 0.1, 0.12], [0, 0.15, 0.17], [-0.05, 0.18, 0.11]], 0.05, 0.035, c),
  squirrel: (c, d) => chain([[0, 0.12, 0], [0, 0.32, 0.18], [0, 0.4, 0.5], [0, 0.34, 0.82], [0, 0.16, 1]], 0.17, 0.25, c, d),
  lion: (c, d) => chain([[0, 0.05, 0], [0.06, 0.18, 0.04], [0.12, 0.28, 0.16], [0.16, 0.32, 0.32]], 0.05, 0.11, c, d),
  horse: (c) => [o(0, 0.16, -0.02, [0.11, 0.14, 0.32], c, S, { turn: [0, 0.3] })],
  rat: (c) => chain([[0, 0.05, -0.1], [0.08, 0.2, -0.14], [0.2, 0.3, -0.08], [0.3, 0.32, 0.06]], 0.045, 0.03, c),
  flat: (c) => [o(0, 0.3, -0.12, [0.15, 0.34, 0.08], c)],
  none: () => [],
};

/* ---------- soft animals that sit up ---------- */
/**
 * c: the fur, b: the belly and the nose's side, e: inside the ears, n: the nose, d: the tip of the tail (and ears),
 * ears, tail: which (above). head, body, arm: more parts.
 */
function pet({ c, b = '#fff6ea', e = '#ffb3c4', n = '#ff7f9a', d = b, ears = 'cat', tail = 'cat', earC = c, tailC = c, paw = c, face = b, snout = [0.21, 0.13, 0.15], eye = 0.088, head = [], body = [], headR = [0.54, 0.47, 0.47], bodyR = [0.43, 0.38, 0.5], cheeks = true, look = eyes }) {
  const y = -headR[1];
  return {
    body: { at: [0, 0, 0], parts: [big(0, 0.06, 0.5, bodyR, c), o(0, -0.12, 0.47, [bodyR[0] * 0.74, 0.28, bodyR[2] * 0.78], b), ...both((s) => [o(s * 0.24, -0.2, 0.12, [0.17, 0.25, 0.13], paw)]), ...body] },
    head: { at: [0, 0, 0.92], parts: [big(0, 0, 0.37, headR, c), ...(snout ? [o(0, y + 0.06, 0.22, snout, face), wee(0, y + 0.06 - snout[1], 0.29, [0.075, 0.05, 0.055], n, G), ...mouth(y + 0.05 - snout[1] * 0.92, 0.17)] : []), ...look(0.21, y + 0.055, 0.42, eye), ...(cheeks ? blush(0.34, y + 0.11, 0.24) : []), ...EARS[ears](earC, e, d), ...head] },
    armL: { at: [-0.36, -0.04, 0.76], parts: [o(-0.07, -0.08, -0.17, [0.12, 0.13, 0.26], paw)] },
    armR: { at: [0.36, -0.04, 0.76], parts: [o(0.07, -0.08, -0.17, [0.12, 0.13, 0.26], paw)] },
    tail: { at: [0, 0.38, 0.28], parts: TAILS[tail](tailC, d) },
  };
}
const stripes = (c) => [...[-0.16, 0, 0.16].map((x) => o(x, -0.12, 0.8 - Math.abs(x) * 0.35, [0.045, 0.17, 0.05], c)), ...both((s) => [0.28, 0.42].map((z) => o(s * 0.5, -0.1, z, [0.06, 0.14, 0.035], c)))];
const stick = (a, b, r, c, mat = S) => ({ ...pole(a, b, r, c, mat), m: 'peg' });
const antlers = (c) => both((s) => [stick([s * 0.2, 0.02, 0.74], [s * 0.42, 0.02, 1.12], 0.05, c), stick([s * 0.42, 0.02, 1.1], [s * 0.4, 0.02, 1.4], 0.045, c), stick([s * 0.33, 0.02, 0.98], [s * 0.58, 0.02, 1.12], 0.042, c), stick([s * 0.42, 0.02, 1.14], [s * 0.66, 0.02, 1.32], 0.042, c)]);
const helmet = [{ m: 'ring', p: [0, 0, 0.02], s: [0.42, 0.42, 0.42], c: '#e9edf6', mat: G }];
/** A white suit for in space. */
const suit = (c) => ({ body: [big(0, 0.06, 0.5, [0.47, 0.42, 0.5], '#eef2fb'), box(0, -0.36, 0.62, [0.17, 0.05, 0.1], c), wee(-0.07, -0.42, 0.62, 0.035, '#ffd23f', GL), wee(0.07, -0.42, 0.62, 0.035, '#37e06a', GL), ...both((s) => [box(s * 0.2, 0.42, 0.6, [0.13, 0.1, 0.24], '#c9d2e8')])], head: helmet });

/* ---------- birds ---------- */
function bird({ c, b = c, beak = '#ff9a2a', legs = '#ff9a2a', wing = shade(c, 0.92), headC = c, head = [], body = [], neck = 0, bodyR = [0.44, 0.48, 0.44], headR = 0.36, eye = 0.075, bill = 0.2, leg = 0, look = eyes, cheeks = false, tail = [o(0, 0.14, 0.12, [0.15, 0.22, 0.1], wing, S, { turn: [0, 0.5] })] }) {
  const up = leg, z = 0.86 + neck + up;
  return {
    body: { at: [0, 0, 0], parts: [big(0, 0.08, 0.5 + up, bodyR, c), o(0, -0.14, 0.45 + up, [bodyR[0] * 0.72, 0.3, bodyR[2] * 0.76], b), ...both((s) => [o(s * 0.17, -0.1, 0.05, [0.13, 0.2, 0.05], legs, G), rod(s * 0.17, 0, 0.08 + up / 2, 0.035, 0.07 + up / 2, legs, G)]), ...(neck ? chain(many(6, (i) => [[0, -0.18 - Math.sin((i / 5) * Math.PI) * 0.1 + (i / 5) * 0.08, 0.7 + up + ((neck + 0.24) * i) / 5]]), 0.19, 0.13, headC) : []), ...body] },
    head: { at: [0, -0.1, z], parts: [big(0, 0, 0.22, headR, headC), spike(0, -headR - 0.02, 0.17, [bill * 0.75, bill * 0.6], bill, beak, G, nose(-0.1)), ...look(0.16, -headR + 0.06, 0.29, eye), ...(cheeks ? blush(0.25, -headR + 0.12, 0.13, 0.065) : []), ...head] },
    armL: { at: [-0.4, 0.02, 0.7 + up], parts: [o(-0.05, 0.05, -0.18, [0.09, 0.27, 0.26], wing)] },
    armR: { at: [0.4, 0.02, 0.7 + up], parts: [o(0.05, 0.05, -0.18, [0.09, 0.27, 0.26], wing)] },
    tail: { at: [0, 0.46, 0.5 + up], parts: tail },
  };
}
const owl = (c, b, ring, spots) => ({
  ...bird({ c, b, wing: shade(c, 0.86), headR: 0.42, bill: 0.11, beak: '#ffb03a', look: () => [], head: [...both((s) => [o(s * 0.18, -0.34, 0.28, [0.19, 0.1, 0.2], ring), o(s * 0.18, -0.4, 0.28, [0.12, 0.07, 0.13], '#ffd84a', G), o(s * 0.18, -0.45, 0.28, [0.075, 0.05, 0.09], INK, G), wee(s * 0.18 + 0.03, -0.49, 0.32, 0.026, '#ffffff', GL), spike(s * 0.27, 0, 0.62, [0.1, 0.07], 0.13, c, S, [1, s * 0.35])])], body: many(5, (i) => [wee((i - 2) * 0.13, -0.41 + Math.abs(i - 2) * 0.03, 0.5 - (i % 2) * 0.14, [0.045, 0.03, 0.05], spots)]) }),
});

/* ---------- little dinosaurs ---------- */
function dino({ c, b = '#fff0c4', spine = '#ff8a3a', head = [], body = [], tail = null, neck = 0, snout = [0.32, 0.3, 0.2], teeth = false, arms = 0.2, headR = [0.4, 0.38, 0.36], frill = 5, eye = 0.095, say }) {
  const z = 0.9 + neck;
  return {
    say,
    body: { at: [0, 0, 0], parts: [big(0, 0.08, 0.5, [0.45, 0.46, 0.48], c), o(0, -0.13, 0.46, [0.33, 0.3, 0.38], b), ...both((s) => [o(s * 0.26, -0.16, 0.13, [0.18, 0.27, 0.14], c), ...[-1, 0, 1].map((i) => wee(s * 0.26 + i * 0.09, -0.41, 0.08, 0.045, '#fff8e8', G))]), ...(neck ? chain(many(6, (i) => [[0, -0.02 - (i / 5) * 0.03, 0.82 + ((neck + 0.2) * i) / 5]]), 0.27, 0.17, c) : []), ...many(frill ? 3 : 0, (i) => [spike(0, 0.42 + i * 0.05, 0.86 - i * 0.24, [0.07, 0.13], 0.12, spine, S, [0, -0.7 - i * 0.35])]), ...body] },
    head: { at: [0, -0.04, z], parts: [big(0, 0, 0.32, headR, c), o(0, -0.32, 0.22, snout, c), ...both((s) => [wee(s * 0.1, -0.32 - snout[1] * 0.86, 0.3, 0.035, shade(c, 0.6), G)]), o(0, -0.32 - snout[1] * 0.8, 0.13, [0.15, 0.08, 0.03], '#8a3550', G), ...(teeth ? [-1, 0, 1].map((i) => spike(i * 0.09, -0.34 - snout[1] * 0.76, 0.115, 0.035, 0.045, '#ffffff', G, [0, Math.PI])) : []), ...eyes(0.24, -0.24, 0.47, eye), ...blush(0.34, -0.26, 0.24, 0.07), ...many(frill ? 2 : 0, (i) => [spike(0, 0.2 + i * 0.16, 0.7 - i * 0.2, [0.06, 0.11], 0.1, spine, S, [0, -0.4 - i * 0.5])]), ...head] },
    armL: { at: [-0.36, -0.12, 0.72], parts: [o(-0.05, -0.08, -arms * 0.6, [0.09, 0.1, arms], c)] },
    armR: { at: [0.36, -0.12, 0.72], parts: [o(0.05, -0.08, -arms * 0.6, [0.09, 0.1, arms], c)] },
    tail: { at: [0, 0.42, 0.3], parts: tail || chain([[0.05, 0.12, -0.04], [0.2, 0.24, -0.1], [0.38, 0.32, -0.14], [0.55, 0.36, -0.13], [0.7, 0.37, -0.06], [0.8, 0.36, 0.04]], 0.23, 0.07, c) },
  };
}

/* ---------- ladybirds with spots to count ---------- */
const DOTS = { 1: [[0, 0]], 2: [[-1, 0], [1, 0]], 3: [[0, 0.95], [-1, -0.6], [1, -0.6]], 4: [[-1, 0.8], [1, 0.8], [-1, -0.8], [1, -0.8]], 7: [[0, 0], [-1.05, 0.95], [1.05, 0.95], [-1.25, -0.25], [1.25, -0.25], [-0.7, -1.2], [0.7, -1.2]], 10: [[-0.45, 0.35], [0.45, 0.35], [-0.45, -0.55], [0.45, -0.55], [-1.2, 0.95], [0, 1.25], [1.2, 0.95], [-1.35, -0.15], [1.35, -0.15], [0, -1.35]] };
/** Standing up, with its back's spots on its tummy side so you can count them. */
function ladybird(n, c) {
  const R0 = [0.6, 0.42, 0.6], r = n > 6 ? 0.085 : n > 3 ? 0.11 : 0.14, k = n > 6 ? 0.27 : 0.24;
  return {
    body: { at: [0, 0, 0], parts: [big(0, 0.06, 0.68, R0, c, G), ...DOTS[n].map(([x, z]) => { const X = x * k, Z = z * k, Y = -Math.sqrt(Math.max(0.05, 1 - (X / R0[0]) ** 2 - (Z / R0[2]) ** 2)) * R0[1] + 0.06; return o(X, Y - 0.005, 0.68 + Z, [r, 0.045, r], INK, G, { turn: [2, X * 1.4] }); }), ...both((s) => [o(s * 0.22, -0.12, 0.07, [0.14, 0.2, 0.08], INK)])] },
    head: { at: [0, -0.02, 1.2], parts: [big(0, 0, 0.2, [0.36, 0.32, 0.3], '#33365a', G), ...goggles(0.15, -0.26, 0.26, 0.12), ...mouth(-0.31, 0.09, 0.05, '#ff9db4'), ...both((s) => [rod(s * 0.15, 0, 0.56, 0.025, 0.13, INK, S, [1, s * 0.4]), o(s * 0.21, 0, 0.7, 0.07, c, G)])] },
    armL: { at: [-0.52, -0.06, 0.86], parts: [o(-0.1, -0.03, -0.08, [0.15, 0.08, 0.08], '#33365a', S, { turn: [1, -0.5] })] },
    armR: { at: [0.52, -0.06, 0.86], parts: [o(0.1, -0.03, -0.08, [0.15, 0.08, 0.08], '#33365a', S, { turn: [1, 0.5] })] },
    tail: { at: [0, 0.3, 0.7], parts: [] },
  };
}
const NONE = { at: [0, 0, 0.6], parts: [] };

/* ---------- everybody ---------- */
const F = (say, make, more) => ({ say, make, k: 1, ...more });
/** A robot. a: head, b: body, h: hands and ears, e: eyes. */
const bot = (a, b, h, e) => ({ body: { at: [0, 0, 0], parts: [box(0, 0.04, 0.55, [0.42, 0.32, 0.34], b), box(0, -0.29, 0.58, [0.27, 0.03, 0.2], '#2b3050'), ...['#ff5a4a', '#ffd23f', '#37e06a'].map((c, i) => wee((i - 1) * 0.16, -0.33, 0.64, 0.055, c, GL)), box(0, -0.33, 0.48, [0.2, 0.02, 0.04], e, GL), ...both((s) => [{ m: 'rod', p: [s * 0.24, 0, 0.13], s: [0.15, 0.15, 0.14], c: '#5b6b95', mat: MT }])] }, head: { at: [0, 0, 0.94], parts: [rod(0, 0, 0.02, 0.12, 0.08, '#5b6b95', MT), box(0, 0, 0.36, [0.42, 0.34, 0.29], a), box(0, -0.33, 0.36, [0.34, 0.03, 0.2], '#1d2142'), ...both((s) => [wee(s * 0.15, -0.38, 0.4, [0.08, 0.03, 0.1], e, GL), { m: 'rod', p: [s * 0.46, 0, 0.36], s: [0.11, 0.11, 0.05], c: h, mat: G, turn: [1, Math.PI / 2] }]), box(0, -0.37, 0.24, [0.11, 0.02, 0.025], e, GL), rod(0, 0, 0.76, 0.03, 0.13, '#5b6b95', MT), o(0, 0, 0.93, 0.1, '#ff5a4a', G)] }, armL: { at: [-0.48, 0, 0.78], parts: [rod(-0.05, 0, -0.17, 0.07, 0.2, '#5b6b95', MT), o(-0.05, -0.02, -0.4, 0.12, h, G)] }, armR: { at: [0.48, 0, 0.78], parts: [rod(0.05, 0, -0.17, 0.07, 0.2, '#5b6b95', MT), o(0.05, -0.02, -0.4, 0.12, h, G)] }, tail: NONE });
export const FRIENDS = {
  // town
  kitten: F('Meow!', () => pet({ c: '#ffb35c', head: stripes('#e88a34'), tail: 'cat', d: '#fff6ea' }), { k: 0.92 }),
  cat: F('Meow!', () => pet({ c: '#6a6f8a', b: '#ffffff', e: '#ffb3c4', d: '#ffffff', paw: '#ffffff' })),
  tiger: F('Raar!', () => pet({ c: '#ff9a3c', b: '#fff6ea', ears: 'round', head: stripes('#4a3340'), d: '#4a3340', body: both((s) => [0.42, 0.6].map((z) => o(s * 0.4, -0.02, z, [0.06, 0.16, 0.04], '#4a3340'))) })),
  puppy: F('Woof!', () => pet({ c: '#f2d3a2', ears: 'flop', earC: '#a9693c', tail: 'dog', n: INK, head: [o(0.2, -0.3, 0.48, [0.19, 0.17, 0.2], '#a9693c'), ...eyes(0.21, -0.435, 0.42, 0.092).slice(2)] }), { k: 0.95 }),
  poodle: F('Yip yip!', () => pet({ c: '#ffd7e6', b: '#fff2f7', n: INK, ears: 'none', tail: 'none', head: [...[[0, 0.02, 0.84, 0.27], [-0.2, 0.05, 0.74, 0.2], [0.2, 0.05, 0.74, 0.2]].map(([x, y, z, r]) => o(x, y, z, r, '#ffb9d3')), ...both((s) => [o(s * 0.53, 0, 0.42, [0.19, 0.2, 0.28], '#ffb9d3')])], body: [...both((s) => [o(s * 0.2, 0.5, 0.52, 0.001, '#ffb9d3')]), o(0, -0.02, 0.86, [0.36, 0.33, 0.16], '#ffb9d3'), o(0, 0.52, 0.56, 0.17, '#ffb9d3')] })),
  fox: F('Yap yap!', () => pet({ c: '#ff8a3a', b: '#ffffff', ears: 'fox', d: '#4a3340', n: INK, tail: 'fox', tailC: '#ff8a3a', paw: '#4a3340', snout: [0.24, 0.2, 0.15], head: both((s) => [o(s * 0.33, -0.27, 0.2, [0.17, 0.12, 0.15], '#ffffff')]) }), { d: 1 }),
  mouse: F('Squeak!', () => pet({ c: '#b4b9cc', b: '#eef0f8', ears: 'mouse', tail: 'rat', tailC: '#ffb3c4' }), { k: 0.82 }),
  hamster: F('Squeak squeak!', () => pet({ c: '#ffc78a', b: '#ffffff', ears: 'round', tail: 'none', headR: [0.6, 0.48, 0.46], head: both((s) => [o(s * 0.4, -0.22, 0.22, [0.23, 0.2, 0.2], '#fff3e0')]) }), { k: 0.86 }),
  hedgehog: F('Snuffle!', () => pet({ c: '#f2d3a8', b: '#fff0d8', n: INK, ears: 'tiny', tail: 'none', snout: [0.19, 0.22, 0.14], head: many(13, (i) => { const a = (i / 12 - 0.5) * 3.3; return [spike(Math.sin(a) * 0.5, 0.18, 0.4 + Math.cos(a) * 0.46, [0.13, 0.13], 0.22, i % 2 ? '#8a5f45' : '#6f4a38', S, [1, a])]; }), body: many(11, (i) => { const a = (i / 10 - 0.5) * 3.6; return [spike(Math.sin(a) * 0.46, 0.24, 0.52 + Math.cos(a) * 0.4, [0.13, 0.13], 0.22, i % 2 ? '#6f4a38' : '#8a5f45', S, [1, a])]; }) }), { k: 0.9 }),
  // farm
  chick: F('Cheep cheep!', () => bird({ c: '#ffd84a', b: '#ffe88a', bodyR: [0.42, 0.42, 0.42], headR: 0.37, cheeks: true, head: [o(0, 0, 0.62, [0.05, 0.05, 0.12], '#ffb43a'), o(0.08, 0, 0.58, [0.04, 0.04, 0.09], '#ffb43a', S, { turn: [1, 0.5] })] }), { k: 0.86 }),
  hen: F('Cluck cluck!', () => bird({ c: '#ffffff', b: '#fff3e2', wing: '#ece4da', beak: '#ffb03a', bodyR: [0.5, 0.56, 0.48], neck: 0.08, tail: [-0.3, 0, 0.3].map((a) => o(Math.sin(a) * 0.12, 0.12, 0.2, [0.08, 0.14, 0.3], '#ffffff', S, { turn: [0, -0.5] })), head: [...[-0.1, 0.02, 0.14].map((y, i) => o(0, y, 0.6 - Math.abs(i - 1) * 0.03, [0.05, 0.09, 0.11], '#ff4b3a')), o(0, -0.38, 0.02, [0.06, 0.05, 0.1], '#ff4b3a')] })),
  duck: F('Quack quack!', () => bird({ c: '#fff8e8', headC: '#2f9e6a', wing: '#c9a27a', b: '#d9b48c', beak: '#ffc53a', bill: 0.22, neck: 0.12, body: [{ m: 'ring', p: [0, -0.2, 0.86], s: [0.17, 0.17, 0.2], c: '#ffffff', mat: S }] })),
  piglet: F('Oink oink!', () => pet({ c: '#ffb3c4', b: '#ffd3de', e: '#ff8fa8', ears: 'pig', tail: 'pig', tailC: '#ff9db4', snout: null, head: [{ m: 'rod', p: [0, -0.47, 0.25], s: [0.17, 0.14, 0.08], c: '#ff8fa8', mat: S, turn: nose() }, ...both((s) => [wee(s * 0.06, -0.555, 0.25, [0.032, 0.02, 0.05], '#b0506a')]), ...mouth(-0.45, 0.07)] })),
  calf: F('Moo!', () => pet({ c: '#ffffff', b: '#ffffff', face: '#ffc4cf', n: '#c9707f', e: '#ffc4cf', ears: 'side', earC: '#4a4058', tail: 'lion', d: '#4a4058', paw: '#ffffff', snout: [0.29, 0.17, 0.18], head: [o(0.22, -0.2, 0.52, [0.24, 0.27, 0.25], '#4a4058'), ...eyes(0.21, -0.43, 0.42, 0.094).slice(2), ...both((s) => [spike(s * 0.26, 0.02, 0.84, 0.07, 0.1, '#f2dcb4', G, [1, s * 0.3])])], body: [o(-0.3, 0.02, 0.6, [0.2, 0.25, 0.2], '#4a4058')] }), { k: 1.05 }),
  lamb: F('Baa!', () => pet({ c: '#fffdf6', b: '#fffdf6', face: '#4a4058', n: '#8a7f98', e: '#ffb3c4', ears: 'side', earC: '#4a4058', paw: '#4a4058', tail: 'fluff', tailC: '#fffdf6', snout: null, cheeks: false, look: () => [], head: [o(0, -0.22, 0.3, [0.36, 0.32, 0.36], '#4a4058'), ...goggles(0.16, -0.47, 0.4, 0.115), wee(0, -0.55, 0.22, [0.07, 0.04, 0.045], '#ffb3c4', G), ...many(9, (i) => { const a = (i / 8 - 0.5) * 3.8; return [o(Math.sin(a) * 0.42, -0.02, 0.44 + Math.cos(a) * 0.36, 0.2, '#fffdf6')]; })], body: many(9, (i) => { const a = (i / 9) * TAU; return [o(Math.sin(a) * 0.36, 0.06 + Math.cos(a) * 0.1, 0.52 + Math.cos(a) * 0.34, 0.2, '#fffdf6')]; }) })),
  goose: F('Honk honk!', () => bird({ c: '#ffffff', b: '#ffffff', wing: '#e8ecf4', neck: 0.5, headR: 0.27, bill: 0.21, bodyR: [0.46, 0.54, 0.44], eye: 0.065, head: [] }), { k: 0.95 }),
  foal: F('Neigh!', () => pet({ c: '#c07a45', b: '#e8b98c', face: '#f0cfae', n: '#7a4a35', e: '#f0cfae', ears: 'horse', tail: 'horse', tailC: '#6b3a24', paw: '#6b3a24', snout: [0.22, 0.24, 0.19], headR: [0.44, 0.44, 0.48], head: [...many(5, (i) => [o(0, -0.18 + i * 0.13, 0.88 - i * i * 0.028, [0.09, 0.12, 0.14], '#6b3a24')]), o(0, -0.41, 0.6, [0.07, 0.05, 0.12], '#ffffff')] }), { k: 1.08 }),
  bunny2: F('Hop hop!', () => pet({ c: '#c69a72', b: '#fff0dc', ears: 'long', tail: 'fluff', tailC: '#ffffff' }), { k: 0.9 }),
  // sea
  frog: F('Ribbit!', () => pet({ c: '#6fd05a', b: '#e4f8b8', ears: 'none', tail: 'none', snout: null, headR: [0.58, 0.46, 0.38], look: () => [], head: [...both((s) => [o(s * 0.27, -0.08, 0.72, 0.2, '#6fd05a'), o(s * 0.27, -0.2, 0.75, [0.14, 0.1, 0.15], '#ffffff', G), o(s * 0.27, -0.28, 0.75, [0.08, 0.05, 0.1], INK, G)]), ...many(7, (i) => [wee((i - 3) * 0.085, -0.46 + (i - 3) ** 2 * 0.011, 0.24 + (i - 3) ** 2 * 0.009, 0.026, '#2f6b2a')])] }), { k: 0.92 }),
  turtle: F('Slow and steady!', () => pet({ c: '#9ad66a', b: '#f6e6a4', ears: 'none', tail: 'none', snout: null, headR: [0.42, 0.4, 0.4], head: mouth(-0.38, 0.2, 0.07), body: [o(0, 0.26, 0.56, [0.58, 0.34, 0.58], '#3f9e62'), ...many(6, (i) => { const a = (i / 6) * TAU; return [o(Math.sin(a) * 0.36, 0.46, 0.56 + Math.cos(a) * 0.36, [0.13, 0.08, 0.13], '#7cc85a')]; }), o(0, 0.58, 0.56, [0.17, 0.06, 0.17], '#7cc85a')] })),
  fish: F('Blub blub!', () => ({ body: { at: [0, 0, 0.75], parts: [big(0, 0, 0, [0.5, 0.52, 0.5], '#ff8a3a', G), ...[-0.02, 0.3].map((y) => o(0, y, 0, [y ? 0.4 : 0.52, 0.07, y ? 0.41 : 0.52], '#ffffff', G)), o(0, 0, 0.5, [0.05, 0.26, 0.2], '#ffb43a'), ...goggles(0.24, -0.38, 0.14, 0.15), ...mouth(-0.52, -0.1, 0.09)] }, head: NONE, armL: { at: [-0.46, -0.05, 0.66], parts: [o(-0.14, 0.05, 0, [0.2, 0.1, 0.13], '#ffb43a')] }, armR: { at: [0.46, -0.05, 0.66], parts: [o(0.14, 0.05, 0, [0.2, 0.1, 0.13], '#ffb43a')] }, tail: { at: [0, 0.5, 0.75], parts: both((s) => [o(0, 0.18, s * 0.2, [0.06, 0.2, 0.24], '#ffb43a', S, { turn: [0, s * 0.5] })]) } }), { float: true }),
  whale: F('Whoooo!', () => ({ body: { at: [0, 0, 0.72], parts: [big(0, 0.05, 0, [0.66, 0.74, 0.56], '#4f9be8', G), o(0, -0.14, -0.14, [0.56, 0.62, 0.42], '#e8f6ff'), ...eyes(0.42, -0.5, 0.06, 0.09), ...blush(0.46, -0.44, -0.12), ...many(5, (i) => [wee((i - 2) * 0.1, -0.76 + (i - 2) ** 2 * 0.012, -0.08 + (i - 2) ** 2 * 0.014, 0.03, '#2f5f9e')]), ...[[0, 0.68, 0.09], [-0.1, 0.84, 0.08], [0.1, 0.86, 0.08], [0, 0.95, 0.07]].map(([x, z, r]) => o(x, 0.05, z, r, '#bfe8ff', G))] }, head: NONE, armL: { at: [-0.58, -0.02, 0.56], parts: [o(-0.18, 0.05, -0.04, [0.26, 0.17, 0.07], '#4f9be8', G)] }, armR: { at: [0.58, -0.02, 0.56], parts: [o(0.18, 0.05, -0.04, [0.26, 0.17, 0.07], '#4f9be8', G)] }, tail: { at: [0, 0.7, 0.82], parts: [o(0, 0.14, 0.06, [0.17, 0.26, 0.15], '#4f9be8', G), ...both((s) => [o(s * 0.22, 0.38, 0.2, [0.26, 0.14, 0.06], '#4f9be8', G, { turn: [2, -s * 0.5] })])] } }), { float: true }),
  dolphin: F('Eee eee!', () => ({ body: { at: [0, 0, 0.8], parts: [big(0, 0.05, 0, [0.42, 0.72, 0.42], '#6f9fc8', G), o(0, -0.08, -0.12, [0.33, 0.6, 0.31], '#eef8ff'), o(0, -0.66, -0.06, [0.15, 0.24, 0.1], '#6f9fc8', G), o(0, -0.68, -0.12, [0.13, 0.2, 0.06], '#eef8ff'), spike(0, 0.12, 0.48, [0.07, 0.2], 0.2, '#6f9fc8', G, [0, -0.5]), ...eyes(0.28, -0.42, 0.1, 0.075)] }, head: NONE, armL: { at: [-0.36, -0.05, 0.68], parts: [o(-0.13, 0.08, -0.06, [0.2, 0.13, 0.05], '#6f9fc8', G)] }, armR: { at: [0.36, -0.05, 0.68], parts: [o(0.13, 0.08, -0.06, [0.2, 0.13, 0.05], '#6f9fc8', G)] }, tail: { at: [0, 0.7, 0.86], parts: [o(0, 0.1, 0.04, [0.12, 0.2, 0.12], '#6f9fc8', G), ...both((s) => [o(s * 0.18, 0.28, 0.1, [0.2, 0.11, 0.05], '#6f9fc8', G, { turn: [2, -s * 0.4] })])] } }), { float: true }),
  jellyfish: F('Wobble wobble!', () => ({ body: { at: [0, 0, 0], parts: many(8, (i) => { const a = (i / 8) * TAU; const at = (j) => [Math.sin(a) * (0.38 - j * 0.03) + Math.sin(j * 1.9 + i) * 0.06, Math.cos(a) * 0.3, 0.76 - j * 0.2], c = i % 2 ? '#ff9be6' : '#c9a6ff'; return [0, 1, 2].flatMap((j) => [stick(at(j), at(j + 1), 0.07 - j * 0.014, c), o(...at(j + 1), 0.07 - j * 0.014, c)]); }) }, head: { at: [0, 0, 0.72], parts: [big(0, 0, 0.32, [0.6, 0.52, 0.46], '#e88aff', G), o(0, 0, 0.08, [0.62, 0.54, 0.13], '#ffb3f0', G), ...eyes(0.2, -0.45, 0.32, 0.1), ...blush(0.36, -0.38, 0.16), ...mouth(-0.5, 0.18)] }, armL: NONE, armR: NONE, tail: NONE }), { float: true }),
  crab: F('Clip clap!', () => ({ body: { at: [0, 0, 0], parts: [big(0, 0, 0.52, [0.66, 0.44, 0.4], '#ff5f4a', G), o(0, -0.14, 0.42, [0.5, 0.36, 0.27], '#ffb08a'), ...both((s) => [0, 1, 2].flatMap((i) => [o(s * (0.52 + i * 0.05), 0.2 - i * 0.2, 0.2, [0.08, 0.08, 0.22], '#e8453c', S, { turn: [1, s * 0.5] })])), ...both((s) => [rod(s * 0.2, -0.1, 0.96, 0.045, 0.13, '#ff5f4a')]), ...goggles(0.2, -0.16, 1.14, 0.15), ...many(5, (i) => [wee((i - 2) * 0.09, -0.46 + (i - 2) ** 2 * 0.012, 0.5 + (i - 2) ** 2 * 0.013, 0.03, '#8a2f2a')])] }, head: NONE, armL: { at: [-0.6, -0.12, 0.62], parts: [o(-0.14, -0.05, 0.1, [0.1, 0.1, 0.17], '#ff5f4a', G, { turn: [1, -0.6] }), o(-0.3, -0.08, 0.34, [0.22, 0.14, 0.2], '#ff5f4a', G), o(-0.4, -0.1, 0.54, [0.08, 0.09, 0.14], '#ff5f4a', G), o(-0.2, -0.1, 0.52, [0.07, 0.08, 0.11], '#ff5f4a', G)] }, armR: { at: [0.6, -0.12, 0.62], parts: [o(0.14, -0.05, 0.1, [0.1, 0.1, 0.17], '#ff5f4a', G, { turn: [1, 0.6] }), o(0.3, -0.08, 0.34, [0.22, 0.14, 0.2], '#ff5f4a', G), o(0.4, -0.1, 0.54, [0.08, 0.09, 0.14], '#ff5f4a', G), o(0.2, -0.1, 0.52, [0.07, 0.08, 0.11], '#ff5f4a', G)] }, tail: NONE }), { arm: 0.22 }),
  otter: F('Splish splash!', () => pet({ c: '#9a6b48', b: '#ecd0ac', face: '#ecd0ac', n: INK, ears: 'tiny', tail: 'flat', snout: [0.27, 0.14, 0.17], bodyR: [0.4, 0.36, 0.54], body: [{ m: 'star', p: [0, -0.44, 0.62], s: [0.17, 0.17, 0.12], c: '#ffb43a', mat: G }] })),
  flamingo: F('Ta daa!', () => bird({ c: '#ff9ac4', b: '#ffb8d6', wing: '#ff7ab0', beak: '#4a3f58', legs: '#ff7ab0', neck: 0.42, leg: 0.36, headR: 0.25, bill: 0.19, eye: 0.062, bodyR: [0.38, 0.46, 0.34] }), { k: 0.94 }),
  // jungle
  monkey: F('Ooh ooh, aah aah!', () => pet({ c: '#a5683c', b: '#f6cfa0', e: '#f6cfa0', ears: 'none', tail: 'cat', d: '#a5683c', snout: null, head: [...both((s) => [o(s * 0.55, 0.02, 0.4, [0.17, 0.08, 0.19], '#a5683c'), o(s * 0.55, -0.04, 0.4, [0.1, 0.05, 0.12], '#f6cfa0'), o(s * 0.17, -0.33, 0.42, [0.21, 0.15, 0.21], '#f6cfa0')]), o(0, -0.37, 0.2, [0.28, 0.16, 0.18], '#f6cfa0'), ...eyes(0.17, -0.46, 0.42, 0.085), ...both((s) => [wee(s * 0.04, -0.53, 0.27, 0.022, '#7a4a35')]), ...mouth(-0.52, 0.15, 0.09)] })),
  parrot: F('Hello! Hello!', () => bird({ c: '#ff4b3a', b: '#ffd23f', wing: '#2f8fff', beak: '#4a4058', legs: '#8a8fa8', bill: 0.18, look: () => [], head: [...both((s) => [o(s * 0.17, -0.3, 0.27, [0.13, 0.08, 0.14], '#ffffff'), o(s * 0.17, -0.355, 0.27, [0.07, 0.05, 0.09], INK, G)]), o(0, 0.05, 0.6, [0.06, 0.1, 0.13], '#ffd23f')], tail: [-1, 0, 1].map((i) => o(i * 0.1, 0.24, -0.26, [0.07, 0.1, 0.36], ['#2f8fff', '#ff4b3a', '#37b54a'][i + 1], S, { turn: [0, 0.6] })) })),
  koala: F('Hug me!', () => pet({ c: '#a9b0c4', b: '#f2f4fa', e: '#ffffff', ears: 'koala', tail: 'none', snout: null, head: [o(0, -0.49, 0.32, [0.11, 0.09, 0.17], INK, G), ...mouth(-0.46, 0.1)] })),
  sloth: F('Hellooo...', () => pet({ c: '#b09a7a', b: '#e8dcc0', ears: 'none', tail: 'none', snout: null, look: () => [], head: [o(0, -0.22, 0.34, [0.44, 0.32, 0.35], '#f2e6cc'), ...both((s) => [o(s * 0.22, -0.44, 0.38, [0.16, 0.08, 0.1], '#7a6248', S, { turn: [1, s * 0.4] }), o(s * 0.2, -0.51, 0.39, [0.07, 0.04, 0.08], INK, G), wee(s * 0.2 + 0.025, -0.55, 0.42, 0.025, '#ffffff', GL)]), wee(0, -0.55, 0.27, [0.08, 0.05, 0.055], INK, G), ...many(5, (i) => [wee((i - 2) * 0.07, -0.53 + (i - 2) ** 2 * 0.006, 0.16 + (i - 2) ** 2 * 0.012, 0.022, '#7a5a45')])] })),
  owl: F('Hoo hoo!', () => owl('#a9744a', '#f2dcb4', '#f2dcb4', '#a9744a')),
  squirrel: F('Chitter chatter!', () => pet({ c: '#d9743a', b: '#fff0dc', ears: 'fox', d: '#8a3f1f', tail: 'squirrel', tailC: '#d9743a', head: [], body: [o(0, -0.42, 0.62, [0.12, 0.11, 0.13], '#a9693c', G), o(0, -0.42, 0.72, [0.14, 0.13, 0.06], '#7a4a2a')] }), { k: 0.92 }),
  elephant: F('Toot toot!', () => pet({ c: '#9fb0cc', b: '#c4d2e8', e: '#ffc4d2', ears: 'elephant', tail: 'rat', tailC: '#9fb0cc', snout: null, headR: [0.5, 0.46, 0.48], head: [...chain([[0, -0.45, 0.3], [0, -0.56, 0.18], [0, -0.62, 0.05], [0, -0.7, -0.03], [0, -0.82, 0.0]], 0.15, 0.085, '#9fb0cc')] }), { k: 1.1 }),
  hippo: F('Splosh!', () => pet({ c: '#a68fc4', b: '#d2bfe4', face: '#b7a0d2', ears: 'tiny', tail: 'pig', tailC: '#a68fc4', headR: [0.5, 0.42, 0.42], snout: null, head: [o(0, -0.36, 0.2, [0.42, 0.28, 0.25], '#b7a0d2'), ...both((s) => [wee(s * 0.15, -0.6, 0.32, 0.045, '#6f5590'), box(s * 0.13, -0.6, 0.08, [0.05, 0.03, 0.06], '#ffffff')]), o(0, -0.6, 0.14, [0.22, 0.05, 0.03], '#6f5590')], bodyR: [0.52, 0.46, 0.5] }), { k: 1.06 }),
  lion: F('Roooar!', () => pet({ c: '#ffc45c', b: '#fff0cc', ears: 'round', n: '#a5583c', tail: 'lion', d: '#b8622c', head: many(13, (i) => { const a = (i / 13) * TAU; return [o(Math.sin(a) * 0.53, 0.1, 0.38 + Math.cos(a) * 0.5, [0.2, 0.14, 0.2], i % 2 ? '#c9702f' : '#b8622c')]; }) })),
  // dinosaurs
  trex: F('Roar!', () => dino({ c: '#5fc46a', spine: '#ff8a3a', teeth: true, snout: [0.36, 0.34, 0.22], arms: 0.15 })),
  threehorn: F('Snort!', () => dino({ c: '#5fa8e8', spine: '#ffd23f', frill: 0, snout: [0.28, 0.28, 0.2], head: [o(0, 0.18, 0.48, [0.68, 0.12, 0.56], '#4a8fd0'), ...many(7, (i) => { const a = (i / 6 - 0.5) * 3.6; return [o(Math.sin(a) * 0.64, 0.16, 0.48 + Math.cos(a) * 0.52, 0.1, '#ffd23f')]; }), ...both((s) => [spike(s * 0.24, -0.26, 0.76, 0.075, 0.2, '#fff3dc', G, [0, 0.7])]), spike(0, -0.56, 0.42, 0.07, 0.11, '#fff3dc', G, [0, 0.6])] })),
  clubtail: F('Bonk!', () => dino({ c: '#c4975a', spine: '#8a6238', frill: 0, headR: [0.44, 0.38, 0.32], snout: [0.3, 0.26, 0.18], head: both((s) => [spike(s * 0.44, 0.02, 0.5, 0.09, 0.14, '#8a6238', S, [1, s * 1.1])]), body: many(12, (i) => { const a = ((i % 6) / 5 - 0.5) * 2.4, r = i < 6 ? 0 : 1; return [spike(Math.sin(a) * 0.4, 0.4 - r * 0.02, 0.62 + Math.cos(a) * 0.32 - r * 0.32, 0.1, 0.11, '#8a6238', S, [0, -0.9])]; }), tail: [...chain([[0.05, 0.12, -0.04], [0.2, 0.24, -0.08], [0.38, 0.32, -0.08], [0.55, 0.34, 0], [0.68, 0.33, 0.12]], 0.21, 0.09, '#c4975a'), o(0.78, 0.31, 0.3, [0.23, 0.19, 0.19], '#8a6238', G)] })),
  longneck: F('Hellooo up there!', () => dino({ c: '#7ac8a4', b: '#f0f6c4', neck: 0.62, frill: 0, headR: [0.32, 0.33, 0.29], snout: [0.24, 0.24, 0.16], eye: 0.085, body: [[-0.24, 0.42, 0.7], [0.2, 0.46, 0.55], [-0.08, 0.5, 0.36]].map(([x, y, z]) => o(x, y, z, 0.1, '#4fa884')) }), { k: 0.95 }),
  plateback: F('Clatter, clatter!', () => dino({ c: '#f08a5a', spine: '#5fb8d8', frill: 0, headR: [0.36, 0.35, 0.32], snout: [0.25, 0.28, 0.17], body: many(6, (i) => [{ m: 'spike', p: [[-0.62, -0.42, 0, 0, 0.42, 0.62][i], [0.3, 0.26, 0.24, 0.3, 0.26, 0.3][i], [0.72, 1.12, 1.52, 1.3, 1.12, 0.72][i]], s: [0.2, 0.06, 0.24], c: i % 2 ? '#5fb8d8' : '#8fd8ee', mat: S, turn: [1, [-1.1, -0.6, 0, 0, 0.6, 1.1][i]] }]), tail: [...chain([[0.05, 0.12, -0.04], [0.2, 0.24, -0.1], [0.38, 0.32, -0.13], [0.55, 0.36, -0.1], [0.7, 0.36, 0]], 0.22, 0.08, '#f08a5a'), ...[[0.56, 0.12, -0.4], [0.72, 0.2, 0.3]].map(([x, z, a]) => spike(x, 0.36, z, 0.05, 0.15, '#fff3dc', G, [1, a]))] })),
  flyer: F('Skraaa!', () => { const c = '#b07ae0', q = dino({ c, spine: '#ffb43a', frill: 0, headR: [0.34, 0.34, 0.31], snout: [0.13, 0.1, 0.1], head: [spike(0, -0.56, 0.2, [0.13, 0.11], 0.34, '#ffb43a', G, nose(-0.05)), spike(0, 0.36, 0.62, [0.08, 0.12], 0.32, '#ffb43a', G, [0, -0.95])], tail: [spike(0, 0.12, 0, 0.09, 0.2, c, S, [0, -1.4])] }); const wing = (s) => ({ at: [s * 0.34, 0, 0.8], parts: [o(s * 0.4, 0.06, -0.06, [0.46, 0.05, 0.24], '#d9b3f6', S, { turn: [1, s * 0.25] }), rod(s * 0.4, 0, 0.12, 0.05, 0.42, c, S, [1, Math.PI / 2 + s * 0.25]), o(s * 0.8, 0, -0.12, [0.16, 0.05, 0.24], '#d9b3f6', S, { turn: [1, -s * 0.4] })] }); return { ...q, armL: wing(-1), armR: wing(1) }; }, { k: 0.95, arm: 0.3 }),
  duckbill: F('Toooot!', () => dino({ c: '#4fc0b8', b: '#fff0c4', spine: '#ff7ab0', frill: 5, snout: [0.24, 0.24, 0.14], head: [o(0, -0.56, 0.18, [0.26, 0.14, 0.07], '#ffb43a', G), ...chain([[0, 0.1, 0.7], [0, 0.26, 0.86], [0, 0.44, 0.96]], 0.15, 0.09, '#ff7ab0')] })),
  raptor: F('Chirp chirp!', () => dino({ c: '#ff7a6a', b: '#ffe6c4', spine: '#5a5fd0', snout: [0.24, 0.36, 0.16], headR: [0.36, 0.36, 0.32], teeth: true, arms: 0.2, head: [-0.3, 0, 0.3].map((a) => o(Math.sin(a) * 0.12, 0.2, 0.74, [0.06, 0.1, 0.22], '#5a5fd0', S, { turn: [0, -0.8] })), body: both((s) => [o(s * 0.44, 0.1, 0.5, [0.05, 0.16, 0.2], '#5a5fd0')]) }), { k: 0.94 }),
  egg: F('Peep! Crack!', () => ({ body: { at: [0, 0, 0], parts: [big(0, 0, 0.44, [0.52, 0.5, 0.46], '#fff3dc', G), ...many(8, (i) => { const a = (i / 8) * TAU; return [spike(Math.sin(a) * 0.45, Math.cos(a) * 0.43, 0.74, [0.17, 0.09], 0.14, '#fff3dc', G, null), ...(i % 2 ? [o(Math.sin(a) * 0.5, Math.cos(a) * 0.48, 0.42 + (i % 4) * 0.07, 0.08, i % 4 === 1 ? '#7ac8a4' : '#ffb43a')] : [])]; })] }, head: { at: [0, 0, 0.72], parts: [big(0, 0, 0.32, [0.4, 0.38, 0.38], '#8ad46a'), o(0, -0.3, 0.24, [0.26, 0.2, 0.17], '#8ad46a'), ...eyes(0.2, -0.29, 0.46, 0.1), ...mouth(-0.48, 0.18, 0.08), ...blush(0.3, -0.27, 0.26, 0.065), o(0.04, 0.02, 0.72, [0.3, 0.28, 0.14], '#fff3dc', G), ...many(6, (i) => { const a = (i / 6) * TAU; return [spike(0.04 + Math.sin(a) * 0.25, Math.cos(a) * 0.23, 0.63, [0.12, 0.07], 0.09, '#fff3dc', G, [0, Math.PI])]; })] }, armL: { at: [-0.34, -0.24, 0.8], parts: [o(-0.08, -0.08, 0.05, [0.09, 0.09, 0.15], '#8ad46a')] }, armR: { at: [0.34, -0.24, 0.8], parts: [o(0.08, -0.08, 0.05, [0.09, 0.09, 0.15], '#8ad46a')] }, tail: NONE })),
  // snow
  penguin: F('Waddle waddle!', () => { const q = bird({ c: '#33406b', b: '#ffffff', wing: '#33406b', bodyR: [0.44, 0.4, 0.52], headR: 0.38, bill: 0.14, tail: [], head: [o(0, -0.13, 0.17, [0.3, 0.28, 0.26], '#ffffff'), ...eyes(0.15, -0.39, 0.27, 0.075), ...blush(0.24, -0.35, 0.12, 0.06)] }); q.head.at = [0, -0.02, 0.98]; q.body.parts.push(o(0, -0.02, 0.98, [0.33, 0.33, 0.09], '#ff5a5a')); return q; }),
  seal: F('Arf arf!', () => ({ body: { at: [0, 0, 0], parts: [big(0, 0.2, 0.36, [0.5, 0.66, 0.36], '#b9c4da'), o(0, -0.18, 0.42, [0.36, 0.38, 0.4], '#dfe6f4')] }, head: { at: [0, -0.18, 0.7], parts: [big(0, 0, 0.3, [0.44, 0.41, 0.4], '#b9c4da'), ...both((s) => [o(s * 0.1, -0.38, 0.2, [0.14, 0.1, 0.11], '#f4f7fd')]), wee(0, -0.47, 0.27, [0.075, 0.05, 0.055], INK, G), ...eyes(0.2, -0.33, 0.38, 0.1), ...mouth(-0.42, 0.1)] }, armL: { at: [-0.4, -0.1, 0.34], parts: [o(-0.14, -0.04, -0.12, [0.2, 0.13, 0.08], '#9aa8c4', S, { turn: [1, -0.5] })] }, armR: { at: [0.4, -0.1, 0.34], parts: [o(0.14, -0.04, -0.12, [0.2, 0.13, 0.08], '#9aa8c4', S, { turn: [1, 0.5] })] }, tail: { at: [0, 0.8, 0.32], parts: both((s) => [o(s * 0.14, 0.12, 0.06, [0.14, 0.2, 0.06], '#9aa8c4', S, { turn: [2, -s * 0.5] })]) } })),
  bunny: F('Hop hop!', () => pet({ c: '#ffffff', b: '#ffffff', ears: 'long', tail: 'fluff', tailC: '#ffffff', e: '#ffc4d2', body: [o(0, -0.02, 0.92, [0.37, 0.35, 0.1], '#5ab0f0'), o(0.2, -0.34, 0.76, [0.09, 0.07, 0.18], '#5ab0f0')] }), { k: 0.95 }),
  husky: F('Arooo!', () => pet({ c: '#7a8bb0', b: '#ffffff', ears: 'perky', n: INK, tail: 'husky', d: '#ffffff', paw: '#ffffff', eye: 0.088, look: (x, y, z, r) => eyes(x, y, z, r, '#2f6fd0'), head: [...both((s) => [o(s * 0.24, -0.27, 0.24, [0.24, 0.17, 0.2], '#ffffff'), o(s * 0.14, -0.39, 0.56, [0.09, 0.06, 0.06], '#ffffff')])] })),
  reindeer: F('Jingle jingle!', () => pet({ c: '#b0764a', b: '#f2dcc0', face: '#e8c49c', n: '#ff4b3a', ears: 'side', tail: 'fluff', tailC: '#fff3e0', paw: '#6b4430', snout: [0.24, 0.19, 0.18], head: [...antlers('#7a5236'), wee(0, -0.63, 0.3, 0.1, '#ff4b3a', G)], body: [o(0, -0.02, 0.9, [0.38, 0.35, 0.09], '#e8453c'), wee(0, -0.4, 0.8, 0.08, '#ffd23f', G)] }), { k: 1.05 }),
  snowowl: F('Hoo hoo!', () => owl('#f6f9ff', '#ffffff', '#dfe8f8', '#a4b4d0')),
  polarbear: F('Grrr, hug!', () => pet({ c: '#fdfdff', b: '#ffffff', face: '#ffffff', n: INK, ears: 'round', e: '#d2dcf0', tail: 'fluff', tailC: '#fdfdff', snout: [0.24, 0.18, 0.17], bodyR: [0.48, 0.42, 0.5], body: [o(0, -0.02, 0.91, [0.4, 0.37, 0.1], '#ff5a5a'), o(-0.2, -0.36, 0.74, [0.1, 0.07, 0.19], '#ff5a5a')] }), { k: 1.05 }),
  goat: F('Meh-eh-eh!', () => pet({ c: '#f2efe8', b: '#ffffff', face: '#ffffff', n: '#c98f8f', ears: 'side', tail: 'fluff', tailC: '#ffffff', paw: '#6b5a50', snout: [0.21, 0.2, 0.17], headR: [0.45, 0.43, 0.46], head: [...both((s) => chain([[s * 0.17, 0.04, 0.84], [s * 0.21, 0.16, 0.98], [s * 0.24, 0.32, 1.02], [s * 0.26, 0.44, 0.94]], 0.09, 0.05, '#b8a184')), spike(0, -0.42, -0.02, 0.09, 0.14, '#ffffff', S, [0, Math.PI])] })),
  wolf: F('Awooo!', () => pet({ c: '#6f7f9e', b: '#dfe6f2', ears: 'fox', d: '#4a5574', n: INK, tail: 'fox', tailC: '#6f7f9e', snout: [0.23, 0.21, 0.15], look: (x, y, z, r) => eyes(x, y, z, r, '#3a3f5c'), head: both((s) => [o(s * 0.36, -0.2, 0.2, [0.17, 0.14, 0.17], '#dfe6f2')]) })),
  // space
  alien: F('Beep boop! Hello!', () => ({ ...pet({ c: '#7be05a', b: '#c4f6a4', ears: 'none', tail: 'none', snout: null, headR: [0.56, 0.44, 0.5], look: () => [], head: [...both((s) => [o(s * 0.22, -0.36, 0.38, [0.16, 0.09, 0.21], INK, G, { turn: [1, s * 0.3] }), wee(s * 0.22 + 0.05, -0.46, 0.48, 0.045, '#ffffff', GL), rod(s * 0.2, 0, 0.94, 0.03, 0.14, '#7be05a', S, [1, s * 0.4]), o(s * 0.28, 0, 1.1, 0.1, '#ff6bd6', G)]), ...mouth(-0.42, 0.1, 0.08)] }) })),
  robot: F('Bleep! Thank you!', () => bot('#a9bce4', '#8fa4d0', '#ff5a4a', '#38e8ff')),
  unicorn: F('Neigh! Sparkle!', () => pet({ c: '#ffffff', b: '#fff2fa', face: '#ffe0ee', n: '#ff9db4', e: '#ffc4e0', ears: 'horse', tail: 'none', paw: '#e8d8ff', snout: [0.21, 0.23, 0.18], headR: [0.44, 0.44, 0.48], head: [spike(0, -0.2, 1, 0.09, 0.26, '#ffd23f', G, [0, 0.3]), ...['#ff7ac0', '#ffb43a', '#6fd05a', '#5ab0f0', '#b07ae0'].map((c, i) => o(0.05, -0.1 + i * 0.13, 0.86 - i * i * 0.03, [0.11, 0.12, 0.15], c))], body: ['#ff7ac0', '#5ab0f0', '#b07ae0'].map((c, i) => o((i - 1) * 0.1, 0.52, 0.34, [0.09, 0.12, 0.3], c)) }), { k: 1.05 }),
  moonmouse: F('Squeak! To the moon!', () => { const s = suit('#5b8cff'); return pet({ c: '#e8c48a', b: '#fff3dc', ears: 'mouse', tail: 'rat', tailC: '#ffb3c4', paw: '#eef2fb', ...s }); }, { k: 0.9 }),
  threeeye: F('Blip blop blup!', () => ({ body: { at: [0, 0, 0], parts: [big(0, 0, 0.62, [0.56, 0.48, 0.62], '#b07ae0', G), o(0, -0.16, 0.42, [0.4, 0.36, 0.36], '#d9b3f6'), ...[-1, 0, 1].map((i) => o(i * 0.27, -0.12, 0.08, [0.16, 0.2, 0.1], '#8a55c0')), ...mouth(-0.48, 0.6, 0.13)] }, head: { at: [0, 0, 1.1], parts: [-1, 0, 1].flatMap((i) => [rod(i * 0.22, 0, 0.14 + (i ? 0 : 0.1), 0.05, 0.16, '#b07ae0', S, [1, i * 0.35]), o(i * 0.3, -0.02, 0.36 + (i ? 0 : 0.14), 0.18, '#ffffff', G), o(i * 0.3, -0.16, 0.36 + (i ? 0 : 0.14), [0.09, 0.05, 0.11], INK, G), wee(i * 0.3 + 0.03, -0.21, 0.41 + (i ? 0 : 0.14), 0.03, '#ffffff', GL)]) }, armL: { at: [-0.5, -0.04, 0.8], parts: chain([[-0.08, -0.04, -0.06], [-0.16, -0.06, -0.18], [-0.2, -0.08, -0.32]], 0.09, 0.08, '#b07ae0') }, armR: { at: [0.5, -0.04, 0.8], parts: chain([[0.08, -0.04, -0.06], [0.16, -0.06, -0.18], [0.2, -0.08, -0.32]], 0.09, 0.08, '#b07ae0') }, tail: NONE })),
  rover: F('Bzzz! Rolling, rolling!', () => ({ body: { at: [0, 0, 0], parts: [box(0, 0.05, 0.5, [0.5, 0.46, 0.17], '#ffb43a'), box(0, 0.05, 0.69, [0.42, 0.38, 0.03], '#3a3f7a'), ...both((s) => [-1, 0, 1].flatMap((i) => [{ m: 'rod', p: [s * 0.56, 0.05 + i * 0.36, 0.22], s: [0.2, 0.2, 0.08], c: '#3f4560', mat: S, turn: [1, Math.PI / 2] }, { m: 'peg', p: [s * 0.6, 0.05 + i * 0.36, 0.22], s: [0.1, 0.1, 0.08], c: '#e9edf6', mat: G, turn: [1, Math.PI / 2] }])), rod(0.36, 0.34, 0.95, 0.03, 0.26, '#e9edf6', MT), o(0.36, 0.34, 1.24, 0.08, '#ff5a4a', G)] }, head: { at: [0, -0.16, 0.72], parts: [rod(0, 0, 0.14, 0.07, 0.17, '#e9edf6', MT), box(0, 0, 0.46, [0.34, 0.2, 0.18], '#eef2fb'), ...goggles(0.16, -0.2, 0.47, 0.14)] }, armL: { at: [-0.5, -0.3, 0.56], parts: [rod(-0.06, -0.06, 0, 0.05, 0.15, '#8fa4d0', MT, [1, 0.8]), o(-0.18, -0.1, -0.02, 0.1, '#ff5a4a', G)] }, armR: { at: [0.5, -0.3, 0.56], parts: [rod(0.06, -0.06, 0, 0.05, 0.15, '#8fa4d0', MT, [1, -0.8]), o(0.18, -0.1, -0.02, 0.1, '#ff5a4a', G)] }, tail: NONE })),
  spacedog: F('Woof! Blast off!', () => { const s = suit('#ff5a4a'); return pet({ c: '#fff3e0', ears: 'flop', earC: '#8a5a3a', n: INK, tail: 'none', paw: '#eef2fb', ...s, head: [...s.head, o(-0.2, -0.3, 0.5, [0.19, 0.17, 0.2], '#8a5a3a'), ...eyes(0.21, -0.435, 0.42, 0.092).slice(0, 2)] }); }),
  spacemonkey: F('Ooh ooh! Rocket!', () => { const q = FRIENDS.monkey.make(), s = suit('#37b54a'); q.body.parts.push(...s.body); q.head.parts.push(...s.head); for (const a of [q.armL, q.armR]) a.parts = a.parts.map((p) => ({ ...p, c: '#eef2fb' })); return q; }),
  star: F('Twinkle, twinkle!', () => ({ body: { at: [0, 0, 0.85], parts: [{ m: 'star', p: [0, 0, 0], s: [0.86, 0.86, 0.9], c: '#ffd84a', mat: G }, ...eyes(0.17, -0.27, 0.1, 0.1), ...blush(0.33, -0.24, -0.06), ...many(5, (i) => [wee((i - 2) * 0.065, -0.27, -0.09 + (i - 2) ** 2 * 0.013, 0.028, '#a5682a')])] }, head: NONE, armL: NONE, armR: NONE, tail: NONE }), { float: true, spin: true }),
  // numbers
  spots1: F('One spot!', () => ladybird(1, '#ff4b3a'), { arm: 0.62 }), spots2: F('Two spots!', () => ladybird(2, '#ff8a2a'), { arm: 0.62 }), spots3: F('Three spots!', () => ladybird(3, '#ffc53a'), { arm: 0.62 }),
  spots4: F('Four spots!', () => ladybird(4, '#5fc46a'), { arm: 0.62 }), spots7: F('Seven spots!', () => ladybird(7, '#5ab0f0'), { arm: 0.62 }), spots10: F('Ten spots!', () => ladybird(10, '#ff7ac0'), { arm: 0.62 }),
  starfish: F('Five arms!', () => ({ body: { at: [0, 0, 0.82], parts: [...many(5, (i) => { const a = (i / 5) * TAU; return [0, 1, 2].map((j) => o(Math.sin(a) * (0.3 + j * 0.2), 0, Math.cos(a) * (0.3 + j * 0.2), [0.24 - j * 0.045, 0.2 - j * 0.03, 0.24 - j * 0.045], j === 2 ? '#ffc48a' : '#ff8a5a')); }), big(0, -0.02, 0, [0.38, 0.26, 0.38], '#ff8a5a'), ...eyes(0.14, -0.25, 0.08, 0.09), ...blush(0.26, -0.22, -0.06, 0.06), ...mouth(-0.27, -0.09, 0.07)] }, head: NONE, armL: NONE, armR: NONE, tail: NONE })),
  ant: F('Six legs! Tap tap tap!', () => ({ body: { at: [0, 0, 0], parts: [big(0, 0.56, 0.62, [0.4, 0.46, 0.4], '#c4553a', G), o(0, 0.02, 0.56, [0.26, 0.28, 0.25], '#d9663f', G), ...both((s) => [-1, 0, 1].flatMap((i) => [rod(s * 0.42, 0.06 + i * 0.24, 0.52, 0.05, 0.24, '#8a3a28', S, [1, s * 1.15]), rod(s * 0.68, 0.06 + i * 0.3, 0.26, 0.05, 0.27, '#8a3a28', S, [1, -s * 0.25]), o(s * 0.75, 0.0 + i * 0.3, 0.05, [0.1, 0.13, 0.06], '#ffd23f', G)]))] }, head: { at: [0, -0.26, 0.66], parts: [big(0, -0.06, 0.2, [0.38, 0.35, 0.34], '#d9663f', G), ...goggles(0.16, -0.36, 0.27, 0.13), ...mouth(-0.4, 0.07, 0.07), ...both((s) => [rod(s * 0.16, -0.1, 0.6, 0.028, 0.16, '#8a3a28', S, [1, s * 0.4]), o(s * 0.23, -0.1, 0.78, 0.07, '#ffd23f', G)])] }, armL: NONE, armR: NONE, tail: NONE })),
  octopus: F('Eight arms! Wave them all!', () => ({ body: { at: [0, 0, 0], parts: many(8, (i) => { const a = ((i + 0.5) / 8) * TAU; return [0, 1, 2, 3].map((j) => { const q = 0.3 + j * 0.17; return o(Math.sin(a) * q * 1.05, Math.cos(a) * q * 0.8, [0.34, 0.16, 0.1, 0.17][j], 0.145 - j * 0.02, j === 3 ? '#ffb8d6' : '#ff6fa8'); }); }) }, head: { at: [0, 0, 0.42], parts: [big(0, 0, 0.42, [0.54, 0.48, 0.56], '#ff6fa8'), ...eyes(0.2, -0.43, 0.4, 0.11), ...blush(0.36, -0.36, 0.22), ...mouth(-0.47, 0.2, 0.08), ...[[-0.24, 0.8], [0.2, 0.88], [0.32, 0.66]].map(([x, z]) => o(x, -0.14, z, 0.075, '#ffb8d6'))] }, armL: NONE, armR: NONE, tail: NONE })),
};
FRIENDS.beep = F('Beep beep!', () => bot('#ffd23f', '#ff9a3c', '#2f8fff', '#5ff0ff')); // (nobody to rescue: Beep is the robot who plays with you)
const made = new Map();
export function folk(name) {
  if (!made.has(name)) { const q = (FRIENDS[name] || FRIENDS.kitten).make(); made.set(name, q); }
  return made.get(name);
}

/* ---------- showing them ---------- */
const P0 = new Float64Array(12), FR = {}, LITE = { orb: 'blob', rod: 'peg', ball: 'orb' };
const far = (b) => (b.far ||= b.parts.map((e) => (LITE[e.m] ? { ...e, m: LITE[e.m] } : e)));
const frameOf = (P) => Object.assign(FR, { x: P[0], y: P[1], z: P[2], rx: P[3], ry: P[4], rz: P[5], tx: P[6], ty: P[7], tz: P[8], nx: P[9], ny: P[10], nz: P[11] });
/** A pose: at a place, looking towards the angle `a` (clockwise from north, as in Math.atan2(x, y)). */
export function stand(P, x, y, z, a) { const s = Math.sin(a), c = Math.cos(a); P[0] = x; P[1] = y; P[2] = z; P[3] = -c; P[4] = s; P[5] = 0; P[6] = -s; P[7] = -c; P[8] = 0; P[9] = 0; P[10] = 0; P[11] = 1; return P; }
const Q = new Float64Array(12);
/**
 * Adds a friend. P: where they stand (see stand); move: t, wave (both arms up), dance, jump (0 to 1: how high just now),
 * look (turns the head, in radians); solid: they never thin out (as what is in front of the ball does); dark: all of it in
 * this colour (somebody who is still lost); lite: with fewer corners (for far off).
 */
export function drawFriend(d, name, P, k = 1, { t = 0, wave = 0, dance = 0, look = 0, jump = 0, solid = false, dark = null, lite = false } = {}) {
  const f = FRIENDS[name] || FRIENDS.kitten, reach = f.arm ?? (f.float ? 0.35 : 1), q = folk(name), s = k * f.k, glow = solid ? 0.11 : 0, beat = t * 7.2, hop = dance * Math.abs(Math.sin(beat)) + jump, sway = dance * Math.sin(beat) * 0.16, breathe = 1 + Math.sin(t * 2.6) * 0.012 * (1 - dance);
  P0.set(P);
  // a hop, a sway, and a bit flatter where they land
  const flat = 1 - dance * 0.12 * (1 - Math.min(1, hop * 2)), high = (hop * 0.42 + (f.float ? 0.16 + Math.sin(t * 2.1) * 0.08 : 0)) * s;
  P0[0] += P0[9] * high; P0[1] += P0[10] * high; P0[2] += P0[11] * high;
  lean(P0, sway + (f.float ? Math.sin(t * 1.6) * 0.06 : 0));
  if (f.spin && dance) spinUp(P0, Math.sin(beat * 0.5) * 0.5 * dance);
  for (let i = 0; i < 3; i++) { P0[9 + i] *= flat * breathe; P0[3 + i] *= 2 - flat * breathe; }
  const bone = (b, turn) => { if (!b.parts.length) return; setPose(Q, frameOf(P0), b.at[0] * s, b.at[1] * s, b.at[2] * s); turn?.(Q); for (const e of lite ? far(b) : b.parts) d.add(Q, e, s, dark, glow); };
  bone(q.body);
  bone(q.head, (o) => { spinUp(o, look); lean(o, dance * Math.sin(beat + 0.7) * 0.13 + Math.sin(t * 1.3) * 0.03); nod(o, dance * Math.cos(beat * 2) * 0.05); });
  const up = Math.max(wave, dance * 0.9), arm = up * (2.2 + Math.sin(t * 11) * 0.35) * reach;
  bone(q.armL, (o) => lean(o, -arm)); bone(q.armR, (o) => lean(o, up ? up * (2.2 + Math.sin(t * 11 + 1.2) * 0.35) * reach : 0));
  bone(q.tail, (o) => spinUp(o, Math.sin(t * (4 + 6 * Math.max(wave, dance))) * 0.3));
}
/** How high they are, at size 1. */
export const tallOf = (name) => (FRIENDS[name]?.k || 1) * ({ goose: 2.1, flamingo: 2.1, longneck: 2.2, bunny: 2.4, bunny2: 2.4, reindeer: 2.3, fish: 1.35, whale: 1.7, dolphin: 1.4, crab: 1.35, seal: 1.4, star: 1.75, chick: 1.5, egg: 1.6, rover: 1.5, ant: 1.6 }[name] || 1.85);
