/*
 * roll3-sim.js — the rules of the 3D worlds in Roll Along: a real ball on real roads (roll3-road.js), with obstacles
 * that swing, spin, stomp and tip (roll3-things.js). No drawing here, so the tests and the robot player use it too.
 *
 *   const run = newRun(track)              track: from buildLevel() in roll3-levels.js
 *   step(run, right, forward, dt, ev)      steer from -1 to 1, in the directions of the road; ev(name, data) hears
 *                                          about coins, checkpoints, bumps, falls and so on
 *   shove(run, right, forward)             a swipe: adds this much speed
 *   cloneRun(run)                          a copy to try things out on (the robot looks ahead this way)
 *
 * run.help: the helper is on (never rolls off, gaps have a rainbow bridge). run.free: nobody is pushing but keep
 * rolling (swiping). run.brake: slow right down.
 */
import { R, clamp, lerp, smooth, nearest } from './roll3-road.js';

export const STEP = 1 / 120; // the rules always move in steps this long, so every iPad plays the same
export const G = 18;
const ACC = 17, AIR = 6, MAX = 9, FAST = 16;
export const SURF = {
  normal: { acc: 1, roll: 0.35, coast: 1.1, grip: 2.6, max: 1 },
  ice: { acc: 0.5, roll: 0.06, coast: 0.12, grip: 0.45, max: 1.25 },
  sticky: { acc: 0.7, roll: 2.6, coast: 5, grip: 5, max: 0.45 },
  belt: { acc: 1, roll: 0.5, coast: 1.6, grip: 3, max: 1 },
  boost: { acc: 1.2, roll: 0.2, coast: 0.3, grip: 2, max: 1.7 },
  magnet: { acc: 1.1, roll: 0.35, coast: 1, grip: 3.5, max: 1.15 },
  bounce: { acc: 1, roll: 0.35, coast: 1, grip: 2, max: 1 },
  mover: { acc: 1, roll: 0.6, coast: 3.5, grip: 3, max: 1 }, // things you ride on
};

export function newRun(track) {
  const run = {
    track, clock: 0, time: 0, started: false, state: 'play', checkAt: 0, falls: 0, help: false, free: false, brake: false,
    coins: new Uint8Array(track.coins.length), nCoins: 0, gems: track.gems.map(() => false), D: new Float64Array(track.slots), smashed: 0,
    road: 0, i: 0, s: 0, x: 0, h: 0, seg: null, near: [], nearT: 0, wait: 0, lost: 0, mode: 'roll', ride: null, on: null, crossed: 0,
    dir: [0, 1, 0], up: [0, 0, 1], paint: 0, pace: 1, // (paint: see roll3-tricks.js; pace: how fast it may roll, for the balls to race)
    zoom: 0, // until when a boost carries it along
    redo: null, // a gate brings it back to here on the main road, for the right paint
    gs: 0, gx: 0, gh: 0, gv: 0, gvx: 0, gvh: 0, // flying: how far along, to the side, up, and how fast
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: false, air: 0, nx: 0, ny: 0, nz: 1, sx: 0, sy: 0, sz: 0, surf: SURF.normal, wx: 0, wy: 0, wz: 0, squash: 0 },
  };
  place(run, track.checks[0]);
  return run;
}
export function cloneRun(r) {
  return { ...r, coins: r.coins.slice(), gems: [...r.gems], D: r.D.slice(), dir: [...r.dir], up: [...r.up], ball: { ...r.ball } };
}
/** Puts the ball at a checkpoint. */
function place(run, c) {
  const b = run.ball, road = run.track.roads[0], f = road.at(c.s, 0, R + 0.9);
  Object.assign(b, { x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, on: false, air: 0, wx: 0, wy: 0, wz: 0, sx: 0, sy: 0, sz: 0, nx: f.nx, ny: f.ny, nz: f.nz });
  run.road = 0;
  run.i = road.index(c.s);
  run.dir = [f.tx, f.ty, f.tz];
  run.up = [f.nx, f.ny, f.nz];
  run.nearT = 0;
  run.lost = 0;
  run.on = null;
  run.mode = 'roll';
  run.ride = null;
  locate(run);
}

