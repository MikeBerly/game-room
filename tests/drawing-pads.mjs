// Draw & guess (drawing.js) in the real app, one tab for each child; the tabs share this browser's records, as iPads share Firebase's.
//   const g = await room(browser, site, { kids: ['ana', 'leo'], open (who is in already), level: { ana: 1 }, ms: { ALL_MS: 5000 }, size, scale, start: a mode, kind, quick })
//   g.pads.ana (the tab), g.enter('mia'), g.leave('mia'), await g.rec(), g.drawer(), g.phase('draw'), g.line('ana', [[x, y], …]) (0 to 1), g.said('ana'), g.errors
import { readFileSync } from 'node:fs';
const KIDS = { ana: ['Ana', '🦄', '#ec4899'], leo: ['Leo', '🚂', '#3b82f6'], mia: ['Mia', '🦖', '#22c55e'], zoe: ['Zoe', '🌻', '#f97316'] };
export async function room(browser, site, { kids = ['ana', 'leo'], open = kids, level = {}, ms = {}, size = [1080, 740], scale = 1, start, kind = 'creature', quick = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale, hasTouch: true }), pads = {}, errors = [], group = [...kids].sort().join('+');
  ctx.setDefaultTimeout(20000);
  const board = { kids: kids.map((id) => ({ id, name: KIDS[id][0], avatar: KIDS[id][1], color: KIDS[id][2], sticker: '⭐', jobs: [], prizes: [], wishes: [] })), events: [] };
  await ctx.addInitScript(([d, level]) => {
    window.SAID = [];
    if (window.speechSynthesis) speechSynthesis.speak = (u) => SAID.push(u.text);
    if (localStorage.getItem('stickerBoard.v1')) return;
    localStorage.setItem('stickerBoard.v1', JSON.stringify(d));
    localStorage.setItem('stickerBoard.drawLevel', JSON.stringify(level));
  }, [board, level]);
  await ctx.route('**/drawing.js', (r) => r.fulfill({ contentType: 'text/javascript', body: Object.entries(ms).reduce((s, [n, v]) => s.replace(new RegExp(`${n} = \\d+`), `${n} = ${v}`), readFileSync(new URL('../drawing.js', import.meta.url), 'utf8')) }));
  // (quick: an iPad that was put down is missed after 4 seconds, not 35)
  if (quick) await ctx.route('**/games.js', (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('../games.js', import.meta.url), 'utf8').replace('PRESENCE_MS = 35000', 'PRESENCE_MS = 4000').replace('? 20000 : 10000) - 1000', '? 2000 : 2000) - 1000').replace('every(ping, 2000)', 'every(ping, 500)') }));
  const g = { pads, errors, ctx,
    async enter(id) {
      const p = (pads[id] = await ctx.newPage());
      p.on('pageerror', (e) => errors.push(`${id}: ${(e.stack || e.message).split('\n').slice(0, 3).join(' ')}`));
      p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(`${id}: ${m.text()}`));
      await p.goto(`${site.url}#/p/${id}/together/${encodeURIComponent(`draw~${group}`)}`);
      await p.waitForSelector('.dw-top *');
    },
    async leave(id) { await pads[id].evaluate((id) => (location.hash = `#/p/${id}/play`), id); await pads[id].waitForSelector('.dw', { state: 'detached' }); },
    any: () => Object.values(pads).find((p) => !p.isClosed()),
    rec: () => g.any().evaluate(() => { const k = Object.keys(localStorage).find((q) => /live\..*draw~/.test(q)); return k ? JSON.parse(localStorage.getItem(k)) : {}; }),
    drawer: async () => { const r = await g.rec(); return r.order[r.round]; },
    phase: async (ph, more = {}) => { for (let i = 0; i < 200; i++) { const r = await g.rec(); if (r.phase === ph && Object.entries(more).every(([q, v]) => r[q] === v)) return r; await g.any().waitForTimeout(80); } throw new Error(`never got to ${ph}: ${JSON.stringify(await g.rec()).slice(0, 400)}`); },
    async line(id, pts) { const p = pads[id], b = await p.locator('.dw-pad .dw-cv').boundingBox(), at = ([x, y]) => [b.x + x * b.width, b.y + y * b.height]; await p.bringToFront(); await p.mouse.move(...at(pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...at(q), { steps: 3 }); await p.mouse.up(); },
    said: (id) => pads[id].evaluate(() => SAID),
    text: (id, sel = '.dw') => pads[id].evaluate((s) => document.querySelector(s)?.innerText.replace(/\s+/g, ' ') || '', sel),
    all: (f) => Promise.all(Object.entries(pads).map(([id, p]) => f(p, id))),
    close: () => ctx.close() };
  for (const id of open) await g.enter(id);
  // (they have to have heard from each other)
  for (const id of open) for (const o of open) if (o !== id) await pads[id].waitForFunction((n) => [...document.querySelectorAll('.pals *')].some((e) => e.textContent.includes(n) && !/away/.test(e.className + e.textContent)), KIDS[o][0]);
  await g.any().waitForTimeout(150);
  if (start) { await pads[open[0]].click(`[data-mode="${start}"]`); if (start === 'beast') await pads[open[0]].click(`[data-kind="${kind}"]`); await g.phase(start === 'guess' || start === 'loud' ? 'pick' : 'make'); }
  return g;
}
