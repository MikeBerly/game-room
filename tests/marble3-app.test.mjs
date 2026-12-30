// The Marble Run in the real app, with real fingers: a puzzle from the menu to the card and on to the next; help in three steps; the
// last way stays; Fix it; the dinosaurs with several fingers; the tower; building, with the friend, over and over, and as a puzzle
// for somebody else; two on one iPad; marbles; and a device that can't draw 3D. (The rules: marble3.test.mjs. Two iPads:
// marble3-pads.test.mjs.)
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));

/** saved: what Ana (or whoever) has: { 'marble3.ana': {…} }; shared: { marblemade3: {…} }. */
async function open({ saved = {}, shared = {}, flat = false, size = [900, 680], who = 'ana', at = 'game/marble' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true }), page = await ctx.newPage(), errors = [], cdp = await ctx.newCDPSession(page);
  page.setDefaultTimeout(+process.env.WAIT || 60000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => (m.type() === 'error' || (m.type() === 'warning' && /Marble Run/.test(m.text()))) && !/404/.test(m.text()) && errors.push(m.text()));
  await ctx.addInitScript(([saved, shared, flat]) => {
    const kid = (id, name, avatar, color) => ({ id, name, avatar, color, sticker: '⭐', jobs: [], prizes: [], wishes: [] });
    localStorage.setItem('stickerBoard.v1', JSON.stringify({ kids: [kid('ana', 'Ana', '🦄', '#ff5fa2'), kid('leo', 'Leo', '🚂', '#3b82f6')], events: [] }));
    for (const k in saved) if (!localStorage.getItem(`stickerBoard.${k}`)) localStorage.setItem(`stickerBoard.${k}`, JSON.stringify(saved[k]));
    for (const k in shared) if (!localStorage.getItem(`stickerBoard.live.${k}`)) localStorage.setItem(`stickerBoard.live.${k}`, JSON.stringify(shared[k]));
    // The game's clock goes by pictures and not by real time, and only the first pictures are really painted (see hockey-app.test.mjs).
    let now = 0, pics = 0, q = [], n = 0;
    performance.now = () => now;
    window.requestAnimationFrame = (f) => { q.push([++n, f]); return n; };
    window.cancelAnimationFrame = (id) => { q = q.filter((e) => e[0] !== id); };
    const ch = new MessageChannel(), next = () => ch.port2.postMessage(0);
    ch.port1.onmessage = () => { const l = q; q = []; now += 33; for (const [, f] of l) f(now); next(); };
    next();
    window.said = [];
    try { speechSynthesis.speak = (u) => window.said.push(u.text); } catch {}
    const G = WebGL2RenderingContext.prototype, clear = G.clear;
    G.clear = function (what) { if (++pics < 7) clear.call(this, what); };
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const draw = G[f]; G[f] = function (...a) { if (pics < 7) draw.apply(this, a); }; }
    if (flat) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : get.call(this, kind, ...a); }; }
    window.mb = () => document.querySelector('.mb3').marble;
    window.box = (px, py) => { const r = document.querySelector('.mb3-pad').getBoundingClientRect(); return [px + r.left, py + r.top]; };
    /** Where a finger has to go: from the shelf (its i-th pile, or the first of that kind) to a place on the board. */
    window.shelfAt = (k, i = 0) => { const q = mb().b.st.tray.list.filter((g) => g.p.k === k && !g.gone)[i]; return q && box((q.box[0] + q.box[2]) / 2, (q.box[1] + q.box[3]) / 2 - 4); };
    window.pieceAt = (k, x, y, W, H) => { const st = mb().st, lift = 58 / st.view.px; return box(...st.spot(x + W / 2, y + H / 2 + lift).slice(0, 2)); };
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
  const SIZE = { ramp: [2, 1], long: [4, 1], slide: [3, 2], curve: [2, 2], belt: [3, 1], tramp: [2, 1], start: [1, 1], cup: [2, 1], wall: [1, 1], fan: [1, 1], bell: [1, 1] };
  /** Drags a piece from the shelf to its place: 'long@1,1'. (Turned before by tapping it on the shelf.) */
  async function lay(text, off = [0, 0]) {
    const [, k, x, y] = text.match(/^(\w+)@(\d+),(\d+)/), [w, h] = SIZE[k], a = await page.evaluate((k) => shelfAt(k), k), b = await page.evaluate(([k, x, y, w, h]) => pieceAt(k, x, y, w, h), [k, +x + off[0], +y + off[1], w, h]);
    assert.ok(a, `no ${k} on the shelf`);
    await (await fingers(line(a, b)))();
  }
  const tap = async ([x, y]) => (await fingers([[x, y]]))();
  const until = (f, arg) => page.waitForFunction(f, arg);
  const go = () => page.click('.mb3-go', { force: true }); // (it swells when everything is laid: never quite still)
  if (!flat && !/old/.test(at)) await until(() => document.querySelector('.mb3')?.marble);
  return { page, ctx, hop, fingers, line, lay, tap, until, go, store: (k) => page.evaluate((k) => JSON.parse(localStorage.getItem(`stickerBoard.${k}`) || 'null'), k), said: () => page.evaluate(() => window.said), mode: (f) => page.evaluate(f), done: async () => { assert.deepStrictEqual(errors, []); await ctx.close(); } };
}
const KNOWN = { hi: 1, roll1: 1, roll2: 1 };

