// The 3D worlds in the real Roll Along: from the menu into a level, over the finish, coins into the purse, a ball from
// the shop, and a device that can't draw 3D still gets the older tracks.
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
    if (no3d) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : get.call(this, kind, ...a); }; }
  }, [saved, no3d]);
  await page.goto(`${site.url}#/p/ana/game/roll`);
  await page.waitForSelector('[data-r="go"] b');
  return { page, errors, kept: () => page.evaluate(() => JSON.parse(localStorage.getItem('stickerBoard.roll.ana'))) };
}

test('a 3D level, from the menu to a new ball', async () => {
  const { page, errors, kept } = await open({ saved: { coins: 90 } });
  assert.equal(await page.locator('.r3-tab').count(), 7);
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

test('no 3D here: the older tracks, and nothing breaks', async () => {
  const { page, errors } = await open({ saved: { world: 13 }, no3d: true });
  assert.equal(await page.locator('.r3-tab').count(), 0);
  assert.ok((await page.locator('[data-t]').count()) >= 6);
  await page.click('[data-r="go"]');
  await page.waitForTimeout(300);
  assert.deepEqual(errors, []);
});
