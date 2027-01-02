// Roll together on three iPads (roll-pads.mjs), what was added later: fair starts, the cup, roads somebody built, the Forever Road as a team.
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


/* ---------- fair start, the cup, built roads, the Forever Road together ---------- */
const road = (i, list) => ({ id: `r${i}`, name: `Road ${i}`, theme: 'toy', mood: '', k: 0, pile: 'tower', list, at: 5 }), packed = (i, by, list) => JSON.stringify({ k: 'm', id: `r${i}`, road: JSON.stringify({ ...road(i, list), by }) });
const ready = (page) => run(page, async () => { for (const k of ['ana', 'leo', 'mia']) T.tap(k, '[data-ready]'); await T.wait(2); });
const seen = (page, k, r) => run(page, ([k, r]) => T.el(k, `[data-r="${r}"]:not(.hidden)`)?.innerText.replace(/\s+/g, ' ') || '', [k, r]);

test('a fair start: the slowest goes first, all come home close together, and it learns how fast they are', async () => {
  const { page, errors } = await start({ saved: { ana: { ...safe.ana, pace: 1 }, leo: { ...safe.leo, pace: 2 }, mia: safe.mia }, db: { rollparty: { track: JSON.parse(packed(1, 'ana', ['coins', 'hill'])), mode: 'race', players: {} } } });
  await run(page, () => { const go = (v) => (r) => ({ x: Math.max(-1, Math.min(1, -r.x * 0.8)), y: v }); T.hands.ana = go(1); T.hands.leo = go(0.5); T.hands.mia = go(0.7); });
  await run(page, () => T.wait(2));
  assert.match(await lobby(page, 'mia'), /Fair start: on Leo first, .*Ana \d+ s later/);
  await ready(page);
  const r = await run(page, () => T.db.rollparty);
  assert.ok(r.head.leo === 0 && r.head.mia > 2 && r.head.ana > r.head.mia, JSON.stringify(r.head)); // (Mia, who is new, goes with the middle)
  await run(page, () => T.wait(5));
  assert.match(await seen(page, 'ana', 'count'), /go first \d+/);
  assert.ok(await run(page, () => T.run('leo').time > 1 && !T.run('ana')));
  await finish(page, 3);
  const q = await run(page, () => T.db.rollparty);
  for (const k of THREE) assert.ok(Math.abs(q.done[k].w - q.done[k].t - r.head[k]) < 0.11);
  const first = THREE.reduce((a, b) => (q.done[a].w < q.done[b].w ? a : b));
  assert.match(await seen(page, 'leo', 'partyEnd'), new RegExp(`${first[0].toUpperCase() + first.slice(1)} wins`), 'who crossed the line first has won');
  const pace = await run(page, () => ['ana', 'leo', 'mia'].map((k) => JSON.parse(localStorage.getItem(`stickerBoard.roll.${k}`)).pace));
  assert.ok(pace.every((p) => p >= 0.6) && pace[1] !== 2, pace.join());
  // and without it, all at once
  await run(page, async () => { T.tap('ana', '[data-again="1"]'); await T.wait(1); T.tap('leo', '[data-fair]'); await T.wait(1); T.tap('leo', '[data-ready]'); T.tap('mia', '[data-ready]'); await T.wait(2); });
  assert.equal(await run(page, () => T.db.rollparty.head), undefined);
  assert.ok(await run(page, () => T.db.rollparty.runId));
  assert.deepEqual(errors, []);
  await page.close();
});

