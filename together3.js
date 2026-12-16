/*
 * together3.js — bigger games to play together, each kid on their own device (from 🤝 Play together),
 * that also work alone:
 *
 *   Draw & guess      one kid draws a secret thing; everyone else watches it appear and taps the picture
 *                     they think it is. Alone: 🙈 Peekaboo pictures (guess the picture as it's uncovered).
 *   Four in a row     drop your pieces; four in a row wins. Play a friend by turns (they can move whenever
 *                     they open it, so you don't have to be playing at the same time), or play the robot.
 *   Treasure Island   a board game: roll the dice, cross bridges, dodge the octopus, find a key and reach
 *                     the treasure chest first. Played live or by turns, with friends and/or robots.
 *
 * Firebase: every game writes only when something happens (a finished line of drawing, a guess, a move,
 * a turn), never many times a second, so they stay well inside the free plan. Four in a row and Treasure
 * Island keep each game in its own record, so several games can be going at once.
 */

import { device } from './store.js';

const ROBOT = { id: 'robot', name: 'Robot', avatar: '🤖', color: '#94a3b8' };
const ROBOT2 = { id: 'robot2', name: 'Robbie', avatar: '👾', color: '#a3a3c2' };
const ROBOTS = [ROBOT, ROBOT2];
const isRobot = (id) => ROBOTS.some((r) => r.id === id);

// Things to draw (word, picture). Simple things a young kid can draw and recognize.
// The Four in a row picture (no emoji looks like the board). HTML: use it where markup is allowed.
export const FOUR_ICON = '<svg class="four-icon" viewBox="0 0 46 40" aria-hidden="true"><rect x="3" y="4" width="40" height="32" rx="6" fill="#2563eb"/><circle cx="9.5" cy="11" r="3.6" fill="#dbeafe"/><circle cx="18.5" cy="11" r="3.6" fill="#dbeafe"/><circle cx="27.5" cy="11" r="3.6" fill="#ef4444"/><circle cx="36.5" cy="11" r="3.6" fill="#dbeafe"/><circle cx="9.5" cy="20" r="3.6" fill="#dbeafe"/><circle cx="18.5" cy="20" r="3.6" fill="#ef4444"/><circle cx="27.5" cy="20" r="3.6" fill="#facc15"/><circle cx="36.5" cy="20" r="3.6" fill="#dbeafe"/><circle cx="9.5" cy="29" r="3.6" fill="#ef4444"/><circle cx="18.5" cy="29" r="3.6" fill="#facc15"/><circle cx="27.5" cy="29" r="3.6" fill="#ef4444"/><circle cx="36.5" cy="29" r="3.6" fill="#facc15"/><rect x="1" y="35" width="44" height="4" rx="2" fill="#1e40af"/></svg>';

export const DG_WORDS = [
  ['cat', '🐱'], ['dog', '🐶'], ['fish', '🐟'], ['sun', '☀️'], ['moon', '🌙'], ['star', '⭐'], ['tree', '🌳'], ['house', '🏠'],
  ['car', '🚗'], ['boat', '⛵'], ['apple', '🍎'], ['banana', '🍌'], ['flower', '🌷'], ['heart', '❤️'], ['rainbow', '🌈'],
  ['snowman', '⛄'], ['ball', '⚽'], ['cake', '🎂'], ['ice cream', '🍦'], ['pizza', '🍕'], ['rocket', '🚀'], ['train', '🚂'],
  ['butterfly', '🦋'], ['snake', '🐍'], ['spider', '🕷️'], ['bird', '🐦'], ['duck', '🦆'], ['egg', '🥚'], ['hat', '🎩'],
  ['umbrella', '☂️'], ['balloon', '🎈'], ['cloud', '☁️'], ['mountain', '⛰️'], ['crown', '👑'], ['ghost', '👻'], ['robot', '🤖'],
  ['dinosaur', '🦕'], ['rabbit', '🐰'], ['turtle', '🐢'], ['octopus', '🐙'], ['whale', '🐳'], ['bee', '🐝'], ['snail', '🐌'],
  ['mushroom', '🍄'], ['carrot', '🥕'], ['lollipop', '🍭'], ['donut', '🍩'], ['glasses', '👓'], ['key', '🔑'], ['bell', '🔔'],
  ['kite', '🪁'], ['guitar', '🎸'], ['bike', '🚲'], ['airplane', '✈️'], ['pig', '🐷'], ['owl', '🦉'], ['cupcake', '🧁'],
  ['strawberry', '🍓'], ['watermelon', '🍉'], ['castle', '🏰'], ['sock', '🧦'], ['book', '📖'], ['pencil', '✏️'], ['clock', '⏰'],
  ['lion', '🦁'], ['frog', '🐸'], ['bear', '🐻'], ['tooth', '🦷'], ['shoe', '👟'], ['cookie', '🍪'], ['bus', '🚌'], ['moon', '🌛'],
].filter((w, i, all) => all.findIndex((x) => x[0] === w[0]) === i);

const INK = ['#1f2937', '#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#8b5a2b', '#ffffff'];
const SIZES = [6, 14, 28];
const DRAW_MS = 90000; // time to draw each picture
const SEND_MS = 1000; // a line being drawn is shared this often (and when the finger lifts); each send is a read per watcher

