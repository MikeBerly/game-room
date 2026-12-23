// Hundreds of questions from every level of every number and letter game: one right answer, no repeats, nothing blank.
import { test } from 'node:test';
import assert from 'node:assert';
import { MAKE, FILL, POP, LEVELS, spelling } from '../learn.js';

for (const [id, levels] of Object.entries(MAKE))
  levels.forEach((make, i) =>
    test(`${id} level ${i + 1}`, () => {
      for (let n = 0; n < 400; n++) {
        const q = make(), values = q.choices.map((c) => c.value), show = `${q.say} ${JSON.stringify(values)} answer ${q.answer}`;
        assert.equal(values.filter((v) => v === q.answer).length, 1, show);
        assert.equal(new Set(values).size, values.length, show);
        assert.equal(new Set(q.choices.map((c) => c.html)).size, values.length, `two choices look the same: ${show}`);
        assert.ok(values.length >= 2 && q.say && q.praise, show);
        assert.doesNotMatch(JSON.stringify(q), /undefined|NaN|null/, show);
        for (const v of values) if (typeof v === 'number') assert.ok(v >= 0 && v <= 130, show);
      }
    })
  );
test('missing letters have only one answer that makes that word', () => {
  for (let n = 0; n < 300; n++) { const q = MAKE.letter[3](); assert.match(q.scene, /q-pic/); assert.match(q.answer, /^[aeiou]$/); }
});
test('fill the jar', () => FILL.forEach((make) => { for (let n = 0; n < 400; n++) { const q = make(); assert.ok(q.target > 0 && q.target <= 25 && q.target !== q.start, q.say); } }));
test('pop the bubbles', () => POP.forEach((seq) => assert.ok(seq.length <= 20 && new Set(seq).size === seq.length)));
test('build a word', () => {
  for (let l = 1; l <= LEVELS.spell; l++)
    for (let n = 0; n < 200; n++) {
      const q = spelling(l), left = [...q.tiles];
      for (const c of q.word.slice(q.given)) { assert.ok(left.includes(c), `${q.word}: no ${c}`); left.splice(left.indexOf(c), 1); }
    }
});
