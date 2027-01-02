// 🖍️ Draw & guess (drawing.js) with two, three and four children, each on their own iPad (drawing-pads.mjs).
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { serve } from './server.mjs';
import { room } from './drawing-pads.mjs';
import { DG_WORDS, LEVELS, aWord, choicesFor, creatureName, offerFor, promptFor } from '../drawing-words.js';

let chromium, site, browser;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
before(async () => ((site = await serve()), (browser = await chromium.launch())));
after(async () => (await browser?.close(), site?.close()));
const THREE = ['ana', 'leo', 'mia'], CIRCLE = Array.from({ length: 13 }, (_, i) => [0.5 + Math.cos((i / 12) * 6.283) * 0.2, 0.5 + Math.sin((i / 12) * 6.283) * 0.25]);
const wait = (g, ms) => g.any().waitForTimeout(ms);
const play = (name, o, f) => test(name, async () => { const g = await room(browser, site, o); try { await f(g); assert.deepEqual(g.errors, []); } finally { await g.close(); } });
const pickAndDraw = async (g) => { const d = await g.drawer(); await g.pads[d].click('[data-pick]'); await g.phase('draw'); await g.line(d, CIRCLE); return [d, (await g.rec()).word]; };

test('words: every one has a picture, a family and a difficulty, and comes once', () => {
  assert.ok(DG_WORDS.length > 200);
  assert.equal(new Set(DG_WORDS.map((w) => w[0])).size, DG_WORDS.length);
  for (const [name, pic, fam, hard] of DG_WORDS) assert.ok(name && pic && fam && [1, 2, 3].includes(hard), name);
  assert.equal(aWord(DG_WORDS.findIndex((w) => w[0] === 'octopus')), 'an octopus');
  assert.match(creatureName('x'), /^The [A-Z]\w+$/);
});
test('choices: 3 that are nothing alike, 4, or 8 that belong together; the same every time', () => {
  for (let w = 0; w < DG_WORDS.length; w++) for (const [level, n] of [[1, 3], [2, 4], [3, 8]]) {
    const c = choicesFor(w, level, 'g/1/ana');
    assert.equal(new Set(c).size, n);
    assert.ok(c.includes(w));
    assert.deepEqual(c, choicesFor(w, level, 'g/1/ana'));
    if (level === 1) assert.equal(new Set(c.map((x) => DG_WORDS[x][2])).size, 3, 'three different families');
    if (level === 3) assert.ok(c.filter((x) => DG_WORDS[x][2] === DG_WORDS[w][2]).length >= 5, DG_WORDS[w][0]);
  }
  for (const level of Object.keys(LEVELS).map(Number)) for (let i = 0; i < 50; i++) { const o = offerFor(level, i, [1, 2, 3]); assert.equal(o.length, 3); assert.ok(!o.some((x) => [1, 2, 3].includes(x))); if (level === 1) assert.ok(o.every((x) => DG_WORDS[x][3] === 1)); }
  assert.ok(promptFor('a', []).word >= 0);
});

