// The 3D worlds in the real Roll Along: from the menu into a level, over the finish, coins into the purse, a ball from
// the shop; the golden ball to race, and then the champion; a painted gate in Dream Sky; the Forever Road until the
// hearts are gone; building a road and rolling on it; and a device that can't draw 3D still gets the older tracks.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { serve } from './server.mjs';
import { LEVELS3 } from '../roll3-levels.js';
import { buildLevel } from '../roll3-build.js';
import { themeOf } from '../roll3-themes.js';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

async function open({ saved = {}, no3d = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 480 }, hasTouch: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  // (the test can reach the stage, to start near the end of a level)
  await page.route('**/roll.js', (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('../roll.js', import.meta.url), 'utf8').replace('st = new Stage(', 'st = window.stage = new Stage(') }));
  await page.addInitScript(([saved, no3d]) => {
    const kid = { id: 'ana', name: 'Ana', avatar: '🦄', color: '#ff5fa2', sticker: '⭐', jobs: [], prizes: [], wishes: [] };
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid], events: [] }));
    localStorage.setItem('stickerBoard.roll.ana', JSON.stringify({ steer: 'point', ...saved }));
    // (a machine without a graphics card draws slowly: here it paints a picture now and then, the game itself goes on as usual)
    let n = 0;
    const G = WebGL2RenderingContext.prototype, clear = G.clear;
    G.clear = function (bits) { n++; return clear.call(this, bits); }; // (twice for each picture: the shadows, then the world)
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const draw = G[f]; G[f] = function (...a) { const picture = (n - 1) >> 1; if (picture < 4 || picture % 60 === 0) draw.apply(this, a); }; }
    if (no3d) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : get.call(this, kind, ...a); }; }
  }, [saved, no3d]);
  await page.goto(`${site.url}#/p/ana/game/roll`);
  await page.waitForSelector('[data-r="go"] b');
  return { page, errors, kept: () => page.evaluate(() => JSON.parse(localStorage.getItem('stickerBoard.roll.ana'))) };
}

test('a 3D level, from the menu to a new ball', async () => {
  const { page, errors, kept } = await open({ saved: { coins: 90 } });
  assert.equal(await page.locator('.r3-tab').count(), 11);
  assert.equal(await page.locator('.r3-card').count(), 6);
  await page.click('[data-w="16"]');
  await page.click(`[data-3="${LEVELS3.findIndex((l) => l.id === 'dino1')}"]`);
  await page.waitForFunction(() => window.stage?.run && !window.stage.fly);
  // to the last checkpoint, then roll: the finger is where the road goes
  await page.evaluate(() => { const r = window.stage.run; r.checkAt = r.track.checks.length - 1; r.wait = 0.01; });
  await page.waitForFunction(() => window.stage.finger());
  await page.mouse.move(320, 130);
  await page.mouse.down();
  for (let i = 0; i < 400 && (await page.evaluate(() => window.stage.run.state)) === 'play'; i++) {
    const at = await page.evaluate(() => { const s = window.stage, f = s.track.main.at(Math.min(s.track.length - 1, s.run.s + 5)); return s.spot(f.x, f.y, f.z + 0.4); });
    await page.mouse.move(at[0], at[1]);
    await page.waitForTimeout(40);
  }
  await page.mouse.up();
  await page.waitForSelector('[data-r="win3Screen"]:not(.hidden) [data-do="next"]');
  const now = await kept();
  assert.equal(now.done.dino1, 1);
  assert.ok(now.coins > 90, 'the coins were counted');
  assert.deepEqual(now.best, {}, 'no times in Dino Valley');
  // the shop
  await page.click('[data-do="menu"]');
  await page.click('[data-r="mine"]');
  await page.click('[data-offer="beach"]');
  await page.click('[data-buy="beach"]');
  const after = await kept();
  assert.deepEqual([after.ball, after.bought, after.coins], ['beach', ['beach'], now.coins]);
  await page.click('[data-r="dressDone"]');
  // and the older tracks are still there
  await page.click('[data-w="1"]');
  await page.locator('[data-t="0"]').click();
  await page.waitForSelector('.roll3-canvas.hidden', { state: 'attached' }); // the 3D picture is put away
  assert.deepEqual(errors, []);
});

/** Puts the ball this far before the end, rolling. */
const nearly = (page, before) => page.evaluate((before) => {
  const s = window.stage, r = s.run, T = s.track, at = T.finish - before, f = T.main.at(at);
  Object.assign(r.ball, { x: f.x + f.nx * 0.55, y: f.y + f.ny * 0.55, z: f.z + f.nz * 0.55, vx: f.tx * 9, vy: f.ty * 9, vz: f.tz * 9 });
  Object.assign(r, { s: at, i: T.main.index(at), road: 0, started: true });
}, before);

