// The Wobble Bridge on two iPads (wobble3-duo.js), with a slow pretend Firebase between them: the same bridge on both, what one
// does happens on the other, only the own side can be touched, both get everybody across together; a splash is the same on both;
// taking turns piling is exactly the same on both; one who leaves; and how little is sent.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { pads } from './wobble3-pads.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch({ slowMo: +process.env.SLOW || 0 }))));
after(async () => (await browser?.close(), site?.close()));

async function open(o = {}) {
  const { page, errors } = await pads(browser, site, { size: [560, 420], paint: 3, saved: { 'wobble3.ana': { hi: 1, pairAt: 'garden2' }, 'wobble3.leo': { hi: 1, pairAt: 'garden2' } }, ...o });
  /** Goes on until this is true on the page; at most this many seconds of the game. */
  const until = async (f, max = 90) => {
    const said = await page.evaluate(async ([js, max]) => {
      const f = eval(js), t0 = T.now;
      for (;;) {
        try { if (f()) return null; } catch {}
        if (T.now - t0 > max * 1000) return JSON.stringify({ log: T.log.slice(-3), games: Object.keys(T.said).map((k) => [k, T.game(k)?.state, T.game(k)?.mode?.state, T.game(k)?.mode?.c?.b.pack(), T.said[k].slice(-3)]) }).slice(0, 1800);
        await new Promise((g) => setTimeout(g, 3));
      }
    }, [`(${f})`, max]);
    if (said) throw new Error(`never: ${f} ${said}`);
  };
  const both = (state) => until(`() => ['ana', 'leo'].every((k) => T.game(k).mode?.state === '${state}')`);
  const start = async (what = 'cross') => { await until(() => ['ana', 'leo'].every((k) => T.db.wobblepair?.here?.[k]) && T.now > 1500, 9); await page.evaluate((what) => T.el('ana', `[data-p="${what}"]`).click(), what); await both('on'); };
  const tap = (kid, i) => page.evaluate(([kid, i]) => T.tap(kid, ...T.folk(kid, i)), [kid, i]);
  return { page, until, both, start, tap, done: async () => { assert.deepStrictEqual(errors, []); await page.close(); } };
}

test('one bridge on two iPads: each sends their own, and everybody gets across on both', async () => {
  const { page, until, both, start, tap, done } = await open();
  await start();
  // Dots: a calf and a mouse on both sides
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).mode.side)), [0, 1], 'one on the left, one on the right');
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).mode.c.b.stay)), [false, true], 'the left one decides');
  const n0 = await page.evaluate(() => T.writes), t0 = await page.evaluate(() => T.now);
  await tap('ana', 3); // (that calf is on Leo's side)
  assert.equal(await page.evaluate(() => T.game('ana').mode.c.b.folk[3].st), 'wait', 'the other side is not mine');
  await tap('ana', 0); await tap('leo', 3);
  await until(() => ['ana', 'leo'].every((k) => [0, 3].every((i) => T.game(k).mode.c.b.folk[i].st === 'on')), 6);
  // half way they are nearly at the same place on both
  await until(() => T.game('ana').mode.c.b.folk[0].x > 0);
  const [a, l] = await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).mode.c.b.folk.map((f) => f.x)));
  assert.ok(Math.abs(a[0] - l[0]) < 0.9 && Math.abs(a[3] - l[3]) < 0.9, JSON.stringify([a, l]));
  // Leo walks; Ana sees it
  await page.evaluate(() => { const st = T.game('leo').st, f = T.finger('leo', ...st.spot(2.4, -0.62, -0.4)); f.to(...st.spot(1.2, -0.62, -0.4)); f.up(); });
  await until(() => Math.abs(T.game('ana').mode.c.b.me[1].x - 1.2) < 0.25, 6);
  assert.ok(await page.evaluate(() => T.game('ana').mode.c.b.me[0].x < -1), 'Ana stays where she is');
  await tap('ana', 1); await tap('leo', 2);
  await both('end');
  const [n, s] = await page.evaluate(([n0, t0]) => [T.writes - n0, (T.now - t0) / 1000], [n0, t0]);
  assert.ok(n <= s * 1.7 + 8, `${n} messages in ${s} s`);
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.store[`wobble3.${k}`].two)), [{ garden2: 1 }, { garden2: 1 }], 'both have it');
  // the next one
  await page.evaluate(() => T.el('leo', '[data-r="end"] [data-p="cross"]').click());
  await both('on');
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).mode.title())), ['One left over', 'One left over']);
  await done();
});

