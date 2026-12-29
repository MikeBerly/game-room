/*
 * marble3-bench.js — the finger in the Marble Run: pieces are taken from the shelf below the board, dragged onto it, turned
 * with a tap, and dragged off again. More than one finger can do that at the same time (two children, one iPad).
 *
 *   const b = new Bench(stage, pad, { ev, live })       pad: the element that feels the fingers; ev(name, item, …)
 *   b.set({ fixed, give, mine, zones, many })           fixed: pieces that stay; give: the ones in the hand; many: no end of them
 *   b.items                                             everything on the board
 *   b.back(), b.letGo()                                 all my pieces go back to the shelf; the fingers let go of everything
 *   b.shelf(list)                                       other pieces on the shelf, no end of them (building)
 *   b.frame(dt)                                         once every picture
 *
 * A piece clicks to the squares. When the marble would just miss it, it clicks one square further to where the marble comes
 * along (it never uses the answer of a puzzle for that, only the machine as it is). Dots show what the piece will do.
 */
import { KINDS, Machine, fits, covers, onBoard, sizeOf, shows, run } from './marble3-sim.js';
import { FRAME } from './marble3-stage.js';
import { HUE, clamp } from './marble3-looks.js';

const LIFT = 58; // px the piece is above the finger, so you can see it
export const keyOf = (p) => p.k + (p.c || '') + (p.d ?? '');
const ways = new Map();
/** The dots for a piece: what it does with a marble. */
export function dotsOf(p) {
  const key = `${p.k}${p.r || 0}`;
  let l = ways.get(key);
  if (!l) {
    l = [];
    for (const w of shows({ ...p, x: 0, y: 0 })) { let x = -99, y = -99; for (const [a, b] of w) if ((a - x) ** 2 + (b - y) ** 2 > 0.13) { l.push([a, b]); x = a; y = b; } }
    ways.set(key, l);
  }
  return l.map(([x, y]) => ({ x: x + p.x, y: y + p.y }));
}

export class Bench {
  constructor(st, pad, { ev = () => {}, live = false } = {}) {
    Object.assign(this, { st, pad, ev, live, fixed: [], mine: [], give: [], zones: null, many: false, held: new Map(), open: true, turnable: true, tip: null, cost: null });
    st.arrange = () => this.arrange();
    const on = (n, f) => pad.addEventListener(n, f);
    on('pointerdown', (e) => this.down(e)); on('pointermove', (e) => this.move(e)); on('pointerup', (e) => this.up(e)); on('pointercancel', (e) => this.up(e, true));
  }
  get items() { return [...this.fixed, ...this.mine]; }
  get w() { return this.st.w; }
  get h() { return this.st.h; }

  /** give: [{ k, c, d, zone }] or, with many, one of each kind. zones: [[from, to], …] squares, for whoever sits there. */
  set({ fixed = [], give = [], mine = [], zones = null, many = false, open = true }) {
    this.held.clear(); this.st.hands = [];
    Object.assign(this, { fixed: fixed.map((p) => ({ ...p })), mine: [], zones, many, open, tip: null });
    this.give = [];
    for (const g of give) { const key = `${keyOf(g)}|${g.zone ?? ''}`, q = this.give.find((o) => o.key === key); if (q) { q.n++; q.left++; } else this.give.push({ key, zone: g.zone, p: { k: g.k, r: g.r || 0, ...(g.c ? { c: g.c } : {}), ...(g.d != null ? { d: g.d } : {}) }, n: 1, left: many ? Infinity : 1, up: 0 }); }
    for (const p of mine) this.take({ ...p });
    this.st.lay(this.items);
    this.arrange(); this.way();
  }
  /** Other pieces on the shelf; the board stays as it is. */
  shelf(list) { this.give = list.map((p) => ({ key: `${keyOf(p)}|`, p: { r: 0, ...p }, n: 1, left: Infinity, up: 0 })); this.arrange(); }
  /** Which pile of the shelf a piece belongs to. */
  pile(p) { const k = keyOf(p); return this.give.find((g) => keyOf(g.p) === k && (g.zone == null || g.zone === p.zone)) || this.give.find((g) => keyOf(g.p) === k); }
  /** Puts a piece of the hand on the board without a finger (a saved machine, help, the friend on the other iPad). */
  take(p) { const g = this.pile(p); if (!g || g.left <= 0) { if (!this.many) return false; } else g.left--; this.mine.push(p); return true; }
  put(p) { if (!this.take(p)) return false; this.changed(p); return true; }
  drop(p) { const i = this.mine.indexOf(p); if (i < 0) return; this.mine.splice(i, 1); const g = this.pile(p); if (g) { g.left++; g.up = 1; } }
  /** What the fingers hold goes back to where it was: the marbles are off. */
  letGo() {
    let any = false;
    for (const h of this.held.values()) { if (h.t) h.t.lift = 0; if (!h.moved) continue; any = true; if (h.old) this.mine.push(h.old); else if (h.g) h.g.left++; }
    this.held.clear(); this.st.hands = [];
    if (any) { this.st.lay(this.items); this.arrange(); }
  }
  /** All mine go back to the shelf. */
  back() { for (const p of [...this.mine]) this.drop(p); this.changed(null); this.ev('back'); }
  changed(p) { this.st.lay(this.items); if (p) this.st.land(p); this.arrange(); this.way(); }
  /** The whole way the marbles would take now, when that is to be seen. */
  way(more = null) {
    if (!this.live || this.st.running) return;
    const { paths } = run({ w: this.w, h: this.h, items: more ? [...this.items, more] : this.items, send: this.st.send, gap: this.st.gap }, { path: true }), out = [];
    paths.forEach((l) => { let x = -99, y = -99; for (const [a, b, , c] of l || []) if ((a - x) ** 2 + (b - y) ** 2 > 0.17 && out.length < 700) { out.push({ x: a, y: b, c: c === 'p' ? this.st.T.dots : HUE[c], a: 1 }); x = a; y = b; } });
    this.st.dots = out;
  }

