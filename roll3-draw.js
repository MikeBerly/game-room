/*
 * roll3-draw.js — draws the 3D worlds of Roll Along with WebGL. The rules are in roll3-sim.js; nothing here changes
 * how the game plays.
 *
 *   const d = new Draw(canvas)             throws if this device can't do it (the 3D worlds are hidden then)
 *   d.load(track)                          builds the road and the scenery once, for the whole level
 *   d.frame(run, cam, { ball, ghosts, fx, dt })
 *   d.spot(x, y, z) → [px, py, distance]   where something is on the screen, for the finger and for labels
 *
 * The road and the scenery are one big mesh, in stretches along the road so only the near ones are drawn. Everything
 * that moves is made of a few models (box, cylinder, ball...) drawn many times each. Shadows come from one picture of
 * how far things are from the sun, taken around the ball.
 */
import { sweep, R, lerp, clamp, smooth, seeded } from './roll3-road.js';
import { MAT, setPose } from './roll3-things.js';
import { TUBE } from './roll3-sim.js';
import { props, pillar } from './roll3-props.js';

const TAU = Math.PI * 2, BEVEL = 0.07, STRETCH = 24;
const cache = new Map();
/** '#rrggbb' (or '#rrggbbaa') as four numbers from 0 to 1. */
export function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = cache.get(c);
  if (!v) { const h = (c || '#fff').slice(1), n = h.length < 6 ? [...h].map((q) => q + q).join('') : h; v = [0, 2, 4, 6].map((i) => (i < n.length ? parseInt(n.slice(i, i + 2), 16) / 255 : 1)); cache.set(c, v); }
  return v;
}

/* ---------- the models ---------- */
class Shape {
  constructor() { this.p = []; this.n = []; this.o = []; this.uv = []; this.c = []; this.i = []; }
  v(p, n, o = [0, 0, 0], uv = [0, 0], c = [1, 1, 1]) { this.p.push(p); this.n.push(n); this.o.push(o); this.uv.push(uv); this.c.push(c); return this.p.length - 1; }
  t(...i) { this.i.push(...i); return this; }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); return this; }
}
/** Goes round the up axis: pts are [radius, height, normal out, normal up, colour]. */
function lathe(pts, n = 24, flat = false) {
  const s = new Shape();
  if (flat) { // every side has its own flat face
    for (let i = 0; i < n; i++) for (let j = 0; j + 1 < pts.length; j++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, [r0, z0] = pts[j], [r1, z1, , , c] = pts[j + 1], m = (a + b) / 2, L = Math.hypot(r1 - r0, z1 - z0) || 1, k = Math.cos((b - a) / 2), nr = (z1 - z0) / L, nz = -((r1 - r0) * k) / L;
      const nn = [Math.sin(m) * nr, Math.cos(m) * nr, nz], P = (r, t, z) => [Math.sin(t) * r, Math.cos(t) * r, z];
      const v = [s.v(P(r0, a, z0), nn, undefined, undefined, c), s.v(P(r1, a, z1), nn, undefined, undefined, c), s.v(P(r1, b, z1), nn, undefined, undefined, c), s.v(P(r0, b, z0), nn, undefined, undefined, c)];
      s.q(v[0], v[3], v[2], v[1]);
    }
    return s;
  }
  for (let i = 0; i <= n; i++) for (const [r, z, nr, nz, c] of pts) { const a = (i / n) * TAU; s.v([Math.sin(a) * r, Math.cos(a) * r, z], [Math.sin(a) * nr, Math.cos(a) * nr, nz], undefined, [i / n, z], c); }
  const m = pts.length;
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < m; j++) s.q(i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1);
  return s;
}
function boxShape() {
  const s = new Shape(), id = {};
  for (let ax = 0; ax < 3; ax++) for (const d of [-1, 1]) for (const u of [-1, 1]) for (const w of [-1, 1]) {
    const p = [0, 0, 0], n = [0, 0, 0], o = [0, 0, 0], b = (ax + 1) % 3, c = (ax + 2) % 3;
    p[ax] = d; p[b] = u; p[c] = w; n[ax] = d; o[b] = -u; o[c] = -w;
    id[`${ax}${p}`] = s.v(p, n, o, [u, w]);
  }
  const g = (ax, p) => id[`${ax}${p}`];
  for (let ax = 0; ax < 3; ax++) for (const d of [-1, 1]) { const b = (ax + 1) % 3, c = (ax + 2) % 3, P = (u, w) => { const p = [0, 0, 0]; p[ax] = d; p[b] = u; p[c] = w; return g(ax, p); }; s.q(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)); }
  for (let ax = 0; ax < 3; ax++) for (const u of [-1, 1]) for (const w of [-1, 1]) { const b = (ax + 1) % 3, c = (ax + 2) % 3, P = (d) => { const p = [0, 0, 0]; p[ax] = d; p[b] = u; p[c] = w; return p; }; s.q(g(b, P(-1)), g(b, P(1)), g(c, P(1)), g(c, P(-1))); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) s.t(g(0, [x, y, z]), g(1, [x, y, z]), g(2, [x, y, z]));
  return s;
}
function cylShape(n = 28) {
  const s = new Shape();
  for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, x = Math.sin(a), y = Math.cos(a), u = i / n; for (const d of [-1, 1]) { s.v([x, y, d], [x, y, 0], [0, 0, -d], [u, d]); s.v([x, y, d], [0, 0, d], [-x, -y, 0], [x, y]); } }
  const lo = s.v([0, 0, -1], [0, 0, -1]), hi = s.v([0, 0, 1], [0, 0, 1]);
  for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; s.q(a, b, b + 2, a + 2).q(a + 1, b + 1, b, a).q(a + 2, b + 2, b + 3, a + 3).t(lo, b + 1, a + 1).t(hi, a + 3, b + 3); }
  return s;
}
const ballShape = (n = 26, m = 16) => lathe(Array.from({ length: m + 1 }, (_, j) => { const p = (j / m) * Math.PI; return [Math.sin(p), -Math.cos(p), Math.sin(p), -Math.cos(p)]; }), n);
function ringShape(n = 32, m = 12, t = 0.28) {
  const s = new Shape();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n) * TAU, b = (j / m) * TAU, x = Math.sin(a), y = Math.cos(a), c = Math.cos(b), z = Math.sin(b); s.v([x * (1 + c * t), y * (1 + c * t), z * t], [x * c, y * c, z], undefined, [i / n, j / m]); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; s.q(a, b, b + 1, a + 1); }
  return s;
}
function starShape(k = 0.32) {
  const s = new Shape(), P = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, r = i % 2 ? 0.48 : 1; return [Math.sin(a) * r, Math.cos(a) * r]; });
  for (const d of [-1, 1]) for (let i = 0; i < 10; i++) { const [a, b] = [P[i], P[(i + 1) % 10]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(...m), n = [m[0] / L * 0.55, d * 0.8, m[1] / L * 0.55]; const v = [s.v([0, d * k, 0], n), s.v([a[0], 0, a[1]], n), s.v([b[0], 0, b[1]], n)]; d > 0 ? s.t(...v) : s.t(v[0], v[2], v[1]); }
  return s;
}
function picShape() { const s = new Shape(), n = [0, -1, 0]; s.q(s.v([-1, 0, -1], n, undefined, [0, 1]), s.v([1, 0, -1], n, undefined, [1, 1]), s.v([1, 0, 1], n, undefined, [1, 0]), s.v([-1, 0, 1], n, undefined, [0, 0])); return s; }
function roofShape() {
  const s = new Shape(), k = Math.SQRT1_2;
  for (const d of [-1, 1]) { const n = [0, d * k, k], v = [[-1, d, -1], [1, d, -1], [1, 0, 1], [-1, 0, 1]].map((p) => s.v(p, n)); d < 0 ? s.q(...v) : s.q(v[1], v[0], v[3], v[2]); }
  for (const d of [-1, 1]) { const n = [d, 0, 0], v = [[d, -1, -1], [d, 1, -1], [d, 0, 1]].map((p) => s.v(p, n)); d > 0 ? s.t(...v) : s.t(v[0], v[2], v[1]); }
  const b = [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]].map((p) => s.v(p, [0, 0, -1]));
  return s.q(...b);
}
/** A tube open at the front, for cannons (along forward). */
function barrelShape() {
  const s = lathe([[0, -1, 0, -1], [0.55, -0.93, 0.4, -0.9], [0.86, -0.7, 0.85, -0.5], [0.95, -0.35, 1, 0], [0.86, 1, 1, 0], [0.9, 1, 0, 1], [0.7, 1, 0, 1], [0.7, 1, -1, 0, [0.2, 0.2, 0.25]], [0.7, -0.3, -1, 0, [0.05, 0.05, 0.08]], [0, -0.3, 0, 1, [0.02, 0.02, 0.04]]]);
  s.p = s.p.map(([x, y, z]) => [x, z, -y]); s.n = s.n.map(([x, y, z]) => [x, z, -y]);
  return s;
}
const SHAPES = {
  box: boxShape(), cyl: cylShape(), ball: ballShape(), cone: lathe([[0, -1, 0, -1], [1, -1, 0, -1], [1, -1, 0.9, 0.44], [0.02, 1, 0.9, 0.44]], 22), ring: ringShape(), star: starShape(), pic: picShape(), roof: roofShape(), barrel: barrelShape(),
  // rounder things have simpler copies for the scenery, where there are many of them
  bead: ballShape(16, 11), orb: ballShape(12, 8), blob: ballShape(8, 6), rod: cylShape(10), peg: cylShape(6), spike: lathe([[0, -1, 0, -1], [1, -1, 0, -1], [1, -1, 0.9, 0.44], [0.02, 1, 0.9, 0.44]], 11), hoop: ringShape(18, 7), loop: ringShape(44, 5, 0.035),
  pin: lathe([[0, -1, 0, -1], [0.34, -1, 0, -1], [0.38, -0.94, 0.8, -0.5], [0.6, -0.4, 1, 0], [0.5, -0.05, 0.9, 0.35], [0.27, 0.3, 0.95, 0.2], [0.26, 0.36, 1, 0, [0.9, 0.15, 0.15]], [0.26, 0.46, 1, 0, [0.9, 0.15, 0.15]], [0.27, 0.5, 1, -0.1], [0.36, 0.72, 1, 0], [0.26, 0.93, 0.6, 0.8], [0, 1, 0, 1]], 20),
  coin: lathe([[0, -0.1, 0, -1], [0.72, -0.1, 0, -1], [0.8, -0.16, 0.2, -1], [0.95, -0.16, 0.4, -0.9], [1, -0.08, 1, 0], [1, 0.08, 1, 0], [0.95, 0.16, 0.4, 0.9], [0.8, 0.16, 0.2, 1], [0.72, 0.1, 0, 1], [0, 0.1, 0, 1]], 24),
  gem: lathe([[0, -1, 0, -1], [0.95, 0.25, 1, 0], [0.62, 0.7, 1, 0], [0, 0.7, 0, 1]], 8, true),
  rock: (() => { const r = seeded(5), s = new Shape(), n = 9, m = 6, P = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const p = (j / m) * Math.PI, a = (i / n) * TAU, k = 0.8 + r() * 0.35; P.push([Math.sin(p) * Math.sin(a) * k, Math.sin(p) * Math.cos(a) * k, -Math.cos(p) * (j % m ? k : 0.9)]); } const tri = (a, b, c) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...q) || 1, nn = q.map((v) => v / L); s.t(s.v(a, nn), s.v(b, nn), s.v(c, nn)); }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P[j * n + i], b = P[j * n + ((i + 1) % n)], c = P[(j + 1) * n + ((i + 1) % n)], d = P[(j + 1) * n + i]; tri(a, c, b); tri(a, d, c); } return s; })(),
};