test('it tips on both, everybody swims back on both, and it goes on', async () => {
  const { page, until, both, start, tap, done } = await open({ saved: { 'wobble3.ana': { hi: 1, pairAt: 'garden4' }, 'wobble3.leo': { hi: 1 } } });
  await start();
  await tap('ana', 1); await tap('ana', 2);
  await until(() => ['ana', 'leo'].every((k) => T.game(k).mode.c.b.splashes === 1), 30);
  await until(() => ['ana', 'leo'].every((k) => { const b = T.game(k).mode.c.b; return b.wetT === 0 && b.folk.every((f) => f.st === 'wait'); }), 12);
  assert.ok(await page.evaluate(() => T.said.leo.some((t) => /same dots/.test(t))), 'and a tip');
  // weights and everything go on working
  await tap('ana', 0); await tap('leo', 4);
  await until(() => ['ana', 'leo'].every((k) => T.game(k).mode.c.b.home === 2), 30);
  // one goes to the menu: the other one hears it
  await page.evaluate(() => T.el('ana', '[data-r="stop"]').click());
  await page.evaluate(() => T.el('ana', '[data-r="stopped"] [data-do="menu"]').click());
  await until(() => T.game('leo').state === 'menu' && T.said.leo.some((t) => /Ana is at the menu/.test(t)), 9);
  await done();
});

test('weights: one hangs them, the other one sees them', async () => {
  const { page, until, start, done } = await open({ saved: { 'wobble3.ana': { hi: 1, pairAt: 'beach1' }, 'wobble3.leo': { hi: 1 } } });
  await start();
  await page.evaluate(() => { const st = T.game('leo').st, q = st.loadOf(0), [x, y] = st.spot(q.x, q.y, q.z - 0.5), f = T.finger('leo', x, y), [a, b] = st.spot(2.4, -1.16, st.hookAt(2)[2]); f.to((a + x) / 2, (b + y) / 2); f.to(a, b + 14); f.up(); });
  assert.equal(await page.evaluate(() => T.game('leo').mode.c.b.hung[0].at), 2);
  await until(() => T.game('ana').mode.c.b.hung[0].at === 2, 6);
  await until(() => Math.abs(T.game('ana').mode.c.b.th - T.game('leo').mode.c.b.th) < 0.02, 6);
  await done();
});

test('taking turns piling: the same pile on both, to the last one', async () => {
  const { page, until, both, start, done } = await open();
  await start('pile');
  const n0 = await page.evaluate(() => T.writes);
  const cols = [1, -1, 2, -2, 3, -3];
  for (let i = 0; i < 6; i++) {
    const kid = ['ana', 'leo'][i % 2], no = ['leo', 'ana'][i % 2];
    await until(`() => ['ana', 'leo'].every((k) => T.game(k).mode.heap.drops === ${i} && T.game(k).mode.heap.now)`, 12);
    if (i === 2) await page.evaluate(() => { const g = T.game('ana'), o = g.st.actor(`p${g.mode.heap.list[2].id}`); T.tap('ana', ...g.st.spot(o.x, o.y, o.z + 0.45)); }); // (takes another one of the next)
    await page.evaluate(([kid, no, c]) => { for (const k of [no, kid]) { const st = T.game(k).st; T.tap(k, st.spot(c * 1.2, 0.1, 1.5)[0], st.spot(0, 0.1, 1.5)[1]); } }, [kid, no, cols[i]]);
  }
  await until(() => ['ana', 'leo'].every((k) => T.game(k).mode.heap.n === 6), 9);
  const [a, l] = await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).mode.heap.pack().c));
  assert.equal(a, l, 'the same animals in the same places');
  assert.equal(await page.evaluate(() => T.writes) - n0, 6, 'one message for each');
  // and now all on one side
  for (let i = 6; i < 14; i++) { const on = await page.evaluate(async (i) => { for (let j = 0; j < 4000; j++) { const g = ['ana', 'leo'].map((k) => T.game(k).mode); if (g.some((m) => m.state !== 'on')) return false; if (g.every((m) => m.heap.drops === i && m.heap.now)) { const k = ['ana', 'leo'][i % 2], h = T.game(k).mode.heap, st = T.game(k).st, c = [4, 3, 2, 1].find((q) => h.free(q)); T.tap(k, st.spot(c * 1.2, 0.1, 1.5)[0], st.spot(0, 0.1, 1.5)[1]); return true; } await new Promise((g2) => setTimeout(g2, 3)); } return false; }, i); if (!on) break; }
  await both('end');
  assert.equal(...(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).mode.heap.n))));
  assert.ok(await page.evaluate(() => T.store['wobble3.ana'].duo.leo > 6 && T.store['wobble3.ana'].duo.leo === T.store['wobble3.leo'].duo.ana), 'both know how many');
  await done();
});
