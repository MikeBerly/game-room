/*
 * marble3-save.js — what a player of the Marble Run has: stars and crowns, their marble, machines, how far the tower went.
 *
 * On the iPad (through store.js):
 *   marble3.{id}   s { [puzzle]: bits }      1 done; 2, 4, 8 with one, two, all three stars in one go; 16 the crown
 *                  fix { [machine]: 1 }      Fix it: mended
 *                  two { [machine]: 1 }      built together
 *                  builds { [id]: { name, place, on, give?, send, stars?, at, gone? } }     on: marble3-text.js
 *                  (progress.js keeps a copy of these four)
 *                  best, day, pair           how far a marble came in Keep it rolling: { wait, slow, fast } in metres
 *                  ball, met, way, tab, …    stay on this iPad
 *   marble.{id}    the first Marble Run's: { done: { [puzzle]: 1 + stars }, builds, skin }. Its stars count too
 * Shared with the family's other iPads:
 *   marble3-{id}   best, day: the better of two copies counts. The others' flags in the tower come from here
 */
import { dayKey } from './roll-tracks.js';
import { MARBLES3, OLD_SKINS, marbleById } from './marble3-balls.js';

export const DONE = 1, STAR1 = 2, STAR2 = 4, STAR3 = 8, CROWN = 16;
/** Keep it rolling: how fast it goes. */
export const WAYS3 = {
  wait: { name: 'It waits', em: '🐢', say: 'The marble waits for you. Take your time!' },
  slow: { name: 'Steady', em: '🙂', say: 'Steady. Be ready before the marble comes!' },
  fast: { name: 'Fast', em: '😎', say: 'Fast! Quick, quick!' },
};
const EVERY = 90e3, WAY = Object.keys(WAYS3); // (not more often than that, unless there is a new best)

