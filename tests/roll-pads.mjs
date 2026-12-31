// Roll together (roll.js) on several iPads, all on one page, with a pretend Firebase between them:
//   const { page, errors } = await pads(browser, site, { kids: ['ana', 'leo', 'mia'], size: [700, 520], saved: { ana: {…} }, group, open (who is in already), no3d: ['leo'], heroes })
//   on the page: T.db (the shared records), T.writes, T.said[kid], T.stage(kid) (roll3-play.js), T.run(kid), T.el(kid, selector),
//   T.tap(kid, selector), T.open(kid) and T.close(kid) (into the screen, and away from it), T.hands[kid] = (run, stage) => ({ x, y }) (who
//   steers), T.show = true (pictures are painted), T.lag (how long a message takes, in seconds), T.wait(seconds) (of the game's time)
// Time goes by the game's own pictures, 33 ms each, as fast as the computer can: a slow one plays the same game.
import { readFileSync } from 'node:fs';
const KIDS = { ana: { id: 'ana', name: 'Ana', avatar: '🦄', color: '#ec4899' }, leo: { id: 'leo', name: 'Leo', avatar: '🚂', color: '#3b82f6' }, mia: { id: 'mia', name: 'Mia', avatar: '🦖', color: '#22c55e' } };
export async function pads(browser, site, { kids = ['ana', 'leo'], group = kids, open = kids, size = [700, 520], saved = {}, scale = 1, lag = 0.25, paint = 6, no3d = [], db = {}, heroes = {} } = {}) {
  const [W, H] = size, page = await browser.newPage({ viewport: { width: (W + 10) * kids.length - 10, height: H }, deviceScaleFactor: scale }), errors = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  await page.route('**/roll.js', (r) => r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('../roll.js', import.meta.url), 'utf8')
    .replace('st = new Stage(', 'st = window.T.stages[kid.id] = new Stage(').replaceAll('const go = steer.read();', 'window.T.runs[kid.id] = run; const go = window.T.hands[kid.id]?.(run, st) || steer.read();')
    .replaceAll('canPlay3()', '(canPlay3() && !window.T.no3d.includes(kid.id))') }));
  await page.route('**/pads.html', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="styles.css"><style>.pad{position:absolute;top:0;width:${W}px;height:${H}px;overflow:hidden;transform:translateZ(0)}body{margin:0;background:#000}.pad .roll{position:absolute;inset:0;width:auto;height:auto}</style>${kids.map((q, i) => `<div class="pad" id="${q}" style="left:${i * (W + 10)}px"></div>`).join('')}` }));
  await page.addInitScript(([paint, lag, no3d, saved]) => {
    const T = (window.T = { goes: true, show: false, lag, now: 0, pics: 0, stages: {}, runs: {}, hands: {}, no3d, jobs: [] });
    for (const k in saved) localStorage.setItem(`stickerBoard.roll.${k}`, JSON.stringify(saved[k]));
    let q = [], n = 0, id = 0;
    const began = Date.now(), real = window.setTimeout.bind(window);
    performance.now = () => T.now;
    Date.now = () => began + T.now;
    window.requestAnimationFrame = (f) => { q.push([++n, f]); return n; };
    window.cancelAnimationFrame = (i) => { q = q.filter((e) => e[0] !== i); };
    const job = (f, ms, again) => { T.jobs.push({ id: ++id, f, at: T.now + (ms || 0), again }); return id; };
    window.setTimeout = (f, ms, ...a) => job(() => f(...a), ms);
    window.setInterval = (f, ms, ...a) => job(() => f(...a), ms, ms);
    window.clearTimeout = window.clearInterval = (i) => { T.jobs = T.jobs.filter((j) => j.id !== i); };
    const ch = new MessageChannel(), go = () => ch.port2.postMessage(0);
    ch.port1.onmessage = () => {
      if (!T.goes) return real(go, 5);
      T.now += 33; T.pics++;
      for (const j of T.jobs.filter((e) => e.at <= T.now)) { if (!T.jobs.includes(j)) continue; if (j.again) j.at = T.now + j.again; else T.jobs.splice(T.jobs.indexOf(j), 1); j.f(); }
      const l = q; q = [];
      for (const [, f] of l) f(T.now);
      if (T.show) real(go, 0); else go();
    };
    go();
    T.after = (s, f) => job(f, s * 1000);
    T.wait = (s) => new Promise((ok) => job(ok, s * 1000));
    // (only the first pictures are painted: that is what takes a computer without a graphics card so long)
    for (const f of ['clear', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const C = WebGL2RenderingContext.prototype, draw = C[f]; C[f] = function (...a) { if (T.show || T.pics < paint) draw.apply(this, a); }; }
  }, [paint, lag, no3d, saved]);
  await page.goto(`${site.url}pads.html`);
  await page.evaluate(async ([KIDS, group, open, db, heroes]) => {
    const { rollGame } = await import('/roll.js'), H = await import('/hero.js');
    H.heardHeroes(Object.fromEntries(Object.entries(heroes).map(([id, h]) => [id, JSON.stringify(h)])));
    const hero = { of: H.heroOf, draw: (g, id, ...at) => H.drawHero(g, H.heroOf(id), KIDS[id]?.avatar, ...at) };
    const subs = [], T = Object.assign(window.T, { db, writes: 0, by: {}, log: [], said: {}, won: {}, offs: {} });
    const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') merge(a[k], v); else a[k] = v; } return a; };
    const tell = (n) => { const now = structuredClone(db[n] || {}); subs.filter((q) => q.n === n).forEach((q) => { q.at = Math.max(q.at || 0, T.now + T.lag * 1000 * (0.7 + Math.random() * 0.6)); T.after((q.at - T.now) / 1000, () => subs.includes(q) && q.f(now)); }); };
    T.set = (n, v) => { db[n] = v; tell(n); };
    T.stage = (k) => T.stages[k];
    T.run = (k) => T.runs[k];
    T.el = (k, s) => document.querySelector(`#${k} ${s}`);
    T.tap = (k, s) => { const e = T.el(k, s); if (!e || e.disabled) return false; e.click(); return true; };
    T.close = (me) => { T.offs[me]?.(); delete T.offs[me]; };
    T.open = (me) => {
      const app = document.getElementById(me), off = [];
      T.said[me] ||= [];
      T.close(me);
      const live = {
        watch(n, f) { const q = { n, f }; subs.push(q); const now = structuredClone(db[n] || {}); T.after(0.1, () => subs.includes(q) && f(now)); return () => subs.splice(subs.indexOf(q), 1); },
        async update(n, v) { T.writes++; T.by[me] = (T.by[me] || 0) + 1; T.log.push([Math.round(T.now / 100) / 10, me, structuredClone(v)]); merge((db[n] ||= {}), structuredClone(v)); tell(n); },
        async reset(n, v) { T.writes++; T.log.push([Math.round(T.now / 100) / 10, me, 'reset', structuredClone(v)]); db[n] = structuredClone(v); tell(n); }, pace: () => T.pace || 'normal',
      };
      T.offs[me] = () => { off.splice(0).forEach((f) => f()); app.innerHTML = ''; };
      rollGame({ app, hero, esc: String, live, say: (t) => T.said[me].push(t), playHref: () => '#', onCleanup: (f) => off.push(f), soloShell: (_, __, html) => html, won: () => { T.won[me] = (T.won[me] || 0) + 1; }, others: (kid) => group.filter((q) => q !== kid.id).map((q) => KIDS[q]) })(KIDS[me], { party: true, backHref: '#' });
    };
    for (const me of open) T.open(me);
  }, [KIDS, group, open, db, heroes]);
  return { page, errors };
}
