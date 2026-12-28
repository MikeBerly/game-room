/*
 * hockey-folk.js — the ones you play air hockey against, drawn in 3D: they stand behind the far goal, their eyes follow the
 * puck, a stretchy arm holds the paddle, and they are happy or sad about a goal. And the little fans beside the table.
 *
 *   drawFolk(d, f, o, sim)   f: { who, hands: [numbers of their paddles], glad, sad, wave (when it began, o.t), end: 'won' | 'lost' }
 *   drawFans(d, o, sim)      o.fans: { near, far: when they began to cheer (o.t), colors: [near, far] }
 * Everyone looks towards -y (at you), and at o.you (a place, the camera) when that is set. Sizes are in table units.
 */
import { MAT, shade } from './roll3-things.js';
import { clamp, lerp, smooth } from './hockey-math.js';

const TAU = Math.PI * 2, { gloss: G, soft: S, glow: GL, metal: MT } = MAT, INK = '#1d2142';
const p = (m, at, s, c, mat = G, more) => ({ m, p: at, s, c, mat, ...more });
const pose = (x, y, z, turn = 0, k = 1) => { const c = Math.cos(turn) * k, s = Math.sin(turn) * k; return [x, y, z, c, s, 0, -s, c, 0, 0, 0, k]; };
const mix = (o, i, j, a) => { const c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) { const u = o[i + k], v = o[j + k]; o[i + k] = u * c + v * s; o[j + k] = v * c - u * s; } return o; };
const up = (o, a) => mix(o, 6, 9, -a), side = (o, a) => mix(o, 3, 9, a), round = (o, a) => mix(o, 3, 6, a); // the face up, to one side, round
const at = (o, x, y, z) => [0, 1, 2].map((i) => o[i] + o[3 + i] * x + o[6 + i] * y + o[9 + i] * z);
const inside = (o, x, y, z) => { const q = at(o, x, y, z); return [...q, ...o.slice(3)]; }; // the same way up, somewhere else

/** Eyes that look at something, blink, close when happy; and a mouth. */
function face(add, m, { x = 0.42, y = -0.86, z = 0.2, r = 0.2, my = -0.98, mz = -0.32, mw = 0.3, ink = INK, white = '#ffffff', brow = null, cheeks = '#ff9aa8', cx = 0.66, cz = -0.18, cy = -0.78 }) {
  const shut = m.blink || m.glad;
  for (const s of [-1, 1]) {
    if (shut) for (const q of [-1, 1]) add(p('box', [s * x + q * r * 0.42, y - r * 0.35, z + (m.glad ? 0.02 : 0)], [r * 0.56, 0.03, 0.04], ink, 0, { turn: [1, q * (m.glad ? 0.75 : 0.05)] }));
    else {
      add(p('orb', [s * x, y, z], [r, r * 0.62, r * 1.18 * (m.sad ? 0.8 : 1)], white));
      add(p('orb', [s * x + m.gx * r * 0.42, y - r * 0.42, z + m.gz * r * 0.42 - (m.sad ? r * 0.2 : 0)], [r * 0.56, r * 0.42, r * 0.68], ink));
      add(p('orb', [s * x + m.gx * r * 0.42 + r * 0.16, y - r * 0.8, z + m.gz * r * 0.42 + r * 0.26], [r * 0.17, r * 0.1, r * 0.17], '#ffffff', GL));
    }
    const b = m.cross ? 0.42 : m.sad ? -0.45 : brow ? 0 : null;
    if (b !== null) add(p('box', [s * x, y - r * 0.35, z + r * (m.cross ? 1.15 : 1.6)], [r * 0.9, 0.05, 0.05], brow || ink, 0, { turn: [1, s * b] }));
    if (cheeks) add(p('orb', [s * cx, cy, cz], [0.15, 0.06, 0.1], cheeks, S));
  }
  if (m.glad) { add(p('orb', [0, my, mz - 0.05], [mw * 0.8, 0.1, mw * 0.72], '#7a1f35')); add(p('orb', [0, my - 0.05, mz - 0.2], [mw * 0.5, 0.08, mw * 0.3], '#ff7a90')); }
  else for (let i = -7; i <= 7; i++) add(p('orb', [(i / 7) * mw, my + (i * i) * 0.0015, mz + (m.sad ? -1 : 1) * (i * i / 49 - 0.5) * mw * (m.cross ? 0.12 : 0.5)], [0.045, 0.04, 0.042], ink));
}
const pair = (add, f) => { add(f(-1)); add(f(1)); };

