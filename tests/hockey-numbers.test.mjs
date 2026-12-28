// Air hockey's number shoot: every question has its answer on exactly one sign, the numbers stay in the range of the level, and
// what is said fits what is shown.
import { test } from 'node:test';
import assert from 'node:assert';
import { NUMBERS, ask, picsOf, starsFor } from '../hockey-numbers.js';
import { seeded } from '../hockey-math.js';

const text = (html) => html.replace(/<s>.*?<\/s>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

test('every question can be answered, on one sign only', () => {
  assert.equal(new Set(NUMBERS.map((l) => l.id)).size, NUMBERS.length);
  for (const lv of NUMBERS) for (let seed = 1; seed <= 40; seed++) {
    const rnd = seeded(seed * 977), pics = new Set(picsOf(lv));
    let was = null, up = null;
    for (let k = 0; k < Math.min(lv.list?.length || lv.n, 40); k++) {
      const q = ask(lv, k, rnd, was), what = `${lv.id}, question ${k + 1}: ${q.answer}`;
      if (q.signs) up = q.signs.flat();
      assert.ok(up?.length >= 3, what);
      assert.equal(up.filter((n) => n === q.answer).length, 1, `${what} on [${up}]`);
      assert.equal(new Set(up).size, up.length, `${what}: twice the same on [${up}]`);
      assert.ok(up.every((n) => Number.isInteger(n) && n >= 0 && pics.has(`n${n}`)), `${what}: [${up}]`);
      assert.ok(q.show && !/undefined|NaN/.test(q.show + (q.say || '') + (q.yes || '') + (q.find || '') + (q.later || '')), what);
      if (lv.kind !== 'order' && lv.kind !== 'high' && lv.to > lv.from + 1) assert.notEqual(q.answer, was, `${what}: twice in a row`);
      was = q.answer;
    }
  }
});

test('the sums are right, and the hint doesn’t give the answer away at once', () => {
  const rnd = seeded(5);
  for (const lv of NUMBERS) for (let i = 0; i < 60; i++) {
    const q = ask(lv, 0, rnd), say = q.say || '';
    if (lv.kind === 'find') assert.ok(say.includes(String(q.answer)), say);
    if (lv.kind === 'add') { const [a, b] = text(q.show).match(/\d+/g).map(Number); assert.equal(a + b, q.answer, q.show); }
    if (lv.kind === 'take') { const [a, b] = text(q.show).match(/\d+/g).map(Number); assert.equal(a - b, q.answer, q.show); }
    if (lv.kind === 'plus1') assert.equal(+text(q.show).match(/\d+/)[0] + 1, q.answer);
    if (lv.kind === 'next') { const n = text(q.show).match(/\d+/g).map(Number); assert.deepEqual(n, [q.answer - 2, q.answer - 1]); }
    if (lv.kind === 'count') assert.equal([...q.show.matchAll(/<i[ >]/g)].length || [...text(q.show).replace(/\s|\uFE0F/g, '')].length, q.answer, q.show);
    if (['add', 'take', 'plus1', 'next', 'count', 'gap'].includes(lv.kind)) assert.ok(!new RegExp(`\\b${q.answer}\\b`).test(say.replace(/\d+ (and|take away) \d+|\d+, \d+/, '')) || lv.kind === 'count', `${lv.id}: "${say}" (${q.answer})`);
  }
});

test('three stars for no more than one wrong, and always at least one', () => {
  assert.deepEqual([0, 1, 2, 4, 5, 50].map(starsFor), [3, 3, 2, 2, 1, 1]);
});
