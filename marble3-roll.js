/*
 * marble3-roll.js — Keep it rolling: the tower that never ends, on the screen (its rules: marble3-tower.js).
 *
 * The tower goes up while the marble rolls down. The three pieces for the next gap lie on shelves beside the tower (upright
 * iPads: below it). Three marbles; every eight stars bring another one. Flags at the side show how far the others came.
 */
import { Bench, dotsOf } from './marble3-bench.js';
import { FRAME } from './marble3-stage.js';
import { THEMES, PLACES3 } from './marble3-land.js';
import { bar, box, rodD, rodX, HUE, clamp, colourOf, shade } from './marble3-looks.js';
import { MAT } from './roll3-things.js';
import { KINDS, sizeOf } from './marble3-sim.js';
import { Tower, TW, TH, STARS_FOR } from './marble3-tower.js';
import { WAYS3 } from './marble3-save.js';
import { dayKey } from './roll-tracks.js';

const ROWS = 12.4, pick = (l) => l[Math.floor(Math.random() * l.length)];
const seedOf = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 11);

/** The finger, in the tower: it builds in the section that needs something now. */
class TowerBench extends Bench {
  constructor(st, pad, G, ev) { super(st, pad, { ev }); this.G = G; this.t = null; this.open = false; }
  get items() { const s = this.site; return s ? this.t.all(s) : []; }
  begin(t) { this.t = t; this.site = null; this.held.clear(); this.mine = []; this.fixed = []; this.give = []; this.live = !!t.way.waits; this.open = true; this.turnable = true; }
  /** The three pieces for this section. */
  serve(s) {
    for (const h of this.held.values()) if (h.moved) this.st.hands = [];
    this.held.clear(); this.st.hands = [];
    this.site = s; this.mine = s ? s.put : [];
    this.give = s ? s.give.map((p, i) => ({ key: `${s.i}-${i}`, p: { ...p }, n: 1, left: s.put.some((q) => q.from === i) ? 0 : 1, up: 0.9 - i * 0.12, i })) : [];
    this.arrange();
  }
  pile(p) { return this.give.find((g) => g.i === p.from) || this.give.find((g) => g.p.k === p.k); }
  allowed(p) { return !!this.site && this.t.free(this.site, p); }
  meets(p) { return this.t.foresee(this.site, p).touched.has(p); }
  way(more = null) { if (this.live && more && this.site) { const f = this.t.foresee(this.site, more); this.st.hint = { path: f.path, ok: f.ok }; } else this.st.hint = null; }
  changed() { this.arrange(); this.way(); }
  under(x, y) {
    let best = null, far = 0.6;
    for (const s of [this.t.list[this.t.at], this.t.list[this.t.at + 1]]) for (const q of s?.put || []) { const z = sizeOf(q), d = Math.hypot(Math.max(q.x - x, 0, x - q.x - z.w), Math.max(q.y - y, 0, y - q.y - z.h)); if (d < far && !this.t.held(s, q)) { far = d; best = q; } }
    return best;
  }
  down(e) {
    if (!this.open || !this.t || this.t.over) return;
    const [sx, sy] = this.at(e), [x, y] = this.st.board(sx, sy), q = this.under(x, y), s = q && this.t.list.find((o) => o.put.includes(q));
    if (s && s !== this.site) { this.serve(s); this.back1 = s; } // (a piece of a section that was finished: it is worked on again)
    super.down(e);
  }
  move(e) {
    const h = this.held.get(e.pointerId), was = h?.moved;
    if (h && !was && h.q && this.t.held(this.site, h.q)) return;
    super.move(e);
    if (h && !was && h.moved && h.old) { const q = h.q; this.mine.push(q); this.t.take(q, this.site); this.G.play('pick'); } // (super took it out of the list: the tower does that)
  }
  up(e, lost = false) {
    const h = this.held.get(e.pointerId), st = this.st;
    if (!h) return;
    if (!h.moved) { super.up(e, lost); return; }
    this.held.delete(e.pointerId); st.hands = [];
    const at = h.hand?.at, p = at && { k: h.p.k, r: h.p.r || 0, x: at.x, y: at.y, from: h.g ? h.g.i : h.q?.from };
    if (p && !lost && this.site && this.t.free(this.site, p)) { const s = this.site, ok = this.t.put(p, s); this.laid = p; this.changed(); this.ev('put', p, ok, s); return; }
    const g = h.g || this.pile(h.p);
    if (g) { g.left = 1; g.up = 1; }
    this.G.play('back'); this.changed(); this.ev('off', h.p);
  }
  tap(h) {
    if (!h.q) { super.tap(h); return; }
    const n = KINDS[h.p.k].turns, s = this.site;
    if (n < 2 || this.t.held(s, h.q)) return;
    const p = { ...h.q, r: ((h.q.r || 0) + 1) % n };
    this.t.take(h.q, s);
    const ok = this.t.put(p, s);
    if (ok == null) this.t.put(h.q, s); else { this.laid = p; this.changed(); this.ev('put', p, ok, s); }
    this.G.play('turn');
  }
  frame(dt) { for (const h of this.held.values()) if (h.moved) this.drag(h); super.frame(dt); this.st.busy = true; }
  /** Beside the tower: three shelves, one above the other. (Upright: one shelf below it.) */
  arrange() {
    const st = this.st, V = st.view;
    if (!V || !this.t) return;
    if (st.up) { super.arrange(); if (st.tray) st.tray.back = (V.H - 14 - V.bottom) / (V.f / (V.D - 0.62)); return; } // (with a board behind it: the tower goes on behind that)
    const { W, H, D, f, ex, ez } = V, y = -0.62, s = f / (D - 0.62), x0 = V.right + FRAME * V.px + 26, x1 = W - 16, mid = (x0 + x1) / 2, step = Math.min(196, (H - 150) / 3), X = (sx) => ex + (sx - W / 2) / s, rows = [], list = [];
    this.give.forEach((g, i) => {
      const K = KINDS[g.p.k], base = H / 2 + step * (i - 1) + step * 0.42, z = ez + 0.22 - (base - H / 2) / s, k = Math.min(1.1, (x1 - x0 - 14) / (K.w * s), (step - 58) / (K.h * s)), q = { g, p: g.p, x: X(mid), k, n: 1, gone: g.left <= 0, lift: 0, big: 1, box: [x0 - 8, base - step * 0.8, x1 + 16, base + step * 0.2] };
      list.push(q); rows.push({ x0: X(x0), x1: X(x1), y, z, K: 1, list: [q], planks: null });
    });
    const old = new Map((st.tray?.list || []).map((q) => [q.g.key, q]));
    for (const q of list) { const o = old.get(q.g.key); if (o) q.glow = o.glow; }
    st.tray = list.length ? { list, rows, x0: 0, x1: 0, y, z: 0, K: 1 } : null;
  }
}

