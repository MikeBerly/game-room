// What the Marble Run keeps (marble3-save.js, marble3-shelf.js): stars only get more, everything from the first Marble Run still
// counts, two iPads of the same child are joined, the backup (progress.js), the family's shelf, and little is sent. With a pretend
// iPad and a pretend Firebase.
import { test } from 'node:test';
import assert from 'node:assert';
import { marbleBook, DONE, STAR1, STAR2, STAR3, CROWN } from '../marble3-save.js';
import { MARBLES3, OLD_SKINS, marbleById, paintId } from '../marble3-balls.js';
import { familyShelf, readThing, starText } from '../marble3-shelf.js';
import { LEVELS3 } from '../marble3-levels.js';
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
  q.book = marbleBook({ kid, device, live: net?.live, others: () => others, onCleanup: (f) => off.push(f), changed: () => { q.changes++; }, puzzles: LEVELS3 });
  return q;
}
const at = (t, ms = NOW) => t.mock.timers.enable({ apis: ['Date'], now: ms });

test('what the first Marble Run saved still counts: its stars, the marble and the machines', () => {
  const { book } = open({ device: ipad({ 'marble.ana': { done: { first: 4, bounce: 3, wind: 1 }, builds: { m1: { name: 'Mine', at: 5 }, m2: { gone: 1, at: 6 } }, skin: '🦊' } }) });
  assert.deepEqual([book.oldStars, book.total, book.stars, book.oldBuilds], [5, 5, 0, 1]);
  assert.equal(book.ball, 'mine', 'the fox has to be won first (it costs more than five now)');
  const b = open({ device: ipad({ 'marble.ana': { done: { a: 4, b: 4, c: 4, d: 4 }, skin: '🦊' } }) }).book;
  assert.deepEqual([b.oldStars, b.ball], [12, 'fox']);
  for (const [face, id] of Object.entries(OLD_SKINS)) assert.ok(marbleById[id], `${face} is still there`);
  // somebody new
  const n = open().book;
  assert.deepEqual([n.ball, n.total, n.way, n.next.need > 0, n.builds.length], ['mine', 0, 'slow', true, 0]);
});

test('stars only get more; the crown is something extra; marbles open one after the other', () => {
  const { book, device } = open(), [a, b] = LEVELS3;
  assert.deepEqual(book.win(a.id, 1, false), { fresh: DONE | STAR1, marbles: [] });
  device.set('marble3.ana', { ...device.get('marble3.ana'), s: { ...device.get('marble3.ana').s, [b.id]: DONE | STAR1 | STAR2 } }); // (the backup brought one meanwhile)
  assert.equal(book.win(a.id, 0, true).fresh, CROWN);
  assert.equal(book.win(a.id, 0, false).fresh, 0);
  assert.equal(book.win(a.id, 3, false).fresh, STAR2 | STAR3);
  assert.deepEqual([book.starsOf(a.id), book.starsOf(b.id), book.crown(a.id), book.crown(b.id), book.solved, book.stars, book.crowns, book.total], [3, 2, true, false, 2, 5, 1, 6]);
  assert.deepEqual(device.get('marble3.ana').s, { [a.id]: 31, [b.id]: 7 });
  // mended and built together count as well, each once
  assert.equal(book.mended('f3').length, 0); book.mended('f3'); book.mended('p2', 'two');
  assert.deepEqual([book.fixed, book.pairs, book.total], [1, 1, 8]);
  assert.deepEqual(book.win(LEVELS3[2].id, 1, false).marbles.map((m) => m.id), MARBLES3.filter((m) => m.need === 9).map((m) => m.id));
  // the needs go up, and everything together is enough for the last one
  MARBLES3.forEach((m, i) => assert.ok(!i || m.need >= MARBLES3[i - 1].need, m.id));
  assert.ok(MARBLES3.at(-1).need <= LEVELS3.length * 4 + 16 + 32 - 10, 'and there is some room');
  assert.equal(new Set(MARBLES3.map((m) => m.id)).size, MARBLES3.length);
  assert.equal(paintId('mine', { color: '#22c55e' }), 'glass:#22c55e');
  assert.equal(paintId('nonsense', { color: 'red' }), 'glass:#3fa7ff');
});

test('a marble that isn’t won yet can’t be rolled', () => {
  const { book } = open();
  book.ball = 'gold';
  assert.equal(book.ball, 'mine');
  book.ball = 'smiley';
  assert.equal(book.ball, 'smiley');
});