/**
 * c: the colour of its arms. head: how high its head is, and how big everything is. body(add, m), top(add, m): what it is
 * made of; m has t (the time), glad, sad, gx, gz (where it looks), blink.
 */
const FOLK = {
  bear: {
    c: '#b9793f', hand: '#8f5a35', head: 2.5,
    body(add) {
      add(p('ball', [0, 0, 0.9], [1.12, 0.92, 1.25], '#b9793f', S)); add(p('orb', [0, -0.42, 0.8], [0.8, 0.6, 0.95], '#f0cf9f', S));
      add(p('hoop', [0, 0, 1.86], [0.72, 0.66, 0.6], '#3f8cff', S)); add(p('box', [0.42, -0.78, 1.42], [0.17, 0.07, 0.42], '#3f8cff', S, { turn: [1, 0.12] })); add(p('box', [0.42, -0.8, 1.2], [0.175, 0.075, 0.07], '#ffffff', S, { turn: [1, 0.12] }));
    },
    top(add, m) {
      add(p('ball', [0, 0, 0], [1.02, 0.9, 0.9], '#b9793f', S));
      pair(add, (s) => p('orb', [s * 0.78, 0.05, 0.72], [0.36, 0.22, 0.36], '#b9793f', S)); pair(add, (s) => p('orb', [s * 0.78, -0.12, 0.72], [0.2, 0.1, 0.2], '#f0cf9f', S));
      add(p('orb', [0, -0.74, -0.2], [0.46, 0.34, 0.34], '#f0cf9f', S)); add(p('orb', [0, -1.06, -0.02], [0.16, 0.1, 0.12], '#3a2418'));
      face(add, m, { my: -1.02, mz: -0.36, mw: 0.2, z: 0.24, x: 0.4 });
    },
  },
  dino: {
    c: '#5fc77a', hand: '#4bb067', head: 3.55,
    body(add) {
      add(p('ball', [0, 0.25, 0.75], [1.35, 1.2, 1.15], '#5fc77a', S)); add(p('orb', [0, -0.35, 0.6], [0.95, 0.75, 0.9], '#fff3cf', S));
      for (let i = 0; i < 6; i++) { const u = i / 5; add(p('ball', [0, lerp(0.05, 0, u), lerp(1.5, 3.1, u)], [lerp(0.72, 0.5, u), lerp(0.7, 0.5, u), 0.42], '#5fc77a', S)); add(p('orb', [0, lerp(-0.42, -0.36, u), lerp(1.4, 3, u)], [lerp(0.42, 0.28, u), 0.32, 0.36], '#fff3cf', S)); }
      for (let i = 0; i < 4; i++) add(p('cone', [0, 0.6 + (3 - i) * 0.14, 1.6 + i * 0.5], [0.2, 0.2, 0.22], '#ff9a4a', G, { turn: [0, -1] }));
    },
    top(add, m) {
      add(p('ball', [0, -0.05, 0.05], [0.92, 0.95, 0.72], '#5fc77a', S)); add(p('orb', [0, -0.72, -0.18], [0.66, 0.5, 0.42], '#8fe0a0', S));
      pair(add, (s) => p('orb', [s * 0.2, -1.17, 0.02], [0.06, 0.05, 0.07], '#2f7a48')); pair(add, (s) => p('orb', [s * 0.5, 0.1, 0.66], [0.17, 0.17, 0.12], '#ff9a4a')); add(p('orb', [0, 0.25, 0.78], [0.2, 0.2, 0.13], '#ff9a4a'));
      face(add, m, { x: 0.46, y: -0.62, z: 0.46, r: 0.23, my: -1.16, mz: -0.28, mw: 0.36, cx: 0.62, cy: -0.92, cz: -0.12 });
    },
  },
  jelly: {
    c: '#ff6fa5', hand: '#ff4d8d', head: 1.55, wobble: 1,
    body(add, m) {
      add(p('cyl', [0, 0, -0.42], [1.5, 1.3, 0.1], '#ffffff')); // its plate
      add(p('ball', [0, 0, 0.55], [1.42, 1.2, 1.1], '#ff6fa5')); add(p('orb', [0, 0, 0.05], [1.5, 1.28, 0.62], '#ff5b98'));
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35; add(p('orb', [Math.sin(a) * 1.28, Math.cos(a) * 1.1, 0], [0.34, 0.34, 0.5], '#ff85b3')); }
    },
    top(add, m) {
      add(p('ball', [0, 0, 0.05], [1.12, 0.96, 0.95], '#ff7fb0'));
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; add(p('orb', [Math.sin(a) * 0.6, Math.cos(a) * 0.52, 0.78], [0.34, 0.34, 0.26], '#fffaf2', S)); }
      add(p('ball', [0, 0, 1.02], [0.5, 0.5, 0.3], '#fffaf2', S));
      const b = Math.sin(m.t * 5) * 0.08; // a strawberry on top
      add(p('cone', [b, -0.05, 1.5], [0.36, 0.36, 0.36], '#ff2f4a', G, { turn: [0, Math.PI] })); add(p('orb', [b, -0.05, 1.76], [0.36, 0.36, 0.2], '#ff2f4a'));
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; add(p('orb', [b + Math.sin(a) * 0.2, -0.05 + Math.cos(a) * 0.2, 1.95], [0.17, 0.17, 0.06], '#4fc25a')); }
      for (const [x, z] of [[-0.16, 1.62], [0.14, 1.5], [0.02, 1.72]]) add(p('orb', [b + x, -0.36, z], [0.035, 0.03, 0.05], '#ffe08a'));
      face(add, m, { x: 0.44, y: -0.86, z: 0.18, r: 0.22, my: -0.96, mz: -0.24, mw: 0.28, cheeks: '#ff3d7f' });
    },
  },
  penguin: {
    c: '#33406b', hand: '#33406b', head: 2.45, flat: true,
    body(add) {
      add(p('ball', [0, 0, 0.8], [1.12, 0.95, 1.3], '#33406b', S)); add(p('orb', [0, -0.3, 0.7], [0.86, 0.75, 1.1], '#ffffff', S));
      add(p('hoop', [0, 0, 1.78], [0.8, 0.72, 0.62], '#ff5a5a', S)); add(p('box', [-0.45, -0.84, 1.36], [0.17, 0.07, 0.4], '#ff5a5a', S, { turn: [1, -0.12] })); add(p('box', [-0.45, -0.86, 1.14], [0.175, 0.075, 0.06], '#ffffff', S, { turn: [1, -0.12] }));
    },
    top(add, m) {
      add(p('ball', [0, 0, 0], [0.98, 0.88, 0.86], '#33406b', S)); pair(add, (s) => p('orb', [s * 0.36, -0.42, 0.06], [0.44, 0.48, 0.5], '#ffffff', S)); add(p('orb', [0, -0.4, -0.3], [0.62, 0.48, 0.36], '#ffffff', S));
      add(p('cone', [0, -1.1, -0.12], [0.24, 0.17, 0.27], '#ff9a2a', G, { turn: [0, Math.PI / 2] }));
      add(p('orb', [0, 0.05, 0.62], [0.9, 0.82, 0.46], '#ff5a5a', S)); add(p('hoop', [0, 0.02, 0.5], [0.86, 0.78, 0.5], '#ffffff', S)); add(p('ball', [0, 0.05, 1.15], [0.24, 0.24, 0.24], '#ffffff', S));
      face(add, m, { x: 0.36, y: -0.82, z: 0.16, r: 0.19, my: -0.9, mz: -0.46, mw: 0.2, cx: 0.62, cz: -0.22, cy: -0.7 });
    },
  },
  robot: {
    c: '#9aa8c8', hand: '#ffb43f', head: 2.5, joint: true,
    body(add, m) {
      add(p('box', [0, 0, 0.75], [1.05, 0.72, 0.98], '#5fc3e0', G)); add(p('box', [0, -0.74, 0.8], [0.66, 0.04, 0.56], '#fff7e8'));
      for (const [i, c] of ['#ff5b5b', '#ffd23f', '#5dea7a'].entries()) add(p('orb', [(i - 1) * 0.36, -0.8, 1.05], [0.12, 0.08, 0.12], c, GL), Math.floor(m.t * 3) % 3 === i ? 0.7 : 0);
      for (let i = 0; i < 5; i++) add(p('box', [(i - 2) * 0.22, -0.8, 0.5], [0.08, 0.03, 0.1 + 0.16 * Math.abs(Math.sin(m.t * 4 + i * 1.3))], '#ff8a3d', GL));
      add(p('cyl', [0, 0, 1.85], [0.28, 0.28, 0.16], '#8a93a8', MT)); pair(add, (s) => p('ball', [s * 1.12, 0, 1.25], [0.32, 0.32, 0.32], '#ffb43f'));
    },
    top(add, m) {
      add(p('box', [0, 0, 0.05], [1.05, 0.74, 0.78], '#5fc3e0', G)); add(p('box', [0, -0.74, 0.06], [0.86, 0.05, 0.6], '#1b2348'));
      pair(add, (s) => p('cyl', [s * 1.12, 0, 0.05], [0.26, 0.26, 0.1], '#ffb43f', G, { turn: [1, Math.PI / 2] }));
      add(p('cyl', [0, 0, 1.02], [0.06, 0.06, 0.22], '#8a93a8', MT)); add(p('ball', [0, 0, 1.34], [0.2, 0.2, 0.2], m.glad ? '#5dea7a' : m.sad ? '#5fa8ff' : '#ff5b5b', GL), 0.4 + 0.4 * Math.sin(m.t * 6));
      // a face made of lights
      const c = m.glad ? '#7dffb0' : m.sad ? '#8fc4ff' : '#7dfcff';
      for (const s of [-1, 1]) {
        if (m.glad || m.blink) for (const q of [-1, 1]) add(p('box', [s * 0.38 + q * 0.1, -0.82, 0.2], [0.13, 0.03, 0.04], c, GL, { turn: [1, q * (m.glad ? 0.7 : 0)] }), 0.6);
        else add(p('box', [s * 0.38 + m.gx * 0.1, -0.82, 0.22 + m.gz * 0.08], [0.13, 0.03, m.sad ? 0.1 : 0.19], c, GL), 0.6);
      }
      for (let i = -3; i <= 3; i++) add(p('box', [i * 0.1, -0.82, -0.24 + (m.sad ? -1 : 1) * (i * i / 9 - 0.5) * (m.glad ? 0.24 : 0.12)], [0.055, 0.03, 0.045], c, GL), 0.6);
    },
  },
  alien: {
    c: '#a06bff', hand: '#c79bff', head: 2.1,
    body(add) {
      add(p('ball', [0, 0, 0.6], [1.15, 0.95, 1.05], '#a06bff', S)); add(p('orb', [0, -0.42, 0.5], [0.78, 0.6, 0.76], '#d9c2ff', S));
      for (const [x, z, k] of [[-0.86, 1.05, 0.17], [0.92, 0.75, 0.13], [0.74, 1.25, 0.11]]) add(p('orb', [x, -0.4, z], [k, k, k], '#5dea9a'));
    },
    top(add, m) {
      add(p('ball', [0, 0, -0.05], [1.18, 0.98, 0.82], '#a06bff', S));
      for (const [x, z, k] of [[-0.62, 0.5, 0.14], [0.7, 0.42, 0.12], [0.1, 0.72, 0.1]]) add(p('orb', [x, -0.36, z], [k, k, k], '#5dea9a'));
      // its eyes are on stalks
      for (const s of [-1, 1]) {
        const w = Math.sin(m.t * 2.6 + s) * 0.08, X = s * 0.52 + w, Z = 1.08 + Math.cos(m.t * 2.1 + s) * 0.05;
        for (let i = 0; i < 4; i++) { const u = i / 4; add(p('orb', [lerp(s * 0.4, X, u), -0.1, lerp(0.6, Z, u)], [0.13, 0.13, 0.17], '#a06bff', S)); }
        add(p('ball', [X, -0.12, Z], [0.34, 0.32, 0.34], '#a06bff', S));
        if (m.glad || m.blink) for (const q of [-1, 1]) add(p('box', [X + q * 0.1, -0.45, Z], [0.13, 0.03, 0.04], INK, 0, { turn: [1, q * (m.glad ? 0.75 : 0.05)] }));
        else { add(p('orb', [X, -0.26, Z], [0.28, 0.22, 0.28], '#ffffff')); add(p('orb', [X + m.gx * 0.11, -0.42, Z + m.gz * 0.1], [0.14, 0.09, 0.16], INK)); add(p('orb', [X + m.gx * 0.11 + 0.04, -0.5, Z + m.gz * 0.1 + 0.05], [0.04, 0.03, 0.04], '#ffffff', GL)); }
      }
      const g = m.glad; for (let i = -3; i <= 3; i++) if (!g) add(p('orb', [i * 0.14, -0.96 + i * i * 0.012, -0.12 + (m.sad ? -1 : 1) * (i * i / 9 - 0.5) * 0.2], [0.055, 0.05, 0.05], INK));
      if (g) { add(p('orb', [0, -0.92, -0.16], [0.4, 0.12, 0.3], '#4a1f7a')); add(p('orb', [0, -0.98, -0.32], [0.24, 0.1, 0.12], '#ff7ab8')); pair(add, (s) => p('cone', [s * 0.16, -1.02, 0.02], [0.07, 0.04, 0.08], '#ffffff', G, { turn: [0, Math.PI] })); }
      pair(add, (s) => p('orb', [s * 0.72, -0.72, -0.08], [0.16, 0.08, 0.1], '#ff8fd0', S));
    },
  },
  unicorn: {
    c: '#ffffff', hand: '#ffb8e2', head: 2.55,
    body(add) {
      add(p('ball', [0, 0.05, 0.8], [1.08, 0.95, 1.2], '#ffffff', S)); add(p('orb', [0, -0.45, 0.7], [0.7, 0.52, 0.86], '#fff0fa', S));
      add(p('hoop', [0, 0, 1.75], [0.68, 0.62, 0.32], '#ffd84a')); add(p('star', [0, -0.78, 1.52], [0.24, 0.24, 0.24], '#ffd84a', G));
    },
    top(add, m) {
      add(p('ball', [0, 0, 0.1], [0.92, 0.85, 0.86], '#ffffff', S)); add(p('orb', [0, -0.72, -0.24], [0.56, 0.46, 0.4], '#ffe0f0', S)); pair(add, (s) => p('orb', [s * 0.18, -1.13, -0.12], [0.05, 0.04, 0.07], '#d98ab8'));
      pair(add, (s) => p('cone', [s * 0.62, 0.05, 0.98], [0.2, 0.14, 0.34], '#ffffff', S, { turn: [1, s * 0.35] })); pair(add, (s) => p('cone', [s * 0.62, -0.07, 0.96], [0.11, 0.08, 0.24], '#ffb8e2', S, { turn: [1, s * 0.35] }));
      add(p('cone', [0, -0.42, 1.36], [0.17, 0.17, 0.6], '#ffd23f', G, { turn: [0, 0.3] })); for (let i = 0; i < 3; i++) add(p('hoop', [0, -0.3 - i * 0.12, 1.02 + i * 0.32], [0.17 - i * 0.045, 0.17 - i * 0.045, 0.1], '#ff9a1f', G, { turn: [0, 0.3] }));
      const C = ['#ff6b8a', '#ffa94a', '#ffe14d', '#6fdc7a', '#5fb8ff', '#b07bff'];
      C.forEach((c, i) => { const a = -0.5 + i * 0.42, w = Math.sin(m.t * 2.4 + i) * 0.05; add(p('orb', [w - 0.1 + (i % 2) * 0.24, 0.2 + Math.sin(a) * 0.62, 0.78 - i * 0.26 + 0.3 * (i < 2)], [0.36, 0.36, 0.34], c, S)); for (const s of [-1, 1]) if (i < 5) add(p('orb', [s * (0.88 + 0.06 * Math.sin(i)) + w, 0.3, 0.62 - i * 0.34], [0.25, 0.28, 0.26], c, S)); });
      add(p('orb', [-0.26, -0.3, 0.92], [0.27, 0.24, 0.17], '#ff6b8a', S)); add(p('orb', [0.24, -0.3, 0.93], [0.25, 0.23, 0.16], '#5fb8ff', S));
      face(add, m, { x: 0.4, y: -0.76, z: 0.24, r: 0.23, my: -1.12, mz: -0.36, mw: 0.22, cx: 0.66, cy: -0.66, cz: -0.1, cheeks: '#ffb0d0' });
    },
  },
  dragon: {
    c: '#ff6a3d', hand: '#e0502a', head: 2.65,
    body(add, m) {
      add(p('ball', [0, 0.05, 0.8], [1.22, 1.02, 1.22], '#ff6a3d', S)); for (let i = 0; i < 4; i++) add(p('orb', [0, -0.52 - (i === 1 || i === 2 ? 0.06 : 0), 0.15 + i * 0.42], [0.7 - Math.abs(i - 1) * 0.08, 0.5, 0.27], '#ffd98a', S));
      const f = Math.sin(m.t * (m.glad ? 14 : 3.2)) * (m.glad ? 0.5 : 0.22); // its wings
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const u = (i + 1) / 4, a = 0.55 + f; add(p('orb', [s * (0.8 + Math.cos(a) * u * 1.7), 0.75, 1.5 + Math.sin(a) * u * 1.6 - i * 0.06], [0.56 - i * 0.04, 0.09, 0.62 - i * 0.1], i % 2 ? '#ffb04a' : '#ff9438', S, { turn: [1, -s * a] })); }
    },
    top(add, m) {
      add(p('ball', [0, 0, 0.05], [1.02, 0.9, 0.82], '#ff6a3d', S)); add(p('orb', [0, -0.78, -0.2], [0.6, 0.5, 0.4], '#ff8a55', S));
      for (const s of [-1, 1]) { add(p('orb', [s * 0.24, -1.2, -0.02], [0.09, 0.07, 0.09], '#8a2a14')); add(p('cone', [s * 0.55, 0.15, 1.02], [0.17, 0.17, 0.42], '#fff3cf', G, { turn: [1, s * 0.4] })); add(p('cone', [s * 1.06, 0.12, 0.2], [0.2, 0.1, 0.34], '#ff9438', S, { turn: [1, s * 1.35] })); }
      for (let i = 0; i < 3; i++) add(p('cone', [0, 0.2 + i * 0.3, 0.92 - i * 0.18], [0.15, 0.13, 0.24], '#ffb04a', G, { turn: [0, -0.4 - i * 0.35] }));
      // a small crown: the champion
      add(p('cyl', [0, -0.18, 0.92], [0.36, 0.36, 0.1], '#ffd23f')); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; add(p('cone', [Math.sin(a) * 0.3, -0.18 + Math.cos(a) * 0.3, 1.13], [0.09, 0.09, 0.14], '#ffd23f')); }
      const u = (m.t % 3.2) / 1.1; if (u < 1 && !m.sad) for (const s of [-1, 1]) add(p('orb', [s * (0.3 + u * 0.9), -1.3 - u * 0.2, -0.05 + u * 0.35], [0.1 + u * 0.1, 0.1 + u * 0.1, 0.1 + u * 0.1], '#ffffff', MAT.cloud)); // two puffs of smoke now and then
      face(add, m, { x: 0.42, y: -0.7, z: 0.34, r: 0.22, my: -1.22, mz: -0.36, mw: 0.34, brow: '#c23f1c', cx: 0.7, cy: -0.72, cz: -0.02 });
    },
  },
};
export const FACES = Object.keys(FOLK);
export const headOf = (who) => (FOLK[who] || FOLK.bear).head;

