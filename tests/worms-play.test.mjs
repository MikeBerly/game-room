// The worm games in a real browser: puzzles played by hand, hints, dead ends, and making a puzzle.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { room, play, drag, saved } from './worm-hands.mjs';
import { PACKS, idOf } from '../genius.js';
import { boardFor } from '../worms.js';
import { fromText, rulesOf } from '../worms-rules.js';
import { solve } from '../worms-solve.js';

let it;
before(async () => (it = await room()));
after(async () => (await it?.close(), assert.deepEqual(it?.errors, [])));
const open = async (page, tab, id) => {
  await page.click(`[data-tab="${tab}"]`);
  await page.click(`[data-panel] [data-lv="${id}"]`);
  await page.waitForSelector('.wm-worm');
};
const count = async (page) => +(await page.locator('[data-moves]').innerText());

test('worm games', { concurrency: 3 }, async (t) => {
  await Promise.all([
    ...PACKS.map((g, i) =>
      t.test(`${g.name}: the first puzzle, by hand, in the fewest moves`, async () => {
        const page = await it.open('shae/game/genius', {}, i % 2 ? { width: 810, height: 1080 } : undefined), lv = g.levels[0], board = fromText(lv.code);
        await open(page, `g${i}`, lv.id);
        await play(page, board, solve(board, { cap: 60000 }).plan);
        assert.equal(await count(page), lv.par);
        await page.waitForSelector('.wg-card');
        assert.match(await page.locator('.wg-card').innerText(), /Worm genius!/);
        const s = await saved(page, 'genius.shae');
        assert.equal(s.best[lv.id], lv.par);
        assert.notEqual(s.next.id, lv.id);
        assert.equal((await saved(page, 'geniuslog.shae'))[0].ok, true);
      })
    ),
    t.test('hints alone finish a puzzle, without a crown', async () => {
      const page = await it.open('shae/game/genius'), lv = PACKS[1].levels[1];
      await open(page, 'g1', lv.id);
      for (let i = 0; i < 90 && !(await page.locator('.wg-card').count()); i++) {
        if (await page.locator('[data-hint]').isEnabled()) await page.locator('[data-hint]').click({ timeout: 1500 }).catch(() => {});
        await page.waitForTimeout(220);
      }
      assert.match(await page.locator('.wg-card').innerText(), /with a little help/);
      const s = await saved(page, 'genius.shae');
      assert.ok(s.done[lv.id] && s.best[lv.id] === undefined);
    }),
    t.test('a dead end: the hint takes you back, Undo and Start over always work', async () => {
      const page = await it.open('shae/game/genius');
      // The nearest dead end in the first levels: the shortest way into a position with no way out.
      const search = (lv) => {
        const R = rulesOf(lv), line = [{ now: R.start(), way: [] }], seen = new Set();
        for (const { now, way } of line) {
          if (way.length && solve(lv, { now, cap: 40000 })?.stuck) return way;
          if (way.length < 3 && line.length < 150)
            now.forEach((_, i) => R.ways(now, i).forEach(([end, c]) => {
              const r = R.step(now, i, end, c), next = now.map((x, j) => (j === i ? r.cells : x)), key = JSON.stringify(next);
              if (!r.home && r.hop == null && !seen.has(key)) seen.add(key), line.push({ now: next, way: [...way, { worm: i, way: [[end, c]] }] });
            }));
        }
      };
      const [lv, way] = PACKS[0].levels.map((l) => [l, search(fromText(l.code))]).find(([, w]) => w);
      await open(page, 'g0', lv.id);
      await play(page, fromText(lv.code), way);
      assert.ok((await count(page)) > 0);
      await page.click('[data-hint]');
      await page.waitForFunction(() => /Take me back/.test(document.querySelector('[data-hint]').innerText));
      await page.click('[data-hint]');
      await page.waitForFunction(() => /still works/.test(document.querySelector('[data-note]').innerText));
      const after = await count(page);
      assert.ok(after < way.length + 1);
      while (await page.locator('[data-undo]').isEnabled()) await page.click('[data-undo]');
      assert.equal(await count(page), 0);
      await play(page, fromText(lv.code), way);
      await page.click('[data-restart]');
      assert.equal(await count(page), 0);
    }),
    t.test('make a puzzle, save it, share it, and the family sees it', async () => {
      const page = await it.open('shae/game/genius'), five = { w: 5, h: 5 };
      await page.click('[data-tab="ours"]');
      await page.click('[data-make]');
      await drag(page, five, [0, 1, 2]);
      await drag(page, five, [5, 6, 7, 12]); // (the first worm's hole lands somewhere far below)
      await page.fill('[data-name]', 'My <b>first</b> one');
      await page.locator('[data-save]:enabled').click();
      await page.click('[data-share]');
      await page.waitForSelector('[data-unshare]');
      const [m] = Object.values((await saved(page, 'genius.shae')).made), lv = fromText(m.code);
      assert.equal(m.name, 'My <b>first</b> one');
      assert.deepEqual(lv.worms.map((v) => v.cells), [[2, 1, 0], [12, 7, 6, 5]]);
      assert.equal(solve(lv).moves, m.par);
      await page.evaluate(() => (location.hash = '#/p/ellis/game/genius'));
      await page.waitForFunction(() => document.querySelector('.wg-tab[data-tab="ours"]'));
      await page.click('[data-tab="ours"]');
      await page.waitForSelector(`[data-lv="${idOf(m.code)}"]`);
      assert.match(await page.locator('[data-panel]').innerText(), /My <b>first<\/b> one/);
    }),
    t.test('Wiggly Worms: little worms and number worms, by hand', async () => {
      const page = await it.open('ellis/game/worms');
      for (const [p, l] of [[7, 2], [8, 12]]) {
        await page.click(`[data-world="${p}"]`);
        await page.click(`[data-panel] [data-lv="${p}-${l}"]`);
        await page.waitForSelector('.wm-worm');
        const lv = boardFor(p, l);
        await play(page, lv, solve(lv, { twoWay: true }).plan, true);
        await page.click('.wg-card [data-levels]');
      }
      assert.deepEqual((await saved(page, 'worms.ellis')).done, { '7-2': 'star', '8-12': 'star' });
    }),
  ]);
});
