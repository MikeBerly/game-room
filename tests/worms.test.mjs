// Wiggly Worms: every level is in order and can be solved, later levels make more worms wait, the tricky worlds are
// measured right, and nobody's saved stars moved to another level.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { WORM_PACKS, ORDER, makeWormLevel, boardFor, nextWorm } from '../worms.js';
import { problem, rulesOf } from '../worms-rules.js';
import { solve } from '../worms-solve.js';

const all = [...Array(24).keys()];
for (const [p, pack] of WORM_PACKS.entries())
  test(`${pack.name}: 24 levels that work`, () => {
    const levels = all.map((l) => boardFor(p, l)), waits = [];
    let before = 0;
    assert.equal(new Set(levels.map((lv) => JSON.stringify(lv.worms))).size, 24);
    levels.forEach((lv, l) => {
      assert.equal(problem(lv), '', `level ${l + 1}`);
      const s = solve(lv, { twoWay: !pack.oneWay, cap: 12000 });
      assert.ok(s?.plan, `level ${l + 1} can't be solved`);
      if (pack.tricky) {
        assert.equal(s.moves, lv.par, `level ${l + 1}`);
        assert.ok(s.parks >= 2 && s.parks >= before, `level ${l + 1} gets easier`);
        before = s.parks;
      } else {
        // The gentle worlds: nobody ever has to move aside for someone else.
        assert.equal(s.parks, 0);
        const R = rulesOf(lv, { twoWay: true });
        waits.push(lv.worms.filter((_, i) => !solve({ ...lv, worms: [lv.worms[i]], holes: [R.holeOf(i)], floor: lv.floor.map((f, c) => f && !lv.worms.some((v, j) => j !== i && v.cells.includes(c)) && !lv.holes.some((o) => o !== R.holeOf(i) && o.cell === c)) }, { twoWay: true })?.plan).length);
      }
    });
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    if (!pack.tricky) assert.ok(sum(waits.slice(12)) > sum(waits.slice(0, 12)), `worms that must wait: ${waits}`);
  });
test('a level is the same every time and in every browser, and the same as when the stars were won', () => {
  assert.deepEqual(makeWormLevel(1, 6), makeWormLevel(1, 6));
  assert.doesNotMatch(readFileSync(new URL('../worms.js', import.meta.url), 'utf8'), /sort\(\(\) =>/); // each browser would shuffle differently
  const h = createHash('sha256');
  for (let p = 0; p < 7; p++) for (const l of all) { const { n, rocks, holes, worms } = makeWormLevel(p, l); h.update(JSON.stringify([n, rocks, holes.map((o) => [o.cell, o.color, o.lid || 0]), worms.map((v) => [v.color, v.cells])])); }
  assert.equal(h.digest('hex').slice(0, 16), 'e74b992ea488668b');
});
test('numbers up to ten, and only up to five at first', () => {
  const numbers = (l) => boardFor(8, l).worms.map((v) => v.color + 1);
  assert.ok(all.slice(0, 8).every((l) => Math.max(...numbers(l)) <= 5));
  assert.equal(Math.max(...all.flatMap(numbers)), 10);
});
test('Next always leads on, and ends when everything is solved', () => {
  assert.deepEqual([...ORDER].sort((a, b) => a - b), WORM_PACKS.map((_, i) => i));
  assert.deepEqual(nextWorm({}, 3, 5), [3, 6]);
  assert.deepEqual(nextWorm({ '3-6': 'done' }, 3, 5), [3, 7]);
  const done = Object.fromEntries(all.map((l) => [`7-${l}`, 'star']));
  assert.deepEqual(nextWorm(done, 7, 23), [ORDER[1], 0], 'on to the next world');
  for (const p of ORDER) for (const l of all) done[`${p}-${l}`] = 'star';
  assert.equal(nextWorm(done, 0, 0), null);
});
