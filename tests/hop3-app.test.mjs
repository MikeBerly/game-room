// Fruit Hop in the real app: an order from the menu to the card with a real finger, and on to the next; numbers, a row, and what they
// don't like, for one who hops on everything; the long run with its three hearts; the helper; two on one iPad; throwing; a pause;
// runners, basket and recipes; recording your own "Ow!"; and a device that can't draw 3D. (The rules: hop3.test.mjs. Two iPads:
// hop3-pads.test.mjs.)
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] }))));
after(async () => (await browser?.close(), site?.close()));

/** saved: { hop: {...}, hop3: {...} } of Ana. */
async function open({ saved = {}, flat = false, size = [640, 480] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, permissions: ['microphone'] }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => (m.type() === 'error' || (m.type() === 'warning' && /Fruit Hop/.test(m.text()))) && !/404/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(([saved, flat]) => {
    const kid = (id, name, avatar, color) => ({ id, name, avatar, color, sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄', '#ff5fa2'), kid('leo', 'Leo', '🚂', '#3b82f6')], events: [] }));
    for (const k in saved) if (!localStorage.getItem(`stickerBoard.${k}.ana`)) localStorage.setItem(`stickerBoard.${k}.ana`, JSON.stringify(saved[k]));
    // The game's clock goes by pictures and not by real time, and only the first pictures are really painted (see hockey-app.test.mjs).
    let now = 0, pics = 0;
    window.pace = 33;
    performance.now = () => now;
    window.requestAnimationFrame = (f) => setTimeout(() => f((now += window.pace)), 0);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
    window.said = [];
    try { speechSynthesis.speak = (u) => window.said.push(u.text); } catch {}
    const G = WebGL2RenderingContext.prototype, clear = G.clear;
    G.clear = function (what) { if (++pics < 9) clear.call(this, what); };
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const draw = G[f]; G[f] = function (...a) { if (pics < 9) draw.apply(this, a); }; }
    if (flat) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : get.call(this, kind, ...a); }; }
  }, [saved, flat]);
  await page.goto(`${site.url}#/p/ana/game/fruithop`);
  if (!flat) {
    await page.waitForFunction(() => document.querySelector('.fh')?.hop?.st?.road);
    await page.evaluate(async () => {
      const { nextTap } = await import('./tests/hop3-robot.mjs');
      window.game = () => document.querySelector('.fh').hop;
      /** A finger on the left half of the screen, or on the right one. */
      window.finger = (i = 0) => { const c = document.querySelector('.fh-pad'), r = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + r.width * (i ? 0.75 : 0.25), clientY: r.top + r.height * 0.6 })); };
      /** From now on a good player's finger hops for this runner. any: on every fruit, whatever the order is. off: not any more. */
      const hands = {};
      window.plays = (i = 0, o = {}) => { hands[i] = o === null ? null : { any: false, look: -9, plan: null, ...o }; };
      const go = () => {
        requestAnimationFrame(go);
        const g = game();
        for (const i in hands) {
          const h = hands[i], run = g.st?.runners[i]?.run;
          if (!h || !run || g.state !== 'play' || g.st.runners[i].wait) continue;
          run.order = h.any ? null : g.cur.order;
          if (h.run !== run) Object.assign(h, { run, plan: null, look: -9 });
          if (h.plan == null && run.b >= h.look && !run.bubble && run.state === 'play') { const q = nextTap(run, 3); if (q.b == null) h.look = run.b + 0.4; else h.plan = Math.max(run.b, q.b); }
          if (h.plan != null && run.b >= h.plan) { h.plan = null; h.look = run.b + 0.12; finger(Number(i)); }
        }
      };
      go();
    });
  }
  return {
    page,
    until: (f, arg) => page.waitForFunction(f, arg).catch(async (e) => {
      const now = await page.evaluate(() => { const g = window.game?.(), r = g?.st?.runners.map((q) => [q.run.b, q.run.state, q.run.hearts]); return JSON.stringify({ state: g?.state, kind: g?.cur?.kind, level: g?.cur?.level?.id, glass: g?.cur?.order?.glass, r, said: window.said.slice(-5) }); });
      throw new Error(`${e.message.split('\n')[0]} ${String(f)} ${now}`);
    }),
    said: () => page.evaluate(() => said),
    kept: (what = 'hop') => page.evaluate((k) => JSON.parse(localStorage.getItem(`stickerBoard.${k}`)), /\./.test(what) ? what : `${what}.ana`),
    done: async () => { assert.deepStrictEqual(errors, []); await ctx.close(); },
  };
}

