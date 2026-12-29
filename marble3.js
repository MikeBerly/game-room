/*
 * marble3.js — 🔮 Marble Run: its first screen, and everything its ways to play have in common.
 *
 *   puzzles        48 in eight places, all open (marble3-levels.js), three stars each and a crown      marble3-play.js
 *   keep it rolling   a tower that never ends: put the next piece in before the marble gets there      marble3-roll.js
 *   fix it         a machine with one piece missing, then numbered marbles that are counted aloud      marble3-fix.js
 *   dino drop      for the smallest: every tap drops a marble through a dinosaur                       marble3-dino.js
 *   build          machines of my own, and puzzles for the others                                      marble3-build.js
 *   together       half a machine each, on one iPad or on two                                          marble3-duo.js
 *
 * Every way to play is an object { start, stop, tick(dt), ev(name, part, marble, value), bench(name, …), click(button), … },
 * and gets G: the stage, the finger, the voice, the buttons. The machine's rules: marble3-sim.js. The picture: marble3-stage.js.
 * What is saved: marble3-save.js. (iPads without 3D have the first Marble Run: marble.js. Its puzzles and machines are also
 * here, under "Old favourites".)
 */
import { MarbleStage, FRAME } from './marble3-stage.js';
import { Bench } from './marble3-bench.js';
import { PLACES3 } from './marble3-land.js';
import { LEVELS3, DEMOS, levelById } from './marble3-levels.js';
import { marbleBook } from './marble3-save.js';
import { MARBLES3, marbleById, marblePic, paintId } from './marble3-balls.js';
import { parse } from './marble3-text.js';
import { puzzleMode } from './marble3-play.js';
import { rollMode } from './marble3-roll.js';
import { fixMode, FIXES } from './marble3-fix.js';
import { dinoMode } from './marble3-dino.js';
import { buildMode } from './marble3-build.js';
import { duoMode } from './marble3-duo.js';

const COLS = 8, ROWS = 7; // of the sheet with the pictures: 48 puzzles, then the ways to play
export const PIC = { roll: 48, fix: 49, dino: 50, build: 51, two: 52, old: 53 };
export const picPos = (i) => `background-position:${(i % COLS) * (100 / (COLS - 1))}% ${Math.floor(i / COLS) * (100 / (ROWS - 1))}%`;

