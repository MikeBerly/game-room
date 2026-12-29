// The Marble Run (marble3.js) on one iPad or on several, all on one page, with a pretend Firebase between them:
//   const { page, errors } = await pads(browser, site, { kids: ['ana', 'leo'], size: [700, 520], saved: { 'marble3.ana': {…} }, party: true })
//   on the page: T.db (the shared records), T.writes, T.log, T.said[kid], T.game(kid) (marble3.js's root.marble), T.el(kid, selector),
//   T.goes (false: time stands still), T.show = true (pictures are painted), T.lag (how long a message takes, in seconds),
//   T.drag(kid, { k, x, y, r }) (a finger takes that piece off the shelf, turns it and lays it there), T.take(kid, k) (takes one and
//   holds it; what comes back lets go), T.open(kid), T.offs[kid]() (closes the game there)
// Time goes by the game's own pictures, 33 ms each, as fast as the computer can: a slow one plays the same game.
export const KIDS = { ana: { id: 'ana', name: 'Ana', avatar: '🦄', color: '#ec4899' }, leo: { id: 'leo', name: 'Leo', avatar: '🚂', color: '#3b82f6' }, mia: { id: 'mia', name: 'Mia', avatar: '🦖', color: '#22c55e' } };
export async function pads(browser, site, { kids = ['ana', 'leo'], family = Object.keys(KIDS), size = [700, 520], saved = {}, shared = {}, party = kids.length > 1, scale = 1, lag = 0.25, paint = 4 } = {}) {
  const [W, H] = size, page = await browser.newPage({ viewport: { width: (W + 10) * kids.length - 10, height: H }, deviceScaleFactor: scale }), errors = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => (m.type() === 'error' || (m.type() === 'warning' && /Marble Run/.test(m.text()))) && !/404/.test(m.text()) && errors.push(m.text()));
  await page.route('**/pads.html', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="styles.css"><style>.pad{position:absolute;top:0;width:${W}px;height:${H}px;overflow:hidden}body{margin:0;background:#000}.pad .roll{position:absolute;inset:0;width:auto;height:auto}</style>${kids.map((q, i) => `<div class="pad" id="${q}" style="left:${i * (W + 10)}px"></div>`).join('')}` }));
  await page.addInitScript(([paint, lag]) => {
    const T = (window.T = { goes: true, show: false, lag, now: 0, wires: [], pics: 0 });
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
    const { marble3Game } = await import('/marble3.js'), { sizeOf } = await import('/marble3-sim.js');
    const db = structuredClone(shared), store = structuredClone(saved), subs = [], T = Object.assign(window.T, { db, store, writes: 0, log: [], said: {}, offs: {} });
    const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') merge(a[k], v); else a[k] = v; } return a; };
    const sound = (v, deep = 0) => { if (v === undefined) throw new Error('undefined in a record'); if (Array.isArray(v)) { if (deep) throw new Error('a list in a list'); v.forEach((q) => sound(q, 1)); } else if (v && typeof v === 'object') Object.values(v).forEach((q) => sound(q)); }; // (Firestore takes neither)
    let news = 0;
    const tell = (n) => { const now = structuredClone(db[n] || {}), nr = ++news; subs.filter((q) => q.n === n).forEach((q) => T.after(T.lag * (0.7 + Math.random() * 0.6), () => { if (subs.includes(q) && nr > (q.nr || 0)) { q.nr = nr; q.f(now); } })); }; // (never something older than what they know)
    T.game = (k) => document.querySelector(`#${k} .mb3`)?.marble;
    T.el = (k, s) => document.querySelector(`#${k} ${s}`);
    /** A finger on somebody's iPad. */
    T.take = (kid, k, r = 0) => {
      const g = T.game(kid), st = g.st, b = g.b, pad = T.el(kid, '.mb3-pad'), R = pad.getBoundingClientRect(), id = 100 + Math.floor(Math.random() * 1e6);
      const on = (type, [x, y]) => pad.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: R.left + x, clientY: R.top + y, bubbles: true, cancelable: true }));
      const pile = () => { const q = st.tray?.list.find((o) => o.p.k === k && !o.gone); if (!q) throw new Error(`no ${k} on ${kid}'s shelf`); return q; }, mid = () => { const q = pile().box; return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2 - 4]; };
      for (let i = 0; i < 4 && (pile().p.r || 0) !== r; i++) { on('pointerdown', mid()); on('pointerup', mid()); }
      const a = mid(), s = sizeOf({ k, r });
      let at = [a[0], a[1] - 60];
      on('pointerdown', a); on('pointermove', at);
      const to = (x, y) => { const [px, py] = st.spot(x + s.w / 2, y + s.h / 2 + 58 / st.view.px); for (let i = 1; i <= 5; i++) on('pointermove', [at[0] + ((px - at[0]) * i) / 5, at[1] + ((py - at[1]) * i) / 5]); at = [px, py]; };
      return { to, up: () => on('pointerup', at), held: () => b.held.size };
    };
    T.drag = (kid, p) => { const f = T.take(kid, p.k, p.r || 0); f.to(p.x, p.y); f.up(); };
    T.open = (me) => {
      const app = document.getElementById(me);
      T.said[me] ||= [];
      T.offs[me]?.();
      const off = [], write = (kind, n, v) => { sound(v); T.writes++; T.log.push([Math.round(T.now / 100) / 10, me, n, structuredClone(v)]); if (kind) db[n] = structuredClone(v); else merge((db[n] ||= {}), structuredClone(v)); tell(n); }, live = {
        shared: true,
        watch(n, f) { const q = { n, f }; subs.push(q); const now = structuredClone(db[n] || {}); T.after(0.03, () => subs.includes(q) && f(now)); return () => subs.splice(subs.indexOf(q), 1); },
        async update(n, v) { write(0, n, v); }, async reset(n, v) { write(1, n, v); }, pace: () => T.pace || 'normal',
      };
      T.offs[me] = () => { off.splice(0).forEach((f) => f()); app.innerHTML = ''; };
      const all = (kid) => family.filter((q) => q !== kid.id).map((q) => KIDS[q]), others = (kid) => (party ? kids : family).filter((q) => q !== kid.id).map((q) => KIDS[q]);
      marble3Game({ app, esc: String, live, hero: null, others, family: all, say: (t) => T.said[me].push(t), device: { get: (k) => store[k], set: (k, v) => { store[k] = structuredClone(v); } }, onCleanup: (f) => off.push(f), soloShell: (_, __, html) => html })(KIDS[me], { party });
    };
    for (const me of kids) T.open(me);
  }, [KIDS, kids, family, saved, shared, party]);
  await page.waitForFunction((kids) => kids.every((k) => window.T.game(k)?.st?.m), kids);
  return { page, errors };
}
