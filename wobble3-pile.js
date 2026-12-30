/*
 * wobble3-pile.js — Pile them up: a balloon brings one animal after the other, and you choose where it lands. How many can the
 * bridge hold? A full row goes home, so it never ends; it is over when the bridge tips. Three speeds; a surprise pile, or
 * today's, which is the same for everybody. (The rules: wobble3-heap.js. Playing it together: wobble3-duo.js.)
 *
 *   PileView     shows a heap on the stage and reads the fingers; also used by wobble3-duo.js
 */
import { Heap, SPOTS, TALL, FALL, spotX, SPEED } from './wobble3-heap.js';
import { HALF, LEAN, TIP, WET } from './wobble3-sim.js';
import { SURF, TOP, SEA, EDGE, STEP } from './wobble3-stage.js';
import { PLACES } from './wobble3-levels.js';
import { WAYS } from './wobble3-save.js';
import { balloon, rod, box, clamp, lerp, orb } from './wobble3-looks.js';
import { MAT } from './roll3-things.js';
import { dayKey } from './roll-tracks.js';

const GOOD = '#35c27a', HM = '#ffb31f', BAD = '#ff4d6d', pick = (l) => l[Math.floor(Math.random() * l.length)];
/** How big they are here, and how much room each takes in the pile. */
const K = [0, 0.6, 0.68, 0.76, 0.84, 0.92, 1.0], high = (m) => K[m] * 1.23, UP = 7.6;
const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export class PileView {
  constructor(G, heap, { place = 'garden', figures = [G.figure(G.kid)], ev = () => {}, may = () => true, queue = true } = {}) {
    Object.assign(this, { G, h: heap, tell: ev, may, fingers: new Map(), acc: 0, creakAt: 0, tipped: 0, held: null, show: null, queue, air: 0, hint: null });
    const st = (this.st = G.stage()); st.scene({ place, plank: G.book.plank, tune: 'pile' }); st.room = { wide: 7.7, tall: 5.4, lz: 2.05 }; st.layout(); st.high = 0;
    st.paint = (d) => this.paint(d);
    figures.forEach((f, i) => st.actor(`me${i}`, { ...f, m: 0, k: 0.86 }).ride(heap.b.me[i].x, -0.72));
    heap.ev = (n, ...a) => this.on(n, ...a);
    this.sky = { x: 0, z: this.roof() }; this.bring();
    G.meter(true);
  }
  /** How high the pile on a column is. */
  top(i) { return this.h.cols[i].reduce((a, q) => a + high(q.m), 0); }
  roof() { return SURF + Math.max(3.6, Math.max(...SPOTS.map((i) => this.top(i))) + 1.3); }
  actor(a) { return this.st.actor(`p${a.id}`); }
  /** The ones that come next get their places. */
  bring() {
    const { st, h } = this;
    h.list.forEach((a, k) => { let o = this.actor(a); if (!o) { o = st.actor(`p${a.id}`, { who: a.who, m: a.m, k: K[a.m] * 0.8, sit: 1, pips: a.m }); o.set(9.5, -0.5, UP); } o.nx = k; });
  }
  tick(dt) {
    const { h, st, G } = this, { b } = h;
    this.acc = Math.min(0.12, this.acc + dt); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; h.step(); }
    if (b.wetT > 0 || h.over) { const u = WET - Math.max(0, b.wetT), s = this.tipped; st.th = u < 0.35 ? lerp(this.th0, s * 0.6, u / 0.35) : s * 0.6 * Math.exp(-(u - 0.35) * 2.3) * Math.cos((u - 0.35) * 5.5); } else st.th = b.th;
    b.me.forEach((m, i) => { const a = st.actor(`me${i}`); if (!a.wet && !a.jump && !h.over) { a.u == null ? a.ride(m.x, -0.72) : (a.u = m.x); } a.hold = b.creaking ? 1 : 0; });
    for (const i of SPOTS) { let up = 0; h.cols[i].forEach((a) => { const o = this.actor(a), y = up; up += high(a.m); if (!o || o.jump || h.over) return; o.up = (o.up ?? y) + (y - (o.up ?? y)) * (1 - Math.exp(-dt * 11)); if (o.u == null) o.ride(spotX(i), 0.1, o.up); else o.u = spotX(i); o.hold = b.creaking ? 1 : 0; o.pips = 0; }); }
    // the one under the balloon, and the queue
    const k = 1 - Math.exp(-dt * 9); this.air += dt;
    this.sky.z += (this.roof() - this.sky.z) * k * 0.6; this.sky.x += (spotX(h.at) - this.sky.x) * k * 1.4;
    st.high = h.over ? -2.4 : Math.max(0, this.roof() - SURF - 6.0);
    if (h.over) h.list.forEach((a) => { const o = this.actor(a); if (o) { o.z += dt * 2.2; o.x += dt * 0.5; } }); // (they float away)
    else h.list.forEach((a, n) => {
      const o = this.actor(a); if (!o) return;
      const come = n === 0, X = come ? this.sky.x + Math.sin(this.air * 1.7) * 0.08 : this.row(n)[0], Z = come ? this.sky.z + Math.sin(this.air * 2.3) * 0.05 : this.row(n)[1], kk = K[a.m] * (come ? 1 : 0.7);
      if (come && !h.now) { o.x += (X - o.x) * k * 0.9; o.z += (Math.max(Z, this.sky.z) - o.z) * k * 0.9; } else { o.x += (X - o.x) * k; o.z += (Z - o.z) * k; }
      o.y += ((come ? 0.1 : -0.6) - o.y) * k; o.k += (kk - o.k) * k; o.face = Math.PI; o.glow = 0;
    });
    if (!h.over) for (const f of h.falls) { const o = this.actor(f), u = clamp(f.t / FALL, 0, 1), [x, y, z] = st.pos(spotX(f.i), this.top(f.i), 0.1); o.x += (x - o.x) * k * 1.5; o.y = y; o.z = lerp(f.z0 ?? (f.z0 = o.z), z, u * u); o.k = K[f.m]; o.pips = f.m; o.glow = 0; }
    this.aim(); this.sound(); this.meter(); this.gull(dt);
    void G;
  }
  row(n) { const V = this.st.view, w = V.half * (V.W / V.H), z = this.st.high * 0.9; return V.up ? [-1.8 + (n - 1) * 1.8, V.lz + V.half * 0.6 + z] : [-w + 1.75 + Math.max(0, 74 / this.st.unit - 1) + (n - 1) * 1.35, V.lz + V.half * 0.6 + z]; }
  /** The dotted line: where it will come to rest. */
  aim() {
    const { h, st } = this, i = this.held ?? this.hint;
    if (!h.now || h.over || h.b.wetT > 0) { st.aim = null; return; }
    const at = i ?? h.at, a = h.rest(at), r = Math.abs(a) / LEAN;
    st.aim = { a, c: r < 0.62 ? GOOD : r <= 1 ? HM : BAD };
  }
  sound() { const { h, st, G } = this, { b } = h; if (b.creaking && G.T > this.creakAt) { const u = b.bad / TIP; this.creakAt = G.T + lerp(0.5, 0.2, u); st.snd.play('creak', u); st.shake = Math.max(st.shake, 0.12 + u * 0.35); } }
  meter() { const { h, G, st } = this, el = G.level, x = clamp(-st.th / 0.36, -1, 1), bad = h.b.wetT > 0 ? 0 : clamp(h.b.bad / TIP, 0, 1), key = `${x.toFixed(2)} ${bad.toFixed(2)} ${h.b.creaking}`; if (!el || key === this.metered) return; this.metered = key; el.style.setProperty('--x', x.toFixed(3)); el.style.setProperty('--bad', bad.toFixed(2)); el.classList.toggle('bad', h.b.creaking); }
  gull(dt) {
    const { h, st } = this, g = h.b.gull;
    if (!g || g.st === 'gone') { st.gull = null; return; }
    const q = (st.gull ||= { x: 9, y: -0.2, z: 5, fly: 1 }), [px, , pz] = st.pos(spotX(g.at), this.top(g.at) + 0.1), u = clamp((h.b.t - g.t) / 2.6, 0, 1), s = Math.sign(g.at);
    if (g.st === 'come') { q.x = lerp(s * 10, px, u) + Math.sin(u * 9) * (1 - u) * 1.2; q.z = lerp(5.2, pz, u * u) + Math.sin(u * Math.PI) * 0.7; q.fly = 1; } else if (g.st === 'sit') { q.x = px; q.z = pz; q.fly = 0; } else { q.x += s * dt * 5; q.z += dt * 4.6; q.fly = 1; }
  }

  /* ---------- what happens ---------- */
  on(name, x, y) {
    const { st, h } = this, S = st.snd;
    if (name === 'come') this.bring();
    else if (name === 'drop') { S.play('drop'); this.bring(); this.sky.gone = { x: this.sky.x, z: this.sky.z, m: x.m, t: st.t }; }
    else if (name === 'swap') { S.play('pick'); }
    else if (name === 'land') { const o = this.actor(x), [px, , pz] = st.pos(spotX(x.i), this.top(x.i) - high(x.m)); o.up = this.top(x.i) - high(x.m); o.ride(spotX(x.i), 0.1, o.up); o.flat = 1.5; o.pips = 0; for (const a of h.cols[x.i]) if (a !== x) this.actor(a).flat = 0.9; S.play('land', x.m); st.snd.next(0.9); st.shake = Math.max(st.shake, 0.05 + x.m * 0.05); st.dust(px, -0.4, pz, 3 + x.m); }
    else if (name === 'row') { S.play('row'); x.forEach((a, n) => { const o = this.actor(a), s = n < 4 ? -1 : 1, j = n < 4 ? 3 - n : n - 4; st.after(j * 0.09, () => { o.pips = 0; o.hold = 0; o.leap(s * (6.3 + (j % 4) * 0.75), 3.2 + (j % 2) * 0.9, TOP + STEP, { dur: 0.8, high: 2 + j * 0.2, flip: s, then: (q) => { q.dance = 1; q.sit = 0; st.hearts3(q.x, q.y, q.z + 0.9, 2); st.after(2.6, () => { q.dance = 0; q.speed = 2.6; q.walk(s * 12, q.y, q.z); st.after(3, () => st.actor(`p${a.id}`, null)); }); } }); }); }); }
    else if (name === 'hurry') S.play('hurry');
    else if (name === 'creak') S.play('creak', 0.2);
    else if (name === 'phew' && x > 0.7) S.play('phew');
    else if (name === 'gull') S.play('gull');
    else if (name === 'shoo') S.play('flap');
    else if (name === 'splash') this.splash(x);
    this.tell(name, x, y);
  }
  splash({ side }) {
    const { st, h } = this; this.tipped = side; this.th0 = st.th; this.fingers.clear(); this.held = null; st.aim = null;
    st.snd.play('tip'); st.shake = 1; let n = 0;
    const dive = (a, late, far) => { a.hold = a.dance = 0; const y = -2.2 - (n % 4) * 0.7, x = clamp(a.x + side * far + (n % 3) * 0.5, -5, 5), i = n++; st.after(late, () => a.leap(x, y, SEA, { dur: 0.6 + (n % 5) * 0.05, high: 0.8, flip: -side, then: (o) => { o.wet = 1; o.sit = 0; st.splashAt(o.x, o.y, 0.5 + o.k * 0.4); if (i % 3 === 0) st.snd.play('splash', 0.7); o.speed = 1.2; o.walk(o.x + side * 0.6, y, SEA); } })); };
    h.b.me.forEach((m, i) => dive(st.actor(`me${i}`), 0, 0.6));
    for (const i of SPOTS) h.cols[i].forEach((a, j) => dive(this.actor(a), 0.05 + j * 0.09, 0.8 + j * 0.5));
    for (const a of [...h.falls, ...h.list.slice(0, 1)]) { const o = this.actor(a); if (o && h.falls.includes(a)) dive(o, 0.1, 0.4); }
  }

  /* ---------- fingers ---------- */
  col(px, py) { const [x] = this.st.at(px, py, 0.1), i = clamp(Math.round(x / 1.2 + (x < 0 ? 0 : 0)), -4, 4); return i || (x < 0 ? -1 : 1); }
  who(x) { return this.h.b.me.length > 1 ? (x < 0 ? 0 : 1) : 0; }
  down(id, px, py) {
    const { st, h, G } = this, { b } = h, F = { x0: px, y0: py, px, py, t: st.t }, U = st.unit;
    if (h.over || b.wetT > 0) return;
    if (st.gull && ['come', 'sit'].includes(b.gull?.st)) { const [a, c] = st.spot(st.gull.x, st.gull.y, st.gull.z + 0.5); if (Math.hypot(a - px, c - py) < Math.max(U, 40)) { b.shoo(); return; } }
    if (this.queue && this.may('swap')) for (let k = 1; k < h.list.length; k++) { const o = this.actor(h.list[k]), [a, c] = st.spot(o.x, o.y, o.z + 0.45); if (Math.hypot(a - px, c - py) < Math.max(0.62 * U, 32)) { if (h.swap(k)) this.bring(); return; } }
    const [x] = st.at(px, py, -0.72), i = this.who(x), me = st.actor(`me${i}`), [ax, ay] = st.spot(me.x, me.y, me.z + 0.55), low = this.may('walk') && py > st.spot(0, -0.72, SURF - 0.25)[1];
    const own = this.may('walk') && Math.abs(ax - px) < Math.max(0.55 * U, 30) && Math.abs(ay - py) < 0.75 * U;
    this.fingers.set(id, F); F.i = i;
    if (low || own) { F.kind = 'me'; F.own = own && !low; if (!F.own) b.walk(x, i); return; }
    if (!this.may('drop') || h.falls.length > 3) { F.kind = 'none'; return; }
    F.kind = 'drop'; this.held = this.col(px, py); h.aim(this.held); st.snd.play('tap');
    void G;
  }
  move(id, px, py) { const F = this.fingers.get(id), { h, st } = this; if (!F) return; F.px = px; F.py = py; if (F.kind === 'me') { if (Math.abs(px - F.x0) > 10) F.own = false; if (!F.own) h.b.walk(st.at(px, py, -0.72)[0], F.i); } else if (F.kind === 'drop') { const c = this.col(px, py); if (c !== this.held) { this.held = c; h.aim(c); } } }
  up(id, lost) {
    const F = this.fingers.get(id), { h, st, G } = this;
    if (!F) return;
    this.fingers.delete(id);
    if (F.kind === 'me' && F.own && st.t - F.t < 0.3 && this.may('drop')) { this.held = this.col(F.px, F.py); F.kind = 'drop'; } // (a tap on my own character: they mean the column)
    if (F.kind !== 'drop') return;
    const i = this.held; this.held = null;
    if (lost || i == null || !h.now) return;
    if (!h.free(i)) { G.play('no'); G.tells('That one is as high as it goes!', 2); return; }
    h.drop(i);
  }

  /* ---------- more to draw: the balloons, and the ring where it lands ---------- */
  paint(d) {
    const { st, h } = this, K2 = { 1: 1, 2: 2, 3: 3, 4: 1, 5: 2, 6: 3 };
    const fly = (x, y, z, m, k = 1) => { const r = (0.52 + K2[m] * 0.09) * k; d.model(st.pose(x, y, z + 0.32 * k, 0, 1), [rod(0, 0, 0, 0.018, 0.34 * k, '#ffffff', MAT.gloss)]); d.model(st.pose(x, y, z + 0.6 * k + r * 1.2, Math.sin(st.t * 1.4 + m) * 0.05, k), balloon(K2[m]), k); };
    for (const [n, a] of h.list.entries()) { const o = this.actor(a); if (o) fly(o.x, o.y, o.z + 1.5 * o.k * 0.94, a.m, n ? 0.5 : 0.82); }
    const g = this.sky.gone; if (g) { const u = st.t - g.t; if (u < 2.2) fly(g.x + u * 0.8, 0.1, g.z + 1 + u * u * 2.4, g.m, 0.82); }
    if (h.now && !h.over) { // where it will land
      const i = this.held ?? h.at, up = this.top(i), P = st.tilted(spotX(i), up + 0.03, 0.1), u = 0.5 + 0.5 * Math.sin(st.t * 6), c = st.aim?.c || GOOD, full = !h.free(i);
      d.model(P, [box(0, 0, 0, 0.5, 0.42, 0.02, full ? BAD : c, MAT.glow)], 1, 0.35 + 0.2 * u);
      const top = this.sky.z - 0.12, z0 = SURF + up; for (let z = z0 + 0.35; z < top; z += 0.34) d.later.push({ P: Float64Array.from(st.pose(this.sky.x, 0.1, z)), q: { ...orb(0, 0, 0, 0.045, '#ffffff', MAT.glow), hot: 0.6 } });
    }
    if (this.marks) for (const q of this.marks) q(d, st);
  }
}

