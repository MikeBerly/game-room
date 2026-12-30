// The Wobble Bridge in the real app, with real fingers: the first bridge from the menu to the card and on to the next; too heavy, the
// splash, and help; weights on hooks with the dotted line; piling up, today's pile and the others' numbers; the number bridge; two on
// one iPad; hats and planks; upright and on a phone; and a device that can't draw 3D. (The rules: wobble3.test.mjs. Two iPads:
// wobble3-pads.test.mjs.)
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch({ slowMo: +process.env.SLOW || 0 }))));
after(async () => (await browser?.close(), site?.close()));

/** saved: what Ana (or whoever) has: { 'wobble3.ana': {…} }; shared: { wobble3-leo: {…} }. */
async function open({ saved = {}, shared = {}, flat = false, size = [900, 680], who = 'ana', at = 'game/wobble' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true }), page = await ctx.newPage(), errors = [], cdp = await ctx.newCDPSession(page);
  page.setDefaultTimeout(+process.env.WAIT || 60000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => (m.type() === 'error' || (m.type() === 'warning' && /Wobble Bridge/.test(m.text()))) && !/404/.test(m.text()) && errors.push(m.text()));
  await ctx.addInitScript(([saved, shared, flat]) => {
    const kid = (id, name, avatar, color) => ({ id, name, avatar, color, sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄', '#ff5fa2'), kid('leo', 'Leo', '🚂', '#3b82f6')], events: [] }));
    for (const k in saved) if (!localStorage.getItem(`stickerBoard.${k}`)) localStorage.setItem(`stickerBoard.${k}`, JSON.stringify(saved[k]));
    for (const k in shared) if (!localStorage.getItem(`stickerBoard.live.${k}`)) localStorage.setItem(`stickerBoard.live.${k}`, JSON.stringify(shared[k]));
    // The game's clock goes by pictures and not by real time (flat out, or window.calm: slow enough for fingers on a slow computer), and only the first pictures are really painted (see hockey-app.test.mjs).
    let now = 0, pics = 0, q = [], n = 0;
    performance.now = () => now;
    window.requestAnimationFrame = (f) => { q.push([++n, f]); return n; };
    window.cancelAnimationFrame = (id) => { q = q.filter((e) => e[0] !== id); };
    const ch = new MessageChannel(), next = () => (window.calm ? setTimeout(() => ch.port2.postMessage(0), 12) : ch.port2.postMessage(0));
    ch.port1.onmessage = () => { const l = q; q = []; now += 33; for (const [, f] of l) f(now); window.each?.(); next(); };
    next();
    window.said = [];
    try { speechSynthesis.speak = (u) => window.said.push(u.text); } catch {}
    const G = WebGL2RenderingContext.prototype, clear = G.clear;
    G.clear = function (what) { if (++pics < 7) clear.call(this, what); };
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const draw = G[f]; G[f] = function (...a) { if (pics < 7) draw.apply(this, a); }; }
    if (flat) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : get.call(this, kind, ...a); }; }
    window.wb = () => document.querySelector('.wb3').wobble;
    window.box = (px, py) => { const r = document.querySelector('.mb3-pad').getBoundingClientRect(); return [px + r.left, py + r.top]; };
    /** Where a finger has to go: somebody, a place along the bridge, a weight, a hook. */
    window.at = {
      folk: (i) => { const st = wb().st, a = st.actor(`f${i}`); return box(...st.spot(a.x, a.y, a.z + (a.roll ? 0.4 : 0.7 * a.k))); },
      walk: (x) => box(...wb().st.spot(x, -0.62, -0.4)),
      load: (i) => { const st = wb().st, q = st.loadOf(i); return box(...st.spot(q.x, q.y, q.z - 0.5)); },
      hook: (i) => { const st = wb().st, [x, y] = st.spot(i * 1.2, -1.16, st.hookAt(i)[2]); return box(x, y + 14); },
      col: (i) => { const st = wb().st; return box(st.spot(i * 1.2, 0.1, 1.4)[0], st.spot(0, 0.1, 1.4)[1]); },
    };
  }, [saved, shared, flat]);
  const hop = (path) => `${site.url}#/p/${who}/${path}`;
  await page.goto(hop(at));
  /** Real fingers: each one a list of places it goes to, all at the same time. */
  async function fingers(...paths) {
    const pts = (i) => paths.map((p, id) => ({ x: p[Math.min(i, p.length - 1)][0], y: p[Math.min(i, p.length - 1)][1], id, radiusX: 8, radiusY: 8 })), n = Math.max(...paths.map((p) => p.length));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(0) });
    for (let i = 1; i < n; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(i) });
    return () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  const line = (a, b, n = 5) => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  const tap = async ([x, y]) => (await fingers([[x, y]]))();
  /** Goes on until this is true; if it never is, says how things are. */
  const until = (f, arg) => page.waitForFunction(f, arg).catch(async (e) => { throw new Error(`never: ${f} ${await page.evaluate(() => { const w = document.querySelector('.wb3')?.wobble, m = w?.mode, b = m?.c?.b || m?.heap?.b; return JSON.stringify([location.hash, w?.state, m?.state, b?.pack(), m?.heap?.pack?.(), window.said.slice(-6)]); })} ${e.message.split('\n')[0]}`); });
  /** Taps somebody (a name of `at`, and which one). */
  const hit = async (what, i) => tap(await page.evaluate(([w, i]) => at[w](i), [what, i]));
  /** Taps several animals at the same moment, a finger each (one after the other, a slow computer would let the first walk out alone). */
  const calm = (on) => page.evaluate((on) => { window.calm = on; }, on);
  const send = async (...ids) => (await fingers(...(await page.evaluate((l) => l.map((i) => at.folk(i)), ids)).map((q) => [q])))();
  if (!flat && !/old/.test(at)) await until(() => document.querySelector('.wb3')?.wobble);
  return { page, ctx, hop, fingers, line, tap, hit, send, calm, until, store: (k) => page.evaluate((k) => JSON.parse(localStorage.getItem(`stickerBoard.${k}`) || 'null'), k), said: () => page.evaluate(() => window.said), mode: (f) => page.evaluate(f), done: async () => { assert.deepStrictEqual(errors, []); await ctx.close(); } };
}
const KNOWN = { hi: 1, pile1: 1, met: { hang: 1, lift: 1 } };

