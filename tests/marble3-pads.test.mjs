// The Marble Run on two iPads (marble3-duo.js), with a slow pretend Firebase between them: the same machine on both, a piece laid
// on one is there on the other, both see the marbles roll and win together; a piece in the hand when the other one says Go; one who
// changes something while the marbles roll; one who comes back and one who leaves; how little is sent. And what the family has: the
// distances of the others in the tower, and machines on the shelf (marble3-shelf.js).
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { pads } from './marble3-pads.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

const ONCE = { 'marble3.ana': { hi: 1, roll1: 1, roll2: 1, lv: { ana: 3 } }, 'marble3.leo': { hi: 1, roll1: 1, roll2: 1, lv: { leo: 3 } } };
async function open(o = {}) {
  const { page, errors } = await pads(browser, site, { size: [560, 400], paint: 3, saved: ONCE, ...o });
  /** Goes on until this is true on the page; at most this many seconds of the game. */
  const until = async (f, max = 90) => {
    const said = await page.evaluate(async ([js, max]) => {
      const f = eval(js), t0 = T.now;
      for (;;) {
        try { if (f()) return null; } catch {}
        if (T.now - t0 > max * 1000) return JSON.stringify({ log: T.log.slice(-5), games: Object.keys(T.said).map((k) => [k, T.game(k)?.state, T.game(k)?.mode?.state, T.game(k)?.b?.mine.map((p) => `${p.k}@${p.x},${p.y}`), T.said[k].slice(-3)]) }).slice(0, 1500);
        await new Promise((g) => setTimeout(g, 3));
      }
    }, [`(${f})`, max]);
    if (said) throw new Error(`never: ${f} ${said}`);
  };
  const both = (state) => until(`() => ['ana', 'leo'].every((k) => T.game(k).mode?.state === '${state}')`);
  /** What is still to be laid on somebody's half: [{ k, x, y, r }]. */
  const todo = (kid) => page.evaluate((kid) => { const m = T.game(kid).mode; return m.Q.best[m.side].map((p) => ({ k: p.k, x: p.x, y: p.y, r: p.r || 0 })).filter((p) => !T.game(kid).b.mine.some((q) => q.k === p.k && q.x === p.x && q.y === p.y)); }, kid);
  const lay = async (kid, list) => { for (const p of list || await todo(kid)) await page.evaluate(([kid, p]) => T.drag(kid, p), [kid, p]); };
  const start = async () => {
    await until(() => ['ana', 'leo'].every((k) => Object.values(T.game(k).mode?.rec?.here || T.db.marblepair?.here || {}).filter(Boolean).length === 2), 9);
    await page.evaluate(() => T.el('ana', '[data-p="play"]').click());
    await both('edit');
  };
  return { page, until, both, todo, lay, start, press: (kid, s) => page.evaluate(([kid, s]) => T.el(kid, s).click(), [kid, s]), done: async () => { assert.deepStrictEqual(errors, []); await page.close(); } };
}

test('one machine on two iPads: what one lays is there on the other, both marbles get home on both', async () => {
  const { page, until, both, todo, lay, start, press, done } = await open();
  await start();
  const see = () => page.evaluate(() => ['ana', 'leo'].map((k) => { const g = T.game(k); return [g.mode.Q.id, g.mode.side, g.b.w, g.b.items.length].join(); }));
  const [a, l] = await see();
  assert.equal(a.split(',')[0], l.split(',')[0], 'the same machine');
  assert.deepEqual([a.split(',')[1], l.split(',')[1]].sort(), ['0', '1'], 'and each one half');
  // each shows the own half, up to the edge
  assert.ok(await page.evaluate(() => ['ana', 'leo'].every((k) => { const g = T.game(k), m = 12 * g.mode.side + 6, [x] = g.st.spot(m, 4), w = T.el(k, '.mb3-pad').clientWidth; return x > w * 0.3 && x < w * 0.7; })));
  const n0 = await page.evaluate(() => T.writes), needs = [await todo('ana'), await todo('leo')];
  assert.ok(needs.every((q) => q.length >= 1), JSON.stringify(needs));
  await lay('ana');
  await until(() => T.game('leo').b.items.length === T.game('ana').b.items.length && T.said.leo.some((t) => /half is ready/.test(t)));
  await lay('leo');
  await until(() => T.game('leo').b.items.length === T.game('ana').b.items.length);
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => [...T.el(k, '.mb3-seat b').textContent].join(''))), ['✓', '✓'], 'both see that the other one is ready');
  await press('leo', '.mb3-go');
  await both('run');
  const t = await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).st.clock));
  assert.ok(Math.abs(t[0] - t[1]) < 1.2, `at about the same time: ${t}`);
  await both('end');
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => Object.keys(T.store[`marble3.${k}`].two || {}).length)), [1, 1], 'it counts for both');
  assert.ok(await page.evaluate(() => ['ana', 'leo'].some((k) => T.said[k].includes('Here it comes!'))));
  const n = await page.evaluate(() => T.writes) - n0;
  assert.ok(n <= needs.flat().length + 3, `${n} messages for ${needs.flat().length} pieces`);
  // the next one, for both, the other way round
  const id = await page.evaluate(() => T.game('ana').mode.Q.id);
  await press('ana', '[data-p="next"]');
  await until(`() => ['ana', 'leo'].every((k) => T.game(k).mode?.state === 'edit' && T.game(k).mode.Q.id !== '${id}')`);
  assert.equal(...(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).mode.Q.id))));
  await done();
});

