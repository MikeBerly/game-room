/*
 * hop3-runners.js — who runs in Fruit Hop: my own character (a drawing, like a paper puppet), Pip, Captain Kiwi, Sprout, Bea
 * and Rocky (from the first Fruit Hop, now in 3D), and every animal that got its smoothie (rescue3-friends.js, on two feet).
 *
 *   RUNNERS                          { id, name, about, need: coins, order: whose smoothie it takes, pitch: how it says ow, move }
 *   MOVES                            what they can do that the others can't
 *   drawRunner(d, id, P, move)       P: where the feet are, looking the way they run (stand() in rescue3-friends.js)
 *     move: { t, step (how far they ran, in steps), air, up (1 going up, -1 down), sit, hold (hanging on to something),
 *             wave, dance, dizzy, k (how big), pic (my own character: the name of the picture, how wide it is) }
 */
import { MAT, nod, lean, spinUp } from './roll3-things.js';
import { orb, rod, spike, box } from './hop3-land.js';
import { ball, wee, eyes, smile, blush, both, many, nose, bone, INK, TAU } from './hop3-looks.js';
import { drawFriend, folk, tallOf } from './rescue3-friends.js';
import { LEVELS } from './hop3-orders.js';
import { NUMBERS } from './hop3-numbers.js';

const { gloss: G, soft: S, wood: W, metal: MT, glow: GL } = MAT;
const PITCH = { kitten: 1.4, duck: 1.35, piglet: 1.3, crab: 1.45, otter: 1.2, turtle: 0.85, monkey: 1.25, sloth: 0.75, parrot: 1.5, trex: 0.7, raptor: 1.1, longneck: 0.65, penguin: 1.3, polarbear: 0.7, husky: 0.95, cat: 1.3, owl: 1.1, tiger: 0.8, flamingo: 1.25, snowowl: 1.15, unicorn: 1.2, robot: 0.9, wolf: 0.8, lion: 0.7, frog: 1.2, spots10: 1.45, fox: 1.15, spacedog: 1, ant: 1.5, bunny: 1.4, elephant: 0.65, starfish: 1.3, moonmouse: 1.5, octopus: 0.9, alien: 1.35, threehorn: 0.7 };
const NAMES = { trex: 'T. rex', polarbear: 'Polar bear', snowowl: 'Snowy owl', longneck: 'Long neck', spots10: 'Ten Spots', spacedog: 'Space dog', moonmouse: 'Moon mouse', threehorn: 'Triceratops' };
export const nameOf = (id) => NAMES[id] || id[0].toUpperCase() + id.slice(1);
export const RUNNERS = [
  { id: 'me', name: 'Me!', about: 'My character', pitch: 1.1 },
  { id: 'pip', name: 'Pip', about: 'Orchard kid', pitch: 1 },
  { id: 'kiwi', name: 'Captain Kiwi', about: 'Flying goggles', pitch: 1.25, need: 40 },
  { id: 'sprout', name: 'Sprout', about: 'A walking acorn', pitch: 1.12, need: 120 },
  { id: 'bea', name: 'Bea', about: 'Bee knight', pitch: 1.4, need: 220 },
  { id: 'rocky', name: 'Rocky', about: 'Spin-jumping raccoon', pitch: 0.85, need: 330 },
  ...[...LEVELS, ...NUMBERS].map((l) => ({ id: l.who, name: nameOf(l.who), about: l.name, pitch: PITCH[l.who] || 1, order: l.id })),
];
/** What each can do (hop3-sim.js says how it works). Not in the long run: there everybody is the same, so that the flags are fair. */
export const MOVES = {
  glide: { em: '🎈', name: 'Glides', say: 'Tap once more in the air, and off you glide!', who: ['kiwi', 'parrot', 'owl', 'flamingo', 'snowowl', 'spots10', 'spacedog'] },
  stomp: { em: '💥', name: 'Stomps', say: 'Stomps right through pineapples and everything spiky!', who: ['trex', 'longneck', 'polarbear', 'lion', 'elephant', 'threehorn', 'ant'] },
  spring: { em: '⤴️', name: 'Jumps high', say: 'Jumps much higher than the others!', who: ['pip', 'kitten', 'raptor', 'cat', 'tiger', 'wolf', 'frog', 'bunny'] },
  swim: { em: '💦', name: 'Swims', say: 'Fall in the water? No problem: out again like a dolphin!', who: ['duck', 'crab', 'otter', 'penguin', 'octopus', 'starfish'] },
  swing: { em: '🌿', name: 'Swings', say: 'Swings over every hole on a vine!', who: ['monkey', 'sloth'] },
  magnet: { em: '🧲', name: 'Magnet', say: 'Coins and golden apples come flying!', who: ['me', 'rocky', 'piglet', 'husky', 'unicorn', 'robot', 'fox', 'moonmouse'] },
  shell: { em: '🛡️', name: 'Shell', say: 'Rolls up when you bump into something: that doesn\u2019t hurt!', who: ['sprout', 'bea', 'turtle', 'alien'] },
};
for (const [id, m] of Object.entries(MOVES)) for (const w of m.who) { const q = RUNNERS.find((o) => o.id === w); if (q) q.move = id; }
export const moveOf = (id) => RUNNERS.find((r) => r.id === id)?.move || null;
export const runnerById = Object.fromEntries(RUNNERS.map((r) => [r.id, r]));

