/*
 * progress.js — keeps each player's scores, levels and saved looks safe in Firebase, so a new or reset
 * iPad gets them back, and both iPads show the same.
 *
 * The games go on saving with `device` (store.js) as before and don't know about this file. When a player's
 * screen opens or closes, sync(playerId) compares this iPad with the player's shared record,
 * `progress-{playerId}`, and keeps the better of each. Nothing is ever taken away: a score only gets better,
 * a solved puzzle stays solved. (Roll Along and the fish tank have their own records, and so have the distances of Fruit Hop
 * and of the Marble Run's tower: here are only the stars.)
 *
 * To back up another game: add it to PARTS with where it's saved and how two copies are joined.
 */
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/* ---------- how two copies of one value are joined ---------- */
const max = (a, b) => (a == null ? b : b == null ? a : Math.max(a, b));
const min = (a, b) => (a == null ? b : b == null ? a : Math.min(a, b));
const first = (a, b) => a ?? b; // the shared copy wins
const star = (a, b) => (a === 'star' || b === 'star' ? 'star' : a ?? b);
const newest = (a, b) => (a == null ? b : b == null ? a : (b.at || 0) > (a.at || 0) ? b : a);
/** Joins two { key: value } lists with one of the rules above. */
export const each = (rule) => (a, b) => {
  const out = {};
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) out[k] = rule(a?.[k], b?.[k], k);
  return out;
};

/* ---------- what is kept ---------- */
// A name for a look (or anything saved), so the same one saved twice counts once.
export function nameOf(v) {
  const { at, ...rest } = v;
  let h = 5381;
  for (const ch of JSON.stringify(Object.entries(rest).sort())) h = (Math.imul(h, 33) ^ ch.codePointAt(0)) >>> 0;
  return 'x' + h.toString(36);
}
const inAll = (name) => ({
  // saved as { [playerId]: … } under one name
  read: (d, id) => d.get(name)?.[id],
  write: (d, id, v) => d.set(name, { ...(d.get(name) || {}), [id]: v }),
});
const own = (name) => ({
  read: (d, id) => d.get(`${name}.${id}`),
  write: (d, id, v) => d.set(`${name}.${id}`, v),
});
const WARDROBE = 12;
const HOCKEY = ['stars', 'crowns', 'num', 'trick', 'streak', 'high', 'kit', 'wins', 'losses', 'ribbons'];
const MARBLE = ['s', 'fix', 'two', 'builds'];
const WOBBLE = ['s', 'two', 'num'];

/*
 * Each part: read(device, id) -> what this iPad has, in the shared shape (or null)
 *            join(shared, mine) -> the best of both
 *            write(device, id, joined) puts it back on this iPad
 */
