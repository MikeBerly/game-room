/*
 * worms-board.js — the board both worm games are played on: drawing, dragging, sounds, undo and hints.
 *
 *   pictureOf(level, look)            a small still picture (the level lists, the maker)
 *   liveBoard(k, box, level, options) a board to play; box is the element it fills. Returns
 *                                     { undo, restart, putBack, hint, backUp, stats, state, stop }
 *   options: look, twoWay, magnet (letting go next to its hole counts), plan (the answer, if it's known),
 *            backs (how often a worm that only goes forward may be pulled backwards: backUp() switches that on for the next drag),
 *            hintNow (a hint makes the move straight away), demo (a hand shows the first move); and to hear what happens: change(state), pick(i),
 *            wrong(i, the hole's color), home(i, how many, lids opened), stuck(yes), win(stats), done(stats) after the party
 *
 * Dragging: the worm follows the exact way the finger went, one square at a time. Until it's let go it can be
 * backed up the way it came; after that, worms that only go forwards need Undo. One move is one worm dragged as
 * far as you like, however many times you pick it up in a row.
 * stuck(true) comes when there's no way left and they have gone on for two more moves, or stopped for a while.
 * A worm that can't go anywhere has its eyes shut, and the others look at their own hole.
 */
import { rulesOf, around } from './worms-rules.js';
import { solveSoon } from './worms-solve.js';
import { FRUIT } from './puzzles.js';

export const COLOR_NAMES = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'light blue', 'brown', 'grey'];
const DARK = ['#991b1b', '#1e40af', '#166534', '#a16207', '#9a3412', '#6b21a8', '#9d174d', '#155e75', '#451a03', '#334155'];
export const LOOKS = {
  meadow: { edge: '#4d7c0f', lip: '#365314', a: '#e6f6bd', b: '#dbf0a6' },
  sand: { edge: '#c2843a', lip: '#8a5a22', a: '#fdf0cd', b: '#fae5b3' },
  violet: { edge: '#6d5bd0', lip: '#4a3aa8', a: '#ece8ff', b: '#e0d9ff' },
  night: { edge: '#1f2352', lip: '#12153a', a: '#4a4f94', b: '#434889', dark: true },
  lava: { edge: '#d9480f', lip: '#8a2c0a', a: '#4d3b47', b: '#45343f', dark: true },
  sky: { edge: '#0284c7', lip: '#075985', a: '#e0f4ff', b: '#cdeafd' },
  rose: { edge: '#db4c8d', lip: '#9d2a61', a: '#ffe6f1', b: '#ffd8e8' },
  mint: { edge: '#0f9f7f', lip: '#0b6b57', a: '#dcfaf0', b: '#c9f3e5' },
};
const fix = (v) => +v.toFixed(3);
const PAD = 0.24; // the edge around the board

/* ---------- drawing ---------- */
export function groundSVG(lv, look) {
  const all = lv.floor.flatMap((f, c) => (f || lv.rocks.includes(c) ? [c] : []));
  const squares = (list, inset) => list.map((c) => `M${fix((c % lv.w) + inset)},${fix(Math.floor(c / lv.w) + inset)}h${fix(1 - inset * 2)}v${fix(1 - inset * 2)}h-${fix(1 - inset * 2)}z`).join('');
  const layer = (d, color, line, more = '') => `<path d="${d}" fill="${color}" stroke="${color}" stroke-width="${line}" stroke-linejoin="round" ${more}/>`;
  const whole = squares(all, 0);
  return (
    layer(whole, look.lip, 0.34, 'transform="translate(0 .12)"') +
    layer(whole, look.edge, 0.34) +
    layer(squares(all.filter((c) => (c + Math.floor(c / lv.w) * (lv.w % 2 ? 0 : 1)) % 2 === 0), 0.1), look.a, 0.13) +
    layer(squares(all.filter((c) => (c + Math.floor(c / lv.w) * (lv.w % 2 ? 0 : 1)) % 2 === 1), 0.1), look.b, 0.13) +
    lv.rocks
      .map((c) => {
        const x = c % lv.w, y = Math.floor(c / lv.w);
        return `<g transform="translate(${x} ${y})"><path d="M.12,.8 q-.06,-.42 .2,-.56 q.28,-.17 .46,.08 q.2,.2 .1,.48 z" fill="#94a3b8" stroke="#64748b" stroke-width=".05" stroke-linejoin="round"/><path d="M.32,.42 q.1,-.1 .22,-.06" stroke="#cbd5e1" stroke-width=".06" fill="none" stroke-linecap="round"/></g>`;
      })
      .join('')
  );
}
/** Where a worm lies: a path through its squares with soft corners, broken where it goes through a tunnel. */
function bodyPath(runs) {
  let d = '';
  for (const p of runs) {
    d += `M${fix(p[0][0])},${fix(p[0][1])}`;
    if (p.length === 1) d += 'h.001';
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1];
      if (i === 1) d += `L${fix((a[0] + b[0]) / 2)},${fix((a[1] + b[1]) / 2)}`;
      d += `Q${fix(b[0])},${fix(b[1])} ${fix((b[0] + c[0]) / 2)},${fix((b[1] + c[1]) / 2)}`;
    }
    if (p.length > 1) d += `L${fix(p.at(-1)[0])},${fix(p.at(-1)[1])}`;
  }
  return d;
}
const swirl = (color) =>
  `<circle r=".46" fill="${color}"/><circle r=".37" fill="#1e1238"/><g class="wm-spin"><path d="M0,0 C.12,-.1 .24,0 .18,.14 C.1,.3 -.14,.28 -.24,.12 C-.34,-.08 -.2,-.3 .02,-.32" fill="none" stroke="#c4b5fd" stroke-width=".07" stroke-linecap="round"/><path d="M0,0 C-.1,.08 -.16,-.02 -.1,-.1 C-.02,-.2 .16,-.18 .24,-.06" fill="none" stroke="#fff" stroke-width=".05" stroke-linecap="round" opacity=".8"/></g>`;
const TUNNEL = ['#8b5cf6', '#14b8a6'];
/*
 * What's on a worm and in its hole: its fruit, or look.signs (another picture for each color), or look.numbers: the
 * worm wears a number and the hole has that many dots ('easy': the hole has the worm's color too).
 */
