// Plays worm puzzles in a browser with a real pointer: picks a worm up, goes over every square, lets go.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { rulesOf } from '../worms-rules.js';

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright'));
}
const player = (id, name, avatar, color, order) => ({ id, name, avatar, color, order });
const PLAYERS = { shae: player('shae', 'Shae', '🦄', '#ff5fa2', 0), ellis: player('ellis', 'Ellis', '🦖', '#3fa7ff', 1) };

/** One browser for a test file: open(path, saved) gives a page showing that player's game; errors collects what went wrong. */
export async function room() {
  const site = await serve(), browser = await chromium.launch(), errors = [];
  return {
    errors,
    async open(path, saved = {}, viewport = { width: 1080, height: 810 }) {
      const page = await (await browser.newContext({ viewport, hasTouch: true })).newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(([players, saved]) => {
        if (localStorage.getItem('seeded')) return;
        localStorage.setItem('seeded', 1);
        for (const k of ['live.players', 'players']) localStorage.setItem(`stickerBoard.${k}`, JSON.stringify({ list: players, at: 1 }));
        for (const [k, v] of Object.entries(saved)) localStorage.setItem(`stickerBoard.${k}`, JSON.stringify(v));
      }, [PLAYERS, saved]);
      await page.goto(`${site.url}#/p/${path}`);
      await page.waitForSelector('.wg-tabs');
      return page;
    },
    close: async () => (await browser.close(), site.close()),
  };
}
export const saved = (page, name) => page.evaluate((k) => JSON.parse(localStorage.getItem(`stickerBoard.${k}`)), name);

const PAD = 0.24;
export async function spot(page, { w, h }, c) {
  const r = await page.locator('.wm-board svg').first().boundingBox(), vw = w + PAD * 2, vh = h + PAD * 2 + 0.1, z = Math.min(r.width / vw, r.height / vh);
  return [r.x + (r.width - vw * z) / 2 + (PAD + (c % w) + 0.5) * z, r.y + (r.height - vh * z) / 2 + (PAD + Math.floor(c / w) + 0.5) * z];
}
/** Drags along these squares. */
export async function drag(page, lv, cells, ms = 40) {
  await page.mouse.move(...(await spot(page, lv, cells[0])));
  await page.mouse.down();
  for (const c of cells.slice(1)) {
    await page.mouse.move(...(await spot(page, lv, c)), { steps: 3 });
    await page.waitForTimeout(ms);
  }
  await page.waitForTimeout(110);
  await page.mouse.up();
  await page.waitForTimeout(130);
}
/** Does what a plan (worms-solve.js) says. A worm that comes out of a tunnel is picked up again over there. */
export async function play(page, lv, plan, twoWay = false) {
  const R = rulesOf(lv, { twoWay });
  let now = R.start();
  for (const { worm, way } of plan) {
    for (let i = 0; i < way.length; ) {
      const end = way[i][0], cells = [end === 'head' ? now[worm][0] : now[worm].at(-1)];
      for (let on = true; on && way[i]?.[0] === end; i++) {
        const r = R.step(now, worm, end, way[i][1]);
        cells.push(way[i][1]);
        now = now.map((x, j) => (j === worm ? r.cells : x));
        on = !r.home && r.hop == null;
      }
      await drag(page, lv, cells);
    }
    if (!now[worm]) await page.waitForTimeout(150 + 52 * lv.worms[worm].cells.length);
  }
}
