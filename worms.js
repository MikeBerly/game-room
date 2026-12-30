/*
 * worms.js — 🪱 Wiggly Worms: drag each worm to the hole that matches, and it slides home. The gentle worm game: worms
 * can be pulled by either end, so nobody ever gets stuck. (Its big sister is 🧠 Worm Genius, genius.js.)
 *
 * The board itself (drawing, dragging, sounds, hints) is worms-board.js; the rules are in worms-rules.js.
 * Little Worms is the easiest. In Number Worms each worm wears a number and its hole has that many dots; after a
 * few levels the colors stop giving it away. Dino Land has dinosaurs instead of fruit.
 *
 * The three tricky worlds are different: nobody can just go home, so worms have to be parked out of the way first.
 * Their levels were searched for and measured, and are kept in worms-levels.js, each with `parks` (how many moves
 * aren't a worm going home) and `par` (the fewest moves).
 *   lid      a hole's lid lifts once that many worms are home
 *   oneWay   worms only go forward, so it is possible to get stuck: that's what Undo is for
 *
 * The other worlds are made from a seed, backwards: each worm crawls out of its hole past the worms already there, so
 * sending them home in the opposite order always works (level.worms is in that order).
 * Progress: worms.{kidId}   { done: { 'world-level': 'star' | 'done' } }   star = solved without a hint
 *           wormsat.{kidId} [world, level]   the last one played (this device only)
 */
import { liveBoard, pictureOf, LOOKS, COLOR_NAMES } from './worms-board.js';
import { TRICKY } from './worms-levels.js';
import { rng, FRUIT, progressFor } from './puzzles.js';

const LEVELS = 24;
const look = (edge, lip, a, b, more = {}) => ({ edge, lip, a, b, ...more });
const DINOS = ['🦖', '🦕', '🐊', '🐢', '🦎', '🐲', '🥚', '🦴', '🌋', '🌴'];
// Progress is saved by a world's place in this list, so new worlds go at the end; ORDER is how they're shown.
export const WORM_PACKS = [
  { n: 5, worms: [2, 4], len: [3, 3], rocks: 0, name: 'Garden', em: '🌻', look: LOOKS.meadow },
  { n: 6, worms: [4, 5], len: [3, 4], rocks: 2, name: 'Beach', em: '🏖️', look: LOOKS.sand },
  { n: 7, worms: [5, 7], len: [3, 5], rocks: 2, share: true, name: 'Candy Land', em: '🍭', look: LOOKS.rose },
  { n: 8, worms: [7, 9], len: [3, 6], rocks: 3, share: true, name: 'Moon', em: '🌙', look: LOOKS.night },
  { n: 6, tricky: 'free', name: 'Traffic Jam', em: '🚧', note: 'Tricky! Nobody can get home until you move some worms out of the way.', look: look('#475569', '#1e293b', '#f1f5f9', '#e2e8f0') },
  { n: 6, tricky: 'lid', name: 'Treasure Cave', em: '🔐', note: 'Trickier! A lid shows how many more worms must get home before it opens.', look: look('#0f766e', '#134e4a', '#d9f6ef', '#c3ece2') },
  { n: 6, tricky: 'one', oneWay: true, name: 'One Way', em: '🌋', note: 'Trickiest! Worms only go forward, so think first. Undo takes back a move.', look: look('#c2410c', '#7c2d12', '#ffedd9', '#fddfc1') },
  { n: 4, worms: [1, 3], len: [3, 3], rocks: 0, bright: true, name: 'Little Worms', em: '🐣', note: 'Pull the worm to its hole!', look: LOOKS.sky },
  { n: 5, worms: [2, 4], len: [3, 4], rocks: 0, numbers: true, name: 'Number Worms', em: '🔢', note: 'Find the hole with the same number of dots.', look: LOOKS.violet },
  { n: 5, worms: [2, 4], len: [3, 4], rocks: 1, bright: true, name: 'Dino Land', em: '🦕', note: 'Bring every dinosaur worm home!', look: look('#166534', '#14532d', '#ddf3c8', '#cbe9b2', { signs: DINOS }) },
];
export const ORDER = [7, 0, 9, 8, 1, 2, 3, 4, 5, 6];

const near = (c, n) => [c >= n && c - n, c % n < n - 1 && c + 1, c < n * n - n && c + n, c % n > 0 && c - 1].filter((x) => x !== false);
/** Every square that `worm` can't enter: rocks, the other worms, and holes still waiting for a worm. */
const blockedFor = (worm, worms, holes, rocks) =>
  new Set([...rocks, ...worms.flatMap((w) => (w === worm ? [] : w.cells)), ...holes.filter((h) => worms.some((w) => w.color === h.color)).map((h) => h.cell)]);