export function marbleBook({ kid, device, live = null, others = () => [], onCleanup = () => {}, changed = () => {}, puzzles = [] }) {
  const KEY = `marble3.${kid.id}`, OLD = `marble.${kid.id}`, BK = `marble3-${kid.id}`, shared = !!live?.shared;
  const saved = { s: {}, fix: {}, two: {}, builds: {}, best: {}, ...(device.get(KEY) || {}) };
  let heard = false, waiting = false, sentAt = -1e12, last = '', old = device.get(OLD) || {};

  const book = {
    saved, sibs: {},
    /* ---------- stars ---------- */
    bits: (id) => saved.s[id] || 0,
    done: (id) => !!(saved.s[id] & DONE),
    crown: (id) => !!(saved.s[id] & CROWN),
    starsOf: (id) => [STAR1, STAR2, STAR3].filter((b) => (saved.s[id] || 0) & b).length,
    get stars() { return puzzles.reduce((n, p) => n + book.starsOf(p.id), 0); },
    get solved() { return puzzles.filter((p) => book.done(p.id)).length; },
    get crowns() { return puzzles.filter((p) => book.crown(p.id)).length; },
    get fixed() { return Object.keys(saved.fix).length; },
    get pairs() { return Object.keys(saved.two).length; },
    get oldStars() { return Object.values(old.done || {}).reduce((n, v) => n + Math.max(0, v - 1), 0); },
    /** Everything that counts for a new marble. */
    get total() { return book.stars + book.crowns + book.fixed + book.pairs + book.oldStars; },
    /** A puzzle is done, with so many stars and so many pieces. Returns the bits that are new, and the marbles that it opened. */
    win(id, stars, crown) {
      const was = saved.s[id] || 0, bits = DONE | (stars > 0 ? STAR1 : 0) | (stars > 1 ? STAR2 : 0) | (stars > 2 ? STAR3 : 0) | (crown ? CROWN : 0), before = book.total;
      saved.s = { ...saved.s, [id]: was | bits };
      book.keep();
      return { fresh: bits & ~was, marbles: MARBLES3.filter((m) => m.need > before && m.need <= book.total) };
    },
    /** One more machine mended ('fix') or built together ('two'). */
    mended(id, what = 'fix') { const before = book.total; if (saved[what][id]) return []; saved[what] = { ...saved[what], [id]: 1 }; book.keep(); return MARBLES3.filter((m) => m.need > before && m.need <= book.total); },
    /* ---------- my marble ---------- */
    openBall: (m) => m.need <= book.total,
    get ball() { const m = marbleById[saved.ball ?? OLD_SKINS[old.skin || '']]; return m && book.openBall(m) ? m.id : 'mine'; },
    set ball(id) { saved.ball = id; book.keep(); },
    get next() { return MARBLES3.find((m) => m.need > book.total) || null; },
    /* ---------- machines ---------- */
    get builds() { return Object.entries(saved.builds).filter(([, b]) => !b.gone).map(([id, b]) => ({ id, ...b })).sort((a, b) => b.at - a.at); },
    build(id, b) { saved.builds = { ...saved.builds, [id]: { ...b, at: Date.now() } }; book.keep(); },
    unbuild(id) { saved.builds = { ...saved.builds, [id]: { gone: 1, at: Date.now() } }; book.keep(); },
    get oldBuilds() { return Object.values(old.builds || {}).filter((b) => !b.gone).length; },
    /* ---------- keep it rolling ---------- */
    get way() { return WAYS3[saved.way] ? saved.way : 'slow'; },
    set way(w) { saved.way = w; book.keep(); },
    best: (way = book.way) => saved.best[way] || 0,
    today(way = book.way) { return saved.day?.date === dayKey() ? saved.day[way] || 0 : 0; },
    /** How far the others came, furthest first: [{ id, name, m }]. (day: in today's tower) */
    others(way = book.way, day = false) { const now = dayKey(); return Object.entries(book.sibs).map(([id, s]) => ({ id, name: s.name, m: Math.round((day ? (s.day?.date === now ? s.day[way] : 0) : s.best?.[way]) || 0) })).filter((q) => q.m > 0).sort((a, b) => b.m - a.m); },
    /** A tower is over. */
    rolled({ way, m, day = false }) {
      const was = book.best(way), wasDay = book.today(way);
      let best = false, dayBest = false;
      saved.runs = (saved.runs || 0) + 1;
      if (m > was) { saved.best = { ...saved.best, [way]: m }; best = true; }
      if (day && m > wasDay) { const now = dayKey(); saved.day = { ...(saved.day?.date === now ? saved.day : {}), date: now, [way]: m }; dayBest = true; }
      book.keep(); if (best || dayBest) book.backup(true);
      return { best, was, dayBest, wasDay };
    },
    /** Saves on this iPad. (progress.js may have written more in the meantime: nothing of it gets lost.) */
    keep() {
      const now = device.get(KEY) || {}, s = { ...(now.s || {}) };
      for (const [k, v] of Object.entries(saved.s)) s[k] = (s[k] || 0) | v;
      const builds = { ...(now.builds || {}) };
      for (const [k, v] of Object.entries(saved.builds)) if (!builds[k] || (v.at || 0) >= (builds[k].at || 0)) builds[k] = v;
      Object.assign(saved, { s, builds, fix: { ...(now.fix || {}), ...saved.fix }, two: { ...(now.two || {}), ...saved.two } });
      device.set(KEY, saved);
    },
    refresh() { old = device.get(OLD) || {}; const now = device.get(KEY); if (now) { for (const k of ['s', 'fix', 'two', 'builds']) saved[k] = { ...(now[k] || {}) }; } },
    backup(now = false) {
      if (!shared) return;
      if (!heard) { waiting = true; return; }
      if (!now && Date.now() - sentAt < EVERY) { waiting = true; return; }
      const v = pack(), key = JSON.stringify({ ...v, at: 0 });
      waiting = false;
      if (key === last || (!v.best && !v.day)) return;
      last = key; sentAt = Date.now();
      live.update(BK, v).catch(() => { last = ''; });
    },
  };
  // (joined with what is there: an empty { } would wipe it, and yesterday's distance must not stay beside today's)
  const pack = () => ({ ...(Object.keys(saved.best).length ? { best: saved.best } : {}), ...(saved.day ? { day: { date: saved.day.date, ...Object.fromEntries(WAY.map((w) => [w, saved.day[w] || 0])) } } : {}), at: Date.now() });
  /** Joins what the other iPads know with this one: nothing gets less. */
  function absorb(rec) {
    let more = false, less = false;
    for (const w of WAY) { const b = rec.best?.[w]; if (typeof b === 'number' && b > (saved.best[w] || 0)) { saved.best = { ...saved.best, [w]: b }; more = true; } if ((saved.best[w] || 0) > (b || 0)) less = true; }
    const d = rec.day, now = dayKey();
    if (d?.date === now) { const own = saved.day?.date === now ? { ...saved.day } : { date: now }; for (const w of WAY) { if ((d[w] || 0) > (own[w] || 0)) { own[w] = d[w]; more = true; } else if ((own[w] || 0) > (d[w] || 0)) less = true; } saved.day = own; } else if (saved.day?.date === now) less = true;
    return { more, less };
  }
  if (shared) {
    const listen = (name, f) => { const stop = live.watch(name, f, () => {}); onCleanup(() => stop?.()); };
    listen(BK, (rec) => { heard = true; const { more, less } = absorb(rec || {}); if (more) { book.keep(); changed(); } if (less || waiting) book.backup(true); });
    for (const o of others(kid)) listen(`marble3-${o.id}`, (rec) => { const s = { name: o.name, best: rec?.best || {}, day: rec?.day || null }, was = JSON.stringify(book.sibs[o.id] || null); if (JSON.stringify(s) === was) return; book.sibs[o.id] = s; changed(); });
    onCleanup(() => { if (waiting) book.backup(true); });
  }
  return book;
}
