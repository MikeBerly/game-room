/*
 * marble-sim.js — the rules of Marble Run: the pieces, and how a marble rolls. No drawing here, so tests can
 * play every puzzle. Small fixed steps and plain arithmetic: a run goes the same way on every iPad.
 *
 * The board is W x H squares, y going down. A placed piece is { k: kind, x, y, r: which way round } with
 * x, y its top-left square.
 */
export const W = 12, H = 8, R = 0.27, DT = 1 / 240;
const G = 17, VMAX = 13;

const flipX = (w, segs) => segs.map(([a, b, c, d]) => [w - c, d, w - a, b]);
const line = (...p) => p.slice(1).map((q, i) => [...p[i], ...q]);
// A quarter circle that catches a falling marble and sends it off to the side.
const ARC = line([0.12, 0], [0.16, 0.5], [0.3, 0.95], [0.55, 1.32], [0.9, 1.6], [1.35, 1.78], [2, 1.86]);
const FUNNEL = [[0, 0.05, 1.02, 0.95], [1.98, 0.95, 3, 0.05]];
const CUP = line([0.08, 0], [0.3, 0.92], [1.7, 0.92], [1.92, 0]);

/** w, h: squares covered. turns: how many ways round. segs(r): the solid lines, from the top-left corner. */
export const KINDS = {
  ramp: { w: 2, h: 1, turns: 2, name: 'Ramp', segs: (r) => (r ? flipX(2, [[0, 0.2, 2, 0.88]]) : [[0, 0.2, 2, 0.88]]) },
  long: { w: 4, h: 1, turns: 2, name: 'Long ramp', segs: (r) => (r ? flipX(4, [[0, 0.2, 4, 0.88]]) : [[0, 0.2, 4, 0.88]]) },
  slide: { w: 2, h: 2, turns: 2, name: 'Slide', segs: (r) => (r ? flipX(2, [[0, 0.15, 2, 1.85]]) : [[0, 0.15, 2, 1.85]]) },
  curve: { w: 2, h: 2, turns: 2, name: 'Curve', segs: (r) => (r ? flipX(2, ARC) : ARC) },
  funnel: { w: 3, h: 1, turns: 1, name: 'Funnel', segs: () => FUNNEL },
  tramp: { w: 2, h: 1, turns: 3, name: 'Trampoline', segs: () => [[0.1, 0.6, 1.9, 0.6]] },
  fan: { w: 1, h: 1, turns: 2, name: 'Fan', segs: () => line([0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9], [0.1, 0.1]) },
  lift: { w: 1, h: 4, turns: 2, name: 'Lift', segs: () => [] },
  chime: { w: 1, h: 1, turns: 1, name: 'Chime', segs: () => [], peg: 0.36 },
  door: { w: 1, h: 1, turns: 1, name: 'Magic door', segs: () => [] },
  exit: { w: 1, h: 1, turns: 1, name: 'Way out', segs: () => [] },
  cup: { w: 2, h: 1, turns: 1, name: 'Bucket', segs: () => CUP },
  start: { w: 1, h: 1, turns: 1, name: 'Start', segs: () => [] },
  wall: { w: 1, h: 1, turns: 1, name: 'Bricks', segs: () => line([0, 0], [1, 0], [1, 1], [0, 1], [0, 0]) },
};
export const TRAMP_V = [[0, -10.5], [4.2, -10], [-4.2, -10]];
export const FAN_REACH = 4;

export const covers = (p, x, y) => x >= p.x && y >= p.y && x < p.x + KINDS[p.k].w && y < p.y + KINDS[p.k].h;
export const onBoard = (p) => p.x >= 0 && p.y >= 0 && p.x + KINDS[p.k].w <= W && p.y + KINDS[p.k].h <= H;
export function fits(items, p, but = null) {
  if (!onBoard(p)) return false;
  const a = KINDS[p.k];
  return !items.some((q) => {
    const b = KINDS[q.k];
    return q !== but && p.x < q.x + b.w && q.x < p.x + a.w && p.y < q.y + b.h && q.y < p.y + a.h;
  });
}

/** Gets a board ready to roll. */
export function build(items) {
  const segs = [], pegs = [], tramps = [], fans = [], lifts = [], cups = [];
  let door = null, exit = null, start = null;
  for (const it of items) {
    const K = KINDS[it.k], r = it.r || 0;
    for (const [a, b, c, d] of K.segs(r)) segs.push({ a: a + it.x, b: b + it.y, c: c + it.x, d: d + it.y, it });
    if (K.peg) pegs.push({ x: it.x + 0.5, y: it.y + 0.5, r: K.peg, it });
    if (it.k === 'fan') fans.push({ dir: r ? -1 : 1, x: it.x, y: it.y, it });
    if (it.k === 'lift') lifts.push(it);
    if (it.k === 'cup') cups.push(it);
    if (it.k === 'door') door = it;
    if (it.k === 'exit') exit = it;
    if (it.k === 'start') start = it;
  }
  return { segs, pegs, tramps, fans, lifts, cups, door, exit, start };
}
export const newMarble = (board) => ({ x: (board.start?.x ?? 5) + 0.5, y: (board.start?.y ?? 0) + 0.5, vx: 0, vy: 0, t: 0, still: 0, lift: null, doorAt: -1, state: 'roll', turn: 0, last: null });

