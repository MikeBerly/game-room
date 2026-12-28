/*
 * puzzles.js — two puzzle games with levels that get harder, played on this iPad only (nothing goes to Firebase).
 *
 *   🔗 Color Paths: join each pair of matching fruit dots with a path. Paths can't cross, and every square
 *      must be filled. Drag from a dot (or from the end of a path) to draw; drawing over another path cuts it.
 *   🚰 Pipe Spin: tap pipes to turn them until water from the tap reaches every pipe and every flower.
 *      Three looks: 🌸 Garden, 🚂 Trains and 🏎️ Race Track (a train or race car drives the finished network).
 *
 * Levels are made here from a seed (pack and level number), so "level 7" is always the same puzzle and
 * there's never a level list to download. Progress is saved per player with device (store.js):
 *   paths.{kidId} / pipes.{kidId}   { done: { 'pack-level': 'star' | 'done' }, theme }   star = solved without a hint
 */

/* ---------- shared bits ---------- */
// A small seeded random number generator, so each level is the same every time.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const PER_PACK = 24;
const SKIP_AHEAD = 3; // a level opens when you've solved all but this many of the ones before it, so one hard level never blocks you
const PACK_OPENS = 8; // solve this many in a pack to open the next pack

export function progressFor(device, key) {
  const load = () => device.get(key) || { done: {} };
  return {
    get: load,
    solved(pack, level, star) {
      const p = load();
      const id = `${pack}-${level}`;
      if (p.done[id] !== 'star') p.done[id] = star ? 'star' : 'done';
      device.set(key, p);
    },
  };
}
const solvedIn = (p, pack) => Object.keys(p.done).filter((id) => id.startsWith(`${pack}-`)).length;
const packOpen = (p, pack) => pack === 0 || solvedIn(p, pack - 1) >= PACK_OPENS;
const levelOpen = (p, pack, level) => packOpen(p, pack) && level < solvedIn(p, pack) + SKIP_AHEAD;
export function nextLevel(p, packs, pack, level) {
  if (level + 1 < PER_PACK && (packs[pack].open || levelOpen(p, pack, level + 1))) return [pack, level + 1];
  for (let q = pack; q < packs.length; q++) for (let l = 0; l < PER_PACK; l++) if (!p.done[`${q}-${l}`] && (packs[q].open || levelOpen(p, q, l))) return [q, l];
  return null;
}

export function pickerHTML(esc, packs, p, intro) {
  return `<p class="dg-say">${intro}</p>
    <div class="pz-packs">${packs
      .map((pk, i) => {
        const open = pk.open || packOpen(p, i); // open: true on a pack means nothing in it is ever locked
        const can = (l) => pk.open || levelOpen(p, i, l);
        return `<section class="pz-pack${open ? '' : ' locked'}"${pk.first ? ' style="order:-1"' : ''}>
          <h2 class="fun-h">${pk.em} ${esc(pk.name)} <small>${pk.n}×${pk.n} · ${solvedIn(p, i)}/${PER_PACK}</small></h2>${pk.note ? `<p class="pz-note">${pk.note}</p>` : ''}
          ${
            open
              ? `<div class="pz-levels">${Array.from({ length: PER_PACK }, (_, l) => {
                  const d = p.done[`${i}-${l}`];
                  return `<button class="pz-lv${d ? ' done' : ''}" data-lv="${i}-${l}" ${can(l) ? '' : 'disabled'}>${l + 1}<small>${d === 'star' ? '⭐' : d ? '✅' : can(l) ? '' : '🔒'}</small></button>`;
                }).join('')}</div>`
              : `<p class="pz-lock">🔒 Solve ${PACK_OPENS} in ${esc(packs[i - 1].name)} to open these!</p>`
          }
        </section>`;
      })
      .join('')}</div>`;
}

const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]; // N E S W

