/*
 * roll3-fire.js — what there is only on Dragon Mountain in Roll Along: things to get past with good timing and a steady
 * hand. They follow the same rules as the things in roll3-things.js.
 *
 *   vent   a hole in the road that blows fire up every P seconds; it glows for a moment before (ph: when, 0 to 1)
 *   rain   little fireballs that fall on the next `run` of road, `n` every P seconds. A ring on the road shows where
 *          each one will land, growing until it does
 *   rafts  n rafts in a row that drift from side to side over the lava: wait until the next one is beside yours
 * With the helper on, fire doesn't hurt.
 */
import { clamp, smooth } from './roll3-road.js';
import { MAT, setPose, fixed, lean, frac, box, cyl, ball, cone, ring } from './roll3-things.js';

const TAU = Math.PI * 2, GLOW = { mat: MAT.glow };
/** Is the ball coming up to f? (so that it can be told what to look for) */
const near = (f, run, far = 8) => { const b = run.ball, y = (b.x - f.x) * f.tx + (b.y - f.y) * f.ty + (b.z - f.z) * f.tz; return y > -far && y < 0 && run.road === f.road.n; };

/** How high the fire of a vent is at w (0 to 1 through its time): up fast, and down again. */
const ON = 0.36, WARN = 0.76;
const flame = (w) => (w > ON ? 0 : Math.min(1, w / 0.05, (ON - w) / 0.07));

