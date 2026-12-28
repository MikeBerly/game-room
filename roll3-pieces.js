/*
 * roll3-pieces.js — pieces of 3D road that fit together in any order, like a train set. The Forever Road (a new one
 * every day) and the roads the kids build themselves are made of these.
 *
 *   PIECES       [{ id, em, name, hard, g, turns, lay(b, { k, side, r }) }] b: the Builder in roll3-build.js, k: how
 *                hard it is (0 easy, 1 hard), side: which way it turns (-1 left, 1 right), r(): a random number; g: its
 *                group in the road maker, turns: it can go either way
 *   pieceRoad({ id, name, theme, mood, list, ... })   a level made of a list of [piece id, side] (see roll3-levels.js)
 *   foreverRoad(day, n)   the n-th stretch of that day's Forever Road: the same for everybody
 *   crossings(roads)      where a road runs into itself: such a road isn't used
 *
 * Every piece starts and ends on plain, flat, straight road, 5 wide. The robot in tests/ plays each of them.
 */
import { brickWall, pyramid, tower, pins, shiftAll } from './roll3-things.js';
import { Builder, jump, ferry, lift, end, recall, clouds, colours, maze, fly } from './roll3-build.js';
import { growMaze } from './roll3-tricks.js';
import { themeOf } from './roll3-themes.js';
import { seeded, clamp } from './roll3-road.js';

const skin = (b) => ({ sweet: 'lolly', bots: 'ball', snow: 'ball', space: 'ball' })[b.def.theme];
const quick = (P, k) => P * (1 - 0.22 * clamp(k, 0, 1.5)); // how long a swing takes: shorter when it's harder
const name = (b, id) => `${id}${b.todo.length}`; // a button and its door know each other by this

