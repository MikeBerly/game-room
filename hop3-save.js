/*
 * hop3-save.js — what a player of Fruit Hop has: distances, coins, stars, their runner, their basket, their "Ow!".
 *
 * On the iPad (through store.js):
 *   hop.{id}    best {easy, fast} (metres), berries (coins: never spent, they open runners and fruit), far, runs, basket (as
 *               emoji), ow, owData, mode, mute, picked: as the first Fruit Hop saved them, which still runs on iPads without
 *               3D. New: way ('help' | 'easy' | 'fast'), run3 (the runner), day { date, easy, fast }, quiet (no music), two
 *   hop3.{id}   { [order id]: bits }  1 brought, 2 without a bump, 4 the golden apple, 8 all three at once and Fast. (progress.js
 *               keeps a copy)
 * Shared with the family's other iPads:
 *   hop-{id}    best, berries, far, runs, day, picks: the better of two copies counts. The others' flags come from here
 *   hopow-{id}  the recording. (It is big, so it is written only when it changes, and only its own player reads it)
 */
import { FRUITS } from './hop3-fruit.js';
import { RUNNERS, runnerById } from './hop3-runners.js';
import { LEVELS } from './hop3-orders.js';
import { NUMBERS } from './hop3-numbers.js';
import { dayKey } from './roll-tracks.js';

const ALL = [...LEVELS, ...NUMBERS];
export const DONE = 1, CLEAN = 2, GOLD = 4, CROWN = 8;
export const WAYS3 = {
  help: { name: 'Help me', em: '🤝', say: 'I help you! When you don\u2019t tap, your runner hops by itself.' },
  easy: { name: 'Easy', em: '🙂', say: 'Easy. Tap to hop on the fruit!' },
  fast: { name: 'Fast', em: '😎', say: 'Fast! Ready?' },
};
const NUMS = ['berries', 'far', 'runs'], EVERY = 90e3; // (not more often than that, unless there is a new best)

