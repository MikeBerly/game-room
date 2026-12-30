// Is the Wobble Bridge fair? Every bridge can be done without a single creak, with its star, alone and by two; children who only
// tap whoever they like get through too, those who think stay dry; and piling up lasts longer the better you are. With the solver
// (wobble3-solve.js) and pretend children (wobble3-child.mjs), who see things late and never stand exactly where they want to.
import { test } from 'node:test';
import assert from 'node:assert';
import { LEVELS } from '../wobble3-levels.js';
import { solve, fetchStar, groupFor, strongFor, easier } from '../wobble3-solve.js';
import { Bridge } from '../wobble3-sim.js';
import { play, pile, turns, KIDS, PILERS } from './wobble3-child.mjs';

const N = 12, many = (f, n = N) => Array.from({ length: n }, (_, i) => f(i + 1)), share = (l, f) => l.filter(f).length / l.length, mid = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];

test('every bridge can be crossed without a creak, with the star; and by two', () => {
  for (const L of LEVELS) {
    assert.ok(solve(L), `${L.id}: no way without a creak`); assert.ok(fetchStar(L), `${L.id}: the star can’t be reached`);
    assert.ok(solve(L, { two: true }), `${L.id}: not by two`);
  }
});

test('help is quick, and knows something at the start of every bridge', () => {
  for (const L of LEVELS) { const t = performance.now(), g = groupFor(new Bridge(L)) || groupFor(new Bridge(L), { creak: true, look: 90 }); assert.ok(g?.who.length, L.id); assert.ok(performance.now() - t < 900, `${L.id}: ${performance.now() - t} ms`); }
});

test('a child who thinks who goes together gets everybody across nearly everywhere, and mostly dry', () => {
  for (const L of LEVELS) { const l = many((i) => play(L, KIDS['almost 6, thinks'], i)); assert.ok(share(l, (q) => q.done) >= 0.85, `${L.id}: ${share(l, (q) => q.done)}`); assert.ok(share(l, (q) => q.dry) >= 0.6, `${L.id} dry: ${share(l, (q) => q.dry)}`); }
});

test('nobody gets stuck: whoever is left over alone can still go, if need be on a stronger bridge', () => {
  let stronger = 0;
  for (const L of LEVELS) for (const f of new Bridge(L).folk) {
    const b = new Bridge(L); b.folk.forEach((o) => { if (o.id !== f.id) o.st = 'home'; });
    const g = strongFor(b); assert.ok(g && g.who.length === 1, `${L.id} ${f.who}`); if (g.bears > b.bears) stronger++;
  }
  assert.ok(stronger > 0 && stronger < 60, `${stronger}`);
  assert.deepEqual([2, 3, 5, 40].map((n) => Math.round(easier({ bears: 10 }, n))), [10, 12, 16, 30]);
});

for (const part of [0, 1, 2]) test(`somebody little who taps anybody gets across every bridge, because the help comes after three splashes (${part + 1} of 3)`, () => {
  let wet = 0, n = 0;
  for (const L of LEVELS.filter((q) => q.n % 3 === part)) for (let s = 1; s <= 4; s++) { const q = play(L, KIDS['almost 4, helped'], s * 5, { limit: 300 }); assert.ok(q.done && q.wet <= 14, `${L.id}: ${JSON.stringify(q)}`); wet += q.wet; n++; }
  assert.ok(wet / n < 3.2, `${wet / n} splashes each`);
});

test('the first bridge of every place is for everybody, whoever they tap', () => {
  const firsts = LEVELS.filter((l, i) => !i || LEVELS[i - 1].place !== l.place);
  assert.equal(firsts.length, 8);
  for (const L of firsts) { const l = many((i) => play(L, KIDS['almost 4, anybody'], i)); assert.equal(share(l, (q) => q.done), 1, L.id); assert.ok(share(l, (q) => q.dry) >= 0.55, `${L.id}: ${share(l, (q) => q.dry)}`); }
  // and most of the others are, too, with a splash here and there
  const rest = LEVELS.map((L) => share(many((i) => play(L, KIDS['almost 6, anybody'], i), 6), (q) => q.done)); assert.ok(rest.filter((v) => v >= 0.6).length >= 34, `${rest}`);
});

test('no bridge crosses itself: the crown takes thinking', () => {
  const crowns = LEVELS.map((L) => share(many((i) => play(L, KIDS['almost 4, anybody'], i), 8), (q) => q.crown)); assert.ok(crowns.filter((c) => c > 0.5).length <= 1, `${crowns}`);
});

test('Pile them up: anybody gets some, better ones get more, and nobody goes on for ever', () => {
  const n = (who, way) => mid(many((i) => pile(PILERS[who], { seed: i, way }).n, 9)), any = n('any, walks', 'slow'), six = n('nearly 6', 'slow'), good = n('good', 'slow'), fast = n('nearly 6', 'fast');
  assert.ok(any >= 6 && any <= 30, `any ${any}`); assert.ok(six > any * 1.8 && six >= 30, `nearly 6: ${six}`); assert.ok(good >= six * 0.9, `good ${good}, six ${six}`); assert.ok(fast < six, `fast ${fast}, slow ${six}`);
  assert.ok(many((i) => pile(PILERS['grown-up'], { seed: i, limit: 1500 }), 4).every((q) => q.over));
});

test('taking turns: little ones get their share, and thinking pays', () => {
  const n = (o) => mid(many((i) => turns({ ...o, seed: i }), 15)), any = n({ any: true }), little = n({ off: 12 }), good = n({ off: 5 });
  assert.ok(any >= 6 && any < 20, `${any}`); assert.ok(little >= 16 && little > any, `${little}`); assert.ok(good > little && good < 70, `${good}`);
});
