/*
 * drawing.js — 🖍️ Draw & guess (from 🤝 Play together): ways to draw together, each on their own iPad or phone.
 *
 *   guess   Draw & guess: one draws a secret thing, everyone else watches it appear and taps the picture they think it is
 *   loud    Say it out loud: the same, but the others shout, and the one who draws taps who got it (a clue comes half way)
 *   all     Everybody draws the same thing at once; the pictures hang side by side, the game gives each an award for what's in it, and then
 *           everybody gives the others one (drawing-prizes.js)
 *   beast   Build it together: a creature, rocket, house… in three parts (drawing-parts.js). As many of them as players: everyone draws a top, then
 *           a middle on somebody else's top, then the bottom, and nobody sees the rest until the end
 *   big     One big picture: everybody draws a piece of the same scene at once, and they join up
 *   chain   Drawing chain: everyone draws a word, passes it on, guesses what they got, passes that on, draws it… and sees what became of it
 *
 * One live record, `draw`: { id, mode, players, round, phase, used: [words so far], at, gone: { [kid]: time or 0 }, … }
 *   guess, loud: phase pick | draw | reveal | done, order: [who draws in each round], word, strokes: { [i]: a mark (drawing-board.js) as text, or
 *          null }, clear (marks before this one are wiped), guesses: { [kid]: { ok, at, tries } }, scores
 *   the others: phase make | show, part: which step, n: how many artists (from step 1 on), pics: { [see picKey]: a whole picture as text }
 *   all:   word, extra, gifts: { 'round-from-to': number of a GIFT }        beast: kind, any (a surprise each time)        big: scene, scenes
 *   chain: pics also holds the guesses ('w12' for word 12) and, under 'round-chain-w', the word it started with
 * While drawing in those, nothing is sent until a picture is finished. (Marks are text because Firestore would index every number.)
 *
 * Nobody is locked out and nobody is waited for: whoever comes late taps Join in; whoever leaves says so (`gone`), or is missed after a while.
 * Clocks run on each iPad from when it first saw a round, as two iPads' clocks may differ. What a child draws or chooses from suits their own
 * setting (easy, middle, tricky), which stays on their iPad (drawing-words.js).
 */
import { device } from './store.js';
import { LEVELS, aWord, choicesFor, clueOf, extraOf, offerFor, promptFor, sayWord, wordOf } from './drawing-words.js';
import { Pad, Paper, dotsFor, dotted, unpack } from './drawing-board.js';
import { KINDS, PART_H, SCENES, backdrop, edgesOf, ideaFor, nameOf, partDots, robotPart, sayPart, sceneFor, surprise } from './drawing-parts.js';
import { GIFTS, awards, giftsFor } from './drawing-prizes.js';

const GUESS_MS = 90000, LOUD_MS = 120000, PICK_MS = 30000, ALL_MS = 100000, PART_MS = 70000, BIG_MS = 120000, CHAIN_MS = 80000, CHOOSE_MS = 35000, SEND_MS = 1000;
const MODES = {
  guess: ['🖍️', 'Draw & guess', 'One draws, the others tap what it is'], loud: ['🗣️', 'Say it out loud', 'Shout what it is! For the same room'], all: ['🖼️', 'Everybody draws', 'The same thing, with awards'],
  beast: ['🧩', 'Build it together', 'A creature, a rocket, a house… in three parts'], big: ['🏞️', 'One big picture', 'Everyone draws a piece, and they join up'], chain: ['🔗', 'Drawing chain', 'Draw, guess, draw again. What comes out?'],
};
const STAMP_OF = { star: 'star', heart: 'heart', flower: 'flower', eye: 'eye', nose: 'nose', bow: 'bow', 'smiley face': 'smile' };

