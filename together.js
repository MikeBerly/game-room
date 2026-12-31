/*
 * together.js — games for two or more kids, each on their own iPad (from the 🤝 Play together menu):
 *
 *   Memory match    take turns flipping cards; a match scores and goes again
 *   Find the match  two picture cards share exactly one picture; first to tap it scores
 *   Pass the ball   the ball goes round the circle: each player hits it on to the next one's screen
 *   (Draw & guess is in drawing.js; Four in a row and Treasure Island are in together3.js.)
 *
 * Each game keeps its shared state in one live record (store.live, see store.js), which every device
 * watches. Only the device whose turn it is (or that has the ball) changes the record, so they never
 * fight over it. Each game is played by a group picked on the "Who's playing?" screen (games.js): the
 * group has its own copy of the record, and the games here see only its players (k.others). Everyone in
 * the group who is on the game's screen plays; someone who arrives mid-game watches and joins the next
 * one. With nobody around, each game also works alone.
 */


const PICS = [
  '🐶', '🐱', '🦊', '🐸', '🐵', '🦁', '🐯', '🐷', '🐰', '🐻', '🐼', '🦄', '🐙', '🦋', '🐞', '🐢',
  '🦖', '🚀', '🌈', '⭐', '🍦', '🍕', '🎈', '⚽', '🍓', '🚗', '🌻', '🐳', '🍩', '🎸',
];

// A random number generator both iPads can repeat from the same seed.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffleWith(arr, r) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Single-player games keep their record in memory on this iPad, one per kid, so they never mix
// with a sibling's game. Same interface as store.live.
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const merge = (a, b) => {
  const out = { ...a };
  for (const [key, v] of Object.entries(b)) out[key] = isObj(v) && isObj(a[key]) ? merge(a[key], v) : v;
  return out;
};
const soloRecords = {};
const soloSubs = {};
const soloEmit = (name) => soloSubs[name]?.forEach((cb) => cb(soloRecords[name] || {}));
const soloLive = {
  watch(name, cb) {
    (soloSubs[name] ||= new Set()).add(cb);
    setTimeout(() => cb(soloRecords[name] || {}), 0);
    return () => soloSubs[name].delete(cb);
  },
  async update(name, fields) {
    soloRecords[name] = merge(soloRecords[name] || {}, fields);
    soloEmit(name);
  },
  async reset(name, rec) {
    soloRecords[name] = rec;
    soloEmit(name);
  },
};