test('a ball to race: the golden one, and after that the champion', async () => {
  const { page, errors, kept } = await open({ saved: { seen3: true, world: 11, done: { toy1: 1 }, best: { toy1: 38 }, coins: 3 } });
  await page.click('[data-3="0"]');
  await page.waitForSelector('.r3-rival:not(.hidden)', { state: 'attached' });
  for (const [ball, medal] of [['🥇', 'golden'], ['🏆', 'champion']]) {
    await page.waitForFunction((ball) => document.querySelector('.r3-rival:not(.hidden)')?.textContent === ball, ball);
    await nearly(page, 6);
    await page.waitForSelector('[data-r="win3Screen"]:not(.hidden) .r3-beat');
    assert.match(await page.locator('.r3-beat').innerText(), new RegExp(`${ball} You beat the ${medal} ball!`));
    if (ball === '🥇') { assert.match(await page.locator('[data-do="again"]').innerText(), /🏆/); await page.click('[data-do="again"]'); }
  }
  assert.deepEqual((await kept()).champ, { toy1: 1 });
  await page.click('[data-do="again"]');
  await page.waitForFunction(() => window.stage.run && !window.stage.run.started && document.querySelector('[data-r="win3Screen"]').classList.contains('hidden'));
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.r3-rival:not(.hidden)').count(), 0, 'nobody left to beat');
  assert.deepEqual(errors, []);
});

test('their own best run rolls along as a ghost, unless the road has changed since', async () => {
  const def = LEVELS3.find((l) => l.id === 'toy1'), track = buildLevel(def, themeOf(def)), run = (...s) => s.flatMap((q) => { const p = track.main.at(q, 0, 0.5); return [p.x, p.y, p.z].map((v) => Math.round(v * 10)); });
  for (const [ghost, balls] of [[run(1, 30, track.finish), 2], [run(1, 30, track.finish - 12), 1]]) {
    const { page, errors } = await open({ saved: { seen3: true, world: 11, done: { toy1: 1 }, best: { toy1: 38 }, ghost: { toy1: ghost } } });
    await page.click('[data-3="0"]');
    await page.waitForSelector('.r3-rival:not(.hidden)', { state: 'attached' });
    await page.evaluate(() => { const s = window.stage, draw = s.draw.bind(s); s.draw = (dt, o) => { if (s.run.started) window.balls = o.ghosts.length; return draw(dt, o); }; s.run.started = true; });
    await page.waitForFunction(() => window.balls != null);
    assert.equal(await page.evaluate(() => window.balls), balls);
    assert.deepEqual(errors, []);
    await page.context().close();
  }
});

test('Dream Sky: a painted gate says which colour it wants, and opens for it', async () => {
  const { page, errors } = await open({ saved: { seen3: true, world: 19 } });
  await page.click('[data-3="31"]');
  await page.waitForFunction(() => window.stage?.run && !window.stage.fly);
  const go = (before, paint) => page.evaluate(([before, paint]) => {
    const s = window.stage, r = s.run, T = s.track, g = T.things.filter((t) => t.gate)[1], f = T.main.at(g.s - before);
    Object.assign(r.ball, { x: f.x + f.nx * 0.55, y: f.y + f.ny * 0.55, z: f.z + f.nz * 0.55, vx: f.tx * 6, vy: f.ty * 6, vz: f.tz * 6 });
    Object.assign(r, { s: g.s - before, i: T.main.index(g.s - before), road: 0, started: true });
    while (T.checks[r.checkAt + 1]?.s < r.s) r.checkAt++;
    r.paint = paint;
  }, [before, paint]);
  await go(20, 0);
  await page.waitForFunction(() => /Make it\s+orange/.test(document.querySelector('.r3-ask:not(.hidden)')?.textContent || ''));
  await go(3, 6);
  const near = await page.evaluate(() => window.stage.run.clock);
  await page.waitForFunction((t) => window.stage.run.clock > t + 0.7, near); // (by the game's own clock: a slow machine plays slower)
  assert.ok(await page.evaluate(() => { const t = window.stage.track.things.filter((q) => q.gate)[1]; return !window.stage.run.D[t.open] && window.stage.run.s < t.s; }), 'green stays outside');
  assert.ok(await page.evaluate(() => window.stage.marks.length) > 0, 'a painted ball leaves a track');
  // still there with the wrong paint a little later: the ball is brought back to where the paint is, and that's no fall
  const bumped = await page.evaluate(() => window.stage.run.clock);
  await page.waitForFunction((t) => window.stage.run.clock > t + 3.1, bumped);
  await go(3, 6);
  await page.waitForFunction(() => { const s = window.stage, t = s.track.things.filter((q) => q.gate)[1]; return s.run.s < t.s - 12 && s.run.paint === 0 && s.run.falls === 0; });
  await go(3, 3);
  await page.waitForFunction(() => window.stage.run.D[window.stage.track.things.filter((q) => q.gate)[1].open] > 0);
  assert.ok(await page.locator('.r3-ask').evaluate((e) => e.classList.contains('hidden')));
  assert.deepEqual(errors, []);
});