test('an order from the menu to the card, with a real finger: counted aloud, brought, saved, and on to the next one', async () => {
  const { page, until, said, kept, done } = await open({ saved: { hop: { best: { easy: 80 }, berries: 30, far: 80, runs: 5, mode: 'easy', hi3: 1 } } });
  assert.equal(await page.textContent('[data-r="total"]'), '⭐ 0 / 72');
  assert.match(await page.textContent('[data-r="far"]'), /How far\?.*My best: 80 m/s);
  assert.equal(await page.locator('[data-level]').count(), 3);
  const go = await page.locator('[data-r="go"]').boundingBox();
  assert.ok(go.height >= 56, `big enough: ${go.height}`);
  await page.click('[data-r="go"]');
  await until(() => game().state === 'hello');
  assert.match(await page.textContent('[data-r="ask"]'), /Kitten5/);
  await until(() => said.some((t) => /^Five apples, please!/.test(t)));
  await page.click('.fh-gobtn', { force: true });
  await until(() => game().state === 'play');
  // a first hop with a real touch, then the good player
  await until(() => game().st.runners[0].run.b > 1);
  await page.touchscreen.tap(200, 250);
  await until(() => game().st.runners[0].run.on === false);
  await page.evaluate(() => plays(0));
  await until(() => game().cur.full);
  assert.match(await page.textContent('[data-r="right"]'), /5\s*\/ 5/);
  await until(() => game().state === 'end');
  const words = await said();
  for (const t of ['one', 'two', 'three', 'That\u2019s all! Off to the kitten!', 'Five apples!']) assert.ok(words.includes(t), `${t}: ${words.join(' | ')}`);
  assert.ok(words.some((t) => /^(Yum|Mmm|So good)/.test(t)));
  assert.match(await page.textContent('[data-r="end"]'), /Brought!.*Not one bump!.*Golden apple!.*All three on .* Fast wins a.*Kitten runs with you now!.*Next/s);
  const s = await kept('hop3'), id = Object.keys(s)[0];
  assert.deepEqual(Object.values(s), [7]);
  assert.ok((await kept()).berries > 34, 'coins');
  await page.click('[data-r="end"] [data-run]'); // the kitten runs from now on
  assert.equal((await kept()).run3, 'kitten');
  await page.click('[data-do="next"]');
  await until((id) => game().state === 'hello' && game().cur.level.id !== id, id);
  assert.equal(await page.evaluate(() => game().st.runners[0].id), 'kitten');
  await done();
});

test('one who hops on everything: a row, a sum, and no bananas', async () => {
  const { page, until, said, done } = await open({ saved: { hop: { best: {}, berries: 0, far: 0, runs: 3, way: 'easy', hi3: 1 } } });
  const play = async (id) => {
    await page.evaluate((id) => { said.length = 0; game().begin(id); }, id);
    await until(() => game().state === 'hello' && game().T > 0);
    await page.evaluate(() => { game().off(); plays(0, { any: true }); });
    await until(() => game().state === 'end');
    return page.evaluate(() => ({ glass: game().cur.order.glass, done: game().cur.order.done, row: game().cur.order.row, no: game().cur.order.no, sum: game().cur.level.sum, times: game().cur.level.times, card: document.querySelector('[data-r="end"]').textContent }));
  };
  const row = await play('sunset');
  assert.deepEqual([row.done, row.glass.map((q) => q.f)], [true, row.row]);
  assert.ok((await said()).some((t) => /^First an? /.test(t)), (await said()).join(' | '));
  const sum = await play('five');
  assert.deepEqual([sum.done, sum.glass.reduce((n, q) => n + q.n, 0)], [true, sum.sum * (sum.times || 1)]);
  const no = await play('nobanana');
  assert.ok(no.done && no.glass.every((q) => q.f !== no.no));
  await done();
});

