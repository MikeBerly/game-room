// Rescue Team in the real app: a rescue from the menu to the party with a real finger, and on to the next one; pressing while Beep
// rolls (and counting wrong); rolling while Beep presses; a surprise; the friends' park and somebody who is still lost; the horns;
// a pause; and a device that can't draw 3D. (The rules: rescue3.test.mjs. Two iPads: rescue-pads.test.mjs.)
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

/** saved: { rescue: {...}, rescue3: {...}, roll: {...} } of Ana. */
async function open({ saved = {}, flat = false, size = [640, 480] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(([saved, flat]) => {
    const kid = (id, name, avatar, color) => ({ id, name, avatar, color, sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄', '#ff5fa2'), kid('leo', 'Leo', '🚂', '#3b82f6')], events: [] }));
    for (const k in saved) localStorage.setItem(`stickerBoard.${k}.ana`, JSON.stringify(saved[k]));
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
  const cdp = await ctx.newCDPSession(page);
  await page.goto(`${site.url}#/p/ana/game/rescue`);
  if (!flat) {
    await page.waitForSelector('.rt3-tab');
    await page.evaluate(async () => {
      const { Roller, Helper } = await import('./rescue3-robot.js');
      window.game = () => document.querySelector('.rt3').rescue;
      /** A robot's finger on the ball: from now on, or (off) the real one again. */
      const read = game().steer.read;
      window.rolls = (on = true) => { const r = new Roller(); game().steer.read = on ? () => (game().st.track.team.ahead ? r.steer(game().st.run) : { x: 0, y: 0 }) : read; };
      /** Presses what is needed, by finger on the real buttons. */
      window.presses = () => {
        const h = new Helper({ wait: 0.5, gap: 0.6 });
        let was = performance.now();
        const go = () => {
          const now = performance.now(), run = game().st?.run, p = game().state === 'play' && run?.state === 'play' && h.tick(run, (now - was) / 1000);
          was = now;
          if (p) document.querySelector(`.rt3-key[data-id="${p.c.m.id}"][data-key="${p.key}"]`)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
          requestAnimationFrame(go);
        };
        go();
      };
    });
  }
  return {
    page, errors,
    until: (f, arg) => page.waitForFunction(f, arg).catch(async (e) => {
      const now = await page.evaluate(() => { const g = window.game?.(), r = g?.st?.run; return JSON.stringify({ state: g?.state, cur: g?.cur?.id, run: r && [r.road, r.s, r.clock, r.state], need: g?.need?.c.m.id, said: window.said.slice(-4) }); });
      throw new Error(`${e.message.split('\n')[0]} ${String(f)} ${now}`);
    }),
    finger: (what, x, y) => cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[what], touchPoints: what === 'up' ? [] : [{ x, y }] }),
    kept: (what = 'rescue') => page.evaluate((k) => JSON.parse(localStorage.getItem(`stickerBoard.${k}.ana`)), what),
    done: async () => { assert.deepStrictEqual(errors, []); await ctx.close(); },
  };
}

test('from the menu to the party with a real finger: the bridge, three friends, a new horn, saved, and on to the next one', async () => {
  const { page, until, finger, kept, done } = await open({ saved: { rescue: { 'rt-fire': 4 } } });
  assert.equal(await page.textContent('[data-r="total"]'), '🏡 3 / 72');
  assert.match(await page.textContent('[data-tab="town"]'), /3\/9/);
  await page.click('[data-r="go"]');
  await until(() => game().state === 'play');
  // a finger ahead of the ball rolls it to the bridge, which is shut
  const [x, y] = await page.evaluate(() => { const b = game().st.finger(), r = document.querySelector('[data-r="cv"]').getBoundingClientRect(); return [r.left + b.x, r.top + b.y]; });
  await finger('down', x, y - 90);
  await until(() => game().need && game().st.run.s > 8);
  await until(() => said.some((t) => /The bridge is up! Press to bring it down/.test(t)));
  assert.equal(await page.evaluate(() => game().st.run.mode), 'roll');
  await finger('up');
  // the big button, with a finger
  const b = await page.locator('.rt3-key').first().boundingBox();
  assert.ok(b.width >= 74 && b.height >= 74, `big enough: ${b.width}`);
  await finger('down', b.x + b.width / 2, b.y + b.height / 2);
  await finger('up');
  await until(() => said.includes('Bridge down!'));
  await until(() => !game().need);
  await page.evaluate(() => { rolls(); presses(); });
  await until(() => game().state === 'over');
  const words = await page.evaluate(() => said);
  for (const t of ['Meow! You rescued a kitten! One!', 'Hooray! Everybody is home!', 'three']) assert.ok(words.some((q) => q.startsWith(t)), `${t}: ${words.join(' | ')}`);
  assert.deepStrictEqual(await kept(), { 'rt-fire': 4, 'rt-kittens_0': 1, 'rt-kittens_1': 1, 'rt-kittens_2': 1, 'rt-kittens': 4 });
  assert.match(await page.textContent('[data-r="end"]'), /Everybody is home!.*Next.*Puppy Park.*New horn!/s);
  await page.click('[data-r="end"] [data-horn]');
  assert.equal((await kept('rescue3')).horn, 'bell');
  await page.click('[data-do="next"]');
  await until(() => game().state === 'play' && game().cur.id === 'rt-puppies');
  // a pause, another way to roll, and back to the menu
  await page.click('[data-r="stop"]');
  assert.equal(await page.evaluate(() => game().state), 'pause');
  const ways = page.locator('[data-way]');
  assert.ok((await ways.count()) >= 2);
  await ways.nth(1).click();
  assert.equal((await kept('roll')).steer, await ways.nth(1).getAttribute('data-way'));
  await page.click('[data-r="stopScreen"] [data-do="menu"]');
  await until(() => game().state === 'menu');
  assert.equal(await page.textContent('[data-r="total"]'), '🏡 6 / 72');
  await done();
});

test('Beep rolls and you press: the lift with numbers, a wrong number, and Beep waits as long as it takes', async () => {
  const { page, until, done } = await open({ saved: { rescue3: { job: 'press', tab: 'numbers', seen: 1 } } });
  assert.equal(await page.getAttribute('[data-job="press"]', 'aria-pressed'), 'true');
  await page.click('[data-m="rt-spots"]');
  await until(() => game().state === 'play' && game().need);
  const id = await page.evaluate(() => { const t = game().st.track.team.list.find((c) => c.m.kind === 'lock'); return [t.m.id, t.m.n]; });
  await page.evaluate(() => presses());
  await until((id) => document.querySelector(`.rt3-key[data-id="${id}"]`), id[0]);
  const wrong = await page.evaluate(([id, n]) => { const b = [...document.querySelectorAll(`.rt3-key[data-id="${id}"]`)].find((q) => Number(q.dataset.key) !== n); said.length = 0; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return [Number(b.dataset.key), game().st.track.team.list.find((c) => c.m.id === id).m.open(game().st.run, 1), said]; }, id);
  assert.notEqual(wrong[0], id[1]);
  assert.equal(wrong[1], false);
  assert.deepStrictEqual(wrong[2], ["Let's count them!"]);
  assert.ok(await page.locator('[data-r="zoom"]').count(), 'something for the one who presses to do');
  await page.click('[data-r="zoom"]');
  await until(() => game().st.run.pace > 1);
  await until(() => game().state === 'over');
  assert.ok(await page.evaluate(() => said.some((t) => /^Yes! /.test(t)) && said.some((t) => /^Floor two! Going up!/.test(t))));
  await done();
});

test('you roll and Beep presses; a surprise is over with another surprise', async () => {
  const { page, until, kept, done } = await open({ saved: { rescue3: { job: 'roll', seen: 1, up: 7 } } });
  await page.click('[data-r="gift"]');
  await until(() => game().state === 'play');
  await page.evaluate(() => { said.length = 0; rolls(); });
  await until(() => game().state === 'over');
  assert.equal(await page.evaluate(() => game().st.run.falls), 0);
  const own = await kept();
  assert.equal(Object.keys(own).length, 3, `three friends from anywhere: ${JSON.stringify(own)}`);
  assert.ok(Object.keys(own).every((k) => /^rt-[a-z]+_[0-2]$/.test(k)));
  assert.equal((await kept('rescue3')).up, 8);
  const was = await page.evaluate(() => game().cur.surprise);
  await page.click('[data-do="next"]');
  await until((was) => game().state === 'play' && game().cur.surprise && game().cur.surprise !== was, was);
  await done();
});

test("the friends' park: they join the parade; somebody who is still lost shows where to look; and the horns", async () => {
  const { page, until, done } = await open({ saved: { rescue: { 'rt-kittens': 4, 'rt-puppies': 3, 'rt-dig_1': 1 } } });
  await page.click('[data-r="horns1"]');
  assert.equal(await page.locator('[data-r="horns"] [data-horn]').count(), 3);
  await page.click('[data-needs="12"]');
  assert.equal(await page.evaluate(() => said.at(-1)), '6 more friends for this horn!');
  await page.click('[data-r="horns"] [data-horn="honk"]');
  await page.click('[data-r="hornScreen"] .roll-big');
  await page.click('[data-r="park"]');
  await until(() => game().state === 'play' && game().st.track.team.line);
  assert.equal((await page.textContent('[data-r="who"]')).trim(), '🏡 6');
  // to the first two friends
  await page.evaluate(async () => {
    const { EVERYONE } = await import('./rescue3-park.js');
    game().steer.read = () => { const { run, track } = game().st; if (!track.team.home) return { x: 0, y: 0 }; const i = EVERYONE.findIndex((q, j) => track.team.home[j] && !track.team.line.includes(j)); if (i < 0 || track.team.line.length > 1) return { x: 0, y: 0 }; const [x, y] = EVERYONE[i].spot, dx = x - run.ball.x, dy = y - run.ball.y, m = Math.hypot(dx, dy) || 1; return { x: (dx / m) * 0.8, y: (dy / m) * 0.8 }; };
  });
  await until(() => game().st.track.team.line.length === 2);
  await until(() => /🎵 2/.test(document.querySelector('[data-r="who"]').textContent));
  // a tap on somebody who is lost
  await until(() => Math.hypot(game().st.run.ball.vx, game().st.run.ball.vy) < 0.1);
  const at = await page.evaluate(() => { const st = game().st, r = document.querySelector('[data-r="cv"]').getBoundingClientRect(); const lost = st.folk.all.map((q, i) => [q, i]).filter(([, i]) => !st.track.team.home[i]); for (const [q] of lost) { const [x, y, w] = st.point(q.at?.[0] ?? q.spot[0], q.at?.[1] ?? q.spot[1], 0.6); if (w > 1 && x > 90 && x < r.width - 90 && y > 90 && y < r.height - 60 && st.folk.at(x, y) && !st.track.team.home[st.folk.all.indexOf(st.folk.at(x, y))]) return [r.left + x, r.top + y]; } return null; });
  assert.ok(at, 'somebody who is lost can be seen');
  await page.mouse.click(...at);
  await until(() => game().state === 'pause');
  assert.match(await page.evaluate(() => said.at(-1)), /^Somebody is still lost! .* Shall we go and look\?$/);
  await page.click('[data-r="end"] [data-m]');
  await until(() => game().state === 'play' && !game().cur.park && game().cur.id.startsWith('rt-'));
  await done();
});

test("without 3D it's the first Rescue Team, with what was saved", async () => {
  const { page, done } = await open({ flat: true, saved: { rescue: { 'rt-kittens': 4 } } });
  await page.waitForSelector('.roll-track .rs-friends');
  assert.equal(await page.locator('.rt3').count(), 0);
  assert.equal(await page.locator('.roll-track').count(), 8);
  assert.match(await page.textContent('.roll-track[data-track="rt-kittens"]'), /✅/);
  await page.click('.roll-track[data-track="rt-kittens"]');
  await page.waitForSelector('.roll-panel', { state: 'hidden' });
  await done();
});
