// 🖍️ Draw & guess (drawing.js): things built in parts, one big picture, awards, out loud, and the drawing chain. Each child on their own iPad (drawing-pads.mjs).
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { room } from './drawing-pads.mjs';
import { DG_WORDS, clueOf, wordOf } from '../drawing-words.js';
import { KINDS, PART_H, SCENES, ideaFor, nameOf, robotPart, sceneFor, surprise } from '../drawing-parts.js';
import { GIFTS, awards, giftsFor } from '../drawing-prizes.js';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));
const THREE = ['ana', 'leo', 'mia'], CIRCLE = Array.from({ length: 13 }, (_, i) => [0.5 + Math.cos((i / 12) * 6.283) * 0.2, 0.5 + Math.sin((i / 12) * 6.283) * 0.25]);
const wait = (g, ms) => g.any().waitForTimeout(ms);
const play = (name, o, f) => test(name, async () => { const g = await room(browser, site, o); try { await f(g); assert.deepEqual(g.errors, []); } finally { await g.close(); } });
const pickAndDraw = async (g) => { const d = await g.drawer(); await g.pads[d].click('[data-pick]'); await g.phase('draw'); await g.line(d, CIRCLE); return [d, (await g.rec()).word]; };

const n = (w) => DG_WORDS.findIndex((x) => x[0] === w), line = (c, r, w = 16) => ({ c, w, p: Array.from({ length: 60 }, (_, i) => Math.round(i % 2 ? 375 + Math.sin(i / 9.4) * r : 500 + Math.cos(i / 9.4) * r)) }), stamp = (s) => ({ s, w: 16, p: [500, 300] });
test('awards say what is really in the picture, and everybody gets a different one', () => {
  const pics = { a: [line('#a855f7', 250), stamp('eye'), stamp('eye'), stamp('eye'), stamp('eye')], b: [line('#1f2937', 40)], c: [line('rainbow', 200), line('#22c55e', 90)], d: [line('#3b82f6', 360), { f: 1, c: '#3b82f6', p: [500, 375] }] };
  const won = awards(pics, n('snail'), 'x');
  assert.deepEqual(won, awards(pics, n('snail'), 'x'), 'the same on every iPad');
  assert.equal(new Set(Object.values(won).map((w) => w.title)).size, 4);
  assert.deepEqual([won.a.title, won.a.why], ['Most googly-eyed snail', '4 eyes and lots of purple']);
  assert.match(won.c.why, /rainbow/);
  assert.match(won.d.why, /blue/);
  // the one with fewer eyes never gets the "most"
  for (let i = 0; i < 40; i++) { const w = awards({ a: [line('#ef4444', 200), stamp('eye')], b: [line('#ef4444', 200), stamp('eye'), stamp('eye'), stamp('eye')] }, n('cat'), i); assert.doesNotMatch(w.a.title, /googly/); }
  for (const k of [1, 2, 3, 6]) { const w = awards(Object.fromEntries(Array.from({ length: k }, (_, i) => [`k${i}`, [line('#ef4444', 200)]])), n('cat'), 's'); assert.equal(Object.keys(w).length, k); for (const x of Object.values(w)) assert.ok(x.em && x.title && x.why); }
  assert.match(awards({ a: [], b: [line('#ef4444', 200)] }, n('cat'), 1).a.title, /Invisible cat/);
  assert.equal(new Set(giftsFor('q')).size, 6);
  assert.ok(giftsFor('q').every((g) => GIFTS[g]));
});
test('things to build: three parts each, that join; scenes and clues for everything', () => {
  for (const [id, K] of Object.entries(KINDS)) {
    assert.match(nameOf(id, 'x'), /^The [A-Z]/);
    for (let q = 0; q < 3; q++) for (const sh of K.shapes[q]) {
      const ends = sh.line.flatMap((p) => p.flatMap((v, i) => (i % 2 ? [] : [[v, p[i + 1]]]))), on = (x, y) => ends.some(([a, b]) => a === x && b === y);
      for (const [x, y] of ends) assert.ok(x > 0 && x < 1000 && y >= 0 && y <= PART_H, `${id} ${q}: ${x},${y}`);
      if (q < 2) for (const x of K.joins[q]) assert.ok(on(x, PART_H), `${id} ${q} joins at the bottom`);
      if (q) for (const x of K.joins[q - 1]) assert.ok(on(x, 0), `${id} ${q} joins at the top`);
    }
    for (let q = 0; q < 3; q++) assert.ok(robotPart(id, q, 's').length > 1);
  }
  assert.ok(new Set(Array.from({ length: 60 }, (_, i) => surprise(i))).size === Object.keys(KINDS).length);
  for (const sc of Object.keys(SCENES)) { assert.equal(new Set([0, 1, 2, 3].map((i) => ideaFor(sc, 'x', i))).size, 4); for (let i = 0; i < 8; i++) assert.ok(wordOf(ideaFor(sc, 'x', i))[0]); }
  assert.ok(!['sea', 'farm'].includes(sceneFor('x', ['sea', 'farm'])));
  for (let w = 0; w < DG_WORDS.length; w++) { assert.ok(clueOf(w).length > 5); assert.ok(!new RegExp(`\\b${DG_WORDS[w][0].replace('.', '\\.')}\\b`, 'i').test(clueOf(w)), `${DG_WORDS[w][0]}: ${clueOf(w)}`); }
});

