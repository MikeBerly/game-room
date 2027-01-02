// "Start Roll Along over" (⚙️ Settings, Edit): one player's scores go back to nothing on every device, and an iPad that still has
// the old ones doesn't bring them back. Roads, and how they steer, stay; and so does everybody else's.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

const road = { id: 'r1', name: 'My road', theme: 'toy', mood: '', k: 0.5, pile: 'tower', list: ['coins', 'hill'], at: 5 };
const OLD = { best: { toy1: 9 }, done: { toy1: 1 }, gems: { toy1: [0, 1, 2] }, coins: 500, bought: ['beach'], far: { date: '2026-01-01', d: 300, all: 300 }, pace: 1, cups: 2, roads: [road], steer: 'stick', help: true, seen3: 1, picked: true };

test('the button: after asking, the scores are gone, and the road and the other player are as they were', async () => {
  const ctx = await browser.newContext({ viewport: { width: 820, height: 900 }, hasTouch: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((OLD) => {
    if (localStorage.getItem('stickerBoard.v1')) return;
    const kid = (id, name, avatar) => ({ id, name, avatar, color: '#ff5fa2', sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄'), kid('leo', 'Leo', '🚂')], events: [] }));
    for (const k of ['ana', 'leo']) localStorage.setItem(`stickerBoard.roll.${k}`, JSON.stringify(OLD));
  }, OLD);
  await page.goto(`${site.url}#/settings`);
  const [a, b] = (await page.locator('.gate p').first().textContent()).match(/\d+/g).map(Number);
  await page.fill('.gate input', String(a * b));
  await page.click('.gate .btn:not(.ghost)');
  const start = async (yes) => { await page.click('[data-act="edit"][data-id="ana"]'); await page.click('[data-k="rollover"]'); await page.click(`[data-k="${yes ? 'yes' : 'no'}"]`); };
  const roll = async (id) => { await page.goto(`${site.url}#/p/${id}/game/roll`); await page.waitForSelector('[data-r="go"] b'); const t = await page.evaluate((id) => [document.querySelector('.r3-tab small').textContent, JSON.parse(localStorage.getItem(`stickerBoard.roll.${id}`))], id); return t; };
  await start(false);
  assert.match((await roll('ana'))[0], /1\/6 💎3/, 'not when they say no');
  await page.goto(`${site.url}#/settings`);
  if (await page.locator('.gate').count()) { const [c, d] = (await page.locator('.gate p').first().textContent()).match(/\d+/g).map(Number); await page.fill('.gate input', String(c * d)); await page.click('.gate .btn:not(.ghost)'); }
  await start(true);
  await page.waitForFunction(() => /from the beginning/.test(document.getElementById('toast').textContent));
  if (process.env.SHOTS) { await page.click('[data-act="edit"][data-id="ana"]'); await page.setViewportSize({ width: 390, height: 700 }); await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOTS}/rollover.png` }); await page.setViewportSize({ width: 820, height: 900 }); await page.click('[data-k="no"]'); }
  assert.match((await roll('ana'))[0], /0\/6 💎0/);
  await page.click('[data-w="18"]');
  assert.match(await page.locator('[data-r="tracks"]').textContent(), /My road/);
  assert.match((await roll('leo'))[0], /1\/6 💎3/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('with a backup: old scores on another device, in the backup or from an old app never come back', async () => {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/one.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="stylesheet" href="styles.css"><div id="app"></div>' }));
  await page.goto(`${site.url}one.html`);
  await page.evaluate(async (OLD) => {
    const { rollGame } = await import('/roll.js'), app = document.getElementById('app'), subs = [], db = (window.db = {});
    const tell = (n) => subs.filter((q) => q[0] === n).forEach((q) => setTimeout(() => subs.includes(q) && q[1](structuredClone(db[n] || {})), 5));
    const live = { shared: true, pace: () => 'normal', watch(n, f) { const q = [n, f]; subs.push(q); setTimeout(() => subs.includes(q) && f(structuredClone(db[n] || {})), 5); return () => subs.splice(subs.indexOf(q), 1); }, async update(n, v) { Object.assign((db[n] ||= {}), structuredClone(v)); tell(n); }, async reset(n, v) { db[n] = structuredClone(v); tell(n); } };
    // opens Roll Along on a device that has `local` saved; gives what it has saved after a moment, and the menu
    window.device = async (ana, leo, me, local) => {
      const off = [], all = [ana, leo], kid = all.find((k) => k.id === me);
      if (local) localStorage.setItem(`stickerBoard.roll.${me}`, JSON.stringify(local)); else localStorage.removeItem(`stickerBoard.roll.${me}`);
      rollGame({ app, esc: String, live, say() {}, playHref: () => '#', onCleanup: (f) => off.push(f), soloShell: (_, __, html) => html, won() {}, others: (k) => all.filter((o) => o.id !== k.id) })(kid, {});
      await new Promise((ok) => setTimeout(ok, 700));
      const text = app.textContent, saved = JSON.parse(localStorage.getItem(`stickerBoard.roll.${me}`) || '{}');
      off.forEach((f) => f());
      app.innerHTML = '';
      return { text, saved };
    };
  }, OLD);
  const ana = { id: 'ana', name: 'Ana', avatar: '🦄', color: '#ec4899' }, leo = { id: 'leo', name: 'Leo', avatar: '🚂', color: '#3b82f6' }, T0 = 1000;
  const on = (...a) => page.evaluate((a) => window.device(...a), a), backup = () => page.evaluate(() => window.db['roll-ana']);
  await on(ana, leo, 'ana', OLD);
  assert.equal((await backup()).coins, 500, 'as always, the backup gets what this iPad has');
  assert.match((await on(ana, leo, 'leo')).text, /👑 🦄/, "and Leo sees that Ana is the fastest");
  const again = { ...ana, rollFresh: T0 };
  // a phone that has just heard, with the old backup still there; and a new iPad that never had any
  for (const local of [OLD, null]) {
    const { saved } = await on(again, leo, 'ana', local);
    assert.deepEqual([saved.best || {}, saved.coins || 0, saved.gems || {}], [{}, 0, {}]);
  }
  assert.doesNotMatch((await on(again, leo, 'leo')).text, /👑 🦄/, 'nor on the boards');
  // new scores are kept and travel
  await on(again, leo, 'ana', { best: { toy1: 30 }, coins: 12, done: { toy1: 1 }, fresh: T0, picked: true });
  assert.deepEqual([(await backup()).best, (await backup()).coins, (await backup()).fresh], [{ toy1: 30 }, 12, T0]);
  assert.equal((await on(again, leo, 'ana', OLD)).saved.coins, 12, 'an iPad with old scores takes the new ones');
  // one that hasn't heard yet keeps out of it
  await on(ana, leo, 'ana', OLD);
  assert.equal((await backup()).coins, 12);
  // an app from before all this puts the old ones back: whoever has the new ones puts that right
  await page.evaluate((OLD) => { window.db['roll-ana'] = OLD; }, OLD);
  assert.equal((await on(again, leo, 'ana', { best: { toy1: 30 }, coins: 12, fresh: T0, picked: true })).saved.coins, 12);
  assert.equal((await backup()).coins, 12);
  assert.deepEqual(errors, []);
  await page.close();
});