function tryLevel(r, n, count, [short, long], rockCount, share, few) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  // Shuffled by hand: sorting with a random answer comes out differently in each browser.
  const colors = FRUIT.map((_, i) => i).slice(0, few);
  for (let i = colors.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [colors[i], colors[j]] = [colors[j], colors[i]];
  }
  const used = new Set(), holes = [], worms = [];
  const rocks = Array.from({ length: rockCount }, () => Math.floor(r() * n * n));
  rocks.forEach((c) => used.add(c));
  while (worms.length < count) {
    let hole = share && holes.length > 1 && r() < 0.3 ? pick(holes) : null;
    if (!hole) {
      const free = Array.from({ length: n * n }, (_, c) => c).filter((c) => !used.has(c));
      if (!free.length) return null;
      hole = { cell: pick(free), color: colors[holes.length] };
    }
    const len = short + Math.floor(r() * (long - short + 1));
    const walk = [], want = len + 1 + Math.floor(r() * n);
    for (let at = hole.cell; walk.length < want; walk.push(at)) {
      const ways = near(at, n).filter((c) => !used.has(c) && c !== hole.cell && !walk.includes(c));
      if (!ways.length) break;
      at = pick(ways);
    }
    if (walk.length < len) return null;
    const cells = walk.slice(-len);
    if (r() < 0.5) cells.reverse(); // sometimes the tail is the end nearest home
    if (!holes.includes(hole)) holes.push(hole), used.add(hole.cell);
    cells.forEach((c) => used.add(c));
    worms.unshift({ color: hole.color, cells }); // the last one out is the first one home
  }
  return { n, rocks: [...new Set(rocks)], holes, worms };
}
/** Level 1 is always the same level 1: { n, rocks, holes, worms }. Of many tries, keeps one where about the right number of worms must wait. */
export function makeWormLevel(pack, level) {
  if (WORM_PACKS[pack].tricky) return { n: WORM_PACKS[pack].n, ...structuredClone(TRICKY[WORM_PACKS[pack].tricky][level]) };
  const { n, worms, len, rocks, share, numbers, bright } = WORM_PACKS[pack];
  const r = rng(7919 * (pack + 1) + 104729 * (level + 1));
  const t = level / 23;
  const count = Math.round(worms[0] + (worms[1] - worms[0]) * t);
  const wantWaiting = Math.round((count - 1) * (0.25 + 0.6 * t));
  let best = null, bestOff = Infinity;
  for (let i = 0, found = 0; (i < 400 && found < 60 && bestOff > 0) || !best; i++) {
    const lv = tryLevel(r, n, count, len, rocks, share, numbers ? (level < 8 ? 5 : undefined) : bright ? 8 : undefined);
    if (!lv) continue;
    found++;
    const waiting = lv.worms.filter((w) => !easyWay(w, lv)).length;
    const off = Math.abs(waiting - wantWaiting);
    if (off < bestOff) (best = lv), (bestOff = off);
  }
  return best;
}
// Can this worm go straight home as things are? (A quick look: its own body counts as in the way.)
function easyWay(w, { n, worms, holes, rocks }) {
  const hole = holes.find((h) => h.color === w.color).cell;
  const no = blockedFor(w, worms, holes, rocks);
  return !!(pathTo(w.cells[0], hole, no, w.cells, n) || pathTo(w.cells.at(-1), hole, no, w.cells, n));
}
// The shortest way from one square to another; the last square may be a blocked one (the hole).
function pathTo(from, to, no, body, n) {
  const back = new Map([[from, -1]]);
  const line = [from];
  for (const c of line) {
    if (c === to) {
      const way = [];
      for (let x = to; x !== from; x = back.get(x)) way.unshift(x);
      return way;
    }
    for (const x of near(c, n)) if (!back.has(x) && (x === to || (!no.has(x) && !body.includes(x)))) back.set(x, c), line.push(x);
  }
  return null;
}

