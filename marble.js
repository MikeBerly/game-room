/*
 * marble.js — 🔮 Marble Run: put ramps, trampolines, lifts and magic doors on the board, then let the marble go.
 *
 *   Puzzles          get the marble into the bucket with the pieces you're given; 3 stars on the way
 *   Build my own     every piece, as many as you like, and a stream of marbles. Machines are saved, and can be
 *                    put on the club's shelf for the others to play with and copy
 *
 * Drag a piece onto the board; tap it to turn it round; drag it off to put it back. The rolling itself is in
 * marble-sim.js and the puzzles in marble-levels.js.
 *
 * Saved (device, backed up by progress.js) as marble.{playerId}:
 *   { done: { [puzzle]: 1 + stars }, builds: { [id]: { name, items, at, gone? } }, skin }
 * Shared (store.live): marbleshelf { [id]: { by, name, items, at } }
 */
import { W, H, R, DT, KINDS, FAN_REACH, build, newMarble, step, fits, covers, onBoard, touches } from './marble-sim.js';
import { LEVELS } from './marble-levels.js';

const PACKS = [['🌱', 'First rolls'], ['🤸', 'Bounce and blow'], ['🪄', 'Lifts and magic doors'], ['⚙️', 'Big machines']];
const PER_PACK = 6;
const SKIP = 3; // a puzzle opens when all but this many before it are done, so one hard one never blocks the way
export const SKINS = [['', 'Plain', 0], ['🙂', 'Smiley', 0], ['🐱', 'Kitty', 6], ['🦊', 'Fox', 12], ['⚽', 'Soccer', 20], ['🐸', 'Frog', 28], ['🌍', 'Planet', 38], ['👑', 'Crown', 50], ['🌈', 'Rainbow', 64]];
const TRAY = ['ramp', 'long', 'slide', 'curve', 'funnel', 'tramp', 'fan', 'lift', 'chime', 'door', 'cup', 'wall'];
const ONE = new Set(['door', 'exit', 'start']); // only one of these on a board
const MOST = 45;
const COLORS = { ramp: '#f97316', long: '#ef4444', slide: '#ec4899', curve: '#8b5cf6', funnel: '#0ea5e9', wall: '#b45309' };
const MARBLES = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6'];
const NOTES = [1046.5, 880, 783.99, 659.25, 587.33, 523.25, 440, 392];
const A = ['Zippy', 'Super', 'Wobbly', 'Rainbow', 'Turbo', 'Giggly', 'Bouncy', 'Magic', 'Giant', 'Loopy', 'Sparkly', 'Speedy'];
const B = ['Tower', 'Machine', 'Mountain', 'Tumbler', 'Castle', 'Rocket', 'Jungle', 'Factory', 'Volcano', 'Waterfall', 'Roller', 'Maze'];
const pick = (l) => l[Math.floor(Math.random() * l.length)];
const copy = (items) => items.map(({ k, x, y, r }) => ({ k, x, y, r: r || 0 }));
const STARTER = [{ k: 'start', x: 2, y: 0 }, { k: 'long', x: 2, y: 2, r: 0 }, { k: 'cup', x: 9, y: 7, r: 0 }];

