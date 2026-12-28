/*
 * rescue3-land.js — the country round the roads of Rescue Team: ground with hills, a river under every bridge, cliffs
 * where a lift goes up, and trees, houses and animals standing on it. (Roll Along's roads hang in the air instead.)
 *
 *   scene(track, r, Big) → { land, wet, things }   called by roll3-draw.js when a level is loaded: two meshes (the ground
 *                                                  and the water) and the scenery [[s, pose, part, size], ...]
 *   track.ground.at(x, y)                          how high the ground is there; .edge(x, y): how far from the roads
 *
 * A place (rescue3-places.js) says in `land` what the ground is like: { top, top2, rock, sand (colours), kind (0 grass,
 * 1 sand, 2 snow, 3 the moon), hills (how high), deep (how far the water is below the road), water, wet (0 water, 1 lava,
 * 2 goo), sea (how high the sea is: then the roads stand on posts in it) }
 */
import { MAT } from './roll3-things.js';
import { SCENERY } from './roll3-props.js';
import { MORE } from './rescue3-scenery.js';
import { clamp, lerp, smooth, frame } from './roll3-road.js';

const CELL = 1.6, ROUND = 20, GROW = 1.42, DROP = 0.3, SOFT = 9, FAR = 12, RIVER = 58;
const hash = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 17.3) * 43758.5453; return n - Math.floor(n); };
/** Smooth hills, 0 to 1. */
const noise = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, k), hash(i + 1, j, k), a), lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