const PARTS = {
  levels: {
    // The number and letter games. An iPad keeps its own level (it can go down again); a fresh one gets the highest.
    read: inAll('levels').read,
    join: each(max),
    write: (d, id, v) => inAll('levels').write(d, id, { ...v, ...(inAll('levels').read(d, id) || {}) }),
  },
  best: { ...inAll('togetherBest'), join: each(max) },
  best3: { ...inAll('togetherBest3'), join: each(max) },
  jar: { ...inAll('jarRace'), join: each(min) },
  hoops: { ...inAll('hoops'), join: each((a, b, k) => (k.startsWith('world') ? min : max)(a, b)) }, // fewest shots, most baskets
  wobble: {
    ...own('wobble'),
    join: each((a, b, k) => (k === 'stars' ? each(max)(a, b) : k === 'best' ? max(a, b) : first(a, b))),
    write: (d, id, v) => own('wobble').write(d, id, { ...v, ...picks(own('wobble').read(d, id), ['hero', 'hat', 'plank', 'scene']) }),
  },
  paths: { ...own('paths'), join: joinPuzzle, write: writePuzzle('paths') },
  pipes: { ...own('pipes'), join: joinPuzzle, write: writePuzzle('pipes') },
  worms: { ...own('worms'), join: joinPuzzle, write: writePuzzle('worms') },
  genius: {
    ...own('genius'), // Worm Genius: fewest moves, what's solved, where Play goes on, and puzzles made
    join: (a, b) => {
      const next = newest(a?.next, b?.next);
      return { best: each(min)(a?.best, b?.best), done: each(max)(a?.done, b?.done), seen: each(max)(a?.seen, b?.seen), made: each(newest)(a?.made, b?.made), ...(next ? { next } : {}) };
    },
  },
  rescue: { ...own('rescue'), join: each(max) },
  hockey: {
    // Air hockey: stars (three bits a table), crowns, numbers, trick shots, streaks, quick matches won and lost, and what they play with. Who sits where, the
    // speed, the helper and how kind the others are stay on each iPad.
    read: (d, id) => { const v = picks(own('hockey').read(d, id), HOCKEY); for (const k of HOCKEY) if (isObj(v[k]) && !Object.keys(v[k]).length) delete v[k]; return Object.keys(v).length ? v : null; },
    join: (a, b) => picks({ stars: each((x, y) => (x || 0) | (y || 0))(a?.stars, b?.stars), ribbons: each((x, y) => (x || 0) | (y || 0))(a?.ribbons, b?.ribbons), ...Object.fromEntries(['crowns', 'num', 'trick', 'streak', 'wins', 'losses'].map((k) => [k, each(max)(a?.[k], b?.[k])])), high: max(a?.high, b?.high), kit: newest(a?.kit, b?.kit) }, HOCKEY),
    write: (d, id, v) => own('hockey').write(d, id, { ...(own('hockey').read(d, id) || {}), ...v }),
  },
  hop3: { ...own('hop3'), join: each((a, b) => (a || 0) | (b || 0)) }, // Fruit Hop's orders: brought, no bump, golden apple, crown (a bit each)
  adventure: {
    read: (d, id) => (d.get(`adventure.${id}`)?.n ? { n: d.get(`adventure.${id}`).n } : null),
    join: each(max),
    write: (d, id, v) => own('adventure').write(d, id, { ...(own('adventure').read(d, id) || {}), ...v }),
  },
  dinos: { ...own('dinos'), join: each(max) }, // My dinosaurs: how often each has hatched
  hero: { ...own('hero'), join: newest }, // My character: the last one picked
  wobble3: {
    // Wobble Bridge: its bridges (a bit each: across, dry, the star, the crown), those crossed together, and how far the number
    // bridge has got. Hat, planks, speed and how many they piled up stay on each iPad (the numbers are shared by the game itself).
    read: (d, id) => { const v = picks(own('wobble3').read(d, id), WOBBLE); for (const k of WOBBLE) if (isObj(v[k]) && !Object.keys(v[k]).length) delete v[k]; return Object.keys(v).length ? v : null; },
    join: (a, b) => { const v = { s: each((x, y) => (x || 0) | (y || 0))(a?.s, b?.s), two: each(max)(a?.two, b?.two), num: { ...((a?.num?.n || 0) >= (b?.num?.n || 0) ? a?.num : b?.num) } }; for (const k of WOBBLE) if (!Object.keys(v[k]).length) delete v[k]; return v; },
    write: (d, id, v) => own('wobble3').write(d, id, { ...(own('wobble3').read(d, id) || {}), ...v }),
  },
  marble3: {
    // Marble Run: its puzzles (a bit each: solved, the stars, the crown), machines mended and built together, and machines of their
    // own. Which marble, how fast and which place stay on each iPad.
    read: (d, id) => { const v = picks(own('marble3').read(d, id), MARBLE); for (const k of MARBLE) if (isObj(v[k]) && !Object.keys(v[k]).length) delete v[k]; return Object.keys(v).length ? v : null; },
    join: (a, b) => { const v = { s: each((x, y) => (x || 0) | (y || 0))(a?.s, b?.s), fix: each(max)(a?.fix, b?.fix), two: each(max)(a?.two, b?.two), builds: each(newest)(a?.builds, b?.builds) }; for (const k of MARBLE) if (!Object.keys(v[k]).length) delete v[k]; return v; },
    write: (d, id, v) => own('marble3').write(d, id, { ...(own('marble3').read(d, id) || {}), ...v }),
  },
  marble: {
    ...own('marble'), // the first Marble Run: puzzles (1 + stars) and saved machines
    join: (a, b) => ({ done: each(max)(a?.done, b?.done), builds: each(newest)(a?.builds, b?.builds), skin: first(a?.skin, b?.skin) ?? '' }),
    write: (d, id, v) => own('marble').write(d, id, { ...v, ...picks(own('marble').read(d, id), ['skin']) }),
  },
  dress: {
    read(d, id) {
      const v = d.get(`dressup.${id}`);
      if (!v) return null;
      const looks = {};
      for (const w of v.wardrobe || []) looks[nameOf(w)] = { ...w, at: w.at || 0 };
      return { ...(v.me ? { me: { look: v.me, at: v.meAt || 0 } } : {}), looks };
    },
    join: (a, b) => {
      const me = newest(a?.me, b?.me);
      return { ...(me ? { me } : {}), looks: each(newest)(a?.looks, b?.looks) };
    },
    write(d, id, v) {
      const wardrobe = Object.values(v.looks || {}).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, WARDROBE);
      d.set(`dressup.${id}`, { ...(v.me ? { me: v.me.look, meAt: v.me.at || 0 } : {}), wardrobe });
    },
  },
};
function picks(v, names) {
  return Object.fromEntries(names.filter((n) => v?.[n] != null).map((n) => [n, v[n]]));
}
function joinPuzzle(a, b) {
  const theme = first(a?.theme, b?.theme);
  return { ...(theme ? { theme } : {}), done: each(star)(a?.done, b?.done) };
}
function writePuzzle(name) {
  return (d, id, v) => own(name).write(d, id, { ...v, ...picks(own(name).read(d, id), ['theme']) });
}

