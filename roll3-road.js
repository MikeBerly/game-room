/*
 * roll3-road.js — builds the roads of the 3D worlds in Roll Along (levels are in roll3-levels.js).
 *
 * A road is laid like a train set: each go() adds a stretch from where the last one ended. x is right, y is forward,
 * z is up; one unit is the width of the ball. The road's own directions are kept all the way along (t forward,
 * r right, n up from the surface), so a road can bank, loop and hang upside down, and everything on it (obstacles,
 * coins, the camera, steering) is placed by how far along it is (s), how far to the side (x) and how high (h).
 *
 *   go(len, { turn, dz, bank, pitch, tilt, roll, loop, shift, w, kind, surf, rail, ... })
 *     turn   degrees to the right over the stretch (minus: left); it banks into the turn unless bank says otherwise
 *     dz     goes up (or down) this much, easing in and out
 *     pitch  ends at this many degrees uphill, and stays there; tilt: the same for sideways
 *     roll   turns the road around itself (180: upside down); loop: 1 for a loop, shift: how far sideways it comes out
 *     w      width at the end; kind: flat | pipe (half pipe) | wire (two rails) | tube (a ride) | air (nothing: the way
 *            a flight goes); gap(): no road
 *     surf   normal | ice | sticky | boost | belt (v: speed) | magnet | bounce ; rail: '' | 'l' | 'r' | 'lr'
 */
