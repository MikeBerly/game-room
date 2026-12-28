// What Fruit Hop keeps (hop3-save.js): everything from the first Fruit Hop still counts, stars only get more, two iPads of the same
// child are joined, and little is sent. With a pretend iPad and a pretend Firebase.
import { test } from 'node:test';
import assert from 'node:assert';
import { hopBook, DONE, CLEAN, GOLD, CROWN } from '../hop3-save.js';
import { FRUITS } from '../hop3-fruit.js';
import { RUNNERS } from '../hop3-runners.js';
import { LEVELS } from '../hop3-orders.js';
import { createProgress } from '../progress.js';

const NOW = new Date('2026-12-28T15:00:00').getTime(), ANA = { id: 'ana', name: 'Ana' }, LEO = { id: 'leo', name: 'Leo' };
const ipad = (start = {}) => { const all = structuredClone(start); return { all, full: 0, get: (k) => (all[k] === undefined ? null : structuredClone(all[k])), set(k, v) { if (this.full && JSON.stringify(v).length > this.full) return false; all[k] = structuredClone(v); return true; } }; };
const join = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') join(a[k], v); else a[k] = structuredClone(v); } return a; };
/** What Firebase does with a record: an empty { } wipes what was there, and nothing may be undefined. */
function sound(v, deep = '') { assert.notEqual(v, undefined, `undefined at ${deep}`); if (v && typeof v === 'object') { if (!Array.isArray(v)) assert.ok(Object.keys(v).length, `an empty { } at ${deep || 'the top'}`); for (const k in v) sound(v[k], `${deep}.${k}`); } }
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
function open({ kid = ANA, device = ipad(), net = null, others = [LEO], hero = null } = {}) {
  const off = [], q = { device, changes: 0, close: () => off.splice(0).forEach((f) => f()) };
  q.book = hopBook({ kid, device, live: net?.live, others: () => others, hero, onCleanup: (f) => off.push(f), changed: () => { q.changes++; } });
  return q;
}
const at = (t, ms = NOW) => t.mock.timers.enable({ apis: ['Date'], now: ms });

test('what the first Fruit Hop saved still counts', () => {
  const { book } = open({ device: ipad({ 'hop.ana': { best: { easy: 55, fast: 143 }, berries: 230, far: 143, runs: 31, runner: 'bea', ow: 'mine', owData: 'data:audio/mp4;base64,AAAA', mode: 'fast', mute: false, basket: ['🍓', '🍒', '🍎'], picked: true, metMe: true } }) });
  assert.deepEqual([book.way, book.best(), book.best('easy'), book.runner, book.basket], ['fast', 143, 55, 'bea', ['apple', 'strawberry', 'cherries']]);
  assert.deepEqual([book.saved.berries, book.saved.owData.slice(0, 5), book.saved.ow, book.stars], [230, 'data:', 'mine', 0]);
  for (const f of FRUITS) assert.equal(book.openFruit(f), !f.need || f.need <= 230, f.id);
  assert.deepEqual(RUNNERS.filter((r) => book.openRunner(r)).map((r) => r.id), ['me', 'pip', 'kiwi', 'sprout', 'bea']);
  // somebody new, with a character of their own
  assert.deepEqual([open().book.runner, open({ hero: { of: () => ({ kind: 'parts' }) } }).book.runner, open().book.way], ['pip', 'me', 'easy']);
});

test('stars only get more, an order opens its animal, and the crown is something extra', () => {
  const { book, device } = open(), l = LEVELS[0], r = RUNNERS.find((q) => q.order === l.id);
  assert.equal(book.openRunner(r), false);
  assert.equal(book.star(l.id, DONE | CLEAN), DONE | CLEAN);
  assert.deepEqual([book.starsOf(l.id), book.openRunner(r), book.brought, book.crowns], [2, true, 1, 0]);
  device.set('hop3.ana', { ...device.get('hop3.ana'), wave: DONE }); // (the backup brought one meanwhile)
  assert.equal(book.star(l.id, DONE | GOLD), GOLD);
  assert.equal(book.star(l.id, DONE), 0);
  assert.equal(book.star(l.id, DONE | CLEAN | GOLD | CROWN), CROWN);
  assert.deepEqual([book.stars, book.crowns, device.get('hop3.ana')], [4, 1, { [l.id]: 15, wave: 1 }]);
});

test('a run: the best distance for each way, coins that open things, and none of it for the helper', (t) => {
  at(t);
  const { book } = open({ device: ipad({ 'hop.ana': { best: { fast: 200 }, berries: 90, far: 200, runs: 4, basket: ['🍎', '🍌'] } }) });
  const a = book.ran({ way: 'fast', m: 260, coins: 40 });
  assert.deepEqual([a.best, a.was, a.opened.map((q) => q.id)], [true, 200, ['sprout', 'cherries']]);
  assert.ok(book.basket.includes('cherries'), 'a new fruit goes into the basket');
  assert.deepEqual([book.ran({ way: 'fast', m: 250, coins: 1 }).best, book.best('fast')], [false, 260]);
  assert.deepEqual([book.ran({ way: 'help', m: 5000, coins: 3 }).best, book.saved.far, book.saved.berries], [false, 260, 134]);
  const d = book.ran({ way: 'easy', m: 120, coins: 0, day: true });
  assert.deepEqual([d.dayBest, d.wasDay, book.today('easy'), book.today('fast')], [true, 0, 120, 0]);
  t.mock.timers.setTime(NOW + 86400e3);
  assert.equal(book.today('easy'), 0, "yesterday's road is over");
});