export class Ground {
  constructor(track) {
    const L = (this.L = track.theme.land), S = [], seed = (this.seed = (track.def.seed || 7) % 997), sea = L.sea ?? null, main = track.main;
    this.track = track;
    this.rivers = []; this.ponds = []; this.rooms = [];
    const put = (f, hw, s) => { const m = Math.hypot(f.tx, f.ty) || 1; S.push({ x: f.x, y: f.y, z: f.z, hw, tx: f.tx / m, ty: f.ty / m, s }); };
    for (const road of track.roads) {
      const s0 = road.n ? track.sides?.[road.n] ?? this.nearest(main, road.P[0]) : 0, up = road.n && road.P[0].z > this.zAt(main, road.P[0]) + 1.2;
      road.segs.forEach((seg, i) => {
        const p = road.P[seg.i0], q = road.P[seg.i1], low = Math.min(p.z, q.z);
        if (seg.kind === 'gap') {
          if (seg.under === 'dry') for (let s = seg.s0; s <= seg.s1; s += 0.6) { const f = road.at(s); put({ ...f, z: low }, 2.5, s0 + s); }
          else if (seg.under === 'pond') { const c = road.segs.slice(i).find((e) => e.kind === 'disc')?.c; if (c) this.ponds.push({ x: c.x, y: c.y, r: road.segs.slice(i).find((e) => e.kind === 'disc').r + seg.len - 0.6, level: sea ?? low - (L.deep || 2) }); }
          else if (sea == null) { const m = Math.hypot(p.tx, p.ty); this.rivers.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, tx: p.tx / m, ty: p.ty / m, rx: p.ty / m, ry: -p.tx / m, half: Math.hypot(q.x - p.x, q.y - p.y) / 2, level: low - (L.deep || 2), k: hash(i, road.n, seed) * 6.28, ends: [RIVER, RIVER] }); }
          return;
        }
        // (behind a lift the cliff stands back a little, so it doesn't poke into the lift)
        const prev = road.segs[i - 1], next = road.segs[i + 1], a = (prev?.under === 'dry' && prev.kind === 'gap' && road.P[prev.i0].z < p.z - 1) || (up && !i) ? 1.9 : 0, b = next?.under === 'dry' && next.kind === 'gap' && road.P[next.i1].z < q.z - 1 ? 1.9 : 0;
        const ashore = sea == null || seg.kind === 'disc' || (road.n && !road.segs.some((e) => e.under === 'pond')) || seg.land || seg.s0 < 6 || seg.s1 > track.finish - 6;
        if (ashore) for (let s = seg.s0 + a + 0.05; s < seg.s1 - b; s += 0.6) { const f = road.at(s); put(f, seg.kind === 'disc' ? f.hw : f.hw + 0.1, s0 + s); }
      });
    }
    for (const t of track.things) for (const [x, y, r] of t.room || []) { const f = t.f; this.rooms.push({ x: f.x + f.rx * x + f.tx * y, y: f.y + f.ry * x + f.ty * y, z: f.z, r }); }
    this.S = S;
    // a net of points: close together near the roads, further and further apart towards the horizon
    const ax = (k) => {
      const all = [...main.P, ...S, ...this.rooms], lo = Math.min(...all.map((p) => p[k])) - ROUND, hi = Math.max(...all.map((p) => p[k])) + ROUND, n = Math.ceil((hi - lo) / CELL), A = Array.from({ length: n + 1 }, (_, i) => lo + i * CELL), a = [], b = [];
      for (let d = CELL * GROW, p = lo, q = A[n]; d < 110; d *= GROW) { a.unshift((p -= d)); b.push((q += d)); }
      return { v: a.concat(A, b), lo, i0: a.length, n };
    };
    const X = (this.X = ax('x')), Y = (this.Y = ax('y')), W = (this.w = X.v.length), H = (this.h = Y.v.length), N = W * H;
    const E = (this.E = new Float32Array(N).fill(99)), Z = (this.Z = new Float32Array(N)), Zr = new Float32Array(N), lv = (this.lv = new Float32Array(N).fill(NaN));
    // 1. how far every point is from the nearest road, and how high that road is
    const splat = (p, reach, far) => {
      const i0 = Math.max(0, Math.floor((p.x - reach - X.lo) / CELL) + X.i0), i1 = Math.min(W - 1, Math.ceil((p.x + reach - X.lo) / CELL) + X.i0), j0 = Math.max(0, Math.floor((p.y - reach - Y.lo) / CELL) + Y.i0), j1 = Math.min(H - 1, Math.ceil((p.y + reach - Y.lo) / CELL) + Y.i0);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const e = far(X.v[i] - p.x, Y.v[j] - p.y), k = j * W + i; if (e < E[k]) { E[k] = e; Zr[k] = p.z; } }
    };
    for (const p of S) splat(p, p.hw + FAR, (dx, dy) => Math.hypot(Math.max(0, Math.abs(dx * p.ty - dy * p.tx) - p.hw), Math.max(0, Math.abs(dx * p.tx + dy * p.ty) - 0.35)));
    for (const p of this.rooms) splat(p, p.r + FAR, (dx, dy) => Math.max(0, Math.hypot(dx, dy) - p.r));
    // 2. the hills further off
    const few = main.P.filter((_, i) => i % 6 === 0).concat(track.roads.slice(1).map((r) => r.P.at(-1)));
    this.few = few;
    const base = (this.base = few.reduce((a, p) => a + p.z, 0) / few.length - 0.6);
    const wild = (x, y, step) => {
      let sw = 0, sz = 0, near = 1e9;
      for (const p of few) { const d = (p.x - x) ** 2 + (p.y - y) ** 2, w = 1 / (d + 30) ** 2; sw += w; sz += w * p.z; if (d < near) near = d; }
      near = Math.sqrt(near) - 3;
      const n = noise(x / 21, y / 21, seed), hill = (n * 1.35 + noise(x / 8.3, y / 8.3, seed + 5) * 0.4 - 0.62) * smooth((near - 4) / 15) * (step > 7 ? 7 / step : 1);
      if (sea != null) return sea - 3 + smooth((noise(x / 15, y / 15, seed) - 0.6) / 0.2) * 4.3 * smooth((near - 8) / 5) * (step > 30 ? 0 : 1);
      return lerp(sz / sw - DROP - 0.2, base, smooth((near - 45) / 50)) + hill * (L.hills ?? 3.2);
    };
    // 3. rivers: a winding bed to both sides of the bridge, as far as the ground is higher than the water
    const line = (q, u) => Math.sin(u * 0.13 + q.k) * 3.4 * smooth((Math.abs(u) - 2) / 13) - 0;
    const seaBed = 1.35, wave0 = (q) => (u) => line(q, u);
    for (const q of this.rivers) for (const [e, sg] of [[0, -1], [1, 1]]) for (let u = 6; u < RIVER; u += 2) { const v = wave0(q)(sg * u), x = q.x + q.rx * sg * u + q.tx * v, y = q.y + q.ry * sg * u + q.ty * v; if (wild(x, y, 1) < q.level + 0.9 || few.some((p) => Math.hypot(p.x - x, p.y - y) < 6 && u > 13)) { q.ends[e] = Math.max(6, u - 2); break; } }
    const bed = (q, x, y) => { // 1 in the river, 0 on its banks
      const dx = x - q.x, dy = y - q.y, u = dx * q.rx + dy * q.ry, v = dx * q.tx + dy * q.ty, end = q.ends[u < 0 ? 0 : 1], a = Math.abs(u);
      if (a > end + 5) return -9;
      const wide = lerp(q.half - 0.1, Math.min(q.half, 4.2) + 0.4 + noise(u / 9, 0, q.k) * 2.4, smooth((a - 3) / 9)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (a - end + 7) / 12)));
      return wide - Math.abs(v - line(q, u));
    };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = X.v[i], y = Y.v[j], step = Math.max((X.v[i + 1] ?? x + 110) - x, (Y.v[j + 1] ?? y + 110) - y), e = E[k];
      let z = wild(x, y, step);
      if (e < SOFT + 2) z = lerp(Zr[k] - DROP, z, smooth((e - 1.5) / SOFT));
      const free = clamp((e - 0.25) / 1.5, 0, 1);
      if (sea != null) lv[k] = sea;
      for (const q of this.rivers) { const d = bed(q, x, y); if (d < -3.4) continue; const w = smooth((d + 0.9) / 2) * free; if (d > -2.6) lv[k] = q.level; if (w > 0) z = Math.min(z, lerp(z, q.level - seaBed, w)); }
      for (const q of this.ponds) { const d = q.r + (noise(x / 4, y / 4, seed) - 0.5) * 1.4 - Math.hypot(x - q.x, y - q.y); if (d < -3.4) continue; const w = smooth((d + 0.9) / 2) * free; if (d > -2.6) lv[k] = q.level; if (w > 0) z = Math.min(z, lerp(z, q.level - seaBed, w)); }
      Z[k] = z;
    }
  }
  nearest(road, p) { let d = 1e9, s = 0; for (const q of road.P) { const e = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (e < d) { d = e; s = q.s; } } return s; }
  zAt(road, p) { return road.at(this.nearest(road, p)).z; }
  cell(x, y) {
    const { X, Y, w, h } = this, f = (A, v, n) => { let i = Math.floor((v - A.lo) / CELL) + A.i0; if (i < A.i0 || i >= A.i0 + A.n) { i = 0; while (i < n - 2 && A.v[i + 1] <= v) i++; } return i; };
    const i = clamp(f(X, x, w), 0, w - 2), j = clamp(f(Y, y, h), 0, h - 2);
    return [j * w + i, clamp((x - X.v[i]) / (X.v[i + 1] - X.v[i]), 0, 1), clamp((y - Y.v[j]) / (Y.v[j + 1] - Y.v[j]), 0, 1)];
  }
  mix(A, x, y) { const [k, u, v] = this.cell(x, y), w = this.w; return lerp(lerp(A[k], A[k + 1], u), lerp(A[k + w], A[k + w + 1], u), v); }
  at(x, y) { return this.mix(this.Z, x, y); }
  /** How far from the nearest road (its edge); 99: far. */
  edge(x, y) { return this.mix(this.E, x, y); }
  /** How high the water is there; null: no water. */
  water(x, y) { const [k] = this.cell(x, y), l = this.lv[k]; return Number.isNaN(l) || this.at(x, y) > l - 0.1 ? null : l; }
  /** How steep it is: how much higher or lower it is `r` away. */
  steep(x, y, r = 1.3) { const z = this.at(x, y); return Math.max(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => Math.abs(this.at(x + a, y + b) - z))); }

  /* ---------- the meshes ---------- */
  meshes(Big) {
    const { X, Y, w, h, Z, E, lv, L, seed } = this, land = new Big(), wet = new Big(), top = hex(L.top), top2 = hex(L.top2 || L.top), idx = (land.idx = []), ids = (wet.idx = []);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, x = X.v[i], y = Y.v[j], i0 = Math.max(0, i - 1), i1 = Math.min(w - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(h - 1, j + 1);
      const gx = (Z[j * w + i1] - Z[j * w + i0]) / (X.v[i1] - X.v[i0]), gy = (Z[j1 * w + i] - Z[j0 * w + i]) / (Y.v[j1] - Y.v[j0]), m = Math.hypot(gx, gy, 1), t = smooth(noise(x / 13, y / 13, seed + 9) * 1.6 - 0.3);
      land.v([x, y, Z[k]], [-gx / m, -gy / m, 1 / m], [0, 1, 2].map((q) => lerp(top[q], top2[q], t)), 1, Number.isNaN(lv[k]) ? 9 : Z[k] - lv[k], Math.min(E[k], 9), 22);
    }
    for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i, b = a + 1, c = a + w + 1, d = a + w; if (Math.abs(Z[a] - Z[c]) < Math.abs(Z[b] - Z[d])) idx.push(a, b, c, a, c, d); else idx.push(a, b, d, b, c, d); }
    if (L.water) {
      const c = hex(L.water), at = new Map(), v = (k, l) => { let i = at.get(k); if (i == null) at.set(k, (i = wet.v([X.v[k % w], Y.v[Math.floor(k / w)], l], [0, 0, 1], c, 1, clamp(l - Z[k], -2, 3), 0, 23))); return i; };
      for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) {
        const q = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i], l = Math.max(...q.map((k) => (Number.isNaN(lv[k]) ? -1e3 : lv[k])));
        if (l < -900 || q.some((k) => lv[k] !== l) || Math.min(...q.map((k) => Z[k])) > l + 0.05) continue;
        const [a, b, d, e] = q.map((k) => v(k, l));
        ids.push(a, b, d, a, d, e);
      }
    }
    return { land, wet: wet.n ? wet : null };
  }
}

