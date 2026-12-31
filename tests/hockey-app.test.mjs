// Air hockey in the real app: a match from the menu to its stars and on to the next one, with a finger on the paddle; a winning
// streak; number shoot; a trick shot pulled back and let go; four round one iPad; a device that can't draw 3D; and what was saved
// by the older air hockey still opens. (The rules: hockey-sim.test.mjs. Two iPads: hockey-pads.test.mjs.)
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { HANDS } from './hockey-hands.mjs';
import { TRICKS } from '../hockey-puzzles.js';
import { STRONG } from '../hockey-tables.js';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

async function open({ saved = {}, flat = false, size = [640, 480] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true }), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(([saved, flat]) => {
    const kid = (id, name, avatar, color) => ({ id, name, avatar, color, sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄', '#ff5fa2'), kid('leo', 'Leo', '🚂', '#3b82f6'), kid('mia', 'Mia', '🦖', '#22c55e')], events: [] }));
    localStorage.setItem('stickerBoard.hockey.ana', JSON.stringify(saved));
    // The game's clock goes by pictures and not by real time (window.pace milliseconds for each), and only the first pictures are
    // really painted: a machine without a graphics card is slow at that. So it doesn't matter how busy the machine is.
    let now = 0, pics = 0;
    window.pace = 33;
    performance.now = () => now;
    window.requestAnimationFrame = (f) => setTimeout(() => f((now += window.pace)), 0);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
    const G = WebGL2RenderingContext.prototype, clear = G.clear;
    G.clear = function (what) { if (++pics < 9) clear.call(this, what); };
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const draw = G[f]; G[f] = function (...a) { if (pics < 9) draw.apply(this, a); }; }
    if (flat) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : get.call(this, kind, ...a); }; }
  }, [saved, flat]);
  const cdp = await ctx.newCDPSession(page);
  await page.goto(`${site.url}#/p/ana/game/hockey`);
  await page.waitForSelector('[data-r="go"] b');
  await page.evaluate(`window.game = () => document.querySelector('.hk3').hockey; ${HANDS}`);
  const until = (f, arg) => page.waitForFunction(f, arg).catch(async (e) => {
    const now = await page.evaluate(() => { const h = window.game?.(), s = h?.st?.sim; return JSON.stringify({ state: h?.state, mode: h?.st?.mode, t: s?.t, sim: s?.state, score: s?.score, pucks: s?.pucks.map((p) => [p.x, p.y, p.vx, p.vy]), players: s?.players.map((p) => [p.side, p.x, p.y, p.out]), things: s?.things.map((q) => q.kind) }); }).catch(() => '');
    throw new Error(`${e.message.split('\n')[0]} ${String(f)} ${now}`);
  });
  return {
    page, errors, until,
    finger: (what, x, y) => cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[what], touchPoints: what === 'up' ? [] : [{ x, y }] }),
    kept: () => page.evaluate(() => JSON.parse(localStorage.getItem('stickerBoard.hockey.ana'))),
    /** Past the hello, and then without a puck, so that nothing happens until goal(). */
    ready: async () => {
      await page.evaluate(() => { window.pace = 6; });
      await until(() => game().state === 'play' && game().st?.sim);
      await page.evaluate(() => game().st.skip());
      await until(() => game().st.mode === 'home' && game().st.t > game().st.at + game().st.dur);
      await page.evaluate(() => { const s = game().st.sim; s.pucks.length = 0; s.state = 'serve'; s.wait = 1e9; window.pace = 33; });
    },
    /** Into the goal it goes, with the score they have before it. */
    goal: (mine, score) => page.evaluate(([mine, score]) => {
      const s = game().st.sim, up = mine ? 1 : -1;
      if (score) { s.score[0] = score[0]; s.score[1] = score[1]; s.players[0].let = score[1]; }
      s.things.length = s.pucks.length = 0; // (nothing in its way)
      Object.assign(s.puck(2.2, up * 3, { vx: -2.2 * 3.4, vy: up * 5 * 3.4 }), { last: mine ? 0 : 2 });
      for (const p of s.players) if ((p.side === 2) === mine) { p.x = -4; p.y = up * 2; if (p.robot) p.frozen = 1e9; else { p.tx = -4; p.ty = up * 2; } p.guard = null; }
      s.state = 'play'; s.wait = 0;
    }, [mine, score]),
    /** Until the card at the end is there. (The replay before it is skipped.) */
    card: () => until(() => { if (game().st.mode === 'replay') game().st.skip(); return !!document.querySelector('.hk3 [data-r="endScreen"]:not(.hidden)'); }),
  };
}