/* ---------- where the ball is on the road ---------- */
const L = { tx: 0, ty: 1, tz: 0, nx: 0, ny: 0, nz: 1, rx: 1, ry: 0, rz: 0, hw: 3 }; // the road's directions where the ball is
const far2 = (p, b) => (p.x - b.x) ** 2 + (p.y - b.y) ** 2 + (p.z - b.z) ** 2;
/** The nearest sample. back: also over the place where two stretches meet (there are two samples there), for roads you roll back along. */
function walk(P, i, b, back) {
  let d = far2(P[i], b), e;
  for (;;) {
    if (i + 1 < P.length && (e = far2(P[i + 1], b)) <= d) { i++; d = e; } else if (i > 0 && (e = far2(P[i - 1], b)) < d) { i--; d = e; } else if (back && i > 1 && P[i - 1].s === P[i].s && (e = far2(P[i - 2], b)) < d) { i -= 2; d = e; } else return i;
  }
}
export function locate(run) {
  const b = run.ball, roads = run.track.roads;
  let P = roads[run.road].P, i = walk(P, run.i, b, run.track.team);
  const off = (p) => { const dx = b.x - p.x, dy = b.y - p.y, dz = b.z - p.z; return [dx * p.rx + dy * p.ry + dz * p.rz, dx * p.nx + dy * p.ny + dz * p.nz]; };
  if (roads.length > 1 && run.nearT <= 1) { // has it rolled onto another road?
    const [x, h] = off(P[i]);
    // (off the side of this one, or at the end of a side road, where it comes back to the main road)
    if (Math.abs(x) > P[i].hw - 0.2 || Math.abs(h) > 1.6 || P[i].seg.kind === 'gap' || (run.road && (P[i].s > roads[run.road].s - 3 || (run.track.team && i === 0)))) {
      for (let r = 0; r < roads.length; r++) {
        if (r === run.road) continue;
        const Q = roads[r].P;
        let j = 0, d = 1e9;
        for (let k = 0; k < Q.length; k += 3) { const e = far2(Q[k], b); if (e < d) { d = e; j = k; } }
        j = walk(Q, j, b, run.track.team);
        const q = Q[j], [x2, h2] = off(q);
        const on = (b.x - q.x) * q.tx + (b.y - q.y) * q.ty + (b.z - q.z) * q.tz, team = run.track.team; // (Rescue Team: only once it is really on the other one)
        if (q.seg.kind !== 'gap' && Math.abs(x2) < q.hw + (team ? -0.1 : 0.3) && h2 > -0.6 && h2 < 1.6 && Math.abs(on) < 1.4 && !(team && r && !j && on < 0.1)) { run.road = r; P = Q; i = j; break; }
      }
    }
  }
  run.i = i;
  const p = P[i], du = (b.x - p.x) * p.tx + (b.y - p.y) * p.ty + (b.z - p.z) * p.tz, q = P[clamp(i + (du > 0 ? 1 : -1), 0, P.length - 1)], gap = Math.abs(q.s - p.s), w = gap > 0.01 ? clamp(Math.abs(du) / gap, 0, 1) : 0;
  for (const k of LK) L[k] = lerp(p[k], q[k], w);
  const X = lerp(p.x, q.x, w), Y = lerp(p.y, q.y, w), Z = lerp(p.z, q.z, w), dx = b.x - X, dy = b.y - Y, dz = b.z - Z;
  run.s = lerp(p.s, q.s, w);
  run.x = dx * L.rx + dy * L.ry + dz * L.rz;
  run.h = dx * L.nx + dy * L.ny + dz * L.nz;
  run.seg = p.seg;
  run.hw = L.hw;
  return L;
}
const LK = ['tx', 'ty', 'tz', 'nx', 'ny', 'nz', 'rx', 'ry', 'rz', 'hw'];