export const R = 0.5; // the ball
export const DEG = Math.PI / 180;
export const lerp = (a, b, u) => a + (b - a) * u;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (u) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };
/** The same numbers every time for the same seed. */
export function seeded(seed) {
  let s = (seed % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Heading a (clockwise from forward), pitch e, bank b (right side down) into the road's own directions. */
export function frame(a, e, b, o = {}) {
  const sa = Math.sin(a), ca = Math.cos(a), se = Math.sin(e), ce = Math.cos(e), sb = Math.sin(b), cb = Math.cos(b);
  o.tx = sa * ce; o.ty = ca * ce; o.tz = se;
  o.nx = -sa * se * cb + ca * sb; o.ny = -ca * se * cb - sa * sb; o.nz = ce * cb;
  o.rx = ca * cb + sa * se * sb; o.ry = -sa * cb + ca * se * sb; o.rz = -ce * sb;
  return o;
}

// Turning in and out of a bend: the rate rises, holds and falls. ramp() is how much of the turn is done.
const ramp = (u, f) => { const k = 1 / (1 - f); return u < f ? (k * u * u) / (2 * f) : u > 1 - f ? 1 - (k * (1 - u) * (1 - u)) / (2 * f) : k * (u - f / 2); };
const bump = (u, f) => smooth(Math.min(u, 1 - u) / f);

export class Road {
  constructor({ at = [0, 0, 0], dir = 0, w = 5, look = {} } = {}) {
    [this.x, this.y, this.z] = at;
    this.a = dir * DEG;
    this.e = this.b = this.s = 0;
    this.w = w;
    this.look = look;
    this.P = [];
    this.segs = [];
  }
  get pos() { return [this.x, this.y, this.z]; }
  add(seg, hw) {
    const f = frame(this.a, this.e, this.b);
    this.P.push({ s: this.s, x: this.x, y: this.y, z: this.z, ...f, hw, seg });
  }
  go(len, o = {}) {
    const up = Math.cos(this.b) < 0 ? -1 : 1; // upside down, right is left and up is down
    const seg = { kind: 'flat', surf: 'normal', rail: '', ...this.look, ...o, s0: this.s, len, w0: this.w, w1: o.w ?? this.w, road: this, i0: this.P.length };
    const bend = o.turn || o.dz || o.roll || o.loop || o.pitch != null || o.tilt != null || o.bank || o.shift;
    const step = o.step || (o.loop || o.roll ? 0.4 : bend ? 0.6 : 2), n = Math.max(1, Math.ceil(len / step - 1e-6)), ds = len / n, f = o.ease ?? 0.3;
    const a0 = this.a, e0 = this.e, b0 = this.b, turn = (o.turn || 0) * DEG * up, e1 = o.pitch != null ? o.pitch * DEG * up : e0;
    const b1 = o.tilt != null ? o.tilt * DEG : b0 + (o.roll || 0) * DEG, bank = o.bank != null ? o.bank * DEG : clamp(((o.turn || 0) / len) * 2.2, -20, 20) * DEG;
    const dz = (o.dz || 0) * up;
    let peak = 0;
    const pitchAt = (u) => (o.loop ? e0 + Math.PI * 2 * u * up : lerp(e0, e1, smooth(u)) + peak * bump(u, f));
    if (o.dz != null) for (let k = 0; k < 24; k++) { // how steep it has to be to get there
      let h = 0;
      for (let i = 0; i < 60; i++) h += Math.sin(pitchAt((i + 0.5) / 60)) * (len / 60);
      peak = clamp(peak + (dz - h) / (len * (1 - f)), -1.35, 1.35);
    }
    this.add(seg, seg.w0 / 2);
    for (let i = 1; i <= n; i++) {
      const m = (i - 0.5) / n, u = i / n, am = a0 + turn * ramp(m, f), em = pitchAt(m), sh = (o.shift || 0) * (smooth(u) - smooth((i - 1) / n));
      this.x += Math.sin(am) * Math.cos(em) * ds + Math.cos(am) * sh;
      this.y += Math.cos(am) * Math.cos(em) * ds - Math.sin(am) * sh;
      this.z += Math.sin(em) * ds;
      this.a = a0 + turn * ramp(u, f);
      this.e = pitchAt(u);
      this.b = lerp(b0, b1, smooth(u)) + bank * bump(u, f);
      this.s += ds;
      this.add(seg, lerp(seg.w0, seg.w1, smooth(u)) / 2);
    }
    this.e = o.loop ? e0 : e1;
    this.b = b1;
    this.w = seg.w1;
    seg.i1 = this.P.length - 1;
    seg.s1 = this.s;
    this.segs.push(seg);
    return this;
  }
  /** No road for a while: comes out `len` further on and `dz` higher, level again. */
  gap(len, dz = 0, o = {}) {
    const seg = { kind: 'gap', surf: 'normal', rail: '', ...o, s0: this.s, len, w0: this.w, w1: o.w ?? this.w, road: this, i0: this.P.length }, n = Math.max(2, Math.ceil(len / 1.5));
    if (Math.cos(this.b) > 0) this.b = 0;
    this.e = 0;
    const [x, y, z] = this.pos;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      this.x = x + Math.sin(this.a) * len * u + Math.cos(this.a) * (o.shift || 0) * u;
      this.y = y + Math.cos(this.a) * len * u - Math.sin(this.a) * (o.shift || 0) * u;
      this.z = z + dz * u;
      this.s = seg.s0 + len * u;
      this.add(seg, lerp(seg.w0, seg.w1, u) / 2);
    }
    this.w = seg.w1;
    seg.i1 = this.P.length - 1;
    seg.s1 = this.s;
    this.segs.push(seg);
    return this;
  }
  /** A round platform, `r` from the middle to the edge. */
  disc(r, o = {}) {
    this.gap(r * 2, 0, { ...o, kind: 'disc', r, surf: o.surf || 'normal' });
    const seg = this.segs.at(-1);
    for (let i = seg.i0; i <= seg.i1; i++) {
      const p = this.P[i], d = p.s - seg.s0 - r;
      p.hw = Math.max(0.6, Math.sqrt(Math.max(0, r * r - d * d)));
    }
    seg.c = this.at(seg.s0 + r);
    return this;
  }
  /** The sample just before s. */
  index(s) {
    const P = this.P;
    let a = 0, b = P.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (P[m].s <= s) a = m; else b = m; }
    return a;
  }
  /** Where the road is at s (and x to the side, h above it), with its directions. */
  at(s, x = 0, h = 0) {
    const P = this.P, i = this.index(s), p = P[i], q = P[Math.min(i + 1, P.length - 1)], L = q.s - p.s, u = L > 1e-6 ? clamp((s - p.s) / L, -20, 20) : 0, v = clamp(u, 0, 1);
    const o = { s, seg: q.seg === p.seg ? p.seg : v > 0.5 ? q.seg : p.seg, hw: lerp(p.hw, q.hw, v) };
    for (const k of ['tx', 'ty', 'tz', 'nx', 'ny', 'nz']) o[k] = lerp(p[k], q[k], v);
    let m = Math.hypot(o.tx, o.ty, o.tz);
    o.tx /= m; o.ty /= m; o.tz /= m;
    const d = o.nx * o.tx + o.ny * o.ty + o.nz * o.tz;
    o.nx -= d * o.tx; o.ny -= d * o.ty; o.nz -= d * o.tz;
    m = Math.hypot(o.nx, o.ny, o.nz);
    o.nx /= m; o.ny /= m; o.nz /= m;
    o.rx = o.ty * o.nz - o.tz * o.ny; o.ry = o.tz * o.nx - o.tx * o.nz; o.rz = o.tx * o.ny - o.ty * o.nx;
    // past either end it carries on straight
    const out = u - v;
    o.x = lerp(p.x, q.x, v) + o.tx * out * L + o.rx * x + o.nx * h;
    o.y = lerp(p.y, q.y, v) + o.ty * out * L + o.ry * x + o.ny * h;
    o.z = lerp(p.z, q.z, v) + o.tz * out * L + o.rz * x + o.nz * h;
    return o;
  }
}

