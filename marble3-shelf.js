/*
 * marble3-shelf.js — the family's shelf in the Marble Run: machines to play with and to copy, and puzzles for each other.
 *
 * Shared: marblemade3 { [id]: { by, name, kind: 'machine' | 'puzzle', place, on, give?, best?, stars?, crown?, at, got? } }
 *   on, give, best: marble3-text.js. on: what is there already; give: the hand; best: how its maker did it
 *   got: { [player]: 1 + stars }     who solved it (nothing for its maker)
 *
 *   const shelf = familyShelf({ live, kid, onCleanup, changed })
 *   shelf.theirs / shelf.mine        newest first
 *   shelf.put(id, thing), shelf.take(id), shelf.solved(id, stars)
 */
import { parse, parseHand } from './marble3-text.js';

const NAME = 'marblemade3', MOST = 12; // (as many of each player; the oldest goes when there is one more)
const starsOf = (t) => (t || '').split(' ').filter(Boolean).map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite));
export const starText = (list) => list.map((p) => p.map((v) => Math.round(v * 10) / 10).join(',')).join(' ');

/** What a thing on the shelf is made of, or null when it can't be read (from a newer version, say). */
export function readThing(id, t) {
  try {
    if (!t?.on || !t.by) return null;
    const items = parse(t.on), base = { id, by: t.by, name: String(t.name || 'Machine').slice(0, 28), place: t.place || 'toy', kind: t.kind === 'puzzle' ? 'puzzle' : 'machine', at: t.at || 0, got: t.got || {}, stars: starsOf(t.stars) };
    if (base.kind === 'machine') return { ...base, items };
    const best = parse(t.best), give = parseHand(t.give);
    return give.length && best.length ? { ...base, items, level: { id, place: base.place, name: base.name, items: true, fixed: items, give, best, stars: base.stars, crown: t.crown || best.length } } : null;
  } catch { return null; }
}

export function familyShelf({ live, kid, onCleanup = () => {}, changed = () => {} }) {
  let rec = {}, on = false, list = [];
  const read = () => { list = Object.entries(rec).map(([id, t]) => readThing(id, t)).filter(Boolean).sort((a, b) => b.at - a.at); };
  const send = (v) => { live?.update(NAME, v)?.catch?.(() => {}); };
  return {
    /** Listens from now on. (Only somebody who looks at the shelf needs it.) */
    look() { if (on || !live) return; on = true; const stop = live.watch(NAME, (r) => { rec = r || {}; read(); changed(); }, () => {}); onCleanup(() => stop?.()); },
    get all() { return list; },
    get theirs() { return list.filter((t) => t.by !== kid.id); },
    get mine() { return list.filter((t) => t.by === kid.id); },
    find: (id) => list.find((t) => t.id === id) || null,
    put(id, thing) {
      const t = { ...thing, by: kid.id, at: Date.now() }, old = list.filter((q) => q.by === kid.id && q.id !== id).slice(MOST - 1);
      const v = { [id]: t, ...Object.fromEntries(old.map((q) => [q.id, null])) };
      rec = { ...rec, ...v }; read(); send(v);
    },
    take(id) { if (!rec[id]) return; rec = { ...rec, [id]: null }; read(); send({ [id]: null }); },
    /** I solved it. (Written only when it is better than before.) */
    solved(id, stars) {
      const t = rec[id];
      if (!t || t.by === kid.id || (t.got?.[kid.id] || 0) > stars) return false;
      rec = { ...rec, [id]: { ...t, got: { ...(t.got || {}), [kid.id]: stars + 1 } } }; read();
      send({ [id]: { got: { [kid.id]: stars + 1 } } });
      return true;
    },
  };
}
