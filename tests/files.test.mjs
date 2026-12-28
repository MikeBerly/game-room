// The offline copy (sw.js) holds every file, and every file reads as valid code.
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const js = readdirSync(root).filter((f) => f.endsWith('.js'));
const sw = readFileSync(root + 'sw.js', 'utf8');
const saved = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);

test('every script is in the offline list', () => assert.deepEqual(js.filter((f) => f !== 'sw.js' && !saved.includes(f)), []));
test('every picture is in the offline list', () => assert.deepEqual(readdirSync(root).filter((f) => /\.(webp|png|svg)$/.test(f) && !saved.includes(f)), []));
test('everything in the offline list exists', () => assert.deepEqual(saved.filter((f) => !existsSync(root + f)), []));
for (const f of js)
  test(`${f} is valid, and what it imports exists`, () => {
    const code = readFileSync(root + f, 'utf8');
    execFileSync(process.execPath, ['--input-type=module', '--check'], { input: code });
    for (const m of code.matchAll(/(?:from |import\()'\.\/([^']+)'/g)) assert.ok(existsSync(root + m[1]), m[1]);
  });