test('a puzzle from the menu to the card, with a real finger, and on to the next one', async () => {
  const { page, lay, tap, until, go, store, said, done } = await open();
  await until(() => said.some((t) => /new Marble Run/.test(t)));
  assert.equal(await page.locator('.mb3-card').count(), 6);
  assert.equal(await page.locator('[data-tab]').count(), 8);
  assert.equal(await page.locator('.mb3-next').getAttribute('data-level'), 'toy1');
  await page.click('[data-tab="space"]');
  assert.match(await page.locator('.mb3-card').first().textContent(), /1/);
  await page.click('[data-tab="toy"]');
  await page.click('.mb3-card[data-level="toy1"]');
  await until(() => mb().mode?.state === 'edit' && mb().st.tray?.list.length);
  assert.ok((await said()).some((t) => /^Zigzag!/.test(t)));
  // a short tap turns the piece on the shelf, then it is dragged, a bit beside where it should go: it clicks to the marble's way
  await tap(await page.evaluate(() => shelfAt('long')));
  assert.equal(await page.evaluate(() => mb().st.tray.list[0].p.r), 1);
  await lay('long@1,1', [0.3, 0.2]);
  assert.deepEqual(await page.evaluate(() => mb().b.mine), [{ k: 'long', r: 1, x: 1, y: 1 }]);
  assert.ok((await said()).includes('Now press Go!'));
  await go();
  await until(() => mb().mode.state === 'end' && !document.querySelector('[data-r="endScreen"]').classList.contains('hidden'));
  const s = (await store('marble3.ana')).s.toy1;
  assert.ok(s & 1 && s & 16, 'done, and with as few pieces as can be');
  assert.match(await page.locator('.mb3-end').textContent(), /As few pieces/);
  // again: the pieces are still there
  await page.click('[data-do="retry"]');
  await until(() => mb().mode.state === 'edit');
  assert.equal(await page.evaluate(() => mb().b.mine.length), 1);
  // the other answer has all three stars
  await page.click('[data-r="undo"]');
  assert.equal(await page.evaluate(() => mb().b.mine.length), 0);
  await tap(await page.evaluate(() => shelfAt('long')));
  await lay('long@3,6'); await lay('long@2,5');
  assert.deepEqual(await page.evaluate(() => mb().b.mine.map((p) => `${p.x},${p.y},${p.r}`)), ['3,6,1', '2,5,1']);
  await tap(await page.evaluate(() => { const st = mb().st; return box(...st.spot(4, 5.5).slice(0, 2)); })); // (a tap on the board turns it)
  assert.equal(await page.evaluate(() => mb().b.mine[1].r), 0);
  await go();
  await until(() => mb().mode.state === 'end');
  assert.equal((await store('marble3.ana')).s.toy1, 31, 'three stars and the crown');
  await page.click('[data-do="next"]');
  await until(() => mb().mode.state === 'edit' && mb().mode.L().id === 'toy2');
  await page.click('[data-r="stop"]'); await page.click('[data-r="stopScreen"] [data-do="menu"]');
  assert.match(await page.locator('.mb3-total').textContent(), /3.*1/);
  assert.equal(await page.locator('.mb3-next').getAttribute('data-level'), 'toy2');
  await done();
});