/* ---------- what stands on it ---------- */
const poseAt = (x, y, z, a) => { const f = frame(a, 0, 0); return [x, y, z, f.rx, f.ry, f.rz, f.tx, f.ty, f.tz, f.nx, f.ny, f.nz]; };
const LITE = { orb: 'blob', rod: 'peg', ball: 'orb', cyl: 'rod', cone: 'spike' };
/** The same, with fewer corners: for what is further off. */
const lite = (q) => (LITE[q.m] && !(q.mat === MAT.swirl) ? { ...q, m: LITE[q.m] } : q);

export function scene(track, r, Big) {
  const T = track.theme, out = [], alive = [], g = T.land ? new Ground(track) : null, main = track.main, pick = (l) => l[Math.floor(r() * l.length)];
  track.ground = g;
  const put = (kind, x, y, z, a, k, s, far) => {
    const parts = (MORE[kind] || SCENERY[kind])(r, T.pal), pose = poseAt(x, y, z, a);
    for (const q of parts) out.push([s, pose, far ? lite(q) : q, k]);
    if (parts.moves) { const f = { x: pose[0], y: pose[1], z: pose[2], rx: pose[3], ry: pose[4], rz: pose[5], tx: pose[6], ty: pose[7], tz: pose[8], nx: pose[9], ny: pose[10], nz: pose[11] }, ph = r() * 9; alive.push({ cx: x, cy: y, cz: z, reach: 4 * k, bodies: parts.moves.map((m) => ({ look: m.look, shapes: [], hide: () => k, pose: (t, run, q) => m.pose(t + ph, q, f, k) })) }); }
  };
  if (g) {
    const few = main.P.filter((_, i) => i % 3 === 0), sOf = (x, y) => { let d = 1e9, s = 0; for (const p of few) { const e = (p.x - x) ** 2 + (p.y - y) ** 2; if (e < d) { d = e; s = p.s; } } return s; };
    const taken = new Map(), key = (x, y) => Math.floor(x / 6) * 9973 + Math.floor(y / 6);
    const clear = (x, y, q) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of taken.get(key(x + i * 6, y + j * 6)) || []) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < (p[2] + q) ** 2) return false; return true; };
    const take = (x, y, q) => { const k = key(x, y); if (taken.has(k)) taken.get(k).push([x, y, q]); else taken.set(k, [[x, y, q]]); };
    for (const p of g.rooms) if (p.r > 2.5) take(p.x, p.y, Math.min(5.9, p.r));
    // the pieces a mission asked for
    for (const p of track.props) { const f = p.road.at(p.s, p.x, 0), z = p.h ? f.z + p.h : p.wet ? g.water(f.x, f.y) ?? g.at(f.x, f.y) : g.at(f.x, f.y); put(p.kind, f.x, f.y, z, Math.atan2(f.tx, f.ty) + ((p.dir || 0) * Math.PI) / 180, p.k || 1, p.s); take(f.x, f.y, 2.5 * (p.k || 1)); }
    /** Tries to stand something at a place: q is how much room it needs, e how far from the road it has to be. */
    const stand = (kind, x, y, k, q, e, a = r() * 6.28) => {
      if (g.edge(x, y) < e || g.water(x, y) != null || !clear(x, y, q) || g.steep(x, y) > 0.75) return false;
      const z = g.at(x, y), l = g.lv[g.cell(x, y)[0]];
      if (!Number.isNaN(l) && z < l + 0.25) return false;
      take(x, y, q);
      put(kind, x, y, z - 0.06, a, k, sOf(x, y), g.edge(x, y) > 11);
      return true;
    };
    const along = (step, lo, hi, fn) => { for (const road of track.roads) for (let s = step * r(); s < road.s; s += step * (0.6 + r() * 0.8)) for (const sd of [-1, 1]) { const f = road.at(s), e = lerp(lo, hi, r()), a = Math.atan2(f.rx * sd, f.ry * sd); fn(f.x + f.rx * sd * (f.hw + e), f.y + f.ry * sd * (f.hw + e), a, f); } };
    // houses in a row along the street, looking at it
    if (T.row) for (const road of [main]) for (const sd of [-1, 1]) for (let s = 3 + r() * 3; s < road.s - 14; s += 5.5 + r() * 3) { const f = road.at(s), d = f.hw + 5.4 + r() * 1.6; stand(pick(T.row), f.x + f.rx * sd * d, f.y + f.ry * sd * d, 1.15 + r() * 0.2, 2.6, 3.4, Math.atan2(f.rx * sd, f.ry * sd)); }
    if (T.kerb) along(7.5, 0.95, 1.2, (x, y, a) => stand(pick(T.kerb), x, y, 1, 0.8, 0.7, a));
    if (T.near) along(T.nearStep || 2.6, 1.1, 3.6, (x, y) => stand(pick(T.near), x, y, 0.55 + r() * 0.35, 0.55, 0.95));
    if (T.mid) along(T.midStep || 3.4, 4, 13, (x, y, a) => stand(pick(T.mid), x, y, 0.95 + r() * 0.55, 1.5, 3.1, a + (r() - 0.5) * 1.4));
    // further off, thinner and bigger
    const X = g.X, Y = g.Y, area = X.n * Y.n * CELL * CELL;
    if (T.big) for (let i = 0; i < area / (T.bigEach || 95); i++) { const x = X.lo + r() * X.n * CELL, y = Y.lo + r() * Y.n * CELL, k = 1.25 + r() * 0.8; stand(pick(T.big), x, y, k, 2.2 * k, 8.5, sOf(x, y) && r() * 6.28); }
    // on the water
    if (T.wetThings) for (let i = 0, n = 0; i < 900 && n < (T.wetMany || 26); i++) {
      const q = !g.rivers.length || r() < 0.2 ? null : pick(g.rivers), u = (r() - 0.5) * 60, x = q ? q.x + q.rx * u + (r() - 0.5) * 9 : X.lo + r() * X.n * CELL, y = q ? q.y + q.ry * u + (r() - 0.5) * 9 : Y.lo + r() * Y.n * CELL, l = g.water(x, y);
      if (l == null || l - g.at(x, y) < 0.8 || g.edge(x, y) < 5.5 || few.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 75) || !clear(x, y, 2)) continue;
      take(x, y, 2); n++;
      put(pick(T.wetThings), x, y, l, r() * 6.28, 0.9 + r() * 0.4, sOf(x, y));
    }
    if (T.shore) for (const road of track.roads) for (let s = 1; s < road.s; s += 2.2) for (const sd of [-1, 1]) { const f = road.at(s), e = f.hw + 1 + r() * 7, x = f.x + f.rx * sd * e, y = f.y + f.ry * sd * e, l = g.lv[g.cell(x, y)[0]], z = g.at(x, y); if (!Number.isNaN(l) && z > l - 0.45 && z < l + 0.3 && g.edge(x, y) > 0.8 && clear(x, y, 0.7)) { take(x, y, 0.7); put(pick(T.shore), x, y, Math.max(z, l - 0.3), r() * 6.28, 0.7 + r() * 0.4, sOf(x, y)); } }
    // roads over the sea stand on posts
    if (T.land.sea != null) for (const road of track.roads) for (const seg of road.segs) if (seg.kind !== 'gap' && seg.kind !== 'disc') for (let s = seg.s0 + 0.5; s < seg.s1; s += 3.6) { const f = road.at(s), pose = poseAt(f.x, f.y, f.z, Math.atan2(f.tx, f.ty)), l = f.z - T.land.sea; if (g.at(f.x, f.y) > T.land.sea) continue; for (const x of [-1, 1]) { out.push([sOf(f.x, f.y), pose, { m: 'rod', p: [x * (f.hw - 0.3), 0, -l / 2 - 1], s: [0.2, 0.2, l / 2 + 0.7], c: T.pal.post, mat: MAT.wood }, 1]); out.push([sOf(f.x, f.y), pose, { m: 'rod', p: [x * (f.hw - 0.3), 0, -l + 0.03], s: [0.34, 0.34, 0.05], c: '#ffffff', mat: MAT.flat }, 1]); } }
  }
  // in the air: birds, balloons, planets
  if (T.sky3) for (let s = 6; s < track.length + 10; s += (T.skyStep || 15) * (0.6 + r() * 0.8)) { const f = main.at(clamp(s, 0, track.length)), sd = r() < 0.5 ? -1 : 1, d = f.hw + 7 + r() * 16, a = Math.atan2(f.tx, f.ty); put(pick(T.sky3), f.x + f.rx * sd * d, f.y + f.ry * sd * d, f.z + 4.5 + r() * 7, a + (r() - 0.5) * 2, 0.9 + r() * 0.7, s, true); }
  if (T.float) for (let s = -10; s < track.length + 25; s += 4 + r() * 5) for (const sd of [-1, 1]) { // nothing below: everything floats
    const f = main.at(clamp(s, 0, track.length)), over = s - clamp(s, 0, track.length), kind = pick(T.float), k = kind === 'planet' || kind === 'moonlet' ? 1.4 + r() * 3.5 : 0.8 + r(), d = f.hw + 5 + k * 1.8 + r() * 22, x = f.x + f.rx * sd * d + f.tx * over, y = f.y + f.ry * sd * d + f.ty * over, z = f.z - 9 + r() * 15;
    if (track.roads.every((q) => q.P.every((p) => Math.hypot(p.x - x, p.y - y) > p.hw + k * 1.8 + 3.5 || Math.abs(p.z - z) > 14))) put(kind, x, y, z, r() * 6.28, k, clamp(s, 0, track.length), d > 14);
  }
  const m = g ? g.meshes(Big) : { land: null, wet: null };
  // mountains all round, far away
  if (T.back && m.land) {
    const P = main.P, cx = (Math.min(...P.map((p) => p.x)) + Math.max(...P.map((p) => p.x))) / 2, cy = (Math.min(...P.map((p) => p.y)) + Math.max(...P.map((p) => p.y))) / 2, R0 = Math.max(...P.map((p) => Math.hypot(p.x - cx, p.y - cy))), n = T.backMany || 15;
    for (let i = 0; i < n; i++) { const a = ((i + r() * 0.6) / n) * 6.28, d = R0 + 58 + r() * 30, k = (T.backBig || 17) * (0.75 + r() * 0.8), x = cx + Math.sin(a) * d, y = cy + Math.cos(a) * d; for (const q of (MORE[pick(T.back)] || SCENERY.tree)(r, T.pal)) m.land.part(m.land.idx, poseAt(x, y, g.at(x, y) - 1, r() * 6.28), lite(q), k); }
  }
  track.all = track.things.concat(alive);
  return { land: m.land, wet: m.wet, things: out };
}
