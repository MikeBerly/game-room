// The tricky worlds of Wiggly Worms: every level is really tricky, really solvable, and measured right.
import { test } from 'node:test';
import assert from 'node:assert';
import { WORM_PACKS, makeWormLevel } from '../worms.js';
import { solveWorms } from '../worms-solve.js';

for (const [p, pack] of WORM_PACKS.entries())
  if (pack.tricky)
    test(`${pack.name}: 24 levels, each measured right`, { concurrency: true }, () => {
      let before = 0;
      const all = new Set();
      for (let l = 0; l < 24; l++) {
        const lv = makeWormLevel(p, l);
        const taken = [...lv.rocks, ...lv.holes.map((h) => h.cell), ...lv.worms.flatMap((w) => w.cells)];
        assert.equal(new Set(taken).size, taken.length, `level ${l + 1} overlaps`);
        const s = solveWorms(lv, { oneWay: pack.oneWay, cap: 12000 });
        assert.equal(s?.moves, lv.par, `level ${l + 1}`);
        assert.equal(s.parks, lv.parks);
        assert.ok(lv.parks >= 2 && lv.parks >= before, `level ${l + 1} gets easier`);
        before = lv.parks;
        all.add(JSON.stringify(lv.worms));
      }
      assert.equal(all.size, 24);
      assert.ok(before >= 9, `the last one only needs ${before}`);
    });
test('hints alone finish a tricky level in the fewest moves', () => {
  for (const p of [4, 5, 6]) {
    const lv = makeWormLevel(p, 12), { oneWay } = WORM_PACKS[p];
    let worms = lv.worms, gone = 0, moves = 0;
    while (worms.length) {
      const { first } = solveWorms({ ...lv, worms }, { oneWay, gone, cap: 12000 });
      const w = worms[first.worm], hole = lv.holes.find((h) => h.color === w.color);
      moves++;
      if (first.way.at(-1)[1] === hole.cell) (worms = worms.filter((x) => x !== w)), gone++;
      else {
        let at = w.cells;
        for (const [end, c] of first.way) at = end === 'head' ? [c, ...at.slice(0, -1)] : [...at.slice(1), c];
        worms = worms.map((x) => (x === w ? { ...w, cells: at } : x));
      }
      assert.ok(moves <= lv.par, `world ${p + 1} took more than ${lv.par}`);
    }
  }
});