/* ---------- 🔗 Color Paths: making a level ---------- */
const PATH_PACKS = [
  { n: 5, colors: [4, 5], name: 'Tiny', em: '🐣' },
  { n: 6, colors: [5, 6], name: 'Small', em: '🐥' },
  { n: 7, colors: [6, 7], name: 'Medium', em: '🐤' },
  { n: 8, colors: [7, 8], name: 'Big', em: '🦆' },
  { n: 9, colors: [8, 10], name: 'Giant', em: '🦅' },
];
export const FRUIT = [
  ['#ef4444', '🍎'],
  ['#3b82f6', '🫐'],
  ['#22c55e', '🍏'],
  ['#facc15', '🍋'],
  ['#f97316', '🍊'],
  ['#a855f7', '🍇'],
  ['#ec4899', '🌸'],
  ['#06b6d4', '💧'],
  ['#92400e', '🍫'],
  ['#64748b', '🐟'],
];

// A path that visits every square once (back and forth, then shuffled with "backbite" moves), cut into
// pieces: each piece is one colour's answer, and its two ends are the dots.
function makePathLevel(pack, level) {
  const { n, colors } = PATH_PACKS[pack];
  const R = rng(1000 * (pack + 1) + level * 7919 + 17);
  const k = colors[0] + Math.floor(R() * (colors[1] - colors[0] + 1));
  const N = n * n;
  let path = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) path.push(y * n + (y % 2 ? n - 1 - x : x));
  const adj = (a, b) => Math.abs((a % n) - (b % n)) + Math.abs(Math.floor(a / n) - Math.floor(b / n)) === 1;
  const neighbours = (c) => DIRS.map(([dx, dy]) => [(c % n) + dx, Math.floor(c / n) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n).map(([x, y]) => y * n + x);
  function backbite() {
    if (R() < 0.5) path.reverse();
    const pos = new Map(path.map((c, i) => [c, i]));
    const ns = neighbours(path[0]).filter((c) => pos.get(c) !== 1);
    const j = pos.get(ns[Math.floor(R() * ns.length)]);
    path = [...path.slice(0, j).reverse(), ...path.slice(j)];
  }
  for (let i = 0; i < N * 30; i++) backbite();
  for (let tries = 0; tries < 400; tries++) {
    // lengths: at least 3 each, the rest spread out at random
    const w = Array.from({ length: k }, () => 0.3 + R());
    const sum = w.reduce((a, b) => a + b, 0);
    const lens = w.map((x) => 3 + Math.floor(((N - 3 * k) * x) / sum));
    let left = N - lens.reduce((a, b) => a + b, 0);
    while (left-- > 0) lens[Math.floor(R() * k)]++;
    const segs = [];
    let at = 0;
    for (const L of lens) segs.push(path.slice(at, (at += L)));
    // A piece whose two dots sit side by side would be confusing (you'd just join them), so try again.
    if (segs.every((s) => !adj(s[0], s.at(-1)))) {
      const order = segs.map((s, i) => [R(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
      return { n, sol: order.map((i) => segs[i]) };
    }
    for (let i = 0; i < N; i++) backbite();
  }
  return { n, sol: [] }; // never happens in practice
}

/* ---------- 🚰 Pipe Spin: making a level ---------- */
const PIPE_PACKS = [
  { n: 4, name: 'Puddle', em: '💧' },
  { n: 5, name: 'Pond', em: '🐸' },
  { n: 6, name: 'Stream', em: '🐟' },
  { n: 7, name: 'River', em: '🦦' },
  { n: 8, name: 'Lake', em: '🐳' },
];
const rotMask = (m, r) => {
  r = ((r % 4) + 4) % 4;
  for (let i = 0; i < r; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
};
// A random tree of pipes that reaches every square from the tap, then every pipe turned at random.
function makePipeLevel(pack, level) {
  const { n } = PIPE_PACKS[pack];
  const R = rng(5000 * (pack + 1) + level * 104729 + 3);
  const N = n * n;
  const mask = new Array(N).fill(0);
  const src = Math.floor(n / 2) * n + Math.floor(n / 2) - (R() < 0.5 ? 1 : 0);
  const inTree = new Set([src]);
  const edges = [];
  const skipped = [];
  let crosses = n > 5;
  const addEdges = (c) => DIRS.forEach(([dx, dy], d) => {
    const x = (c % n) + dx, y = Math.floor(c / n) + dy;
    if (x >= 0 && y >= 0 && x < n && y < n) edges.push([c, y * n + x, d]);
  });
  addEdges(src);
  while (inTree.size < N) {
    if (!edges.length) edges.push(...skipped.splice(0)), (crosses = true);
    // mostly grow from the newest pipes (long winding pipes), sometimes from anywhere (more branches)
    const i = R() < 0.5 ? edges.length - 1 - Math.floor(R() * Math.min(4, edges.length)) : Math.floor(R() * edges.length);
    const [a, b, d] = edges.splice(i, 1)[0];
    if (inTree.has(b)) continue;
    // no 4-way crosses in the small packs, to keep them friendly
    if (!crosses && [1, 2, 4, 8].filter((bit) => mask[a] & bit).length >= 3) {
      skipped.push([a, b, d]);
      continue;
    }
    mask[a] |= 1 << d;
    mask[b] |= 1 << ((d + 2) % 4);
    inTree.add(b);
    addEdges(b);
  }
  let rot;
  do rot = mask.map(() => Math.floor(R() * 4));
  while (pipeState(n, mask, rot, src).solved);
  return { n, mask, rot, src };
}
function pipeState(n, mask, rot, src) {
  const cur = mask.map((m, i) => rotMask(m, rot[i]));
  const wet = new Set([src]);
  const todo = [src];
  let leaks = 0;
  while (todo.length) {
    const c = todo.pop();
    DIRS.forEach(([dx, dy], d) => {
      if (!(cur[c] & (1 << d))) return;
      const x = (c % n) + dx, y = Math.floor(c / n) + dy;
      const b = y * n + x;
      if (x < 0 || y < 0 || x >= n || y >= n || !(cur[b] & (1 << ((d + 2) % 4)))) return leaks++;
      if (!wet.has(b)) wet.add(b), todo.push(b);
    });
  }
  return { cur, wet, solved: wet.size === n * n && leaks === 0 };
}

/* ---------- the games ---------- */
export function puzzleGames(k) {
  const { app, esc, say, chime, celebrate, device, onCleanup, soloShell } = k;
  const pop = (i = 0) => chime([523.25 * Math.pow(1.06, i % 12)]);

  /* 🔗 Color Paths */
  function colorPaths(kid) {
    const prog = progressFor(device, `paths.${kid.id}`);
    const TITLE = '🔗 Color Paths';

    function picker() {
      app.innerHTML = soloShell(kid, TITLE, pickerHTML(esc, PATH_PACKS, prog.get(), 'Join the matching fruit! Paths can’t cross, and every square must be filled.'));
      app.querySelector('.pz-packs').onclick = (e) => {
        const b = e.target.closest('[data-lv]');
        if (b && !b.disabled) play(...b.dataset.lv.split('-').map(Number));
      };
    }

    function play(pack, level) {
      const { n, sol } = makePathLevel(pack, level);
      const K = sol.length;
      const N = n * n;
      const ends = sol.map((s) => [s[0], s.at(-1)]);
      const dotAt = new Array(N).fill(-1);
      ends.forEach(([a, b], c) => (dotAt[a] = dotAt[b] = c));
      let paths = sol.map(() => []);
      let undo = [];
      let hints = 0;
      let cur = -1;
      let snap = null;
      let won = false;

      app.innerHTML = soloShell(
        kid,
        TITLE,
        `<div class="pz-top"><b>${PATH_PACKS[pack].em} Level ${level + 1}</b><span class="pz-status" data-pzst></span></div>
        <div class="pz-board" data-board></div>
        <div class="row pz-tools">
          <button class="btn ghost small" data-undo>↩️ Undo</button>
          <button class="btn ghost small" data-clear>🧽 Start over</button>
          <button class="btn ghost small" data-hint>💡 Hint</button>
          <button class="btn ghost small" data-levels>🔢 Levels</button>
        </div>
        <div class="pz-win" data-win hidden></div>`
      );
      const board = app.querySelector('[data-board]');
      const status = app.querySelector('[data-pzst]');

      const done = (c) => paths[c].length > 1 && dotAt[paths[c].at(-1)] === c && paths[c].at(-1) !== paths[c][0];
      const owner = () => {
        const o = new Array(N).fill(-1);
        paths.forEach((p, c) => p.forEach((cell) => (o[cell] = c)));
        dotAt.forEach((c, i) => c >= 0 && (o[i] = c));
        return o;
      };
      function draw() {
        const o = owner();
        const xy = (c) => `${(c % n) + 0.5},${Math.floor(c / n) + 0.5}`;
        let s = `<svg viewBox="-0.08 -0.08 ${n + 0.16} ${n + 0.16}" class="pz-svg">`;
        s += `<rect x="-0.08" y="-0.08" width="${n + 0.16}" height="${n + 0.16}" rx=".25" fill="#1e293b"/>`;
        for (let i = 0; i < N; i++) {
          const c = paths.findIndex((p) => p.includes(i));
          s += `<rect x="${(i % n) + 0.04}" y="${Math.floor(i / n) + 0.04}" width=".92" height=".92" rx=".12" fill="${c >= 0 ? FRUIT[c][0] : '#334155'}" opacity="${c >= 0 ? (done(c) ? 0.42 : 0.28) : 1}"/>`;
        }
        paths.forEach((p, c) => {
          if (p.length > 1) s += `<polyline points="${p.map(xy).join(' ')}" fill="none" stroke="${FRUIT[c][0]}" stroke-width=".34" stroke-linecap="round" stroke-linejoin="round"/>`;
        });
        ends.forEach(([a, b], c) =>
          [a, b].forEach((cell) => {
            const [x, y] = xy(cell).split(',');
            s += `<circle cx="${x}" cy="${y}" r=".4" fill="${FRUIT[c][0]}" stroke="${done(c) ? '#fff' : 'none'}" stroke-width=".06"/><text x="${x}" y="${Number(y) + 0.15}" font-size=".42" text-anchor="middle">${FRUIT[c][1]}</text>`;
          })
        );
        board.innerHTML = s + '</svg>';
        const filled = o.filter((c) => c >= 0).length;
        const joined = paths.filter((_, c) => done(c)).length;
        status.textContent = `🔗 ${joined}/${K} · ${Math.floor((100 * filled) / N)}% filled`;
      }

      const cellAt = (e) => {
        const r = board.querySelector('svg').getBoundingClientRect();
        const pad = (0.08 * r.width) / (n + 0.16);
        const size = (r.width - 2 * pad) / n;
        const x = Math.floor((e.clientX - r.left - pad) / size);
        const y = Math.floor((e.clientY - r.top - pad) / size);
        return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
      };
      // While drawing, other paths are cut where the new path crosses them, and grow back if you back away.
      function cutOthers() {
        const mine = new Set(paths[cur]);
        paths = paths.map((p, c) => {
          if (c === cur) return p;
          const i = snap[c].findIndex((cell) => mine.has(cell));
          return i < 0 ? snap[c].slice() : snap[c].slice(0, i);
        });
      }
      function step(next) {
        const p = paths[cur];
        const head = p.at(-1);
        const i = p.indexOf(next);
        if (i >= 0) {
          p.length = i + 1;
          return cutOthers(), true;
        }
        if (done(cur)) return false; // joined: you can only back away
        const d = dotAt[next];
        if (d >= 0 && d !== cur) return false;
        const hx = head % n, hy = Math.floor(head / n);
        if (Math.abs(hx - (next % n)) + Math.abs(hy - Math.floor(next / n)) !== 1) return false;
        p.push(next);
        cutOthers();
        if (done(cur)) pop(cur + 5);
        return true;
      }
      function towards(target) {
        for (let guard = 0; guard < 2 * n && paths[cur].at(-1) !== target; guard++) {
          const head = paths[cur].at(-1);
          const back = paths[cur].indexOf(target);
          if (back >= 0) {
            step(target);
            break;
          }
          const dx = (target % n) - (head % n), dy = Math.floor(target / n) - Math.floor(head / n);
          const next = Math.abs(dx) >= Math.abs(dy) ? head + Math.sign(dx) : head + Math.sign(dy) * n;
          if (!step(next)) break;
        }
      }
      const copy = () => paths.map((p) => p.slice());
      let before = null;
      board.addEventListener('pointerdown', (e) => {
        if (won) return;
        const cell = cellAt(e);
        if (cell < 0) return;
        e.preventDefault();
        const holder = paths.findIndex((p) => p.includes(cell));
        if (dotAt[cell] >= 0) {
          cur = dotAt[cell];
          before = copy();
          // tapping a dot starts that colour again from this dot
          paths[cur] = [cell];
        } else if (holder >= 0) {
          cur = holder;
          before = copy();
          paths[cur] = paths[cur].slice(0, paths[cur].indexOf(cell) + 1);
        } else return;
        snap = copy();
        pop(cur);
        try {
          board.setPointerCapture(e.pointerId);
        } catch {}
        draw();
      });
      board.addEventListener('pointermove', (e) => {
        if (cur < 0) return;
        const cell = cellAt(e);
        if (cell < 0 || cell === paths[cur].at(-1)) return;
        towards(cell);
        draw();
      });
      const up = () => {
        if (cur < 0) return;
        cur = -1;
        if (JSON.stringify(before) !== JSON.stringify(paths)) undo.push(before);
        undo = undo.slice(-60);
        check();
      };
      board.addEventListener('pointerup', up);
      board.addEventListener('pointercancel', up);

      function check() {
        draw();
        const all = paths.every((_, c) => done(c));
        if (!all) return;
        const full = owner().every((c) => c >= 0);
        if (!full) return say('Every path is joined! Now fill in the empty squares too.');
        won = true;
        prog.solved(pack, level, hints === 0);
        k.won?.();
        celebrate(hints ? '✅' : '⭐', 26);
        chime();
        say(hints ? 'You did it!' : 'Perfect! You did it all by yourself!');
        const nx = nextLevel(prog.get(), PATH_PACKS, pack, level);
        const win = app.querySelector('[data-win]');
        win.hidden = false;
        later0(() => win.scrollIntoView({ behavior: 'smooth', block: 'center' }));
        win.innerHTML = `<div class="fun-star">${hints ? '✅' : '⭐'}</div><h2>Level ${level + 1} done!</h2>
          <div class="row">${nx ? `<button class="btn go big" data-next>▶️ Next level</button>` : ''}<button class="btn ghost" data-levels>🔢 Levels</button></div>`;
        win.querySelector('[data-next]')?.addEventListener('click', () => play(...nx));
      }

      app.querySelector('.pz-tools').parentElement.addEventListener('click', (e) => {
        if (e.target.closest('[data-levels]')) return picker();
        if (won) return;
        if (e.target.closest('[data-undo]') && undo.length) paths = undo.pop();
        if (e.target.closest('[data-clear]')) {
          undo.push(copy());
          paths = sol.map(() => []);
        }
        if (e.target.closest('[data-hint]')) {
          // Draw one colour's path the right way (one that isn't right yet).
          const same = (a, b) => a.length === b.length && (a.every((x, i) => x === b[i]) || a.every((x, i) => x === b[b.length - 1 - i]));
          const c = sol.findIndex((s, c) => !same(paths[c], s));
          if (c < 0) return;
          undo.push(copy());
          hints++;
          paths[c] = sol[c].slice();
          const mine = new Set(paths[c]);
          paths = paths.map((p, o) => {
            if (o === c) return p;
            const i = p.findIndex((cell) => mine.has(cell));
            return i < 0 ? p : p.slice(0, i);
          });
          say(`Here's the ${['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'light blue', 'brown', 'grey'][c]} path.`);
        }
        check();
      });
      draw();
      say(`Level ${level + 1}. Join the matching fruit!`);
    }

    picker();
    later0(() => say('Color Paths! Pick a level.'));
  }

  /* 🚰 Pipe Spin, in three looks: 🌸 Garden (water to the flowers), 🚂 Trains (tracks to the stations) and
     🏎️ Race Track (black and yellow roads to the finish flags). Same levels and progress for all three. */
  const THEMES = {
    garden: {
      em: '🌸', name: 'Garden', start: '🚰', leaf: ['🌱', '🌸'], count: '🌸', thing: 'pipe',
      intro: 'Tap a pipe to turn it. Get water from the tap 🚰 to every pipe and every flower!',
      done: 'All the flowers have water!', party: '🌸',
    },
    trains: {
      em: '🚂', name: 'Trains', start: '🚉', leaf: ['🏠', '🏠'], count: '🏠', thing: 'track', vehicle: '🚂', toot: [392, 330],
      intro: 'Tap a track to turn it. Join every station 🏠 to the big station 🚉, then watch the train go!',
      done: 'All aboard! The train can reach every station!', party: '🚂',
    },
    race: {
      em: '🏎️', name: 'Race Track', start: '🚦', leaf: ['🏁', '🏁'], count: '🏁', thing: 'road', vehicle: '🏎️', toot: [880, 988],
      intro: 'Tap a road to turn it. Join every finish flag 🏁 to the start 🚦, then watch the race car zoom!',
      done: 'Vroom! The race car can reach every flag!', party: '🏁',
    },
  };
  function pipeSpin(kid) {
    const KEY = `pipes.${kid.id}`;
    const prog = progressFor(device, KEY);
    const theme = () => THEMES[prog.get().theme] || THEMES.garden;
    const title = () => `${theme().em} Pipe Spin`;

    function picker() {
      const T = theme();
      app.innerHTML = soloShell(
        kid,
        title(),
        `<div class="row pz-themes">${Object.entries(THEMES)
          .map(([id, t]) => `<button class="btn${t === T ? '' : ' ghost'} small" data-theme="${id}">${t.em} ${t.name}</button>`)
          .join('')}</div>` + pickerHTML(esc, PIPE_PACKS, prog.get(), T.intro)
      );
      app.querySelector('.pz-themes').onclick = (e) => {
        const b = e.target.closest('[data-theme]');
        if (!b) return;
        device.set(KEY, { ...prog.get(), theme: b.dataset.theme });
        chime([659.25]);
        picker();
      };
      app.querySelector('.pz-packs').onclick = (e) => {
        const b = e.target.closest('[data-lv]');
        if (b && !b.disabled) play(...b.dataset.lv.split('-').map(Number));
      };
    }

    function play(pack, level) {
      const T = theme();
      const look = Object.keys(THEMES).find((id) => THEMES[id] === T);
      const { n, mask, rot, src } = makePipeLevel(pack, level);
      const N = n * n;
      const turns = rot.slice(); // grows forever, so each tap spins the same way (the picture's angle)
      let moves = 0;
      let hints = 0;
      let won = false;
      const deg = (m) => [1, 2, 4, 8].filter((b) => m & b).length;
      const isLeaf = (i) => i !== src && deg(mask[i]) === 1;

      app.innerHTML = soloShell(
        kid,
        title(),
        `<div class="pz-top"><b>${PIPE_PACKS[pack].em} Level ${level + 1}</b><span class="pz-status" data-pzst></span></div>
        <div class="pz-board" data-board></div>
        <div class="row pz-tools">
          <button class="btn ghost small" data-hint>💡 Hint</button>
          <button class="btn ghost small" data-levels>🔢 Levels</button>
        </div>
        <div class="pz-win" data-win hidden></div>`
      );
      const board = app.querySelector('[data-board]');
      const status = app.querySelector('[data-pzst]');

      // The pipes of one square, drawn around (0,0) pointing the way they were made; the square is turned.
      const pipePaths = (m) =>
        [1, 2, 4, 8]
          .map((b, d) => (m & b ? `M0,0 L${DIRS[d][0] * 0.5},${DIRS[d][1] * 0.5}` : ''))
          .join(' ');
      function tileArt(m) {
        const d = pipePaths(m);
        const cap = deg(m) === 1 ? 'round' : 'square';
        if (look === 'trains')
          // wooden sleepers, then two rails (a wide line with a gap down the middle)
          return `<path class="pp-ties" d="${d}" stroke-width=".34" stroke-dasharray=".05 .07"/>
            <path class="pp-rail" d="${d}" stroke-width=".22" stroke-linecap="${cap}"/>
            <path class="pp-gap" d="${d}" stroke-width=".12" stroke-linecap="${cap}"/>`;
        if (look === 'race')
          // a black road with edges and a dashed middle line that turn yellow once joined up
          return `<path class="pp-edge" d="${d}" stroke-width=".6" stroke-linecap="${cap}"/>
            <path class="pp-road" d="${d}" stroke-width=".48" stroke-linecap="${cap}"/>
            <path class="pp-line" d="${d}" stroke-width=".05" stroke-dasharray=".07 .07"/>`;
        return `<path d="${d}" stroke="#0f172a" stroke-width=".3" stroke-linecap="${cap}"/>
          <path class="pp-water" d="${d}" stroke-width=".18" stroke-linecap="${cap}"/>
          <circle r="${deg(m) > 1 ? 0.09 : 0}" class="pp-joint"/>`;
      }
      function build() {
        const hazard = look === 'race'
          ? `<defs><pattern id="pp-hazard" width=".5" height=".5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".25" height=".5" fill="#facc15"/><rect x=".25" width=".25" height=".5" fill="#111"/></pattern></defs>
             <rect x="-.22" y="-.22" width="${n + 0.44}" height="${n + 0.44}" rx=".25" fill="url(#pp-hazard)"/>`
          : '';
        const pad = look === 'race' ? 0.22 : 0;
        let s = `<svg viewBox="${-pad} ${-pad} ${n + 2 * pad} ${n + 2 * pad}" class="pz-svg pp-svg look-${look}">${hazard}<rect width="${n}" height="${n}" rx=".2" class="pp-bg"/>`;
        for (let i = 0; i < N; i++) {
          const x = i % n, y = Math.floor(i / n);
          s += `<g class="pp-cell" data-cell="${i}" transform="translate(${x + 0.5},${y + 0.5})">
            <rect x="-.47" y="-.47" width=".94" height=".94" rx=".1" class="pp-tile"/>
            <g class="pp-turn" transform="rotate(${turns[i] * 90})">${tileArt(mask[i])}</g>
            ${i === src ? `<circle r=".27" class="pp-start" stroke="#fff" stroke-width=".04"/><text y=".1" font-size=".3" text-anchor="middle">${T.start}</text>` : ''}
            ${isLeaf(i) ? `<text class="pp-plant" y=".13" font-size=".36" text-anchor="middle">${T.leaf[0]}</text>` : ''}
          </g>`;
        }
        board.innerHTML = s + `<text class="pp-car" font-size=".55" text-anchor="middle" visibility="hidden"></text></svg>`;
      }
      function paint() {
        const st = pipeState(n, mask, turns, src);
        board.querySelectorAll('.pp-cell').forEach((g) => {
          const i = Number(g.dataset.cell);
          const wet = st.wet.has(i);
          g.classList.toggle('wet', wet);
          const plant = g.querySelector('.pp-plant');
          if (plant) plant.textContent = T.leaf[wet ? 1 : 0];
        });
        let leaves = 0, reached = 0;
        for (let i = 0; i < N; i++) if (isLeaf(i)) leaves++, st.wet.has(i) && reached++;
        status.textContent = `${T.count} ${reached}/${leaves} · ${moves} turns`;
        return st;
      }
      function spin(i, by = 1) {
        const g = board.querySelector(`[data-cell="${i}"] .pp-turn`);
        const from = turns[i] * 90;
        turns[i] += by;
        const to = turns[i] * 90;
        const t0 = performance.now();
        const anim = (t) => {
          const f = Math.min(1, (t - t0) / 140);
          g.setAttribute('transform', `rotate(${from + (to - from) * f})`);
          if (f < 1) requestAnimationFrame(anim);
        };
        requestAnimationFrame(anim);
      }
      board.addEventListener('click', (e) => {
        if (won) return;
        const c = e.target.closest('[data-cell]');
        if (!c) return;
        const i = Number(c.dataset.cell);
        spin(i);
        moves++;
        const before = pipeState(n, mask, turns.map((t, j) => (j === i ? t - 1 : t)), src).wet.size;
        const st = paint();
        if (st.wet.size > before) chime([392 + Math.min(st.wet.size, 30) * 12]);
        else chime([330]);
        if (st.solved) finish();
      });

      // 🚂 / 🏎️ The finish: drive along every track from the start, out to each end and back.
      function drive(done) {
        const cur = pipeState(n, mask, turns, src).cur;
        const route = [];
        const seen = new Set([src]);
        (function go(c) {
          route.push(c);
          DIRS.forEach(([dx, dy], d) => {
            if (!(cur[c] & (1 << d))) return;
            const b = c + dx + dy * n;
            if (seen.has(b)) return;
            seen.add(b);
            go(b);
            route.push(c);
          });
        })(src);
        const car = board.querySelector('.pp-car');
        const per = Math.max(70, Math.min(200, 7000 / route.length));
        const at = (c) => [(c % n) + 0.5, Math.floor(c / n) + 0.5];
        const t0 = performance.now();
        let lastIdx = -1;
        car.textContent = T.vehicle;
        car.setAttribute('visibility', 'visible');
        let face = 1;
        const tick = (now) => {
          if (!board.isConnected) return;
          const p = (now - t0) / per;
          const i = Math.min(route.length - 1, Math.floor(p));
          const [x1, y1] = at(route[i]);
          const [x2, y2] = at(route[Math.min(route.length - 1, i + 1)]);
          const f = Math.min(1, p - i);
          if (x2 !== x1) face = x2 > x1 ? -1 : 1; // the emoji faces left: flip it to go right
          const x = x1 + (x2 - x1) * f, y = y1 + (y2 - y1) * f;
          car.setAttribute('transform', `translate(${x},${y + 0.2}) scale(${face},1)`);
          if (i !== lastIdx) {
            lastIdx = i;
            const c = route[i];
            if (isLeaf(c)) {
              chime(T.toot);
              board.querySelector(`[data-cell="${c}"] .pp-plant`)?.classList.add('bounce');
            }
          }
          if (p < route.length - 1) requestAnimationFrame(tick);
          else {
            car.setAttribute('visibility', 'hidden');
            done();
          }
        };
        requestAnimationFrame(tick);
      }
      function finish() {
        won = true;
        prog.solved(pack, level, hints === 0);
        const nx = nextLevel(prog.get(), PIPE_PACKS, pack, level);
        const showWin = () => {
          k.won?.();
          celebrate(T.party, 26);
          chime();
          say(hints ? T.done : `Perfect! ${T.done}`);
          const win = app.querySelector('[data-win]');
          if (!win) return;
          win.hidden = false;
          later0(() => win.scrollIntoView({ behavior: 'smooth', block: 'center' }));
          win.innerHTML = `<div class="fun-star">${hints ? '✅' : '⭐'}</div><h2>Level ${level + 1} done!</h2>
            <div class="row">${nx ? `<button class="btn go big" data-next>▶️ Next level</button>` : ''}<button class="btn ghost" data-levels>🔢 Levels</button></div>`;
          win.querySelector('[data-next]')?.addEventListener('click', () => play(...nx));
        };
        if (T.vehicle) later0(() => drive(showWin));
        else later0(showWin);
      }
      app.querySelector('.pz-tools').parentElement.addEventListener('click', (e) => {
        if (e.target.closest('[data-levels]')) return picker();
        if (won || !e.target.closest('[data-hint]')) return;
        // Turn one piece that's pointing the wrong way, starting near the start.
        const st = pipeState(n, mask, turns, src);
        const wrong = [];
        for (let i = 0; i < N; i++) if (st.cur[i] !== mask[i]) wrong.push(i);
        if (!wrong.length) return;
        const touchesWater = (i) =>
          DIRS.some(([dx, dy]) => {
            const x = (i % n) + dx, y = Math.floor(i / n) + dy;
            return x >= 0 && y >= 0 && x < n && y < n && st.wet.has(y * n + x);
          });
        const near = wrong.find(touchesWater) ?? wrong[0];
        let by = 1;
        while (rotMask(mask[near], turns[near] + by) !== mask[near]) by++;
        hints++;
        spin(near, by);
        say('Try this one!');
        if (paint().solved) finish();
      });
      build();
      paint();
      say(`Level ${level + 1}. Tap the ${T.thing}s to turn them!`);
    }

    picker();
    later0(() => say('Pipe Spin! Pick a level.'));
  }

  function later0(fn) {
    const t = setTimeout(fn, 250);
    onCleanup(() => clearTimeout(t));
  }

  return { colorPaths, pipeSpin };
}