const ROWS = [[1], [2], [1, 2], [2, 2], [2, 1, 2], [3, 3], [2, 3, 2], [3, 2, 3], [3, 3, 3], [3, 4, 3]];
const dots = (n) => ROWS[n - 1].map((m, y, all) => Array.from({ length: m }, (_, x) => `<circle cx="${fix((x - (m - 1) / 2) * 0.15)}" cy="${fix((y - (all.length - 1) / 2) * 0.17)}" r=".058" fill="#fff"/>`).join('')).join('');
const inHole = (color, look) => (look.numbers ? dots(color + 1) : `<text y=".125" font-size=".36" text-anchor="middle">${look.signs?.[color] || FRUIT[color][1]}</text>`);
const ringOf = (color, look) => (look.numbers === 'plain' ? '#a78bfa' : FRUIT[color][0]);
const onWorm = (color, look) => (look.numbers ? `<circle r=".25" fill="#fff"/><text y=".125" font-size=".36" font-weight="900" text-anchor="middle" fill="#1f2937">${color + 1}</text>` : `<text y=".125" font-size=".36" text-anchor="middle">${look.signs?.[color] || FRUIT[color][1]}</text>`);
const holeSVG = (color, lid, look, left = 1) =>
  `<circle class="wm-ring" r=".45" fill="${ringOf(color, look)}" stroke="#fff" stroke-width=".05"/><circle r=".33" fill="#22150e"/>${inHole(color, look)}${
    left > 1 ? `<g class="wm-more"><circle cx=".32" cy="-.32" r=".18" fill="#fff"/><text x=".32" y="-.23" font-size=".26" font-weight="900" text-anchor="middle" fill="#1f2937">${left}</text></g>` : ''
  }${lid ? `<g class="wm-lid"><circle r=".34" fill="#dcae63" stroke="#7a5118" stroke-width=".045"/><path d="M-.27,-.15h.54M-.27,.15h.54" stroke="#b9853a" stroke-width=".03"/><g transform="translate(-.14 .02) scale(.68)">${inHole(color, look)}</g><text class="wm-lidn" x=".13" y=".145" font-size=".42" font-weight="900" text-anchor="middle" fill="#3b2505">${lid}</text></g>` : ''}`;
const buttonSVG = '<rect x="-.4" y="-.4" width=".8" height=".8" rx=".18" fill="#92400e"/><g class="wm-key"><rect x="-.34" y="-.38" width=".68" height=".68" rx=".15" fill="#fbbf24" stroke="#fff" stroke-width=".04"/><circle cy="-.04" r=".17" fill="none" stroke="#92400e" stroke-width=".06"/></g>';
// The button's edge shows over a worm that's lying on it.
const edgeSVG = '<rect x="-.43" y="-.43" width=".86" height=".86" rx=".2" fill="none" stroke="#fbbf24" stroke-width=".07"/>';
const hidden = (lv) => lv.gate && lv.worms.some((v) => v.cells.includes(lv.gate.button));
const doorSVG = '<rect x="-.46" y="-.46" width=".92" height=".92" rx=".1" fill="#57534e" opacity=".25"/><g class="wm-bars"><path d="M-.3,-.42v.84M0,-.42v.84M.3,-.42v.84" stroke="#92400e" stroke-width=".17" stroke-linecap="round"/><path d="M-.3,-.42v.84M0,-.42v.84M.3,-.42v.84" stroke="#fbbf24" stroke-width=".1" stroke-linecap="round"/><path d="M-.42,-.14h.84M-.42,.16h.84" stroke="#92400e" stroke-width=".07"/></g>';
// Faces stay the right way up, so a smile is always a smile, and lean the way the worm is headed.
const leaning = ([x, y]) => `translate(${fix(x * 0.08)} ${fix(y * 0.06 - 0.01)}) rotate(${fix(x * 7)})`;
const faceSVG = (color, dir = [0, 0]) =>
  `<circle r=".4" fill="${FRUIT[color][0]}" stroke="${DARK[color]}" stroke-width=".06"/>
  <g class="wm-lean" transform="${leaning(dir)}"><circle cx="-.25" cy=".09" r=".06" fill="#fff" opacity=".35"/><circle cx=".25" cy=".09" r=".06" fill="#fff" opacity=".35"/>
  <g class="wm-eyes"><circle cx="-.15" cy="-.08" r=".145" fill="#fff"/><circle cx=".15" cy="-.08" r=".145" fill="#fff"/><g class="wm-pupils" transform="translate(${fix(dir[0] * 0.05)} ${fix(dir[1] * 0.05)})"><circle cx="-.15" cy="-.08" r=".08" fill="#111827"/><circle cx=".15" cy="-.08" r=".08" fill="#111827"/></g></g>
  <path class="wm-shut" d="M-.26,-.08q.115,.09 .23,0M.03,-.08q.115,.09 .23,0" fill="none" stroke="#111827" stroke-width=".045" stroke-linecap="round"/>
  <path class="wm-smile" d="M-.12,.14q.12,.12 .24,0" fill="none" stroke="#111827" stroke-width=".045" stroke-linecap="round"/><path class="wm-ooh" d="M-.11,.12q.11,-.03 .22,0q-.02,.17 -.11,.17t-.11,-.17z" fill="#7f1d1d" stroke="#111827" stroke-width=".035" stroke-linejoin="round"/></g>`;

