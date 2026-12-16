/*
 * together2.js — more games for two or more kids, each on their own iPad (from the 🤝 Play together menu):
 *
 *   Tic-tac-toe       take turns; three in a row wins
 *   Copy my picture   one kid colors a little grid and sends it; the other copies it
 *   Hide and seek     one kid hides an animal behind a bush; the other finds it ("warmer", "colder")
 *   Hot potato        tap to throw the potato to the other iPad before it pops
 *   Build a tower     take turns dropping a swinging block; how high can you go?
 *   Simon says        the pads flash a pattern, split across both iPads; repeat it together
 *
 * Same approach as together.js: each game is one live record that both iPads watch, and only the
 * iPad whose turn it is changes it. With no sibling around, the first four play against a friendly
 * robot (run on this iPad); Build a tower and Simon says just work alone.
 */

const ROBOT = { id: 'robot', name: 'Robot', avatar: '🤖', color: '#94a3b8' };
const COLORS = ['#ef4444', '#f97316', '#22c55e', '#3b82f6', '#a855f7', '#facc15'];
const ANIMALS = ['🐰', '🦊', '🐶', '🐱', '🐼', '🐸', '🦄', '🐵', '🐯', '🐨'];
const BUSHES = ['🌳', '🌲', '🌿', '🌳'];
const PADS = [
  { color: '#ef4444', tone: 329.63, emoji: '🍓' },
  { color: '#3b82f6', tone: 392.0, emoji: '🐳' },
  { color: '#22c55e', tone: 440.0, emoji: '🐸' },
  { color: '#facc15', tone: 523.25, emoji: '⭐' },
];

// Best scores when playing alone, kept on the kid's own iPad.
const SOLO_KEY = 'stickerBoard.togetherBest';
function soloBest(kidId, game) {
  try {
    return JSON.parse(localStorage.getItem(SOLO_KEY) || '{}')[kidId]?.[game] || 0;
  } catch {
    return 0;
  }
}
function saveSoloBest(kidId, game, n) {
  try {
    const all = JSON.parse(localStorage.getItem(SOLO_KEY) || '{}');
    (all[kidId] ||= {})[game] = n;
    localStorage.setItem(SOLO_KEY, JSON.stringify(all));
  } catch {}
}

