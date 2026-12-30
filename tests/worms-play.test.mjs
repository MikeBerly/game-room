// The worm games in a real browser: puzzles played by hand, hints, dead ends, and making a puzzle.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { room, play, drag, saved } from './worm-hands.mjs';
import { PACKS, idOf, dayLevel } from '../genius.js';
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

/** The nearest dead end: the shortest way into a position with no way out. */
function deadEnd(lv) {
  const R = rulesOf(lv), line = [{ now: R.start(), way: [] }], seen = new Set();
  for (const { now, way } of line) {
    if (way.length && solve(lv, { now, cap: 40000 })?.stuck) return { now, way };
    if (way.length < 3 && line.length < 150)
      now.forEach((_, i) => R.ways(now, i).forEach(([end, c]) => {
        const r = R.step(now, i, end, c), next = now.map((x, j) => (j === i ? r.cells : x)), key = JSON.stringify(next);
        if (!r.home && r.hop == null && !seen.has(key)) seen.add(key), line.push({ now: next, way: [...way, { worm: i, way: [[end, c]] }] });
      }));
  }
}
/** And `more` moves on from there, each by another worm than the last. */
function andOn(lv, { now, way }, more) {
  if (!more) return way;
  const R = rulesOf(lv);
  for (const i of now.keys()) {
    if (i === way.at(-1).worm) continue;
    for (const [end, c] of R.ways(now, i)) {
      const r = R.step(now, i, end, c);
      if (r.home || r.hop != null) continue;
      const all = andOn(lv, { now: now.map((x, j) => (j === i ? r.cells : x)), way: [...way, { worm: i, way: [[end, c]] }] }, more - 1);
      if (all) return all;
    }
  }
  return null;
}

test('worm games', { concurrency: 3 }, async (t) => {
  await Promise.all([
    ...PACKS.map((g, i) =>
      t.test(`${g.name}: the first puzzle, by hand, in the fewest moves`, async () => {
        const page = await it.open('shae/game/genius', {}, i % 2 ? { width: 810, height: 1080 } : undefined), lv = g.levels[0], board = fromText(lv.code);
        await open(page, `g${i}`, lv.id);
        await play(page, board, solve(board, { cap: 60000, twoWay: lv.both }).plan, lv.both);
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
      const page = await it.open('shae/game/genius'), lv = PACKS[3].levels[1];
      await open(page, 'g3', lv.id);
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
      const [lv, way] = PACKS[2].levels.map((l) => [l, deadEnd(fromText(l.code))?.way]).find(([, w]) => w);
      await open(page, 'g2', lv.id);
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
    t.test('back-ups: three times a worm goes backwards, Undo gives one back, and there is no crown', async () => {
      const page = await it.open('shae/game/genius'), lv = PACKS[2].levels[0], board = fromText(lv.code), R = rulesOf(board, { twoWay: true });
      const left = () => page.locator('[data-backup] u.on').count(), use = () => page.click('[data-backup]');
      await open(page, 'g2', lv.id);
      const now = R.start(), tail = (i) => R.ways(now, i).find(([end]) => end === 'tail'), i = now.findIndex((_, i) => tail(i));
      const back = [now[i].at(-1), tail(i)[1]], forth = [now[i][1], now[i][0]]; // one square backwards, and the same one forward again
      await drag(page, board, back);
      assert.equal(await count(page), 0, 'not without the button');
      await use();
      await drag(page, board, back);
      assert.deepEqual([await count(page), await left()], [1, 2]);
      await drag(page, board, forth);
      assert.deepEqual([await count(page), await left()], [2, 2], 'one drag is one back-up; after it the head leads again');
      for (let n = 0; n < 2; n++) await page.click('[data-undo]');
      assert.deepEqual([await count(page), await left()], [0, 3]);
      for (let n = 0; n < 3; n++) {
        await use();
        await drag(page, board, back);
        await drag(page, board, forth);
      }
      assert.deepEqual([await count(page), await left()], [6, 0]);
      assert.ok(await page.locator('[data-backup]').isDisabled());
      await play(page, board, solve(board, { cap: 60000 }).plan);
      await page.waitForSelector('.wg-card');
      assert.match(await page.locator('.wg-card').innerText(), /3 back-ups/);
      const s = await saved(page, 'genius.shae');
      assert.ok(s.done[lv.id] && s.best[lv.id] === undefined);
    }),
    t.test('stuck and moving on: they hear it all the same', async () => {
      // Forward only: walk on after the way out is gone, and the note comes within a few moves.
      const page = await it.open('shae/game/genius');
      for (const lv of PACKS[2].levels) {
        const board = fromText(lv.code), end = deadEnd(board), way = end && andOn(board, end, 3);
        if (!way) continue;
        await open(page, 'g2', lv.id);
        await play(page, board, way);
        await page.waitForFunction(() => /no way from here/.test(document.querySelector('[data-note]').innerText), null, { timeout: 12000 });
        assert.match(await page.locator('[data-hint]').innerText(), /Take me back/);
        return;
      }
      assert.fail('no such puzzle');
    }),
    t.test('giving up twice: Play has another one, and an easier one first', async () => {
      const lv = PACKS[0].levels, at = lv[4], log = [{ t: 1, tag: at.tag, name: at.name, par: at.par, moves: 5, secs: 80, hints: 0, undos: 0, resets: 0, ok: false }];
      const save = { best: {}, done: { [lv[0].id]: 1, [lv[1].id]: 1, [lv[3].id]: 1 }, seen: { both: 1 }, made: {}, next: { id: at.id, at: 1, v: 2 } };
      const page = await it.open('shae/game/genius', { 'genius.shae': save, 'geniuslog.shae': log });
      const board = fromText(at.code), first = solve(board, { cap: 60000, twoWay: true }).plan.slice(0, 1);
      const leave = async (restart) => {
        await page.click(`[data-panel] [data-lv="${at.id}"]`);
        await page.waitForSelector('.wm-worm');
        await play(page, board, first, true);
        if (restart) await page.click('[data-restart]');
        await page.click('[data-levels]');
        await page.waitForSelector('.wg-tabs');
        return (await saved(page, 'genius.shae')).next.id;
      };
      assert.equal(await leave(false), at.id, 'a quick look is no struggle');
      assert.equal(await leave(true), lv[2].id);
      assert.match(await page.locator('[data-go]').innerText(), /Tangles 3/);
    }),
    t.test('today: both ways first, written down for the family, and then the one that only goes forward', async () => {
      const page = await it.open('ellis/game/genius', { 'wormweek-2026-12-28': {} });
      assert.match(await page.locator('[data-today]').innerText(), /both ways/);
      await page.click('[data-tab="week"]');
      const id = await page.locator('.wg-grid.days >> nth=0').locator('.next').getAttribute('data-lv'), [, wk, d] = /^wb(.*)-(\d)$/.exec(id), lv = dayLevel(wk, +d, true), board = lv.board || fromText(lv.code);
      await page.click('[data-today]');
      await play(page, board, solve(board, { cap: 60000, twoWay: true }).plan, true);
      await page.waitForSelector('.wg-card');
      assert.equal((await saved(page, 'genius.ellis')).best[id], lv.par);
      assert.match(await page.locator('.wg-card').innerText(), /forward only/);
      await page.click('.wg-card [data-next]');
      await page.waitForSelector('[data-backup]');
      await page.click('[data-levels]');
      assert.match(await page.locator('[data-today]').innerText(), /forward only/);
      await page.click('[data-tab="week"]');
      assert.match(await page.locator(`[data-lv="${id}"] .wg-family`).innerText(), new RegExp(`${lv.par}👑`));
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