test('a miss: a word about it, the last way stays on the board, and help comes in three steps', async () => {
  const { page, lay, fingers, line, until, go, said, done } = await open({ saved: { 'marble3.ana': { ...KNOWN } } });
  await page.click('.mb3-card[data-level="toy2"]');
  await until(() => mb().mode?.state === 'edit' && mb().st.tray);
  await lay('ramp@9,2');
  await go();
  await until(() => mb().mode.state === 'run');
  await until(() => mb().mode.state === 'edit' && mb().mode.tries === 1);
  const dots = await page.evaluate(() => mb().st.dots.length);
  assert.ok(dots > 4, 'the way the marble took');
  const [a, b] = await page.evaluate(() => { const st = mb().st, at = (x, y) => box(...st.spot(x, y).slice(0, 2)); return [at(10, 2.6), at(7, 5.6)]; });
  await (await fingers(line(a, b, 6)))();
  assert.deepEqual(await page.evaluate(() => { const [p] = mb().b.mine; return [mb().st.dots.length, p.x !== 9 || p.y !== 2]; }), [dots, true], 'the piece is somewhere else, the way is still to be seen');
  await page.click('[data-r="undo"]');
  assert.deepEqual(await page.evaluate(() => [mb().st.dots.length, mb().b.mine.length]), [0, 0], 'everything off: a fresh start');
  // the lamp waves after a miss, but the button itself stays where it is
  const where = () => page.evaluate(() => { const r = document.querySelector('[data-r="help"]').getBoundingClientRect(); return [r.x, r.y].join(); }), spots = new Set();
  await page.evaluate(() => document.querySelector('[data-r="help"]').classList.add('waving'));
  for (let k = 0; k < 8; k++) spots.add(await where()), await page.waitForTimeout(60);
  assert.equal(spots.size, 1, `the button stays: ${[...spots].join(' ')}`);
  // the lamp: which piece, roughly where, and then the place
  await page.click('[data-r="help"]');
  await until(() => said.some((t) => /^Try the .* next!$/.test(t)));
  assert.equal(await page.evaluate(() => [mb().st.ghosts.length, !!mb().st.area, mb().st.tray.list.filter((q) => q.glow).length].join()), '0,false,1');
  await page.click('[data-r="help"]');
  await until(() => said.some((t) => /somewhere in here!$/.test(t)) && !!mb().st.area);
  assert.equal(await page.evaluate(() => mb().st.ghosts.length), 0);
  await page.click('[data-r="help"]');
  await until(() => said.includes('Right here!') && mb().st.ghosts.length === 1);
  const g = await page.evaluate(() => { const q = mb().st.ghosts[0], t = mb().st.tray.list.find((o) => o.p.k === q.k); t.g.p.r = q.r || 0; return q; });
  await lay(`${g.k}@${g.x},${g.y}`);
  assert.equal(await page.evaluate(() => mb().st.ghosts.length + (mb().st.area ? 1 : 0)), 0, 'gone as soon as something is moved');
  await done();
});

test('Go with a piece still in the hand: it goes back to the shelf, and nothing is lost', async () => {
  const { page, fingers, line, until, done } = await open({ saved: { 'marble3.ana': { ...KNOWN } } });
  await page.click('.mb3-card[data-level="toy3"]');
  await until(() => mb().mode?.state === 'edit' && mb().st.tray);
  const all = await page.evaluate(() => mb().b.give.reduce((n, g) => n + g.left, 0)), a = await page.evaluate(() => shelfAt('slide')), b = await page.evaluate(() => pieceAt('slide', 4, 3, 3, 2));
  const lift = await fingers(line(a, b));
  assert.deepEqual(await page.evaluate(() => [mb().st.hands.length, mb().b.give.reduce((n, g) => n + g.left, 0)]), [1, all - 1]);
  await page.evaluate(() => mb().mode.go());
  assert.deepEqual(await page.evaluate(() => [mb().mode.state, mb().st.hands.length, mb().b.mine.length, mb().b.give.reduce((n, g) => n + g.left, 0)]), ['run', 0, 0, all]);
  await lift();
  assert.deepEqual(await page.evaluate(() => [mb().b.mine.length, mb().b.give.reduce((n, g) => n + g.left, 0)]), [0, all], 'letting go changes nothing now');
  await until(() => mb().mode.state === 'edit' && mb().mode.tries === 1);
  await done();
});

