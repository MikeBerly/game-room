// Rescue Team (rescue3.js) on one iPad or on several, all on one page, with a pretend Firebase between them:
//   const { page, errors } = await pads(browser, site, { kids: ['ana', 'leo'], size: [700, 520], saved: { 'rescue.ana': {…} }, party: true })
//   on the page: T.db (the shared records), T.writes, T.said[kid], T.game(kid) (rescue3.js's root.rescue), T.goes (false: time stands
//   still), T.show = true (pictures are painted), T.lag (how long a message takes, in seconds), T.roll(kid, how) and T.press(kid, how)
//   (Beep's hands play for them; how: see rescue3-robot.js, or null to stop)
// Time goes by the game's own pictures, 33 ms each, as fast as the computer can: a slow one plays the same game.
const KIDS = { ana: { id: 'ana', name: 'Ana', avatar: '🦄', color: '#ec4899' }, leo: { id: 'leo', name: 'Leo', avatar: '🚂', color: '#3b82f6' }, mia: { id: 'mia', name: 'Mia', avatar: '🦖', color: '#22c55e' } };
export async function pads(browser, site, { kids = ['ana', 'leo'], size = [700, 520], saved = {}, party = kids.length > 1, scale = 1, lag = 0.25, paint = 8 } = {}) {
  const [W, H] = size, page = await browser.newPage({ viewport: { width: (W + 10) * kids.length - 10, height: H }, deviceScaleFactor: scale }), errors = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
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
      const l = q; q = [];
      for (const [, f] of l) f(T.now);
      for (const f of T.each) f(0.033);
      if (T.show) setTimeout(go, 0); else go();
    };
    go();
    T.after = (s, f) => T.wires.push({ at: T.now + s * 1000, f });
    // (only the first pictures are painted: that is what takes a computer without a graphics card so long)
    for (const f of ['clear', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const C = WebGL2RenderingContext.prototype, draw = C[f]; C[f] = function (...a) { if (T.show || T.pics < paint) draw.apply(this, a); }; }
  }, [paint, lag]);
  await page.goto(`${site.url}pads.html`);
  await page.evaluate(async ([KIDS, kids, saved, party]) => {
    const { rescue3Game } = await import('/rescue3.js'), { Roller, Helper } = await import('/rescue3-robot.js');
    const db = {}, store = structuredClone(saved), subs = [], T = Object.assign(window.T, { db, store, writes: 0, by: {}, log: [], said: {}, won: {}, offs: {} });
    const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') merge(a[k], v); else a[k] = v; } return a; };
    const tell = (n) => { const now = structuredClone(db[n] || {}); subs.filter((q) => q.n === n).forEach((q) => T.after(T.lag * (0.7 + Math.random() * 0.6), () => subs.includes(q) && q.f(now))); };
    T.set = (n, v) => { db[n] = v; tell(n); };
    T.game = (k) => document.querySelector(`#${k} .rt3`)?.rescue;
    T.el = (k, s) => document.querySelector(`#${k} ${s}`);
    const hands = {};
    T.roll = (k, how) => { const g = T.game(k), r = how && new Roller(how); if (!r) { delete g.steer.own; return; } g.steer.own = 1; g.steer.read = () => (g.state === 'play' && g.st.run && !g.cur?.park ? r.steer(g.st.run) : { x: 0, y: 0 }); };
    T.press = (k, how) => { hands[k] = how ? new Helper(how) : null; };
    T.each.add((dt) => { for (const k in hands) { const g = T.game(k), run = g?.st?.run; if (!hands[k] || !run || g.state !== 'play' || g.cur?.park) continue; const p = hands[k].tick(run, dt); if (p) T.el(k, `.rt3-key[data-id="${p.c.m.id}"][data-key="${p.key}"]`)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } });
    T.open = (me) => {
      const app = document.getElementById(me);
      T.said[me] ||= [];
      T.offs[me]?.();
      const off = [], live = {
        watch(n, f) { const q = { n, f }; subs.push(q); const now = structuredClone(db[n] || {}); T.after(0.03, () => subs.includes(q) && f(now)); return () => subs.splice(subs.indexOf(q), 1); },
        async update(n, v) { T.writes++; T.by[me] = (T.by[me] || 0) + 1; T.log.push([Math.round(T.now / 100) / 10, me, structuredClone(v)]); merge((db[n] ||= {}), structuredClone(v)); tell(n); },
        async reset(n, v) { T.writes++; T.log.push([Math.round(T.now / 100) / 10, me, structuredClone(v)]); db[n] = structuredClone(v); tell(n); }, pace: () => T.pace || 'normal',
      };
      T.offs[me] = () => { off.splice(0).forEach((f) => f()); app.innerHTML = ''; };
      rescue3Game({ app, esc: String, live, hero: null, say: (t) => T.said[me].push([Math.round(T.now / 100) / 10, t]), device: { get: (k) => store[k], set: (k, v) => { store[k] = structuredClone(v); } }, onCleanup: (f) => off.push(f), soloShell: (_, __, html) => html, won: () => { T.won[me] = (T.won[me] || 0) + 1; }, others: (kid) => kids.filter((q) => q !== kid.id).map((q) => KIDS[q]) })(KIDS[me], { party });
    };
    for (const me of kids) T.open(me);
  }, [KIDS, kids, saved, party]);
  await page.waitForFunction((kids) => kids.every((k) => window.T.game(k)?.st?.run), kids);
  return { page, errors };
}