test('machines: the newest first, and one that was thrown away stays away', (t) => {
  at(t);
  const { book, device } = open();
  book.build('a', { name: 'One', place: 'toy', on: 'start@3,0' });
  t.mock.timers.setTime(NOW + 1000);
  book.build('b', { name: 'Two', place: 'snow', on: 'start@4,0' });
  assert.deepEqual(book.builds.map((m) => m.name), ['Two', 'One']);
  t.mock.timers.setTime(NOW + 2000);
  book.unbuild('b');
  assert.deepEqual([book.builds.map((m) => m.id), device.get('marble3.ana').builds.b], [['a'], { gone: 1, at: NOW + 2000 }]);
  // the backup brings an older one of it: it stays away. And a newer one of the other: that counts
  device.set('marble3.ana', { ...device.get('marble3.ana'), builds: { b: { name: 'Two', at: NOW }, a: { name: 'One, better', on: 'start@1,0', at: NOW + 5000 } } });
  book.keep();
  assert.deepEqual(book.builds.map((m) => m.name), ['One, better']);
});

test('Keep it rolling: the best for each way, today’s tower, and yesterday’s is over', (t) => {
  at(t);
  const { book } = open();
  assert.deepEqual(book.rolled({ way: 'slow', m: 40 }), { best: true, was: 0, dayBest: false, wasDay: 0 });
  assert.deepEqual(book.rolled({ way: 'slow', m: 30, day: true }), { best: false, was: 40, dayBest: true, wasDay: 0 });
  book.rolled({ way: 'fast', m: 12, day: true });
  assert.deepEqual([book.best('slow'), book.best('fast'), book.best('wait'), book.today('slow'), book.today('fast')], [40, 12, 0, 30, 12]);
  t.mock.timers.setTime(NOW + 86400e3);
  assert.equal(book.today('slow'), 0);
  book.rolled({ way: 'fast', m: 8, day: true });
  assert.deepEqual([book.today('slow'), book.today('fast'), book.best('slow')], [0, 8, 40]);
});

test('little is sent: only a new best, and nothing before we know what is there', async (t) => {
  at(t);
  const net = cloud(), { book, close } = open({ net });
  book.rolled({ way: 'slow', m: 25 });
  assert.equal(net.log.length, 0);
  await soon();
  assert.equal(net.log.length, 1);
  assert.deepEqual(net.db['marble3-ana'].best, { slow: 25 });
  for (let i = 0; i < 20; i++) { book.rolled({ way: 'slow', m: 20 }); book.win(LEVELS3[i].id, 3, true); book.mended(`f${i}`); }
  book.build('a', { name: 'One', place: 'toy', on: 'start@3,0' });
  await soon();
  assert.equal(net.log.length, 1, 'puzzles and machines go with the backup of all games');
  book.rolled({ way: 'slow', m: 31, day: true });
  await soon();
  assert.equal(net.log.length, 2);
  assert.deepEqual([net.db['marble3-ana'].best, net.db['marble3-ana'].day.slow], [{ slow: 31 }, 31]);
  close();
  assert.equal(net.log.length, 2);
  assert.equal(net.open, 0, 'and nobody listens any more');
});

test('two iPads of the same child know the best of both, and see how far the others came', async (t) => {
  at(t);
  const net = cloud({ 'marble3-ana': { best: { slow: 90 }, day: { date: '2026-12-28', wait: 0, slow: 33, fast: 0 } }, 'marble3-leo': { best: { slow: 140, fast: 20 }, day: { date: '2026-12-27', wait: 0, slow: 140, fast: 0 } } });
  const q = open({ net, device: ipad({ 'marble3.ana': { best: { slow: 50, fast: 70 }, day: { date: '2026-12-28', fast: 12 } } }) });
  await soon();
  assert.deepEqual([q.book.best('slow'), q.book.best('fast'), q.book.today('slow'), q.book.today('fast')], [90, 70, 33, 12]);
  assert.ok(q.changes > 0);
  assert.deepEqual([net.db['marble3-ana'].best, net.db['marble3-ana'].day.fast], [{ slow: 90, fast: 70 }, 12], 'and the other iPad hears of the 70');
  assert.deepEqual(q.book.others('slow'), [{ id: 'leo', name: 'Leo', m: 140 }]);
  assert.deepEqual(q.book.others('slow', true), [], 'yesterday’s tower doesn’t count today');
  const n = net.log.length;
  open({ net, device: q.device });
  await soon();
  assert.equal(net.log.length, n, 'when both know the same, nothing more is sent');
});