/** A still picture as big as the board (the puzzle maker): everything as it looks in play. on: the worm picked. */
export function boardPicture(lv, look, { on = -1 } = {}) {
  const at = (c) => [(c % lv.w) + 0.5, Math.floor(c / lv.w) + 0.5], g = (c, inner, cls = '') => `<g class="${cls}" transform="translate(${at(c).join(' ')})">${inner}</g>`;
  const [b, d] = lv.gate ? [at(lv.gate.button), at(lv.gate.door)] : [];
  return `<svg class="wm-svg${look.dark ? ' dark' : ''}" viewBox="${-PAD} ${-PAD} ${lv.w + PAD * 2} ${lv.h + PAD * 2 + 0.1}">${groundSVG(lv, look)}${
    lv.gate ? `<path d="M${b}L${d[0]},${b[1]}L${d}" fill="none" stroke="#fbbf24" stroke-width=".07" stroke-dasharray=".12 .14" stroke-linecap="round" opacity=".8"/>${g(lv.gate.button, buttonSVG)}${g(lv.gate.door, doorSVG)}` : ''
  }${lv.tunnels.map((t, i) => t.map((c) => g(c, swirl(TUNNEL[i]), 'wm-tunnel')).join('')).join('')}${lv.holes.map((o) => g(o.cell, holeSVG(o.color, o.lid, look), 'wm-hole')).join('')}${lv.worms
    .map((v, i) => {
      const p = v.cells.map(at), way = bodyPath([p]), [x, y] = p[0], [nx, ny] = p[1] || [x, y + 1], [mx, my] = p[Math.floor(p.length / 2)];
      const line = (color, width) => `<path d="${way}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
      return `<g class="wm-worm">${line(i === on ? '#fff' : DARK[v.color], i === on ? 0.9 : 0.8)}${line(FRUIT[v.color][0], 0.65)}<path d="${way}" fill="none" stroke="#fff" stroke-width=".42" stroke-linecap="round" stroke-dasharray=".001 .5" stroke-dashoffset="-.5" opacity=".3"/>${p.length > 1 ? `<g transform="translate(${mx} ${my})">${onWorm(v.color, look)}</g>` : ''}<g transform="translate(${x} ${y})">${faceSVG(v.color, [x - nx, y - ny])}</g></g>`;
    })
    .join('')}${hidden(lv) ? g(lv.gate.button, edgeSVG) : ''}</svg>`;
}
/** Which square of a board a pointer is on (or -1), and where exactly. */
export function pointOn(svg, { w, h }, e) {
  const r = svg.getBoundingClientRect(), vw = w + PAD * 2, vh = h + PAD * 2 + 0.1, size = Math.min(r.width / vw, r.height / vh);
  return [(e.clientX - r.left - (r.width - vw * size) / 2) / size - PAD, (e.clientY - r.top - (r.height - vh * size) / 2) / size - PAD];
}
export const squareAt = ([x, y], { w, h }) => (x >= 0 && y >= 0 && x < w && y < h ? Math.floor(y) * w + Math.floor(x) : -1);

/** A still picture of a level, small enough for a button. */
export function pictureOf(lv, look, cls = '') {
  const at = (c) => [(c % lv.w) + 0.5, Math.floor(c / lv.w) + 0.5];
  const g = (c, inner) => `<g transform="translate(${at(c).join(' ')})">${inner}</g>`;
  const worms = lv.worms
    .map((v) => {
      const p = v.cells.map(at), d = bodyPath([p]), [x, y] = p[0], dx = x - p[1][0], dy = y - p[1][1];
      const eye = (s) => `<circle cx="${fix(x + dx * 0.1 + s)}" cy="${fix(y + dy * 0.1)}" r=".16" fill="#fff"/><circle cx="${fix(x + dx * 0.16 + s)}" cy="${fix(y + dy * 0.16)}" r=".09" fill="#111827"/>`;
      return `<path d="${d}" fill="none" stroke="${DARK[v.color]}" stroke-width=".78" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${FRUIT[v.color][0]}" stroke-width=".64" stroke-linecap="round" stroke-linejoin="round"/>${eye(0.17)}${eye(-0.17)}`;
    })
    .join('');
  return `<svg class="wm-pic ${cls}" viewBox="-.2 -.2 ${lv.w + 0.4} ${lv.h + 0.5}" aria-hidden="true">${groundSVG(lv, look)}${lv.tunnels.map((t, i) => t.map((c) => g(c, `<circle r=".42" fill="${TUNNEL[i]}"/><circle r=".24" fill="#1e1238"/>`)).join('')).join('')}${
    lv.gate ? g(lv.gate.button, buttonSVG) + g(lv.gate.door, doorSVG) : ''
  }${lv.holes.map((o) => g(o.cell, `<circle r=".42" fill="${ringOf(o.color, look)}"/><circle r=".28" fill="${o.lid ? '#d9a85b' : '#22150e'}"/>${look.numbers && !o.lid ? dots(o.color + 1) : ''}`)).join('')}${worms}${hidden(lv) ? g(lv.gate.button, edgeSVG) : ''}</svg>`;
}

/* ---------- sounds ---------- */
export function noises({ getAudio, soundOn }) {
  const tone = (a, b, ms, loud = 0.1, type = 'sine', wait = 0) => {
    const ctx = soundOn() && getAudio();
    if (!ctx) return;
    const t = ctx.currentTime + 0.005 + wait / 1000, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + ms / 1000);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + ms / 1000 + 0.03);
  };
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];
  return {
    pick: (i) => tone(330 + i * 30, 440 + i * 30, 90, 0.09, 'triangle'),
    crawl: (k) => tone(210 + (k % 4) * 24, 170 + (k % 4) * 20, 55, 0.045, 'triangle'),
    back: () => tone(190, 230, 50, 0.04, 'triangle'),
    bump: () => (tone(150, 90, 90, 0.14, 'triangle'), tone(120, 75, 110, 0.12, 'triangle', 90)),
    slurp: (ms) => (tone(300, 900, ms, 0.09, 'sine'), tone(150, 420, ms, 0.05, 'triangle')),
    home: (k) => (tone(SCALE[k % 10], SCALE[k % 10], 260, 0.15, 'triangle'), tone(SCALE[k % 10] * 1.5, SCALE[k % 10] * 1.5, 320, 0.08, 'sine', 70)),
    lid: () => [784, 988, 1319].forEach((f, i) => tone(f, f * 1.01, 200, 0.08, 'triangle', 90 + i * 70)),
    door: (open) => (open ? tone(180, 360, 140, 0.09, 'square') : tone(300, 140, 140, 0.07, 'square')),
    whoosh: () => (tone(700, 180, 130, 0.08, 'sine'), tone(180, 760, 150, 0.08, 'sine', 90)),
    undo: () => (tone(520, 390, 90, 0.08, 'triangle'), tone(390, 300, 100, 0.07, 'triangle', 80)),
    party: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, i > 5 ? 420 : 150, 0.13, 'triangle', i * 115)),
  };
}

/* ---------- a board to play ---------- */
const NS = 'http://www.w3.org/2000/svg';
const node = (parent, html, cls = '', at = null) => {
  const g = document.createElementNS(NS, 'g');
  if (cls) g.setAttribute('class', cls);
  if (at) g.setAttribute('transform', `translate(${at[0]} ${at[1]})`);
  g.innerHTML = html;
  parent.append(g);
  return g;
};