test('the first bridge, from the menu to the card, with real fingers, and on to the next one', async () => {
  const { page, tap, hit, calm, fingers, line, until, store, said, done } = await open();
  await until(() => said.some((t) => /bridge/i.test(t)));
  assert.equal(await page.locator('.mb3-card').count(), 5); assert.equal(await page.locator('[data-tab]').count(), 8);
  assert.equal(await page.locator('.mb3-next').getAttribute('data-level'), 'garden1');
  await page.click('[data-tab="space"]'); assert.equal(await page.locator('.mb3-card').first().getAttribute('data-level'), 'space1', 'all places are open'); await page.click('[data-tab="garden"]');
  await page.click('.mb3-next');
  await until(() => wb().mode?.state === 'on');
  // tap one lamb, then the other
  await calm(true); await hit('folk', 0); await until(() => said.some((t) => /other lamb/.test(t)));
  assert.equal(await page.evaluate(() => wb().mode.c.b.folk[0].st !== 'wait'), true);
  await hit('folk', 1); await until(() => wb().mode.c.b.on.length === 2);
  // a finger on the planks: I walk there, and back
  const [a, b] = await page.evaluate(() => [at.walk(0), at.walk(2)]), up = await fingers(line(a, b));
  await until(() => wb().mode.c.b.me[0].x > 1.6); await up();
  const star = await page.evaluate(() => wb().mode.c.b.star.x); await tap(await page.evaluate((x) => at.walk(x), star));
  await until(() => wb().mode.c.b.star.got > 0); await calm(false);
  await page.evaluate(() => wb().mode.c.b.walk(0));
  await until(() => wb().mode.state === 'end' && document.querySelector('[data-r="end"] .mb3-nextb, [data-do="next"]'));
  assert.equal((await store('wobble3.ana')).s.garden1 & 7, 7, 'across, dry, and the star');
  assert.equal(await page.locator('[data-r="end"] .mb3-won i.on').count() >= 3 || (await page.locator('[data-r="end"]').textContent()).includes('⭐'), true);
  await page.click('[data-do="next"]', { force: true });
  await until(() => wb().mode?.state === 'on' && wb().mode.title() === 'Dots' || wb().mode?.c?.b.folk.length === 4);
  // pause, and to the menu: the next one is waiting there
  await page.click('[data-r="stop"]'); await page.click('[data-r="stopped"] [data-do="menu"]');
  assert.equal(await page.locator('.mb3-next').getAttribute('data-level'), 'garden2');
  await done();
});

