/*
 * roll-steer.js — how a finger rolls the ball in Roll Along. Each player picks their own way (saved with their ball):
 *   point   the ball rolls to your finger: everything starts from the ball. A finger on the ball stops it
 *   swipe   flick the ball along with your hand; it keeps rolling
 *   stick   put a finger down anywhere and slide it the way you want to go
 *
 * The newest finger steers, and fingers that land on the very edge don't count: small hands often hold the iPad with a
 * thumb on the screen.
 *
 *   const steer = steering(canvas, { way: () => 'point', ball: () => ({ x, y, r }), on: () => true, touched() {} })
 *   steer.read()       once a frame: { x, y } right and forward, up to 1 long; push: [right, forward] speed to add (swipe);
 *                      free: keep rolling when nobody pushes; brake: hold still
 *   steer.draw(ctx)    shows what the finger is doing
 */
export const WAYS = [
  { id: 'point', em: '👉', name: 'Point', about: 'The ball rolls to your finger', say: 'Put your finger where you want the ball to go!' },
  { id: 'swipe', em: '👋', name: 'Swipe', about: 'Push the ball along', say: 'Swipe to push the ball. It keeps on rolling!' },
  { id: 'stick', em: '🕹️', name: 'Stick', about: 'Slide from anywhere', say: 'Put your finger down anywhere, and slide it the way you want to roll!' },
];
export const wayById = (id) => WAYS.find((w) => w.id === id) || WAYS[0];

const STICK = 70; // px of slide for a full push
const EDGE = 14; // px along the sides and the bottom where hands hold the iPad
const AHEAD = 1.35; // forward looks shorter on screen than sideways, so it counts for more
const SWIPE = 0.034; // speed for each px swiped

/** Point: which way to push, from where the finger is and where the ball is on the screen. */
export function pointing(finger, ball, full = 150) {
  const dx = finger.x - ball.x, dy = (ball.y - finger.y) * AHEAD, d = Math.hypot(dx, dy), near = Math.max(20, ball.r * 0.85);
  if (d < near) return { x: 0, y: 0, brake: true };
  const m = Math.min(1, 0.22 + (0.78 * (d - near)) / Math.max(40, full - near));
  return { x: (dx / d) * m, y: (dy / d) * m };
}

export function steering(cv, { way, ball, on, touched = () => {} }) {
  let fingers = [], swiped = [0, 0], still = 0;
  const keys = new Set();
  const local = (e) => {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const size = () => [cv.clientWidth || innerWidth, cv.clientHeight || innerHeight];
  const down = (e) => {
    if (!on()) return;
    touched();
    const [x, y] = local(e), [w, h] = size();
    if (x < EDGE || x > w - EDGE || y > h - EDGE) return;
    fingers = fingers.filter((f) => f.id !== e.pointerId);
    fingers.push({ id: e.pointerId, x, y, ox: x, oy: y });
    swiped = [0, 0];
    still = performance.now();
    try { cv.setPointerCapture(e.pointerId); } catch {}
  };
  const move = (e) => {
    const f = fingers.find((q) => q.id === e.pointerId);
    if (!f) return;
    // Every spot the finger went over since the last event, so quick swipes count in full.
    const list = e.getCoalescedEvents?.() || [], all = list.length ? list : [e];
    for (const q of all) {
      const [x, y] = local(q);
      if (f === fingers.at(-1)) { swiped[0] += x - f.x; swiped[1] -= y - f.y; }
      if (Math.hypot(x - f.x, y - f.y) > 1.5) still = performance.now();
      f.x = x;
      f.y = y;
    }
  };
  const up = (e) => { fingers = fingers.filter((f) => f.id !== e.pointerId); };
  const kd = (e) => { if (e.key?.startsWith('Arrow') && on()) { keys.add(e.key); e.preventDefault(); touched(); } };
  const ku = (e) => keys.delete(e.key);
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, up);
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);
  const clear = () => { fingers = []; swiped = [0, 0]; keys.clear(); };
  const blur = () => clear();
  addEventListener('blur', blur);

  return {
    clear,
    get finger() { return fingers.at(-1) || null; },
    stop() {
      clear();
      removeEventListener('keydown', kd);
      removeEventListener('keyup', ku);
      removeEventListener('blur', blur);
    },
    read() {
      const f = fingers.at(-1), w = way();
      const free = w === 'swipe';
      if (!f) {
        swiped = [0, 0];
        if (!keys.size) return { x: 0, y: 0, free };
        const x = keys.has('ArrowRight') - keys.has('ArrowLeft'), y = keys.has('ArrowUp') - keys.has('ArrowDown'), d = Math.hypot(x, y) || 1;
        return { x: x / d, y: y / d };
      }
      const b = ball();
      if (w === 'swipe') {
        const [sx, sy] = swiped;
        swiped = [0, 0];
        const brake = b && Math.hypot(f.x - b.x, f.y - b.y) < b.r * 1.4 && performance.now() - still > 160;
        return { x: 0, y: 0, push: sx || sy ? [sx * SWIPE, sy * SWIPE * AHEAD] : null, free, brake };
      }
      if (w === 'stick' || !b) {
        const dx = (f.x - f.ox) / STICK, dy = (f.oy - f.y) / STICK, m = Math.hypot(dx, dy);
        return m < 0.08 ? { x: 0, y: 0 } : { x: dx / Math.max(1, m), y: dy / Math.max(1, m) };
      }
      const [cw, ch] = size();
      return pointing(f, b, Math.max(100, Math.min(170, Math.min(cw, ch) * 0.2)));
    },
    draw(ctx) {
      const f = fingers.at(-1);
      if (!f) return;
      const w = way(), b = ball();
      ctx.save();
      if (w === 'stick' || !b) {
        let dx = f.x - f.ox, dy = f.y - f.oy;
        const m = Math.hypot(dx, dy) / STICK;
        if (m > 1) { dx /= m; dy /= m; }
        ctx.fillStyle = '#ffffff40';
        ctx.strokeStyle = '#ffffffaa';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.ox, f.oy, STICK, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffffdd';
        ctx.beginPath(); ctx.arc(f.ox + dx, f.oy + dy, 26, 0, 7); ctx.fill();
      } else if (w === 'point') {
        // dots from the ball to the finger, growing toward it
        const dx = f.x - b.x, dy = f.y - b.y, d = Math.hypot(dx, dy);
        ctx.fillStyle = '#ffffffd0';
        for (let s = b.r * 1.5, i = 0; s < d - 34; s += 26, i++) {
          ctx.globalAlpha = Math.min(0.9, 0.35 + s / 400);
          ctx.beginPath(); ctx.arc(b.x + (dx / d) * s, b.y + (dy / d) * s, 4 + Math.min(5, i), 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffffd0';
        ctx.fillStyle = '#ffffff38';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(f.x, f.y, 34, 0, 7); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff55';
        ctx.beginPath(); ctx.arc(f.x, f.y, 32, 0, 7); ctx.fill();
      }
      ctx.restore();
    },
  };
}