test('Fix it: a tap brings the piece, a wrong one misses, and the marbles are counted', async () => {
  const { page, tap, until, store, said, done } = await open({ saved: { 'marble3.ana': { ...KNOWN } } });
  await page.click('[data-way="fix"]');
  await until(() => mb().mode?.state === 'choose' && mb().st.tray?.list.length === 3);
  const card = (right) => page.evaluate((right) => { const m = mb().mode, i = m.Q.offers.findIndex((o, j) => !!o.right === right), q = mb().st.tray.list.find((g) => g.g.i === i); return box((q.box[0] + q.box[2]) / 2, (q.box[1] + q.box[3]) / 2); }, right);
  await tap(await card(false));
  await until(() => mb().mode.state === 'try');
  await until(() => mb().mode.state === 'choose');
  assert.equal(await page.evaluate(() => mb().st.tray.list.filter((q) => !q.gone).length), 2, 'that one is out');
  await tap(await card(true));
  await until(() => mb().mode.state === 'number' && document.querySelectorAll('[data-num]').length === 10);
  assert.ok((await said()).some((t) => /You fixed it/.test(t)));
  assert.deepEqual((await store('marble3.ana')).fix, { fix1: 1 });
  await page.evaluate(() => { const st = mb().st, f = st.frame; window.counts = new Set(); st.frame = function (...a) { window.counts.add(st.parts.find((p) => p.k === 'cup').count); return f.apply(this, a); }; });
  await page.click('[data-num="4"]');
  await until(() => mb().mode.state === 'number' && mb().mode.count === 4);
  const heard = (await said()).join(' | ').toLowerCase();
  for (const n of ['one', 'two', 'three', 'four']) assert.ok(new RegExp(`\\| ${n} \\|`).test(heard), `${n}: ${heard}`);
  await until(() => said.some((t) => /^Can you find the \d+\?$/.test(t)) && document.querySelectorAll('[data-num]').length === 10);
  assert.deepEqual(await page.evaluate(() => [...window.counts]), [0, 1, 2, 3, 4], 'the bucket counts along');
  await page.click('[data-fix="next"]');
  await until(() => mb().mode.state === 'choose' && mb().mode.F.n === 1);
  // nobody taps: first a word, and then it shows the piece
  await until(() => mb().st.tray.list.some((q) => q.glow));
  assert.ok((await said()).some((t) => /fits into the gap\? Tap it/.test(t)));
  await done();
});

test('Dino drop: every finger drops marbles, all four dinosaurs do their thing, and nothing goes wrong', async () => {
  const { page, fingers, until, said, done } = await open({ saved: { 'marble3.ana': { ...KNOWN } } });
  await page.click('[data-way="dino"]');
  const names = [];
  for (let i = 0; i < 4; i++) {
    await until((n) => mb().mode?.scene && (!n.length || mb().mode.scene.id !== n[n.length - 1]), names);
    const id = await page.evaluate(() => mb().mode.scene.id);
    names.push(id);
    const top = await page.evaluate(() => [2, 5, 8, 11].map((x) => box(...mb().st.spot(x, 1).slice(0, 2))));
    await page.evaluate(() => { const q = mb().mode.q, drop = q.drop; window.drops = 0; q.drop = (...a) => { window.drops++; return drop(...a); }; });
    const lift = await fingers(...top.map((p) => [p]));
    await until(() => window.drops >= 12); // (four fingers that stay)
    await lift();
    // once more, right on the dinosaur, and long enough for it to do something
    const body = await page.evaluate(() => { const m = mb().mode; for (let y = 7; y > 2; y -= 0.5) for (let x = 2; x < 13; x += 0.5) if (m.scene.body(x, y)) return box(...mb().st.spot(x, y).slice(0, 2)); return null; });
    assert.ok(body, id);
    const lift2 = await fingers([body]);
    await page.evaluate(() => { window.t0 = mb().T; });
    await until(() => mb().T > window.t0 + 6);
    await lift2();
    assert.ok(await page.evaluate(() => mb().mode.q.m.marbles.length < 60 && mb().mode.q.flowers.length <= 20), 'never too many');
    await page.click('[data-dino="next"]');
  }
  assert.equal(new Set(names).size, 4);
  assert.ok((await said()).some((t) => /Stegosaurus/.test(t)));
  // nobody there: a marble comes by itself
  await until(() => mb().mode.q.m.marbles.length + mb().mode.q.flowers.length > 0);
  await done();
});