export function pileMode(G) {
  const { $, book, saved, esc } = G;
  let v = null, h = null, day = false, way = 'slow', state = 'off', told = {}, place = 'garden', goals = [], stay = 0;
  const list = (l, mine) => { const rows = [...l, ...(mine ? [{ id: G.kid.id, name: G.kid.name, m: mine, me: true }] : [])].sort((a, c) => c.m - a.m).slice(0, 5); return rows.length ? `<ol>${rows.map((q) => `<li class="${q.me ? 'me' : ''}">${G.me(q.me ? G.kid : G.family().find((k) => k.id === q.id) || { id: q.id })}<b>${esc(q.name)}</b><em>${q.m}</em></li>`).join('')}</ol>` : ''; };
  function render() {
    const w = book.way;
    $('list').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button><h2>Pile them up</h2><p class="roll-sub mb3-rule">How many can the bridge hold?</p>
      <div class="mb3-ways2">${Object.entries(WAYS).map(([id, q]) => `<button data-pway="${id}" aria-pressed="${id === w}"><span>${q.em}</span>${q.name}</button>`).join('')}</div>
      <div class="mb3-roads"><div><button class="roll-big mb3-day" data-pile="day"><span>📅</span><b>Today’s pile<small>The same for everybody</small></b></button>${list(book.others(w, true), book.today(w)) || '<p>Nobody has been here today. Be the first!</p>'}</div>
      <div><button class="roll-big mb3-sur" data-pile="new"><span>🎲</span><b>Surprise pile<small>Always a new one</small></b></button>${list(book.others(w), book.best(w)) || '<p>How many can you pile up?</p>'}</div></div>`;
  }
  const open = () => { render(); G.open('listScreen'); };
  function start(o = {}) {
    day = !!o.day; way = book.way; state = 'run'; told = {}; stay = 0;
    const seed = o.seed ?? (day ? seedOf(`pile ${dayKey()}`) : Math.floor(Math.random() * 1e9));
    place = PLACES[seed % PLACES.length].id;
    h = new Heap({ seed, way }); v = new PileView(G, h, { place, ev });
    const mine = day ? book.today(way) : book.best(way);
    goals = [...book.others(way, day).map((q) => ({ m: q.m, name: q.name, p: G.family().find((k) => k.id === q.id) || { id: q.id } })), ...(mine ? [{ m: mine, name: 'My best', p: G.kid, me: true }] : [])].sort((a, c) => a.m - c.m);
    G.hud({ help: false, side: '<div class="wb3-num" data-r="num"></div>' }); paint();
    G.say(pick(['Pile them up!', 'How many can the bridge hold?']));
    if (!saved.pile1) { G.bubble('Tap where it should land!', 6); st1(); }
  }
  const st1 = () => { G.st.after(0.9, () => state === 'run' && G.say('Tap where it should land!')); };
  /** How many, and whose number comes next. */
  function paint() { const g = goals.find((q) => q.m >= h.n), el = $('num'); if (el) el.innerHTML = `<b>${h.n}</b>${g ? `<span>${G.me(g.p)}<em>${g.m}</em></span>` : ''}`; }
  function ev(name, x) {
    if (name === 'land') {
      paint(); const n = h.n, el = $('num'); el?.classList.remove('bump'); void el?.offsetWidth; el?.classList.add('bump');
      const beat = goals.filter((g) => g.m === n - 1);
      if (n === 2 && !saved.pile1) { G.tells('Slide yourself along the bridge to keep it level!', 4.5); saved.pile1 = 1; book.keep(); }
      else if (beat.length && n > 1) { const g = beat.at(-1); G.shout(g.me ? '<b>New best!</b>' : `<b>${esc(g.name)}: beaten!</b>`, 'gold wb3-at', 1600); G.say(g.me ? 'A new best!' : `More than ${g.name}!`); G.play('best'); G.st.party(50); } else if (n % 10 === 0) { G.shout(`<b>${n}!</b>`, 'gold wb3-at', 1300); G.say(`${n}!`); G.play('cheer', 0.8); G.st.party(30); }
    } else if (name === 'row') { G.shout('<b>A full row!</b>', 'wb3-at', 1300); G.say('A full row! They go home.'); }
    else if (name === 'creak') { if (!told.creak) { told.creak = 1; G.tells('It creaks! Go to the other side!', 2.2); } }
    else if (name === 'phew' && x > 1.2) G.shout('<b>Phew!</b>', 'wb3-at', 900);
    else if (name === 'perch' && !told.gull) { told.gull = 1; G.tells('A seagull! Tap it!', 3); }
    else if (name === 'splash') over();
  }
  function over() {
    if (state !== 'run') return;
    state = 'over'; G.bubble(''); G.shout('<b>Splash!</b>', 'wb3-at', 1700); G.say('Splash!');
    G.st.after(2.5, card);
  }
  function card() {
    if (state !== 'over') return;
    state = 'end';
    const m = h.n, r = book.piled({ way, m, day }), top = day ? r.dayBest : r.best, l = list(book.others(way, day), day ? book.today(way) : book.best(way));
    G.root.classList.remove('talk');
    $('end').innerHTML = `<div class="mb3-dist ${top ? 'best' : ''}"><b>${m}</b> piled up!</div><div class="mb3-facts">${top && (day ? r.wasDay : r.was) ? `<span>${day ? 'Best today' : 'New best'}! Before: <b>${day ? r.wasDay : r.was}</b></span>` : top ? '' : `<span>My best${day ? ' today' : ''}: <b>${day ? book.today(way) : book.best(way)}</b></span>`}${h.rows ? `<span>Full rows: <b>${h.rows}</b></span>` : ''}</div>
      <div class="mb3-roads wb3-one">${l}</div>
      <div class="roll-row"><button class="roll-big mb3-green" data-pile="${day ? 'day' : 'new'}">▶ Again</button><button class="roll-big ghost" data-do="piles">🎲 Another</button><button class="roll-big ghost" data-do="menu" aria-label="Menu">☰</button></div>`;
    G.show('hud', false); G.open('endScreen'); G.play(top ? 'best' : 'over');
    G.st.after(0.4, () => G.say(top ? `${m}! A new best!` : `${m} piled up!`)); G.won();
  }
  function leave() { if (state === 'run' && h?.n > 1) book.piled({ way, m: h.n, day }); state = 'off'; G.meter(false); v = null; }
  return {
    open, start, stop: leave, get state() { return state; }, get heap() { return h; }, get view() { return v; },
    title: () => (day ? 'Today’s pile' : 'Surprise pile'), again() { leave(); G.enter('pile', { day }); }, running: () => state === 'run',
    tick(dt) { v?.tick(dt); if (state === 'run' && h.now && !v.held && !saved.pile1 && (stay += dt) > 9) { stay = 0; G.tells('Tap where it should land!', 3); } },
    down: (id, x, y) => state === 'run' && v.down(id, x, y), move: (id, x, y) => v?.move(id, x, y), up: (id, lost) => v?.up(id, lost),
    key(e, on) { if (state !== 'run') return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], n = SPOTS.indexOf(h.at); if (d && on) { e.preventDefault(); if (e.shiftKey) h.b.walk(h.b.me[0].x + d); else h.aim(SPOTS[clamp(n + d, 0, 7)]); } else if (on && [' ', 'Enter', 'ArrowDown'].includes(e.key) && !e.repeat) { e.preventDefault(); h.drop(); } },
    click(el, q) {
      if (q.do === 'piles') { G.home(); open(); return true; }
      if (q.pile) { if (state !== 'off') leave(); G.enter('pile', { day: q.pile === 'day' }); return true; }
      if (q.pway) { book.way = q.pway; render(); G.say(WAYS[q.pway].say); return true; }
      return false;
    },
  };
}
export { TALL, HALF, EDGE, SPEED, seedOf };
