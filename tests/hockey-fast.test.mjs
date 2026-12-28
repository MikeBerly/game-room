// Air hockey on Fast and Zoom: an almost six-year-old wins about half the time, against everyone but the champion, and even a quick
// grown-up doesn't win everything. (Slow, for the little ones: hockey-fair.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert';
import { season, all, say } from './hockey-kids.mjs';

test('Fast: an almost six-year-old wins some and loses some, against everyone', () => {
  const S = season('fast', 'six', 9, 11);
  assert.ok(all(S) > 0.4 && all(S) < 0.75, `won ${Math.round(all(S) * 100)}%`);
  assert.equal(say(S, (s) => s.won === 0 && s.id !== 'dragon3'), '', 'too hard');
  // (Blaze is the last one: harder than Bruno)
  const of = (id) => S.filter((s) => s.id.startsWith(id)).reduce((a, s) => a + s.won, 0) / 3;
  assert.ok(of('dragon') < of('bear'), `the champion lost ${of('dragon')}, the first one ${of('bear')}`);
});

test('Zoom: not even a quick grown-up wins everything', () => {
  const S = season('zoom', 'grown', 8, 77);
  assert.ok(all(S) > 0.3 && all(S) < 0.72, `won ${Math.round(all(S) * 100)}%`);
  assert.equal(say(S, (s) => s.won === 1), '', 'too easy');
});
