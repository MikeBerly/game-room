/*
 * roll3-things.js — everything that stands, swings, spins, stomps or falls over on the 3D roads of Roll Along.
 *
 * Each kind takes (o, f, kit): what the level asked for, the road's directions where it stands, and the level's
 * colours and memory. It gives back:
 *   bodies  [{ pose(clock, run, out), shapes, look, bounce, kick, still, surf }] what the ball can touch, and how it
 *           looks. A pose is where its middle is, then its right, forward and up. `still`: it never moves
 *   deco    looks that never move and can't be touched (posts, arches); `reach`: how far from the middle it goes
 *   step(run, dt, ev), hit(run, contact, speed, ev), reset(run, s): its own rules, with what it has to remember in
 *           run.D (slots from kit.slot()), so a copy of a run is a copy of everything
 * Looks are lists of parts: { m: model, p: [x, y, z], s: half sizes, c: colour, mat, turn: [axis, angle], pic }.
 */
import { R, DEG, clamp, lerp, smooth, seeded } from './roll3-road.js';
import { G } from './roll3-sim.js';

/** How a surface is painted (the numbers are used in roll3-draw.js). */
export const MAT = { flat: 0, road: 1, ice: 2, boost: 3, belt: 4, magnet: 5, wood: 6, swirl: 7, metal: 8, gloss: 9, glow: 10, pic: 11, check: 12, hazard: 13, soft: 14, glass: 15, cloud: 19 };
const TAU = Math.PI * 2;
export const frac = (v) => v - Math.floor(v);
/** A colour made darker (k below 1) or lighter. */
export const shade = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(clamp(parseInt(c.slice(i, i + 2), 16) * k, 0, 255)).toString(16).padStart(2, '0')).join('');

/* ---------- poses ---------- */
export function setPose(o, f, x = 0, y = 0, z = 0) {
  o[0] = f.x + f.rx * x + f.tx * y + f.nx * z; o[1] = f.y + f.ry * x + f.ty * y + f.ny * z; o[2] = f.z + f.rz * x + f.tz * y + f.nz * z;
  o[3] = f.rx; o[4] = f.ry; o[5] = f.rz; o[6] = f.tx; o[7] = f.ty; o[8] = f.tz; o[9] = f.nx; o[10] = f.ny; o[11] = f.nz;
  return o;
}
const mix = (o, i, j, a) => { const c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) { const p = o[i + k], q = o[j + k]; o[i + k] = p * c + q * s; o[j + k] = q * c - p * s; } return o; };
export const lean = (o, a) => mix(o, 3, 9, a); // around forward: the right side goes up
export const spinUp = (o, a) => mix(o, 3, 6, a); // around up: turns left, seen from above
export const nod = (o, a) => mix(o, 6, 9, a); // around right: the front goes up
export const fixed = (f, x = 0, y = 0, z = 0) => { const q = setPose(new Float64Array(12), f, x, y, z); return (t, run, o) => { o.set(q); return o; }; };

/* ---------- parts ---------- */
export const box = (x, y, z, sx, sy, sz, c, more) => ({ m: 'box', p: [x, y, z], s: [sx, sy, sz], c, ...more });
export const cyl = (x, y, z, r, l, c, more) => ({ m: 'cyl', p: [x, y, z], s: [r, r, l], c, ...more });
export const ball = (x, y, z, r, c, more) => ({ m: 'ball', p: [x, y, z], s: Array.isArray(r) ? r : [r, r, r], c, ...more });
export const cone = (x, y, z, r, l, c, more) => ({ m: 'cone', p: [x, y, z], s: [r, r, l], c, ...more });
export const ring = (x, y, z, r, c, more) => ({ m: 'ring', p: [x, y, z], s: [r, r, r], c, ...more });
export const pic = (x, y, z, w, h, name, more) => ({ m: 'pic', p: [x, y, z], s: [w, 1, h], c: '#fff', pic: name, mat: MAT.pic, ...more });
const ALONG_X = { turn: [1, Math.PI / 2] }, ALONG_Y = { turn: [0, Math.PI / 2] };

/** Up, a shiver, down with a bang, wait, up again. 0 is up. */
const press = (t, P, ph) => { const w = frac(t / P + ph); return w < 0.5 ? 0 : w < 0.6 ? 0.03 * Math.sin((w - 0.5) * 250) : w < 0.66 ? ((w - 0.6) / 0.06) ** 2 : w < 0.8 ? 1 : 1 - smooth((w - 0.8) / 0.2); };
/** The same, but it slides out instead of slamming. */
const poke = (t, P, ph) => { const w = frac(t / P + ph); return w < 0.46 ? 0 : w < 0.56 ? 0.03 * Math.sin((w - 0.46) * 250) : w < 0.7 ? smooth((w - 0.56) / 0.14) : w < 0.8 ? 1 : 1 - smooth((w - 0.8) / 0.2); };
/** There and back with a rest at each end. */
export const ferry = (t, P, ph) => { const w = frac(t / P + ph); return w < 0.36 ? smooth(w / 0.36) : w < 0.5 ? 1 : w < 0.86 ? 1 - smooth((w - 0.5) / 0.36) : 0; };
/** The speed that lands d away (x, y, z in the world) after T seconds. */
const throwTo = (dx, dy, dz, T, g) => [dx / T, dy / T, dz / T + (g * T) / 2];

/** The baby dragon that plays tag (see chaser in roll3-things.js): about 2 wide, looking forward. wing: -1 or 1, for one wing. */
const dragonLook = (r, C, wing = 0) => {
  const g = '#3fc98a', d = '#2ea673', y = '#ffe9a8', G = { mat: MAT.gloss }, q = (v) => v * r;
  if (wing) return [ball(wing * q(0.62), q(-0.1), 0, [q(0.62), q(0.42), q(0.05)], C.trim, G), ball(wing * q(1.05), q(-0.22), q(0.02), [q(0.5), q(0.28), q(0.045)], C.hot, G), cyl(wing * q(0.6), q(0.24), q(0.03), q(0.05), q(0.62), d, { ...G, turn: [1, Math.PI / 2] })];
  return [
    ball(0, 0, 0, [q(0.72), q(0.86), q(0.68)], g, G), ball(0, q(0.2), q(-0.2), [q(0.55), q(0.68), q(0.52)], y, G),
    ball(0, q(0.74), q(0.56), [q(0.54), q(0.5), q(0.48)], g, G), ball(0, q(1.14), q(0.44), [q(0.36), q(0.3), q(0.25)], g, G),
    ...[-1, 1].flatMap((s) => [ball(s * q(0.25), q(1.02), q(0.84), q(0.16), '#ffffff', G), ball(s * q(0.27), q(1.14), q(0.86), q(0.085), '#2a2140', G), cone(s * q(0.28), q(0.56), q(1.12), q(0.1), q(0.18), C.trim, G), ball(s * q(0.14), q(1.42), q(0.52), q(0.05), d), ball(s * q(0.42), q(0.42), q(-0.58), [q(0.2), q(0.26), q(0.17)], d, G)]),
    ...[0.3, -0.08, -0.46].map((v, i) => cone(0, q(v), q(0.76 - i * 0.07), q(0.13), q(0.2), C.hot, G)),
    ball(0, q(-0.92), q(-0.1), [q(0.3), q(0.42), q(0.26)], g, G), ball(0, q(-1.26), q(0.02), [q(0.18), q(0.3), q(0.16)], g, G), cone(0, q(-1.5), q(0.16), q(0.16), q(0.2), C.hot, G),
  ];
};
/** The wings: how far up they are. */
const flap = (t) => 0.25 + 0.6 * Math.sin(t * 11);

