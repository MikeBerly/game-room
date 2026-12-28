// Rescue Team on two iPads (rescue3-duo.js): one rolls and the other presses, with a slow pretend Firebase between them; what it
// sends; a helper who comes late; one who rolls and has to start their iPad again; a helper who falls asleep; three players; and
// back to the menu together.
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { pads } from './rescue-pads.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

async function open(o) {
  const { page, errors } = await pads(browser, site, { size: [420, 320], paint: 3, ...o });
  /** Goes on until this is true on the page; at most this many seconds of the game. */
  const until = async (f, max = 150) => {
    const said = await page.evaluate(async ([js, max]) => {
      const f = eval(js), t0 = T.now;
      for (;;) {
        try { if (f()) return null; } catch {}
        if (T.now - t0 > max * 1000) return JSON.stringify({ rec: T.db.rescueteam, log: T.log.slice(-6), games: Object.keys(T.said).map((k) => { const g = T.game(k), r = g?.st?.run; return [k, g?.state, r && [r.road, r.s, r.mode, r.clock], g?.need?.c.m.id]; }) });
        await new Promise((g) => setTimeout(g, 3));
      }
    }, [`(${f})`, max]);
    if (said) throw new Error(`never: ${f} ${said}`);
  };
  return { page, errors, until, done: async () => { assert.deepStrictEqual(errors, []); await page.close(); } };
}
/** On the page: starts this mission from ana's menu, and Beep's hands play for ana (the ball) and leo (the buttons). */
const start = (id) => `T.el('ana', '[data-tab="${id.world}"]').click(); T.el('ana', '[data-m="${id.m}"]').click();`;

test('one rolls and one presses: everybody comes home on both iPads, with little to send, and then they swap', async () => {
  const { page, until, done } = await open();
  await page.evaluate(start({ world: 'town', m: 'rt-kittens' }));
  await until(() => T.game('ana').state === 'play' && T.game('leo').state === 'play');
  await page.evaluate(() => { T.roll('ana', {}); T.press('leo', {}); });
  await until(() => T.game('ana').state === 'over' && T.game('leo').state === 'over');
  const r = await page.evaluate(() => ({ rec: T.db.rescueteam, by: T.by, clock: T.game('ana').st.run.clock, home: ['ana', 'leo'].map((k) => T.store[`rescue.${k}`]), won: T.won, said: T.said.leo.map((q) => q[1]), next: T.el('leo', '.rt3-swap').textContent, falls: ['ana', 'leo'].map((k) => T.game(k).st.run.falls) }));
  assert.equal(r.rec.driver, 'ana');
  assert.equal(r.rec.got, '111');
  assert.deepStrictEqual(r.home, [0, 1].map(() => ({ 'rt-kittens_0': 1, 'rt-kittens_1': 1, 'rt-kittens_2': 1, 'rt-kittens': 4 })));
  assert.deepStrictEqual(r.won, { ana: 1, leo: 1 });
  assert.deepStrictEqual(r.falls, [0, 0]);
  assert.ok(r.said.includes('Bridge down!') && r.said.some((t) => t.startsWith('Meow! You rescued a kitten!')), r.said.join(' '));
  assert.ok(r.by.ana < 45 && r.by.leo < 12, `sent: ${JSON.stringify(r.by)} in ${r.clock.toFixed(0)} seconds`);
  assert.match(r.next, /You roll next!/);
  await page.evaluate(() => T.el('ana', '[data-do="next"]').click()); // now leo rolls
  await until(() => T.db.rescueteam.driver === 'leo' && T.db.rescueteam.m === 'rt-puppies' && T.game('ana').state === 'play' && T.game('leo').state === 'play');
  await until(() => T.db.rescueteam.helpers?.ana);
  await page.evaluate(() => T.el('leo', '[data-r="stop"]').click());
  await page.evaluate(() => T.el('leo', '[data-do="menu"]').click()); // back to the menu, on both
  await until(() => T.game('ana').state === 'menu' && T.game('leo').state === 'menu');
  await done();
});

