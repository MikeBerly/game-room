// Fruit Hop on two iPads (hop3-duo.js), with a slow pretend Firebase between them: one big glass that is the same on both; one
// throws and the other hops, and then they swap; a long run where one is out and is won back, and both hear the same distance; one
// who comes later; one who leaves; how little is sent. And on one iPad: the flags of the others beside the road.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { pads } from './hop3-pads.mjs';
import { CLEAN, DONE } from '../hop3-save.js';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

async function open(o) {
  const { page, errors } = await pads(browser, site, { size: [420, 340], paint: 3, ...o });
  /** Goes on until this is true on the page; at most this many seconds of the game. */
  const until = async (f, max = 150) => {
    const said = await page.evaluate(async ([js, max]) => {
      const f = eval(js), t0 = T.now;
      for (;;) {
        try { if (f()) return null; } catch {}
        if (T.now - t0 > max * 1000) return JSON.stringify({ rec: T.db.hopparty, log: T.log.slice(-6), games: Object.keys(T.said).map((k) => { const g = T.game(k), r = g?.st?.runners.map((q) => [q.run.b, q.run.state, q.run.hearts]); return [k, g?.state, r, g?.cur?.order?.glass?.length, g?.cur?.out, T.said[k].slice(-3).map((q) => q[1])]; }) }).slice(0, 2600);
        await new Promise((g) => setTimeout(g, 3));
      }
    }, [`(${f})`, max]);
    if (said) throw new Error(`never: ${f} ${said}`);
  };
  if (!o.kids) await until(() => ['ana', 'leo'].every((k) => Object.values(T.game(k).duo.rec.here || {}).filter(Boolean).length === 2), 9); // (both know that both are here)
  return { page, until, both: (state) => until(`() => ['ana', 'leo'].every((k) => T.game(k).state === '${state}')`), done: async () => { assert.deepStrictEqual(errors, []); await page.close(); } };
}
const ONCE = { 'hop.ana': { best: { fast: 40 }, berries: 300, far: 40, runs: 3, way: 'fast', hi3: 1, run3: 'pip' }, 'hop.leo': { best: {}, berries: 0, far: 0, runs: 3, way: 'easy', hi3: 1, run3: 'pip' } };

test('one big glass together: the same on both, a star for both, and little is sent', async () => {
  const { page, until, both, done } = await open({ saved: ONCE });
  await page.evaluate(() => { T.el('ana', '[data-tab="orchard"]').click(); T.el('ana', '[data-level="punch"]').click(); T.play('ana'); T.play('leo'); });
  await both('hello');
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.el(k, '[data-r="ask"] .fh-asks').textContent.replace(/[^\d]/g, ''))), ['88', '88'], 'twice as much');
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).cur.players.map((p) => p.p.id).join())), ['ana,leo', 'leo,ana']);
  assert.ok(await page.evaluate(() => ['ana', 'leo'].every((k) => new Set(T.game(k).cur.players.map((p) => p.id)).size === 2)), 'not two of the same side by side');
  await both('play');
  const n0 = await page.evaluate(() => T.writes);
  await until(() => ['ana', 'leo'].every((k) => T.game(k).cur.order.done));
  await both('end');
  const r = await page.evaluate(() => ({ n: T.writes, glass: ['ana', 'leo'].map((k) => T.game(k).cur.order.glass.map((q) => q.f).sort().join()), size: T.game('ana').cur.order.size, t: T.game('ana').cur.players[0].run.t, stars: ['ana', 'leo'].map((k) => T.store[`hop3.${k}`]), by: ['ana', 'leo'].map((k) => T.db.hopparty.p[k].got.length / 3), bumps: ['ana', 'leo'].map((k) => T.db.hopparty.p[k].bumps) }));
  assert.equal(r.size, 16);
  assert.equal(r.glass[0], r.glass[1]);
  assert.ok(r.by.every((q) => q > 2) && r.by[0] + r.by[1] >= 16, `both helped: ${r.by}`);
  const clean = r.bumps[0] + r.bumps[1] === 0;
  for (const s of r.stars) { assert.ok(s.punch & DONE); assert.equal(!!(s.punch & CLEAN), clean, 'without a bump: that takes both'); }
  assert.ok(r.n - n0 < 6 + r.t * 1.5, `${r.n - n0} messages in ${r.t.toFixed(0)} seconds`);
  await done();
});