test('the Forever Road: into the next world, and three falls end it', async () => {
  const { page, errors, kept } = await open({ saved: { seen3: true, world: 17, coins: 5 } });
  await page.click('[data-r="go"]');
  await page.waitForFunction(() => window.stage?.run && !window.stage.fly);
  const first = await page.evaluate(() => window.stage.def.id);
  await nearly(page, 6);
  await page.waitForFunction((first) => window.stage.def.id !== first, first);
  const base = await page.evaluate(() => parseInt(document.querySelector('[data-r="time"]').textContent.replace(/\D/g, ''), 10));
  assert.ok(base > 100, `${base} m after the first stretch`);
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => window.stage.run.wait === 0);
    await page.evaluate(() => { const r = window.stage.run; r.started = true; r.ball.x += 9; r.ball.z -= 9; });
    await page.waitForFunction((n) => window.stage.run.falls > n, i);
  }
  await page.waitForSelector('[data-r="win3Screen"]:not(.hidden) .r3-metres');
  const now = await kept();
  assert.ok(now.far.d >= base && now.far.d < base + 30 && now.far.n === 1 && now.far.all === now.far.d, JSON.stringify(now.far));
  assert.ok(now.coins > 5, 'coins for going so far');
  await page.click('[data-do="menu"]');
  assert.match(await page.locator('.r3-board').first().innerText(), new RegExp(`You\\s+${now.far.d} m`));
  assert.deepEqual(errors, []);
});

test('building a road and rolling on it', async () => {
  const { page, errors, kept } = await open({ saved: { seen3: true, world: 18 } });
  await page.click('[data-new]');
  for (const id of ['curve', 'jump', 'curve']) await page.click(`[data-m="add"][data-v="${id}"]`);
  assert.deepEqual((await kept()).roads[0].list, ['curve', 'jump', 'curve<'], 'the second bend goes the other way');
  await page.click('[data-m="pick"][data-v="1"]');
  await page.click('[data-m="cut"]');
  await page.click('[data-m="tab"][data-v="look"]');
  await page.click('[data-m="look"][data-v="theme:snow"]');
  await page.click('[data-m="ride"]');
  await page.waitForFunction(() => window.stage?.run && !window.stage.fly);
  await nearly(page, 5);
  await page.waitForSelector('[data-r="win3Screen"]:not(.hidden) [data-do="edit"]');
  await page.click('[data-do="menu"]');
  assert.equal(await page.locator('.r3-road').count(), 1);
  // thrown away
  await page.click('[data-edit]');
  await page.click('[data-m="bin"]');
  await page.click('[data-m="bin"]');
  assert.equal(await page.locator('.r3-road').count(), 0);
  const [road] = (await kept()).roads;
  assert.ok(road.gone && !road.list, 'only remembers that it is gone');
  assert.deepEqual(errors, []);
});

test('no 3D here: the older tracks, and nothing breaks', async () => {
  const { page, errors } = await open({ saved: { world: 13 }, no3d: true });
  assert.equal(await page.locator('.r3-tab').count(), 0);
  assert.ok((await page.locator('[data-t]').count()) >= 6);
  await page.click('[data-r="go"]');
  await page.waitForTimeout(300);
  assert.deepEqual(errors, []);
});

test('Dragon Mountain: the baby dragon comes, a strip shows how close it is, and it goes away with the chase', async () => {
  const { page, errors } = await open({ saved: { coins: 0 } });
  await page.click('[data-w="20"]');
  await page.click(`[data-3="${LEVELS3.findIndex((l) => l.id === 'dragon3')}"]`);
  await page.waitForFunction(() => window.stage?.run && !window.stage.fly);
  const to = (s) => page.evaluate((s) => { const r = window.stage.run, f = r.track.main.at(s, 0, 0.55); Object.assign(r.ball, { x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, on: true }); r.s = s; r.i = r.track.main.index(s); r.dir = [f.tx, f.ty, f.tz]; r.up = [f.nx, f.ny, f.nz]; r.nearT = 0; }, s);
  assert.ok(await page.locator('[data-r="tag3"]').isHidden());
  await to(16);
  await page.waitForFunction(() => !document.querySelector('[data-r="tag3"]').classList.contains('hidden'));
  assert.equal(await page.locator('[data-r="tag3"] span').textContent(), '🐲');
  await page.waitForFunction(() => document.querySelector('[data-r="tag3"]').classList.contains('near')); // (nobody rolls: it catches up)
  await page.waitForFunction(() => window.stage.run.falls > 0);
  await page.waitForFunction(() => document.querySelector('[data-r="tag3"]').classList.contains('hidden'));
  assert.deepEqual(errors, []);
  await page.context().close();
});