const group = (g, list) => list.map((p) => ({ ...p, g }));
export const PIECES = [
  ...group(0, [ // easy going
  { id: 'coins', em: '🪙', name: 'Coins', hard: 0, lay: (b) => b.coins(2, 9, { wave: 1.5 }).go(18) },
  { id: 'curve', em: '↪️', name: 'Curve', hard: 0, turns: true, lay: (b, { side, k }) => b.go(20, { turn: side * 85, rail: k > 0.6 ? (side > 0 ? 'l' : 'r') : 'lr' }).coins(-18, 9).go(5) },
  { id: 'wiggle', em: '〰️', name: 'Wiggle', hard: 0, turns: true, lay: (b, { side }) => b.go(17, { turn: side * 55, rail: 'lr' }).go(17, { turn: side * -55, rail: 'lr' }).coins(-31, 14, { gap: 2, wave: 1.2 }).go(5) },
  { id: 'hill', em: '⛰️', name: 'Hill', hard: 0, lay: (b) => b.go(14, { dz: 4 }).go(14, { dz: -4 }).coins(-25, 11, { gap: 2.2 }).go(6) },
  { id: 'climb', em: '🧗', name: 'Climb', hard: 0, turns: true, lay: (b, { side }) => b.go(24, { dz: 6, turn: side * 60, rail: 'lr' }).coins(-22, 11, { gap: 2 }).go(5) },
  { id: 'slide', em: '🛝', name: 'Slide', hard: 0, turns: true, lay: (b, { side }) => b.go(26, { kind: 'pipe', dz: -5, turn: side * 70 }).coins(-25, 14, { wave: 1.7, gap: 1.7 }).go(8) },
  { id: 'spiral', em: '🌀', name: 'Spiral', hard: 0, turns: true, lay: (b, { side }) => b.go(40, { kind: 'pipe', dz: -11, turn: side * 340 }).coins(-38, 20, { gap: 1.85, wave: 2 }).go(9) },
  { id: 'numbers', em: '🔢', name: 'Numbers', hard: 0, little: true, lay: (b) => { for (let i = 0; i < 5; i++) b.put('number', 3 + i * 3.6, 0, { n: (b.count = (b.count || 0) % 10 + 1) }); return b.go(23); } },
  ]), ...group(1, [ // fast and fancy
  { id: 'jump', em: '🛫', name: 'Jump', hard: 1, lay: (b, { k }) => jump(b.go(1), 5 + 2 * clamp(k, 0, 1)).go(b.theme.g ? 16 : 11) },
  { id: 'loop', em: '➰', name: 'Loop', hard: 1, turns: true, lay: (b, { side }) => b.go(4).go(5, { surf: 'boost' }).coins(1, 14, { gap: 1.9, h: 0.6 }).go(28, { loop: 1, shift: side * 6, surf: 'magnet', rail: 'lr', w: 4 }).go(10, { w: 5 }) },
  { id: 'twist', em: '🌪️', name: 'Corkscrew', hard: 1, turns: true, lay: (b, { side }) => b.go(4).go(24, { roll: side * 360, surf: 'magnet', w: 4, rail: 'lr' }).coins(-22, 11).go(8, { w: 5 }) },
  { id: 'cannon', em: '💥', name: 'Cannon', hard: 1, lay: (b) => b.go(5, { w: 3, rail: 'lr' }).put('cannon', 0, 0, { to: 34, coins: 9, T: b.theme.g ? 2.5 : 1.9 }).go(1.5).gap(30, 3, { w: 7 }).go(14).go(5, { w: 5 }) },
  { id: 'spring', em: '🤸', name: 'Trampoline', hard: 1, lay: (b) => b.go(4).put('spring', 0, 0, { to: 13, up: 5.5, coins: 6 }).go(1.6).gap(9, 2.5).go(10) },
  { id: 'jelly', em: '🍮', name: 'Jelly', hard: 1, lay: (b) => b.go(2).gap(2.6, -1.8).disc(2.5, { surf: 'bounce' }).gap(1, -0.2).disc(2.5, { surf: 'bounce' }).gap(1, -0.2).disc(2.5, { surf: 'bounce' }).coins(-17, 9, { gap: 2, h: 1.4 }).gap(1.6, -0.8).go(10) },
  { id: 'tube', em: '🫧', name: 'Tube', hard: 0, turns: true, lay: (b, { side }) => b.go(30, { kind: 'tube', turn: side * 90, dz: -6 }).coins(-27, 12, { gap: 2.1, h: 1.1 }).go(9) },
  { id: 'wind', em: '💨', name: 'Wind', hard: 1, lay: (b) => b.put('fan', 3.5, 0, { hx: 2.4, hy: 3.4, hz: 7 }).coins(1.5, 4, { gap: 1.3, h: 2.6 }).gap(7, 3).go(10) },
  { id: 'smash', em: '🧱', name: 'Smash', hard: 0, lay: (b, { k }) => b.coins(1, 3).go(6).put('bricks', 0.5, 0, { list: brickWall(5, 3 + Math.round(clamp(k, 0, 1) * 2)) }).go(10) },
  ]), ...group(2, [ // things in the way
  { id: 'hammers', em: '🔨', name: 'Hammers', hard: 1, lay: (b, { k }) => { const n = k > 0.7 ? 3 : 2; for (let i = 0; i < n; i++) b.put('hammer', 7 + i * 6.5, 0, { P: quick(3.8, k), ph: i * 0.2, skin: skin(b) }); return b.coins(9, n - 1, { gap: 6.5 }).go(n * 6.5 + 5, { rail: k < 0.6 ? 'lr' : '' }); } },
  { id: 'spinner', em: '🎡', name: 'Spinner', hard: 1, lay: (b, { k, side }) => b.go(2).put('spinner', 4.6, 0, { arms: k > 0.6 ? 3 : 2, rate: side * (50 + 30 * k) }).coins(4.6, 8, { ring: 3 }).disc(4.6).go(7) },
  { id: 'windmill', em: '🏰', name: 'Windmill', hard: 2, lay: (b, { k, side }) => b.put('windmill', 6, 0, { rate: side * (48 + 22 * k) }).coins(1, 3).coins(9, 3).go(15) },
  { id: 'stompers', em: '🦶', name: 'Stompers', hard: 2, lay: (b, { k }) => { const n = k > 0.7 ? 3 : 2; for (let i = 0; i < n; i++) b.put('stomper', 6 + i * 7, 0, { P: quick(3.6, k), ph: i * 0.4 }); return b.coins(9, n - 1, { gap: 7 }).go(n * 7 + 4); } },
  { id: 'pushers', em: '🥊', name: 'Pushers', hard: 2, lay: (b, { k, side }) => b.put('pusher', 5, 0, { side, P: quick(3, k) }).put('pusher', 11, 0, { side: -side, ph: 0.45, P: quick(3, k) }).coins(2, 8, { gap: 1.7 }).go(18) },
  { id: 'jaws', em: '🐊', name: 'Chompers', hard: 2, lay: (b, { k }) => { const n = k > 0.7 ? 3 : 2; for (let i = 0; i < n; i++) b.put('jaws', 6 + i * 6.5, 0, { P: quick(3.5, k), ph: i * 0.42 }); return b.coins(8.7, n - 1, { gap: 6.5 }).go(n * 6.5 + 4); } },
  { id: 'sliders', em: '↔️', name: 'Sliders', hard: 1, lay: (b, { k }) => { const n = k > 0.7 ? 3 : 2; for (let i = 0; i < n; i++) b.put('slider', 5 + i * 5.5, 0, { P: quick(3.6, k), ph: i * 0.5 }); return b.coins(2, 4 + n * 2, { gap: 2 }).go(n * 5.5 + 4.5); } },
  { id: 'bumpers', em: '🔴', name: 'Bumpers', hard: 1, lay: (b, { side }) => b.put('bumper', 4, side * -1.3).put('bumper', 8, side * 1.3).put('bumper', 12, side * -1.3).coins(2, 8, { wave: side * 1.5 }).go(17) },
  { id: 'walls', em: '🚧', name: 'Walls', hard: 1, lay: (b, { side }) => b.put('wall', 4, side * -1.3, { hx: 1.15 }).put('wall', 9, side * 1.3, { hx: 1.15 }).put('wall', 14, side * -1.3, { hx: 1.15 }).coins(2.5, 8, { x: side * 1.5, x2: side * -1.5, gap: 1.8 }).go(19) },
  { id: 'train', em: '🚂', name: 'Train', hard: 2, lay: (b, { k, side }) => b.put('train', 7, 0, { P: quick(6.2, k), side }).coins(1, 3).coins(10, 3).go(16) },
  { id: 'rollers', em: '🍩', name: 'Rollers', hard: 2, lay: (b, { k }) => b.put('boulders', 0, 0, { run: 27, wheel: b.def.theme === 'sweet', skin: { sweet: 'donut', snow: 'snow' }[b.def.theme] || 'rock', lanes: [-1, 1, 0], P: quick(2.7, k), v: 5.5 + k }).coins(3, 6, { x: -1.5, gap: 1.7 }).coins(15, 6, { x: 1.5, gap: 1.7 }).go(28, { dz: 4 }).go(6) },
  { id: 'chaser', em: '☃️', name: 'Run!', hard: 3, turns: true, lay: (b, { k, side }) => b.put('chaser', 1, 0, { run: 44, v: 6 + 0.8 * k, lead: 11, skin: b.def.theme === 'snow' ? 'snow' : 'rock' }).go(24, { dz: -4 }).coins(-20, 9, { gap: 2 }).go(22, { turn: side * 50 }).coins(-20, 9, { gap: 2 }).go(6) },
  ]), ...group(3, [ // holes in the road
  { id: 'ferry', em: '⛴️', name: 'Ferry', hard: 1, lay: (b, { k }) => { const to = 8 + 4 * clamp(k, 0, 1); return ferry(b.go(3), to, { ride: true, T: 2 + 0.5 * clamp(k, 0, 1) }).coins(-to - 1, 4, { gap: to / 4, wave: 1.1, h: 0.6 }).go(8); } }, // (it waits for the ball: there are only three hearts)
  { id: 'lift', em: '⬆️', name: 'Lift', hard: 1, lay: (b) => lift(b.go(3), 4).go(8) },
  { id: 'gears', em: '⚙️', name: 'Gears', hard: 2, lay: (b, { k, side }) => b.go(3).put('turn', 3.3, 0, { r: 2.9, teeth: 14, rate: side * (40 + 20 * k) }).coins(3.3, 6, { ring: 2 }).gap(6.6).put('turn', 3.3, 0, { r: 2.9, teeth: 14, rate: side * -(40 + 20 * k) }).gap(6.6).go(8) },
  { id: 'swing', em: '🪂', name: 'Swing', hard: 2, lay: (b) => b.go(3).put('swing', 5, 0, { hy: 2, hx: 1.8, P: 4.6 }).coins(3.4, 3).gap(10).go(8) },
  { id: 'tiles', em: '🍪', name: 'Crumbly', hard: 2, lay: (b, { k }) => { const n = 4 + Math.round(clamp(k, 0, 1) * 3); return b.go(2).put('tiles', 0, 0, { n }).coins(1.4, n, { gap: 2.56 }).gap(n * 2.56).go(8); } },
  { id: 'dominoes', em: '🎲', name: 'Dominoes', hard: 1, lay: (b) => b.go(4).put('dominoes', 0, 0, { n: 6 }).coins(2, 6, { gap: 2 }).gap(13.9).go(9) },
  { id: 'rails', em: '🛤️', name: 'Rails', hard: 2, turns: true, lay: (b, { k, side }) => b.go(14 + 4 * k, { kind: 'wire', turn: side * 40 * k }).coins(-12, 7).go(8) },
  { id: 'tilt', em: '⚖️', name: 'See-saw', hard: 2, lay: (b) => b.go(3).put('tilt', 3.3, 0).coins(1.4, 4).gap(6.6).go(8) },
  { id: 'log', em: '🪵', name: 'Log', hard: 2, lay: (b, { side }) => b.go(3).put('log', 3.2, 0, { rate: side * 38, r: 1.5, len: 6.2 }).coins(1, 4).gap(6.4).go(8) },
  { id: 'bridge', em: '🌉', name: 'Bridge', hard: 1, lay: (b, { side }) => { const id = name(b, 'g'); return b.put('button', 4, side * 1.3, { id }).put('bridge', 9, 0, { on: id, len: 6 }).go(9).gap(6).go(8); } },
  { id: 'door', em: '🚪', name: 'Door', hard: 1, lay: (b, { side }) => { const id = name(b, 'd'); return b.put('button', 4, side * -1.4, { id }).put('door', 11, 0, { on: id }).coins(5.5, 3).go(16); } },
  ]), ...group(4, [ // slippery and sticky
  { id: 'ice', em: '🧊', name: 'Ice', hard: 1, turns: true, lay: (b, { k, side }) => b.go(20, { surf: 'ice', turn: side * 70, rail: k > 0.8 ? '' : side > 0 ? 'l' : 'r' }).coins(-18, 9).go(7) },
  { id: 'mud', em: '🍫', name: 'Sticky', hard: 1, lay: (b) => b.go(2).go(12, { surf: 'sticky' }).coins(-11, 6, { gap: 1.9 }).go(6) },
  { id: 'belts', em: '📦', name: 'Belts', hard: 1, lay: (b) => b.go(2).go(11, { surf: 'belt', v: 6 }).coins(-10, 6).go(3).go(11, { surf: 'belt', v: -4 }).coins(-10, 6).go(7) },
  ]),  ...group(5, [ // some thinking (see roll3-tricks.js)
  { id: 'remember', em: '💡', name: 'Remember', hard: 2, lay: (b, { k, side }) => recall(b.go(8), (k > 0.7 ? [1, 2, 2, 1, 0, 0, 1] : [1, 1, 2, 2, 1]).map((c) => (side > 0 ? c : 2 - c)), { each: 0.42 - 0.08 * clamp(k, 0, 1) }).go(10) },
  { id: 'clouds', em: '☁️', name: 'Clouds', hard: 1, lay: (b, { k, side }) => { const n = k > 0.7 ? 6 : 4; return clouds(b.go(6), n, { each: quick(4.4, k), xs: [0, side, 0, -side, 0, side].map((x) => x * 1.2 * clamp(k, 0, 1)) }).coins(-12, 4, { gap: 3.5, h: 1 }).go(10); } },
  { id: 'paint', em: '🎨', name: 'Paint', hard: 1, lay: (b, { k, side, r }) => {
    const C = side > 0 ? ['red', 'blue', 'yellow'] : ['yellow', 'red', 'blue'], i = Math.floor(r() * 3);
    return k < 0.35 ? colours(b.go(2), C[i], [C], { ask: 16 }).go(3) : colours(b.go(2), ['orange', 'green', 'purple'][i], [C, [C[1], C[2], C[0]]], { hint: k < 0.9, ask: 22 }).go(3);
  } },
  { id: 'maze', em: '🌿', name: 'Maze', hard: 2, lay: (b, { k, r }) => maze(b, k < 0.5 ? growMaze(r, 3, 3) : growMaze(r, k > 1 ? 4 : 3, 4, { key: true }), { id: name(b, 'z') }).go(3) },
  { id: 'wings', em: '🦋', name: 'Wings', hard: 1, lay: (b, { k, side }) => { const w = (0.5 + 0.5 * clamp(k, 0, 1)) * side; return fly(b.go(4), [[46, { dz: 5 }]], [[12], [20, 2 * w, 0.5], [28, -2.2 * w, 1], [34, 2.6 * w, 0, 'pop'], [38]]).go(4); } },
  ]),
];
export const pieceById = (id) => PIECES.find((p) => p.id === id);
/** 'curve<' is a curve to the left: how pieces are written down when they're saved. */
export const split = (q) => (q.endsWith('<') ? [q.slice(0, -1), -1] : [q, 1]);

