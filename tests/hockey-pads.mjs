// Several iPads on one page, with a pretend Firebase between them, for trying air hockey together (airhockey.js):
//   const p = await pads(browser, site, { kids: ['ana', 'leo'], size: [320, 240], own: { ana: { speed: 'fast' } }, id, script })
//   on the page: T.db (the shared records), T.writes, T.said[kid], T.here (who is there: kid -> true), T.pad(kid) -> its table (Arena),
//   T.hands(kid, style) (a robot plays for this one), T.set(name, record) (as if another iPad had written it)
const KIDS = { ana: { id: 'ana', name: 'Ana', avatar: '🦄', color: '#ec4899' }, leo: { id: 'leo', name: 'Leo', avatar: '🚂', color: '#3b82f6' }, mia: { id: 'mia', name: 'Mia', avatar: '🦖', color: '#22c55e' } };
export async function pads(browser, site, { kids = ['ana', 'leo'], size = [320, 240], own = {}, id = 'g', scale = 1, flat = false } = {}) {
  const [W, H] = size, page = await browser.newPage({ viewport: { width: (W + 10) * kids.length, height: H }, deviceScaleFactor: scale }), errors = [];
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  await page.route('**/pads.html', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="styles.css"><style>.pad{position:absolute;top:0;width:${W}px;height:${H}px;overflow:hidden;transform:translateZ(0)}.pad .ah-wrap{height:100%}</style><body style="margin:0">${kids.map((k, i) => `<div class="pad" id="${k}" style="left:${i * (W + 10)}px"></div>`).join('')}` }));
  if (flat) await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : get.call(this, kind, ...a); }; });
  await page.goto(`${site.url}pads.html`);
  await page.evaluate(async ([KIDS, kids, own, id]) => {
    const { airHockeyGames } = await import('/airhockey.js');
    const db = {}, subs = [], hands = {}, T = (window.T = { db, writes: 0, said: {}, here: Object.fromEntries(kids.map((k) => [k, true])), won: {} });
    const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') merge(a[k], v); else a[k] = v; } return a; };
    const tell = (n) => setTimeout(() => subs.filter((q) => q.n === n).forEach((q) => q.f(structuredClone(db[n] || {}))), 40);
    const live = { watch(n, f) { const q = { n, f }; subs.push(q); setTimeout(() => f(structuredClone(db[n] || {})), 5); return () => subs.splice(subs.indexOf(q), 1); }, async update(n, v) { T.writes++; merge((db[n] ||= {}), structuredClone(v)); tell(n); }, async reset(n, v) { T.writes++; db[n] = structuredClone(v); tell(n); } };
    T.set = (n, v) => { db[n] = v; tell(n); };
    T.pad = (k) => document.querySelector(`#${k} .ah-wrap`).hockey.st;
    T.hands = (k, style) => { hands[k] = style; };
    setInterval(() => { for (const [k, style] of Object.entries(hands)) { const p = T.pad(k)?.sim?.players[0]; if (p && p.robot !== style) { p.robot = style; p.brain = {}; } } }, 50);
    let n = 0;
    for (const me of kids) {
      const app = document.getElementById(me), there = () => Object.fromEntries(kids.filter((q) => q !== me && T.here[q]).map((q) => [q, Date.now()]));
      T.said[me] = [];
      airHockeyGames({ app, live, esc: String, uid: () => `${id}${++n}`, kidById: (q) => KIDS[q], say: (t) => T.said[me].push(t), later: setTimeout.bind(window), every: setInterval.bind(window), listen: (f) => app.addEventListener('click', f), onCleanup() {}, device: { get: (q) => own[q.slice(7)] }, PRESENCE_MS: 60000, forced: () => false, won: () => { T.won[me] = (T.won[me] || 0) + 1; } },
        { frame: (kid, title, body) => { app.innerHTML = body; return { fail: (e) => console.error('fail', e?.message), here: there }; }, partnersOf: () => Object.keys(there()).map((q) => KIDS[q]) }).hockey(KIDS[me]);
    }
  }, [KIDS, kids, own, id]);
  await page.waitForFunction((kids) => kids.every((k) => window.T.pad(k)?.sim), kids);
  return { page, errors };
}