export const FIRE = {
  vent(o, f, k) {
    const { P = 3, ph = 0, r = 0.62 } = o, C = k.pal, said = k.slot(), at = (t) => frac(t / P + ph);
    return {
      reach: 3.2, mid: [0, 0, 1], slots: [said], vent: true, ...(o.quiet ? {} : { sound: 'flame', press: (t) => flame(at(t)) }),
      bodies: [
        { pose: fixed(f), off: (run) => run.help || flame(at(run.clock)) < 0.6, hide: (run) => { const v = flame(at(run.clock)); return v && v * (0.94 + 0.08 * Math.sin(run.clock * 31 + f.x * 5)); }, shapes: [{ k: 'cyl', axis: 2, r, l: 1, z: 1 }], bounce: 0.3, kick: 5.5, knock: true,
          look: [cone(0, 0, 1.35, r * 1.02, 1.35, '#ff6a14', GLOW), ball(0, 0, 0.42, [r * 1.02, r * 1.02, 0.5], '#ff6a14', GLOW), cone(0.05, -0.1, 1.05, r * 0.74, 1.0, '#ffb01f', GLOW), cone(0, -0.22, 0.75, r * 0.5, 0.7, '#fff0a0', GLOW), ball(r * 0.5, 0, 2.3, 0.12, '#ffb01f', GLOW), ball(-r * 0.6, 0, 1.9, 0.1, '#ff8a1f', GLOW)] },
        { pose: fixed(f, 0, 0, 0.02), shapes: [], hide: (run) => { const w = at(run.clock); return w < ON ? 1 : w > WARN ? 0.35 + 0.65 * smooth((w - WARN) / (1 - WARN)) * (0.92 + 0.08 * Math.sin(run.clock * 40)) : 0.35; }, look: [cyl(0, 0, 0.02, r * 0.86, 0.02, '#ff8a1f', GLOW), cyl(0, 0, 0.032, r * 0.5, 0.02, '#ffe27a', GLOW)] },
      ],
      deco: [cyl(0, 0, 0, r + 0.16, 0.02, C.post), ring(0, 0, 0.03, r + 0.06, C.trim, { mat: MAT.metal, s: [r + 0.05, r + 0.05, 0.5] })],
      step(run, dt, ev) { if (!o.quiet && !run.D[said] && near(f, run)) { run.D[said] = 1; ev('flames'); } },
    };
  },

  rain(o, f, k) {
    const { run: len = 20, n = 8, P = 3.4, r = 0.55, lanes = 3, odd = 3 } = o, road = f.road, said = k.slot(), C = k.pal, HIT = 0.5, GO = 0.3;
    const at = (i, t) => { const u = t / P + ((i * odd) % n) / n, c = Math.floor(u), g = Math.abs(Math.sin((i + 1) * 12.9898 + c * 78.233) * 43758.5453), q = lanes > 1 ? (Math.floor((g - Math.floor(g)) * lanes) / (lanes - 1)) * 2 - 1 : 0, s = f.s + ((i + 0.5) / n) * len; return { w: u - c, s, x: q * (road.at(s).hw - 0.85) }; };
    return {
      reach: len / 2 + 9, mid: [0, len / 2, 0], slots: [said], sound: 'fireball', beat: P / n,
      bodies: Array.from({ length: n }, (_, i) => [
        { off: (run) => { const { w } = at(i, run.clock); return run.help || w < GO || w > HIT + 0.05; }, hide: (run) => { const { w } = at(i, run.clock); return w < GO || w > HIT + 0.09 ? 0 : w > HIT ? 1 + 1.1 * Math.sin(((w - HIT) / 0.09) * Math.PI) : 1; },
          pose(t, run, q) { const { w, s, x } = at(i, t), u = clamp((w - GO) / (HIT - GO), 0, 1); return setPose(q, road.at(s, x, r + 11 * (1 - u * u))); },
          shapes: [{ k: 'ball', r }], bounce: 0.3, kick: 4.5, knock: true, look: [ball(0, 0, 0, r, '#ff8a1f', GLOW), ball(0, -0.12, 0.04, r * 0.72, '#ffe27a', GLOW), cone(0, 0, r * 1.5, r * 0.8, r * 1.2, '#ff5a14', GLOW)] },
        { shapes: [], hide: (run) => { const { w } = at(i, run.clock); return w > HIT ? 0 : 0.3 + 0.7 * smooth(w / HIT); }, pose(t, run, q) { const { s, x } = at(i, t); return setPose(q, road.at(s, x, 0.03)); },
          look: [cyl(0, 0, 0, 0.84, 0.012, C.hot, { mat: MAT.gloss, glow: true }), cyl(0, 0, 0.008, 0.64, 0.012, '#3a2a4a'), cyl(0, 0, 0.016, 0.3, 0.012, C.trim, { mat: MAT.gloss })] },
      ]).flat(),
      step(run, dt, ev) { if (!run.D[said] && near(f, run)) { run.D[said] = 1; ev('rain'); } },
    };
  },

  rafts(o, f, k) {
    const { n = 3, hx = 1.5, hy = 1.5, gap = 0.22, sway = 2.1, P = 5, ph = 0, apart = 0.5 } = o, C = k.pal, th = 0.26, step = hy * 2 + gap, said = k.slot();
    const rims = [-1, 1].map((s) => ({ k: 'box', x: s * (hx - 0.1), z: th + 0.16, hx: 0.1, hy, hz: 0.16 }));
    return {
      reach: (n * step) / 2 + hx + sway + 1, mid: [0, (n * step) / 2, 0], slots: [said],
      bodies: Array.from({ length: n }, (_, i) => ({
        pose: (t, run, q) => { const a = TAU * (t / P + ph + i * apart); return lean(setPose(q, f, sway * Math.sin(a), hy + 0.1 + i * step, -th - 0.03), 0.025 * Math.cos(a)); },
        shapes: [{ k: 'box', hx, hy, hz: th }, ...rims], surf: 'mover',
        look: [...[-1, 0, 1].map((j) => box(j * hx * 0.667, 0, 0, hx * 0.32, hy, th, j ? '#c98f5a' : '#dba46c', { mat: MAT.wood })), ...[-1, 1].map((s) => box(0, s * hy * 0.62, th + 0.02, hx - 0.2, 0.16, 0.035, C.trim, { mat: MAT.gloss })), ...rims.map((q) => box(q.x, 0, q.z, q.hx, hy, q.hz, i % 2 ? C.lift : C.hot, { mat: MAT.gloss }))],
      })),
      step(run, dt, ev) { if (!run.D[said] && near(f, run)) { run.D[said] = 1; ev('rafts'); } },
    };
  },
};