export function bigGames(k, { frame, partnersOf, othersNames, cheerScores, watchingHTML, busySay, soloLive }) {
  // Treasure Island without player `pid` (they left, or said "Not now"): the turn passes on, and if only
  // one player is left, they've won.
  function islandWithout(r, pid, name) {
    const ps = r.players.filter((p) => p !== pid);
    const turn = r.turn === pid ? r.players[(r.players.indexOf(pid) + 1) % r.players.length] : r.turn;
    const winner = r.winner || (ps.length === 1 ? ps[0] : null);
    const at = r.pos?.[pid] ?? 0;
    const last = { by: pid, roll: r.last?.roll || 1, path: [at], says: [`👋 ${name} left the game.`], at: Date.now() };
    return { players: ps, turn: ps.includes(turn) ? turn : ps[0], winner, last, seq: (r.seq || 0) + 1 };
  }
  function leaveIsland(kid, gid, L = k.live, INDEX = 'islandgames') {
    if (!L) return;
    let done = false;
    const stop = L.watch(
      `island-${gid}`,
      (r) => {
        setTimeout(() => stop?.(), 0);
        if (done || !r?.id || !r.players?.includes(kid.id) || r.winner) return;
        done = true;
        const ch = islandWithout(r, kid.id, kid.name);
        L.update(`island-${gid}`, ch).catch(() => {});
        L.update(INDEX, { [gid]: { players: ch.players, turn: ch.turn, winner: ch.winner, at: Date.now() } }).catch(() => {});
      },
      () => {}
    );
  }
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup, shuffle } = k;
  const who = (id) => ROBOTS.find((r) => r.id === id) || kidById(id);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const namesOf = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] || '');
  const bigCheer = (emoji) => {
    celebrate(emoji, 30);
    chime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
  };
  function waiting(kid) {
    const names = othersNames(kid);
    const box = app.querySelector('.together-status');
    if (box && !box.dataset.shown)
      box.innerHTML = `<p class="backup-status">👋 Ask ${esc(names)} to open this game too, then tap again.
        <button class="btn ghost small" data-force>They're here: start anyway</button></p>`;
    say(`Ask ${names} to open this game too!`);
  }
  const chips = (ids, scores = null, active = null, extra = () => '') =>
    ids
      .map(who)
      .filter(Boolean)
      .map((p) => `<span class="mem-score${p.id === active ? ' on' : ''}" style="--kid:${p.color}">${esc(p.avatar)}${scores ? ` <b>${scores[p.id] || 0}</b>` : ` ${esc(p.name)}`}${extra(p)}</span>`)
      .join('');
  // Keep a shared record in sync, showing our own change right away.
  function sync(L, name, fail, onChange) {
    let rec = {};
    let heard = false;
    onCleanup(
      L.watch(
        name,
        (r) => {
          heard = true;
          rec = r || {};
          onChange(rec);
        },
        (err) => {
          fail(err);
          if (!heard) onChange(rec);
        }
      )
    );
    return {
      get: () => rec,
      set(change, merged) {
        rec = merged || { ...rec, ...change };
        onChange(rec);
        return L.update(name, change).catch(fail);
      },
      reset(r) {
        rec = r;
        onChange(rec);
        return L.reset(name, r).catch(fail);
      },
    };
  }
  const best = {
    get: (kidId, game) => device.get('togetherBest3')?.[kidId]?.[game] || 0,
    set(kidId, game, n) {
      const all = device.get('togetherBest3') || {};
      (all[kidId] ||= {})[game] = n;
      device.set('togetherBest3', all);
    },
  };

  /* =====================================================================================
   * Draw & guess
   * One live record, `draw`:
   *   { id, players, order: [drawer for each round], round, phase: pick | draw | reveal | done,
   *     offer: [3 word numbers to pick from], word, choices: [word numbers], n4: 4 or 8 choices,
   *     strokes: { [i]: { c: color, w: width, p: [x, y, x, y, …] (0–1000 by 0–750) } or null }, clear,
   *     guesses: { [kidId]: { ok, at, tries: [word numbers] } }, pickAt, startAt, endAt, scores, scored }
   * A drawer who doesn't pick within PICK_MS (they walked away) is skipped.
   * Only the drawer adds lines; each guesser writes only their own guess.
   * ===================================================================================== */
  function draw(kid) {
    const { fail, here } = frame(
      kid,
      '🖍️ Draw & guess',
      `<div class="mem-head"></div><div class="dg-area"></div>
      <div class="row restart-row"><button class="link" data-dg-new>🔁 New game</button></div>`
    );
    let lastRender = '';
    let cheered = null;
    let saidPhase = null;
    let stroke = null; // the line being drawn right now (drawer only)
    let strokeAt = -1; // its number
    let sendTimer = null;
    let wrongUntil = 0;
    let ink = 0;
    let size = 1;
    const s = sync(live, 'draw', fail, changed);

    const rec = () => s.get();
    const drawer = () => rec().order?.[rec().round];
    const isDrawer = () => drawer() === kid.id;
    const playing = () => (rec().players || []).includes(kid.id);
    const guessers = () => (rec().players || []).filter((p) => p !== drawer());
    const allGot = () => guessers().length > 0 && guessers().every((p) => rec().guesses?.[p]?.ok);
    const nextStroke = () => Math.max(rec().clear || 0, ...Object.keys(rec().strokes || {}).map((x) => Number(x) + 1), 0);
    const word = (n) => DG_WORDS[n] || ['?', '❓'];

    function newGame(n4 = 4) {
      const r = rec();
      if (r.id && r.phase !== 'done' && r.players && !r.players.includes(kid.id) && k.inUse(r.players, kid.id)) return busySay();
      const ps = partnersOf(kid, here());
      if (!ps.length) return waiting(kid);
      const players = [kid.id, ...ps.map((o) => o.id)];
      const turns = players.length > 3 ? 1 : 2; // everyone draws twice (once each with 4 or more)
      const order = Array.from({ length: turns }, () => players).flat();
      s.reset({ id: uid(), players, order, round: 0, phase: 'pick', offer: offer(), n4, scores: {}, guesses: {}, strokes: {}, clear: 0, pickAt: Date.now() });
    }
    const offer = () => shuffle([...DG_WORDS.keys()]).slice(0, 3);
    function pickWord(n) {
      const r = rec();
      const others = shuffle([...DG_WORDS.keys()].filter((x) => x !== n)).slice(0, (r.n4 || 4) - 1);
      const choices = shuffle([n, ...others]);
      const now = Date.now();
      s.set({ phase: 'draw', word: n, choices, strokes: null, clear: 0, guesses: null, startAt: now, endAt: now + DRAW_MS }, {
        ...r, phase: 'draw', word: n, choices, strokes: {}, clear: 0, guesses: {}, startAt: now, endAt: now + DRAW_MS,
      });
      say(`Draw ${/^[aeiou]/.test(word(n)[0]) ? 'an' : 'a'} ${word(n)[0]}!`);
    }
    // Points: the first to guess gets 3, the next 2, then 1. The drawer gets 1 for each friend who got it (up to 2).
    function scoresAfter(r) {
      const sc = { ...(r.scores || {}) };
      const got = Object.entries(r.guesses || {}).filter(([, g]) => g?.ok).sort((a, b) => a[1].at - b[1].at);
      got.forEach(([id], i) => (sc[id] = (sc[id] || 0) + Math.max(1, 3 - i)));
      const d = r.order[r.round];
      sc[d] = (sc[d] || 0) + Math.min(2, got.length);
      return sc;
    }
    function reveal() {
      const r = rec();
      if (r.phase !== 'draw') return;
      s.set({ phase: 'reveal', scores: scoresAfter(r), scored: r.round });
    }
    function next(from = 'reveal') {
      const r = rec();
      if (r.phase !== from) return;
      if (r.round + 1 >= r.order.length) return s.set({ phase: 'done' });
      const pickAt = Date.now();
      s.set({ phase: 'pick', round: r.round + 1, offer: offer(), word: null, choices: null, strokes: null, guesses: null, clear: 0, pickAt }, {
        ...r, phase: 'pick', round: r.round + 1, offer: offer(), word: null, choices: null, strokes: {}, guesses: {}, clear: 0, pickAt,
      });
    }
    // The drawer hasn't picked for a while (gone?): skip to the next drawer. Done by a guesser's iPad.
    const PICK_MS = 30000;
    let pickSeen = null; // [round, when this iPad first saw it], for games started before pickAt existed
    function skipIfGone() {
      const r = rec();
      if (r.phase !== 'pick' || isDrawer() || !playing()) return;
      if (!pickSeen || pickSeen[0] !== `${r.id}/${r.round}`) pickSeen = [`${r.id}/${r.round}`, Date.now()];
      const since = r.pickAt || pickSeen[1];
      if (Date.now() - since < PICK_MS) return;
      const d = who(drawer());
      say(`${d?.name || 'They'} didn't pick. Next drawer!`);
      next('pick');
    }

    /* drawing */
    const canvasHTML = (mine) => `<div class="dg-board${mine ? ' mine' : ''}"><canvas width="1000" height="750"></canvas></div>`;
    function paint() {
      const cv = app.querySelector('.dg-board canvas');
      if (!cv) return;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 1000, 750);
      const all = { ...(rec().strokes || {}) };
      if (stroke && strokeAt >= 0) all[strokeAt] = stroke;
      for (const [i, st] of Object.entries(all).sort((a, b) => a[0] - b[0])) if (st && Number(i) >= (rec().clear || 0)) line(g, st);
    }
    function line(g, st) {
      const p = st.p || [];
      if (p.length < 2) return;
      g.strokeStyle = st.c;
      g.fillStyle = st.c;
      g.lineWidth = st.w;
      g.lineCap = g.lineJoin = 'round';
      if (p.length === 2) {
        g.beginPath();
        g.arc(p[0], p[1], st.w / 2, 0, 7);
        g.fill();
        return;
      }
      g.beginPath();
      g.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    }
    function hookCanvas() {
      const cv = app.querySelector('.dg-board.mine canvas');
      if (!cv || cv.dataset.hooked) return;
      cv.dataset.hooked = '1';
      const at = (e) => {
        const b = cv.getBoundingClientRect();
        return [Math.round(((e.clientX - b.left) / b.width) * 1000), Math.round(((e.clientY - b.top) / b.height) * 750)];
      };
      const send = (done) => {
        clearTimeout(sendTimer);
        sendTimer = null;
        if (!stroke || strokeAt < 0) return;
        const st = { c: stroke.c, w: stroke.w, p: [...stroke.p] };
        const idx = strokeAt;
        const r = rec();
        if (done) {
          stroke = null;
          strokeAt = -1;
        }
        s.set({ strokes: { [idx]: st } }, { ...r, strokes: { ...(r.strokes || {}), [idx]: st } });
      };
      cv.addEventListener('pointerdown', (e) => {
        if (!isDrawer() || rec().phase !== 'draw') return;
        e.preventDefault();
        cv.setPointerCapture?.(e.pointerId);
        strokeAt = nextStroke();
        stroke = { c: INK[ink], w: SIZES[size], p: at(e) };
        paint();
      });
      cv.addEventListener('pointermove', (e) => {
        if (!stroke) return;
        const [x, y] = at(e);
        const p = stroke.p;
        if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 6) return;
        p.push(x, y);
        const g = cv.getContext('2d');
        line(g, { ...stroke, p: p.slice(-4) });
        if (!sendTimer) sendTimer = setTimeout(() => send(false), k.live?.pace?.() === 'slow' ? 2500 : SEND_MS);
      });
      const up = () => {
        if (stroke) send(true);
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
      cv.addEventListener('pointerleave', up);
      cv.style.touchAction = 'none';
    }
    onCleanup(() => clearTimeout(sendTimer));

    function changed(r) {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.dg-area');
      if (!head) return;
      if (!r.id) {
        head.innerHTML = '<p class="mem-turn">Take turns drawing a secret picture. Everyone else guesses it!</p>';
        area.innerHTML = `<div class="row"><button class="btn" data-dg-start="4">🖍️ Start (4 picture choices)</button><button class="btn ghost" data-dg-start="8">🤓 Tricky (8 choices)</button></div>`;
        lastRender = '';
        return;
      }
      const d = who(drawer());
      const done = r.phase === 'done';
      head.innerHTML =
        chips(r.players, r.scores, done ? null : drawer()) +
        `<span class="mem-turn">${done ? '🎉 Game over!' : `🖍️ ${d?.id === kid.id ? 'You draw' : `${esc(d?.name || '')} draws`} · ${r.round + 1} of ${r.order.length}`}</span>` +
        (!playing() && !done ? watchingHTML(r.players) : '');
      const key = `${r.id}/${r.round}/${r.phase}/${isDrawer()}`;
      if (key !== lastRender) {
        lastRender = key;
        area.innerHTML = layout(r);
        hookCanvas();
      }
      update(r);
      speak(r);
    }
    function layout(r) {
      const d = who(drawer());
      if (r.phase === 'pick') {
        if (isDrawer())
          return `<p class="dg-say">🤫 Pick something to draw. Don't say it out loud!</p>
            <div class="dg-offer">${r.offer.map((n) => `<button class="dg-card" data-dg-pick="${n}"><span>${word(n)[1]}</span><b>${esc(word(n)[0])}</b></button>`).join('')}</div>`;
        return `<p class="dg-say">${esc(d?.avatar || '')} ${esc(d?.name || '')} is picking something to draw…</p>`;
      }
      if (r.phase === 'draw') {
        if (isDrawer())
          return `<div class="dg-secret"><span>${word(r.word)[1]}</span> Draw: <b>${esc(word(r.word)[0])}</b> <button class="btn ghost small" data-dg-hear>🔊</button><span class="dg-time"></span></div>
            ${canvasHTML(true)}
            <div class="dg-tools">${INK.map((c, i) => `<button class="dg-ink${i === ink ? ' on' : ''}" data-ink="${i}" style="background:${c}" aria-label="Color"></button>`).join('')}
              ${SIZES.map((w, i) => `<button class="dg-size${i === size ? ' on' : ''}" data-size="${i}" aria-label="Line size"><i style="width:${w / 1.6 + 4}px;height:${w / 1.6 + 4}px"></i></button>`).join('')}
              <button class="btn ghost small" data-dg-undo>↩️ Undo</button><button class="btn ghost small" data-dg-clear>🧽 Clear</button></div>
            <div class="dg-got"></div>
            <div class="row"><button class="btn go" data-dg-reveal>✅ Show the answer</button></div>`;
        return `<div class="dg-secret"><span>🤔</span> What is ${esc(d?.name || '')} drawing?<span class="dg-time"></span></div>
          ${canvasHTML(false)}
          <div class="dg-choices"></div><div class="dg-got"></div>`;
      }
      if (r.phase === 'reveal') {
        const got = Object.entries(r.guesses || {}).filter(([, g]) => g?.ok).sort((a, b) => a[1].at - b[1].at).map(([id]) => who(id)).filter(Boolean);
        return `<div class="dg-answer"><span>${word(r.word)[1]}</span><b>${esc(word(r.word)[0])}</b></div>
          ${canvasHTML(false)}
          <p class="dg-say">${got.length ? `✅ ${got.map((p, i) => `${esc(p.avatar)} ${esc(p.name)} <small>+${Math.max(1, 3 - i)}</small>`).join(' · ')}` : '🙈 Nobody guessed it this time!'}</p>
          ${playing() ? `<div class="row"><button class="btn go" data-dg-next>${r.round + 1 >= r.order.length ? '🏆 See who won' : 'Next ➜'}</button></div>` : ''}`;
      }
      return `<div class="dg-final">${cheerHTML(r)}</div>
        <div class="row"><button class="btn" data-dg-start="${r.n4 || 4}">🔁 Play again</button></div>`;
    }
    function cheerHTML(r) {
      const ps = r.players.map(who).filter(Boolean).sort((a, b) => (r.scores?.[b.id] || 0) - (r.scores?.[a.id] || 0));
      return ps.map((p, i) => `<div class="dg-rank" style="--kid:${p.color}">${['🥇', '🥈', '🥉'][i] || '🎨'} ${esc(p.avatar)} ${esc(p.name)} <b>${r.scores?.[p.id] || 0}</b></div>`).join('');
    }
    function update(r) {
      if (r.phase === 'draw' || r.phase === 'reveal') paint();
      const t = app.querySelector('.dg-time');
      if (t && r.phase === 'draw') {
        const left = Math.max(0, Math.ceil((r.endAt - Date.now()) / 1000));
        t.textContent = `⏱ ${left}`;
        t.classList.toggle('low', left <= 10);
      }
      const got = app.querySelector('.dg-got');
      if (got && r.phase === 'draw')
        got.innerHTML = guessers()
          .map(who)
          .filter(Boolean)
          .map((p) => `<span class="mem-score${r.guesses?.[p.id]?.ok ? ' on' : ''}" style="--kid:${p.color}">${esc(p.avatar)} ${r.guesses?.[p.id]?.ok ? '✅' : '🤔'}</span>`)
          .join('');
      const box = app.querySelector('.dg-choices');
      if (box && r.phase === 'draw') {
        const mine = r.guesses?.[kid.id] || {};
        const lines = Object.entries(r.strokes || {}).filter(([i, st]) => st && Number(i) >= (r.clear || 0)).length;
        if (!playing()) box.innerHTML = '';
        else if (mine.ok) box.innerHTML = `<p class="dg-say">✅ You got it! ${word(r.word)[1]} Waiting for the others…</p>`;
        else if (!lines) box.innerHTML = '<p class="dg-say">✏️ Watch the picture appear…</p>';
        else
          box.innerHTML = r.choices
            .map((n) => `<button class="dg-card small" data-dg-guess="${n}"${(mine.tries || []).includes(n) ? ' disabled' : ''}><span>${word(n)[1]}</span><b>${esc(word(n)[0])}</b></button>`)
            .join('');
      }
    }
    function speak(r) {
      const key = `${r.id}/${r.round}/${r.phase}`;
      if (key === saidPhase) return;
      saidPhase = key;
      const d = who(drawer());
      if (r.phase === 'pick') say(isDrawer() ? 'Your turn to draw! Pick something. Shh, keep it a secret!' : `${d?.name} is picking something to draw.`);
      else if (r.phase === 'draw' && !isDrawer()) say(`What is ${d?.name} drawing?`);
      else if (r.phase === 'reveal') {
        say(`It was ${/^[aeiou]/.test(word(r.word)[0]) ? 'an' : 'a'} ${word(r.word)[0]}!`);
        chime([659.25, 783.99, 1046.5]);
      } else if (r.phase === 'done' && cheered !== r.id) {
        cheered = r.id;
        const top = r.players.map(who).filter(Boolean).sort((a, b) => (r.scores?.[b.id] || 0) - (r.scores?.[a.id] || 0))[0];
        bigCheer(top?.avatar || '🎨');
        say(cheerScores(r.players.map(who).filter(Boolean), r.scores));
      }
    }
    // The clock, and moving on when time runs out or everyone has it.
    every(() => {
      const r = rec();
      skipIfGone();
      if (r.phase !== 'draw') return;
      update(r);
      if (!playing()) return;
      if (allGot() || Date.now() > r.endAt + (isDrawer() ? 0 : 3000)) reveal();
    }, 1000);

    later(() => say('Draw and guess!'), 200);
    listen((e) => {
      const st = e.target.closest('[data-dg-start]');
      if (st) return newGame(Number(st.dataset.dgStart));
      if (e.target.closest('[data-dg-new]')) {
        if (rec().id && rec().phase !== 'done' && !playing() && k.inUse(rec().players, kid.id)) return busySay();
        return s.reset({});
      }
      const r = rec();
      const pk = e.target.closest('[data-dg-pick]');
      if (pk && isDrawer() && r.phase === 'pick') return pickWord(Number(pk.dataset.dgPick));
      if (e.target.closest('[data-dg-hear]')) return say(word(r.word)[0]);
      const ik = e.target.closest('[data-ink]');
      if (ik) {
        ink = Number(ik.dataset.ink);
        app.querySelectorAll('.dg-ink').forEach((b, i) => b.classList.toggle('on', i === ink));
        return;
      }
      const sz = e.target.closest('[data-size]');
      if (sz) {
        size = Number(sz.dataset.size);
        app.querySelectorAll('.dg-size').forEach((b, i) => b.classList.toggle('on', i === size));
        return;
      }
      if (e.target.closest('[data-dg-undo]') && isDrawer()) {
        const ids = Object.entries(r.strokes || {}).filter(([i, x]) => x && Number(i) >= (r.clear || 0)).map(([i]) => Number(i));
        if (!ids.length) return;
        const last = Math.max(...ids);
        return s.set({ strokes: { [last]: null } }, { ...r, strokes: { ...r.strokes, [last]: null } });
      }
      if (e.target.closest('[data-dg-clear]') && isDrawer()) return s.set({ clear: nextStroke() });
      if (e.target.closest('[data-dg-reveal]') && isDrawer()) return reveal();
      if (e.target.closest('[data-dg-next]') && playing()) return next();
      const gs = e.target.closest('[data-dg-guess]');
      if (gs && r.phase === 'draw' && playing() && !isDrawer()) {
        const n = Number(gs.dataset.dgGuess);
        const mine = r.guesses?.[kid.id] || {};
        if (mine.ok) return;
        if (Date.now() < wrongUntil) return say('Look closely… try again in a moment!');
        const tries = [...(mine.tries || []), n];
        if (n === r.word) {
          s.set({ guesses: { [kid.id]: { ok: true, at: Date.now(), tries } } }, { ...r, guesses: { ...r.guesses, [kid.id]: { ok: true, at: Date.now(), tries } } });
          chime([783.99, 1046.5, 1318.5]);
          celebrate(word(n)[1], 12);
          say(`${word(n)[0]}! You got it!`);
        } else {
          wrongUntil = Date.now() + 3000;
          s.set({ guesses: { [kid.id]: { ok: false, tries } } }, { ...r, guesses: { ...r.guesses, [kid.id]: { ok: false, tries } } });
          chime([300, 240]);
          say(`Not ${/^[aeiou]/.test(word(n)[0]) ? 'an' : 'a'} ${word(n)[0]}. Keep looking!`);
        }
      }
    });
  }

  /* ---------- 🙈 Peekaboo pictures (Draw & guess alone): guess the picture as it's uncovered ---------- */
  function peekaboo(kid) {
    const ROUNDS = 8, TILES = 16, TICK = 900;
    app.innerHTML = k.soloShell(kid, '🙈 Peekaboo pictures', `<div class="mem-head"></div><div class="peek-area"></div>`);
    let round = 0, score = 0, open = [], hidden = [], target = 0, choices = [], timer = null, locked = 0, done = false;
    const head = () => {
      const h = app.querySelector('.mem-head');
      if (h) h.innerHTML = `<span class="mem-score on" style="--kid:${kid.color}">${esc(kid.avatar)} <b>${score}</b></span><span class="mem-turn">Picture ${Math.min(round + 1, ROUNDS)} of ${ROUNDS} · 🏆 Best ${best.get(kid.id, 'peek')}</span>`;
    };
    function start() {
      round = 0;
      score = 0;
      done = false;
      nextRound();
    }
    function nextRound() {
      clearInterval(timer);
      target = Math.floor(Math.random() * DG_WORDS.length);
      choices = shuffle([target, ...shuffle([...DG_WORDS.keys()].filter((x) => x !== target)).slice(0, 3)]);
      hidden = shuffle([...Array(TILES).keys()]);
      open = [];
      locked = 0;
      paint();
      timer = setInterval(() => {
        if (hidden.length <= 2) return;
        open.push(hidden.pop());
        paint();
      }, TICK);
      onCleanup(() => clearInterval(timer));
      say(round === 0 ? 'What is the picture? Tap it as soon as you know!' : 'What is it?');
    }
    function paint() {
      head();
      const area = app.querySelector('.peek-area');
      if (!area) return;
      if (done) {
        area.innerHTML = `<div class="dg-final"><div class="dg-rank" style="--kid:${kid.color}">⭐ ${score} points</div></div><div class="row"><button class="btn" data-peek-again>🔁 Play again</button></div>`;
        return;
      }
      area.innerHTML = `<div class="peek-box"><span class="peek-pic">${DG_WORDS[target][1]}</span>
          <div class="peek-tiles">${Array.from({ length: TILES }, (_, i) => `<i class="${open.includes(i) ? 'gone' : ''}"></i>`).join('')}</div></div>
        <div class="dg-choices">${choices.map((n) => `<button class="dg-card small" data-peek="${n}"><span>${DG_WORDS[n][1]}</span><b>${esc(DG_WORDS[n][0])}</b></button>`).join('')}</div>`;
    }
    later(start, 100);
    listen((e) => {
      if (e.target.closest('[data-peek-again]')) return start();
      const b = e.target.closest('[data-peek]');
      if (!b || done || Date.now() < locked) return;
      const n = Number(b.dataset.peek);
      if (n === target) {
        clearInterval(timer);
        const pts = Math.max(1, TILES - open.length);
        score += pts;
        open = [...Array(TILES).keys()];
        paint();
        chime([783.99, 1046.5]);
        say(`${DG_WORDS[n][0]}! ${pts} points!`);
        locked = Date.now() + 1600;
        setTimeout(() => {
          if (!app.querySelector('.peek-area')) return;
          round++;
          if (round >= ROUNDS) {
            done = true;
            k.report?.(kid, 'peek', score); // this week's challenge
            const was = best.get(kid.id, 'peek');
            if (score > was) best.set(kid.id, 'peek', score);
            bigCheer('🙈');
            say(score > was && was ? `New best! ${score} points!` : `${score} points! Great guessing!`);
            paint();
          } else nextRound();
        }, 1600);
      } else {
        b.disabled = true;
        chime([300, 240]);
        say(`Not ${/^[aeiou]/.test(DG_WORDS[n][0]) ? 'an' : 'a'} ${DG_WORDS[n][0]}!`);
        locked = Date.now() + 1200;
      }
    });
  }

  /* =====================================================================================
   * Four in a row
   * Each pair of players has its own game record, `four-{id}-{id}` (ids sorted), so Shae can have a game
   * going with Max and another with Ellis. Against the robot: kept on this device only.
   *   { id, players: [a, b], first, turn, cols: { 0: [ids from the bottom up], … 6: [] }, wins, last }
   * Only the player whose turn it is moves, so it can be played by turns at any time.
   * ===================================================================================== */
  const COLS = 7, ROWS = 6;
  const pairName = (a, b) => `four-${[a, b].sort().join('-')}`;
  const cell = (cols, c, r) => cols?.[c]?.[r] || null;
  function fourLine(cols) {
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (let c = 0; c < COLS; c++)
      for (let r = 0; r < ROWS; r++) {
        const p = cell(cols, c, r);
        if (!p) continue;
        for (const [dc, dr] of dirs) {
          const run = [[c, r]];
          for (let i = 1; i < 4 && cell(cols, c + dc * i, r + dr * i) === p; i++) run.push([c + dc * i, r + dr * i]);
          if (run.length === 4) return run;
        }
      }
    return null;
  }
  const fourFull = (cols) => [...Array(COLS).keys()].every((c) => (cols?.[c] || []).length >= ROWS);
  const asCols = (cols) => Object.fromEntries([...Array(COLS).keys()].map((c) => [c, [...(cols?.[c] || [])]]));

  function four(kid, solo = false) {
    const mates = solo ? k.couch?.(kid) || [] : []; // alone: others on this iPad can play too, passing it back and forth
    const { fail, here } = frame(kid, `${FOUR_ICON} Four in a row`, `${mates.length ? '<div class="vs-row"></div>' : ''}<div class="mem-head"></div><div class="four-area"></div>`, solo);
    const couchOn = () => solo && vs && !isRobot(vs);
    function paintVs() {
      const row = app.querySelector('.vs-row');
      if (row)
        row.innerHTML = `<div class="vs-pick"><span class="vs-label">Play against:</span>${[ROBOT, ...mates]
          .map((p) => `<button class="vs-btn${p.id === vs ? ' on' : ''}" data-vs-pick="${esc(p.id)}" style="--kid:${esc(p.color)}">${esc(p.avatar)} ${esc(p.name)}</button>`)
          .join('')}</div>`;
    }
    let vs = solo ? ROBOT.id : null; // who we're playing (null: choose)
    let s = null;
    let stopGame = null;
    const lobby = {}; // pair record for each friend, for "Your turn!" in the list
    let cheered = null;
    let botAt = null;
    let saidTurn = null;

    function choose() {
      vs = null;
      stopGame?.();
      stopGame = null;
      s = null;
      paintLobby();
      say('Who do you want to play?');
    }
    function paintLobby() {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.four-area');
      if (!head || vs) return;
      head.innerHTML = '<p class="mem-turn">Who do you want to play? Take turns whenever you like: your friend can move next time they open it.</p>';
      const now = Date.now();
      const hereNow = here();
      area.innerHTML = `<div class="four-pick">${k
        .others(kid)
        .map((o) => {
          const r = lobby[o.id] || {};
          const over = r.id && (fourLine(r.cols) || fourFull(r.cols));
          const status = !r.id || over ? '▶️ New game' : r.turn === kid.id ? '⏰ Your turn!' : `⏳ ${esc(o.name)}'s turn`;
          const on = hereNow[o.id] && now - hereNow[o.id] < k.PRESENCE_MS;
          return `<button class="four-who${r.id && !over && r.turn === kid.id ? ' yours' : ''}" data-vs="${esc(o.id)}" style="--kid:${o.color}">
            <span class="friend-avatar">${esc(o.avatar)}</span><b>${esc(o.name)}</b>${on ? '<i class="four-here">here now</i>' : ''}<small>${status}${r.wins ? ` · 🏆 ${r.wins[kid.id] || 0}–${r.wins[o.id] || 0}` : ''}</small></button>`;
        })
        .join('')}
        <button class="four-who" data-four-robot><span class="friend-avatar">🤖</span><b>Robot</b><small>Practice against the robot</small></button></div>`;
    }
    if (!solo)
      for (const o of k.others(kid))
        onCleanup(
          live.watch(pairName(kid.id, o.id), (r) => {
            lobby[o.id] = r || {};
            if (!vs) paintLobby();
          }, fail)
        );
    if (!solo) every(() => !vs && paintLobby(), 5000);

    function open(other) {
      vs = other;
      stopGame?.();
      const L = solo ? soloLive : live;
      const name = solo ? (isRobot(other) ? `four-${kid.id}-robot` : `${pairName(kid.id, other)}-here`) : pairName(kid.id, other);
      paintVs();
      let rec = {};
      const stop = L.watch(
        name,
        (r) => {
          rec = r || {};
          if (vs === other) paint();
        },
        fail
      );
      stopGame = stop;
      onCleanup(() => stop());
      s = {
        get: () => rec,
        set(change, merged) {
          rec = merged;
          paint();
          return L.update(name, change).catch(fail);
        },
        reset(r) {
          rec = r;
          paint();
          return L.reset(name, r).catch(fail);
        },
      };
      later(() => {
        if (!s.get().id) newGame();
      }, 400);
    }
    function newGame() {
      const r = s.get();
      const players = [kid.id, vs];
      const over = !r.id || fourLine(r.cols) || fourFull(r.cols);
      if (!over) return say("Finish this game first! Or it's still going.");
      const first = r.first ? players.find((p) => p !== r.first) : kid.id; // take turns going first
      s.reset({ id: uid(), players, first, turn: first, cols: asCols({}), wins: r.wins || {} });
    }
    function drop(c, by) {
      const r = s.get();
      const cols = asCols(r.cols);
      if (cols[c].length >= ROWS) return false;
      cols[c].push(by);
      const win = fourLine(cols);
      const other = r.players.find((p) => p !== by);
      const change = { cols: { [c]: cols[c] }, turn: other, last: { c, r: cols[c].length - 1, at: Date.now() } };
      if (win) change.wins = { [by]: (r.wins?.[by] || 0) + 1 };
      chime([by === kid.id ? 520 : 440, by === kid.id ? 660 : 560]);
      s.set(change, { ...r, ...change, cols, wins: { ...r.wins, ...(change.wins || {}) } });
      return true;
    }
    function paint() {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.four-area');
      if (!head || !s) return;
      const r = s.get();
      if (!r.id) {
        head.innerHTML = '<p class="mem-turn">Setting up…</p>';
        area.innerHTML = '';
        return;
      }
      const win = fourLine(r.cols);
      const full = !win && fourFull(r.cols);
      const winner = win ? who(cell(r.cols, win[0][0], win[0][1])) : null;
      const turnP = who(r.turn);
      head.innerHTML =
        chips(r.players, r.wins, win || full ? null : r.turn) +
        `<span class="mem-turn">${winner ? `🎉 ${winner.id === kid.id && !couchOn() ? 'You win!' : `${esc(winner.name)} wins!`}` : full ? "🤝 It's a tie!" : couchOn() ? `${esc(turnP?.avatar || '')} ${esc(turnP?.name || '')}'s turn: tap a column` : r.turn === kid.id ? `${esc(kid.avatar)} Your turn: tap a column` : `${esc(turnP?.avatar || '')} ${esc(turnP?.name || '')}'s turn`}</span>`;
      const winSet = new Set((win || []).map(([c, rr]) => `${c},${rr}`));
      const isNew = (c, rr) => r.last && r.last.c === c && r.last.r === rr && Date.now() - r.last.at < 1500;
      area.innerHTML = `<div class="four-board">${[...Array(COLS).keys()]
        .map((c) => `<button class="four-col" data-col="${c}" aria-label="Column ${c + 1}">${[...Array(ROWS).keys()]
          .reverse()
          .map((rr) => {
            const p = who(cell(r.cols, c, rr));
            return `<span class="four-cell${p ? ' on' : ''}${winSet.has(`${c},${rr}`) ? ' win' : ''}${p && isNew(c, rr) ? ' drop' : ''}" style="${p ? `--kid:${p.color};--rows:${ROWS - rr}` : ''}">${p ? esc(p.avatar) : ''}</span>`;
          })
          .join('')}</button>`)
        .join('')}</div>
        <div class="row">${win || full ? '<button class="btn" data-four-new>🔁 Play again</button>' : ''}${solo ? '' : '<button class="btn ghost" data-four-back>👥 Players</button>'}</div>
        ${!solo && !win && !full && r.turn !== kid.id && !(here()[vs] && Date.now() - here()[vs] < k.PRESENCE_MS) ? `<p class="dg-say small">💤 ${esc(who(vs)?.name || '')} will see your move next time they open Four in a row.</p>` : ''}`;
      const key = `${r.id}/${(r.last && `${r.last.c},${r.last.r}`) || ''}`;
      if ((win || full) && cheered !== r.id) {
        cheered = r.id;
        if (!winner) say("It's a tie! Great game!");
        else if (isRobot(winner.id)) say('The robot wins! Try again!');
        else {
          bigCheer(winner.avatar);
          say(winner.id === kid.id && !couchOn() ? `Four in a row! You win, ${kid.name}!` : `Four in a row! ${winner.name} wins!`);
        }
      } else if (!win && !full && saidTurn !== key) {
        saidTurn = key;
        if (couchOn() && r.last) say(`${turnP?.name}'s turn!`);
        else if (r.turn === kid.id && r.last) say('Your turn!');
      }
      if (!win && !full && isRobot(r.turn) && botAt !== key) {
        botAt = key;
        later(robotMove, 900);
      }
    }
    function robotMove() {
      const r = s?.get();
      if (!r?.id || !isRobot(r.turn) || fourLine(r.cols)) return;
      const open = [...Array(COLS).keys()].filter((c) => (r.cols?.[c] || []).length < ROWS);
      if (!open.length) return;
      const tryAt = (c, id) => {
        const cols = asCols(r.cols);
        cols[c].push(id);
        return fourLine(cols);
      };
      const me = r.turn;
      const them = r.players.find((p) => p !== me);
      const win = open.find((c) => tryAt(c, me));
      const block = Math.random() < 0.75 ? open.find((c) => tryAt(c, them)) : undefined; // a beatable robot
      // don't set up the other player's win, if possible
      const safe = open.filter((c) => {
        const cols = asCols(r.cols);
        cols[c].push(me);
        return ![...Array(COLS).keys()].some((d) => cols[d].length < ROWS && (() => { const cc = asCols(cols); cc[d].push(them); return fourLine(cc); })());
      });
      const pool = safe.length ? safe : open;
      const middle = pool.sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3) + (Math.random() - 0.5) * 3)[0];
      drop(win ?? block ?? middle, me);
    }
    if (solo) open(ROBOT.id);
    else choose();
    later(() => say(solo ? 'Four in a row! Beat the robot.' : 'Four in a row!'), 200);
    listen((e) => {
      const pickV = e.target.closest('[data-vs-pick]');
      if (pickV && solo) {
        if (pickV.dataset.vsPick === vs) return;
        chime([660]);
        open(pickV.dataset.vsPick);
        return say(isRobot(vs) ? 'Playing the robot!' : `${who(vs)?.name}, it's you and ${kid.name}! Pass the iPad.`);
      }
      const v = e.target.closest('[data-vs]');
      if (v && !vs) return open(v.dataset.vs);
      if (e.target.closest('[data-four-back]')) return choose();
      if (e.target.closest('[data-four-robot]')) return void (location.hash = location.hash.replace(/together\/four.*$/, 'game/four'));
      if (e.target.closest('[data-four-new]')) return newGame();
      const c = e.target.closest('[data-col]');
      if (!c || !s) return;
      const r = s.get();
      if (!r.id || fourLine(r.cols) || fourFull(r.cols)) return;
      if (couchOn() && r.players.includes(r.turn)) return void (drop(Number(c.dataset.col), r.turn) || say("That one's full!"));
      if (r.turn !== kid.id) return say(isRobot(r.turn) ? "It's the robot's turn!" : `It's ${who(r.turn)?.name}'s turn!`);
      if (!drop(Number(c.dataset.col), kid.id)) say("That one's full!");
    });
  }

  /* =====================================================================================
   * Treasure Island — a board game
   * Each game has its own record, `island-{gameId}`; a small index, `islandgames`, lists the games
   * ({ [gameId]: { players, turn, winner, at } }) so everyone can see which games they're in.
   *   { id, players, turn, pos: { [id]: square }, keys: { [id]: n }, last: { by, roll, path, says }, winner, seq }
   * The player whose turn it is rolls on their device, which works out the whole move (asking about the
   * fork if they reach it) and writes it once. Robots are moved by the device of whoever went just before.
   * ===================================================================================== */
  const ISLAND = islandMap();
  const DICE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  function island(kid, solo = false) {
    const { fail, here } = frame(kid, '🏝️ Treasure Island', `<div class="mem-head"></div><div class="isl-area"></div>`, solo);
    const L = solo ? soloLive : live;
    const INDEX = solo ? `islandgames-${kid.id}` : 'islandgames';
    let index = {};
    let gid = null;
    let rec = {};
    let stopGame = null;
    let picking = null; // choosing players for a new game: Set of ids
    let anim = null; // { path, i, by } a move being shown
    let forkWait = null; // { resolve } waiting for this player to pick a path
    let rolling = false;
    let shownSeq = null;
    let cheered = null;
    let botSeq = null;

    onCleanup(L.watch(INDEX, (r) => ((index = r || {}), !gid && paintLobby()), fail));
    // Came from a "Join" on an invitation: open that game.
    const joinNow = () => {
      const g = k.takeJoin?.();
      if (g) openGame(g);
    };
    later(joinNow, 0);
    window.addEventListener('join-game', joinNow);
    onCleanup(() => window.removeEventListener('join-game', joinNow));
    // The "Robot plays for…" button appears after a while, so look again now and then.
    every(() => gid && !anim && !forkWait && !rolling && paint(), 5000);

    function myGames() {
      return Object.entries(index)
        .filter(([, g]) => g && (g.players || []).includes(kid.id) && (!g.winner || Date.now() - (g.at || 0) < 3 * 864e5))
        .sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    }
    function paintLobby() {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.isl-area');
      if (!head || gid) return;
      if (picking) {
        head.innerHTML = '<p class="mem-turn">Who is playing? Tap to add or take away.</p>';
        const pool = [kid, ...(solo ? [] : k.others(kid)), ...ROBOTS];
        const there = (id) => isRobot(id) || id === kid.id || (here()[id] && Date.now() - here()[id] < k.PRESENCE_MS);
        const note = (p) =>
          picking.has(p.id) ? (there(p.id) ? '✅ Playing' : '📣 Will be asked') : isRobot(p.id) ? 'Tap to add' : there(p.id) ? '🏝️ Here now: tap to add' : 'Tap to ask';
        area.innerHTML = `<div class="four-pick">${pool
          .map((p) => `<button class="four-who${picking.has(p.id) ? ' yours' : ''}" data-isl-who="${esc(p.id)}" style="--kid:${p.color}"${p.id === kid.id ? ' disabled' : ''}>
            <span class="friend-avatar">${esc(p.avatar)}</span><b>${p.id === kid.id ? 'You' : esc(p.name)}</b><small>${note(p)}</small></button>`)
          .join('')}</div>
          <div class="row"><button class="btn go" data-isl-go ${picking.size < 2 ? 'disabled' : ''}>🏝️ Start!</button><button class="btn ghost" data-isl-cancel>Back</button></div>
          <p class="dg-say small">Friends who aren't here get asked. If they say "Not now", they're taken out of the game.</p>`;
        return;
      }
      const games = myGames();
      head.innerHTML = '<p class="mem-turn">Roll the dice, find a 🗝️ key, and be first to the treasure chest!</p>';
      area.innerHTML = `${games.length ? `<div class="four-pick">${games
        .map(([id, g]) => {
          const t = who(g.turn);
          const w = who(g.winner);
          return `<button class="four-who${!g.winner && g.turn === kid.id ? ' yours' : ''}" data-isl-open="${esc(id)}">
            <span class="friend-avatar">🏝️</span><b>${g.players.map((p) => esc(who(p)?.avatar || '')).join(' ')}</b>
            <small>${w ? `🏆 ${esc(w.name)} won` : g.turn === kid.id ? '⏰ Your turn!' : `⏳ ${esc(t?.name || '')}'s turn`}</small></button>`;
        })
        .join('')}</div>` : ''}
        <div class="row"><button class="btn" data-isl-new>🏝️ New game</button></div>`;
    }

    function openGame(id) {
      gid = id;
      stopGame?.();
      rec = {};
      anim = null;
      shownSeq = null;
      const stop = L.watch(
        `island-${id}`,
        (r) => {
          if (gid !== id) return;
          const was = rec.seq;
          rec = r || {};
          if (rec.seq !== was && rec.last && shownSeq !== null && rec.last.by !== kid.id) showMove(rec.last);
          if (shownSeq === null) shownSeq = rec.seq;
          paint();
        },
        fail
      );
      stopGame = stop;
      onCleanup(() => stop());
    }
    function closeGame() {
      stopGame?.();
      stopGame = null;
      gid = null;
      rec = {};
      anim = null;
      paintLobby();
    }
    function startGame() {
      const players = shuffle([...picking]);
      const id = uid();
      const r = { id, players, turn: players[0], pos: Object.fromEntries(players.map((p) => [p, 0])), keys: {}, seq: 0, at: Date.now() };
      picking = null;
      L.reset(`island-${id}`, r).catch(fail);
      L.update(INDEX, { [id]: { players, turn: players[0], winner: null, at: Date.now() } }).catch(fail);
      // Ask the friends who aren't on Treasure Island right now.
      const ask = solo ? [] : players.filter((p) => p !== kid.id && !isRobot(p) && !(here()[p] && Date.now() - here()[p] < k.PRESENCE_MS));
      if (ask.length) k.invite(kid, ask, 'island', { gid: id }).catch(fail);
      openGame(id);
      rec = r;
      paint();
      const first = who(players[0]);
      say(first.id === kid.id ? 'You go first! Roll the dice!' : `${first.name} goes first!`);
    }

    // Work out a whole move: step by step along the path, asking at the fork, then what the square does.
    async function move(by, roll, chooseFork) {
      const pos = { ...rec.pos };
      const keys = { ...rec.keys };
      let at = pos[by];
      const path = [at];
      const says = [];
      let again = false;
      for (let i = 0; i < roll; i++) {
        const sq = ISLAND.sq[at];
        if (!sq.next.length) break;
        let nx = sq.next[0];
        if (sq.next.length > 1) nx = await chooseFork(sq.next);
        at = nx;
        path.push(at);
        if (ISLAND.sq[at].type === 'chest') break;
      }
      const sq = ISLAND.sq[at];
      const name = who(by)?.name || '';
      const you = by === kid.id;
      if (sq.type === 'key') {
        keys[by] = (keys[by] || 0) + 1;
        says.push(`🗝️ ${you ? 'You found' : `${name} found`} a key!`);
      } else if (sq.type === 'bridge') {
        at = sq.to;
        path.push(at);
        says.push(`🌉 A bridge! ${you ? 'Zoom' : `${name} zooms`} across!`);
      } else if (sq.type === 'octopus') {
        at = sq.to;
        path.push(at);
        says.push(`🐙 Oh no! The octopus pulls ${you ? 'you' : name} back!`);
      } else if (sq.type === 'slide') {
        at = sq.to;
        path.push(at);
        says.push(`🪨 Rock slide! Down ${you ? 'you go' : `goes ${name}`}!`);
      } else if (sq.type === 'parrot') {
        for (let i = 0; i < 3 && ISLAND.sq[at].next.length; i++) {
          at = ISLAND.sq[at].next[0];
          path.push(at);
        }
        says.push(`🦜 The parrot flies ${you ? 'you' : name} ahead 3!`);
        if (ISLAND.sq[at].type === 'key') {
          keys[by] = (keys[by] || 0) + 1;
          says.push(`🗝️ And a key!`);
        }
      } else if (sq.type === 'star') {
        again = true;
        says.push(`⭐ A star! ${you ? 'Roll again!' : `${name} rolls again!`}`);
      } else if (sq.type === 'gift') {
        const surprise = pick(['key', 'ahead', 'again']);
        if (surprise === 'key') {
          keys[by] = (keys[by] || 0) + 1;
          says.push(`🎁 Surprise! A 🗝️ key!`);
        } else if (surprise === 'again') {
          again = true;
          says.push(`🎁 Surprise! Roll again!`);
        } else {
          for (let i = 0; i < 2 && ISLAND.sq[at].next.length; i++) {
            at = ISLAND.sq[at].next[0];
            path.push(at);
          }
          says.push(`🎁 Surprise! Hop ahead 2!`);
        }
      }
      let winner = null;
      if (ISLAND.sq[at].type === 'chest') {
        if (keys[by]) {
          winner = by;
          says.push(`🏆 ${you ? 'You open' : `${name} opens`} the treasure chest!`);
        } else {
          at = ISLAND.keyCave;
          path.push(at);
          keys[by] = 1;
          says.push(`🔒 The chest is locked! ${you ? 'Go' : `${name} goes`} back to the key cave for a key.`);
        }
      }
      pos[by] = at;
      const ps = rec.players;
      const turn = winner ? by : again ? by : ps[(ps.indexOf(by) + 1) % ps.length];
      const seq = (rec.seq || 0) + 1;
      const last = { by, roll, path, says, at: Date.now() };
      const change = { pos, keys, turn, last, seq, winner };
      rec = { ...rec, ...change };
      shownSeq = seq;
      L.update(`island-${gid}`, change).catch(fail);
      L.update(INDEX, { [gid]: { players: ps, turn, winner, at: Date.now() } }).catch(fail);
      showMove(last);
      return change;
    }
    function showMove(last) {
      anim = { path: last.path, i: 0, by: last.by };
      const step = () => {
        if (!anim || !app.querySelector('.isl-map')) return;
        anim.i++;
        chime([600 + anim.i * 30]);
        if (anim.i >= anim.path.length - 1) {
          anim = null;
          paint();
          for (const line of last.says || []) say(line.replace(/^\S+\s/, ''));
          if (!(last.says || []).length && rec.turn === kid.id && !rec.winner) say('Your turn!');
          return;
        }
        paint();
        setTimeout(step, 260);
      };
      paint();
      setTimeout(step, 400);
    }
    async function rollDice() {
      if (rolling || anim || rec.winner || rec.turn !== kid.id) return;
      rolling = true;
      const roll = 1 + Math.floor(Math.random() * 6);
      const die = app.querySelector('.isl-die');
      if (die) die.classList.add('spin');
      chime([392, 523.25]);
      await new Promise((res) => setTimeout(res, 700));
      if (die) {
        die.classList.remove('spin');
        die.textContent = DICE[roll - 1];
      }
      say(`${roll}!`);
      await move(kid.id, roll, (opts) => new Promise((resolve) => {
        forkWait = { resolve, opts };
        paint();
        say('Which way? The short cliff path, or the long jungle path?');
      }));
      rolling = false;
      forkWait = null;
    }
    function robotTurn() {
      if (!rec.id || rec.winner || !isRobot(rec.turn) || anim) return;
      botMove(rec.turn);
    }
    async function botMove(by) {
      const roll = 1 + Math.floor(Math.random() * 6);
      const ch = await move(by, roll, async (opts) => (rec.keys?.[by] ? pick(opts) : opts[opts.length - 1])); // no key yet: the long way, past a key
      // Standing in for a friend who rolled a star: finish their turn too.
      if (!isRobot(by) && ch.turn === by && !ch.winner) later(() => gid && rec.turn === by && !rec.winner && botMove(by), 2500);
    }
    // A friend whose turn it is, but who isn't playing: after a little while, anyone can let the robot go for them.
    const IDLE_AWAY_MS = 15000; // they're not on Treasure Island
    const IDLE_HERE_MS = 60000; // they're here but haven't rolled
    const stuckOn = () => {
      if (solo || !rec.id || rec.winner || anim || forkWait || isRobot(rec.turn) || rec.turn === kid.id) return null;
      const idle = Date.now() - (rec.last?.at || rec.at || 0);
      const there = here()[rec.turn] && Date.now() - here()[rec.turn] < k.PRESENCE_MS;
      return idle > (there ? IDLE_HERE_MS : IDLE_AWAY_MS) ? rec.turn : null;
    };
    let leaveArmed = 0;
    function leaveGame() {
      if (!rec.id || !rec.players.includes(kid.id) || rec.winner) return;
      if (Date.now() - leaveArmed > 4000) {
        leaveArmed = Date.now();
        say('Tap again to leave the game.');
        return paint();
      }
      const ch = islandWithout(rec, kid.id, kid.name);
      rec = { ...rec, ...ch };
      shownSeq = ch.seq;
      L.update(`island-${gid}`, ch).catch(fail);
      L.update(INDEX, { [gid]: { players: ch.players, turn: ch.turn, winner: ch.winner, at: Date.now() } }).catch(fail);
      say('You left the game.');
      closeGame();
    }

    function paint() {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.isl-area');
      if (!head || !gid) return;
      if (!rec.id) {
        head.innerHTML = '<p class="mem-turn">Loading the island…</p>';
        area.innerHTML = '';
        return;
      }
      const tp = who(rec.turn);
      const w = who(rec.winner);
      head.innerHTML =
        chips(rec.players, null, rec.winner ? null : rec.turn, (p) => ` <small>${'🗝️'.repeat(Math.min(3, rec.keys?.[p.id] || 0))}</small>`) +
        `<span class="mem-turn">${w ? `🏆 ${w.id === kid.id ? 'You found the treasure!' : `${esc(w.name)} found the treasure!`}` : rec.turn === kid.id ? `${esc(kid.avatar)} Your turn!` : `${esc(tp?.avatar || '')} ${esc(tp?.name || '')}'s turn`}</span>` +
        (!solo && !rec.players.includes(kid.id) ? watchingHTML(rec.players) : '');
      const showPos = { ...rec.pos };
      if (anim) showPos[anim.by] = anim.path[anim.i];
      area.innerHTML = `${islandSVG(showPos, forkWait)}
        <div class="isl-bar">
          ${rec.winner ? `<button class="btn" data-isl-again>🔁 Play again</button>` : rec.turn === kid.id && !anim && !forkWait ? `<button class="isl-die" data-isl-roll>${rec.last && rec.last.by === kid.id ? DICE[rec.last.roll - 1] : '🎲'}</button><b>Tap the dice!</b>` : `<span class="isl-die idle">${rec.last ? DICE[rec.last.roll - 1] : '🎲'}</span><span>${forkWait ? '👆 Tap a path on the map' : rec.last ? esc((rec.last.says || []).join(' ') || `${who(rec.last.by)?.name || ''} rolled ${rec.last.roll}`) : ''}</span>`}
        </div>
        ${forkWait ? `<div class="row"><button class="btn" data-fork="${forkWait.opts[0]}">🪨 Short cliff path</button><button class="btn go" data-fork="${forkWait.opts[1]}">🌴 Long jungle path</button></div>` : ''}
        ${stuckOn() ? `<div class="row"><button class="btn" data-isl-botfor>🤖 Robot plays for ${esc(tp?.name || '')}</button></div>` : ''}
        <div class="row"><button class="btn ghost" data-isl-back>🏝️ All games</button>${
          !solo && !rec.winner && rec.players.includes(kid.id)
            ? `<button class="btn ghost" data-isl-leave>${Date.now() - leaveArmed < 4000 ? '👋 Tap again to leave' : '🚪 Leave game'}</button>`
            : ''
        }</div>
        ${!solo && !rec.winner && rec.turn !== kid.id && !isRobot(rec.turn) && !(here()[rec.turn] && Date.now() - here()[rec.turn] < k.PRESENCE_MS) ? `<p class="dg-say small">💤 ${esc(tp?.name || '')} can take their turn next time they open Treasure Island.</p>` : ''}`;
      if (rec.winner && cheered !== rec.id && !anim) {
        cheered = rec.id;
        if (!isRobot(rec.winner)) bigCheer('💰');
      }
      // Robots: moved by the device of whoever went just before (or by the first player, when opening later).
      if (!anim && !rec.winner && isRobot(rec.turn) && botSeq !== rec.seq) {
        const prev = rec.last?.by;
        const humans = rec.players.filter((p) => !isRobot(p));
        const hereNow = (p) => p === kid.id || (here()[p] && Date.now() - here()[p] < k.PRESENCE_MS);
        const mover = prev && humans.includes(prev) && hereNow(prev) ? prev : humans.find(hereNow) || humans[0];
        if (mover === kid.id) {
          botSeq = rec.seq;
          later(robotTurn, 1200);
        }
      }
    }
    function islandSVG(pos, fork) {
      const sq = ISLAND.sq;
      const lines = [];
      for (const s of sq) for (const n of s.next) lines.push(`<line x1="${s.x}" y1="${s.y}" x2="${sq[n].x}" y2="${sq[n].y}" />`);
      const jumps = sq
        .filter((s) => s.to != null)
        .map((s) => `<path class="isl-jump ${s.type}" d="M${s.x},${s.y} Q${(s.x + sq[s.to].x) / 2 + 8},${(s.y + sq[s.to].y) / 2} ${sq[s.to].x},${sq[s.to].y}" />`)
        .join('');
      const ICON = { key: '🗝️', bridge: '🌉', octopus: '🐙', slide: '🪨', parrot: '🦜', star: '⭐', gift: '🎁', chest: '💰', start: '🚩' };
      const forkSet = new Set(fork?.opts || []);
      const dots = sq
        .map((s, i) => `<g class="isl-sq ${s.type}${forkSet.has(i) ? ' fork' : ''}"${forkSet.has(i) ? ` data-fork="${i}"` : ''}><circle cx="${s.x}" cy="${s.y}" r="${s.type === 'chest' ? 5.5 : 3.6}" />${ICON[s.type] ? `<text x="${s.x}" y="${s.y + 1.4}">${ICON[s.type]}</text>` : ''}</g>`)
        .join('');
      const byPlace = {};
      for (const p of rec.players) (byPlace[pos[p]] ||= []).push(p);
      const tokens = Object.entries(byPlace)
        .flatMap(([at, ids]) =>
          ids.map((id, j) => {
            const p = who(id);
            const s = sq[at];
            if (!p || !s) return '';
            const dx = (j - (ids.length - 1) / 2) * 3.6;
            return `<g class="isl-token${id === rec.turn ? ' on' : ''}" style="--kid:${p.color}"><circle cx="${s.x + dx}" cy="${s.y - 4.5}" r="3.2" /><text x="${s.x + dx}" y="${s.y - 3.3}">${esc(p.avatar)}</text></g>`;
          })
        )
        .join('');
      return `<svg class="isl-map" viewBox="0 0 100 132" role="img" aria-label="Treasure Island map">
        <rect x="0" y="0" width="100" height="132" class="isl-sea" />
        <path class="isl-land" d="${ISLAND.land}" />
        <text class="isl-deco" x="8" y="12">🌴</text><text class="isl-deco" x="92" y="40">🌴</text><text class="isl-deco" x="6" y="64">🦀</text>
        <text class="isl-deco" x="94" y="96">🐚</text><text class="isl-deco" x="30" y="66">🌋</text><text class="isl-deco" x="70" y="108">🌴</text>
        <text class="isl-label" x="27" y="57">cliffs</text><text class="isl-label" x="80" y="88">jungle</text>
        <g class="isl-path">${lines.join('')}</g>${jumps}${dots}${tokens}</svg>`;
    }

    later(() => say(solo ? 'Treasure Island! Race the robots to the treasure.' : 'Treasure Island!'), 200);
    listen((e) => {
      if (e.target.closest('[data-isl-new]')) {
        picking = new Set([kid.id, ...(solo ? [ROBOT.id] : partnersOf(kid, here()).map((o) => o.id))]);
        if (picking.size < 2) picking.add(ROBOT.id);
        return paintLobby();
      }
      const w = e.target.closest('[data-isl-who]');
      if (w && picking) {
        const id = w.dataset.islWho;
        if (id === kid.id) return;
        picking.has(id) ? picking.delete(id) : picking.size < 4 ? picking.add(id) : say('Four players at most!');
        return paintLobby();
      }
      if (e.target.closest('[data-isl-cancel]')) {
        picking = null;
        return paintLobby();
      }
      if (e.target.closest('[data-isl-go]') && picking?.size >= 2) return startGame();
      const o = e.target.closest('[data-isl-open]');
      if (o) return openGame(o.dataset.islOpen);
      if (e.target.closest('[data-isl-back]')) return closeGame();
      if (e.target.closest('[data-isl-again]')) {
        picking = new Set(rec.players);
        closeGame();
        return startGame();
      }
      if (e.target.closest('[data-isl-roll]')) return rollDice();
      if (e.target.closest('[data-isl-leave]')) return leaveGame();
      if (e.target.closest('[data-isl-botfor]')) {
        const who_ = stuckOn();
        if (who_) {
          say(`The robot plays for ${who(who_)?.name || 'them'}!`);
          botMove(who_);
        }
        return;
      }
      const f = e.target.closest('[data-fork]');
      if (f && forkWait) {
        const choice = Number(f.dataset.fork);
        const wait = forkWait;
        forkWait = null;
        paint();
        wait.resolve(choice);
      }
    });
  }

  return {
    draw,
    four,
    island,
    soloDraw: peekaboo,
    soloFour: (kid) => four(kid, true),
    soloIsland: (kid) => island(kid, true),
    leaveIsland: (kid, gid) => leaveIsland(kid, gid, live), // "Not now" on an invitation to a game
  };
}

