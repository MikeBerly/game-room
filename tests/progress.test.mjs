// The progress backup never loses anything, whichever iPad is ahead.
import { test } from 'node:test';
import assert from 'node:assert';
import { createProgress, joinAll, readAll, changes } from '../progress.js';

const merge = (a, b) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' ? merge(out[k], v) : v;
  return out;
};
function cloud() {
  const recs = {}, subs = {};
  let writes = 0;
  return {
    recs, writes: () => writes,
    live: {
      watch(n, cb) { (subs[n] ||= new Set()).add(cb); cb(recs[n] || {}); return () => subs[n].delete(cb); },
      async update(n, f) { if (++writes > 50) throw new Error('iPads are writing back and forth'); recs[n] = merge(recs[n] || {}, f); subs[n]?.forEach((cb) => cb(recs[n])); },
    },
  };
}
const ipad = (start = {}) => {
  const d = structuredClone(start);
  return { d, get: (k) => (d[k] === undefined ? null : structuredClone(d[k])), set: (k, v) => (d[k] = structuredClone(v)) };
};
const A = {
  levels: { s: { count: 3, words: 1 } }, 'wobble.s': { stars: { 0: 3, 1: 1 }, hat: 'top', best: 20 }, 'paths.s': { done: { '0-0': 'star', '0-1': 'done' } },
  hoops: { s: { 'world.easy': 9, 'race.easy': 12 } }, togetherBest: { s: { tower: 14 } }, jarRace: { s: { 20: 9000 } },
  'dressup.s': { me: { skin: 1 }, wardrobe: [{ skin: 2 }, { skin: 3 }] },
};
const B = {
  levels: { s: { count: 2, add: 4 } }, 'wobble.s': { stars: { 1: 3, 2: 2 }, plank: 'gold' }, 'paths.s': { done: { '0-1': 'star' } },
  hoops: { s: { 'world.easy': 7, 'race.easy': 5 } }, 'dressup.s': { me: { skin: 5 }, meAt: 50, wardrobe: [{ skin: 3 }, { skin: 4, at: 9 }] },
};

