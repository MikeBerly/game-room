/*
 * wobble3.js — 🌉 Wobble Bridge: its first screen, and everything its ways to play have in common.
 *
 *   everybody across   40 bridges in eight places, all open (wobble3-levels.js), three stars each and a crown      wobble3-play.js
 *   expert             the same places, harder: no dots, a ticket for every trip (wobble3-expert.js)                wobble3-play.js
 *   pile them up       they come by balloon, and it never ends: how many can the bridge hold?                     wobble3-pile.js
 *   number bridge      make it level with numbers, then count the ducks across                                    wobble3-number.js
 *   together           a side each, or taking turns, on one iPad or on two                                        wobble3-duo.js
 *
 * Every way to play is an object { start, stop, tick(dt), down(id, x, y), move(…), up(…), click(button), … }, and gets G: the stage,
 * the voice, the buttons. The rules: wobble3-sim.js. The picture: wobble3-stage.js. What is saved: wobble3-save.js.
 * (iPads without 3D have the first Wobble Bridge: wobble.js. It is also here, under "Old favourites".)
 */
import { WobbleStage } from './wobble3-stage.js';
import { heroCell } from './hop3-stage.js';
import { RUNNERS, nameOf } from './hop3-runners.js';
import { LEVELS, PLACES, levelById, bitsOf } from './wobble3-levels.js';
import { EXPERT, expertById } from './wobble3-expert.js';
import { FOLK } from './wobble3-sim.js';
import { HATS, PLANKS, hatById, plankById } from './wobble3-looks.js';
import { wobbleBook } from './wobble3-save.js';
import { crossMode } from './wobble3-play.js';
import { pileMode } from './wobble3-pile.js';
import { numberMode } from './wobble3-number.js';
import { duoMode } from './wobble3-duo.js';

const COLS = 8, ROWS = 6; // of the sheet with the pictures: 40 bridges, then the ways to play
export const PIC = { pile: 40, number: 41, two: 42, old: 43 };
export const picPos = (i, rows = ROWS) => `background-position:${(i % COLS) * (100 / (COLS - 1))}% ${Math.floor(i / COLS) * (100 / (rows - 1))}%`;
/** Who can walk on the bridge for a player: they join once a bridge with them is done (or for some stars). */
const NAMES = { calf: 'Little cow', trex: 'T. rex', longneck: 'Long-neck', threehorn: 'Three-horn', clubtail: 'Club-tail', plateback: 'Plate-back', moonmouse: 'Moon mouse', threeeye: 'Three-eyes', egg: 'Egg baby', polarbear: 'Polar bear' };
export const nameFor = (id) => NAMES[id] || nameOf(id);
export const CREW = [{ id: 'pip', need: 0 }, { id: 'kiwi', need: 10 }, { id: 'sprout', need: 20 }, { id: 'bea', need: 34 }, { id: 'rocky', need: 54 },
  ...[...new Set(LEVELS.flatMap((l) => `${l.l} ${l.r}`.split(' ')))].filter((w) => !FOLK[w].roll).map((id) => ({ id, at: LEVELS.filter((l) => `${l.l} ${l.r}`.split(' ').includes(id)).map((l) => l.id) }))].map((q) => ({ ...q, name: nameFor(q.id) }));
const FACE = 10, FROWS = 4;
export const facePos = (id) => { const i = Math.max(0, CREW.findIndex((c) => c.id === id)); return `background-position:${(i % FACE) * (100 / (FACE - 1))}% ${Math.floor(i / FACE) * (100 / (FROWS - 1))}%`; };

