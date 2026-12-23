// My adventure: the path, what each stop offers, and when a finished round counts.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { STOPS, LANDS, OFFERS, W, H, gamesAt, whereIs, afterWin, pointsOf, lineOf } from '../adventure.js';
import { joinAll } from '../progress.js';

const code = readFileSync(new URL('../games.js', import.meta.url), 'utf8');

test('every land has a surprise for each stop, a friend and scenery', () => {
  for (const l of LANDS) {
    assert.equal(l.finds.length, STOPS, l.name);
    assert.equal(new Set(l.finds.map(([em]) => em)).size, STOPS, l.name);
    assert.equal(l.pal.length, 2);
    assert.equal([...new Intl.Segmenter().segment(l.decor)].length, 6, l.name);
  }
});
test('the path stays inside the picture, with room between stops', () => {
  LANDS.forEach((l, i) => {
    const pts = pointsOf(i);
    assert.equal(pts.length, STOPS + 1);
    for (const [x, y] of lineOf(pts)) assert.ok(x > 30 && x < W - 30 && y > 150 && y < H - 40, `${l.name} ${x},${y}`);
    pts.forEach((a, n) => pts.slice(n + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 90, `${l.name}: two stops touch`)));
  });
});
test('every game on offer exists and tells the map when a round is finished', () => {
  for (const id of OFFERS.flat()) assert.ok(new RegExp(`^ {4}(${id}: \\{ name|.*\\b${id}: \\['|letter: )`, 'm').test(code), id);
  for (const f of ['hop', 'roll', 'rescue', 'marble', 'wobble', 'puzzles', 'together', 'ispy']) assert.match(readFileSync(new URL(`../${f}.js`, import.meta.url), 'utf8'), /k\.won\?\.\(\)/, f);
});
test('stops offer three different games, and the threes keep changing', () => {
  for (const kid of ['shae', 'ellis', 'x9']) {
    const seen = new Set();
    for (let s = 0; s < STOPS * LANDS.length; s++) {
      const g = gamesAt(kid, s);
      assert.equal(new Set(g).size, 3);
      assert.ok(g.every(Boolean));
      if (s) gamesAt(kid, s - 1).forEach((p) => assert.ok(!g.includes(p), 'the same game twice in a row'));
      seen.add(g.join());
    }
    assert.equal(seen.size, STOPS * LANDS.length);
  }
});
test('only the game picked at the stop counts, once, and not hours later', () => {
  const s = { n: 3, doing: { game: 'count', at: 1000 }, shown: 3 };
  assert.equal(afterWin(s, 'pop', 2000), null);
  assert.equal(afterWin(s, 'count', 1000 + 4 * 3600e3), null);
  const next = afterWin(s, 'count', 2000);
  assert.deepEqual(next, { n: 4, doing: null, shown: 3 });
  assert.equal(afterWin(next, 'count', 2000), null);
  assert.equal(afterWin(undefined, 'count'), null);
});
test('after the last land the path goes round again', () => {
  assert.deepEqual(whereIs(0), { land: 0, stop: 0 });
  assert.deepEqual(whereIs(STOPS), { land: 1, stop: 0 });
  assert.deepEqual(whereIs(STOPS * LANDS.length + 2), { land: 0, stop: 2 });
});
test('two iPads keep the farthest place', () => assert.equal(joinAll({ adventure: { n: 9 } }, { adventure: { n: 4 } }).adventure.n, 9));
test('the way back to the map sits on top of the full-screen games', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8'), z = (c) => Number(css.match(new RegExp(`^\\.${c} \\{[^}]*z-index: (\\d+)`, 'm'))[1]);
  assert.ok(z('adv-back') > z('roll'));
});