/* ---------- the big mesh ---------- */
const TURN = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
export class Big {
  constructor() { this.n = 0; this.P = []; this.N = []; this.C = []; this.U = []; this.O = []; this.stretch = new Map(); }
  v(p, n, c, a, u, v, m, o = 0) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c[0], c[1], c[2], a); this.U.push(u, v); this.O.push(o, m); return this.n++; }
  to(s) { const k = Math.floor(s / STRETCH); let a = this.stretch.get(k); if (!a) this.stretch.set(k, (a = [])); return a; }
  /** Adds a part (see roll3-things.js) standing at a pose. */
  part(list, pose, q, k = 1) {
    const m = SHAPES[q.m], M = partPose(pose, q, k), s = [0, 1, 2].map((i) => Math.hypot(M[3 + i * 3], M[4 + i * 3], M[5 + i * 3])), c = rgb(q.c), i0 = this.n, bev = Math.min(BEVEL * Math.max(1, k * 0.8), ...s.map((v) => v * 0.45));
    for (let i = 0; i < m.p.length; i++) {
      const p = m.p[i], n = m.n[i], o = m.o[i], x = p[0] + (o[0] * bev) / s[0], y = p[1] + (o[1] * bev) / s[1], z = p[2] + (o[2] * bev) / s[2], a = n[0] / (s[0] * s[0]), b = n[1] / (s[1] * s[1]), d = n[2] / (s[2] * s[2]);
      const nx = M[3] * a + M[6] * b + M[9] * d, ny = M[4] * a + M[7] * b + M[10] * d, nz = M[5] * a + M[8] * b + M[11] * d, L = Math.hypot(nx, ny, nz) || 1, e = m.c[i];
      this.v([M[0] + M[3] * x + M[6] * y + M[9] * z, M[1] + M[4] * x + M[7] * y + M[10] * z, M[2] + M[5] * x + M[8] * y + M[11] * z], [nx / L, ny / L, nz / L], [c[0] * e[0], c[1] * e[1], c[2] * e[2]], 1, p[0] * s[0] + p[1] * s[1], p[2] * s[2] + p[1] * s[1] * 0.4, q.mat || 0);
    }
    for (const i of m.i) list.push(i0 + i);
  }
}
const partOut = new Float64Array(12);
/** Where one part of a thing is: its own turn, place and size on top of the thing's pose. */
export function partPose(P, q, k = 1, O = partOut) {
  const [x, y, z] = q.p, s = q.s;
  for (let i = 0; i < 3; i++) O[i] = P[i] + (P[3 + i] * x + P[6 + i] * y + P[9 + i] * z) * k;
  let r = TURN;
  if (q.dir) r = [0, 0, 0, ...q.dir]; // its own right, forward and up
  else if (q.turn || q.flat) {
    const [ax, a] = q.turn || [0, -Math.PI / 2], c = Math.cos(a), d = Math.sin(a);
    r = ax === 0 ? [0, 0, 0, 1, 0, 0, 0, c, d, 0, -d, c] : ax === 1 ? [0, 0, 0, c, 0, d, 0, 1, 0, -d, 0, c] : [0, 0, 0, c, d, 0, -d, c, 0, 0, 0, 1];
  }
  for (let j = 0; j < 3; j++) { const a = r[3 + j * 3], b = r[4 + j * 3], c = r[5 + j * 3], w = s[j] * k; for (let i = 0; i < 3; i++) O[3 + j * 3 + i] = (P[3 + i] * a + P[6 + i] * b + P[9 + i] * c) * w; }
  return O;
}