test('too heavy on one side: a warning, a splash, everybody swims back; then the light bulb shows who goes together', async () => {
  const { page, hit, until, said, store, done } = await open({ saved: { 'wobble3.ana': { ...KNOWN, s: { garden1: 7 } } } });
  await page.click('.mb3-card[data-level="garden4"]'); await until(() => wb().mode?.state === 'on');
  await hit('folk', 1); await hit('folk', 2);
  await until(() => wb().mode.c.b.creaking && document.querySelector('.wb3 .bad')); await until(() => said.some((t) => /creaks|heavy/i.test(t)));
  await until(() => wb().mode.c.b.splashes === 1); await until(() => wb().mode.c.b.wetT === 0 && wb().mode.c.b.folk.every((f) => f.st === 'wait'));
  await until(() => said.some((t) => /same dots/i.test(t)));
  await page.click('[data-r="help"]', { force: true });
  await until(() => said.some((t) => /go together|goes next/.test(t)));
  // one after the other the help brings everybody across; a grown-up keeps it level meanwhile
  await page.evaluate(async () => { const { steer } = await import('./wobble3-solve.js'), c = wb().mode.c, tick = c.tick.bind(c); c.tick = (dt) => { c.b.walk(steer(c.b)[0]); tick(dt); }; });
  for (let i = 0; i < 9; i++) {
    if (await page.evaluate(async () => { const { groupFor } = await import('./wobble3-solve.js'); for (let j = 0; j < 6000; j++) { const m = wb().mode, b = m.c?.b; if (m.state !== 'on') return true; if (!b.on.length && !b.queue.length && !(b.wetT > 0)) { const g = groupFor(b); if (!g) return true; window.grp = g.who.map((w) => w.id); return false; } await new Promise((g) => setTimeout(g, 3)); } throw new Error('never empty'); })) break;
    for (const id of await page.evaluate(() => window.grp)) await hit('folk', id);
    await page.evaluate(async () => { for (let j = 0; j < 6000 && wb().mode.state === 'on' && (wb().mode.c.b.on.length || wb().mode.c.b.queue.length); j++) await new Promise((g) => setTimeout(g, 2)); });
  }
  await until(() => wb().mode.state === 'end');
  assert.equal((await store('wobble3.ana')).s.garden4 & 3, 1, 'across, but not dry');
  await done();
});

test('after three splashes the help comes by itself: arrows over the ones who go together, the others wait, and the bridge is a bit stronger', async () => {
  const { page, hit, until, said, done } = await open({ saved: { 'wobble3.ana': { ...KNOWN, s: { garden1: 7 } } } });
  await page.click('[data-level="garden2"]'); await until(() => wb().mode?.c);
  // the calf alone, and me on the same side: that is too much
  await page.evaluate(() => { window.each = () => { const b = wb().mode?.c?.b; if (!b || b.splashes >= 3) { window.each = null; return; } b.walk(-5); if (!b.on.length && !b.queue.length && !(b.wetT > 0) && b.me[0].x < -4.5) b.send(0); }; });
  await until(() => wb().mode.c.b.splashes >= 2 && wb().mode.c.b.wetT <= 0); assert.ok(!(await page.evaluate(() => wb().mode.c.show.who)), 'not yet after two');
  await until(() => wb().mode.c.b.splashes === 3 && wb().mode.c.show.who?.length);
  assert.ok((await said()).some((t) => /show you who goes together/.test(t))); assert.ok(await page.evaluate(() => wb().mode.c.b.bears > wb().mode.L().bears));
  const [who, other] = await page.evaluate(() => { const c = wb().mode.c; return [[...c.show.who], c.b.folk.find((f) => !c.show.who.includes(f.id))?.id]; });
  if (other != null) { await hit('folk', other); await until(() => said.some((t) => /arrow go first|Not yet/.test(t))); assert.equal(await page.evaluate((i) => wb().mode.c.b.folk[i].st, other), 'wait'); }
  // and it stays until everybody is across: here somebody does what the arrows say
  await page.evaluate(() => { window.each = () => { const c = wb().mode?.c; if (!c || c.b.over) return; for (const i of c.show.who || []) if (c.b.folk[i].st === 'wait') wb().mode.c.b.send(i), 0; c.b.walk(Math.max(-5, Math.min(5, c.b.me[0].x - 14 * c.b.th))); if (!c.b.on.length && !c.b.queue.length && c.show.who?.every((i) => c.b.folk[i].st !== 'wait')) c.glow(null, null); }; });
  await hit('folk', who[0]); await until(() => wb().mode.c.b.home > 0);
  await done();
});