test('the backup: puzzles, machines and what was built together, of two iPads', async () => {
  const net = cloud({ 'progress-ana': { marble3: { s: { toy1: DONE | STAR1, toy2: DONE }, builds: { x: { name: 'Old', on: 'start@1,0', at: 5 } } } } });
  const a = ipad({ 'marble3.ana': { s: { toy1: DONE | STAR2, sweets1: DONE | CROWN }, fix: { f1: 1 }, two: {}, builds: { x: { name: 'New', on: 'start@2,0', at: 9 } }, ball: 'cat', way: 'fast', best: { fast: 12 } } }), b = ipad();
  for (const device of [a, b]) { createProgress({ live: net.live, device }).sync('ana'); await soon(); }
  const all = { s: { toy1: DONE | STAR1 | STAR2, toy2: DONE, sweets1: DONE | CROWN }, fix: { f1: 1 }, builds: { x: { name: 'New', on: 'start@2,0', at: 9 } } };
  assert.deepEqual(net.db['progress-ana'].marble3, all);
  for (const d of [a, b]) for (const k of ['s', 'fix', 'builds']) assert.deepEqual(d.get('marble3.ana')[k], all[k], k);
  assert.deepEqual([a.get('marble3.ana').ball, a.get('marble3.ana').best, b.get('marble3.ana').ball], ['cat', { fast: 12 }, undefined], 'the marble and the distances stay as they are');
  // and with nothing to keep, nothing is sent
  const net2 = cloud(), c = ipad({ 'marble3.leo': { s: {}, fix: {}, two: {}, builds: {}, best: { slow: 9 } } });
  createProgress({ live: net2.live, device: c }).sync('leo'); await soon();
  assert.ok(!net2.db['progress-leo']?.marble3);
});

const PUZZLE = { kind: 'puzzle', name: 'Ana’s puzzle', place: 'toy', on: 'start@3,0 cup@1,7', give: 'long long', best: 'long@3,6< long@2,5', stars: '6.5,5.75 2.8,6.8', crown: 2 };
test('the family’s shelf: a machine and a puzzle for the others, who solved it, and never more than twelve of one maker', async (t) => {
  at(t);
  const net = cloud(), off = [], shelfOf = (kid) => { const s = familyShelf({ live: net.live, kid, onCleanup: (f) => off.push(f) }); s.look(); s.look(); return s; }, ana = shelfOf(ANA), leo = shelfOf(LEO);
  assert.equal(net.open, 2, 'each listens once');
  await soon();
  ana.put('m1', { kind: 'machine', name: 'Big one', place: 'dino', on: 'start@3,0 cup#0@1,7' });
  t.mock.timers.setTime(NOW + 1000);
  ana.put('q1', PUZZLE);
  await soon();
  assert.deepEqual([leo.theirs.map((q) => q.id), leo.mine.length, ana.theirs.length, ana.mine.length], [['q1', 'm1'], 0, 0, 2]);
  const q = leo.find('q1');
  assert.deepEqual([q.level.give, q.level.best.length, q.level.crown, q.level.stars, q.level.fixed.length], [[{ k: 'long' }, { k: 'long' }], 2, 2, [[6.5, 5.75], [2.8, 6.8]], 2]);
  // solved: written once, and again only when it is better
  let n = net.log.length;
  assert.equal(leo.solved('q1', 1), true); assert.equal(leo.solved('q1', 1), false); assert.equal(leo.solved('q1', 0), false);
  await soon();
  assert.deepEqual([net.db.marblemade3.q1.got, ana.find('q1').got.leo], [{ leo: 2 }, 2]);
  assert.equal(leo.solved('q1', 3), true);
  assert.equal(ana.solved('q1', 3), false, 'not one’s own');
  await soon();
  assert.equal(ana.find('q1').got.leo, 4);
  assert.equal(net.log.length, n + 2);
  // twelve of each
  for (let i = 0; i < 14; i++) { t.mock.timers.setTime(NOW + 2000 + i); ana.put(`x${i}`, { kind: 'machine', name: `x${i}`, place: 'toy', on: 'start@3,0' }); await soon(); }
  leo.put('mine', { kind: 'machine', name: 'mine', place: 'toy', on: 'start@3,0' });
  await soon();
  assert.deepEqual([leo.theirs.length, leo.theirs[0].id, leo.theirs.some((p) => p.id === 'q1'), leo.mine.length], [12, 'x13', false, 1]);
  assert.equal(Object.values(net.db.marblemade3).filter(Boolean).length, 13);
  ana.take('x13'); await soon();
  assert.equal(leo.find('x13'), null);
  off.forEach((f) => f());
  assert.equal(net.open, 0);
});

test('what can’t be read is left out, and doesn’t break the shelf', () => {
  for (const bad of [null, {}, { by: 'ana' }, { by: 'ana', on: 'spaceship@1,1' }, { ...PUZZLE, by: 'ana', give: 'laser' }, { ...PUZZLE, by: 'ana', best: '' }, { ...PUZZLE, by: 'ana', give: '' }]) assert.equal(readThing('x', bad), null);
  const m = readThing('x', { by: 'ana', on: 'start@3,0', name: 'A name that is much longer than it should be' });
  assert.deepEqual([m.kind, m.place, m.name.length, m.stars], ['machine', 'toy', 28, []]);
  assert.equal(starText([[6.51, 5.749], [2, 3]]), '6.5,5.7 2,3');
});