/** One small step. ev(name, piece) hears about each knock. state becomes 'cup', 'out' or 'stuck'. */
export function step(board, m, ev = () => {}) {
  if (m.state !== 'roll') return;
  m.t += DT;
  if (m.lift) {
    const L = m.lift;
    m.x += (L.x + 0.5 - m.x) * 0.06;
    m.y -= 4 * DT;
    if (m.y <= L.y + 0.45) {
      m.vx = L.r ? -3 : 3;
      m.vy = -1.2;
      m.lift = null;
      m.liftAt = m.t;
      ev('liftOut', L);
    }
    return;
  }
  m.vy += G * DT;
  for (const f of board.fans) {
    const ahead = f.dir > 0 ? m.x - (f.x + 1) : f.x - m.x;
    if (ahead > -0.2 && ahead < FAN_REACH && m.y > f.y - 0.15 && m.y < f.y + 1.15) {
      m.vx += f.dir * 20 * (1 - ahead / (FAN_REACH * 1.4)) * DT;
      if (m.last !== f.it) ev('fan', f.it);
      m.last = f.it;
    }
  }
  const sp = Math.sqrt(m.vx * m.vx + m.vy * m.vy);
  if (sp > VMAX) { m.vx *= VMAX / sp; m.vy *= VMAX / sp; }
  m.x += m.vx * DT;
  m.y += m.vy * DT;
  for (const s of board.segs) {
    const ex = s.c - s.a, ey = s.d - s.b, L2 = ex * ex + ey * ey;
    let u = ((m.x - s.a) * ex + (m.y - s.b) * ey) / L2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const dx = m.x - (s.a + ex * u), dy = m.y - (s.b + ey * u), d2 = dx * dx + dy * dy;
    if (d2 >= R * R || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
    m.x += nx * (R - d);
    m.y += ny * (R - d);
    const vn = m.vx * nx + m.vy * ny;
    if (vn >= 0) continue;
    if (s.it.k === 'tramp' && ny < -0.7) {
      const v = TRAMP_V[s.it.r || 0];
      m.vx = v[0] || m.vx * 0.9;
      m.vy = v[1];
      m.last = s.it;
      ev('boing', s.it);
      continue;
    }
    const bounce = vn < -1.2 ? 0.28 : 0;
    m.vx -= (1 + bounce) * vn * nx;
    m.vy -= (1 + bounce) * vn * ny;
    if (vn < -1.2) ev('tap', s.it, -vn);
    if (m.last !== s.it) ev('on', s.it);
    m.last = s.it;
  }
  for (const p of board.pegs) {
    const dx = m.x - p.x, dy = m.y - p.y, d2 = dx * dx + dy * dy, rr = R + p.r;
    if (d2 >= rr * rr || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = m.vx * nx + m.vy * ny;
    m.x = p.x + nx * rr;
    m.y = p.y + ny * rr;
    if (vn >= 0) continue;
    m.vx -= 1.65 * vn * nx;
    m.vy -= 1.65 * vn * ny;
    if (Math.abs(nx) < 0.05) m.vx += p.x < W / 2 ? 0.6 : -0.6; // never balances on top
    m.last = p.it;
    if (vn < -0.6) ev('chime', p.it, -vn);
  }
  for (const L of board.lifts)
    if (m.x > L.x + 0.02 && m.x < L.x + 0.98 && m.y > L.y + 2.6 && m.y < L.y + 4 && !(m.t - m.liftAt < 0.3)) { m.lift = L; m.last = L; m.vx = m.vy = 0; m.still = 0; ev('lift', L); return; }
  if (board.door && board.exit && covers(board.door, m.x, m.y) && m.t - m.doorAt > 0.4) {
    m.x += board.exit.x - board.door.x;
    m.y += board.exit.y - board.door.y;
    m.doorAt = m.t;
    m.last = board.exit;
    ev('door', board.door);
    ev('on', board.exit);
  }
  for (const c of board.cups)
    if (m.y > c.y + 0.42 && m.y < c.y + 1 && m.x > c.x + 0.3 && m.x < c.x + 1.7) { m.state = 'cup'; m.cup = c; ev('cup', c); return; }
  m.turn += (m.vx * DT) / R;
  if (m.y > H + 1 || m.x < -1 || m.x > W + 1) { m.state = 'out'; ev('out'); return; }
  m.still = m.vx * m.vx + m.vy * m.vy < 0.03 ? m.still + DT : 0;
  if (m.still > 0.9 || m.t > 40) { m.state = 'stuck'; ev('stuck'); }
}

/** Rolls one marble to the end: { state, t, path: [[x, y], …], used: Set of pieces touched, stars }. */
export function roll(items, stars = [], maxT = 25) {
  const board = build(items), m = newMarble(board), used = new Set(), got = new Set(), path = [];
  let n = 0;
  while (m.state === 'roll' && m.t < maxT) {
    step(board, m, (name, it) => it && used.add(it));
    if (n++ % 6 === 0) path.push([m.x, m.y, m.last]);
    stars.forEach((s, i) => touches(m, s) && got.add(i));
  }
  return { state: m.state, t: m.t, path, used, stars: got };
}
export const touches = (m, [x, y]) => (m.x - x) * (m.x - x) + (m.y - y) * (m.y - y) < 0.3;