test('expert bridges: question marks, tickets, dots that stay known; out of tickets it starts again; and stars of their own', async () => {
  const { page, hit, until, said, store, done } = await open({ saved: { 'wobble3.ana': { ...KNOWN, s: { garden1: 15 } } } });
  await page.click('[data-do="hard"]'); await until(() => document.querySelector('.mb3-panel.hard [data-level="garden1x"]'));
  assert.match(await page.textContent('.wb3-hardly'), /All the bridges/); await page.click('.wb3-cards [data-level="garden1x"]'); await until(() => wb().mode?.c?.b);
  const pips = () => page.evaluate(() => wb().mode.c.b.folk.map((f) => wb().st.actor(`f${f.id}`).pips)), tickets = () => page.evaluate(() => [document.querySelectorAll('.wb3-tickets i').length, document.querySelectorAll('.wb3-tickets .used').length]);
  await until(() => wb().st.actor('f0').pips); assert.ok((await pips()).every((q) => q === '?')); assert.deepEqual(await tickets(), [3, 0]); assert.ok((await said()).some((t) => /Nobody shows their dots/.test(t)));
  // one goes: a ticket is gone, and once they are across their dots are known
  await page.evaluate(() => { window.each = () => { const b = wb()?.mode?.c?.b; if (b && !b.over) b.walk(Math.max(-5, Math.min(5, b.me[0].x - 14 * b.th))); }; });
  await hit('folk', 0); await until(() => wb().mode.c.b.trips === 1); assert.deepEqual(await tickets(), [3, 1]);
  await until(() => wb().mode.c.known.has(0) && !wb().mode.c.b.trip && !(wb().mode.c.b.wetT > 0));
  // the other tickets go the same way, and then it starts again: with all tickets, and with what is known by now
  await page.evaluate(() => { window.was = wb().mode.c; const go = window.each; window.each = () => { go(); const b = window.was.b; if (!b.out && !b.on.length && !b.queue.length && !(b.wetT > 0)) b.send(b.folk.find((f) => f.st === 'wait')?.id); if (wb().mode.c !== window.was) window.each = go; }; });
  await until(() => wb().mode.c !== window.was && wb().mode.c?.b.t > 0.2); assert.ok(await page.evaluate(() => window.was.b.out && !window.was.b.over)); assert.deepEqual(await tickets(), [3, 0]); assert.ok((await said()).some((t) => /Out of tickets/.test(t)));
  await until(() => wb().st.actor('f0').pips); const p = await pips(); assert.ok(p[0] !== '?', `${p}`);
  // the light bulb: first the dots, then who goes together
  if (p.includes('?')) { await page.click('[data-r="help"]'); await until(() => wb().mode.c.known.size === wb().mode.c.b.folk.length); }
  await page.click('[data-r="help"]'); await until(() => wb().mode.c.show.who?.length);
  // done as it is written down: three stars and the crown, kept under a name of its own
  await page.evaluate(async () => { window.each = null; const { groupOf, play } = await import('./wobble3-solve.js'), { Bridge } = await import('./wobble3-sim.js'); const m = wb().mode, b = m.c.b; for (const ids of m.L().trips) { play(b, groupOf(b.copy(), ids)); for (let i = 0; i < 40 && !b.over; i++) b.step(); } });
  await until(() => wb().mode.state === 'end' && document.querySelector('[data-r="end"] [data-do="next"]')); assert.equal((await store('wobble3.ana')).s.garden1x, 15); assert.match(await page.textContent('[data-r="end"]'), /Only 2 trips/);
  await page.click('[data-r="end"] [data-do="next"]', { force: true }); await until(() => wb().mode.L().id === 'garden2x');
  await done();
});

