/*
 * worms.js — 🪱 Wiggly Worms: drag each worm to the hole of its own color, and it slides home.
 *
 * A worm is dragged by its head or its tail and the rest follows, one square behind. Worms, rocks and other
 * holes are in the way, so some worms have to go home before others can get out. There's no timer.
 *
 * The three tricky worlds (Traffic Jam, Treasure Cave, One Way) are different: nobody can just go home, so worms
 * have to be parked out of the way first. Their levels were searched for and measured with worms-solve.js, and
 * are kept in worms-levels.js, each with `parks` (how many moves aren't a worm going home) and `par` (fewest moves).
 *   lid      a hole's lid lifts once that many worms are home
 *   oneWay   worms can only be pulled by the head, so it is possible to get stuck: that's what Undo is for
 *
 * The first four worlds are made from a seed, backwards: each worm crawls out of its hole past the worms already there, so
 * sending them home in the opposite order always works (level.worms is in that order).
 * Progress: worms.{kidId}   { done: { 'pack-level': 'star' | 'done' } }   star = solved without a hint
 */
import { solveWorms, crawlTo } from './worms-solve.js';
import { TRICKY } from './worms-levels.js';
import { rng, FRUIT, progressFor, pickerHTML, nextLevel } from './puzzles.js';

export const WORM_PACKS = [
  { open: true, n: 5, worms: [2, 4], len: [3, 3], rocks: 0, name: 'Garden', em: '🌻', look: ['#7a5230', '#a87846', '#b48452'] },
  { open: true, n: 6, worms: [4, 5], len: [3, 4], rocks: 2, name: 'Beach', em: '🏖️', look: ['#c98f3c', '#f3d79b', '#f8e2b2'] },
  { open: true, n: 7, worms: [5, 7], len: [3, 5], rocks: 2, share: true, name: 'Candy Land', em: '🍭', look: ['#c65b93', '#fbd3e5', '#fde2ee'] },
  { open: true, n: 8, worms: [7, 9], len: [3, 6], rocks: 3, share: true, name: 'Moon', em: '🌙', look: ['#2b2d5c', '#474a86', '#51559a'] },
  { open: true, first: true, n: 6, tricky: 'free', name: 'Traffic Jam', em: '🚧', note: 'Tricky! Nobody can get home until you move some worms out of the way.', look: ['#334155', '#dbe4ee', '#e8eef5'] },
  { open: true, first: true, n: 6, tricky: 'lid', name: 'Treasure Cave', em: '🔐', note: 'Trickier! A lid shows how many more worms must get home before it opens.', look: ['#134e4a', '#3f8f86', '#4c9d93'] },
  { open: true, first: true, n: 6, tricky: 'one', oneWay: true, name: 'One Way', em: '🌋', note: 'Trickiest! Worms only go forward, so think first. Undo takes back a move.', look: ['#7c2d12', '#e0a184', '#e9b39a'] },
];
const COLOR_NAMES = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'light blue', 'brown', 'grey'];

const near = (c, n) => [c >= n && c - n, c % n < n - 1 && c + 1, c < n * n - n && c + n, c % n > 0 && c - 1].filter((x) => x !== false);
/** The worm after its head (or tail) moves onto the next square. */
export const crawl = (cells, end, next) => (end === 'head' ? [next, ...cells.slice(0, -1)] : [...cells.slice(1), next]);