describe('on several iPads', { concurrency: 2 }, () => {
play('say it out loud: no cards to tap, a clue half way, and the one who draws says who got it', { kids: THREE, start: 'loud', ms: { LOUD_MS: 5000 } }, async (g) => {
  const [, w] = await pickAndDraw(g);
  await g.pads.leo.waitForSelector('.dw-big');
  assert.equal(await g.pads.leo.locator('[data-guess], [data-gotit]').count(), 0);
  assert.doesNotMatch(await g.text('leo', '.dw-top'), new RegExp(`Draw ${DG_WORDS[w][0]}`));
  await g.pads.leo.waitForSelector('.dw-task.clue');
  assert.ok((await g.said('leo')).includes(`Here is a clue. ${clueOf(w)}`));
  assert.equal(await g.pads.ana.locator('.dw-task.clue').count(), 0);
  await g.pads.ana.click('[data-gotit="mia"]');
  const r = await g.phase('reveal');
  assert.deepEqual([r.scores.ana, r.scores.mia, r.scores.leo || 0], [2, 3, 0]);
  await g.pads.leo.click('[data-next]');
  await g.phase('pick', { round: 1 });
  await pickAndDraw(g);
  await g.phase('reveal'); // (nobody got it: the time runs out)
  assert.equal((await g.rec()).scores.leo || 0, 0);
});

play('everybody draws: then each gives the others an award, and hears theirs', { kids: THREE, start: 'all' }, async (g) => {
  for (const id of THREE) { await g.line(id, CIRCLE); await g.pads[id].click('[data-hand]'); }
  await g.phase('show');
  for (const id of ['ana', 'leo']) for (let i = 0; i < 2; i++) { await g.pads[id].waitForFunction((i) => document.querySelectorAll('.dw-gifts i').length >= 0 && document.querySelector('[data-gift]'), i); await g.pads[id].locator('[data-gift]').nth(i).click(); await wait(g, 150); }
  assert.equal(await g.pads.ana.locator('[data-gift]').count(), 0);
  assert.match(await g.text('ana', '.dw-give'), /Waiting for Mia/);
  assert.match(await g.text('mia', '[data-pic="mia"]'), /🎁 from Ana/, 'a surprise until all have given');
  await g.leave('mia'); // nobody waits for her
  await g.pads.ana.waitForSelector('.dw-give .btn[data-another]');
  const r = await g.rec();
  assert.equal(Object.keys(r.gifts).length, 4);
  assert.match(await g.text('leo', '[data-pic="mia"]'), new RegExp(GIFTS[r.gifts['0-ana-mia']][1]));
  await g.pads.leo.waitForFunction(() => SAID.some((s) => /Ana says Mia/.test(s)));
  await g.pads.leo.click('.dw-give .btn[data-another]');
  const next = await g.phase('make', { round: 1 });
  assert.equal(Object.keys(next.gifts || {}).length, 0);
});

const big = (kids) => play(`one big picture with ${kids.length}: a piece each, side by side`, { kids, start: 'big' }, async (g) => {
  const ideas = await g.all((p) => p.evaluate(() => document.querySelector('.dw-task b').textContent));
  assert.equal(new Set(ideas).size, kids.length, 'something else for each');
  const px = (id, x, y) => g.pads[id].evaluate(([x, y]) => { const c = document.querySelector('.dw-pad .dw-cv'); return [...c.getContext('2d').getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data].join(); }, [x, y]);
  await g.line('ana', [...CIRCLE, CIRCLE[0]]);
  await g.pads.ana.click('[data-ink="3"]');
  await g.pads.ana.click('[data-tool="fill"]');
  await g.line('ana', [[0.5, 0.5]]);
  assert.equal(await px('ana', 0.5, 0.5), '250,204,21,255', 'a true yellow');
  assert.equal(await px('ana', 0.05, 0.05), '0,0,0,0', 'the scene shows around it');
  await g.pads.ana.click('[data-tool="rub"]');
  await g.line('ana', [[0.48, 0.5], [0.52, 0.5]]);
  assert.equal((await px('ana', 0.5, 0.5)).split(',')[3], '0', 'and where it is rubbed out');
  for (const id of kids) { if (id !== 'ana') await g.line(id, CIRCLE); await g.pads[id].click('[data-hand]'); }
  const r = await g.phase('show');
  await g.pads.leo.waitForSelector('.dw-strip');
  assert.equal(await g.pads.leo.locator('.dw-strip .p').count(), kids.length);
  await g.pads.leo.click('[data-another]');
  assert.notEqual((await g.phase('make', { round: 1 })).scene, r.scene);
});
big(['ana', 'leo']);
big(THREE);

const chain = (kids) => play(`drawing chain with ${kids.length}: draw, guess, draw`, { kids, level: { ana: 1, leo: 2, mia: 3 }, start: 'chain' }, async (g) => {
  const steps = kids.length > 3 ? 4 : 3, last = {};
  await g.pads.ana.click('[data-roll]'); // (something else to draw)
  for (let part = 0; part < steps; part++) {
    await g.phase('make', { part });
    await wait(g, 300);
    for (const id of kids) {
      if (part % 2) { const b = g.pads[id].locator('[data-chose]'); assert.equal(await b.count(), { ana: 3, leo: 4, mia: 8 }[id] || 4); last[id] = (await g.pads[id].evaluate(() => document.querySelector('[data-chose] b').textContent)); await b.first().click(); } else { await g.line(id, CIRCLE); await g.pads[id].click('[data-hand]'); }
    }
  }
  const r = await g.phase('show');
  assert.equal(Object.keys(r.pics).length, kids.length * (steps + 1), 'every drawing, every guess, and the words they started with');
  await g.pads.leo.waitForSelector('.dw-chain');
  const rows = await g.pads.leo.evaluate(() => [...document.querySelectorAll('.dw-chain')].map((c) => [...c.querySelectorAll('.dw-link')].map((l) => l.textContent)));
  assert.equal(rows.length, kids.length);
  for (const row of rows) { assert.equal(row.length, steps + 1); assert.ok(!row.join().includes('Robot')); assert.equal(new Set(row.slice(1).map((t) => t.match(/Ana|Leo|Mia|Zoe/)?.[0])).size, Math.min(steps, kids.length), row.join(' | ')); }
  for (const id of kids) assert.ok(rows.some((q) => q[steps > 3 ? 4 : 2].includes(last[id])), 'what was guessed');
});
chain(['ana', 'leo']);
chain(THREE);
chain(['ana', 'leo', 'mia', 'zoe']);

play('drawing chain: one leaves, and the time runs out on another: it still gets to the end', { kids: THREE, start: 'chain', ms: { CHAIN_MS: 4000, CHOOSE_MS: 2500 } }, async (g) => {
  await g.leave('mia');
  await g.line('ana', CIRCLE);
  await g.pads.ana.click('[data-hand]');
  const r = await g.phase('show');
  assert.ok(Object.keys(r.pics).length >= 6);
  await g.pads.ana.waitForSelector('.dw-chain');
  assert.equal(await g.pads.ana.locator('.dw-chain').count(), 3);
  assert.match(await g.text('ana', '.dw-chains'), /Robot/);
});

play('on a phone: the big buttons are on the screen, nothing sticks out', { kids: THREE, size: [390, 760], start: 'loud' }, async (g) => {
  const on = async (id, sel) => { const b = await g.pads[id].locator(sel).first().boundingBox(); assert.ok(b.y + b.height <= 760, `${sel} ends at ${Math.round(b.y + b.height)}`); assert.ok(b.x >= 0 && b.x + b.width <= 390, sel); };
  await pickAndDraw(g);
  await g.pads.ana.click('[data-tool="stamp"]');
  await on('ana', '[data-gotit="mia"]');
  await g.pads.ana.click('[data-gotit="mia"]');
  await g.phase('reveal');
  await on('leo', '[data-next]');
  await g.pads.leo.click('[data-new]');
  await g.pads.leo.click('[data-stop]');
  await g.pads.ana.click('[data-mode="all"]');
  await g.phase('make');
  await g.pads.ana.click('[data-tool="stamp"]');
  await on('ana', '[data-hand]');
  for (const id of THREE) { await g.line(id, CIRCLE); await g.pads[id].click('[data-hand]'); }
  await g.phase('show');
  await wait(g, 400);
  for (const id of THREE) { await on(id, '[data-gift]:last-child'); assert.ok(await g.pads[id].evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
});
});