test('a cup: a race from everybody, points add up, a podium, and the coins come once', async () => {
  const lists = [['coins'], ['hill'], ['wiggle']];
  const { page, errors } = await start({ db: { rollparty: { track: null, mode: 'cup', fair: false, picks: { ana: packed(0, 'ana', lists[0]), leo: packed(1, 'leo', lists[1]) }, players: {} } }, saved: { ...safe, mia: { ...safe.mia, roads: [road(2, lists[2])] } } });
  await steer(page);
  await run(page, async () => { await T.wait(2); T.tap('mia', '[data-pick]'); await T.wait(0.3); T.tap('mia', '[data-ptab="18"]'); await T.wait(0.3); T.tap('mia', '.roll-pick [data-ref]'); await T.wait(1); });
  assert.match(await lobby(page, 'ana'), /Road 0.*Road 1.*Road 2/);
  await ready(page);
  const cup = await run(page, () => T.db.rollparty.cup);
  assert.equal(new Set(cup.races).size, 3);
  for (let i = 0; i < 3; i++) {
    await finish(page, 3);
    const d = await run(page, () => T.db.rollparty);
    assert.equal(d.cup.n, i);
    if (i < 2) { assert.match(await seen(page, 'leo', 'partyEnd'), new RegExp(`Race ${i + 1} of 3.*Next race`)); await run(page, async () => { T.tap('leo', '[data-again="cup"]'); T.tap('ana', '[data-again="cup"]'); await T.wait(3); }); }
  }
  for (const k of THREE) assert.match(await seen(page, k, 'partyEnd'), /wins? the cup/, k);
  const pts = await run(page, () => [...document.querySelectorAll('#ana .cup-podium small')].map((e) => +e.textContent));
  assert.ok(pts.reduce((a, b) => a + b, 0) >= 30, pts.join());
  const cups = await run(page, () => ['ana', 'leo', 'mia'].map((k) => JSON.parse(localStorage.getItem(`stickerBoard.roll.${k}`)).cups || 0));
  assert.ok(cups.some(Boolean) && cups.every((c) => c < 2), cups.join());
  const coins = () => run(page, () => JSON.parse(localStorage.getItem('stickerBoard.roll.ana')).coins), was = await coins();
  await run(page, () => T.wait(5));
  assert.equal(await coins(), was);
  await run(page, async () => { T.tap('mia', '[data-again="newcup"]'); await T.wait(1.5); });
  assert.match(await lobby(page, 'ana'), /Pick your race/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('the Forever Road together: one heart pot, a tap saves who fell, all jump through the ring together, and it ends for all at once', async () => {
  const bold = Object.fromEntries(THREE.map((k) => [k, { steer: 'point' }])), { page, errors } = await start({ saved: bold, db: { rollparty: { mode: 'far', players: {} } } });
  await run(page, () => T.wait(2));
  await ready(page);
  await run(page, () => { for (const k of ['ana', 'leo', 'mia']) T.hands[k] = () => ({ x: 0, y: 0.2 }); return T.wait(5); });
  const hearts = (k) => run(page, (k) => +T.el(k, '[data-r="gems"]').textContent.replace(/\D/g, ''), k), db = () => run(page, () => T.db.rollparty);
  assert.deepEqual(await Promise.all(THREE.map(hearts)), [6, 6, 6]);
  const drop = (k) => run(page, (k) => { const b = T.run(k).ball; T.hands[k] = () => ({ x: 0, y: 0 }); b.x += 60; b.z -= 30; b.on = false; }, k);
  // saved in time: it costs nothing
  await drop('leo');
  await run(page, () => T.wait(2.2));
  assert.match(await seen(page, 'leo', 'rescue'), /Help!/);
  assert.match(await seen(page, 'mia', 'rescue'), /Save .*Leo!/);
  assert.ok(await run(page, () => T.run('leo').float));
  const save = (k) => run(page, async (k) => { const e = T.el(k, '[data-save]:not([disabled])'); e?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await T.wait(1.5); return !!e; }, k);
  assert.ok(await save('mia'));
  assert.ok(!(await run(page, () => T.run('leo').float)), 'and rolls again');
  assert.equal(await hearts('ana'), 6);
  // nobody comes: a heart (the others stand still at the start, where nothing moves that could push them off)
  await run(page, () => { for (const k of ['ana', 'leo', 'mia']) { T.hands[k] = () => ({ x: 0, y: 0, brake: true }); const r = T.run(k), f = r.track.main.at(r.track.checks[0].s, 0, 0.55); Object.assign(r.ball, { x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0 }); r.i = r.track.main.index(r.track.checks[0].s); } });
  await drop('ana');
  await run(page, () => T.wait(11));
  assert.deepEqual(await Promise.all(THREE.map(hearts)), [5, 5, 5]);
  assert.ok(!(await run(page, () => T.run('ana').float)));
  // one through the ring: everybody in the next world, with one more heart
  await run(page, async () => { T.set('rollparty', { ...T.db.rollparty, far: { ...T.db.rollparty.far, n: 1, base: 243, by: 'mia' } }); await T.wait(3); });
  assert.deepEqual(await Promise.all(THREE.map(hearts)), [6, 6, 6]);
  const metres = await Promise.all(THREE.map((k) => run(page, (k) => +T.el(k, '[data-r="time"]').textContent.replace(/\D/g, ''), k)));
  assert.ok(metres.every((m) => m >= 243 && m < 300), metres.join());
  // no hearts left
  await run(page, async () => { T.set('rollparty', { ...T.db.rollparty, lost: { ana: 1, leo: 3, mia: 3 } }); await T.wait(4); });
  const r = await db();
  assert.equal(Object.keys(r.done).length, 3);
  const end = await Promise.all(THREE.map((k) => seen(page, k, 'partyEnd')));
  assert.equal(new Set(end.map((t) => t.match(/(\d+) m/)[1])).size, 1, 'the same distance for all');
  assert.ok(await run(page, () => JSON.parse(localStorage.getItem('stickerBoard.roll.leo')).team >= 243));
  await run(page, async () => { T.tap('ana', '[data-again]'); await T.wait(1.5); });
  assert.match(await lobby(page, 'mia'), /Your best together: \d+ m/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('the Forever Road: the last one rolling loses a heart at once, and whoever comes late lands in the same world', async () => {
  const bold = Object.fromEntries(THREE.map((k) => [k, { steer: 'point' }])), { page, errors } = await start({ saved: bold, open: ['ana', 'leo'], db: { rollparty: { mode: 'far', players: {} } } });
  await run(page, async () => { await T.wait(2); T.tap('ana', '[data-ready]'); T.tap('leo', '[data-ready]'); await T.wait(1); T.tap('ana', '[data-without]'); await T.wait(7); T.set('rollparty', { ...T.db.rollparty, far: { ...T.db.rollparty.far, n: 1, base: 243, by: 'leo' } }); await T.wait(3); T.open('mia'); await T.wait(2); T.tap('mia', '[data-join]'); T.hands.mia = () => ({ x: 0, y: 0.3 }); await T.wait(8); });
  assert.ok(await run(page, () => T.stage('mia').def.id === T.stage('ana').def.id));
  await run(page, async () => { T.close('leo'); T.close('mia'); await T.wait(2); T.hands.ana = () => ({ x: 0, y: 0 }); const b = T.run('ana').ball; b.x += 60; b.z -= 30; b.on = false; await T.wait(3); });
  assert.ok(!(await run(page, () => T.run('ana').float)));
  assert.equal(await run(page, () => T.db.rollparty.lost.ana), 1);
  assert.deepEqual(errors, []);
  await page.close();
});