describe('on several iPads', { concurrency: 2 }, () => {
const whole = (kids, rounds) => play(`draw & guess with ${kids.length}: a whole game`, { kids, level: { ana: 1, leo: 2, mia: 3 }, start: 'guess' }, async (g) => {
  const drew = [];
  for (let i = 0; i < rounds; i++) {
    await g.phase('pick', { round: i });
    const [d, w] = await pickAndDraw(g), others = kids.filter((k) => k !== d);
    drew.push(d);
    for (const o of others) {
      await g.pads[o].waitForSelector('[data-guess]');
      assert.equal(await g.pads[o].locator('[data-guess]').count(), { ana: 3, leo: 4, mia: 8 }[o] || 4);
      if (o === 'ana') { await g.pads.ana.waitForFunction(() => /^Is it .* or /.test(SAID.at(-1))); }
      await g.pads[o].click(`[data-guess="${w}"]`);
    }
    await g.phase('reveal');
    if (!i) assert.equal((await g.rec()).scores[d], Math.min(2, others.length));
    // everybody taps Next at once: still one step
    await g.all((p) => p.evaluate(() => document.querySelector('[data-next]')?.click()));
  }
  await g.phase('done');
  for (const k of kids) assert.equal(drew.filter((d) => d === k).length, rounds / kids.length, 'everybody draws as often');
  assert.match(await g.text(kids[0]), /Play again/);
});
whole(['ana', 'leo'], 4);
whole(THREE, 6);
whole(['ana', 'leo', 'mia', 'zoe'], 4);

play('a slow tap on an answer is never lost while the picture grows', { start: 'guess' }, async (g) => {
  const [d] = await pickAndDraw(g), p = g.pads.leo;
  assert.equal(d, 'ana');
  await p.waitForSelector('[data-guess]');
  await p.evaluate(() => { window.HIT = 0; window.CARD = document.querySelector('[data-guess]'); document.addEventListener('click', (e) => { if (e.target.closest('[data-guess]')) HIT++; e.stopImmediatePropagation(); }, true); });
  const draw = g.pads.ana.evaluate(async () => { // (a line every 200 ms, sent each time)
    const cv = document.querySelector('.dw-pad .dw-cv'), b = cv.getBoundingClientRect(), ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: b.x + x, clientY: b.y + y, bubbles: true }));
    for (let i = 0; i < 30; i++) { ev('pointerdown', 20 + i * 5, 20); ev('pointermove', 40 + i * 5, 90); ev('pointerup', 40 + i * 5, 90); await new Promise((r) => setTimeout(r, 200)); }
  });
  const b = await p.locator('[data-guess]').first().boundingBox();
  for (let i = 0; i < 16; i++) { await p.mouse.move(b.x + 20, b.y + 20); await p.mouse.down(); await p.waitForTimeout(250); await p.mouse.up(); await p.waitForTimeout(60); }
  await draw;
  assert.equal(await p.evaluate(() => HIT), 16);
  assert.ok(await p.evaluate(() => CARD.isConnected), 'the same button all along');
  assert.ok(Object.keys((await g.rec()).strokes).length > 20, 'while lines kept coming');
});

play('a third child who comes late joins in, guesses this picture and gets a turn', { kids: THREE, open: ['ana', 'leo'], start: 'guess' }, async (g) => {
  const [, w] = await pickAndDraw(g);
  await g.enter('mia');
  assert.match(await g.text('mia'), /Ana and Leo are playing.*Join in!/);
  assert.equal(await g.pads.mia.locator('[data-guess]').count(), 0);
  await g.pads.mia.click('[data-join]');
  await g.pads.mia.waitForSelector('[data-guess]');
  await g.pads.leo.click(`[data-guess="${w}"]`);
  await wait(g, 1200);
  assert.equal((await g.rec()).phase, 'draw', 'and is waited for');
  await g.pads.mia.click(`[data-guess="${w}"]`);
  const r = await g.phase('reveal');
  assert.deepEqual(r.players, THREE);
  assert.equal(r.order.at(-1), 'mia');
  assert.equal(r.scores.mia, 2);
});

play('nobody waits for a child who left: not for a guess, not for a turn', { kids: THREE, start: 'guess' }, async (g) => {
  const [, w] = await pickAndDraw(g);
  await g.leave('mia');
  await g.pads.leo.click(`[data-guess="${w}"]`);
  const t = Date.now();
  await g.phase('reveal');
  assert.ok(Date.now() - t < 3000, `${Date.now() - t} ms`);
  await g.pads.leo.click('[data-next]');
  await g.phase('pick', { round: 1 });
  await g.leave('leo'); // whose turn it is; Mia, next, is gone too: on to Ana's second turn
  const r = await g.phase('pick', { round: 3 });
  assert.equal(r.order[3], 'ana');
  assert.match(await g.text('ana'), /Leo and Mia went away.*stop here/);
  await g.enter('leo'); // and back again
  await wait(g, 900);
  assert.equal((await g.rec()).gone.leo, 0);
  assert.doesNotMatch(await g.text('ana', '.dw-alone'), /Leo/);
});

play('an iPad that was put down without a goodbye is not waited for either', { kids: THREE, start: 'guess', quick: true }, async (g) => {
  const [, w] = await pickAndDraw(g);
  await g.pads.mia.close();
  await g.pads.leo.click(`[data-guess="${w}"]`);
  await wait(g, 1000);
  assert.equal((await g.rec()).phase, 'draw');
  await g.phase('reveal');
});