export function drawingGames(k, { frame, partnersOf, othersNames, cheerScores }) {
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup } = k;
  const namesOf = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '');
  const people = (ids) => ids.map(kidById).filter(Boolean), called = (ids) => namesOf(people(ids).map((p) => p.name));
  // (only what changed is drawn again: a button that is redrawn under a slow little finger loses the tap)
  const fill = (e, html) => { if (e && e.shown !== html) { e.shown = html; e.innerHTML = html; } };

  function draw(kid) {
    const { fail, here } = frame(kid, '🖍️ Draw & guess', '<div class="dw"><div class="dw-top"></div><div class="dw-alone"></div><div class="dw-area"></div><div class="dw-foot"></div></div>');
    const el = (s) => app.querySelector(s), opened = Date.now();
    let rec = {}, heard = false, old = null; // (old: an abandoned game's id, treated as no game)
    let pad = null, papers = [], shownKey = null, saidKey = null, cheered = null, clock = { key: '', at: 0 };
    let wrongUntil = 0, sure = 0, asking = false, cards = [], wantIn = false, steps = [];
    const mine = (name) => device.get(name)?.[kid.id], keep = (name, v) => device.set(name, { ...(device.get(name) || {}), [kid.id]: v });
    const level = () => mine('drawLevel') || 2, dots = () => mine('drawDots') ?? level() === 1;

    /* ---------- the shared record ---------- */
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    const merge = (a, b) => { const o = { ...a }; for (const [q, v] of Object.entries(b)) o[q] = isObj(v) && isObj(a?.[q]) ? merge(a[q], v) : v; return o; };
    function set(change) { rec = merge(rec, change); changed(); return live.update('draw', change).catch(fail); }
    function reset(r) { rec = r; old = null; changed(); return live.reset('draw', r).catch(fail); }
    const on = () => !!rec.id && rec.id !== old && !!MODES[rec.mode];
    const playing = () => on() && rec.players.includes(kid.id);
    // Not here (any more): said so, or not heard from for a while.
    const away = (id) => id !== kid.id && (!!rec.gone?.[id] || (Date.now() - opened > k.PRESENCE_MS && !k.forced() && !(Date.now() - (here()[id] || 0) < k.PRESENCE_MS)));
    const drawer = () => rec.order?.[rec.round], turns = () => rec.mode === 'guess' || rec.mode === 'loud', isDrawer = () => turns() && drawer() === kid.id;
    const guessers = () => rec.players.filter((p) => p !== drawer());
    const artists = () => ((rec.mode === 'beast' || rec.mode === 'chain') && rec.n ? rec.players.slice(0, rec.n) : rec.players);
    const stepsOf = () => ({ beast: 3, chain: artists().length > 3 ? 4 : 3 })[rec.mode] || 1;
    const turnOf = (id, part = rec.part || 0) => (rec.players.indexOf(id) + part) % artists().length; // (which creature or chain they are working on)
    const picKey = (id) => (rec.mode === 'all' || rec.mode === 'big' ? `${rec.round}-${id}` : `${rec.round}-${turnOf(id)}-${rec.part}`);
    // the chains: odd steps are guesses; the word a chain is at before step `part`
    const choosing = () => rec.mode === 'chain' && (rec.part || 0) % 2 === 1, wordIn = (key) => { const v = rec.pics?.[key]; return /^w\d+$/.test(v) ? Number(v.slice(1)) : -1; };
    const chainWord = (c, part) => { for (let q = part - 1; q > 0; q--) if (q % 2 && wordIn(`${rec.round}-${c}-${q}`) >= 0) return wordIn(`${rec.round}-${c}-${q}`); const w = wordIn(`${rec.round}-${c}-w`); return w >= 0 ? w : offerFor(1, `${rec.id}/${rec.round}/${c}`)[0]; };
    let rolled = 0; // (🎲 at the start of a chain: something else to draw)
    const myWord = () => (rec.mode === 'all' ? rec.word : rec.mode === 'big' ? ideaFor(rec.scene, `${rec.id}/${rec.round}`, rec.players.indexOf(kid.id)) : !rec.part ? offerFor(level(), `${rec.id}/${rec.round}/${kid.id}`)[rolled % 3] : chainWord(turnOf(kid.id), rec.part));
    const hasPic = (id) => typeof rec.pics?.[picKey(id)] === 'string';
    const making = () => on() && rec.phase === 'make', busyWith = () => making() && artists().includes(kid.id);
    const time = () => (rec.mode === 'chain' ? (choosing() ? CHOOSE_MS : CHAIN_MS) : { guess: GUESS_MS, loud: LOUD_MS, all: ALL_MS, big: BIG_MS }[rec.mode] || PART_MS);
    const spent = () => { const key = `${rec.id}/${rec.round}/${rec.part || 0}/${rec.phase}`; if (clock.key !== key) clock = { key, at: Date.now() }; return Date.now() - clock.at; };

    /* ---------- starting, joining, stopping ---------- */
    function start(mode, kind) {
      if (on() && rec.phase !== 'done' && !playing() && k.inUse(rec.players, kid.id)) return join();
      const ps = partnersOf(kid, here());
      if (!ps.length) return waiting();
      const players = [kid.id, ...ps.map((o) => o.id)], id = uid(), base = { id, mode, players, round: 0, used: [], gone: {}, at: Date.now() };
      if (mode === 'guess' || mode === 'loud') reset({ ...base, phase: 'pick', order: Array.from({ length: players.length > 3 ? 1 : 2 }, () => players).flat(), scores: {}, guesses: {}, strokes: {}, clear: 0 });
      else reset({ ...base, phase: 'make', part: 0, n: 0, pics: {}, gifts: {}, ...task(mode, id, 0, { kind, any: kind === 'any' ? 1 : 0 }) });
    }
    // What a round is about.
    function task(mode, id, round, was = rec) {
      const seed = `${id}/${round}`;
      if (mode === 'all') { const p = promptFor(seed, was.used); return { ...p, used: [...(was.used || []), p.word].slice(-60) }; }
      if (mode === 'big') { const scene = sceneFor(seed, was.scenes); return { scene, scenes: [...(was.scenes || []), scene].slice(-5) }; }
      if (mode === 'beast') return { any: was.any, kind: was.any ? surprise(seed) : was.kind };
      return {};
    }
    function waiting() {
      const names = othersNames(kid), box = el('.together-status');
      if (box && !box.dataset.shown) box.innerHTML = `<p class="backup-status">👋 Ask ${esc(names)} to open this game too, then tap again. <button class="btn ghost small" data-force>They're here: start anyway</button></p>`;
      say(`Ask ${names} to open this game too!`);
    }
    function join() {
      if (!on() || rec.players.includes(kid.id)) return;
      wantIn = rec.id; // (two who join in the same moment: the one who got lost tries again, see tick)
      set({ players: [...rec.players, kid.id], gone: { [kid.id]: 0 }, late: { [kid.id]: `${rec.round}/${rec.part || 0}` }, ...(turns() ? { order: [...rec.order, kid.id] } : {}) });
      say('You’re in!');
    }

    /* ---------- draw & guess ---------- */
    function pickWord(n) {
      if (!isDrawer() || rec.phase !== 'pick') return;
      set({ phase: 'draw', word: n, strokes: null, clear: 0, guesses: null, used: [...(rec.used || []), n], at: Date.now() });
      say(`Draw ${sayWord(n)}!${dots() ? ' You can follow the dots.' : ''}`);
    }
    const gotIt = () => Object.entries(rec.guesses || {}).filter(([, g]) => g?.ok).sort((a, b) => a[1].at - b[1].at).map(([id]) => id);
    // Points: the first to guess gets 3, the next 2, then 1. The one who draws gets 1 for each friend who got it (up to 2).
    function reveal() {
      if (rec.phase !== 'draw') return;
      const sc = { ...(rec.scores || {}) }, got = gotIt(), d = drawer();
      got.forEach((id, i) => (sc[id] = (sc[id] || 0) + Math.max(1, 3 - i)));
      sc[d] = (sc[d] || 0) + (rec.mode === 'loud' && got.length ? 2 : Math.min(2, got.length)); // (out loud: three for who got it, two for the artist)
      set({ phase: 'reveal', scores: sc });
    }
    function nextDrawer(from) {
      if (rec.phase !== from) return;
      let i = rec.round + 1;
      while (i < rec.order.length && away(rec.order[i])) i++; // (nobody waits for a turn of someone who left)
      if (i >= rec.order.length) return set({ phase: 'done' });
      set({ phase: 'pick', round: i, word: null, strokes: null, guesses: null, clear: 0, at: Date.now() });
    }
    const gotBy = (id) => { if (isDrawer() && rec.phase === 'draw') { set({ guesses: { [id]: { ok: true, at: Date.now() } } }); reveal(); } };
    const marksOf = () => Object.entries(rec.strokes || {}).filter(([, m]) => m).map(([i, m]) => ({ i: Number(i), ...(typeof m === 'string' ? unpack(m) : m) })).filter((m) => m.p).sort((a, b) => a.i - b.i);
    const seenMarks = () => marksOf().filter((m) => m.i >= (rec.clear || 0));
    function guess(n) {
      if (rec.phase !== 'draw' || rec.mode !== 'guess' || !playing() || isDrawer()) return;
      const g = rec.guesses?.[kid.id] || {}, tries = [...(g.tries || []), n];
      if (g.ok || (g.tries || []).includes(n)) return;
      if (Date.now() < wrongUntil) return say('Look closely… try again in a moment!');
      set({ guesses: { [kid.id]: n === rec.word ? { ok: true, at: Date.now(), tries } : { ok: false, tries } } });
      if (n === rec.word) { chime([783.99, 1046.5, 1318.5]); celebrate(wordOf(n)[4] ? '🦕' : wordOf(n)[1], 12); say(`${sayWord(n)}! You got it!`); }
      else { wrongUntil = Date.now() + 2500; chime([300, 240]); say(`Not ${sayWord(n)}. Keep looking!`); }
    }

    /* ---------- everybody at once ---------- */
    const most = () => Math.min(rec.mode === 'all' || rec.mode === 'big' ? 80000 : 50000, 750000 / (artists().length * stepsOf())); // (a record holds a million letters)
    const firstWord = () => (rec.mode === 'chain' && !rec.part ? { [`${rec.round}-${turnOf(kid.id)}-w`]: `w${myWord()}` } : {});
    function hand() { if (pad && busyWith()) { set({ pics: { [picKey(kid.id)]: pad.picture(most()), ...firstWord() } }); chime([659.25, 987.77]); } }
    function choose(n) { if (busyWith() && choosing() && !hasPic(kid.id)) { set({ pics: { [picKey(kid.id)]: `w${n}` } }); chime([659.25, 987.77]); say(`${sayWord(n)}!`); } }
    function onward() {
      if (!making()) return;
      const n = rec.n || rec.players.length;
      if ((rec.part || 0) + 1 >= stepsOf()) return set({ phase: 'show', n });
      set({ part: rec.part + 1, n });
    }
    function another() {
      if (!on() || rec.phase !== 'show') return;
      const round = rec.round + 1, players = [...rec.players.filter((p) => !away(p)), ...rec.players.filter(away)]; // (whoever left comes last)
      set({ phase: 'make', round, part: 0, n: players.filter((p) => !away(p)).length, players, pics: null, gifts: null, at: Date.now(), ...task(rec.mode, rec.id, round) });
    }

    /* ---------- what's on the screen ---------- */
    const keyNow = () => (!on() ? 'lobby' : `${rec.id}/${rec.round}/${rec.part || 0}/${rec.phase}/${isDrawer()}/${busyWith()}/${playing()}`);
    function changed() {
      if (!el('.dw')) return;
      const key = keyNow();
      if (key !== shownKey) {
        closePad();
        shownKey = key; asking = false; sure = 0; steps.splice(0).forEach(clearTimeout);
        el('.dw').parentElement.classList.toggle('dw-on', on() && ['draw', 'make', 'reveal', 'show'].includes(rec.phase));
        const area = el('.dw-area');
        area.shown = null;
        if (on()) spent();
        rolled = 0; picking = false;
        if (!on()) fill(area, lobby()); else if (turns()) guessScreen(area); else if (rec.phase === 'make') makeScreen(area); else ({ all: gallery, beast: creatures, big: panorama, chain: chains })[rec.mode](area);
      }
      update();
      speak();
    }
    // The screen moves on. A picture that hadn't been handed in yet still counts.
    let padKey = null, picking = false;
    function closePad() {
      const p = pad, q = padKey;
      pad = padKey = null;
      if (!p) return;
      p.onMark = () => {};
      p.stop();
      if (!q || q.id !== rec.id || q.round !== rec.round || typeof rec.pics?.[q.key] === 'string' || !p.list.length) return;
      const change = { pics: { [q.key]: p.picture(most()), ...q.word } };
      rec = merge(rec, change);
      live.update('draw', change).catch(fail);
    }
    const pic = (n) => `<span class="dw-pic">${wordOf(n)[1]}</span>`;
    const levels = () => `<div class="dw-levels"><b>How tricky for ${esc(kid.name)}?</b><div>${Object.entries(LEVELS).map(([n, [e, name, what]]) => `<button data-level="${n}" class="${Number(n) === level() ? 'on' : ''}" aria-pressed="${Number(n) === level()}">${e} <b>${name}</b><small>${what}</small></button>`).join('')}</div></div>`;
    const tile = (data, e, name, what = '') => `<button class="dw-mode" ${data}><span>${e}</span><b>${esc(name)}</b>${what ? `<small>${what}</small>` : ''}</button>`;
    const lobby = () => (picking
      ? `<p class="dg-say">What shall we build?</p><div class="dw-modes kinds">${Object.entries(KINDS).map(([id, q]) => tile(`data-kind="${id}"`, q.em, q.name)).join('')}${tile('data-kind="any"', '🎁', 'Surprise me')}</div><button class="btn ghost small" data-back>‹ Other games</button>`
      : `<div class="dw-modes">${Object.entries(MODES).map(([m, q]) => tile(`data-mode="${m}"`, ...q)).join('')}</div>${levels()}`);
    const dotsBtn = () => `<button class="dw-tool${dots() ? ' on' : ''}" data-dots aria-label="Dots to trace" aria-pressed="${dots()}">✨</button>`;
    function trace() {
      const cv = el('.dw-dots');
      if (!cv) return;
      cv.width = 1000;
      if (rec.mode === 'beast') partDots(cv, rec.kind, rec.part, picKey(kid.id) + rec.id, dots(), dotted);
      else if (dots()) dotsFor(cv, turns() ? rec.word : myWord());
      if (rec.mode === 'big') el('.dw-back') && backdrop(el('.dw-back'), rec.scene, rec.players.indexOf(kid.id));
      el('[data-dots]')?.classList.toggle('on', dots());
    }
    function guessScreen(area) {
      const d = kidById(drawer()), name = esc(d?.name || '');
      if (rec.phase === 'pick')
        return fill(area, isDrawer()
          ? `<p class="dg-say">🤫 Pick something to draw. Don't say it out loud!</p><div class="dg-offer">${offerFor(level(), `${rec.id}/${rec.round}/${kid.id}`, rec.used).map((n) => `<button class="dg-card" data-pick="${n}">${pic(n)}<b>${esc(wordOf(n)[0])}</b></button>`).join('')}</div>${levels()}`
          : `<p class="dg-say">${esc(d?.avatar || '')} ${name} is picking something to draw…</p>${playing() ? levels() : ''}`);
      if (rec.phase === 'draw' && isDrawer()) {
        fill(area, '<div class="dw-pad"></div>');
        pad = new Pad(el('.dw-pad'), {
          marks: marksOf(), from: rec.clear || 0, hide: [STAMP_OF[wordOf(rec.word)[0]]], extra: dotsBtn(),
          side: rec.mode === 'loud' ? '<b class="dw-whot">Who got it?</b><div class="dw-shout"></div><button class="btn ghost small" data-answer></button>' : '<div class="dw-got"></div><button class="btn go" data-answer></button>',
          every: () => (live.pace?.() === 'slow' ? 2500 : SEND_MS),
          onMark: ({ i, ...m }) => set({ strokes: { [i]: JSON.stringify(m) } }),
          onGone: (l) => set({ strokes: Object.fromEntries(l.map((i) => [i, null])) }),
          onClear: (from) => set({ clear: from }),
        });
        return trace();
      }
      if (rec.phase === 'draw') {
        cards = rec.mode === 'loud' ? [] : choicesFor(rec.word, level(), `${rec.id}/${rec.round}/${kid.id}`);
        fill(area, `<div class="dw-look"><div class="dw-paper" style="--w:1000;--h:750"><canvas class="dw-cv"></canvas></div><div class="dw-choose"><div class="dw-cards n${cards.length}"></div><div class="dw-got"></div></div></div>`);
      } else if (rec.phase === 'reveal') {
        const got = gotIt().map(kidById).filter(Boolean);
        fill(area, `<div class="dw-look"><div class="dw-paper" style="--w:1000;--h:750"><canvas class="dw-cv"></canvas></div><div class="dw-choose"><div class="dg-answer">${pic(rec.word)}<b>${esc(wordOf(rec.word)[0])}</b></div>
          <p class="dg-say">${got.length ? `✅ ${got.map((p, i) => `${esc(p.avatar)} ${esc(p.name)} <small>+${Math.max(1, 3 - i)}</small>`).join('<br>')}` : '🙈 Nobody guessed it this time!'}</p>
          ${playing() ? `<button class="btn go" data-next>${rec.order.slice(rec.round + 1).some((p) => !away(p)) ? 'Next ➜' : '🏆 See who won'}</button>` : ''}</div></div>`);
      } else {
        const sc = (p) => rec.scores?.[p.id] || 0, ps = people(rec.players).sort((a, b) => sc(b) - sc(a));
        return fill(area, `<div class="dg-final">${ps.map((p) => `<div class="dg-rank" style="--kid:${p.color}">${['🥇', '🥈', '🥉'][ps.filter((q) => sc(q) > sc(p)).length] || '🎨'} ${esc(p.avatar)} ${esc(p.name)} <b>${sc(p)}</b></div>`).join('')}</div><div class="row"><button class="btn" data-mode="${rec.mode}">🔁 Play again</button><button class="btn ghost" data-menu>🎨 Other drawing games</button></div>`);
      }
      papers = [new Paper(el('.dw-cv'))];
    }
    const paper = (cls = 'dw-cv', over = '') => `<div class="dw-paper" style="--w:1000;--h:750"><canvas class="${cls}"></canvas>${over}</div>`;
    const robotDrew = (n) => `<span class="dw-stand">${wordOf(n)[1]}</span>`; // (a picture that never came: the thing itself)
    function makeScreen(area) {
      const beast = rec.mode === 'beast';
      if (!busyWith()) return fill(area, `<p class="dg-say">${MODES[rec.mode][0]} ${esc(called(artists()))} ${artists().length > 1 ? 'are' : 'is'} drawing…</p>${playing() ? '<p class="dg-say small">You’re in the next one. It starts soon!</p>' : ''}`);
      if (choosing()) {
        const c = turnOf(kid.id), m = unpack(rec.pics?.[`${rec.round}-${c}-${rec.part - 1}`] || '[]'), w = chainWord(c, rec.part);
        cards = choicesFor(w, level(), picKey(kid.id) + rec.id);
        fill(area, `<div class="dw-look">${paper('dw-cv', m.length ? '' : robotDrew(w))}<div class="dw-choose"><div class="dw-cards n${cards.length}"></div></div></div>`);
        return new Paper(el('.dw-cv')).show(m);
      }
      fill(area, '<div class="dw-pad"></div>');
      padKey = { id: rec.id, round: rec.round, key: picKey(kid.id), word: firstWord() };
      const was = rec.pics?.[padKey.key], before = typeof was === 'string' ? unpack(was).map((m, i) => ({ i, ...m })) : [], w = beast ? -1 : myWord();
      pad = new Pad(el('.dw-pad'), { H: beast ? PART_H : 750, join: beast ? edgesOf(rec.part) : [], hide: w < 0 ? [] : [rec.mode === 'chain' ? STAMP_OF[wordOf(w)[0]] : ''], marks: before, scene: rec.mode === 'big', extra: dotsBtn(), side: `${rec.mode === 'chain' && !rec.part ? '<button class="btn ghost small" data-roll>🎲 Something else</button>' : ''}<div class="dw-hand"></div>` });
      trace();
    }
    const more = (label) => (playing() ? `<div class="row dw-more"><button class="btn go" data-another>${label}</button><button class="btn ghost" data-menu>🎨 Other drawing games</button></div>` : '');
    const party = (em, words) => { if (cheered === shownKey) return; cheered = shownKey; celebrate(em, 24); chime([523.25, 659.25, 783.99, 1046.5]); say(words); };
    const then = (ms, f) => steps.push(setTimeout(f, ms));

    /* everybody's pictures, the game's awards, and then theirs to each other */
    const shown = () => rec.players.filter((id) => hasPic(id) && kidById(id)), giftKey = (from, to) => `${rec.round}-${from}-${to}`;
    const given = (from, to) => rec.gifts?.[giftKey(from, to)], mayGive = () => shown().filter((id) => id !== kid.id && given(kid.id, id) === undefined);
    const givers = () => rec.players.filter((p) => !away(p) && kidById(p)), allGiven = () => givers().every((f) => shown().every((t) => t === f || given(f, t) !== undefined));
    let gifted = null;
    function gallery(area) {
      const ids = shown(), pics = Object.fromEntries(ids.map((id) => [id, unpack(rec.pics[picKey(id)])])), won = awards(pics, rec.word, `${rec.id}/${rec.round}`);
      fill(area, `<div class="dw-wall n${Math.min(ids.length, 4)}">${ids.map((id) => { const p = kidById(id), a = won[id]; return `<figure style="--kid:${p.color}" data-pic="${esc(id)}">${paper('')}<figcaption><b>${esc(p.avatar)} ${esc(p.name)}</b><span>${a.em} ${esc(a.title)}</span><small>${esc(a.why)}</small><div class="dw-gifts"></div></figcaption></figure>`; }).join('')}</div><div class="dw-give"></div>`);
      [...area.querySelectorAll('canvas')].forEach((cv, i) => new Paper(cv).show(pics[ids[i]]));
      area.dataset.pics = ids.length;
      then(500, () => party('🎨', ids.map((id) => `${kidById(id).name}: ${won[id].title}! ${won[id].why}.`).join(' ').replace('T. rex', 'T Rex')));
    }
    function giving() {
      const ids = shown(), all = allGiven(), box = el('.dw-give'), next = mayGive()[0];
      for (const id of ids) {
        const from = rec.players.filter((f) => given(f, id) !== undefined && kidById(f));
        fill([...app.querySelectorAll('[data-pic]')].find((f) => f.dataset.pic === id)?.querySelector('.dw-gifts'), from.map((f) => (all || f === kid.id ? `<i>${GIFTS[given(f, id)]?.[0]} ${esc(GIFTS[given(f, id)]?.[1] || '')} <em>from ${esc(kidById(f).name)}</em></i>` : `<i>🎁 from ${esc(kidById(f).name)}</i>`)).join(''));
      }
      app.querySelectorAll('[data-pic]').forEach((f) => f.classList.toggle('now', playing() && f.dataset.pic === next));
      const wait = givers().filter((f) => f !== kid.id && ids.some((t) => t !== f && given(f, t) === undefined));
      fill(box, !playing() ? '' : next
        ? `<p class="dg-say">🎁 Your award for ${esc(kidById(next).avatar)} ${esc(kidById(next).name)}:</p><div class="dw-awards">${giftsFor(`${rec.id}/${rec.round}/${kid.id}/${next}`).map((g) => `<button data-gift="${g}"><span>${GIFTS[g][0]}</span><b>${GIFTS[g][1]}</b></button>`).join('')}</div><button class="link" data-another>Skip ➜</button>`
        : all ? more('Another picture ➜') : `<p class="dg-say small">🎁 Waiting for ${esc(called(wait))} to give theirs…</p><button class="link" data-another>Skip ➜</button>`);
      if (all && ids.length > 1 && gifted !== shownKey && cheered === shownKey) { gifted = shownKey; celebrate('🎁', 24); chime([659.25, 783.99, 1046.5, 1318.5]); say(ids.map((t) => rec.players.filter((f) => given(f, t) !== undefined && kidById(f)).map((f) => `${kidById(f).name} says ${kidById(t).name} is: ${GIFTS[given(f, t)][1]}!`).join(' ')).join(' ').replace(/ is: (I want|Put it|Looks|So many|Best|Cleverest)/g, '’s picture: $1')); }
    }
    function give(g) {
      const to = mayGive()[0];
      if (!to || rec.phase !== 'show' || !playing()) return;
      set({ gifts: { [giftKey(kid.id, to)]: g } });
      const next = mayGive()[0];
      if (!allGiven()) say(`${GIFTS[g][1]}!${next ? ` And for ${kidById(next).name}?` : ''}`);
    }

    /* things built in three parts */
    function creatures(area) {
      const n = artists().length, K = KINDS[rec.kind] || KINDS.creature, who = (c, part) => rec.players[(((c - part) % n) + n) % n];
      const all = Array.from({ length: n }, (_, c) => ({ name: nameOf(rec.kind, `${rec.id}/${rec.round}/${c}`), parts: [0, 1, 2].map((q) => { const key = `${rec.round}-${c}-${q}`, m = unpack(rec.pics?.[key] || '[]'); return m.length ? { m, by: kidById(who(c, q)) } : { m: robotPart(rec.kind, q, key + rec.id), by: null }; }) }));
      const by = (c) => c.parts.map((p, q) => `<span>${K.parts[q][1]} ${p.by ? `${esc(p.by.avatar)} ${esc(p.by.name)}` : '🤖 Robot'}</span>`).join('');
      fill(area, `<div class="dw-zoo n${Math.min(n, 4)}">${all.map((c) => `<figure><div class="dw-beast">${[0, 1, 2].map((q) => `<div data-part="${q}"><canvas></canvas><i>?</i></div>`).join('')}</div><figcaption><b>${esc(c.name)}</b>${by(c)}</figcaption></figure>`).join('')}</div>${more(rec.any ? 'Another surprise ➜' : `Another ${K.one} ➜`)}`);
      area.querySelectorAll('.dw-beast').forEach((b, i) => b.querySelectorAll('canvas').forEach((cv, q) => new Paper(cv, PART_H).show(all[i].parts[q].m)));
      const open = (q) => area.querySelectorAll(`[data-part="${q}"]`).forEach((e) => e.classList.add('open')), named = () => area.querySelector('.dw-zoo')?.classList.add('named');
      if (cheered === shownKey) return [0, 1, 2].forEach(open), named();
      [0, 1, 2].forEach((q) => then(900 + q * 1300, () => { open(q); chime([392 + q * 130, 523 + q * 160]); }));
      then(4700, () => { named(); party(K.em, `Meet ${namesOf(all.map((c) => c.name))}!`); });
    }

    /* one big picture: it glides past, then a finger can slide it */
    function panorama(area) {
      const ids = shown(), S = SCENES[rec.scene];
      fill(area, `<div class="dw-pan"><div class="dw-strip" style="--n:${ids.length}">${ids.map(() => '<div><canvas class="dw-back"></canvas><canvas class="p"></canvas></div>').join('')}<b class="dw-rider" style="top:${S.rider[1] * 100}%">${S.rider[0]}</b></div></div><p class="dg-say small">${ids.map((id) => `${esc(kidById(id).avatar)} ${esc(kidById(id).name)}`).join(' · ')}</p>${more('Another big picture ➜')}`);
      const ps = area.querySelectorAll('.p'), bs = area.querySelectorAll('.dw-back'), pan = area.querySelector('.dw-pan');
      ids.forEach((id, q) => { new Paper(ps[q], 750, true).show(unpack(rec.pics?.[picKey(id)] || '[]')); backdrop(bs[q], rec.scene, q); });
      let hand = false, t0 = 0;
      pan.addEventListener('pointerdown', () => (hand = true));
      const glide = (t) => { if (hand || !pan.isConnected) return; t0 ||= t + 700; const far = pan.scrollWidth - pan.clientWidth, u = Math.max(0, Math.min(1, (t - t0) / (ids.length * 2600))); pan.scrollLeft = far * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)); if (u < 1) requestAnimationFrame(glide); };
      requestAnimationFrame(glide);
      then(600, () => party(S.em, `Look what you made together! Welcome to ${S.name}!`));
    }

    /* what became of the words */
    function chains(area) {
      const n = artists().length, last = stepsOf(), who = (c, q) => kidById(rec.players[(((c - q) % n) + n) % n]), said = [];
      const rows = Array.from({ length: n }, (_, c) => {
        const from = chainWord(c, 1), cells = [[`<div class="dw-link word">${pic(from)}<b>${esc(wordOf(from)[0])}</b><small>It started as…</small></div>`, `It started as ${sayWord(from)}.`]];
        for (let q = 0; q < last; q++) {
          const p = who(c, q), name = p?.name || 'The robot', w = chainWord(c, q + 1), had = typeof rec.pics?.[`${rec.round}-${c}-${q}`] === 'string';
          cells.push(q % 2
            ? [`<div class="dw-link word${w === chainWord(c, q) ? ' same' : ''}">${pic(w)}<b>${esc(wordOf(w)[0])}</b><small>${had ? `${esc(p?.avatar || '')} ${esc(name)} thought` : '🤖 Robot thought'}</small></div>`, `${had ? name : 'The robot'} thought: ${sayWord(w)}!`]
            : [`<div class="dw-link">${paper('p" data-at="' + `${rec.round}-${c}-${q}`, '')}<small>${had ? `${esc(p?.avatar || '')} ${esc(name)} drew` : '🤖 Robot drew'}</small></div>`, `${had ? name : 'The robot'} drew this.`, `${rec.round}-${c}-${q}`, chainWord(c, q)]);
        }
        return cells;
      });
      fill(area, `<div class="dw-chains">${rows.map((r) => `<div class="dw-chain">${r.map((x) => x[0]).join('<i>➜</i>')}</div>`).join('')}</div>${more('Another chain ➜')}`);
      for (const r of rows) for (const x of r) if (x[2]) { const cv = area.querySelector(`[data-at="${x[2]}"]`), m = unpack(rec.pics?.[x[2]] || '[]'); new Paper(cv).show(m); if (!m.length) cv.insertAdjacentHTML('afterend', robotDrew(x[3])); }
      const boxes = [...area.querySelectorAll('.dw-chain')], links = boxes.map((b) => [...b.querySelectorAll('.dw-link')]);
      if (cheered === shownKey) return links.flat().forEach((e) => e.classList.add('open'));
      let at = 700;
      rows.forEach((r, c) => r.forEach((x, q) => { then(at, () => { links[c][q].classList.add('open'); if (!q) boxes[c].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); say(x[1]); chime([440 + q * 90]); }); at += 2300; }));
      const kept2 = rows.filter((_, c) => chainWord(c, last) === chainWord(c, 1)).length;
      then(at, () => party('🔗', kept2 === n ? 'Wow! Every word came through!' : kept2 ? `${kept2} of ${n} words came through!` : 'What a mix-up! Not one word came through!'));
    }

    /* ---------- the little things that change while a screen stays ---------- */
    function update() {
      const r = rec, top = el('.dw-top');
      if (!top) return;
      if (!on()) { fill(top, '<p class="mem-turn">Pick a drawing game!</p>'); fill(el('.dw-foot'), ''); fill(el('.dw-alone'), ''); return; }
      const done = r.phase === 'done', mark = (id) => (away(id) ? ' 💤' : !turns() && making() && artists().includes(id) ? (hasPic(id) ? ' ✅' : ' ✏️') : '');
      const score = turns();
      const chips = people(r.players).map((p) => `<span class="mem-score${score && !done && p.id === drawer() ? ' on' : ''}${away(p.id) ? ' away' : ''}" style="--kid:${p.color}">${esc(p.avatar)} ${score ? `<b>${r.scores?.[p.id] || 0}</b>` : busyWith() ? '' : esc(p.name)}${mark(p.id)}</span>`).join('');
      const d = kidById(drawer()), hear = '<button class="btn ghost small" data-hear aria-label="Say it">🔊</button>', clockHTML = '<span class="dg-time"></span>';
      const word = making() && busyWith() && !choosing() && r.mode !== 'beast' ? myWord() : -1, K = KINDS[r.kind], clue = r.mode === 'loud' && r.phase === 'draw' && !isDrawer() && spent() > LOUD_MS / 2;
      const job = r.phase === 'show' ? `<b>${{ all: `🖼️ Everybody drew ${esc(aWord(r.word))}!`, beast: `${K?.em} Look what you built!`, big: `${SCENES[r.scene]?.em} Welcome to ${SCENES[r.scene]?.name}!`, chain: '🔗 What became of it?' }[r.mode]}</b>`
        : r.phase === 'make' ? (!busyWith() ? '' : choosing() ? `<span class="dw-pic">🤔</span><span>What is this?</span>${hear}${clockHTML}` : r.mode === 'beast' ? `<span class="dw-pic">${K.parts[r.part][1]}</span><span>Draw <b>${esc(K.parts[r.part][0])}</b></span>${hear}${clockHTML}`
          : `${pic(word)}<span>${r.mode === 'all' ? 'Everybody draw' : r.mode === 'big' ? `${esc(SCENES[r.scene].name[0].toUpperCase() + SCENES[r.scene].name.slice(1))}! Put in` : 'Draw'} <b>${esc(aWord(word))}</b>${r.mode === 'all' && level() > 1 ? ` <em>${extraOf(r.extra)}</em>` : r.mode === 'big' ? ' <em>and more!</em>' : ''}</span>${hear}${clockHTML}`)
        : r.phase === 'draw' ? (isDrawer() ? `${pic(r.word)}<span>Draw <b>${esc(aWord(r.word))}</b></span>${hear}${clockHTML}` : `<span class="dw-pic">🤔</span><span>${r.mode === 'loud' ? 'Shout it out! ' : ''}What is ${esc(d?.name || '')} drawing?</span>${r.mode === 'guess' && level() === 1 && playing() ? hear : ''}${clockHTML}`)
        : done ? '<b>🎉 Game over!</b>' : `<span>🖍️ ${d?.id === kid.id ? 'You draw' : `${esc(d?.name || '')} draws`} · ${r.round + 1} of ${r.order.length}</span>`;
      const late = !playing() && !done ? `<div class="dw-late"><span>👀 ${esc(called(r.players))} ${r.players.length > 1 ? 'are' : 'is'} playing.</span><button class="btn go" data-join>🙋 Join in!</button></div>` : '';
      fill(top, `${job ? `<div class="dw-task">${job}</div>` : ''}${clue ? `<div class="dw-task clue">💡 ${clueOf(r.word)}</div>` : ''}<div class="dw-who">${chips}</div>${late}`);
      const t = el('.dg-time');
      if (t) { const left = Math.max(0, Math.ceil((time() - spent()) / 1000)), s = `⏱ ${left}`; if (t.textContent !== s) t.textContent = s; t.classList.toggle('low', left <= 10); }
      const alone = playing() && !done && r.players.length > 1 && r.players.every((p) => p === kid.id || away(p));
      fill(el('.dw-alone'), alone ? `<p>💤 ${esc(called(r.players.filter((p) => p !== kid.id)))} went away. You can wait, or <button class="btn ghost small" data-menu>stop here</button></p>` : '');
      fill(el('.dw-foot'), done || r.phase === 'show' ? '' : asking ? '<span>Stop this game for everyone?</span><button class="btn go small" data-keep>▶️ Keep playing</button><button class="btn ghost small" data-stop>Yes, stop it</button>' : '<button class="link" data-new>🔁 New game</button>');
      if (turns() && (r.phase === 'draw' || r.phase === 'reveal')) {
        const marks = isDrawer() && r.phase === 'draw' ? null : seenMarks();
        if (marks) papers[0]?.show(marks);
        fill(el('.dw-got'), r.phase === 'draw' ? guessers().map(kidById).filter(Boolean).map((p) => `<span class="mem-score" style="--kid:${p.color}">${esc(p.avatar)} ${r.guesses?.[p.id]?.ok ? '✅' : away(p.id) ? '💤' : '🤔'}</span>`).join('') : '');
        const g = r.guesses?.[kid.id] || {}, box = el('.dw-cards');
        if (box) fill(box, r.mode === 'loud' ? `<p class="dw-big">🗣️</p><p class="dg-say">Say it out loud!</p>` : !playing() ? '' : g.ok ? `<p class="dg-say">✅ You got it! ${pic(r.word)}</p>` : !marks.length ? '<p class="dg-say">✏️ Watch the picture appear…</p>' : cards.map((n) => `<button class="dg-card small" data-guess="${n}"${(g.tries || []).includes(n) ? ' disabled' : ''}>${pic(n)}<b>${esc(wordOf(n)[0])}</b></button>`).join(''));
        fill(el('.dw-shout'), guessers().filter((p) => !away(p)).map(kidById).filter(Boolean).map((p) => `<button class="btn" style="--kid:${p.color}" data-gotit="${esc(p.id)}">${esc(p.avatar)} ${esc(p.name)}</button>`).join(''));
        const b = el('[data-answer]');
        if (b) fill(b, Date.now() < sure ? '👆 Tap again' : r.mode === 'loud' ? '🙈 Nobody: show it' : '✅ Show the answer');
      }
      if (busyWith() && choosing()) {
        const got = wordIn(picKey(kid.id)), wait = artists().filter((p) => p !== kid.id && !away(p) && !hasPic(p));
        fill(el('.dw-cards'), got >= 0 ? `<p class="dg-say">${pic(got)}<br>${wait.length ? `Waiting for ${esc(called(wait))}…` : ''}</p>` : cards.map((n) => `<button class="dg-card small" data-chose="${n}">${pic(n)}<b>${esc(wordOf(n)[0])}</b></button>`).join(''));
      }
      const roll = el('[data-roll]');
      if (roll && pad) roll.hidden = hasPic(kid.id) || pad.list.length > 0;
      if (busyWith() && pad) {
        const handed = hasPic(kid.id), wait = artists().filter((p) => p !== kid.id && !away(p) && !hasPic(p));
        pad.off = handed;
        el('.dw-pad').classList.toggle('handed', handed);
        fill(el('.dw-hand'), handed ? `<p class="dg-say small">✅ Lovely! ${wait.length ? `Waiting for ${esc(called(wait))}…` : ''}</p><button class="btn ghost small" data-more>✏️ Draw some more</button>` : '<button class="btn go big-btn" data-hand>✅ Done!</button>');
      }
      const area = el('.dw-area'); // (a picture that came in a moment late)
      if (r.phase === 'show' && r.mode === 'all') { if (Number(area.dataset.pics) !== shown().length) gallery(area); giving(); }
    }
    const readOut = () => `Is it ${namesOf(cards.map(sayWord)).replace(/ and ([^,]*)$/, ', or $1')}?`;
    function speak() {
      if (!heard) return;
      const key = on() ? `${rec.id}/${rec.round}/${rec.part || 0}/${rec.phase}/${playing()}` : 'lobby';
      if (on() && rec.mode === 'guess' && rec.phase === 'draw' && level() === 1 && playing() && !isDrawer() && seenMarks().length && saidKey === key) { saidKey = key + '/read'; return say(readOut()); }
      if (key === saidKey || saidKey === key + '/read') return;
      saidKey = key;
      const d = kidById(drawer());
      if (!on()) return say('Pick a drawing game!');
      if (!playing()) return rec.phase === 'done' || say('They’re playing already. Tap Join in!');
      if (rec.phase === 'make') return busyWith() ? later(() => say(prompt()), 100) : undefined;
      if (!turns()) return;
      if (rec.phase === 'pick') say(isDrawer() ? 'Your turn to draw! Pick something. Shh, keep it a secret!' : `${d?.name} is picking something to draw.`);
      else if (rec.phase === 'draw' && !isDrawer()) say(rec.mode === 'loud' ? `Shout it out! What is ${d?.name} drawing?` : `What is ${d?.name} drawing?`);
      else if (rec.phase === 'reveal') { say(`It was ${sayWord(rec.word)}!`); chime([659.25, 783.99, 1046.5]); }
      else if (rec.phase === 'done' && cheered !== rec.id) { cheered = rec.id; const ps = people(rec.players); celebrate('🎨', 30); chime([523.25, 659.25, 783.99, 1046.5, 1318.5]); say(cheerScores(ps, rec.scores)); }
    }
    const prompt = () => {
      const follow = dots() ? ' You can follow the dots.' : '';
      if (rec.mode === 'beast') return sayPart(rec.kind, rec.part || 0);
      if (choosing()) return level() === 1 ? `What is this? ${readOut()}` : 'What is this?';
      const w = sayWord(myWord());
      return rec.mode === 'all' ? `Everybody draw ${w}${level() > 1 ? `, ${extraOf(rec.extra)}` : ''}!${follow}` : rec.mode === 'big' ? `Let's draw ${SCENES[rec.scene].name}! Your piece has ${w}, and anything else you like.${follow}` : `Draw ${w}!${rec.part ? '' : ' Shh, it’s a secret!'}${follow}`;
    };

    /* ---------- the clock, and who is still here ---------- */
    let clued = null;
    function tick() {
      if (old && k.inUse(rec.players, kid.id)) { old = null; changed(); } // (somebody is in it after all)
      if (!on()) return;
      if (wantIn === rec.id && !playing()) join();
      if (playing() && rec.gone?.[kid.id]) set({ gone: { [kid.id]: 0 } });
      update();
      if (!playing() || rec.phase === 'done') return;
      const ms = spent();
      if (turns()) {
        if (rec.phase === 'pick' && !isDrawer() && (ms > PICK_MS || (ms > 2000 && away(drawer())))) { say(`${kidById(drawer())?.name || 'They'} didn't pick. Next!`); nextDrawer('pick'); }
        else if (rec.phase === 'draw') {
          const g = guessers().filter((p) => !away(p));
          if (rec.mode === 'loud' && !isDrawer() && ms > LOUD_MS / 2 && clued !== clock.key) { clued = clock.key; say(`Here is a clue. ${clueOf(rec.word)}`); }
          if ((rec.mode === 'guess' && g.length && g.every((p) => rec.guesses?.[p]?.ok)) || ms > time() + (isDrawer() ? 0 : 3000) || (ms > 2000 && away(drawer()))) reveal();
        }
        return;
      }
      if (!making()) return;
      if (busyWith() && ms > time() && !hasPic(kid.id)) choosing() ? choose(cards[0]) : hand();
      const left = artists().filter((p) => !away(p) && !hasPic(p)), slow = left.some((p) => rec.late?.[p] === `${rec.round}/${rec.part || 0}`);
      if (ms > 1500 && (!left.length || ms > time() + (slow ? 45000 : 8000))) onward();
    }
    onCleanup(live.watch('draw', (r) => {
      const first = !heard;
      heard = true;
      rec = r || {};
      // A game nobody is in any more, from a while ago: start afresh.
      if (first && rec.id && Date.now() - (rec.at || 0) > 5 * 60000 && !k.inUse(rec.players, kid.id)) old = rec.id;
      if (first && playing() && rec.gone?.[kid.id]) return set({ gone: { [kid.id]: 0 } });
      changed();
    }, (err) => { fail(err); if (!heard) { heard = true; changed(); } }));
    every(tick, 500);
    onCleanup(() => {
      closePad();
      steps.forEach(clearTimeout);
      if (playing() && rec.phase !== 'done') live.update('draw', { gone: { [kid.id]: Date.now() } }).catch(() => {});
    });

    listen((e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const d = b.dataset;
      if (d.mode === 'beast' && !on()) { picking = true; fill(el('.dw-area'), lobby()); say('What shall we build?'); }
      else if ('mode' in d) start(d.mode);
      else if ('kind' in d) start('beast', d.kind);
      else if ('back' in d) { picking = false; fill(el('.dw-area'), lobby()); }
      else if ('gotit' in d) gotBy(d.gotit);
      else if ('chose' in d) choose(Number(d.chose));
      else if ('gift' in d) give(Number(d.gift));
      else if ('roll' in d) { if (pad && !pad.list.length) { rolled++; padKey.word = firstWord(); trace(); update(); say(`How about ${sayWord(myWord())}?`); } }
      else if ('level' in d) { keep('drawLevel', Number(d.level)); app.querySelectorAll('[data-level]').forEach((x) => { const y = x.dataset.level === d.level; x.classList.toggle('on', y); x.setAttribute('aria-pressed', y); }); say(`${LEVELS[d.level][1]}! ${LEVELS[d.level][2]}.`); if (isDrawer() && rec.phase === 'pick') guessScreen(el('.dw-area')); }
      else if ('join' in d) join();
      else if ('pick' in d) pickWord(Number(d.pick));
      else if ('guess' in d) guess(Number(d.guess));
      else if ('answer' in d) { if (Date.now() < sure) return reveal(); sure = Date.now() + 3500; say('Tap again to show the answer.'); update(); }
      else if ('next' in d) nextDrawer('reveal');
      else if ('hand' in d) hand();
      else if ('more' in d) { if (making()) set({ pics: { [picKey(kid.id)]: null } }); }
      else if ('another' in d) another();
      else if ('dots' in d) { keep('drawDots', !dots()); trace(); }
      else if ('hear' in d) say(rec.phase === 'draw' ? (isDrawer() ? sayWord(rec.word) : seenMarks().length ? readOut() : 'Watch the picture appear!') : prompt());
      else if ('menu' in d) { if (playing()) reset({}); }
      else if ('new' in d) { if (!playing() && k.inUse(rec.players, kid.id)) return say('They’re still playing. Tap Join in!'); if (!playing()) return reset({}); asking = true; say('Stop this game for everyone?'); update(); }
      else if ('keep' in d) { asking = false; update(); }
      else if ('stop' in d) reset({});
    });
  }
  return { draw };
}