test('one throws and the other hops, and then they swap', async () => {
  const { page, until, both, done } = await open({ saved: ONCE, lag: 0.4 });
  await page.evaluate(() => {
    /** Throws something that fits, about once a second. */
    T.throws = (k) => { let at = 0; T.each.add(() => { const g = T.game(k); if (g?.state !== 'play' || T.now < at || !g.cur.tosses || g.cur.order.done) return; at = T.now + 1100; const i = g.cur.tosses.findIndex((q) => g.cur.order.wants(q.f, q.n) > 0); T.el(k, `[data-toss="${i}"]`)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }); };
    T.el('leo', '[data-duo="throw"]').click();
  });
  await until(() => /Ana hops/.test(T.el('leo', '[data-r="hows"]').textContent) && /I hop/.test(T.el('ana', '[data-r="hows"]').textContent));
  await page.evaluate(() => { T.el('leo', '[data-level="splash"]').click(); T.play('ana'); T.throws('leo'); });
  await both('play');
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.el(k, '[data-r="throws"]').classList.contains('hidden'))), [true, false], 'the buttons are on one iPad only');
  await both('end');
  const r = await page.evaluate(() => ({ glass: ['ana', 'leo'].map((k) => T.game(k).cur.order.glass.map((q) => q.f).join()), stars: ['ana', 'leo'].map((k) => T.store[`hop3.${k}`].splash & 1), by: T.by }));
  assert.equal(r.glass[0], r.glass[1]);
  assert.equal(r.glass[0].split(',').length, 5);
  assert.deepEqual(r.stars, [1, 1]);
  await until(() => ['ana', 'leo'].every((k) => T.said[k].some((q) => q[1] === 'Now swap! The other one throws!')), 12);
  await page.evaluate(() => T.el('ana', '[data-do="next"]').click());
  await until(() => T.db.hopparty.hops === 'leo' && T.db.hopparty.level === 'roller' && ['ana', 'leo'].every((k) => T.game(k).state === 'hello'), 20);
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).cur.players[0].p.id)), ['leo', 'leo']);
  await done();
});

test('a long run together: one is out and is won back, both hear the same distance, and one who leaves takes both home', async () => {
  const { page, until, both, done } = await open({ saved: ONCE });
  await page.evaluate(() => { T.el('ana', '[data-r="far"]').click(); T.el('ana', '[data-far="new"]').click(); T.play('ana'); });
  await both('play');
  const n0 = await page.evaluate(() => T.writes);
  // Leo doesn't tap: out, on both iPads. Ana's ten in a row brings Leo back
  await until(() => T.db.hopparty.p.leo?.out > 0 && T.game('ana').cur.out.includes(1));
  assert.ok(await page.evaluate(() => T.said.ana.some((q) => q[1] === 'Ana! Ten in a row brings Leo back!')));
  await until(() => !T.game('leo').cur.out.length && !T.game('ana').cur.out.length && T.db.hopparty.p.leo.out == null);
  assert.equal(await page.evaluate(() => T.game('leo').cur.players[0].run.state), 'play');
  await page.evaluate(() => T.play('ana', null));
  await both('end');
  const r = await page.evaluate(() => ({ m: ['ana', 'leo'].map((k) => T.game(k).cur.m), said: ['ana', 'leo'].map((k) => T.said[k].filter((q) => /^\d+ metres/.test(q[1])).pop()[1]), pair: ['ana', 'leo'].map((k) => T.store[`hop.${k}`].pair), best: T.store['hop.leo'].best, n: T.writes, t: T.game('ana').cur.players[0].run.t, back: T.db.hopparty.back }));
  assert.equal(r.m[0], r.m[1], 'the same distance on both');
  assert.ok(r.m[0] > 60);
  assert.deepEqual(r.pair, [{ fast: r.m[0] }, { fast: r.m[0] }]);
  assert.deepEqual(r.best, {}, 'and it is nobody’s own best');
  assert.equal(r.back.leo, 1);
  assert.ok(r.n - n0 < 8 + r.t * 1.2, `${r.n - n0} messages in ${r.t.toFixed(0)} seconds`);
  // once more, and Leo has had enough
  await page.evaluate(() => T.el('leo', '[data-do="again"]').click());
  await both('play');
  await until(() => T.game('leo').st.b > 5);
  await page.evaluate(() => { T.el('leo', '[data-r="stop"]').click(); T.el('leo', '[data-r="stopScreen"] [data-do="menu"]').click(); });
  await both('menu');
  await done();
});