/* ---------- the five from the orchard ---------- */
const boot = (c, r = 0.09) => [orb(0, -0.05, -0.31, [r, r * 1.45, r * 0.8], c, G)];
const leg = (c, foot, r = 0.075) => [rod(0, 0, -0.14, r, 0.15, c, S), ...boot(foot, r * 1.25)];
const MADE = {
  pip: {
    k: 0.92, hip: [0.12, 0, 0.36], leg: leg('#3f6fd6', '#7a4a2a'), sh: [0.24, 0, 0.84], arm: [orb(0.05, 0, -0.1, [0.085, 0.085, 0.17], '#ffd23f', S), orb(0.08, 0, -0.29, 0.075, '#f6c79c', S)],
    body: [ball(0, 0, 0.58, [0.25, 0.22, 0.27], '#3f6fd6', S), ball(0, 0, 0.8, [0.235, 0.2, 0.17], '#ffd23f', S), box(0, -0.17, 0.74, 0.13, 0.05, 0.11, '#3f6fd6', S), ...both((s) => [box(s * 0.11, -0.13, 0.88, 0.028, 0.08, 0.09, '#3f6fd6', S), wee(s * 0.1, -0.22, 0.81, 0.024, '#ffe27a')])],
    neck: [0, 0, 1.0], head: [ball(0, 0, 0.2, [0.3, 0.29, 0.29], '#f6c79c', S), ball(0, 0.08, 0.24, [0.31, 0.25, 0.27], '#7a4a2a', S), ...eyes(-0.27, 0.2, 0.11, 0.058), ...smile(-0.285, 0.08, 0.05), ...blush(-0.26, 0.1, 0.19), ball(0, 0, 0.4, [0.47, 0.45, 0.035], '#f0cd6a', S), ball(0, 0, 0.45, [0.28, 0.27, 0.19], '#f7da82', S), rod(0, 0, 0.45, 0.285, 0.04, '#e8503f', S)],
  },
  kiwi: {
    k: 0.95, hip: [0.12, 0.02, 0.42], leg: [rod(0, 0, -0.18, 0.035, 0.2, '#f0983c', G), ...[-1, 0, 1].map((i) => orb(i * 0.055, -0.07, -0.385, [0.03, 0.1, 0.028], '#f0983c', G))], sh: [0.33, 0.02, 0.8], arm: [orb(0.02, 0.05, -0.1, [0.055, 0.16, 0.19], '#6b4226', S)],
    body: [ball(0, 0.06, 0.72, [0.34, 0.42, 0.35], '#8a5a38', S), orb(0, -0.12, 0.64, [0.25, 0.28, 0.25], '#b07d52', S), ...many(6, (i) => [wee(((i % 3) - 1) * 0.17, 0.32, 0.6 + Math.floor(i / 3) * 0.2, [0.03, 0.05, 0.07], '#6b4226', S)])],
    neck: [0, -0.2, 0.98], head: [ball(0, 0, 0.12, [0.24, 0.24, 0.23], '#8a5a38', S), spike(0, -0.42, 0.06, 0.05, 0.24, '#f2c48a', G, nose(-0.12)), rod(0, 0.02, 0.16, 0.25, 0.028, '#4a5068', S), ...both((s) => [{ m: 'cyl', p: [s * 0.115, -0.2, 0.16], s: [0.11, 0.11, 0.05], c: '#5a6078', mat: MT, turn: [0, Math.PI / 2] }, orb(s * 0.115, -0.235, 0.16, [0.085, 0.035, 0.085], '#dff2ff', G), orb(s * 0.108, -0.262, 0.155, [0.042, 0.02, 0.05], INK, G), wee(s * 0.108 + 0.02, -0.28, 0.18, 0.016, '#ffffff', GL)])],
    tail: { at: [0, 0.02, 0.95], parts: [rod(0, -0.12, -0.02, 0.2, 0.05, '#e8503f', S), ...[0, 1, 2].map((i) => box(0.05, 0.16 + i * 0.17, 0.0 - i * 0.015, 0.075, 0.09, 0.022, i % 2 ? '#d1412f' : '#e8503f', S, [0, Math.sin(i * 1.4) * 0.25]))], flap: 0.22 },
  },
  sprout: {
    k: 1, hip: [0.11, 0, 0.36], leg: [rod(0, 0, -0.14, 0.035, 0.17, '#6b4320', W), ...boot('#6b4320', 0.075)], sh: [0.31, 0, 0.74], arm: [rod(0.03, 0, -0.12, 0.03, 0.14, '#6b4320', W), wee(0.03, 0, -0.27, 0.05, '#6b4320', S)],
    body: [ball(0, 0, 0.64, [0.33, 0.32, 0.36], '#d0924f', G), spike(0, 0, 0.27, 0.07, 0.07, '#b57838', G, [1, Math.PI]), ...eyes(-0.3, 0.72, 0.12, 0.062), ...smile(-0.315, 0.58, 0.052), ...blush(-0.29, 0.62, 0.2)],
    neck: [0, 0, 0.9], head: [ball(0, 0, 0.02, [0.41, 0.4, 0.13], '#7d4d22', S), ball(0, 0, 0.08, [0.36, 0.35, 0.2], '#8a5828', S), ...many(18, (i) => { const a = i * 2.4, r = 0.12 + (i / 18) * 0.24; return [wee(Math.sin(a) * r, Math.cos(a) * r, 0.27 - (r - 0.1) * 0.75, [0.05, 0.05, 0.028], i % 2 ? '#6b4018' : '#9c6732', S)]; }), rod(0, 0, 0.32, 0.03, 0.07, '#6b4320', W), orb(0.17, 0, 0.42, [0.19, 0.09, 0.045], '#57c24a', G, { turn: [1, -0.4] })],
  },
  bea: {
    k: 0.98, hip: [0.1, 0, 0.38], leg: [rod(0, 0, -0.15, 0.036, 0.17, INK, G), ...boot(INK, 0.075)], sh: [0.26, -0.06, 0.78], arm: [rod(0.03, 0, -0.1, 0.032, 0.12, INK, G), wee(0.03, 0, -0.23, 0.05, INK)],
    body: [ball(0, 0.08, 0.68, [0.3, 0.37, 0.3], '#ffd034', S), ...[-0.02, 0.22].map((y) => ball(0, y, 0.68, [0.312 - Math.abs(y - 0.05) * 0.2, 0.055, 0.312 - Math.abs(y - 0.05) * 0.2], INK, S)), spike(0, 0.5, 0.66, 0.06, 0.1, INK, G, [0, -Math.PI / 2])],
    neck: [0, -0.2, 0.92], head: [ball(0, 0, 0.12, [0.26, 0.25, 0.25], '#ffd034', S), ...eyes(-0.23, 0.12, 0.1, 0.055), ...smile(-0.245, 0.01, 0.045), ...blush(-0.225, 0.03, 0.17), ball(0, 0.02, 0.24, [0.285, 0.28, 0.18], '#c2cbdd', MT), rod(0, 0.02, 0.2, 0.292, 0.026, '#8f9ab4', MT), ...many(5, (i) => [orb(0, 0.02 + i * 0.07, 0.45 + Math.sin(i * 0.8) * 0.06, [0.045, 0.07, 0.07 - i * 0.006], '#ff5a4a', S)])],
    wings: [orb(0.16, 0.06, 0.16, [0.17, 0.045, 0.26], '#e8f7ff', G, { turn: [1, 0.55] })], back: [0, 0.14, 0.92],
    shield: [{ m: 'cyl', p: [0.06, -0.06, -0.14], s: [0.17, 0.17, 0.03], c: '#3f7fe0', mat: G, turn: [0, Math.PI / 2] }, { m: 'cyl', p: [0.06, -0.05, -0.14], s: [0.195, 0.195, 0.025], c: '#ffd23f', mat: G, turn: [0, Math.PI / 2] }, { m: 'star', p: [0.06, -0.1, -0.14], s: [0.1, 0.05, 0.1], c: '#ffe27a', mat: G }],
  },
  rocky: {
    k: 0.95, hip: [0.13, 0, 0.36], leg: leg('#7d8494', '#4a505e', 0.08), sh: [0.26, 0, 0.8], arm: [orb(0.05, 0, -0.1, [0.08, 0.08, 0.17], '#8f96a6', S), orb(0.08, 0, -0.27, 0.075, '#4a505e', S)],
    body: [ball(0, 0, 0.64, [0.29, 0.27, 0.33], '#8f96a6', S), orb(0, -0.12, 0.6, [0.2, 0.17, 0.25], '#e4e7ec', S)],
    neck: [0, -0.02, 0.98], head: [ball(0, 0, 0.18, [0.31, 0.28, 0.27], '#9aa1b0', S), ...both((s) => [orb(s * 0.115, -0.2, 0.2, [0.125, 0.09, 0.09], '#383e4c', S, { turn: [1, s * 0.25] }), orb(s * 0.11, -0.275, 0.2, [0.055, 0.03, 0.062], '#ffffff', G), orb(s * 0.105, -0.3, 0.197, [0.03, 0.02, 0.038], INK, G), spike(s * 0.2, 0.02, 0.45, [0.11, 0.07], 0.12, '#8f96a6', S, [1, s * 0.25]), spike(s * 0.2, -0.02, 0.44, [0.06, 0.04], 0.08, '#f2b8c0', S, [1, s * 0.25])].map((q) => (Array.isArray(q.s[0]) ? { ...q, s: [...q.s[0], q.s[2]] } : q))), orb(0, -0.26, 0.08, [0.14, 0.13, 0.095], '#f4f5f8', S), wee(0, -0.39, 0.12, 0.042, INK), ...smile(-0.36, 0.03, 0.04)],
    tail: { at: [0, 0.24, 0.5], parts: many(7, (i) => [orb(0, i * 0.115, Math.sin(i * 0.42) * 0.2, [0.13 - Math.abs(i - 3) * 0.012, 0.095, 0.13 - Math.abs(i - 3) * 0.012], i % 2 ? '#4a505e' : '#a4abba', S)]), flap: 0.16 },
  },
};
/* ---------- the animals: with feet of their own colour ---------- */
const feet = new Map();
function footOf(id) {
  if (!feet.has(id)) { const q = folk(id), b = q.body.parts[0], c = b?.c || '#ffb43f'; feet.set(id, { duck: '#ff9a3c', penguin: '#ff9a3c', owl: '#ffb43f', snowowl: '#ffb43f', parrot: '#5a5f78', flamingo: '#ff8fb8', crab: '#ff6b5a', robot: '#5a6382' }[id] || c); }
  return feet.get(id);
}
const FOOT = (c) => [orb(0, -0.05, 0, [0.12, 0.17, 0.085], c, S)];