/* ---------- the Treasure Island map ---------- */
// Squares wind from the beach (bottom) to the treasure (top). At the fork: a short cliff path (a rock slide
// on it) or a long jungle path (a key and a surprise on it). You need a 🗝️ key to open the chest.
function islandMap() {
  const sq = [];
  const add = (x, y, type = '', extra = {}) => (sq.push({ x, y, type, next: [], ...extra }), sq.length - 1);
  const chain = (pts) => pts.map(([x, y, t, e]) => add(x, y, t, e));
  const link = (ids) => ids.forEach((id, i) => i && sq[ids[i - 1]].next.push(id));
  // beach: left to right, then back right to left, then up to the fork
  const a = chain([[10, 122, 'start'], [20, 122], [30, 122], [40, 122, 'star'], [50, 122, 'bridge'], [60, 122], [70, 122, 'gift'], [80, 122], [90, 122, 'key'], [92, 112]]);
  const b = chain([[84, 104], [74, 104, 'octopus'], [64, 104], [54, 104], [44, 104, 'parrot'], [34, 104], [24, 104, 'key'], [14, 104], [8, 95]]);
  const c = chain([[14, 86], [24, 84, 'star'], [34, 82], [44, 80]]);
  const fork = c[c.length - 1];
  // the short cliff path (4) and the long jungle path (8), meeting again
  const cliff = chain([[42, 72], [37, 64, 'slide'], [42, 56], [48, 49]]);
  const jungle = chain([[55, 82], [66, 82, 'key'], [77, 80], [87, 74, 'gift'], [90, 64], [86, 55, 'star'], [77, 50], [67, 47]]);
  const join = add(56, 42);
  const d = chain([[46, 40], [36, 40, 'key'], [26, 40, 'octopus'], [16, 40], [9, 32]]);
  const e = chain([[16, 24], [26, 24, 'gift'], [36, 24], [46, 24, 'star'], [56, 24, 'octopus'], [66, 24], [76, 24, 'parrot'], [86, 22]]);
  const chest = add(82, 10, 'chest');
  link([...a, ...b, ...c]);
  link([fork, ...cliff, join]);
  link([fork, ...jungle, join]);
  link([join, ...d, ...e, chest]);
  // where jumps go
  sq[a[4]].to = b[3]; // bridge over the river
  sq[b[1]].to = a[7]; // octopus pulls you back to the beach
  sq[cliff[1]].to = c[1]; // rock slide
  sq[d[2]].to = jungle[6]; // octopus back into the jungle
  sq[e[4]].to = e[1]; // octopus near the top
  const keyCave = d[1];
  const land = 'M4,128 C20,134 80,134 97,126 C100,110 99,92 95,80 C99,66 96,48 90,40 C95,30 94,16 86,6 C70,0 30,2 12,10 C3,20 4,34 6,44 C1,56 3,78 6,92 C1,104 1,118 4,128 Z';
  return { sq, keyCave, land };
}
