// Worm Genius: every puzzle can be solved in exactly the moves it says, nobody can go straight home, the groups get
// harder, and the game picks sensible next levels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, PATH, nextUp, howItWent, dayLevel, nameLevels, goOn, idOf } from '../genius.js';
import { DAYS, LETTERS, GROUPS } from '../genius-levels.js';
import { EASIER, DAYS_BOTH, LETTERS_BOTH } from '../genius-ways.js';
import { fromText, toText, problem, rulesOf } from '../worms-rules.js';
import { solve } from '../worms-solve.js';
import { rate, heat, dice } from '../worms-rate.js';
import { boardMaker } from '../worms-make.js';
import { SHAPES, STARTERS } from '../worms-shapes.js';
import { HOT, peppers } from '../genius-maker.js';

const right = ({ name, par, code, both = false }) => {
  const lv = fromText(code), s = solve(lv, { cap: 60000, twoWay: both });
  assert.equal(problem(lv), '', name);
  assert.equal(toText(lv), code);
  assert.equal(s?.moves, par, `${name}: ${code}`);
  assert.ok(!s.plan[0].home, `${name}: someone can go straight home`);
  assert.ok(lv.worms.length >= 3 && lv.worms.every((v) => v.cells.length >= 3 && v.color < 8), name);
  return lv;
};
const kinds = (b) => [b.holes.some((o) => o.lid) && 'lid', b.tunnels.length > 0 && 'tunnel', !!b.gate && 'gate'].filter(Boolean);
const [tangles, ahead] = PACKS, tries = (g) => g.levels.map((l) => l[3]), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
test('Tangles: both ways, one new thing at a time, from easy to really tricky, and nobody can get stuck', () => {
  assert.equal(tangles.levels.length, 24);
  const boards = tangles.levels.map(right), met = new Set(), t = tries(EASIER[0]);
  boards.forEach((b, j) => {
    const news = kinds(b).filter((k) => !met.has(k));
    assert.ok(news.length < 2, `${j + 1} brings in ${news.join(' and ')} at once`);
    assert.equal(tangles.levels[j].idea, !j || news.length > 0);
    news.forEach((k) => met.add(k));
  });
  assert.deepEqual([...met], ['lid', 'tunnel', 'gate']);
  assert.ok(boards.slice(0, 8).every((b) => !kinds(b).length), 'first eight: only worms and holes');
  assert.ok(t[0] < 3 && t[1] < 6, `two warm-ups: ${t.slice(0, 2)}`);
  const parts = [t.slice(2, 8), t.slice(8, 13), t.slice(13, 18), t.slice(18)], top = parts.map((p) => Math.max(...p)); // plain, lids, swirls, gates
  parts.forEach((p, k) => assert.ok(!k || (p[0] < 10 && top[k] > top[k - 1] * 1.3), `each new thing starts easy and ends higher: ${t.join(' ')}`));
  for (const p of parts) p.forEach((x, k) => assert.ok(!k || x > p[k - 1] * 0.7, `no big steps back: ${p.join(' ')}`));
  assert.ok(mean(t.slice(-3)) > 60 && Math.max(...t) < 400, `${t.slice(-3)}`);
  assert.ok(new Set(tangles.levels.map((l) => l.name)).size >= 14, 'different shapes');
});
test('Think Ahead: forward only, small, easier than Hard, and few ways to get stuck', () => {
  assert.equal(ahead.levels.length, 12);
  const boards = ahead.levels.map(right), t = tries(EASIER[1]);
  assert.ok(boards.every((b) => !kinds(b).length && b.worms.length <= 4));
  assert.ok(boards.slice(0, 3).every((b) => b.worms.length === 3));
  assert.ok(t[0] < 5 && mean(t.slice(6)) > mean(t.slice(0, 6)) && Math.max(...t) < 30, t.join(' '));
  const hard = GROUPS[0].levels.map((l) => rate(fromText(l[2]), { cap: 60000, tries: 900, seed: 7, blind: true, foresight: false }));
  const now = boards.map((b) => rate(b, { cap: 60000, tries: 900, seed: 7, blind: true, foresight: false }));
  assert.ok(mean(now.map((x) => x.tries)) < mean(hard.map((x) => x.tries)) / 2, 'well below Hard');
  assert.ok(mean(now.map((x) => x.dead)) < mean(hard.map((x) => x.dead)) * 0.7, `ways to get stuck: ${mean(now.map((x) => x.dead)).toFixed(2)} and ${mean(hard.map((x) => x.dead)).toFixed(2)}`);
});
test('both ways: there is not one position without a way home, in any of them', () => {
  for (const code of [...EASIER[0].levels.map((l) => l[2]), ...DAYS_BOTH.flat().map((l) => l[2]), ...Object.values(LETTERS_BOTH).flat().map((l) => l[1])]) assert.equal(rate(fromText(code), { twoWay: true, cap: 60000, tries: 1 })?.dead, 0, code);
});
test('the gentler puzzles have the tries they say', () => {
  for (const [i, g] of EASIER.entries())
    for (const [name, , code, say] of g.levels) {
      const got = rate(fromText(code), { twoWay: !i, blind: true, foresight: false, cap: 58000, tries: 1500, seed: 21 }).tries;
      assert.equal(+got.toFixed(1), say, `${g.name}: ${name}`);
    }
});
for (const [i, g] of PACKS.slice(EASIER.length).entries())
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
  const feels = DAYS.map((l) => l.reduce((a, x) => a + x[3], 0) / l.length);
  feels.forEach((m, d) => assert.ok(!d || m > feels[d - 1], `feel by day: ${feels.map((x) => x.toFixed(1))}`));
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
test('both ways too: a puzzle for every day and two for every letter, never the same one as forward only', () => {
  assert.equal(DAYS_BOTH.length, 7);
  for (const [d, list] of DAYS_BOTH.entries()) {
    assert.ok(list.length >= 8, `${list.length} weeks`);
    for (const l of list) right({ name: `day ${d}: ${l[0]}`, par: l[1], code: l[2], both: true });
  }
  const m = DAYS_BOTH.map((l) => mean(l.map((x) => Math.log2(x[3]))));
  m.forEach((x, d) => assert.ok(!d || x > m[d - 1], `tries by day: ${m.map((y) => (2 ** y).toFixed(0))}`));
  const day = dayLevel('2026-12-28', 2, true), n = DAYS_BOTH[2].length, later = dayLevel(new Date(Date.UTC(2026, 11, 28 + 7 * n)).toISOString().slice(0, 10), 2, true);
  assert.ok(day.both && day.id !== dayLevel('2026-12-28', 2).id);
  assert.equal(solve(later.board, { cap: 60000, twoWay: true }).moves, later.par);
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    assert.equal(LETTERS_BOTH[ch].length, 2, ch);
    for (const [par, code] of LETTERS_BOTH[ch]) right({ name: ch, par, code, both: true });
  }
  const leo = nameLevels('Leo', true);
  assert.ok(leo.every((l) => l.both) && leo.every((l, i) => l.id !== nameLevels('Leo')[i].id));
});
test('Play: old saves start with the new easy ones, unless they had got far', () => {
  const at = PATH.findIndex((l) => l.g === EASIER.length) + 2, old = { id: PATH[at].id, at: 5 }, done = (n) => Object.fromEntries(PATH.slice(at - 2).filter((l) => l.id !== old.id).slice(0, n).map((l) => [l.id, 1]));
  assert.equal(goOn(PATH, { next: null, done: {} }), PATH[0]);
  assert.equal(goOn(PATH, { next: old, done: done(2) }), PATH[0]);
  assert.equal(goOn(PATH, { next: old, done: done(9) }), PATH[at]);
  assert.equal(goOn(PATH, { next: { ...old, v: 2 }, done: done(2) }), PATH[at]);
  assert.equal(goOn(PATH, { next: old, done: Object.fromEntries(PATH.map((l) => [l.id, 1])) }), PATH.at(-1));
});
test('every puzzle has its own name to be saved under', () => {
  const ids = [...PATH.map((l) => l.id), ...DAYS_BOTH.flat().map((l) => 'b' + idOf(l[2])), ...Object.values(LETTERS_BOTH).flat().map((l) => 'b' + idOf(l[1])), ...DAYS.flat().map((l) => idOf(l[2])), ...Object.values(LETTERS).flat().map((l) => idOf(l[1]))];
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
  assert.equal(nextUp(path.map((l, i) => ({ ...l, both: i < 4 })), 4, 'stuck', done(0, 4)), 5, 'never back from forward only to a both-ways one: those end up harder');
  assert.equal(nextUp(path, 11, 'fast', done(0, 4, 6, 11)), 10, 'at the end: the hardest one left');
  assert.equal(nextUp(path, 11, 'helped', done(0, 4, 6, 11)), 1);
  assert.equal(nextUp(path, 3, 'well', done(...path.map((l) => l.id))), -1);
  assert.equal(howItWent({ hints: 0, resets: 0, secs: 45 }, 8), 'fast');
  assert.equal(howItWent({ hints: 0, resets: 1, secs: 45 }, 8), 'well');
  assert.equal(howItWent({ hints: 0, resets: 0, secs: 90 }, 8), 'well');
  assert.equal(howItWent({ hints: 1, resets: 0, secs: 9 }, 8), 'helped');
  assert.equal(howItWent({ hints: 3, resets: 0, secs: 9 }, 8), 'stuck');
  assert.equal(howItWent({ hints: 0, resets: 0, secs: 9, backs: 1 }, 8), 'helped');
});
test('how hard: the yardstick gives every level the feel it was chosen by', () => {
  for (const g of GROUPS) for (const [name, , code, feel] of g.levels) assert.equal(+rate(fromText(code), { cap: 60000, tries: 900, seed: 99 }).feel.toFixed(2), feel, `${g.name}: ${name}`);
});
test('how hot: in words that match the groups', () => {
  const hot = (parks, feel) => HOT[heat({ parks, feel })];
  assert.deepEqual([hot(0, 1.5), hot(1, 2), hot(2, 5.6), hot(4, 8), hot(5, 9.5), hot(6, 12), hot(9, 15)], ['Too easy', 'Easy', 'Hard', 'Harder', 'Expert', 'Genius!', 'Impossible?!']);
  assert.equal(HOT[heat({ parks: 0, feel: 6 })], 'Hard', 'with a gate, the order can be the puzzle');
  assert.equal(HOT[heat({ parks: 2 })], 'Easy', 'too big a board to try everything: a guess');
  assert.deepEqual([0, 1, 5, 6].map(peppers), ['🥱', '🌶️', '🌶️🌶️🌶️🌶️🌶️', '🔥🔥🔥']);
});
test('the magic wand: whatever it changes, the board still follows the rules', () => {
  const r = dice(3), kinds = [{}, { lid: true }, { tunnel: true }, { gate: true }, { lid: true, tunnel: true, gate: true }];
  let changed = 0, grown = 0;
  for (const kind of kinds) for (const name of STARTERS) {
    const make = boardMaker(r, { ...kind, count: 3, len: [3, 4] });
    let lv = null;
    for (let t = 0; t < 60 && !lv; t++) lv = make.start(fromText(`${SHAPES[name]}~~~~`));
    assert.ok(lv, `${name} gets a board`);
    for (let k = 0; k < 60; k++) {
      const more = k % 20 === 19, next = more ? make.grow(lv) : make.change(lv);
      if (!next) continue;
      if (more) {
        assert.equal(next.worms.length, lv.worms.length + 1);
        assert.equal(new Set(next.worms.map((v) => v.color)).size, next.worms.length, 'a color of its own');
        assert.ok(next.holes.some((o) => o.color === next.worms.at(-1).color), 'and its own hole');
        grown++;
      } else changed++;
      assert.equal(problem(next), '', `${name}: ${toText(next)}`);
      assert.equal(toText(fromText(toText(next))), toText(next));
      lv = next;
    }
  }
  assert.ok(changed > 500 && grown > 20, `${changed} changes, ${grown} more worms`);
});