export function marble3Game(k) {
  const { app, say: speak, esc = (s) => String(s), device, onCleanup, soloShell, live = null, others = () => [], family = others, won = () => {}, hero = null, getAudio = () => null, backHref = () => '#', uid = () => Math.random().toString(36).slice(2, 9), oldHref = null } = k;

  return function marble(kid, { party = false } = {}) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const book = marbleBook({ kid, device, live, others: family, onCleanup, changed: () => (state === 'menu' ? repaint() : mode?.news?.()), puzzles: LEVELS3 }), saved = book.saved;

    app.innerHTML = soloShell(kid, '🔮 Marble Run', `<div class="roll mb3">
      <div class="mb3-pad" data-r="pad"></div>
      <div class="mb3-over" data-r="over"></div>
      <div class="mb3-hud hidden" data-r="hud">
        <button class="roll-round mb3-stop" data-r="stop" aria-label="Menu">☰</button>
        <div class="mb3-side" data-r="side"></div>
        <div class="mb3-plate" data-r="plate"></div>
        <button class="mb3-friend" data-r="help" aria-label="Help"><i>💡</i></button>
        <div class="mb3-small" data-r="small"><button class="roll-round" data-r="undo" aria-label="All my pieces back">↺</button><button class="roll-round" data-r="quick" aria-label="Faster">⏩</button></div>
        <button class="mb3-go" data-r="go"></button>
      </div>
      <div class="mb3-bubble" data-r="bubble" aria-live="polite"></div>
      <div class="hk3-shout mb3-shout" data-r="shout" aria-live="polite"></div>
      <div class="roll-screen" data-r="menuScreen"><div class="roll-panel r3-panel mb3-panel" data-r="menu"></div></div>
      <div class="roll-screen hidden" data-r="ballScreen"><div class="roll-panel r3-panel mb3-panel" data-r="balls"></div></div>
      <div class="roll-screen hidden" data-r="listScreen"><div class="roll-panel r3-panel mb3-panel" data-r="list"></div></div>
      <div class="roll-screen hidden mb3-low" data-r="endScreen"><div class="roll-panel mb3-end" data-r="end"></div></div>
      <div class="roll-screen hidden" data-r="stopScreen"><div class="roll-panel hk3-stopped" data-r="stopped"></div></div>
    </div>`);
    const root = app.querySelector('.mb3'), $ = (n) => root.querySelector(`[data-r="${n}"]`), show = (n, on) => $(n).classList.toggle('hidden', !on);
    const SCREENS = ['menuScreen', 'ballScreen', 'listScreen', 'endScreen', 'stopScreen'], open = (name) => { for (const n of SCREENS) show(n, n === name); };

    let ac = null, st = null, b = null, state = 'menu', mode = null, raf = 0, last = performance.now(), T = 0, idle = 0, shape = '';
    const audio = () => { try { ac = getAudio(); } catch {} return ac; };
    /** Says something. until: about when it has been said, so that nothing less important cuts it off. */
    let until = 0;
    const say = (t) => { if (!t) return; speak(t); until = T + 0.4 + t.length * 0.06; }, aside = (t) => T >= until && (say(t), true);
    const mutes = () => { if (st) { st.snd.silent = !!saved.mute; st.snd.music = !saved.quiet; } };
    function stage() { if (!st) { st = new MarbleStage(root, { audio: () => ac, calm, sharp: saved.sharp ?? 0 }); st.marble(paintId(book.ball, kid)); mutes(); } return st; }
    function bench() { if (!b) b = new Bench(stage(), $('pad'), { ev: (n, ...a) => mode?.bench?.(n, ...a) }); return b; }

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
    /** What the friend says, to read along. */
    function bubble(text, s = 0) { const el = $('bubble'); el.classList.toggle('on', !!text); root.classList.toggle('talk', !!text); if (text) { el.textContent = text; bubbled = T + (s || 1.6 + text.length * 0.07); } else bubbled = 0; }
    const tells = (t, s) => { bubble(t, s); say(t); };
    const HUD = ['go', 'help', 'undo', 'quick', 'plate', 'side'];
    /** Which buttons there are now. */
    function hud(o) { for (const n of HUD) if (n in o) show(n, !!o[n]); if (o.go) { const el = $('go'); el.innerHTML = o.go; el.className = `mb3-go ${o.goClass || ''}`; } if (o.plate) $('plate').innerHTML = o.plate; if (typeof o.side === 'string') $('side').innerHTML = o.side; }
    /** The buttons go where the picture leaves room for them. */
    function place() {
      if (!st?.view || state === 'menu') return;
      const V = st.view, q = $('plate').style, s = FRAME * V.px;
      q.left = `${Math.round((V.a + V.b) / 2)}px`; q.top = `${Math.round(V.bottom + s / 2)}px`; q.fontSize = `${Math.round(Math.max(13, Math.min(26, s * 0.62)))}px`;
      root.classList.toggle('up', st.up);
      root.style.setProperty('--foot', `${Math.round(V.foot)}px`);
      root.style.setProperty('--line', q.top); root.style.setProperty('--shift', `${-Math.round(st.room?.shift || 0)}px`);
      mode?.place?.(V);
    }

    /* ---------- little pictures ---------- */
    const me = (p = kid) => `<span class="rt3-me" style="--kid:${esc(p.color || '#ff7a3d')}">${hero?.svg?.(p.id) || esc(p.avatar || '🙂')}</span>`;
    const ball = (id, p = kid, px = 72) => `<img class="mb3-ball" src="${marblePic(id, p, px)}" alt="">`;
    const pic = (i, cls = '') => `<span class="r3-pic mb3-pic ${cls}" style="${picPos(i)}"></span>`;
    const starRow = (n, crown, of = 3) => `<span class="mb3-stars" aria-label="${n} of ${of} stars">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}">⭐</i>`).join('')}${crown ? '<u>👑</u>' : ''}</span>`;

    /* ---------- what the ways to play get ---------- */
    const G = {
      kid, party, book, saved, esc, live, device, calm, uid, hero, won, others: () => others(kid), family: () => family(kid),
      root, $, show, open, stage, bench, audio, say, aside, shout, bubble, tells, hud, me, ball, pic, starRow, place,
      get T() { return T; }, get st() { return st; }, get b() { return b; }, get free() { return T >= until; },
      play: (n, v) => st?.snd.play(n, v),
      enter, home: () => toMenu(), repaint: () => repaint(), back: () => backHref(kid, party), twoHref: live && others(kid).length ? k.twoHref?.(kid) : '', marbleOf: (p) => paintId(p.id === kid.id ? book.ball : 'mine', p),
      /** New marbles, as buttons for the card at the end. */
      news: (list) => (list?.length ? `<div class="hk3-new">${list.slice(-2).map((m) => `<button data-ball="${m.id}">${ball(m.id)}<b>${esc(m.name)}</b></button>`).join('')}</div>` : ''),
    };
    const MODES = {};
    const modeOf = (id) => (MODES[id] ||= { play: puzzleMode, roll: rollMode, fix: fixMode, dino: dinoMode, build: buildMode, two: duoMode }[id](G));
    function enter(id, ...a) {
      audio(); clearTimeout(behindT); mode?.stop?.(); book.refresh();
      stage(); st.quiet = false; st.tick = null; st.more = null; mutes(); bench().set({}); b.open = true; b.live = false; b.turnable = true;
      hud({ go: false, help: false, undo: false, quick: false, plate: false, side: false });
      $('over').innerHTML = ''; root.dataset.mode = id; bubble(''); shout('');
      mode = modeOf(id); state = 'play';
      open(null); show('hud', true);
      mode.start(...a);
      shape = ''; place();
    }

    /* ---------- the first screen ---------- */
    let tab = PLACES3.some((p) => p.id === saved.tab) ? saved.tab : PLACES3[0].id, behindT = 0;
    /** The puzzle to do next: the first that isn't done, from the place they are looking at on; then the ones without all the stars. */
    function upNext(from = LEVELS3.findIndex((l) => l.place === tab)) { const l = [...LEVELS3.slice(from), ...LEVELS3.slice(0, from)]; return l.find((q) => !book.done(q.id)) || l.find((q) => book.starsOf(q.id) < 3) || l.find((q) => !book.crown(q.id)) || l[0]; }
    const WAYS = [
      { id: 'roll', name: 'Keep it rolling', say: 'Keep it rolling!', small: () => (book.best() ? `My best: ${book.best()} m` : 'How far?') },
      { id: 'fix', name: 'Fix it!', say: 'Fix it! Which piece is missing?', small: () => `${book.fixed} of ${FIXES.length}` },
      { id: 'dino', name: 'Dino drop', say: 'Dino drop!', small: () => 'Tap, tap, tap!' },
      { id: 'build', name: 'Build', say: 'Build your own!', small: () => (book.builds.length ? `${book.builds.length} machine${book.builds.length > 1 ? 's' : ''}` : 'My own') },
      { id: 'two', name: 'Together', say: 'Two together! Everybody builds one half.', small: () => 'Half each' },
    ];
    function renderMenu() {
      const l = upNext(), i = book.ball;
      $('menu').innerHTML = `<a class="roll-round roll-back" href="${backHref(kid, party)}" aria-label="Back">‹</a><h2>Marble Run</h2>
        <button class="mb3-total" data-do="balls" aria-label="My marble. ${book.stars} stars">${ball(i, kid, 72)}<span>⭐ ${book.stars}${book.crowns ? ` 👑 ${book.crowns}` : ''}</span></button>
        <div class="mb3-ways"><button class="mb3-next" data-level="${l.id}">${pic(l.n)}<span><b>▶ ${esc(l.name)}</b><small>${esc(PLACES3.find((p) => p.id === l.place).name)} ${l.no}</small></span></button>${WAYS.map((w) => `<button data-way="${w.id}">${pic(PIC[w.id])}<b>${w.name}</b><small>${esc(w.small())}</small></button>`).join('')}</div>
        <div class="mb3-tabs">${PLACES3.map((q) => { const list = LEVELS3.filter((x) => x.place === q.id), n = list.reduce((a, x) => a + book.starsOf(x.id), 0); return `<button data-tab="${q.id}" aria-pressed="${q.id === tab}"><span>${q.em}</span><b>${esc(q.name)}</b><small>${n === 18 ? '✅' : `⭐ ${n}/18`}</small></button>`; }).join('')}</div>
        <div class="r3-cards mb3-cards">${LEVELS3.filter((q) => q.place === tab).map((q) => `<button class="r3-card mb3-card${book.starsOf(q.id) === 3 ? ' all' : book.done(q.id) ? ' done' : ''}${q === l ? ' next' : ''}" data-level="${q.id}">${pic(q.n)}<span class="r3-name"><b>${q.no}</b> ${esc(q.name)}</span>${starRow(book.starsOf(q.id), book.crown(q.id))}</button>`).join('')}</div>
        ${oldHref ? `<div class="mb3-more"><a class="rt3-wide" href="${oldHref(kid)}">${pic(PIC.old)}<span><b>Old favourites</b><small>The first 24 puzzles${book.oldBuilds ? ` and my ${book.oldBuilds} old machine${book.oldBuilds > 1 ? 's' : ''}` : ''}</small></span></a></div>` : ''}`;
    }
    function repaint() { if (!root.isConnected) return; const y = $('menu').scrollTop; if (party) modeOf('two').lobby?.(); else renderMenu(); $('menu').scrollTop = y; if (!$('ballScreen').classList.contains('hidden')) renderBalls(); }
    /** Behind the menu a machine is running, in the place they are looking at. */
    function behind() {
      if (state !== 'menu' || !root.isConnected) return;
      try {
        stage(); st.tick = st.more = null; bench().set({}); b.open = false; st.quiet = true; st.marble(paintId(book.ball, kid));
        const d = DEMOS[tab], go = () => { if (state === 'menu' && st) { st.go(null); } };
        st.scene({ place: tab, items: parse(d.on), send: d.send, room: { foot: 40, head: 20 } });
        st.after(0.6, go);
        st.tick = () => { if (st.running && st.m.over && !st.soon.length) st.after(1.4, go); };
      } catch (e) { console.warn('Marble Run', e); }
    }
    const soonBehind = () => { clearTimeout(behindT); behindT = setTimeout(behind, 80); };
    function toMenu() {
      mode?.stop?.(); mode = null; state = 'menu'; root.dataset.mode = '';
      shout(''); bubble(''); $('over').innerHTML = ''; show('hud', false); book.refresh();
      open('menuScreen'); repaint(); soonBehind();
    }

    /* ---------- my marble ---------- */
    function renderBalls() {
      const now = book.ball, next = book.next, y = $('balls').scrollTop;
      $('balls').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button><h2>My marble</h2><p class="roll-sub mb3-sum">⭐ ${book.stars + book.oldStars}${book.crowns ? ` &nbsp;👑 ${book.crowns}` : ''}${book.fixed ? ` &nbsp;🔧 ${book.fixed}` : ''}${book.pairs ? ` &nbsp;🤝 ${book.pairs}` : ''}${next ? ` &nbsp;·&nbsp; ${next.need - book.total} more for ${ball(next.id)}` : ''}</p>
        <div class="mb3-balls">${MARBLES3.map((m) => { const o = book.openBall(m); return `<button class="${o ? '' : 'locked'}" data-ball="${m.id}" aria-pressed="${m.id === now}" aria-label="${esc(m.name)}">${ball(m.id)}<small>${o ? esc(m.name) : m.need}</small></button>`; }).join('')}</div>`;
      $('balls').scrollTop = y;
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
      const q = el.dataset;
      audio();
      if (q.set) { if (q.set === 'quiet' || q.set === 'mute') { saved[q.set] = !saved[q.set]; book.keep(); mutes(); } else mode?.set?.(q.set); return renderStop(); }
      if (q.do === 'on') return goOn();
      if (q.do === 'menu') { if (state === 'menu') { open('menuScreen'); return repaint(); } return toMenu(); }
      if (q.do === 'again') { goOn(); return mode?.again?.(); }
      if (q.ball) { const m = marbleById[q.ball]; if (!book.openBall(m)) return say(`${m.name}! ${m.need - book.total} more stars.`); book.ball = m.id; st?.marble(paintId(m.id, kid)); say(`${m.name}!`); if (el.closest('.hk3-new')) { el.classList.add('on'); return undefined; } return renderBalls(); }
      if (mode?.click?.(el, q)) return undefined;
      if (q.b) return modeOf('build').click(el, q); // (the list of machines: nobody plays yet)
      if (q.p) return modeOf('two').click(el, q); // (who plays with whom)
      if (q.level) { const l = levelById[q.level]; saved.tab = tab = l.place; book.keep(); return enter('play', l); }
      if (q.tab) { tab = saved.tab = q.tab; book.keep(); repaint(); soonBehind(); return say(PLACES3.find((p) => p.id === tab).name); }
      if (q.tway || q.tower) { const r = modeOf('roll'); if (q.tway) return r.tway(q.tway); return r.click(el, q); }
      if (q.way) { say(WAYS.find((w) => w.id === q.way).say); return modeOf(q.way).open ? modeOf(q.way).open() : enter(q.way); }
      if (q.do === 'balls') { renderBalls(); return open('ballScreen'); }
      if (q.r === 'stop') return pause();
      return undefined;
    });
    // (ways to play without pieces in the hand: a tap anywhere)
    $('pad').addEventListener('pointerdown', (e) => { if (state !== 'play' || !mode?.tapAt) return; audio(); const r = $('pad').getBoundingClientRect(); mode.tapAt(e.clientX - r.left, e.clientY - r.top, e); });
    const keydown = (e) => { if (e.repeat || !root.isConnected) return; if (e.key === 'Escape' && state === 'play') pause(); else if (state === 'play') mode?.key?.(e); };
    document.addEventListener('keydown', keydown);

    /* ---------- every picture ---------- */
    function frame(now) {
      if (!root.isConnected) return;
      const ms = now - last, dt = Math.min(0.05, ms / 1000);
      last = now;
      raf = requestAnimationFrame(frame);
      if (state !== 'pause') { T += dt; if (shouted && T > shouted) { shouted = 0; $('shout').classList.remove('on'); } if (bubbled && T > bubbled) bubble(''); }
      if (!st?.m) return;
      if (state === 'pause') { idle += ms; if (idle > 260 || st.shape !== st.size().join('x')) { idle = 0; st.show(); } return; }
      mode?.tick?.(dt);
      if (!st?.m) return; // (it may have gone back to the menu)
      if (mode?.frame) mode.frame(dt); else b?.frame(dt);
      st.frame(dt, ms);
      if (shape !== st.shape) { shape = st.shape; place(); }
      if (st.sharp !== saved.sharp && st.frames > 200) { saved.sharp = st.sharp; book.keep(); }
    }
    const vis = () => { last = performance.now(); if (document.hidden) { mode?.away?.(); if (state === 'play' && !mode?.live && st?.running) pause(); book.backup(true); } };
    document.addEventListener('visibilitychange', vis);
    let gone = false;
    function quit() { if (gone) return; gone = true; mode?.stop?.(); mode = null; cancelAnimationFrame(raf); clearTimeout(behindT); document.removeEventListener('visibilitychange', vis); document.removeEventListener('keydown', keydown); for (const m of Object.values(MODES)) m.quit?.(); st?.stop(); st = null; }
    onCleanup(quit);
    root.marble = { G, book, enter, get st() { return st; }, get b() { return b; }, get state() { return state; }, get mode() { return mode; }, get T() { return T; } }; // (for the tests)

    if (party) modeOf('two').lobby?.(); else renderMenu();
    soonBehind();
    if (!saved.hi) { saved.hi = 1; book.keep(); setTimeout(() => root.isConnected && state === 'menu' && !party && say('The new Marble Run! Tap a big picture to start.'), 600); }
    raf = requestAnimationFrame(frame);
    return undefined;
  };
}