play('New game asks first, and Show the answer takes two taps', { start: 'guess' }, async (g) => {
  await pickAndDraw(g);
  await g.pads.leo.click('[data-new]');
  assert.match(await g.text('leo', '.dw-foot'), /Stop this game for everyone\?/);
  assert.equal((await g.rec()).phase, 'draw');
  await g.pads.leo.click('[data-keep]');
  await g.pads.ana.click('[data-answer]');
  await wait(g, 300);
  assert.equal((await g.rec()).phase, 'draw');
  await g.pads.ana.click('[data-answer]');
  await g.phase('reveal');
  await g.pads.leo.click('[data-new]');
  await g.pads.leo.click('[data-stop]');
  await g.pads.ana.waitForSelector('[data-mode="all"]');
});

play('the picture looks the same on both iPads: lines, bucket, rainbow, stamps, undo, start again', { start: 'guess' }, async (g) => {
  await g.pads.ana.click('[data-pick]');
  await g.phase('draw');
  const p = g.pads.ana, at = (id, x, y) => g.pads[id].evaluate(([x, y]) => { const c = document.querySelector('.dw-cv'); return [...c.getContext('2d').getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data].slice(0, 3).join(); }, [x, y]);
  const same = async () => { await wait(g, 400); const [a, b] = await Promise.all(['ana', 'leo'].map((id) => g.pads[id].evaluate(() => { const c = document.querySelector('.dw-cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (Math.imul(h, 31) + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) | 0; return h; }))); assert.equal(a, b); };
  await g.line('ana', CIRCLE.slice(0, 12).concat([[0.5 + 0.2 * Math.cos(6.21), 0.5 + 0.25 * Math.sin(6.21)]])); // (a little gap)
  await p.click('[data-ink="1"]');
  await p.click('[data-tool="fill"]');
  await g.line('ana', [[0.5, 0.5]]);
  await same();
  assert.equal(await at('leo', 0.5, 0.5), '239,68,68', 'red inside');
  assert.equal(await at('leo', 0.1, 0.1), '255,255,255', 'and none got out');
  await p.click('[data-ink="9"]');
  await p.click('[data-tool="pen"]');
  await g.line('ana', Array.from({ length: 90 }, (_, i) => [0.05 + (i % 2) * 0.9, 0.05 + i * 0.01])); // a very long line
  assert.ok(Object.values((await g.rec()).strokes).filter((s) => s && JSON.parse(s).j).length >= 1, 'sent in pieces');
  await same();
  await p.click('[data-tool="stamp"]');
  await p.locator('[data-stamp]').nth(3).click(); // (whichever: the one that gives away the word isn't there, and the word is drawn by lot)
  await g.line('ana', [[0.5, 0.5]]);
  await same();
  await p.click('[data-undo]');
  await p.click('[data-undo]'); // the whole long line, all its pieces
  await same();
  assert.equal(await at('leo', 0.1, 0.1), '255,255,255');
  assert.equal(await at('leo', 0.5, 0.5), '239,68,68');
  await p.click('[data-wipe]');
  await same();
  assert.equal(await at('leo', 0.5, 0.5), '255,255,255');
  await p.click('[data-undo]'); // and even that can be undone
  await same();
  assert.equal(await at('leo', 0.5, 0.5), '239,68,68');
});

play('dots to trace: for a child on easy, on their own iPad only, and for anyone who wants them', { level: { ana: 1, leo: 3 }, start: 'all' }, async (g) => {
  const dots = (id) => g.pads[id].evaluate(() => { const c = document.querySelector('.dw-dots'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; });
  await wait(g, 500);
  assert.ok((await dots('ana')) > 500);
  assert.equal(await dots('leo'), 0);
  await g.pads.leo.click('[data-dots]');
  await wait(g, 400);
  assert.ok((await dots('leo')) > 500);
  await g.pads.leo.click('[data-hand]');
  assert.equal((await g.rec()).pics['0-leo'], '[]', 'the dots are not part of the picture');
});

play('everybody draws: nothing is sent until it is done, an unfinished picture still counts, and each gets a prize', { kids: THREE, start: 'all', ms: { ALL_MS: 9000 } }, async (g) => {
  assert.equal(new Set(await g.all((p) => p.evaluate(() => document.querySelector('.dw-task b').textContent))).size, 1, 'the same thing for all');
  for (const id of THREE) await g.line(id, CIRCLE);
  assert.equal(Object.keys((await g.rec()).pics || {}).length, 0);
  await g.pads.ana.click('[data-hand]');
  await g.pads.ana.click('[data-more]'); // not quite done after all
  await g.line('ana', [[0.2, 0.2], [0.8, 0.8]]);
  await g.pads.ana.click('[data-hand]');
  await g.pads.leo.click('[data-hand]');
  assert.match(await g.text('leo'), /Waiting for Mia/);
  const r = await g.phase('show'); // (Mia never taps Done: her time runs out)
  assert.deepEqual(Object.keys(r.pics).sort(), ['0-ana', '0-leo', '0-mia']);
  assert.equal(JSON.parse(r.pics['0-ana']).length, 2);
  assert.equal(JSON.parse(r.pics['0-mia']).length, 1);
  await wait(g, 300);
  const prizes = await g.pads.mia.evaluate(() => [...document.querySelectorAll('.dw-wall figcaption span')].map((e) => e.textContent));
  assert.equal(new Set(prizes).size, 3, prizes.join());
  assert.deepEqual(prizes, await g.pads.ana.evaluate(() => [...document.querySelectorAll('.dw-wall figcaption span')].map((e) => e.textContent)));
  await g.all((p) => p.evaluate(() => document.querySelector('[data-another]').click()));
  const n = await g.phase('make', { round: 1 });
  assert.notEqual(n.word, r.word);
});

const creature = (kids) => play(`silly creature with ${kids.length}: every part from somebody else`, { kids, start: 'beast' }, async (g) => {
  for (let part = 0; part < 3; part++) {
    await g.phase('make', { part });
    await wait(g, 250);
    for (const id of kids) { await g.line(id, CIRCLE); await g.pads[id].click('[data-hand]'); }
  }
  const r = await g.phase('show');
  assert.equal(Object.keys(r.pics).length, kids.length * 3);
  await g.pads[kids[0]].waitForSelector('.dw-zoo.named', { timeout: 9000 });
  const by = await g.pads[kids[0]].evaluate(() => [...document.querySelectorAll('.dw-zoo figure')].map((f) => [...f.querySelectorAll('figcaption span')].map((e) => e.textContent.split(' ').at(-1))));
  assert.equal(by.length, kids.length);
  for (const b of by) assert.equal(new Set(b).size, Math.min(3, kids.length), b.join());
});
creature(['ana', 'leo']);
creature(THREE);
creature(['ana', 'leo', 'mia', 'zoe']);

play('silly creature: one leaves (the robot draws the rest), one comes late (in for the next)', { kids: ['ana', 'leo', 'mia', 'zoe'], open: THREE, start: 'beast' }, async (g) => {
  for (const id of THREE) { await g.line(id, CIRCLE); await g.pads[id].click('[data-hand]'); }
  await g.phase('make', { part: 1 });
  await g.leave('mia');
  await g.enter('zoe');
  await g.pads.zoe.click('[data-join]');
  await g.pads.zoe.waitForFunction(() => /You’re in the next one/.test(document.querySelector('.dw').innerText));
  for (const part of [1, 2]) { await g.phase('make', { part }); await wait(g, 250); for (const id of ['ana', 'leo']) { await g.line(id, CIRCLE); await g.pads[id].click('[data-hand]'); } }
  await g.phase('show');
  await wait(g, 200);
  assert.match(await g.text('leo', '.dw-zoo'), /Robot/);
  await g.pads.zoe.click('[data-another]');
  const r = await g.phase('make', { round: 1 });
  assert.deepEqual([...r.players].slice(0, r.n).sort(), ['ana', 'leo', 'zoe']);
  await g.pads.zoe.waitForSelector('[data-hand]');
});

play("yesterday's game, with nobody in it, is not in the way; one that only paused is still there", { kids: THREE, open: ['ana'], quick: true }, async (g) => {
  await g.enter('leo');
  await g.pads.ana.waitForTimeout(300);
  await g.pads.leo.click('[data-mode="guess"]');
  await g.phase('pick');
  const older = () => g.pads.ana.evaluate(() => { const k = Object.keys(localStorage).find((q) => /live\..*draw~/.test(q)), r = JSON.parse(localStorage.getItem(k)); r.at -= 9e7; localStorage.setItem(k, JSON.stringify(r)); });
  await older();
  await g.enter('mia');
  await g.pads.mia.waitForSelector('[data-join]');
  for (const id of ['mia', 'ana', 'leo']) await g.leave(id);
  await wait(g, 5000);
  await g.enter('mia');
  await g.pads.mia.waitForSelector('[data-mode="beast"]');
});
});
