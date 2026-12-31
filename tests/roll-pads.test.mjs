// Roll together on three iPads (roll-pads.mjs): a race waits for everybody who was picked; nobody is ever locked out by a race that is
// over; joining in later; a race and a coin hunt on the 3D levels; the flat tracks; an iPad that can't draw 3D.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { pads } from './roll-pads.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

const THREE = ['ana', 'leo', 'mia'], safe = Object.fromEntries(THREE.map((k) => [k, { help: true, steer: 'point' }]));
const on3 = (id, mode = 'race') => ({ rollparty: { track: { k: 'd', id }, mode, players: {} } });
const start = (o) => pads(browser, site, { kids: THREE, size: [420, 320], saved: safe, ...o });
const run = (page, f, a) => page.evaluate(f, a);
const lobby = (page, k) => run(page, (k) => T.el(k, '[data-r="lobbyScreen"]:not(.hidden) [data-r="lobby"]')?.innerText.replace(/\s+/g, ' ') || null, k);
const steer = (page) => run(page, () => { const go = (v) => (r) => (r.track.d3 === undefined && r.x !== undefined ? { x: Math.max(-1, Math.min(1, -r.x * 0.8)), y: v } : { x: 0, y: 1 }); T.hands.ana = go(1); T.hands.leo = go(0.8); T.hands.mia = go(0.9); });
const finish = async (page, n) => { for (let i = 0; i < 60; i++) { await run(page, () => T.wait(3)); if (await run(page, () => Object.keys(T.db.rollparty.done || {}).length) >= n) break; } await run(page, () => T.wait(6)); };

test('a race waits for the third, who comes in last', async () => {
  const { page, errors } = await start({ open: ['ana', 'leo'] });
  await run(page, async () => { await T.wait(1.5); T.tap('ana', '[data-ready]'); T.tap('leo', '[data-ready]'); await T.wait(5); });
  assert.equal(await run(page, () => T.db.rollparty.runId), undefined, 'not off without Mia');
  assert.match(await lobby(page, 'ana'), /Waiting for Mia to come in.*Start without Mia/);
  await run(page, async () => { T.open('mia'); await T.wait(2); });
  assert.match(await lobby(page, 'ana'), /Waiting for Mia to tap Ready/);
  assert.equal(await run(page, async () => { const ok = T.tap('mia', '[data-ready]'); await T.wait(6); return ok; }), true);
  assert.deepEqual(await run(page, () => T.db.rollparty.racers), THREE);
  assert.deepEqual([await lobby(page, 'ana'), await lobby(page, 'leo'), await lobby(page, 'mia')], [null, null, null], 'all three are rolling');
  assert.deepEqual(errors, []);
  await page.close();
});

test('two go without the third, who joins in; and when they all go back, all three can start again', async () => {
  const { page, errors } = await start({ open: ['ana', 'leo'], db: on3('toy1') });
  await steer(page);
  await run(page, async () => { await T.wait(1.5); T.tap('ana', '[data-ready]'); T.tap('leo', '[data-ready]'); await T.wait(1); T.tap('leo', '[data-without]'); await T.wait(8); T.open('mia'); await T.wait(2); });
  assert.match(await lobby(page, 'mia'), /Ana and Leo are rolling right now. Join in!/);
  assert.equal(await run(page, async () => { const ok = T.tap('mia', '[data-join]'); await T.wait(7); return ok; }), true);
  assert.ok(await run(page, () => T.run('mia').s > 5 && T.run('mia').time < 5), 'Mia rolls too, from the start');
  // what was wrong before: they go back and come in again, and the old race went on counting as a race
  await run(page, async () => { for (const k of ['ana', 'leo', 'mia']) T.close(k); await T.wait(5); for (const k of ['ana', 'leo', 'mia']) T.open(k); await T.wait(3); });
  for (const k of THREE) assert.match(await lobby(page, k), /Everybody tap Ready/, k);
  const old = await run(page, () => T.db.rollparty.runId);
  assert.deepEqual(await run(page, async () => { const ok = ['ana', 'leo', 'mia'].map((k) => T.tap(k, '[data-ready]')); await T.wait(6); return ok; }), [true, true, true]);
  assert.notEqual(await run(page, () => T.db.rollparty.runId), old);
  assert.deepEqual(await run(page, () => T.db.rollparty.racers), THREE);
  assert.deepEqual(errors, []);
  await page.close();
});