test('one who comes later joins in, and one alone gets there too', async () => {
  const { page, until, both, done } = await open({ saved: ONCE });
  await page.evaluate(() => T.offs.leo()); // Leo isn't there yet
  await until(() => T.game('ana').duo.rec.here.leo === 0, 5);
  await page.evaluate(() => { T.el('ana', '[data-level="splash"]').click(); T.play('ana'); });
  await until(() => T.game('ana').state === 'play' && T.game('ana').cur.order.count >= 1);
  assert.equal(await page.evaluate(() => T.game('ana').cur.order.size), 5, 'for one: as much as always');
  await page.evaluate(() => { T.open('leo'); });
  await until(() => T.game('leo')?.state === 'play' && T.game('leo').cur.order.count >= 1, 20);
  await both('end');
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).cur.order.glass.length)), [5, 5]);
  await done();
});

test("on one iPad: the others' flags stand beside the road, on today's road too", async () => {
  const day = '2026-12-28T15:00:00';
  const { page, until, done } = await open({ kids: ['ana'], day, saved: ONCE, shared: { 'hop-leo': { best: { fast: 90 }, day: { date: '2026-12-28', easy: 0, fast: 55 } }, 'hop-mia': { best: { fast: 5000 }, day: { date: '2026-12-27', easy: 0, fast: 70 } } } });
  await until(() => Object.keys(T.game('ana').book.sibs).length === 2, 5);
  await page.evaluate(() => T.el('ana', '[data-r="far"]').click());
  assert.match(await page.evaluate(() => T.el('ana', '[data-r="farBoard"]').textContent), /Mia5,000 m.*Leo90 m.*Ana40 m.*Today's road.*Leo55 m/s);
  await page.evaluate(() => { T.el('ana', '[data-far="new"]').click(); T.play('ana'); });
  await until(() => T.game('ana').cur?.flags?.length === 3 && T.game('ana').cur.flags[1].won);
  assert.deepEqual(await page.evaluate(() => T.said.ana.map((q) => q[1]).filter((t) => /Your best ever|You passed/.test(t))), ['Your best ever! Keep going!', 'You passed Leo!']);
  assert.match(await page.evaluate(() => T.el('ana', '[data-r="right"]').textContent), /Mia5000 m/);
  await page.evaluate(() => { T.play('ana', null); });
  await until(() => T.game('ana').state === 'end');
  assert.match(await page.evaluate(() => T.el('ana', '[data-r="end"]').textContent), /New best!.*You passed .*Leo!.*Mia's flag was [\d]+ m further/s);
  const m = await page.evaluate(() => T.game('ana').cur.m);
  assert.deepEqual(await page.evaluate(() => [T.db['hop-ana'].best.fast, T.ran.ana.pop(), T.won.ana]), [m, ['hop', m], 1]);
  await page.evaluate(() => { T.el('ana', '[data-r="end"] [data-do="menu"]').click(); T.el('ana', '[data-r="far"]').click(); T.el('ana', '[data-far="day"]').click(); });
  await until(() => T.game('ana').state === 'play' && T.game('ana').cur.day);
  assert.deepEqual(await page.evaluate(() => [T.game('ana').cur.seed, T.game('ana').cur.flags.map((f) => f.name).join()]), [369043390, 'Leo'], "only today's flags");
  await done();
});