export function moreGames(k, { frame, partnerOf, partnersOf, othersNames, cheerScores, watchingHTML, busySay, soloLive }) {
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup } = k;
  const who = (id) => (id === ROBOT.id ? ROBOT : kidById(id));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  // Players for a new game: me and my sibling if they're here, otherwise me and the robot (or just me).
  function playersFor(kid, here, robot, solo) {
    if (solo) return robot ? [kid.id, ROBOT.id] : [kid.id];
    const ps = partnersOf(kid, here());
    return ps.length ? [kid.id, ...ps.map((o) => o.id)] : null; // together games wait for someone to play with
  }
  // Played alone (from the Play menu): a private game on this iPad. Together: shared with the sibling.
  const mode = (kid, solo) => ({ L: solo ? soloLive : live, n: (name) => (solo ? `${name}-${kid.id}` : name) });
  function waiting(kid) {
    const names = othersNames(kid);
    const box = app.querySelector('.together-status');
    if (box && !box.dataset.shown)
      box.innerHTML = `<p class="backup-status">👋 Ask ${esc(names)} to open this game too, then tap again. To play right now, try the 🤖 robot games in the Play menu.
        <button class="btn ghost small" data-force>They're here: start anyway</button></p>`;
    say(`Ask ${names} to open this game too!`);
  }
  const nextOf = (players, id) => players[(players.indexOf(id) + 1) % players.length];
  const chips = (ids, scores = null, active = null) =>
    ids
      .map(who)
      .filter(Boolean)
      .map((p) => `<span class="mem-score${p.id === active ? ' on' : ''}" style="--kid:${p.color}">${esc(p.avatar)}${scores ? ` <b>${scores[p.id] || 0}</b>` : ` ${esc(p.name)}`}</span>`)
      .join('');
  const turnText = (kid, id) => {
    const p = who(id);
    return p ? `${esc(p.avatar)} ${p.id === kid.id ? 'Your' : `${esc(p.name)}'s`} turn` : '';
  };
  // Played alone: who's the other player? The robot, or someone else on this iPad (they pass it back and forth).
  const vsPickHTML = (kid, vs) =>
    `<div class="vs-pick"><span class="vs-label">Play against:</span>${[ROBOT, ...(k.couch?.(kid) || [])]
      .map((p) => `<button class="vs-btn${p.id === vs ? ' on' : ''}" data-vs-pick="${esc(p.id)}" style="--kid:${esc(p.color)}">${esc(p.avatar)} ${esc(p.name)}</button>`)
      .join('')}</div>`;
  const bigCheer = (emoji) => {
    celebrate(emoji, 30);
    chime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
  };
  // Keep a shared record in sync, showing our own change right away.
  function sync(M, base, fail, onChange) {
    const name = M.n(base);
    const live = M.L;
    let rec = {};
    let heard = false;
    onCleanup(
      live.watch(
        name,
        (r) => {
          heard = true;
          rec = r || {};
          onChange(rec);
        },
        (err) => {
          fail(err);
          if (!heard) onChange(rec); // can't connect: still show the game, to play here (or with the robot)
        }
      )
    );
    return {
      get: () => rec,
      set(change, merged) {
        rec = merged || { ...rec, ...change };
        onChange(rec);
        return live.update(name, change).catch(fail);
      },
      reset(r) {
        rec = r;
        onChange(rec);
        return live.reset(name, r).catch(fail);
      },
    };
  }

  const RESTART = `<div class="row restart-row"><button class="link" data-restart>🔁 New game</button></div>`;

  /* ---------- Tic-tac-toe ---------- */
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const lineOf = (marks) => LINES.find(([a, b, c]) => marks[a] && marks[a] === marks[b] && marks[a] === marks[c]) || null;

  function ttt(kid, solo = false) {
    const M = mode(kid, solo);
    let vs = ROBOT.id; // alone: the robot, or someone else on this iPad
    const { fail, here } = frame(
      kid,
      '#️⃣ Tic-tac-toe',
      `${solo && k.couch?.(kid).length ? '<div class="vs-row"></div>' : ''}<div class="mem-head"></div><div class="ttt-grid"></div><div class="row"><button class="btn ghost" data-new>🔁 New game</button></div>`,
      solo
    );
    let cheered = null;
    let botAt = null;
    const s = sync(M, 'ttt', fail, changed);

    function changed(rec) {
      const head = app.querySelector('.mem-head');
      const grid = app.querySelector('.ttt-grid');
      if (!head) return;
      if (solo && rec.players && !rec.players.includes(ROBOT.id)) vs = rec.players.find((p) => p !== kid.id) || vs;
      const couchGame = solo && rec.players && !rec.players.includes(ROBOT.id); // two players on this iPad
      const vsRow = app.querySelector('.vs-row');
      if (vsRow) vsRow.innerHTML = vsPickHTML(kid, vs);
      if (!rec.id) {
        head.innerHTML = '<p class="mem-turn">Tap New game to start!</p>';
        grid.innerHTML = '';
        return;
      }
      const marks = rec.marks || {};
      const line = lineOf(marks);
      const full = Object.keys(marks).length >= 9;
      // With three or more: two play, the rest wait in line ("winner stays on").
      const wait = rec.wait || [];
      const nextUp = who(wait[0]);
      head.innerHTML =
        chips(rec.players, rec.wins, line || full ? null : rec.turn) +
        `<span class="mem-turn">${line ? `🎉 ${esc(who(marks[line[0]])?.name || '')} wins!` : full ? "🤝 It's a tie!" : couchGame ? `${esc(who(rec.turn)?.avatar || '')} ${esc(who(rec.turn)?.name || '')}'s turn` : turnText(kid, rec.turn)}</span>` +
        (wait.length
          ? `<span class="mem-turn ttt-next">${wait[0] === kid.id ? '⏳ You play the winner next!' : `⏳ Next: ${esc(nextUp?.avatar || '')} ${esc(nextUp?.name || '')}`}${
              wait.length > 1 ? ` · then ${wait.slice(1).map((id) => esc(who(id)?.name || '')).join(', ')}` : ''
            }${(() => {
              const w = Object.entries(rec.wins || {}).filter(([id, n]) => wait.includes(id) && n);
              return w.length ? ` <small>(${w.map(([id, n]) => `${esc(who(id)?.avatar || '')} ${n} 🏆`).join(' ')})</small>` : '';
            })()}</span>`
          : '') +
        (!rec.players.includes(kid.id) && !wait.includes(kid.id) && !solo ? watchingHTML(rec.players) : '');
      grid.innerHTML = Array.from({ length: 9 }, (_, i) => {
        const p = who(marks[i]);
        return `<button class="ttt-cell${line?.includes(i) ? ' win' : ''}" data-cell="${i}"${p ? ` style="--kid:${p.color}"` : ''}>${p ? esc(p.avatar) : ''}</button>`;
      }).join('');
      if ((line || full) && cheered !== rec.id) {
        cheered = rec.id;
        const w = line && who(marks[line[0]]);
        if (!w) say("It's a tie! Great game!");
        else if (w.id === ROBOT.id) say('The robot wins! Try again!');
        else {
          bigCheer(w.avatar);
          say(w.id === kid.id ? `You win, ${kid.name}!` : `${w.name} wins! Great game!`);
        }
      }
      // The robot moves from this iPad.
      if (!line && !full && rec.turn === ROBOT.id && botAt !== `${rec.id}/${Object.keys(marks).length}`) {
        botAt = `${rec.id}/${Object.keys(marks).length}`;
        later(robotMove, 800);
      }
    }
    function place(cell, by) {
      const rec = s.get();
      const marks = { ...(rec.marks || {}), [cell]: by };
      const line = lineOf(marks);
      const change = { marks: { [cell]: by }, turn: nextOf(rec.players, by) };
      if (line) change.wins = { [by]: (rec.wins?.[by] || 0) + 1 };
      chime([by === kid.id ? 660 : 520]);
      s.set(change, { ...rec, ...change, marks, wins: { ...rec.wins, ...(change.wins || {}) } });
    }
    function robotMove() {
      const rec = s.get();
      const marks = rec.marks || {};
      if (rec.turn !== ROBOT.id || lineOf(marks)) return;
      const open = [...Array(9).keys()].filter((i) => !marks[i]);
      if (!open.length) return;
      const wouldWin = (id) => open.find((i) => lineOf({ ...marks, [i]: id }));
      const me = wouldWin(ROBOT.id);
      const block = Math.random() < 0.6 ? wouldWin(kid.id) : undefined; // a beatable robot
      const cell = me ?? block ?? (!marks[4] && Math.random() < 0.5 ? 4 : pick(open));
      place(cell, ROBOT.id);
    }
    later(() => say('Tic-tac-toe! Get three in a row.'), 200);
    listen((e) => {
      const v = e.target.closest('[data-vs-pick]');
      if (v && solo) {
        vs = v.dataset.vsPick;
        const rec = s.get();
        const first = kid.id;
        chime([660]);
        say(vs === ROBOT.id ? 'Playing the robot!' : `${who(vs)?.name}, it's you and ${kid.name}! Pass the iPad.`);
        return s.reset({ id: uid(), players: [kid.id, vs], team: [kid.id, vs], wait: [], first, turn: first, marks: {}, wins: rec.players?.includes(vs) ? rec.wins || {} : {} });
      }
      if (e.target.closest('[data-new]')) {
        const rec = s.get();
        const marks0 = rec.marks || {};
        const over = rec.id && (lineOf(marks0) || Object.keys(marks0).length >= 9);
        if (!solo && rec.id && !over && rec.players && !rec.players.includes(kid.id)) {
          return say((rec.wait || []).includes(kid.id) ? "You're next! Wait for this game to finish." : "Wait for this game to finish, then you can play!");
        }
        const team = solo ? [kid.id, vs] : playersFor(kid, here, true, solo);

        if (!team) return waiting(kid);
        const oldTeam = rec.team || rec.players || [];
        const sameTeam = oldTeam.length === team.length && team.every((p) => oldTeam.includes(p));
        let players = team;
        let wait = [];
        if (team.length > 2) {
          if (sameTeam && over && rec.players) {
            // Winner stays on; the loser (after a tie: whoever went first) goes to the back of the line.
            const line = lineOf(marks0);
            const out = line ? rec.players.find((p) => p !== marks0[line[0]]) : rec.first || rec.players[0];
            const stay = rec.players.find((p) => p !== out);
            const q = [...(rec.wait || []).filter((p) => team.includes(p)), out];
            players = [stay, q.shift()];
            wait = q;
          } else if (sameTeam && rec.players) {
            players = rec.players;
            wait = rec.wait || [];
          } else {
            players = team.slice(0, 2);
            wait = team.slice(2);
          }
        }
        // Take turns going first (with a line: the new challenger goes first).
        const first = team.length > 2 ? players[1] : rec.first && players.includes(rec.first) ? nextOf(players, rec.first) : kid.id;
        return s.reset({ id: uid(), players, team, wait, first, turn: first, marks: {}, wins: sameTeam ? rec.wins || {} : {} });
      }
      const c = e.target.closest('[data-cell]');
      const rec = s.get();
      if (!c || !rec.id) return;
      const marks = rec.marks || {};
      if (lineOf(marks) || Object.keys(marks).length >= 9 || marks[c.dataset.cell]) return;
      if ((rec.wait || []).includes(kid.id)) return say("You're next! Cheer them on!");
      // Two players on this iPad: whoever's turn it is taps.
      if (solo && rec.turn !== ROBOT.id && rec.players?.includes(rec.turn)) return place(Number(c.dataset.cell), rec.turn);
      if (rec.turn !== kid.id) return say(rec.turn === ROBOT.id ? "It's the robot's turn!" : `It's ${who(rec.turn)?.name}'s turn!`);
      place(Number(c.dataset.cell), kid.id);
    });
  }

  /* ---------- Copy my picture ---------- */
  // Two ways to play: 👀 look and copy (the picture stays up), or 🧠 remember it (10 seconds to look,
  // then it hides; one free 3-second peek; tap Done to see how many squares match).
  const REMEMBER_MS = 10000;
  const PEEK_MS = 3000;

  function copy(kid, solo = false) {
    const M = mode(kid, solo);
    const { fail, here } = frame(kid, '🎨 Copy my picture', `<div class="mem-head"></div><div class="copy-area"></div>${RESTART}`, solo);
    let color = 0;
    let draft = null; // the maker's picture while making it (only on the maker's iPad)
    let cheered = null;
    let robotRound = null;
    let sendTimer = null;
    let view = null; // what the remember round is showing: 'show', 'peek' or 'hide'
    const s = sync(M, 'copy', fail, changed);
    onCleanup(() => clearTimeout(sendTimer));

    const blank = (n) => Array(n * n).fill(-1);
    const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => v === b[i]);
    // Everyone but the maker copies, each on their own iPad: copies: { id: [cells] }, done: { id: true }.
    const copiersOf = (rec) => (rec.players || []).filter((p) => p !== rec.maker);
    const copyOf = (rec, id) => rec.copies?.[id] || blank(rec.size);
    const matches = (rec, id) => rec.pattern.filter((c, i) => c === copyOf(rec, id)[i]).length;
    const allDone = (rec) => copiersOf(rec).every((id) => rec.done?.[id]);
    const namesList = (ids) => {
      const n = ids.map(who).filter(Boolean).map((p) => p.name);
      return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0] || '';
    };
    function grid(cells, size, attr, small = false, marks = null) {
      return `<div class="copy-grid${small ? ' small' : ''}" style="--n:${size}">${cells
        .map(
          (c, i) =>
            `<button class="copy-cell${marks ? (marks[i] ? ' right' : ' wrong') : ''}" ${attr ? `${attr}="${i}"` : 'disabled'} style="background:${c >= 0 ? COLORS[c] : '#fff'}">${marks ? (marks[i] ? '✓' : '✗') : ''}</button>`
        )
        .join('')}</div>`;
    }
    const hidden = (size) => `<div class="copy-grid small hidden-pic" style="--n:${size}"><span>❓</span></div>`;
    const palette = () =>
      `<div class="copy-palette">${COLORS.map((c, i) => `<button class="copy-color${i === color ? ' on' : ''}" data-color="${i}" style="background:${c}" aria-label="Color ${i + 1}"></button>`).join('')}</div>`;
    // In a remember round: is the picture up right now (for me)?
    const viewOf = (rec) => {
      const now = Date.now();
      if (rec.mode !== 'remember' || rec.phase !== 'copy') return null;
      if (now < rec.showUntil) return 'show';
      if (now < (rec.peeks?.[kid.id] || 0)) return 'peek';
      return 'hide';
    };
    const secsLeft = (until) => Math.max(1, Math.ceil((until - Date.now()) / 1000));

    function newRound(maker, size) {
      const rec = s.get();
      if (rec.id && rec.phase !== 'done' && rec.players && !rec.players.includes(kid.id) && k.inUse(rec.players, kid.id) && !solo) return busySay();
      const players = playersFor(kid, here, true, solo);
      if (!players) return waiting(kid);
      const n = size || rec.size || 3;
      draft = maker === kid.id ? blank(n) : null;
      const r = { id: uid(), players, maker, size: n, pattern: blank(n), copies: {}, done: {}, phase: 'make', mode: rec.mode || 'look' };
      if (maker === ROBOT.id) {
        // The robot paints a few squares, a bit more each time.
        const cells = Math.min(n * n - 1, 2 + (rec.robotLevel || 1));
        const spots = [...Array(n * n).keys()].sort(() => Math.random() - 0.5).slice(0, cells);
        for (const i of spots) r.pattern[i] = Math.floor(Math.random() * COLORS.length);
        Object.assign(r, sendFields(r.mode), { robotLevel: (rec.robotLevel || 1) + 1 });
      }
      s.reset(r);
    }
    const sendFields = (mode) => ({ copies: {}, done: {}, phase: 'copy', mode, showUntil: mode === 'remember' ? Date.now() + REMEMBER_MS : 0, peeks: {} });
    // I've finished my copy: mark it, and end the round if I was the last one.
    function finishMine(rec, cells) {
      const done = { ...(rec.done || {}), [kid.id]: true };
      const last = copiersOf(rec).every((id) => done[id]);
      return s.set({ copies: { [kid.id]: cells }, done: { [kid.id]: true }, ...(last ? { phase: 'done' } : {}) }, {
        ...rec,
        copies: { ...rec.copies, [kid.id]: cells },
        done,
        ...(last ? { phase: 'done' } : {}),
      });
    }
    // Small pictures of everyone's copies (for the maker, and at the end).
    const copiesRow = (rec, withMarks) =>
      copiersOf(rec)
        .map((id) => {
          const p = who(id);
          const marks = withMarks ? rec.pattern.map((c, i) => c === copyOf(rec, id)[i]) : null;
          const tag = rec.phase === 'done' ? '' : rec.done?.[id] ? ' ✅' : ' ✏️';
          return `<div><p class="hint">${esc(p?.avatar || '')} ${esc(p?.name || '')}${tag}</p>${grid(copyOf(rec, id), rec.size, null, true, marks)}</div>`;
        })
        .join('');

    function changed(rec) {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.copy-area');
      if (!head) return;
      view = viewOf(rec);
      if (!rec.id) {
        head.innerHTML = '';
        area.innerHTML = `<p class="mem-turn">Who makes the first picture?</p><div class="row"><button class="btn big-btn" data-start>🎨 Me!</button></div>`;
        return;
      }
      const maker = who(rec.maker);
      const copiers = copiersOf(rec);
      const iMake = rec.maker === kid.id;
      const inIt = (rec.players || []).includes(kid.id);
      head.innerHTML =
        chips(rec.players) +
        (rec.phase !== 'make' ? `<span class="mem-turn">${rec.mode === 'remember' ? '🧠 Remember it' : '👀 Look and copy'}</span>` : '') +
        (!inIt && rec.phase !== 'done' ? watchingHTML(rec.players) : '');
      if (rec.phase === 'make') {
        if (iMake) {
          if (!draft || draft.length !== rec.size * rec.size) draft = blank(rec.size);
          const ready = draft.some((c) => c >= 0) ? '' : ' disabled';
          area.innerHTML = `<p class="mem-turn">Make a picture for ${esc(namesList(copiers) || 'your partner')} to copy!</p>
            ${palette()}${grid(draft, rec.size, 'data-paint')}
            <div class="row">
              <button class="btn ghost" data-size="${rec.size === 3 ? 4 : 3}">${rec.size === 3 ? 'Bigger grid' : 'Smaller grid'}</button>
              <button class="btn go big-btn" data-send="look"${ready}>👀 Send: look and copy</button>
              <button class="btn go big-btn" data-send="remember"${ready}>🧠 Send: remember it</button>
            </div>`;
        } else area.innerHTML = `<p class="mem-turn wait">${esc(maker?.avatar || '')} ${esc(maker?.name || '')} is making a picture…</p>`;
        return;
      }
      if (rec.phase === 'copy') {
        // The maker's iPad ends the round once everyone has finished (in case two finished at once).
        if (iMake && allDone(rec)) {
          later(() => {
            const r = s.get();
            if (r.id === rec.id && r.phase === 'copy' && allDone(r)) s.set({ phase: 'done' });
          }, 300);
        }
        const mine = copyOf(rec, kid.id);
        const waitingFor = copiers.filter((id) => !rec.done?.[id] && id !== kid.id);
        if (!iMake && inIt && rec.done?.[kid.id]) {
          area.innerHTML = `<p class="mem-turn wait">✅ Done! Waiting for ${esc(namesList(waitingFor))}…</p>
            <div class="copy-pair"><div><p class="hint">Your picture</p>${grid(mine, rec.size, null, true)}</div></div>`;
        } else if (!iMake && inIt) {
          if (view === 'show')
            area.innerHTML = `<p class="mem-turn">🧠 Remember it! <b class="copy-count">${secsLeft(rec.showUntil)}</b></p>${grid(rec.pattern, rec.size, null)}`;
          else if (view)
            area.innerHTML = `<p class="mem-turn">Now make it from memory!</p>
              <div class="copy-pair"><div><p class="hint">${view === 'peek' ? '👀 Peek!' : 'Picture'}</p>${view === 'peek' ? grid(rec.pattern, rec.size, null, true) : hidden(rec.size)}</div>
              <div><p class="hint">Your picture</p>${palette()}${grid(mine, rec.size, 'data-copy')}</div></div>
              <div class="row">
                ${rec.peeks?.[kid.id] ? '' : `<button class="btn ghost big-btn" data-peek>👀 Peek (1)</button>`}
                <button class="btn go big-btn" data-done>✅ Done</button>
              </div>`;
          else
            area.innerHTML = `<p class="mem-turn">Copy ${esc(maker?.name || '')}'s picture!</p>
              <div class="copy-pair"><div><p class="hint">Picture</p>${grid(rec.pattern, rec.size, null, true)}</div>
              <div><p class="hint">Your copy</p>${palette()}${grid(mine, rec.size, 'data-copy')}</div></div>`;
        } else {
          const busy = copiers.filter((id) => !rec.done?.[id]);
          const remembering = view === 'show' || (rec.mode === 'remember' && Date.now() < rec.showUntil);
          area.innerHTML = `<p class="mem-turn wait">${esc(namesList(busy))} ${busy.length > 1 ? 'are' : 'is'} ${
            remembering ? `remembering… <b class="copy-count">${secsLeft(rec.showUntil)}</b>` : rec.mode === 'remember' ? 'making it from memory…' : 'copying…'
          }</p>
            <div class="copy-pair copy-many"><div><p class="hint">${iMake ? 'Your picture' : `${esc(maker?.name || '')}'s picture`}</p>${grid(rec.pattern, rec.size, null, true)}</div>${copiesRow(rec, false)}</div>
            ${iMake && copiers.length > 1 ? `<div class="row"><button class="btn ghost" data-finish>⏭️ Show everyone's pictures now</button></div>` : ''}`;
        }
        if (copiers.includes(ROBOT.id) && robotRound !== rec.id) {
          robotRound = rec.id;
          robotCopy(rec);
        }
        return;
      }
      // Done: look-and-copy copies end when perfect; remember rounds show how many squares match.
      const n = rec.size * rec.size;
      const remember = rec.mode === 'remember';
      const scoreOf = (id) => matches(rec, id);
      const verdictFor = (got) => (!remember || got === n ? '🎉 Perfect!' : got >= n - 2 ? `So close! ${got} out of ${n}` : `Great try! ${got} out of ${n}`);
      const single = copiers.length === 1;
      const verdict = single
        ? verdictFor(scoreOf(copiers[0]))
        : remember
          ? copiers.map((id) => `${esc(who(id)?.name || '')} ${scoreOf(id)}/${n}`).join(' · ')
          : '🎉 Everyone copied it!';
      area.innerHTML = `<p class="mem-turn">${verdict}</p>
        <div class="copy-pair copy-many"><div><p class="hint">${esc(maker?.name || '')}'s picture</p>${grid(rec.pattern, rec.size, null, true)}</div>${copiesRow(rec, remember)}</div>
        <div class="row">${!iMake ? `<button class="btn big-btn" data-start>🎨 Now I'll make one!</button>` : `<button class="btn ghost big-btn" data-start>🎨 Make another</button>`}${
          copiers.includes(ROBOT.id) ? `<button class="btn ghost big-btn" data-robot>🤖 Robot's turn</button>` : ''
        }</div>`;
      if (cheered !== rec.id) {
        cheered = rec.id;
        if (single) {
          const c = who(copiers[0]);
          const got = scoreOf(copiers[0]);
          const name = c?.id === ROBOT.id ? 'The robot' : c?.name || '';
          if (!remember || got === n) {
            bigCheer('🎨');
            say(remember ? `Perfect! ${name} remembered every square!` : c?.id === ROBOT.id ? 'The robot copied it!' : `Perfect copy! Great job, ${name}!`);
          } else {
            celebrate('🎨', 14);
            say(got >= n - 2 ? `So close! ${got} out of ${n}!` : `Great try! ${got} out of ${n}!`);
          }
        } else {
          bigCheer('🎨');
          if (!remember) say('Everyone copied it! Great job!');
          else {
            const best = Math.max(...copiers.map(scoreOf));
            const top = copiers.filter((id) => scoreOf(id) === best).map((id) => who(id)?.name);
            say(best === n ? `${namesList(copiers.filter((id) => scoreOf(id) === n))} remembered every square!` : `${top.join(' and ')} remembered the most! Great job, everyone!`);
          }
        }
      }
    }

    // The robot copies one square at a time (from memory it sometimes gets one wrong).
    function robotCopy(rec) {
      const todo = rec.pattern.map((c, i) => [i, c]).filter(([, c]) => c >= 0);
      const step = () => {
        const r = s.get();
        if (r.id !== rec.id || r.phase !== 'copy') return;
        if (r.mode === 'remember' && Date.now() < r.showUntil) return later(step, 500);
        const next = todo.shift();
        if (!next) return s.set({ copies: { [ROBOT.id]: copyOf(r, ROBOT.id) }, done: { [ROBOT.id]: true }, phase: 'done' });
        const [i, c] = next;
        const c2 = [...copyOf(r, ROBOT.id)];
        c2[i] = r.mode === 'remember' && Math.random() < 0.15 ? (c + 1) % COLORS.length : c;
        chime([600]);
        if (r.mode !== 'remember' && same(c2, r.pattern)) return s.set({ copies: { [ROBOT.id]: c2 }, done: { [ROBOT.id]: true }, phase: 'done' });
        s.set({ copies: { [ROBOT.id]: c2 } }, { ...r, copies: { ...r.copies, [ROBOT.id]: c2 } });
        later(step, 700);
      };
      later(step, 1000);
    }

    // Remember rounds: count down, hide the picture, and end a peek.
    let lastSaid = null;
    every(() => {
      const rec = s.get();
      const v = viewOf(rec);
      if (v !== view) {
        changed(rec);
        if (rec.maker !== kid.id && lastSaid !== `${rec.id}/${v}`) {
          lastSaid = `${rec.id}/${v}`;
          if (v === 'hide' && !rec.done?.[kid.id]) say('Now make it from memory!');
        }
      } else if (v === 'show') {
        const c = app.querySelector('.copy-count');
        if (c) c.textContent = secsLeft(rec.showUntil);
      }
    }, 250);

    later(() => say('Copy my picture!'), 200);
    listen((e) => {
      const rec = s.get();
      if (e.target.closest('[data-restart]')) {
        if (rec.id && rec.phase !== 'done' && rec.players && !rec.players.includes(kid.id) && k.inUse(rec.players, kid.id) && !solo) return busySay();
        return s.reset({});
      }
      if (e.target.closest('[data-start]')) return newRound(kid.id);
      if (e.target.closest('[data-robot]')) return newRound(ROBOT.id);
      if (e.target.closest('[data-finish]') && rec.phase === 'copy' && rec.maker === kid.id) return s.set({ phase: 'done' });
      const sz = e.target.closest('[data-size]');
      if (sz) {
        draft = blank(Number(sz.dataset.size));
        return s.set({ size: Number(sz.dataset.size), pattern: blank(Number(sz.dataset.size)), copies: {} });
      }
      const col = e.target.closest('[data-color]');
      if (col) {
        color = Number(col.dataset.color);
        app.querySelectorAll('.copy-color').forEach((b, i) => b.classList.toggle('on', i === color));
        return;
      }
      const paint = e.target.closest('[data-paint]');
      if (paint && draft) {
        const i = Number(paint.dataset.paint);
        draft[i] = draft[i] === color ? -1 : color;
        chime([500 + color * 60]);
        return changed(rec);
      }
      const send = e.target.closest('[data-send]');
      if (send && draft?.some((c) => c >= 0)) {
        const mode = send.dataset.send === 'remember' ? 'remember' : 'look';
        say(mode === 'remember' ? 'Sent! Remember it!' : 'Sent!');
        return s.set({ pattern: [...draft], ...sendFields(mode) });
      }
      const mineNow = rec.phase === 'copy' && rec.maker !== kid.id && (rec.players || []).includes(kid.id) && !rec.done?.[kid.id];
      if (e.target.closest('[data-peek]') && mineNow && !rec.peeks?.[kid.id]) {
        say('Peek!');
        return s.set({ peeks: { [kid.id]: Date.now() + PEEK_MS } }, { ...rec, peeks: { ...rec.peeks, [kid.id]: Date.now() + PEEK_MS } });
      }
      if (e.target.closest('[data-done]') && mineNow) {
        clearTimeout(sendTimer);
        sendTimer = null;
        return finishMine(rec, copyOf(rec, kid.id));
      }
      const cp = e.target.closest('[data-copy]');
      if (cp && mineNow && viewOf(rec) !== 'show') {
        const i = Number(cp.dataset.copy);
        const c2 = [...copyOf(rec, kid.id)];
        c2[i] = c2[i] === color ? -1 : color;
        chime([500 + color * 60]);
        if (rec.mode !== 'remember' && same(c2, rec.pattern)) {
          clearTimeout(sendTimer);
          sendTimer = null;
          say('Perfect copy!');
          return finishMine(rec, c2);
        }
        // Show it here now; send the picture so far at most every quarter second.
        const r0 = s.get();
        r0.copies = { ...(r0.copies || {}), [kid.id]: c2 };
        changed(r0);
        if (!sendTimer)
          sendTimer = setTimeout(() => {
            sendTimer = null;
            const r = s.get();
            if (r.phase === 'copy') M.L.update(M.n('copy'), { copies: { [kid.id]: copyOf(r, kid.id) } }).catch(fail);
          }, 250);
      }
    });
  }

  /* ---------- Hide and seek ---------- */
  function hide(kid, solo = false) {
    const M = mode(kid, solo);
    const { fail, here } = frame(kid, '🌳 Hide and seek', `<div class="mem-head"></div><div class="hide-area"></div>${RESTART}`, solo);
    const N = 16; // a 4 × 4 field of bushes
    const dist = (a, b) => Math.abs((a % 4) - (b % 4)) + Math.abs(Math.floor(a / 4) - Math.floor(b / 4));
    let cheered = null;
    let robotRound = null;
    let spoken = 0;
    const s = sync(M, 'hide', fail, changed);

    // Everyone but the hider looks, all on the same field: a bush anyone has looked behind stays empty.
    const seekersOf = (rec) => (rec.players || []).filter((p) => p !== rec.hider);
    const listNames = (ids) => {
      const n = ids.map(who).filter(Boolean).map((p) => p.name);
      return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0] || '';
    };
    const busy = (rec) => !solo && rec.id && rec.phase !== 'found' && rec.players && !rec.players.includes(kid.id) && k.inUse(rec.players, kid.id);
    function newRound(hider) {
      const rec0 = s.get();
      if (busy(rec0)) return busySay();
      const players = playersFor(kid, here, true, solo);

      if (!players) return waiting(kid);
      const sameTeam = rec0.players && players.length === rec0.players.length && players.every((p) => rec0.players.includes(p));
      const r = { id: uid(), players, hider, animal: pick(ANIMALS), spot: -1, phase: 'hide', guesses: [], by: {}, finds: sameTeam ? rec0.finds || {} : {} };
      if (hider === ROBOT.id) {
        r.spot = Math.floor(Math.random() * N);
        r.phase = 'seek';
      }
      s.reset(r);
    }
    function hint(guesses, spot) {
      const g = guesses.at(-1);
      const d = dist(g, spot);
      if (guesses.length < 2) return d <= 1 ? 'Ooh, very warm!' : 'Not here! Keep looking.';
      const before = dist(guesses.at(-2), spot);
      return d < before ? (d <= 1 ? 'Hot! Really close!' : 'Warmer!') : d > before ? 'Colder!' : 'Not here!';
    }
    function field(rec, { canHide, canSeek, showAnimal }) {
      return `<div class="hide-grid">${Array.from({ length: N }, (_, i) => {
        const looked = (rec.guesses || []).includes(i);
        const here2 = i === rec.spot && (showAnimal || rec.phase === 'found');
        const attr = canHide ? `data-hide="${i}"` : canSeek && !looked ? `data-seek="${i}"` : '';
        return `<button class="hide-bush${looked ? ' looked' : ''}${here2 ? ' found' : ''}" ${attr || 'disabled'}>${here2 ? rec.animal : looked ? '💨' : BUSHES[i % BUSHES.length]}</button>`;
      }).join('')}</div>`;
    }
    function changed(rec) {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.hide-area');
      if (!head) return;
      if (!rec.id) {
        head.innerHTML = '';
        area.innerHTML = `<p class="mem-turn">Who hides first?</p><div class="row"><button class="btn big-btn" data-start>🙈 I'll hide!</button><button class="btn ghost big-btn" data-seekfirst>🔍 I'll look!</button></div>`;
        return;
      }
      const hider = who(rec.hider);
      const seekers = seekersOf(rec);
      const seeker = who(seekers[0]);
      const many = seekers.length > 1;
      const iHide = rec.hider === kid.id;
      const inIt = rec.players.includes(kid.id);
      head.innerHTML =
        chips(rec.players, many ? rec.finds || {} : null) +
        `<span class="mem-turn">${rec.animal} ${rec.guesses?.length ? `${rec.guesses.length} ${rec.guesses.length === 1 ? 'try' : 'tries'}` : ''}</span>` +
        (!inIt && rec.phase !== 'found' ? watchingHTML(rec.players) : '');
      if (rec.phase === 'hide') {
        area.innerHTML = iHide
          ? `<p class="mem-turn">Tap a bush to hide the ${rec.animal}! Don't let ${esc(listNames(seekers) || 'them')} see!</p>${field(rec, { canHide: true })}`
          : `<p class="mem-turn wait">🙈 ${esc(hider?.name || '')} is hiding the ${rec.animal}… no peeking!</p>${field(rec, {})}`;
      } else if (rec.phase === 'seek') {
        area.innerHTML = iHide
          ? `<p class="mem-turn wait">🔍 ${esc(listNames(seekers))} ${many ? 'are' : 'is'} looking for your ${rec.animal}!</p>${field(rec, { showAnimal: true })}`
          : inIt
            ? `<p class="mem-turn">Where's the ${rec.animal}? Tap a bush!${many ? ' Find it first!' : ''}</p>${field(rec, { canSeek: true })}`
            : field(rec, {});
        // Say the hint for the latest guess (on the seekers' iPads; with more seekers, say who looked).
        if (!iHide && inIt && rec.guesses?.length && spoken !== `${rec.id}/${rec.guesses.length}`) {
          spoken = `${rec.id}/${rec.guesses.length}`;
          const by = who(rec.by?.[rec.guesses.length - 1]);
          say(many && by && by.id !== kid.id ? `${by.name} looked. ${hint(rec.guesses, rec.spot)}` : hint(rec.guesses, rec.spot));
        }
        if (seeker?.id === ROBOT.id && robotRound !== `${rec.id}/${rec.guesses?.length || 0}`) {
          robotRound = `${rec.id}/${rec.guesses?.length || 0}`;
          later(robotGuess, 1100);
        }
      } else {
        const n = rec.guesses?.length || 0;
        const finder = who(rec.finder) || seeker;
        area.innerHTML = `<p class="mem-turn">🎉 ${many ? `${esc(finder?.name || '')} found` : 'Found'} the ${rec.animal} in ${n} ${n === 1 ? 'try' : 'tries'}!</p>${field(rec, {})}
          <div class="row">${
            !iHide
              ? `<button class="btn big-btn" data-start>🙈 Now I'll hide!</button>`
              : seeker?.id === ROBOT.id
                ? `<button class="btn big-btn" data-seekfirst>🔍 Now I'll look!</button>`
                : `<button class="btn ghost big-btn" data-start>🙈 Hide again</button><button class="btn ghost big-btn" data-seekfirst>🔍 I'll look</button>`
          }</div>`;
        if (cheered !== rec.id) {
          cheered = rec.id;
          bigCheer(rec.animal);
          say(finder?.id === kid.id ? `You found the ${ANIMAL_NAMES[rec.animal] || 'animal'}!` : `${finder?.name || ''} found it!`);
        }
      }
    }
    function robotGuess() {
      const r = s.get();
      if (r.phase !== 'seek') return;
      const left = [...Array(N).keys()].filter((i) => !(r.guesses || []).includes(i));
      // Head toward the animal a little, so it doesn't take forever.
      const closest = Math.min(...left.map((i) => dist(i, r.spot)));
      const near = left.filter((i) => dist(i, r.spot) === closest);
      const g = Math.random() < 0.55 && near.length ? pick(near) : pick(left); // usually 3 to 6 tries
      guess(g, r, ROBOT.id);
    }
    function guess(i, rec, by = kid.id) {
      if ((rec.guesses || []).includes(i)) return;
      const guesses = [...(rec.guesses || []), i];
      const found = i === rec.spot;
      chime(found ? [783.99, 1046.5] : [440]);
      const mark = { by: { [guesses.length - 1]: by } };
      s.set(found ? { guesses, ...mark, phase: 'found', finder: by, finds: { [by]: (rec.finds?.[by] || 0) + 1 } } : { guesses, ...mark });
    }
    later(() => say("Hide and seek! Who's hiding?"), 200);
    listen((e) => {
      const rec = s.get();
      if (e.target.closest('[data-restart]')) return busy(rec) ? busySay() : s.reset({});
      if (e.target.closest('[data-start]')) return newRound(kid.id);
      if (e.target.closest('[data-seekfirst]')) {
        const players = playersFor(kid, here, true, solo);

        if (!players) return waiting(kid);
        return newRound(pick(players.filter((p) => p !== kid.id)) || ROBOT.id);
      }
      const h2 = e.target.closest('[data-hide]');
      if (h2 && rec.phase === 'hide' && rec.hider === kid.id) {
        chime([660, 880]);
        say('Hidden! Shh!');
        return s.set({ spot: Number(h2.dataset.hide), phase: 'seek' });
      }
      const sk = e.target.closest('[data-seek]');
      if (sk && rec.phase === 'seek' && rec.hider !== kid.id && rec.players?.includes(kid.id)) guess(Number(sk.dataset.seek), rec);
    });
  }
  const ANIMAL_NAMES = { '🐰': 'bunny', '🦊': 'fox', '🐶': 'puppy', '🐱': 'kitty', '🐼': 'panda', '🐸': 'frog', '🦄': 'unicorn', '🐵': 'monkey', '🐯': 'tiger', '🐨': 'koala' };

  /* ---------- Hot potato ---------- */
  function potato(kid, solo = false) {
    const M = mode(kid, solo);
    const { fail, here } = frame(kid, '🥔 Hot potato', `<div class="mem-head"></div><div class="potato-area"></div>`, solo);
    let cheered = null;
    let lastTick = 0;
    let robotAt = null;
    let readyFor = null;
    const s = sync(M, 'potato', fail, changed);

    function start() {
      const r0 = s.get();
      if (!solo && r0.id && !r0.popped && r0.players && !r0.players.includes(kid.id) && k.inUse(r0.players, kid.id)) return busySay();
      const players = playersFor(kid, here, true, solo);

      if (!players) return waiting(kid);
      s.reset({ id: uid(), players, holder: pick(players), explodeAt: Date.now() + 2000 + 8000 + Math.random() * 8000, startAt: Date.now() + 2000, throws: 0, popped: null });
    }
    function changed(rec) {
      const head = app.querySelector('.mem-head');
      const area = app.querySelector('.potato-area');
      if (!head) return;
      if (!rec.id) {
        head.innerHTML = '';
        area.innerHTML = `<p class="mem-turn">Pass the potato before it pops!</p><div class="row"><button class="btn big-btn" data-start>🥔 Start</button></div>`;
        return;
      }
      head.innerHTML =
        chips(rec.players, null, rec.popped ? null : rec.holder) +
        `<span class="mem-turn">🔁 ${rec.throws || 0}</span>` +
        (!rec.popped && !solo && rec.players && !rec.players.includes(kid.id) ? watchingHTML(rec.players) : '');
      if (rec.popped) {
        const p = who(rec.popped);
        area.innerHTML = `<div class="potato-pop">💥</div><p class="mem-turn">Pop! ${esc(p?.avatar || '')} ${p?.id === kid.id ? 'You' : esc(p?.name || '')} got the potato!</p>
          <div class="row"><button class="btn big-btn" data-start>🥔 Again!</button></div>`;
        if (cheered !== rec.id) {
          cheered = rec.id;
          celebrate(pick(['🥔', '🤪', '💥']), 34);
          chime([200, 150, 120]);
          say(p?.id === kid.id ? 'Pop! You got the potato! Ha ha!' : `Pop! ${p?.name || 'Someone'} got the potato!`);
        }
        return;
      }
      if (Date.now() < rec.startAt) {
        area.innerHTML = `<p class="mem-turn">Get ready…</p>`;
        return;
      }
      const mine = rec.holder === kid.id;
      area.innerHTML = mine
        ? `<button class="potato-btn" data-throw aria-label="Throw the potato">🥔</button><p class="mem-turn">Quick! Tap to throw it!</p>`
        : `<p class="mem-turn wait">🥔 ${esc(who(rec.holder)?.avatar || '')} ${esc(who(rec.holder)?.name || '')} has the potato!</p>`;
      if (rec.holder === ROBOT.id && robotAt !== `${rec.id}/${rec.throws}`) {
        robotAt = `${rec.id}/${rec.throws}`;
        later(() => {
          const r = s.get();
          if (r.holder === ROBOT.id && !r.popped) throwIt(r, ROBOT.id);
        }, 700 + Math.random() * 900);
      }
    }
    function throwIt(rec, from) {
      chime([880, 660]);
      s.set({ holder: nextOf(rec.players, from), throws: (rec.throws || 0) + 1 });
    }
    // Ticking that speeds up as the pop gets closer, and the pop itself.
    every(() => {
      const rec = s.get();
      if (!rec.id || rec.popped) return;
      const now = Date.now();
      if (now < rec.startAt) return;
      if (readyFor !== rec.id) {
        readyFor = rec.id; // "get ready" just ended
        changed(rec);
      }
      const left = rec.explodeAt - now;
      const gap = Math.max(140, Math.min(700, left / 8));
      if (now - lastTick > gap && rec.holder === kid.id) {
        lastTick = now;
        chime([1200]);
      }
      // The holder's iPad pops it (or the other iPad, if the holder has gone quiet).
      const mineToPop = rec.holder === kid.id || (rec.holder === ROBOT.id && rec.players[0] === kid.id);
      if (left <= 0 && (mineToPop || left < -1500)) s.set({ popped: rec.holder });
    }, 100);
    later(() => say('Hot potato! Throw it before it pops!'), 200);
    listen((e) => {
      const rec = s.get();
      if (e.target.closest('[data-start]')) return start();
      const t = e.target.closest('[data-throw]');
      if (t && rec.holder === kid.id && !rec.popped) {
        t.classList.add('thrown');
        throwIt(rec, kid.id);
      }
    });
  }

  /* ---------- Build a tower ---------- */
  function tower(kid, solo = false) {
    const M = mode(kid, solo);
    const { fail, here } = frame(
      kid,
      '🧱 Build a tower',
      `<div class="mem-head"></div>${RESTART}
      <div class="tower-wrap"><svg class="tower-svg" viewBox="0 0 100 140" preserveAspectRatio="xMidYMax meet"></svg></div>
      <div class="row tower-buttons"></div>`,
      solo
    );
    const BH = 8; // block height
    const s = sync(M, 'tower', fail, changed);
    let teamBest = 0;
    let cheered = null;
    let saidTurn = null;
    let recordGame = null;
    let raf = 0;
    const t0 = performance.now();
    if (!solo) onCleanup(live.watch('towerbest', (b) => ((teamBest = b?.height || 0), changed(s.get())), fail));
    onCleanup(() => cancelAnimationFrame(raf));

    const alone = (rec) => (rec.players || []).length < 2;
    const best = (rec) => (alone(rec) ? soloBest(kid.id, 'tower') : teamBest);
    const height = (rec) => Math.max(0, (rec.blocks || []).length - 1);
    // The swinging block's position: back and forth, a little faster as the tower grows.
    const swingX = (rec, w) => {
      const speed = 1.3 + Math.min(height(rec), 20) * 0.09;
      return ((Math.sin(((performance.now() - t0) / 1000) * speed) + 1) / 2) * (100 - w);
    };
    function start() {
      const r0 = s.get();
      if (!solo && r0.id && !r0.over && r0.players && !r0.players.includes(kid.id) && k.inUse(r0.players, kid.id)) return busySay();
      const players = playersFor(kid, here, false, solo);

      if (!players) return waiting(kid);
      s.reset({ id: uid(), players, turn: kid.id, blocks: [{ x: 20, w: 60, k: '' }], over: false });
    }
    function draw() {
      const rec = s.get();
      const svg = app.querySelector('.tower-svg');
      if (!svg) return;
      const blocks = rec.blocks || [];
      const shift = Math.max(0, blocks.length - 11) * BH; // scroll up as it grows
      const y = (i) => 132 - i * BH + shift;
      let out = `<rect x="0" y="${132 + BH + shift}" width="100" height="40" fill="#86efac"/>`;
      blocks.forEach((b, i) => {
        const c = who(b.k)?.color || '#a8a29e';
        out += `<rect x="${b.x}" y="${y(i)}" width="${b.w}" height="${BH - 0.6}" rx="1.5" fill="${c}" stroke="#fff" stroke-width="0.5"/>`;
      });
      if (rec.id && !rec.over && rec.turn === kid.id) {
        const top = blocks.at(-1);
        out += `<rect x="${swingX(rec, top.w).toFixed(2)}" y="${y(blocks.length) - 14}" width="${top.w}" height="${BH - 0.6}" rx="1.5" fill="${kid.color}" opacity="0.9"/>`;
      }
      if (rec.over && rec.fell) out += `<rect class="tower-fall" x="${rec.fell.x}" y="${y(blocks.length)}" width="${rec.fell.w}" height="${BH - 0.6}" rx="1.5" fill="${who(rec.fell.k)?.color || '#999'}"/>`;
      svg.innerHTML = out;
    }
    function loop() {
      draw();
      raf = requestAnimationFrame(loop);
    }
    function changed(rec) {
      const head = app.querySelector('.mem-head');
      const btns = app.querySelector('.tower-buttons');
      if (!head) return;
      const b = best(rec);
      head.innerHTML =
        (rec.id ? chips(rec.players, null, rec.over ? null : rec.turn) : '') +
        `<span class="mem-turn">🧱 ${height(rec)}${b ? ` · 🏆 ${b}` : ''}</span>` +
        (rec.id && !rec.over && !solo && rec.players && !rec.players.includes(kid.id) ? watchingHTML(rec.players) : '');
      if (!rec.id) btns.innerHTML = `<button class="btn big-btn" data-start>🧱 Start building</button>`;
      else if (rec.over) btns.innerHTML = `<p class="mem-turn">${recordGame === rec.id ? '🎉 New record! ' : ''}${height(rec)} blocks high!</p><button class="btn big-btn" data-start>🔁 Build again</button>`;
      else if (rec.turn === kid.id) btns.innerHTML = `<button class="btn go big-btn drop-btn" data-drop>⬇️ DROP!</button>`;
      else btns.innerHTML = `<p class="mem-turn wait">${turnText(kid, rec.turn)}</p>`;
      if (rec.id && !rec.over && rec.turn === kid.id && !alone(rec) && saidTurn !== `${rec.id}/${height(rec)}`) {
        saidTurn = `${rec.id}/${height(rec)}`;
        say('Your turn!');
      }
      if (rec.over && cheered !== rec.id) {
        cheered = rec.id;
        const h = height(rec);
        if ((rec.players || [kid.id]).includes(kid.id)) k.report?.(kid, 'tower', h); // this week's challenge
        const prev = best(rec);
        if (h > prev) {
          if (alone(rec)) saveSoloBest(kid.id, 'tower', h);
          else live.update('towerbest', { height: h }).catch(fail);
          recordGame = rec.id;
          bigCheer('🧱');
          say(`Crash! ${h} blocks! A new record!`);
          changed(rec);
        } else say(`Crash! ${h} blocks high!`);
      }
    }
    later(() => say('Build a tower! Drop the block on top.'), 200);
    raf = requestAnimationFrame(loop);
    listen((e) => {
      if (e.target.closest('[data-start]') || e.target.closest('[data-restart]')) return start();
      if (!e.target.closest('[data-drop]')) return;
      const rec = s.get();
      if (!rec.id || rec.over || rec.turn !== kid.id) return;
      const top = rec.blocks.at(-1);
      let x = swingX(rec, top.w);
      if (Math.abs(x - top.x) < 2.5) x = top.x; // close enough: a perfect drop
      const left = Math.max(x, top.x);
      const right = Math.min(x + top.w, top.x + top.w);
      if (right - left < 1.5) {
        chime([300, 200]);
        return s.set({ over: true, fell: { x, w: top.w, k: kid.id } });
      }
      chime(x === top.x ? [880, 1174.66] : [620 + rec.blocks.length * 15]);
      if (x === top.x) say('Perfect!');
      const blocks = [...rec.blocks, { x: Number(left.toFixed(2)), w: Number((right - left).toFixed(2)), k: kid.id }];
      s.set({ blocks, turn: nextOf(rec.players, kid.id) });
    });
  }

  /* ---------- Simon says ---------- */
  function simon(kid, solo = false) {
    const M = mode(kid, solo);
    const { fail, here } = frame(kid, '🚦 Simon says', `<div class="mem-head"></div><div class="simon-area"></div><div class="row simon-buttons"></div>`, solo);
    const STEP = 850; // ms per flash in the pattern
    const s = sync(M, 'simon', fail, changed);
    let teamBest = 0;
    let lit = -1;
    let litUntil = 0;
    let shown = null;
    let seenInput = 0;
    let cheered = null;
    let saidGo = null;
    if (!solo) onCleanup(live.watch('simonbest', (b) => ((teamBest = b?.score || 0), changed(s.get())), fail));

    const alone = (rec) => (rec.players || []).length < 2;
    const best = (rec) => (alone(rec) ? soloBest(kid.id, 'simon') : teamBest);
    // In a pair, the first player has red and blue, the second green and yellow. With three, the first
    // player has two pads and the others one each; with four, one each. Someone watching has none.
    const myPads = (rec) => {
      if (alone(rec)) return [0, 1, 2, 3];
      const n = rec.players.length;
      const i = rec.players.indexOf(kid.id);
      if (i < 0) return [];
      if (n === 2) return i === 0 ? [0, 1] : [2, 3];
      return [0, 1, 2, 3].filter((p) => (p < n ? p : p - n) === i);
    };
    const score = (rec) => Math.max(0, (rec.seq || []).length - 1);
    const inputOpen = (rec) => rec.id && !rec.fail && Date.now() >= rec.startAt + rec.seq.length * STEP;
    function start() {
      const r0 = s.get();
      if (!solo && r0.id && !r0.fail && r0.players && !r0.players.includes(kid.id) && k.inUse(r0.players, kid.id)) return busySay();
      const players = playersFor(kid, here, false, solo);

      if (!players) return waiting(kid);
      s.reset({ id: uid(), players, seq: [Math.floor(Math.random() * 4)], startAt: Date.now() + 1500, input: [], fail: false });
    }
    function flash(p, ms = 450) {
      lit = p;
      litUntil = Date.now() + ms;
      chime([PADS[p].tone]);
      paintPads();
    }
    function paintPads() {
      const area = app.querySelector('.simon-area');
      const rec = s.get();
      if (!area || !rec.id) return;
      const mine = myPads(rec);
      const on = Date.now() < litUntil ? lit : -1;
      area.innerHTML = `<div class="simon-pads${alone(rec) ? ' all' : ''}">${PADS.map((p, i) =>
        `<button class="simon-pad${mine.includes(i) ? ' mine' : ' theirs'}${on === i ? ' lit' : ''}" ${mine.includes(i) ? `data-pad="${i}"` : 'disabled'} style="--pad:${p.color}">${p.emoji}</button>`
      ).join('')}</div>`;
    }
    function changed(rec) {
      const head = app.querySelector('.mem-head');
      const btns = app.querySelector('.simon-buttons');
      if (!head) return;
      const b = best(rec);
      head.innerHTML =
        (rec.id ? chips(rec.players) : '') +
        `<span class="mem-turn">⭐ ${score(rec)}${b ? ` · 🏆 ${b}` : ''}</span>` +
        (rec.id && !rec.fail && !solo && rec.players && !rec.players.includes(kid.id) ? watchingHTML(rec.players) : '');
      if (!rec.id) {
        app.querySelector('.simon-area').innerHTML = `<p class="mem-turn">Watch the pattern, then copy it!</p>`;
        btns.innerHTML = `<button class="btn big-btn" data-start>🚦 Start</button>`;
        return;
      }
      // Light the pad the other iPad just tapped.
      const input = rec.input || [];
      if (input.length > seenInput && input.length) flash(input.at(-1), 300);
      seenInput = input.length;
      if (rec.fail) {
        btns.innerHTML = `<p class="mem-turn">Oops! You remembered ${score(rec)}!</p><button class="btn big-btn" data-start>🔁 Again</button>`;
        if (cheered !== rec.id) {
          cheered = rec.id;
          const sc = score(rec);
          if (sc > best(rec)) {
            if (alone(rec)) saveSoloBest(kid.id, 'simon', sc);
            else live.update('simonbest', { score: sc }).catch(fail);
            bigCheer('🚦');
            say(`Oops! But you remembered ${sc}! A new record!`);
          } else say(`Oops! You remembered ${sc}!`);
        }
      } else btns.innerHTML = '';
      paintPads();
    }
    // Play the pattern on both iPads at the same moments, then open for tapping.
    every(() => {
      const rec = s.get();
      if (!rec.id || rec.fail) return;
      const now = Date.now();
      const i = Math.floor((now - rec.startAt) / STEP);
      if (i >= 0 && i < rec.seq.length && shown !== `${rec.id}/${rec.seq.length}/${i}`) {
        shown = `${rec.id}/${rec.seq.length}/${i}`;
        if (i === 0) say('Watch!');
        flash(rec.seq[i]);
      }
      if (inputOpen(rec) && saidGo !== `${rec.id}/${rec.seq.length}`) {
        saidGo = `${rec.id}/${rec.seq.length}`;
        later(() => say(alone(rec) ? 'Your turn!' : 'Your turn! Work together!'), 500);
      }
      if (lit >= 0 && now >= litUntil) {
        lit = -1;
        paintPads();
      }
    }, 50);
    later(() => say('Simon says! Watch, then copy.'), 200);
    listen((e) => {
      if (e.target.closest('[data-start]')) return start();
      const pad = e.target.closest('[data-pad]');
      const rec = s.get();
      if (!pad || !inputOpen(rec)) return;
      const p = Number(pad.dataset.pad);
      const input = [...(rec.input || []), p];
      seenInput = input.length;
      flash(p, 300);
      if (rec.seq[input.length - 1] !== p) return s.set({ input, fail: true });
      if (input.length === rec.seq.length) {
        chime([783.99, 1046.5]);
        return s.set({ input: [], seq: [...rec.seq, Math.floor(Math.random() * 4)], startAt: Date.now() + 1300 });
      }
      s.set({ input });
    });
  }

  return {
    ttt,
    copy,
    hide,
    potato,
    tower,
    simon,
    soloTtt: (kid) => ttt(kid, true),
    soloCopy: (kid) => copy(kid, true),
    soloHide: (kid) => hide(kid, true),
    soloPotato: (kid) => potato(kid, true),
    soloTower: (kid) => tower(kid, true),
    soloSimon: (kid) => simon(kid, true),
  };
}
