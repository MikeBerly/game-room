// What the Wobble Bridge keeps (wobble3-save.js): stars only get more, everything from the first Wobble Bridge still counts, two
// iPads of the same child are joined, the backup (progress.js), and little is sent. With a pretend iPad and a pretend Firebase.
import { test } from 'node:test';
import assert from 'node:assert';
import { wobbleBook, DONE, DRY, STAR, CROWN } from '../wobble3-save.js';
import { HATS, PLANKS, hatById } from '../wobble3-looks.js';
import { LEVELS } from '../wobble3-levels.js';
import { createProgress } from '../progress.js';

const NOW = new Date('2026-12-28T15:00:00').getTime(), ANA = { id: 'ana', name: 'Ana' }, LEO = { id: 'leo', name: 'Leo' };
const ipad = (start = {}) => { const all = structuredClone(start); return { all, full: 0, get: (k) => (all[k] === undefined ? null : structuredClone(all[k])), set(k, v) { if (this.full && JSON.stringify(v).length > this.full) return false; all[k] = structuredClone(v); return true; } }; };
const join = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') join(a[k], v); else a[k] = structuredClone(v); } return a; };
/** What Firebase does with a record: an empty { } wipes what was there, and nothing may be undefined. */
function sound(v, deep = '') { assert.notStrictEqual(v, undefined, `undefined at ${deep}`); if (v && typeof v === 'object') { if (!Array.isArray(v)) assert.ok(Object.keys(v).length, `an empty { } at ${deep || 'the top'}`); for (const k in v) sound(v[k], `${deep}.${k}`); } }
function cloud(start = {}) {
  const db = structuredClone(start), subs = [], log = [];
  const tell = (n) => { for (const q of subs.filter((s) => s.n === n)) queueMicrotask(() => subs.includes(q) && q.f(structuredClone(db[n] || {}))); };
  return { db, log, get open() { return subs.length; }, live: {
    shared: true,
    watch(n, f) { const q = { n, f }; subs.push(q); tell(n); return () => subs.splice(subs.indexOf(q), 1); },
    async update(n, v) { sound(v); log.push(['update', n, structuredClone(v)]); join((db[n] ||= {}), v); tell(n); },
    async reset(n, v) { sound(v); log.push(['reset', n, structuredClone(v)]); db[n] = structuredClone(v); tell(n); },
  } };
}
const soon = () => new Promise((r) => setImmediate(r));
/** Opens the book of a child: { book, device, changes, close() } */
function open({ kid = ANA, device = ipad(), net = null, others = [LEO] } = {}) {
  const off = [], q = { device, changes: 0, close: () => off.splice(0).forEach((f) => f()) };
  q.book = wobbleBook({ kid, device, live: net?.live, others: () => others, onCleanup: (f) => off.push(f), changed: () => { q.changes++; }, levels: LEVELS });
  return q;
}
const at = (t, ms = NOW) => t.mock.timers.enable({ apis: ['Date'], now: ms });

test('what the first Wobble Bridge saved still counts: its stars, the hat and the planks', () => {
  const { book } = open({ device: ipad({ 'wobble.ana': { stars: { 0: 3, 1: 2, 9: 1 }, hat: 'top', plank: 'gold' } }) });
  assert.deepEqual([book.oldStars, book.total, book.stars, book.solved], [6, 6, 0, 0]);
  const rich = open({ device: ipad({ 'wobble.ana': { stars: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, 3])), hat: HATS[2].id, plank: PLANKS[2].id } }) }).book;
  assert.deepEqual([rich.oldStars, rich.hat, rich.plank], [72, HATS[2].id, PLANKS[2].id], 'they still have it on');
  const n = open().book; assert.deepEqual([n.hat, n.plank, n.total, n.way, n.next.need > 0], ['', 'wood', 0, 'slow', true]);
  n.hat = HATS.at(-1).id; assert.equal(n.hat, '', 'a hat that isn’t won yet stays in its box');
});

