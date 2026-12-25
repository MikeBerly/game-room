// Dinosaurs: every one is drawn, fed the right thing, and can be found.
import { test } from 'node:test';
import assert from 'node:assert';
import { DINOS, dinoSVG } from '../dino-art.js';
import { CHOICES, FOODS, question, clutch, aDino } from '../dino.js';
import { heroSVG } from '../hero.js';

test('every dinosaur draws, with a head that can chomp, and eats one of the foods', () => {
  assert.equal(new Set(DINOS.map((d) => d.id)).size, DINOS.length);
  for (const d of DINOS) {
    const s = dinoSVG(d.id);
    assert.match(s, /class="d-head"/, d.id);
    assert.match(s, /class="d-eye"/, d.id);
    assert.doesNotMatch(s, /undefined|NaN/, d.id);
    assert.ok(FOODS[d.eats], d.id);
    assert.ok(d.voice > 0);
    assert.match(heroSVG({ kind: 'dino', look: { id: d.id } }), /<svg/);
  }
  for (const f of Object.keys(FOODS)) assert.ok(DINOS.some((d) => d.eats === f), f);
});
test('questions: the answer is there once, all different, never the same twice in a row', () => {
  let before;
  for (const n of CHOICES)
    for (let i = 0; i < 300; i++) {
      const q = question(n, before);
      assert.equal(new Set(q.choices).size, n);
      assert.ok(q.choices.includes(q.answer));
      assert.notEqual(q.answer.id, before);
      before = q.answer.id;
    }
});
test('two nests are enough to meet every dinosaur', () => {
  const got = {};
  for (let i = 0; i < 2; i++) for (const d of clutch(got)) got[d.id] = 1;
  assert.equal(Object.keys(got).length, DINOS.length);
  assert.equal(clutch(got).length, 5);
});
test('a or an', () => {
  assert.equal(aDino({ name: 'Ankylosaurus' }), 'an Ankylosaurus');
  assert.equal(aDino({ name: 'Triceratops' }), 'a Triceratops');
});