export function hopBook({ kid, device, live = null, others = () => [], hero = null, onCleanup = () => {}, changed = () => {} }) {
  const KEY = `hop.${kid.id}`, STARS = `hop3.${kid.id}`, BK = `hop-${kid.id}`, OW = `hopow-${kid.id}`, shared = !!live?.shared;
  const saved = Object.assign({ best: {}, berries: 0, far: 0, runs: 0, runner: 'pip', ow: 'cartoon', owData: null, mode: 'easy', mute: false }, device.get(KEY) || {});
  const picture = () => !!hero && hero.of(kid.id).kind !== 'emoji';
  let stars = device.get(STARS) || {}, heard = false, waiting = false, sentAt = -1e12, moved = false, last = '';

  const book = {
    saved, sibs: {},
    get way() { return WAYS3[saved.way] ? saved.way : saved.mode === 'fast' ? 'fast' : 'easy'; },
    set way(w) { saved.way = w; if (w !== 'help') saved.mode = w; book.keep(); },
    /* ---------- stars ---------- */
    bits: (id) => stars[id] || 0,
    has: (id, bit = DONE) => ((stars[id] || 0) & bit) > 0,
    starsOf: (id) => [DONE, CLEAN, GOLD].filter((b) => (stars[id] || 0) & b).length,
    get stars() { return ALL.reduce((n, l) => n + book.starsOf(l.id), 0); },
    get brought() { return ALL.filter((l) => book.has(l.id)).length; },
    get crowns() { return ALL.filter((l) => book.has(l.id, CROWN)).length; },
    /** Returns the bits that are new. */
    star(id, bits) {
      stars = device.get(STARS) || stars;
      const was = stars[id] || 0, fresh = bits & ~was;
      if (fresh) { stars = { ...stars, [id]: was | bits }; device.set(STARS, stars); }
      return fresh;
    },
    /* ---------- what can be chosen ---------- */
    openFruit: (f) => !f.need || saved.berries >= f.need,
    openRunner: (r) => (r.order ? book.has(r.order) : !r.need || saved.berries >= r.need),
    get runner() { const r = runnerById[saved.run3]; return r && book.openRunner(r) ? r.id : picture() ? 'me' : runnerById[saved.runner] && saved.runner !== 'me' && book.openRunner(runnerById[saved.runner]) ? saved.runner : 'pip'; },
    set runner(id) { saved.run3 = id; saved.picked = true; if (['me', 'pip', 'kiwi', 'sprout', 'bea', 'rocky'].includes(id)) saved.runner = id; saved.metMe = true; book.keep(); book.backup(true); },
    /** Ids of the fruit in the basket: two at least. */
    get basket() { const l = FRUITS.filter((f) => (saved.basket || []).includes(f.em) && book.openFruit(f)); return (l.length < 2 ? FRUITS.filter((f) => !f.need) : l).map((f) => f.id); },
    set basket(ids) { saved.basket = FRUITS.filter((f) => ids.includes(f.id)).map((f) => f.em); saved.picked = true; book.keep(); book.backup(true); },
    /* ---------- how far ---------- */
    best: (way = book.way) => saved.best[way] || 0,
    today(way = book.way) { const d = saved.day; return d?.date === dayKey() ? d[way] || 0 : 0; },
    /** How far the others came, furthest first: [{ id, name, m }]. (day: on today's road) */
    others(way = book.way, day = false) { const now = dayKey(); return Object.entries(book.sibs).map(([id, s]) => ({ id, name: s.name, m: Math.round((day ? (s.day?.date === now ? s.day[way] : 0) : s.best?.[way]) || 0) })).filter((q) => q.m > 0).sort((a, b) => b.m - a.m); },
    /** A run is over. Returns { best, was, opened: [runners and fruit that the coins opened] }. */
    ran({ way, m, coins, day = false }) {
      const was = book.best(way), closed = [...RUNNERS, ...FRUITS].filter((q) => q.need && saved.berries < q.need), wasDay = book.today(way);
      saved.berries += coins; saved.runs++;
      let best = false, dayBest = false;
      if (way !== 'help') {
        saved.far = Math.max(saved.far, m);
        if (m > was) { saved.best = { ...saved.best, [way]: m }; best = true; }
        if (day && m > wasDay) { const now = dayKey(); saved.day = { ...(saved.day?.date === now ? saved.day : {}), date: now, [way]: m }; dayBest = true; }
      }
      const opened = closed.filter((q) => saved.berries >= q.need);
      // new fruit go into the basket straight away
      for (const f of opened) if (f.em && saved.basket && !saved.basket.includes(f.em) && FRUITS.includes(f)) saved.basket.push(f.em);
      book.keep(); book.backup(best || dayBest);
      return { best, was, dayBest, wasDay, opened };
    },
    earn(coins) { const closed = [...RUNNERS, ...FRUITS].filter((q) => q.need && saved.berries < q.need); saved.berries += coins; book.keep(); book.backup(); return closed.filter((q) => saved.berries >= q.need); },
    setOw(url) { saved.owData = url; saved.ow = 'mine'; book.keep(); if (shared) live.reset(OW, { data: url, at: Date.now() }).catch(() => {}); },
    /** Saves on this iPad. (When it is full, without the recording.) */
    keep() { if (!device.set(KEY, saved)) { const d = saved.owData; saved.owData = null; device.set(KEY, saved); saved.owData = d; } },
    /** Sends a copy: at once when it matters, otherwise now and then. */
    backup(now = false) {
      if (!shared) return;
      if (!heard) { waiting = true; return; }
      if (!now && Date.now() - sentAt < EVERY) { waiting = true; return; }
      const v = pack(), key = JSON.stringify({ ...v, at: 0 });
      waiting = false;
      if (key === last) return;
      last = key; sentAt = Date.now();
      live.update(BK, v).catch(() => { last = ''; });
    },
    refresh() { stars = device.get(STARS) || {}; },
  };
  // (it is joined with what is there: an empty { } would wipe it, and yesterday's distance must not stay beside today's)
  const pack = () => ({ ...(Object.keys(saved.best).length ? { best: saved.best } : {}), berries: saved.berries, far: saved.far, runs: saved.runs, ...(saved.day ? { day: { date: saved.day.date, easy: saved.day.easy || 0, fast: saved.day.fast || 0 } } : {}), picks: { runner: saved.runner, basket: saved.basket || [], ow: saved.ow, ...(saved.run3 ? { run3: saved.run3 } : {}) }, at: Date.now() });
  /** Joins what the other iPads know with this one: nothing gets less. */
  function absorb(rec) {
    let more = false, less = false;
    for (const w of ['easy', 'fast']) { const b = rec.best?.[w]; if (typeof b === 'number' && b > (saved.best[w] || 0)) { saved.best = { ...saved.best, [w]: b }; more = true; } if ((saved.best[w] || 0) > (rec.best?.[w] || 0)) less = true; }
    for (const f of NUMS) { if ((rec[f] || 0) > saved[f]) { saved[f] = rec[f]; more = true; } if (saved[f] > (rec[f] || 0)) less = true; }
    const d = rec.day, now = dayKey();
    if (d?.date === now) { const own = saved.day?.date === now ? saved.day : { date: now }; for (const w of ['easy', 'fast']) { if ((d[w] || 0) > (own[w] || 0)) { own[w] = d[w]; more = true; } else if ((own[w] || 0) > (d[w] || 0)) less = true; } saved.day = own; } else if (saved.day?.date === now) less = true;
    if (rec.picks && !saved.picked) { Object.assign(saved, { runner: rec.picks.runner || 'pip', basket: rec.picks.basket?.length ? rec.picks.basket : saved.basket, ow: rec.picks.ow || 'cartoon', ...(rec.picks.run3 ? { run3: rec.picks.run3 } : {}) }); saved.picked = more = true; }
    return { more, less };
  }
  if (shared) {
    const listen = (name, f) => { const stop = live.watch(name, f, () => {}); onCleanup(() => stop?.()); };
    listen(BK, (rec) => {
      heard = true;
      const { more, less } = absorb(rec || {});
      if (rec?.owData) {
        // the first Fruit Hop kept the recording in here: it gets its own place, once
        if (!saved.owData) { saved.owData = rec.owData; if (rec.picks?.ow === 'mine') saved.ow = 'mine'; book.keep(); }
        if (!moved) { moved = true; live.reset(OW, { data: rec.owData, at: Date.now() }).then(() => live.reset(BK, pack())).catch(() => {}); }
      }
      if (more) { book.keep(); changed(); }
      if (less || waiting) book.backup(true);
    });
    if (!saved.owData) listen(OW, (rec) => { if (rec?.data && !saved.owData) { saved.owData = rec.data; saved.ow = 'mine'; book.keep(); changed(); } });
    for (const o of others(kid)) listen(`hop-${o.id}`, (rec) => { const s = { name: o.name, best: rec?.best || {}, day: rec?.day || null, runner: rec?.picks?.run3 || null }, was = JSON.stringify(book.sibs[o.id] || null); if (JSON.stringify(s) === was) return; book.sibs[o.id] = s; changed(); });
    onCleanup(() => { if (waiting) book.backup(true); });
  }
  if (saved.ow === 'mine' && !saved.owData) saved.ow = 'cartoon';
  return book;
}
