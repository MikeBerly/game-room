// Air hockey on two and three iPads (airhockey.js): the puck goes through the rainbow and comes out mirrored on the next one, a goal
// counts once and for the right player, first to 5 wins, alone the rainbow is a wall, and a puck whose iPad has gone can be got back.
// (hockey-pads.mjs puts the iPads on one page, with a pretend Firebase between them.)
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { pads } from './hockey-pads.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

async function table(o = {}) {
  const { page, errors } = await pads(browser, site, { size: [240, 200], flat: true, ...o });
  page.setDefaultTimeout(30000);
  await page.evaluate(() => {
    /** Puts the one puck there on that iPad, with nothing in its way. */
    window.put = (kid, x, y, vx, vy) => { const s = T.pad(kid).sim; s.things = s.things.filter((t) => t.kind === 'curtain'); s.pucks.length = 0; s.state = 'play'; s.wait = 0; const p = s.players[0]; p.guard = null; p.x = p.tx = -4; p.y = p.ty = -5; s.puck(x, y, { vx, vy }); };
    window.rec = () => T.db.airhockey || {};
  });
  const until = (f, arg) => page.waitForFunction(f, arg);
  return {
    page, errors, until, rec: () => page.evaluate(() => rec()),
    start: async (kid) => { await page.click(`#${kid} [data-ah-start]`); await until((kids) => kids.every((k) => T.pad(k).sim && document.querySelector(`#${k} .ah-wrap`).classList.contains('on')), o.kids || ['ana', 'leo']); },
    over: async (kid, next, x = 1, vx = 2, vy = 9) => {
      const n = await page.evaluate(([kid, x, vx, vy]) => { const n = rec().puck.seq; put(kid, x, -1.2, vx, vy); return n; }, [kid, x, vx, vy]);
      await until(([next, n]) => rec().puck.owner === next && rec().puck.seq > n && !rec().puck.serve && T.pad(next).sim.pucks.length === 1, [next, n]);
    },
    into: async (kid) => { const n = await page.evaluate((kid) => { const n = rec().puck.seq; put(kid, 0, -6, 0, -10); return n; }, kid); await until((n) => rec().puck.seq > n, n); },
  };
}

test('air hockey on more iPads', { concurrency: 3 }, async (t) => {
  await Promise.all([
    t.test('two: through the rainbow and back, goals, and first to five', async () => {
      const { page, errors, until, rec, start, over, into } = await table();
      await start('ana'); // (the other one opens by itself)
      assert.deepEqual((await rec()).players, ['ana', 'leo']);
      await over('ana', 'leo', 2, 0);
      const { x, y, vy, r } = await page.evaluate(() => { const p = T.pad('leo').sim.pucks[0]; return { x: p.x, y: p.y, vy: p.vy, r: rec().puck.x }; });
      assert.ok(Math.abs(r - 0.3) < 0.03, `it is on its way at ${r}`);
      assert.ok(Math.abs(x + 2) < 0.4 && y > -8, `out of the rainbow at ${x}`);
      assert.ok(vy < 0, 'towards them');
      assert.equal(await page.evaluate(() => T.pad('ana').sim.pucks.length), 0, 'a puck is only ever on one iPad');
      await into('leo');
      assert.deepEqual((await rec()).score, { ana: 1 });
      assert.equal((await rec()).puck.owner, 'leo', 'whoever let it in may start');
      await until(() => /1/.test(document.querySelector('#ana .hk3-one.me b').textContent) && document.querySelector('#leo .hk3-one:not(.me) b').textContent === '1');
      // an own goal is nobody's
      await into('leo');
      assert.deepEqual((await rec()).score, { ana: 1 });
      // on to 3 : 2, and then two more
      await page.evaluate(() => T.set('airhockey', { ...rec(), score: { ana: 3, leo: 2 } }));
      for (let n = 0; n < 2; n++) { await over('leo', 'ana'); await over('ana', 'leo'); await into('leo'); }
      const end = await rec();
      assert.equal(end.winner, 'ana'); assert.deepEqual(end.score, { ana: 5, leo: 2 });
      await until(() => ['ana', 'leo'].every((k) => /Ana wins|You win/.test(document.querySelector(`#${k} .ah-over`).textContent)));
      assert.equal(await page.evaluate(() => T.won.ana), 1);
      assert.ok(!(await page.evaluate(() => T.won.leo)));
      assert.ok((await page.evaluate(() => T.writes)) < 20, 'few writes');
      await start('leo');
      const again = await rec();
      assert.notEqual(again.id, end.id); assert.equal(again.winner, null); assert.deepEqual(again.score, {});
      assert.deepEqual(errors, []);
    }),

    t.test('three: the puck goes round the circle', async () => {
      const { errors, rec, start, over, into } = await table({ kids: ['ana', 'leo', 'mia'], size: [200, 200] });
      await start('leo');
      assert.deepEqual((await rec()).players, ['leo', 'ana', 'mia']);
      await over('leo', 'ana'); await over('ana', 'mia'); await over('mia', 'leo'); await over('leo', 'ana');
      await into('ana');
      assert.deepEqual((await rec()).score, { leo: 1 });
      assert.deepEqual(errors, []);
    }),

    t.test('alone: the rainbow is a wall, and Firebase hears nothing of it', async () => {
      const { page, errors, until, start } = await table({ kids: ['ana'], size: [300, 240] });
      await start('ana');
      const writes = await page.evaluate(() => T.writes);
      await page.evaluate(() => put('ana', 0.5, -2, 1, 9));
      await until(() => { const p = T.pad('ana').sim.pucks[0]; return p && p.vy < -1; });
      assert.equal(await page.evaluate(() => T.writes), writes);
      assert.deepEqual(errors, []);
    }),

    t.test('a puck whose iPad has gone can be got back, and the score stays', async () => {
      const { page, errors, until, rec, start, over, into } = await table({ size: [300, 240] });
      await start('ana');
      await over('ana', 'leo'); await into('leo');
      await page.evaluate(() => { T.here.leo = false; T.set('airhockey', { ...rec(), puck: { ...rec().puck, at: Date.now() - 60000 } }); });
      await until(() => /Get the puck/.test(document.querySelector('#ana .ah-over').textContent));
      await page.click('#ana [data-ah-start]');
      await until(() => rec().puck.owner === 'ana' && T.pad('ana').sim.pucks.length === 1);
      assert.deepEqual((await rec()).score, { ana: 1 });
      assert.deepEqual(errors, []);
    }),
  ]);
});