/* ---------- the shape of the road from the front ---------- */
export const THICK = 0.55, RAIL_H = 0.62, RAIL_W = 0.3;
const arc = (r, a, b, n, cy) => Array.from({ length: n + 1 }, (_, i) => { const p = lerp(a, b, i / n); return [Math.sin(p) * r, cy - Math.cos(p) * r]; });
export const PIPE_R = 2.6;
/**
 * The outline, as strips of [x, h] points going clockwise, so (-dh, dx) points out of the solid. Each edge of a strip
 * says what it is ('top', 'side', 'under', 'rail', 'railtop'), for its colour.
 */
export function outline(seg, hw) {
  const out = [], add = (pts, what) => out.push({ pts, what: Array.isArray(what) ? what : pts.slice(1).map(() => what) });
  if (seg.kind === 'pipe') {
    const r = seg.r || PIPE_R, m = (seg.open || 82) * DEG, inside = arc(r, -m, m, 12, r), outer = arc(r + 0.28, m, -m, 12, r);
    add([...inside, ...outer, inside[0]], [...inside.slice(1).map(() => 'top'), 'railtop', ...outer.slice(1).map(() => 'side'), 'railtop']);
    return out;
  }
  if (seg.kind === 'wire') {
    for (const x of [-WIRE_X, WIRE_X]) add(Array.from({ length: 9 }, (_, i) => { const p = -Math.PI / 2 + (i / 8) * Math.PI * 2; return [x + Math.sin(p) * WIRE_R, -WIRE_R + Math.cos(p) * WIRE_R]; }), 'rail');
    return out;
  }
  add([[-hw, 0], [hw, 0], [hw, -THICK], [-hw, -THICK], [-hw, 0]], ['top', 'side', 'under', 'side']);
  const c = 0.09, w = RAIL_W, H = seg.railH || RAIL_H;
  if (seg.rail.includes('r')) add([[hw - w, 0], [hw - w, H - c], [hw - w + c, H], [hw - c, H], [hw, H - c], [hw, 0]], ['rail', 'rail', 'railtop', 'rail', 'rail']);
  if (seg.rail.includes('l')) add([[-hw, 0], [-hw, H - c], [-hw + c, H], [-hw + w - c, H], [-hw + w, H - c], [-hw + w, 0]], ['rail', 'rail', 'railtop', 'rail', 'rail']);
  return out;
}
export const WIRE_X = 0.36, WIRE_R = 0.13;