/* ---------- shapes that move ---------- */
const N = { d: 0, x: 0, y: 0, z: 0 };
/** How far a point is from a shape (in the shape's own directions), and which way is out. */
export function outside(sh, x, y, z) {
  x -= sh.x || 0; y -= sh.y || 0; z -= sh.z || 0;
  if (sh.k === 'ball') { const d = Math.hypot(x, y, z) || 1e-6; N.d = d - sh.r; N.x = x / d; N.y = y / d; N.z = z / d; return N; }
  if (sh.k === 'box') {
    const qx = Math.abs(x) - sh.hx, qy = Math.abs(y) - sh.hy, qz = Math.abs(z) - sh.hz;
    if (qx <= 0 && qy <= 0 && qz <= 0) {
      const m = Math.max(qx, qy, qz);
      N.d = m;
      N.x = m === qx ? Math.sign(x) || 1 : 0; N.y = m === qy && m !== qx ? Math.sign(y) || 1 : 0; N.z = m === qz && m !== qx && m !== qy ? Math.sign(z) || 1 : 0;
      return N;
    }
    const ax = Math.max(qx, 0) * (Math.sign(x) || 1), ay = Math.max(qy, 0) * (Math.sign(y) || 1), az = Math.max(qz, 0) * (Math.sign(z) || 1), d = Math.hypot(ax, ay, az);
    N.d = d; N.x = ax / d; N.y = ay / d; N.z = az / d;
    return N;
  }
  // the rest are round about an axis: a along it, (u, v) across
  const A = sh.axis ?? 2, a = A === 0 ? x : A === 1 ? y : z, u = A === 0 ? y : x, v = A === 2 ? y : z, r = Math.hypot(u, v) || 1e-6;
  let na, nr;
  if (sh.k === 'cap') { const da = a - clamp(a, -sh.l, sh.l), d = Math.hypot(da, r); N.d = d - sh.r; na = da / d; nr = r / d; }
  else if (sh.k === 'ring') { const dr = r - sh.r, d = Math.hypot(dr, a) || 1e-6; N.d = d - sh.t; na = a / d; nr = dr / d; }
  else { // cyl
    const qr = r - sh.r, qa = Math.abs(a) - sh.l, sg = Math.sign(a) || 1;
    if (qr <= 0 && qa <= 0) { if (qr > qa) { N.d = qr; na = 0; nr = 1; } else { N.d = qa; na = sg; nr = 0; } }
    else { const cr = Math.max(qr, 0), ca = Math.max(qa, 0), d = Math.hypot(cr, ca); N.d = d; nr = cr / d; na = (ca / d) * sg; }
  }
  const nu = (u / r) * nr, nv = (v / r) * nr;
  if (A === 0) { N.x = na; N.y = nu; N.z = nv; } else if (A === 1) { N.x = nu; N.y = na; N.z = nv; } else { N.x = nu; N.y = nv; N.z = na; }
  return N;
}

/* ---------- touching things ---------- */
const found = new Int32Array(4096), cp = { x: 0, y: 0, z: 0 };
const poseA = new Float64Array(12), poseB = new Float64Array(12);
const C = { depth: 0, nx: 0, ny: 0, nz: 1, sx: 0, sy: 0, sz: 0, seg: null, body: null, thing: null, shape: null, part: 0 };
/** The deepest thing the ball is pressed into right now, in C. */
function deepest(run, solidN, solid, skip) {
  const b = run.ball;
  C.depth = 0.0002;
  C.seg = C.body = C.thing = null;
  let hit = false;
  for (let k = 0; k < solidN; k++) {
    const i = found[k], d = nearest(solid, i, b.x, b.y, b.z, cp), depth = R - d;
    if (depth > C.depth) {
      const m = d > 1e-5 ? 1 / (solid.kind[i] ? d + solid.data[i * 10 + 9] : d) : 0;
      C.depth = depth;
      if (m) { C.nx = (b.x - cp.x) * m; C.ny = (b.y - cp.y) * m; C.nz = (b.z - cp.z) * m; } else { C.nx = 0; C.ny = 0; C.nz = 1; }
      C.sx = C.sy = C.sz = 0;
      C.seg = solid.seg[i];
      hit = true;
    }
  }
  for (const th of run.near) {
    if (!th.bodies || th === skip) continue;
    for (const body of th.bodies) {
      if (body.off?.(run)) continue;
      body.pose(run.clock, run, poseA);
      const dx = b.x - poseA[0], dy = b.y - poseA[1], dz = b.z - poseA[2];
      if (dx * dx + dy * dy + dz * dz > body.reach2) continue;
      const lx = dx * poseA[3] + dy * poseA[4] + dz * poseA[5], ly = dx * poseA[6] + dy * poseA[7] + dz * poseA[8], lz = dx * poseA[9] + dy * poseA[10] + dz * poseA[11];
      for (const sh of body.shapes) {
        if (sh.slot != null && run.D[sh.slot] && run.clock >= run.D[sh.slot]) continue; // smashed
        outside(sh, lx, ly, lz);
        const depth = R - N.d;
        if (depth <= C.depth) continue;
        C.depth = depth;
        C.nx = poseA[3] * N.x + poseA[6] * N.y + poseA[9] * N.z;
        C.ny = poseA[4] * N.x + poseA[7] * N.y + poseA[10] * N.z;
        C.nz = poseA[5] * N.x + poseA[8] * N.y + poseA[11] * N.z;
        C.seg = null; C.body = body; C.thing = th; C.shape = sh;
        const px = lx - N.x * N.d, py = ly - N.y * N.d, pz = lz - N.z * N.d;
        C.px = px; C.py = py; C.pz = pz;
        hit = true;
      }
    }
  }
  if (hit && C.body) {
    // how fast the place it touches is moving: where that place is now, and where it was a moment ago
    const w = C.body, { px, py, pz } = C;
    if (w.still) C.sx = C.sy = C.sz = 0;
    else {
      w.pose(run.clock, run, poseA);
      w.pose(run.clock - STEP, run, poseB, true);
      for (const [q, k] of [['sx', 0], ['sy', 1], ['sz', 2]]) C[q] = (poseA[k] - poseB[k] + (poseA[3 + k] - poseB[3 + k]) * px + (poseA[6 + k] - poseB[6 + k]) * py + (poseA[9 + k] - poseB[9 + k]) * pz) / STEP;
    }
    const v = Math.hypot(C.sx, C.sy, C.sz);
    if (v > 13) { const k = 13 / v; C.sx *= k; C.sy *= k; C.sz *= k; }
    if (w.slide) { const [vx, vy] = w.slide(run); C.sx += poseA[3] * vx + poseA[6] * vy; C.sy += poseA[4] * vx + poseA[7] * vy; C.sz += poseA[5] * vx + poseA[8] * vy; }
  }
  return hit;
}

