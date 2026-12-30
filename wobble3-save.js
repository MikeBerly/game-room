/*
 * wobble3-save.js — what a player of the Wobble Bridge has: stars and crowns, hats and planks, how many they piled up.
 *
 * On the iPad (through store.js):
 *   wobble3.{id}   s { [bridge]: bits }      1 everybody across, 2 nobody got wet, 4 the star, 8 the crown (all that in one
 *                                            go, and it never creaked). An expert bridge has an x at the end: garden1x
 *                  two { [bridge]: 1 }       crossed together with somebody
 *                  num { n, step }           the number bridge: how many are done, how hard it is now
 *                  (progress.js keeps a copy of these three)
 *                  best, day                 Pile them up: { wait, slow, fast }: how many
 *                  who, hat, plank, way, tab, …    stay on this iPad
 *   wobble.{id}    the first Wobble Bridge's: { stars: { [level]: 1-3 }, hat, plank }. Its stars count too
 * Shared with the family's other iPads:
 *   wobble3-{id}   best, day: the better of two copies counts. The others' flags beside the pile come from here
 */
import { dayKey } from './roll-tracks.js';
import { HATS, PLANKS, hatById, plankById } from './wobble3-looks.js';

export const DONE = 1, DRY = 2, STAR = 4, CROWN = 8;
/** Pile them up: how fast they come. */
export const WAYS = {
  wait: { name: 'It waits', em: '🐢', say: 'The balloon waits for you. Take your time!' },
  slow: { name: 'Steady', em: '🙂', say: 'Steady. Choose where they land!' },
  fast: { name: 'Fast', em: '😎', say: 'Fast! Quick, quick!' },
};
const EVERY = 90e3, WAY = Object.keys(WAYS);

export function wobbleBook({ kid, device, live = null, others = () => [], onCleanup = () => {}, changed = () => {}, levels = [], expert = [] }) {
  const KEY = `wobble3.${kid.id}`, OLD = `wobble.${kid.id}`, BK = `wobble3-${kid.id}`, shared = !!live?.shared;
  const saved = { s: {}, two: {}, num: {}, best: {}, ...(device.get(KEY) || {}) };
  let heard = false, waiting = false, sentAt = -1e12, last = '', old = device.get(OLD) || {};

  const bitsN = (v) => [DONE, DRY, STAR].filter((b) => v & b).length;
  const won = (before) => [...HATS, ...PLANKS].filter((q) => q.need > before && q.need <= book.total);
  const book = {
    saved, sibs: {},
    bits: (id) => saved.s[id] || 0,
    done: (id) => !!(saved.s[id] & DONE),
    crown: (id) => !!(saved.s[id] & CROWN),
    starsOf: (id) => bitsN(saved.s[id] || 0),
    get stars() { return levels.reduce((n, p) => n + book.starsOf(p.id), 0); },
    get solved() { return levels.filter((p) => book.done(p.id)).length; },
    get crowns() { return levels.filter((p) => book.crown(p.id)).length; },
    /** The same for the expert bridges. */
    get hardStars() { return expert.reduce((n, p) => n + book.starsOf(p.id), 0); },
    get hardCrowns() { return expert.filter((p) => book.crown(p.id)).length; },
    get pairs() { return Object.keys(saved.two).length; },
    get numbers() { return saved.num.n || 0; },
    get oldStars() { return Object.values(old.stars || {}).reduce((n, v) => n + (v || 0), 0); },
    /** Everything that counts for a new hat or new planks. */
    get total() { return book.stars + book.crowns + book.hardStars + book.hardCrowns + book.pairs + Math.min(90, book.numbers) + book.oldStars; },
    /** A bridge is crossed: got = [across, dry, star], and the crown. Returns the bits that are new, and what it opened. */
    win(id, got, crown) {
      const was = saved.s[id] || 0, bits = DONE | (got[1] ? DRY : 0) | (got[2] ? STAR : 0) | (crown ? CROWN : 0), before = book.total;
      saved.s = { ...saved.s, [id]: was | bits }; book.keep();
      return { fresh: bits & ~was, news: won(before) };
    },
    pair(id) { const before = book.total; if (saved.two[id]) return []; saved.two = { ...saved.two, [id]: 1 }; book.keep(); return won(before); },
    number(step) { const before = book.total; saved.num = { n: (saved.num.n || 0) + 1, step }; book.keep(); return won(before); },
    set step(step) { saved.num = { n: saved.num.n || 0, step }; book.keep(); },
    get step() { return saved.num.step || 0; },
    /* ---------- hats and planks ---------- */
    has: (q) => q.need <= book.total,
    get hat() { const h = hatById[saved.hat ?? old.hat ?? '']; return h && book.has(h) ? h.id : ''; },
    set hat(id) { saved.hat = id; book.keep(); },
    get plank() { const p = plankById[saved.plank ?? old.plank ?? 'wood']; return p && book.has(p) ? p.id : 'wood'; },
    set plank(id) { saved.plank = id; book.keep(); },
    get next() { return [...HATS, ...PLANKS].filter((q) => !book.has(q)).sort((a, b) => a.need - b.need)[0] || null; },
    /* ---------- pile them up ---------- */
    get way() { return WAYS[saved.way] ? saved.way : 'slow'; },
    set way(w) { saved.way = w; book.keep(); },
    best: (way = book.way) => saved.best[way] || 0,
    today(way = book.way) { return saved.day?.date === dayKey() ? saved.day[way] || 0 : 0; },
    /** How many the others piled up, most first: [{ id, name, m }]. (day: in today's pile) */
    others(way = book.way, day = false) { const now = dayKey(); return Object.entries(book.sibs).map(([id, s]) => ({ id, name: s.name, m: Math.round((day ? (s.day?.date === now ? s.day[way] : 0) : s.best?.[way]) || 0) })).filter((q) => q.m > 0).sort((a, b) => b.m - a.m); },
    piled({ way, m, day = false }) {
      const was = book.best(way), wasDay = book.today(way);
      let best = false, dayBest = false;
      if (m > was) { saved.best = { ...saved.best, [way]: m }; best = true; }
      if (day && m > wasDay) { const now = dayKey(); saved.day = { ...(saved.day?.date === now ? saved.day : {}), date: now, [way]: m }; dayBest = true; }
      book.keep(); if (best || dayBest) book.backup(true);
      return { best, was, dayBest, wasDay };
    },
    /** Saves on this iPad. (progress.js may have written more in the meantime: nothing of it gets lost.) */
    keep() {
      const now = device.get(KEY) || {}, s = { ...(now.s || {}) };
      for (const [k, v] of Object.entries(saved.s)) s[k] = (s[k] || 0) | v;
      const num = { ...saved.num }; if ((now.num?.n || 0) > (num.n || 0)) Object.assign(num, now.num);
      Object.assign(saved, { s, num, two: { ...(now.two || {}), ...saved.two } });
      device.set(KEY, saved);
    },
    refresh() { old = device.get(OLD) || {}; const now = device.get(KEY); if (now) for (const k of ['s', 'two', 'num']) saved[k] = { ...(now[k] || {}) }; },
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
  // (joined with what is there: an empty { } would wipe it, and yesterday's number must not stay beside today's)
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
    for (const o of others(kid)) listen(`wobble3-${o.id}`, (rec) => { const s = { name: o.name, best: rec?.best || {}, day: rec?.day || null }, was = JSON.stringify(book.sibs[o.id] || null); if (JSON.stringify(s) === was) return; book.sibs[o.id] = s; changed(); });
    onCleanup(() => { if (waiting) book.backup(true); });
  }
  return book;
}