/* ---------- what the ball can touch ---------- */
const CELL = 2.5;
const cellKey = (i, j, k) => (i + 2048) + (j + 2048) * 4096 + (k + 512) * 16777216;
/** Triangles and round bars that never move, sorted into boxes of space so only the near ones are looked at. */
export class Solid {
  constructor() { this.data = []; this.kind = []; this.seg = []; this.grid = new Map(); }
  tri(a, b, c, seg) { this.data.push(...a, ...b, ...c, 0); this.kind.push(0); this.seg.push(seg); }
  quad(a, b, c, d, seg) { this.tri(a, b, c, seg); this.tri(a, c, d, seg); }
  bar(a, b, r, seg) { this.data.push(...a, ...b, 0, 0, 0, r); this.kind.push(1); this.seg.push(seg); }
  close() {
    const D = (this.data = Float64Array.from(this.data));
    this.kind = Uint8Array.from(this.kind);
    this.stamp = new Int32Array(this.kind.length);
    this.mark = 0;
    for (let i = 0; i < this.kind.length; i++) {
      const o = i * 10, n = this.kind[i] ? 2 : 3, r = D[o + 9], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], D[o + j * 3 + k] - r); hi[k] = Math.max(hi[k], D[o + j * 3 + k] + r); }
      for (let x = Math.floor(lo[0] / CELL); x <= Math.floor(hi[0] / CELL); x++) for (let y = Math.floor(lo[1] / CELL); y <= Math.floor(hi[1] / CELL); y++) for (let z = Math.floor(lo[2] / CELL); z <= Math.floor(hi[2] / CELL); z++) {
        const key = cellKey(x, y, z), c = this.grid.get(key);
        if (c) c.push(i); else this.grid.set(key, [i]);
      }
    }
    return this;
  }
  /** Fills `out` with everything within `r` of a point; returns how many. */
  near(x, y, z, r, out) {
    const m = ++this.mark, S = this.stamp;
    let n = 0;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) for (let k = Math.floor((z - r) / CELL); k <= Math.floor((z + r) / CELL); k++) {
      const c = this.grid.get(cellKey(i, j, k));
      if (c) for (const q of c) if (S[q] !== m) { S[q] = m; out[n++] = q; }
    }
    return n;
  }
}
/** The nearest point of thing `i` to (x, y, z), put in o.x o.y o.z; returns how far away its surface is. */
export function nearest(S, i, x, y, z, o) {
  const D = S.data, k = i * 10, ax = D[k], ay = D[k + 1], az = D[k + 2], bx = D[k + 3], by = D[k + 4], bz = D[k + 5];
  const abx = bx - ax, aby = by - ay, abz = bz - az, apx = x - ax, apy = y - ay, apz = z - az;
  if (S.kind[i]) {
    const u = clamp((apx * abx + apy * aby + apz * abz) / (abx * abx + aby * aby + abz * abz), 0, 1);
    o.x = ax + abx * u; o.y = ay + aby * u; o.z = az + abz * u;
    return Math.hypot(x - o.x, y - o.y, z - o.z) - D[k + 9];
  }
  const cx = D[k + 6], cy = D[k + 7], cz = D[k + 8], acx = cx - ax, acy = cy - ay, acz = cz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let px, py, pz;
  if (d1 <= 0 && d2 <= 0) { px = ax; py = ay; pz = az; }
  else {
    const bpx = x - bx, bpy = y - by, bpz = z - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { px = bx; py = by; pz = bz; }
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); px = ax + abx * v; py = ay + aby * v; pz = az + abz * v; }
      else {
        const cpx = x - cx, cpy = y - cy, cpz = z - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { px = cx; py = cy; pz = cz; }
        else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); px = ax + acx * w; py = ay + acy * w; pz = az + acz * w; }
          else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); px = bx + (cx - bx) * w; py = by + (cy - by) * w; pz = bz + (cz - bz) * w; }
            else { const q = 1 / (va + vb + vc), v = vb * q, w = vc * q; px = ax + abx * v + acx * w; py = ay + aby * v + acy * w; pz = az + abz * v + acz * w; }
          }
        }
      }
    }
  }
  o.x = px; o.y = py; o.z = pz;
  return Math.hypot(x - px, y - py, z - pz);
}