test('Keep it rolling: a finger closes the gap, the marble goes on, and in the end the metres are kept', async () => {
  const { page, fingers, line, until, store, done } = await open({ saved: { 'marble3.ana': { ...KNOWN, way: 'wait', best: { wait: 12 } } } });
  await page.click('[data-way="roll"]');
  await until(() => /12/.test(document.querySelector('[data-r="list"] ol')?.textContent));
  await page.click('[data-tower="new"]');
  await until(() => mb().mode?.state === 'run' && mb().mode.bench2?.st?.tray?.list.length === 3 && mb().mode.tower.site);
  // the right piece, turned the right way, dragged into the gap
  const at = await page.evaluate(() => { const m = mb().mode, s = m.tower.site, p = s.best, q = m.bench2.st.tray.list.find((o) => o.p.k === p.k); q.g.p.r = p.r || 0; const K = { ramp: [2, 1], long: [4, 1], slide: [3, 2], curve: [2, 2], belt: [3, 1], tramp: [2, 1], fan: [1, 1], bell: [1, 1], rocket: [2, 2], funnel: [3, 1], magnet: [1, 1], lift: [1, 4], jelly: [2, 1], wall: [1, 1], domino: [4, 1], loop: [3, 3], button: [1, 1] }[p.k], st = mb().st; return { a: box((q.box[0] + q.box[2]) / 2, (q.box[1] + q.box[3]) / 2), b: box(...st.spot(p.x + K[0] / 2, p.y + K[1] / 2 + 58 / st.view.px).slice(0, 2)), i: s.i }; });
  await (await fingers(line(at.a, at.b, 7)))();
  await until((i) => mb().mode.tower.list[i].ok, at.i);
  assert.equal(await page.locator('.mb3-flag.me').count(), 1);
  // a robot does the next ones, past the old best; then nobody does anything any more
  await page.evaluate(() => { const go = () => { const m = mb().mode; if (m?.state !== 'run' || m.tower.at >= 5) { if (m?.tower) m.tower.way = { ...m.tower.way, waits: false }; return; } const t = m.tower, s = t.site; if (s && !m.bench2.held.size) t.put({ ...s.sb }, s); setTimeout(go, 30); }; go(); });
  await until(() => mb().mode.state === 'end');
  const s = await store('marble3.ana'), m = await page.evaluate(() => mb().mode.tower.metres);
  assert.ok(m >= 30 && s.best.wait === m, `${m} ${JSON.stringify(s.best)}`);
  assert.match(await page.locator('.mb3-end').textContent(), /A new best!/);
  await page.click('[data-do="towers"]');
  assert.ok(await page.locator('[data-tower="day"]').isVisible());
  await done();
});