/** A swipe: more speed that way, and less of what isn't going that way. */
export function shove(run, px, py) {
  const b = run.ball, d = Math.hypot(px, py);
  if (d > 0.01 && run.mode === 'glide') { run.gvx += clamp(px, -2.6, 2.6) * 2.4; run.gvh += clamp(py, -2.6, 2.6) * 1.6; return; }
  if (d < 0.01 || run.mode !== 'roll' || run.wait) return;
  const [r, f] = axes(run), m = Math.min(d, 2.6) * (b.on ? 1 : 0.2), ux = (r[0] * px + f[0] * py) / d, uy = (r[1] * px + f[1] * py) / d, uz = (r[2] * px + f[2] * py) / d;
  const along = b.vx * ux + b.vy * uy + b.vz * uz, side = Math.exp(-m * 0.2), room = clamp((FAST - along) / 5, 0, 1);
  for (const [v, u] of [['vx', ux], ['vy', uy], ['vz', uz]]) b[v] = along * u + (b[v] - along * u) * side + u * m * room;
  run.started = true;
}
/** Which way right and forward are for the ball just now (flat against whatever it is rolling on). */
const rr = [1, 0, 0], ff = [0, 1, 0];
function axes(run) {
  const b = run.ball, n = b.on ? [b.nx, b.ny, b.nz] : run.up, d = run.dir[0] * n[0] + run.dir[1] * n[1] + run.dir[2] * n[2];
  for (let k = 0; k < 3; k++) ff[k] = run.dir[k] - n[k] * d;
  const m = Math.hypot(...ff) || 1;
  for (let k = 0; k < 3; k++) ff[k] /= m;
  rr[0] = ff[1] * n[2] - ff[2] * n[1]; rr[1] = ff[2] * n[0] - ff[0] * n[2]; rr[2] = ff[0] * n[1] - ff[1] * n[0];
  return [rr, ff];
}