/* ---------- drawing ---------- */
function rounded(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
/** Draws one piece with its top-left square at the origin. One square is 1 unit. */
export function drawPiece(g, it, t = 0, o = {}) {
  const K = KINDS[it.k], r = it.r || 0;
  g.lineCap = g.lineJoin = 'round';
  const rail = (color, segs) => {
    for (const [c, w, dy] of [['#0002', 0.2, 0.1], [color, 0.2, 0.05], ['#fff7', 0.05, 0.01]]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      segs.forEach(([a, b, x, y], i) => {
        const p = segs[i - 1];
        if (!p || Math.abs(p[2] - a) + Math.abs(p[3] - b) > 0.01) g.moveTo(a, b + 0.06 + dy);
        g.lineTo(x, y + 0.06 + dy);
      });
      g.stroke();
    }
  };
  if (COLORS[it.k] && it.k !== 'wall') {
    // the shape is drawn a little below the line the marble rolls on
    const segs = r && it.k === 'curve' ? [...K.segs(r)] : K.segs(r);
    if (r && it.k === 'curve') {
      for (const s of segs) rail(COLORS[it.k], [s]);
    } else rail(COLORS[it.k], segs);
  } else if (it.k === 'wall') {
    g.fillStyle = '#d97706';
    rounded(g, 0.02, 0.02, 0.96, 0.96, 0.08);
    g.fill();
    g.strokeStyle = '#92400e';
    g.lineWidth = 0.05;
    g.beginPath();
    for (const y of [0.33, 0.66]) { g.moveTo(0.03, y); g.lineTo(0.97, y); }
    g.moveTo(0.5, 0.03); g.lineTo(0.5, 0.33); g.moveTo(0.25, 0.33); g.lineTo(0.25, 0.66); g.moveTo(0.75, 0.33); g.lineTo(0.75, 0.66); g.moveTo(0.5, 0.66); g.lineTo(0.5, 0.97);
    g.stroke();
  } else if (it.k === 'tramp') {
    const sag = o.hit ? Math.sin(o.hit * 9) * 0.16 * (1 - o.hit) : 0;
    g.strokeStyle = '#475569';
    g.lineWidth = 0.1;
    g.beginPath();
    g.moveTo(0.3, 0.72); g.lineTo(0.18, 0.97); g.moveTo(1.7, 0.72); g.lineTo(1.82, 0.97);
    g.stroke();
    g.strokeStyle = '#22c55e';
    g.lineWidth = 0.18;
    g.beginPath();
    g.moveTo(0.1, 0.68);
    g.quadraticCurveTo(1, 0.68 + sag * 2, 1.9, 0.68);
    g.stroke();
    g.fillStyle = '#15803d';
    g.save();
    g.translate(1, 0.3);
    g.rotate([0, 0.55, -0.55][r]);
    g.beginPath();
    g.moveTo(0, -0.24); g.lineTo(0.2, 0.02); g.lineTo(0.07, 0.02); g.lineTo(0.07, 0.2); g.lineTo(-0.07, 0.2); g.lineTo(-0.07, 0.02); g.lineTo(-0.2, 0.02);
    g.fill();
    g.restore();
  } else if (it.k === 'fan') {
    const d = r ? -1 : 1;
    if (!o.small) {
      g.strokeStyle = '#7dd3fc';
      g.lineWidth = 0.05;
      for (let i = 0; i < 4; i++) {
        const u = ((t * 0.9 + i / 4) % 1) * (FAN_REACH - 0.6), x = 0.5 + d * (0.7 + u);
        g.globalAlpha = 0.8 * (1 - u / FAN_REACH) * (o.alpha ?? 1);
        g.beginPath();
        g.moveTo(x, 0.25 + (i % 3) * 0.25);
        g.lineTo(x + d * 0.4, 0.25 + (i % 3) * 0.25);
        g.stroke();
      }
      g.globalAlpha = o.alpha ?? 1;
    }
    g.fillStyle = '#0369a1';
    rounded(g, 0.08, 0.08, 0.84, 0.84, 0.2);
    g.fill();
    g.fillStyle = '#e0f2fe';
    g.beginPath();
    g.arc(0.5, 0.5, 0.34, 0, 7);
    g.fill();
    g.save();
    g.translate(0.5, 0.5);
    g.rotate(t * 14 * d);
    g.fillStyle = '#38bdf8';
    for (let i = 0; i < 3; i++) { g.rotate((Math.PI * 2) / 3); g.beginPath(); g.ellipse(0, -0.17, 0.09, 0.16, 0, 0, 7); g.fill(); }
    g.restore();
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0.5 + d * 0.46, 0.5); g.lineTo(0.5 + d * 0.3, 0.38); g.lineTo(0.5 + d * 0.3, 0.62);
    g.fill();
  } else if (it.k === 'lift') {
    g.fillStyle = '#fde68acc';
    rounded(g, 0.06, 0.05, 0.88, 3.9, 0.3);
    g.fill();
    g.strokeStyle = '#d97706';
    g.lineWidth = 0.08;
    g.stroke();
    g.fillStyle = '#f59e0b';
    for (let i = 0; i < 4; i++) {
      const y = 3.7 - ((t * 1.2 + i) % 4) * 0.92;
      g.globalAlpha = 0.6 * (o.alpha ?? 1);
      g.beginPath();
      g.moveTo(0.5, y - 0.15); g.lineTo(0.74, y + 0.1); g.lineTo(0.26, y + 0.1);
      g.fill();
    }
    g.globalAlpha = o.alpha ?? 1;
    const d = r ? -1 : 1;
    g.fillStyle = '#b45309';
    g.beginPath();
    g.moveTo(0.5 + d * 0.62, 0.45); g.lineTo(0.5 + d * 0.3, 0.2); g.lineTo(0.5 + d * 0.3, 0.7);
    g.fill();
  } else if (it.k === 'chime') {
    const w = o.hit ? 1 + 0.25 * (1 - o.hit) : 1;
    g.fillStyle = `hsl(${(it.y ?? 3) * 42 + 10} 85% 60%)`;
    g.beginPath();
    g.arc(0.5, 0.5, 0.36 * w, 0, 7);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 0.06;
    g.stroke();
    g.font = '0.4px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText('♪', 0.5, 0.52);
  } else if (it.k === 'door' || it.k === 'exit') {
    const c = it.k === 'door' ? ['#7c3aed', '#c4b5fd'] : ['#0891b2', '#a5f3fc'];
    g.save();
    g.translate(0.5, 0.5);
    g.fillStyle = c[0];
    g.beginPath(); g.ellipse(0, 0, 0.45, 0.48, 0, 0, 7); g.fill();
    g.strokeStyle = c[1];
    g.lineWidth = 0.07;
    g.rotate(t * (it.k === 'door' ? 3 : -3));
    for (const q of [0.34, 0.2]) { g.beginPath(); g.arc(0, 0, q, 0, 4.4); g.stroke(); g.rotate(2); }
    g.restore();
  } else if (it.k === 'cup') {
    g.fillStyle = '#facc15';
    g.beginPath();
    g.moveTo(0.02, 0.02); g.lineTo(0.27, 0.99); g.lineTo(1.73, 0.99); g.lineTo(1.98, 0.02);
    g.fill();
    g.fillStyle = '#fef9c3';
    g.beginPath(); g.ellipse(1, 0.05, 0.96, 0.1, 0, 0, 7); g.fill();
    g.font = '0.55px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('⭐', 1, 0.58);
  } else if (it.k === 'start') {
    g.fillStyle = '#334155';
    g.beginPath();
    g.moveTo(-0.1, 0); g.lineTo(1.1, 0); g.lineTo(0.88, 0.95); g.lineTo(0.12, 0.95);
    g.fill();
    g.fillStyle = '#94a3b8';
    g.fillRect(0.12, 0.86, 0.76, 0.09);
  }
}
function drawMarble(g, m, color, skin) {
  g.save();
  g.translate(m.x, m.y);
  if (skin) {
    g.rotate(m.turn);
    g.font = `${R * 2.15}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(skin, 0, R * 0.12);
  } else {
    const s = g.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
    s.addColorStop(0, '#fff');
    s.addColorStop(0.35, color);
    s.addColorStop(1, color);
    g.fillStyle = s;
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    g.rotate(m.turn);
    g.strokeStyle = '#fff9';
    g.lineWidth = 0.06;
    g.beginPath(); g.arc(0, 0, R * 0.62, 0.3, 2.2); g.stroke();
  }
  g.restore();
}
// A small picture of a piece, or a whole board.
function picture(cv, w, h, paint) {
  const d = Math.min(window.devicePixelRatio || 1, 2), cw = cv.clientWidth || 80, ch = cv.clientHeight || 60;
  cv.width = cw * d;
  cv.height = ch * d;
  const g = cv.getContext('2d'), s = Math.min((cw * d) / w, (ch * d) / h);
  g.translate((cw * d - w * s) / 2, (ch * d - h * s) / 2);
  g.scale(s, s);
  paint(g);
}

export function marbleGame(k) {
  const { app, esc, say, chime, celebrate, device, live, onCleanup, soloShell, uid, kidById } = k;

  return function marble(kid) {
    const KEY = `marble.${kid.id}`;
    const saved = () => ({ done: {}, builds: {}, skin: '', ...(device.get(KEY) || {}) });
    const save = (ch) => device.set(KEY, { ...saved(), ...ch });
    const starsOf = (s) => Object.values(s.done).reduce((n, v) => n + v - 1, 0);
    const solved = (s) => Object.keys(s.done).length;
    const isOpen = (s, i) => i < SKIP || Array.from({ length: i }, (_, j) => j).filter((j) => s.done[j]).length >= i - SKIP + 1;
    const nextPuzzle = (s) => { const i = LEVELS.findIndex((_, j) => !s.done[j]); return i < 0 ? 0 : i; };
    let raf = 0, stopScreen = null, shelf = {}, tab = 'puzzles';
    const quit = () => { cancelAnimationFrame(raf); stopScreen?.(); stopScreen = null; };
    onCleanup(quit);

    /* ---------- the menu ---------- */
    const myBuilds = () => Object.entries(saved().builds).filter(([, b]) => !b.gone).sort((a, b) => b[1].at - a[1].at);
    const theirs = () => Object.entries(shelf).filter(([, b]) => b?.items && b.by !== kid.id).sort((a, b) => b[1].at - a[1].at).slice(0, 24);
    function menu() {
      quit();
      const s = saved(), up = nextPuzzle(s), stars = starsOf(s);
      const card = ([id, b], who) => `<button class="mr-card" data-${who}="${esc(id)}"><canvas data-pic="${esc(id)}"></canvas><b>${esc(b.name)}</b>${who === 'theirs' ? `<small>by ${esc(kidById(b.by)?.name || 'a friend')}</small>` : ''}</button>`;
      const body = {
        puzzles: () => PACKS.map(([em, name], p) => `<h3>${em} ${name}</h3><div class="mr-levels">${Array.from({ length: PER_PACK }, (_, j) => {
          const i = p * PER_PACK + j, open = isOpen(s, i), v = s.done[i];
          return `<button class="mr-lv${v ? ' done' : ''}" data-lv="${i}" ${open ? '' : 'disabled'}><b>${open ? i + 1 : '🔒'}</b><small>${v ? '⭐'.repeat(v - 1) || '✅' : ''}</small></button>`;
        }).join('')}</div>`).join(''),
        mine: () => `<div class="mr-cards"><button class="mr-card new" data-new><span>➕</span><b>New machine</b></button>${myBuilds().map((b) => card(b, 'mine')).join('')}</div>`,
        theirs: () => (theirs().length ? `<div class="mr-cards">${theirs().map((b) => card(b, 'theirs')).join('')}</div>` : '<p class="dg-say">No machines here yet. Build one, then tap 🎁 Share!</p>'),
        marbles: () => `<p class="dg-say">⭐ ${stars} stars</p><div class="mr-skins">${SKINS.map(([em, name, need]) => stars >= need
          ? `<button class="mr-skin${s.skin === em ? ' on' : ''}" data-skin="${em}"><span>${em || `<i style="background:${esc(kid.color)}"></i>`}</span><small>${name}</small></button>`
          : `<span class="mr-skin locked"><span>${em}</span><small>🔒 ${need}⭐</small></span>`).join('')}</div>`,
      };
      app.innerHTML = soloShell(kid, '🔮 Marble Run', `
        <div class="start-row">
          <button class="big-play" data-lv="${up}"><span class="mr-em">🧩</span><span><b>▶️ Play</b><small>Puzzle ${up + 1}</small></span></button>
          <button class="big-play mr-build" data-new><span class="mr-em">🛠️</span><span><b>Build</b><small>Make my own</small></span></button>
        </div>
        <div class="menu-groups"><div class="menu-tabs">${[['puzzles', '🧩', 'Puzzles'], ['mine', '🛠️', 'My machines'], ['theirs', '👫', "Everyone's"], ['marbles', '🔮', 'My marble']]
          .map(([id, em, name]) => `<button class="menu-tab${tab === id ? ' on' : ''}" data-tab="${id}"><span>${em}</span><b>${name}</b></button>`).join('')}</div>
        <div class="menu-group mr-body">${body[tab]()}</div></div>`);
      for (const cv of app.querySelectorAll('[data-pic]')) {
        const b = s.builds[cv.dataset.pic] || shelf[cv.dataset.pic];
        picture(cv, W, H, (g) => b.items.forEach((it) => { g.save(); g.translate(it.x, it.y); drawPiece(g, it, 0, { small: true }); g.restore(); }));
      }
      app.querySelector('main').onclick = (e) => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        const d = b.dataset;
        if (d.lv) return board({ lv: Number(d.lv) });
        if ('new' in d) return board({ id: uid(), items: copy(STARTER), fresh: true });
        if (d.mine) return board({ id: d.mine, ...saved().builds[d.mine] });
        if (d.theirs) return board({ id: uid(), ...shelf[d.theirs], from: shelf[d.theirs].by, fresh: true });
        if (d.tab) tab = d.tab;
        if ('skin' in d) save({ skin: d.skin });
        chime([659.25]);
        menu();
      };
    }

    /* ---------- the board: a puzzle ({ lv }) or a machine ({ id, items, name }) ---------- */
    function board(game) {
      quit();
      const puzzle = game.lv != null, L = puzzle ? LEVELS[game.lv] : null;
      let items = puzzle ? copy(L.fixed).map((p) => ({ ...p, fixed: true })) : copy(game.items);
      let hand = puzzle ? copy(L.give).map((p) => ({ k: p.k, r: 0 })) : []; // puzzle: pieces still to place
      let running = null; // { board, marbles: [], sent, next, got: Set }
      let trail = [], drag = null, tries = 0, hint = 0, dirty = false, name = game.name || `${pick(A)} ${pick(B)}`;
      const hits = new Map(); // piece -> when it was last hit (for its little wobble)
      const skin = saved().skin;
      const t0 = performance.now(), now = () => (performance.now() - t0) / 1000;

      app.innerHTML = soloShell(kid, puzzle ? `🧩 Puzzle ${game.lv + 1}` : `🛠️ ${esc(name)}`, `
        <div class="mr-stage"><canvas class="mr-canvas"></canvas><div class="mr-msg" hidden></div></div>
        <div class="mr-tray"></div>
        <div class="row mr-buttons">
          <button class="btn ghost" data-menu>☰ Menu</button>
          <button class="btn go big-btn" data-go>▶️ Go!</button>
          ${puzzle ? '<button class="btn ghost" data-hint>💡 Help</button>' : `<button class="btn ghost" data-clear>🧹 Clear</button><button class="btn" data-save>💾 Save</button>${live ? '<button class="btn ghost" data-share>🎁 Share</button>' : ''}${game.fresh ? '' : '<button class="btn ghost" data-bin aria-label="Throw this machine away">🗑️</button>'}`}
        </div>`);
      const root = app.querySelector('main'), cv = root.querySelector('.mr-canvas'), msg = root.querySelector('.mr-msg'), tray = root.querySelector('.mr-tray'), go = root.querySelector('[data-go]');
      root.classList.add('mr');
      const g = cv.getContext('2d');
      let cell = 60, dpr = 1;
      function size() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = root.clientWidth - 32, h = innerHeight - (innerWidth > innerHeight ? 300 : 460);
        cell = Math.max(24, Math.min(w / W, h / H));
        cv.style.width = `${cell * W}px`;
        cv.style.height = `${cell * H}px`;
        cv.width = cell * W * dpr;
        cv.height = cell * H * dpr;
      }
      size();
      window.addEventListener('resize', size);

      const count = (kind) => items.filter((p) => p.k === kind).length;
      function drawTray() {
        const list = puzzle ? hand.map((p, i) => ({ ...p, i })) : TRAY.map((kind) => ({ k: kind, r: 0, i: kind }));
        tray.innerHTML = list.map((p) => `<button class="mr-piece" data-i="${p.i}" aria-label="${KINDS[p.k].name}" ${!puzzle && ONE.has(p.k) && count(p.k) ? 'disabled' : ''}><canvas></canvas><small>${KINDS[p.k].name}</small></button>`).join('') || '<p class="dg-say">All the pieces are on the board. Tap Go!</p>';
        [...tray.querySelectorAll('.mr-piece')].forEach((b, i) => {
          const p = list[i], K = KINDS[p.k];
          picture(b.querySelector('canvas'), K.w + 0.4, K.h + 0.4, (q) => { q.translate(0.2, 0.2); drawPiece(q, { ...p, y: 3 }, 0, { small: true }); });
        });
      }
      drawTray();

      /* ----- dragging ----- */
      const at = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / cell, (e.clientY - b.top) / cell]; };
      const spot = (p, x, y) => ({ ...p, x: Math.round(x - KINDS[p.k].w / 2), y: Math.round(y - KINDS[p.k].h / 2) });
      function grab(e, piece, from) {
        e.preventDefault();
        halt();
        const [x, y] = at(e);
        drag = { piece, from, x, y, sx: e.clientX, sy: e.clientY, moved: false, ox: from === 'board' ? x - piece.x - KINDS[piece.k].w / 2 : 0, oy: from === 'board' ? y - piece.y - KINDS[piece.k].h / 2 : 0, id: e.pointerId };
      }
      const move = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        [drag.x, drag.y] = at(e);
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 10) drag.moved = true;
      };
      const drop = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        if (e.type === 'pointercancel') return drawTray();
        if (!d.moved) {
          if (d.from === 'board') return turn(d.piece);
          return placeAnywhere(d.piece); // just tapped in the tray: put it in the middle
        }
        const p = spot(d.piece, d.x - d.ox, d.y - d.oy);
        const off = d.x < -0.6 || d.y < -0.6 || d.x > W + 0.6 || d.y > H + 0.6;
        if (d.from === 'board') {
          if (off) takeOff(d.piece);
          else if (fits(items, p, d.piece)) { Object.assign(d.piece, { x: p.x, y: p.y }); changed(); chime([440]); }
          else chime([220]);
        } else if (!off && fits(items, p)) put(p, d.piece);
        else chime([220]);
      };
      function put(p, src) {
        if (items.length >= MOST) return say('That is a lot of pieces! Take one off first.');
        const { k: kind, x, y, r } = p;
        items.push({ k: kind, x, y, r: r || 0 });
        if (kind === 'door' && !puzzle) {
          // a magic door comes with its way out
          const free = [];
          for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (fits(items, { k: 'exit', x: xx, y: yy })) free.push({ k: 'exit', x: xx, y: yy, r: 0 });
          if (!free.length) { items.pop(); return chime([220]); }
          items.push(free.sort((a, b) => Math.abs(a.x - (W - 1 - x)) + Math.abs(a.y - 1) - Math.abs(b.x - (W - 1 - x)) - Math.abs(b.y - 1))[0]);
        }
        if (puzzle) hand.splice(hand.indexOf(src), 1);
        chime([523.25]);
        changed();
        drawTray();
      }
      function placeAnywhere(src) {
        const free = [];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fits(items, { ...src, x, y })) free.push({ ...src, x, y });
        free.sort((a, b) => Math.hypot(a.x - W / 2 + 1, a.y - H / 2) - Math.hypot(b.x - W / 2 + 1, b.y - H / 2));
        if (free[0]) put(free[0], src);
      }
      function takeOff(p) {
        if (p.k === 'start') return chime([220]);
        items = items.filter((q) => q !== p && !(p.k === 'door' && q.k === 'exit') && !(p.k === 'exit' && q.k === 'door'));
        if (puzzle) hand.push({ k: p.k, r: p.r });
        chime([330]);
        changed();
        drawTray();
      }
      function turn(p) {
        const n = KINDS[p.k].turns;
        if (n < 2) return chime([440]);
        p.r = ((p.r || 0) + 1) % n;
        chime([587.33]);
        changed();
      }
      function changed() {
        dirty = true;
        trail = [];
        msg.hidden = true;
      }
      cv.addEventListener('pointerdown', (e) => {
        if (drag) return;
        const [x, y] = at(e), p = items.find((q) => !q.fixed && covers(q, x, y));
        if (p) grab(e, p, 'board');
        else if (running) halt();
      });
      tray.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('.mr-piece');
        if (!b || b.disabled || drag) return;
        grab(e, puzzle ? hand[Number(b.dataset.i)] : { k: b.dataset.i, r: 0 }, 'tray');
      });
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', drop);
      window.addEventListener('pointercancel', drop);

      /* ----- rolling ----- */
      function halt() {
        if (!running) return;
        running = null;
        go.textContent = '▶️ Go!';
      }
      function start() {
        if (running) return halt();
        trail = [];
        msg.hidden = true;
        running = { board: build(items), marbles: [], sent: 0, next: 0, got: new Set(), t: 0, over: 0 };
        go.textContent = '⏹ Stop';
      }
      let tapAt = 0;
      const onEvent = (ev, it, hard) => {
        if (it) hits.set(it, now());
        if (ev === 'boing') chime([330, 660]);
        else if (ev === 'chime') chime([NOTES[it.y] || 523.25]);
        else if (ev === 'door') chime([1318.5, 987.77, 1318.5]);
        else if (ev === 'lift') chime([392, 440, 493.88, 523.25]);
        else if (ev === 'cup') chime([783.99, 1046.5]);
        else if (ev === 'tap' && hard > 3 && now() - tapAt > 0.12) { tapAt = now(); chime([196]); }
      };
      function advance(dt) {
        const run = running;
        run.t += dt;
        if (run.sent < (puzzle ? 1 : 12) && run.t >= run.next) {
          run.marbles.push(Object.assign(newMarble(run.board), { color: puzzle ? kid.color : MARBLES[run.sent % MARBLES.length] }));
          run.sent++;
          run.next = run.t + 1.3;
          chime([880]);
        }
        run.acc = Math.min(0.1, (run.acc || 0) + dt);
        while (run.acc >= DT) {
          run.acc -= DT;
          for (const m of run.marbles) {
            step(run.board, m, onEvent);
            if (puzzle) {
              L.stars.forEach((s, i) => { if (!run.got.has(i) && touches(m, s)) { run.got.add(i); chime([1046.5, 1318.5]); } });
              if ((run.n = (run.n || 0) + 1) % 14 === 0 && m.state === 'roll') trail.push([m.x, m.y]);
            }
          }
        }
        if (run.sent && run.marbles.every((m) => m.state !== 'roll') && (puzzle || run.sent >= 12)) {
          run.over += dt;
          if (run.over > 0.5) finish(run);
        }
      }
      function finish(run) {
        halt();
        if (!puzzle) return;
        if (run.marbles[0].state !== 'cup') {
          tries++;
          msg.innerHTML = tries >= 3 ? 'So close! Tap 💡 Help if you like.' : pick(['Almost! Move a piece and try again.', 'Nice try! The dots show where it went.', 'Oops! Tap a piece to turn it round.']);
          msg.hidden = false;
          return say(msg.textContent.replace('💡 ', ''));
        }
        const s = saved(), v = 1 + run.got.size, before = starsOf(s);
        save({ done: { ...s.done, [game.lv]: Math.max(s.done[game.lv] || 0, v) } });
        k.won?.();
        const after = starsOf(saved()), got = SKINS.find(([, , need]) => need > before && need <= after);
        celebrate(kid.sticker || '🔮', 24);
        chime([523.25, 659.25, 783.99, 1046.5]);
        const next = game.lv + 1 < LEVELS.length ? game.lv + 1 : null;
        msg.innerHTML = `<h2>In the bucket! 🎉</h2><p class="mr-got">${[0, 1, 2].map((i) => `<span class="${i < run.got.size ? '' : 'off'}">⭐</span>`).join('')}</p>
          ${got ? `<p>New marble: ${got[0]} ${got[1]}!</p>` : ''}
          <div class="row"><button class="btn ghost" data-stay>🔁 Again</button>${next != null ? `<button class="btn go" data-next="${next}">Next ➜</button>` : '<button class="btn go" data-menu>☰ Menu</button>'}</div>`;
        msg.hidden = false;
        say(run.got.size === 3 ? 'You did it! All three stars!' : 'You did it! In the bucket!');
      }

      /* ----- buttons ----- */
      function keepIt() {
        const s = saved();
        save({ builds: { ...s.builds, [game.id]: { name, items: copy(items), at: Date.now() } } });
        dirty = false;
      }
      root.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if ('go' in d) start();
        else if ('menu' in d) {
          if (!puzzle) { tab = 'mine'; if (dirty) keepIt(); } // never lose a machine
          menu();
        } else if ('stay' in d) { msg.hidden = true; trail = []; }
        else if (d.next) board({ lv: Number(d.next) });
        else if ('hint' in d) { hint = now() + 4; halt(); say('Look at the shapes on the board!'); }
        else if ('clear' in d) { halt(); items = copy(STARTER.filter((p) => p.k !== 'long')); changed(); drawTray(); chime([330]); }
        else if ('save' in d) { keepIt(); celebrate('💾', 10); say(`Saved! ${name}.`); }
        else if ('bin' in d) {
          if (!d.bin) { d.bin = '1'; b.textContent = '🗑️ Sure?'; return say('Throw this machine away? Tap again if you are sure.'); }
          save({ builds: { ...saved().builds, [game.id]: { gone: true, at: Date.now() } } });
          if (shelf[game.id]?.by === kid.id) live?.update('marbleshelf', { [game.id]: null }).catch(() => {});
          dirty = false;
          tab = 'mine';
          menu();
        } else if ('share' in d) {
          keepIt();
          live.update('marbleshelf', { [game.id]: { by: kid.id, name, items: copy(items), at: Date.now() } }).catch(() => {});
          celebrate('🎁', 14);
          say(`${name} is on the shelf for everyone!`);
        }
      });

      /* ----- drawing ----- */
      function put1(it, alpha = 1, x = it.x, y = it.y) {
        const h = hits.has(it) ? now() - hits.get(it) : 9;
        g.save();
        g.translate(x, y);
        g.globalAlpha = alpha;
        drawPiece(g, it, now(), { hit: h < 0.8 ? Math.max(0.01, h / 0.8) : 0, alpha });
        g.restore();
      }
      function paint() {
        g.setTransform(cell * dpr, 0, 0, cell * dpr, 0, 0);
        const sky = g.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#dbeafe');
        sky.addColorStop(1, '#fdf2f8');
        g.fillStyle = sky;
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#94a3b855';
        for (let x = 1; x < W; x++) for (let y = 1; y < H; y++) { g.beginPath(); g.arc(x, y, 0.035, 0, 7); g.fill(); }
        trail.forEach(([x, y]) => { g.fillStyle = '#6366f155'; g.beginPath(); g.arc(x, y, 0.07, 0, 7); g.fill(); });
        if (puzzle)
          L.stars.forEach(([x, y], i) => {
            if (running?.got.has(i)) return;
            g.fillStyle = '#000'; // (an emoji takes its see-through-ness from here)
            const s = 0.6 + Math.sin(now() * 3 + i) * 0.04;
            g.font = `${s}px sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText('⭐', x, y);
          });
        if (hint > now()) L.give.forEach((p) => put1(p, 0.35 + 0.2 * Math.sin(now() * 6)));
        for (const it of items) {
          if (drag?.moved && drag.piece === it) continue;
          if (!it.fixed && !running && it.k !== 'start') {
            // the pieces you can move sit on a soft card
            const K = KINDS[it.k];
            g.fillStyle = '#ffffff99';
            rounded(g, it.x + 0.03, it.y + 0.03, K.w - 0.06, K.h - 0.06, 0.2);
            g.fill();
          }
          put1(it);
        }
        for (const m of running?.marbles || []) if (m.state === 'roll' || m.state === 'cup') drawMarble(g, m, m.color, skin);
        if (running?.board.cups.length) for (const c of running.board.cups) { g.save(); g.beginPath(); g.rect(c.x, c.y + 0.3, 2, 0.7); g.clip(); put1(c); g.restore(); }
        if (drag?.moved) {
          const x = drag.x - drag.ox, y = drag.y - drag.oy, p = spot(drag.piece, x, y), K = KINDS[p.k];
          if (onBoard(p)) {
            g.fillStyle = fits(items, p, drag.from === 'board' ? drag.piece : null) ? '#22c55e44' : '#ef444444';
            rounded(g, p.x, p.y, K.w, K.h, 0.2);
            g.fill();
          }
          put1(drag.piece, 0.85, x - K.w / 2, y - K.h / 2);
        }
      }
      let last = performance.now();
      function frame(t) {
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        if (running) advance(dt);
        paint();
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      stopScreen = () => {
        if (!puzzle && dirty) keepIt();
        window.removeEventListener('resize', size);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', drop);
        window.removeEventListener('pointercancel', drop);
      };
      if (puzzle && game.lv === 0 && !saved().done[0]) say('Get the marble in the bucket! Drag the ramp onto the board. Tap it to turn it round. Then tap Go!');
      else if (puzzle) say(`Puzzle ${game.lv + 1}`);
      else say(game.fresh && !game.from ? "Let's build! Drag pieces onto the board, then tap Go." : name);
    }

    if (live) {
      const stop = live.watch('marbleshelf', (r) => { shelf = r || {}; if (tab === 'theirs' && app.querySelector('.mr-body')) menu(); }, () => {});
      onCleanup(() => stop?.());
    }
    menu();
  };
}