test('building: pieces, bricks and the friend; again and again; and a puzzle for Leo, who solves it', async () => {
  const { page, ctx, lay, tap, until, go, store, said, hop, done } = await open({ saved: { 'marble3.ana': { ...KNOWN } } });
  await page.click('[data-way="build"]');
  await page.click('[data-b="new"]');
  await until(() => mb().mode?.state === 'edit' && mb().st.tray?.list.length);
  const kinds = () => page.evaluate(() => mb().b.mine.map((p) => p.k).sort().join());
  assert.match(await kinds(), /start/);
  // from the shelf: a ramp, and bricks from another group
  const n0 = await page.evaluate(() => mb().b.mine.length);
  const groups = await page.evaluate(() => [...document.querySelectorAll('[data-b^="group:"]')].map((q) => q.dataset.b));
  assert.ok(groups.length >= 4, groups.join());
  for (const g of groups) { await page.click(`[data-b="${g}"]`); if (await page.evaluate(() => mb().st.tray.list.some((q) => q.p.k === 'wall'))) break; }
  await lay('wall@11,2');
  await until((n) => mb().b.mine.length === n + 1, n0);
  await page.click('.mb3-friend');
  await until((n) => mb().b.mine.length > n + 1 || said.some((t) => /It works!/.test(t)), n0);
  await page.click('[data-b="redo"], [data-r="undo"]');
  // a machine that works, laid by the test
  await page.evaluate(async () => { const { parse } = await import('./marble3-text.js'), m = mb(); m.b.set({ mine: parse('start=ppp@3,0 cup#0@1,7 long@3,6< long@2,5 wall@10,7'), many: true }); m.b.ev('put', m.b.mine[2]); });
  await go();
  await until(() => mb().mode.state === 'run');
  await until(() => said.some((t) => /home!|got there!|It works!/.test(t)) && mb().mode.state === 'edit');
  // again and again: it starts anew by itself
  await page.click('[data-b="more"]'); await page.click('[data-b="loop"]'); await page.click('[data-b="edit"]');
  await page.evaluate(() => { window.goes = 0; const st = mb().st, go = st.go.bind(st); st.go = (...a) => { window.goes++; return go(...a); }; });
  await go();
  await until(() => window.goes >= 3);
  await go();
  await until(() => mb().mode.state === 'edit');
  // a puzzle: the two ramps have to be found
  await page.click('[data-b="more"]');
  await page.fill('[data-r="name"]', 'Ana’s zigzag'); await page.locator('[data-r="name"]').blur();
  await page.click('[data-b="puzzle"]');
  await until(() => mb().mode.state === 'pick');
  for (const [x, y] of [[5, 6.5], [4, 5.5]]) await tap(await page.evaluate(([x, y]) => box(...mb().st.spot(x, y).slice(0, 2)), [x, y]));
  assert.equal(await page.evaluate(() => mb().mode.out.length), 2);
  await go();
  await until(() => mb().mode.L && mb().mode.state === 'edit');
  assert.equal(await page.evaluate(() => mb().b.mine.length), 0, 'first Ana has to solve it');
  await page.evaluate(() => { const b = mb().b; b.put({ k: 'long', x: 3, y: 6, r: 1 }); b.put({ k: 'long', x: 2, y: 5, r: 0 }); });
  await go();
  await until(() => !!document.querySelector('[data-r="endScreen"]:not(.hidden) [data-b="give"]'));
  await page.click('[data-b="give"]');
  const rec = await page.evaluate(() => { const k = Object.keys(localStorage).find((q) => /live\..*marblemade3$/.test(q)); return JSON.parse(localStorage.getItem(k)); }), id = Object.keys(rec)[0];
  assert.deepEqual([rec[id].kind, rec[id].by, rec[id].name, rec[id].give, rec[id].crown], ['puzzle', 'ana', 'Ana’s zigzag', 'long long', 2]);
  assert.equal(Object.values((await store('marble3.ana')).builds).filter((b) => !b.gone).length, 1);
  // Leo, on the same iPad
  const p2 = await ctx.newPage();
  p2.setDefaultTimeout(+process.env.WAIT || 60000);
  await p2.goto(hop('game/marble').replace('/ana/', '/leo/'));
  await p2.waitForFunction(() => document.querySelector('.mb3')?.marble);
  await p2.click('[data-way="build"]');
  await p2.waitForSelector('[data-b^="solve:"]');
  await p2.click('[data-b^="solve:"]');
  await p2.waitForFunction(() => document.querySelector('.mb3').marble.mode?.state === 'edit');
  await p2.evaluate(() => { const b = document.querySelector('.mb3').marble.b; b.put({ k: 'long', x: 3, y: 6, r: 1 }); b.put({ k: 'long', x: 2, y: 5, r: 0 }); });
  await p2.click('.mb3-go', { force: true });
  await p2.waitForFunction(() => !document.querySelector('[data-r="endScreen"]').classList.contains('hidden'));
  const got = await p2.evaluate(() => { const k = Object.keys(localStorage).find((q) => /live\..*marblemade3$/.test(q)); return Object.values(JSON.parse(localStorage.getItem(k)))[0].got; });
  assert.ok(got.leo >= 2, JSON.stringify(got));
  await p2.close();
  await done();
});