test('weights: a dotted line shows where the bridge will be, one on a hook, and off again', async () => {
  const { page, fingers, line, until, mode, done } = await open({ saved: { 'wobble3.ana': { ...KNOWN, s: { garden1: 7 } } } });
  await page.click('[data-tab="beach"]'); await page.click('.mb3-card[data-level="beach2"]'); await until(() => wb().mode?.state === 'on' && wb().st.loadOf(0));
  const drag = async (i, k) => { const [a, b] = await page.evaluate(([i, k]) => [at.load(i), at.hook(k)], [i, k]); return fingers(line(a, b)); };
  const up = await drag(0, 2);
  const aim = await until(() => [...wb().mode.c.fingers.values()][0]?.spot === 2 && { a: wb().st.aim.a, th: wb().mode.c.b.rest() }).then((h) => h.jsonValue());
  assert.notEqual(Math.round(aim.a * 1000), Math.round(aim.th * 1000), 'it shows what will be, not what is');
  await up();
  assert.equal(await mode(() => wb().mode.c.b.hung[0].at), 2);
  assert.ok(Math.abs((await mode(() => wb().mode.c.b.rest())) - aim.a) < 0.02, `and that is how it comes: ${await mode(() => wb().mode.c.b.rest())} ${aim.a}`);
  await until(() => !wb().st.aim);
  if (await mode(() => wb().mode.c.b.hung.length > 1)) { await (await drag(1, 2))(); assert.notEqual(await mode(() => wb().mode.c.b.hung[1].at), 2, 'one on a hook'); }
  // back to the raft
  const [a] = await page.evaluate(() => [at.load(0)]), b = await page.evaluate(() => { const r = document.querySelector('.mb3-pad').getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 60]; });
  await (await fingers(line(a, b)))(); assert.equal(await mode(() => wb().mode.c.b.hung[0].at), null);
  await done();
});

test('Pile them up: a tap says where, another one of the next, and it ends with a number to beat', async () => {
  const { page, hit, tap, until, store, said, done } = await open({ saved: { 'wobble3.ana': { ...KNOWN, way: 'wait', best: { wait: 3 } } } });
  await page.click('[data-way="pile"]'); await until(() => /3/.test(document.querySelector('[data-r="list"] ol')?.textContent));
  assert.equal(await page.locator('[data-pway]').count(), 3);
  await page.click('[data-pile="new"]'); await until(() => wb().mode?.state === 'run' && wb().mode.heap.now);
  const ids = await page.evaluate(() => wb().mode.heap.list.map((o) => o.id));
  await tap(await page.evaluate(() => { const g = wb(), o = g.st.actor(`p${g.mode.heap.list[2].id}`); return box(...g.st.spot(o.x, o.y, o.z + 0.45)); }));
  assert.equal(await page.evaluate(() => wb().mode.heap.now.id), ids[2], 'taken from the next ones');
  for (const c of [1, -1, 1, -1]) { await until(() => wb().mode.heap.now); await hit('col', c); }
  await until(() => wb().mode.heap.n === 4); assert.deepEqual(await page.evaluate(() => [1, -1].map((i) => wb().mode.heap.cols[i].length)), [2, 2]);
  await until(() => said.some((t) => /new best/i.test(t)));
  for (let i = 0; i < 14 && (await page.evaluate(() => wb().mode.state === 'run')); i++) { if (await page.evaluate(async () => { for (let j = 0; j < 4000; j++) { if (wb().mode.state !== 'run') return false; if (wb().mode.heap.now) return true; await new Promise((g) => setTimeout(g, 2)); } })) await hit('col', await page.evaluate(() => [4, 3, 2].find((i) => wb().mode.heap.free(i)) || 1)); }
  await until(() => wb().mode.state === 'end');
  const n = await page.evaluate(() => wb().mode.heap.n); assert.ok(n > 4);
  assert.match(await page.locator('[data-r="end"] .mb3-dist').textContent(), new RegExp(`${n} piled up`)); assert.equal((await store('wobble3.ana')).best.wait, n);
  await page.click('[data-r="end"] [data-pile="new"]', { force: true }); await until(() => wb().mode.state === 'run' && wb().mode.heap.n === 0);
  await done();
});