/** The fewest moves that bring one worm home while everything else stays still: [[end, square], …], or null. */
export function routeHome(cells, hole, blocked, n) {
  const seen = new Set([cells.join()]);
  let line = [{ cells, moves: [] }];
  while (line.length && seen.size < 6000) {
    const nextLine = [];
    for (const { cells: at, moves } of line)
      for (const end of ['head', 'tail'])
        for (const c of near(end === 'head' ? at[0] : at.at(-1), n)) {
          const way = [...moves, [end, c]];
          if (c === hole) return way;
          if (blocked.has(c) || (at.includes(c) && c !== (end === 'head' ? at.at(-1) : at[0]))) continue;
          const to = crawl(at, end, c), id = to.join();
          if (seen.has(id)) continue;
          seen.add(id);
          nextLine.push({ cells: to, moves: way });
        }
    line = nextLine;
  }
  return null;
}
/** Every square that `worm` can't enter: rocks, the other worms, and holes still waiting for a worm. */
export const blockedFor = (worm, worms, holes, rocks) =>
  new Set([...rocks, ...worms.flatMap((w) => (w === worm ? [] : w.cells)), ...holes.filter((h) => worms.some((w) => w.color === h.color)).map((h) => h.cell)]);

function tryLevel(r, n, count, [short, long], rockCount, share) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  // Shuffled by hand: sorting with a random answer comes out differently in each browser.
  const colors = FRUIT.map((_, i) => i);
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
/** Level 1 is always the same level 1. Of many tries, keeps one where about the right number of worms must wait. */
export function makeWormLevel(pack, level) {
  if (WORM_PACKS[pack].tricky) return { n: WORM_PACKS[pack].n, ...structuredClone(TRICKY[WORM_PACKS[pack].tricky][level]) };
  const { n, worms, len, rocks, share } = WORM_PACKS[pack];
  const r = rng(7919 * (pack + 1) + 104729 * (level + 1));
  const t = level / 23;
  const count = Math.round(worms[0] + (worms[1] - worms[0]) * t);
  const wantWaiting = Math.round((count - 1) * (0.25 + 0.6 * t));
  let best = null, bestOff = Infinity;
  for (let i = 0, found = 0; (i < 400 && found < 60 && bestOff > 0) || !best; i++) {
    const lv = tryLevel(r, n, count, len, rocks, share);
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

export function wormGame(k) {
  const { app, esc, say, chime, celebrate, device, onCleanup, soloShell } = k;
  const TITLE = '🪱 Wiggly Worms';
  const STEP_MS = 75;

  return function wiggly(kid) {
    const prog = progressFor(device, `worms.${kid.id}`);
    let frame = 0;
    onCleanup(() => cancelAnimationFrame(frame));

    function picker() {
      cancelAnimationFrame(frame);
      app.innerHTML = soloShell(kid, TITLE, pickerHTML(esc, WORM_PACKS, prog.get(), 'Drag each worm to the hole that’s the same color. If one is in the way, move it first!'));
      app.querySelector('.pz-packs').onclick = (e) => {
        const b = e.target.closest('[data-lv]');
        if (b && !b.disabled) play(...b.dataset.lv.split('-').map(Number));
      };
    }

    function play(pack, level) {
      cancelAnimationFrame(frame);
      const lv = makeWormLevel(pack, level);
      const { n, holes, rocks } = lv;
      const [edge, dirt, dirt2] = WORM_PACKS[pack].look;
      const { oneWay } = WORM_PACKS[pack];
      let worms = [], hints = 0, won = false;
      let thinking = false;
      let past = []; // for Undo: { worms, moved } before each move
      let last = null; // the worm moved last: dragging it again is still the same move
      let moves = 0;
      let noWay = ''; // the last place the finger asked for that can't be reached, so it's only worked out once
      let held = null; // { worm, end, trail } — the worm being dragged, and the squares its other end has left
      let target = -1; // the square under the finger
      let script = []; // moves still to make by themselves (a hint, or sliding into the hole)
      let move = null; // the crawl being drawn: { worm, end, before, after, start, back }

      app.innerHTML = soloShell(
        kid,
        TITLE,
        `<div class="pz-top"><b>${WORM_PACKS[pack].em} Level ${level + 1}</b><span class="pz-status" data-pzst></span></div>
        <div class="pz-board" data-board><svg viewBox="-0.12 -0.12 ${n + 0.24} ${n + 0.24}" class="pz-svg"><g data-ground></g><g data-worms></g></svg></div>
        <div class="row pz-tools">
          <button class="btn ghost small" data-undo>↩️ Undo</button>
          <button class="btn ghost small" data-clear>🧽 Start over</button>
          <button class="btn ghost small" data-hint>💡 Hint</button>
          <button class="btn ghost small" data-levels>🔢 Levels</button>
        </div>
        <div class="pz-win" data-win hidden></div>`
      );
      const board = app.querySelector('[data-board]'), ground = board.querySelector('[data-ground]'), layer = board.querySelector('[data-worms]');
      const holeOf = (w) => holes.find((h) => h.color === w.color).cell;
      const xy = (c) => [(c % n) + 0.5, Math.floor(c / n) + 0.5];
      const lidOf = (h) => Math.max(0, (h.lid || 0) - (lv.worms.length - worms.length)); // worms still needed
      const shut = (w) => lidOf(holes.find((h) => h.color === w.color)) > 0;
      const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

      function drawGround() {
        let s = `<rect x="-.12" y="-.12" width="${n + 0.24}" height="${n + 0.24}" rx=".3" fill="${edge}"/>`;
        for (let c = 0; c < n * n; c++) s += `<rect x="${(c % n) + 0.02}" y="${Math.floor(c / n) + 0.02}" width=".96" height=".96" rx=".14" fill="${(c + Math.floor(c / n) * (n % 2 ? 0 : 1)) % 2 ? dirt : dirt2}"/>`;
        for (const c of rocks) {
          const [x, y] = xy(c);
          s += `<path d="M${x - 0.38},${y + 0.3} q-.08,-.42 .2,-.56 q.28,-.16 .46,.1 q.2,.2 .12,.46 Z" fill="#94a3b8" stroke="#64748b" stroke-width=".05" stroke-linejoin="round"/>`;
        }
        for (const h of holes) {
          const [x, y] = xy(h.cell), left = worms.filter((w) => w.color === h.color).length;
          if (left && lidOf(h)) {
            s += `<circle cx="${x}" cy="${y}" r=".44" fill="${FRUIT[h.color][0]}" stroke="#fff" stroke-width=".04"/><circle cx="${x}" cy="${y}" r=".33" fill="#d6b06b" stroke="#7a5a22" stroke-width=".04"/><text x="${x - 0.12}" y="${y + 0.1}" font-size=".28" text-anchor="middle">${FRUIT[h.color][1]}</text><text x="${x + 0.15}" y="${y + 0.13}" font-size=".38" font-weight="900" text-anchor="middle" fill="#3b2a0c">${lidOf(h)}</text>`;
            continue;
          }
          s += left
            ? `<circle cx="${x}" cy="${y}" r=".44" fill="${FRUIT[h.color][0]}" stroke="#fff" stroke-width=".04"/><circle cx="${x}" cy="${y}" r=".31" fill="#22150e"/><text x="${x}" y="${y + 0.13}" font-size=".36" text-anchor="middle">${FRUIT[h.color][1]}</text>${
                left > 1 ? `<circle cx="${x + 0.32}" cy="${y - 0.32}" r=".17" fill="#fff"/><text x="${x + 0.32}" y="${y - 0.235}" font-size=".25" font-weight="900" text-anchor="middle" fill="#1f2937">${left}</text>` : ''
              }`
            : `<text x="${x}" y="${y + 0.2}" font-size=".56" text-anchor="middle">🌼</text>`;
        }
        ground.innerHTML = s;
        const all = lv.worms.length;
        app.querySelector('[data-pzst]').textContent = `${WORM_PACKS[pack].tricky ? `👣 ${moves} · ` : ''}🏠 ${all - worms.length}/${all} home`;
      }
      function wormSVG(w, now) {
        let pts = w.cells.map(xy);
        if (move?.worm === w) {
          const t = Math.min(1, (now - move.start) / STEP_MS);
          const { before: a, after: b } = move;
          // Both ends glide; the squares in between stay put.
          if (b[1] === a[0]) pts = [mix(xy(a[0]), xy(b[0]), t), ...a.slice(0, -1).map(xy), mix(xy(a.at(-1)), xy(a.at(-2)), t)];
          else pts = [mix(xy(a[0]), xy(a[1]), t), ...a.slice(1).map(xy), mix(xy(a.at(-1)), xy(b.at(-1)), t)];
        }
        const line = pts.map((p) => p.map((v) => v.toFixed(3)).join()).join(' ');
        const col = FRUIT[w.color][0], up = held?.worm === w;
        const stroke = (color, width, more = '') => `<polyline points="${line}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
        const [hx, hy] = pts[0], hidden = Math.hypot(hx - xy(holeOf(w))[0], hy - xy(holeOf(w))[1]) < 0.35;
        const [mx, my] = pts[Math.floor(pts.length / 2)];
        const [nx, ny] = pts.find((p) => Math.hypot(p[0] - hx, p[1] - hy) > 0.3) || [hx, hy + 1];
        const a = (Math.atan2(hy - ny, hx - nx) * 180) / Math.PI + 90; // which way the face looks
        return `<g class="ww-worm" data-w="${w.id}">${stroke(up ? '#fff' : 'rgba(30,20,40,.55)', up ? 0.76 : 0.72)}${stroke(col, 0.62)}${stroke('#fff', 0.5, 'stroke-dasharray=".001 .5" opacity=".28"')}
          ${move?.worm === w && w.going ? '' : `<text x="${mx.toFixed(3)}" y="${(my + 0.12).toFixed(3)}" font-size=".34" text-anchor="middle">${FRUIT[w.color][1]}</text>`}
          ${hidden ? '' : `<g transform="translate(${hx.toFixed(3)} ${hy.toFixed(3)}) rotate(${a.toFixed(1)})"><circle r=".37" fill="${col}"/>
            <circle cx="-.15" cy="-.12" r=".13" fill="#fff"/><circle cx=".15" cy="-.12" r=".13" fill="#fff"/><circle cx="-.15" cy="-.15" r=".065" fill="#1f2937"/><circle cx=".15" cy="-.15" r=".065" fill="#1f2937"/>
            <path d="M-.13,.1 q.13,${up ? 0.2 : 0.13} .26,0" fill="${up ? '#7f1d1d' : 'none'}" stroke="#1f2937" stroke-width=".045" stroke-linecap="round"/></g>`}</g>`;
      }
      const draw = (now = performance.now()) => (layer.innerHTML = worms.map((w) => wormSVG(w, now)).join(''));

      /* ---------- crawling: one square at a time, always toward the finger ---------- */
      function begin(worm, end, next, back = false) {
        if (!worm.going && last !== worm.id) {
          past.push(held?.from || snapshot());
          last = worm.id;
          moves++;
          drawGround();
        }
        const before = worm.cells;
        const after = back ? (end === 'head' ? [...before.slice(1), next] : [next, ...before.slice(0, -1)]) : crawl(before, end, next);
        if (held && !back) held.trail.push(end === 'head' ? before.at(-1) : before[0]);
        move = { worm, end, before, after, start: performance.now() };
        if (!worm.going && !back && next === holeOf(worm)) {
          worm.going = true; // the rest of the body follows it in by itself
          held = null;
          target = -1;
          script = Array.from({ length: before.length - 1 }, () => [worm, end, next]);
          chime([392, 523.25]);
        }
        worm.cells = after;
      }
      function chase() {
        const { worm, end, trail } = held;
        const at = end === 'head' ? worm.cells[0] : worm.cells.at(-1);
        if (target < 0 || target === at) return;
        const no = blockedFor(worm, worms, holes, rocks), home = holeOf(worm);
        const asked = `${end}${target}:${worm.cells}:${worms.length}`;
        const way = asked === noWay ? null : crawlTo(worm.cells, end, target, no, n, shut(worm) ? -1 : home);
        if (!way) noWay = asked;
        // Finger moved back along the worm (or past its other end): back up the way it came, if that's shorter.
        const body = end === 'head' ? worm.cells : worm.cells.slice().reverse();
        const backBy = [...body, ...trail.slice().reverse()].indexOf(target);
        if (backBy > 0 && trail.length && (!way || backBy < way.length) && !no.has(trail.at(-1)) && !worm.cells.includes(trail.at(-1))) return begin(worm, end, trail.pop(), true);
        if (worm.cells.includes(target)) return;
        if (way) return begin(worm, end, way[0]);
        // Can't get there: go as near as it can.
        const dist = (c) => Math.abs((c % n) - (target % n)) + Math.abs(Math.floor(c / n) - Math.floor(target / n));
        const next = near(at, n).filter((c) => !no.has(c) && !worm.cells.includes(c) && dist(c) < dist(at)).sort((a, b) => dist(a) - dist(b))[0];
        if (next != null) begin(worm, end, next);
      }
      const snapshot = () => ({ worms: worms.map((w) => ({ ...w, cells: w.cells.slice(), going: false })), last, moves });
      function undo() {
        const was = !script.length && !move && !won && past.pop();
        if (!was) return;
        ({ worms, last, moves } = was);
        held = null;
        chime([440, 349.23]);
        drawGround();
        draw();
      }
      function tick(now) {
        if (!board.isConnected) return;
        frame = requestAnimationFrame(tick);
        const busy = move;
        if (move && now - move.start >= STEP_MS) {
          const w = move.worm;
          move = null;
          if (w.going && w.cells.every((c) => c === w.cells[0])) home(w);
        }
        if (!move && !won) {
          if (script.length) {
            const [w, end, c] = script.shift();
            begin(w, end, c);
          } else if (held) chase();
        }
        if (busy || move) draw(now);
      }
      function home(w) {
        const opened = holes.filter((h) => lidOf(h) === 1 && worms.some((x) => x.color === h.color)).length;
        worms = worms.filter((x) => x !== w);
        last = null;
        drawGround();
        if (opened) say('A lid opened!');
        const i = lv.worms.length - worms.length;
        chime([523.25 * Math.pow(1.122, i), 659.25 * Math.pow(1.122, i)]);
        if (!worms.length) win();
      }

      const cellAt = (e) => {
        const r = board.querySelector('svg').getBoundingClientRect(), size = r.width / (n + 0.24);
        const x = Math.floor((e.clientX - r.left) / size - 0.12), y = Math.floor((e.clientY - r.top) / size - 0.12);
        return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
      };
      board.addEventListener('pointerdown', (e) => {
        if (won || script.length || held) return;
        const c = cellAt(e);
        const worm = worms.find((w) => w.cells.includes(c));
        if (!worm || worm.going) return;
        e.preventDefault();
        const i = worm.cells.indexOf(c);
        held = { worm, end: oneWay || i <= (worm.cells.length - 1) / 2 ? 'head' : 'tail', trail: [], id: e.pointerId, from: last === worm.id ? null : snapshot() };
        target = -1;
        try {
          board.setPointerCapture(e.pointerId);
        } catch {}
        draw();
      });
      board.addEventListener('pointermove', (e) => {
        if (!held || e.pointerId !== held.id) return;
        const c = cellAt(e);
        if (c >= 0) target = c;
      });
      const up = (e) => {
        if (!held || e.pointerId !== held.id) return;
        // Let go: finish the way to the finger, and pop in if home is right there.
        const { worm, end } = held, no = blockedFor(worm, worms, holes, rocks);
        const at = end === 'head' ? worm.cells[0] : worm.cells.at(-1);
        const goal = target >= 0 && !shut(worm) && near(target, n).includes(holeOf(worm)) ? holeOf(worm) : target;
        const way = goal >= 0 && goal !== at && !worm.cells.includes(goal) && ((goal === holeOf(worm) && !shut(worm)) || !no.has(goal)) ? crawlTo(worm.cells, end, goal, no, n, shut(worm) ? -1 : holeOf(worm)) : null;
        if (way && way.length <= 6) script = way.map((c) => [worm, end, c]);
        held = null;
        target = -1;
        draw();
      };
      board.addEventListener('pointerup', up);
      board.addEventListener('pointercancel', up);

      function start(which = lv.worms.map((_, i) => i)) {
        worms = which.map((i) => ({ id: i, color: lv.worms[i].color, cells: lv.worms[i].cells.slice() }));
        held = move = null;
        script = [];
        past = [];
        last = null;
        moves = 0;
        target = -1;
        drawGround();
        draw();
      }
      // A hint makes the next best move: one worm sent home, or one parked out of the way.
      function hint() {
        if (script.length || move) return;
        held = null;
        const ask = () => solveWorms({ n, rocks, holes, worms }, { oneWay, gone: lv.worms.length - worms.length, cap: 12000, ms: 1500 });
        let found = ask();
        if (!found?.first) {
          // Stuck (or too much of a tangle to see through): everyone still out goes back to where they started.
          const why = found?.stuck;
          start(worms.map((w) => w.id).sort((a, b) => a - b));
          say(why ? "That one's stuck! Let's put them back and try again." : "Let's put them back and try again.");
          found = ask();
          if (!found?.first) return;
        }
        hints++;
        const w = worms[found.first.worm], way = found.first.way;
        script = way.map(([end, c]) => [w, end, c]);
        if (way.at(-1)[1] === holeOf(w)) say(`The ${COLOR_NAMES[w.color]} worm can go home!`);
        else say(`Move the ${COLOR_NAMES[w.color]} worm out of the way.`);
      }
      function win() {
        won = true;
        draw();
        prog.solved(pack, level, hints === 0);
        k.won?.();
        celebrate(hints ? '✅' : '⭐', 26);
        say(hints ? 'Every worm is home!' : 'Perfect! Every worm is home!');
        const nx = nextLevel(prog.get(), WORM_PACKS, pack, level);
        const box = app.querySelector('[data-win]');
        box.hidden = false;
        box.innerHTML = `<div class="fun-star">${hints ? '✅' : '⭐'}</div><h2>Level ${level + 1} done!</h2>
          ${lv.par ? `<p class="pz-note">${moves <= lv.par && !hints ? `👑 ${moves} moves: the fewest possible!` : `👣 ${moves} moves. Can you do it in ${lv.par}?`}</p>` : ''}
          <div class="row">${nx ? '<button class="btn go big" data-next>▶️ Next level</button>' : ''}<button class="btn ghost" data-levels>🔢 Levels</button></div>`;
        box.querySelector('[data-next]')?.addEventListener('click', () => play(...nx));
        setTimeout(() => box.isConnected && box.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
      }
      app.querySelector('.pz-tools').parentElement.addEventListener('click', (e) => {
        if (e.target.closest('[data-levels]')) return picker();
        if (won) return;
        if (e.target.closest('[data-undo]')) undo();
        if (e.target.closest('[data-clear]')) start();
        if (e.target.closest('[data-hint]') && !thinking) {
          thinking = true;
          app.querySelector('[data-pzst]').textContent = '🤔 Thinking…';
          setTimeout(() => {
            thinking = false;
            if (!board.isConnected || won) return;
            hint();
            drawGround();
          }, 30); // a moment to show that it's thinking
        }
      });
      start();
      frame = requestAnimationFrame(tick);
      say(level === 0 && WORM_PACKS[pack].note ? WORM_PACKS[pack].note : level === 0 && pack === 0 ? 'Drag each worm to the hole that is the same color!' : `Level ${level + 1}. Bring the worms home!`);
    }

    picker();
    setTimeout(() => app.querySelector('.pz-packs') && say('Wiggly Worms! Pick a level.'), 0);
  };
}