/** How each world's roads can end: something to knock over. */
export const PILES = {
  tower: () => tower(8, 6), wall: () => [...brickWall(6, 5), ...shiftAll(brickWall(6, 3), 0, 2)], pyramid: () => shiftAll(pyramid(4), 0, 0.5), pins: () => [...pins(5), ...shiftAll(pins(5), 0, 6)],
};

/**
 * A level made of pieces. list: [[piece id, side], …]. k: how hard; pile: what stands at the end (none: a big ring, and
 * the road goes on in the next stretch). flags: [{ s, color }] beside the road, where friends got to.
 */
export function pieceRoad({ id, name = '', em = '🛠️', theme = 'toy', mood, list, k = 0.4, seed = 7, pile = 'tower', flags = [], every = 2 }) {
  return {
    id, name, em, theme, mood, seed, d3: true, made: true,
    make(b) {
      const r = seeded(seed + 11);
      b.coins(6, 4).go(13);
      this.marks = [];
      list.forEach(([p, side], i) => {
        this.marks.push(b.s);
        pieceById(p).lay(b, { k: typeof k === 'function' ? k(i) : k, side: side || 1, r });
        if (i % every === every - 1 && i < list.length - 1) b.check(-3.2);
      });
      this.marks.push(b.s);
      if (pile) end(b.check(-2), PILES[pile](), { w: pile === 'pins' ? 7.5 : 7, at: pile === 'pins' ? 5 : 7.5, more: 14 });
      else b.check(-2).put('boost', 7, 0, { hx: 2 }).put('hoop', 14, 0, { h: 1.7, r: 2.5, gate: true }).coins(1, 6, { gap: 1.2 }).go(16).finish(-2).go(9);
      for (const f of flags) if (f.s > 4 && f.s < b.s - 12) b.todo.push({ kind: 'flag', road: b.road, s: f.s, x: 0, o: f });
    },
  };
}

