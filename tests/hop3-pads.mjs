// Fruit Hop (hop3.js) on one iPad or on several, all on one page, with a pretend Firebase between them:
//   const { page, errors } = await pads(browser, site, { kids: ['ana', 'leo'], size: [700, 520], saved: { 'hop.ana': {…} }, party: true })
//   on the page: T.db (the shared records), T.writes, T.log, T.said[kid], T.ran[kid] (metres for the trophies), T.game(kid) (hop3.js's
//   root.hop), T.goes (false: time stands still), T.show = true (pictures are painted), T.lag (how long a message takes, in seconds),
//   T.play(kid, { i: which runner, miss: how often it doesn't tap }) (the best robot plays for them; T.play(kid, null) stops it)
// Time goes by the game's own pictures, 33 ms each, as fast as the computer can: a slow one plays the same game.
export const KIDS = { ana: { id: 'ana', name: 'Ana', avatar: '🦄', color: '#ec4899' }, leo: { id: 'leo', name: 'Leo', avatar: '🚂', color: '#3b82f6' }, mia: { id: 'mia', name: 'Mia', avatar: '🦖', color: '#22c55e' } };
export async function pads(browser, site, { kids = ['ana', 'leo'], family = Object.keys(KIDS), size = [700, 520], saved = {}, shared = {}, party = kids.length > 1, scale = 1, lag = 0.25, paint = 4, day = null } = {}) {
  const [W, H] = size, page = await browser.newPage({ viewport: { width: (W + 10) * kids.length - 10, height: H }, deviceScaleFactor: scale }), errors = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => (m.type() === 'error' || (m.type() === 'warning' && /Fruit Hop/.test(m.text()))) && !/404/.test(m.text()) && errors.push(m.text()));
  if (day) await page.clock.setFixedTime(new Date(day));
  await page.route('**/pads.html', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="styles.css"><style>.pad{position:absolute;top:0;width:${W}px;height:${H}px;overflow:hidden}body{margin:0;background:#000}.pad .roll{position:absolute;inset:0;width:auto;height:auto}</style>${kids.map((q, i) => `<div class="pad" id="${q}" style="left:${i * (W + 10)}px"></div>`).join('')}` }));
  await page.addInitScript(([paint, lag]) => {
    const T = (window.T = { goes: true, show: false, lag, now: 0, wires: [], pics: 0, each: new Set() });
    let q = [], n = 0;
    performance.now = () => T.now;
    window.requestAnimationFrame = (f) => { q.push([++n, f]); return n; };
    window.cancelAnimationFrame = (id) => { q = q.filter((e) => e[0] !== id); };
    const ch = new MessageChannel(), go = () => ch.port2.postMessage(0);
    ch.port1.onmessage = () => {
      if (!T.goes) return setTimeout(go, 5);
      T.now += 33; T.pics++;
      const due = T.wires.filter((w) => w.at <= T.now);
      T.wires = T.wires.filter((w) => w.at > T.now);
      for (const w of due) w.f();
      for (const f of T.each) f(0.033);
      const l = q; q = [];
      for (const [, f] of l) f(T.now);
      if (T.show) setTimeout(go, 0); else go();
    };
    go();
    T.after = (s, f) => T.wires.push({ at: T.now + s * 1000, f });
    // (only the first pictures are painted: that is what takes a computer without a graphics card so long)
    for (const f of ['clear', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const C = WebGL2RenderingContext.prototype, draw = C[f]; C[f] = function (...a) { if (T.show || T.pics < paint) draw.apply(this, a); }; }
  }, [paint, lag]);
  await page.goto(`${site.url}pads.html`);
  await page.evaluate(async ([KIDS, kids, family, saved, shared, party]) => {
    const { hop3Game } = await import('/hop3.js'), { nextTap } = await import('/tests/hop3-robot.mjs');
    const db = structuredClone(shared), store = structuredClone(saved), subs = [], T = Object.assign(window.T, { db, store, writes: 0, by: {}, log: [], said: {}, won: {}, ran: {}, offs: {} });
    const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') merge(a[k], v); else a[k] = v; } return a; };
    const flat = (v, deep = 0) => { if (v === undefined) throw new Error('undefined in a record'); if (Array.isArray(v)) { if (deep) throw new Error('a list in a list'); v.forEach((q) => flat(q, 1)); } else if (v && typeof v === 'object') Object.values(v).forEach((q) => flat(q)); }; // (Firestore takes neither)
    let news = 0;
    const tell = (n) => { const now = structuredClone(db[n] || {}), nr = ++news; subs.filter((q) => q.n === n).forEach((q) => T.after(T.lag * (0.7 + Math.random() * 0.6), () => { if (subs.includes(q) && nr > (q.nr || 0)) { q.nr = nr; q.f(now); } })); }; // (never something older than what they know)
    T.set = (n, v) => { db[n] = v; tell(n); };
    T.game = (k) => document.querySelector(`#${k} .fh`)?.hop;
    T.el = (k, s) => document.querySelector(`#${k} ${s}`);
    const hands = {};
    T.play = (k, o = {}) => { if (o) hands[`${k}${o.i || 0}`] = { k, i: 0, miss: 0, plan: null, look: 0, ...o }; else for (const q in hands) if (hands[q].k === k) delete hands[q]; };
    T.each.add(() => {
      for (const h of Object.values(hands)) {
        const g = T.game(h.k), r = g?.st?.runners[h.i], run = r?.run;
        if (!run || g.state !== 'play' || r.wait || g.cur.players[h.i]?.away) continue;
        run.order = g.cur.order;
        if (h.run !== run) Object.assign(h, { run, plan: null, look: -9 });
        if (h.plan == null && run.b >= h.look && !run.bubble && run.state === 'play') { const q = nextTap(run, 3); if (q.b == null) h.look = run.b + 0.4; else h.plan = Math.max(run.b, q.b); }
        if (h.plan != null && run.b >= h.plan) { h.plan = null; h.look = run.b + 0.12; if (Math.random() >= h.miss) g.st.tap(h.i); }
      }
    });
    T.open = (me) => {
      const app = document.getElementById(me);
      T.said[me] ||= [];
      T.offs[me]?.();
      const off = [], write = (kind, n, v) => { flat(v); T.writes++; T.by[me] = (T.by[me] || 0) + 1; T.log.push([Math.round(T.now / 100) / 10, me, n, structuredClone(v)]); if (kind) db[n] = structuredClone(v); else merge((db[n] ||= {}), structuredClone(v)); tell(n); }, live = {
        shared: true,
        watch(n, f) { const q = { n, f }; subs.push(q); const now = structuredClone(db[n] || {}); T.after(0.03, () => subs.includes(q) && f(now)); return () => subs.splice(subs.indexOf(q), 1); },
        async update(n, v) { write(0, n, v); }, async reset(n, v) { write(1, n, v); }, pace: () => T.pace || 'normal',
      };
      T.offs[me] = () => { off.splice(0).forEach((f) => f()); app.innerHTML = ''; };
      const others = (kid) => family.filter((q) => q !== kid.id).map((q) => KIDS[q]);
      hop3Game({ app, esc: String, live, hero: null, others, family: others, say: (t) => T.said[me].push([Math.round(T.now / 100) / 10, t]), device: { get: (k) => store[k], set: (k, v) => { store[k] = structuredClone(v); } }, onCleanup: (f) => off.push(f), soloShell: (_, __, html) => html, won: () => { T.won[me] = (T.won[me] || 0) + 1; }, report: (kid, game, m) => { (T.ran[me] ||= []).push([game, m]); } })(KIDS[me], { party });
    };
    for (const me of kids) T.open(me);
  }, [KIDS, kids, family, saved, shared, party]);
  await page.waitForFunction((kids) => kids.every((k) => window.T.game(k)?.st?.road), kids);
  return { page, errors };
}
