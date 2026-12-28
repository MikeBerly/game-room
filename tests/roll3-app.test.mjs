// The 3D worlds in the real Roll Along: from the menu into a level, over the finish, coins into the purse, a ball from
// the shop; the Forever Road until the hearts are gone; building a road and rolling on it; and a device that can't draw
// 3D still gets the older tracks.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { serve } from './server.mjs';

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
  assert.equal(await page.locator('.r3-tab').count(), 9);
  assert.equal(await page.locator('.r3-card').count(), 6);
  await page.click('[data-w="16"]');
  await page.click('[data-3="30"]');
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
  await page.waitForTimeout(300);
  assert.ok(await page.locator('.roll3-canvas').evaluate((c) => c.classList.contains('hidden')), 'the 3D picture is put away');
  assert.deepEqual(errors, []);
});

/** Puts the ball this far before the end, rolling. */
const nearly = (page, before) => page.evaluate((before) => {
  const s = window.stage, r = s.run, T = s.track, at = T.finish - before, f = T.main.at(at);
  Object.assign(r.ball, { x: f.x + f.nx * 0.55, y: f.y + f.ny * 0.55, z: f.z + f.nz * 0.55, vx: f.tx * 9, vy: f.ty * 9, vz: f.tz * 9 });
  Object.assign(r, { s: at, i: T.main.index(at), road: 0, started: true });
}, before);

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
