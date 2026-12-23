/*
 * ispy.js — I Spy games, played in busy picture scenes (farm, ocean, space, toys, reef):
 *
 *   I Spy list       (Play menu)    find the 5 things in the list under the picture
 *   Find the fish    (Play menu)    Addison and Ellis are hiding in a busy reef: find them (and 3 more things)
 *   I spy, together  (Play together) one kid secretly picks something; the other gets a clue
 *                                    ("I spy something that starts with B") and finds it
 *
 * Scenes are built from a seed, so both iPads draw exactly the same picture in the together game.
 */
import { betta, fishFor } from './fish.js';

// [emoji, name, colour (only where it's clear), group]
const THEMES = {
  farm: {
    name: 'Farm', emoji: '🚜', sky: ['#bae6fd', '#e0f2fe'], ground: '#86efac',
    items: [
      ['🐄', 'cow', null, 'animal'], ['🐷', 'pig', 'pink', 'animal'], ['🐔', 'chicken', 'white', 'animal'], ['🐑', 'sheep', 'white', 'animal'],
      ['🐴', 'horse', 'brown', 'animal'], ['🐶', 'dog', 'brown', 'animal'], ['🐱', 'cat', 'orange', 'animal'], ['🐤', 'chick', 'yellow', 'animal'],
      ['🌻', 'sunflower', 'yellow', 'plant'], ['🍎', 'apple', 'red', 'food'], ['🥕', 'carrot', 'orange', 'food'], ['🌽', 'corn', 'yellow', 'food'],
      ['🌳', 'tree', 'green', 'plant'], ['🍓', 'strawberry', 'red', 'food'], ['🥚', 'egg', 'white', 'food'], ['🐝', 'bee', 'yellow', 'animal'],
      ['🐸', 'frog', 'green', 'animal'], ['🐰', 'rabbit', 'white', 'animal'], ['🌷', 'tulip', 'pink', 'plant'], ['🍄', 'mushroom', 'red', 'plant'],
      ['🦆', 'duck', null, 'animal'], ['🐭', 'mouse', 'grey', 'animal'], ['🥛', 'milk', 'white', 'food'], ['🏠', 'house', null, 'thing'],
    ],
  },
  ocean: {
    name: 'Ocean', emoji: '🌊', sky: ['#38bdf8', '#0c4a6e'], ground: '#fde68a',
    items: [
      ['🐟', 'fish', 'blue', 'animal'], ['🐠', 'tropical fish', 'yellow', 'animal'], ['🐙', 'octopus', 'pink', 'animal'], ['🦀', 'crab', 'red', 'animal'],
      ['🐳', 'whale', 'blue', 'animal'], ['🐬', 'dolphin', 'blue', 'animal'], ['🦈', 'shark', 'grey', 'animal'], ['🐢', 'turtle', 'green', 'animal'],
      ['🦑', 'squid', 'pink', 'animal'], ['🐚', 'shell', null, 'thing'], ['⭐', 'star', 'yellow', 'thing'], ['🦞', 'lobster', 'red', 'animal'],
      ['⚓', 'anchor', null, 'thing'], ['🧜', 'mermaid', null, 'person'], ['🐡', 'blowfish', null, 'animal'], ['🦭', 'seal', 'grey', 'animal'],
      ['💎', 'diamond', 'blue', 'thing'], ['👑', 'crown', 'yellow', 'thing'], ['🪼', 'jellyfish', 'purple', 'animal'], ['🦐', 'shrimp', 'orange', 'animal'],
    ],
  },
  space: {
    name: 'Space', emoji: '🚀', sky: ['#1e1b4b', '#312e81'], ground: '#4c1d95',
    items: [
      ['🚀', 'rocket', null, 'vehicle'], ['🌙', 'moon', 'yellow', 'thing'], ['⭐', 'star', 'yellow', 'thing'], ['🪐', 'planet', 'orange', 'thing'],
      ['☀️', 'sun', 'yellow', 'thing'], ['👽', 'alien', 'green', 'person'], ['🛸', 'flying saucer', 'grey', 'vehicle'], ['🌍', 'earth', 'blue', 'thing'],
      ['☄️', 'comet', 'orange', 'thing'], ['🧑‍🚀', 'astronaut', 'white', 'person'], ['🛰️', 'satellite', 'grey', 'thing'], ['🔭', 'telescope', null, 'thing'],
      ['🤖', 'robot', 'grey', 'person'], ['👾', 'monster', 'purple', 'person'], ['🌈', 'rainbow', null, 'thing'], ['💫', 'dizzy star', 'yellow', 'thing'],
      ['🔦', 'flashlight', null, 'thing'], ['🧀', 'cheese', 'yellow', 'food'], ['🎈', 'balloon', 'red', 'toy'], ['🍕', 'pizza', null, 'food'],
    ],
  },
  toys: {
    name: 'Toys', emoji: '🧸', sky: ['#fef3c7', '#fde68a'], ground: '#d6a36a',
    items: [
      ['🧸', 'teddy bear', 'brown', 'toy'], ['⚽', 'soccer ball', 'white', 'toy'], ['🏀', 'basketball', 'orange', 'toy'], ['🚗', 'car', 'red', 'vehicle'],
      ['🎈', 'balloon', 'red', 'toy'], ['🪁', 'kite', null, 'toy'], ['🖍️', 'crayon', 'red', 'thing'], ['📚', 'books', null, 'thing'],
      ['🧦', 'socks', null, 'clothes'], ['👕', 't-shirt', 'blue', 'clothes'], ['👟', 'shoe', null, 'clothes'], ['🎁', 'present', null, 'toy'],
      ['🚂', 'train', null, 'vehicle'], ['🦖', 'dinosaur', 'green', 'toy'], ['🦄', 'unicorn', 'white', 'toy'], ['🎸', 'guitar', null, 'toy'],
      ['🥁', 'drum', null, 'toy'], ['🪀', 'yo-yo', null, 'toy'], ['🧩', 'puzzle', 'green', 'toy'], ['🎲', 'dice', 'white', 'toy'],
      ['🔑', 'key', 'yellow', 'thing'], ['⏰', 'clock', 'red', 'thing'], ['🧢', 'cap', 'blue', 'clothes'], ['🍪', 'cookie', 'brown', 'food'],
    ],
  },
  reef: {
    name: 'Reef', emoji: '🐠', sky: ['#22d3ee', '#0e7490'], ground: '#fcd34d', reef: true,
    items: [], // the ocean things plus the kids' own fish (see sceneItems)
  },
};
const GROUPS = { animal: ['an animal', '🐾'], food: ['something to eat', '🍽️'], plant: ['a plant', '🌱'], toy: ['a toy', '🧸'], vehicle: ['something that goes', '🚗'], clothes: ['something to wear', '👕'], person: ['someone', '🙂'], thing: ['a thing', '❓'] };
const COLORS = { red: '#ef4444', orange: '#f97316', yellow: '#facc15', green: '#22c55e', blue: '#3b82f6', purple: '#a855f7', pink: '#f472b6', brown: '#92400e', white: '#ffffff', grey: '#9ca3af' };
const LEVELS = [
  ['easy', '🙂 Easy', 4, 6, 1.25],
  ['medium', '😃 Medium', 5, 8, 1],
  ['hard', '🤩 Hard', 6, 10, 0.82],
]; // id, label, rows, cols, picture size

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffleWith = (arr, r) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * A scene: the same seed always gives the same picture. `targets` (indexes into the theme's items)
 * appear exactly once; everything else may repeat. Returns [{ item, x, y, s, rot, target }].
 */
function buildScene(theme, levelId, seed, { targets = 0, kidsFish = [] } = {}) {
  const r = seeded(seed);
  const [, , rows, cols, scale] = LEVELS.find(([id]) => id === levelId) || LEVELS[0];
  let pool = theme === 'reef' ? [...THEMES.ocean.items, ['🪸', 'coral', 'pink', 'plant'], ['🌿', 'seaweed', 'green', 'plant']] : THEMES[theme].items;
  const special = kidsFish.map((f) => ['fish:' + f.look, f.name, null, 'animal', f.look]);
  const picked = [...special, ...shuffleWith(pool, r).slice(0, targets - special.length)];
  const fillers = pool.filter((it) => !picked.includes(it));
  const cells = shuffleWith([...Array(rows * cols).keys()], r);
  const count = Math.min(cells.length, Math.round(rows * cols * 0.88));
  const W = 400;
  const H = 300;
  const cw = W / cols;
  const ch = (H - 24) / rows;
  const out = [];
  for (let k = 0; k < count; k++) {
    const cell = cells[k];
    const item = k < picked.length ? picked[k] : fillers[Math.floor(r() * fillers.length)];
    out.push({
      item,
      target: k < picked.length,
      x: (cell % cols) * cw + cw / 2 + (r() - 0.5) * cw * 0.35,
      y: Math.floor(cell / cols) * ch + ch / 2 + 6 + (r() - 0.5) * ch * 0.3,
      s: Math.min(cw, ch) * 0.62 * scale * (0.85 + r() * 0.3),
      rot: Math.round((r() - 0.5) * (levelId === 'hard' ? 60 : levelId === 'medium' ? 30 : 10)),
    });
  }
  return out;
}

function sceneSVG(theme, scene, { key, marks = {}, tappable = true }) {
  const T = THEMES[theme] || THEMES.farm;
  const items = scene
    .map((p, i) => {
      const [emoji, , , , look] = p.item;
      const art = emoji.startsWith('fish:')
        ? `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${(p.s / 70).toFixed(3)})">${betta(look, `ispy-${key}-${i}`)}</g>`
        : `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" font-size="${p.s.toFixed(1)}" transform="rotate(${p.rot} ${p.x.toFixed(1)} ${p.y.toFixed(1)})" text-anchor="middle" dominant-baseline="central">${emoji}</text>`;
      const m = marks[i];
      return `<g class="ispy-item${m ? ` ${m}` : ''}" ${tappable ? `data-i="${i}"` : ''}>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(p.s * 0.62).toFixed(1)}" class="ispy-hit"/>${art}</g>`;
    })
    .join('');
  return `<svg class="ispy-svg" viewBox="0 0 400 300" role="img" aria-label="${T.name} picture">
    <defs><linearGradient id="sky-${key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.sky[0]}"/><stop offset="1" stop-color="${T.sky[1]}"/></linearGradient></defs>
    <rect width="400" height="300" rx="18" fill="url(#sky-${key})"/>
    <path d="M0,262 Q100,246 200,258 T400,252 V300 H0 Z" fill="${T.ground}"/>
    ${theme === 'space' ? Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 137) % 400}" cy="${(i * 71) % 250}" r="1.2" fill="#fff" opacity=".7"/>`).join('') : ''}
    ${items}
  </svg>`;
}

// The clue that narrows things down the most: a letter, a colour or a kind of thing.
function clueFor(scene, i, skip = null) {
  const [, name, color, group] = scene[i].item;
  const options = [
    ['letter', name[0]],
    ...(color ? [['color', color]] : []),
    ['group', group],
  ].filter(([type]) => type !== skip);
  const matches = ([type, v]) =>
    scene.filter((p) => (type === 'letter' ? p.item[1][0] === v : type === 'color' ? p.item[2] === v : p.item[3] === v)).length;
  const order = { letter: 0, color: 1, group: 2 };
  options.sort((a, b) => matches(a) - matches(b) || order[a[0]] - order[b[0]]);
  return { type: options[0][0], value: options[0][1] };
}
const clueSay = (c) =>
  c.type === 'letter'
    ? `I spy something that starts with ${c.value.toUpperCase()}!`
    : c.type === 'color'
      ? `I spy something ${c.value}!`
      : `I spy ${GROUPS[c.value]?.[0] || 'something'}!`;
const clueHTML = (c, esc) =>
  c.type === 'letter'
    ? `<span class="clue-big">${esc(c.value.toUpperCase())}</span><span>starts with ${esc(c.value.toUpperCase())}</span>`
    : c.type === 'color'
      ? `<span class="clue-swatch" style="background:${COLORS[c.value] || '#ccc'}"></span><span>something ${esc(c.value)}</span>`
      : `<span class="clue-big">${GROUPS[c.value]?.[1] || '❓'}</span><span>${esc(GROUPS[c.value]?.[0] || 'something')}</span>`;
const fits = (c, item) => (c.type === 'letter' ? item[1][0] === c.value : c.type === 'color' ? item[2] === c.value : item[3] === c.value);

export function ispyGames(k, { frame, partnerOf, partnersOf, othersNames, watchingHTML, busySay, soloLive }) {
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, listen, onCleanup } = k;
  const pickTheme = (selected, attr = 'data-theme') =>
    `<div class="ispy-themes">${Object.entries(THEMES)
      .filter(([id]) => id !== 'reef')
      .map(([id, t]) => `<button class="btn${id === selected ? '' : ' ghost'}" ${attr}="${id}">${t.emoji} ${t.name}</button>`)
      .join('')}</div>`;
  const pickLevel = (selected) =>
    `<div class="ispy-themes">${LEVELS.map(([id, label]) => `<button class="btn small${id === selected ? '' : ' ghost'}" data-level="${id}">${label}</button>`).join('')}</div>`;
  const itemName = (item) => item[1];
  const itemArt = (item) =>
    item[0].startsWith('fish:')
      ? `<svg viewBox="-70 -40 100 80" class="chip-fish">${betta(item[4], `chip-${item[4]}-${Math.random().toString(36).slice(2, 7)}`)}</svg>`
      : esc(item[0]);

  /* ---------- I Spy list (and Find the fish) ---------- */
  function list(kid, reef = false) {
    app.innerHTML = k.soloShell(kid, reef ? '🤿 Find the fish' : '🔍 I Spy', `<div class="ispy-top"></div><div class="ispy-wrap"></div><div class="ispy-list"></div>`);
    let theme = reef ? 'reef' : 'farm';
    let level = 'easy';
    let game = null; // { scene, found: Set }
    const key = uid().slice(0, 6);
    const kidsFish = reef
      ? k.kids().map((kk, i) => {
          const f = fishFor(kk, i);
          return { look: f.look, name: (f.name || '').trim() || `${kk.name}'s fish` };
        })
      : [];

    function start() {
      const scene = buildScene(theme, level, Math.floor(Math.random() * 1e9), { targets: 5, kidsFish });
      game = { scene, found: new Set() };
      draw();
      const names = scene.filter((p) => p.target).map((p) => itemName(p.item));
      later(() => say(reef ? `Find ${names.slice(0, kidsFish.length).join(' and ')}! And ${names.slice(kidsFish.length).join(', ')}.` : `Can you find: ${names.join(', ')}?`), 300);
    }
    function draw() {
      const top = app.querySelector('.ispy-top');
      if (!top) return;
      top.innerHTML = `${reef ? '' : pickTheme(theme)}${pickLevel(level)}`;
      const marks = {};
      game.scene.forEach((p, i) => {
        if (game.found.has(i)) marks[i] = 'found';
      });
      app.querySelector('.ispy-wrap').innerHTML = sceneSVG(theme, game.scene, { key, marks });
      const targets = game.scene.map((p, i) => [p, i]).filter(([p]) => p.target);
      const done = targets.every(([, i]) => game.found.has(i));
      app.querySelector('.ispy-list').innerHTML =
        targets
          .map(([p, i]) => `<button class="ispy-chip${game.found.has(i) ? ' got' : ''}" data-say="${esc(itemName(p.item))}"><span class="chip-art">${itemArt(p.item)}</span><span>${esc(itemName(p.item))}</span>${game.found.has(i) ? '<b>✓</b>' : ''}</button>`)
          .join('') + (done ? `<button class="btn go" data-again>🔁 Again</button>` : '');
    }
    later(() => start(), 0);
    listen((e) => {
      const th = e.target.closest('[data-theme]');
      if (th) return ((theme = th.dataset.theme), start());
      const lv = e.target.closest('[data-level]');
      if (lv) return ((level = lv.dataset.level), start());
      if (e.target.closest('[data-again]')) return start();
      const chip = e.target.closest('[data-say]');
      if (chip) return say(`Find the ${chip.dataset.say}!`);
      const it = e.target.closest('[data-i]');
      if (!it || !game) return;
      const i = Number(it.dataset.i);
      const p = game.scene[i];
      if (p.target && !game.found.has(i)) {
        game.found.add(i);
        chime([659.25, 880, 1046.5]);
        const left = game.scene.filter((q, j) => q.target && !game.found.has(j)).length;
        draw();
        if (!left) {
          k.won?.();
          celebrate(reef ? '🐠' : '🔍', 30);
          chime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
          say(`You found them all, ${kid.name}! Great spying!`);
        } else say(`Yes! The ${itemName(p.item)}! ${left} more to find.`);
      } else if (!game.found.has(i)) {
        it.classList.remove('nope');
        void it.getBoundingClientRect();
        it.classList.add('nope');
        say(`That's a ${itemName(p.item)}. Keep looking!`);
      }
    });
  }

  /* ---------- I spy, together: one picks something secret, the other finds it ---------- */
  function together(kid) {
    const { fail, here } = frame(kid, '🔍 I spy, together', `<div class="ispy-top"></div><div class="ispy-clue"></div><div class="ispy-wrap"></div><div class="row ispy-buttons"></div>`);
    let rec = {};
    let cheered = null;
    let spoken = null;
    let cache = { id: null, scene: null };
    const key = uid().slice(0, 6);
    const sceneOf = (r) => {
      if (cache.id !== r.id) cache = { id: r.id, scene: buildScene(r.theme, r.level, r.seed) };
      return cache.scene;
    };
    // One chooses; everyone else looks at once, and whoever taps it first finds it.
    const seekersOf = (r) => (r.players || []).filter((x) => x !== r.chooser);
    const listNames = (ids) => {
      const n = ids.map(kidById).filter(Boolean).map((p) => p.name);
      return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0] || '';
    };
    const busy = () => rec.id && rec.phase !== 'found' && rec.players && !rec.players.includes(kid.id) && k.inUse(rec.players, kid.id);
    function newRound(theme, level) {
      if (busy()) return busySay();
      const ps = partnersOf(kid, here());
      if (!ps.length) {
        const names = othersNames(kid);
        const box = app.querySelector('.together-status');
        if (box)
          box.innerHTML = `<p class="backup-status">👋 Ask ${esc(names)} to open this game too, then tap again. To play alone, try 🔍 I Spy in the Play menu.
            <button class="btn ghost small" data-force>They're here: start anyway</button></p>`;
        return say(`Ask ${names} to open this game too!`);
      }
      const players = [kid.id, ...ps.map((o) => o.id)];
      const sameTeam = rec.players && players.length === rec.players.length && players.every((x) => rec.players.includes(x));
      const r = { id: uid(), players, chooser: kid.id, theme: theme || rec.theme || 'farm', level: level || rec.level || 'easy', seed: Math.floor(Math.random() * 1e9), pick: -1, clue: null, hint: null, guesses: [], phase: 'choose', finds: sameTeam ? rec.finds || {} : {} };
      set(r, true);
    }
    function set(change, reset = false) {
      rec = reset ? change : { ...rec, ...change };
      draw();
      (reset ? live.reset('ispy', rec) : live.update('ispy', change)).catch(fail);
    }
    function draw() {
      const top = app.querySelector('.ispy-top');
      if (!top) return;
      const btns = app.querySelector('.ispy-buttons');
      const clue = app.querySelector('.ispy-clue');
      if (!rec.id) {
        top.innerHTML = `<p class="mem-turn">Pick a picture to start!</p>${pickTheme(null, 'data-new')}`;
        clue.innerHTML = '';
        app.querySelector('.ispy-wrap').innerHTML = '';
        btns.innerHTML = '';
        return;
      }
      const scene = sceneOf(rec);
      const chooser = kidById(rec.chooser);
      const seekers = seekersOf(rec);
      const many = seekers.length > 1;
      const finder = kidById(rec.finder) || kidById(seekers[0]);
      const iChoose = rec.chooser === kid.id;
      const inIt = rec.players.includes(kid.id);
      const marks = {};
      for (const g of rec.guesses || []) marks[g] = 'nope-mark';
      if (rec.pick >= 0 && (iChoose || rec.phase === 'found')) marks[rec.pick] = rec.phase === 'found' ? 'found' : 'secret';
      top.innerHTML =
        (many
          ? `<div class="mem-head">${rec.players
              .map(kidById)
              .filter(Boolean)
              .map((p) => `<span class="mem-score${p.id === rec.chooser ? ' on' : ''}" style="--kid:${p.color}">${esc(p.avatar)} <b>${rec.finds?.[p.id] || 0}</b></span>`)
              .join('')}</div>`
          : '') + (!inIt && rec.phase !== 'found' ? watchingHTML(rec.players) : '');
      if (rec.phase === 'choose') {
        clue.innerHTML = iChoose
          ? `<p class="mem-turn">🤫 Pick something secret for ${esc(listNames(seekers))} to find!</p>`
          : `<p class="mem-turn wait">🤫 ${esc(chooser?.name || '')} is choosing something… no peeking!</p>`;
      } else if (rec.phase === 'seek') {
        clue.innerHTML = `<div class="clue-card">${clueHTML(rec.clue, esc)}${rec.hint ? `<span class="clue-and">and</span>${clueHTML(rec.hint, esc)}` : ''}</div>
          <p class="mem-turn${iChoose || !inIt ? ' wait' : ''}">${iChoose || !inIt ? `${esc(listNames(seekers))} ${many ? 'are' : 'is'} looking…` : many ? 'Tap it first!' : 'Tap it!'}</p>`;
        if (!iChoose && inIt && spoken !== `${rec.id}/${rec.hint ? 2 : 1}`) {
          spoken = `${rec.id}/${rec.hint ? 2 : 1}`;
          say(rec.hint ? `Here's another clue. ${clueSay(rec.hint)}` : clueSay(rec.clue));
        }
      } else {
        const n = (rec.guesses || []).length + 1;
        clue.innerHTML = `<p class="mem-turn">🎉 ${many ? `${esc(finder?.name || '')} found` : 'Found'} the ${esc(itemName(scene[rec.pick].item))} in ${n} ${n === 1 ? 'try' : 'tries'}!</p>`;
        if (cheered !== rec.id) {
          cheered = rec.id;
          celebrate(scene[rec.pick].item[0].startsWith('fish:') ? '🐠' : scene[rec.pick].item[0], 26);
          chime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
          say(`${finder?.id === kid.id ? 'You' : finder?.name || ''} found the ${itemName(scene[rec.pick].item)}!`);
        }
      }
      const canTap = (rec.phase === 'choose' && iChoose) || (rec.phase === 'seek' && !iChoose && inIt);
      app.querySelector('.ispy-wrap').innerHTML = sceneSVG(rec.theme, scene, { key, marks, tappable: canTap });
      btns.innerHTML =
        rec.phase === 'found'
          ? `<button class="btn big-btn" data-mine>🤫 ${iChoose ? 'Choose again' : 'Now I choose!'}</button><button class="btn ghost" data-restart>🖼️ New picture</button>`
          : `<button class="link" data-restart>🖼️ New picture</button>`;
    }
    onCleanup(live.watch('ispy', (r) => ((rec = r || {}), draw()), (err) => (fail(err), draw())));
    draw();
    later(() => say('I spy! Pick a picture.'), 200);
    listen((e) => {
      const n = e.target.closest('[data-new]');
      if (n) return newRound(n.dataset.new, 'medium');
      if (e.target.closest('[data-restart]')) return busy() ? busySay() : set({}, true);
      if (e.target.closest('[data-mine]')) return newRound(rec.theme, rec.level);
      const it = e.target.closest('[data-i]');
      if (!it || !rec.id) return;
      const i = Number(it.dataset.i);
      const scene = sceneOf(rec);
      if (rec.phase === 'choose' && rec.chooser === kid.id) {
        chime([660, 880]);
        say(`Shh! The ${itemName(scene[i].item)}. Now ${listNames(seekersOf(rec)) || 'they'} will look for it!`);
        return set({ pick: i, clue: clueFor(scene, i), phase: 'seek' });
      }
      if (rec.phase === 'seek' && rec.chooser !== kid.id && rec.players.includes(kid.id)) {
        if (i === rec.pick || scene[i].item === scene[rec.pick].item)
          return set({ phase: 'found', pick: i === rec.pick ? rec.pick : i, finder: kid.id, finds: { ...(rec.finds || {}), [kid.id]: (rec.finds?.[kid.id] || 0) + 1 } }); // a twin counts too
        if ((rec.guesses || []).includes(i)) return;
        const guesses = [...(rec.guesses || []), i];
        const close = fits(rec.clue, scene[i].item);
        say(close ? `Good guess! The ${itemName(scene[i].item)} fits, but it's something else.` : `Not the ${itemName(scene[i].item)}. Look again!`);
        // After three wrong guesses, a second clue.
        const hint = guesses.length >= 3 && !rec.hint ? clueFor(scene, rec.pick, rec.clue.type) : rec.hint;
        set({ guesses, hint });
      }
    });
  }

  return {
    ispy: together,
    soloIspy: (kid) => list(kid, false),
    soloFishHunt: (kid) => list(kid, true),
  };
}
