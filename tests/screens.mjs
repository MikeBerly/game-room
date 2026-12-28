// Opens every game on iPad-sized screens: it must draw, fit the width, and throw no errors.
// SHOTS=folder also saves a picture of each. The two shapes are separate test files, so they run side by side.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { serve } from './server.mjs';

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright'));
}
const games = [...readFileSync(new URL('../games.js', import.meta.url), 'utf8').match(/const GROUPS = \[([\s\S]*?)\n  \];/)[1].matchAll(/'([a-z]\w*)'/g)]
  .map((m) => m[1]).filter((g) => !['action', 'make', 'puzzles', 'learn', 'dino'].includes(g));
const together = ['', 'draw', 'four', 'island', 'monsters', 'memory', 'hoops', 'roll', 'hockey', 'rescue~ellis+shae', 'hop~ellis+shae'];
const pages = ['', 'p/shae/play', ...new Set([...games, 'trophies', 'hero', 'adventure'].map((g) => `p/shae/game/${g}`)), ...together.map((g) => `p/shae/together/${g}`)];
const kid = (id, name, avatar, color) => ({ id, name, avatar, color, sticker: '⭐', jobs: [], prizes: [], wishes: [] });
const board = { kids: [kid('shae', 'Shae', '🦄', '#ff5fa2'), kid('ellis', 'Ellis', '🦖', '#3fa7ff'), kid('g', 'Grandma Rosalind', '🌻', '#2ec27e')], events: [] };

let site, browser;
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

export const screens = (shape, width, height) =>
  test(shape, { concurrency: 4 }, async (t) => {
    await Promise.all(pages.map((p) => t.test(p || 'players', async () => {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
      await page.addInitScript((d) => localStorage.setItem('stickerBoard.v1', JSON.stringify(d)), board);
      await page.goto(`${site.url}#/${p}`);
      await page.waitForFunction(() => window.__appStarted && !document.querySelector('.game-loading') && document.querySelector('#app main'));
      await page.waitForTimeout(700);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${shape}-${p.replace(/\W+/g, '_') || 'players'}.png` });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const at = await page.evaluate(() => location.hash);
      await ctx.close();
      assert.deepEqual(errors, []);
      assert.ok(over <= 0, `${over}px too wide`);
      if (p) assert.ok(at.startsWith('#/' + p.replace(/\/$/, '')), `went to ${at} instead`);
    })));
  });