test('the long run: three hearts, the metres, a new best, and it is written down', async () => {
  const { page, until, said, kept, done } = await open({ saved: { hop: { best: { fast: 40 }, berries: 0, far: 40, runs: 3, way: 'fast', hi3: 1 } } });
  await page.click('[data-r="far"]');
  assert.match(await page.textContent('[data-r="farBoard"]'), /Hop on ten fruit in a row, and you win a heart back!.*Surprise road.*40 m.*Today's road/s);
  await page.click('[data-far="new"]');
  await until(() => game().state === 'play' && game().cur.kind === 'far');
  assert.equal(await page.locator('.fh-hearts i.on').count(), 3);
  assert.match(await page.textContent('[data-r="right"]'), /My best/);
  await page.evaluate(() => plays(0));
  await until(() => game().st.runners[0].run.squashed > 14 && game().st.b * game().cur.road.D0 > 130);
  assert.ok((await said()).includes('Your best ever! Keep going!'));
  await page.evaluate(() => plays(0, null)); // and now nobody taps
  await until(() => game().state === 'over');
  assert.equal(await page.locator('.fh-hearts i.on').count(), 0);
  await until(() => game().state === 'end');
  const m = await page.evaluate(() => game().cur.m);
  assert.ok(m > 130);
  assert.match(await page.textContent('[data-r="end"]'), new RegExp(`${m} m.*New best! It was 40 m.*squashed.*Run again`, 's'));
  assert.deepEqual((await kept()).best, { fast: m });
  // today's road, a pause, and home: what was run so far counts
  await page.click('[data-r="end"] [data-do="menu"]');
  await page.click('[data-r="far"]');
  await page.click('[data-far="day"]');
  await until(() => game().state === 'play' && game().cur.day);
  await page.evaluate(() => plays(0));
  await until(() => game().st.b * game().cur.road.D0 > 60);
  await page.click('[data-r="stop"]');
  const b = await page.evaluate(() => { const b = game().st.b, t = performance.now(); return new Promise((r) => { const wait = () => (performance.now() > t + 600 ? r([b, game().st.b, game().state]) : setTimeout(wait, 5)); wait(); }); });
  assert.deepEqual([b[0], b[2]], [b[1], 'pause'], 'nothing moves while it is paused');
  await page.click('[data-do="on"]');
  await until((b) => game().st.b > b + 1, b[0]);
  await page.click('[data-r="stop"]');
  await page.click('[data-r="stopScreen"] [data-do="menu"]');
  await until(() => game().state === 'menu');
  assert.ok((await kept()).day.fast >= 60);
  await done();
});

test('the helper: nobody taps, and the order gets there; a long run goes on and on', async () => {
  const { page, until, kept, done } = await open({ saved: { hop: { best: {}, berries: 0, far: 0, runs: 0, hi3: 1 } } });
  await page.click('[data-way="help"]');
  assert.equal((await kept()).way, 'help');
  await page.click('[data-r="go"]');
  await until(() => game().state === 'hello');
  await page.click('.fh-gobtn', { force: true });
  await until(() => game().state === 'end');
  assert.ok((Object.values(await kept('hop3'))[0] & 3) === 3);
  await page.click('[data-r="end"] [data-do="menu"]');
  await page.click('[data-r="far"]');
  assert.match(await page.textContent('[data-r="farBoard"]'), /Nothing can go wrong!/);
  await page.click('[data-far="new"]');
  await until(() => game().state === 'play' && game().st.b * game().cur.road.D0 > 260);
  assert.equal(await page.locator('.fh-hearts').count(), 0);
  assert.equal(await page.evaluate(() => game().st.runners[0].run.bumps), 0);
  await page.click('[data-r="stop"]');
  await page.click('[data-r="stopScreen"] [data-do="menu"]');
  assert.deepEqual((await kept()).best, {}, "the helper's metres are nobody's best");
  await done();
});

test('two on one iPad: each has half of the screen, one floats along until the other wins them back; and one throws', async () => {
  const { page, until, said, kept, done } = await open({ size: [800, 520], saved: { hop: { best: {}, berries: 0, far: 0, runs: 3, way: 'easy', hi3: 1 } } });
  await page.click('[data-how="two"]');
  assert.match(await page.textContent('[data-r="hows"]'), /Leo/);
  await page.click('[data-r="far"]');
  await page.click('[data-far="new"]');
  await until(() => game().state === 'play' && game().st.runners.length === 2);
  assert.equal(await page.evaluate(() => game().cur.players.map((p) => p.p.id).join()), 'ana,leo');
  // the right half is the second one's
  await until(() => game().st.runners.every((r) => r.run.on && r.run.b > 0));
  await page.touchscreen.tap(650, 300);
  await until(() => game().st.runners[1].run.on === false);
  assert.equal(await page.evaluate(() => game().st.runners[0].run.on), true);
  await page.evaluate(() => plays(0)); // Ana hops, Leo doesn't
  await until(() => game().cur.out.includes(1));
  assert.ok((await said()).some((t) => t === "Ana! Ten in a row brings Leo back!"), (await said()).slice(-5).join(' | '));
  await until(() => !game().cur.out.length);
  assert.ok((await said()).includes('Leo is back!'));
  assert.equal(await page.evaluate(() => game().st.runners[1].run.hearts), 1);
  await page.evaluate(() => plays(0, null));
  await until(() => game().state === 'end');
  assert.ok((await kept()).pair.easy > 0);
  assert.deepEqual((await kept()).best, {}, 'together is not my own best');
  await page.click('[data-r="end"] [data-do="menu"]');
  // throwing: Leo throws what is asked for, Ana hops on it
  await page.click('[data-how="throw"]');
  await page.click('[data-r="go"]');
  await until(() => game().state === 'hello');
  await page.click('.fh-gobtn', { force: true });
  await until(() => game().state === 'play' && document.querySelectorAll('[data-toss]').length > 1);
  const b = await page.locator('[data-toss]').first().boundingBox();
  assert.ok(b.width >= 60 && b.height >= 60, `big enough: ${b.width}`);
  const want = await page.evaluate(() => { const o = game().cur.order; return game().cur.tosses.findIndex((q) => o.want[q.f]); });
  await page.evaluate(() => plays(0));
  for (let i = 0; i < 40 && (await page.evaluate(() => game().state === 'play' && !game().cur.order.done)); i++) {
    const t = await page.evaluate((i) => { const b = document.querySelector(`[data-toss="${i}"]`); if (b && !b.closest('.hidden')) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return game().st.b; }, want);
    await until((t) => game().st.b > t + 2 || game().state !== 'play', t);
  }
  await until(() => game().state === 'end');
  assert.match(await page.textContent('[data-r="end"]'), /Now swap: the other one throws!/);
  assert.deepEqual([Object.values(await kept('hop3'))[0] & 1, Object.values(await kept('hop3.leo'))[0]], [1, 1], 'a star for both');
  await page.click('[data-do="next"]');
  await until(() => game().state === 'hello');
  assert.equal(await page.evaluate(() => game().cur.players[0].p.id), 'leo', 'Leo hops now');
  await done();
});

test('runners, what is still locked, the basket, the recipes, and an "Ow!" of your own', async () => {
  const { page, until, said, kept, done } = await open({ saved: { hop: { best: { easy: 90 }, berries: 45, far: 90, runs: 5, way: 'easy', hi3: 1 }, hop3: { splash: 1 } } });
  await page.click('[data-r="mine"]');
  await page.click('[data-run="kiwi"]');
  assert.deepEqual([(await kept()).run3, (await said()).pop()], ['kiwi', 'Captain Kiwi!']);
  await page.click('[data-shut="sprout"]');
  assert.equal((await said()).pop(), '75 more coins for Sprout!');
  await page.click('[data-shutfruit="peach"]');
  assert.equal((await said()).pop(), '15 more coins for peaches!');
  await page.click('[data-fruit="lemon"]');
  assert.ok((await kept()).basket.includes('🍋'));
  // a recording, with the pretend microphone (it beeps)
  await page.click('[data-ow="rec"]');
  await page.waitForSelector('[data-ow="rec"].on');
  await page.waitForTimeout(1600);
  await page.click('[data-ow="rec"]', { force: true }); // (it pulses while it listens)
  await page.waitForSelector('[data-ow="mine"][aria-pressed="true"]');
  const s = await kept();
  assert.ok(s.ow === 'mine' && s.owData.startsWith('data:audio/'), String(s.owData).slice(0, 40));
  assert.match(await page.textContent('[data-r="ow"]'), /Great Ow!/);
  await page.click('[data-r="dress"] [data-do="menu"]');
  // the recipes: one is brought, and one that isn't starts its order
  await page.click('[data-r="recipes1"]');
  assert.deepEqual([await page.locator('[data-recipe]').count(), await page.locator('.fh-book .lost').count()], [1, 23]);
  await page.locator('.fh-book .lost').first().click();
  await until(() => game().state === 'hello');
  await done();
});

test('no 3D here: the first Fruit Hop, and nothing breaks', async () => {
  const { page, done } = await open({ flat: true, saved: { hop: { best: { easy: 90 }, berries: 45, far: 90, runs: 5, way: 'help', mode: 'easy' } } });
  await page.waitForSelector('[data-r="go"]');
  assert.equal(await page.locator('.fh').count(), 0);
  assert.match(await page.textContent('body'), /90/);
  await done();
});