export const KINDS = {
  /* ----- things that knock you ----- */
  hammer(o, f, k) {
    const { P = 2.8, ph = 0, A = 64, H = 4.8, size = [0.95, 0.75, 0.72] } = o, L = H - size[2] - 0.16, w = f.hw + 0.7, C = k.pal;
    const head = o.skin === 'ball' ? [{ k: 'ball', z: -L + 0.1, r: 0.95 }] : [{ k: 'cyl', axis: 0, z: -L, r: size[2], l: size[0] }];
    const look = o.skin === 'ball'
      ? [ball(0, 0, -L + 0.1, 0.95, C.steel, { mat: MAT.metal }), cyl(0, 0, -L / 2 + 0.4, 0.09, L / 2 - 0.5, C.steel, { mat: MAT.metal })]
      : o.skin === 'lolly' ? [cyl(0, 0, -L, size[2] + 0.1, 0.32, C.hot, { mat: MAT.swirl, ...ALONG_Y }), cyl(0, 0, -L / 2 + 0.3, 0.11, L / 2 - 0.4, '#fff8ef')]
        : [cyl(0, 0, -L, size[2], size[0], C.hot, { mat: MAT.gloss, ...ALONG_X }), cyl(-size[0] - 0.04, 0, -L, size[2] + 0.07, 0.13, C.trim, { mat: MAT.gloss, ...ALONG_X }), cyl(size[0] + 0.04, 0, -L, size[2] + 0.07, 0.13, C.trim, { mat: MAT.gloss, ...ALONG_X }), cyl(0, 0, -L / 2 + 0.3, 0.13, L / 2 - 0.4, C.wood, { mat: MAT.wood })];
    return {
      reach: H + 1.6, mid: [0, 0, 1.5], sound: 'whoosh', beat: P / 2,
      bodies: [{ pose: (t, run, q) => lean(setPose(q, f, 0, 0, H), A * DEG * Math.sin(TAU * (t / P + ph))), shapes: [...head, { k: 'cap', axis: 2, z: -L / 2 + 0.3, r: 0.12, l: L / 2 - 0.5 }], look, bounce: 0.7, kick: 5, knock: true }],
      deco: [cyl(-w, 0, H / 2 - 0.4, 0.2, H / 2 + 0.55, C.post, { mat: MAT.gloss }), cyl(w, 0, H / 2 - 0.4, 0.2, H / 2 + 0.55, C.post, { mat: MAT.gloss }), cyl(0, 0, H + 0.02, 0.17, w + 0.2, C.post, { mat: MAT.gloss, ...ALONG_X }), ball(-w, 0, H + 0.25, 0.32, C.trim, { mat: MAT.gloss }), ball(w, 0, H + 0.25, 0.32, C.trim, { mat: MAT.gloss })],
    };
  },
  spinner(o, f, k) {
    const { arms = 2, rate = 80, len = f.hw - 0.05, h = 0.55, ph = 0, r = 0.24 } = o, C = k.pal;
    return {
      reach: len + 1, bodies: [
        { pose: fixed(f), still: true, shapes: [{ k: 'cyl', axis: 2, r: 0.5, l: 0.75, z: 0.6 }], look: [cyl(0, 0, 0.55, 0.5, 0.6, C.trim, { mat: MAT.gloss }), ball(0, 0, 1.2, 0.5, C.hot, { mat: MAT.gloss })], bounce: 0.5 },
        ...Array.from({ length: arms }, (_, i) => ({
          pose: (t, run, q) => spinUp(setPose(q, f, 0, 0, h), (rate * t + (360 * i) / arms + ph * 360) * DEG),
          shapes: [{ k: 'cap', axis: 0, x: len / 2 + 0.2, l: len / 2 - 0.2 - r, r }],
          look: [cyl(len / 2 + 0.1, 0, 0, r, len / 2 - 0.1 - r, C.hot, { mat: MAT.swirl, ...ALONG_X }), ball(len - r + 0.02, 0, 0, r + 0.08, C.trim, { mat: MAT.gloss })], bounce: 0.35, kick: 3.5, knock: true,
        })),
      ],
    };
  },
  windmill(o, f, k) {
    const { rate = 55, ph = 0, door = 1.15, H = 3.5 } = o, C = k.pal, w = (f.hw + 0.3 - door) / 2, bl = H - 0.35;
    return {
      reach: H + 1.5, mid: [0, 0, 1.5], bodies: [
        { pose: fixed(f, 0, 1.3), still: true, bounce: 0.3, shapes: [-1, 1].map((s) => ({ k: 'box', x: s * (door + w), z: 1.6, hx: w, hy: 0.75, hz: 1.6 })), look: [-1, 1].map((s) => box(s * (door + w), 0, 1.45, w, 0.75, 1.75, C.wall)) },
        ...Array.from({ length: 4 }, (_, i) => ({
          pose: (t, run, q) => lean(setPose(q, f, 0, 0.25, H), (rate * t + 90 * i + ph * 360) * DEG),
          shapes: [{ k: 'box', z: -bl / 2 - 0.1, hx: 0.42, hy: 0.09, hz: bl / 2 }], look: [box(0, 0, -bl / 2 - 0.1, 0.42, 0.09, bl / 2, i % 2 ? C.hot : C.trim, { mat: MAT.gloss })], bounce: 0.5, kick: 3.5, knock: true,
        })),
      ],
      deco: [box(0, 1.3, 4.1, f.hw + 0.3, 0.75, 0.95, C.wall), { m: 'roof', p: [0, 1.3, 5.75], s: [f.hw + 0.75, 1.25, 0.75], c: C.hot }, ball(0, 0.15, H, 0.36, C.trim, { mat: MAT.gloss }), ring(0, 0.5, 1.15, 1.2, C.trim, { mat: MAT.gloss, ...ALONG_Y, s: [1.25, 1.25, 0.6] })],
    };
  },
  stomper(o, f, k) {
    const { P = 3.2, ph = 0, w = f.hw - 0.08, d = 1.1, top = 3.6, hh = 0.95 } = o, C = k.pal, x = o.x || 0, H = top + hh * 2 + 0.3, pw = w + 0.32;
    return {
      reach: Math.max(w, 2) + top + 0.5, mid: [0, 0, 2], sound: 'stomp', heavy: true, press: (t) => press(t, P, ph),
      bodies: [{ pose: (t, run, q) => setPose(q, f, 0, 0, lerp(top, 0.06, press(t, P, ph)) + hh), shapes: [{ k: 'box', hx: w, hy: d, hz: hh }], bounce: 0.2, look: [box(0, 0, 0, w, d, hh, C.hot, { mat: MAT.gloss }), box(0, 0, -hh + 0.12, w + 0.05, d + 0.05, 0.14, C.steel, { mat: MAT.metal }), pic(0, -d - 0.02, 0.1, Math.min(w, 0.95), Math.min(w, 0.95), o.face || 'grr'), cyl(0, 0, hh + 1.6, 0.3, 1.7, C.steel, { mat: MAT.metal })] }],
      deco: x ? [] : [cyl(-pw, 0, H / 2 - 0.3, 0.2, H / 2 + 0.4, C.post, { mat: MAT.gloss }), cyl(pw, 0, H / 2 - 0.3, 0.2, H / 2 + 0.4, C.post, { mat: MAT.gloss }), box(0, 0, H + 0.2, pw + 0.3, 0.6, 0.34, C.post, { mat: MAT.gloss })],
    };
  },
  pusher(o, f, k) {
    const { side = 1, P = 2.8, ph = 0, go = f.hw * 1.25, hy = 0.8 } = o, C = k.pal, hx = 1.1, at = (t) => side * (f.hw + 0.35 + hx - go * poke(t, P, ph));
    return {
      reach: f.hw + 3.5, sound: 'push', press: (t) => poke(t, P, ph),
      bodies: [{ pose: (t, run, q) => setPose(q, f, at(t), 0, 0.72), shapes: [{ k: 'box', hx, hy, hz: 0.66 }], bounce: 0.3, kick: 4, knock: true, look: [box(0, 0, 0, hx, hy, 0.66, C.hot, { mat: MAT.gloss }), box(-side * (hx + 0.02), 0, 0, 0.13, hy + 0.06, 0.72, C.trim, { mat: MAT.gloss }), cyl(side * (hx + 1.2), 0, 0, 0.26, 1.3, C.steel, { mat: MAT.metal, ...ALONG_X })] }],
      deco: [box(side * (f.hw + 3.3), 0, 0.5, 0.9, hy + 0.35, 1.15, C.post)],
    };
  },
  slider(o, f, k) {
    const { P = 3.4, ph = 0, hx = 0.9, hy = 0.6, hz = 0.75, span = f.hw - hx } = o, C = k.pal;
    return { reach: f.hw + 1.2, bodies: [{ pose: (t, run, q) => setPose(q, f, span * Math.sin(TAU * (t / P + ph)), 0, hz + 0.02), shapes: [{ k: 'box', hx, hy, hz }], bounce: 0.4, kick: 2.5, look: o.look || [box(0, 0, 0, hx, hy, hz, o.c || C.hot, { mat: MAT.gloss }), pic(0, -hy - 0.02, 0, 0.62, 0.62, o.face || 'smile')] }], deco: [box(0, 0, 0.01, f.hw - 0.1, 0.12, 0.02, C.steel)] };
  },
  jaws(o, f, k) { // two sides that close and open again
    const { P = 3.2, ph = 0, hy = 0.8 } = o, C = k.pal, hx = f.hw / 2 + 0.3, teeth = [-0.55, 0, 0.55].filter((y) => Math.abs(y) < hy);
    return {
      reach: f.hw * 2 + 1, sound: 'chomp', press: (t) => poke(t, P, ph),
      bodies: [-1, 1].map((s) => ({ pose: (t, run, q) => setPose(q, f, s * (hx + 0.05 + (f.hw - 0.4) * (1 - poke(t, P, ph))), 0, 0.85), shapes: [{ k: 'box', hx, hy, hz: 0.82 }], bounce: 0.3, kick: 3, look: [box(0, 0, 0, hx, hy, 0.82, C.hot, { mat: MAT.gloss }), ...teeth.map((y) => cone(-s * (hx + 0.12), y, 0.3, 0.24, 0.24, '#ffffff', { turn: [1, -s * Math.PI / 2] })), ...teeth.map((y) => cone(-s * (hx + 0.12), y, -0.4, 0.24, 0.24, '#ffffff', { turn: [1, -s * Math.PI / 2] }))] })),
    };
  },
  boulders(o, f, k) {
    const { run: len = 26, P = 2.6, v = 6.5, r = 0.95, lanes = [0], ph = 0, skin = 'rock' } = o, road = f.road, n = Math.max(1, Math.ceil(len / v / P)), wheel = o.wheel;
    const far = f.s + len, C = k.pal;
    const spot = (i, t) => { const w = (t + ph * P) / P + i, c = Math.floor(w / n), d = (w - c * n) * P * v; return { d, x: lanes[(((i + c * 7) % lanes.length) + lanes.length) % lanes.length] * (f.hw - r * 0.7) }; };
    return {
      reach: len + 3, always: false, mid: [0, len / 2, 0], sound: 'rumble',
      bodies: Array.from({ length: n }, (_, i) => ({
        off: () => false,
        pose(t, run, q) {
          const { d, x } = spot(i, t), g = road.at(far - Math.min(d, len), x, r), drop = Math.max(0, d - len);
          setPose(q, g);
          if (drop) { q[2] -= 0.4 * drop * drop; q[0] -= g.tx * drop; q[1] -= g.ty * drop; }
          return q;
        },
        roll: (t) => { const { d } = spot(i, t); return { a: d / r, grow: smooth(d / 1.5) * (d > len + 6 ? 0 : 1) }; },
        shapes: [wheel ? { k: 'cyl', axis: 0, r, l: 0.42 } : { k: 'ball', r }], bounce: 0.5, kick: 4, knock: true,
        look: wheel ? [ring(0, 0, 0, r, skin === 'donut' ? '#d99a5b' : C.hot, { turn: [1, Math.PI / 2], s: [r * 0.78, r * 0.78, r * 1.1], mat: MAT.gloss }), ring(0, 0, 0, r, skin === 'donut' ? '#ff8fc4' : C.trim, { turn: [1, Math.PI / 2], s: [r * 0.79, r * 0.79, r * 0.8], mat: MAT.gloss, p: [0.09, 0, 0] })] : [ball(0, 0, 0, r, skin === 'snow' ? '#ffffff' : skin === 'rock' ? C.rock : C.hot, { mat: skin === 'rock' || skin === 'snow' ? MAT.soft : MAT.swirl })],
      })),
    };
  },
  chaser(o, f, k) { // something big that rolls after you, from here to `run` further on
    const { run: len = 60, v = 7.2, r = 2.1, lead = 9, skin = 'snow' } = o, road = f.road, s0 = k.slot(), C = k.pal;
    const where = (t, run) => { const t0 = run.D[s0]; return t0 ? f.s - lead + Math.max(0, t - t0 - 0.7) * v * (run.help ? 0.7 : 1) : -1; };
    const after = (t, run, q, z = r) => { const s = where(t, run), g = road.at(Math.min(s, f.s + len), 0, z), d = Math.max(0, s - f.s - len); setPose(q, g); q[0] += g.tx * d; q[1] += g.ty * d; return { q, d }; };
    const fly = (t, run, q) => { const { d } = after(t, run, q, r + 0.25 + 0.18 * Math.sin(t * 5.5)); q[2] += 0.35 * d * d; return q; }; // (the baby dragon: it flies, and at the end it flies off)
    const grow = (run) => { const t0 = run.D[s0]; return t0 ? smooth((where(run.clock, run) - f.s + lead + 0.5) / 2) * (where(run.clock, run) > f.s + len + 9 ? 0 : 1) : 0; };
    return {
      reach: len + lead + 6, mid: [0, len / 2, 0], slots: [s0], sound: 'chase', chase: where, chaseEnd: f.s + len, face: { dragon: '🐲', donut: '🍩', snow: '⚪' }[skin] || '🪨',
      bodies: skin === 'dragon' ? [
        { off: (run) => !run.D[s0] || where(run.clock, run) > f.s + len, hide: grow, pose: fly, shapes: [{ k: 'ball', r: r * 0.86 }], look: dragonLook(r, C) },
        ...[-1, 1].map((s) => ({ hide: grow, shapes: [], pose: (t, run, q) => { fly(t, run, q); for (let i = 0; i < 3; i++) q[i] += q[3 + i] * s * r * 0.5 + q[9 + i] * r * 0.34; return lean(q, s * flap(t)); }, look: dragonLook(r, C, s) })),
      ] : [{
        off: (run) => !run.D[s0], pose: (t, run, q) => { const s = where(t, run), g = road.at(Math.min(s, f.s + len), 0, r), d = Math.max(0, s - f.s - len); setPose(q, g); q[2] -= 0.5 * d * d; q[0] += g.tx * d; q[1] += g.ty * d; return q; },
        roll: (t, run) => ({ a: -(where(t, run) - f.s) / r, grow: smooth((where(t, run) - f.s + lead + 0.5) / 2) }),
        shapes: [{ k: 'ball', r }], look: [ball(0, 0, 0, r, skin === 'snow' ? '#ffffff' : skin === 'rock' ? C.rock : C.hot, { mat: skin === 'candy' ? MAT.swirl : MAT.soft })],
      }],
      step(run, dt, ev) { if (!run.D[s0] && run.road === f.road.n && run.s > f.s && run.s < f.s + len * 0.5) { run.D[s0] = run.clock; ev('chase', skin); } },
      hit(run, c, vn, ev) { if (run.help) return undefined; ev('caught'); run.wait = 0.55; run.falls++; ev('fall'); return 'stop'; },
      reset(run) { run.D[s0] = 0; },
    };
  },
  train(o, f, k) {
    const { P = 6, v = 9, cars = 4, ph = 0, side = 1 } = o, C = k.pal, len = 2.7, span = 26, cols = [C.hot, C.trim, C.post, C.wall];
    const at = (t, i) => -span + ((t + ph * P) % P) * v - i * len;
    return {
      reach: f.hw + 3, sound: 'train', near: (t) => { const x = at(t, 0); return x > -16 && x - cars * len < f.hw + 2; },
      bodies: Array.from({ length: cars }, (_, i) => ({
        pose: (t, run, q) => setPose(q, f, side * at(t, i), 0, 1.02), shapes: [{ k: 'box', hx: 1.2, hy: 0.95, hz: 0.85 }], bounce: 0.4, kick: 6, knock: true, far: 30,
        look: i ? [box(0, 0, 0, 1.2, 0.95, 0.65, cols[i % 4], { mat: MAT.gloss }), ...[-0.7, 0.7].flatMap((x) => [-1, 1].map((y) => cyl(x, y * 0.98, -0.62, 0.36, 0.1, C.steel, { ...ALONG_Y }))), ball(-0.35, 0, 0.75, 0.42, cols[(i + 1) % 4], { mat: MAT.gloss }), ball(0.45, 0, 0.7, 0.36, cols[(i + 2) % 4], { mat: MAT.gloss })]
          : [box(-0.35 * side, 0, 0.35, 0.72, 0.9, 1, cols[0], { mat: MAT.gloss }), cyl(0.5 * side, 0, -0.05, 0.68, 0.72, cols[0], { mat: MAT.gloss, ...ALONG_X }), cyl(0.85 * side, 0, 0.85, 0.2, 0.4, C.steel), box(-0.35 * side, 0, 1.42, 0.86, 1.04, 0.1, C.trim, { mat: MAT.gloss }), ...[-0.7, 0.05, 0.75].flatMap((x) => [-1, 1].map((y) => cyl(x, y * 0.95, -0.62, 0.36, 0.1, C.steel, { ...ALONG_Y })))],
      })),
      deco: [box(0, -0.75, 0.02, span, 0.09, 0.05, C.steel, { mat: MAT.metal }), box(0, 0.75, 0.02, span, 0.09, 0.05, C.steel, { mat: MAT.metal }), ...Array.from({ length: 27 }, (_, i) => box(-span + i * 2, 0, -0.06, 0.22, 1.15, 0.07, C.wood, { mat: MAT.wood })).filter((q) => Math.abs(q.p[0]) > f.hw + 0.2)],
      lamps: [[-f.hw - 0.5, -2.1, 0], [f.hw + 0.5, -2.1, 0]],
    };
  },
  bumper(o, f, k) {
    const { r = 0.7, h = 0.85 } = o, C = k.pal, s0 = k.slot();
    return {
      reach: r + 0.5, slots: [s0], bodies: [{ pose: fixed(f), still: true, shapes: [{ k: 'cyl', axis: 2, r, l: h / 2, z: h / 2 }], bounce: 0.9, kick: 8.5, squish: (run) => Math.max(0, 1 - (run.clock - run.D[s0]) * 4) * (run.D[s0] ? 1 : 0), look: [cyl(0, 0, h * 0.35, r * 0.72, h * 0.4, '#fff6e5'), ball(0, 0, h * 0.72, [r * 1.12, r * 1.12, h * 0.55], C.hot, { mat: MAT.gloss }), ring(0, 0, h * 0.62, r, C.trim, { mat: MAT.gloss, s: [r * 0.98, r * 0.98, r * 0.6] })] }],
      hit(run, c, vn, ev) { if (vn < -0.2) { run.D[s0] = run.clock; ev('bump', this); } },
    };
  },
  wall(o, f, k) {
    const { hx = 0.8, hy = 0.4, hz = 0.6 } = o, C = k.pal;
    return { reach: Math.hypot(hx, hy, hz) + 0.3, bodies: [{ pose: fixed(f), still: true, shapes: [{ k: 'box', z: hz, hx, hy, hz }], look: o.look || [box(0, 0, hz, hx, hy, hz, o.c || C.wall, { mat: o.mat ?? MAT.gloss, face: o.face })], bounce: o.bounce ?? 0.35 }] };
  },

  /* ----- things to ride on ----- */
  mover(o, f, k) { // goes from here to `to` and back. ride: waits for the ball, and shuts its gates for the ride, like a boat
    const { to = [0, 6, 0], P = 6, ph = 0, hx = 1.6, hy = 1.6, ride = false, rail = 'lr' } = o, C = k.pal, s0 = ride ? k.slot() : -1, T = o.T || P * 0.36, th = 0.28;
    const u = (t, run) => { if (!ride) return ferry(t, P, ph); const t0 = run.D[s0]; return t0 > 0 ? smooth((t - t0 - 0.35) / T) : t0 < 0 ? 1 - smooth((t + t0 - 0.2) / T) : 0; };
    const railed = [...(rail.includes('l') ? [-1] : []), ...(rail.includes('r') ? [1] : [])].map((s) => ({ k: 'box', x: s * (hx + 0.12), z: 0.3 - th, hx: 0.12, hy, hz: 0.3 })); // (outside it, so there's all of its width to roll on to)
    // the gate at the back is down while it waits, the one in front once it's there
    const gate = (y, open) => ({
      pose: (t, run, q) => { const w = u(t, run); return setPose(q, f, to[0] * w, to[1] * w + y * (hy + 0.1), to[2] * w + 0.29 - 0.62 * open(w)); }, surf: 'mover',
      shapes: [{ k: 'box', hx, hy: 0.09, hz: 0.3 }], look: [box(0, 0, 0, hx, 0.09, 0.3, C.trim, { mat: MAT.gloss }), box(0, 0, 0.12, hx + 0.01, 0.1, 0.07, '#ffffff', { mat: MAT.gloss })],
    });
    return {
      reach: Math.hypot(...to) / 2 + Math.max(hx, hy) + 2, mid: to.map((v) => v / 2), slots: ride ? [s0] : [], path: to,
      bodies: [{ pose: (t, run, q) => { const w = u(t, run); return setPose(q, f, to[0] * w, to[1] * w, to[2] * w - th); }, shapes: [{ k: 'box', hx, hy, hz: th }, ...railed.map((q) => ({ ...q, z: q.z + th }))], surf: 'mover', look: [box(0, 0, 0, hx, hy, th, ride ? C.trim : C.lift, { mat: MAT.gloss }), box(0, 0, th + 0.005, hx - 0.22, hy - 0.22, 0.015, '#ffffff', { mat: MAT.flat }), box(0, 0, th + 0.01, hx - 0.34, hy - 0.34, 0.02, ride ? C.trim : C.lift), ...(ride ? [pic(0, 0, th + 0.05, 0.75, 0.75, 'go', { flat: true })] : []), ...railed.map((q) => box(q.x, 0, 0.3, 0.12, hy, 0.3, C.rail, { mat: MAT.gloss }))] }, ...(ride && to[1] >= 0 ? [gate(-1, (w) => clamp((0.08 - w) / 0.05, 0, 1)), gate(1, (w) => clamp((w - 0.95) / 0.04, 0, 1))] : [])],
      // starts when the ball is on it, comes back for it when it has gone
      step(run) {
        if (!ride) return;
        const on = run.on === this, t0 = run.D[s0];
        if (!t0 && on) run.D[s0] = run.clock;
        else if (t0 > 0 && !on && run.clock - t0 > T + 2.5) run.D[s0] = -run.clock;
        else if (t0 < 0 && run.clock + t0 > T + 0.3) run.D[s0] = 0;
      },
      reset(run) { if (ride) run.D[s0] = 0; },
    };
  },
  swing(o, f, k) { // a platform on ropes
    const { L = 6, A = 26, P = 4.8, ph = 0, hx = 1.8, hy = 1.9, across = false } = o, C = k.pal, rims = [-1, 1].map((s) => ({ x: s * (hx - 0.1), z: 0.45, hx: 0.1, hy, hz: 0.2 })), mv = across ? lean : nod, dip = L * (1 - Math.cos(A * DEG)); // (level with the road at the ends of its swing)
    return {
      reach: L * Math.sin(A * DEG) + Math.max(hx, hy) + 2.5, bodies: [{
        pose(t, run, q) { const a = A * DEG * Math.sin(TAU * (t / P + ph)); mv(setPose(q, f, 0, 0, L - dip), a); for (let i = 0; i < 3; i++) q[i] -= q[9 + i] * (L + 0.25); return mv(q, -a * 0.75); },
        shapes: [{ k: 'box', hx, hy, hz: 0.25 }, ...rims.map((q) => ({ k: 'box', ...q }))], surf: 'mover', look: [box(0, 0, 0, hx, hy, 0.25, C.lift, { mat: MAT.gloss }), ...rims.map((q) => box(q.x, 0, q.z, q.hx, hy, q.hz, C.rail, { mat: MAT.gloss })), box(0, 0, 0.255, hx - 0.2, hy - 0.2, 0.012, '#ffffff'), box(0, 0, 0.26, hx - 0.3, hy - 0.3, 0.014, C.lift), ...[-1, 1].flatMap((x) => [-1, 1].map((y) => cyl(x * (hx - 0.1), y * (hy - 0.1), L / 2, 0.05, L / 2, C.steel)))],
      }],
      deco: [],
    };
  },
  turn(o, f, k) { // a round floor that turns
    const { r = 3, rate = 40, th = 0.3, teeth = 0 } = o, C = k.pal, gear = Array.from({ length: teeth }, (_, i) => (i / teeth) * TAU);
    return {
      reach: r + 1.4, bodies: [{
        pose: (t, run, q) => spinUp(setPose(q, f, 0, 0, -th), rate * t * DEG), surf: 'mover', shapes: [{ k: 'cyl', axis: 2, r, l: th }],
        look: [cyl(0, 0, 0, r, th, C.lift, { mat: teeth ? MAT.metal : MAT.gloss }), cyl(0, 0, th + 0.01, r * 0.82, 0.02, C.trim, { mat: MAT.swirl }), cyl(0, 0, th + 0.03, r * 0.24, 0.05, C.hot, { mat: MAT.gloss }), ...gear.map((a) => box(Math.sin(a) * (r + 0.25), Math.cos(a) * (r + 0.25), 0, 0.4, 0.34, th * 0.9, C.lift, { mat: MAT.metal, turn: [2, -a] }))],
      }],
    };
  },
  log(o, f, k) { // a big roller: along the road, or across it
    const { r = 1.2, len = 6, rate = 60, across = false } = o, C = k.pal;
    return { reach: Math.max(len / 2, r) + 1, bodies: [{ pose: (t, run, q) => (across ? nod : lean)(setPose(q, f, 0, 0, -r), rate * t * DEG), surf: 'mover', shapes: [{ k: 'cyl', axis: across ? 0 : 1, r, l: across ? f.hw : len / 2 }], look: [cyl(0, 0, 0, r, across ? f.hw : len / 2, C.lift, { mat: MAT.swirl, ...(across ? ALONG_X : ALONG_Y) })] }] };
  },
  tilt(o, f, k) { // a floor that tips where the ball is: sideways, or a see-saw, whose low end always rests on the road
    const { hx = 1.8, hy = 3.2, side = false, max = 17, soft = 1 } = o, C = k.pal, a0 = k.slot(), w0 = k.slot(), th = 0.22, turnIt = side ? lean : nod, m = max * DEG, rest = side ? 0 : m, up = side ? 0 : hy * Math.sin(m) - 0.02;
    return {
      reach: Math.max(hx, hy) + 1.5, slots: [a0, w0], bodies: [{
        pose: (t, run, q, before) => turnIt(setPose(q, f, 0, 0, up - th), rest + run.D[a0] - (before ? run.D[w0] / 120 : 0)), surf: 'mover', shapes: [{ k: 'box', hx, hy, hz: th }],
        look: [box(0, 0, 0, hx, hy, th, C.lift, { mat: MAT.gloss }), box(0, 0, th + 0.004, 0.06, side ? hy : 0.06, 0.01, '#ffffff'), box(0, 0, th + 0.004, side ? 0.06 : hx, 0.06, 0.01, '#ffffff'), ...(side ? [-1, 1].map((x) => box(x * (hx - 0.2), 0, th + 0.01, 0.2, hy, 0.02, C.hot)) : [-1, 1].map((y) => box(0, y * (hy - 0.25), th + 0.01, hx, 0.25, 0.02, C.hot)))],
      }],
      deco: [side ? cyl(0, 0, -0.75, 0.3, hy + 0.15, C.post, { mat: MAT.gloss, ...ALONG_Y }) : cyl(0, 0, up - 0.75, 0.3, hx + 0.15, C.post, { mat: MAT.gloss, ...ALONG_X })],
      step(run, dt) {
        const D = run.D, b = run.ball, on = run.on === this, dx = b.x - f.x, dy = b.y - f.y, dz = b.z - f.z, y = side ? dx * f.rx + dy * f.ry + dz * f.rz : dx * f.tx + dy * f.ty + dz * f.tz;
        const pull = on ? (-y / (side ? hx : hy)) * (side ? 5.5 : 9) * soft : 0; // the ball's side goes down
        D[w0] += (pull - (on && !side ? 0 : D[a0] * 9) - D[w0] * 2.6) * dt;
        D[a0] += D[w0] * dt;
        if (Math.abs(rest + D[a0]) > m) { D[a0] = Math.sign(rest + D[a0]) * m - rest; D[w0] = 0; }
      },
      reset(run) { run.D[a0] = run.D[w0] = 0; },
    };
  },
  tiles(o, f, k) { // each one drops a moment after the ball touches it
    const { n = 4, hx = f.hw, hy = 1.2, gap = 0.16, wait = 0.6 } = o, C = k.pal, S = Array.from({ length: n }, () => k.slot()), th = 0.22, road = f.road, step = hy * 2 + gap;
    const F = S.map((_, i) => road.at(f.s + hy + i * step, f.off || 0, 0));
    return {
      reach: (n * step) / 2 + hx + 2, mid: [0, (n * step) / 2, 0], slots: S,
      bodies: S.map((q0, i) => ({
        slot: q0, off: (run) => !run.help && run.D[q0] > 0 && run.clock - run.D[q0] > wait + 0.5,
        pose(t, run, q) { const d = run.D[q0] && !run.help ? t - run.D[q0] : 0, fall = Math.max(0, d - wait); setPose(q, F[i], d > 0 && !fall ? Math.sin(t * 70) * 0.03 : 0, 0, -th - 11 * fall * fall); return q; },
        shapes: [{ k: 'box', hx, hy, hz: th }], surf: 'mover', look: ((c) => [box(0, 0, 0, hx, hy, th, c, { mat: MAT.gloss }), ...[[0, 0, 0.42, 0.5], [0.24, 0.3, 0.26, -0.75], [-0.3, -0.35, 0.24, 1.2], [-0.42, 0.3, 0.16, -0.2]].map(([x, y, l, a], j) => box(x * hx, y * hy, th + 0.012, hx * l, 0.035, 0.012, shade(c, 0.74), { turn: [2, a + i * 1.7 + j] }))])(i % 2 ? C.crack : C.crack2 || C.crack),
      })),
      hit(run, c, vn, ev) { const q0 = c.body.slot; if (!run.D[q0] && !run.help) { run.D[q0] = run.clock; ev('crack'); } },
      reset(run) { for (const q0 of S) run.D[q0] = 0; },
    };
  },

  /* ----- things that send you ----- */
  spring(o, f, k) { // bounces up `up` high, and lands `to` further along the road if given
    const { up = 4, r = 1.15 } = o, C = k.pal, s0 = k.slot(), road = f.road, g = G * (k.g || 1), vz = Math.sqrt(2 * g * up);
    const goal = o.to != null ? road.at(f.s + o.to, o.tx || 0, R) : null;
    return {
      reach: r + 1, slots: [s0], goal,
      // where the ball flies (u: 0 to 1 along the way), for coins and gems in the air
      flight: goal && ((u) => { const z0 = f.z + 0.7, dz = goal.z - z0, T = (vz + Math.sqrt(Math.max(0.1, vz * vz - 2 * g * dz))) / g, t = u * T; return { x: lerp(f.x, goal.x, u), y: lerp(f.y, goal.y, u), z: z0 + vz * t - (g * t * t) / 2 }; }), top: goal ? 0.55 : 1,
      bodies: [{ pose: fixed(f), still: true, shapes: [{ k: 'cyl', axis: 2, r, l: 0.12, z: 0.1 }], bounce: 0, squish: (run) => (run.D[s0] ? Math.max(0, 1 - (run.clock - run.D[s0]) * 3) : 0), look: [cyl(0, 0, 0.08, r, 0.14, C.trim, { mat: MAT.gloss }), cyl(0, 0, 0.2, r * 0.84, 0.05, C.hot, { mat: MAT.swirl }), pic(0, 0, 0.28, 0.55, 0.55, 'up', { flat: true })] }],
      hit(run, c, vn, ev) {
        const b = run.ball;
        if (c.nz * f.nz + c.nx * f.nx + c.ny * f.ny < 0.6) return undefined;
        run.D[s0] = run.clock;
        const fx = b.x - f.x, fy = b.y - f.y;
        if (goal) { const dz = goal.z - b.z, T = (vz + Math.sqrt(Math.max(0.1, vz * vz - 2 * g * dz))) / g; [b.vx, b.vy] = [(goal.x - b.x + fx * 0.3) / T, (goal.y - b.y + fy * 0.3) / T]; b.vz = vz; } else { b.vx += f.nx * vz; b.vy += f.ny * vz; b.vz = f.nz * vz; }
        b.on = false;
        run.nearT = 0;
        ev('spring', this);
        return 'stop';
      },
    };
  },
  cannon(o, f, k) { // rolls in, bang, lands `to` further along
    const { to = 30, T = 1.9, hold = 0.9 } = o, C = k.pal, road = f.road, goal = road.at(f.s + to, 0, R + 0.25), g = G * (k.g || 1), m = { x: f.x + f.nx * 0.9, y: f.y + f.ny * 0.9, z: f.z + f.nz * 0.9 };
    const v = throwTo(goal.x - m.x, goal.y - m.y, goal.z - m.z, T, g), flat = Math.hypot(v[0], v[1]), aim = Math.atan2(v[2], flat), s0 = k.slot();
    const shot = () => [...v];
    return {
      flight: (u) => { const t = u * T; return { x: m.x + v[0] * t, y: m.y + v[1] * t, z: m.z + v[2] * t - (g * t * t) / 2 }; }, top: 0.5,
      reach: 3, goal, mx: m.x, my: m.y, mz: m.z, shot, T, slots: [s0], aim,
      bodies: [{ pose: (t, run, q) => { nod(setPose(q, f, 0, 0, 0.9), aim); const d = run.D[s0] ? t - run.D[s0] - hold : -1, kick = d > 0 && d < 0.5 ? Math.sin(d * TAU) * 0.5 : 0; for (let i = 0; i < 3; i++) q[i] -= q[6 + i] * kick; return q; }, shapes: [], look: [{ m: 'barrel', p: [0, 0.4, 0], s: [1, 1.75, 1], c: C.hot, mat: MAT.gloss }, ring(0, 2, 0, 1, C.trim, { ...ALONG_Y, s: [0.92, 0.92, 0.7], mat: MAT.gloss }), ring(0, -1.2, 0, 1, C.trim, { ...ALONG_Y, s: [0.92, 0.92, 0.7], mat: MAT.gloss })] }],
      deco: [-1, 1].map((x) => cyl(x * 1.12, 0, 0.62, 0.75, 0.16, C.wood, { mat: MAT.swirl, ...ALONG_X })),
      step(run, dt, ev) {
        const b = run.ball;
        if (run.mode !== 'roll' || (b.x - m.x) ** 2 + (b.y - m.y) ** 2 + (b.z - m.z) ** 2 > 1.2) return;
        if (run.D[s0] && run.clock - run.D[s0] < hold + 1) return;
        run.mode = 'load'; run.ride = this; run.hold = hold; run.D[s0] = run.clock;
        ev('load', this);
      },
    };
  },
  boost(o, f, k) {
    const { hx = 1.1, hy = 1.4, v = 15 } = o, s0 = k.slot();
    return {
      reach: hy + 1.2, slots: [s0], pad: { hx, hy, mat: MAT.boost, c: k.pal.boost },
      step(run, dt, ev) {
        const b = run.ball, dx = b.x - f.x, dy = b.y - f.y, dz = b.z - f.z;
        if (!b.on || Math.abs(dx * f.rx + dy * f.ry + dz * f.rz) > hx + 0.2 || Math.abs(dx * f.tx + dy * f.ty + dz * f.tz) > hy || dx * f.nx + dy * f.ny + dz * f.nz > 1.2) return;
        const a = b.vx * f.tx + b.vy * f.ty + b.vz * f.tz, top = v * (run.help ? 0.75 : 1);
        if (a < top) { const q = Math.min(70 * dt, top - a); b.vx += f.tx * q; b.vy += f.ty * q; b.vz += f.tz * q; }
        run.fast = run.zoom = run.clock + 0.9;
        run.started = true;
        if (run.clock - run.D[s0] > 0.8) ev('boost');
        run.D[s0] = run.clock;
      },
    };
  },
  fan(o, f, k) { // air that blows: push is right, forward, up
    const { hx = f.hw, hy = 2, hz = 3, push = [0, 0, 1], P = 0, ph = 0 } = o, C = k.pal, up = push[2] > 0;
    const on = (t) => !P || frac(t / P + ph) < 0.55;
    return {
      reach: Math.hypot(hx, hy, hz) + 1, mid: [0, 0, hz / 2], air: { hx, hy, hz, push, on }, bodies: [],
      deco: up ? [cyl(0, 0, 0.03, Math.min(hx, hy), 0.06, C.steel, { mat: MAT.metal }), cyl(0, 0, 0.1, 0.3, 0.06, C.hot)] : [cyl(-Math.sign(push[0] || 1) * (hx + 1.2), 0, 1.2, 1.3, 0.3, C.steel, { mat: MAT.metal, ...ALONG_X })],
      fan: up ? { p: [0, 0, 0.12], axis: 2, r: Math.min(hx, hy) * 0.9 } : { p: [-Math.sign(push[0] || 1) * (hx + 0.85), 0, 1.2], axis: 0, r: 1.1 },
      step(run, dt, ev) {
        const b = run.ball, dx = b.x - f.x, dy = b.y - f.y, dz = b.z - f.z, x = dx * f.rx + dy * f.ry + dz * f.rz, y = dx * f.tx + dy * f.ty + dz * f.tz, z = dx * f.nx + dy * f.ny + dz * f.nz;
        if (!on(run.clock) || Math.abs(x) > hx || Math.abs(y) > hy || z < (up ? -5 : -0.5) || z > hz) return;
        if (up) { const v = b.vx * f.nx + b.vy * f.ny + b.vz * f.nz, want = push[2] * 7 * clamp((hz - z) / 2, 0, 1), q = clamp((want - v) * 5, 0, 60) * dt; b.vx += f.nx * q; b.vy += f.ny * q; b.vz += f.nz * q; } else for (const [i, c] of [['vx', 'x'], ['vy', 'y'], ['vz', 'z']]) b[i] += (f['r' + c] * push[0] + f['t' + c] * push[1]) * dt;
        ev('wind');
      },
    };
  },
  hoop(o, f, k) { // fly through it for more coins (gate: a rainbow one, the way into the next world)
    const { r = 1.5 } = o, s0 = k.slot();
    return {
      reach: r + 1, slots: [s0], inAir: true, bodies: [{ pose: fixed(f), still: true, shapes: [], hide: (run) => (run.D[s0] ? clamp(1 - (run.clock - run.D[s0]) * 3, 0, 1) : 1), look: o.gate ? ['#ff5f5f', '#ffd93c', '#4fd46a', '#3fa7ff'].map((c, i) => ring(0, i * -0.13, 0, r - i * 0.27, c, { mat: MAT.gloss, ...ALONG_Y, s: [r - i * 0.27, r - i * 0.27, 0.8] })) : [ring(0, 0, 0, r, '#ffd23f', { mat: MAT.gloss, ...ALONG_Y, s: [r, r, 0.75] })] }],
      step(run, dt, ev) {
        if (run.D[s0]) return;
        const b = run.ball, dx = b.x - f.x, dy = b.y - f.y, dz = b.z - f.z, a = dx * f.tx + dy * f.ty + dz * f.tz;
        if (Math.abs(a) < 0.45 && dx * dx + dy * dy + dz * dz - a * a < r * r) { run.D[s0] = run.clock; run.bonus = (run.bonus || 0) + 5; ev('hoop', this); }
      },
    };
  },

  /* ----- buttons, doors and bridges ----- */
  flag(o, f, k) { // beside the road: a friend got this far (their name is drawn on top, see roll.js)
    const c = o.color || k.pal.hot, X = f.hw + 0.55;
    return { reach: X + 1, bodies: [{ pose: fixed(f), still: true, shapes: [], look: [-1, 1].flatMap((s) => [cyl(s * X, 0, 1.5, 0.09, 1.6, '#ffffff', { mat: MAT.gloss }), ball(s * X, 0, 3.15, 0.17, '#ffd23f', { mat: MAT.gloss }), box(s * (X + 0.62), 0, 2.6, 0.6, 0.05, 0.4, c, { mat: MAT.gloss })]) }] };
  },
  button(o, f, k) {
    const s0 = k.flag(o.id), C = k.pal;
    return {
      reach: 1.8, slots: [s0], bodies: [{ pose: (t, run, q) => setPose(q, f, 0, 0, run.D[s0] ? 0.03 : 0.14), shapes: [], look: [cyl(0, 0, 0, 0.82, 0.14, o.c || C.hot, { mat: MAT.gloss })] }], deco: [cyl(0, 0, 0.04, 1.05, 0.05, C.steel, { mat: MAT.metal })],
      step(run, dt, ev) {
        const b = run.ball;
        if ((b.x - f.x) ** 2 + (b.y - f.y) ** 2 < 1.1 && Math.abs(b.z - f.z) < 1.2 && b.on && (!run.D[s0] || (o.for && run.clock - run.D[s0] > 0.5))) { if (!run.D[s0]) ev('click', this); run.D[s0] = run.clock; }
        if (o.for && run.D[s0] && run.clock - run.D[s0] > o.for) { run.D[s0] = 0; ev('shut'); }
      },
      reset(run, s) { if (f.s > s) run.D[s0] = 0; },
    };
  },
  key(o, f, k) {
    const s0 = k.flag(o.id);
    return {
      reach: 1.6, slots: [s0], bodies: [{ pose: (t, run, q) => spinUp(setPose(q, f, 0, 0, 0.95 + Math.sin(t * 3) * 0.1), t * 2), shapes: [], hide: (run) => (run.D[s0] ? 0 : 1), look: [ring(0, 0, 0.32, 0.3, '#ffd23f', { mat: MAT.gloss, ...ALONG_Y, s: [0.3, 0.3, 0.4] }), cyl(0, 0, -0.25, 0.09, 0.36, '#ffd23f', { mat: MAT.gloss }), box(0.16, 0, -0.5, 0.13, 0.07, 0.07, '#ffd23f', { mat: MAT.gloss }), box(0.13, 0, -0.28, 0.1, 0.07, 0.07, '#ffd23f', { mat: MAT.gloss })] }],
      step(run, dt, ev) { const b = run.ball; if (!run.D[s0] && (b.x - f.x) ** 2 + (b.y - f.y) ** 2 + (b.z - f.z - 0.6) ** 2 < 1.3) { run.D[s0] = run.clock; ev('key', this); } },
      reset(run, s) { if (f.s > s) run.D[s0] = 0; },
    };
  },
  door(o, f, k) { // sinks into the road when its button is pressed or its key is found
    const s0 = k.flag(o.on), C = k.pal, hz = 1.2, open = (t, run) => (run.D[s0] ? smooth((t - run.D[s0]) / 0.6) : 0), hx = o.hx || f.hw;
    return { reach: hx + 1.5, bodies: [{ pose: (t, run, q) => setPose(q, f, 0, 0, hz - open(t, run) * (hz * 2 + 0.1)), shapes: [{ k: 'box', hx, hy: 0.3, hz }], bounce: 0.3, look: [box(0, 0, 0, hx, 0.3, hz, o.c || C.hot, { mat: MAT.gloss }), pic(0, -0.32, 0.1, 0.75, 0.75, o.key ? 'lock' : 'stop')] }], hit(run, c, vn, ev) { if (run.help && !run.D[s0]) { run.D[s0] = run.clock; ev('click', this); } }, deco: [-1, 1].map((s) => box(s * (hx + 0.35), 0, 1.35, 0.3, 0.45, 1.6, C.post, { mat: MAT.gloss })) };
  },
  bridge(o, f, k) { // a piece of road that swings up into place
    const s0 = k.flag(o.on), { len = 6, hx = f.hw } = o, C = k.pal, up = (t, run) => (run.D[s0] ? smooth((t - run.D[s0]) / 0.9) : 0), th = 0.25;
    return { reach: len + 1, mid: [0, len / 2, 0], bodies: [{ pose: (t, run, q) => setPose(q, f, 0, len / 2, -th - 7 * (1 - up(t, run))), shapes: [{ k: 'box', hx, hy: len / 2, hz: th }], surf: 'mover', look: [box(0, 0, 0, hx, len / 2, th, o.c || C.lift, { mat: MAT.gloss }), box(0, 0, th + 0.01, hx - 0.25, len / 2 - 0.25, 0.02, '#ffffff')] }] };
  },
  dominoes(o, f, k) { // big tiles that topple one after another and lie down as a bridge
    const { n = 6, each = 2.3 } = o, s0 = o.on ? k.flag(o.on) : k.slot(), th = 0.2, C = k.pal, cols = [C.hot, C.trim, C.lift, C.wall], hx = o.hx || f.hw - 0.1, FALL = 0.5;
    const angle = (t, run, i) => { const t0 = run.D[s0], d = t0 ? t - t0 - i * 0.17 : 0; return d <= 0 ? 0 : Math.min(1, (d / FALL) ** 2) * 90; };
    return {
      reach: n * each + 2, mid: [0, (n * each) / 2, 1], slots: [s0],
      bodies: Array.from({ length: n }, (_, i) => ({ pose: (t, run, q) => nod(setPose(q, f, 0, i * each + 0.05, -th), -angle(t, run, i) * DEG), shapes: [{ k: 'box', hx, hy: th, hz: each / 2 - 0.03, z: each / 2 }], surf: 'mover', bounce: 0.1, look: [box(0, 0, each / 2, hx, th, each / 2 - 0.03, cols[i % cols.length], { mat: MAT.gloss }), pic(0, -th - 0.015, each / 2, 0.8, 0.8, 'n' + ((i % 10) + 1))] })),
      deco: Array.from({ length: n }, (_, i) => cyl(0, i * each + 0.05, -th - 2.6, 0.25, 2.5, C.post, { mat: MAT.gloss })),
      hit(run, c, vn, ev) { if (!o.on && !run.D[s0] && vn < 0) { run.D[s0] = run.clock; ev('topple', this); } },
      topples: { slot: s0, n, gap: 0.17, fall: FALL },
      reset(run, s) { if (f.s > s) run.D[s0] = 0; },
    };
  },

  /* ----- things to smash ----- */
  bricks(o, f, k) {
    const list = o.list, need = o.need || 0, road = f.road, C = k.pal, cols = o.cols || [C.hot, C.trim, C.lift, C.wall, C.post];
    const S = list.map(() => k.slot()), r = seeded(o.seed || 7);
    let reach = 1;
    const shapes = list.map((b, i) => {
      const { x, y, z, hx = 0.5, hy = 0.5, hz = 0.5 } = b;
      reach = Math.max(reach, Math.hypot(x, y, z) + Math.max(hx, hy, hz) + 0.3);
      return b.pin ? { k: 'cap', axis: 2, r: 0.3, l: 0.5, x, y, z: z + 0.8, slot: S[i], i } : { k: 'box', hx, hy, hz, x, y, z: z + hz, slot: S[i], i };
    });
    const half = (i) => { const b = list[i]; return b.pin ? [0.3, 0.3, 0.8] : [b.hx ?? 0.5, b.hy ?? 0.5, b.hz ?? 0.5]; };
    const above = list.map((b, i) => list.map((c, j) => j).filter((j) => { const c = list[j], p = half(i), q = half(j); return j !== i && Math.abs(c.z - b.z - p[2] * 2) < 0.12 && Math.abs(c.x - b.x) < p[0] + q[0] - 0.08 && Math.abs(c.y - b.y) < p[1] + q[1] - 0.08; }));
    const below = list.map((_, j) => list.map((c, i) => i).filter((i) => above[i].includes(j)));
    const look = list.map((b, i) => { const p = half(i), c = b.c || cols[Math.floor(r() * cols.length)]; return b.egg ? ((q) => [ball(0, 0, -0.15, [0.46, 0.46, 0.62], q, { mat: MAT.gloss }), ...[[0.28, -0.3, 0.1], [-0.3, -0.26, -0.2], [0.05, -0.42, -0.35], [-0.1, -0.33, 0.25]].map(([x, y, z]) => ball(x, y, z, 0.11, shade(q, 0.72)))])(['#ffd9ec', '#d6f0ff', '#e4ffd2', '#fff0b8'][i % 4]) : b.pin ? [{ m: 'pin', p: [0, 0, 0], s: [0.62, 0.62, 0.8], c: '#ffffff', mat: MAT.gloss }] : [box(0, 0, 0, ...p, c, { mat: o.mat ?? MAT.gloss }), ...(b.n != null ? [pic(0, -p[1] - 0.015, 0, p[2] * 0.85, p[2] * 0.85, 'n' + b.n)] : [])]; });
    return {
      reach, slots: S, list, look, brick: true, need, half, final: !!o.final,
      bodies: [{ pose: fixed(f), still: true, shapes, look: [], bounce: 0.3 }],
      where: (i) => { const p = half(i), b = list[i]; return [b.x, b.y, b.z + p[2]]; },
      hit(run, c, vn, ev) {
        const b = run.ball, sp = Math.hypot(b.vx, b.vy, b.vz);
        if (need && sp < need && !run.help) { if (vn < -1) ev('thud'); return undefined; }
        // resting on top of it, or just brushing past
        if (vn > -0.8 && sp < 2) return undefined;
        const i = c.shape.i, out = [], D = run.D, push = Math.max(sp, 3);
        const knock = (j, t, vx, vy, vz) => { if (D[S[j]] && D[S[j]] <= t) return; const isNew = !D[S[j]]; D[S[j]] = t; if (isNew) out.push({ i: j, t, v: [vx, vy, vz] }); queue.push([j, t, vx, vy, vz]); };
        const queue = [];
        knock(i, run.clock, b.vx * 0.95, b.vy * 0.95, b.vz * 0.3 + 1.5);
        while (queue.length) {
          const [j, t, vx, vy, vz] = queue.shift(), v = Math.hypot(vx, vy, vz), a = list[j], lx = vx * f.rx + vy * f.ry + vz * f.rz, ly = vx * f.tx + vy * f.ty + vz * f.tz;
          if (v > 4.5) for (let q = 0; q < list.length; q++) { // it flies into the next one
            if (D[S[q]]) continue;
            const e = list[q], dx = e.x - a.x, dy = e.y - a.y, dz = e.z - a.z, d = Math.hypot(dx, dy, dz);
            if (d < 1.55 && (dx * lx + dy * ly) / (d * v) > 0.35 && Math.abs(dz) < 0.9) knock(q, t + (d - 0.9) / v, vx * 0.72, vy * 0.72, vz * 0.5 + 0.8);
          }
          for (const q of above[j]) if (!D[S[q]] && below[q].filter((w) => D[S[w]]).length * 2 >= below[q].length) knock(q, t + 0.1, vx * 0.22, vy * 0.22, 0);
        }
        run.smashed += out.length;
        const soft = Math.max(0.55, 1 - 0.05 / Math.max(0.5, push / 9));
        b.vx *= soft; b.vy *= soft; b.vz *= soft;
        ev('smash', { th: this, list: out });
        return 'through';
      },
      reset(run, s) { if (f.s > s) for (const q of S) run.D[q] = 0; },
    };
  },

  /* ----- numbers, for little ones ----- */
  number(o, f, k) { // a big number painted on the road: it lights up and is said out loud
    const s0 = k.slot(), { r = 1.25 } = o;
    return {
      reach: r + 1, slots: [s0], n: o.n, bodies: [{ pose: fixed(f, 0, 0, 0.02), still: true, shapes: [], lit: (run) => (run.D[s0] ? 1 : 0), look: [cyl(0, 0, 0, r, 0.03, k.pal.tile || '#ffffff', { mat: MAT.gloss, glow: true }), pic(0, 0, 0.04, r * 0.78, r * 0.78, 'n' + o.n, { flat: true })] }],
      step(run, dt, ev) { const b = run.ball; if (!run.D[s0] && b.on && (b.x - f.x) ** 2 + (b.y - f.y) ** 2 < (r + 0.35) ** 2 && Math.abs(b.z - f.z) < 1.6) { run.D[s0] = run.clock; ev('num', o.n); } },
    };
  },
  choice(o, f, k) { // three ways through: only one has the right number (sum: [2, 3] asks for 2 + 3)
    const { opts, ok, gap = 2.6 } = o, C = k.pal, n = opts.length, X = opts.map((_, i) => (i - (n - 1) / 2) * gap), done = k.slot(), said = k.slot(), last = k.slot(), hw = gap / 2 - 0.18;
    return {
      reach: (n * gap) / 2 + 2, mid: [0, 0, 1], slots: [done, said, last], quiz: o,
      bodies: [
        ...X.map((x, i) => ({ i, pose: fixed(f, x, 0, 1.05), still: true, right: i === ok, off: (run) => i === ok, bounce: 0.9, kick: 6, shapes: [{ k: 'box', hx: hw, hy: 0.16, hz: 1.05 }], lit: (run) => (i === ok && run.D[said] && !run.D[done] && Math.sin(run.clock * 6) > -0.2 ? 1 : 0), hide: i === ok ? (run) => (run.D[done] ? 0 : 1) : null, look: [box(0, 0, 0, hw, 0.1, 1.02, ['#ff8fc4', '#7cc8ff', '#ffd23f', '#9be15d'][i % 4], { mat: MAT.gloss, glow: true }), pic(0, -0.13, 0.05, 0.85, 0.85, 'n' + opts[i])] })),
        { pose: fixed(f), still: true, bounce: 0.4, shapes: Array.from({ length: n + 1 }, (_, i) => ({ k: 'cyl', axis: 2, r: 0.2, l: 1.3, x: X[0] - gap / 2 + i * gap, z: 1.3 })), look: Array.from({ length: n + 1 }, (_, i) => [cyl(X[0] - gap / 2 + i * gap, 0, 1.25, 0.2, 1.35, C.post, { mat: MAT.gloss }), ball(X[0] - gap / 2 + i * gap, 0, 2.7, 0.32, C.trim, { mat: MAT.gloss })]).flat() },
      ],
      // the wrong gate: says so (not over and over), and the right one starts to glow
      hit(run, c, vn, ev) {
        const g = c.body.i, since = run.clock - run.D[said];
        if (g == null || vn >= -0.3 || !(since > 5 || (since > 0.7 && run.D[last] !== g + 1))) return;
        run.D[said] = run.clock; run.D[last] = g + 1;
        ev('wrong', { got: opts[g], want: opts[ok], sum: o.sum });
      },
      step(run, dt, ev) {
        if (run.D[done]) return;
        const b = run.ball, dx = b.x - f.x, dy = b.y - f.y, y = dx * f.tx + dy * f.ty, x = dx * f.rx + dy * f.ry;
        if (y > -0.4 && y < 1.5 && Math.abs(x - X[ok]) < gap / 2 && Math.abs(b.z - f.z) < 2) { run.D[done] = run.clock; ev('right', { n: opts[ok], x: f.x + f.rx * X[ok], y: f.y + f.ry * X[ok], z: f.z + 1 }); }
      },
    };
  },
};