const B = new Float64Array(12);
/** Turns a pose round a point that is `z` above its place. */
function about(P, z, f) { for (let i = 0; i < 3; i++) P[i] += P[9 + i] * z; f(P); for (let i = 0; i < 3; i++) P[i] -= P[9 + i] * z; }
/** The size that makes an animal as tall as the others. */
const kOf = (id) => Math.min(0.98, 1.5 / tallOf(id));

export function drawRunner(d, id, P, { t = 0, step = 0, still = 0, air = 0, up = 0, sit = 0, hold = 0, wave = 0, dance = 0, dizzy = 0, flip = 0, flat = 0, k = 1, pic = null, solid = true } = {}) {
  const w = step * Math.PI, glow = solid ? 0.11 : 0;
  B.set(P);
  if (flip) about(B, 0.62 * k, (o) => nod(o, -flip * TAU));
  // softer: longer on the way up, flatter when they land
  const long = 1 + (air ? up * 0.07 : 0) - flat * 0.26 + dance * Math.abs(Math.sin(t * 7)) * 0.06;
  for (let i = 0; i < 3; i++) { B[9 + i] *= long; B[3 + i] *= 2 - long; B[6 + i] *= 2 - long; }
  if (dizzy) lean(B, Math.sin(t * 9) * 0.16 * dizzy);
  if (dance) { lean(B, Math.sin(t * 7) * 0.14 * dance); B[2] += Math.abs(Math.sin(t * 7)) * 0.24 * dance; }
  const run = !air && !sit && !hold ? (1 - dance) * (1 - still) : 0, bob = run * Math.abs(Math.sin(w)) * 0.075;
  B[2] += bob * k - sit * (MADE[id] ? MADE[id].hip[2] * MADE[id].k : 0.16) * k; // (they sit on their bottom, not on their feet)
  if (id === 'me') return puppet(d, B, { t, w, run, air, up, k, pic, sit, hold });
  const own = MADE[id];
  if (!own) {
    const s = kOf(id) * k, c = FOOT(footOf(id));
    // feet that run under them
    for (const e of [-1, 1]) {
      const a = w + (e > 0 ? Math.PI : 0), y = run ? -Math.cos(a) * 0.3 : sit ? -0.3 : air ? e * 0.16 : 0, z = run ? Math.max(0, Math.sin(a)) * 0.2 : air || hold ? -0.02 : 0;
      bone(d, B, [e * 0.17, y, 0.07 + z], c, k, (o) => nod(o, run ? -Math.sin(a) * 0.5 : air ? -0.5 : 0), glow);
    }
    for (let i = 0; i < 3; i++) B[i] += B[9 + i] * 0.16 * k;
    nod(B, run * -0.12 + (air ? up * 0.1 : 0));
    drawFriend(d, id, B, s, { t, wave: Math.max(wave, hold, air ? 0.45 : 0), dance: 0, look: 0, solid });
    return undefined;
  }
  const s = own.k * k;
  nod(B, run * -0.14 + (air ? up * 0.1 : 0));
  // legs, arms, head
  for (const e of [-1, 1]) {
    const a = w + (e > 0 ? Math.PI : 0), q = own.hip;
    bone(d, B, [q[0] * e, q[1], q[2] + (run ? Math.max(0, Math.sin(a)) * 0.07 : 0)], own.leg, s, (o) => nod(o, sit ? 1.35 : run ? Math.cos(a) * 0.95 : air ? (up > 0 ? [0.75, -0.55][(e + 1) / 2] : [0.35, 0.1][(e + 1) / 2]) : hold ? 0.25 * Math.sin(t * 5 + e) : 0), glow);
  }
  bone(d, B, [0, 0, 0], own.body, s, null, glow);
  bone(d, B, own.neck, own.head, s, (o) => { nod(o, air ? up * 0.1 : Math.sin(w * 2) * 0.05 * run); lean(o, Math.sin(t * 1.4) * 0.03 + dance * Math.sin(t * 7 + 0.7) * 0.14); }, glow);
  const lift = Math.max(wave, hold, dance, air ? 0.62 : 0);
  for (const e of [-1, 1]) {
    const a = w + (e > 0 ? 0 : Math.PI);
    bone(d, B, [own.sh[0] * e, own.sh[1], own.sh[2]], e > 0 ? own.arm : flipped(own.arm), s, (o) => { if (lift) lean(o, e * lift * (2.35 + Math.sin(t * 12 + e) * 0.25 * (wave || dance ? 1 : 0.2))); else nod(o, run ? Math.cos(a) * 0.85 : 0.2); }, glow);
    if (own.shield && e < 0) bone(d, B, [own.sh[0] * e, own.sh[1], own.sh[2]], flipped(own.shield), s, (o) => { if (lift) lean(o, e * lift * 2.2); }, glow);
    if (own.wings) bone(d, B, own.back, e > 0 ? own.wings : flipped(own.wings), s, (o) => lean(o, e * Math.sin(t * (air ? 60 : 34)) * (air ? 0.5 : 0.28)), glow);
  }
  if (own.tail) bone(d, B, own.tail.at, own.tail.parts, s, (o) => { spinUp(o, Math.sin(t * 8 + w) * own.tail.flap); nod(o, -(air ? up * 0.5 : 0) + Math.sin(t * 6) * own.tail.flap * 0.5); }, glow);
  return undefined;
}
const twins = new Map();
/** The same parts for the other side. */
function flipped(l) { if (!twins.has(l)) twins.set(l, l.map((q) => ({ ...q, p: [-q.p[0], q.p[1], q.p[2]], ...(q.turn && q.turn[0] !== 0 ? { turn: [q.turn[0], -q.turn[1]] } : {}) }))); return twins.get(l); }