/** Somebody's mood now. */
function moodOf(f, o) {
  const g = o.t - (f.glad ?? -99), s = o.t - (f.sad ?? -99), end = f.end;
  return { t: o.t + f.who.length, glad: end === 'won' || (g < 2 && g < s), sad: end === 'lost' || (s < 2.2 && s < g), since: Math.min(g, s), blink: (o.t * 1.03 + f.who.length * 1.7) % 3.6 < 0.13, cross: !!f.cross, gx: 0, gz: 0 };
}

export function drawFolk(d, f, o, sim) {
  const F = FOLK[f.who] || FOLK.bear, m = moodOf(f, o), Y = sim.h + 2.75, k = f.k || 1.22, paddles = (f.hands || []).map((i) => sim.players[i]).filter(Boolean);
  // it sways towards its paddle, hops when it is happy, and droops when it is not
  const mid = paddles.length ? paddles.reduce((a, q) => a + q.x, 0) / paddles.length : 0;
  f.x = f.x == null ? mid * 0.2 : f.x + (mid * 0.2 - f.x) * 0.08;
  const hop = m.glad ? Math.abs(Math.sin(o.t * 7.5)) * 0.75 : 0, br = Math.sin(o.t * 2.2) * 0.025, wob = F.wobble ? Math.sin(o.t * 6) * (0.03 + 0.05 * Math.max(0, 1.6 - m.since)) : 0;
  const B = pose(f.x, Y, -1.55 + hop + (f.rise || 0), 0, k);
  side(B, clamp((mid - f.x) * -0.035, -0.16, 0.16) + (m.glad ? Math.sin(o.t * 7.5) * 0.08 : 0));
  up(B, 0.12);
  for (let i = 0; i < 3; i++) { B[9 + i] *= 1 + br + wob - (m.sad ? 0.05 : 0); B[3 + i] *= 1 - br * 0.5 - wob * 0.6; }
  // the eyes go to the puck that matters
  const q = sim.pucks.reduce((a, b) => (!a || b.y > a.y ? b : a), null), H = inside(B, 0, 0, F.head - (m.sad ? 0.16 : 0));
  const you = o.you, away = you ? Math.hypot(you[0] - H[0], you[1] - H[1]) : 0, lookX = q ? q.x : 0, lookY = q ? q.y : -sim.h, turn = you ? Math.atan2(you[0] - H[0], H[1] - you[1]) : clamp((lookX - H[0]) / 9, -0.55, 0.55);
  f.turn = (f.turn || 0) + (turn - (f.turn || 0)) * 0.12; f.nod = (f.nod || 0) + ((you ? Math.atan2(you[2] - H[2], away) * 0.7 - 0.42 - (m.sad ? 0.25 : 0) : m.sad ? -0.35 : clamp((lookY - sim.h) / -14, 0, 1) * 0.3) - (f.nod || 0)) * 0.12;
  round(H, f.turn * 0.75); up(H, 0.42 + f.nod);
  side(H, Math.sin(o.t * 1.3) * 0.04 + (m.glad ? Math.sin(o.t * 7.5) * 0.12 : 0));
  if (you) { m.gx = clamp((turn - f.turn * 0.75) * 2, -1, 1); m.gz = m.sad ? -0.7 : 0.25; }
  else { m.gx = clamp((lookX - H[0]) / 5, -1, 1); m.gz = m.sad ? -0.8 : clamp((lookY - sim.h * 0.2) / -8, -1, 0.6); }
  F.body((e, glow = 0) => d.add(B, e, 1, null, glow), m);
  F.top((e, glow = 0) => d.add(H, e, 1, null, glow), m);
  // arms: one to each paddle; a free one hangs, waves or goes up
  const waves = o.t - (f.wave ?? -99) < 2.4;
  [1, -1].forEach((s, i) => {
    const from = at(B, s * 0.98, -0.1, F.head - (F.head > 3 ? 2.25 : 1.05)), pd = paddles[paddles.length > 1 ? (s > 0 ? (paddles[0].x > paddles[1].x ? 0 : 1) : paddles[0].x > paddles[1].x ? 1 : 0) : i], free = !pd;
    let to;
    if (!free && !(m.glad && !sim.pucks.length)) to = [pd.x, pd.y + 0.05, 1.05 + (m.glad ? 0.1 : 0)];
    else if (m.glad) to = at(B, s * (1.5 + Math.sin(o.t * 15) * 0.12), -0.2, F.head + 0.75);
    else if (waves && free) to = at(B, s * (1.75 + Math.sin(o.t * 11) * 0.35), -0.35, F.head + 0.2);
    else to = at(B, s * 1.32, -0.35, F.head - (F.head > 3 ? 3.1 : 1.9));
    arm(d, F, from, to, free ? -0.1 : 0.5, k);
  });
  if (m.sad && f.end === 'lost') { const u = (o.t * 0.9) % 1; d.add(H, p('orb', [0.6, -0.95, 0.05 - u * 0.8], [0.09, 0.07, 0.13], '#8fd8ff')); }
}
function arm(d, F, a, b, bow, k) {
  const n = F.joint ? 12 : 11, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), hi = bow * Math.min(1.6, 0.4 + L * 0.13), r0 = 0.3 * k, r1 = 0.2 * k;
  for (let i = 0; i <= n; i++) {
    const u = i / n, w = 4 * u * (1 - u), r = lerp(r0, r1, u) * (F.joint ? (i % 3 === 0 ? 1.05 : 0.62) : 1), fat = Math.max(r, (L / n) * 0.62);
    d.put('orb', lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u) + w * hi, r, 0, 0, 0, fat, 0, 0, 0, r, F.joint && i % 3 === 0 ? F.hand : F.c, F.joint ? MT : S, 0);
  }
  d.put('ball', b[0], b[1], b[2], 0.34 * k, 0, 0, 0, 0.32 * k, 0, 0, 0, 0.27 * k, F.hand, F.joint ? G : S, 0);
}