export function liveBoard(k, box, lv, opt = {}) {
  const { look = LOOKS.meadow, twoWay = false, magnet = false, plan = null, backs = 0 } = opt;
  const R = rulesOf(lv, { twoWay, tail: () => !!(held || glide)?.back }), n = lv.worms.length, { w, h } = lv;
  const noise = noises(k), say = k.say || (() => {});
  const xy = (c) => [(c % w) + 0.5, Math.floor(c / w) + 0.5];
  const beside = (a, b) => around(a, w, h).includes(b);
  let now = R.start(), past = [], last = -1, moves = 0, won = false, stopped = false;
  let left = backs, backing = false; // how many back-ups there are left, and whether the next drag is one
  const tally = { hints: 0, undos: 0, resets: 0, secs: 0 };
  let lastTouch = Date.now();
  const touch = () => {
    const t = Date.now();
    tally.secs += Math.min(45, (t - lastTouch) / 1000);
    lastTouch = t;
  };

  /* ---------- what's on screen ---------- */
  box.innerHTML = `<svg class="wm-svg${look.dark ? ' dark' : ''}${twoWay ? ' two' : ''}" viewBox="${-PAD} ${-PAD} ${w + PAD * 2} ${h + PAD * 2 + 0.1}"><rect class="wm-touch" x="${-PAD}" y="${-PAD}" width="${w + PAD * 2}" height="${h + PAD * 2 + 0.1}" fill="transparent"/><g>${groundSVG(lv, look)}</g><g data-under></g><g data-worms></g><g data-over></g></svg>`;
  const svg = box.firstElementChild, under = svg.querySelector('[data-under]'), layer = svg.querySelector('[data-worms]'), over = svg.querySelector('[data-over]');
  if (lv.gate) {
    const [a, b] = [xy(lv.gate.button), xy(lv.gate.door)];
    node(under, `<path d="M${a}L${a[0]},${b[1]}L${b}" fill="none" stroke="#fbbf24" stroke-width=".07" stroke-dasharray=".12 .14" stroke-linecap="round" opacity=".8"/>`);
  }
  lv.tunnels.forEach((t, i) => t.forEach((c) => {
    node(under, swirl(TUNNEL[i]), 'wm-tunnel', xy(c));
    node(over, `<circle r=".44" fill="none" stroke="${TUNNEL[i]}" stroke-width=".1"/><circle r=".44" fill="none" stroke="#fff" stroke-width=".025" opacity=".7"/>`, '', xy(c));
  }));
  if (lv.gate) node(over, edgeSVG, '', xy(lv.gate.button));
  const button = lv.gate && node(under, buttonSVG, 'wm-button', xy(lv.gate.button)), door = lv.gate && node(under, doorSVG, 'wm-door', xy(lv.gate.door));
  const holes = lv.holes.map((o) => {
    const many = lv.worms.filter((v) => v.color === o.color).length;
    return { ...o, many, el: node(under, `<text class="wm-flower" y=".2" font-size=".54" text-anchor="middle">🌼</text><g class="wm-pit">${holeSVG(o.color, o.lid, look, many)}</g>`, 'wm-hole', xy(o.cell)) };
  });
  const worms = lv.worms.map((v, i) => {
    const c = v.color;
    const line = (cls, color, width, more = '') => `<path class="${cls}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
    const el = node(layer, line('wm-out', DARK[c], 0.8) + line('wm-body', FRUIT[c][0], 0.65) + line('wm-dots', '#fff', 0.42, 'stroke-dasharray=".001 .5" stroke-dashoffset="-.5" opacity=".3"') + `<g class="wm-fruit">${onWorm(c, look)}</g><g data-face><g class="wm-face" style="--blink:${fix(-((i * 1.37) % 4))}s">${faceSVG(c)}</g></g>`, 'wm-worm');
    el.dataset.w = i;
    return { el, lines: [...el.querySelectorAll('path.wm-out,path.wm-body,path.wm-dots')], fruit: el.querySelector('.wm-fruit'), face: el.querySelector('.wm-face'), head: el.querySelector('[data-face]'), pupils: el.querySelector('.wm-pupils'), lean: el.querySelector('.wm-lean'), dir: [0, 1] };
  });

  /*
   * A worm on screen is a stretch of a way: `way` is squares, and the worm lies on it from s to s + its length.
   * Crawling slides s along; at a tunnel (two squares in a row that aren't neighbors) nothing is drawn between.
   */
  function show(i, way, s, L, faceAtEnd = true, stop = Infinity) {
    const v = worms[i];
    const spot = (u) => {
      const a = Math.min(way.length - 1, Math.floor(u + 1e-6)), f = u - a;
      if (f < 1e-6 || a === way.length - 1) return xy(way[a]);
      if (!beside(way[a], way[a + 1])) return xy(way[f < 0.5 ? a : a + 1]);
      const [p, q] = [xy(way[a]), xy(way[a + 1])];
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    };
    const e = Math.min(s + L - 1, stop);
    if (e <= s) return void v.el.setAttribute('visibility', 'hidden');
    v.el.removeAttribute('visibility');
    const runs = [[spot(s)]];
    for (let u = Math.floor(s + 1e-6) + 1; u < e - 1e-6; u++) {
      if (!beside(way[u - 1], way[u])) runs.push([]);
      runs.at(-1).push(xy(way[u]));
    }
    const lastNode = Math.ceil(e - 1e-6);
    if (!beside(way[lastNode - 1], way[lastNode]) && e - lastNode + 1 >= 0.5) runs.push([]);
    runs.at(-1).push(spot(e));
    const list = runs.filter((r) => r.length);
    // The spots run back from the head, so they travel with it.
    if (faceAtEnd) list.reverse().forEach((r) => r.reverse());
    const d = bodyPath(list);
    for (const p of v.lines) p.setAttribute('d', d);
    const tip = faceAtEnd ? e : s, neck = faceAtEnd ? Math.max(s, e - 0.5) : Math.min(e, s + 0.5);
    const [hx, hy] = spot(tip), [nx, ny] = spot(neck);
    const far = Math.hypot(hx - nx, hy - ny);
    if (far > 0.05 && far < 0.8) v.dir = [(hx - nx) / far, (hy - ny) / far];
    v.head.setAttribute('transform', `translate(${fix(hx)} ${fix(hy)})`);
    v.lean.setAttribute('transform', leaning(v.dir));
    v.at = [hx, hy];
    const [mx, my] = spot(s + (Math.min(e, s + L - 1) - s) / 2);
    v.fruit.setAttribute('transform', `translate(${fix(mx)} ${fix(my)})`);
    glance(i);
  }
  // Which way it looks: at the finger, or else at its own hole.
  function glance(i, to = held?.i === i && held.finger ? held.finger : xy(R.holeOf(i).cell)) {
    const v = worms[i], a = Math.atan2(to[1] - v.at[1], to[0] - v.at[0]);
    v.pupils.setAttribute('transform', `translate(${fix(Math.cos(a) * 0.05)} ${fix(Math.sin(a) * 0.05)})`);
  }
  const rest = (i) => (now[i] ? show(i, now[i].slice().reverse(), 0, now[i].length) : worms[i].el.setAttribute('visibility', 'hidden'));

  // Everything that depends on how things stand: lids, holes, the gate, who can move.
  let doorOpen = false;
  function look_() {
    for (const o of holes) {
      const left = now.filter((c, i) => c && lv.worms[i].color === o.color).length, lid = R.lidLeft(now, o);
      o.el.classList.toggle('done', !left);
      const more = o.el.querySelector('.wm-more');
      if (more) {
        more.style.display = left < 2 ? 'none' : '';
        more.querySelector('text').textContent = left;
      }
      if (o.lid) {
        o.el.querySelector('.wm-lid').classList.toggle('open', !lid);
        if (lid) o.el.querySelector('.wm-lidn').textContent = lid;
      }
    }
    if (lv.gate) {
      const open = R.open(now) || now.some((c) => c?.includes(lv.gate.door));
      door.classList.toggle('open', open);
      button.classList.toggle('open', R.open(now));
      if (open !== doorOpen) noise.door(open);
      doorOpen = open;
    }
    worms.forEach((v, i) => v.el.classList.toggle('asleep', !!now[i] && held?.i !== i && !R.ways(now, i).length));
    showTails();
    opt.change?.(state());
  }
  // While a back-up is on: an arrow on every tail that can go backwards, pointing the way it would.
  const freely = rulesOf(lv, { twoWay: true });
  let tails = null;
  function showTails() {
    svg.classList.toggle('backing', backing);
    const who = [];
    if (backing) now.forEach((c, i) => {
      if (!c || held?.i === i || glide?.i === i) return;
      const to = freely.ways(now, i).flatMap(([end, d]) => (end === 'tail' && beside(c.at(-1), d) ? [d] : [])), on = 2 * c.at(-1) - c.at(-2);
      if (to.length) who.push([i, c.at(-1), to.includes(on) ? on : to[0]]);
    });
    const key = who.join(';');
    if (key === (tails?.key || '')) return;
    tails?.g.remove();
    tails = null;
    if (!key) return;
    tails = { key, g: node(over, who.map(([, c, to]) => {
      const [x, y] = xy(c), [a, b] = xy(to);
      return `<g transform="translate(${x} ${y}) rotate(${(Math.atan2(b - y, a - x) * 180) / Math.PI})"><circle r=".33" fill="#fff" stroke="#6d28d9" stroke-width=".07"/><path d="M-.06-.15L.12 0L-.06.15" fill="none" stroke="#6d28d9" stroke-width=".1" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }).join(''), 'wm-tails', [0, 0]) };
  }
  const state = () => ({ moves, home: R.homes(now), all: n, canUndo: past.length > 0, won, backs: left, backing });

  /* ---------- crawling ---------- */
  let held = null; // { i, end, id, off, queue, trail, finger, first } the worm being dragged
  let glide = null; // a worm let go before it reached the finger, or moved by a hint: { i, end, queue }; either has `back` when it's a back-up
  const runs = new Map(); // what's sliding on screen: worm -> { way, L, from, to, t0, ms, faceAtEnd, stop, then }
  let raf = 0, stepped = 0;
  const wake = () => raf || stopped || (raf = requestAnimationFrame(frame));
  function frame(t) {
    raf = 0;
    if (stopped || !svg.isConnected) return;
    for (const [i, a] of [...runs]) {
      const f = Math.min(1, Math.max(0, (t - a.t0) / a.ms)), e = a.soft ? f * f * (3 - 2 * f) : f;
      show(i, a.way, a.from + (a.to - a.from) * e, a.L, a.faceAtEnd, a.stop);
      if (f < 1) continue;
      runs.delete(i);
      a.then?.();
      if (held?.i === i || glide?.i === i) follow(Math.max(a.t0 + a.ms, t - 20));
    }
    if (held && !runs.has(held.i)) follow(t);
    else if (glide && !runs.has(glide.i)) follow(t);
    if (runs.size || glide) wake();
  }
  const snapshot = () => ({ now: now.map((c) => c?.slice() || null), last, moves, left });
  // This worm is about to move: the start of a new move, unless it's the one that moved last.
  function count(i) {
    const d = held?.i === i ? held : glide;
    if (d?.back) {
      // Always a move of its own.
      if (d.first) return;
      past.push(snapshot());
      d.first = true;
      last = -1;
      moves++;
      left--;
      dead = null; // there may be a way again
      if (clue?.back) clue = null;
      return;
    }
    if (last === i) return;
    past.push(snapshot());
    if (d?.i === i) d.first = true;
    last = i;
    moves++;
  }
  function crawl(d, r, c, t) {
    const { i, end } = d, before = now[i];
    count(i);
    unhint();
    if (r.home) return goHome(i, end, c, t);
    d.trail?.push(before);
    now[i] = r.cells;
    const squares = r.hop == null ? [c] : [c, r.hop];
    // The way runs toward the end that's leading.
    const way = [...(end === 'head' ? before.slice().reverse() : before), ...squares];
    if (r.hop != null) noise.whoosh();
    else noise.crawl(stepped++);
    runs.set(i, { way, L: before.length, from: 0, to: squares.length, t0: t, ms: (d.queue.length > 3 ? 46 : 68) * (r.hop == null ? 1 : 2.4), faceAtEnd: end === 'head' });
    if (r.hop != null && !d.exact) {
      // Out of the other mouth, away from the finger: let go, so it can be picked up over there.
      d.queue = [];
      d.trail = [];
      if (held === d) letGo();
    }
    look_();
    wake();
  }
  function retrace(d, t) {
    const { i, end } = d, before = now[i], to = d.trail.pop();
    now[i] = to;
    const hopped = !(end === 'head' ? before[1] === to[0] : before.at(-2) === to.at(-1));
    const extra = end === 'head' ? before.slice(0, hopped ? 2 : 1).reverse() : before.slice(hopped ? -2 : -1);
    const way = [...(end === 'head' ? to.slice().reverse() : to), ...extra];
    runs.set(i, { way, L: to.length, from: extra.length, to: 0, t0: t, ms: 50, faceAtEnd: end === 'head' });
    noise.back();
    // Right back where it started: that wasn't a move after all.
    if (!d.trail.length && d.first) {
      ({ last, moves, left } = past.pop());
      d.first = false;
    }
    look_();
    wake();
  }
  function goHome(i, end, c, t) {
    const before = now[i], L = before.length, ms = 90 + L * 52;
    now[i] = null;
    last = -1;
    const k_ = R.homes(now), hole = holes.find((o) => o.cell === c), lids = holes.filter((o) => o.lid === k_);
    noise.slurp(ms);
    if (held?.i === i) held = null;
    if (glide?.i === i) glide = null;
    backing = false;
    worms[i].el.classList.remove('held');
    worms[i].el.classList.add('going');
    svg.classList.remove('dragging');
    const way = [...(end === 'head' ? before.slice().reverse() : before), c];
    runs.set(i, {
      way, L, from: 0, to: L, stop: L, t0: t, ms, faceAtEnd: end === 'head', soft: true,
      then() {
        worms[i].el.setAttribute('visibility', 'hidden');
        worms[i].el.classList.remove('going');
        if (now[i]) return rest(i); // undone meanwhile
        noise.home(k_ - 1);
        hole.el.classList.remove('gulp');
        void hole.el.getBoundingClientRect();
        hole.el.classList.add('gulp');
        look_();
        if (lids.length) noise.lid();
        opt.home?.(i, k_, lids.length);
        if (won) party();
      },
    });
    if (now.every((x) => !x)) {
      won = true;
      touch();
      opt.win?.(stats());
    }
    watchStuck();
    wake();
  }
  const stats = () => ({ moves, ...tally, secs: Math.round(tally.secs), backs: backs - left });

  // Everyone pops out of their holes for a moment before the "well done".
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  function party() {
    later(() => {
      noise.party();
      holes.forEach((o, j) => {
        const g = node(over, `<g class="wm-pop" style="animation-delay:${j * 90}ms"><g class="wm-dance" style="animation-delay:${j * -130}ms">${faceSVG(o.color)}</g></g>`, 'wm-worm happy', xy(o.cell));
        g.querySelector('.wm-shut').remove();
      });
    }, 260);
    later(() => opt.done?.(stats()), 1750);
  }

  // The next square toward where the finger went.
  function follow(t) {
    const d = held || glide;
    if (!d || won || runs.has(d.i)) return;
    if (!now[d.i]) return (held = glide = null);
    const at = now[d.i], tip = d.end === 'head' ? at[0] : at.at(-1), q = d.queue;
    while (q.length && q[0] === tip) q.shift();
    if (!q.length) {
      if (d === glide) endGlide();
      return;
    }
    const tipOf = (cells) => (d.end === 'head' ? cells[0] : cells.at(-1));
    const trail = d.trail || [];
    if (trail.length && q[0] === tipOf(trail.at(-1))) return retrace(d, t);
    const go = R.step(now, d.i, d.end, q[0]);
    if (go) return crawl(d, go, q[0], t);
    // Not straight on. The finger may have jumped back along the way it came…
    const goal = q.at(-1);
    if (trail.some((c) => tipOf(c) === goal)) return retrace(d, t);
    // …or cut a corner, or gone over something. Worms that can go back may take a short way round; the others only
    // go straight there, because a square too many can't be taken back.
    for (let j = 0; j < q.length; j++) {
      const way = wayTo(d.i, d.end, q[j], twoWay ? Math.min(7, gap(tip, q[j]) + 3) : Math.min(5, gap(tip, q[j])));
      if (!way) continue;
      q.splice(0, j + 1, ...way);
      return crawl(d, R.step(now, d.i, d.end, q[0]), q[0], t);
    }
    // …or it's somewhere the worm can't go: get as close as it can.
    const near = twoWay && R.near(tip).filter((c) => c >= 0 && gap(c, goal) < gap(tip, goal)).map((c) => [c, R.step(now, d.i, d.end, c)]).find(([, r]) => r && !r.home && r.hop == null);
    if (near && !d.tried?.has(near[0] + ':' + goal)) {
      (d.tried ||= new Set()).add(near[0] + ':' + goal);
      return crawl(d, near[1], near[0], t);
    }
    // …or not at all: a wrong hole or a shut lid shakes its head too.
    const no = holes.find((o) => (o.cell === q[0] || o.cell === goal) && beside(o.cell, tip));
    d.queue = [];
    if (no && no !== holes.find((o) => o.color === lv.worms[d.i].color) && now.some((c, j) => c && lv.worms[j].color === no.color)) opt.wrong?.(d.i, no.color);
    if (d === glide) endGlide();
    else bump(d.i, no?.el);
  }
  const gap = (a, b) => Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w));
  // The shortest crawl to a square, at most `most` long. Never through a tunnel by accident: only if that's the goal.
  function wayTo(i, end, goal, most) {
    let line = [{ at: now[i], way: [] }];
    const seen = new Set([now[i].join()]);
    for (let depth = 0; depth < most && line.length && seen.size < 900; depth++) {
      const next = [];
      for (const { at, way } of line) {
        const then = now.slice();
        then[i] = at;
        for (const c of R.near(end === 'head' ? at[0] : at.at(-1))) {
          const r = c >= 0 && R.step(then, i, end, c);
          if (!r) continue;
          if (c === goal) return [...way, c];
          if (r.home || r.hop != null || seen.has(r.cells.join())) continue;
          seen.add(r.cells.join());
          next.push({ at: r.cells, way: [...way, c] });
        }
      }
      line = next;
    }
    return null;
  }
  let bumped = 0;
  function bump(i, too) {
    if (Date.now() - bumped < 600) return;
    bumped = Date.now();
    noise.bump();
    for (const el of [worms[i].face, too?.querySelector('.wm-pit')]) {
      if (!el) continue;
      el.classList.remove('nope');
      void el.getBoundingClientRect();
      el.classList.add('nope');
    }
  }

  /* ---------- the finger ---------- */
  const point = (e) => pointOn(svg, lv, e), square = (p) => squareAt(p, lv);
  function down(e) {
    // A finger that was lost track of (it happens on an iPad) mustn't leave a worm held for good.
    if (held && e.isPrimary && e.pointerId !== held.id) letGo();
    if (won || held || hinting) return;
    const p = point(e), c = square(p), back = backing;
    let i = now.findIndex((x) => x?.includes(c)), end = back ? 'tail' : 'head';
    if (i < 0) {
      // A near miss still counts, if a head (or a tail that can be pulled) is close by.
      let best = 0.95;
      now.forEach((x, j) => x && [...(back ? [] : [['head', x[0]]]), ...(twoWay || back ? [['tail', x.at(-1)]] : [])].forEach(([which, s]) => {
        const [a, b] = xy(s), d = Math.hypot(a - p[0], b - p[1]);
        if (d < best) (best = d), (i = j), (end = which);
      }));
      if (i < 0) return;
    } else if (twoWay && now[i].indexOf(c) > (now[i].length - 1) / 2) end = 'tail';
    e.preventDefault();
    touch();
    clearTimeout(stuckTimer);
    stopWatch?.();
    hand?.remove();
    glide = null;
    unhint(i);
    const tip = xy(end === 'head' ? now[i][0] : now[i].at(-1));
    // Picked up anywhere, the end that leads moves just as the finger does.
    held = { i, end, back, id: e.pointerId, off: [tip[0] - p[0], tip[1] - p[1]], at: tip, queue: [], trail: [], finger: p, first: false };
    worms[i].el.classList.add('held');
    worms[i].el.classList.remove('asleep');
    layer.append(worms[i].el);
    svg.classList.add('dragging');
    noise.pick(i);
    opt.pick?.(i);
    glance(i);
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {}
    if (!back && !R.ways(now, i).length) bump(i);
    look_();
  }
  function move(e) {
    if (!held || e.pointerId !== held.id) return;
    for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const p = point(ev), to = [p[0] + held.off[0], p[1] + held.off[1]];
      held.finger = p;
      const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - held.at[0], to[1] - held.at[1]) / 0.2));
      for (let s = 1; s <= steps; s++) {
        const c = square([held.at[0] + ((to[0] - held.at[0]) * s) / steps, held.at[1] + ((to[1] - held.at[1]) * s) / steps]);
        if (c < 0) continue;
        const q = held.queue, was = q.indexOf(c);
        if (was >= 0) q.length = was + 1;
        else if (q.length || c !== (held.end === 'head' ? now[held.i][0] : now[held.i].at(-1)) || runs.has(held.i)) q.push(c);
      }
      held.at = to;
    }
    if (!runs.has(held.i)) glance(held.i);
    wake();
  }
  function letGo() {
    const d = held;
    if (!d) return;
    held = null;
    if (d.back && d.first) backing = false; // that was one
    touch();
    worms[d.i].el.classList.remove('held');
    svg.classList.remove('dragging');
    if (now[d.i]) {
      const hole = R.holeOf(d.i).cell, end = d.queue.at(-1) ?? (d.end === 'head' ? now[d.i][0] : now[d.i].at(-1));
      if (magnet && beside(end, hole)) d.queue.push(hole);
      d.tried = null;
      glide = d.queue.length ? { i: d.i, end: d.end, back: d.back, queue: d.queue, trail: d.trail, first: d.first } : null;
    }
    if (glide) wake();
    else settled();
  }
  const endGlide = () => {
    if (glide?.back && glide.first) backing = false;
    glide = null;
    settled();
  };
  function settled() {
    look_();
    watchStuck();
  }
  const up = (e) => held && e.pointerId === held.id && letGo();
  svg.addEventListener('pointerdown', down);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('lostpointercapture', up);

  /* ---------- undo and starting over ---------- */
  function put(was) {
    if (hinting) stopSolve?.(), (stopSolve = null), (hinting = false); // that hint was for another position
    ({ last, moves } = was);
    left = was.left ?? left;
    backing = false;
    dead = null;
    held = glide = null;
    runs.clear();
    svg.classList.remove('dragging');
    now.forEach((c, i) => {
      const changed = JSON.stringify(c) !== JSON.stringify(was.now[i]), cl = worms[i].el.classList;
      now[i] = was.now[i];
      cl.remove('held', 'going', 'back');
      rest(i);
      if (!changed) return;
      void worms[i].el.getBoundingClientRect();
      cl.add('back');
    });
    unhint();
    look_();
    watchStuck();
  }
  function undo() {
    touch();
    if (won || !past.length) return false;
    tally.undos++;
    noise.undo();
    put(past.pop());
    return true;
  }
  function restart() {
    touch();
    if (won || !past.length) return false;
    tally.resets++;
    noise.undo();
    const first = past[0];
    past = [];
    put(first);
    return true;
  }

  /** The next drag pulls a worm backwards (or not after all). Only as often as `backs` says; Undo gives one back. */
  function backUp(on = !backing) {
    if (won || held || twoWay) return false;
    touch();
    backing = on && left > 0;
    if (backing) hand?.remove();
    unhint();
    look_();
    return backing;
  }

  // Everyone who isn't home goes back to where they started (which always works out).
  function putBack() {
    if (won) return;
    past.push(snapshot());
    noise.undo();
    put({ now: now.map((c, i) => c && lv.worms[i].cells.slice()), last: -1, moves });
  }

  /* ---------- hints: who, then where, then done for you ---------- */
  const keyOf = (s) => s.map((c) => c?.join() || '').join('|');
  const known = new Map(); // positions on the way of the known answer -> the next move
  if (plan) {
    let s = R.start();
    for (const p of plan) {
      known.set(keyOf(s), p);
      for (const [end, c] of p.way) s = s.map((x, j) => (j === p.worm ? R.step(s, j, end, c).cells : x));
    }
  }
  let clue = null, hinting = false, stopSolve = null; // clue: { move, step } the hint being given, or { back }
  let stuckTimer = 0, stopWatch = null; // noticing there's no way left
  const options = () => ({ twoWay, now: now.map((c) => c?.slice() || null), cap: 60000 });
  const nameOf = (i) => `${COLOR_NAMES[lv.worms[i].color]} worm`;
  function unhint(keep = -1) {
    if (clue?.back) return void (dead || (clue = null));
    if (!clue || clue.move.worm === keep) return;
    worms[clue.move.worm].el.classList.remove('hinted');
    over.querySelector('.wm-way')?.remove();
    clue = null;
  }
  // cb hears: 'who' (and the color), 'where', 'done', 'stuck' (asking again goes back to where it still worked),
  // 'back' (that's done) or 'lost' (couldn't work it out). Returns false if this isn't a good moment.
  function hint(cb = () => {}) {
    touch();
    if (won || held || glide || hinting || runs.size) return false;
    backing = false;
    look_();
    if (clue?.back) return goBack(cb);
    if (clue) return more(cb);
    const give = (m) => {
      tally.hints++;
      clue = { move: m, step: 0 };
      if (opt.hintNow) clue.step = 1;
      more(cb);
    };
    const next = known.get(keyOf(now));
    if (next) return give(next);
    hinting = true;
    stopSolve?.();
    stopSolve = solveSoon(lv, { ...options(), ms: 4000 }, (s) => {
      hinting = false;
      stopSolve = null;
      if (stopped) return;
      if (s?.plan) give(s.plan[0]);
      else if (s?.stuck && past.length) (clue = { back: true }), cb('stuck');
      else cb('lost');
    });
  }
  // Undoes to the last position that still had a way.
  function goBack(cb, j = past.length - 1) {
    hinting = true;
    stopSolve = solveSoon(lv, { ...options(), now: past[j].now, ms: 3000 }, (s) => {
      if (stopped) return;
      if (j && !s?.plan) return goBack(cb, j - 1);
      hinting = false;
      stopSolve = null;
      const was = past[j];
      past.length = j;
      tally.undos++;
      noise.undo();
      put(was);
      cb('back');
    });
  }
  function more(cb) {
    const { worm, way, home } = clue.move, end = way[0][0];
    clue.step++;
    if (clue.step === 1) {
      worms[worm].el.classList.add('hinted');
      layer.append(worms[worm].el);
      say(`Try the ${nameOf(worm)}.`);
      return cb('who', COLOR_NAMES[lv.worms[worm].color]);
    }
    if (clue.step === 2 && !opt.hintNow) {
      // where: dots from its head to where it should go, tunnels and all
      const cells = [end === 'head' ? now[worm][0] : now[worm].at(-1)];
      for (const [, c] of way) cells.push(c, ...(R.out.has(c) ? [R.out.get(c)] : []));
      const parts = [[]];
      cells.forEach((c, j) => {
        if (j && !beside(cells[j - 1], c)) parts.push([]);
        parts.at(-1).push(xy(c));
      });
      const [x, y] = xy(cells.at(-1));
      node(over, `<path d="${bodyPath(parts)}" fill="none" stroke="#fff" stroke-width=".2" stroke-linecap="round" stroke-dasharray=".001 .34"/><path d="${bodyPath(parts)}" fill="none" stroke="${FRUIT[lv.worms[worm].color][0]}" stroke-width=".12" stroke-linecap="round" stroke-dasharray=".001 .34"/>${home ? '' : `<circle cx="${x}" cy="${y}" r=".3" fill="none" stroke="#fff" stroke-width=".12"/><circle cx="${x}" cy="${y}" r=".3" fill="none" stroke="${FRUIT[lv.worms[worm].color][0]}" stroke-width=".06"/>`}`, 'wm-way');
      say(home ? 'It can go home!' : 'Move it over here.');
      return cb('where');
    }
    const w_ = clue.move;
    unhint();
    if (opt.hintNow) say(home ? `The ${nameOf(worm)} can go home!` : `Move the ${nameOf(worm)} out of the way.`);
    // A way that pulls both ends in turn is done in pieces.
    const parts = [];
    for (const [e, c] of w_.way) parts.at(-1)?.end === e ? parts.at(-1).queue.push(c) : parts.push({ end: e, queue: [c] });
    const play = () => {
      const p = parts.shift();
      if (!p || !now[worm]) return;
      glide = { i: worm, end: p.end, queue: p.queue, exact: true };
      wake();
      const wait = setInterval(() => {
        if (glide || runs.has(worm)) return;
        clearInterval(wait);
        if (!stopped) play();
      }, 30);
      timers.push(wait);
    };
    play();
    cb('done');
  }

  /* ---------- noticing there's no way left ---------- */
  // Worked out quietly in the background. Once there's no way left there never will be (short of Undo or a back-up), so it
  // counts from there: after two more moves, or a while without any, they're told. Someone who keeps on trying has to hear it too.
  let dead = null; // { moves } how far they were when it was found out
  function watchStuck() {
    clearTimeout(stuckTimer);
    stopWatch?.();
    stopWatch = null;
    if (won || twoWay || !opt.stuck) return;
    if (dead) return tellStuck();
    opt.stuck(false);
    if (known.has(keyOf(now))) return;
    const at = moves;
    stuckTimer = setTimeout(() => {
      stopWatch = solveSoon(lv, { ...options(), ms: 6000 }, (s) => {
        stopWatch = null;
        if (!s?.stuck || stopped) return;
        dead = { moves: at };
        tellStuck();
      });
    }, 300);
  }
  function tellStuck() {
    const tell = () => {
      if (held || won || stopped || !dead) return;
      Object.assign(dead, { told: true, moves: moves + 2 }); // and once more if they go on and on
      if (!clue && past.length) clue = { back: true }; // one tap on the hint goes back to where it still worked
      opt.stuck(true);
    };
    if (dead.told && moves < dead.moves + 2) return;
    if (moves >= dead.moves + 2) stuckTimer = setTimeout(tell, 350);
    else stuckTimer = setTimeout(tell, 9000);
  }

  now.forEach((_, i) => rest(i));
  doorOpen = R.open(now);
  look_();

  // For someone's first time: a hand that shows the first move, over and over, until the board is touched.
  let hand = null;
  if (opt.demo)
    stopSolve = solveSoon(lv, options(), (s) => {
      stopSolve = null;
      if (!s?.plan || stopped || held || past.length) return;
      const { worm, way } = s.plan[0], end = way[0][0], cells = [end === 'head' ? now[worm][0] : now[worm].at(-1)];
      for (const [e, c] of way) if (e === end) cells.push(c); else break;
      hand = node(over, `<g><text x="-.5" y=".9" font-size="1">👆</text><animateMotion dur="${1.2 + cells.length * 0.3}s" repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes="0;.25;.85;1" path="M${cells.map((c) => xy(c).join()).join('L')}"/></g>`, 'wm-hand');
    });
  return {
    undo, restart, putBack, hint, backUp, stats, state,
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      clearTimeout(stuckTimer);
      timers.forEach((t) => (clearTimeout(t), clearInterval(t)));
      stopSolve?.();
      stopWatch?.();
    },
  };
}