/** A level the way worms-rules.js wants it. */
export function boardFor(pack, level) {
  const { n, rocks, holes, worms, par } = makeWormLevel(pack, level);
  return { w: n, h: n, floor: Array.from({ length: n * n }, (_, c) => !rocks.includes(c)), rocks, worms, holes: holes.map((h) => ({ lid: 0, ...h })), tunnels: [], gate: null, par };
}
/** The next level that isn't solved: after this one, then the rest of its world, then the worlds after it. */
export function nextWorm(done, pack, level) {
  const open = (p, l) => !done[`${p}-${l}`];
  for (let l = level + 1; l < LEVELS; l++) if (open(pack, l)) return [pack, l];
  for (let l = 0; l < level; l++) if (open(pack, l)) return [pack, l];
  const at = ORDER.indexOf(pack);
  for (const p of [...ORDER.slice(at + 1), ...ORDER.slice(0, at)]) for (let l = 0; l < LEVELS; l++) if (open(p, l)) return [p, l];
  return null;
}
const COUNT = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export function wormGame(k) {
  const { app, esc, say, celebrate, device, onCleanup, soloShell, href } = k;
  const TITLE = '🪱 Wiggly Worms';

  return function wiggly(kid) {
    const prog = progressFor(device, `worms.${kid.id}`), AT = `wormsat.${kid.id}`;
    let board = null, world = 7, timer = 0;
    const stop = () => (clearTimeout(timer), board?.stop(), (board = null));
    onCleanup(stop);
    const done = () => prog.get().done;
    const made = new Map(); // the level pictures, once made
    const picture = (p, l) => made.get(`${p}-${l}`) || made.set(`${p}-${l}`, pictureOf(boardFor(p, l), lookFor(p, l))).get(`${p}-${l}`);
    // Number Worms: colors help at first, then only the numbers do.
    const lookFor = (p, l) => (WORM_PACKS[p].numbers ? { ...WORM_PACKS[p].look, numbers: l < 8 ? 'easy' : 'plain' } : WORM_PACKS[p].look);
    const screen = (body, cls) => {
      stop();
      app.innerHTML = soloShell(kid, TITLE, body);
      const main = app.querySelector('main');
      main.classList.add(...cls.split(' '));
      scrollTo(0, 0);
      return main;
    };
    // Where to go on: after the last one played, or at the start of the last world anything was solved in.
    function upNext() {
      const d = done(), at = device.get(AT);
      if (at) return d[at.join('-')] ? nextWorm(d, ...at) || at : at;
      const best = [...ORDER].reverse().find((p) => Object.keys(d).some((id) => id.startsWith(`${p}-`))) ?? ORDER[0];
      return nextWorm(d, best, -1) || [best, 0];
    }

    function levels() {
      const d = done();
      return `${WORM_PACKS[world].note ? `<p class="wg-about">${WORM_PACKS[world].note}</p>` : ''}<div class="wg-grid small">${Array.from({ length: LEVELS }, (_, l) => {
        const s = d[`${world}-${l}`];
        return `<button class="wg-lv${s ? ' done' : ''}" data-lv="${world}-${l}" aria-label="${esc(WORM_PACKS[world].name)} ${l + 1}${s ? ', solved' : ''}"><span class="wg-lv-pic">${picture(world, l)}</span><span class="wg-lv-no">${l + 1}<i>${s === 'star' ? '⭐' : s ? '✅' : ''}</i></span></button>`;
      }).join('')}</div>`;
    }
    function home(open) {
      const go = upNext(), d = done();
      world = open ?? go[0];
      const main = screen(
        `<div class="wg-top">
          <button class="wg-go play" data-lv="${go.join('-')}"><span class="wg-go-pic">${picture(...go)}</span><span><b>▶️ Play</b><small>${WORM_PACKS[go[0]].em} ${esc(WORM_PACKS[go[0]].name)} ${go[1] + 1}</small></span></button>
          <a class="wg-go today" href="${href(kid, 'game/genius')}"><span class="wg-go-pic wg-go-em">🧠</span><span><b>Worm Genius</b><small>For puzzlers who want it hard</small></span></a>
        </div>
        <div class="wg-tabs worlds" role="tablist">${ORDER.map((p) => `<button role="tab" class="wg-tab" data-world="${p}" aria-selected="${p === world}"><span>${WORM_PACKS[p].em}</span><b>${esc(WORM_PACKS[p].name)}</b><small>${Array.from({ length: LEVELS }, (_, l) => l).filter((l) => d[`${p}-${l}`]).length}/${LEVELS}</small></button>`).join('')}</div>
        <div data-panel>${levels()}</div>`,
        'wg-main'
      );
      main.onclick = (e) => {
        const b = e.target.closest('button');
        if (b?.dataset.world) {
          world = +b.dataset.world;
          main.querySelectorAll('.wg-tab').forEach((t) => t.setAttribute('aria-selected', +t.dataset.world === world));
          main.querySelector('[data-panel]').innerHTML = levels();
          say(`${WORM_PACKS[world].name}. ${WORM_PACKS[world].note || ''}`);
        } else if (b?.dataset.lv) play(...b.dataset.lv.split('-').map(Number));
      };
    }

    function play(p, l) {
      const pack = WORM_PACKS[p], lv = boardFor(p, l), all = lv.worms.length;
      device.set(AT, [p, l]);
      const main = screen(
        `<div class="wg-play">
          <div class="wm-board" data-board></div>
          <aside class="wg-side">
            <div class="wg-title"><b>${pack.em} ${esc(pack.name)} ${l + 1}</b></div>
            <div class="wg-count"><span><b data-home>0/${all}</b>home</span>${lv.par ? `<span><b data-moves>0</b>moves</span><span><b>${lv.par}</b>fewest</span>` : ''}</div>
            <div class="wg-btns">
              <button class="btn ghost" data-undo disabled>↩️ Undo</button>
              <button class="btn ghost" data-restart>🔄 Start over</button>
              <button class="btn ghost" data-hint>💡 Help</button>
              <button class="btn ghost" data-levels>🔢 Levels</button>
            </div>
          </aside>
        </div>`,
        'wg-main playing'
      );
      const $ = (q) => main.querySelector(q);
      let named = -1; // the worm whose number was said last
      board = liveBoard(k, $('[data-board]'), lv, {
        look: lookFor(p, l),
        twoWay: !pack.oneWay,
        magnet: true,
        hintNow: true,
        demo: p === ORDER[0] && l < 3 && !done()[`${p}-${l}`],
        change({ moves, home: at, canUndo }) {
          $('[data-home]').textContent = `${at}/${all}`;
          if (lv.par) $('[data-moves]').textContent = moves;
          $('[data-undo]').disabled = !canUndo;
        },
        pick(i) {
          if (!pack.numbers || named === i) return;
          named = i;
          say(COUNT[lv.worms[i].color + 1]);
        },
        // The wrong hole: count its dots together.
        wrong(i, color) {
          if (pack.numbers) say(`That one has ${COUNT[color + 1].toLowerCase()}. Look for ${COUNT[lv.worms[i].color + 1].toLowerCase()}!`);
        },
        home(i, many, lids) {
          if (lids) say('A lid opened!');
          else if (many < all) say(`${COUNT[many]}!`);
        },
        stuck: pack.oneWay ? (yes) => yes && say('There’s no way from here. Undo a few moves!') : null,
        win({ hints }) {
          prog.solved(p, l, hints === 0);
          k.won?.();
        },
        done: (stats) => wellDone(main, p, l, lv, stats),
      });
      main.onclick = (e) => {
        const d = e.target.closest('button')?.dataset;
        if (!d || !board) return;
        if ('undo' in d) board.undo();
        else if ('restart' in d) board.restart();
        else if ('levels' in d) home(p);
        else if ('hint' in d)
          board.hint((what) => {
            // Too much of a tangle (or, in One Way, stuck): everyone still out goes back to where they started.
            if (what === 'back') say('It still works from here!');
            if (what !== 'stuck' && what !== 'lost') return;
            say(what === 'stuck' ? 'That one’s stuck! Let’s put them back and try again.' : 'Let’s put them back and try again.');
            board.putBack();
          });
      };
      const first = l === 0 && pack.note;
      say(first ? pack.note : p === 0 && l === 0 ? 'Drag each worm to the hole that is the same color!' : pack.numbers ? 'Match the numbers and the dots!' : `Level ${l + 1}. Bring the worms home!`);
    }
    function wellDone(main, p, l, lv, { moves, hints }) {
      const next = nextWorm(done(), p, l), crown = lv.par && !hints && moves <= lv.par, all = lv.worms.length;
      const box = document.createElement('div');
      box.className = 'wg-win';
      box.innerHTML = `<div class="wg-card" role="dialog" aria-label="All home"><div class="wg-prize">${crown ? '👑' : hints ? '✅' : '⭐'}</div><h2>${all === 1 ? 'Home!' : `All ${all} are home!`}</h2>
        ${lv.par ? `<p>${crown ? `${moves} moves: the fewest possible!` : `${moves} moves. Can you do it in ${lv.par}?`}</p>` : ''}
        ${next ? `<button class="btn go big" data-next>▶️ Next</button>` : ''}
        <div class="row"><button class="btn ghost" data-again>🔁 Again</button><button class="btn ghost" data-levels>🔢 Levels</button></div></div>`;
      main.querySelector('.wg-play')?.append(box);
      celebrate(hints ? '✅' : '⭐', 22);
      say(all === 1 ? 'The worm is home!' : `${COUNT[all]} worms! They’re all home!`);
      box.onclick = (e) => {
        const d = e.target.closest('button')?.dataset;
        if (!d) return;
        e.stopPropagation();
        if ('next' in d) play(...next);
        else if ('again' in d) play(p, l);
        else home(p);
      };
    }

    home();
    timer = setTimeout(() => app.querySelector('.worlds') && say('Wiggly Worms! Tap play!'), 0);
  };
}
