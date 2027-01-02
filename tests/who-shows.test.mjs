// ⚙️ Settings, "Who shows on this device": a name that's unticked is left off "Who's playing?" here, and nowhere else.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

test('a player left off this device is not on its first screen, but can be played with; a new one shows by itself', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (localStorage.getItem('stickerBoard.v1')) return;
    const kid = (id, name, avatar) => ({ id, name, avatar, color: '#ff5fa2', sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄'), kid('leo', 'Leo', '🚂'), kid('zoe', 'Zoe', '🦊')], events: [] }));
  });
  const names = () => page.locator('.player-card .player-name').allTextContents();
  await page.goto(site.url);
  await page.waitForSelector('.player-card');
  assert.deepEqual(await names(), ['Ana', 'Leo', 'Zoe']);
  await page.click('a[href="#/settings"]');
  const [a, b] = (await page.locator('.gate p').first().textContent()).match(/\d+/g).map(Number);
  await page.fill('.gate input', String(a * b));
  await page.click('.gate .btn:not(.ghost)');
  await page.uncheck('[data-show="zoe"]');
  if (process.env.SHOTS) { await page.locator('.who-shows').scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/who.png` }); }
  await page.click('.topbar .back');
  await page.waitForSelector('.player-card');
  assert.deepEqual(await names(), ['Ana', 'Leo']);
  await page.reload();
  await page.waitForSelector('.player-card');
  assert.deepEqual(await names(), ['Ana', 'Leo'], 'and it stays like that');
  // still there to play with
  await page.goto(`${site.url}#/p/ana/play`);
  await page.waitForFunction(() => /Zoe/.test(document.getElementById('app').textContent));
  // the last one can't go, and a new player shows up
  await page.goto(`${site.url}#/settings`);
  await page.waitForFunction(() => document.querySelector('.gate') || document.querySelector('.who-shows'));
  if (await page.locator('.gate').count()) { const [c, d] = (await page.locator('.gate p').first().textContent()).match(/\d+/g).map(Number); await page.fill('.gate input', String(c * d)); await page.click('.gate .btn:not(.ghost)'); }
  assert.equal(await page.isChecked('[data-show="zoe"]'), false);
  await page.uncheck('[data-show="leo"]');
  await page.click('[data-show="ana"]');
  assert.equal(await page.isChecked('[data-show="ana"]'), true);
  await page.click('[data-act="add"]');
  await page.fill('.player-edit [name="name"]', 'Mia');
  await page.click('.player-edit .btn.go');
  await page.waitForFunction(() => /Mia/.test(document.querySelector('.who-shows').textContent));
  await page.click('.topbar .back');
  await page.waitForSelector('.player-card');
  assert.deepEqual(await names(), ['Ana', 'Mia']);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('whose device is this? Asked once, behind the grown-up check; after that their games open straight away', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (localStorage.getItem('stickerBoard.v1')) return;
    const kid = (id, name, avatar) => ({ id, name, avatar, color: '#ff5fa2', sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄'), kid('leo', 'Leo', '🚂'), kid('zoe', 'Zoe', '🦊')], events: [] }));
  });
  const names = () => page.locator('#app .player-card .player-name').allTextContents();
  const shot = async (n) => { if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); } };
  await page.goto(site.url);
  await page.waitForSelector('[data-whose-ask]');
  await shot('whose-1');
  await page.click('[data-whose-ask]');
  const [a, b] = (await page.locator('.gate p').first().textContent()).match(/\d+/g).map(Number);
  await page.fill('.gate input', String(a * b));
  await page.click('.gate .btn:not(.ghost)');
  await page.waitForSelector('[data-whose="leo"]');
  await shot('whose-2');
  await page.click('[data-whose="leo"]');
  await page.waitForFunction(() => !document.querySelector('[data-whose-ask]'));
  assert.deepEqual(await names(), ['Leo']);
  // as from the Sticker Board's Games button
  await page.goto(`${site.url}?again`);
  await page.waitForFunction(() => location.hash === '#/p/leo/play' && /Leo/.test(document.getElementById('app').textContent));
  await shot('whose-3');
  for (const t of await page.locator('.me-side .together-tile').all()) assert.ok(await t.evaluate((e) => [...e.querySelectorAll('b, small')].every((q) => q.scrollWidth <= q.clientWidth + 1 && q.getBoundingClientRect().right <= e.getBoundingClientRect().right)), 'the words fit on a phone');
  // ‹ back: Leo and the ⚙️, and it stays there
  await page.click('.topbar .back');
  await page.waitForSelector('.player-card');
  await page.waitForTimeout(300);
  assert.deepEqual([await names(), await page.locator('a[href="#/settings"]').count(), await page.locator('[data-whose-ask]').count()], [['Leo'], 1, 0]);
  // a second name ticked: who's playing is asked again
  await page.evaluate(() => localStorage.setItem('stickerBoard.gameRoom.shown', JSON.stringify(['leo', 'zoe'])));
  await page.goto(`${site.url}?more`);
  await page.waitForSelector('.player-card');
  assert.deepEqual(await names(), ['Leo', 'Zoe']);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a friend's device (Games only, by the join link): nobody asks whose it is, and it opens straight on their own games", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true }), home = await ctx.newPage(), errors = [];
  ctx.setDefaultTimeout(30000);
  await ctx.addInitScript(() => {
    if (localStorage.getItem('stickerBoard.v1')) return;
    const kid = (id, name, avatar) => ({ id, name, avatar, color: '#ff5fa2', sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄'), kid('leo', 'Leo', '🚂')], events: [] }));
  });
  await home.goto(`${site.url}#/settings`);
  const [a, b] = (await home.locator('.gate p').first().textContent()).match(/\d+/g).map(Number);
  await home.fill('.gate input', String(a * b));
  await home.click('.gate .btn:not(.ghost)');
  const link = await home.locator('input[value*="join="]').inputValue();
  const pal = await ctx.newPage();
  for (const p of [home, pal]) p.on('pageerror', (e) => errors.push(e.message));
  await pal.goto(link);
  await pal.fill('input[name="name"]', 'Mia');
  await pal.click('.join-card form .btn.go');
  await home.click('[data-act="approve"]');
  await pal.waitForFunction(() => /^#\/p\/[^/]+\/play$/.test(location.hash) && /Mia/.test(document.querySelector('.topbar')?.textContent));
  // and every time after that
  await pal.goto(`${site.url}?again`);
  await pal.waitForFunction(() => /^#\/p\/[^/]+\/play$/.test(location.hash) && /Mia/.test(document.querySelector('.topbar')?.textContent));
  await pal.click('.topbar .back');
  await pal.waitForSelector('#app .player-card');
  assert.deepEqual([await pal.locator('#app .player-card .player-name').allTextContents(), await pal.locator('[data-whose-ask]').count()], [['Mia'], 0]);
  // the family's own devices aren't offered the friend's name as an owner
  await home.click('.topbar .back');
  await home.click('[data-whose-ask]');
  await home.waitForSelector('.whose');
  assert.deepEqual(await home.locator('.whose .player-name').allTextContents(), ['Ana', 'Leo']);
  assert.deepEqual(errors, []);
  await ctx.close();
});