test('Number bridge: a wrong number leans, the right one makes it level, the ducks are counted; it grows with three in a row', async () => {
  const { page, calm, until, said, store, done } = await open({ saved: { 'wobble3.ana': { ...KNOWN, num: { n: 2, step: 1 } } } }); await calm(true);
  await page.click('[data-way="number"]'); await until(() => wb().mode?.state === 'choose');
  const right = () => page.evaluate(() => { const q = wb().mode.q; return q.l.reduce((a, b) => a + b, 0) - q.r.reduce((a, b) => a + b, 0); });
  let r = await right(); const wrong = await page.evaluate((r) => wb().mode.q.cards.find((c) => c !== r), r);
  await page.click(`[data-n="${wrong}"]`, { force: true });
  await until(() => said.some((t) => /one more|Not enough|too many/i.test(t))); assert.equal(await page.evaluate(() => Math.sign(wb().mode.th)), Math.sign(wrong - r), 'it leans to where there is more');
  await page.click(`[data-n="${r}"]`, { force: true });
  await until(() => wb().mode.state === 'ducks'); const WORDS = ['One', 'Two', 'Three', 'Four', 'Five'];
  await until(() => wb().mode.state === 'done' || (wb().mode.state === 'choose' && said.length > 9));
  const s = (await said()).map((t) => t.toLowerCase()), k = s.findIndex((t) => /same|make|as much/.test(t)); assert.ok(k >= 0, `${s}`);
  for (let i = 0; i < r; i++) assert.ok(s.slice(k + 1).some((t) => t === WORDS[i].toLowerCase()), `${WORDS[i]} in ${s}`);
  assert.equal((await store('wobble3.ana')).num.n, 3);
  for (let i = 0; i < 3; i++) { await until(() => wb().mode.state === 'choose'); r = await right(); await page.click(`[data-n="${r}"]`, { force: true }); await until(() => wb().mode.state === 'level' || wb().mode.state === 'ducks'); }
  await until(() => wb().mode.state === 'choose' || wb().mode.state === 'done'); await until(() => JSON.parse(localStorage.getItem('stickerBoard.wobble3.ana')).num.step === 2);
  // the steps can be chosen in the pause
  await page.click('[data-r="stop"]'); assert.equal(await page.locator('.wb3-steps button').count(), 8);
  await done();
});

test('two on one iPad: each on their side; and taking turns', async () => {
  const { page, hit, send, fingers, until, store, done } = await open({ saved: { 'wobble3.ana': { ...KNOWN, s: { garden1: 7 }, pairAt: 'garden2' } } });
  await page.click('[data-way="two"]'); assert.match(await page.locator('[data-r="list"]').textContent(), /Ana.*Leo/s);
  await page.click('.mb3-start[data-p="cross"]'); await until(() => wb().mode?.state === 'on' && wb().mode.c);
  assert.equal(await page.evaluate(() => wb().mode.c.b.me.length), 2);
  // two fingers at the same time, one on each side
  const [a, b, c, d] = await page.evaluate(() => [at.walk(-2.4), at.walk(-4), at.walk(2.4), at.walk(4)]), up = await fingers([a, a, b], [c, c, d]);
  await until(() => { const m = wb().mode.c.b.me; return m[0].x < -3.7 && m[1].x > 3.7; }); await up();
  await page.evaluate(() => { const b = wb().mode.c.b; b.walk(-2.4, 0); b.walk(2.4, 1); });
  await send(0, 3); await until(() => wb().mode.c.b.home === 2); await send(1, 2);
  await until(() => wb().mode.state === 'end'); assert.deepEqual((await store('wobble3.ana')).two, { garden2: 1 });
  await page.click('[data-r="end"] [data-do="menu"]', { force: true });
  await page.click('[data-way="two"]'); await page.click('.mb3-start[data-p="pile"]'); await until(() => wb().mode?.heap?.now);
  const t0 = await page.evaluate(() => wb().mode.turn);
  for (const k of [1, -1, 1]) { await until(() => wb().mode.heap.now && !wb().mode.heap.falls.length); await hit('col', k); }
  await until(() => wb().mode.heap.n === 3); assert.notEqual(await page.evaluate(() => wb().mode.turn), t0);
  assert.equal(await page.locator('.mb3-seat.now').count(), 1);
  await done();
});

test('me on the bridge: animals join once their bridge is done, hats and planks cost stars; and the old one is still there', async () => {
  const { page, store, said, done } = await open({ saved: { 'wobble3.ana': { ...KNOWN, s: { garden1: 15, garden2: 7 } }, 'wobble.ana': { stars: { 0: 3, 1: 3 } } } });
  await page.click('.mb3-total[data-do="dress"]');
  await page.click('[data-who="lamb"]'); assert.equal((await store('wobble3.ana')).who, 'lamb');
  await page.click('[data-who="robot"]'); assert.equal((await store('wobble3.ana')).who, 'lamb', 'the robot joins later');
  await page.click('[data-plank="rainbow"]'); assert.equal((await store('wobble3.ana')).plank, 'rainbow', 'thirteen stars: old and new');
  await page.click('[data-plank="night"]'); assert.equal((await store('wobble3.ana')).plank, 'rainbow'); assert.ok((await said()).some((t) => /\d+ more stars/.test(t)));
  await page.click('[data-r="dressScreen"] [data-do="menu"]');
  await page.click('.mb3-more a');
  await page.waitForFunction(() => /wobbleold/.test(location.hash) && !document.querySelector('.wb3'));
  assert.match(await page.locator('#app').textContent(), /Calm pond/);
  await done();
});

