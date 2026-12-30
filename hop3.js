/*
 * hop3.js — 🍎 Fruit Hop: its screens, what is said, and what happens around a run. One finger: tap to hop. Land on a fruit and
 * it bursts into juice and bounces you on; only running into it hurts.
 *
 *   orders      24 animals in eight places want a smoothie (hop3-orders.js). All open; three stars each: brought, without a
 *               bump, and the golden apple. Whoever got one runs with you from then on
 *   the run     as far as you can (hop3-road.js), with three hearts: a new road every time, or today's, the same for the whole
 *               family. Everybody's best is a flag beside the road
 *   together    side by side on one iPad (left half of the screen, right half), or one throws the fruit and the other hops
 *               (hop3-throw.js); on two iPads: hop3-duo.js
 *
 * The picture and the camera: hop3-stage.js. The rules: hop3-sim.js. What is saved: hop3-save.js. "Ow!": hop3-ow.js.
 */
import { HopStage, heroCell } from './hop3-stage.js';
import { Order, OrderRoad, LEVELS } from './hop3-orders.js';
import { NUMBERS, NumOrder, missionOf, say as sayNumber, TOPLEVEL } from './hop3-numbers.js';
import { Coach, wayFor, startLevel } from './hop3-coach.js';
import { cafeOf, GIFTS, giftById } from './hop3-cafe.js';
import { CafeScene } from './hop3-cafe-scene.js';
import { Road, endless, PLACES, NUMBER_LAND, placeById } from './hop3-road.js';
import { FRUITS, fruitById, some, word } from './hop3-fruit.js';
import { RUNNERS, runnerById, nameOf, MOVES } from './hop3-runners.js';
import { smoothie } from './hop3-looks.js';
import { hopBook, WAYS3, DONE, CLEAN, GOLD, CROWN } from './hop3-save.js';
import { owBox } from './hop3-ow.js';
import { ThrowRoad, basketFor } from './hop3-throw.js';
import { duoHop, forAll } from './hop3-duo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (l) => l[Math.floor(Math.random() * l.length)], Up = (w) => w[0].toUpperCase() + w.slice(1);
const HOW = {
  one: { em: '🙋', name: 'Just me', say: 'You run on your own!' },
  two: { em: '👫', name: 'Side by side', say: 'Two run together! Tap on your own side.' },
  throw: { em: '🤾', name: 'Throw and hop', say: 'One throws the fruit, and the other hops on it!' },
};
const NEXT = ['Hop, hop, hop!', 'Squash!', 'Splat!', 'Juicy!'], WOW = ['Wow!', 'Super!', 'Splendid!', 'Fantastic!'];
const ALL = [...LEVELS, ...NUMBERS], levelById = Object.fromEntries(ALL.map((l) => [l.id, l])), TABS = [...PLACES, NUMBER_LAND];
/** Today's road has the same number everywhere. */
export const seedOf = (day) => { let h = 5381; for (const c of `hop ${day}`) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return (h % 1e9) + 1; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const SAME = FRUITS.filter((f) => !f.need).map((f) => f.id); // (today's road: these fruit for everybody)

export function hop3Game(k) {
  const { app, say: speak, esc = (s) => String(s), device, onCleanup, soloShell, live = null, others = () => [], family = others, won = () => {}, report = () => {}, hero = null, getAudio = () => null, backHref = () => '#' } = k;

  return function hop(kid, { party = false } = {}) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const book = hopBook({ kid, device, live, others: family, hero, onCleanup, changed: () => { ow.load(); if (state === 'menu') repaint(); } }), saved = book.saved, cafe = cafeOf(book, kid.id);

    app.innerHTML = soloShell(kid, '🍎 Fruit Hop', `<div class="roll fh">
      <div class="fh-pad" data-r="pad"></div>
      <div class="fh-pops" data-r="pops"></div>
      <div class="fh-hud hidden" data-r="hud">
        <button class="roll-round fh-stop" data-r="stop" aria-label="Pause">☰</button>
        <div class="fh-left" data-r="left"></div>
        <div class="fh-mid" data-r="mid"></div>
        <div class="fh-right" data-r="right"></div>
      </div>
      <div class="fh-throws hidden" data-r="throws"></div>
      <div class="fh-cafe hidden" data-r="cafe"></div>
      <div class="hk3-shout fh-shout" data-r="shout" aria-live="polite"></div>
      <div class="fh-ask hidden" data-r="ask"></div>
      <div class="roll-screen" data-r="menuScreen"><div class="roll-panel r3-panel fh-panel">
        <a class="roll-round roll-back" href="${backHref(kid, party)}" aria-label="Back">‹</a>
        <h2>Fruit Hop</h2>
        <div class="fh-total" data-r="total"></div>
        <div class="fh-set"><button class="fh-mine" data-r="mine"></button><div class="fh-seg" data-r="hows"></div><div class="fh-seg" data-r="ways"></div></div>
        <div class="fh-go"><button class="roll-go fh-order" data-r="go"></button><button class="roll-go fh-cafego" data-r="cafego"></button><button class="roll-go fh-far" data-r="far"></button></div>
        <div class="fh-tabs" data-r="tabs"></div>
        <div class="r3-cards fh-cards" data-r="cards"></div>
        <div class="fh-more" data-r="more"></div>
      </div></div>
      <div class="roll-screen hidden" data-r="farScreen"><div class="roll-panel r3-panel fh-panel" data-r="farBoard"></div></div>
      <div class="roll-screen hidden" data-r="runnerScreen"><div class="roll-panel r3-panel fh-panel" data-r="dress"></div></div>
      <div class="roll-screen hidden" data-r="bookScreen"><div class="roll-panel r3-panel fh-panel" data-r="recipes"></div></div>
      <div class="roll-screen hidden fh-low" data-r="endScreen"><div class="roll-panel fh-end" data-r="end"></div></div>
      <div class="roll-screen hidden" data-r="stopScreen"><div class="roll-panel hk3-stopped" data-r="stopped"></div></div>
    </div>`);
    const root = app.querySelector('.fh'), $ = (n) => root.querySelector(`[data-r="${n}"]`), show = (n, on) => $(n).classList.toggle('hidden', !on);
    const SCREENS = ['menuScreen', 'farScreen', 'runnerScreen', 'bookScreen', 'endScreen', 'stopScreen'], open = (name) => { for (const n of SCREENS) show(n, n === name); };

    let ac = null, st = null, state = 'menu', cur = null, raf = 0, last = performance.now(), T = 0, idle = 0;
    const audio = () => { try { ac = getAudio(); } catch {} return ac; };
    const note = (t) => { const n = root.querySelector('[data-recnote]'); if (n) n.textContent = t; };
    const ow = owBox({ own: () => (saved.ow === 'mine' ? saved.owData : null), note });
    /** Says something. until: about when it has been said, so that nothing less important cuts it off. */
    let until = 0;
    const say = (t) => { if (!t) return; speak(t); until = T + 0.4 + t.length * 0.06; }, aside = (t) => { if (T >= until) say(t); };
    function stage() { if (!st) { st = new HopStage(root, { audio: () => ac, calm, sharp: saved.sharp ?? 0 }); mutes(); } return st; }
    const mutes = () => { if (st) { st.snd.silent = !!saved.mute; st.snd.music = !saved.quiet; } };

    /* ---------- little pictures ---------- */
    const FACES = RUNNERS.slice(1), LV = LEVELS;
    const facePos = (i) => `background-position:${(i % 10) * (100 / 9)}% ${Math.floor(i / 10) * 25}%`;
    const me = (p = kid) => `<span class="rt3-me" style="--kid:${esc(p.color || '#ff7a3d')}">${hero?.svg?.(p.id) || esc(p.avatar || '🙂')}</span>`;
    const face = (id, cls = '', p = kid) => (id === 'me' ? `<span class="fh-face me ${cls}">${me(p)}</span>` : `<span class="fh-face ${cls}" style="${facePos(Math.max(0, FACES.findIndex((r) => r.id === id)))}"></span>`);
    const picPos = (l) => (l.num ? `background-image:url(./hop3-cards2.webp);background-size:400% 300%;background-position:${(l.i % 4) * (100 / 3)}% ${Math.floor(l.i / 4) * 50}%` : `background-position:${(l.n % 4) * (100 / 3)}% ${Math.floor(l.n / 4) * 20}%`);
    const em = (f) => fruitById[f].em;
    const stars = (id) => `<span class="fh-stars3" aria-label="${book.starsOf(id)} of 3 stars">${[DONE, CLEAN, GOLD].map((b) => `<i class="${book.has(id, b) ? 'on' : ''}">⭐</i>`).join('')}${book.has(id, CROWN) ? '<u>👑</u>' : ''}</span>`;
    /** A glass, with what is in it, from the bottom up: [{ c, n }], out of so many. want: what should go in, faintly. */
    const cup = (list, size, { want = null, cls = '', full = false } = {}) => { const row = (l, k2 = '') => l.map((q) => `<i class="${k2}" style="height:${(q.n / size) * 100}%;background:${q.c}"></i>`).join(''); return `<span class="fh-cup ${cls}"><span>${want ? `<em>${row(want, 'ghost')}</em>` : ''}${row(list)}</span>${full ? '<s></s>' : ''}</span>`; };
    const layersOf = (order) => order.glass.map((q) => ({ c: fruitById[q.f].juice, n: q.n }));
    /** The glass of an order when it is ready: mixed, or in its layers. */
    const drink = (l, cls = '') => {
      if (l.num) return cup([...(l.fruit || 'ae')].map((c) => ({ c: fruitById[new Order({ row: c }).row[0]].juice, n: 1 })), l.fruit.length, { cls, full: true });
      const o = new Order(l), size = o.size, list = o.row ? o.row.map((f) => ({ c: fruitById[f].juice, n: 1 })) : o.want ? [{ c: smoothie(Object.keys(o.want).map((f) => fruitById[f].juice)), n: size }] : [{ c: smoothie([...(l.fruit || 'ae')].map((c) => new Order({ row: c }).row[0]).map((f) => fruitById[f].juice)), n: size }];
      return cup(list, size, { cls, full: true });
    };
    /** What an order asks for, as pictures. */
    function asks(l, small = false) {
      if (l.seq) { const q = l.seq, long = q.length > (small ? 5 : 10), list = long ? [...q.slice(0, 3), null, q[q.length - 1]] : q; return `<span class="fh-seq">${list.map((n) => (n == null ? '<em>\u2026</em>' : `<b>${n}</b>`)).join('')}</span>`; }
      if (l.quiz) return `<span class="fh-seq">${{ how: '<i>🍎🍎🍎</i><b>?</b>', next: '<b>3</b><b>4</b><b>5</b><b>?</b>', big: '<b>3</b><i>🐘</i><b>8</b>', more: '<b>4</b><em>+1</em><b>?</b>', plus: '<b>2</b><em>+</em><b>3</b><b>?</b>' }[l.quiz]}</span>`;
      const o = new Order(l);
      if (o.want) return Object.entries(o.want).map(([f, n]) => { const each = fruitById[f].adds; return `<span class="fh-want"><b>${n}</b>${small ? `<i>${em(f)}</i>` : `<span>${`<i>${em(f)}</i>`.repeat(n / each)}</span>`}</span>`; }).join('');
      if (o.row) return `<span class="fh-row">${o.row.map((f, i) => (small ? `<i>${em(f)}</i>` : `<span><i>${em(f)}</i>${i < o.row.length - 1 ? '<em>›</em>' : ''}</span>`)).join('')}</span>`;
      if (l.sum) return `<span class="fh-want"><b>?</b><em>+</em><b>?</b><em>=</em><b class="big">${l.sum}</b></span>${l.times > 1 && !small ? `<span class="fh-times">${'🥤'.repeat(l.times)}</span>` : ''}`;
      return `<span class="fh-want"><b>${l.any}</b><i>${small ? '🍓' : '🍓🍎🥝'}</i></span><span class="fh-not"><i>${em(o.no)}</i></span>`;
    }

    /* ---------- who plays ---------- */
    const kids = () => others(kid);
    const how = () => (duo ? duo.how() : HOW[saved.two] ? saved.two : 'one');
    /** The other one on this iPad: somebody of the family, or a guest. */
    const GUEST = { id: 'guest', name: 'Friend', avatar: '🙂', color: '#8a5cff' };
    const mate = () => { const l = [...kids(), GUEST]; return l.find((q) => q.id === saved.mate) || l[0]; };
    const runnerOf = (p) => {
      if (p.id === kid.id) return book.runner;
      const s = device.get(`hop.${p.id}`) || {}, r = runnerById[s.run3] ? s.run3 : p.id !== 'guest' && hero && hero.of(p.id).kind !== 'emoji' ? 'me' : 'pip';
      return r !== 'me' && r === book.runner ? (r === 'pip' ? 'kitten' : 'pip') : r;
    };
    const cellOf = (p) => { const c = heroCell(p, `me:${p.id}`); return c; };
    const player = (p, more = {}) => { const id = more.id || runnerOf(p), cell = id === 'me' ? cellOf(p) : null; return { p, id, cell, pic: cell ? { name: cell.name, h: cell.h } : null, ...more }; };
    /** Side by side on this iPad: me, and the other one (the small ones with a helper). */
    const pair = () => [player(kid), player(mate(), { help: !!saved.aid })];

    /* ---------- two iPads ---------- */
    const duo = party && live ? duoHop({ kid, others, live, esc, say, me, book, root: () => root, st: () => st, cur: () => cur, player, begin: (g) => beginTold(g), toMenu: () => toMenu(true), menu: () => state === 'menu' && repaint(), hear: (n, d) => fromFriend(n, d) }) : null;

    /* ---------- the first screen ---------- */
    const tabOf = (l) => l.tab || l.place, LIST = duo ? LV : ALL;
    let tab = (duo ? PLACES : TABS).some((p) => p.id === saved.tab) ? saved.tab : 'orchard';
    /** The order to do next: the first that isn't brought yet, from the place they are looking at on; then the ones without three stars. */
    function upNext(from = LIST.find((l) => tabOf(l) === tab)) {
      const l = [...LIST.slice(from.n), ...LIST.slice(0, from.n)];
      return l.find((q) => !book.has(q.id)) || l.find((q) => book.starsOf(q.id) < 3) || l[0];
    }
    const dist = (m) => `${Math.round(m).toLocaleString('en')} m`;
    function renderMenu() {
      const h = how(), l = upNext(), w = book.way, p2 = duo ? null : mate();
      $('total').innerHTML = `⭐ ${book.stars} / ${ALL.length * 3}${book.crowns ? ` <span>👑 ${book.crowns}</span>` : ''}`;
      $('mine').innerHTML = `${face(book.runner)}<span><b>${esc(runnerById[book.runner].name)}</b><small>${moveTag(book.runner)}</small></span>`;
      $('hows').innerHTML = duo ? duo.hows() : `${Object.entries(HOW).map(([id, q]) => `<button data-how="${id}" aria-pressed="${id === h}"><span>${q.em}</span>${q.name}</button>`).join('')}${h !== 'one' ? `<button class="fh-mate" data-r="mate" aria-label="Who plays with you? ${esc(p2.name)}">${me(p2)}<small>${esc(p2.name)}</small></button>${h === 'two' ? `<button class="fh-aid" data-r="aid" aria-pressed="${!!saved.aid}" aria-label="Help for ${esc(p2.name)}">🤝</button>` : ''}` : ''}`;
      $('ways').innerHTML = Object.entries(WAYS3).map(([id, q]) => `<button data-way="${id}" aria-pressed="${id === w}"><span>${q.em}</span>${q.name}</button>`).join('');
      $('go').innerHTML = `${face(l.who)}<span><b>▶ ${esc(l.name)}</b><small>${esc(nameOf(l.who))} is thirsty!</small></span>`;
      const gone = !cafe.open, wait = cafe.left;
      $('cafego').classList.toggle('hidden', !!duo); $('cafego').classList.toggle('locked', gone);
      $('cafego').innerHTML = `<span>${gone ? '🔒' : '☕'}</span><span><b>My café</b><small>${gone ? `${cafe.missing} more ${cafe.missing === 1 ? 'smoothie' : 'smoothies'} first` : wait ? `${wait} ${wait === 1 ? 'guest is' : 'guests are'} waiting` : 'Everybody is happy!'}</small></span>`;
      const best = book.best(w), top = book.others(w)[0];
      $('far').innerHTML = `<span>🏃</span><span><b>How far?</b><small>${w === 'help' ? 'Run as long as you like' : h !== 'one' ? (saved.pair?.[w] ? `Best together: ${dist(saved.pair[w])}` : 'How far together?') : best ? `My best: ${dist(best)}` : top ? `${esc(top.name)}: ${dist(top.m)}` : 'Run as far as you can!'}</small></span>`;
      $('tabs').innerHTML = (duo ? PLACES : TABS).map((q) => { const l = LIST.filter((x) => tabOf(x) === q.id), n = l.reduce((a, x) => a + book.starsOf(x.id), 0), all = l.length * 3; return `<button data-tab="${q.id}" aria-pressed="${q.id === tab}"${q.id === 'numbers' ? ' class="wide"' : ''}><span>${q.em}</span><b>${esc(q.short || q.name)}</b><small>${n === all ? '✅' : `⭐ ${n}/${all}`}</small></button>`; }).join('');
      $('cards').innerHTML = LIST.filter((q) => tabOf(q) === tab).map((q) => `<button class="r3-card fh-card${book.starsOf(q.id) === 3 ? ' all' : ''}" data-level="${q.id}"><span class="r3-pic fh-pic" style="${picPos(q)}"></span><span class="r3-name">${esc(q.name)}</span><span class="fh-asks">${asks(q, true)}</span>${stars(q.id)}</button>`).join('');
      $('more').innerHTML = `<button class="rt3-wide" data-r="recipes1">${drink(LV[1], 'mini')}<span><b>My recipes</b><small>${book.brought} of ${ALL.length} smoothies</small></span></button><button class="rt3-wide" data-r="runners1"><span class="fh-duo">${RUNNERS.filter((r) => r.id !== 'me' && book.openRunner(r)).slice(-3).map((r) => face(r.id)).join('')}</span><span><b>My friends</b><small>${RUNNERS.filter((r) => book.openRunner(r)).length} of ${RUNNERS.length} can run</small></span></button>`;
    }
    function repaint() { if (!root.isConnected) return; renderMenu(); if (!$('farScreen').classList.contains('hidden')) renderFar(); if (!$('runnerScreen').classList.contains('hidden')) renderRunners(); }
    let behindT = 0;
    /** Behind the menu somebody runs through the place they are looking at. */
    function behind() {
      if (state !== 'menu' || !root.isConnected) return;
      const l = LIST.find((q) => tabOf(q) === tab), road = l.num ? missionOf(l, { way: 'help', seed: 3 }).road : new OrderRoad(l, { way: 'help', seed: 3 }), q = player(kid);
      try { if (l.num) stage().pics(picsOf(l)); stage().preview(road, { id: q.id, pic: q.pic }, 3); if (q.cell) st.pics([q.cell]); } catch (e) { console.warn('Fruit Hop', e); }
    }
    const soonBehind = () => { clearTimeout(behindT); behindT = setTimeout(behind, 70); };
    function toMenu(told = false) {
      if (cur && !told) duo?.leave();
      left();
      state = 'menu'; cur = null; shout(''); book.refresh();
      for (const n of ['hud', 'ask', 'throws', 'cafe']) show(n, false);
      $('pops').innerHTML = '';
      open('menuScreen');
      renderMenu(); soonBehind();
    }

    /* ---------- a run starts ---------- */
    const ASIDE = [[], [0], [-0.5, 0.5], [-0.62, 0, 0.62], [-0.75, -0.25, 0.25, 0.75]];
    /** Two side by side: the left one runs a bit behind the right one, so they don't hide each other. (On two iPads I am in front.) */
    const lagOf = (i, n) => (n < 2 ? 0 : (duo ? i : n - 1 - i) * Math.min(0.5, 0.85 / (n - 1)));
    const NUMS10 = Array.from({ length: 10 }, (_, i) => i + 1), NUMS = NUMS10.slice(0, 9).map((n) => `n${n}`), STONES = Array.from({ length: 30 }, (_, i) => `n${(i + 1) * 100}`);
    /** The numbers that turn up on a mission (and on the blocks beside the Number Road). */
    const picsOf = (l, order = null) => { const l2 = [...new Set([...(l.place === 'numbers' ? NUMS10 : []), ...(order ? order.numbers : l.seq || [])])]; return l2.map((n) => ({ name: `n${n}`, size: l2.length > 60 ? 60 : l2.length > 30 ? 80 : 96 })); };
    /** Who is learning when to hop: on Easy, alone. (hop3-coach.js) */
    function teacher(g) {
      if (g.players.length > 1 || duo || g.way !== 'easy' || g.kind === 'throw' || saved.mats === false) return null;
      const n = LV.filter((l) => book.has(l.id)).length;
      return new Coach({ level: saved.hopLevel ?? startLevel({ brought: n, clean: LV.filter((l) => book.has(l.id, CLEAN)).length }), log: saved.hopLog || [], wait: g.kind !== 'far' });
    }
    function setOut(g, { home = null, flags = [], stones = false, pics = [] }) {
      audio(); ow.load();
      cur = g; g.coach = teacher(g);
      const two = g.players.length > 1, cells = g.players.map((q) => q.cell).filter(Boolean);
      const wants = g.order && g.kind !== 'far' ? (f, n) => g.order.wants(f, n) : null;
      const hint = wants && (g.order.want || g.order.no || g.way !== 'fast' || g.kind === 'throw'); // (Fast: you look for yourself which one comes next)
      stage().pics([...cells, ...pics, ...(g.coach ? ['👇'] : [])]);
      const runs = st.start({ road: g.road, seed: g.seed % 9973, home, flags, stones, coach: g.coach, numK: g.level?.num ? 1.45 : 1, runners: g.players.map((q, i) => { const w = q.away || q.help ? 'help' : g.own || g.way; return { id: q.id, pic: q.pic, way: g.coach && g.kind !== 'far' ? wayFor('easy', g.coach.level) : w, power: g.kind === 'far' || q.away ? null : runnerById[q.id]?.move || null, hearts: w === 'help' ? null : g.hearts, wants, show: wants ? (th) => (hint ? g.order.wants(th.f, th.n) : 0) : null, y: two ? ASIDE[g.players.length][i] : 0, lag: lagOf(i, g.players.length), sound: !(q.away && i), blink: !q.away && !calm }; }) });
      g.players.forEach((q, i) => { q.run = runs[i]; });
      Object.assign(g, { counted: new Set(), bumps: 0, gold: 0, helped: g.players.map(() => 0), spoke: -9, coins: 0, out: [], backs: 0 });
      shown = {};
      $('pops').innerHTML = '';
      open(null); show('hud', true); show('ask', false); show('throws', false); show('cafe', false);
      root.classList.toggle('fh-two', two && !duo); root.classList.toggle('fh-many', two);
      paint();
    }
    /** An order: first the animal says what it wants. told: another iPad started it, for so many (n) players. */
    function beginOrder(l, o = {}) {
      const num = !!l.num, solo = num || !!l.cafe, kind = solo ? 'order' : o.kind || (how() === 'throw' ? 'throw' : 'order'), throws = kind === 'throw', way = o.way || book.way, seed = o.seed || 1 + Math.floor(Math.random() * 1e6), def = solo ? l : forAll(l, o.n || 1), made = num ? missionOf(l, { way, seed, level: saved.quiz?.[l.quiz] || 0 }) : null, order = made ? made.order : new Order(def);
      const players = o.players || (solo ? [player(kid)] : throws ? [player(saved.meThrow ? mate() : kid)] : how() === 'two' ? pair() : [player(kid)]), fresh = l.tip && !book.has(l.id);
      const road = made ? made.road : throws ? new ThrowRoad(def, { way, order: o.told ? null : order, seed }) : new OrderRoad(def, { way, order, seed });
      if (!o.told && !l.cafe) { saved.tab = tab = tabOf(l); book.keep(); }
      setOut({ kind, level: def, order, road, way, own: o.own, seed, players, hearts: null, thrower: throws ? o.thrower || (saved.meThrow ? kid : mate()) : null }, { home: { who: l.who, fruits: juices(l), rocket: !!l.rocket }, pics: num ? picsOf(l, order) : l.sum ? NUMS : [] });
      state = 'hello'; heardAt = T;
      st.hello(l.who);
      $('ask').innerHTML = `<div class="fh-bubble"><b class="fh-from">${esc(nameOf(l.who))}</b><div class="fh-asks">${asks(def)}</div>${fresh && !throws ? `<p class="fh-tip">${esc(l.tip)}</p>` : ''}</div>${o.told ? '<b class="fh-count" data-r="count"></b>' : '<button class="roll-big fh-gobtn" data-do="off">▶ Go!</button>'}`;
      show('ask', true); show('hud', false);
      st.snd.play('bell');
      say(`${Up(order.ask())}${throws ? ` ${o.told ? (o.hopping ? `You hop, and ${cur.thrower.name} throws!` : `You throw, and ${players[0].p.name} hops!`) : ''}` : fresh ? ` ${l.tip}` : ''}`);
    }
    let heardAt = 0;
    const nameOf2 = (id) => (id === 'me' ? kid.name : runnerById[id]?.name || nameOf(id));
    const moveTag = (id) => { const m = MOVES[runnerById[id]?.move]; return m ? `${m.em} ${m.name}` : ''; };
    const juices = (l) => [...new Set(Object.keys(l.want || {}).concat(l.row ? [...l.row] : [], [...(l.fruit || '')]))].map((c) => fruitById[new Order({ row: c }).row[0]].juice).slice(0, 3);
    function off() {
      if (state !== 'hello') return;
      audio(); show('ask', false); show('hud', true); state = 'play'; st.off(); throwT = nudged = T;
      if (throwing()) openThrows();
      asked = null;
      const lesson = cur.coach?.level > 1 && (saved.hopSeen || 0) < 3, move = runnerById[cur.players[0].id]?.move;
      if (lesson) { saved.hopSeen = (saved.hopSeen || 0) + 1; book.keep(); return say('Look for the mat! Tap when you are on it, and you hop!'); }
      if (move && cur.players.length < 2 && !(saved.moves || {})[move] && !cur.level.num) { saved.moves = { ...(saved.moves || {}), [move]: 1 }; book.keep(); return say(`${nameOf2(cur.players[0].id)}! ${MOVES[move].say}`); }
      return say(cur.kind === 'throw' ? (duo ? 'Go!' : `${cur.thrower.name} throws!`) : cur.players.length > 1 ? 'Ready, steady, go!' : pick(['Off we go!', 'Go!', 'Here we go!']));
    }
    /** As far as they can. day: today's road, the same for everybody. */
    function beginFar({ day = false, way = book.way, own = null, seed = day ? 0 : 1 + Math.floor(Math.random() * 1e8), players = null, told = false } = {}) {
      if (day) seed = seedOf(today());
      const two = told || how() !== 'one', road = endless({ seed, way, basket: day || two ? SAME : book.basket });
      const list = players || (two ? pair() : [player(kid)]), flags = two ? [] : flagsFor(way, day);
      setOut({ kind: 'far', road, way, own, day, told, seed, players: list, hearts: way === 'help' ? null : 3, best: two ? saved.pair?.[way] || 0 : book.best(way), flags }, { flags, stones: true, pics: [...PLACES.map((p) => p.em), ...STONES.slice(0, 20), ...flags.map((f) => f.cell).filter(Boolean)] });
      state = 'play'; far = { hundred: 0, flag: 0, best: false };
      st.hello(null); st.guest = null; st.off(1.5);
      say(day ? 'Today\u2019s road! Everybody has the same one.' : saved.runs < 2 ? 'Tap to hop on the fruit! How far can you go?' : pick(['How far can you go?', 'Run, run, run!', 'Off you go!']));
    }
    let far = { hundred: 0, flag: 0, best: false };
    /** Everybody's best is a flag beside the road; so is mine. */
    function flagsFor(way, day) {
      const kidsBy = Object.fromEntries(kids().map((o) => [o.id, o])), l = book.others(way, day).filter((q) => q.m >= 25 && kidsBy[q.id]).map((q) => ({ ...q, p: kidsBy[q.id] })), mine = day ? book.today(way) : book.best(way);
      if (mine >= 25) l.push({ id: kid.id, name: kid.name, m: mine, p: kid, mine: true });
      l.sort((a, b) => a.m - b.m);
      return l.map((q, i) => { const cell = heroCell(q.p, `flag:${q.id}`, 120), was = l[i - 1]; return { x: q.m, m: q.m, id: q.id, name: q.name, p: q.p, mine: !!q.mine, c: q.p.color || '#ff7a3d', pic: cell.name, cell, up: was && q.m - was.m < 1.6 ? (l[i - 1].up1 = 1.05) : 0 }; });
    }
    const beginTold = (g) => (g.kind === 'far' ? beginFar({ ...g, told: true }) : beginOrder(levelById[g.level], { ...g, told: true }));

    /* ---------- one throws, the other hops ---------- */
    let throwT = 0, nudged = 0;
    /** Does somebody on this iPad throw? */
    const throwing = () => cur?.kind === 'throw' && !(duo && duo.hopping());
    /** What was thrown and is not in the glass yet. */
    const coming = () => (duo ? cur.road.ahead(duo.since()) : cur.road.ahead(st.b, cur.players[0].run.gone));
    function openThrows() { cur.tosses = basketFor(cur.level, cur.order); paintThrows(); show('throws', true); }
    function paintThrows() { $('throws').innerHTML = `<span class="fh-thrower">${me(cur.thrower)}</span>${cur.tosses.map((q, i) => `<button data-toss="${i}" aria-label="${q.n || esc(fruitById[q.f].name)}"><span>${em(q.f)}</span>${q.n ? `<b>${q.n}</b>` : ''}</button>`).join('')}`; }
    /** Is there still a number that fits? */
    function sums() {
      if (!cur.level.sum || cur.order.done) return;
      const S = cur.level.sum; let left = cur.order.rest;
      for (const q of coming()) if (q.n <= left) left = left - q.n || S;
      if (cur.tosses.some((q) => q.n <= left) && cur.for === left) return;
      cur.for = left; cur.tosses = basketFor(cur.level, cur.order, coming()); paintThrows();
    }
    /** One is thrown onto the road ahead. (On two iPads further ahead: the news needs a moment to get there.) */
    function toss(i) {
      const q = cur?.tosses?.[i];
      if (!q || state !== 'play') return null;
      const th = cur.road.toss(st.b, q.f, q.n, duo ? Math.ceil(st.b + 4.7) : null);
      if (!th) { st.snd.play('no'); return null; }
      st.snd.play('toss'); st.throwIn(th); throwT = T;
      duo?.tossed(i, th);
      if (q.n) speak(word(q.n));
      sums();
      return th;
    }
    /** The one who throws hears what is still missing. */
    function nudge() {
      if (T - throwT < 4.5 || T - nudged < 6 || cur.order.done || T < until) return;
      nudged = T;
      const o = cur.order, f = o.want ? Object.keys(o.want).find((q) => o.got(q) < o.want[q]) : o.next;
      if (!throwing()) return void (duo.alone() ? say(`Wait for ${cur.thrower.name}!`) : null);
      say(f ? `Throw ${a1(f)}!` : cur.level.sum ? `We need ${word(o.rest)} more!` : `Throw some fruit! But no ${fruitById[o.no].many}.`);
    }

    /* ---------- what happens on the way ---------- */
    function ev(name, a, r, b) {
      if (!cur || state === 'menu') return;
      const i = r?.i || 0;
      if (name === 'place') gate(a);
      else if (name === 'finish') { if (i === 0) arrived(); return; }
      else if (cur.players[i]?.away) return; // (a friend from another iPad: what counts comes from there)
      else if (name === 'squash') squash(a, i, b);
      else if (name === 'ball') answered(a, r);
      else if (name === 'shell') { shout('<span>🛡️</span>', '', 700); aside('Rolled up! That didn\u2019t hurt.'); }
      else if (name === 'dip' && !cur.dipped) { cur.dipped = true; aside('Splash! And out again!'); }
      else if (name === 'crunch' && r.run.power === 'stomp' && !r.run.ride) aside(pick(['Stomp!', 'Crunch!', 'Crash!']));
      else if (name === 'bump' || name === 'fall') hurt(a, i, name);
      else if (name === 'coin') { cur.coins++; paint(); }
      else if (name === 'bonus') { cur.coins += 5; pop('+5', r, 'coin'); paint(); }
      else if (name === 'heart') { paint(); pop('❤️', r, 'em'); }
      else if (name === 'ten') { shout(`<b>${a}</b><small>in a row!${b ? ' ❤️' : ''}</small>`, 'num', 1300); st.snd.play('heart'); say(`${Up(word(a))} in a row!${b ? ' A heart for you!' : ''}`); st.hearts(cur.road.X(st.b) + 1, r.y - 0.3, r.run.y + 1.4, 14); paint(); if (cur.out.length && !duo) backIn(); }
      else if (name === 'gold') { cur.gold++; shout('<span class="fh-ga"></span><small>Golden apple!</small>', 'gold', 1200); aside('A golden apple!'); paint(); }
      else if (name === 'mount') { if (!(saved.rides || {})[a.k]) { saved.rides = { ...(saved.rides || {}), [a.k]: 1 }; aside({ dino: 'Hold on! The dinosaur runs through everything.', cart: 'Tap, and the cart jumps!', sled: 'Tap, and the sled jumps!', board: 'Tap to jump on the waves!', fly: 'Tap, tap, tap to fly up!' }[a.k]); } }
      else if (name === 'over') { duo?.heard(name, a, i, b); return lost(i); }
      duo?.heard(name, a, i, b);
    }
    function gate(p) {
      const q = placeById[p.id];
      if (!cur || cur.kind !== 'far') return;
      st.snd.play('gate');
      shout(`<span>${q.em}</span><small>${esc(q.name)}</small>`, 'place', 1500);
      aside(`${q.say || `${q.name}!`}`);
      if (cur.out.length && !duo) backIn();
    }
    /** A number (or a picture) jumps up just behind the runner, so that it doesn't cover their face. */
    function pop(text, r = st.runners[0], cls = '') {
      const [x, y, w] = st.headOf(r?.i || 0);
      if (!(w > 0)) return;
      const el = document.createElement('b');
      el.className = `fh-pop ${cls}`; el.textContent = text; el.style.left = `${Math.round(Math.max(30, x - Math.min(74, root.clientWidth * 0.075)))}px`; el.style.top = `${Math.round(y - 14)}px`;
      $('pops').append(el);
      setTimeout(() => el.remove(), 950);
      while ($('pops').children.length > 14) $('pops').firstChild.remove();
    }
    /** A bit of juice flies from the runner into the glass. */
    function fly(f, r) {
      const [x, y, w] = st.headOf(r?.i || 0), g = $('right').querySelector('.fh-cup');
      if (!g || !(w > 0)) return;
      const o = root.getBoundingClientRect(), q = g.getBoundingClientRect(), el = document.createElement('i');
      el.className = 'fh-fly'; el.textContent = em(f); el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y + 40)}px`;
      $('pops').append(el);
      const dx = q.left - o.left + q.width / 2 - x, dy = q.top - o.top - y - 40;
      el.animate?.([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: `translate(calc(-50% + ${dx * 0.45}px), calc(-50% + ${dy * 0.75 - 60}px)) scale(1.1)`, offset: 0.5 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.5)` }], { duration: 430, easing: 'ease-in-out', fill: 'both' });
      setTimeout(() => { el.remove(); g.isConnected && g.classList.add('drip'); }, 430);
    }
    /** Counts aloud, but never so fast that the words fall over each other. */
    function count(n) { if (T - cur.spoke < 0.46) return; cur.spoke = T; speak(word(n)); until = Math.max(until, T + 0.45); }
    function squash(th, i, by) {
      const r = st.runners[i], run = r.run;
      cur.helped[i]++;
      if (cur.kind === 'far') {
        if (run.chain > 1 && run.chain % 10) pop(run.chain > 4 ? `${run.chain}!` : run.chain, r, run.chain > 4 ? 'hot' : '');
        if (run.chain % 10 === 5) { st.snd.play('chain', run.chain); if (run.chain === 5) aside(pick(NEXT)); }
        return;
      }
      if (cur.counted.has(th.id)) return; // (two feet on the same fruit are one fruit)
      cur.counted.add(th.id);
      took(th, r);
    }
    /* ---------- the Number Road ---------- */
    let asked = null, askedAt = 0;
    /** The question they are running towards. */
    const question = () => cur?.road.pairs?.find((q) => q.b > st.b - 0.2) || null;
    /** Asks the next question as soon as the last one is answered, and gives them time to think. Returns how fast the world may go. */
    function quiz() {
      const p = question(), run = cur.players[0].run;
      if (!p) return 1;
      if (asked !== p && T > until - 0.3 && T - askedAt > 0.9) { asked = p; askedAt = T; say(p.q.ask); until = T + 0.8 + p.q.ask.length * 0.065; paint(); }
      const d = p.b - run.b, slow = cur.way === 'fast' ? 0.5 : 0.07;
      if (p.up) { if (d <= 0.62 && run.on) { p.up = false; p.gone = true; st.tap(0); } return 2.2; } // (chosen: off they go)
      if (asked !== p || p.gone || d > 1.75 || d < 0.6 || !run.on) return 1;
      return Math.max(slow, Math.min(1, ((d - 0.58) * run.course.T(run.b)) / Math.max(0.05, until + (cur.way === 'fast' ? 0.5 : 2.2) - T)));
    }
    /** A tap while a question is on: up to the high one, whenever they know it. True: that was for a balloon. */
    function choose() {
      const p = cur.level?.quiz ? question() : null, run = cur.players[0].run, d = p ? p.b - run.b : 9;
      if (!p || p.gone || d > 1.8 || d < 0.62 || !run.on) return p?.up || false;
      p.up = true; st.snd.play('good', 3); st.ringOf(cur.road.X(run.b), 0, run.y + 0.2, '#3fa7ff');
      return true;
    }
    function answered(th, r) {
      const o = cur.order, q = o.answer(th);
      cur.road.pairs = cur.road.pairs.filter((p) => p.b !== th.pair);
      askedAt = T;
      if (q.ok) { fly(th.f, r); pop(th.n, r, 'hot'); st.snd.play('good', o.count + 2); st.snd.play('glass', [o.count, o.size]); shout(`<b>${th.n}</b>`, 'num', 1100); say(th.q.tell); if (q.done) { cur.road.clear(); allIn(); } } else { st.snd.play('no'); say(`That was ${sayNumber(th.n)}. It is ${sayNumber(th.q.ok)}!`); shout(`<b>${th.q.ok}</b>`, 'num soft', 1500); }
      paint();
    }
    const DOTS = (n) => `<span class="fh-dots">${Array.from({ length: Math.ceil(n / 5) }, (_, i) => `<i>${'<u></u>'.repeat(Math.min(5, n - i * 5))}</i>`).join('')}</span>`;
    /** What stands on the card. */
    function cardOf(q) {
      const s = q.show;
      if (s.f) return `<span class="fh-bunch${s.n > 10 ? ' lots' : ''}">${Array.from({ length: Math.ceil(s.n / 5) }, (_, i) => `<span>${`<i>${em(s.f)}</i>`.repeat(Math.min(5, s.n - i * 5))}</span>`).join('')}</span><b class="ask">?</b>`;
      if (s.row) return s.row.map((n) => (n == null ? '<b class="ask">?</b>' : `<b>${n}</b>`)).join('');
      if (s.two) return `<b>${s.two[0]}</b><i class="who">${s.small ? '🐭' : '🐘'}</i><b>${s.two[1]}</b>`;
      if (s.plus) return `<span class="fh-sum2"><b>${s.plus[0]}</b>${s.dots ? DOTS(s.plus[0]) : ''}</span><em>+</em><span class="fh-sum2"><b>${s.plus[1]}</b>${s.dots ? DOTS(s.plus[1]) : ''}</span><em>=</em><b class="ask">?</b>`;
      return `<b>${s.from}</b><em>${s.d > 0 ? '+' : '\u2212'}${Math.abs(s.d)}</em><em>=</em><b class="ask">?</b>`;
    }

    /* ---------- learning when to hop (hop3-coach.js) ---------- */
    let tapSaid = -9;
    let twoSaid = -9, oneSaid = -9, bothSaid = -99, twos = 0;
    function coaching(dt) {
      const c = cur.coach, run = cur.players[0].run;
      c.look(run);
      let q = c.rate(run, dt);
      if (q === -1) { c.press(run); st.tap(0); q = 1; }
      if (c.waiting && !c.rang) { c.rang = true; st.snd.play('wait'); } else if (!c.waiting) c.rang = false;
      for (let w = c.said(); w; w = c.said()) {
        if (w === 'tap') { if (T - tapSaid > 1.6) { tapSaid = T; say(c.mark?.second ? 'Again!' : c.mark?.taps === 2 ? 'Tap!' : 'Hop!'); } } else if (w === 'two') { if (T - twoSaid > 5) { twoSaid = T; say(twos++ < 2 ? 'A wide one! Tap, and tap again at the ring!' : 'Tap, tap!'); } } else if (w === 'one') { if (T - oneSaid > 25) { oneSaid = T; say('One dot: just one tap!'); } } else if (w === 'both') { st.snd.play('chain', 6); if (T - bothSaid > 9) { bothSaid = T; aside(pick(['Tap, tap! Just right!', 'Two taps! Super!', 'Up, and up again!'])); } } else if (w === 'soon') aside('A bit too early! Tap on the mat.');
        else if (w === 'slow') { if (T - tapSaid > 7) { tapSaid = T; aside('Tap on the mat, before the fruit!'); } } else if (w === 'better') { shout('<span>👏</span><small>Great hopping!</small>', 'gold', 1500); st.snd.play('chain', 10); say('Great hopping! You did that all by yourself!'); } else if (w === 'alone') { shout('<span>🏅</span><small>You can hop!</small>', 'gold', 1900); st.snd.play('best'); st.confetti(cur.road.X(st.b) + 2, -0.3, st.high + 2.2, 50); say('You know when to hop! Now you can do it without the mats!'); } else if (w === 'help') aside('Look for the mat! Tap when you are on it.');
      }
      if (c.changed) { c.changed = false; if (cur.kind !== 'far') run.way = wayFor('easy', c.level); }
      if (saved.hopLevel !== c.level || c.log.length !== (saved.hopLog || []).length) { saved.hopLevel = c.level; saved.hopLog = c.log.slice(); }
      return q;
    }
    /** A tap: the coach sees it first. */
    function tapped(i) {
      const c = cur.coach;
      if (choose()) return;
      if (c && i === 0 && c.press(cur.players[0].run)) { st.snd.play('good', c.row); if (c.row > 1 && c.row % 5 === 0) aside(pick(['Super hopping!', 'Hop, hop, hop!', 'Just right!'])); }
      st.tap(i);
    }
    /** Does it go into the glass? */
    function took(th, r) {
      const o = cur.order, l = cur.level, q = o.take(th.f, th.n), many = fruitById[th.f].many;
      if (q.in || q.why === 'no') duo?.took(th.f, th.n);
      if (q.in) {
        fly(th.f, r);
        if (l.num) st.snd.play('good', o.count);
        const left = l.sum && !q.glass ? `${q.before ? `${q.before}+${th.n}=` : ''}${q.n}` : q.n;
        pop(l.sum && q.glass ? `${l.sum}!` : left, r, q.glass || q.done || q.all ? 'hot' : '');
        st.snd.play('glass', [o.count, o.size]);
        count(l.sum && q.glass ? l.sum : q.n);
        if (q.done) allIn(); else if (q.glass) { st.after(0.3, () => shout(`<b>${l.sum}</b><small>${q.glass} of ${l.times}</small>`, 'num', 1000)); st.snd.play('done'); }
      } else if (q.why === 'no') {
        st.snd.play('no'); if (q.had) spill(q.had, r);
        shout(`<span class="fh-nono">${em(th.f)}</span>`, '', 900); say(`Oops! No ${many}!`);
      } else if (l.num) { /* (a plain fruit: juice for nobody) */ } else if (q.why === 'later') { pop('✋', r, 'em'); aside(`First ${o.next ? a1(o.next) : 'the next one'}!`); } else if (q.why === 'much') { pop('✋', r, 'em'); aside(`Too much! We need ${o.rest <= 9 ? word(o.rest) : 'less'}.`); }
      paint();
    }
    /** The glass is full: now home. */
    function allIn() {
      if (cur.full) return;
      const g = cur, l = g.level;
      g.full = true;
      st.after(0.45, () => { if (cur !== g || state !== 'play') return; shout('<span>🥤</span><small>All in!</small>', 'gold', 1300); say(`That\u2019s all! Off to the ${THE[l.who] || nameOf(l.who).toLowerCase()}!`); });
      st.snd.play('done');
      show('throws', false);
      if (g.kind === 'throw' && duo?.hopping()) { const b = Math.ceil(st.b) + 10; g.road.finishAt(b); duo.ends(b); }
    }
    const THE = { trex: 'T. rex' };
    const a1 = (f) => { const n = fruitById[f].name.toLowerCase().replace(' fruit', ''); return fruitById[f].many === n ? n : `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`; };
    function spill(q, r) { st.snd.play('spill'); const [x, y] = st.headOf(r.i), el = document.createElement('i'); el.className = 'fh-spill'; el.textContent = em(q.f); el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`; $('pops').append(el); setTimeout(() => el.remove(), 900); }
    function hurt(th, i, name) {
      const p = cur.players[i], r = st.runners[i], alone = cur.players.length < 2 && cur.kind !== 'throw';
      cur.bumps++;
      if (!saved.mute && !p.away) ow.say(runnerById[p.id]?.pitch || 1, p.p.id === kid.id && saved.ow === 'mine');
      if (cur.kind === 'far' && p.run.hearts === 1 && name) aside('One heart left! Ten in a row wins one back.');
      if (cur.kind !== 'far' && alone && cur.way !== 'help' && !(cur.coach?.level > 1)) { const q = cur.order.spill(); if (q) spill(q, r); }
      paint();
      const el = $('mid').querySelector('.fh-hearts'); if (el) { el.classList.remove('ouch'); void el.offsetWidth; el.classList.add('ouch'); }
    }

    /* ---------- on the screen while they run ---------- */
    let shown = {}, shouted = 0;
    const put = (n, html) => { if (shown[n] !== html) { shown[n] = html; $(n).innerHTML = html; } };
    /** Big words in the middle. */
    function shout(html, cls = '', ms = 1100) {
      const el = $('shout');
      el.classList.remove('on');
      if (!html) return;
      el.className = `hk3-shout fh-shout ${cls}`; el.innerHTML = html; void el.offsetWidth; el.classList.add('on');
      shouted = T + ms / 1000;
    }
    const hearts = (n) => `<span class="fh-hearts" aria-label="${n} hearts">${[0, 1, 2].map((q) => `<i class="${q < n ? 'on' : ''}">❤️</i>`).join('')}</span>`;
    function paint() {
      const g = cur;
      if (!g) return;
      if (g.kind === 'far') {
        const m = Math.floor(g.road.X(st.b)), next = g.flags.find((f) => f.m > m);
        put('mid', `<b class="fh-m">${m}<small> m</small></b>${g.hearts && g.players.length < 2 ? hearts(g.players[0].run.hearts) : ''}`);
        put('left', g.players.length > 1 ? g.players.map((p) => { const n = p.away ? (p.hearts === undefined ? 3 : p.hearts) : p.run.hearts; return `<span class="fh-p">${face(p.id, '', p.p)}${!g.hearts ? '' : n == null ? '<span>🤝</span>' : hearts(n)}</span>`; }).join('') : `<span class="fh-coins"><i></i>${g.coins}</span>`);
        put('right', next ? `<span class="fh-flag" style="--kid:${esc(next.c)}">${me(next.p)}<span><b>${esc(next.mine ? (g.day ? 'My best today' : 'My best') : next.name)}</b><small>${next.m - m > 60 ? `${next.m} m` : `${Math.max(1, next.m - m)} m to go!`}</small></span></span>` : '');
        return;
      }
      const o = g.order, l = g.level;
      let need;
      if (o.want) need = Object.entries(o.want).map(([f, n]) => { const got = o.got(f); return `<span class="fh-need${got >= n ? ' ok' : ''}"><i>${em(f)}</i><b>${got}</b><small>/ ${n}</small></span>`; }).join('');
      else if (o.row) need = `<span class="fh-line">${o.row.map((f, i) => `<i class="${i < o.glass.length ? 'ok' : i === o.glass.length ? 'now' : ''}">${em(f)}</i>`).join('')}</span>`;
      else if (l.seq) need = `<span class="fh-need${o.done ? ' ok' : ''}"><i>🔢</i><b>${o.count}</b><small>/ ${o.size}</small></span>`;
      else if (l.quiz) need = `<span class="fh-need${o.done ? ' ok' : ''}"><i>🎈</i><b>${o.count}</b><small>/ ${o.size}</small></span>`;
      else if (l.sum) { const at = o.done ? l.sum : o.count % l.sum; let t = 0; const parts = []; for (const q of o.glass) { t += q.n; parts.push(q.n); if (t % l.sum === 0) parts.length = o.done && t === o.count ? parts.length : 0; } need = `<span class="fh-sum">${(parts.length ? parts : []).map((n) => `<b>${n}</b>`).join('<em>+</em>')}${o.done ? '' : `${at ? '<em>+</em>' : ''}<b class="ask">?</b>`}<em>=</em><b class="all">${l.sum}</b></span><span class="fh-glasses">${Array.from({ length: l.times }, (_, i) => `<i class="${i < Math.floor(o.count / l.sum) ? 'on' : ''}">🥤</i>`).join('')}</span>`; } else need = `<span class="fh-need${o.done ? ' ok' : ''}"><i>🥤</i><b>${o.count}</b><small>/ ${o.size}</small></span><span class="fh-not"><i>${em(o.no)}</i></span>`;
      put('right', `<div class="fh-card2">${face(l.who)}<div class="fh-needs">${need}</div>${cup(layersOf(o), o.size, { want: o.row ? o.row.map((f) => ({ c: fruitById[f].juice, n: 1 })) : null })}</div>`);
      put('left', `<span class="fh-coins"><i></i>${g.coins}</span>${g.gold ? '<span class="fh-gold"><i class="fh-ga"></i></span>' : ''}`);
      const nq = l.quiz && asked && !o.done && asked === question() ? asked.q : null;
      put('mid', l.seq ? `<span class="fh-nums${l.seq.length > 10 ? ' two' : ''}">${l.seq.map((n) => `<b class="${o.has(n) ? 'ok' : n === o.next ? 'now' : ''}">${n}</b>`).join('')}</span>` : nq ? `<span class="fh-quiz">${cardOf(nq)}</span>` : '');
    }
    /** Every moment of a run. */
    function tick() {
      if (state !== 'play' || !cur) return;
      if (cur.kind === 'far') {
        const m = cur.road.X(st.b), h = Math.floor(m / 100);
        paint();
        if (h > far.hundred) { far.hundred = h; st.snd.play('bell'); aside(`${h % 10 ? `${Up(word(h % 100 > 0 && h < 100 ? h : h))} hundred` : `${Up(word(h / 10))} thousand`} metres!`); }
        while (far.flag < cur.flags.length && cur.flags[far.flag].m < m) {
          const f = cur.flags[far.flag++];
          f.won = true; st.snd.play(f.mine ? 'best' : 'flag'); st.confetti(f.x, 0.8, st.high + 2.4, 50);
          if (f.mine) { far.best = true; shout('<span>🏅</span><small>New best!</small>', 'gold', 1500); say('Your best ever! Keep going!'); } else { shout(`${me(f.p)}<small>You passed ${esc(f.name)}!</small>`, 'gold', 1400); say(`You passed ${f.name}!`); }
        }
        return;
      }
      if (cur.kind === 'throw') { if (throwing()) sums(); nudge(); }
      if (cur.level.quiz && question() !== asked && asked && !cur.order.done && $('mid').firstChild) paint();
    }

    /* ---------- the end of an order ---------- */
    function arrived() {
      if (state !== 'play') return;
      state = 'won';
      show('throws', false);
      const l = cur.level, list = cur.order.glass, o = cur.order;
      st.snd.play('done');
      shout('');
      say(l.rocket ? 'Juice for the rocket! Count with me!' : l.num ? 'Here is your smoothie!' : `Here is your ${l.name}!`);
      st.after(0.35, () => {
        st.finish(list, (name, i) => {
          if (name === 'pour') { shout(`<b>${l.seq ? list[i].v : l.sum ? list.slice(0, i + 1).reduce((n, q) => n + q.n, 0) : o.want ? list.slice(0, i + 1).reduce((n, q) => n + q.n, 0) : i + 1}</b>`, 'num fh-up', 420); } else if (name === 'lift') { say('Blast off!'); shout('<span>🚀</span><small>Blast off!</small>', 'gold', 1900); } else if (name === 'whirr') say(l.num ? (l.rocket ? 'The tank is full!' : l.seq ? `${Up(sayNumber(l.seq[l.seq.length - 1]))}!` : 'Whirr!') : o.want ? `${Up(Object.entries(o.want).map(([f, n]) => some(f, n)).join(' and '))}!`.replace(/^./, (c) => c.toUpperCase()) : l.sum ? `${Up(word(l.times))} times ${word(l.sum)}!` : 'Whirr!');
          else if (name === 'count') { shout(`<b>${i}</b>`, 'num fh-up', 620); speak(word(i)); st.snd.play('tick', 10 - i); } else if (name === 'done') { shout(`<small>${esc(l.name)}!</small>`, 'gold', 1500); if (!l.num) say(`${l.name}!`); } else if (name === 'aah') { say(pick(['Yum! Thank you!', 'Mmm! Delicious!', 'So good! Thank you!'])); shout('<span>😋</span>', '', 900); } else if (name === 'end') orderCard();
        });
      });
      won();
    }
    /** The questions grow with whoever answers them. Returns 1 when they get harder from now on. */
    function grow(l) {
      const was = saved.quiz?.[l.quiz] || 0, wrong = cur.order.tries - cur.order.count, now = clamp(was + (wrong <= 1 ? 1 : wrong >= 4 ? -1 : 0), 0, TOPLEVEL);
      if (now !== was) { saved.quiz = { ...(saved.quiz || {}), [l.quiz]: now }; book.keep(); }
      return now - was;
    }
    function orderCard() {
      if (state !== 'won') return;
      state = 'end';
      if (cur.level.cafe) return thanks();
      const l = levelById[cur.level.id], two = cur.players.length > 1 || cur.kind === 'throw', clean = (duo ? duo.allBumps() : cur.bumps) === 0, gold = cur.gold > 0, fast = cur.way === 'fast', all = clean && gold;
      const bits = DONE | (clean ? CLEAN : 0) | (gold ? GOLD : 0) | (all && fast && !two ? CROWN : 0), fresh = book.star(l.id, bits), opened = book.earn(cur.coins + (gold ? 5 : 0)), next = LIST[(l.n + 1) % LIST.length], news = [], grown = l.quiz ? grow(l) : 0;
      if (fresh & DONE) news.push({ run: l.who, name: `${nameOf(l.who)} runs with you now!` });
      for (const q of opened) news.push(q.em ? { fruit: q.id, name: `${q.name} in your basket!` } : { run: q.id, name: `${q.name} runs with you now!` });
      // (with somebody else: they get their star too)
      if (two && !duo) for (const p of [...cur.players.map((q) => q.p), cur.thrower].filter((p) => p && p.id !== kid.id && p.id !== 'guest')) { const key = `hop3.${p.id}`, s = device.get(key) || {}; device.set(key, { ...s, [l.id]: (s[l.id] || 0) | DONE }); }
      const star = (on, em1, text, isNew, i) => `<li class="${on ? 'on' : ''}${isNew ? ' new' : ''}" style="--d:${0.25 + i * 0.45}s"><i>⭐</i><span>${em1}</span>${text}</li>`;
      $('end').innerHTML = `<h2>${esc(l.name)}!</h2>
        <div class="fh-won">${drink(l, 'big')}<ul class="fh-list">${star(true, '🥤', 'Brought!', fresh & DONE, 0)}${star(clean, '👟', clean ? 'Not one bump!' : 'Without a bump', fresh & CLEAN, 1)}${star(gold, '<i class="fh-ga"></i>', gold ? 'Golden apple!' : 'Golden apple', fresh & GOLD, 2)}</ul></div>
        ${fresh & CROWN ? '<p class="fh-crown">👑 All three, and Fast!</p>' : all && !fast && !book.has(l.id, CROWN) && !two ? '<p class="fh-hintline">All three on 😎 Fast wins a 👑</p>' : ''}
        ${news.length ? `<div class="hk3-new">${news.slice(0, 2).map((q) => `<button ${q.run ? `data-run="${q.run}"` : 'data-r="runners1"'}>${q.run ? face(q.run) : `<span class="hk3-em">${fruitById[q.fruit].em}</span>`}<b>${esc(q.name)}</b></button>`).join('')}</div>` : ''}
        ${grown > 0 ? '<p class="fh-hintline">🧠 So clever! Next time the numbers get bigger.</p>' : ''}
        ${cur.kind === 'throw' ? '<p class="fh-hintline">🔄 Now swap: the other one throws!</p>' : ''}
        <div class="roll-row"><button class="roll-big fh-next" data-do="next"><span class="r3-pic fh-pic" style="${picPos(next)}"></span><span>Next<small>${esc(next.name)}</small></span></button><button class="roll-big ghost" data-do="again">↺ Again</button><button class="roll-big ghost" data-do="menu" aria-label="Menu">☰</button></div>`;
      show('hud', false); show('endScreen', true); st.go('card', 0.7);
      let n = 0;
      [true, clean, gold].forEach((on, i) => { if (on) st.after(0.25 + i * 0.45, () => st.snd.play('star', n++)); });
      if (fresh & CROWN) st.after(1.8, () => { st.snd.play('crown'); say('All three stars, and fast! A crown!'); }); else if (news.length) st.after(1.7, () => say(news[0].name)); else st.after(1.7, () => say(all ? pick(WOW) : clean ? 'Not one bump! Can you find the golden apple?' : 'Well done!'));
      if (cur.kind === 'throw') st.after(4.4, () => { st.snd.play('swap'); say('Now swap! The other one throws!'); });
      duo?.done();
    }

    /* ---------- the café (hop3-cafe.js) ---------- */
    let beatAt = 0, beatN = 0, gain = null, told3 = -99;
    /** Everybody on the terrace. got: the present that was just chosen falls out of the sky into its place. */
    function toCafe(got = null) {
      audio(); left(); clearTimeout(behindT); cur = null; state = 'cafe'; shout(''); asked = null;
      for (const n of ['hud', 'ask', 'throws']) show(n, false);
      $('pops').innerHTML = ''; open(null);
      const road = new Road('easy'), q = player(kid), guests = cafe.guests.map((g) => ({ ...g, juice: juices(cafe.order(g.i)) }));
      road.enter(cafe.place); road.flat = [-11, 11]; road.add('. . . . . . . . . . . .');
      stage().pics([...(q.cell ? [q.cell] : []), ...(cafe.place === 'numbers' ? NUMS10.map((n) => `n${n}`) : [])]);
      const [run] = st.start({ road, seed: 5, runners: [{ id: q.id, pic: q.pic, way: 'help' }] });
      run.b = -2.15 / road.D0; run.y = 0.16; Object.assign(st.runners[0], { y: 4.55, turn: Math.PI - 0.12, wave: 0 });
      st.still = true; st.mode = 'cafe'; st.from = null; st.enter(); st.bubbles = [];
      st.scene = new CafeScene({ gifts: cafe.gifts.filter((g) => g !== got), guests });
      gain = got ? { id: got, at: T + 1.3 } : null; beatAt = T + 1; beatN = 0;
      st.camera(0);
      renderCafe(); show('cafe', true); st.snd.play('bell');
      const n = cafe.left;
      if (!got) say(n === 3 && !cafe.gifts.length ? 'Welcome to your café! Three guests are thirsty. Tap one!' : n ? `${n === 1 ? 'One guest is' : `${n} guests are`.replace('2', 'Two').replace('3', 'Three')} waiting! Tap one!` : 'Everybody is happy! Tap your presents!');
    }
    function renderCafe() {
      const have = cafe.gifts.length, l = cafe.guests, n = cafe.left, open = cafe.spots;
      $('cafe').innerHTML = `<button class="roll-round fh-stop" data-do="menu" aria-label="Back">‹</button><b class="fh-sign">${esc(kid.name)}\u2019s café</b><span class="fh-got" aria-label="${have} of ${GIFTS.length} presents">🎁 ${have} / ${GIFTS.length}</span>
        ${l.map((g) => (g.done ? `<span class="fh-seat done" data-seat="${g.i}">💛</span>` : `<button class="fh-seat" data-seat="${g.i}" aria-label="${esc(nameOf(g.who))}">${asks(cafe.order(g.i), true)}</button>`)).join('')}
        <div class="fh-low2">${n ? '' : `<button class="roll-big fh-extra" data-do="extra">${face(cafe.order(cafe.extra).who)}<span>One more guest<small>+ 10 coins</small></span></button>`}${open.filter((p) => p.open).length > 1 ? `<div class="fh-spots">${open.map((p) => `<button data-spot="${p.id}" ${p.open ? '' : 'disabled '}aria-pressed="${p.id === cafe.place}" aria-label="${esc(p.name)}">${p.open ? p.em : '🔒'}</button>`).join('')}</div>` : ''}</div>`;
    }
    /** The bubbles stay over their heads. */
    function cafeFrame() {
      const s = st.scene;
      if (!s) return;
      const W = root.clientWidth;
      for (const el of $('cafe').querySelectorAll('.fh-seat')) { const i = Number(el.dataset.seat), g = s.guests[i], [x, y] = st.spot(...s.foot(i)); el.style.transform = `translate(${clamp(x, el.offsetWidth / 2 + 4, W - el.offsetWidth / 2 - 4)}px, ${y}px) translate(-50%, 0)`; el.classList.toggle('in', s.t > g.born + 0.9); }
      if (T >= beatAt) { beatAt = T + 0.52; st.snd.beat(beatN); if (beatN % 2 === 0 || beatN % 4 === 1) st.snd.next(0.45); beatN++; }
      if (gain && T >= gain.at) { const g = giftById[gain.id]; s.gain(gain.id); gain = null; st.after(0.9, () => { shout(`<span>${g.em}</span><small>${esc(g.name)}!</small>`, 'gold', 1900); say(`${g.name}! Tap it!`); renderCafe(); }); }
    }
    function serve(i) { const l = cafe.order(i); st.snd.play('blop', i); beginOrder(l); }
    /** The guest has had the smoothie: a present to choose, or coins. */
    function thanks() {
      const l = cur.level, clean = cur.bumps === 0, res = cafe.serve(l.seat, { bumps: cur.bumps, way: cur.way }), coins = cur.coins + (cur.gold > 0 ? 5 : 0) + (res.gift ? 0 : 10), opened = book.earn(coins);
      const more = `${clean ? '<p class="fh-hintline">👟 Not one bump!</p>' : ''}${res.harder ? '<p class="fh-hintline">📈 You get better and better! The next orders are a bit bigger.</p>' : ''}${opened.length ? `<p class="fh-hintline">${opened.slice(0, 2).map((q) => `${q.em || '🏃'} ${esc(q.name)}!`).join(' ')}</p>` : ''}`;
      $('end').innerHTML = res.gift
        ? `<h2>A present for your café!</h2><div class="fh-gifts">${cafe.choice().map((g) => `<button data-gift="${g.id}"><span>${g.em}</span><b>${esc(g.name)}</b></button>`).join('')}</div>${more}`
        : `<h2>Thank you!</h2><div class="fh-won">${drink(l, 'big')}<p class="fh-plus">+ ${coins} <i class="fh-ca"></i></p></div>${more}<div class="roll-row"><button class="roll-big fh-next" data-do="cafe">☕ My café</button></div>`;
      show('hud', false); show('endScreen', true); st.go('card', 0.7);
      st.after(0.4, () => st.snd.play('star', 1));
      st.after(0.7, () => say(res.gift ? 'Thank you! Choose a present for your café!' : 'Thank you! That was delicious!'));
      return undefined;
    }

    /* ---------- the end of the long run ---------- */
    /** One is out of hearts. Together, a bubble carries them until the other one wins them back. */
    function lost(i) {
      const g = cur;
      if (g?.kind !== 'far' || state !== 'play') return;
      g.out = [...new Set([...g.out, i])];
      const still = g.players.filter((_, j) => !g.out.includes(j)), hurts = (p) => (p.away ? p.hearts !== null : p.run.hearts != null); // (who has a helper never gets hurt: they can bring somebody back three times)
      if (!still.length || !(still.some(hurts) || g.backs < 3)) return farOver();
      const r = st.runners[i];
      r.float = r.wait = true; r.dizzy = 0;
      st.snd.play('pop'); say(`${still[0].p.name}! Ten in a row brings ${g.players[i].p.name} back!`); paint();
      return undefined;
    }
    /** They are back, with one heart. who: which runners. */
    function backIn(who = cur.out) {
      const lead = st.runners.find((r) => !r.wait)?.run;
      for (const i of who) {
        const p = cur.players[i], r = st.runners[i], run = r.run;
        if (!r.wait) continue;
        r.float = r.wait = false; r.wave = 0;
        Object.assign(run, { state: 'play', hearts: run.hearts == null ? null : 1, b: st.b - run.lag, vy: 0, on: false, top: null, arc: { b0: st.b - run.lag, y0: run.y, vy: 0, g: 9 }, ride: null, vine: null, bubble: null, safe: 3.5, chain: 0, jumps: 1, lastSquash: null, ...(lead ? { i: Math.max(0, lead.i - 4), gi: lead.gi, fi: lead.fi } : {}), gone: new Set(lead ? lead.gone : run.gone) });
        st.snd.play('pop'); say(`${p.p.name} is back!`);
      }
      cur.out = cur.out.filter((i) => !who.includes(i)); cur.backs++;
      paint();
    }
    function farOver() {
      if (state !== 'play') return undefined;
      state = 'over';
      for (const r of st.runners) r.float = false;
      st.over(); shout('');
      const m = (cur.m = duo ? Math.max(duo.farthest(), 0) || Math.floor(cur.road.X(st.b)) : Math.floor(cur.road.X(st.b)));
      say(`${m} metres!`);
      st.after(1.5, farCard);
      return undefined;
    }
    /** Who leaves a long run in the middle keeps the metres so far. */
    const left = () => { if (cur?.kind === 'far' && (state === 'play' || state === 'pause')) tally(); };
    /** Writes a long run down. */
    function tally() {
      const g = cur, m = g.m ?? Math.floor(g.road.X(st.b));
      if (g.res) return g.res;
      if (g.players.length > 1) { const was = saved.pair?.[g.way] || 0; if (m > was) saved.pair = { ...(saved.pair || {}), [g.way]: m }; book.earn(g.coins); return (g.res = { m, best: m > was, was, opened: [], pair: true }); }
      const res = book.ran({ way: g.way, m, coins: g.coins, day: g.day });
      if (m >= 20) { won(); if (g.way !== 'help') report(kid, 'hop', m); }
      return (g.res = { m, ...res });
    }
    function farCard() {
      if (state !== 'over') return;
      state = 'end';
      const g = cur, r = tally(), run = g.players[0].run, ahead = g.flags.find((f) => !f.won && !f.mine), passed = g.flags.filter((f) => f.won && !f.mine), news = (r.opened || []).slice(0, 2);
      const line = r.pair ? (r.best && r.was ? 'Your best together!' : r.was ? `Your best together: ${dist(r.was)}` : '') : g.day ? (r.dayBest && r.wasDay ? 'Your best today!' : r.wasDay && !r.dayBest ? `Your best today: ${dist(r.wasDay)}` : '') : r.best ? (r.was ? `New best! It was ${dist(r.was)}.` : 'Your first flag!') : g.way !== 'help' ? `Your best: ${dist(r.was)}` : '';
      $('end').innerHTML = `<div class="fh-dist${r.best || r.dayBest ? ' best' : ''}"><b>${r.m}</b> m</div>
        ${line ? `<p class="fh-line1">${r.best && r.was ? '🏅 ' : ''}${line}</p>` : ''}
        <div class="fh-facts"><span>🍓 <b>${run.squashed}</b> squashed</span>${run.best > 2 ? `<span>🐾 <b>${run.best}</b> in a row</span>` : ''}<span><i class="fh-coin"></i> <b>${g.coins}</b></span></div>
        ${passed.length ? `<p class="fh-line1">You passed ${passed.map((f) => `${me(f.p)} ${esc(f.name)}`).join(', ')}!</p>` : ''}${ahead ? `<p class="fh-hintline">${me(ahead.p)} ${esc(ahead.name)}'s flag was ${ahead.m - r.m} m further</p>` : ''}
        ${news.length ? `<div class="hk3-new">${news.map((q) => `<button ${q.em ? 'data-r="runners1"' : `data-run="${q.id}"`}>${q.em ? `<span class="hk3-em">${q.em}</span>` : face(q.id)}<b>${esc(q.name)}${q.em ? ' in your basket!' : ' runs with you now!'}</b></button>`).join('')}</div>` : ''}
        <div class="roll-row"><button class="roll-big fh-again" data-do="again">↺ ${g.day ? 'Same road again' : 'Run again'}</button><button class="roll-big ghost" data-do="menu">☰ Menu</button></div>`;
      show('hud', false); show('endScreen', true);
      if (r.best || r.dayBest) { st.snd.play('best'); st.confetti(g.road.X(st.b) + 0.5, 0, st.high + 2, 60); }
      duo?.done();
      say(r.best && r.was ? `${r.m} metres! That is your best ever!` : news.length ? `${news[0].name}! That's new!` : ahead && ahead.m - r.m < 80 ? `So close to ${ahead.name}'s flag!` : pick(['Good run! Once more?', 'Well run!', 'What a run!']));
    }

    /* ---------- how far: the two roads, and everybody's best ---------- */
    function renderFar() {
      const w = book.way, list = (day) => { const l = [...book.others(w, day).map((q) => ({ ...q, p: kids().find((o) => o.id === q.id) })).filter((q) => q.p), ...((day ? book.today(w) : book.best(w)) ? [{ id: kid.id, name: kid.name, m: day ? book.today(w) : book.best(w), p: kid }] : [])].sort((a, b) => b.m - a.m).slice(0, 5); return l.length ? `<ol>${l.map((q) => `<li class="${q.id === kid.id ? 'me' : ''}">${me(q.p)}<b>${esc(q.name)}</b><em>${dist(q.m)}</em></li>`).join('')}</ol>` : `<p>${day ? 'Nobody ran it yet today' : 'Who puts up the first flag?'}</p>`; };
      const two = how() !== 'one';
      $('farBoard').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button><h2>How far can you go?</h2>
        <p class="roll-sub fh-rule">${w === 'help' ? '🤝 Run as long as you like. Nothing can go wrong!' : '❤️❤️❤️ &nbsp;Hop on ten fruit in a row, and you win a heart back!'}</p>
        <div class="fh-roads">
          <div><button class="roll-go" data-far="new"><span>🎁</span><span><b>Surprise road</b><small>A new one every time</small></span></button>${two ? `<p>${saved.pair?.[w] ? `Best together: ${dist(saved.pair[w])}` : 'How far will you get together?'}</p>` : w === 'help' ? '' : list(false)}</div>
          <div><button class="roll-go fh-dayroad" data-far="day"><span>📅</span><span><b>Today's road</b><small>The same one for everybody</small></span></button>${two || w === 'help' ? '' : list(true)}</div>
        </div><div class="fh-seg fh-ways2">${Object.entries(WAYS3).map(([id, q]) => `<button data-way="${id}" aria-pressed="${id === w}"><span>${q.em}</span>${q.name}</button>`).join('')}</div>`;
    }

    /* ---------- the recipe book ---------- */
    function renderBook() {
      $('recipes').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button><h2>My recipes</h2><div class="fh-book">${ALL.map((l) => (book.has(l.id) ? `<button data-recipe="${l.id}">${drink(l)}<b>${esc(l.name)}</b><span>${asks(l, true)}</span></button>` : `<button class="lost" data-level="${l.id}">${cup([], 1)}<b>${esc(nameOf(l.who))} wants one</b><span>${placeById[tabOf(l)].em}</span></button>`)).join('')}</div>`;
    }

    /* ---------- my runner, my basket, my Ow ---------- */
    function renderRunners() {
      const l = book.basket, now = book.runner, y = root.querySelector('.fh-panel[data-r="dress"]').scrollTop;
      $('dress').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button><h2>Who runs?</h2>
        <div class="fh-runners">${RUNNERS.map((r) => { const o = book.openRunner(r); return `<button class="${o ? '' : 'locked'}" ${o ? `data-run="${r.id}"` : `data-shut="${r.id}"`} aria-pressed="${r.id === now}" aria-label="${esc(r.name)}">${face(r.id)}${o && r.move ? `<u aria-hidden="true">${MOVES[r.move].em}</u>` : ''}<small>${o ? esc(r.name) : r.order ? drink(levelById[r.order], 'tiny') : `<i class="fh-coin"></i>${r.need}`}</small></button>`; }).join('')}</div>
        <p class="fh-move">${MOVES[runnerById[now].move] ? `<span>${MOVES[runnerById[now].move].em}</span><b>${esc(nameOf2(now))}</b> ${esc(MOVES[runnerById[now].move].say)}` : ''}</p>
        <div class="fh-under"><div><h3>🧺 My basket <small>for the long run</small></h3><div class="fh-basket">${FRUITS.map((f) => { const o = book.openFruit(f); return `<button class="${o ? '' : 'locked'}" ${o ? `data-fruit="${f.id}"` : `data-shutfruit="${f.id}"`} aria-pressed="${l.includes(f.id)}" aria-label="${esc(f.name)}"><span>${f.em}</span>${o ? '' : `<small>${f.need}</small>`}</button>`; }).join('')}</div></div>
        <div data-r="ow"></div></div>`;
      renderOw();
      $('dress').scrollTop = y;
    }
    function renderOw() {
      const el = root.querySelector('[data-r="ow"]');
      if (!el) return;
      el.innerHTML = `<h3>🔊 My "Ow!"</h3><div class="fh-ow"><button data-ow="cartoon" aria-pressed="${saved.ow !== 'mine'}">🤪 Cartoon</button>${saved.owData ? `<button data-ow="mine" aria-pressed="${saved.ow === 'mine'}">🗣️ My own</button>` : ''}<button data-ow="rec" class="rec${ow.recording ? ' on' : ''}">${ow.recording ? '🔴 Say OW! now…' : saved.owData ? '🎤 A new one' : '🎤 Record my own'}</button></div><p class="fh-recnote" data-recnote></p>`;
    }
    async function record() {
      if (ow.recording) return ow.enough();
      const url = await ow.record({ start: renderOw, tick: (n) => { const b = root.querySelector('[data-ow="rec"]'); if (b) b.textContent = `🔴 Say OW! now… ${n}`; } });
      if (!root.isConnected) return;
      if (url) book.setOw(url);
      const was = root.querySelector('[data-recnote]')?.textContent;
      renderOw();
      note(url ? 'Great Ow! 🎉 That plays when you bump into something.' : was || '');
      if (url) setTimeout(() => ow.say(1, true), 250);
    }

    /* ---------- buttons ---------- */
    const chosen = (l) => (duo ? duo.choose({ kind: how() === 'throw' ? 'throw' : 'order', level: l.id }) : beginOrder(l));
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      const q = b.dataset;
      audio();
      if (duo?.click(b)) return;
      if (q.gift) { if (state !== 'end' || !cur?.level?.cafe) return undefined; cafe.take(q.gift); st.snd.play('chain', 10); return toCafe(q.gift); }
      if (q.seat != null && state === 'cafe') return cafe.guests[q.seat]?.done ? undefined : serve(Number(q.seat));
      if (q.do === 'extra' && state === 'cafe') return serve(cafe.extra);
      if (q.do === 'cafe') return toCafe();
      if (q.spot && state === 'cafe') { cafe.place = q.spot; toCafe(); return undefined; }
      if (q.do === 'off') return off();
      if (q.level) return chosen(levelById[q.level]);
      if (q.tab) { tab = saved.tab = q.tab; book.keep(); renderMenu(); soonBehind(); return say(placeById[tab].name); }
      if (q.way) { book.way = q.way; repaint(); return say(WAYS3[q.way].say); }
      if (q.how) { saved.two = q.how; book.keep(); renderMenu(); return say(HOW[q.how].say); }
      if (q.far) return duo ? duo.choose({ kind: 'far', day: q.far === 'day' }) : beginFar({ day: q.far === 'day' });
      if (q.run) { book.runner = q.run; duo?.who(); say(`${runnerById[q.run].id === 'me' ? 'You run yourself!' : `${runnerById[q.run].name}!`} ${MOVES[runnerById[q.run].move]?.say || ''}`); if (b.closest('.hk3-new')) { b.classList.add('on'); return undefined; } renderRunners(); return soonBehind(); }
      if (q.shut) { const r = runnerById[q.shut]; return say(r.order ? `Bring ${r.name === 'T. rex' ? 'the T. rex' : `the ${r.name.toLowerCase()}`} a smoothie first!` : `${r.need - saved.berries} more coins for ${r.name}!`); }
      if (q.shutfruit) { const f = fruitById[q.shutfruit]; return say(`${f.need - saved.berries} more coins for ${f.many}!`); }
      if (q.fruit) { const l = book.basket, has = l.includes(q.fruit); if (has && l.length <= 2) return say('Two fruit have to stay in the basket!'); book.basket = has ? l.filter((f) => f !== q.fruit) : [...l, q.fruit]; renderRunners(); return say(has ? `No ${fruitById[q.fruit].many}!` : `${Up(fruitById[q.fruit].many)}!`); }
      if (q.ow === 'rec') return record();
      if (q.ow) { saved.ow = q.ow; book.keep(); ow.load(); renderOw(); setTimeout(() => ow.say(runnerById[book.runner].pitch, q.ow === 'mine'), q.ow === 'mine' ? 250 : 0); return undefined; }
      if (q.recipe) { const l = levelById[q.recipe]; stage().snd.play('blop', l.n % 8); return say(l.num ? `${l.name}! ${l.say}` : `${l.name}! ${new Order(l).ask().replace(', please!', '.').replace(', please.', '.')}`); }
      if (q.toss != null) return undefined; // (as soon as the finger comes down: below)
      if (q.set === 'mats') { saved.mats = saved.mats === false; if (saved.mats) saved.hopLevel = Math.max(1, saved.hopLevel ?? 3); book.keep(); if (cur) { cur.coach = st.coach = teacher(cur); if (cur.kind !== 'far') cur.players[0].run.way = wayFor('easy', cur.coach?.level || 0); } return renderStop(); }
      if (q.set) { saved[q.set] = !saved[q.set]; book.keep(); mutes(); return renderStop(); }
      if (q.do === 'on') { show('stopScreen', false); if (state === 'pause') state = was; last = performance.now(); return undefined; }
      if (q.do === 'again') return again();
      if (q.do === 'next') { if (cur?.kind === 'throw' && !duo) { saved.meThrow = !saved.meThrow; book.keep(); } return chosen(LIST[(cur.level.n + 1) % LIST.length]); }
      if (q.do === 'menu' && cur?.level?.cafe) return toCafe();
      if (q.do === 'menu') { if (state === 'menu') { open('menuScreen'); renderMenu(); return undefined; } return toMenu(); }
      const r = q.r;
      if (r === 'go') chosen(upNext());
      else if (r === 'far') { renderFar(); open('farScreen'); }
      else if (r === 'cafego') { if (!cafe.open) say(`Bring ${cafe.missing} more ${cafe.missing === 1 ? 'smoothie' : 'smoothies'}, then your café opens!`); else toCafe(); }
      else if (r === 'mine' || r === 'runners1') { if (state !== 'menu') toMenu(); renderRunners(); open('runnerScreen'); }
      else if (r === 'recipes1') { renderBook(); open('bookScreen'); }
      else if (r === 'mate') { const l = [...kids(), GUEST], i = l.findIndex((o) => o.id === mate().id), n = l[(i + 1) % l.length]; saved.mate = n.id; book.keep(); renderMenu(); say(n.id === 'guest' ? 'A friend!' : `${n.name}!`); }
      else if (r === 'aid') { saved.aid = !saved.aid; book.keep(); renderMenu(); say(saved.aid ? `I help ${mate().name}!` : `${mate().name} hops alone!`); }
      else if (r === 'stop') pause();
      return undefined;
    });
    function again() {
      if (!cur) return undefined;
      const g = cur;
      left();
      if (duo) { show('stopScreen', false); return duo.choose(g.kind === 'far' ? { kind: 'far', day: g.day } : { kind: g.kind, level: g.level.id }); }
      if (g.kind === 'far') return beginFar({ day: g.day });
      if (g.kind === 'throw' && state === 'end') { saved.meThrow = !saved.meThrow; book.keep(); }
      return beginOrder(g.level.cafe ? g.level : levelById[g.level.id]);
    }
    /** A finger anywhere: hop! With two, each has half of the screen. */
    root.addEventListener('pointerdown', (e) => {
      const toss1 = e.target.closest('[data-toss]');
      if (toss1) { e.preventDefault(); audio(); toss1.classList.remove('down'); void toss1.offsetWidth; toss1.classList.add('down'); return toss(Number(toss1.dataset.toss)); }
      if (e.target.closest('button, a, .roll-screen')) return undefined;
      audio();
      if (state === 'cafe') {
        const b = root.getBoundingClientRect(), hit = st.scene?.tap(st, e.clientX - b.left, e.clientY - b.top, Math.max(46, root.clientWidth / 17));
        if (hit?.guest != null) { const g = cafe.guests[hit.guest]; if (!g.done) return serve(hit.guest); st.scene.guests[hit.guest].jump = 1; st.snd.play('aah'); say(pick(['Yum!', 'Thank you!', 'Delicious!', 'I love your café!'])); } else if (hit?.gift && T - told3 > 1.5) { told3 = T; if (['piano', 'drum'].includes(hit.gift) === false) speak(giftById[hit.gift].name); }
        return undefined;
      }
      if (state === 'hello') return !duo && T - heardAt > 0.7 ? off() : undefined;
      if (state === 'won') { st.hurry = true; return undefined; }
      if (state !== 'play') return undefined;
      const two = cur.players.length > 1 && !duo, i = two && e.clientX - root.getBoundingClientRect().left > root.clientWidth / 2 ? 1 : 0;
      if (!cur.players[i].away) tapped(i);
      return undefined;
    });
    const keydown = (e) => { if (e.repeat || !root.isConnected) return; if (state === 'play' && [' ', 'ArrowUp', 'Enter'].includes(e.key)) { e.preventDefault(); if (!cur.players[0].away) tapped(0); } else if (state === 'play' && e.key === 'Shift' && cur.players.length > 1) st.tap(1); };
    document.addEventListener('keydown', keydown);

    /* ---------- pause ---------- */
    let was = 'play';
    function renderStop() {
      const g = cur;
      $('stopped').innerHTML = `<h2>${g?.kind === 'far' ? `${Math.floor(g.road.X(st.b))} m` : 'Pause'}</h2><div class="roll-row"><button class="roll-big hk3-go" data-do="on">▶ Keep going</button><button class="roll-big ghost" data-do="again">↺ Start again</button><button class="roll-big ghost" data-do="menu">☰ Menu</button></div><div class="fh-seg fh-sounds"><button data-set="quiet" aria-pressed="${!saved.quiet}"><span>🎵</span>Music</button><button data-set="mute" aria-pressed="${!saved.mute}"><span>🔊</span>Sounds</button>${g?.way === 'easy' && !duo ? `<button data-set="mats" aria-pressed="${saved.mats !== false}"><span>🟨</span>Hop mats</button>` : ''}</div>`;
    }
    /** (On two iPads the others go on: only the panel comes.) */
    function pause() { if (state !== 'play' && state !== 'hello') return; if (!duo) { was = state; state = 'pause'; } renderStop(); show('stopScreen', true); }

    /* ---------- the other iPad ---------- */
    function fromFriend(name, d) {
      const g = cur;
      if (!g || !st) return;
      if (name === 'toss') { const th = g.road.toss(st.b, d.f, d.n, d.b); if (th) { st.throwIn(th); st.snd.play('toss'); throwT = T; } }
      else if (name === 'glass') {
        g.order.glass = d.glass;
        for (const q of d.fresh.slice(-3)) { const i = Math.max(0, g.players.findIndex((p) => p.p.id === q.id)), r = st.runners[i]; if (!q.in) continue; fly(q.f, r); pop(q.n || g.order.got(q.f), r); st.snd.play('glass', [g.order.count, g.order.size]); if (throwing()) count(g.level.want ? g.order.got(q.f) : g.level.sum ? q.n : g.order.count); }
        paint();
        if (g.order.done) allIn();
      } else if (name === 'out') lost(d.i);
      else if (name === 'in') { if (g.out.includes(d.i)) backIn([d.i]); }
      else paint();
    }

    /* ---------- every picture ---------- */
    function frame(now) {
      if (!root.isConnected) return;
      const ms = now - last, dt = Math.min(0.05, ms / 1000);
      last = now;
      raf = requestAnimationFrame(frame);
      if (state !== 'pause') { T += dt; if (shouted && T > shouted) { shouted = 0; $('shout').classList.remove('on'); } }
      if (!st?.road) return;
      if (state === 'pause') { idle += ms; if (idle > 260 || st.shape !== st.size().join('x')) { idle = 0; st.show(); } return; }
      if (state === 'play' && cur) st.rate = Math.min(cur.coach ? coaching(dt) : 1, cur.level?.quiz ? quiz() : 1); else st.rate = 1;
      st.frame(dt * (duo && state === 'play' ? duo.rate : 1), ms, ev);
      if (duo) {
        duo.tick(dt, state);
        if (state === 'hello') { const n = Math.ceil(5.4 - (T - heardAt)), el = $('count'); if (el && el.textContent !== String(n) && n <= 3 && n > 0) { el.textContent = n; st.snd.play('ready', 3 - n); } if (n <= 0) off(); }
        else if (state === 'play' && cur.kind === 'far' && cur.out.includes(0) && duo.out()) farOver();
      }
      if (state === 'cafe') cafeFrame();
      tick();
      if (state === 'hello') { const g = st.guest; const el = $('ask').querySelector('.fh-bubble'); if (g && el) { const [x] = st.spot(g.x, g.y, 2.2), W = root.clientWidth, half = el.offsetWidth / 2 + 10, at = clamp(x + 40, half, Math.max(half, W - half)); el.style.left = `${Math.round(at)}px`; el.style.setProperty('--tail', `${Math.round(clamp(x - at + half - 38, 24, half * 2 - 80))}px`); } }
      if (st.sharp !== saved.sharp && st.frames > 200) { saved.sharp = st.sharp; book.keep(); }
    }
    const vis = () => { last = performance.now(); if (document.hidden) { if (state === 'play' && !duo) pause(); book.backup(true); } };
    document.addEventListener('visibilitychange', vis);
    onCleanup(() => { left(); cancelAnimationFrame(raf); clearTimeout(behindT); document.removeEventListener('visibilitychange', vis); document.removeEventListener('keydown', keydown); duo?.stop(); ow.stop(); st?.stop(); st = null; });
    root.hop = { tap: (i = 0) => tapped(i), get asked() { return asked; }, get st() { return st; }, get state() { return state; }, get cur() { return cur; }, book, cafe, toCafe, serve, begin: (id) => beginOrder(levelById[id]), beginFar, off, toss, duo, get T() { return T; } }; // (for the tests)

    renderMenu();
    soonBehind();
    if (!saved.hi3) { saved.hi3 = 1; book.keep(); setTimeout(() => root.isConnected && state === 'menu' && say('The new Fruit Hop! Tap a big green button to start.'), 600); }
    raf = requestAnimationFrame(frame);
  };
}