export function togetherGames(k) {
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup, shuffle } = k;

  // The page frame, plus the "who's here" row kept up to date.
  function frame(kid, title, body, solo = false) {
    if (solo) {
      app.innerHTML = k.soloShell(kid, title, body);
      return { fail: () => {}, here: () => ({}) };
    }
    app.innerHTML = k.shell(kid, title, `<div class="together-status"></div><div class="pals"></div><div class="ask-row"></div>${body}`);
    const fail = k.failFor(kid);
    const game = k.gameNow();
    let here = {}; // friends in THIS game (they count as partners)
    let hereAll = {}; // friends anywhere on a Together screen (shown in the row)
    let asked = 0; // when this kid last asked
    const askNames = (list) => namesOf(list.map((o) => o.name));
    const paint = () => {
      const box = app.querySelector('.pals');
      if (box) box.innerHTML = k.friendsHTML(kid, hereAll);
      paintAsk();
    };
    // "📣 Ask Max to play": friends who aren't in this game get a Join / Not now pop-up.
    const answers = {};
    // Friends not in this game, who haven't just been asked to it.
    const askable = (now) => {
      const inv = k.invites();
      return k.others(kid).filter((o) => {
        if (here[o.id] && now - here[o.id] < k.PRESENCE_MS) return false;
        const i = inv[o.id];
        return !(i && i.from === kid.id && i.game === game && !i.answer && now - i.at < 3 * 60000);
      });
    };
    function paintAsk() {
      const row = app.querySelector('.ask-row');
      if (!row) return;
      const now = Date.now();
      const away = askable(now);
      const inv = k.invites();
      const lines = [];
      for (const o of k.others(kid)) {
        const i = inv[o.id];
        if (!i || i.from !== kid.id || i.game !== game || now - i.at > 3 * 60000) continue;
        if (answers[o.id] !== (i.answer || 'wait')) {
          answers[o.id] = i.answer || 'wait';
          if (i.answer === 'yes') say(`${o.name} is coming!`);
          if (i.answer === 'no') say(`${o.name} can't play right now.`);
        }
        lines.push(i.answer === 'yes' ? `👍 ${esc(o.name)} is coming!` : i.answer === 'no' ? `🙅 ${esc(o.name)} can't play now` : `⏳ Asking ${esc(o.name)}…`);
      }
      const canAsk = away.length && now - asked > 20000;
      row.innerHTML =
        (canAsk ? `<button class="btn ghost small" data-ask>📣 Ask ${esc(askNames(away))} to play</button>` : '') +
        (lines.length ? `<span class="ask-answers">${lines.join(' · ')}</span>` : '');
    }
    k.presence(kid, fail);
    onCleanup(live.watch('here', (h) => ((hereAll = k.freshHere(h)), (here = k.freshHere(h, game)), paint()), fail));
    listen((e) => {
      if (!e.target.closest('[data-ask]')) return;
      const now = Date.now();
      const away = askable(now);
      if (!away.length) return;
      asked = now;
      k.invite(kid, away.map((o) => o.id), game).catch(fail);
      say(`Asking ${askNames(away)}!`);
      paintAsk();
    });
    // This iPad can't hear the other iPads at all: say so plainly.
    const offline = () =>
      fail({ code: 'not connected', message: "This iPad isn't receiving anything from the other iPads. A grown-up can check ⚙️ Settings → Syncing." });
    if (k.syncProblem()) offline();
    window.addEventListener('sync-offline', offline);
    onCleanup(() => window.removeEventListener('sync-offline', offline));
    // "Start anyway" in the waiting message: trust that the sibling is there.
    listen((e) => {
      if (!e.target.closest('[data-force]')) return;
      k.force();
      const box = app.querySelector('.together-status');
      if (box) box.innerHTML = `<p class="backup-status">👍 OK! Tap the start button again.</p>`;
      say('OK! Tap start again.');
    });
    every(paint, 2000);
    return { fail, here: () => here };
  }
  // The sibling seen most recently on a Together screen, if any.
  function partnerOf(kid, here) {
    const now = Date.now();
    return (
      k
        .others(kid)
        .filter((o) => here[o.id] && now - here[o.id] < k.PRESENCE_MS)
        .sort((a, b) => here[b.id] - here[a.id])[0] || (k.forced() ? k.others(kid)[0] || null : null)
    );
  }
  // Everyone else seen recently on a Together screen (after "Start anyway": everyone), in a steady order.
  function partnersOf(kid, here) {
    const now = Date.now();
    const all = k.others(kid);
    const fresh = all.filter((o) => here[o.id] && now - here[o.id] < k.PRESENCE_MS);
    return fresh.length ? fresh : k.forced() ? all : [];
  }
  // "Ellis", "Ellis and Max", "Shae, Ellis and Max"
  const namesOf = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] || '');
  const othersNames = (kid) => namesOf(k.others(kid).map((o) => o.name)) || 'your friends';
  const allOf = (n) => (n > 2 ? 'everyone' : 'both of you');
  const cheerScores = (players, scores) => {
    if (players.length < 2) return 'All matched! Great job!';
    const sc = (p) => scores?.[p.id] || 0;
    const top = Math.max(...players.map(sc));
    const winners = players.filter((p) => sc(p) === top);
    if (winners.length === players.length) return `It's a tie! Great playing, ${allOf(players.length)}!`;
    if (winners.length > 1) return `It's a tie between ${namesOf(winners.map((p) => p.name))}! Great playing, ${allOf(players.length)}!`;
    return `${winners[0].name} wins! Great playing, ${allOf(players.length)}!`;
  };
  // Shown to someone who opens a game that others are in the middle of.
  const watchingHTML = (ids) =>
    `<p class="mem-turn watching">👀 ${esc(namesOf(ids.map(kidById).filter(Boolean).map((p) => p.name)))} ${ids.length > 1 ? 'are' : 'is'} playing. You can join the next game!</p>`;
  const busySay = () => say('Wait for this game to finish, then you can join!');

  /* ---------- Memory match ---------- */
  function memory(kid, solo = false) {
    const L = solo ? soloLive : live; // alone: a private game on this iPad; together: shared with the sibling
    const NAME = solo ? `memory-${kid.id}` : 'memory';
    const { fail, here } = frame(
      kid,
      '🃏 Memory match',
      `<div class="mem-head"></div>
      <div class="mem-grid"></div>
      <div class="row"><button class="btn ghost" data-new="6">🔁 12 cards</button><button class="btn ghost" data-new="12">🔁 24 cards</button></div>`,
      solo
    );
    let rec = {};
    let saidTurn = null;
    let cheered = null;
    let missSeen = null;
    let missUntil = 0; // a missed pair stays face up until then (or until the next player taps)

    const watching = () => !solo && rec.cards && !isDone() && rec.players && !rec.players.includes(kid.id) && k.inUse(rec.players, kid.id);
    function newGame(pairs) {
      if (watching()) return busySay();
      const faces = shuffle(PICS).slice(0, pairs);
      L
        .reset(NAME, {
          id: uid(),
          cards: shuffle([...faces, ...faces]),
          players: solo ? [kid.id] : [kid.id, ...partnersOf(kid, here()).map((o) => o.id)],
          turn: kid.id,
          flipped: [],
          matched: {},
          scores: {},
        })
        .catch(fail);
    }
    const players = () => (rec.players || []).map(kidById).filter(Boolean);
    const isDone = () => rec.cards && Object.keys(rec.matched || {}).length >= rec.cards.length;
    const missShowing = () => rec.miss && Date.now() < missUntil && !(rec.flipped || []).length ? rec.miss.cards : [];

    function draw() {
      const head = app.querySelector('.mem-head');
      const grid = app.querySelector('.mem-grid');
      if (!head) return;
      if (!rec.cards) {
        head.innerHTML = '<p class="mem-turn">Pick a game to start!</p>';
        grid.innerHTML = '';
        return;
      }
      const turnKid = kidById(rec.turn);
      head.innerHTML =
        players()
          .map((p) => `<span class="mem-score${p.id === rec.turn && !isDone() ? ' on' : ''}" style="--kid:${p.color}">${esc(p.avatar)} <b>${rec.scores?.[p.id] || 0}</b></span>`)
          .join('') +
        (solo
          ? `<span class="mem-turn">${isDone() ? '🎉 All matched!' : ''} 🔁 ${rec.tries || 0} ${rec.tries === 1 ? 'try' : 'tries'}</span>`
          : `<span class="mem-turn">${isDone() ? '🎉 All matched!' : turnKid ? `${esc(turnKid.avatar)} ${turnKid.id === kid.id ? 'Your' : `${esc(turnKid.name)}'s`} turn` : ''}</span>`) +
        (watching() ? watchingHTML(rec.players) : '');
      const missed = missShowing();
      grid.className = `mem-grid g${rec.cards.length}`;
      grid.innerHTML = rec.cards
        .map((face, i) => {
          const owner = kidById(rec.matched?.[i]);
          const up = owner || (rec.flipped || []).includes(i) || missed.includes(i);
          return `<button class="mem-card${up ? ' up' : ''}${owner ? ' matched' : ''}${missed.includes(i) ? ' missed' : ''}" data-card="${i}"${owner ? ` style="--kid:${owner.color}"` : ''}><span>${up ? face : '❓'}</span></button>`;
        })
        .join('');
    }

    function changed() {
      if (rec.miss?.id && rec.miss.id !== missSeen) {
        missSeen = rec.miss.id;
        missUntil = Date.now() + 1400;
        later(draw, 1450);
      }
      draw();
      if (!rec.cards) return;
      if (isDone()) {
        if (cheered !== rec.id) {
          cheered = rec.id;
          k.won?.();
          celebrate('🃏', 26);
          chime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
          say(solo ? `You found them all in ${rec.tries || 0} tries! Great job, ${kid.name}!` : cheerScores(players(), rec.scores));
        }
      } else if (rec.turn === kid.id && (rec.players || []).length > 1 && saidTurn !== `${rec.id}/${rec.miss?.id || ''}`) {
        saidTurn = `${rec.id}/${rec.miss?.id || ''}`;
        if (rec.miss) say(`Your turn, ${kid.name}!`);
      }
    }
    onCleanup(L.watch(NAME, (r) => ((rec = r || {}), changed()), fail));
    changed(); // show the start screen straight away (also if sync can't connect)
    later(() => say('Memory match! Find the pairs.'), 200);

    listen((e) => {
      const n = e.target.closest('[data-new]');
      if (n) return newGame(Number(n.dataset.new));
      const c = e.target.closest('[data-card]');
      if (!c || !rec.cards || isDone()) return;
      const i = Number(c.dataset.card);
      if (watching()) return busySay();
      if (rec.turn !== kid.id) {
        const t = kidById(rec.turn);
        return say(t ? `It's ${t.name}'s turn!` : 'Wait for your turn!');
      }
      const flipped = rec.flipped || [];
      if (rec.matched?.[i] || flipped.includes(i) || flipped.length >= 2) return;
      const now = [...flipped, i];
      let change;
      if (now.length < 2) {
        change = { flipped: now };
      } else {
        // The second card settles the turn straight away, in one write, so the other iPad can go at once.
        const [a, b] = now;
        const tries = solo ? { tries: (rec.tries || 0) + 1 } : {};
        if (rec.cards[a] === rec.cards[b]) {
          chime([659.25, 880, 1046.5]);
          say(pickPraise());
          change = { ...tries, flipped: [], matched: { [a]: kid.id, [b]: kid.id }, scores: { [kid.id]: (rec.scores?.[kid.id] || 0) + 1 } };
        } else {
          const ps = rec.players || [kid.id];
          change = { ...tries, flipped: [], turn: ps[(ps.indexOf(kid.id) + 1) % ps.length], miss: { cards: [a, b], id: uid() } };
        }
      }
      // Show it on this iPad right away; the shared record catches up.
      rec = { ...rec, ...change, matched: { ...rec.matched, ...(change.matched || {}) }, scores: { ...rec.scores, ...(change.scores || {}) } };
      changed();
      L.update(NAME, change).catch(fail);
    });
  }
  const pickPraise = () => ['A match!', 'You found a pair!', 'Great memory!'][Math.floor(Math.random() * 3)];

  /* ---------- Find the match ---------- */
  const ring = (n, r, turn = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + turn) / n) * 2 * Math.PI - Math.PI / 2;
      return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
    });
  const SLOTS = {
    4: [[28, 30], [72, 30], [30, 72], [70, 70]],
    6: [[50, 17], [21, 38], [79, 38], [28, 76], [72, 76], [50, 52]],
    8: [[50, 50], ...ring(7, 34)],
    10: [...ring(3, 15, 0.5), ...ring(7, 36)],
    12: [...ring(4, 17, 0.5), ...ring(8, 37)],
  };
  const PIC_SCALE = { 4: 1, 6: 0.88, 8: 0.7, 10: 0.58, 12: 0.5 }; // more pictures per card means smaller pictures
  const LEVELS = [
    [4, '🙂 Easy'],
    [6, '😃 Medium'],
    [8, '🤩 Hard'],
    [10, '🔥 Super hard'],
    [12, '🤯 Expert'],
  ];
  function spotCards(rec, round) {
    const r = seeded((rec.seed || 1) * 31 + round);
    const size = SLOTS[rec.size] ? rec.size : 4;
    const pool = shuffleWith(PICS, r);
    const common = pool[0];
    const layout = (pics) =>
      shuffleWith(pics, r).map((p, i) => ({
        p,
        x: SLOTS[size][i][0] + (r() * 8 - 4) * (size >= 10 ? 0.4 : 1),
        y: SLOTS[size][i][1] + (r() * 8 - 4) * (size >= 10 ? 0.4 : 1),
        s: (0.8 + r() * 0.45) * PIC_SCALE[size],
        rot: Math.round((r() * 70 - 35) * (size >= 10 ? 2.4 : 1)), // the hardest levels spin pictures right round
      }));
    return { common, a: layout([common, ...pool.slice(1, size)]), b: layout([common, ...pool.slice(size, size * 2 - 1)]) };
  }

  function spot(kid, solo = false) {
    const L = solo ? soloLive : live;
    const NAME = solo ? `spot-${kid.id}` : 'spot';
    const { fail, here } = frame(kid, '👀 Find the match', `<div class="spot-head"></div><div class="spot-area"></div>`, solo);
    let rec = {};
    let frozenUntil = 0;
    let lastRound = null;
    let cheered = null;

    // Everyone here when the game starts is in it (more players: a few more rounds, so everyone gets some).
    const watching = () => !solo && rec.id && !finished() && rec.players && !rec.players.includes(kid.id) && k.inUse(rec.players, kid.id);
    const newGame = (size) => {
      if (watching()) return busySay();
      const players = solo ? [kid.id] : [kid.id, ...partnersOf(kid, here()).map((o) => o.id)];
      L.reset(NAME, { id: uid(), seed: Math.floor(Math.random() * 1e9), size, round: 0, target: players.length > 2 ? 15 : 10, players, claims: {} }).catch(fail);
    };
    const scores = () => {
      const s = {};
      for (const id of Object.values(rec.claims || {})) s[id] = (s[id] || 0) + 1;
      return s;
    };
    const finished = () => rec.id && rec.round >= rec.target;

    function draw() {
      const head = app.querySelector('.spot-head');
      const area = app.querySelector('.spot-area');
      if (!head) return;
      const startButtons = `<div class="row">${LEVELS.map(([n, label], i) => `<button class="btn${i ? ' ghost' : ''} big-btn" data-size="${n}">${label}</button>`).join('')}</div>`;
      if (!rec.id) {
        head.innerHTML = '<p class="mem-turn">Pick a game!</p>';
        area.innerHTML = startButtons;
        return;
      }
      const s = scores();
      // the players of this game (older games without a list: me plus anyone who has scored)
      const ids = solo ? [kid.id] : rec.players || [...new Set([kid.id, ...Object.keys(s)])];
      head.innerHTML =
        ids
          .map(kidById)
          .filter(Boolean)
          .map((p) => `<span class="mem-score" style="--kid:${p.color}">${esc(p.avatar)} <b>${s[p.id] || 0}</b></span>`)
          .join('') + `<span class="mem-turn">${finished() ? '🎉' : `${Math.min(rec.round + 1, rec.target)} / ${rec.target}`}</span>` +
        (watching() ? watchingHTML(rec.players) : '');
      if (finished()) {
        area.innerHTML = `<div class="fun-finish"><div class="fun-star">🏆</div>${startButtons}</div>`;
        return;
      }
      const { a, b } = spotCards(rec, rec.round);
      const card = (pics) =>
        `<div class="spot-card">${pics
          .map(({ p, x, y, s: sc, rot }) => `<button class="spot-pic" data-pic="${p}" style="left:${x}%;top:${y}%;transform:translate(-50%,-50%) rotate(${rot}deg) scale(${sc.toFixed(2)})">${p}</button>`)
          .join('')}</div>`;
      area.innerHTML = `<div class="spot-cards${Date.now() < frozenUntil ? ' frozen' : ''}">${card(a)}${card(b)}</div>`;
    }

    onCleanup(
      L.watch(NAME,
        (r) => {
          const prev = rec;
          rec = r || {};
          // Say who found the last one.
          if (rec.id && prev.id === rec.id && lastRound !== null && rec.round > lastRound) {
            const who = kidById(rec.claims?.[lastRound]);
            if (who && who.id !== kid.id) say(`${who.name} found it!`);
          }
          lastRound = rec.round ?? null;
          draw();
          if (finished() && cheered !== rec.id) {
            cheered = rec.id;
            k.won?.();
            celebrate('🏆', 26);
            chime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
            const s = scores();
            const ps = (rec.players || Object.keys(s)).map(kidById).filter(Boolean);
            say(solo ? `You found all ${rec.target}! Great job, ${kid.name}!` : cheerScores(ps.length > 1 ? ps : [kid], s));
          }
        },
        fail
      )
    );
    draw(); // show the start screen straight away (also if sync can't connect)
    later(() => say('Find the picture that is on both cards!'), 200);

    listen((e) => {
      const size = e.target.closest('[data-size]');
      if (size) return newGame(Number(size.dataset.size));
      const pic = e.target.closest('[data-pic]');
      if (!pic || !rec.id || finished() || Date.now() < frozenUntil) return;
      if (watching()) return busySay();
      const { common } = spotCards(rec, rec.round);
      if (pic.dataset.pic === common) {
        if (rec.claims?.[rec.round]) return;
        chime([659.25, 880, 1046.5]);
        say('Got it!');
        L.update(NAME, { round: rec.round + 1, claims: { [rec.round]: kid.id } }).catch(fail);
      } else {
        // A wrong tap pauses this player for a moment, so guessing doesn't pay.
        frozenUntil = Date.now() + 1200;
        pic.classList.add('shake');
        app.querySelector('.spot-cards')?.classList.add('frozen');
        later(() => app.querySelector('.spot-cards')?.classList.remove('frozen'), 1200);
        say('Oops! Look again.');
      }
    });
  }

  /* ---------- Pass the ball ---------- */
  // Everyone plays on their own iPad, from anywhere. The ball drops in from the top of your screen; bounce
  // it back up with your paddle and it flies off to the next player in the circle. The team counts its
  // passes: a miss ends the rally (no one loses), and whoever missed serves the next one. Alone, the ball
  // just comes back to you.
  // Live record `passball`: { players: [ids], ball: { id, owner, seq, x, vx, speed, rally, at, serve } },
  // plus `passbest` { rally } for the team record.
  function pong(kid) {
    const { fail, here } = frame(
      kid,
      '🏓 Pass the ball',
      `<div class="pong-head"></div>
      <div class="pong-wrap">
        <canvas class="pong-canvas"></canvas>
        <div class="pong-over"></div>
      </div>`
    );
    const canvas = app.querySelector('.pong-canvas');
    const ctx2d = canvas.getContext('2d');
    const NAME = 'passball';
    let rec = {};
    let best = 0;
    let ball = null; // { x, y, vx, vy } while the ball is on this screen (0..1 across and down)
    let incoming = null; // { x, until }: the ball is about to drop in here
    let lastSeq = null;
    let paddle = 0.5;
    let raf = 0;
    let saidMiss = null;
    const PADDLE_W = 0.3;
    const PADDLE_Y = 0.9;
    const R = 0.04; // ball radius, as a share of the height
    const START = 0.55; // screen heights per second: slow and friendly
    const MAX = 1.35;

    const fresh = (id) => id === kid.id || (here()[id] && Date.now() - here()[id] < k.PRESENCE_MS) || k.forced();
    const circle = () => (rec.players || []).filter((id) => kidById(id));
    // The next player round the circle who is still here (or me, if nobody else is).
    function nextAfter(id) {
      const ps = circle();
      if (!ps.includes(id)) return kid.id;
      for (let i = 1; i <= ps.length; i++) {
        const n = ps[(ps.indexOf(id) + i) % ps.length];
        if (fresh(n)) return n;
      }
      return kid.id;
    }
    const b = () => rec.ball || null;
    const rally = () => b()?.rally || 0;

    function head() {
      const box = app.querySelector('.pong-head');
      if (!box) return;
      const ps = circle().length ? circle() : [kid.id];
      const owner = b()?.owner;
      box.innerHTML =
        ps
          .map(kidById)
          .filter(Boolean)
          .map((p, i, all) => `<span class="mem-score${p.id === owner && !b()?.serve ? ' on' : ''}${fresh(p.id) ? '' : ' away'}" style="--kid:${p.color}">${esc(p.avatar)} ${esc(p.name)}</span>${all.length > 1 ? `<span class="pass-arrow">${i < all.length - 1 ? '➜' : '↩︎'}</span>` : ''}`)
          .join('') + `<span class="mem-turn">⚽ ${rally()}${best ? ` · 🏆 ${best}` : ''}</span>`;
    }
    function overlay() {
      const box = app.querySelector('.pong-over');
      if (!box) return;
      const bb = b();
      const ownerGone = bb && bb.owner !== kid.id && !fresh(bb.owner) && Date.now() - (bb.at || 0) > 4000;
      if (!bb || (bb.serve && bb.owner === kid.id) || ownerGone) {
        const others = partnersOf(kid, here());
        box.innerHTML = `<div class="pong-pick">
          ${bb?.missed ? `<p>${esc(bb.missed)}</p>` : ''}
          <button class="btn go big-btn" data-serve>▶️ Serve</button>
          <p class="hint">${
            others.length
              ? `Passing with ${esc(others.map((o) => `${o.avatar} ${o.name}`).join(' and '))}. Bounce the ball up to send it on!`
              : 'Practice: the ball comes back to you. Friends can join on their iPads.'
          }</p></div>`;
        box.hidden = false;
      } else if (bb.serve) {
        const p = kidById(bb.owner);
        box.innerHTML = `<div class="pong-pick">${bb.missed ? `<p>${esc(bb.missed)}</p>` : ''}<p class="hint">${esc(p?.avatar || '')} ${esc(p?.name || '')} will serve next…</p></div>`;
        box.hidden = false;
      } else box.hidden = true;
    }
    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    }
    function serve() {
      const bb = b();
      if (bb && !bb.serve && bb.owner !== kid.id && fresh(bb.owner)) return;
      const players = [kid.id, ...partnersOf(kid, here()).map((o) => o.id)];
      // keep the circle in the same order if it's the same people
      const same = circle().length === players.length && players.every((id) => circle().includes(id));
      const seq = (bb?.seq || 0) + 1;
      lastSeq = seq;
      incoming = null;
      ball = { x: paddle, y: 0.12, vx: (Math.random() - 0.5) * 0.12, vy: START }; // a gentle serve, straight at your paddle
      live.reset(NAME, { players: same ? circle() : players, ball: { id: uid(), owner: kid.id, seq, rally: 0, at: Date.now() } }).catch(fail);
      say('Go!');
    }
    // Send the ball on to the next player (it left the top of this screen).
    function passOn() {
      const bb = b() || {};
      const to = nextAfter(kid.id);
      const seq = (bb.seq || lastSeq || 0) + 1;
      lastSeq = to === kid.id ? null : seq;
      const nb = { id: bb.id || uid(), owner: to, seq, x: Number(ball.x.toFixed(3)), vx: Number(ball.vx.toFixed(3)), speed: Number(Math.abs(ball.vy).toFixed(3)), rally: bb.rally || 0, at: Date.now() };
      ball = null;
      rec = { ...rec, ball: nb };
      live.update(NAME, { ball: nb }).catch(fail);
      head();
    }
    function missed() {
      const bb = b() || {};
      const n = bb.rally || 0;
      ball = null;
      const msg = n ? `${n} ${n === 1 ? 'pass' : 'passes'}${n > best ? ' — a new team record! 🎉' : '!'}` : 'Oops!';
      if (n > best) {
        best = n;
        live.update('passbest', { rally: n }).catch(fail);
      }
      const nb = { id: bb.id, owner: kid.id, seq: (bb.seq || 0) + 1, rally: n, serve: true, missed: msg, at: Date.now() };
      lastSeq = nb.seq;
      rec = { ...rec, ball: nb };
      live.update(NAME, { ball: nb }).catch(fail);
      chime([300, 200]);
      say(n > 2 ? `Oops! ${n} passes!${n >= best && n > 2 ? ' A new record!' : ''}` : 'Oops! Serve again!');
      head();
      overlay();
    }

    function step(dt) {
      if (!ball) return;
      const w = canvas.width || 1;
      const h = canvas.height || 1;
      const rx = (R * h) / w;
      const prevY = ball.y;
      ball.x += ball.vx * dt * (h / w); // same speed sideways as down, whatever the screen's shape
      ball.y += ball.vy * dt;
      if (ball.x < rx) (ball.x = rx), (ball.vx = Math.abs(ball.vx));
      if (ball.x > 1 - rx) (ball.x = 1 - rx), (ball.vx = -Math.abs(ball.vx));
      // the paddle
      // (judged on the step that crosses the paddle, so a fast ball on a slow iPad can't skip through it)
      if (ball.vy > 0 && prevY + R <= PADDLE_Y + 0.01 && ball.y + R >= PADDLE_Y && Math.abs(ball.x - paddle) <= PADDLE_W / 2 + rx) {
        const speed = Math.min(MAX, Math.abs(ball.vy) * 1.05);
        ball.vy = -speed;
        ball.vx = Math.max(-1.1, Math.min(1.1, ball.vx * 0.5 + ((ball.x - paddle) / (PADDLE_W / 2)) * 0.7));
        ball.y = PADDLE_Y - R;
        const n = rally() + 1;
        rec = { ...rec, ball: { ...(rec.ball || {}), rally: n } };
        chime([620 + Math.min(n, 12) * 30]);
        if (n === best + 1 && best > 2) say('New record!');
        head();
      }
      if (ball.vy < 0 && ball.y < -R) passOn();
      else if (ball.y > 1 + R) missed();
    }
    function drawField() {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return;
      const c = ctx2d;
      c.clearRect(0, 0, w, h);
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#bbf7d0');
      g.addColorStop(1, '#dcfce7');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      // where the ball goes next: a dashed line at the top
      c.strokeStyle = '#86efac';
      c.lineWidth = Math.max(4, h * 0.008);
      c.setLineDash([h * 0.04, h * 0.03]);
      c.beginPath();
      c.moveTo(0, c.lineWidth);
      c.lineTo(w, c.lineWidth);
      c.stroke();
      c.setLineDash([]);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const nx = nextAfter(kid.id);
      if (nx !== kid.id) {
        c.font = `700 ${Math.round(h * 0.035)}px system-ui`;
        c.fillStyle = '#16a34a';
        c.fillText(`⬆️ to ${kidById(nx)?.avatar || ''} ${kidById(nx)?.name || ''}`, w / 2, h * 0.05);
      }
      // my paddle
      const pw = w * PADDLE_W;
      const ph = h * 0.035;
      c.fillStyle = kid.color;
      c.beginPath();
      const px = paddle * w - pw / 2;
      c.roundRect ? c.roundRect(px, PADDLE_Y * h, pw, ph, ph / 2) : c.rect(px, PADDLE_Y * h, pw, ph);
      c.fill();
      c.font = `${Math.round(ph * 0.9)}px system-ui`;
      c.fillText(kid.avatar || '', paddle * w, PADDLE_Y * h + ph / 2 + 1);
      const r = h * R;
      if (ball) {
        c.fillStyle = '#ffffff';
        c.shadowColor = 'rgba(0,0,0,0.25)';
        c.shadowBlur = r * 0.6;
        c.beginPath();
        c.arc(ball.x * w, ball.y * h, r, 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;
        c.font = `${r * 1.5}px system-ui`;
        c.fillText('⚽', ball.x * w, ball.y * h + r * 0.05);
      } else if (incoming) {
        // a wobbling arrow where the ball will drop in
        const wob = Math.sin(performance.now() / 90) * h * 0.01;
        c.font = `${r * 1.8}px system-ui`;
        c.fillText('⬇️', incoming.x * w, h * 0.1 + wob);
      } else {
        const bb = b();
        if (bb && !bb.serve && bb.owner !== kid.id) {
          const p = kidById(bb.owner);
          c.font = `800 ${Math.round(h * 0.06)}px system-ui`;
          c.fillStyle = '#16a34a';
          c.fillText(`⚽ ${p?.avatar || ''} ${p?.name || ''} has the ball`, w / 2, h * 0.42);
          if (nextAfter(bb.owner) === kid.id) {
            c.font = `700 ${Math.round(h * 0.045)}px system-ui`;
            c.fillText('Get ready! You’re next!', w / 2, h * 0.52);
          }
        }
      }
    }
    let last = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (incoming && Date.now() >= incoming.until) {
        ball = { x: incoming.x, y: -R, vx: incoming.vx, vy: incoming.speed };
        incoming = null;
      }
      step(dt);
      drawField();
      raf = requestAnimationFrame(loop);
    }

    onCleanup(live.watch('passbest', (r) => ((best = Math.max(best, r?.rally || 0)), head()), fail));
    onCleanup(
      live.watch(
        NAME,
        (r) => {
          rec = r || {};
          const bb = rec.ball;
          if (bb && bb.owner === kid.id && !bb.serve && bb.seq !== lastSeq && typeof bb.x === 'number') {
            // The ball is coming to me: it drops in from the top after a moment.
            lastSeq = bb.seq;
            incoming = { x: bb.x, vx: bb.vx || 0, speed: Math.max(START, Math.min(MAX, bb.speed || START)), until: Date.now() + 500 };
            chime([880]);
          }
          if (!bb || bb.owner !== kid.id) {
            ball = null;
            incoming = null;
          }
          if (bb?.serve && bb.missed && saidMiss !== `${bb.id}/${bb.seq}` && bb.owner !== kid.id) {
            saidMiss = `${bb.id}/${bb.seq}`;
            const p = kidById(bb.owner);
            say(`${p?.name || 'Someone'} missed! ${bb.rally || 0} passes!`);
          }
          head();
          overlay();
        },
        fail
      )
    );
    const move = (e) => {
      const r = canvas.getBoundingClientRect();
      paddle = Math.max(PADDLE_W / 2, Math.min(1 - PADDLE_W / 2, (e.clientX - r.left) / r.width));
    };
    canvas.addEventListener('pointerdown', move);
    canvas.addEventListener('pointermove', move);
    window.addEventListener('resize', resize);
    onCleanup(() => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    });
    every(() => (head(), overlay()), 2000); // notice when someone leaves or comes back
    resize();
    raf = requestAnimationFrame(loop);
    overlay();
    head();
    later(() => say('Pass the ball! Bounce it up to send it to the next player.'), 200);

    listen((e) => {
      if (e.target.closest('[data-serve]')) serve();
    });
  }

  /* ---------- Fill the jar: race the clock ---------- */
  // Pick a jar, count down 3-2-1, then tap as fast as you can. The clock stops when the jar is full.
  // Best times are kept for each jar size: one shared team record, and each kid's record when alone.
  const JARS = [
    [50, 'Small', 11],
    [100, 'Big', 7.5],
    [200, 'Giant', 5.4],
  ]; // size, name, ball radius (sized so a full jar reaches the top)
  const COUNTDOWN_MS = 3000;
  const lighter = (hex) => {
    const n = parseInt(String(hex).slice(1), 16);
    if (Number.isNaN(n)) return hex;
    const f = (v) => Math.round(v + (255 - v) * 0.45);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  const raceTime = (ms) => {
    const s = Math.max(0, ms) / 1000;
    return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  };
  const sayTime = (ms) => {
    const s = Math.round(ms / 1000);
    return s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} minute${s >= 120 ? 's' : ''} ${s % 60} seconds`;
  };
  // Solo records live on the kid's own iPad.
  const SOLO_KEY = 'stickerBoard.jarRace';
  const soloBest = (kidId) => {
    try {
      return JSON.parse(localStorage.getItem(SOLO_KEY) || '{}')[kidId] || {};
    } catch {
      return {};
    }
  };
  const saveSoloBest = (kidId, size, ms) => {
    try {
      const all = JSON.parse(localStorage.getItem(SOLO_KEY) || '{}');
      (all[kidId] ||= {})[size] = ms;
      localStorage.setItem(SOLO_KEY, JSON.stringify(all));
    } catch {}
  };

  function jarSVG(size, colors) {
    const [, , r] = JARS.find(([n]) => n === size) || JARS[0];
    const dx = 2 * r + 1;
    const dy = r * 1.8;
    const cols = Math.floor(150 / dx);
    const x0 = 110 - ((cols - 1) * dx) / 2;
    const balls = colors
      .map((color, i) => {
        const row = Math.floor(i / cols);
        const cx = x0 + (i % cols) * dx + (row % 2 ? dx / 2 : 0) - (row % 2 && i % cols === cols - 1 ? dx : 0);
        const cy = 244 - r - row * dy;
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${color}" stroke="#fff" stroke-width="${r > 6 ? 2 : 1}"/>`;
      })
      .join('');
    const full = colors.length >= size;
    return `<svg viewBox="0 0 220 272" class="jar">
      <defs><clipPath id="race-dome"><path d="M30,250 L30,110 A80,80 0 0 1 190,110 L190,250 Z"/></clipPath></defs>
      <path class="glass-bg" d="M30,250 L30,110 A80,80 0 0 1 190,110 L190,250 Z"/>
      <g clip-path="url(#race-dome)">${balls}</g>
      ${full ? '<text x="110" y="62" text-anchor="middle" font-size="40">🎉</text>' : ''}
      <path class="glass" d="M30,250 L30,110 A80,80 0 0 1 190,110 L190,250 Z"/>
      <path d="M22,250 L198,250 L186,270 L34,270 Z" fill="#a9c7d6"/>
    </svg>`;
  }

  // Spread each color through the jar instead of in blocks.
  function interleave(list) {
    const groups = {};
    for (const c of list) (groups[c] ||= 0), groups[c]++;
    const entries = Object.entries(groups);
    const left = entries.map(([, n]) => n);
    const out = [];
    while (out.length < list.length) {
      let pick = -1;
      for (let i = 0; i < left.length; i++) if (left[i] > 0 && (pick < 0 || left[i] / entries[i][1] > left[pick] / entries[pick][1])) pick = i;
      out.push(entries[pick][0]);
      left[pick]--;
    }
    return out;
  }

  function fill(kid, solo = false) {
    const L = solo ? soloLive : live;
    const NAME = solo ? `jarrace-${kid.id}` : 'jarrace';
    const { fail } = frame(
      kid,
      solo ? '⏱️ Jar race' : '🫙 Fill the jar together',
      `<div class="share-row">
        <div class="share-jar"></div>
        <div class="share-side">
          <div class="race-time"></div>
          <div class="share-count"></div>
          <button class="tap-btn" data-tap style="--kid:${kid.color}"><span>${esc(kid.avatar)}</span>TAP!</button>
          <div class="race-sizes"></div>
        </div>
      </div>`,
      solo
    );
    let rec = {};
    let game = null;
    let mine = 0;
    let teamBest = {};
    let finished = null;
    let spoken = null;
    let sendTimer = null;
    let lastPicked = 100;
    let recordGame = null; // the game that set a new record

    const best = (size) => (solo ? soloBest(kid.id)[size] : teamBest[size]) || null;
    const total = () => Object.values(rec.taps || {}).reduce((s, n) => s + (Number(n) || 0), 0);
    const phase = () => {
      if (!rec.id) return 'pick';
      if (rec.time) return 'done';
      return Date.now() < rec.startAt ? 'countdown' : 'go';
    };

    function colors() {
      const size = rec.size || 0;
      if (rec.time) {
        // Full: fill every ball, keeping each kid's share.
        const t = total() || 1;
        const all = solo ? [] : Object.entries(rec.taps || {}).flatMap(([id, n]) => Array(Math.round(((Number(n) || 0) / t) * size)).fill(kidById(id)?.color || kid.color));
        while (all.length < size) all.push(solo ? (all.length % 2 ? kid.color : lighter(kid.color)) : kid.color);
        if (!solo) return interleave(all.slice(0, size));
        return all.slice(0, size);
      }
      if (solo) return Array.from({ length: Math.min(total(), size) }, (_, i) => (i % 2 ? kid.color : lighter(kid.color)));
      // Balls in each kid's color, mixed in roughly the order they arrived.
      const counts = Object.entries(rec.taps || {}).map(([id, n]) => [kidById(id)?.color || '#94a3b8', Number(n) || 0]);
      const left = counts.map(([, c]) => c);
      const seq = [];
      while (seq.length < size && left.some((c) => c > 0)) {
        let pick = -1;
        for (let i = 0; i < left.length; i++) if (left[i] > 0 && (pick < 0 || left[i] / counts[i][1] > left[pick] / counts[pick][1])) pick = i;
        seq.push(counts[pick][0]);
        left[pick]--;
      }
      return seq;
    }
    function sizesHTML() {
      return JARS.map(([n, label]) => {
        const b = best(n);
        return `<button class="btn${n === (rec.size || lastPicked) ? '' : ' ghost'} race-size" data-jar="${n}">${label} (${n})${b ? `<small>🏆 ${raceTime(b)}</small>` : ''}</button>`;
      }).join('');
    }
    function paintJar() {
      const box = app.querySelector('.share-jar');
      if (box) box.innerHTML = jarSVG(rec.size || lastPicked, colors());
      const count = app.querySelector('.share-count');
      if (count) count.innerHTML = rec.id ? `<b>${rec.time ? rec.size : Math.min(total(), rec.size)}</b> / ${rec.size}` : '';
    }
    function paint() {
      const p = phase();
      const time = app.querySelector('.race-time');
      if (!time) return;
      const b = best(rec.size || lastPicked);
      if (p === 'pick') time.innerHTML = `<span class="race-msg">Pick a jar!</span>`;
      else if (p === 'countdown') time.innerHTML = `<span class="race-count">${Math.ceil((rec.startAt - Date.now()) / 1000)}</span>`;
      else if (p === 'go') time.innerHTML = `${raceTime(Date.now() - rec.startAt)}${b ? `<small>🏆 ${raceTime(b)}</small>` : ''}`;
      else time.innerHTML = `${raceTime(rec.time)}<small>${recordGame === rec.id ? '🎉 New record!' : b ? `🏆 ${raceTime(b)}` : ''}</small>`;
      app.querySelector('[data-tap]').disabled = p !== 'go';
      const sizes = app.querySelector('.race-sizes');
      sizes.hidden = p === 'countdown' || p === 'go';
      if (!sizes.hidden) sizes.innerHTML = sizesHTML();
    }
    // Countdown voice and clock, ten times a second.
    every(() => {
      const p = phase();
      if (p === 'countdown' || p === 'go') {
        const left = Math.ceil((rec.startAt - Date.now()) / 1000);
        const word = p === 'go' ? 'Go!' : left <= 3 ? String(left) : null;
        if (word && spoken !== `${rec.id}/${word}`) {
          spoken = `${rec.id}/${word}`;
          say(word);
          chime(word === 'Go!' ? [783.99, 1046.5] : [523.25]);
        }
        paint();
      }
    }, 100);

    function finish() {
      if (finished === rec.id) return;
      finished = rec.id;
      const prev = best(rec.size);
      const record = !prev || rec.time <= prev;
      if (record) {
        if (solo) saveSoloBest(kid.id, rec.size, rec.time);
        else if (!teamBest[rec.size] || rec.time < teamBest[rec.size]) live.update('jarbest', { [rec.size]: rec.time }).catch(fail);
      }
      if (record) recordGame = rec.id;
      celebrate(record ? '🏆' : '🎉', record ? 40 : 26);
      chime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
      say(`Full! ${sayTime(rec.time)}!${record && prev ? ' A new record!' : ''}`);
      paint();
    }
    const changed = () => {
      if (rec.id !== game) {
        game = rec.id;
        mine = Number(rec.taps?.[kid.id]) || 0;
      }
      // Our own taps may be ahead of what the shared record has caught up to.
      if (rec.id && !rec.time) rec = { ...rec, taps: { ...rec.taps, [kid.id]: Math.max(mine, Number(rec.taps?.[kid.id]) || 0) } };
      // The sibling's taps arrive a moment later, so the jar can fill from their side: stop the clock here too.
      if (rec.id && !rec.time && rec.startAt && total() >= rec.size) {
        rec = { ...rec, time: Date.now() - rec.startAt };
        L.update(NAME, { time: rec.time }).catch(fail);
      }
      paintJar();
      paint();
      if (rec.time) finish();
    };
    if (!solo) onCleanup(live.watch('jarbest', (b) => ((teamBest = b || {}), paint()), fail));
    onCleanup(L.watch(NAME, (r) => ((rec = r || {}), changed()), fail));
    onCleanup(() => clearTimeout(sendTimer));
    paintJar();
    paint();
    later(() => say(solo ? 'Jar race! Pick a jar.' : 'Fill the jar together! Pick a jar.'), 200);

    listen((e) => {
      const j = e.target.closest('[data-jar]');
      if (j) {
        lastPicked = Number(j.dataset.jar);
        L.reset(NAME, { id: uid(), size: lastPicked, startAt: Date.now() + COUNTDOWN_MS, taps: {} }).catch(fail);
        return;
      }
      if (!e.target.closest('[data-tap]') || phase() !== 'go') return;
      mine++;
      rec = { ...rec, taps: { ...rec.taps, [kid.id]: mine } };
      if (total() >= rec.size) {
        clearTimeout(sendTimer);
        sendTimer = null;
        rec = { ...rec, time: Date.now() - rec.startAt };
        L.update(NAME, { taps: { [kid.id]: mine }, time: rec.time }).catch(fail);
        changed();
        return;
      }
      paintJar();
      chime([500 + (total() % 12) * 40]);
      if (!sendTimer)
        sendTimer = setTimeout(() => {
          sendTimer = null;
          if (rec.id && !rec.time) L.update(NAME, { taps: { [kid.id]: mine } }).catch(fail);
        }, 200);
    });
  }

  // Each game's file is downloaded the first time it's opened: get('soloHoops') -> Promise<(kid) => …>
  const shared = { frame, partnerOf, partnersOf, othersNames, cheerScores, watchingHTML, busySay, soloLive };
  const FILES = [
    ['more', () => import('./together2.js').then((m) => m.moreGames), 'ttt copy hide potato tower simon soloTtt soloCopy soloHide soloPotato soloTower soloSimon'],
    ['ispy', () => import('./ispy.js').then((m) => m.ispyGames), 'ispy soloIspy soloFishHunt'],
    ['big', () => import('./together3.js').then((m) => m.bigGames), 'four island soloDraw soloFour soloIsland leaveIsland'],
    ['drawing', () => import('./drawing.js').then((m) => m.drawingGames), 'draw'],
    ['monsters', () => import('./monsters.js').then((m) => m.monsterGames), 'monsters soloMonsters leaveMonsters'],
    ['soccer', () => import('./soccer.js').then((m) => m.soccerGames), 'shootout'],
    ['hoops', () => import('./hoops.js').then((m) => m.hoopsGames), 'hoops soloHoops'],
    ['hockey', () => import('./airhockey.js').then((m) => m.airHockeyGames), 'hockey'],
    ['race', () => import('./race.js').then((m) => m.raceGames), 'race soloRace'],
  ];
  const here = {
    memory, spot, pong, fill,
    soloMemory: (kid) => memory(kid, true),
    soloSpot: (kid) => spot(kid, true),
    soloFill: (kid) => fill(kid, true),
  };
  const made = {};
  return {
    async get(name) {
      if (here[name]) return here[name];
      const [id, load] = FILES.find(([, , names]) => names.split(' ').includes(name));
      made[id] ||= (await load())(k, shared);
      return made[id][name];
    },
  };
}
