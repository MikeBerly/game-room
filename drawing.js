/*
 * drawing.js — 🖍️ Draw & guess (from 🤝 Play together): three ways to draw together, each kid on their own iPad.
 *
 *   Draw & guess      one draws a secret thing, everyone else watches it appear and taps the picture they think it is
 *   Everybody draws   all draw the same thing at once; then the pictures hang side by side, and each one gets a prize
 *   Silly creature    as many creatures as players: everyone draws a head, then a middle on somebody else's head, then legs, and nobody sees
 *                     the rest until the end
 *
 * One live record, `draw`: { id, mode: guess | all | beast, players, round, phase, used: [words so far], at, gone: { [kid]: time or 0 }, … }
 *   guess: phase pick | draw | reveal | done, order: [who draws in each round], word, strokes: { [i]: a mark (drawing-board.js) as text, or null },
 *          clear (marks before this one are wiped), guesses: { [kid]: { ok, at, tries } }, scores
 *   all:   phase make | show, word, extra, pics: { 'round-kid': a whole picture as text }
 *   beast: phase make | show, part 0 | 1 | 2, n: how many creatures (from part 1 on), pics: { 'round-creature-part': … }
 * While drawing in the last two, nothing is sent until a picture is finished. (Marks are text because Firestore would index every number.)
 *
 * Nobody is locked out and nobody is waited for: whoever comes late taps Join in; whoever leaves says so (`gone`), or is missed after a while.
 * Clocks run on each iPad from when it first saw a round, as two iPads' clocks may differ. What a child draws or chooses from suits their own
 * setting (easy, middle, tricky), which stays on their iPad (drawing-words.js).
 */
import { device } from './store.js';
import { LEVELS, aWord, choicesFor, creatureName, extraOf, offerFor, promptFor, sayWord, wordOf } from './drawing-words.js';
import { Pad, Paper, PART_H, dotsFor, partDots, prizes, robotPart, unpack } from './drawing-board.js';