test('two on one iPad: each builds one half, both at the same time', async () => {
  const { page, fingers, line, until, go, store, said, done } = await open({ size: [1080, 760], saved: { 'marble3.ana': { ...KNOWN } } });
  await page.click('[data-way="two"]');
  await page.click('[data-p="play"]', { force: true });
  await until(() => mb().mode?.state === 'edit' && mb().mode.Q && mb().st.tray);
  // both drag at once: each to the own half
  const plan = await page.evaluate(() => mb().mode.Q.best.map((l) => l.map((p) => ({ k: p.k, x: p.x, y: p.y, r: p.r || 0 }))));
  assert.ok(plan.every((l) => l.length >= 1), JSON.stringify(plan));
  const ends = await page.evaluate((plan) => { const K = { ramp: [2, 1], long: [4, 1], slide: [3, 2], curve: [2, 2], belt: [3, 1], tramp: [2, 1], fan: [1, 1], bell: [1, 1], rocket: [2, 2], funnel: [3, 1], magnet: [1, 1], lift: [1, 4], loop: [3, 3] }; return plan.map((l, i) => { const p = l[0], q = mb().st.tray.list.find((o) => o.p.k === p.k && o.g.zone === i); q.g.p.r = p.r; return [box((q.box[0] + q.box[2]) / 2, (q.box[1] + q.box[3]) / 2), pieceAt(p.k, p.x, p.y, ...K[p.k])]; }); }, plan);
  await (await fingers(...ends.map(([a, b]) => line(a, b, 8))))();
  assert.deepEqual(await page.evaluate(() => mb().b.mine.map((p) => `${p.k}@${p.x},${p.y}`).sort()), plan.map((l) => `${l[0].k}@${l[0].x},${l[0].y}`).sort());
  await page.evaluate((plan) => plan.forEach((l, i) => l.slice(1).forEach((p) => mb().b.put({ ...p, zone: i }))), plan);
  await go();
  await until(() => mb().mode.state === 'end');
  assert.deepEqual(Object.keys((await store('marble3.ana')).two).length, 1);
  assert.ok((await said()).some((t) => /together/i.test(t)));
  await done();
});

test('my marble: what is won can be rolled, and the rest says how many stars it takes', async () => {
  const { page, store, said, done } = await open({ saved: { 'marble3.ana': { ...KNOWN, s: { toy1: 31, toy2: 31 } }, 'marble.ana': { done: { a: 4, b: 4 }, builds: { x: { name: 'Old one', at: 3, pieces: [] } } } } });
  await page.click('[data-do="balls"]');
  await page.click('[data-ball="fox"]');
  assert.equal((await store('marble3.ana')).ball, 'fox', 'fourteen stars: old and new');
  await page.click('[data-ball="gold"]');
  assert.equal((await store('marble3.ana')).ball, 'fox');
  assert.ok((await said()).some((t) => /Gold! \d+ more stars/.test(t)));
  await page.click('[data-r="ballScreen"] [data-do="menu"]');
  // the first Marble Run is still there, with the old machine
  assert.match(await page.locator('.mb3-more').textContent(), /Old favourites.*1 old machine/);
  await page.click('.mb3-more a');
  await page.waitForFunction(() => /marbleold/.test(location.hash) && !document.querySelector('.mb3') && document.querySelectorAll('.mr-lv').length === 24);
  await done();
});

test('on an upright iPad and on a phone everything fits', async () => {
  for (const size of [[768, 1024], [844, 390]]) {
    const { page, until, done } = await open({ size, saved: { 'marble3.ana': { ...KNOWN } } });
    await page.click('[data-tab="factory"]');
    await page.click('.mb3-card[data-level="factory6"]');
    await until(() => mb().mode?.state === 'edit' && mb().st.tray?.list.length);
    const q = await page.evaluate(() => { const r = document.querySelector('.mb3-pad').getBoundingClientRect(), go = document.querySelector('.mb3-go').getBoundingClientRect(), st = mb().st; return { w: r.width, h: r.height, tray: st.tray.list.map((o) => o.box), corners: [[0, 0], [12, 0], [0, 8], [12, 8]].map(([x, y]) => st.spot(x, y)), go: [go.left - r.left, go.top - r.top, go.right - r.left, go.bottom - r.top], px: st.view.px }; });
    for (const [x, y] of q.corners) assert.ok(x > 0 && x < q.w && y > 0 && y < q.h, `${size}: the board`);
    for (const [a, b, c, d] of q.tray) { assert.ok(a >= -4 && c <= q.w + 4 && d <= q.h + 14 && b > 0, `${size}: the shelf ${[a, b, c, d]}`); assert.ok(c - a >= 40 && d - b >= 40, `${size}: big enough for a finger`); assert.ok(c <= q.go[0] + 8 || a >= q.go[2] - 8 || d <= q.go[1] + 8 || b >= q.go[3] - 8, `${size}: not under Go: ${[a, b, c, d]} ${q.go}`); }
    assert.ok(q.px > 26, `${size}: a square is ${q.px} px`);
    await done();
  }
});

test('a device without 3D gets the first Marble Run', async () => {
  const { page, done } = await open({ flat: true });
  await page.waitForSelector('.mr-lv');
  assert.equal(await page.locator('.mr-lv').count(), 24);
  assert.equal(await page.locator('.mb3').count(), 0);
  await done();
});