  /* ---------- the shelf ---------- */
  arrange() {
    const st = this.st, V = st.view;
    if (!V) return;
    if (!this.give.length) { st.tray = null; return; }
    const { W, H, px, D, f, ex, ez } = V, up = st.up, room = st.room || {}, base = H - (room.under ?? (up ? H * 0.115 + 12 : 10)), y = Math.min(-0.62, st.front(base + 26)), K = (D + y) / (D - 0.62), s = f / (D - 0.62), roof = V.bottom + FRAME * px + 8, tall = Math.max(30, base - roof - 0.24 * s);
    const mid = (room.mid ?? 28) / 2; // (between the two halves of the shelf, when two play)
    const parts = this.zones ? this.zones.map((_, i) => i) : [null], x0 = room.x0 ?? (up ? 12 : 92), x1 = W - (room.x1 ?? (up ? 12 : 206)), list = [];
    const X = (sx) => ex + ((sx - W / 2) / s) * K, z = ez + (0.22 - (base - H / 2) / s) * K;
    for (const part of parts) {
      const l = this.give.filter((g) => part == null || g.zone === part), a = part == null ? x0 : x0 + ((x1 - x0) / parts.length) * part + (part ? mid : 0), b = part == null ? x1 : x0 + ((x1 - x0) / parts.length) * (part + 1) - (part < parts.length - 1 ? mid : 0);
      const gap = clamp((b - a) * 0.04, 12, 30), most = clamp((up ? 84 : 66) / s, 1, 1.9), big = l.map((g) => { const q = KINDS[g.p.k]; return Math.min(most, tall / (q.h * s)); });
      let wide = l.reduce((n, g, i) => n + Math.max(KINDS[g.p.k].w * big[i] * s, 44), 0) + gap * (l.length - 1);
      const fit = Math.min(1, (b - a) / wide);
      let x = (a + b) / 2 - (wide * fit) / 2;
      l.forEach((g, i) => {
        const q = KINDS[g.p.k], k = big[i] * fit, w = Math.max(q.w * k * s, 44 * fit), m = x + w / 2;
        list.push({ g, p: g.p, x: X(m), k, n: g.left === Infinity ? 1 : g.left, gone: g.left <= 0, lift: 0, big: 1, box: [m - Math.max(w, 60) / 2, base - Math.max(q.h * k * s + 20, 66), m + Math.max(w, 60) / 2, base + 12] });
        x += w + gap * fit;
      });
    }
    const old = new Map((st.tray?.list || []).map((q) => [q.g.key, q]));
    for (const q of list) { const o = old.get(q.g.key); if (o) q.glow = o.glow; }
    const plank = (a, b) => ({ x0: X(a), x1: X(b) });
    st.tray = { ...plank(x0 - 4, x1 + 4), y, z, K, list, planks: this.zones ? parts.map((i) => plank(x0 + ((x1 - x0) / parts.length) * i + (i ? mid - 6 : -4), x0 + ((x1 - x0) / parts.length) * (i + 1) - (i < parts.length - 1 ? mid - 6 : -4))) : null };
  }
  /** Lets a pile on the shelf glow (help: this piece). */
  glow(p) { for (const q of this.st.tray?.list || []) q.glow = !!p && keyOf(q.p) === keyOf(p) && q.g.left > 0; }