/* ---------- piles of blocks ---------- */
/** Rows of blocks: w across, h high, d deep, a half step sideways on every other row. */
export function brickWall(w, h, d = 1, o = {}) {
  const { hx = 0.5, hy = 0.5, hz = 0.45 } = o, out = [];
  for (let k = 0; k < d; k++) for (let j = 0; j < h; j++) for (let i = 0; i < w - (j % 2); i++) out.push({ x: (i - (w - 1) / 2 + (j % 2) / 2) * hx * 2.04, y: k * hy * 2.04, z: j * hz * 2, hx, hy, hz });
  return out;
}
export function pyramid(n, o = {}) {
  const { h = 0.5 } = o, out = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) for (let k = 0; k < n - j; k++) out.push({ x: (i - (n - j - 1) / 2) * h * 2.03, y: (k - (n - j - 1) / 2) * h * 2.03, z: j * h * 2, hx: h, hy: h, hz: h });
  return out;
}
export function tower(n, h = 6, o = {}) {
  const { r = 1.7, b = 0.42 } = o, out = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * TAU; out.push({ x: Math.sin(a) * r, y: Math.cos(a) * r, z: j * b * 2, hx: b, hy: b, hz: b }); }
  return out;
}
export function pins(rows = 4, gap = 1.15) {
  const out = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i <= j; i++) out.push({ x: (i - j / 2) * gap, y: j * gap * 0.88, z: 0, pin: true });
  return out;
}
export const shiftAll = (list, x = 0, y = 0, z = 0) => list.map((b) => ({ ...b, x: b.x + x, y: b.y + y, z: b.z + z }));