/** The road as laid out, without the slow parts: enough to see whether it runs into itself. */
export function layout(def) {
  const b = new Builder(def, themeOf(def)).lay(def);
  return b.roads;
}
/** Where two stretches of road are too close to each other (loops aside: those cross on purpose). */
export function crossings(roads) {
  const all = roads.flatMap((r) => r.P.filter((p, i) => i % 2 === 0 && p.seg.kind !== 'gap' && p.seg.kind !== 'air' && !p.seg.loop).map((p) => ({ p, r }))), cells = new Map(), found = [];
  const at = (x, y) => `${x},${y}`, cell = (v) => Math.floor(v / 6);
  for (const q of all) { const key = at(cell(q.p.x), cell(q.p.y)); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(q); }
  const leaves = new Map(roads.slice(1).map((r) => { let d = 1e9, s = 0; for (const p of roads[0].P) { const e = Math.hypot(p.x - r.P[0].x, p.y - r.P[0].y, p.z - r.P[0].z); if (e < d) { d = e; s = p.s; } } return [r, s]; }));
  for (const a of all) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of cells.get(at(cell(a.p.x) + i, cell(a.p.y) + j)) || []) {
    if (a.r.n > b.r.n || (a.r === b.r && b.p.s - a.p.s < 14)) continue;
    if (Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) > a.p.hw + b.p.hw + 0.6 || Math.abs(b.p.z - a.p.z) > 5.5) continue;
    if (a.r !== b.r) { // a side road is close to the main one where it leaves and where it comes back
      if ([b.r.P[0], b.r.P.at(-1)].some((e) => Math.hypot(e.x - b.p.x, e.y - b.p.y) < 12)) continue;
      if (a.r.n === 0 && Math.abs(a.p.s - leaves.get(b.r)) < b.r.P.at(-1).s + 12) continue;
    }
    const where = `${Math.round(a.p.s / 8) * 8} and ${Math.round(b.p.s / 8) * 8}`;
    if (!found.includes(where)) found.push(where);
  }
  return found;
}