/* ---------- joining and comparing ---------- */
export const joinAll = (shared, mine) => {
  const out = {};
  for (const [id, part] of Object.entries(PARTS)) if (shared?.[id] || mine?.[id]) out[id] = part.join(shared?.[id], mine?.[id]);
  return out;
};
export const readAll = (device, id) => {
  const out = {};
  for (const [name, part] of Object.entries(PARTS)) {
    const v = part.read(device, id);
    if (v) out[name] = v;
  }
  return out;
};
const same = (a, b) => {
  if (a === b) return true;
  if (!isObj(a) || !isObj(b)) return JSON.stringify(a) === JSON.stringify(b);
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && same(a[k], b[k]));
};
/** Only what's new or different in `next`, so other iPads' entries are never written over. */
export function changes(before, next) {
  const out = {};
  for (const [k, v] of Object.entries(next)) {
    if (v === undefined || same(before?.[k], v)) continue;
    if (isObj(v) && isObj(before?.[k])) {
      const inner = changes(before[k], v);
      if (Object.keys(inner).length) out[k] = inner;
    } else out[k] = v;
  }
  return out;
}

export function createProgress({ live, device }) {
  let who = null; // the player being followed
  let shared = null; // their record, once Firebase has sent it (nothing is written before that)
  let stop = null;
  function settle() {
    if (!who || !shared) return;
    const mine = readAll(device, who);
    const joined = joinAll(shared, mine);
    for (const [name, v] of Object.entries(joined)) if (!same(mine[name], v)) PARTS[name].write(device, who, v);
    const news = changes(shared, joined);
    if (!Object.keys(news).length) return;
    shared = joined;
    live.update(`progress-${who}`, JSON.parse(JSON.stringify(news))).catch((err) => console.warn('Could not back up progress', err));
  }
  return {
    /** Call when a player's screen opens or closes. */
    sync(id) {
      if (!live) return;
      if (id === who) return settle();
      stop?.();
      who = id;
      shared = null;
      stop = live.watch(
        `progress-${id}`,
        (rec) => {
          if (who !== id) return;
          shared = rec || {};
          settle();
        },
        (err) => console.warn('Could not read the progress backup', err)
      );
    },
  };
}
