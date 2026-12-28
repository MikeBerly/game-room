/*
 * hockey-math.js — the numbers and shapes air hockey is made of (the rules are in hockey-sim.js).
 *
 * x is right, y is away from you (up the screen), z is up; 0, 0 is the middle of the table, which is 10 wide and 16 long
 * (w and h are half of that). Sides: 0 near you, 1 right, 2 far, 3 left. Every side has its own view of the table: u to that
 * player's right, d in from their edge.
 */
export const STEP = 1 / 240; // the rules always move in steps this long, so every iPad plays the same
export const PUCK = 0.42; // how big the puck is, from its middle to its edge
export const PADDLE = 0.8;
export const GOAL = 1.9; // half a goal
export const CORNER = 1.5; // how wide the bend in the corners is
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (u) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };
/** The same numbers every time for the same seed. */
export function seeded(seed) {
  let s = (Math.floor(seed) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/* ---------- the four sides ---------- */
export const RIGHT = [[1, 0], [0, 1], [-1, 0], [0, -1]], IN = [[0, 1], [-1, 0], [0, -1], [1, 0]];
/** A place on the table, as that side sees it. */
export function toSide(s, x, y, w = 5, h = 8) { const [a, b] = RIGHT[s], [c, d] = IN[s]; return { u: x * a + y * b, d: x * c + y * d + (s % 2 ? w : h) }; }
export function fromSide(s, u, d, w = 5, h = 8) { const [a, b] = RIGHT[s], [c, f] = IN[s], e = (s % 2 ? w : h) - d; return { x: u * a - e * c, y: u * b - e * f }; }
/** The same for a direction. */
export const turnTo = (s, vx, vy) => ({ u: vx * RIGHT[s][0] + vy * RIGHT[s][1], d: vx * IN[s][0] + vy * IN[s][1] });
export const turnFrom = (s, u, d) => ({ x: u * RIGHT[s][0] + d * IN[s][0], y: u * RIGHT[s][1] + d * IN[s][1] });

/* ---------- shapes: round (o), a line with round ends (l), a box (b) ---------- */
export const near = { x: 0, y: 0, px: 0, py: 0 };
/** How far a point is from a shape's edge. near: the way out, and the nearest point of the shape. */
export function apart(q, x, y) {
  const N = near;
  let px = q.x, py = q.y;
  if (q.s === 'l') {
    const dx = q.bx - q.ax, dy = q.by - q.ay, u = clamp(((x - q.ax) * dx + (y - q.ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    px = q.ax + dx * u; py = q.ay + dy * u;
  } else if (q.s === 'b') {
    px = clamp(x, q.x - q.hx, q.x + q.hx); py = clamp(y, q.y - q.hy, q.y + q.hy);
    if (px === x && py === y) { // inside: out through the nearest side
      const a = q.hx - Math.abs(x - q.x), b = q.hy - Math.abs(y - q.y);
      N.x = a < b ? Math.sign(x - q.x) || 1 : 0; N.y = a < b ? 0 : Math.sign(y - q.y) || 1; N.px = x; N.py = y;
      return -Math.min(a, b) - (q.r || 0);
    }
  }
  const dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
  N.x = d > 1e-9 ? dx / d : 0; N.y = d > 1e-9 ? dy / d : 1; N.px = px; N.py = py;
  return d - (q.r || 0);
}
/** The nearest place to (x, y) inside a shape with corners (listed anticlockwise, bending one way only). */
export function inside(poly, x, y, o = {}) {
  let ok = true, best = 1e9, bx = x, by = y;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [cx, cy] = poly[(i + 1) % poly.length], dx = cx - ax, dy = cy - ay;
    if (dx * (y - ay) - dy * (x - ax) < 0) ok = false;
    const u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), qx = ax + dx * u, qy = ay + dy * u, d = (x - qx) ** 2 + (y - qy) ** 2;
    if (d < best) { best = d; bx = qx; by = qy; }
  }
  o.x = ok ? x : bx; o.y = ok ? y : by;
  return o;
}