export function rollMode(G) {
  const { $, book, saved, esc } = G;
  let st = null, b = null, t = null, day = false, way = 'slow', state = 'off', scroll = 0, place = -1, siteT = 0, flags = [], shownStars = -1, hud = '', told = 0, sag = [], nextPlace = null, resultT = 0;

  /* ---------- choosing ---------- */
  const list = (l, mine) => { const rows = [...l, ...(mine ? [{ id: G.kid.id, name: G.kid.name, m: mine, me: true }] : [])].sort((a, c) => c.m - a.m).slice(0, 5); return rows.length ? `<ol>${rows.map((q) => `<li class="${q.me ? 'me' : ''}">${G.me(q.me ? G.kid : G.family().find((k) => k.id === q.id) || { id: q.id })}<b>${esc(q.name)}</b><em>${q.m} m</em></li>`).join('')}</ol>` : ''; };
  function render() {
    const w = book.way;
    $('list').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button><h2>Keep it rolling</h2><p class="roll-sub mb3-rule">Close the gap before the marble gets there!</p>
      <div class="mb3-ways2">${Object.entries(WAYS3).map(([id, q]) => `<button data-tway="${id}" aria-pressed="${id === w}"><span>${q.em}</span>${q.name}</button>`).join('')}</div>
      <div class="mb3-roads"><div><button class="roll-big mb3-day" data-tower="day"><span>📅</span><b>Today’s tower<small>The same for everybody</small></b></button>${list(book.others(w, true), book.today(w)) || '<p>Nobody has been here today. Be the first!</p>'}</div>
      <div><button class="roll-big mb3-sur" data-tower="new"><span>🎲</span><b>Surprise tower<small>Always a new one</small></b></button>${list(book.others(w), book.best(w)) || '<p>How far will your marble get?</p>'}</div></div>`;
  }
  const open = () => { render(); G.open('listScreen'); };

  /* ---------- the tower ---------- */
  function start(o = {}) {
    day = !!o.day; way = book.way; st = G.stage(); G.bench().open = false;
    b ||= new TowerBench(st, $('pad'), G, bench);
    const seed = o.seed ?? (day ? seedOf(`tower ${dayKey()} ${way}`) : Math.floor(Math.random() * 1e9));
    t = new Tower({ seed, way }); state = 'run'; scroll = -0.5; place = -1; nextPlace = null; siteT = 0; shownStars = -1; hud = ''; told = 0; sag = [];
    G.root.classList.add('tower');
    st.marble(G.marbleOf(G.kid));
    setPlace(t.placeOf(0), true);
    st.heard = new Set(); st.plan = null;
    flags = [...book.others(way, day).map((q) => ({ m: q.m, p: G.family().find((k) => k.id === q.id) || { id: q.id }, name: q.name })), ...((day ? book.today(way) : book.best(way)) ? [{ m: day ? book.today(way) : book.best(way), p: G.kid, name: 'My best', me: true }] : [])].slice(0, 6);
    $('over').innerHTML = `<div class="mb3-m" data-r="m"></div><div class="mb3-lives" data-r="lives"></div>${flags.map((f, i) => `<div class="mb3-flag${f.me ? ' me' : ''}" data-flag="${i}" style="--kid:${esc(f.p.color || '#ff7a3d')}">${G.me(f.p)}<b>${esc(f.name)}</b></div>`).join('')}<div class="mb3-flash" data-r="flash"></div>`;
    b.begin(t); look(0); serve();
    G.say(way === 'wait' ? 'Put a piece into the gap, so the marble gets into the gate!' : pick(['Keep it rolling!', 'Quick, close the gap!']));
    if (!saved.roll1) { G.bubble(way === 'wait' ? 'Put a piece into the gap!' : 'Close the gap before the marble comes!', 5); saved.roll1 = 1; book.keep(); }
    G.hud({ go: false, help: false, undo: false, quick: false, plate: false, side: false });
  }
  /** Other scenery round the tower. */
  function setPlace(n, first = false) {
    place = n; nextPlace = null;
    const q = PLACES3[n], keep = first ? null : { bits: st.bits.slice(), heard: st.heard };
    st.scene({ place: q.id, w: TW, h: ROWS, items: [], send: '', board: null, friend: null, room: room() });
    st.more = draw; st.running = false;
    if (keep) { st.bits.push(...keep.bits); st.heard = keep.heard; const el = $('flash'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); G.shout(`<span>${q.em}</span><b>${esc(q.name)}</b>`, 'place', 1500); G.aside(`${q.name}!`); }
    if (t) { b.t = t; b.arrange(); }
  }
  const room = () => (innerWidth < innerHeight * 1.08 ? { head: 0, foot: Math.max(130, Math.min(210, innerHeight * 0.17)), side: 2, under: 14, x0: 14, x1: 14 } : { head: -34, foot: -34, side: 0, shift: -Math.min(62, innerWidth * 0.052) });
  const serve = () => { const s = t.site; if (s !== b.site || b.back1) { b.back1 = null; b.serve(s); siteT = 0; b.glow(null); st.ghosts = []; if (s) G.play('plop'); } };

  /* ---------- what happens ---------- */
  function ev(name, p, m, v) {
    if (state !== 'run') return;
    if (name === 'go') { G.play('drop'); st.puff(m.x, m.y + 0.5, 5); return; }
    if (name === 'gate') { // through the gate
      const s = v, x = s.gate.x + 1.5, y = s.gate.y + 0.4;
      G.play('cup', [Math.min(4, t.streak), 5]); st.pop(x, y, '#ffd23f', 12); st.ring(x, y, '#ffe27a', 1);
      if (t.streak > 0 && t.streak % 10 === 0) { G.shout(`<b>${t.streak} in a row!</b>`, 'gold', 1200); G.play('cheer'); st.confetti(x, y, 40, 0, -5); }
      passed(); return;
    }
    if (name === 'miss') { // into the net
      sag.push({ i: v.i, x: m.x, t: st.t }); G.play('plop'); G.play('oh'); st.shake = 0.35; st.puff(m.x, m.y, 9, 1.2); G.shout(`<b>${pick(['Oh!', 'Missed!', 'Oops!'])}</b>`, '', 800);
      if (!t.over) passed();
      return;
    }
    if (name === 'star') { G.play('star', (t.stars - 1) % STARS_FOR); st.twinkle(m.x, m.y, 14, '#ffd23f', 0.24); return; }
    if (name === 'more') { G.play('back'); G.shout('<b>+1 marble!</b>', 'gold', 1300); G.aside('One more marble!'); return; }
    if (name === 'over') { finish(); return; }
    st.on(name, p, m, v);
  }
  /** The next section begins. */
  function passed() {
    const w = t.placeOf(t.at);
    if (w !== place) nextPlace = w;
    const f = flags.find((q) => !q.done && t.metres >= q.m);
    if (f) { f.done = true; G.play('best'); G.shout(f.me ? '<b>New best!</b>' : `<b>Past ${esc(f.name)}!</b>`, 'gold', 1400); G.aside(f.me ? 'A new best!' : `You passed ${f.name}!`); st.confetti(TW / 2, t.now.y + 2, 40, 0, -4); }
    serve();
  }
  function bench(name, p, ok, s) {
    if (name === 'put') {
      st.land(p); G.play('snap');
      if (ok) { const x = s.gate.x + 1.5; G.play('metre', Math.min(4, t.streak + 1)); st.twinkle(x, s.gate.y + 0.3, 12, '#7dffa8', 0.2); told = 0; } else if (t.way.waits && ++told % 2) G.aside(pick(['Not yet!', 'Nearly!', 'Try another place!']));
      serve();
    }
  }
  function finish() {
    state = 'over'; b.open = false; b.held.clear(); st.hands = []; resultT = 0; st.after(1.1, card);
  }
  function card() {
    state = 'end';
    const m = t.metres, r = book.rolled({ way, m, day }), l = day ? book.others(way, true) : book.others(way), next = l.filter((q) => q.m > m).pop();
    const line = r.best ? 'A new best!' : r.dayBest ? 'Your best today!' : next ? `${esc(next.name)} got ${next.m} m!` : `Your best is ${book.best(way)} m`;
    $('end').innerHTML = `<div class="mb3-dist${r.best || r.dayBest ? ' best' : ''}"><b>${m}</b> m</div><p class="mb3-line">${line}</p>
      <div class="mb3-facts"><span>⭐ <b>${t.stars}</b></span><span>In a row <b>${t.best}</b></span><span>${WAYS3[way].em} ${WAYS3[way].name}</span></div>
      <div class="roll-row"><button class="roll-big mb3-green" data-tower="${day ? 'day' : 'new'}">↺ Again</button>${day ? '<button class="roll-big ghost" data-tower="new">🎲 Surprise</button>' : ''}<button class="roll-big ghost" data-do="towers" aria-label="Back">☰</button></div>`;
    G.show('hud', false); G.open('endScreen');
    G.play(r.best || r.dayBest ? 'won' : 'crown'); G.say(`${m} metres! ${r.best ? 'A new best!' : r.dayBest ? 'Your best today!' : ''}`);
    G.won();
  }

  /* ---------- every picture ---------- */
  function look(dt) {
    const s = t.site, far = t.at * TH - 0.55 + (s && s.i > t.at || !s ? 1.6 : 0), k = dt ? 1 - Math.exp(-dt * 3.4) : 1;
    scroll += (far - scroll) * k;
    st.d.oz = ROWS + scroll; st.scrolled = scroll;
  }
  function tick(dt) {
    if (!st || !t) return;
    if (state === 'run') {
      t.step(dt, ev);
      if (state === 'run' && nextPlace != null && !t.rolling && t.hold < t.full - 0.35) setPlace(nextPlace);
      if (state === 'run' && t.site !== b.site) serve();
      siteT += dt;
      // help when it takes long: the piece, and then the place
      const h = t.way.waits ? [9, 17] : saved.roll2 ? null : [5, 9];
      if (h && b.site && !b.held.size) { if (siteT > h[0]) b.glow(b.site.best); if (siteT > h[1] && !st.ghosts.length) st.ghosts = [{ ...b.site.best }]; }
      if (!saved.roll2 && t.at > 2) { saved.roll2 = 1; book.keep(); }
    }
    look(dt);
    const cur = t.now, from = Math.max(0, t.at - 1), secs = t.list.slice(from, t.at + 3), parts = [];
    for (const s of secs) { const m = t.made(s); for (const p of m.parts) if (!p.gone && p.k !== 'gate' && p.k !== 'start') { p.clk = m; parts.push(p); } }
    st.parts = parts; st.walls = null; st.running = false; st.clock = cur.m ? cur.m.t : 0;
    const q = t.made(cur).marbles[0];
    st.marbles = state === 'run' || resultT < 1 ? [q] : [];
    st.stars = secs.filter((s) => s.star).map((s) => Object.assign(s.star, s.star.got === 1 ? { got: st.t || 1e-6 } : {}));
    // where the marble will come along in the gap
    const site = b.site, dots = [];
    const line = st.hint || (site && site.line && state === 'run' ? { path: site.line, ok: site.ok } : null);
    if (line) { let x = -9, y = -9; for (const [a, c] of line.path) if (c > (site ? site.y + 2.4 : 0) && (a - x) ** 2 + (c - y) ** 2 > 0.2) { dots.push({ x: a, y: c, r: 0.085, c: line.ok ? '#1fb866' : st.T.dots, a: 1 }); x = a; y = c; } }
    st.dots = dots;
    paint();
  }
  /** Distance, marbles, stars, and the flags at the side. */
  function paint() {
    const m = t.metres, key = `${m} ${t.balls} ${t.stars}`;
    if (key !== hud) { hud = key; $('m').innerHTML = `${m}<small> m</small>`; $('lives').innerHTML = `${Array.from({ length: Math.max(0, t.balls) }, () => G.ball(book.ball, G.kid, 72)).join('')}<span><i style="width:${((t.stars % STARS_FOR) / STARS_FOR) * 100}%"></i><em>⭐ ${t.stars % STARS_FOR}/${STARS_FOR}</em></span>`; }
    const V = st.view, x = V.left - FRAME * V.px * 0.5;
    flags.forEach((f, i) => { const el = G.root.querySelector(`[data-flag="${i}"]`); if (!el) return; const [, y] = st.spot(0, f.m + 0.5), on = y > 60 && y < V.H + 30; el.style.display = on ? '' : 'none'; if (on) el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; });
  }
  /** The wall behind, the posts, the nets and the gates. */
  function draw(d) {
    const T = THEMES[PLACES3[place].id], P = d.at(0, 0, 0), top = Math.floor(scroll) - 1, more = st.up ? 4 : 1.6, end = top + ROWS + 1.4 + more, F = T.frame, mat = T.candy ? MAT.swirl : T.steel ? MAT.metal : T.snowy ? MAT.gloss : MAT.wood, mid = scroll + (ROWS + more - 1.6) / 2, H = (ROWS + more + 1.6) / 2, put = (l, glow = 0) => { for (const q of l) d.add(P, q, 1, null, q.hot || glow); };
    put([box(TW / 2, mid, 0.63, TW / 2 + 0.1, H, 0.08, T.panel, 0), ...[-0.26, TW + 0.26].map((x) => box(x, mid, 0.16, 0.26, H, 0.5, F, mat))]);
    for (let y = top; y <= end; y++) {
      for (let x = 1; x < TW; x++) d.add(P, { m: 'peg', p: [x, 0.545, -y], s: [0.05, 0.05, 0.02], c: T.holes, mat: MAT.soft, turn: [0, Math.PI / 2] }, 1);
      for (const x of [-0.26, TW + 0.26]) if (y % 2 === 0) put([box(x, y, 0.14, 0.29, 0.07, 0.52, shade(F, 0.86), mat)]);
    }
    if (top <= 0) put([box(TW / 2, -0.75, 0.16, TW / 2 + 0.7, 0.26, 0.5, F, mat)]);
    for (const s of t.list) { if (s.y + TH < top || s.y > end) continue; gate(d, P, s, T, put); }
    const s0 = t.list[0]; if (top < 2) hopper(d, P, s0.gx, 0, t.at === 0 && !t.rolling ? t.hold / t.full : 0, T, put);
  }
  /** The net across the tower, with the gate in it. */
  function gate(d, P, s, T, put) {
    const x = s.gate.x, y = s.gate.y, dip = sag.filter((q) => q.i === s.i).map((q) => ({ x: q.x, k: Math.exp(-(st.t - q.t) * 2.6) * Math.cos((st.t - q.t) * 11) })), stripes = ['#ff5f7a', '#ffffff'], low = (u) => dip.reduce((a, q) => a + q.k * 0.4 * Math.max(0, 1 - Math.abs(u - q.x) / 2.2), 0);
    for (let i = 0; i < TW * 2; i++) { const u = i / 2 + 0.25; if (u > x - 0.05 && u < x + 3.05) continue; const h = 0.86 + low(u) + 0.05 * Math.sin(i * 1.3); put([box(u, y + h, 0.05, 0.255, 0.05, 0.42, stripes[i % 2], MAT.soft, (low(u + 0.2) - low(u - 0.2)) / 0.4)]); }
    hopper(d, P, x, y, t.now.y === y && !t.rolling ? t.hold / t.full : 0, T, put, s.ok || s.state === 'done');
  }
  /** A gate: a golden funnel with little lamps that go out while the marble waits in it. */
  function hopper(d, P, x, y, left, T, put, good = false) {
    const c = good ? '#33c46a' : '#ffb31f', near = st.marbles[0] && Math.abs(st.marbles[0].y - y - 0.5) < 0.5;
    put([...bar(x, y + 0.06, x + 1.02, y + 0.95, c, { rail: false }), ...bar(x + 1.98, y + 0.95, x + 3, y + 0.06, c, { rail: false }), box(x + 1.5, y + 0.52, 0.36, 1.45, 0.42, 0.03, good ? '#d8f8e2' : '#fff0cc', MAT.soft)], good ? 0.12 : 0);
    if (left > 0 && near) { put([box(x + 1.5, y + 1.02, -0.1, 0.44, 0.05, 0.3, '#5b6795', MAT.metal)]); for (let i = 0; i < 5; i++) { const on = left > i / 5; put([rodD(x + 0.7 + i * 0.4, y + 1.24, -0.36, 0.13, 0.05, on ? (left < 0.34 ? '#ff5b5b' : '#ffe14d') : shade(T.frame, 0.6), on ? MAT.glow : MAT.soft)], on ? 0.5 : 0); } }
  }
  function leave() { if (state === 'run' && t && t.metres > 0) book.rolled({ way, m: t.metres, day }); state = 'off'; if (b) { b.open = false; b.t = null; b.give = []; b.held.clear(); } if (st) { st.more = null; st.hint = null; st.busy = false; st.tray = null; st.arrange = () => G.b?.arrange(); } G.root.classList.remove('tower'); }

  return {
    open, start(o) { start(o); st.arrange = () => b.arrange(); b.arrange(); }, stop: leave, tick, title: () => (day ? 'Today’s tower' : 'Surprise tower'), again() { leave(); G.enter('roll', { day }); },
    get tower() { return t; }, get bench2() { return b; }, get state() { return state; },
    place() { if (st && t) { const r = room(); if (JSON.stringify(r) !== JSON.stringify(st.room)) { st.room = r; st.layout(); b.arrange(); } } },
    bench() { return undefined; },
    click(el, q) {
      if (q.do === 'towers') { G.home(); open(); return true; }
      if (q.tower) { const o = { day: q.tower === 'day' }; if (state === 'end') leave(); G.enter('roll', o); return true; }
      return false;
    },
    tway(id) { book.way = id; render(); G.say(WAYS3[id].say); },
    frame(dt) { b?.frame(dt); },
  };
}
export { dotsOf, HUE, clamp, colourOf, rodX };