  /* ---------- the finger ---------- */
  at(e) { const r = this.pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  /** The piece on the board under a finger: exactly there, or else the nearest within half a square. */
  under(x, y) {
    let best = null, far = 0.5;
    for (const p of this.st.parts) {
      const q = p.it, s = sizeOf(q);
      if (p.gone) continue;
      if (covers(q, x, y) && q.k !== 'wall') return q;
      const dx = Math.max(q.x - x, 0, x - q.x - s.w), dy = Math.max(q.y - y, 0, y - q.y - s.h), d = Math.hypot(dx, dy);
      if (d < far && this.mine.includes(q)) { far = d; best = q; }
    }
    return best;
  }
  down(e) {
    if (!this.open || this.held.size > 5) return;
    const [sx, sy] = this.at(e), st = this.st;
    const t = st.tray?.list.find((q) => !q.gone && sx >= q.box[0] && sx <= q.box[2] && sy >= q.box[1] && sy <= q.box[3]);
    const [x, y] = st.board(sx, sy), q = t ? null : this.under(x, y);
    if (!t && !q) { this.ev('empty', null, x, y); return; }
    if (st.running && this.ev('stop?') === false) return;
    e.preventDefault?.();
    try { this.pad.setPointerCapture?.(e.pointerId); } catch {}
    const lift = e.pointerType === 'mouse' ? 0 : LIFT / st.view.px;
    if (t) { const s = KINDS[t.p.k]; this.held.set(e.pointerId, { p: { ...t.g.p, zone: t.g.zone }, g: t.g, t, sx, sy, gx: s.w / 2, gy: s.h / 2 + lift, moved: false, zone: t.g.zone }); st.snd.play('pick'); t.lift = 0.12; return; }
    const mine = this.mine.includes(q);
    this.held.set(e.pointerId, { p: q, q, mine, sx, sy, gx: x - q.x, gy: y - q.y + lift * 0.6, moved: false, zone: q.zone });
  }
  move(e) {
    const h = this.held.get(e.pointerId);
    if (!h) return;
    const [sx, sy] = this.at(e), st = this.st;
    h.px = sx; h.py = sy;
    if (!h.moved) {
      if (Math.hypot(sx - h.sx, sy - h.sy) < (e.pointerType === 'mouse' ? 5 : 11)) return;
      if (h.q && !h.mine) { if (!h.told) { h.told = true; this.wiggle(h.q); this.ev('fixed', h.q); } return; }
      h.moved = true;
      if (h.q) { // off the board, into the hand
        this.mine.splice(this.mine.indexOf(h.q), 1); h.old = { ...h.q }; h.p = { ...h.q };
        st.lay(this.items); st.snd.play('pick');
      } else { h.g.left--; this.arrange(); }
      this.glow(null); st.ghosts = [];
      h.x = h.q ? h.q.x : null;
      this.ev('pick', h.p);
      st.hands = [...this.held.values()].filter((o) => o.moved).map((o) => (o.hand ||= { p: o.p, x: 0, y: 0, k: 1, at: null, ok: false }));
    }
    this.drag(h);
  }
  /** Where would it go, with the finger there? */
  drag(h) {
    const st = this.st, [x, y] = st.board(h.px, h.py), s = sizeOf(h.p), X = x - h.gx, Y = y - h.gy, hand = h.hand;
    const [lo, hi] = this.site ? [this.site.y + 1.6, this.site.y + 6.4] : [0, this.h], over = x > -0.7 && y > lo - 0.9 && x < this.w + 0.7 && Y < hi - s.h + 0.95 && Y > lo - 1.3; // (site: a part of the tower that never ends, marble3-roll.js)
    let best = null, low = 9;
    if (over) {
      const cx = Math.round(X), cy = Math.round(Y);
      h.know ||= new Map();
      for (let b = cy - 1; b <= cy + 1; b++) for (let a = cx - 1; a <= cx + 1; a++) {
        const p = { ...h.p, x: a, y: b }, d = Math.hypot(a - X, b - Y);
        if (d > 1.5 || !this.allowed(p, h.zone)) continue;
        const key = a + b * 64 + (h.p.r || 0) * 4096;
        if (!h.know.has(key)) h.know.set(key, this.meets(p));
        const hit = h.know.get(key), v = d - (hit ? 0.45 : 0);
        if (v < low) { low = v; best = { x: a, y: b, hit }; }
      }
    }
    const was = hand.at;
    hand.p = h.p; hand.tx = best ? best.x : X; hand.ty = best ? best.y : Y; hand.at = best; hand.ok = !!best; hand.hit = !!best?.hit;
    if (h.x == null) { hand.x = X; hand.y = Y; h.x = 0; }
    if (best && (!was || was.x !== best.x || was.y !== best.y)) {
      if (best.hit && !was?.hit) st.snd.play('turn');
      hand.dots = dotsOf({ ...h.p, x: best.x, y: best.y });
      if (this.live) this.way({ ...h.p, x: best.x, y: best.y });
    } else if (!best) hand.dots = null;
  }
  allowed(p, zone) { if (!fits(this.items, p, null, this.w, this.h)) return false; if (this.zones && zone != null) { const [a, b] = this.zones[zone], s = sizeOf(p); if (p.x < a || p.x + s.w > b) return false; } return true; }
  /** Would a marble come along there? (With many marbles the first few of each start will do.) */
  meets(p) {
    const m = new Machine({ w: this.w, h: this.h, items: [...this.items.map((q) => (q.send?.length > 2 ? { ...q, send: q.send.slice(0, 2) } : q)), p], send: this.st.send, gap: this.st.gap }), q = m.parts[m.parts.length - 1];
    let hit = false;
    const ev = (n, o) => { if (o === q) hit = true; };
    while (!hit && !m.over && m.t < 40) m.step(ev);
    return hit;
  }
  up(e, lost = false) {
    const h = this.held.get(e.pointerId), st = this.st;
    if (!h) return;
    this.held.delete(e.pointerId);
    if (!h.moved) { if (!lost) this.tap(h); if (h.t) h.t.lift = 0; return; }
    st.hands = [...this.held.values()].filter((o) => o.moved).map((o) => o.hand);
    const at = h.hand?.at;
    if (at && !lost) {
      const p = { ...h.p, x: at.x, y: at.y };
      if (p.zone == null) delete p.zone;
      this.mine.push(p); this.changed(p); st.snd.play('snap'); this.ev('put', p, !!h.old);
      return;
    }
    if (h.old && lost) { this.mine.push(h.old); this.changed(h.old); return; }
    // not on the board: back to the shelf
    const g = h.g || this.pile(h.p);
    if (g) { g.left++; g.up = 1; }
    st.snd.play('back'); this.changed(null); this.ev('off', h.p);
  }
  /** A short tap turns a piece round. */
  tap(h) {
    const st = this.st, p = h.p, n = KINDS[p.k].turns;
    if (h.q && !h.mine) { this.wiggle(h.q); this.ev('fixed', h.q); return; }
    if (h.q && this.ev('touch', h.q)) return; // (building: a tap on the start, or on something with a colour)
    if (n < 2 || !this.turnable) { if (h.q) this.wiggle(h.q); st.snd.play('no'); this.ev('tap', p); return; }
    if (h.g) { h.g.p.r = ((h.g.p.r || 0) + 1) % n; h.g.up = 0.6; st.snd.play('turn'); this.ev('tap', p, true); return; }
    p.r = ((p.r || 0) + 1) % n;
    this.changed(p); st.snd.play('turn'); this.ev('turn', p);
  }
  wiggle(q) { const p = this.st.part(q); if (p) { p.shake = 1; this.st.snd.play('hold'); } }

  /** Once every picture: pieces glide to where they click, and hop back onto the shelf. */
  frame(dt) {
    const st = this.st, k = 1 - Math.exp(-dt * 26);
    for (const h of st.hands || []) { h.x += (h.tx - h.x) * k; h.y += (h.ty - h.y) * k; }
    for (const q of st.tray?.list || []) { const g = q.g; g.up = Math.max(0, g.up - dt * 3.2); q.lift = Math.sin(g.up * Math.PI) * 0.3 + (this.held.size && [...this.held.values()].some((h) => h.t?.g === g && !h.moved) ? 0.12 : 0); q.n = g.left === Infinity ? 1 : g.left; q.gone = g.left <= 0; }
    for (const p of st.parts) if (p.shake) p.shake = Math.max(0, p.shake - dt * 3);
    st.busy = this.held.size > 0 || (st.tray?.list || []).some((q) => q.g.up > 0 || q.glow) || st.ghosts.length > 0 || st.parts.some((p) => p.shake > 0 || st.t - (p.put ?? -9) < 0.5);
  }
}
export { onBoard };
