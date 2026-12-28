// Worm Genius: every puzzle can be solved in exactly the moves it says, nobody can go straight home, the groups get
// harder, and the game picks sensible next levels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, PATH, nextUp, howItWent, dayLevel, nameLevels, idOf } from '../genius.js';
import { DAYS, LETTERS, GROUPS } from '../genius-levels.js';
import { fromText, toText, problem, rulesOf } from '../worms-rules.js';
import { solve } from '../worms-solve.js';
import { spice } from '../genius-maker.js';

const right = ({ name, par, code }) => {
  const lv = fromText(code), s = solve(lv, { cap: 60000 });
  assert.equal(problem(lv), '', name);
  assert.equal(toText(lv), code);
  assert.equal(s?.moves, par, `${name}: ${code}`);
  assert.ok(!s.plan[0].home, `${name}: someone can go straight home`);
  assert.ok(lv.worms.length >= 3 && lv.worms.every((v) => v.cells.length >= 3 && v.color < 8), name);
  return lv;
};
for (const [i, g] of PACKS.entries())
  test(`${g.name}: ${g.levels.length} puzzles, all right, each a bit harder than the last`, () => {
    assert.ok(g.levels.length >= 12);
    const boards = g.levels.map(right), feel = GROUPS[i].levels.map((l) => l[3]);
    feel.forEach((f, j) => assert.ok(!j || f >= feel[j - 1] - 0.05, `${g.name} ${j + 1} is easier than the one before`));
    if (i) assert.ok(feel[0] > GROUPS[i - 1].levels[0][3] && feel.at(-1) > GROUPS[i - 1].levels.at(-1)[3], 'harder than the group before');
    const has = { lid: boards.map((b) => b.holes.some((o) => o.lid)), tunnel: boards.map((b) => b.tunnels.length > 0), gate: boards.map((b) => !!b.gate) };
    if (i === 0) assert.ok(![...has.lid, ...has.tunnel, ...has.gate].some(Boolean), 'only worms and holes');
    if (i === 1) assert.ok(has.lid.every(Boolean) && !has.tunnel.some(Boolean) && !has.gate.some(Boolean));
    if (i === 2) assert.ok(has.tunnel.every(Boolean) && !has.gate.some(Boolean));
    if (i === 3) assert.ok(has.gate[0], 'the gate is the new idea here');
    assert.ok(new Set(g.levels.map((l) => l.name)).size >= g.levels.length - 4, 'different shapes');
  });
test('a puzzle for every day: right, the same for everyone, harder toward Sunday, and never quite the same again', () => {
  assert.equal(DAYS.length, 7);
  for (const [d, list] of DAYS.entries()) for (const l of list) right({ name: `day ${d}: ${l[0]}`, par: l[1], code: l[2] });
  const mean = DAYS.map((l) => l.reduce((a, x) => a + x[3], 0) / l.length);
  mean.forEach((m, d) => assert.ok(!d || m > mean[d - 1], `feel by day: ${mean.map((x) => x.toFixed(1))}`));
  assert.deepEqual(dayLevel('2026-12-28', 0), dayLevel('2026-12-28', 0));
  const n = DAYS[3].length, first = dayLevel('2026-12-28', 3), later = dayLevel(new Date(Date.UTC(2026, 11, 28 + 7 * n)).toISOString().slice(0, 10), 3);
  assert.equal(first.code, later.code);
  assert.equal(later.par, solve(later.board, { cap: 60000 }).moves);
  assert.notDeepEqual(later.board, fromText(first.code));
  assert.ok(dayLevel('2020-01-06', 2).par, 'an iPad with the wrong date still gets one');
});
test('letters for the names: right, A to Z, and another one for a second L', () => {
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') for (const [par, code] of LETTERS[ch]) right({ name: ch, par, code });
  const ellis = nameLevels('Ellis');
  assert.equal(ellis.map((l) => l.name).join(''), 'ELLIS');
  assert.notEqual(ellis[1].id, ellis[2].id);
  assert.equal(nameLevels('Zoë 2').map((l) => l.name).join(''), 'ZOE');
  assert.deepEqual(nameLevels('👶'), []);
});
test('every puzzle has its own name to be saved under', () => {
  const ids = [...PATH.map((l) => l.id), ...DAYS.flat().map((l) => idOf(l[2])), ...Object.values(LETTERS).flat().map((l) => idOf(l[1]))];
  assert.equal(new Set(ids).size, ids.length);
});
test('Next: quick solvers jump ahead but never past a new idea, and lots of help leads back to an easier one', () => {
  const path = Array.from({ length: 12 }, (_, i) => ({ id: i, idea: i % 6 === 0 })), done = (...a) => Object.fromEntries(a.map((i) => [i, 1]));
  assert.equal(nextUp(path, 0, 'fast', done(0)), 4);
  assert.equal(nextUp(path, 0, 'well', done(0)), 2);
  assert.equal(nextUp(path, 0, 'helped', done(0)), 1);
  assert.equal(nextUp(path, 4, 'fast', done(0, 4)), 6, 'the new idea at 6 comes first');
  assert.equal(nextUp(path, 4, 'fast', done(0, 4, 6)), 8);
  assert.equal(nextUp(path, 4, 'stuck', done(0, 4)), 3);
  assert.equal(nextUp(path, 11, 'fast', done(0, 4, 6, 11)), 10, 'at the end: the hardest one left');
  assert.equal(nextUp(path, 11, 'helped', done(0, 4, 6, 11)), 1);
  assert.equal(nextUp(path, 3, 'well', done(...path.map((l) => l.id))), -1);
  assert.equal(howItWent({ hints: 0, resets: 0, secs: 45 }, 8), 'fast');
  assert.equal(howItWent({ hints: 0, resets: 1, secs: 45 }, 8), 'well');
  assert.equal(howItWent({ hints: 0, resets: 0, secs: 90 }, 8), 'well');
  assert.equal(howItWent({ hints: 1, resets: 0, secs: 9 }, 8), 'helped');
  assert.equal(howItWent({ hints: 3, resets: 0, secs: 9 }, 8), 'stuck');
});
test('how hot a home-made puzzle is', () => assert.deepEqual([0, 1, 2, 3, 6, 9, 10, 20].map(spice), [0, 1, 1, 2, 3, 4, 5, 5]));