test('air hockey', { concurrency: 3 }, async (t) => {
  await Promise.all([
    t.test('a match: from the menu, with a finger, to three stars and the next table; pause and back', async () => {
      const { page, errors, kept, ready, goal, card, until, finger } = await open();
      assert.equal(await page.locator('.hk3-tab').count(), 12);
      assert.equal(await page.locator('.hk3-card').count(), 3);
      assert.match(await page.textContent('[data-r="go"]'), /Bruno/);
      // a tap ends the hello, and that same finger can go on and play
      await page.evaluate(() => { window.pace = 3; });
      await page.click('[data-r="go"]');
      await until(() => game().st?.mode === 'folk');
      await finger('down', 400, 380);
      await page.evaluate(() => { const s = game().st.sim; s.wait = 1e9; window.pace = 33; }); // (no puck yet)
      await until(() => game().st.mode === 'home' && game().st.sim.players[0].x > 1 && game().st.t > game().st.at + game().st.dur + 0.2);
      // the paddle follows the finger, a little ahead of it so that it can be seen
      const spot = (x, y) => page.evaluate(([x, y]) => { const st = game().st, r = document.querySelector('.hk3').getBoundingClientRect(), [a, b] = st.spot(x, y); return [a + r.left, b + r.top]; }, [x, y]);
      for (const [x, y] of [[2.5, -4.5], [-2, -6]]) {
        await finger('move', ...(await spot(x, y)));
        await until(([x, y]) => { const p = game().st.sim.players[0]; return Math.abs(p.x - x) < 0.6 && p.y > y - 0.3 && p.y < y + 1.9; }, [x, y]);
      }
      await finger('up');
      // they are at 4 to 1; two in a row is this table's special thing
      await goal(true, [3, 1]);
      await until(() => game().st.sim.score[0] === 4);
      assert.match(await page.textContent('.hk3-one.me b'), /4/);
      await until(() => game().st.sim.state === 'play');
      await goal(true);
      await card();
      assert.equal(await page.locator('.hk3-stars li.on').count(), 3);
      const got = await kept();
      assert.equal(got.stars.bear1, 7);
      assert.equal(got.speed, 'slow');
      await page.click('[data-do="next"]');
      await ready();
      assert.equal((await kept()).tab, 'bear');
      const t0 = await page.evaluate(() => { document.querySelector('[data-r="stop"]').click(); return game().st.sim.t; });
      await page.waitForSelector('[data-r="stopScreen"]:not(.hidden)');
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => game().st.sim.t), t0, 'nothing moves while it is paused');
      await page.click('[data-do="on"]');
      await until((t0) => game().st.sim.t > t0 + 0.3, t0);
      await page.click('[data-r="stop"]');
      await page.click('[data-r="stopScreen"] [data-do="menu"]');
      await page.waitForSelector('[data-r="menuScreen"]:not(.hidden)');
      assert.match(await page.textContent('[data-tab="bear"] small'), /3\/9/);
      assert.deepEqual(errors, []);
    }),

    t.test('a winning streak: won, on to the next, lost, and the number is kept', async () => {
      const { page, errors, kept, ready, goal, card, until } = await open({ saved: { speed: 'fast', tab: 'streak' } });
      await page.click('[data-r="go"]');
      await ready();
      await goal(true, [2, 0]);
      await until(() => { if (game().st.mode === 'replay') game().st.skip(); return /1/.test(document.querySelector('.hk3-hot b')?.textContent || '') && game().state === 'play'; }); // (the next match)
      await ready();
      await goal(false, [0, 2]);
      await card();
      assert.match(await page.textContent('[data-r="end"]'), /1\s*win in a row/);
      assert.equal((await kept()).streak.fast, 1);
      assert.deepEqual(errors, []);
    }),

    t.test('number shoot: six right answers are three stars', async () => {
      const { page, errors, kept, until, card } = await open({ saved: { tab: 'num' } });
      assert.equal(await page.locator('[data-num]').count(), 18);
      await page.click('[data-num="find3"]');
      await until(() => game().mode?.answer?.() != null);
      await page.evaluate(() => hands.count(6));
      await until(() => hands.counted >= 6 || game().state === 'over');
      await card();
      assert.equal((await kept()).num.find3, 3);
      assert.deepEqual(errors, []);
    }),

    t.test('a trick shot: a miss, then pulled back the right way and let go', async () => {
      const q = TRICKS[1], { page, errors, kept, until, card } = await open({ saved: { tab: 'trick' } });
      assert.equal(await page.locator('[data-trick]').count(), 4);
      await page.click(`[data-trick="${q.id}"]`);
      await until(() => game().state === 'play' && game().st.sim?.pucks.length === 1);
      const pull = async ([a, power]) => {
        const way = await page.evaluate(([a, power]) => { // from the puck, away from where it should go
          const st = game().st, p = st.sim.pucks[0], r = (a * Math.PI) / 180, o = st.spot(p.x, p.y), sx = Math.abs(st.spot(p.x + 1, p.y)[0] - o[0]), sy = Math.abs(st.spot(p.x, p.y + 1)[1] - o[1]), box = document.querySelector('.hk3').getBoundingClientRect();
          return [o[0] + box.left, o[1] + box.top, -Math.sin(r) * power * 3.2 * sx, Math.cos(r) * power * 3.2 * sy];
        }, [a, power]);
        const [x, y] = [320, 200];
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + way[2] / 2, y + way[3] / 2, { steps: 3 });
        await page.mouse.move(x + way[2], y + way[3], { steps: 3 });
        await page.mouse.up();
      };
      await page.evaluate(() => { window.pace = 6; });
      await pull([-80, 0.5]);
      await until(() => game().st.sim.t > 0.05); // (on its way)
      await page.evaluate(() => { window.pace = 33; });
      await until(() => { document.querySelector('[data-back]')?.click(); return game().st.sim.t < 0.02 && game().st.sim.pucks.length === 1; }); // (tapped, or by itself)
      await pull([q.sol[0], 1]);
      await card();
      assert.equal((await kept()).trick[q.id], 3);
      assert.match(await page.textContent('[data-r="end"]'), /2 tries/);
      assert.deepEqual(errors, []);
    }),

    t.test('round one iPad: four play, three are out, the last one wins', async () => {
      const seat = (id) => ({ type: 'kid', id }), { page, errors, kept, ready, until, card } = await open({ saved: { tab: 'around', team: false, seats: [seat('ana'), seat('leo'), seat('mia'), { type: 'robot' }] } });
      assert.match(await page.textContent('[data-r="go"]'), /4 players/);
      await page.click('[data-r="go"]');
      await ready();
      assert.equal(await page.locator('.hk3-tag.who').count(), 4);
      await page.evaluate(() => { const s = game().st.sim; s.left = s.left.map(() => 1); for (const p of s.players) if (p.robot) p.frozen = 1e9; });
      const sides = await page.evaluate(() => game().st.sim.players.map((p) => p.side));
      for (const side of sides.slice(1)) {
        await page.evaluate((side) => {
          const s = game().st.sim, I = [[0, 1], [-1, 0], [0, -1], [1, 0]][side], far = side % 2 ? s.w : s.h, own = s.players.find((p) => p.side === side);
          own.x = own.tx = -I[0] * (far - 2.6) + I[1] * 3; own.y = own.ty = -I[1] * (far - 2.6) + I[0] * 3;
          s.things.length = s.pucks.length = 0; s.state = 'play'; s.wait = 0; // (nothing in its way)
          s.puck(-I[0] * (far - 1), -I[1] * (far - 1), { vx: -I[0] * 9, vy: -I[1] * 9 });
        }, side);
        await until((side) => game().st.sim.state === 'over' || game().st.sim.players.find((p) => p.side === side).out, side);
      }
      await card();
      assert.match(await page.textContent('[data-r="end"]'), /Ana wins/);
      assert.equal((await kept()).seats.length, 4);
      assert.deepEqual(errors, []);
    }),

    t.test('a quick match: who, where, how fast and how long; a ribbon and the next one, and after two lost games an easier one', async () => {
      const { page, errors, kept, ready, goal, card } = await open({ saved: { quick: { foe: 'nobody', place: 'gone', to: 7 } } });
      assert.match(await page.textContent('[data-r="quickgo"]'), /Pick who you play/);
      await page.click('[data-r="quickgo"]');
      assert.deepEqual(await page.$$eval('.hk3-foes .hk3-pep', (l) => l.map((e) => [...e.textContent].filter((c) => c === '🌶').length)), [1, 1, 2, 2, 3, 3, 4, 4]);
      assert.equal(await page.locator('.hk3-grounds button').count(), 16);
      for (const q of ['foe:dino', 'place:alien1', 'speed:fast', 'to:3']) await page.click(`[data-q="${q}"]`);
      await page.click('[data-q="go:1"]');
      await ready();
      const S = await page.evaluate(() => { const s = game().st.sim; return { to: s.to, speed: s.speed.id, even: s.even, help: s.players[0].help, at: s.players[1].robot.at, things: s.things.map((t) => t.kind), who: game().st.o.who, look: game().st.o.look }; });
      assert.deepEqual(S, { to: 3, speed: 'fast', even: true, help: false, at: STRONG.fast.dino, things: ['planet', 'surprises'], who: 'dino', look: 'space' });
      assert.equal(await page.locator('.hk3-want').count(), 0, 'nothing special to do');
      await goal(true, [2, 1]);
      await card();
      assert.match(await page.textContent('[data-r="end"]'), /You win.*Stomp's ribbon.*Beaten on Fast.*you 1, Stomp 0.*Wobbles/s);
      let k = await kept();
      assert.deepEqual([k.wins, k.losses, k.ribbons, k.stars, k.speed, k.ease], [{ dino: 1 }, {}, { dino: 2 }, {}, 'slow', {}], 'no stars, and nobody goes easier or harder afterwards');
      // on to the next one, and lost twice: the one before is offered
      await page.click('[data-do="next"]');
      for (const score of [[0, 2], [1, 2]]) {
        await ready();
        await goal(false, score);
        await card();
        if (!score[0]) { assert.equal(await page.locator('[data-do="next"]').count(), 0); await page.click('[data-do="again"]'); }
      }
      assert.match(await page.textContent('[data-do="next"]'), /Stomp/);
      assert.match(await page.textContent('[data-r="end"]'), /you 0, Wobbles 2/);
      // back to choosing, where it shows, and from there to the first screen
      await page.click('[data-do="menu"]');
      assert.equal(await page.locator('[data-r="quickScreen"]:not(.hidden) .hk3-rib').count(), 1);
      assert.match(await page.textContent('.hk3-qgo'), /You 0, Wobbles 2/);
      await page.click('[data-r="quickBack"]');
      assert.match(await page.textContent('[data-r="quickgo"]'), /Wobbles · Planet/);
      assert.equal(await page.locator('.hk3-card').count(), 3, 'the other matches are where they were');
      k = await kept();
      assert.deepEqual([k.quick.foe, k.quick.place, k.quick.to, k.losses], ['jelly', 'alien1', 3, { jelly: 2 }]);
      assert.deepEqual(errors, []);
    }),

    t.test('two kids together against one of the characters: when that one is out, both have won', async () => {
      const { page, errors, kept, ready, until, card } = await open({ saved: { tab: 'around', seats: [{ type: 'kid', id: 'ana' }, { type: 'wall' }, { type: 'robot' }, { type: 'wall' }] } });
      assert.equal(await page.locator('[data-team]').count(), 0, 'nobody to play together with yet');
      await page.click('[data-seat="1"]');
      assert.equal(await page.locator('.hk3-pick [data-sit]').count(), 3 + 1 + 8);
      await page.click('[data-sit="kid:leo"]');
      await page.click('[data-seat="2"]');
      await page.click('[data-sit="bot:dragon"]');
      assert.deepEqual((await kept()).seats.map((q) => q.id || q.who || q.type), ['ana', 'leo', 'dragon', 'wall']);
      assert.equal(await page.getAttribute('[data-team="1"]', 'aria-pressed'), 'true');
      assert.match(await page.textContent('.hk3-places'), /Get Blaze out together/);
      await page.click('[data-r="go"]');
      await ready();
      await page.evaluate(() => {
        const s = game().st.sim, own = s.players.find((p) => p.robot), I = [[0, 1], [-1, 0], [0, -1], [1, 0]][own.side], far = own.side % 2 ? s.w : s.h;
        s.left = s.left.map(() => 1); own.frozen = 1e9;
        own.x = own.tx = -I[0] * (far - 2.6) + I[1] * 3; own.y = own.ty = -I[1] * (far - 2.6) + I[0] * 3;
        s.things.length = s.pucks.length = 0; s.state = 'play'; s.wait = 0;
        s.puck(-I[0] * (far - 1), -I[1] * (far - 1), { vx: -I[0] * 9, vy: -I[1] * 9 });
      });
      await until(() => game().st.sim.state === 'over');
      await card();
      assert.match(await page.textContent('[data-r="end"] h2'), /Ana and Leo win/);
      assert.deepEqual(await page.$$eval('.hk3-tally b', (l) => l.map((e) => +e.textContent)), [1, 1, 0]);
      assert.deepEqual(errors, []);
    }),

    t.test('without 3D: the same match, drawn from above', async () => {
      const { page, errors, kept, ready, goal, card } = await open({ flat: true, saved: { tab: 'alien' } });
      await page.click('[data-m="alien2"]');
      await ready();
      assert.equal(await page.evaluate(() => !!game().st.flat), true);
      await goal(true, [4, 4]);
      await card();
      assert.equal((await kept()).stars.alien2 & 5, 1, 'won, but let in more than two');
      assert.deepEqual(errors, []);
    }),

    t.test('what the older air hockey had saved still opens, and somebody who is gone leaves an empty seat', async () => {
      const { page, errors, kept } = await open({ saved: { table: 'space', speed: 'turbo', seats: [{ type: 'kid', id: 'ana' }, { type: 'wall' }, { type: 'kid', id: 'nobody' }, { type: 'robot' }] }, size: [390, 780] });
      await page.click('[data-tab="around"]');
      await page.waitForSelector('.hk3-ring');
      assert.equal(await page.locator('.hk3-seat:not(.none)').count(), 2);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.click('[data-seat="2"]');
      assert.equal((await kept()).seats[2].type, 'kid');
      assert.deepEqual(errors, []);
    }),
  ]);
});