/* ---------- shaders ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU; layout(location=4) in vec4 aO;
layout(location=5) in vec4 i0; layout(location=6) in vec4 i1; layout(location=7) in vec4 i2; layout(location=8) in vec4 iC; layout(location=9) in vec2 iM;
uniform mat4 uVP, uSh; uniform float uBev;
out vec3 vW, vN, vL; out vec4 vC, vS; out vec2 vU; flat out float vM; flat out float vG; out float vO;
void main() {
  vec3 s = vec3(length(i0.xyz), length(i1.xyz), length(i2.xyz));
  vec3 p = aP + aO.xyz * min(vec3(uBev), s * 0.45) / s;
  vec3 w = vec3(i0.w, i1.w, i2.w) + i0.xyz * p.x + i1.xyz * p.y + i2.xyz * p.z;
  vec3 n = aN / (s * s);
  vN = i0.xyz * n.x + i1.xyz * n.y + i2.xyz * n.z;
  vW = w; vL = uBev > 0. ? aP * s : vec3(aU, 0.); vU = aU; vC = vec4(aC.rgb * iC.rgb, aC.a);
  if (iM.x > 10.5 && iM.x < 11.5) vC = iC;
  vM = iM.x < 0. ? aO.w * 127. : iM.x; vG = iM.y; vO = aO.x;
  vS = uSh * vec4(w + normalize(vN) * 0.06, 1.);
  gl_Position = uVP * vec4(w, 1.);
}`;
const SKY = `
uniform vec3 uTop, uMid, uLow; uniform float uStars, uT;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
vec3 sky(vec3 d) {
  vec3 c = d.z > 0. ? mix(uMid, uTop, pow(min(1., d.z * 1.25), .62)) : mix(uMid, uLow, pow(min(1., -d.z * 1.6), .6));
  return c;
}
vec3 stars(vec3 d) {
  if (uStars < .5) return vec3(0.);
  vec3 g = d * 46., i = floor(g), f = fract(g) - .5; float h = hash(i), r = length(f);
  float s = h > .93 ? smoothstep(.16 * (h - .9) * 10., 0., r) * (.55 + .45 * sin(uT * 2. + h * 90.)) : 0.;
  return vec3(s) * mix(vec3(1., .9, .8), vec3(.75, .85, 1.), fract(h * 57.));
}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW, vN, vL; in vec4 vC, vS; in vec2 vU; flat in float vM; flat in float vG; in float vO;
uniform vec3 uEye, uSun, uSunC, uUp, uDown, uEdge, uRoadB, uSee, uOver, uRock, uSand; uniform float uFog, uAlpha, uLoop, uBar; uniform int uStyle, uLand, uWet;
uniform sampler2DShadow uShadow; uniform sampler2D uPic, uBall;
out vec4 o;
${SKY}
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float line(float v, float w) { float d = abs(fract(v - .5) - .5), a = fwidth(v); return 1. - smoothstep(w - a, w + a, d); }
float saw(float v, float k) { float a = fwidth(v) * .8, f = fract(v); return smoothstep(0., a, f) - smoothstep(k, k + a, f); }
float sun() {
  vec3 p = vS.xyz * .5 + .5;
  if (p.x < 0.01 || p.y < 0.01 || p.x > .99 || p.y > .99 || p.z > .999) return 1.;
  float e = 1. / 1024., z = p.z - .0009;
  return (texture(uShadow, vec3(p.xy + vec2(-e, -e) * .7, z)) + texture(uShadow, vec3(p.xy + vec2(e, -e) * .7, z)) + texture(uShadow, vec3(p.xy + vec2(-e, e) * .7, z)) + texture(uShadow, vec3(p.xy + vec2(e, e) * .7, z))) * .25;
}
vec3 road(vec3 a, out float gl, out float sp) {
  float x = vU.x, s = vU.y, hw = vC.a * 16., e = hw - abs(x), w = max(fwidth(x), .002);
  vec3 b = uRoadB, c = a; gl = 0.; sp = .12;
  if (uStyle == 0) { // planks
    float id = floor(s * .9), g = n2(vec2(x * 1.2 + id * 7., s * 9.)); c = mix(a, b, h2(vec2(id, 3.)) * .75) * (.93 + .1 * g); c *= 1. - .4 * line(s * .9, .025); c *= 1. - .35 * (1. - smoothstep(.0, .05, abs(abs(x) - hw + .62) - .03)) * step(abs(fract(s * .9) - .5), .06); sp = .2;
  } else if (uStyle == 1) { // icing with sprinkles
    float k = saw(s * .25 + sin(x * 2.4) * .06, .5); c = mix(a, b, k); vec2 g = vec2(x, s) * 1.35, i = floor(g), f = fract(g) - .5; float r = h2(i), t = r * 6.28; vec2 q = vec2(f.x * cos(t) + f.y * sin(t), -f.x * sin(t) + f.y * cos(t));
    if (r > .55) { float d = length(vec2(max(abs(q.x) - .13, 0.), q.y)); vec3 col = r > .9 ? vec3(.35, .75, 1.) : r > .8 ? vec3(1., .82, .2) : r > .68 ? vec3(.55, .9, .4) : vec3(1., .35, .55); c = mix(c, col, 1. - smoothstep(.045, .045 + fwidth(g.x) * 1.2, d)); } sp = .35;
  } else if (uStyle == 2) { // packed snow
    float k = n2(vec2(x, s) * 1.3) * .6 + n2(vec2(x, s) * 5.) * .4; c = mix(a, b, smoothstep(.35, .8, k) * .6); c *= 1. - .1 * (1. - smoothstep(.0, .1, abs(abs(x) - .9))); sp = .25 + step(.985, h2(floor(vec2(x, s) * 14.))) * 1.5;
  } else if (uStyle == 3) { // metal plates
    vec2 g = vec2(x + 40., s) * .5, i = floor(g), f = abs(fract(g) - .5); c = mix(a, b, h2(i)) * (.95 + .08 * n2(vec2(x * 22., s * 1.2))); float m = max(f.x, f.y), wd = fwidth(g.y) + .004; c *= 1. - .45 * smoothstep(.488 - wd, .488, m); float rv = length(f - .42); c = mix(c, c * 1.45, 1. - smoothstep(.022, .022 + wd, rv)); sp = .55;
  } else if (uStyle == 4) { // glowing lines
    float k = max(line(s * .5, .02), line(x * .5 + .5, .02)); float run = pow(.5 + .5 * sin(s * .35 - uT * 3.), 8.); c = mix(a, b, .25 * n2(vec2(x, s) * .6)); c = mix(c, uEdge, k * (.4 + .6 * run)); gl = k * (.3 + .7 * run); sp = .7;
  } else if (uStyle == 5) { // bars in soft colours, like a xylophone
    float i = floor(s * .62), f = abs(fract(s * .62) - .5); vec3 q = .5 + .5 * cos(6.283 * (mod(i, 6.) / 6. + vec3(0., .67, .33))); c = mix(a, q, .42) * (.9 + .06 * smoothstep(.5, .1, f)); if (abs(i - uBar) < .5 && length(vW - uSee) < 7.) { c = mix(c, q * 1.15, .55); gl = .3; } c = mix(c, b, smoothstep(.455 - w, .455 + w, f)); sp = .3; // (the bar under the ball lights up)
  } else if (uStyle == 7) { // a street, with a line in the middle
    c = a * (.93 + .1 * n2(vec2(x, s) * 7.) + .05 * n2(vec2(x, s) * .8)); c = mix(c, b, step(abs(x), .1) * saw(s * .28, .5)); c = mix(c, b, smoothstep(.05 + w, .05, abs(e - .72)) * .9); sp = .1;
  } else if (uStyle == 8) { // a farm track: two ruts, and grass between them
    float g = n2(vec2(x, s) * 1.1), t = abs(abs(x) - 1.02) + (g - .5) * .3; c = mix(a, b, g * .5); c = mix(c, b * .92, smoothstep(.5, .25, t)); float k = smoothstep(.42, .2, abs(x) + (n2(vec2(x, s) * 3.5) - .5) * .5); c = mix(c, uEdge * (.8 + .3 * n2(vec2(x * 9., s * 4.))), k * .9); sp = .04;
  } else if (uStyle == 9) { // big smooth stones
    vec2 g = vec2(x + 40. + .5 * mod(floor(s * .55), 2.), s) * vec2(.6, .55), i = floor(g), f = abs(fract(g) - .5); float m = max(f.x, f.y), wd = fwidth(g.y) + .004; c = mix(a, b, h2(i) * .8) * (.95 + .08 * n2(vec2(x, s) * 5.)); c *= 1. - .3 * smoothstep(.46 - wd, .47, m); sp = .15;
  } else { // sand with pebbles
    float k = n2(vec2(x, s) * .9); c = mix(a, b, k * .8); vec2 g = vec2(x, s) * 2.2; float r = h2(floor(g)); c = mix(c, b * .8, step(.86, r) * (1. - smoothstep(.1, .22, length(fract(g) - .5)))); sp = .05;
  }
  if (e < .34) { float k = smoothstep(.3, .3 - w * 1.5, e); c = mix(c, uEdge, k); if (uStyle == 4) gl = max(gl, k); }
  return c;
}
void main() {
  vec3 N = normalize(vN), V = uEye - vW; float dist = length(V); V /= dist;
  vec3 a = vC.rgb; float gl = 0., sp = .1, al = 1.; int m = int(vM + .5);
  if ((m == 0 || (m == 5 && uLoop > .5) || (m > 5 && m != 16 && m != 17 && m != 18 && m < 20) || m == 22) && vG < .1 && dot(vW - uSee, uOver) > -.38) { // nothing may hide the ball: what's in the way thins out
    vec3 ax = uSee - uEye; float t = dot(vW - uEye, ax) / dot(ax, ax), rr = length(vW - uEye - ax * t), see = t > .0 && t < .93 ? smoothstep(.9, 1.7, rr) : 1.;
    see = min(see, smoothstep(1.8, 3.4, dist)); if (see < 1. && h2(floor(gl_FragCoord.xy)) >= see) discard;
  }
  if (m == 1) a = road(a, gl, sp);
  else if (m == 2) { float k = n2(vL.xy * vec2(1.4, .5)) , q = line(vL.x * .37 + vL.y * .11 + k * .3, .012) + line(vL.x * -.23 + vL.y * .19 + k * .5, .01); a = mix(a, vec3(1.), .25 * k + .45 * q); sp = 1.6; if (vC.a < .99) { float e = vC.a * 16. - abs(vU.x); a = mix(a, vec3(1.), smoothstep(.3, .22, e)); } }
  else if (m == 3) { float f = saw(vU.y * .5 + abs(vU.x) * -.45 - uT * 1.6, .5); a = mix(a * .92, vec3(1., .95, .5), f); gl = .3 + .6 * f; }
  else if (m == 4) { float f = saw((vU.y - vO * 16. * uT) * .5 - abs(vU.x) * .45 * sign(vO + .0001), .35); a = mix(a, vec3(1., .8, .15), f * .9); a *= .9 + .1 * line(vU.y * 2. - vO * 32. * uT, .1); sp = .3; if (vC.a * 16. - abs(vU.x) < .3) a = vec3(.32, .34, .4); }
  else if (m == 5) { float f = pow(.5 + .5 * sin(vU.y * 1.6 - uT * 5.), 3.), g = line(vU.y * .5, .06); a = mix(a, vec3(1., .75, 1.), g * .7); gl = .22 + .35 * f + g * .4; float e = vC.a * 16. - abs(vU.x); if (e < .34) { a = vec3(1., .8, 1.); gl = .9; } sp = .8; }
  else if (m == 6) { float g = n2(vec2(vL.x * 1.5 + vL.z, vL.y * 1.5) * vec2(6., 1.2)); a *= .84 + .24 * g; sp = .15; }
  else if (m == 7) { float t = abs(vL.z) > .001 && uAlpha < 2. ? atan(vL.y, vL.x) / 3.14159 + vL.z * .7 : (vL.x + vL.y) * .8; a = mix(vec3(1., .98, .95), a, saw(t, .5)); sp = .7; }
  else if (m == 8) { a *= .9 + .14 * n2(vL.xz * vec2(3., 26.)); sp = 1.1; }
  else if (m == 9) sp = .85;
  else if (m == 10) gl = 1.;
  else if (m == 11) { vec4 t = texture(uPic, vC.xy + vU * vC.z); if (t.a < .4) discard; a = t.rgb / t.a; gl = vC.w; }
  else if (m == 12) { vec2 g = floor(vL.xy * 1.6 + .001 + vec2(40., 0.)); a = mix(vec3(.08), vec3(1.), mod(g.x + g.y, 2.)); sp = .4; }
  else if (m == 13) { a = mix(vec3(.13), vec3(1., .78, .1), saw((vL.x + vL.y + vL.z) * .7, .5)); sp = .4; }
  else if (m == 14) { a *= .9 + .16 * n2(vL.xy * 2.3 + vL.z * 1.7); sp = .06; }
  else if (m == 15) { float f = pow(1. - abs(dot(N, V)), 2.); al = .1 + .55 * f; a = mix(a, vec3(1.), .5); sp = 1.5; }
  else if (m == 16) { vec3 d = normalize(vL); vec2 u = vec2(atan(d.x, d.y) / 6.28318 + .5, acos(clamp(d.z, -1., 1.)) / 3.14159); a = textureLod(uBall, u, 0.).rgb; if (min(vC.r, min(vC.g, vC.b)) < .98) a = mix(a, vC.rgb, .74 + .2 * n2(d.xy * 3. + d.z * 2.)); sp = 1.; }
  else if (m == 17) { a = mix(a, vec3(1.), .1); float f = pow(1. - abs(dot(N, V)), 1.6); al = .28 + .5 * f; gl = .4; }
  else if (m == 18) { float k = n2(vL.xy * 1.2 + uT * .05); a = mix(a, a * .72, smoothstep(.45, .6, k)); sp = 1.3; if (vC.a < .99) { float e = vC.a * 16. - abs(vU.x); a = mix(a, uEdge, smoothstep(.3, .24, e)); } }
  else if (m == 19) { gl = .42; sp = 0.; }
  else if (m == 20) { a = texture(uBall, vU).rgb * .87; gl = vG * smoothstep(.3, .75, max(a.r, max(a.g, a.b))); sp = .9; al = .9; } // an air hockey table: you can see things mirrored in it
  else if (m == 21) { float f = pow(1. - abs(dot(N, V)), 1.4); al = .34 + .5 * f; sp = 1.2; } // see-through, in its own colour
  else if (m == 24) { float f = pow(1. - abs(dot(N, V)), 2.4), h = N.x * 2.2 + N.z * 1.4 + uT * .4; a = mix(a, .72 + .28 * cos(vec3(h, h + 2.1, h + 4.2)), .55); al = .06 + .7 * f; gl = .5; sp = 2.; } // a bubble
  else if (m == 22) { // the ground of Rescue Team. vU: how high above the water, how far from the road
    vec2 g = vW.xy; float n = n2(g * .33), f = n2(g * 2.7), st = smoothstep(.84, .68, N.z + (f - .5) * .12);
    a *= .87 + .2 * n + .08 * f;
    if (uLand == 0) { float t = n2(g * vec2(6.5, 7.5)); a *= .93 + .16 * smoothstep(.35, .8, t); vec2 q = g * .62, i = floor(q); float r = h2(i); if (r > .86 && vU.x > .7 && dist < 60.) { float d = length(fract(q) - .5 - (vec2(h2(i + 7.), h2(i + 3.)) - .5) * .6); a = mix(a, r > .96 ? vec3(1., .84, .3) : r > .91 ? vec3(1.) : vec3(1., .62, .8), smoothstep(.085, .05, d)); } }
    else if (uLand == 1) a *= .95 + .1 * smoothstep(.3, .7, .5 + .5 * sin(dot(g, vec2(1.7, 2.3)) + n * 7.)); // ripples in sand
    else if (uLand == 2) { a = mix(a, vec3(.78, .88, 1.), .35 * smoothstep(.45, .8, n)); sp = .2 + step(.988, h2(floor(g * 9.))) * 2.; } // snow
    else if (uLand == 3) { vec2 q = g * .17, i = floor(q); float r = h2(i), d = length(fract(q) - .5 - (vec2(h2(i + 7.), h2(i + 3.)) - .5) * .3) / (.12 + .2 * r); a *= 1. - .22 * smoothstep(1., .75, d) + .16 * smoothstep(.2, 0., abs(d - 1.08)); a *= .92 + .14 * f; } // the moon
    else if (uLand == 4) { vec2 q = vec2(g.x + .5 * mod(floor(g.y * .8), 2.), g.y * .8), i = floor(q), e = abs(fract(q) - .5); float m = max(e.x, e.y), w = fwidth(q.x) + fwidth(q.y) + .004; a *= .84 + .3 * h2(i); a *= 1. - .22 * smoothstep(.47 - w, .47, m) * smoothstep(45., 20., dist); sp = .12; } // paving stones
    a = mix(a, uRock * (.78 + .34 * n2(vec2(vW.z * 1.9 + n * 1.5, (g.x + g.y) * .22)) + .1 * f), st);
    a = mix(a, uSand * (.9 + .16 * f), smoothstep(.62, .3, vU.x + (n - .5) * .35) * (1. - st * .7)); if (uLand != 2) sp = .04;
  }
  else if (m == 23) { // water. vU.x: how deep it is here
    vec2 g = vW.xy; float d = vU.x, p = n2(g * .5 + vec2(uT * .22, uT * .12)), q = n2(g * 1.25 - vec2(uT * .3, uT * -.18)), k = p * .6 + q * .4;
    if (uWet == 1) { float c = smoothstep(.34, .62, k + .1 * sin(uT * .7 + g.x * .3)); a = mix(vec3(.45, .1, .05), mix(vec3(1., .36, .05), vec3(1., .85, .25), smoothstep(.5, .75, k)), c); a = mix(a, vec3(1., .75, .2), smoothstep(.45, .2, d)); gl = .35 + .6 * c; sp = .3; } // lava
    else {
      a = mix(mix(a, vec3(1.), .3), a, smoothstep(.1, 1.5, d)) * (.9 + .2 * k); float fo = smoothstep(.2, .12, d - .16 + (k - .5) * .35 + .05 * sin(uT * 1.3 + g.x * .6 + g.y * .5)), r = smoothstep(.02, .0, abs(k - .5) - .004) * smoothstep(30., 8., dist); a = mix(a, vec3(1.), max(fo * .85, r * .35)); N = normalize(N + vec3(p - .5, q - .5, 0.) * .3); sp = 1.3; if (uWet == 2) { gl = .3 + .25 * k; sp = 1.8; }
    }
  }
  if (m != 20) gl = max(gl, vG);
  vec3 c = a * a, L = uSun; float nl = max(dot(N, L), 0.), sh = nl > 0. ? sun() : 0.;
  vec3 lit = c * (mix(uDown, uUp, N.z * .5 + .5) + uSunC * nl * sh);
  vec3 H = normalize(L + V); lit += sp * uSunC * sh * pow(max(dot(N, H), 0.), 48.) * .55;
  float fr = pow(1. - max(dot(N, V), 0.), 4.); lit += sp * fr * sky(reflect(-V, N)) * .35;
  c = mix(lit, c * 1.25 + .02, gl);
  float f = 1. - exp(-pow(dist * uFog, 2.2));
  vec3 k = sky(-V); c = mix(c, k * k, f);
  o = vec4(sqrt(max(c, 0.)), al) ; o.rgb *= al;
}`;
const VSH = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=4) in vec4 aO; layout(location=5) in vec4 i0; layout(location=6) in vec4 i1; layout(location=7) in vec4 i2;
uniform mat4 uSh;
void main() { gl_Position = uSh * vec4(vec3(i0.w, i1.w, i2.w) + i0.xyz * aP.x + i1.xyz * aP.y + i2.xyz * aP.z, 1.); }`;
const FSH = `#version 300 es
precision mediump float;
void main() {}`;
const VSKY = `#version 300 es
precision highp float; out vec3 vD; uniform mat4 uInv; uniform vec3 uEye;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2. - 1.; vec4 q = uInv * vec4(p, 1., 1.); vD = q.xyz / q.w - uEye; gl_Position = vec4(p, 1., 1.); }`;
const FSKY = `#version 300 es
precision highp float; in vec3 vD; out vec4 o; uniform vec3 uSun, uSunC;
${SKY}
void main() { vec3 d = normalize(vD); vec3 c = sky(d); float s = max(dot(d, uSun), 0.); c = c * c + uSunC * (pow(s, 900.) * 1.5 + pow(s, 24.) * .1) + stars(d); o = vec4(sqrt(c), 1.); }`;
// Sparks, confetti and clouds of dust: flat, always facing you.
const VP = `#version 300 es
precision highp float; layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec2 aD;
uniform mat4 uVP; uniform vec3 uR, uU; out vec2 vQ; out vec4 vC; flat out float vK;
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vQ = q; vC = aB; vK = aD.y; float c = cos(aD.x), s = sin(aD.x); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); gl_Position = uVP * vec4(aA.xyz + (uR * q.x + uU * q.y) * aA.w, 1.); }`;
const FP = `#version 300 es
precision highp float; in vec2 vQ; in vec4 vC; flat in float vK; out vec4 o;
void main() { float r = length(vQ), a, t = atan(vQ.x, vQ.y); vec3 c = vC.rgb; vec2 p = vQ; int k = int(vK + .5);
  if (k == 0) a = smoothstep(1., .1, r); // a soft dot
  else if (k == 1) a = step(max(abs(p.x), abs(p.y) * 1.6), .9); // confetti
  else if (k == 2) a = smoothstep(1., .75, r / (.55 + .45 * cos(t * 5.))); // a star
  else if (k == 3) a = smoothstep(.12, 0., abs(p.x * p.y)) * smoothstep(1., .2, r); // a sparkle
  else if (k == 4) a = smoothstep(1., .86, r) * smoothstep(.62, .8, r) + smoothstep(.3, .1, length(p - vec2(-.35, .35))) * .7; // a bubble
  else if (k == 5) { p = p * 1.22 + vec2(0., .08); float h = dot(p, p) - 1.; a = smoothstep(.08, -.08, h * h * h - p.x * p.x * p.y * p.y * p.y); c += .25 * smoothstep(.5, .1, length(vQ - vec2(-.32, .3))); } // a heart
  else if (k == 6) { a = smoothstep(1., .85, r / (.66 + .3 * cos(t * 5.))); c = mix(vec3(1., .82, .2), c, smoothstep(.24, .3, r)); } // a flower
  else if (k == 7) { float w = abs(mod(t + .5236, 1.0472) - .5236); p = r * vec2(cos(w), sin(w)); a = max(smoothstep(.11, .05, p.y) * step(p.x, .95), smoothstep(.09, .04, abs(p.y - (p.x - .42) * .9)) * step(.42, p.x) * step(p.x, .74)); } // a snowflake
  else if (k == 8) { float h = smoothstep(1., .8, length((p - vec2(-.22, -.55)) / vec2(.4, .3))), m = step(abs(p.x - .11), .07) * step(-.55, p.y) * step(p.y, .8), f = step(.1, p.x) * step(p.x, .62) * step(abs(p.y - (.72 - (p.x - .1) * .7)), .15); a = max(h, max(m, f)); } // a note
  else if (k == 9) { a = smoothstep(.96, .88, r); c *= .8 + .35 * smoothstep(.7, .62, r) + .25 * smoothstep(.6, .2, length(p - vec2(-.2, .25))); } // a coin
  else if (k == 10) { p.y -= .15; a = smoothstep(.9, .84, abs(p.x) * .95 + (p.y > 0. ? p.y * 1.25 : -p.y * .78)); c *= .82 + .4 * step(abs(p.x), .32) * step(p.y, .02) + .25 * step(.02, p.y); } // a gem
  else { a = smoothstep(1., .6, r); c *= .88 + .2 * p.y; } // a puff of smoke
  a *= vC.a; o = vec4(c * a, a * (k == 3 ? 0. : 1.)); }`;

/* ---------- small matrix helpers (columns first) ---------- */
export function lookAt(E, T, U) {
  let fx = T[0] - E[0], fy = T[1] - E[1], fz = T[2] - E[2], m = Math.hypot(fx, fy, fz); fx /= m; fy /= m; fz /= m;
  let rx = fy * U[2] - fz * U[1], ry = fz * U[0] - fx * U[2], rz = fx * U[1] - fy * U[0]; m = Math.hypot(rx, ry, rz) || 1; rx /= m; ry /= m; rz /= m;
  const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  return { m: [rx, ux, -fx, 0, ry, uy, -fy, 0, rz, uz, -fz, 0, -(rx * E[0] + ry * E[1] + rz * E[2]), -(ux * E[0] + uy * E[1] + uz * E[2]), fx * E[0] + fy * E[1] + fz * E[2], 1], r: [rx, ry, rz], u: [ux, uy, uz], f: [fx, fy, fz] };
}
export function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
const persp = (fov, asp, n, f) => { const k = 1 / Math.tan(fov / 2); return [k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; };
function invert(m) {
  const o = new Float32Array(16), a = m, b = [];
  for (let i = 0; i < 4; i++) { b[i] = []; for (let j = 0; j < 8; j++) b[i][j] = j < 4 ? a[j * 4 + i] : j - 4 === i ? 1 : 0; }
  for (let i = 0; i < 4; i++) { let p = i; for (let k = i; k < 4; k++) if (Math.abs(b[k][i]) > Math.abs(b[p][i])) p = k; [b[i], b[p]] = [b[p], b[i]]; const d = b[i][i] || 1e-9; for (let j = 0; j < 8; j++) b[i][j] /= d; for (let k = 0; k < 4; k++) if (k !== i) { const q = b[k][i]; for (let j = 0; j < 8; j++) b[k][j] -= q * b[i][j]; } }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = b[i][4 + j];
  return o;
}

/* ---------- the pictures on things: numbers, faces, arrows ---------- */
const FACES = { grr: '😠', smile: '😄', go: '👆', up: '⬆', stop: '✋', lock: '🔒' };
/** own: { name: (g, x, y, size) => draws it } for pictures that are not a number or an emoji. */
export function pictures(names, own = {}) {
  const n = Math.ceil(Math.sqrt(Math.max(1, names.length))), cell = 128, cv = document.createElement('canvas'), at = {};
  cv.width = cv.height = Math.min(2048, Math.max(256, 2 ** Math.ceil(Math.log2(n * cell))));
  const per = Math.floor(cv.width / cell), g = cv.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  names.forEach((name, i) => {
    const x = (i % per) * cell, y = Math.floor(i / per) * cell, mx = x + cell / 2, my = y + cell / 2;
    at[name] = [x / cv.width, y / cv.height, cell / cv.width];
    g.save();
    if (own[name]) own[name](g, x, y, cell);
    else if (/^n-?\d/.test(name) || name[0] === '=') {
      const t = name.slice(1);
      g.font = `900 ${t.length > 2 ? 58 : t.length > 1 ? 84 : 108}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`;
      g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.strokeText(t, mx, my + 6);
      g.fillStyle = '#1d2142'; g.fillText(t, mx, my + 6);
    } else if (name === 'up') {
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(mx, y + 14); g.lineTo(x + 114, y + 64); g.lineTo(x + 82, y + 64); g.lineTo(x + 82, y + 112); g.lineTo(x + 46, y + 112); g.lineTo(x + 46, y + 64); g.lineTo(x + 14, y + 64); g.fill();
    } else { g.font = '100px system-ui, sans-serif'; g.fillText(FACES[name] || name, mx, my + 6); }
    g.restore();
  });
  return { cv, at };
}

/* ---------- the drawer ---------- */
const FLOATS = 18, PF = 10;
export class Draw {
  constructor(cv) {
    const g = (this.g = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }));
    if (!g) throw new Error('no WebGL2');
    this.cv = cv;
    this.lost = false;
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    const prog = (vs, fs) => {
      const p = g.createProgram();
      for (const [t, src] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const s = g.createShader(t); g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s)); }
      g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); }
      return { p, u };
    };
    this.main = prog(VS, FS);
    this.dark = prog(VSH, FSH);
    this.skyP = prog(VSKY, FSKY);
    this.dust = prog(VP, FP);
    // the models, all in one buffer
    const big = new Big(), at = {};
    const idx = [];
    for (const [name, s] of Object.entries(SHAPES)) {
      const i0 = big.n;
      at[name] = { from: idx.length, n: s.i.length, list: new Float32Array(FLOATS * 64), count: 0 };
      s.p.forEach((p, i) => { big.v(p, s.n[i], s.c[i], 1, ...s.uv[i], 0); });
      for (const i of s.i) idx.push(i0 + i);
    }
    this.models = at;
    this.offs = Object.values(SHAPES).flatMap((s) => s.o.flat());
    this.modelVao = this.mesh(big, idx, this.offs, true);
    // the sun's picture
    this.sh = 1024;
    this.shTex = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, this.shTex);
    g.texImage2D(g.TEXTURE_2D, 0, g.DEPTH_COMPONENT24, this.sh, this.sh, 0, g.DEPTH_COMPONENT, g.UNSIGNED_INT, null);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.shFb = g.createFramebuffer();
    g.bindFramebuffer(g.FRAMEBUFFER, this.shFb);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.shTex, 0);
    g.drawBuffers([g.NONE]);
    g.readBuffer(g.NONE);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    // sparks
    this.pBuf = g.createBuffer();
    this.pVao = g.createVertexArray();
    g.bindVertexArray(this.pVao);
    g.bindBuffer(g.ARRAY_BUFFER, this.pBuf);
    [[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(([l, n, o]) => { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, PF * 4, o); g.vertexAttribDivisor(l, 1); });
    g.bindVertexArray(null);
    this.bits = new Float32Array(PF * 700);
    this.picTex = this.texture();
    this.ballTex = this.texture();
    this.empty = g.createVertexArray();
    this.VP = new Float32Array(16);
    this.size = [1, 1];
  }
  texture() { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([255, 120, 80, 255])); return t; }
  /** Uploads a picture (a canvas) into one of the textures. */
  paint(tex, cv, wrap) {
    const g = this.g;
    g.bindTexture(g.TEXTURE_2D, tex);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, cv);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (!wrap) g.generateMipmap(g.TEXTURE_2D);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, wrap ? g.LINEAR : g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, wrap ? g.REPEAT : g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  }
  setBall(cv) { this.paint(this.ballTex, cv, true); }
  mesh(big, idx, offs, many) {
    const g = this.g, n = big.n, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), b = new Int8Array(buf), u = new Uint8Array(buf);
    for (let i = 0; i < n; i++) {
      f[i * 8] = big.P[i * 3]; f[i * 8 + 1] = big.P[i * 3 + 1]; f[i * 8 + 2] = big.P[i * 3 + 2];
      for (let k = 0; k < 3; k++) b[i * 32 + 12 + k] = Math.round(big.N[i * 3 + k] * 127);
      for (let k = 0; k < 4; k++) u[i * 32 + 16 + k] = Math.round(clamp(big.C[i * 4 + k], 0, 1) * 255);
      f[i * 8 + 5] = big.U[i * 2]; f[i * 8 + 6] = big.U[i * 2 + 1];
      if (offs) for (let k = 0; k < 3; k++) b[i * 32 + 28 + k] = Math.round(offs[i * 3 + k] * 127); else b[i * 32 + 28] = Math.round(clamp(big.O[i * 2], -1, 1) * 127);
      b[i * 32 + 31] = offs ? 0 : big.O[i * 2 + 1];
    }
    const vao = g.createVertexArray(), vb = g.createBuffer(), ib = g.createBuffer();
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, vb);
    g.bufferData(g.ARRAY_BUFFER, buf, g.STATIC_DRAW);
    const at = (l, c, t, norm, o) => { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, c, t, norm, 32, o); };
    at(0, 3, g.FLOAT, false, 0); at(1, 3, g.BYTE, true, 12); at(2, 4, g.UNSIGNED_BYTE, true, 16); at(3, 2, g.FLOAT, false, 20); at(4, 4, g.BYTE, true, 28);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), g.STATIC_DRAW);
    if (many) {
      this.iBuf = g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER, this.iBuf);
      this.iSize = 0;
      for (const [l, c, o] of [[5, 4, 0], [6, 4, 16], [7, 4, 32], [8, 4, 48], [9, 2, 64]]) { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, c, g.FLOAT, false, FLOATS * 4, o); g.vertexAttribDivisor(l, 1); }
    }
    g.bindVertexArray(null);
    return { vao, vb, ib };
  }

  /* ---------- building a level ---------- */
  load(track) {
    const g = this.g, T = track.theme, big = new Big(), glass = new Big(), rd = T.road;
    if (this.level) for (const m of [this.level.mesh, this.level.glass, this.level.arc, this.level.land, this.level.wet]) if (m) { g.deleteVertexArray(m.vao); g.deleteBuffer(m.vb); g.deleteBuffer(m.ib); }
    const col = { top: rgb(rd.a), side: rgb(rd.side), under: rgb(rd.under || rd.side), rail: rgb(rd.rail), railtop: rgb(rd.railtop || rd.rail) };
    const SM = { normal: MAT.road, ice: MAT.ice, boost: MAT.boost, belt: MAT.belt, magnet: MAT.magnet, sticky: 18, bounce: MAT.swirl };
    const SC = { ice: '#a9e4ff', boost: T.pal.boost, belt: '#4a5068', magnet: '#8a4dff', sticky: T.pal.sticky || '#d98a2b', bounce: '#ff8fc4' };
    const main = track.main, sOf = (road, s) => (road === main ? s : (road.s0 ??= nearestS(main, road.P[0])) + s);
    const paint = {
      quad: (v, p, q, a, b, j, what, seg) => {
        const list = big.to(sOf(seg.road, (p.s + q.s) / 2)), n2 = (pts, k) => {
          if (seg.kind === 'pipe') { const r = seg.r || 2.6, s = what === 'top' ? -1 : 1, x = pts[k][0], h = pts[k][1] - r, L = Math.hypot(x, h) || 1; if (what === 'top' || what === 'side') return [(x / L) * s, (h / L) * s]; }
          if (seg.kind === 'wire') { const cx = pts[k][0] > 0 ? 0.36 : -0.36, x = pts[k][0] - cx, h = pts[k][1] + 0.13, L = Math.hypot(x, h) || 1; return [x / L, h / L]; }
          const dx = pts[j + 1][0] - pts[j][0], dh = pts[j + 1][1] - pts[j][1], L = Math.hypot(dx, dh) || 1;
          return [-dh / L, dx / L];
        };
        const wn = (o, [x, h]) => [o.rx * x + o.nx * h, o.ry * x + o.ny * h, o.rz * x + o.nz * h], top = what === 'top', c = top ? rgb(seg.color || SC[seg.surf] || rd.a) : what === 'rail' || what === 'railtop' ? (seg.railColor ? rgb(seg.railColor) : col[what]) : col[what], m = top ? (seg.mat ?? SM[seg.surf]) : what.startsWith('rail') ? (rd.railMat ?? MAT.gloss) : rd.sideMat ?? MAT.flat;
        const A = (o) => (top ? Math.min(0.98, (seg.kind === 'pipe' ? 9 : o.hw) / 16) : 1), uv = (pts, k, o) => (top ? [pts[k][0], o.s] : [pts[k][0] + pts[k][1], o.s]), sp = seg.surf === 'belt' ? (seg.v || 0) / 16 : 0;
        const i = [[v[0], p, a, j], [v[1], p, a, j + 1], [v[2], q, b, j + 1], [v[3], q, b, j]].map(([w, o, pts, k]) => big.v(w, wn(o, n2(pts, k)), c, A(o), ...uv(pts, k, o), m, sp));
        list.push(i[0], i[1], i[2], i[0], i[2], i[3]);
      },
      cap: (t, p, d, seg) => { const n = [p.tx * d, p.ty * d, p.tz * d], i = t.map((w) => big.v(w, n, col.side, 1, 0, p.s, MAT.flat)), l = big.to(sOf(seg.road, p.s)); d < 0 ? l.push(i[0], i[1], i[2]) : l.push(i[0], i[2], i[1]); },
      disc: (seg) => {
        const c = seg.c, n = 48, l = big.to(sOf(seg.road, c.s)), N = [c.nx, c.ny, c.nz], at = (a, r, h) => [0, 1, 2].map((k) => c['xyz'[k]] + (c['r' + 'xyz'[k]] * Math.sin(a) + c['t' + 'xyz'[k]] * Math.cos(a)) * r + N[k] * h);
        const C = rgb(seg.color || SC[seg.surf] || rd.a), m = SM[seg.surf], mid = big.v(at(0, 0, 0), N, C, 0.98, 0, c.s, m), rim = [];
        for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, r = seg.r; rim.push([big.v(at(a, r - 0.3, 0), N, C, 0.98, Math.sin(a) * (r - 0.3), c.s + Math.cos(a) * (r - 0.3), m), big.v(at(a, r - 0.3, 0.001), N, rgb(rd.edge), 1, 0, 0, MAT.gloss), big.v(at(a, r, 0), N, rgb(rd.edge), 1, 0, 0, MAT.gloss)]); const o = [0, 1, 2].map((k) => c['r' + 'xyz'[k]] * Math.sin(a) + c['t' + 'xyz'[k]] * Math.cos(a)); rim[i].push(big.v(at(a, r, 0), o, col.side, 1, 0, 0, MAT.flat), big.v(at(a, r - 0.5, -1), o, col.under, 1, 0, 0, MAT.flat)); }
        for (let i = 0; i < n; i++) { const a = rim[i], b = rim[i + 1]; l.push(mid, a[0], b[0], a[1], a[2], b[2], a[1], b[2], b[1], a[3], a[4], b[4], a[3], b[4], b[3]); }
      },
      tube: (road, seg) => {
        const n = 20, ring = (o, r) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, x = Math.sin(a), h = -Math.cos(a), N = [o.rx * x + o.nx * h, o.ry * x + o.ny * h, o.rz * x + o.nz * h]; return [[o.x + o.nx * TUBE + N[0] * r, o.y + o.ny * TUBE + N[1] * r, o.z + o.nz * TUBE + N[2] * r], N]; });
        const C = rgb(seg.color || T.pal.tube || '#8fe3ff');
        let last = null, lastRib = -9;
        for (let i = seg.i0; i <= seg.i1; i++) {
          const o = road.P[i], now = ring(o, TUBE + 0.06).map(([p, N]) => glass.v(p, N, C, 1, 0, o.s, MAT.glass));
          if (last) for (let k = 0; k < n; k++) glass.to(sOf(road, o.s)).push(last[k], last[k + 1], now[k + 1], last[k], now[k + 1], now[k]);
          last = now;
          if (o.s - lastRib > 3.2 || i === seg.i1 || i === seg.i0) {
            lastRib = o.s;
            const l = big.to(sOf(road, o.s)), w = i === seg.i0 || i === seg.i1 ? 0.28 : 0.09, c = rgb(i === seg.i0 || i === seg.i1 ? T.pal.hot : T.pal.trim), e = [-w, w].map((d) => ring({ ...o, x: o.x + o.tx * d, y: o.y + o.ty * d, z: o.z + o.tz * d }, TUBE + 0.13).map(([p, N]) => big.v(p, N, c, 1, 0, 0, MAT.gloss)));
            for (let k = 0; k < n; k++) l.push(e[0][k], e[0][k + 1], e[1][k + 1], e[0][k], e[1][k + 1], e[1][k]);
          }
        }
      },
    };
    for (const road of track.roads) sweep(road, null, paint);
    // boost pads, things that stand still, and scenery
    const P = new Float64Array(12);
    for (const t of track.things) {
      const l = big.to(sOf(track.roads[t.road], t.s));
      setPose(P, t.f);
      for (const q of t.deco || []) big.part(l, P, q);
      if (t.pad) { const { hx, hy } = t.pad, N = [t.f.nx, t.f.ny, t.f.nz], c = rgb(t.pad.c || '#ff8a1f'), at = (x, y) => [0, 1, 2].map((k) => P[k] + P[3 + k] * x + P[6 + k] * y + N[k] * 0.025); const i = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([x, y]) => big.v(at(x, y), N, c, 1, x, y, t.pad.mat)); l.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
    }
    this.arches(track, big);
    const r = seeded((track.def.seed || track.def.id.length * 97) + 11), own = T.scene?.(track, r, Big); // (own: Rescue Team has ground of its own)
    let wet = own?.wet;
    if (T.sea) { // lava far below, as far as you can see
      const P = track.roads.flatMap((q) => q.P), x = P.map((p) => p.x), y = P.map((p) => p.y), lo = (l) => l.reduce((a, c) => Math.min(a, c)), hi = (l) => l.reduce((a, c) => Math.max(a, c)), z = lo(P.map((p) => p.z)) - 11, far = 170, c = rgb(T.sea);
      wet = new Big();
      const i = [[lo(x) - far, lo(y) - far], [hi(x) + far, lo(y) - far], [hi(x) + far, hi(y) + far], [lo(x) - far, hi(y) + far]].map(([a, b]) => wet.v([a, b, z], [0, 0, 1], c, 1, 3, 0, 23));
      wet.idx = [i[0], i[1], i[2], i[0], i[2], i[3]];
    }
    for (const [list, pose, part, k] of own ? own.things : props(track, r)) big.part(big.to(list), pose, part, k);
    if (T.pillars) pillar(track, r, (s, pose, part, k) => big.part(big.to(s), pose, part, k));
    // the helper's rainbow bridges, drawn only while the helper is on
    const RB = ['#ff5f5f', '#ffb13f', '#ffe14d', '#4fd46a', '#3fa7ff', '#a06bff'].map(rgb), arc = new Big();
    for (const road of track.roads) for (const seg of road.segs) if (seg.bridged) for (let i = seg.i0; i < seg.i1; i++) {
      const p = road.P[i], q = road.P[i + 1], N = [p.nx, p.ny, p.nz], at = (o, u) => [o.x + o.rx * u * o.hw - o.nx * 0.03, o.y + o.ry * u * o.hw - o.ny * 0.03, o.z + o.rz * u * o.hw - o.nz * 0.03], l = arc.to(sOf(road, p.s));
      RB.forEach((c, k) => { const a = -1 + k / 3, b = a + 1 / 3, v = [at(p, a), at(p, b), at(q, b), at(q, a)].map((w) => arc.v(w, N, c, 1, 0, 0, MAT.gloss)); l.push(v[0], v[1], v[2], v[0], v[2], v[3], v[0], v[2], v[1], v[0], v[3], v[2]); });
    }
    const all = (m) => { const keys = [...m.stretch.keys()].sort((a, b) => a - b), idx = [], from = {}; for (const k of keys) { from[k] = [idx.length, m.stretch.get(k).length]; for (const v of m.stretch.get(k)) idx.push(v); } return { idx, from, keys }; };
    const A = all(big), B = all(glass);
    this.level = { track, mesh: this.mesh(big, A.idx), from: A.from, keys: A.keys, glass: glass.n ? this.mesh(glass, B.idx) : null, gFrom: B.from, gKeys: B.keys, arc: arc.n ? this.mesh(arc, all(arc).idx) : null, arcN: arc.n ? all(arc).idx.length : 0, verts: big.n, land: own?.land && { ...this.mesh(own.land, own.land.idx), n: own.land.idx.length }, wet: wet && { ...this.mesh(wet, wet.idx), n: wet.idx.length } };
    // which pictures this level needs
    const names = new Set();
    const see = (q) => q.pic && names.add(q.pic);
    for (const t of track.all || track.things) { for (const w of t.bodies || []) (w.look || []).forEach(see); (t.look || []).flat().forEach?.(see); }
    for (const q of T.pics || []) names.add(q);
    const pics = pictures([...names]);
    this.picAt = pics.at;
    this.paint(this.picTex, pics.cv);
  }
  /** An arch at every checkpoint, and a bigger one at the finish. */
  arches(track, big) {
    const P = new Float64Array(12), C = track.theme.pal;
    track.arch = [...track.checks.slice(1).map((c) => ({ s: c.s, small: true })), ...(track.team ? [] : [{ s: track.finish }])].map(({ s, small }) => {
      const f = track.main.at(s), w = f.hw + 0.45, h = small ? 3.4 : 4.4, l = big.to(s);
      setPose(P, f);
      const post = small ? C.trim : '#ffffff', q = [];
      if (small && track.team) { for (const x of [-w, w]) for (const e of [{ m: 'rod', p: [x, 0, 0.7], s: [0.07, 0.07, 1.1], c: '#ffffff', mat: MAT.gloss }, { m: 'box', p: [x + Math.sign(x) * 0.36, 0, 1.5], s: [0.34, 0.03, 0.22], c: C.trim, mat: MAT.gloss }, { m: 'orb', p: [x, 0, 1.85], s: [0.13, 0.13, 0.13], c: C.hot, mat: MAT.gloss }]) big.part(l, P, e); return { s, f, h }; } // (Rescue Team: only little flags)
      for (const x of [-w, w]) q.push({ m: 'cyl', p: [x, 0, h / 2 - 0.6], s: [small ? 0.2 : 0.3, small ? 0.2 : 0.3, h / 2 + 0.6], c: small ? post : C.hot, mat: small ? MAT.gloss : MAT.swirl }, { m: 'ball', p: [x, 0, h + 0.15], s: [0.36, 0.36, 0.36], c: C.hot, mat: MAT.gloss });
      q.push({ m: 'box', p: [0, 0, h - 0.35], s: [w, 0.12, small ? 0.36 : 0.62], c: small ? C.hot : '#ffffff', mat: small ? MAT.gloss : MAT.check });
      if (!small) q.push({ m: 'box', p: [0, 0, 0.015], s: [f.hw - 0.05, 0.65, 0.02], c: '#ffffff', mat: MAT.check });
      for (const e of q) big.part(l, P, e);
      return { s, f, h };
    });
  }

  /* ---------- drawing a frame ---------- */
  resize(w, h, k) {
    const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.size = [w, h];
  }
  /** One more of a model this frame, at a pose. */
  add(pose, q, k = 1, c = null, glow = 0) {
    const m = this.models[q.m];
    if (!m) return;
    if ((m.count + 1) * FLOATS > m.list.length) { const b = new Float32Array(m.list.length * 2); b.set(m.list); m.list = b; }
    const M = partPose(pose, q, k), o = m.count++ * FLOATS, L = m.list;
    L[o] = M[3]; L[o + 1] = M[4]; L[o + 2] = M[5]; L[o + 3] = M[0]; L[o + 4] = M[6]; L[o + 5] = M[7]; L[o + 6] = M[8]; L[o + 7] = M[1]; L[o + 8] = M[9]; L[o + 9] = M[10]; L[o + 10] = M[11]; L[o + 11] = M[2];
    if (q.pic) { const a = this.picAt[q.pic] || [0, 0, 0]; L[o + 12] = a[0]; L[o + 13] = a[1]; L[o + 14] = a[2]; L[o + 15] = glow; } else { const v = rgb(c || q.c); L[o + 12] = v[0]; L[o + 13] = v[1]; L[o + 14] = v[2]; L[o + 15] = 1; }
    L[o + 16] = q.mat || 0; L[o + 17] = q.pic ? 0 : glow;
  }
  collect(run, cam, fx) {
    const P = this.P0 || (this.P0 = new Float64Array(12)), t = run.clock, E = cam.eye, track = run.track;
    for (const th of track.all || track.things) {
      const far = (th.cx - E[0]) ** 2 + (th.cy - E[1]) ** 2 + (th.cz - E[2]) ** 2;
      if (far > (95 + th.reach) ** 2) continue;
      if (th.brick) { this.bricks(run, th, P); continue; }
      for (const w of th.bodies || []) {
        if (w.off?.(run) && !w.hide) continue;
        const show = w.hide ? w.hide(run) : 1;
        if (show <= 0.01) continue;
        w.pose(t, run, P);
        let k = show;
        if (w.roll) { const { a, grow } = w.roll(t, run); if (grow <= 0.01) continue; k *= grow; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const y = P[6 + i], z = P[9 + i]; P[6 + i] = y * c + z * s; P[9 + i] = z * c - y * s; } }
        const sq = w.squish?.(run) || 0;
        if (sq) { for (let i = 9; i < 12; i++) P[i] *= 1 - 0.45 * sq * Math.abs(Math.cos(sq * 9)); for (let i = 3; i < 9; i++) P[i] *= 1 + 0.16 * sq; }
        const lit = w.lit?.(run) || 0;
        for (const q of w.look || []) this.add(P, q, k, lit && q.glow ? (lit === 1 ? '#ffd23f' : lit) : null, lit && q.glow ? 0.55 : 0);
      }
    }
    // coins and gems
    const near = 70 * 70;
    track.coins.forEach((c, i) => {
      if (run.coins[i] || (c.x - E[0]) ** 2 + (c.y - E[1]) ** 2 + (c.z - E[2]) ** 2 > near) return;
      const a = t * 2.6 + i * 0.35, s = Math.sin(a) * 0.36, q = Math.cos(a) * 0.36;
      this.put('coin', c.x, c.y, c.z + Math.sin(t * 2 + i * 0.6) * 0.06, q, s, 0, 0, 0, 0.36, -s, q, 0, '#ffc61a', MAT.gloss, 0.18);
    });
    track.gems.forEach((c, i) => {
      if (run.gems[i]) return;
      const a = t * 1.6 + i, k = 0.55, s = Math.sin(a) * k, q = Math.cos(a) * k;
      this.put('gem', c.x, c.y, c.z + 0.1 + Math.sin(t * 2 + i) * 0.1, q, s, 0, -s, q, 0, 0, 0, k, ['#38e8ff', '#ff6bd6', '#8dff5a'][i % 3], MAT.gloss, 0.35);
    });
    fx?.pieces?.(this);
  }
  /** Adds a model by its three directions (already the right size). */
  put(name, x, y, z, ax, ay, az, bx, by, bz, cx, cy, cz, c, mat = 0, glow = 0) {
    const m = this.models[name];
    if ((m.count + 1) * FLOATS > m.list.length) { const b = new Float32Array(m.list.length * 2); b.set(m.list); m.list = b; }
    const v = rgb(c);
    m.list.set([ax, ay, az, x, bx, by, bz, y, cx, cy, cz, z, v[0], v[1], v[2], 1, mat, glow], m.count++ * FLOATS);
  }
  bricks(run, th, P) {
    const f = th.f;
    th.list.forEach((b, i) => {
      const gone = run.D[th.slots[i]];
      if (gone && run.clock >= gone) return; // flying: drawn by the effects
      setPose(P, f, ...th.where(i));
      for (const q of th.look[i]) this.add(P, q);
    });
  }
  /** Everything for one picture. fx: { bits: [...sparks], pieces(d) } */
  frame(run, cam, { ball, ghosts = [], fx, spin }) {
    if (this.lost || this.g.isContextLost()) return false;
    this.from(cam);
    this.collect(run, cam, fx);
    // the ball itself
    const b = run.ball, q = spin, sq = Math.max(0, ball.squash || 0), up = run.up;
    if (!ball.hide) {
      const k = R * (ball.k ?? 1), m = [[q[0], q[1], q[2]], [q[3], q[4], q[5]], [q[6], q[7], q[8]]].map((v) => { const d = v[0] * up[0] + v[1] * up[1] + v[2] * up[2]; return v.map((c, i) => (c + (up[i] * d * -0.35 * sq) + (c - up[i] * d) * 0.12 * sq) * k); });
      this.put('ball', b.x, b.y, b.z, ...m[0], ...m[1], ...m[2], ball.paint || '#ffffff', 16, 0); // (white: no paint on it)
    }
    // which stretches are near enough
    const L = this.level, T = L.track.theme, D = run.dir, s0 = (run.road ? this.sideS(run) : run.s), near = (mesh, from, keys, a, z) => { if (!mesh) return null; const lo = Math.floor((s0 - a) / STRETCH), hi = Math.floor((s0 + z) / STRETCH); let i0 = -1, n = 0; for (const k of keys) if (k >= lo && k <= hi) { if (i0 < 0) i0 = from[k][0]; n = from[k][0] + from[k][1] - i0; } return n ? [mesh, i0, n] : null; };
    return this.show(T, cam, {
      t: run.clock, half: 23, mid: [b.x + D[0] * 11, b.y + D[1] * 11, b.z + D[2] * 11 - 2], see: [b.x, b.y, b.z], over: run.up, bar: b.on && run.mode === 'roll' ? Math.floor(run.s * 0.62) : -9, loop: cam.in > 0.02,
      shade: [near(L.mesh, L.from, L.keys, 22, 44)], solid: [near(L.mesh, L.from, L.keys, 40, T.far || 150), run.help && L.arc ? [L.arc, 0, L.arcN] : null, L.land && [L.land, 0, L.land.n], L.wet && [L.wet, 0, L.wet.n]], glass: near(L.glass, L.gFrom, L.gKeys, 40, 150),
      thin: ghosts.length || fx?.thin ? () => { for (const o of ghosts) this.put('ball', o.x, o.y, o.z, R, 0, 0, 0, R, 0, 0, 0, R, o.color || '#ffffff', 17, 0); fx.thin?.(this); } : null, bits: fx?.bits,
    });
  }
  /** Where the camera is. Clears the list of things to draw. */
  from(cam) {
    const [w, h] = this.size;
    this.view = lookAt(cam.eye, cam.look, cam.up);
    this.VP = mul(persp(cam.fov, w / h, 0.3, 420), this.view.m);
    for (const m of Object.values(this.models)) m.count = 0;
  }
  /** Sends the things that were added (add, put) to the screen's memory. */
  send() {
    let total = 0;
    for (const m of Object.values(this.models)) { m.at = total; total += m.count; }
    if (!this.all || this.all.length < total * FLOATS) this.all = new Float32Array(Math.max(256, total * 2) * FLOATS);
    for (const m of Object.values(this.models)) this.all.set(m.list.subarray(0, m.count * FLOATS), m.at * FLOATS);
    this.g.bindBuffer(this.g.ARRAY_BUFFER, this.iBuf);
    this.g.bufferData(this.g.ARRAY_BUFFER, this.all.subarray(0, total * FLOATS), this.g.DYNAMIC_DRAW);
  }
  /**
   * Draws the picture: what was added, and the meshes. T: a theme (roll3-themes.js). o: { t (the time), mid, half (where
   * there are shadows, and how far round it), shade, solid, glass (meshes: [mesh, from, how many]), thin() (adds what you
   * can see through), bits (sparks), see, over (nothing may hide what is here), bar, loop, clip (only this part of the
   * picture's width, from 0 to 1: [from, to]) }
   */
  show(T, cam, o) {
    const g = this.g, VP = this.VP, view = this.view, model = this.models, mesh = (list) => { for (const q of list) if (q) { g.bindVertexArray(q[0].vao); g.drawElements(g.TRIANGLES, q[2], g.UNSIGNED_INT, q[1] * 4); } };
    this.send();
    const still = () => { for (const [l, v] of [[5, [1, 0, 0, 0]], [6, [0, 1, 0, 0]], [7, [0, 0, 1, 0]], [8, [1, 1, 1, 1]], [9, [-1, 0, 0, 0]]]) g.vertexAttrib4f(l, ...v); };
    const many = () => { g.bindVertexArray(this.modelVao.vao); g.bindBuffer(g.ARRAY_BUFFER, this.iBuf); for (const m of Object.values(model)) if (m.count) { for (const [l, c, at] of [[5, 4, 0], [6, 4, 16], [7, 4, 32], [8, 4, 48], [9, 2, 64]]) g.vertexAttribPointer(l, c, g.FLOAT, false, FLOATS * 4, m.at * FLOATS * 4 + at); g.drawElementsInstanced(g.TRIANGLES, m.n, g.UNSIGNED_INT, m.from * 4, m.count); } };

    // 1. how far everything is from the sun
    const sun = T.sun || [0.32, -0.28, 0.9], sl = Math.hypot(...sun), S = sun.map((v) => v / sl), half = o.half, mid = o.mid, lv = lookAt([mid[0] + S[0] * 40, mid[1] + S[1] * 40, mid[2] + S[2] * 40], mid, [0, 1, 0.01]);
    const px = (half * 2) / this.sh, fit = (i) => { lv.m[i] = Math.round(lv.m[i] / px) * px; };
    fit(12); fit(13); // (moves in whole dots, so edges don't crawl)
    const ort = [1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -2 / 90, 0, 0, 0, -1, 1], SH = mul(ort, lv.m);
    g.bindFramebuffer(g.FRAMEBUFFER, this.shFb);
    g.viewport(0, 0, this.sh, this.sh);
    g.enable(g.DEPTH_TEST);
    g.depthMask(true);
    g.disable(g.BLEND);
    g.clear(g.DEPTH_BUFFER_BIT);
    g.useProgram(this.dark.p);
    g.uniformMatrix4fv(this.dark.u.uSh, false, SH);
    g.enable(g.POLYGON_OFFSET_FILL);
    g.polygonOffset(1.5, 3);
    still();
    mesh(o.shade || []);
    many();
    g.disable(g.POLYGON_OFFSET_FILL);

    // 2. the sky, then the world
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(0, 0, this.cv.width, this.cv.height);
    if (o.clip) { const [a, b] = o.clip.map((v) => Math.round(v * this.cv.width)); g.enable(g.SCISSOR_TEST); g.scissor(a, 0, Math.max(0, b - a), this.cv.height); }
    g.clear(g.DEPTH_BUFFER_BIT);
    const sq2 = (c) => rgb(c).slice(0, 3), sun3 = sq2(T.sunColor || '#fff4d6').map((v) => v * v * (T.sunPower ?? 1.15)), skyU = (u) => { g.uniform3fv(u.uTop, sq2(T.sky.top)); g.uniform3fv(u.uMid, sq2(T.sky.mid)); g.uniform3fv(u.uLow, sq2(T.sky.low)); g.uniform1f(u.uStars, T.sky.stars ? 1 : 0); g.uniform1f(u.uT, o.t); g.uniform3fv(u.uSun, S); g.uniform3fv(u.uSunC, sun3); g.uniform3fv(u.uEye, cam.eye); };
    g.useProgram(this.skyP.p);
    skyU(this.skyP.u);
    g.uniformMatrix4fv(this.skyP.u.uInv, false, invert(VP));
    g.disable(g.DEPTH_TEST);
    g.bindVertexArray(this.empty);
    g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.DEPTH_TEST);
    const u = this.main.u;
    g.useProgram(this.main.p);
    skyU(u);
    g.uniformMatrix4fv(u.uVP, false, VP);
    g.uniformMatrix4fv(u.uSh, false, SH);
    const amb = (c, k) => sq2(c).map((v) => v * v * k);
    g.uniform3fv(u.uUp, amb(T.up || '#dff0ff', T.upPower ?? 0.62)); g.uniform3fv(u.uDown, amb(T.down || '#b9a7c9', T.downPower ?? 0.42));
    g.uniform3fv(u.uSee, o.see || [0, 0, 1e5]); g.uniform3fv(u.uOver, o.over || [0, 0, 1]);
    g.uniform3fv(u.uEdge, sq2(T.road.edge)); g.uniform3fv(u.uRoadB, sq2(T.road.b));
    g.uniform3fv(u.uRock, sq2(T.land?.rock || '#a08a70')); g.uniform3fv(u.uSand, sq2(T.land?.sand || '#f0dca0')); g.uniform1i(u.uLand, T.land?.kind || 0); g.uniform1i(u.uWet, T.land?.wet || 0);
    g.uniform1f(u.uFog, T.fog ?? 0.0105); g.uniform1i(u.uStyle, T.road.style); g.uniform1f(u.uBar, o.bar ?? -9); g.uniform1f(u.uAlpha, 1); g.uniform1f(u.uLoop, o.loop ? 1 : 0);
    [[this.shTex, u.uShadow], [this.picTex, u.uPic], [this.ballTex, u.uBall]].forEach(([t, at], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(at, i); });
    g.activeTexture(g.TEXTURE0);
    g.uniform1f(u.uBev, 0);
    still();
    mesh(o.solid || []);
    g.uniform1f(u.uBev, BEVEL);
    many();
    // 3. see-through things: friends' balls, then glass
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    if (o.thin) {
      for (const m of Object.values(model)) m.count = 0;
      o.thin();
      this.send();
      many();
    }
    if (o.glass) {
      g.depthMask(false);
      g.uniform1f(u.uBev, 0);
      still();
      mesh([o.glass]);
      g.depthMask(true);
    }
    // 4. sparks
    if (o.bits?.length) {
      const B = this.bits, n = Math.min(700, o.bits.length);
      for (let i = 0; i < n; i++) { const p = o.bits[i], c = rgb(p.c), k = i * PF, a = p.a ?? 1; B[k] = p.x; B[k + 1] = p.y; B[k + 2] = p.z; B[k + 3] = p.s; B[k + 4] = c[0]; B[k + 5] = c[1]; B[k + 6] = c[2]; B[k + 7] = a; B[k + 8] = p.r || 0; B[k + 9] = p.k || 0; }
      g.useProgram(this.dust.p);
      g.uniformMatrix4fv(this.dust.u.uVP, false, VP);
      g.uniform3fv(this.dust.u.uR, view.r);
      g.uniform3fv(this.dust.u.uU, view.u);
      g.bindVertexArray(this.pVao);
      g.bindBuffer(g.ARRAY_BUFFER, this.pBuf);
      g.bufferData(g.ARRAY_BUFFER, B.subarray(0, n * PF), g.DYNAMIC_DRAW);
      g.depthMask(false);
      g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n);
      g.depthMask(true);
    }
    g.disable(g.BLEND);
    if (o.clip) g.disable(g.SCISSOR_TEST);
    g.bindVertexArray(null);
    return true;
  }
  sideS(run) { const r = run.track.roads[run.road]; return (r.s0 ??= nearestS(run.track.main, r.P[0])) + run.s; }
  spot(x, y, z) {
    const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15], [W, H] = this.size;
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * W, (0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5) * H, w];
  }
  /** How many px one unit is, `w` away. */
  scale(w) { return this.size[1] / (2 * Math.tan(this.fov / 2) * w); }
  dispose() { this.lost = true; this.g.getExtension('WEBGL_lose_context')?.loseContext(); }
}
export function nearestS(road, p) { let d = 1e9, s = 0; for (const q of road.P) { const e = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; if (e < d) { d = e; s = q.s; } } return s; }