test('a tap on Ready is not lost while the others send where they are', async () => {
  const { page } = await start({ open: ['mia'], db: { rollparty: { track: { k: 't', id: 'x' }, mode: 'race' } } });
  assert.ok(await run(page, async () => {
    await T.wait(1.5);
    const b = T.el('mia', '[data-ready]');
    for (let i = 0; i < 5; i++) { T.db.rollparty.pos = { ana: { x: i, y: i, z: 0, f: 0, s: i } }; T.set('rollparty', T.db.rollparty); await T.wait(0.6); }
    await T.wait(3);
    return b.isConnected;
  }), 'the button under the finger is still the same one');
  await page.close();
});

test('Ready stays on when an iPad says it is still there while the tap is on its way', async () => {
  const { page } = await start({ open: ['ana', 'leo'] });
  await run(page, async () => { await T.wait(2); T.lag = 17; T.tap('leo', '[data-ready]'); await T.wait(18); });
  assert.ok(await run(page, () => T.log.filter((l) => l[1] === 'leo' && l[2].players?.leo && !('ready' in l[2].players.leo)).length > 0), 'it did say so');
  assert.equal(await run(page, () => T.db.rollparty.players.leo.ready), true);
  await page.close();
});

test('a race on a 3D level: everybody home, medals and coins kept, and on to the next level', async () => {
  const { page, errors } = await start({ db: on3('toy1') });
  await steer(page);
  await run(page, async () => { await T.wait(1.5); for (const k of ['ana', 'leo', 'mia']) T.tap(k, '[data-ready]'); await T.wait(9); });
  // halfway: Leo's iPad shows the other two about where they really are
  const off = await run(page, () => { const real = T.run('ana').ball, w = T.db.rollparty.pos.ana; return [Math.hypot(w.p.at(-3) / 10 - real.x, w.p.at(-2) / 10 - real.y), w.p.length / 3, w.a]; });
  assert.ok(off[0] < 18 && off[1] >= 8 && off[1] <= 12 && off[2] > 0.05, JSON.stringify(off));
  await finish(page, 3);
  const { done, saved, words, writes, secs } = await run(page, () => ({ done: T.db.rollparty.done, saved: ['ana', 'leo', 'mia'].map((k) => JSON.parse(localStorage.getItem(`stickerBoard.roll.${k}`))), words: ['ana', 'leo', 'mia'].map((k) => T.el(k, '[data-r="partyRes"]').innerText.replace(/\s+/g, ' ')), writes: T.log.filter((l) => l[2]?.pos).length, secs: Math.max(...Object.values(T.db.rollparty.done).map((d) => d.t)) }));
  assert.ok(done.ana.t < done.mia.t && done.mia.t < done.leo.t, JSON.stringify(done));
  for (const s of saved) { assert.equal(s.done.toy1, 1); assert.ok(s.coins > 20); }
  for (const w of words) assert.match(w, /Ana wins!.*Ana.*Mia.*Leo.*Play again.*Hammer Alley/);
  assert.ok(writes <= 3 * (secs / 1.4 + 3), `${writes} messages in ${secs} s`);
  await run(page, async () => { T.tap('leo', '[data-again="next"]'); await T.wait(1.5); });
  assert.equal(await run(page, () => T.db.rollparty.track.id), 'toy2');
  assert.match(await lobby(page, 'ana'), /Leo ✅.*Waiting for you and Mia|Waiting for Ana and Mia/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('a coin hunt: everybody finds coins, and they add up', async () => {
  const { page, errors } = await start({ db: on3('sweet1', 'stars') });
  await steer(page);
  await run(page, async () => { await T.wait(1.5); for (const k of ['ana', 'leo', 'mia']) T.tap(k, '[data-ready]'); await T.wait(5); });
  await finish(page, 3);
  const { each, all, words } = await run(page, () => ({ each: ['ana', 'leo', 'mia'].map((k) => T.run(k).nCoins), all: T.run('ana').coins.length, words: ['ana', 'leo', 'mia'].map((k) => T.el(k, '[data-r="partyRes"]').innerText.replace(/\s+/g, ' ')) }));
  for (const n of each) assert.ok(n > 15, `also the last one finds coins: ${each}`);
  for (const w of words) assert.ok(w.includes(`${each[0] + each[1] + each[2]} of ${all * 3}`), w);
  assert.deepEqual(errors, []);
  await page.close();
});

test('an iPad put down in the middle does not hold up the others for long', async () => {
  const { page } = await start({ db: on3('toy1') });
  await run(page, async () => { T.hands.leo = () => ({ x: 0, y: 0 }); await T.wait(1.5); for (const k of ['ana', 'leo', 'mia']) T.tap(k, '[data-ready]'); await T.wait(6); T.close('ana'); T.close('mia'); await T.wait(2); T.open('ana'); T.open('mia'); await T.wait(3); });
  assert.match(await lobby(page, 'ana'), /Leo is rolling right now/);
  await run(page, async () => { await T.wait(50); T.tap('ana', '[data-ready]'); T.tap('mia', '[data-ready]'); await T.wait(2); });
  assert.match(await lobby(page, 'ana'), /Start without Leo/);
  await run(page, async () => { T.tap('ana', '[data-without]'); await T.wait(6); });
  assert.deepEqual(await run(page, () => T.db.rollparty.racers), ['ana', 'mia']);
  assert.match(await lobby(page, 'leo'), /Join in now/);
  await page.close();
});

test('one iPad without 3D: a Classic track for everybody, and a word about it when a 3D level is picked', async () => {
  const { page, errors } = await start({ no3d: ['mia'] });
  await run(page, () => T.wait(2));
  assert.match(await lobby(page, 'ana'), /Rainbow Parade/);
  await run(page, async () => { T.tap('ana', '[data-pick]'); T.tap('ana', '[data-ptab="12"]'); T.tap('ana', '.r3-card'); await T.wait(1); T.tap('ana', '[data-ready]'); T.tap('leo', '[data-ready]'); await T.wait(3); });
  assert.match(await lobby(page, 'ana'), /Mia can't roll the 3D levels yet/);
  assert.match(await lobby(page, 'mia'), /This iPad can't show the 3D levels/);
  assert.equal(await run(page, () => T.db.rollparty.runId), undefined);
  // the flat one, all the way
  await run(page, async () => { T.tap('mia', '[data-pick]'); T.tap('mia', '[data-ref]'); await T.wait(1); for (const k of ['ana', 'leo', 'mia']) T.tap(k, '[data-ready]'); await T.wait(7); });
  assert.deepEqual([await run(page, () => T.db.rollparty.track.k), await lobby(page, 'mia')], ['t', null]);
  await run(page, async () => { for (const k of ['ana', 'leo', 'mia']) { const r = T.run(k); r.ball.y = r.track.def.finish + 0.2; r.ball.x = r.track.last.pts.reduce((n, p) => n + p[0], 0) / r.track.last.pts.length; r.ball.z = r.track.gz(r.ball.x, r.ball.y) + 0.5; r.ball.falling = false; await T.wait(1); } await T.wait(3); });
  assert.equal(await run(page, () => Object.keys(T.db.rollparty.done).length), 3);
  for (const k of THREE) assert.match(await run(page, (k) => T.el(k, '[data-r="partyRes"]').innerText, k), /wins!/);
  assert.deepEqual(errors, []);
  await page.close();
});
