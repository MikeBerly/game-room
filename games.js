/*
 * games.js — the Game Room's games menu, the number and letter games, and games to play together.
 * (Moved from the Sticker Board's Play screen. The toothbrush timer and pretend stickers stayed there.)
 *
 * Routes (all under #/p/{playerId}/…):
 *   play              the games menu
 *   game/{name}       a game (see GAMES)
 *   together          play together: who's here, send a sticker
 *   together/{name}   a game for two devices
 *
 * Instructions are spoken out loud (the device's built-in voice), so kids don't need to read.
 * Spoken instructions can be turned off per device in Settings. Game levels are saved per player on each device.
 */

import { device } from './store.js';
import { adventureGame, afterWin, whereIs, LANDS } from './adventure.js';
import { dinoSVG } from './dino-art.js';
import { getAudio } from './sound.js';
import { FOUR_ICON } from './icons.js';
import { say, hush } from './speech.js';
import { createProgress } from './progress.js';
import { useDevice, heroOf, heroSVG, heroScreen, shareHero, heardHeroes, drawHero, heroReady } from './hero.js';

const ROUND = 5; // questions per game
const PRESENCE_MS = 35000; // a sibling counts as "here" if seen this recently (pings come every 10-20 s)

/* ---------- small helpers ---------- */
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Four in a row: is there a line of four? (for the "Your turn!" badge)
function fourDone(cols) {
  const at = (c, r) => cols?.[c]?.[r] || null;
  for (let c = 0; c < 7; c++)
    for (let r = 0; r < 6; r++) {
      const p = at(c, r);
      if (p)
        for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]])
          if ([1, 2, 3].every((i) => at(c + dc * i, r + dr * i) === p)) return true;
    }
  return false;
}

/* ---------- game levels (per kid, saved on this iPad) ---------- */
const loadLevel = (kidId, game) => device.get('levels')?.[kidId]?.[game] || 1;
function saveLevel(kidId, game, level) {
  const all = device.get('levels') || {};
  (all[kidId] ||= {})[game] = level;
  device.set('levels', all);
}
// Three right in a row (first try) moves up a level; two misses in a row moves down.
function tracker(kidId, game, max) {
  let level = Math.min(loadLevel(kidId, game), max);
  let streak = 0;
  let misses = 0;
  const set = (l) => {
    level = Math.max(1, Math.min(max, l));
    saveLevel(kidId, game, level);
  };
  return {
    get level() {
      return level;
    },
    result(firstTry) {
      if (firstTry) {
        misses = 0;
        if (++streak >= 3) {
          streak = 0;
          set(level + 1);
        }
      } else {
        streak = 0;
        if (++misses >= 2) {
          misses = 0;
          set(level - 1);
        }
      }
    },
    bump(d) {
      set(level + d);
    },
  };
}

// Runs an async job once and keeps its answer (a failed one is tried again next time).
const once = (job) => {
  let p = null;
  return () => (p ||= job().catch((err) => {
    p = null;
    throw err;
  }));
};