/** Little fans along the sides: they jump and wave when theirs scores. */
export function drawFans(d, o, sim) {
  const fans = o.fans;
  if (!fans) return;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const far = i > 2 || (i === 2 && s > 0), y = -5.2 + i * 2.6, x = s * (sim.w + 2.35 + (i % 2) * 0.35), c = fans.colors[far ? 1 : 0], n = i + (s > 0 ? 5 : 0), since = o.t - ((far ? fans.far : fans.near) ?? -99), up = since < 2.4 ? Math.abs(Math.sin(o.t * 8 + n * 1.3)) * 0.8 * smooth((2.4 - since) * 2) : 0, low = Math.abs(Math.sin(o.t * 1.8 + n)) * 0.05;
    const q = sim.pucks[0], P = pose(x, y, -1.15 + up + low, clamp(Math.atan2(s, 1.1) + (q ? (q.y - y) * 0.03 * s : 0), -2, 2) * 0.9, 0.86 + (n % 3) * 0.09), add = (e) => d.add(P, e);
    d.add(pose(x, y, -1.9), p('cyl', [0, 0, 0], [0.95, 0.95, 0.16], '#ffffff', S)); d.add(pose(x, y, -3.3), p('cyl', [0, 0, 0], [0.3, 0.3, 1.4], '#d9deee', S));
    mix(P, 6, 9, -0.35);
    add(p('ball', [0, 0, 0.1], [0.62, 0.6, 0.72], c, S)); add(p('orb', [0, -0.24, -0.05], [0.4, 0.42, 0.44], '#fff7ea', S));
    for (const k of [-1, 1]) {
      add(p('orb', [k * 0.2, -0.52, 0.34], [0.13, 0.09, 0.16], '#ffffff')); add(p('orb', [k * 0.2, -0.6, 0.34], [0.065, 0.05, 0.09], INK));
      add(p('orb', [k * 0.66, -0.05, up ? 0.62 : 0.05], [0.13, 0.13, 0.3], c, S, { turn: [1, k * (up ? 0.5 : -0.35)] }));
      if (n % 3 === 0) add(p('orb', [k * 0.34, 0.05, 0.78], [0.2, 0.12, 0.26], c, S)); else if (n % 3 === 1) add(p('orb', [k * 0.12, 0, 0.92], [0.07, 0.07, 0.2], c, S, { turn: [1, k * 0.4] }));
    }
    add(p('orb', [0, -0.62, 0.16], [0.11, 0.06, up ? 0.1 : 0.035], up ? '#7a1f35' : INK)); if (n % 3 === 2) add(p('cone', [0, 0, 0.98], [0.24, 0.24, 0.28], '#ffd23f'));
  }
}