export function wobble3Game(k) {
  const { app, say: speak, esc = (s) => String(s), device, onCleanup, soloShell, live = null, others = () => [], family = others, won = () => {}, hero = null, getAudio = () => null, backHref = () => '#', oldHref = null } = k;

  return function wobble(kid, { party = false } = {}) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const book = wobbleBook({ kid, device, live, others: family, onCleanup, changed: () => (state === 'menu' ? repaint() : mode?.news?.()), levels: LEVELS, expert: EXPERT }), saved = book.saved;

    app.innerHTML = soloShell(kid, '🌉 Wobble Bridge', `<div class="roll mb3 wb3">
      <div class="mb3-pad" data-r="pad"></div>
      <div class="mb3-over" data-r="over"></div>
      <div class="mb3-hud hidden" data-r="hud">
        <button class="roll-round mb3-stop" data-r="stop" aria-label="Menu">☰</button>
        <div class="wb3-level hidden" data-r="level" aria-hidden="true"><i></i></div>
        <div class="mb3-side" data-r="side"></div>
        <button class="roll-round wb3-help" data-r="help" aria-label="Help">💡</button>
      </div>
      <div class="mb3-bubble wb3-bubble" data-r="bubble" aria-live="polite"></div>
      <div class="hk3-shout mb3-shout" data-r="shout" aria-live="polite"></div>
      <div class="roll-screen" data-r="menuScreen"><div class="roll-panel r3-panel mb3-panel" data-r="menu"></div></div>
      <div class="roll-screen hidden" data-r="dressScreen"><div class="roll-panel r3-panel mb3-panel" data-r="dress"></div></div>
      <div class="roll-screen hidden" data-r="listScreen"><div class="roll-panel r3-panel mb3-panel" data-r="list"></div></div>
      <div class="roll-screen hidden mb3-low" data-r="endScreen"><div class="roll-panel mb3-end" data-r="end"></div></div>
      <div class="roll-screen hidden" data-r="stopScreen"><div class="roll-panel hk3-stopped" data-r="stopped"></div></div>
    </div>`);
    const root = app.querySelector('.wb3'), $ = (n) => root.querySelector(`[data-r="${n}"]`), show = (n, on) => $(n).classList.toggle('hidden', !on);
    const SCREENS = ['menuScreen', 'dressScreen', 'listScreen', 'endScreen', 'stopScreen'], open = (name) => { for (const n of SCREENS) show(n, n === name); };

    let ac = null, st = null, state = 'menu', mode = null, raf = 0, last = performance.now(), T = 0, idle = 0, shape = '';
    const audio = () => { try { ac = getAudio(); } catch {} return ac; };
    /** Says something. until: about when it has been said, so that nothing less important cuts it off. */
    let until = 0;
    const say = (t) => { if (!t) return; speak(t); until = T + 0.4 + t.length * 0.06; }, aside = (t) => T >= until && (say(t), true);
    const mutes = () => { if (st) { st.snd.silent = !!saved.mute; st.snd.music = !saved.quiet; } };
    function stage() { if (!st) { st = new WobbleStage(root, { audio: () => ac, calm, sharp: saved.sharp ?? 0 }); mutes(); } return st; }

    /* ---------- on the screen while they play ---------- */
    let shouted = 0, bubbled = 0;
    /** Big words in the middle. */
    function shout(html, cls = '', ms = 1100) {
      const el = $('shout');
      el.classList.remove('on');
      if (!html) return;
      el.className = `hk3-shout mb3-shout ${cls}`; el.innerHTML = html; void el.offsetWidth; el.classList.add('on');
      shouted = T + ms / 1000;
    }
    /** What is said, to read along. */
    function bubble(text, s = 0) { const el = $('bubble'); el.classList.toggle('on', !!text); if (text) { el.textContent = text; bubbled = T + (s || 1.8 + text.length * 0.07); } else bubbled = 0; }
    const tells = (t, s) => { bubble(t, s); say(t); };
    /** Which buttons there are now. */
    function hud(o) { if ('help' in o) show('help', !!o.help); if ('side' in o) { show('side', !!o.side); if (typeof o.side === 'string') $('side').innerHTML = o.side; } }
    const wave = () => { const el = $('help'); el.classList.remove('waving'); void el.offsetWidth; el.classList.add('waving'); };

    /* ---------- little pictures ---------- */
    const me = (p = kid) => `<span class="rt3-me" style="--kid:${esc(p.color || '#ff7a3d')}">${hero?.svg?.(p.id) || esc(p.avatar || '🙂')}</span>`;
    const pic = (i, cls = '') => `<span class="r3-pic wb3-pic ${cls}" style="${picPos(i, cls === 'x' ? 5 : ROWS)}"></span>`, card = (l) => pic(l.n, l.tickets ? 'x' : ''); // (the expert bridges have a sheet of their own)
    const face = (id, p = kid, cls = '') => (id === 'me' ? `<span class="wb3-face me ${cls}">${me(p)}</span>` : `<span class="wb3-face ${cls}" style="${facePos(id)}"></span>`);
    const starRow = (n, crown, of = 3) => `<span class="mb3-stars" aria-label="${n} of ${of} stars">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}">⭐</i>`).join('')}${crown ? '<u>👑</u>' : ''}</span>`;
    const plankPic = (p) => `<span class="wb3-plank" style="--side:${p.side};--post:${p.post}">${Array.from({ length: 7 }, (_, i) => `<i style="background:${p.c(i)}"></i>`).join('')}</span>`;

    /* ---------- who walks on the bridge ---------- */
    const drawn = (p) => p.id !== 'guest' && hero && hero.of(p.id).kind !== 'emoji';
    const joined = (c, b = book) => (c.at ? c.at.some((id) => b.done(id)) : c.need <= b.total);
    const crewById = Object.fromEntries(CREW.map((c) => [c.id, c]));
    /** What a player walks on the bridge as: { who, hat, pic }. */
    function whoOf(p) {
      const own = p.id === kid.id, s = own ? saved : device.get(`wobble3.${p.id}`) || {}, hop = (device.get(`hop.${p.id}`) || {}).run3;
      if (s.who === 'me' || (crewById[s.who] && (!own || joined(crewById[s.who])))) return s.who;
      if (hop && hop !== 'me' && crewById[hop] && !crewById[hop].at) return hop;
      return drawn(p) ? 'me' : 'pip';
    }
    const cells = new Map();
    function figure(p = kid) {
      const who = whoOf(p), hat = p.id === kid.id ? book.hat : (device.get(`wobble3.${p.id}`) || {}).hat || '';
      if (who !== 'me') return { who, hat, pic: null };
      const c = heroCell(p, `me:${p.id}`); cells.set(p.id, c); stage().pics([c]); c.ready?.then?.(() => st?.pics([{ ...c, again: true }]));
      return { who, hat, pic: { name: c.name, h: c.h, top: c.h > 1.3 ? 0.9 : 0.93 } };
    }

    /* ---------- what the ways to play get ---------- */
    const G = {
      kid, party, book, saved, esc, live, device, calm, hero, won, others: () => others(kid), family: () => family(kid),
      root, $, show, open, stage, audio, say, aside, shout, bubble, tells, hud, wave, me, pic, face, starRow, figure, whoOf, nameFor,
      get T() { return T; }, get st() { return st; }, get free() { return T >= until; }, get level() { return $('level'); },
      play: (n, v) => st?.snd.play(n, v), meter: (on) => show('level', on),
      /** So many are across: at the top, and said aloud when nothing else is. */
      count(n, of) { const el = root.querySelector('.wb3-count b'); if (el) { el.textContent = `${n}/${of}`; const p = el.parentNode; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } },
      enter, home: () => toMenu(), repaint: () => repaint(), back: () => backHref(kid, party), twoHref: live && others(kid).length ? k.twoHref?.(kid) : '',
      /** New hats and planks, as buttons for the card at the end. */
      news: (list) => (list?.length ? `<div class="hk3-new">${list.slice(-2).map((q) => (hatById[q.id] ? `<button data-hat="${q.id}"><span class="wb3-em">${q.em}</span><b>${esc(q.name)}</b></button>` : `<button data-plank="${q.id}">${plankPic(q)}<b>${esc(q.name)}</b></button>`)).join('')}</div>` : ''),
    };
    const MODES = {};
    const modeOf = (id) => (MODES[id] ||= { play: crossMode, pile: pileMode, number: numberMode, two: duoMode }[id](G));
    function enter(id, ...a) {
      audio(); clearTimeout(behindT); mode?.stop?.(); book.refresh();
      stage(); st.quiet = false; st.tick = null; st.paint = null; st.room = null; st.high = 0; st.zoom = 0; mutes();
      hud({ help: false, side: false }); G.meter(false); $('help').classList.remove('waving');
      $('over').innerHTML = ''; root.dataset.mode = id; bubble(''); shout('');
      mode = modeOf(id); state = 'play';
      open(null); show('hud', true);
      mode.start(...a);
      shape = ''; place();
    }
    function place() { if (!st?.view || state === 'menu') return; root.classList.toggle('up', st.up); mode?.place?.(st.view); }

    /* ---------- the first screen ---------- */
    let tab = PLACES.some((p) => p.id === saved.tab) ? saved.tab : PLACES[0].id, behindT = 0;
    /** The bridges they are looking at: the normal ones, or the expert ones. */
    const shown = () => (saved.hard ? EXPERT : LEVELS), stars = (hard) => (hard ? `⭐ ${book.hardStars}${book.hardCrowns ? ` 👑 ${book.hardCrowns}` : ''}` : `⭐ ${book.stars}${book.crowns ? ` 👑 ${book.crowns}` : ''}`);
    /** The bridge to do next: the first that isn't done, from the place they are looking at on; then the ones without all the stars. */
    function upNext(from = LEVELS.findIndex((l) => l.place === tab)) { const L = shown(), l = [...L.slice(from), ...L.slice(0, from)]; return l.find((q) => !book.done(q.id)) || l.find((q) => book.starsOf(q.id) < 3) || l.find((q) => !book.crown(q.id)) || l[0]; }
    const WAYS = [
      { id: 'pile', name: 'Pile them up', say: 'Pile them up! How many can the bridge hold?', small: () => (book.best() ? `My best: ${book.best()}` : 'How many?') },
      { id: 'number', name: 'Number bridge', say: 'The number bridge!', small: () => (book.numbers ? `${book.numbers} done` : '1, 2, 3 …') },
      { id: 'two', name: 'Together', say: 'Two together!', small: () => 'A side each' },
    ];
    function renderMenu() {
      const l = upNext(), who = whoOf(kid), hard = !!saved.hard, L = shown();
      $('menu').classList.toggle('hard', hard);
      $('menu').innerHTML = `<a class="roll-round roll-back" href="${backHref(kid, party)}" aria-label="Back">‹</a><h2>${hard ? '😎 Expert bridges' : 'Wobble Bridge'}</h2>
        <button class="mb3-total" data-do="dress" aria-label="Me on the bridge. ${book.stars} stars">${face(who)}${book.hat ? `<span class="wb3-em">${hatById[book.hat].em}</span>` : ''}<span>${stars(hard)}</span></button>
        <div class="mb3-ways wb3-ways"><button class="mb3-next" data-level="${l.id}">${card(l)}<span><b>▶ ${esc(l.name)}</b><small>${esc(PLACES.find((p) => p.id === l.place).name)} ${l.no}</small></span></button>${WAYS.map((w) => `<button data-way="${w.id}">${pic(PIC[w.id])}<b>${w.name}</b><small>${esc(w.small())}</small></button>`).join('')}</div>
        <div class="mb3-tabs">${PLACES.map((q) => { const n = L.filter((x) => x.place === q.id).reduce((a, x) => a + book.starsOf(x.id), 0); return `<button data-tab="${q.id}" aria-pressed="${q.id === tab}"><span>${q.em}</span><b>${esc(q.name)}</b><small>${n === 15 ? '✅' : `⭐ ${n}/15`}</small></button>`; }).join('')}</div>
        <div class="r3-cards mb3-cards wb3-cards">${L.filter((q) => q.place === tab).map((q) => `<button class="r3-card mb3-card${book.starsOf(q.id) === 3 ? ' all' : book.done(q.id) ? ' done' : ''}${q === l ? ' next' : ''}" data-level="${q.id}">${card(q)}<span class="wb3-bits">${q.tickets ? `🎫${q.tickets}${q.packs ? ' 📦' : ''} ` : ''}${bitsOf(q).join('')}</span><span class="r3-name"><b>${q.no}</b> ${esc(q.name)}</span>${starRow(book.starsOf(q.id), book.crown(q.id))}</button>`).join('')}</div>
        <div class="mb3-more wb3-more"><button class="rt3-wide wb3-hardly" data-do="hard"><span class="wb3-em">${hard ? '🙂' : '😎'}</span><span><b>${hard ? 'All the bridges' : `Expert bridges${saved.met?.hard ? '' : ' <i>NEW</i>'}`}</b><small>${hard ? `With dots ⭐ ${book.stars}` : book.hardStars ? stars(true) : 'No dots, and a ticket for every trip'}</small></span></button>${oldHref ? `<a class="rt3-wide" href="${oldHref(kid)}">${pic(PIC.old)}<span><b>Old favourites</b><small>The first 24 bridges, with fruit, crocodiles and a volcano</small></span></a>` : ''}</div>`;
    }
    function repaint() { if (!root.isConnected) return; const y = $('menu').scrollTop; if (party) modeOf('two').lobby?.(); else renderMenu(); $('menu').scrollTop = y; if (!$('dressScreen').classList.contains('hidden')) renderDress(); }
    /** Behind the menu everybody is walking across, in the place they are looking at. */
    function behind() {
      if (state !== 'menu' || !root.isConnected) return;
      try {
        stage(); st.tick = st.paint = null; st.room = null; st.quiet = true; st.scene({ place: tab, plank: book.plank });
        const l = LEVELS.filter((q) => q.place === tab)[1], [a, b] = [l.l, l.r].map((s) => s.split(' ').filter((w) => !FOLK[w].roll));
        const pair = [a[0] || b[0], b.find((w) => FOLK[w].m === FOLK[a[0]]?.m) || a[0] || b[0]], O = pair.map((who, i) => st.actor(`b${i}`, { who, m: FOLK[who].m })), M = st.actor('me', { ...figure(kid), m: 0, k: 0.94 });
        const w0 = st.t;
        st.tick = () => { const u = st.t - w0; O.forEach((o, i) => { const s = i ? -1 : 1, x = ((u * 0.9 + i * 0.4) % 13) - 6.5; o.ride(s * x, i ? -0.06 : 0.34); o.hide = Math.abs(x) > 6.2; }); st.th = 0.05 * Math.sin(u * 0.7); M.ride(Math.sin(u * 0.35) * 2.6, -0.62); };
      } catch (e) { console.warn('Wobble Bridge', e); }
    }
    const soonBehind = () => { clearTimeout(behindT); behindT = setTimeout(behind, 80); };
    function toMenu() {
      mode?.stop?.(); mode = null; state = 'menu'; root.dataset.mode = '';
      shout(''); bubble(''); $('over').innerHTML = ''; show('hud', false); book.refresh();
      open('menuScreen'); repaint(); soonBehind();
    }

    /* ---------- me on the bridge: who, which hat, which planks ---------- */
    function renderDress() {
      const who = whoOf(kid), next = book.next, y = $('dress').scrollTop;
      const it = (attr, id, on, ok, inner, name, small) => `<button class="${ok ? '' : 'locked'}" data-${attr}="${id}" aria-pressed="${on}" aria-label="${esc(name)}">${inner}<small>${small}</small></button>`;
      $('dress').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button><h2>Me on the bridge</h2><p class="roll-sub mb3-sum">⭐ ${book.stars + book.hardStars + book.oldStars}${book.crowns + book.hardCrowns ? ` &nbsp;👑 ${book.crowns + book.hardCrowns}` : ''}${book.numbers ? ` &nbsp;🔢 ${Math.min(90, book.numbers)}` : ''}${book.pairs ? ` &nbsp;🤝 ${book.pairs}` : ''}${next ? ` &nbsp;·&nbsp; ${next.need - book.total} more for ${next.em}` : ''}</p>
        <div class="wb3-shelf">${HATS.map((h) => it('hat', h.id, h.id === book.hat, book.has(h), `<span class="wb3-em">${h.em}</span>`, h.name, book.has(h) ? esc(h.name) : `⭐ ${h.need}`)).join('')}</div>
        <div class="wb3-shelf wide">${PLANKS.map((p) => it('plank', p.id, p.id === book.plank, book.has(p), plankPic(p), p.name, book.has(p) ? esc(p.name) : `⭐ ${p.need}`)).join('')}</div>
        <div class="wb3-shelf">${it('who', 'me', who === 'me', true, face('me'), 'Me!', 'Me!')}${CREW.map((c) => { const ok = joined(c); return it('who', c.id, c.id === who, ok, face(c.id), c.name, ok ? esc(c.name) : c.at ? PLACES.find((p) => p.id === levelById[c.at[0]].place).em : `⭐ ${c.need}`); }).join('')}</div>`;
      $('dress').scrollTop = y;
    }

    /* ---------- pause ---------- */
    const toggle = (id, em, name, on) => `<button data-set="${id}" aria-pressed="${on}"><span>${em}</span>${name}</button>`;
    function renderStop() { $('stopped').innerHTML = `<h2>${esc(mode?.title?.() || 'Pause')}</h2><div class="roll-row"><button class="roll-big hk3-go" data-do="on">▶ Keep going</button>${mode?.again ? '<button class="roll-big ghost" data-do="again">↺ Start again</button>' : ''}<button class="roll-big ghost" data-do="menu">☰ Menu</button></div><div class="mb3-seg">${mode?.sets?.(toggle) || ''}${toggle('quiet', '🎵', 'Music', !saved.quiet)}${toggle('mute', '🔊', 'Sounds', !saved.mute)}</div>`; }
    function pause() { if (state !== 'play') return; if (!mode?.live) state = 'pause'; renderStop(); show('stopScreen', true); }
    function goOn() { show('stopScreen', false); if (state === 'pause') state = 'play'; last = performance.now(); }

    /* ---------- buttons ---------- */
    root.addEventListener('click', (e) => {
      const el = e.target.closest('button');
      if (!el || !root.contains(el)) return undefined;
      const q = el.dataset, end = el.closest('.hk3-new');
      audio();
      if (q.set) { if (q.set === 'quiet' || q.set === 'mute') { saved[q.set] = !saved[q.set]; book.keep(); mutes(); } else mode?.set?.(q.set); return renderStop(); }
      if (q.do === 'on') return goOn();
      if (q.do === 'menu') { if (state === 'menu') { open('menuScreen'); return repaint(); } return toMenu(); }
      if (q.do === 'again') { goOn(); return mode?.again?.(); }
      if ('hat' in q || 'plank' in q || 'who' in q) {
        const w = q.who && (q.who === 'me' ? { id: 'me', name: 'Me!' } : crewById[q.who]), it = 'hat' in q ? hatById[q.hat] : 'plank' in q ? plankById[q.plank] : w, ok = w ? w.id === 'me' || joined(w) : book.has(it);
        if (!ok) return say(w?.at ? `${it.name}! Help them across a bridge first.` : `${it.name}! ${it.need - book.total} more stars.`);
        if ('hat' in q) book.hat = it.id; else if ('plank' in q) { book.plank = it.id; if (st) st.plank = it.id; } else { saved.who = it.id; book.keep(); }
        say(`${it.name}${/[!.]$/.test(it.name) ? '' : '!'}`);
        if (end) { el.classList.add('on'); return undefined; }
        st?.actors.get('me')?.st && Object.assign(st.actors.get('me'), figure(kid));
        return renderDress();
      }
      if (mode?.click?.(el, q)) return undefined;
      if (q.p) return modeOf('two').click(el, q); // (who plays with whom)
      if (q.level) { const l = levelById[q.level] || expertById[q.level]; saved.hard = !!l.tickets; saved.tab = tab = l.place; book.keep(); return enter('play', l); }
      if (q.tab) { tab = saved.tab = q.tab; book.keep(); repaint(); soonBehind(); const p = PLACES.find((o) => o.id === tab); return say(`${p.name}! ${p.idea}`); }
      if (q.pile || q.pway) return modeOf('pile').click(el, q);
      if (q.way) { say(WAYS.find((w) => w.id === q.way).say); return modeOf(q.way).open ? modeOf(q.way).open() : enter(q.way); }
      if (q.do === 'hard') { saved.hard = !saved.hard; saved.met = { ...(saved.met || {}), hard: 1 }; book.keep(); repaint(); $('menu').scrollTop = 0; return say(saved.hard ? 'Expert bridges! Nobody shows their dots.' : 'All the bridges!'); }
      if (q.do === 'dress') { renderDress(); return open('dressScreen'); }
      if (q.r === 'stop') return pause();
      return undefined;
    });
    // fingers on the picture
    const pad = $('pad'), at = (e) => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    pad.addEventListener('pointerdown', (e) => { if (state !== 'play') return; audio(); try { pad.setPointerCapture(e.pointerId); } catch {} mode?.down?.(e.pointerId, ...at(e)); });
    pad.addEventListener('pointermove', (e) => { if (state === 'play') mode?.move?.(e.pointerId, ...at(e)); });
    for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, (e) => { if (state === 'play' || state === 'pause') mode?.up?.(e.pointerId, n === 'pointercancel'); });
    const keydown = (e) => { if (!root.isConnected) return; if (e.key === 'Escape' && !e.repeat && state === 'play') pause(); else if (state === 'play') mode?.key?.(e, true); }, keyup = (e) => { if (root.isConnected && state === 'play') mode?.key?.(e, false); };
    document.addEventListener('keydown', keydown); document.addEventListener('keyup', keyup);

    /* ---------- every picture ---------- */
    function frame(now) {
      if (!root.isConnected) return;
      const ms = now - last, dt = Math.min(0.05, ms / 1000);
      last = now;
      raf = requestAnimationFrame(frame);
      if (state !== 'pause') { T += dt; if (shouted && T > shouted) { shouted = 0; $('shout').classList.remove('on'); } if (bubbled && T > bubbled) bubble(''); }
      if (!st?.at0) return;
      if (state === 'pause') { idle += ms; if (idle > 260 || st.shape !== st.size().join('x')) { idle = 0; st.show(); } return; }
      mode?.tick?.(dt);
      if (!st?.at0) return;
      st.frame(dt, ms);
      if (shape !== st.shape) { shape = st.shape; place(); }
      if (st.sharp !== saved.sharp && st.frames > 200) { saved.sharp = st.sharp; book.keep(); }
    }
    const vis = () => { last = performance.now(); if (document.hidden) { mode?.away?.(); if (state === 'play' && !mode?.live && mode?.running?.() !== false) pause(); book.backup(true); } };
    document.addEventListener('visibilitychange', vis);
    let gone = false;
    function quit() { if (gone) return; gone = true; mode?.stop?.(); mode = null; cancelAnimationFrame(raf); clearTimeout(behindT); document.removeEventListener('visibilitychange', vis); document.removeEventListener('keydown', keydown); document.removeEventListener('keyup', keyup); for (const m of Object.values(MODES)) m.quit?.(); st?.stop(); st = null; }
    onCleanup(quit);
    root.wobble = { G, book, enter, get st() { return st; }, get state() { return state; }, get mode() { return mode; }, get T() { return T; } }; // (for the tests)

    if (party) modeOf('two').lobby?.(); else renderMenu();
    soonBehind();
    if (!saved.hi) { saved.hi = 1; book.keep(); setTimeout(() => root.isConnected && state === 'menu' && !party && say('The new Wobble Bridge! Tap a big picture to start.'), 600); }
    raf = requestAnimationFrame(frame);
    return undefined;
  };
}