/** Lays the road's surfaces into `solid` (what the ball touches) and `paint` (what is drawn), if given. */
export function sweep(road, solid, paint) {
  const at = (p, x, h) => [p.x + p.rx * x + p.nx * h, p.y + p.ry * x + p.ny * h, p.z + p.rz * x + p.nz * h];
  road.segs.forEach((seg, si) => {
    if (seg.kind === 'gap' || seg.kind === 'air') return;
    if (seg.kind === 'disc') return disc(seg, solid, paint);
    if (seg.kind === 'tube') return paint?.tube(road, seg);
    const same = (o) => o && o.kind === seg.kind && o.kind !== 'gap' && o.rail === seg.rail;
    const prev = road.segs[si - 1], next = road.segs[si + 1], capA = !(same(prev) && Math.abs(prev.w1 - seg.w0) < 0.01), capB = !(same(next) && Math.abs(next.w0 - seg.w1) < 0.01);
    for (let i = seg.i0; i < seg.i1; i++) {
      const p = road.P[i], q = road.P[i + 1], A = outline(seg, p.hw), B = outline(seg, q.hw);
      A.forEach((strip, k) => {
        const a = strip.pts, b = B[k].pts;
        for (let j = 0; j + 1 < a.length; j++) {
          const v = [at(p, ...a[j]), at(p, ...a[j + 1]), at(q, ...b[j + 1]), at(q, ...b[j])];
          if (seg.kind !== 'wire' && strip.what[j] !== 'under') solid?.quad(...v, seg);
          paint?.quad(v, p, q, a, b, j, strip.what[j], seg);
        }
      });
      if (seg.kind === 'wire') for (const x of [-WIRE_X, WIRE_X]) solid?.bar(at(p, x, -WIRE_R), at(q, x, -WIRE_R), WIRE_R, seg);
    }
    for (const [on, i, dir] of [[capA, seg.i0, -1], [capB, seg.i1, 1]]) {
      if (!on || seg.kind === 'wire') continue;
      const p = road.P[i];
      for (const strip of outline(seg, p.hw)) {
        const v = strip.pts.map((q) => at(p, ...q)), mid = Math.floor(v.length / 2), pipe = seg.kind === 'pipe';
        for (let j = 1; j + 1 < v.length; j++) {
          // a pipe's end is a ring: join the inside to the outside
          const t = pipe ? (j < mid ? [v[j - 1], v[j], v[v.length - 2 - j]] : [v[j], v[j + 1] || v[0], v[v.length - 2 - j]]) : [v[0], v[j], v[j + 1]];
          if (t.some((c) => !c)) continue;
          solid?.tri(...t, seg);
          paint?.cap(t, p, dir, seg);
        }
      }
    }
  });
}
function disc(seg, solid, paint) {
  const c = seg.c, n = 40, at = (a, r, h) => [c.x + (c.rx * Math.sin(a) + c.tx * Math.cos(a)) * r + c.nx * h, c.y + (c.ry * Math.sin(a) + c.ty * Math.cos(a)) * r + c.ny * h, c.z + (c.rz * Math.sin(a) + c.tz * Math.cos(a)) * r + c.nz * h];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    solid?.tri(at(0, 0, 0), at(a, seg.r, 0), at(b, seg.r, 0), seg);
    solid?.quad(at(a, seg.r, 0), at(a, seg.r, -THICK), at(b, seg.r, -THICK), at(b, seg.r, 0), seg);
  }
  paint?.disc(seg);
}