/* ---------- the camera ---------- */
/** Follows the ball from behind and above, along the road, and leans into what is coming. */
export class Camera {
  constructor() { this.eye = [0, -8, 6]; this.look = [0, 0, 0]; this.up = [0, 0, 1]; this.fov = 0.95; this.shake = 0; this.pull = 0; this.on = false; }
  snap() { this.on = false; }
  follow(run, dt, w, h, calm) {
    const b = run.ball, seg = run.seg, loop = !!seg.loop, k = (r) => (this.on ? 1 - Math.exp(-r * dt) : 1);
    // in a loop, stand back and watch it go round
    // (from the side it moves away from, so nothing is in the way)
    const P = run.track.roads[run.road].P, flat = loop ? P[seg.i0] : null, sg = Math.sign(seg.shift || 1), D = loop ? [flat.tx * 0.62 + flat.rx * 0.78 * sg, flat.ty * 0.62 + flat.ry * 0.78 * sg, 0] : run.dir, U = loop ? [0, 0, 1] : run.up;
    this.d ||= [...D]; this.u ||= [...U]; this.p ||= [b.x, b.y, b.z];
    if (!this.on) { this.d = [...D]; this.u = [...U]; this.p = [b.x, b.y, b.z]; }
    const kd = k(loop ? 3.6 : this.pull > 1 && run.state === 'play' && run.mode === 'roll' ? 4.5 : 9), ku = k(8);
    for (let i = 0; i < 3; i++) { this.d[i] += (D[i] - this.d[i]) * kd; this.u[i] += (U[i] - this.u[i]) * ku; }
    const norm = (v) => { const m = Math.hypot(...v) || 1; return v.map((c) => c / m); };
    this.d = norm(this.d);
    // the ball can hop without the whole picture hopping with it
    const B = [b.x, b.y, b.z], rise = [0, 1, 2].reduce((a, i) => a + (B[i] - this.p[i]) * U[i], 0), kr = k(b.on || run.mode === 'tube' || run.mode === 'glide' ? 9 : Math.abs(rise) > 2.2 ? 8 : 3.2);
    for (let i = 0; i < 3; i++) this.p[i] = B[i] - U[i] * rise * (1 - kr);
    // (looking at the ball and the middle of the loop, so the whole of it is in the picture)
    const c = loop ? (seg.mid ||= [0, 1, 2].map((i) => { let q = 0; for (let j = seg.i0; j <= seg.i1; j++) q += P[j]['xyz'[i]]; return q / (seg.i1 - seg.i0 + 1); })) : B;
    this.in = (this.in || 0) + ((loop ? 1 : 0) - (this.in || 0)) * k(loop ? 5 : 6);
    if (loop) this.c = c;
    const see = this.c && this.in > 0.01 ? [0, 1, 2].map((i) => lerp(this.p[i], this.c[i], 0.55 * this.in)) : this.p;
    const speed = Math.hypot(b.vx, b.vy, b.vz), tall = clamp((h / w - 0.8) * 1.3, 0, 1);
    this.pull += ((run.state === 'won' ? 3.2 : loop ? 5.5 : run.mode === 'fly' ? 3 : run.mode === 'glide' ? 1.6 : run.mode === 'load' ? -1.5 : 0) - this.pull) * k(2.5);
    this.zoom = lerp(this.zoom ?? 0, calm ? 0 : clamp((speed - 9) / 10, 0, 1), k(3));
    const maze = run.near.find((t) => t.maze && run.s > t.s - 3 && run.s < t.s + t.deep + 1);
    this.over = (this.over || 0) + ((maze ? clamp(maze.half / 6, 0.8, 1.4) : 0) - (this.over || 0)) * k(2.2); // (over a maze: from higher up)
    const o = this.over, back = 6.9 + this.pull + tall * 0.6 - o * (1.6 - tall * 1.4), high = 4.3 - this.in * 2.6 + this.pull * 0.35 + tall * 0.9 + o * (4.4 + tall * 5), ahead = 3.4 - this.in * 3 - o * 1.6, u = this.u;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const sh = calm ? 0 : this.shake * this.shake * 0.35, j = () => (Math.random() - 0.5) * 2 * sh;
    this.eye = [0, 1, 2].map((i) => see[i] - this.d[i] * back + u[i] * high + j());
    this.look = [0, 1, 2].map((i) => see[i] + this.d[i] * ahead + u[i] * 0.35 + j() * 0.5);
    this.up = norm(u);
    const v = 0.9 + this.zoom * 0.16; // sideways it always shows enough of the road
    this.fov = Math.max(v, 2 * Math.atan((Math.tan(0.37 + this.zoom * 0.05) * h) / w));
    this.on = true;
  }
}