test('somebody who comes later sees what happened so far, and one who rolls can go on after starting again', async () => {
  const { page, until, done } = await open({ kids: ['ana', 'leo'], lag: 0.6 });
  await page.evaluate(() => { T.offs.leo(); }); // leo isn't there yet
  await page.evaluate(start({ world: 'sea', m: 'rt-harbour' }));
  await until(() => T.game('ana').state === 'play');
  await page.evaluate(() => { T.roll('ana', {}); T.press('ana', {}); }); // alone, ana does both
  await until(() => T.game('ana').st.folk.all.filter((q) => q.state === 'ride').length === 1);
  assert.equal(await page.evaluate(() => T.db.rescueteam.pos), undefined, 'nothing is sent while nobody is there to see it');
  await page.evaluate(() => { T.press('ana', null); T.open('leo'); });
  await until(() => T.game('leo')?.state === 'play' && T.game('leo').st.run && T.game('leo').duo.ball.heard);
  await page.evaluate(() => { T.press('leo', {}); });
  await until(() => T.game('leo').st.folk.all.filter((q) => q.state === 'ride').length === 1);
  const off = await page.evaluate(() => { const [a, b] = ['ana', 'leo'].map((k) => T.game(k).st.run.ball); return Math.hypot(a.x - b.x, a.y - b.y); });
  assert.ok(off < 7, `leo sees the ball ${off} off`);
  await until(() => T.db.rescueteam.got?.split('1').length === 3);
  await until(() => Date.now() > 0 && T.game('leo').st.folk.all.filter((q) => q.state === 'ride').length === 2);
  // ana's iPad starts again (without saying goodbye), and is back in the middle of it
  const at = await page.evaluate(() => { const s = T.game('ana').st.run.s; T.roll('ana', null); T.db.rescueteam.kept = 1; const rec = structuredClone(T.db.rescueteam); T.offs.ana(); T.set('rescueteam', rec); return s; });
  await page.evaluate(() => T.open('ana'));
  await until(() => T.game('ana')?.state === 'play' && T.game('ana').st.run?.clock > 0.5);
  const back = await page.evaluate(() => ({ s: T.game('ana').st.run.s, got: T.game('ana').st.track.team.got(T.game('ana').st.run).map(Number).join(''), falls: T.game('ana').st.run.falls }));
  assert.ok(Math.abs(back.s - at) < 8 && back.got.split('1').length === 3, JSON.stringify({ at, ...back }));
  await page.evaluate(() => T.roll('ana', {}));
  await until(() => T.game('ana').state === 'over' && T.game('leo').state === 'over');
  assert.equal(await page.evaluate(() => T.db.rescueteam.got), '111');
  await done();
});

test('when the helper falls asleep, the one who rolls can press; and three can play', async () => {
  const { page, until, done } = await open({ kids: ['ana', 'leo', 'mia'], size: [380, 300] });
  await page.evaluate(() => T.el('leo', '[data-duo="driver"][data-id="mia"]').click());
  await until(() => ['ana', 'leo', 'mia'].every((k) => T.el(k, '[data-duo="driver"][data-id="mia"]').getAttribute('aria-pressed') === 'true'));
  await page.evaluate(start({ world: 'jungle', m: 'rt-treetops' }));
  await until(() => ['ana', 'leo', 'mia'].every((k) => T.game(k).state === 'play') && Object.keys(T.db.rescueteam.helpers || {}).length === 2);
  await page.evaluate(() => { T.roll('mia', {}); T.press('ana', { wait: 1.3 }); T.press('leo', { wait: 0.4, gap: 0.9 }); });
  await until(() => T.db.rescueteam.got?.includes('1'));
  await page.evaluate(() => { T.press('ana', null); T.press('leo', null); });
  await until(() => T.said.mia.some((q) => q[1] === 'You can press it too!'));
  await page.evaluate(() => T.press('mia', {}));
  await until(() => ['ana', 'leo', 'mia'].every((k) => T.game(k).state === 'over'));
  assert.deepStrictEqual(await page.evaluate(() => [T.db.rescueteam.got, T.won]), ['111', { ana: 1, leo: 1, mia: 1 }]);
  await done();
});

test('a surprise is the same one on both; horns and zoom reach the other iPad; nobody waits for one who has gone', async () => {
  const { page, until, done } = await open();
  await page.evaluate(() => T.el('ana', '[data-r="gift"]').click());
  await until(() => T.game('ana').state === 'play' && T.game('leo').state === 'play');
  const [a, b] = await page.evaluate(() => ['ana', 'leo'].map((k) => { const { track } = T.game(k).st; return JSON.stringify([track.length, track.team.list.map((c) => [c.m.id, c.m.look, c.at])]); }));
  assert.equal(a, b);
  await until(() => T.db.rescueteam.helpers?.leo);
  await page.evaluate(() => { T.honks = 0; const st = T.game('ana').st, f = st.honk.bind(st); st.honk = (id) => { T.honks++; f(id); }; T.el('leo', '[data-r="horn"]').click(); T.el('leo', '[data-r="horn"]').click(); });
  await until(() => T.honks === 1);
  await page.evaluate(() => T.el('leo', '[data-r="zoom"]').click());
  await until(() => T.game('ana').st.run.pace > 1);
  // ana's iPad is put away without a word: leo starts a new one, and is told after a while that nobody rolls
  await page.evaluate(() => { const rec = structuredClone(T.db.rescueteam); T.offs.ana(); T.set('rescueteam', { ...rec, runId: 'x', startAt: Date.now(), pos: null }); });
  await until(() => T.said.leo.some((q) => /Nobody is rolling/.test(q[1])) && T.game('leo').state === 'menu');
  await done();
});