test('a new iPad gets everything back', () => {
  const c = cloud(), a = ipad(A), fresh = ipad();
  createProgress({ live: c.live, device: a }).sync('s');
  createProgress({ live: c.live, device: fresh }).sync('s');
  assert.deepEqual(readAll(fresh, 's'), readAll(a, 's'));
});
test('two iPads end up with the best of both, and then stay quiet', () => {
  const c = cloud(), a = ipad(A), b = ipad(B);
  const pa = createProgress({ live: c.live, device: a }), pb = createProgress({ live: c.live, device: b });
  pa.sync('s'); pb.sync('s'); pa.sync('s');
  for (const d of [a, b]) {
    assert.deepEqual(d.d['wobble.s'].stars, { 0: 3, 1: 3, 2: 2 });
    assert.deepEqual(d.d['paths.s'].done, { '0-0': 'star', '0-1': 'star' });
    assert.equal(d.d.hoops.s['world.easy'], 7);
    assert.equal(d.d.hoops.s['race.easy'], 12);
    assert.equal(d.d['dressup.s'].me.skin, 5, 'the newest "me" wins');
    assert.equal(d.d['dressup.s'].wardrobe.length, 3);
  }
  assert.equal(a.d['wobble.s'].hat, 'top');
  assert.equal(b.d.levels.s.count, 2, 'an iPad keeps its own level');
  const n = c.writes();
  pa.sync('s'); pb.sync('s'); pa.sync('s');
  assert.equal(c.writes(), n);
});
test('a stale empty copy never wipes the shared record', () => {
  const next = joinAll({}, readAll(ipad({ levels: { s: { count: 2 } } }), 's'));
  assert.deepEqual(changes({}, next), { levels: { count: 2 } });
});
test('other players are left alone', () => {
  const c = cloud(), a = ipad({ levels: { s: { count: 3 }, e: { pop: 2 } } });
  createProgress({ live: c.live, device: a }).sync('s');
  assert.deepEqual(a.d.levels.e, { pop: 2 });
  assert.equal(c.recs['progress-e'], undefined);
});
test('Worm Genius: crowns, solved puzzles and home-made ones come back, thrown-away ones don’t', () => {
  const a = ipad({ 'genius.s': { best: { g1: 8, g2: 9 }, done: { g1: 1, g2: 1 }, seen: { start: 1 }, made: { m1: { name: 'One', code: 'x', par: 4, at: 5 }, m2: { name: 'Two', code: 'y', par: 6, at: 6 } }, next: { id: 'g3', at: 10 } }, 'geniuslog.s': [{ tag: 'Hard 1' }] });
  const b = ipad({ 'genius.s': { best: { g1: 7 }, done: { g1: 1, g4: 1 }, seen: { lid: 1 }, made: { m1: { gone: true, at: 9 } }, next: { id: 'g9', at: 20 } } });
  const c = cloud(), pa = createProgress({ live: c.live, device: a }), pb = createProgress({ live: c.live, device: b });
  pa.sync('s'); pb.sync('s'); pa.sync('s');
  for (const { d } of [a, b]) {
    const g = d['genius.s'];
    assert.deepEqual(g.best, { g1: 7, g2: 9 }, 'the fewest moves');
    assert.deepEqual(g.done, { g1: 1, g2: 1, g4: 1 });
    assert.deepEqual(g.seen, { start: 1, lid: 1 });
    assert.equal(g.next.id, 'g9', 'on from the last one played');
    assert.ok(g.made.m1.gone, 'thrown away stays thrown away');
    assert.equal(g.made.m2.name, 'Two');
  }
  assert.equal(b.d['geniuslog.s'], undefined, 'the grown-ups’ log stays on its own iPad');
});
test('Air hockey: stars from both iPads are put together, and each iPad keeps its own seats and speed', () => {
  const a = ipad({ 'hockey.s': { stars: { bear1: 1, bear2: 3 }, crowns: { bear1: 1 }, num: { find3: 2 }, trick: { a1: 3 }, streak: { slow: 4 }, wins: { bear: 4, dragon: 1 }, losses: { bear: 1 }, ribbons: { bear: 1 }, high: 12, kit: { puck: 'cookie', at: 5 }, seats: [{ type: 'kid', id: 's' }], speed: 'slow', ease: { slow: 0.3 } } });
  const b = ipad({ 'hockey.s': { stars: { bear1: 6 }, crowns: {}, num: { find3: 3, find5: 1 }, trick: {}, streak: { slow: 2, fast: 1 }, wins: { bear: 2, dino: 3 }, losses: { dragon: 5 }, ribbons: { bear: 2, dino: 1 }, quick: { foe: 'dino' }, kit: { puck: 'donut', paddle: 'star', at: 9 }, speed: 'zoom' } });
  const c = cloud(), pa = createProgress({ live: c.live, device: a }), pb = createProgress({ live: c.live, device: b });
  pa.sync('s'); pb.sync('s'); pa.sync('s');
  for (const { d } of [a, b]) {
    const h = d['hockey.s'];
    assert.deepEqual([h.stars, h.crowns, h.num, h.trick, h.streak, h.high], [{ bear1: 7, bear2: 3 }, { bear1: 1 }, { find3: 3, find5: 1 }, { a1: 3 }, { slow: 4, fast: 1 }, 12]);
    assert.deepEqual([h.kit.puck, h.kit.paddle], ['donut', 'star'], 'the things picked last');
  }
  assert.deepEqual([a, b].map(({ d }) => [d['hockey.s'].wins, d['hockey.s'].losses, d['hockey.s'].ribbons]), Array(2).fill([{ bear: 4, dragon: 1, dino: 3 }, { bear: 1, dragon: 5 }, { bear: 3, dino: 1 }]), 'quick matches');
  assert.equal(a.d['hockey.s'].quick, undefined, 'who was chosen last stays on its own iPad');
  assert.deepEqual([a.d['hockey.s'].speed, a.d['hockey.s'].ease, a.d['hockey.s'].seats.length], ['slow', { slow: 0.3 }, 1]);
  assert.deepEqual([b.d['hockey.s'].speed, b.d['hockey.s'].seats], ['zoom', undefined]);
  const n = c.writes();
  pa.sync('s'); pb.sync('s');
  assert.equal(c.writes(), n);
  const empty = ipad({ 'hockey.s': { stars: {}, crowns: {}, kit: {}, speed: 'slow' } });
  assert.equal(readAll(empty, 's').hockey, undefined, 'nothing to keep yet');
});