/* ---------- the module ---------- */
export function createGames(ctx) {
  const { app, store, esc, kidById, kidHref, topbar, back, celebrate, chime, soundOn, uid } = ctx;
  const live = store.live;
  let cur = null; // the mounted Play screen: { key, cleanup: [] }
  const progress = createProgress({ live, device }); // scores and levels, kept safe in Firebase (progress.js)

  /*
   * Playing together in groups. Opening one of ROOM_GAMES from the Together menu first asks "Who's playing?";
   * the players picked make a group, and the game's shared record is that group's own (`memory~{key}`), so
   * several groups can play the same game at once (Shae with Max while Ellis plays with Leo).
   * The group is in the address: together/{game}~{id}+{id}… (player ids, sorted). Everyone picked gets an
   * invitation to that same address. While in a group, the games see only its players (roomOthers), and
   * "who's here" counts only those in the same group (each device's presence says game~group).
   */
  const ROOM_GAMES = {
    shootout: 'shootout', hoops: 'hoops', hockey: 'airhockey', roll: 'rollparty', rescue: 'rescueteam', hop: 'hopparty', marble: 'marblepair', wobble: 'wobblepair', draw: 'draw', memory: 'memory', spot: 'spot', pong: 'passball', fill: 'jarrace', ttt: 'ttt', copy: 'copy',
    hide: 'hide', potato: 'potato', tower: 'tower', simon: 'simon', ispy: 'ispy', race: 'race',
  };
  const FOR_TWO = new Set(['marble', 'wobble']); // (a machine has two halves, a bridge has two sides)
  const ROOM_RECORDS = new Set([...Object.values(ROOM_GAMES), 'rescueparty']); // (rescueparty: Rescue Team on an iPad without 3D)
  let room = null; // { game, members: [playerId], key } while a group's game is on screen
  // A short, steady name for a group (the same on every device).
  const groupKey = (s) => {
    let h = 0x811c9dc5;
    for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193);
    return (h >>> 0).toString(36);
  };
  const roomArg = (game, ids) => `${game}~${[...new Set(ids)].sort().join('+')}`;
  function parseRoom(arg) {
    const [game, list] = String(arg || '').split('~');
    if (!list || !ROOM_GAMES[game]) return null;
    const members = [...new Set(list.split('+').filter(Boolean))].sort();
    return { game, members, key: groupKey(members.join('+')) };
  }
  // The games' view of the shared records: a group's game reads and writes the group's own record.
  const roomName = (name) => (room && ROOM_RECORDS.has(name) ? `${name}~${room.key}` : name);
  const roomLive =
    live &&
    new Proxy(live, {
      get(t, prop) {
        if (prop === 'watch' || prop === 'update' || prop === 'reset') return (name, ...rest) => t[prop](roomName(name), ...rest);
        const v = t[prop];
        return typeof v === 'function' ? v.bind(t) : v;
      },
    });

  const later = (fn, ms) => {
    const t = setTimeout(fn, ms);
    cur?.cleanup.push(() => clearTimeout(t));
  };
  const every = (fn, ms) => {
    const t = setInterval(fn, ms);
    cur?.cleanup.push(() => clearInterval(t));
  };
  const listen = (fn) => {
    app.addEventListener('click', fn);
    cur?.cleanup.push(() => app.removeEventListener('click', fn));
  };
  function clean() {
    if (!cur) return;
    for (const fn of cur.cleanup.splice(0)) {
      try {
        fn();
      } catch {}
    }
  }
  function leave() {
    clean();
    if (cur) progress.sync(cur.key.split('/')[0]);
    cur = null;
    room = null;
    hush();
  }

  // Quick question games (Numbers, Letters) are laid out to fill the iPad screen.
  const QUIZ = new Set(['count', 'fill', 'more', 'pop', 'add', 'next', 'letter', 'sound', 'words', 'spell', 'read']);
  let quiz = false;
  const shell = (kid, title, backHref, backLabel, body) =>
    topbar(back(backHref, backLabel), title) + `<main class="fun${quiz ? ' quiz' : ''}" data-fun style="--kid:${kid.color}">${body}</main>`;
  const soloShell = (kid, title, body) => shell(kid, title, kidHref(kid, 'play'), 'Games', body);
  /*
   * Each game's file is downloaded the first time it's opened, so the app itself starts quickly. (The offline
   * copy, sw.js, holds every file.) open(GAME, run) fetches it, then runs it if this is still the screen.
   */
  function open(load, run) {
    const mine = cur;
    const kid = kidById(mine.key.split('/')[0]);
    const slow = setTimeout(() => cur === mine && (app.innerHTML = soloShell(kid, 'Getting it ready…', '<p class="game-loading">🎈</p>')), 250);
    return load()
      .then((g) => cur === mine && run(g))
      .catch((err) => {
        console.error(err);
        if (cur !== mine) return;
        app.innerHTML = soloShell(kid, 'Oops!', `<div class="game-loading"><p>🙈</p><button class="btn go" onclick="location.reload()">🔁 Try again</button></div>`);
      })
      .finally(() => clearTimeout(slow));
  }
  const openTogether = (kid, name) => open(() => TOGETHER().then((t) => t.get(name)), (g) => g(kid));
  const others = (kid) => ctx.data().kids.filter((k) => k.id !== kid.id);
  // In a group's game: the group's other players. Otherwise: everyone else.
  const roomOthers = (kid) => (room ? room.members.filter((id) => id !== kid.id).map(kidById).filter(Boolean) : others(kid));
  const canTogether = (kid) => !!live && others(kid).length > 0;

  /** Called by app.js render() for Play routes. Re-renders from a sync are ignored while a screen is up. */
  function render(kid, r) {
    const key = `${kid.id}/${r.sub}/${r.arg || ''}`;
    if (cur && cur.key === key && app.querySelector('[data-fun]')) return;
    leave();
    cur = { key, cleanup: [] };
    progress.sync(kid.id);
    quiz = r.sub === 'game' && QUIZ.has(r.arg);
    if (r.sub !== 'play') seeGame(kid, `${r.sub}/${String(r.arg || '').split('~')[0]}`);
    if (r.sub === 'play') return menu(kid);
    if (r.sub === 'together' && canTogether(kid)) {
      if (live.pace?.() === 'rest') return resting(kid);
      const grp = parseRoom(r.arg);
      if (grp) {
        // Not one of this group's players (an old link on a shared iPad): pick again.
        if (!grp.members.includes(kid.id)) return (location.hash = kidHref(kid, `together/${grp.game}`));
        room = grp;
        if (grp.game === 'rescue') return open(RESCUE, (g) => g(kid, { party: true }));
        if (grp.game === 'hop') return open(HOP, (g) => g(kid, { party: true }));
        if (grp.game === 'marble') return open(MARBLE, (g) => g(kid, { party: true }));
        if (grp.game === 'wobble') return open(WOBBLE, (g) => g(kid, { party: true }));
        if (grp.game === 'roll') {
          presence(kid, () => {}); // so the others see this group is busy in Roll Along (the lobby has its own)
          return open(ROLL, (g) => g(kid, { party: true, backHref: kidHref(kid, 'together') }));
        }
        return openTogether(kid, grp.game);
      }
      if (ROOM_GAMES[r.arg]) return whoIsPlaying(kid, r.arg);
      if (r.arg !== 'menu' && TOGETHER_GAMES[r.arg]) return openTogether(kid, r.arg);
      return together(kid);
    }
    if (r.sub === 'game' && GAMES[r.arg]) {
      played(kid, GAMES[r.arg].as || r.arg);
      return GAMES[r.arg].run(kid);
    }
    location.hash = kidHref(kid, 'play');
  }

  // Today's allowance for playing together is used up (see live.pace() in cloud.js).
  function resting(kid) {
    app.innerHTML = shell(
      kid,
      '🤝 Play together',
      kidHref(kid, 'play'),
      'Games',
      `<div class="together-status"><p class="backup-status warn">🌙 Playing together is resting until tomorrow: today's free sharing is nearly used up, and the rest is kept for the Sticker Board. Games on your own still work!</p></div>
      <a class="fun-tile together-tile" href="${kidHref(kid, 'play')}"><span class="fun-emoji">🎮</span><span><b>Play on your own</b><small>Back to the games</small></span></a>`
    );
    later(() => say('Playing together is resting until tomorrow. Games on your own still work!'), 200);
  }
  // Reaching it while playing together: stop sharing now.
  window.addEventListener('live-pace', (e) => {
    if (e.detail !== 'rest' || !cur) return;
    const [kidId, sub, arg] = cur.key.split('/');
    const kid = kidById(kidId);
    if (sub !== 'together' || !kid) return;
    leave();
    render(kid, { sub, arg: arg || undefined });
  });

  /* ---------- the games menu ---------- */
  // The games each player opens most on this device, for "My favourites". Each play counts a little less
  // every time another game is opened, so new favourites take over.
  const RECENT = 4;
  const recent = (kid) => (device.get(`recent.${kid.id}`) || []).filter((id) => GAMES[id]).slice(0, RECENT);
  const FAVES = 5;
  const plays = (kid) => device.get(`plays.${kid.id}`) || Object.fromEntries(recent(kid).map((id, i) => [id, 1 - i / 10]));
  const faves = (kid) => Object.entries(plays(kid)).filter(([id]) => GAMES[id] && !['trophies', 'adventure', 'hero'].includes(id)).sort((a, b) => b[1] - a[1]).slice(0, FAVES).map(([id]) => id);
  function played(kid, id) {
    const p = Object.fromEntries(Object.entries(plays(kid)).map(([k, n]) => [k, Math.round(n * 950) / 1000]).filter(([, n]) => n > 0.05));
    p[id] = (p[id] || 0) + 1;
    device.set(`plays.${kid.id}`, p);
    device.set(`recent.${kid.id}`, [id, ...recent(kid).filter((x) => x !== id)].slice(0, RECENT));
  }
  // "NEW" on a tile until this player has opened that game once.
  const seenGames = (kid) => device.get(`seen.${kid.id}`) || [];
  const seeGame = (kid, key) => !seenGames(kid).includes(key) && device.set(`seen.${kid.id}`, [...seenGames(kid), key]);
  const NEW_GAMES = new Set(['game/wobble', 'together/wobble', 'together/marble', 'together/hop', 'game/genius', 'game/worms', 'game/dinohatch', 'game/dinofind', 'game/dinodig', 'game/dinofeed', 'game/dinoshadow', 'game/next', 'game/spell', 'game/read', 'game/rescue', 'together/rescue', 'game/marble', 'game/hockey', 'game/monsters', 'together/monsters', 'together/draw', 'together/four', 'together/island', 'game/garden', 'together/hockey', 'together/shootout', 'game/hoops', 'together/hoops', 'game/wobble', 'game/paths', 'game/pipes']);
  const isNew = (kid, key) => NEW_GAMES.has(key) && !seenGames(kid).includes(key) && !recent(kid).some((id) => key === `game/${id}`);
  const namesOf = (list) => (list.length > 3 ? 'your friends' : list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);

  // The menu's four groups: one is open at a time (remembered per player).
  const GROUPS = [
    { id: 'action', emoji: '🚀', name: 'Action', rows: [['', ['roll', 'rescue', 'marble', 'fruithop', 'wobble', 'hoops', 'hockey', 'fishrace', 'tower', 'simon', 'potato', 'race']]] },
    { id: 'make', emoji: '🎨', name: 'Make & care', rows: [['', ['marble', 'garden', 'tank', 'dressup', 'monsters', 'copy']]] },
    { id: 'puzzles', emoji: '🧩', name: 'Puzzles', rows: [['', ['genius', 'worms', 'paths', 'pipes', 'island', 'draw', 'ispy', 'fishhunt', 'memory', 'spot', 'hide', 'four', 'ttt']]] },
    { id: 'learn', emoji: '🔢', name: 'Numbers & letters', rows: [['Numbers', ['count', 'next', 'fill', 'more', 'pop', 'add']], ['Letters', ['letter', 'sound', 'words', 'spell', 'read']]] },
    { id: 'dino', emoji: '🦕', name: 'Dinosaurs', rows: [['', ['dinohatch', 'dinofind', 'dinodig', 'dinofeed', 'dinoshadow']]] },
  ];
  // Each player's character (hero.js), for the games that draw it.
  const hero = { of: heroOf, draw: (g, id, ...at) => drawHero(g, heroOf(id), kidById(id)?.avatar, ...at), svg: (id) => heroSVG(heroOf(id), esc(kidById(id)?.avatar || '🙂')), ready: (id) => heroReady(heroOf(id)) };
  useDevice(device);
  const heroPick = heroScreen({ app, esc, say, chime, celebrate, live, listen: (fn) => listen(fn), onCleanup: (fn) => cur?.cleanup.push(fn), soloShell, href: (kid, to) => kidHref(kid, to) });
  const place = (kid) => {
    const at = whereIs(device.get(`adventure.${kid.id}`)?.n || 0), land = LANDS[at.land];
    return `${land.em} ${land.name}, stop ${at.stop + 1}`;
  };
  function menu(kid) {
    shareHero(kid.id, live);
    const tile = (id) => `<a class="fun-tile${isNew(kid, `game/${id}`) ? ' new-tile' : ''}" href="${kidHref(kid, `game/${id}`)}"><span class="fun-emoji">${GAMES[id].emoji}</span><span>${GAMES[id].name}</span></a>`;
    const tiles = (ids) => `<div class="fun-tiles">${ids.map(tile).join('')}</div>`;
    let open = GROUPS.find((g) => g.id === device.get(`group.${kid.id}`)) || GROUPS[0];
    const group = () =>
      `<div class="menu-tabs" role="tablist">${GROUPS.map(
        (g) => `<button class="menu-tab${g === open ? ' on' : ''}" role="tab" aria-selected="${g === open}" data-group="${g.id}"><span>${g.emoji}</span><b>${g.name}</b></button>`
      ).join('')}</div>
      <div class="menu-group">${open.rows.map(([title, ids]) => (title ? `<h3>${title}</h3>` : '') + tiles(ids)).join('')}</div>`;
    const mine = faves(kid);
    app.innerHTML = shell(
      kid,
      `${esc(kid.avatar)} ${esc(kid.name)}`,
      '#/',
      'Players',
      `<div class="me-row"><a class="me-card" href="${kidHref(kid, 'game/hero')}" aria-label="My character">${hero.svg(kid.id)}<small>Change me</small></a><div class="me-side">
      ${mine.length ? `<h2 class="fun-h">💛 My favourites</h2><div class="faves">${tiles(mine)}</div>` : ''}
      ${
        canTogether(kid)
          ? `<a class="fun-tile together-tile" href="${kidHref(kid, 'together')}"><span class="fun-emoji">🤝</span>
              <span><b>Play together</b><small>${
                live.pace?.() === 'rest' ? '🌙 Resting until tomorrow' : `Play on your own iPads with ${esc(namesOf(others(kid).map((k) => k.name)))}`
              }</small></span></a>`
          : ''
      }
      <a class="fun-tile together-tile adv-tile" href="${kidHref(kid, 'game/adventure')}"><span class="fun-emoji">🗺️</span>
        <span><b>My adventure</b><small>${place(kid)}</small></span></a>
      </div></div>
      <div class="menu-groups">${group()}</div>
      <a class="menu-more" href="${kidHref(kid, 'game/trophies')}">🏆 Weekly challenge and trophies</a>`
    );
    listen((e) => {
      const b = e.target.closest('[data-group]');
      if (!b) return;
      open = GROUPS.find((g) => g.id === b.dataset.group);
      device.set(`group.${kid.id}`, open.id);
      app.querySelector('.menu-groups').innerHTML = group();
      chime([523.25, 659.25]);
      say(open.name);
    });
  }

  /* ---------- shared bits for games ---------- */
  const dots = (done) =>
    `<div class="fun-dots" aria-label="${done} of ${ROUND}">${Array.from({ length: ROUND }, (_, i) => `<span class="${i < done ? 'on' : ''}"></span>`).join('')}</div>`;
  // extra: a line for the end screen; grew: they moved up a level
  function finish(kid, id, extra = '', grew = false) {
    clean();
    hush();
    app.innerHTML = shell(
      kid,
      `${GAMES[id].emoji} ${GAMES[id].name}`,
      kidHref(kid, 'play'),
      'Games',
      `<div class="fun-finish">
        <div class="fun-star">🌟</div>
        <h2>Great job, ${esc(kid.name)}!</h2>
        ${extra}
        <div class="row">
          <button class="btn" data-again>🔁 Again</button>
          <a class="btn ghost" href="${kidHref(kid, 'play')}">🎈 More games</a>
        </div>
      </div>`
    );
    won();
    celebrate(kid.sticker, 24);
    chime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
    say(`Great job, ${kid.name}!${grew ? ' You grew to a new level!' : ''}`);
    listen((e) => {
      if (!e.target.closest('[data-again]')) return;
      clean();
      GAMES[id].run(kid);
    });
  }

  /* ---------- the games ---------- */
  // The number and letter games (learn.js).
  const LEARN_GAMES = {
    count: ['🧮', 'Count it'], more: ['⚖️', 'Which has more?'], add: ['➕', 'Add them up'], fill: ['🫙', 'Fill the jar'], pop: ['🫧', 'Pop the bubbles'], next: ['🔁', 'What comes next?'],
    letter: ['🅰️', 'Find the letter'], sound: ['👂', 'Sounds and rhymes'], words: ['📖', 'Picture words'], spell: ['🔤', 'Build a word'], read: ['📗', 'Read and find'],
  };
  const LEARN = once(async () => (await import('./learn.js')).learnGames({
    app, esc, tracker, finish, listen, later, say, chime, dots, ROUND, page: (kid, id, body) => soloShell(kid, `${GAMES[id].emoji} ${GAMES[id].name}`, body),
  }));
  // Dinosaurs: five games for the youngest players (dino.js).
  const DINO_GAMES = {
    dinohatch: ['🥚', 'Hatch the eggs'], dinofind: [dinoSVG('triceratops'), 'Find the dinosaur'], dinodig: [dinoSVG('stegosaurus'), 'Dino dig'],
    dinofeed: [dinoSVG('trex'), 'Feed the dinosaurs'], dinoshadow: [dinoSVG('brachiosaurus', 'dark'), 'Dino shadows'],
  };
  const DINO = once(async () => (await import('./dino.js')).dinoGames({
    app, esc, tracker, finish, listen, later, say, chime, celebrate, dots, ROUND, device, getAudio, soundOn, onCleanup: (fn) => cur?.cleanup.push(fn),
    page: (kid, id, body) => soloShell(kid, `${GAMES[id].emoji} ${GAMES[id].name}`, `<div class="dn">${body}</div>`),
  }));
  const GAMES = {
    ...Object.fromEntries(Object.entries(DINO_GAMES).map(([id, [emoji, name]]) => [id, { name, emoji, run: (kid) => open(DINO, (g) => g[id](kid)) }])),
    ...Object.fromEntries(Object.entries(LEARN_GAMES).map(([id, [emoji, name]]) => [id, { name, emoji, run: (kid) => open(LEARN, (g) => g[id](kid)) }])),
    memory: { name: 'Memory match', emoji: '🃏', run: (kid) => openTogether(kid, 'soloMemory') },
    spot: { name: 'Find the match', emoji: '👀', run: (kid) => openTogether(kid, 'soloSpot') },
    race: { name: 'Jar race', emoji: '⏱️', run: (kid) => openTogether(kid, 'soloFill') },
    tank: { name: 'My fish tank', emoji: '🐠', run: (kid) => open(TANK, (g) => g(kid)) },
    dressup: { name: 'Dress up', emoji: '👗', run: (kid) => open(DRESSUP, (g) => g(kid)) },
    fishrace: { name: 'Fish race', emoji: '🐟', run: (kid) => openTogether(kid, 'soloRace') },
    roll: { name: 'Roll Along', emoji: '🟠', run: (kid) => open(ROLL, (g) => g(kid)) },
    fruithop: { name: 'Fruit Hop', emoji: '🍎', run: (kid) => open(HOP, (g) => g(kid)) },
    ispy: { name: 'I Spy', emoji: '🔍', run: (kid) => openTogether(kid, 'soloIspy') },
    fishhunt: { name: 'Find the fish', emoji: '🤿', run: (kid) => openTogether(kid, 'soloFishHunt') },
    tower: { name: 'Build a tower', emoji: '🧱', run: (kid) => openTogether(kid, 'soloTower') },
    simon: { name: 'Simon says', emoji: '🚦', run: (kid) => openTogether(kid, 'soloSimon') },
    ttt: { name: 'Tic-tac-toe', emoji: '#️⃣', run: (kid) => openTogether(kid, 'soloTtt') },
    four: { name: 'Four in a row', emoji: FOUR_ICON, run: (kid) => openTogether(kid, 'soloFour') },
    draw: { name: 'Peekaboo pictures', emoji: '🙈', run: (kid) => openTogether(kid, 'soloDraw') },
    island: { name: 'Treasure Island', emoji: '🏝️', run: (kid) => openTogether(kid, 'soloIsland') },
    monsters: { name: 'Monster Maker', emoji: '👾', run: (kid) => openTogether(kid, 'soloMonsters') },
    hockey: { name: 'Air hockey', emoji: '🏒', run: (kid) => open(HOCKEY, (g) => g(kid)) },
    hoops: { name: 'Hoops', emoji: '🏀', run: (kid) => openTogether(kid, 'soloHoops') },
    wobble: { name: 'Wobble Bridge', emoji: '🌉', run: (kid) => open(WOBBLE, (g) => g(kid)) },
    rescue: { name: 'Rescue Team', emoji: '🚒', run: (kid) => open(RESCUE, (g) => g(kid)) },
    marble: { name: 'Marble Run', emoji: '🔮', run: (kid) => open(MARBLE, (g) => g(kid)) },
    wobbleold: { as: 'wobble', name: 'Old favourites', emoji: '🌉', run: (kid) => open(WOBBLE_OLD, (g) => g(kid)) }, // (from the Wobble Bridge's own screen)
    marbleold: { as: 'marble', name: 'Old favourites', emoji: '🔮', run: (kid) => open(MARBLE_OLD, (g) => g(kid)) }, // (from the Marble Run's own screen)
    paths: { name: 'Color Paths', emoji: '🔗', run: (kid) => open(PUZZLES, (g) => g.colorPaths(kid)) },
    genius: { name: 'Worm Genius', emoji: '🧠', run: (kid) => open(GENIUS, (g) => g(kid)) },
    worms: { name: 'Wiggly Worms', emoji: '🪱', run: (kid) => open(WORMS, (g) => g(kid)) },
    pipes: { name: 'Pipe Spin', emoji: '🚰', run: (kid) => open(PUZZLES, (g) => g.pipeSpin(kid)) },
    adventure: { name: 'My adventure', emoji: '🗺️', run: (kid) => open(ADVENTURE, (g) => g(kid)) },
    hero: { name: 'My character', emoji: '🌟', run: (kid) => heroPick(kid) },
    garden: { name: 'Our garden', emoji: '🌷', run: (kid) => open(GARDEN, (g) => g(kid, soloShell)) },
    trophies: { name: 'Club trophies', emoji: '🏆', run: (kid) => open(TROPHY, (g) => g.screen(kid, soloShell)) },
    copy: { name: 'Copy my picture', emoji: '🎨', run: (kid) => openTogether(kid, 'soloCopy') },
    hide: { name: 'Hide and seek', emoji: '🌳', run: (kid) => openTogether(kid, 'soloHide') },
    potato: { name: 'Hot potato', emoji: '🥔', run: (kid) => openTogether(kid, 'soloPotato') },
  };

  /* ---------- playing together ---------- */
  const SEND = [
  '🦄', '🐶', '🦖', '🌈', '🚀', '🍦', '⭐', '💖', '🐱', '🎉', '🦋', '🤪',
  '🐼', '🐸', '🦁', '🐧', '🐬', '🦒', '🐢', '🐙', '🦊', '🐰', '🐝', '🦕',
  '🍕', '🍩', '🧁', '🍓', '🍭', '🎂', '⚽', '🏆', '👑', '🤖', '👻', '🧸',
  '🌟', '🌻', '🌙', '🔥', '❄️', '🎈', '🎁', '🚗', '🚂', '✈️', '😂', '😘',
];

  function setupNeeded(err) {
    return /permission|insufficient/i.test(String(err?.code || err?.message || ''));
  }
  function showSetup(kid, err) {
    const box = app.querySelector('.together-status');
    if (!box || box.dataset.shown) return;
    box.dataset.shown = '1';
    const resting = /resource-exhausted|quota/i.test(String(err?.code || err?.message || ''));
    box.innerHTML = resting
      ? `<p class="backup-status warn">🌙 Playing together is resting until tomorrow (today's free sharing is used up). Games on your own still work!</p>`
      : setupNeeded(err)
      ? `<p class="backup-status warn">Playing together isn't switched on yet. Grown-ups: it needs one change to the Firebase rules (see "Playing together" in FIREBASE-SETUP.md).</p>`
      : `<p class="backup-status warn">Playing together can't connect on this iPad right now. Tap Try again, or play on your own for now.
          <button class="btn ghost small" onclick="location.reload()">Try again</button>
          <small class="err-code">(${esc(String(err?.code || err?.name || 'error'))}: ${esc(String(err?.message || err).slice(0, 120))})</small></p>`;
  }
  // Which together game is on screen ('island', 'draw', …), or 'menu' for the Play together menu.
  const TOGETHER_GAMES = {
    menu: ['🤝', 'Play together'], roll: ['🟠', 'Roll Along'], rescue: ['🚒', 'Rescue Team'], hop: ['🍎', 'Fruit Hop'], marble: ['🔮', 'Marble Run'], wobble: ['🌉', 'Wobble Bridge'], draw: ['🖍️', 'Draw & guess'], four: [FOUR_ICON, 'Four in a row'],
    island: ['🏝️', 'Treasure Island'], monsters: ['👾', 'Monster swap'], memory: ['🃏', 'Memory match'], spot: ['👀', 'Find the match'], pong: ['🏓', 'Pass the ball'], hockey: ['🏒', 'Air hockey'], shootout: ['⚽', 'Soccer shootout'], hoops: ['🏀', 'Hoops'],
    fill: ['🫙', 'Fill the jar'], ttt: ['#️⃣', 'Tic-tac-toe'], copy: ['🎨', 'Copy my picture'], hide: ['🌳', 'Hide and seek'],
    potato: ['🥔', 'Hot potato'], tower: ['🧱', 'Build a tower'], simon: ['🚦', 'Simon says'], ispy: ['🔍', 'I spy'], race: ['🐟', 'Fish race'],
  };
  // The Together screen this device is on: 'menu', a game ('memory'), or a group's game ('memory~a+b').
  const gameNow = () => {
    const m = location.hash.match(/\/together\/([^/?#]+)/);
    if (!m) return 'menu';
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return m[1];
    }
  };
  const gameLabel = (g) => TOGETHER_GAMES[String(g).split('~')[0]] || ['🎮', 'a game'];
  const groupHref = (kid, arg) => kidHref(kid, `together/${encodeURIComponent(arg)}`);

  // Tell the other iPads this kid is here, and in which game, every 10 seconds while on a Together screen
  // (every 20 once today's allowance is running low: see live.pace() in cloud.js).
  // ('here' holds { [kidId]: time, [kidId + '@']: game }; the '@' entries are ignored by older versions.)
  function presence(kid, onError) {
    // Only while the app is on screen: every ping is a read on each other device watching.
    let at = 0;
    const ping = () => {
      if (document.hidden || Date.now() - at < (live.pace?.() === 'slow' ? 20000 : 10000) - 1000) return;
      at = Date.now();
      live.update('here', { [kid.id]: Date.now(), [`${kid.id}@`]: gameNow() }).catch(onError);
    };
    ping();
    every(ping, 2000);
  }
  // "Who's here" is judged on this iPad's own clock: a sibling counts as here if a fresh ping from them
  // arrived within PRESENCE_MS. (Comparing against the timestamp they wrote breaks when the two iPads'
  // clocks disagree.)
  const lastPing = {};
  const heardAt = {};
  const whereNow = {}; // kidId -> the game they said they're in (missing for older versions)
  // With `game`, only the kids in that game count (or who don't say where they are).
  function freshHere(rec, game) {
    const now = Date.now();
    for (const [id, v] of Object.entries(rec || {})) {
      if (id.endsWith('@')) {
        whereNow[id.slice(0, -1)] = v;
        continue;
      }
      if (lastPing[id] === v) continue;
      // A changed value means they just pinged. The very first value only counts if it looks recent.
      if (lastPing[id] !== undefined || Math.abs(now - Number(v)) < PRESENCE_MS) heardAt[id] = now;
      lastPing[id] = v;
    }
    if (!game) return { ...heardAt };
    return Object.fromEntries(Object.entries(heardAt).filter(([id]) => !whereNow[id] || whereNow[id] === game));
  }
  const isFresh = (id) => heardAt[id] && Date.now() - heardAt[id] < PRESENCE_MS;
  // Someone from `ids` is in this game right now: then a game of theirs isn't abandoned.
  const inUse = (ids, me) => (ids || []).some((id) => id !== me && isFresh(id) && (!whereNow[id] || whereNow[id] === gameNow()));
  // "Start anyway": if the here-check is ever wrong, a grown-up can start a together game regardless.
  let forceUntil = 0;

  // Each friend, and where they are: in this game, in another one, or away.
  function friendsHTML(kid, here) {
    const now = Date.now();
    const mine = gameNow();
    return others(kid)
      .map((k) => {
        const on = here[k.id] && now - here[k.id] < PRESENCE_MS;
        const g = whereNow[k.id];
        const same = on && (!g || g === mine);
        const where = !on ? '💤 away' : !g ? '' : g === mine && mine !== 'menu' ? '✅ here' : `${gameLabel(g)[0]} ${g === 'menu' ? 'choosing' : esc(gameLabel(g)[1])}`;
        return `<span class="pal${same ? ' on' : on ? ' near' : ''}" style="--kid:${k.color}"><span class="friend-avatar">${esc(k.avatar)}</span>${esc(k.name)}<i></i>${
          where ? `<small class="pal-where">${where}</small>` : ''
        }</span>`;
      })
      .join('');
  }

  // 📞 FaceTime: a grown-up saves each friend's FaceTime address on this device (⚙️ Settings). Tapping
  // a Call button hands over to FaceTime, which asks "Call …?" first. Nothing goes through Firebase.
  // An email (an Apple Account, like an iCloud address) is used as typed; a phone number loses its spaces, dashes and brackets.
  const callAddr = (id) => {
    const a = String((device.get('facetime') || {})[id] || '').trim();
    return a.includes('@') ? a.replace(/\s/g, '') : a.replace(/[\s().-]/g, '');
  };
  const callBtns = (k) =>
    callAddr(k.id)
      ? `<a class="btn ghost small call-btn" href="facetime-audio:${esc(encodeURI(callAddr(k.id)))}">📞 Call ${esc(k.name)}</a>` +
        `<a class="btn ghost small call-btn" href="facetime:${esc(encodeURI(callAddr(k.id)))}" aria-label="Video call ${esc(k.name)}">🎥</a>`
      : '';
  function callRow(kid) {
    const btns = others(kid).map(callBtns).join('');
    return btns ? `<div class="call-row">${btns}</div>` : '';
  }

  // "Who's playing?": before a group game, pick the players (see ROOM_GAMES). Friends on a Together screen
  // and not busy in another game start picked. A game this kid was invited into shows as "Join".
  function whoIsPlaying(kid, game) {
    const [emoji, name] = gameLabel(game);
    const friends = others(kid);
    let picked = null; // Set of player ids: who's free to play, until the kid taps someone
    let touched = false;
    let heard = false;
    app.innerHTML = shell(
      kid,
      `${emoji} ${esc(name)}`,
      kidHref(kid, 'together'),
      'Together',
      `<div class="together-status"></div>
      <h2 class="fun-h">Who's playing?</h2>
      <div class="who-join"></div>
      <div class="who-pick"></div>
      ${callRow(kid)}
      <div class="row who-go-row"><button class="btn go big-btn" data-who-go>▶️ Play</button></div>`
    );
    const fail = (err) => showSetup(kid, err);
    const free = (id) => isFresh(id) && (!whereNow[id] || whereNow[id] === 'menu' || whereNow[id] === game);
    const names = (list) => namesOf(list.map((p) => p.name));
    function paint() {
      if (!touched && heard) picked = new Set(friends.filter((f) => free(f.id)).map((f) => f.id).slice(0, FOR_TWO.has(game) ? 1 : 99));
      const sel = picked || new Set();
            if (!pick) return;
      pick.innerHTML = friends
        .map((f) => {
          const g = whereNow[f.id];
          const status = !isFresh(f.id)
            ? '💤 away'
            : !g || g === 'menu' || g === game
              ? '✅ here now'
              : `${gameLabel(g)[0]} in ${esc(gameLabel(g)[1])}`;
          return `<button class="who-btn${sel.has(f.id) ? ' on' : ''}" data-who="${esc(f.id)}" style="--kid:${f.color}" aria-pressed="${sel.has(f.id)}">
            <span class="friend-avatar">${esc(f.avatar)}</span><b>${esc(f.name)}</b><small>${status}</small><i class="who-check">${sel.has(f.id) ? '✔️' : ''}</i></button>`;
        })
        .join('');
      // Groups already playing this game that include this kid (they picked us): offer to join.
      const groups = new Map();
      for (const f of friends) {
        const g = whereNow[f.id];
        if (!isFresh(f.id) || !g || !g.startsWith(`${game}~`)) continue;
        const grp = parseRoom(g);
        if (grp?.members.includes(kid.id)) groups.set(g, grp);
      }
      const join = app.querySelector('.who-join');
      join.innerHTML = [...groups]
        .map(([arg, grp]) => {
          const with_ = grp.members.filter((id) => id !== kid.id).map(kidById).filter(Boolean);
          return `<button class="fun-tile together-tile who-join-btn" data-join="${esc(arg)}"><span class="fun-emoji">👋</span>
            <span><b>Join ${esc(names(with_))}</b><small>They're playing ${esc(name)} with you</small></span></button>`;
        })
        .join('');
      const chosen = friends.filter((f) => sel.has(f.id));
      const go = app.querySelector('[data-who-go]');
      if (go) go.textContent = chosen.length ? `▶️ Play with ${names(chosen)}` : '▶️ Play on my own';
    }
    presence(kid, fail);
    cur.cleanup.push(live.watch('here', (rec) => (freshHere(rec), (heard = true), paint()), fail));
    every(paint, 2000);
    paint();
    listen((e) => {
      const b = e.target.closest('[data-who]');
      if (b) {
        picked ||= new Set();
        touched = true;
        const id = b.dataset.who;
        if (FOR_TWO.has(game) && !picked.has(id)) picked.clear();
        picked.has(id) ? picked.delete(id) : picked.add(id);
        chime([picked.has(id) ? 659.25 : 440]);
        return paint();
      }
      const j = e.target.closest('[data-join]');
      if (j) return (location.hash = groupHref(kid, j.dataset.join));
      if (!e.target.closest('[data-who-go]')) return;
      const ids = [...(picked || [])];
      const arg = roomArg(game, [kid.id, ...ids]);
      // Everyone picked who isn't already in that group's game gets a Join / Not now pop-up.
      const ask = ids.filter((id) => !(isFresh(id) && whereNow[id] === arg));
      if (ask.length) invite(kid, ask, arg).catch(() => {});
      location.hash = groupHref(kid, arg);
    });
  }

  function together(kid) {
    let here = {};
    app.innerHTML = shell(
      kid,
      '🤝 Play together',
      kidHref(kid, 'play'),
      'Games',
      `<div class="together-status"></div>
      <div class="pals">${friendsHTML(kid, here)}</div>
      ${callRow(kid)}
      <a class="fun-tile together-tile" href="${kidHref(kid, 'together/roll')}"><span class="fun-emoji">🟠</span>
        <span><b>Roll Along together</b><small>Race on the same track, or hunt for stars as a team</small></span></a>
      <a class="fun-tile together-tile${isNew(kid, 'together/rescue') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/rescue')}"><span class="fun-emoji">🚒</span>
        <span><b>Rescue Team</b><small>One rolls the ball, one opens the way. Bring the lost friends home!</small></span></a>
      <a class="fun-tile together-tile${isNew(kid, 'together/hop') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/hop')}"><span class="fun-emoji">🍎</span>
        <span><b>Fruit Hop</b><small>Fill one big glass together, or one throws and one hops</small></span></a>
      <a class="fun-tile together-tile${isNew(kid, 'together/marble') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/marble')}"><span class="fun-emoji">🔮</span>
        <span><b>Marble Run</b><small>Each iPad is half a machine: the marbles roll from one to the other</small></span></a>
      <a class="fun-tile together-tile${isNew(kid, 'together/wobble') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/wobble')}"><span class="fun-emoji">🌉</span>
        <span><b>Wobble Bridge</b><small>Each iPad looks after one side of the bridge, or take turns piling</small></span></a>
      <div class="fun-tiles big">
        <a class="fun-tile${isNew(kid, 'together/draw') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/draw')}"><span class="fun-emoji">🖍️</span><span>Draw &amp; guess</span></a>
        <a class="fun-tile${isNew(kid, 'together/four') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/four')}"><span class="fun-emoji">${FOUR_ICON}</span><span>Four in a row<small class="turn-badge" data-badge="four"></small></span></a>
        <a class="fun-tile${isNew(kid, 'together/island') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/island')}"><span class="fun-emoji">🏝️</span><span>Treasure Island<small class="turn-badge" data-badge="island"></small></span></a>
        <a class="fun-tile${isNew(kid, 'together/monsters') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/monsters')}"><span class="fun-emoji">👾</span><span>Monster swap<small class="turn-badge" data-badge="monsters"></small></span></a>
        <a class="fun-tile${isNew(kid, 'game/garden') ? ' new-tile' : ''}" href="${kidHref(kid, 'game/garden')}"><span class="fun-emoji">🌷</span><span>Our garden</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/memory')}"><span class="fun-emoji">🃏</span><span>Memory match</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/spot')}"><span class="fun-emoji">👀</span><span>Find the match</span></a>
        <a class="fun-tile${isNew(kid, 'together/shootout') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/shootout')}"><span class="fun-emoji">⚽</span><span>Soccer shootout</span></a>
        <a class="fun-tile${isNew(kid, 'together/hoops') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/hoops')}"><span class="fun-emoji">🏀</span><span>Hoops</span></a>
        <a class="fun-tile${isNew(kid, 'together/hockey') ? ' new-tile' : ''}" href="${kidHref(kid, 'together/hockey')}"><span class="fun-emoji">🏒</span><span>Air hockey</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/pong')}"><span class="fun-emoji">🏓</span><span>Pass the ball</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/fill')}"><span class="fun-emoji">🫙</span><span>Fill the jar together</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/ttt')}"><span class="fun-emoji">#️⃣</span><span>Tic-tac-toe</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/copy')}"><span class="fun-emoji">🎨</span><span>Copy my picture</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/hide')}"><span class="fun-emoji">🌳</span><span>Hide and seek</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/potato')}"><span class="fun-emoji">🥔</span><span>Hot potato</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/tower')}"><span class="fun-emoji">🧱</span><span>Build a tower</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/simon')}"><span class="fun-emoji">🚦</span><span>Simon says</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/ispy')}"><span class="fun-emoji">🔍</span><span>I spy</span></a>
        <a class="fun-tile" href="${kidHref(kid, 'together/race')}"><span class="fun-emoji">🐟</span><span>Fish race</span></a>
      </div>
      <h2 class="fun-h">💌 Send a sticker</h2>
      <div class="send-grid">${SEND.map((e) => `<button class="send-btn" data-send="${e}">${e}</button>`).join('')}</div>
      <div class="send-to" hidden></div>`
    );
    const fail = (err) => {
      showSetup(kid, err);
    };
    presence(kid, fail);
    const stop = live.watch(
      'here',
      (rec) => {
        here = freshHere(rec);
        const box = app.querySelector('.pals');
        if (box) box.innerHTML = friendsHTML(kid, here);
      },
      fail
    );
    cur.cleanup.push(stop);
    // "Your turn!" on games played by turns (Four in a row, Treasure Island)
    const turns = { four: {}, island: false, monsters: false };
    const badge = () => {
      const f = app.querySelector('[data-badge="four"]');
      const mine = Object.values(turns.four).filter(Boolean).length;
      if (f) f.textContent = mine ? `⏰ Your turn${mine > 1 ? ` ×${mine}` : ''}!` : '';
      const i = app.querySelector('[data-badge="island"]');
      if (i) i.textContent = turns.island ? '⏰ Your turn!' : '';
      const m = app.querySelector('[data-badge="monsters"]');
      if (m) m.textContent = turns.monsters ? '⏰ Your turn!' : '';
    };
    for (const o of others(kid)) {
      cur.cleanup.push(
        live.watch(`four-${[kid.id, o.id].sort().join('-')}`, (r) => {
          const cols = r?.cols || {};
          const full = Object.values(cols).reduce((n, c) => n + (c?.length || 0), 0) >= 42;
          turns.four[o.id] = !!(r?.id && r.turn === kid.id && !full && !fourDone(cols));
          badge();
        }, () => {})
      );
    }
    cur.cleanup.push(
      live.watch('monstergames', (r) => {
        turns.monsters = Object.values(r || {}).some((g) => g && !g.done && g.turn === kid.id && Date.now() - (g.at || 0) < 7 * 864e5);
        badge();
      }, () => {})
    );
    cur.cleanup.push(
      live.watch('islandgames', (r) => {
        turns.island = Object.values(r || {}).some((g) => g && !g.winner && g.turn === kid.id);
        badge();
      }, () => {})
    );
    every(() => {
      const box = app.querySelector('.pals');
      if (box) box.innerHTML = friendsHTML(kid, here);
    }, 5000);
    later(() => say('Play together!'), 200);
    // Send a sticker: tap one, then who gets it (straight away when there's only one friend, or only one here).
    let picked = null;
    const sendTo = app.querySelector('.send-to');
    const sendSticker = (to) => {
      if (!picked || !to.length) return;
      const mail = {};
      for (const k of to) mail[k.id] = { emoji: picked.emoji, from: kid.id, id: uid(), at: Date.now() };
      live.update('mail', mail).catch(fail);
      const b = picked.btn;
      b.classList.remove('sent', 'picked');
      void b.offsetWidth;
      b.classList.add('sent');
      chime([880, 1174.66]);
      say(to.length === others(kid).length && to.length > 1 ? 'Sent to everyone!' : `Sent to ${namesOf(to.map((k) => k.name))}!`);
      picked = null;
      sendTo.hidden = true;
      sendTo.innerHTML = '';
    };
    listen((e) => {
      const t = e.target.closest('[data-send-to]');
      if (t) return sendSticker(t.dataset.sendTo === '*' ? others(kid) : [kidById(t.dataset.sendTo)].filter(Boolean));
      const b = e.target.closest('[data-send]');
      if (!b) return;
      const list = others(kid);
      if (!list.length) return;
      app.querySelectorAll('.send-btn.picked').forEach((x) => x.classList.remove('picked'));
      picked = { emoji: b.dataset.send, btn: b };
      const hereNow = list.filter((k) => isFresh(k.id));
      if (list.length === 1) return sendSticker(list);
      if (hereNow.length === 1) return sendSticker(hereNow);
      b.classList.add('picked');
      const order = [...hereNow, ...list.filter((k) => !isFresh(k.id))];
      sendTo.innerHTML =
        `<b class="send-to-q">Send ${esc(picked.emoji)} to…</b>` +
        order
          .map(
            (k) => `<button class="who-btn on" data-send-to="${esc(k.id)}" style="--kid:${esc(k.color)}">
              <span class="friend-avatar">${esc(k.avatar)}</span><b>${esc(k.name)}</b><small>${isFresh(k.id) ? '✅ here' : '💤 away'}</small></button>`
          )
          .join('') +
        `<button class="who-btn on" data-send-to="*"><span class="friend-avatar">🎉</span><b>Everyone</b><small>${list.length} friends</small></button>`;
      sendTo.hidden = false;
      sendTo.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      say('Who gets it?');
    });
  }

  // Memory match, Find the match and Pass the ball live in together.js.
  // My fish tank: decorate it and look after the fish (tank.js).
  const TANK = once(async () => (await import('./tank.js')).tankGame({
    app,
    live,
    esc,
    uid,
    say,
    chime,
    celebrate,
    later,
    every,
    onCleanup: (fn) => cur?.cleanup.push(fn),
    kids: () => ctx.data().kids,
    soloShell,
  }));

  // Club trophies: this week's challenge (trophies.js). Games report scores with report().
  const TROPHY = once(async () => (await import('./trophies.js')).trophyGames({
    app,
    live,
    esc,
    say,
    chime,
    celebrate,
    device,
    listen,
    later,
    onCleanup: (fn) => cur?.cleanup.push(fn),
    kidHref,
    kids: () => ctx.data().kids,
  }));
  // My adventure: a path that strings the games together (adventure.js). A game calls won() when a round is finished;
  // if it was the one picked at a stop on the map, a button back to the map comes up.
  const ADVENTURE = once(async () => adventureGame({ app, esc, say, chime, celebrate, device, listen, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell, hero, games: GAMES, href: kidHref }));
  function won() {
    const [id, sub, game] = cur?.key.split('/') || [], next = sub === 'game' && afterWin(device.get(`adventure.${id}`), game);
    if (!next) return;
    device.set(`adventure.${id}`, next);
    const a = document.createElement('a');
    a.className = 'adv-back';
    a.href = kidHref(kidById(id), 'game/adventure');
    a.innerHTML = '<span>🎁</span> See your surprise!';
    document.body.append(a);
    cur.cleanup.push(() => a.remove());
  }
  const report = (...a) => TROPHY().then((t) => t.report(...a)).catch(() => {});

  // Our garden: one garden for the whole Game Club (garden.js).
  const GARDEN = once(async () => (await import('./garden.js')).gardenGame({ app, live, esc, say, chime, celebrate, later, every, listen, onCleanup: (fn) => cur?.cleanup.push(fn), kidById, hero, kids: () => ctx.data().kids }));

  // Roll Along: roll a ball along a sky track without falling off (roll.js).
  const ROLL = once(async () => (await import('./roll.js')).rollGame({
    report,
    won,
    hero,
    app,
    say,
    esc,
    live: roomLive,
    others: (kid) => roomOthers(kid),
    onCleanup: (fn) => cur?.cleanup.push(fn),
    playHref: (kid) => kidHref(kid, 'play'),
    togetherHref: (kid) => (canTogether(kid) ? kidHref(kid, 'together/roll') : null),
    soloShell,
  }));

  // Fruit Hop: smoothies for 24 animals, and a run as far as you can (hop3.js; without 3D the first one, hop.js).
  const HOP = once(async () => {
    const k = { report, won, hero, app, say, esc, device, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell };
    if ((await import('./roll3-play.js')).canPlay3()) return (await import('./hop3.js')).hop3Game({ ...k, getAudio, live: roomLive, others: (kid) => roomOthers(kid), family: others, backHref: (kid, party) => kidHref(kid, party ? 'together' : 'play') });
    return (await import('./hop.js')).hopGame({ ...k, live, others, playHref: (kid) => kidHref(kid, 'play') });
  });

  // Air hockey: eight to play against, a winning streak, number shoot, trick shots, and up to four round one iPad (hockey.js).
  const HOCKEY = once(async () => (await import('./hockey.js')).hockeyGame({
    app,
    won,
    hero,
    say,
    esc,
    device,
    getAudio,
    live: roomLive,
    others: (kid) => roomOthers(kid),
    kids: () => ctx.data().kids,
    onCleanup: (fn) => cur?.cleanup.push(fn),
    playHref: (kid) => kidHref(kid, 'play'),
    togetherHref: (kid) => (canTogether(kid) ? kidHref(kid, 'together/hockey') : null),
    soloShell,
  }));

  // Color Paths and Pipe Spin (puzzles.js): on this iPad only.
  // Wobble Bridge: 40 bridges, piling up, numbers, two together (wobble3.js). The first one (wobble.js) is what iPads without 3D
  // have, and it is the new one's "Old favourites".
  const firstWobble = async (soloShell) => (await import('./wobble.js')).wobbleGame({ app, won, hero, heroHref: (kid) => kidHref(kid, 'game/hero'), esc, say, chime, celebrate, device, live, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell });
  const WOBBLE = once(async () => {
    if (!(await import('./roll3-play.js')).canPlay3()) return firstWobble(soloShell);
    return (await import('./wobble3.js')).wobble3Game({ app, won, hero, esc, say, device, getAudio, live: roomLive, others: (kid) => roomOthers(kid), family: others, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell, backHref: (kid, party) => kidHref(kid, party ? 'together' : 'play'), oldHref: (kid) => kidHref(kid, 'game/wobbleold'), twoHref: (kid) => kidHref(kid, 'together/wobble') });
  });
  const WOBBLE_OLD = once(() => firstWobble((kid, title, body) => shell(kid, title, kidHref(kid, 'game/wobble'), 'Wobble Bridge', body)));
  // Rescue Team: one rolls, the other opens the way (rescue3.js; without 3D the first one, rescue.js on Roll Along's screen).
  const RESCUE = once(async () => {
    const k = { won, live: roomLive, device, esc, say, others: (kid) => roomOthers(kid), onCleanup: (fn) => cur?.cleanup.push(fn), backHref: (kid, party) => kidHref(kid, party ? 'together' : 'play') };
    if ((await import('./roll3-play.js')).canPlay3()) return (await import('./rescue3.js')).rescue3Game({ ...k, app, hero, getAudio, soloShell });
    const [roll, { rescueGame }] = await Promise.all([ROLL(), import('./rescue.js')]);
    return rescueGame({ ...k, roll, chime, celebrate });
  });
  // Marble Run: 48 puzzles, a tower that never ends, machines of your own (marble3.js). The first one (marble.js) is what iPads
  // without 3D have, and its puzzles and machines are the new one's "Old favourites".
  const firstMarble = async (soloShell) => (await import('./marble.js')).marbleGame({ app, won, esc, say, chime, celebrate, device, live, uid, kidById, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell });
  const MARBLE = once(async () => {
    if (!(await import('./roll3-play.js')).canPlay3()) return firstMarble(soloShell);
    return (await import('./marble3.js')).marble3Game({ app, won, hero, esc, say, device, uid, getAudio, live: roomLive, others: (kid) => roomOthers(kid), family: others, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell, backHref: (kid, party) => kidHref(kid, party ? 'together' : 'play'), oldHref: (kid) => kidHref(kid, 'game/marbleold'), twoHref: (kid) => kidHref(kid, 'together/marble') });
  });
  const MARBLE_OLD = once(() => firstMarble((kid, title, body) => shell(kid, title, kidHref(kid, 'game/marble'), 'Marble Run', body)));
  const GENIUS = once(async () => (await import('./genius.js')).geniusGame({ app, won, esc, say, chime, celebrate, device, live, kidById, kids: () => ctx.data().kids, getAudio, soundOn, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell }));
  const WORMS = once(async () => (await import('./worms.js')).wormGame({ app, won, esc, say, chime, celebrate, device, getAudio, soundOn, href: kidHref, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell }));
  const PUZZLES = once(async () => (await import('./puzzles.js')).puzzleGames({ app, won, esc, say, chime, celebrate, device, onCleanup: (fn) => cur?.cleanup.push(fn), soloShell }));

  const DRESSUP = once(async () => (await import('./dressup.js')).dressUpGame({ app, device, esc, say, chime, celebrate, listen, soloShell }));

  const TOGETHER = once(async () => (await import('./together.js')).togetherGames({
    report,
    won,
    hero,
    getAudio,
    app,
    device,
    live: roomLive,
    esc,
    uid,
    kidById,
    say,
    chime,
    celebrate,
    later,
    every,
    listen,
    shuffle,
    others: (kid) => roomOthers(kid),
    couch: (kid) => (ctx.data().home || []).filter((p) => p.id !== kid.id), // others on this iPad, for two players on one iPad
    presence,
    friendsHTML,
    PRESENCE_MS,
    onCleanup: (fn) => cur?.cleanup.push(fn),
    shell: (kid, title, body) => shell(kid, title, kidHref(kid, 'together'), 'Together', body),
    soloShell,
    freshHere,
    inUse,
    invite,
    gameNow,
    gameLabel,
    invites: () => invites,
    takeJoin: () => {
      const g = joinGid;
      joinGid = null;
      return g;
    },
    syncProblem: () => !!store.disconnected,
    forced: () => Date.now() < forceUntil,
    force: () => (forceUntil = Date.now() + 30 * 60000),
    kids: () => ctx.data().kids,
    failFor: (kid) => (err) => {
      showSetup(kid, err);
    },
  }));

  /* ---------- stickers sent by a sibling: pop up on any of the kid's screens ---------- */
  const seen = new Set();
  let mailbox = {};
  let mailReady = false;
  function showMail() {
    const m = location.hash.match(/^#\/p\/([^/]+)/);
    const kid = m ? kidById(decodeURIComponent(m[1])) : null;
    const msg = kid && mailbox[kid.id];
    if (!msg || seen.has(msg.id)) return;
    seen.add(msg.id);
    if (Date.now() - (msg.at || 0) > 60000) return; // too old to be a surprise
    const from = kidById(msg.from);
    const el = document.createElement('div');
    el.className = 'mail-pop';
    el.innerHTML = `<div class="mail-card" style="--kid:${from?.color || '#8b5cf6'}"><div class="mail-emoji">${esc(msg.emoji)}</div><p>From ${esc(from?.avatar || '')} ${esc(from?.name || 'someone')}</p></div>`;
    document.body.append(el);
    el.addEventListener('click', () => el.remove());
    setTimeout(() => el.remove(), 4000);
    chime([783.99, 987.77, 1174.66]);
    say(`${from?.name || 'Someone'} sent you a sticker!`);
  }
  /* ---------- invitations: "Shae wants to play Treasure Island!" ---------- */
  // live record 'invites': { [toKidId]: { id, from, game, gid?, at, answer?: 'yes' | 'no' } }
  const INVITE_MS = 3 * 60000; // an invitation older than this is ignored
  let invites = {};
  let joinGid = null;
  const answeredInvites = new Set();
  function invite(from, toIds, game, extra = {}) {
    const at = Date.now();
    const change = {};
    // answer and gid are cleared on purpose: saving merges into the last invitation, which may have them.
    for (const id of toIds) change[id] = { id: uid(), from: from.id, game, at, gid: null, answer: null, answeredAt: null, ...extra };
    return live.update('invites', change);
  }
  function showInvite() {
    const m = location.hash.match(/^#\/p\/([^/]+)/);
    const kid = m ? kidById(decodeURIComponent(m[1])) : null;
    const inv = kid && invites[kid.id];
    document.querySelector('.invite-pop')?.remove();
    if (!inv || inv.answer || answeredInvites.has(inv.id) || Date.now() - (inv.at || 0) > INVITE_MS) return;
    if (gameNow() === inv.game && !inv.gid) return; // already there
    const from = kidById(inv.from);
    const [emoji, name] = gameLabel(inv.game);
    const el = document.createElement('div');
    el.className = 'mail-pop invite-pop';
    el.innerHTML = `<div class="mail-card invite-card" style="--kid:${from?.color || '#8b5cf6'}">
      <div class="mail-emoji">${emoji}</div>
      <p><b>${esc(from?.avatar || '')} ${esc(from?.name || 'Someone')}</b> wants to play <b>${esc(name)}</b>!</p>
      <div class="row"><button class="btn go" data-inv="yes">✅ Join</button><button class="btn ghost" data-inv="no">Not now</button></div>
      ${from && callAddr(from.id) ? `<div class="row">${callBtns(from)}</div>` : ''}</div>`;
    document.body.append(el);
    const answer = (yes) => {
      answeredInvites.add(inv.id);
      el.remove();
      live.update('invites', { [kid.id]: { ...inv, answer: yes ? 'yes' : 'no', answeredAt: Date.now() } }).catch(() => {});
      if (yes) {
        joinGid = inv.gid || null; // Treasure Island opens that game (see takeJoin)
        const target = groupHref(kid, inv.game);
        if (location.hash === target) window.dispatchEvent(new CustomEvent('join-game'));
        else location.hash = target;
      } else if (inv.game === 'island' && inv.gid) TOGETHER().then((t) => t.get('leaveIsland')).then((f) => f(kid, inv.gid)).catch(() => {});
      else if (inv.game === 'monsters' && inv.gid) TOGETHER().then((t) => t.get('leaveMonsters')).then((f) => f(kid, inv.gid)).catch(() => {});
    };
    el.querySelector('[data-inv="yes"]').onclick = () => answer(true);
    el.querySelector('[data-inv="no"]').onclick = () => answer(false);
    chime([659.25, 880, 1046.5]);
    say(`${from?.name || 'Someone'} wants to play ${name}!`);
    // Not answered in time: it goes away by itself (the game won't wait for them).
    setTimeout(() => el.isConnected && (el.remove(), answeredInvites.add(inv.id)), Math.max(5000, INVITE_MS - (Date.now() - inv.at)));
  }

  /* ---------- whose turn it is, for the "Who's playing?" screen ---------- */
  // { kidId: { four: n, island: n, monsters: n } }, kept up to date while the app is open.
  const turnsNow = {};
  const turnRecs = { four: {}, island: {}, monsters: {} };
  function countTurns() {
    const kids = ctx.data().kids;
    for (const k of kids) {
      const t = { four: 0, island: 0, monsters: 0 };
      for (const r of Object.values(turnRecs.four)) {
        const cols = r?.cols || {};
        const full = Object.values(cols).reduce((n, c) => n + (c?.length || 0), 0) >= 42;
        if (r?.id && r.turn === k.id && !full && !fourDone(cols)) t.four++;
      }
      for (const g of Object.values(turnRecs.island)) if (g && !g.winner && g.turn === k.id) t.island++;
      for (const g of Object.values(turnRecs.monsters)) if (g && !g.done && g.turn === k.id && Date.now() - (g.at || 0) < 7 * 864e5) t.monsters++;
      turnsNow[k.id] = t;
    }
    window.dispatchEvent(new Event('turns'));
  }
  let turnsWatched = false;
  function watchTurns() {
    if (turnsWatched || !live) return;
    turnsWatched = true;
    const kids = ctx.data().kids;
    for (let i = 0; i < kids.length; i++)
      for (let j = i + 1; j < kids.length; j++) {
        const name = `four-${[kids[i].id, kids[j].id].sort().join('-')}`;
        live.watch(name, (r) => ((turnRecs.four[name] = r), countTurns()), () => {});
      }
    live.watch('islandgames', (r) => ((turnRecs.island = r || {}), countTurns()), () => {});
    live.watch('monstergames', (r) => ((turnRecs.monsters = r || {}), countTurns()), () => {});
  }
  // The "your turn" lines for one player: [{ emoji, text, href }]
  function turnsOf(kid) {
    const t = turnsNow[kid.id] || {};
    const out = [];
    if (t.island) out.push({ emoji: '🏝️', text: 'Treasure Island', href: kidHref(kid, 'together/island') });
    if (t.four) out.push({ emoji: FOUR_ICON, text: `Four in a row${t.four > 1 ? ` ×${t.four}` : ''}`, href: kidHref(kid, 'together/four') });
    if (t.monsters) out.push({ emoji: '👾', text: 'Monster swap', href: kidHref(kid, 'together/monsters') });
    return out;
  }

  function start() {
    if (!live) return;
    live.watch('heroes', heardHeroes, () => {});
    watchTurns();
    live.watch(
      'invites',
      (rec) => {
        invites = rec || {};
        showInvite();
      },
      () => {}
    );
    window.addEventListener('hashchange', showInvite);
    live.watch(
      'mail',
      (rec) => {
        mailbox = rec || {};
        if (!mailReady) {
          // Stickers sent before the app opened don't pop up.
          for (const m of Object.values(mailbox)) if (m?.id && Date.now() - (m.at || 0) > 60000) seen.add(m.id);
          mailReady = true;
        }
        showMail();
      },
      () => {}
    );
    window.addEventListener('hashchange', showMail);
  }

  return { render, leave, start, turnsOf, isRoute: (sub) => ['play', 'game', 'together'].includes(sub) };
}