test('stars only get more; the crown is something extra; hats and planks open one after the other', () => {
  const { book, device } = open(), [a, b] = LEVELS;
  const w = book.win(a.id, [true, false, true], false); assert.equal(w.fresh, DONE | STAR);
  assert.deepEqual(w.news.map((q) => q.id), [...HATS, ...PLANKS].filter((q) => q.need > 0 && q.need <= 2).map((q) => q.id));
  device.set('wobble3.ana', { ...device.get('wobble3.ana'), s: { ...device.get('wobble3.ana').s, [b.id]: DONE | DRY } }); // (the backup brought one meanwhile)
  assert.equal(book.win(a.id, [true, false, false], false).fresh, 0);
  assert.equal(book.win(a.id, [true, true, true], true).fresh, DRY | CROWN);
  assert.deepEqual([book.starsOf(a.id), book.starsOf(b.id), book.crown(a.id), book.crown(b.id), book.solved, book.stars, book.crowns, book.total], [3, 2, true, false, 2, 5, 1, 6]);
  assert.deepEqual(device.get('wobble3.ana').s, { [a.id]: 15, [b.id]: 3 });
  book.pair('beach1'); book.pair('beach1'); book.pair('beach2'); assert.deepEqual([book.pairs, book.total], [2, 8], 'crossed together: each once');
  for (let i = 0; i < 100; i++) book.number(3); assert.deepEqual([book.numbers, book.step, book.total], [100, 3, 8 + 90], 'numbers count up to ninety');
  assert.ok([...HATS, ...PLANKS].every((q) => q.need <= LEVELS.length * 8));
});

test('how many were piled up: kept on the iPad, shared with the others, the better one counts, and little is sent', async (t) => {
  at(t); const net = cloud(), a = open({ net }), b = open({ net, kid: LEO, others: [ANA] });
  await soon();
  assert.deepEqual(a.book.piled({ way: 'slow', m: 25 }), { best: true, was: 0, dayBest: false, wasDay: 0 });
  assert.deepEqual(a.book.piled({ way: 'slow', m: 12, day: true }), { best: false, was: 25, dayBest: true, wasDay: 0 });
  await soon();
  assert.deepEqual([net.db['wobble3-ana'].best, net.db['wobble3-ana'].day.slow], [{ slow: 25 }, 12]);
  assert.deepEqual(b.book.others('slow'), [{ id: 'ana', name: 'Ana', m: 25 }]); assert.deepEqual(b.book.others('slow', true).map((q) => q.m), [12]);
  const n = net.log.length; a.book.piled({ way: 'slow', m: 9 }); a.book.win('beach1', [true, true, true], true); a.book.number(2); await soon();
  assert.equal(net.log.length, n, 'nothing new for the others: nothing is sent');
  // another iPad of the same child
  const c = open({ net, device: ipad({ 'wobble3.ana': { best: { slow: 10, fast: 30 } } }) }); await soon(); await soon();
  assert.deepEqual([c.book.best('slow'), c.book.best('fast'), net.db['wobble3-ana'].best], [25, 30, { slow: 25, fast: 30 }]);
  a.close(); b.close(); c.close(); assert.equal(net.open, 0);
});

test('the backup: two iPads of the same child end up with everything', async (t) => {
  at(t);
  const net = cloud({ 'progress-ana': { wobble3: { s: { garden1: DONE | DRY, garden2: DONE }, num: { n: 4, step: 2 } } } });
  const a = ipad({ 'wobble3.ana': { s: { garden1: DONE | STAR, sweets1: DONE | CROWN }, two: { toy1: 1 }, num: { n: 9, step: 1 }, best: { fast: 12 }, way: 'fast', hat: 'top' } }), b = ipad();
  for (const device of [a, b]) { createProgress({ live: net.live, device }).sync('ana'); await soon(); }
  const all = { s: { garden1: DONE | DRY | STAR, garden2: DONE, sweets1: DONE | CROWN }, two: { toy1: 1 }, num: { n: 9, step: 1 } };
  assert.deepEqual(net.db['progress-ana'].wobble3, all);
  for (const d of [a, b]) for (const k of ['s', 'two', 'num']) assert.deepEqual(d.get('wobble3.ana')[k], all[k], k);
  assert.deepEqual([a.get('wobble3.ana').hat, a.get('wobble3.ana').best, b.get('wobble3.ana').hat], ['top', { fast: 12 }, undefined], 'the hat and the piles stay as they are');
  const net2 = cloud(), c = ipad({ 'wobble3.leo': { s: {}, two: {}, num: {}, best: { slow: 9 } } });
  createProgress({ live: net2.live, device: c }).sync('leo'); await soon();
  assert.ok(!net2.db['progress-leo']?.wobble3, 'with nothing to keep, nothing is sent');
});