const GUESS_MS = 90000, PICK_MS = 30000, ALL_MS = 100000, PART_MS = 70000, SEND_MS = 1000;
const MODES = { guess: ['🖍️', 'Draw & guess', 'One draws, the others guess'], all: ['🖼️', 'Everybody draws', 'All draw the same thing at once'], beast: ['👾', 'Silly creature', 'Head, middle and legs by different artists'] };
const PARTS = [['a silly head', '🙃', 'Draw a silly head! Start at the purple marks. Shh, don’t show anyone!'], ['a middle, with arms', '💪', 'Now draw a middle with arms, for somebody else’s head! Join up the purple marks.'], ['legs and feet', '🦶', 'Last one! Draw legs and feet. Start at the purple marks.']];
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
    const drawer = () => rec.order?.[rec.round], isDrawer = () => rec.mode === 'guess' && drawer() === kid.id;
    const guessers = () => rec.players.filter((p) => p !== drawer());
    const artists = () => (rec.mode === 'beast' && rec.n ? rec.players.slice(0, rec.n) : rec.players);
    const picKey = (id) => (rec.mode === 'all' ? `${rec.round}-${id}` : `${rec.round}-${(rec.players.indexOf(id) + rec.part) % artists().length}-${rec.part}`);
    const hasPic = (id) => typeof rec.pics?.[picKey(id)] === 'string';
    const making = () => on() && rec.phase === 'make', busyWith = () => making() && artists().includes(kid.id);
    const time = () => (rec.mode === 'guess' ? GUESS_MS : rec.mode === 'all' ? ALL_MS : PART_MS);
    const spent = () => { const key = `${rec.id}/${rec.round}/${rec.part || 0}/${rec.phase}`; if (clock.key !== key) clock = { key, at: Date.now() }; return Date.now() - clock.at; };

    /* ---------- starting, joining, stopping ---------- */
    function start(mode) {
      if (on() && rec.phase !== 'done' && !playing() && k.inUse(rec.players, kid.id)) return join();
      const ps = partnersOf(kid, here());
      if (!ps.length) return waiting();
      const players = [kid.id, ...ps.map((o) => o.id)], id = uid(), base = { id, mode, players, round: 0, used: [], gone: {}, at: Date.now() };
      if (mode === 'guess') reset({ ...base, phase: 'pick', order: Array.from({ length: players.length > 3 ? 1 : 2 }, () => players).flat(), scores: {}, guesses: {}, strokes: {}, clear: 0 });
      else if (mode === 'all') { const p = promptFor(`${id}/0`); reset({ ...base, phase: 'make', ...p, used: [p.word], pics: {} }); }
      else reset({ ...base, phase: 'make', part: 0, n: 0, pics: {} });
    }
    function waiting() {
      const names = othersNames(kid), box = el('.together-status');
      if (box && !box.dataset.shown) box.innerHTML = `<p class="backup-status">👋 Ask ${esc(names)} to open this game too, then tap again. <button class="btn ghost small" data-force>They're here: start anyway</button></p>`;
      say(`Ask ${names} to open this game too!`);
    }
    function join() {
      if (!on() || rec.players.includes(kid.id)) return;
      wantIn = rec.id; // (two who join in the same moment: the one who got lost tries again, see tick)
      set({ players: [...rec.players, kid.id], gone: { [kid.id]: 0 }, late: { [kid.id]: `${rec.round}/${rec.part || 0}` }, ...(rec.mode === 'guess' ? { order: [...rec.order, kid.id] } : {}) });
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
      sc[d] = (sc[d] || 0) + Math.min(2, got.length);
      set({ phase: 'reveal', scores: sc });
    }
    function nextDrawer(from) {
      if (rec.phase !== from) return;
      let i = rec.round + 1;
      while (i < rec.order.length && away(rec.order[i])) i++; // (nobody waits for a turn of someone who left)
      if (i >= rec.order.length) return set({ phase: 'done' });
      set({ phase: 'pick', round: i, word: null, strokes: null, guesses: null, clear: 0, at: Date.now() });
    }
    const marksOf = () => Object.entries(rec.strokes || {}).filter(([, m]) => m).map(([i, m]) => ({ i: Number(i), ...(typeof m === 'string' ? unpack(m) : m) })).filter((m) => m.p).sort((a, b) => a.i - b.i);
    const seenMarks = () => marksOf().filter((m) => m.i >= (rec.clear || 0));
    function guess(n) {
      if (rec.phase !== 'draw' || !playing() || isDrawer()) return;
      const g = rec.guesses?.[kid.id] || {}, tries = [...(g.tries || []), n];
      if (g.ok || (g.tries || []).includes(n)) return;
      if (Date.now() < wrongUntil) return say('Look closely… try again in a moment!');
      set({ guesses: { [kid.id]: n === rec.word ? { ok: true, at: Date.now(), tries } : { ok: false, tries } } });
      if (n === rec.word) { chime([783.99, 1046.5, 1318.5]); celebrate(wordOf(n)[4] ? '🦕' : wordOf(n)[1], 12); say(`${sayWord(n)}! You got it!`); }
      else { wrongUntil = Date.now() + 2500; chime([300, 240]); say(`Not ${sayWord(n)}. Keep looking!`); }
    }

    /* ---------- everybody draws, and the silly creature ---------- */
    function hand() { if (pad && busyWith()) { set({ pics: { [picKey(kid.id)]: pad.picture(rec.mode === 'all' ? 80000 : 50000) } }); chime([659.25, 987.77]); } }
    function onward() {
      if (!making()) return;
      if (rec.mode === 'all' || rec.part === 2) return set({ phase: 'show', ...(rec.mode === 'beast' && !rec.n ? { n: rec.players.length } : {}) });
      set({ part: rec.part + 1, n: rec.n || rec.players.length });
    }
    function another() {
      if (!on() || rec.phase !== 'show') return;
      const round = rec.round + 1;
      const players = [...rec.players.filter((p) => !away(p)), ...rec.players.filter(away)]; // (whoever left comes last)
      if (rec.mode === 'all') { const p = promptFor(`${rec.id}/${round}`, rec.used); return set({ phase: 'make', round, ...p, used: [...(rec.used || []), p.word].slice(-60), pics: null, at: Date.now() }); }
      set({ phase: 'make', round, part: 0, n: players.filter((p) => !away(p)).length, players, pics: null, at: Date.now() });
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
        if (!on()) fill(area, lobby()); else if (rec.mode === 'guess') guessScreen(area); else if (rec.phase === 'make') makeScreen(area); else rec.mode === 'all' ? gallery(area) : creatures(area);
      }
      update();
      speak();
    }
    // The screen moves on. A picture that hadn't been handed in yet still counts.
    let padKey = null;
    function closePad() {
      const p = pad, q = padKey;
      pad = padKey = null;
      if (!p) return;
      p.onMark = () => {};
      p.stop();
      if (!q || q.id !== rec.id || q.round !== rec.round || typeof rec.pics?.[q.key] === 'string' || !p.list.length) return;
      const change = { pics: { [q.key]: p.picture(50000) } };
      rec = merge(rec, change);
      live.update('draw', change).catch(fail);
    }
    const pic = (n) => `<span class="dw-pic">${wordOf(n)[1]}</span>`;
    const levels = () => `<div class="dw-levels"><b>How tricky for ${esc(kid.name)}?</b><div>${Object.entries(LEVELS).map(([n, [e, name, what]]) => `<button data-level="${n}" class="${Number(n) === level() ? 'on' : ''}" aria-pressed="${Number(n) === level()}">${e} <b>${name}</b><small>${what}</small></button>`).join('')}</div></div>`;
    const lobby = () => `<div class="dw-modes">${Object.entries(MODES).map(([m, [e, name, what]]) => `<button class="dw-mode" data-mode="${m}"><span>${e}</span><b>${esc(name)}</b><small>${what}</small></button>`).join('')}</div>${levels()}`;
    const dotsBtn = () => `<button class="dw-tool${dots() ? ' on' : ''}" data-dots aria-label="Dots to trace" aria-pressed="${dots()}">✨</button>`;
    function trace() {
      const cv = el('.dw-dots');
      if (!cv) return;
      cv.width = 1000;
      if (rec.mode === 'beast') partDots(cv, rec.part, picKey(kid.id) + rec.id, dots());
      else if (dots()) dotsFor(cv, rec.word);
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
          side: '<div class="dw-got"></div><button class="btn go" data-answer>✅ Show the answer</button>',
          every: () => (live.pace?.() === 'slow' ? 2500 : SEND_MS),
          onMark: ({ i, ...m }) => set({ strokes: { [i]: JSON.stringify(m) } }),
          onGone: (l) => set({ strokes: Object.fromEntries(l.map((i) => [i, null])) }),
          onClear: (from) => set({ clear: from }),
        });
        return trace();
      }
      if (rec.phase === 'draw') {
        cards = choicesFor(rec.word, level(), `${rec.id}/${rec.round}/${kid.id}`);
        fill(area, `<div class="dw-look"><div class="dw-paper" style="--w:1000;--h:750"><canvas class="dw-cv"></canvas></div><div class="dw-choose"><div class="dw-cards n${cards.length}"></div><div class="dw-got"></div></div></div>`);
      } else if (rec.phase === 'reveal') {
        const got = gotIt().map(kidById).filter(Boolean);
        fill(area, `<div class="dw-look"><div class="dw-paper" style="--w:1000;--h:750"><canvas class="dw-cv"></canvas></div><div class="dw-choose"><div class="dg-answer">${pic(rec.word)}<b>${esc(wordOf(rec.word)[0])}</b></div>
          <p class="dg-say">${got.length ? `✅ ${got.map((p, i) => `${esc(p.avatar)} ${esc(p.name)} <small>+${Math.max(1, 3 - i)}</small>`).join('<br>')}` : '🙈 Nobody guessed it this time!'}</p>
          ${playing() ? `<button class="btn go" data-next>${rec.order.slice(rec.round + 1).some((p) => !away(p)) ? 'Next ➜' : '🏆 See who won'}</button>` : ''}</div></div>`);
      } else {
        const sc = (p) => rec.scores?.[p.id] || 0, ps = people(rec.players).sort((a, b) => sc(b) - sc(a));
        return fill(area, `<div class="dg-final">${ps.map((p) => `<div class="dg-rank" style="--kid:${p.color}">${['🥇', '🥈', '🥉'][ps.filter((q) => sc(q) > sc(p)).length] || '🎨'} ${esc(p.avatar)} ${esc(p.name)} <b>${sc(p)}</b></div>`).join('')}</div><div class="row"><button class="btn" data-mode="guess">🔁 Play again</button><button class="btn ghost" data-menu>🎨 Other drawing games</button></div>`);
      }
      papers = [new Paper(el('.dw-cv'))];
    }
    function makeScreen(area) {
      const beast = rec.mode === 'beast';
      if (!busyWith()) return fill(area, `<p class="dg-say">${beast ? '👾' : '🖼️'} ${esc(called(artists()))} ${artists().length > 1 ? 'are' : 'is'} drawing…</p>${playing() ? '<p class="dg-say small">You’re in the next one. It starts soon!</p>' : ''}`);
      fill(area, '<div class="dw-pad"></div>');
      padKey = { id: rec.id, round: rec.round, key: picKey(kid.id) };
      const was = rec.pics?.[padKey.key], before = typeof was === 'string' ? unpack(was).map((m, i) => ({ i, ...m })) : [];
      pad = new Pad(el('.dw-pad'), { H: beast ? PART_H : 750, join: beast ? [[PART_H], [0, PART_H], [0]][rec.part] : [], marks: before, extra: dotsBtn(), side: '<div class="dw-hand"></div>' });
      trace();
    }
    const more = (label) => (playing() ? `<div class="row"><button class="btn go" data-another>${label}</button><button class="btn ghost" data-menu>🎨 Other drawing games</button></div>` : '');
    function gallery(area) {
      const ids = rec.players.filter(hasPic), pics = Object.fromEntries(ids.map((id) => [id, unpack(rec.pics[picKey(id)])])), won = prizes(pics, `${rec.id}/${rec.round}`);
      fill(area, `<div class="dw-wall n${Math.min(ids.length, 4)}">${ids.map((id) => { const p = kidById(id), [e, words] = pics[id].length ? won[id] : ['🫥', 'Invisible picture']; return p ? `<figure style="--kid:${p.color}"><div class="dw-paper" style="--w:1000;--h:750"><canvas></canvas></div><figcaption><b>${esc(p.avatar)} ${esc(p.name)}</b><span>${e} ${words}</span></figcaption></figure>` : ''; }).join('')}</div>${more('Another picture ➜')}`);
      [...area.querySelectorAll('canvas')].forEach((cv, i) => new Paper(cv).show(pics[ids.filter(kidById)[i]]));
      area.dataset.pics = ids.length;
      const names = ids.filter((id) => kidById(id) && pics[id].length).map((id) => `${kidById(id).name}, ${won[id][1]}!`);
      steps.push(setTimeout(() => { if (cheered !== shownKey) { cheered = shownKey; celebrate('🎨', 24); chime([523.25, 659.25, 783.99, 1046.5]); say(`Look at your pictures! ${names.join(' ')}`); } }, 500));
    }
    function creatures(area) {
      const n = artists().length, who = (c, part) => rec.players[(((c - part) % n) + n) % n];
      const all = Array.from({ length: n }, (_, c) => ({ name: creatureName(`${rec.id}/${rec.round}/${c}`), parts: [0, 1, 2].map((q) => { const key = `${rec.round}-${c}-${q}`, m = unpack(rec.pics?.[key] || '[]'); return m.length ? { m, by: kidById(who(c, q)) } : { m: robotPart(q, key + rec.id), by: null }; }) }));
      const by = (c) => { const l = c.parts.map((p) => (p.by ? `${esc(p.by.avatar)} ${esc(p.by.name)}` : '🤖 Robot')); return `<span>🙃 ${l[0]}</span><span>💪 ${l[1]}</span><span>🦶 ${l[2]}</span>`; };
      fill(area, `<div class="dw-zoo n${Math.min(n, 4)}">${all.map((c) => `<figure><div class="dw-beast">${[0, 1, 2].map((q) => `<div data-part="${q}"><canvas></canvas><i>?</i></div>`).join('')}</div><figcaption><b>${esc(c.name)}</b>${by(c)}</figcaption></figure>`).join('')}</div>${more('Another creature ➜')}`);
      area.querySelectorAll('.dw-beast').forEach((b, i) => b.querySelectorAll('canvas').forEach((cv, q) => new Paper(cv, PART_H).show(all[i].parts[q].m)));
      const open = (q) => area.querySelectorAll(`[data-part="${q}"]`).forEach((e) => e.classList.add('open'));
      if (cheered === shownKey) return [0, 1, 2].forEach(open), area.querySelector('.dw-zoo').classList.add('named');
      [0, 1, 2].forEach((q) => steps.push(setTimeout(() => { open(q); chime([392 + q * 130, 523 + q * 160]); }, 900 + q * 1300)));
      steps.push(setTimeout(() => { cheered = shownKey; area.querySelector('.dw-zoo')?.classList.add('named'); celebrate('👾', 24); chime([523.25, 659.25, 783.99, 1046.5]); say(`Meet ${namesOf(all.map((c) => c.name))}!`); }, 4700));
    }

    /* ---------- the little things that change while a screen stays ---------- */
    function update() {
      const r = rec, top = el('.dw-top');
      if (!top) return;
      if (!on()) { fill(top, '<p class="mem-turn">Pick a drawing game!</p>'); fill(el('.dw-foot'), ''); fill(el('.dw-alone'), ''); return; }
      const done = r.phase === 'done', mark = (id) => (away(id) ? ' 💤' : r.mode !== 'guess' && making() && artists().includes(id) ? (hasPic(id) ? ' ✅' : ' ✏️') : '');
      const chips = people(r.players).map((p) => `<span class="mem-score${r.mode === 'guess' && !done && p.id === drawer() ? ' on' : ''}${away(p.id) ? ' away' : ''}" style="--kid:${p.color}">${esc(p.avatar)} ${r.mode === 'guess' ? `<b>${r.scores?.[p.id] || 0}</b>` : busyWith() ? '' : esc(p.name)}${mark(p.id)}</span>`).join('');
      const d = kidById(drawer()), hear = '<button class="btn ghost small" data-hear aria-label="Say it">🔊</button>', clockHTML = '<span class="dg-time"></span>';
      const task = r.phase === 'show' ? `<b>${r.mode === 'all' ? `🖼️ Everybody drew ${esc(aWord(r.word))}!` : '👾 Meet the creatures!'}</b>`
        : r.phase === 'make' ? (!busyWith() ? '' : r.mode === 'all' ? `${pic(r.word)}<span>Everybody draw <b>${esc(aWord(r.word))}</b>${level() > 1 ? ` <em>${extraOf(r.extra)}</em>` : ''}</span>${hear}${clockHTML}` : `<span class="dw-pic">${PARTS[r.part][1]}</span><span>Draw <b>${PARTS[r.part][0]}</b></span>${hear}${clockHTML}`)
        : r.phase === 'draw' ? (isDrawer() ? `${pic(r.word)}<span>Draw <b>${esc(aWord(r.word))}</b></span>${hear}${clockHTML}` : `<span class="dw-pic">🤔</span><span>What is ${esc(d?.name || '')} drawing?</span>${level() === 1 && playing() ? hear : ''}${clockHTML}`)
        : done ? '<b>🎉 Game over!</b>' : `<span>🖍️ ${d?.id === kid.id ? 'You draw' : `${esc(d?.name || '')} draws`} · ${r.round + 1} of ${r.order.length}</span>`;
      const late = !playing() && !done ? `<div class="dw-late"><span>👀 ${esc(called(r.players))} ${r.players.length > 1 ? 'are' : 'is'} playing.</span><button class="btn go" data-join>🙋 Join in!</button></div>` : '';
      fill(top, `${task ? `<div class="dw-task">${task}</div>` : ''}<div class="dw-who">${chips}</div>${late}`);
      const t = el('.dg-time');
      if (t) { const left = Math.max(0, Math.ceil((time() - spent()) / 1000)), s = `⏱ ${left}`; if (t.textContent !== s) t.textContent = s; t.classList.toggle('low', left <= 10); }
      const alone = playing() && !done && r.players.length > 1 && r.players.every((p) => p === kid.id || away(p));
      fill(el('.dw-alone'), alone ? `<p>💤 ${esc(called(r.players.filter((p) => p !== kid.id)))} went away. You can wait, or <button class="btn ghost small" data-menu>stop here</button></p>` : '');
      fill(el('.dw-foot'), done || r.phase === 'show' ? '' : asking ? '<span>Stop this game for everyone?</span><button class="btn go small" data-keep>▶️ Keep playing</button><button class="btn ghost small" data-stop>Yes, stop it</button>' : '<button class="link" data-new>🔁 New game</button>');
      if (r.mode === 'guess' && (r.phase === 'draw' || r.phase === 'reveal')) {
        const marks = isDrawer() && r.phase === 'draw' ? null : seenMarks();
        if (marks) papers[0]?.show(marks);
        fill(el('.dw-got'), r.phase === 'draw' ? guessers().map(kidById).filter(Boolean).map((p) => `<span class="mem-score" style="--kid:${p.color}">${esc(p.avatar)} ${r.guesses?.[p.id]?.ok ? '✅' : away(p.id) ? '💤' : '🤔'}</span>`).join('') : '');
        const g = r.guesses?.[kid.id] || {}, box = el('.dw-cards');
        if (box) fill(box, !playing() ? '' : g.ok ? `<p class="dg-say">✅ You got it! ${pic(r.word)}</p>` : !marks.length ? '<p class="dg-say">✏️ Watch the picture appear…</p>' : cards.map((n) => `<button class="dg-card small" data-guess="${n}"${(g.tries || []).includes(n) ? ' disabled' : ''}>${pic(n)}<b>${esc(wordOf(n)[0])}</b></button>`).join(''));
        const b = el('[data-answer]');
        if (b) fill(b, Date.now() < sure ? '👆 Tap again to show it' : '✅ Show the answer');
      }
      if (busyWith() && pad) {
        const handed = hasPic(kid.id), wait = artists().filter((p) => p !== kid.id && !away(p) && !hasPic(p));
        pad.off = handed;
        el('.dw-pad').classList.toggle('handed', handed);
        fill(el('.dw-hand'), handed ? `<p class="dg-say small">✅ Lovely! ${wait.length ? `Waiting for ${esc(called(wait))}…` : ''}</p><button class="btn ghost small" data-more>✏️ Draw some more</button>` : '<button class="btn go big-btn" data-hand>✅ Done!</button>');
      }
      const area = el('.dw-area'); // (a picture that came in a moment late)
      if (r.phase === 'show' && r.mode === 'all' && Number(area.dataset.pics) !== r.players.filter(hasPic).length) gallery(area);
    }
    const readOut = () => `Is it ${namesOf(cards.map(sayWord)).replace(/ and ([^,]*)$/, ', or $1')}?`;
    function speak() {
      if (!heard) return;
      const key = on() ? `${rec.id}/${rec.round}/${rec.part || 0}/${rec.phase}/${playing()}` : 'lobby';
      if (on() && rec.phase === 'draw' && level() === 1 && playing() && !isDrawer() && seenMarks().length && saidKey === key) { saidKey = key + '/read'; return say(readOut()); }
      if (key === saidKey || saidKey === key + '/read') return;
      saidKey = key;
      const d = kidById(drawer());
      if (!on()) return say('Pick a drawing game!');
      if (!playing()) return rec.phase === 'done' || say('They’re playing already. Tap Join in!');
      if (rec.phase === 'make') return busyWith() ? later(() => say(prompt()), 100) : undefined;
      if (rec.mode !== 'guess') return;
      if (rec.phase === 'pick') say(isDrawer() ? 'Your turn to draw! Pick something. Shh, keep it a secret!' : `${d?.name} is picking something to draw.`);
      else if (rec.phase === 'draw' && !isDrawer()) say(`What is ${d?.name} drawing?`);
      else if (rec.phase === 'reveal') { say(`It was ${sayWord(rec.word)}!`); chime([659.25, 783.99, 1046.5]); }
      else if (rec.phase === 'done' && cheered !== rec.id) { cheered = rec.id; const ps = people(rec.players); celebrate('🎨', 30); chime([523.25, 659.25, 783.99, 1046.5, 1318.5]); say(cheerScores(ps, rec.scores)); }
    }
    const prompt = () => (rec.mode === 'all' ? `Everybody draw ${sayWord(rec.word)}${level() > 1 ? `, ${extraOf(rec.extra)}` : ''}!${dots() ? ' You can follow the dots.' : ''}` : PARTS[rec.part || 0][2]);

    /* ---------- the clock, and who is still here ---------- */
    function tick() {
      if (old && k.inUse(rec.players, kid.id)) { old = null; changed(); } // (somebody is in it after all)
      if (!on()) return;
      if (wantIn === rec.id && !playing()) join();
      if (playing() && rec.gone?.[kid.id]) set({ gone: { [kid.id]: 0 } });
      update();
      if (!playing() || rec.phase === 'done') return;
      const ms = spent();
      if (rec.mode === 'guess') {
        if (rec.phase === 'pick' && !isDrawer() && (ms > PICK_MS || (ms > 2000 && away(drawer())))) { say(`${kidById(drawer())?.name || 'They'} didn't pick. Next!`); nextDrawer('pick'); }
        else if (rec.phase === 'draw') {
          const g = guessers().filter((p) => !away(p));
          if ((g.length && g.every((p) => rec.guesses?.[p]?.ok)) || ms > GUESS_MS + (isDrawer() ? 0 : 3000) || (ms > 2000 && away(drawer()))) reveal();
        }
        return;
      }
      if (!making()) return;
      if (busyWith() && ms > time() && !hasPic(kid.id)) hand();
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
      if ('mode' in d) start(d.mode);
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