test('little is sent: when there is a new best, and otherwise once in a minute and a half', async (t) => {
  at(t);
  const net = cloud(), { book, close } = open({ net });
  book.earn(5);
  assert.equal(net.log.length, 0, 'not before we know what is there');
  await soon();
  assert.equal(net.log.length, 1);
  book.earn(5); book.earn(5);
  assert.equal(net.log.length, 1, 'coins can wait');
  book.ran({ way: 'easy', m: 80, coins: 3 });
  assert.equal(net.log.length, 2);
  await soon();
  assert.deepEqual([net.db['hop-ana'].best, net.db['hop-ana'].berries], [{ easy: 80 }, 18]);
  book.ran({ way: 'easy', m: 40, coins: 3 });
  assert.equal(net.log.length, 2);
  t.mock.timers.setTime(NOW + 100e3);
  book.ran({ way: 'easy', m: 40, coins: 3 });
  assert.equal(net.log.length, 3);
  book.earn(1);
  close();
  assert.equal(net.log.length, 4, 'what waits is sent on leaving');
  assert.equal(net.db['hop-ana'].berries, 25);
  assert.equal(net.open, 0, 'and nobody listens any more');
});

test('two iPads of the same child know the best of both, and see how far the others came', async (t) => {
  at(t);
  const net = cloud({ 'hop-ana': { best: { fast: 310 }, berries: 200, far: 310, runs: 20, day: { date: '2026-12-28', easy: 0, fast: 90 }, picks: { runner: 'sprout', run3: 'sprout', basket: ['🍓', '🍎'], ow: 'cartoon' } }, 'hop-leo': { best: { easy: 140 }, day: { date: '2026-12-27', easy: 100, fast: 0 }, picks: { run3: 'otter' } } });
  const q = open({ net, device: ipad({ 'hop.ana': { best: { easy: 150, fast: 120 }, berries: 40, far: 150, runs: 9 } }) });
  await soon();
  assert.deepEqual([q.book.best('easy'), q.book.best('fast'), q.book.saved.berries, q.book.runner, q.book.today('fast')], [150, 310, 200, 'sprout', 90]);
  assert.ok(q.changes > 0);
  assert.deepEqual([net.db['hop-ana'].best, net.db['hop-ana'].runs], [{ fast: 310, easy: 150 }, 20], 'and the other iPad hears of the 150');
  assert.deepEqual(q.book.others('easy'), [{ id: 'leo', name: 'Leo', m: 140 }]);
  assert.deepEqual(q.book.others('easy', true), [], "yesterday's road doesn't count today");
  // when both know the same, nothing more is sent
  const n = net.log.length;
  open({ net, device: q.device });
  await soon();
  assert.equal(net.log.length, n);
});

test('the recording: it has its own place, and moves there once from where the first Fruit Hop kept it', async (t) => {
  at(t);
  const net = cloud({ 'hop-ana': { best: { easy: 70 }, berries: 9, far: 70, runs: 3, picks: { runner: 'pip', basket: [], ow: 'mine' }, owData: 'data:audio/mp4;base64,OLD' } });
  const a = open({ net });
  await soon(); await soon();
  assert.deepEqual([a.book.saved.owData, a.book.saved.ow], ['data:audio/mp4;base64,OLD', 'mine']);
  assert.equal(net.db['hopow-ana'].data, 'data:audio/mp4;base64,OLD');
  assert.equal(net.db['hop-ana'].owData, undefined);
  assert.equal(net.db['hop-ana'].best.easy, 70);
  assert.equal(net.log.filter((q) => q[1] === 'hopow-ana').length, 1);
  a.book.setOw('data:audio/mp4;base64,NEW');
  assert.equal(net.db['hopow-ana'].data, 'data:audio/mp4;base64,NEW');
  // a new iPad gets it too
  const b = open({ net });
  await soon();
  assert.deepEqual([b.book.saved.owData, b.book.saved.ow], ['data:audio/mp4;base64,NEW', 'mine']);
  // and when an iPad is full, everything but the recording is kept
  const c = open({ device: Object.assign(ipad(), { full: 600 }) });
  c.book.setOw(`data:${'A'.repeat(900)}`);
  c.book.ran({ way: 'easy', m: 99, coins: 1 });
  assert.deepEqual([c.device.get('hop.ana').best, c.device.get('hop.ana').owData], [{ easy: 99 }, null]);
});

test('the stars are in the backup, and two iPads are joined', async () => {
  const net = cloud({ 'progress-ana': { hop3: { splash: DONE | GOLD, crown: DONE } } }), a = ipad({ 'hop3.ana': { splash: DONE | CLEAN, wave: DONE } }), b = ipad();
  for (const device of [a, b]) { createProgress({ live: net.live, device }).sync('ana'); await soon(); }
  const all = { splash: DONE | CLEAN | GOLD, wave: DONE, crown: DONE };
  assert.deepEqual([a.get('hop3.ana'), b.get('hop3.ana'), net.db['progress-ana'].hop3], [all, all, all]);
});