/* ---------- the Forever Road ---------- */
const SKY = ['dream', 'toy', 'sweet', 'snow', 'bots', 'space'], TIME = ['', 'dawn', '', 'dusk', '', 'night'];
const WORLD_NAME = { dream: 'Dream Sky', toy: 'Toy Town', sweet: 'Sweet Hills', snow: 'Snowy Peaks', bots: 'Robot Works', space: 'Star Station' };
/** day: '2026-01-31'. Each stretch is another world and a little harder. */
export function foreverRoad(day, n, flags = []) {
  const seed = [...`${day}/${n}`].reduce((a, c) => (a * 33 + c.charCodeAt(0)) % 1e9, 5), first = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 3);
  const theme = SKY[(first + n) % SKY.length], mood = theme === 'space' ? '' : TIME[(first + n * 5) % TIME.length], hard = Math.min(3, 1 + n * 0.5), k = clamp(0.12 * n, 0, 1.3);
  const made = (list) => pieceRoad({ id: `forever-${day}-${n}`, name: WORLD_NAME[theme], em: '🌈', theme, mood, list, k, seed: seed % 9973, pile: null, flags });
  for (let go = 0; go < 40; go++) {
    const r = seeded(seed + go * 7919), list = [], pick = (from) => from[Math.floor(r() * from.length)];
    let turned = 0; // how far round the road has gone: kept about straight ahead, so it doesn't run into itself
    for (let i = 0; i < 7; i++) {
      const calm = i % 3 === 2, used = list.map((q) => q[0]);
      const thought = list.some((q) => pieceById(q[0]).g === 5); // (one to think about is enough for one stretch)
      const p = pick(PIECES.filter((q) => !q.little && !used.includes(q.id) && !(thought && q.g === 5) && (calm ? q.hard === 0 : q.hard > 0 && q.hard <= hard)));
      const side = turned > 0.5 ? -1 : turned < -0.5 ? 1 : r() < 0.5 ? -1 : 1;
      if (['curve', 'climb', 'slide', 'tube', 'ice', 'chaser'].includes(p.id)) turned += side;
      list.push([p.id, side]);
    }
    const def = made(list);
    if (!crossings(layout(def)).length) return def;
  }
  return made([['wiggle', 1], ['hammers', 1], ['hill', 1], ['jump', 1], ['wiggle', -1], ['spinner', 1], ['coins', 1]]);
}
