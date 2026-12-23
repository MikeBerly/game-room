// Plays a Roll Along track the way a careful kid would, following each piece's route. Used by roll.test.mjs.
import { buildTrack, newRun, stepRun, liftU } from '../roll.js';
const phase = (run, m) => (((run.clock / m.p + (m.ph || 0)) % 1) + 1) % 1;
function waitOk(run, tr, w) {
  if (Array.isArray(w)) { const p = tr.movers[w[0]]; return w[1] === '<' ? p.oy < w[2] : p.oy > w[2]; }
  if (w.near != null) { const p = tr.movers[w.near]; return Math.abs(p.ox) < w.d && Math.abs(p.oy) < w.d; }
  const p = tr.movers[w.lift], m = p.m;
  if (m.lift) {
    const f = phase(run, m);
    if (w.at === 'start') return f < 0.1;
    if (w.at === 'home') return f < 0.28;
    return f >= 0.5 && f < 0.6;
  }
  return w.at === 'start' || w.at === 'home' ? p.u < 0.01 : p.u > 0.995;
}
export function play(def, { maxT = 600, verbose = false } = {}) {
  const tr = buildTrack(def), run = newRun(tr), b = run.ball, route = def.route, dt = 1 / 180;
  let i = 0, lastFall = null, stuck = 0, lastI = -1, iAt = 0;
  const ev = (n) => {
    if (n === 'fall') lastFall = { i, x: b.x.toFixed(1), y: b.y.toFixed(1), z: b.z.toFixed(1), t: run.clock.toFixed(1) };
    if (n === 'respawn') { const k = route.findIndex((q) => q.cp === run.checkAt); i = k < 0 ? 0 : k; if (verbose) console.log('fell', lastFall); }
  };
  const falls = [];
  while (run.state === 'play' && run.clock < maxT) {
    if (i !== lastI) { lastI = i; iAt = run.clock; }
    if (run.clock - iAt > 40) return { ok: false, why: 'stuck', i, pt: route[i], b: [b.x, b.y, b.z], run };
    const q = route[Math.min(i, route.length - 1)];
    let tx = q.x, ty = q.y;
    if (q.on != null) { const p = tr.movers[q.on]; tx += p.ox; ty += p.oy; }
    const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), rad = q.r ?? 0.7;
    if (q.sw && d < rad) run.sw[q.sw[0]] = q.sw[1]; // Rescue Team: what the helper presses once the ball is there
    const ready = !q.wait || waitOk(run, tr, q.wait), before = Array.isArray(q.wait); // old-style waits: wait before setting off
    if (d < rad && (ready || before) && !b.air && !b.falling) { i++; continue; }
    let vx, vy;
    const vmax = 7.5 * (q.s ?? 1);
    if (before && !ready) { vx = 0; vy = 0; }
    else if (q.wait && !ready && d < rad) { vx = 0; vy = 0; } // wait here, riding along with whatever is underneath
    else if (q.wait && !ready && d < 2.5) { vx = dx * 2; vy = dy * 2; }
    else { const sp = Math.min(vmax, 1.5 + d * 2.5); vx = (dx / d) * sp; vy = (dy / d) * sp; }
    // the ball's own speed, less what the thing under it is doing
    let ix = (vx - b.vx) * 0.6, iy = (vy - b.vy) * 0.6;
    const L = Math.hypot(ix, iy);
    if (L > 1) { ix /= L; iy /= L; }
    if (L < 0.02) { ix = 0.0001; iy = 0; }
    const f0 = run.falls;
    stepRun(run, ix, iy, dt, ev);
    if (run.falls > f0) falls.push(lastFall);
  }
  return { ok: run.state === 'won', time: run.time, clock: run.clock, falls, gems: run.gems.filter(Boolean).length, ngems: run.gems.length, chest: run.chest, hasChest: !!def.chest, stars: run.got.filter(Boolean).length, nstars: run.got.length, run };
}
// static pieces that overlap each other at different heights (they would draw wrongly)
const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const zOf = (p, x, y) => (p.hz ? p.hz[0] + p.hz[1] * x + p.hz[2] * y : p.z || 0);
export function overlaps(def) {
  const tr = buildTrack(def), ps = tr.pieces, out = [];
  for (let a = 0; a < ps.length; a++) for (let c = a + 1; c < ps.length; c++) {
    const p = ps[a], q = ps[c], A = p.box, B = q.box;
    if (A[2] < B[0] || B[2] < A[0] || A[3] < B[1] || B[3] < A[1]) continue;
    // sample inside p
    for (let sx = 0.1; sx < 1; sx += 0.2) for (let sy = 0.1; sy < 1; sy += 0.2) {
      const x = A[0] + (A[2] - A[0]) * sx, y = A[1] + (A[3] - A[1]) * sy;
      if (inPoly(p.pts, x, y) && inPoly(q.pts, x, y)) {
        const zp = zOf(p, x, y) + (p.m ? 0 : 0), zq = zOf(q, x, y);
        const span = (pp) => pp.m?.az ? [Math.min(0, pp.m.az), Math.max(0, pp.m.az)] : [0, 0];
        if (Math.abs(zp - zq) > 0.12 || p.m || q.m) { out.push({ a, c, x: +x.toFixed(1), y: +y.toFixed(1), zp: +zp.toFixed(2), zq: +zq.toFixed(2), m: !!(p.m || q.m) }); sx = sy = 2; }
      }
    }
  }
  return out;
}