const nothing = () => {};
/** One step of STEP seconds. */
export function step(run, ix, iy, ev = nothing) {
  const b = run.ball, track = run.track, dt = STEP;
  run.clock += dt;
  if (run.started && run.state === 'play') run.time += dt;
  if (Math.abs(ix) + Math.abs(iy) > 0.02) run.started = true;
  if (b.squash > 0) b.squash = Math.max(0, b.squash - dt * 3);
  if (run.float) return; // in a bubble (Roll together), until somebody comes
  if (run.wait > 0) { // fell off: back to the last checkpoint in a moment
    run.wait -= dt;
    if (run.wait <= 0) back(run, ev);
    else { b.vz -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
    return;
  }
  if (--run.nearT <= 0) {
    run.nearT = 10;
    run.near = track.things.filter((t) => (t.cx - b.x) ** 2 + (t.cy - b.y) ** 2 + (t.cz - b.z) ** 2 < (t.reach + 2.2) ** 2 || t.always);
  }
  locate(run);
  const seg = run.seg, stuck = seg.surf === 'magnet' && Math.abs(run.x) < run.hw + 0.8 && run.h > -1 && run.h < 3.2;
  const gx = stuck ? -L.nx : 0, gy = stuck ? -L.ny : 0, gz = stuck ? -L.nz : -1, g = G * (stuck ? (seg.roll || seg.loop ? 2.4 : 1) : track.g || 1);
  // which way is up and forward, turning gently so the picture and the steering stay calm
  turnTo(run.up, stuck ? L.nx : 0, stuck ? L.ny : 0, stuck ? L.nz : 1, 1 - Math.exp(-(stuck || run.up[2] < 0.98 ? 9 : 6) * dt));
  // (looks a little way ahead, by as much as the turning takes, so forward is where the road goes)
  const P = track.roads[run.road].P, rate = stuck ? 14 : 5, ahead = run.s + clamp(Math.hypot(b.vx, b.vy, b.vz) / rate, 0, 3);
  let j = run.i;
  while (j + 1 < P.length && P[j].s < ahead) j++;
  if (track.team) { track.team.tick(run, dt, ev); track.team.aim(run, dt); } else turnTo(run.dir, P[j].tx, P[j].ty, P[j].tz, 1 - Math.exp(-rate * dt)); // (team: Rescue Team, rescue3-build.js)
  if (run.mode !== 'roll' && special(run, ev, ix, iy)) return finishStep(run, ev);

  for (const th of run.near) th.step?.(run, dt, ev);
  // loops and corkscrews: whizz through by itself, in the middle (nobody can steer while the world turns over)
  const auto = (seg.loop || seg.roll) && Math.abs(run.x) < run.hw + 0.5 && run.h > -0.5 && run.h < 2.4;
  if (auto) {
    const side = b.vx * L.rx + b.vy * L.ry + b.vz * L.rz, along = b.vx * L.tx + b.vy * L.ty + b.vz * L.tz, a = clamp(-run.x * 9 - side * 5, -30, 30) * dt, f = clamp((seg.fast || 12.5) - along, 0, 1) * 26 * dt;
    b.vx += L.rx * a + L.tx * f; b.vy += L.ry * a + L.ty * f; b.vz += L.rz * a + L.tz * f;
    ix = 0; iy = 0.01;
  }
  // steering
  if (track.team?.guide) [ix, iy] = track.team.guide(run, ix, iy); // (Rescue Team: a push ahead goes where the way goes)
  const S = b.surf, [r, f] = axes(run), push = Math.hypot(ix, iy), top = MAX * S.max * (run.help ? 0.78 : 1) * (run.fast > run.clock ? 1.7 : run.pace);
  let ax = gx * g, ay = gy * g, az = gz * g;
  // off a boost: it keeps its speed by itself up to the end of the ramp, however softly they push (pulling back does
  // brake), and doesn't drift far to the side; in the air after it, it comes back over the middle of the road
  if (run.zoom > run.clock && b.on && !auto) {
    const q = iy > -0.35 ? clamp((run.help ? 10.5 : 15) - b.vx * f[0] - b.vy * f[1] - b.vz * f[2], 0, 1) * 34 * dt : 0, w = clamp((clamp(ix, -0.6, 0.6) * 4 - run.x * 1.2 - b.vx * L.rx - b.vy * L.ry - b.vz * L.rz) * 9, -45, 45) * dt;
    b.vx += f[0] * q + L.rx * w; b.vy += f[1] * q + L.ry * w; b.vz += f[2] * q + L.rz * w;
  } else if (run.zoom && !b.on && run.clock < run.zoom + 2 && seg.kind === 'gap') {
    const w = clamp(-run.x * 5 - (b.vx * L.rx + b.vy * L.ry + b.vz * L.rz) * 3, -10, 10) * dt;
    b.vx += L.rx * w; b.vy += L.ry * w; b.vz += L.rz * w;
  }
  let rx = b.vx - b.sx, ry = b.vy - b.sy, rz = b.vz - b.sz;
  if (push > 0.02) {
    const ux = (r[0] * ix + f[0] * iy) / push, uy = (r[1] * ix + f[1] * iy) / push, uz = (r[2] * ix + f[2] * iy) / push, along = rx * ux + ry * uy + rz * uz;
    const a = (b.on ? ACC * S.acc : AIR) * push * clamp((top * Math.max(0.35, push) - along) / 2.5, 0, 1);
    // steering can turn a ball at full speed, but never push it past that
    const v0 = Math.hypot(rx, ry, rz), nx = rx + ux * a * dt, ny = ry + uy * a * dt, nz = rz + uz * a * dt, v1 = Math.hypot(nx, ny, nz), k1 = v1 > top && v1 > v0 ? Math.max(v0, top) / v1 : 1;
    b.vx += nx * k1 - rx; b.vy += ny * k1 - ry; b.vz += nz * k1 - rz;
    rx = nx * k1; ry = ny * k1; rz = nz * k1;
    if (b.on) { // turning: lose some of the speed that isn't going where the finger is
      const px = rx - along * ux, py = ry - along * uy, pz = rz - along * uz, n = px * b.nx + py * b.ny + pz * b.nz, k = S.grip * push;
      ax -= (px - n * b.nx) * k; ay -= (py - n * b.ny) * k; az -= (pz - n * b.nz) * k;
      if (along < 0) { ax += ux * -along * 1.6; ay += uy * -along * 1.6; az += uz * -along * 1.6; }
    }
  }
  if (b.on) {
    const k = auto ? 0.05 : run.brake ? Math.max(5, S.coast) : push > 0.02 ? S.roll : run.free ? Math.min(0.32, S.coast) : S.coast, n = rx * b.nx + ry * b.ny + rz * b.nz;
    // faster than it can roll by itself (downhill, off a boost): eases back
    const v = Math.hypot(rx, ry, rz), q = k + (v > top && !auto ? (0.9 * (v - top)) / v : 0);
    ax -= (rx - n * b.nx) * q; ay -= (ry - n * b.ny) * q; az -= (rz - n * b.nz) * q;
  }
  b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
  const sp = Math.hypot(b.vx, b.vy, b.vz);
  if (sp > 34) { const k = 34 / sp; b.vx *= k; b.vy *= k; b.vz *= k; }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (run.help) keepOn(run);

  // touching
  const was = b.on, solid = track.solid, n = solid.near(b.x, b.y, b.z, R + 0.02, found);
  let on = false, best = 0.42, skip = null, floor = 0;
  if (run.on) run.on = null;
  for (let it = 0; it < 7; it++) {
    if (!deepest(run, n, solid, skip)) {
      if (it || !(run.help && track.bridge) || !deepest(run, track.bridge.near(b.x, b.y, b.z, R + 0.02, found), track.bridge, null)) break;
    }
    const { nx, ny, nz, body, thing } = C, up = -(nx * gx + ny * gy + nz * gz), vn = (b.vx - C.sx) * nx + (b.vy - C.sy) * ny + (b.vz - C.sz) * nz;
    if (thing) {
      const what = thing.hit?.(run, C, vn, ev);
      if (what === 'through') { skip = thing; continue; }
      if (what === 'stop') return finishStep(run, ev);
      if (run.redo != null) { const s = run.redo; run.redo = null; run.paint = 0; place(run, { s }); ev('redo'); return finishStep(run, ev); }
    }
    // pressed into the floor by something heavy
    if (up < -0.5 && C.depth > 0.16 && (floor || was) && thing?.heavy) {
      if (run.help) { skip = thing; continue; }
      b.squash = 1;
      ev('squash');
      return lose(run, ev);
    }
    b.x += nx * C.depth; b.y += ny * C.depth; b.z += nz * C.depth;
    if (up > 0.42) floor = 1;
    if (vn < 0) {
      const speed = Math.hypot(b.vx, b.vy, b.vz), wall = up < 0.42;
      let e = body?.bounce ?? (C.seg?.surf === 'bounce' ? 0.75 : wall ? 0.35 : vn < -5 ? 0.22 : 0);
      if (wall && vn > -0.6) e = 0;
      let k = -(1 + e) * vn;
      if (body?.kick && k < body.kick) k = body.kick;
      b.vx += nx * k; b.vy += ny * k; b.vz += nz * k;
      // a smooth curve (a loop, a half pipe) turns the ball without slowing it
      if (!body && !e && vn < -0.4 && -vn < speed * 0.3) { const q = speed / (Math.hypot(b.vx, b.vy, b.vz) || 1); b.vx *= q; b.vy *= q; b.vz *= q; }
      if (vn < -3.5 && !wall && b.air > 0.18) ev('land', -vn);
      else if (wall && vn < -2) ev('knock', -vn);
    }
    if (up > best) {
      best = up;
      on = true;
      b.nx = nx; b.ny = ny; b.nz = nz;
      const sf = C.seg?.surf || body?.surf || 'normal';
      b.surf = SURF[sf];
      b.sx = C.sx; b.sy = C.sy; b.sz = C.sz;
      if (sf === 'belt' && C.seg) { const v = C.seg.v || 0, q = C.seg.vx || 0; b.sx += L.tx * v + L.rx * q; b.sy += L.ty * v + L.ry * q; b.sz += L.tz * v + L.rz * q; }
      if (C.seg && (sf === 'boost' || (sf === 'belt' && C.seg.v > 5))) { run.fast = run.clock + (sf === 'belt' ? 0.8 : 0.35); if (sf === 'boost') run.zoom = run.fast; }
      run.on = thing;
    }
  }
  if (on) b.air = 0;
  else { b.air += dt; if (b.air > 0.05) b.sx = b.sy = b.sz = 0; if (b.air > 0.1) b.surf = SURF.normal; }
  b.on = on || (was && b.air < 0.05); // (a tiny hop still counts as rolling)
  spin(b);
  finishStep(run, ev);
}
function turnTo(v, x, y, z, k) {
  v[0] += (x - v[0]) * k; v[1] += (y - v[1]) * k; v[2] += (z - v[2]) * k;
  let m = Math.hypot(v[0], v[1], v[2]);
  if (m < 0.05) { v[0] = x; v[1] = y; v[2] = z; m = 1; }
  v[0] /= m; v[1] /= m; v[2] /= m;
}
// how it turns as it rolls (for drawing)
function spin(b) {
  if (!b.on) return;
  const x = b.vx - b.sx, y = b.vy - b.sy, z = b.vz - b.sz;
  b.wx = (b.ny * z - b.nz * y) / R; b.wy = (b.nz * x - b.nx * z) / R; b.wz = (b.nx * y - b.ny * x) / R;
}
/** The helper: slides along the edge instead of rolling off, and is nudged back to the middle. */
function keepOn(run) {
  const b = run.ball, seg = run.seg;
  if (run.h < -1.5 || run.h > 3 || seg.kind === 'pipe' || seg.kind === 'tube') return;
  const p = run.track.roads[run.road].P[run.i], x = (b.x - p.x) * p.rx + (b.y - p.y) * p.ry + (b.z - p.z) * p.rz, lim = Math.max(0.05, (seg.kind === 'wire' ? 0.1 : L.hw - 0.42)), over = Math.abs(x) - lim;
  if (over <= 0) return;
  const sg = Math.sign(x), v = b.vx * p.rx + b.vy * p.ry + b.vz * p.rz;
  b.x -= p.rx * over * sg; b.y -= p.ry * over * sg; b.z -= p.rz * over * sg;
  if (v * sg > 0) { b.vx -= p.rx * v; b.vy -= p.ry * v; b.vz -= p.rz * v; run.edgeAt = run.clock; }
}

/** Being fired from a cannon, whizzing through a tube, or flying. True while the usual rules rest. */
function special(run, ev, ix, iy) {
  const b = run.ball, m = run.mode;
  if (m === 'load') { // in the cannon, waiting for the bang
    const c = run.ride;
    b.x += (c.mx - b.x) * 0.12; b.y += (c.my - b.y) * 0.12; b.z += (c.mz - b.z) * 0.12;
    b.vx = b.vy = b.vz = 0;
    if ((run.hold -= STEP) > 0) return true;
    b.x = c.mx; b.y = c.my; b.z = c.mz;
    [b.vx, b.vy, b.vz] = c.shot(run);
    run.mode = 'fly';
    run.fly = c.T;
    b.on = false;
    ev('boom', c);
    return true;
  }
  if (m === 'fly') { // flying where the cannon aimed
    run.fly -= STEP;
    b.vz -= G * (run.track.g || 1) * STEP;
    b.x += b.vx * STEP; b.y += b.vy * STEP; b.z += b.vz * STEP;
    b.air += STEP;
    if (run.fly < 0.02) run.mode = 'roll';
    return true;
  }
  if (m === 'tube') {
    const road = run.track.roads[run.road], seg = run.ride, sp = seg.speed || 15;
    run.tube += sp * STEP;
    const f = road.at(run.tube), out = run.tube >= seg.s1;
    b.x = f.x + f.nx * R; b.y = f.y + f.ny * R; b.z = f.z + f.nz * R;
    b.vx = f.tx * sp; b.vy = f.ty * sp; b.vz = f.tz * sp;
    b.nx = f.nx; b.ny = f.ny; b.nz = f.nz;
    b.on = true; b.sx = b.sy = b.sz = 0;
    spin(b);
    if (out) { run.mode = 'roll'; const k = Math.min(1, 10 / sp); b.vx *= k; b.vy *= k; b.vz *= k; ev('tubeOut'); }
    return true;
  }
  if (m === 'glide') { // wings on: along the way through the air, steering left, right, up and down
    const w = run.ride, road = run.track.roads[run.road], left = w.air.s1 - run.gs, was = { x: b.x, y: b.y, z: b.z };
    run.gv += (w.v - run.gv) * 1.6 * STEP;
    run.gs += run.gv * STEP;
    // (near both ends it comes back to the middle, so it always lands on the road)
    const room = smooth(Math.min((run.gs - w.air.s0) / 9, (left - 3) / 15)), X = lerp(1, w.W, room), Z = w.V * room;
    run.gvx += (ix * 8.5 - run.gvx) * 5 * STEP;
    run.gvh += (iy * 6.5 - run.gvh) * 5 * STEP;
    if (run.help) { // (the helper pulls to the next ring)
      const to = w.aim.find((q) => q.s > run.gs + 0.5);
      if (to && to.s - run.gs < 16) { run.gvx += (clamp((to.x - run.gx) * 2.2, -5, 5) - run.gvx) * 4 * STEP; run.gvh += (clamp((to.h - run.gh) * 2.2, -4, 4) - run.gvh) * 4 * STEP; }
    }
    const x = run.gx + run.gvx * STEP, h = run.gh + run.gvh * STEP;
    run.gx = clamp(x, -X, X); run.gh = clamp(h, -Z, Z);
    if (run.gx !== x) run.gvx = 0;
    if (run.gh !== h) run.gvh = 0;
    const f = road.at(run.gs, run.gx, R + 0.5 * room + run.gh), v = 1 / STEP;
    b.x = f.x; b.y = f.y; b.z = f.z;
    b.vx = (f.x - was.x) * v; b.vy = (f.y - was.y) * v; b.vz = (f.z - was.z) * v;
    b.nx = f.nx; b.ny = f.ny; b.nz = f.nz;
    b.on = false; b.air = 0.1; b.sx = b.sy = b.sz = 0;
    b.wx = f.rx * -4 - f.tx * run.gvx; b.wy = f.ry * -4 - f.ty * run.gvx; b.wz = 0;
    for (const t of run.near) if (t.inAir) t.step(run, STEP, ev);
    if (left <= 0.2) {
      const k = Math.min(run.gv, 9.5);
      run.mode = 'roll';
      b.vx = f.tx * k; b.vy = f.ty * k; b.vz = f.tz * k;
      run.nearT = 0;
      ev('landed', w);
      w.landed?.(run, ev);
    }
    return true;
  }
  return false;
}
export const TUBE = 1.15; // half the width of a tube

function lose(run, ev) {
  run.falls++;
  run.wait = 0.5;
  ev('fall');
  return finishStep(run, ev);
}
function back(run, ev) {
  const c = run.track.checks[run.checkAt];
  run.wait = 0;
  run.paint = 0;
  for (const t of run.track.things) t.reset?.(run, c.s);
  place(run, c);
  ev('respawn');
}

function finishStep(run, ev) {
  const b = run.ball, track = run.track;
  if (run.wait) return;
  // into a tube?
  if (run.mode === 'roll' && run.seg.kind === 'tube' && Math.abs(run.x) < TUBE && run.h > -0.5 && run.h < TUBE * 2 && run.s < run.seg.s1 - 1) {
    run.mode = 'tube';
    run.ride = run.seg;
    run.tube = run.s;
    ev('tube');
  }
  // coins and gems
  if (!(run.nearT & 1)) {
    const reach = run.mode === 'tube' || run.mode === 'fly' ? 1.7 : run.mode === 'glide' ? 1.35 : 1.02;
    for (let i = run.quick ? track.coins.length : 0; i < track.coins.length; i++) {
      const c = track.coins[i];
      if (run.coins[i]) continue;
      const dx = c.x - b.x, dy = c.y - b.y, dz = c.z - b.z;
      if (dx * dx + dy * dy + dz * dz < reach * reach) { run.coins[i] = 1; run.nCoins++; ev('coin', c); }
    }
    track.gems.forEach((c, i) => {
      if (!run.gems[i] && (c.x - b.x) ** 2 + (c.y - b.y) ** 2 + (c.z - b.z) ** 2 < (reach + 0.25) ** 2) { run.gems[i] = true; ev('gem', c); }
    });
  }
  // checkpoints and the finish (only on the main road)
  if (run.road === 0 && (b.on || run.mode === 'tube')) {
    while (run.checkAt + 1 < track.checks.length && run.s >= track.checks[run.checkAt + 1].s && run.h > -1 && run.h < 2.5) { run.checkAt++; run.paint = 0; ev('check', run.checkAt); } // (paint washes off: a fall would take it too)
  }
  if (run.state === 'play' && run.road === 0 && run.s >= track.finish && run.h > -2 && run.watch?.over !== false) { // (watch: a ball that is rolled on another iPad)
    run.state = 'won'; ev('finish');
  }
  // fell off (or fell onto some other piece of road, far below this one)
  const low = track.roads[run.road].low[run.i];
  run.lost = b.on && !run.on && run.mode === 'roll' && !track.team && (run.h < -1.2 || run.h > 5) ? run.lost + STEP : 0;
  if (b.z < low - 5 || b.air > 6 || run.lost > 0.35) {
    if (run.state === 'won') return; // it's over: let it fall
    lose(run, ev);
  }
}
