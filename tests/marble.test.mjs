// Every Marble Run puzzle can be solved with all its stars, and isn't solved before a piece is placed.
import { test } from 'node:test';
import assert from 'node:assert';
import { LEVELS } from '../marble-levels.js';
import { fits, roll } from '../marble-sim.js';

LEVELS.forEach((L, i) =>
  test(`puzzle ${i + 1}`, () => {
    const all = [...L.fixed, ...L.give];
    for (const p of all) assert.ok(fits(all, p, p), `${p.k} overlaps something`);
    const r = roll(all, L.stars);
    assert.equal(r.state, 'cup');
    assert.equal(r.stars.size, 3);
    assert.notEqual(roll(L.fixed).state, 'cup');
  })
);