test('Go while the other one still holds a piece: it goes back to the shelf there, and nothing gets lost', async () => {
  const { page, until, both, todo, lay, start, press, done } = await open({ lag: 0.4 });
  await start();
  const [p] = await todo('leo'), all = await page.evaluate(() => T.game('leo').b.give.reduce((n, g) => n + g.left, 0));
  await page.evaluate((p) => { window.finger = T.take('leo', p.k, p.r); window.finger.to(p.x, p.y); }, p);
  assert.deepEqual(await page.evaluate(() => [T.game('leo').st.hands.length, T.game('leo').b.give.reduce((n, g) => n + g.left, 0)]), [1, all - 1]);
  await press('leo', '.mb3-go');
  assert.equal(await page.evaluate(() => T.game('leo').mode.state), 'edit', 'not with a piece in the own hand');
  await press('ana', '.mb3-go');
  await both('run');
  assert.deepEqual(await page.evaluate(() => { window.finger.up(); const b = T.game('leo').b; return [T.game('leo').st.hands.length, b.mine.length, b.give.reduce((n, g) => n + g.left, 0)]; }), [0, 0, all]);
  await both('edit');
  // now both do it right
  await lay('leo'); await lay('ana');
  await until(() => T.game('leo').b.items.length === T.game('ana').b.items.length);
  await press('ana', '.mb3-go');
  await both('end');
  await done();
});

test('something laid while the marbles roll over there arrives afterwards; both say Go at the same time', async () => {
  const { page, until, both, lay, start, press, done } = await open({ lag: 0.3 });
  await start();
  await lay('leo');
  await until(() => T.game('leo').b.items.length === T.game('ana').b.items.length);
  await press('leo', '.mb3-go');
  await both('run');
  await press('ana', '.mb3-go'); // (Stop, and on with building; over there it still rolls)
  assert.equal(await page.evaluate(() => T.game('ana').mode.state), 'edit');
  await lay('ana');
  await both('edit');
  await until(() => T.game('leo').b.items.length === T.game('ana').b.items.length);
  await page.evaluate(() => { T.el('ana', '.mb3-go').click(); T.el('leo', '.mb3-go').click(); });
  await both('end');
  assert.deepEqual(await page.evaluate(() => ['ana', 'leo'].map((k) => T.game(k).book.pairs)), [1, 1]);
  await done();
});

test('one who comes back finds everything as it was; one who leaves takes the other back to the menu', async () => {
  const { page, until, both, lay, start, press, done } = await open();
  await start();
  await lay('leo'); await lay('ana');
  await until(() => T.game('leo').b.items.length === T.game('ana').b.items.length);
  const on = await page.evaluate(() => T.game('ana').b.mine.map((p) => `${p.k}@${p.x},${p.y}`).sort());
  // the iPad was put away without saying so (no goodbye is sent), and is opened again
  await page.evaluate(() => { const rec = structuredClone(T.db.marblepair); T.offs.leo(); T.db.marblepair = rec; T.wires = []; T.open('leo'); });
  await until(() => T.game('leo')?.mode?.state === 'edit');
  await until(() => T.game('leo').b.items.length === T.game('ana').b.items.length);
  assert.deepEqual(await page.evaluate(() => T.game('ana').b.mine.map((p) => `${p.k}@${p.x},${p.y}`).sort()), on);
  await press('leo', '.mb3-go');
  await both('end');
  await press('leo', '[data-p="next"]');
  await both('edit');
  await press('leo', '[data-r="stop"]'); await press('leo', '[data-r="stopScreen"] [data-do="menu"]');
  await until(() => T.game('ana').state === 'menu' && !T.el('ana', '[data-r="menuScreen"]').classList.contains('hidden'));
  assert.ok(await page.evaluate(() => T.said.ana.some((t) => /Leo is at the menu/.test(t))));
  // and closing it for good: they are not here any more
  await page.evaluate(() => T.offs.leo());
  await until(() => /not here yet/.test(T.el('ana', '.mb3-two').textContent));
  await done();
});

test('the family: how far the others came is in the tower, and a machine for somebody comes at once', async () => {
  const day = new Date(), key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  const { page, until, press, done } = await open({ kids: ['ana', 'leo'], party: false, shared: { 'marble3-mia': { best: { slow: 40 }, day: { date: key, slow: 30, wait: 0, fast: 0 } } }, saved: { ...ONCE, 'marble3.leo': { ...ONCE['marble3.leo'], builds: { m1: { name: 'Zoom', place: 'dino', on: 'start=ppp@3,0 cup#0@1,7 long@3,6< long@2,5', send: '', at: 5 } } } } });
  await press('ana', '[data-way="roll"]');
  await until(() => T.game('ana').book.others('slow').length === 1);
  await until(() => /40/.test(T.el('ana', '[data-r="list"]').textContent) && /30/.test(T.el('ana', '[data-r="list"]').textContent));
  await press('ana', '[data-tower="new"]');
  await until(() => T.el('ana', '.mb3-flag') && T.game('ana').mode.state === 'run');
  assert.match(await page.evaluate(() => T.el('ana', '.mb3-over').textContent), /Mia/);
  await until(() => T.game('ana').mode.state === 'end'); // (nobody closes a gap)
  await press('ana', '[data-do="menu"]');
  // Leo gives a machine to everybody; Ana sees it, and copies it
  await press('leo', '[data-way="build"]');
  await press('leo', '[data-b="mine:m1"]');
  await until(() => T.game('leo').mode.state === 'edit');
  await press('leo', '[data-b="more"]'); await press('leo', '[data-b="share"]');
  await until(() => Object.keys(T.db.marblemade3 || {}).length === 1);
  await press('ana', '[data-way="build"]');
  await until(() => /Zoom/.test(T.el('ana', '[data-r="list"]').textContent));
  await page.evaluate(() => T.el('ana', '[data-b^="copy:"]').click());
  await until(() => T.game('ana').mode.state === 'edit' && T.game('ana').b.items.length === 4);
  await done();
});