/** My own character: a drawing that hops along like a paper puppet, always turned towards you. */
function puppet(d, P, { t, w, run, air, up, k, pic, sit }) {
  if (!pic) return;
  const h = (pic.h || 1.62) * k, tilt = run * Math.sin(w) * 0.12 + (air ? up * 0.13 : 0), C = d.card || (d.card = new Float64Array(12)), wide = Math.hypot(P[3], P[4], P[5]), high = Math.hypot(P[9], P[10], P[11]);
  // (how far it is turned over, in a somersault)
  const over = Math.atan2(P[9], P[11]), c = Math.cos(over - tilt), s = Math.sin(over - tilt);
  C[0] = P[0]; C[1] = P[1]; C[2] = P[2] + (sit === 1 ? -0.1 : sit ? (h < 1.3 ? 0.3 : 0.12) : 0) + run * Math.abs(Math.sin(w)) * 0.05;
  C[3] = c * wide; C[4] = 0; C[5] = -s * wide; C[6] = 0; C[7] = 1; C[8] = 0; C[9] = s * high; C[10] = 0; C[11] = c * high;
  d.later.push({ pose: Float64Array.from(C), q: { m: 'pic', p: [0, 0, h / 2 - 0.03], s: [h / 2, 1, h / 2], c: '#ffffff', pic: pic.name, mat: MAT.pic }, glow: 0.3 + 0.04 * Math.sin(t) });
}