test('on an upright iPad and on a phone everything fits', async () => {
  for (const size of [[768, 1024], [844, 390]]) {
    const { page, until, done } = await open({ size, saved: { 'wobble3.ana': { ...KNOWN } } });
    await page.click('[data-tab="space"]'); await page.click('.mb3-card[data-level="space5"]');
    await until(() => wb().mode?.state === 'on' && wb().mode.c.b.t > 0.5);
    const q = await page.evaluate(() => { const r = document.querySelector('.mb3-pad').getBoundingClientRect(), b = wb().mode.c.b; return { w: r.width, h: r.height, l: r.left, t: r.top, all: [...b.folk.map((f) => ['folk', f.id, ...at.folk(f.id)]), ...b.hung.map((h) => ['load', h.id, ...at.load(h.id)]), ...[-4, 4].map((i) => ['hook', i, ...at.hook(i)])], px: Math.abs(at.walk(1)[0] - at.walk(0)[0]) }; });
    for (const [k, i, x, y] of q.all) assert.ok(x > q.l + 12 && x < q.l + q.w - 12 && y > q.t + 12 && y < q.t + q.h - 12, `${size}: ${k} ${i} is at ${Math.round(x)},${Math.round(y)}`);
    const f = q.all.filter((o) => o[0] === 'folk'); for (const a of f) for (const b of f) if (a !== b) assert.ok(Math.hypot(a[2] - b[2], a[3] - b[3]) > 20, `${size}: ${a[1]} and ${b[1]} are too close`);
    assert.ok(q.px > 26, `${size}: a step is ${q.px} px`);
    await done();
  }
});

test('a device without 3D gets the first Wobble Bridge', async () => {
  const { page, done } = await open({ flat: true });
  await page.waitForFunction(() => /Calm pond/.test(document.querySelector('#app').textContent));
  assert.equal(await page.locator('.wb3').count(), 0);
  await done();
});

test('the first Wobble Bridge is fair: whoever walks to the higher side stays dry, a lean alone does nothing, and standing still is not enough', async () => {
  const { page, until, store, said, done } = await open({ at: 'game/wobbleold', saved: { 'wobble.ana': { stars: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 } } } });
  /** Plays the tenth bridge: walking to the higher side once it has leaned for a moment, or not at all. */
  const play = async (walks) => {
    await page.evaluate((walks) => {
      let a = 7; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // (the same dice every time)
      const seen = []; let key = null; window.far = 0;
      const press = (type, key) => key && window.dispatchEvent(new KeyboardEvent(type, { key }));
      window.each = () => {
        const el = document.querySelector('.wb-plank'), th = +(/rotate\(([-\d.e]+)rad/.exec(el?.style.transform) || [0, 0])[1]; seen.push(th); if (Math.abs(th) > 0.12) window.far++;
        const l = seen.length > 12 ? seen.shift() : 0, want = !walks ? null : l > 0.08 ? 'ArrowLeft' : l < -0.08 ? 'ArrowRight' : null;
        if (want !== key) { press('keyup', key); press('keydown', want); key = want; }
      };
    }, walks);
    await until(() => document.querySelector('[data-over]') && !document.querySelector('[data-over]').hidden); const text = await page.locator('[data-over]').textContent();
    await page.evaluate(() => { window.each = null; }); return text;
  };
  await page.locator('[data-lv="9"]').first().click(); assert.match(await play(false), /out of hearts/i);
  assert.ok((await said()).some((t) => /Quick, go (left|right)!/.test(t)), 'it says where to go');
  await page.locator('[data-again]').click(); assert.match(await play(true), /Level 10 done/); assert.ok(await page.evaluate(() => window.far) > 5, 'it did lean');
  assert.ok((await store('wobble.ana')).stars[9] >= 2, 'at most one splash');
  await done();
});
