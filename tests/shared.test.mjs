// Files kept in both apps must match. In CI the other app is fetched from GitHub; on a computer it's the folder next door.
import { test } from 'node:test';
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const OTHER = existsSync(root + 'roll.js') ? 'sticker-board' : 'game-room';
const other = async (f) => {
  if (existsSync(`${root}../${OTHER}/${f}`)) return readFileSync(`${root}../${OTHER}/${f}`, 'utf8');
  const r = await fetch(`https://raw.githubusercontent.com/mikeberly/${OTHER}/main/${f}`);
  return r.ok ? r.text() : null;
};
for (const f of ['sound.js', 'speech.js', 'fish.js'])
  test(`${f} is the same in both apps`, async (t) => {
    const theirs = await other(f);
    if (theirs == null) return t.skip(`not in ${OTHER} yet`);
    assert.equal(readFileSync(root + f, 'utf8'), theirs);
  });
