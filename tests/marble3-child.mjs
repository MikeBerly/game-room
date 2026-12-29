// Pretend children for the Marble Run. They look, choose a piece and a place that seems good, are a square off now and then, and
// need time for it. How well they get on says whether a puzzle or the tower is fair (marble3-fair.test.mjs).
//   puzzler(def, { seed, most, think, wantStars, fuzzy })   def: { items, give, send, stars }; how often do they press Go?
//   climber({ seed, way, see, move, right, slip, most })     plays Keep it rolling, returns the tower
import { KINDS, Machine, fits, touches } from '../marble3-sim.js';
import { Tower, TW, ZONE } from '../marble3-tower.js';
import { spots } from '../marble3-solve.js';
export function rngOf(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** One run, with what the child sees: the way through the air, how near a marble came to its bucket, the stars. */
function see(items, send, stars) {
  const m = new Machine({ items, send, tired: 20 }), air = [], got = new Set(), cups = items.filter((p) => p.k === 'cup'); let n = 0, near = 0;
  const best = [];
  while (!m.over && m.t < 25) {
    m.step();
    if (++n % 4) continue;
    for (const q of m.marbles) {
      if (q.state === 'air') air.push(q.x, q.y, q.vy);
      if (q.state === 'air' || q.state === 'ride') stars.forEach((s, i) => { if (!got.has(i) && touches(q, s)) got.add(i); });
      if (q.state === 'cup') { best[q.i] = 0; continue; }
      if (q.state !== 'air') continue;
      const c = cups.filter((u) => !u.c || u.c === q.c); let d = 9; for (const u of c.length ? c : cups) d = Math.min(d, Math.hypot(q.x - u.x - 1, (q.y - u.y) * 0.8)); best[q.i] = Math.min(best[q.i] ?? 9, d);
    }
  }
  near = best.reduce((a, b) => a + b, 0) / Math.max(1, best.length);
  return { won: m.won, air, got: got.size, near, t: m.t, m };
}
/** think: how many places they imagine before they put a piece down. */
export function puzzler(def, { seed = 1, most = 40, think = 7, wantStars = false, fuzzy = 1.1 } = {}) {
  const rnd = rngOf(seed), pick = (l) => l[(rnd() * l.length) | 0], { items, give, send, stars } = def, hand = give.map((g) => ({ ...g })); let mine = [], tries = 0, first = null, now = see(items, send, stars);
  const value = (r) => -r.near + (r.won ? 3 : 0) + (wantStars ? r.got * 1.6 : r.got * 0.3) + (rnd() - 0.5) * fuzzy;
  while (tries < most) {
    // one more piece, or one off again
    const left = hand.filter((g) => !g.used);
    if (left.length && !(mine.length && rnd() < 0.12)) {
      let best = null;
      for (let i = 0; i < think; i++) {
        const g = pick(left), r = (rnd() * KINDS[g.k].turns) | 0, l = [...spots({ ...g, x: 0, y: 0, r }, now.air, 12, 8, [...items, ...mine].filter((p) => p.k === 'door'))]; if (!l.length) continue;
        const s = pick(l), p = { k: g.k, ...(g.c ? { c: g.c } : {}), x: s % 64, y: s >> 6, r }; if (!fits([...items, ...mine], p)) continue;
        const v = value(see([...items, ...mine, p], send, stars)); if (!best || v > best.v) best = { v, p, g };
      }
      if (best) { best.g.used = true; mine.push(Object.assign(best.p, { g: best.g })); }
    } else if (mine.length) { const p = rnd() < 0.6 ? mine[mine.length - 1] : pick(mine); p.g.used = false; mine = mine.filter((q) => q !== p); now = see([...items, ...mine], send, stars); continue; }
    tries++;
    now = see([...items, ...mine], send, stars);
    if (now.won) { first ??= tries; if (!wantStars || now.got === stars.length) return { tries, first, pieces: mine.length, stars: now.got }; }
    // it didn't work, and nothing is left: some of them come off
    if (!hand.some((g) => !g.used) || rnd() < 0.3) { const n = 1 + ((rnd() * 1.7) | 0); for (let i = 0; i < n && mine.length; i++) { const p = rnd() < 0.5 ? mine[mine.length - 1] : pick(mine); p.g.used = false; mine = mine.filter((q) => q !== p); } now = see([...items, ...mine], send, stars); }
  }
  return { tries: most, first: first ?? most, pieces: mine.length, stars: 0, gave: true };
}
const mid = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1], avg = (l) => l.reduce((a, b) => a + b, 0) / l.length;
export function hard(def, n = 10) {
  const a = [], b = []; for (let i = 0; i < n; i++) { a.push(puzzler(def, { seed: 100 + i, most: 30 }).tries); b.push(puzzler(def, { seed: 500 + i, most: 45, wantStars: true, think: 9 }).tries); }
  return { win: +avg(a).toFixed(1), stars: +avg(b).toFixed(1), mid: mid(a), midS: mid(b) };
}

/* ---------- the tower ---------- */
/** see: seconds to look and decide, move: seconds for one drag, right: how often she knows a place that works; slip: one square off */
export function climber({ seed, way, see = 1.6, move = 1.5, right = 0.55, slip = 0.12, most = 900 }) {
  const t = new Tower({ seed, way }), rnd = rngOf(seed * 977 + 13); let busy = see + 0.8, mine = null, at = null, tries = 0;
  while (!t.over && t.t < most) {
    const site = t.site;
    if (site !== at) { at = site; busy = Math.max(busy, see * (0.7 + rnd() * 0.6)); mine = null; tries = 0; }
    busy -= 1 / 30;
    if (site && busy <= 0) {
      if (mine && t.take(mine, site)) { mine = null; busy = 0.5; } else {
        // a place that works, or some place
        let p = null;
        if (rnd() < right + tries * 0.1) p = { ...site.best }; else { const g = site.give[Math.floor(rnd() * 3)], K = KINDS[g.k]; for (let i = 0; i < 30 && !p; i++) { const q = { k: g.k, r: Math.floor(rnd() * K.turns), x: Math.floor(rnd() * (TW - K.w + 1)), y: site.y + ZONE[0] + Math.floor(rnd() * (4 - K.h)) }; if (t.free(site, q)) p = q; } }
        if (p && rnd() < slip) p.x += rnd() < 0.5 ? 1 : -1;
        if (p && t.free(site, p)) { mine = p; t.put(p, site); } tries++; busy = move * (0.7 + rnd() * 0.7);
      }
    }
    t.step(1 / 30);
  }
  return t;
}
