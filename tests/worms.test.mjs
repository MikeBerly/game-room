// Wiggly Worms: every level can be solved, nothing overlaps, and later levels make more worms wait.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { pickerHTML, nextLevel } from '../puzzles.js';
import { WORM_PACKS, makeWormLevel, routeHome, blockedFor, crawl } from '../worms.js';

for (const [p, pack] of WORM_PACKS.entries())
  if (!pack.tricky) test(`${pack.name}: all 24 levels can be solved`, () => {
    const waits = [];
    for (let l = 0; l < 24; l++) {
      const { n, holes, rocks, worms } = makeWormLevel(p, l);
      const taken = [...rocks, ...holes.map((h) => h.cell), ...worms.flatMap((w) => w.cells)];
      assert.equal(new Set(taken).size, taken.length, `level ${l + 1} overlaps`);
      assert.ok(taken.every((c) => c >= 0 && c < n * n));
      const home = (w, left) => routeHome(w.cells, holes.find((h) => h.color === w.color).cell, blockedFor(w, left, holes, rocks), n);
      waits.push(worms.filter((w) => !home(w, worms)).length);
      for (let left = worms; left.length; left = left.slice(1)) {
        const way = home(left[0], left);
        assert.ok(way, `level ${l + 1}: worm ${worms.length - left.length + 1} can't get home`);
        let at = left[0].cells;
        for (const [end, c] of way) {
          const tip = end === 'head' ? at[0] : at.at(-1);
          assert.equal(Math.abs((tip % n) - (c % n)) + Math.abs(Math.floor(tip / n) - Math.floor(c / n)), 1, 'one square at a time');
          at = crawl(at, end, c);
        }
      }
    }
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    assert.ok(sum(waits.slice(12)) > sum(waits.slice(0, 12)), `worms that must wait: ${waits}`);
  });
test('a level is the same every time, and in every browser', () => {
  assert.deepEqual(makeWormLevel(1, 6), makeWormLevel(1, 6));
  assert.doesNotMatch(readFileSync(new URL('../worms.js', import.meta.url), 'utf8'), /sort\(\(\) =>/); // each browser would shuffle differently
});
test('every level is open from the start, and Next always leads on', () => {
  const html = pickerHTML((x) => x, WORM_PACKS, { done: {} }, '');
  assert.equal(html.match(/data-lv=/g).length, 168);
  assert.doesNotMatch(html, /disabled|🔒/);
  assert.deepEqual(nextLevel({ done: { '3-5': 'star' } }, WORM_PACKS, 3, 5), [3, 6]);
  assert.match(pickerHTML((x) => x, [{ n: 5, name: 'A', em: '' }, { n: 6, name: 'B', em: '' }], { done: {} }, ''), /🔒/); // the other puzzles keep their locks
});
