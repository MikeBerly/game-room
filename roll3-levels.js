/*
 * roll3-levels.js — the 3D worlds of Roll Along and their levels. How each world looks is in roll3-themes.js.
 *
 * A level lays its own road with the Builder in roll3-build.js; the things on it are in roll3-things.js. Each level has
 * coins, three hidden gems, checkpoints, and a pile to smash at the end. The robot in tests/roll3-bot.mjs plays every
 * level and finds every gem, so a level that can't be finished fails the tests. TIMES (gold and silver, in seconds)
 * comes from the robot too: after changing a level, run `node tests/roll3-record.mjs`.
 */
import { brickWall, pyramid, tower, pins, shiftAll } from './roll3-things.js';
import { TIMES } from './roll3-times.js';

/** `safe`: made for little ones, with the helper always on. */
export const WORLDS3 = [
  { n: 11, id: 'toy', name: 'Toy Town', em: '🧸' },
  { n: 12, id: 'sweet', name: 'Sweet Hills', em: '🍭' },
  { n: 13, id: 'snow', name: 'Snowy Peaks', em: '🏔️' },
  { n: 14, id: 'bots', name: 'Robot Works', em: '🤖' },
  { n: 15, id: 'space', name: 'Star Station', em: '🚀' },
  { n: 16, id: 'dino', name: 'Dino Valley', em: '🦕', safe: true, about: 'Numbers and dinosaurs. The ball never falls off here.' },
];

/* ---------- pieces used again and again ---------- */
/** A boost pad, a ramp, and a jump over `gap`, with coins where the ball flies (and a gem, `gem` along and a bit higher). */
export const jump = (b, gap = 6, { dz = -0.4, up = 22, run = 5, n = 6, w, boost = true, gem = 0, gx = 0 } = {}) => {
  if (boost) b.put('boost', 1.7, 0, { hx: 1.5 });
  b.go(run).go(4.5, { pitch: up });
  const g = 18 * (b.theme.g || 1), t = Math.tan((up * Math.PI) / 180), v = Math.cos((up * Math.PI) / 180) * 13.9, h = (y) => 0.6 + y * t - (g * y * y) / (2 * v * v) - (dz * y) / gap;
  for (let i = 0; i < n; i++) { const y = 0.6 + (i * (gap - 0.6)) / Math.max(1, n - 1); b.coins(y, 1, { h: h(y) }); }
  if (gem) b.gem(gem, gx, h(gem) + 0.8);
  return b.gap(gap, dz, w ? { w } : {});
};
/** A platform that carries the ball `to` further on. */
export const ferry = (b, to = 8, o = {}) => b.put('mover', 1.7, 0, { to: [0, to, 0], ...o }).gap(to + 3.5);
export const lift = (b, up, o = {}) => b.put('mover', 1.7, 0, { to: [0, 2.6, up], ride: true, rail: 'lr', ...o }).gap(6, up);
/** The end: a run-up, the finish line, and a pile to smash. */
export const end = (b, list, { w = 6.5, at = 7.5, more = 11 } = {}) => b.put('boost', 6, 0, { hx: 2 }).coins(1, 5, { gap: 1 }).go(16, { w }).finish(-1.5).put('bricks', at, 0, { list, final: true }).go(at + more, { rail: '' });
/** A second way: leaves to one side (-1 left, 1 right) and comes back; lay(b) puts things on its middle part. */
const detour = (b, ahead, side, lay, { out = 8, dir = 38, w = 2.4, mid = 10, from = 1.6, ...o } = {}) => b.branch(ahead, side * from, side * dir, -0.02, (q) => {
  q.go(out, { turn: -side * dir, bank: 0 });
  if (lay) lay(q); else q.go(mid, o);
  q.go(out, { turn: -side * dir, bank: 0 }).go(2.2);
}, w);
/** A ledge beside the road with a gem on it. */
const nook = (b, ahead, x, side, len = 4.5) => b.branch(ahead, x, side * 75, -0.02, (q) => q.go(len, { w: 2.2 }).gem(-1, 0), 2.2);
const eggs = (list) => list.map((q) => ({ ...q, pin: true, egg: true }));

export const LEVELS3 = [
  /* ==================== 🧸 Toy Town ==================== */
  { id: 'toy1', world: 11, theme: 'toy', name: 'Toy Road', em: '🧸', about: 'Off we roll!', make(b) {
    b.look({ rail: 'lr' }).coins(8, 7).prop('castle', 14, -9, -1, { land: 4, k: 1.3 }).go(20).coins(2, 10, { wave: 1.3 }).go(20, { turn: 50 });
    b.go(18, { turn: -65, dz: 2 }).look({ rail: '' }).check(1).coins(3, 6, { x: -1.4, x2: 1.4 }).put('slider', 13, 0).go(18);
    b.put('wall', 3, -1.35, { hx: 1.1 }).put('wall', 9, 1.35, { hx: 1.1 }).coins(1.5, 6, { x: 1.4, x2: -1.4, gap: 1.7 }).gem(4.4, -1.6).go(14);
    b.put('spinner', 4.8, 0, { rate: 50 }).coins(4.8, 8, { ring: 3.2 }).disc(4.8).go(6).check(-3);
    jump(b, 5, { gem: 2.6 }).go(12).put('bricks', -3, 0, { list: brickWall(5, 3) }).go(6);
    b.prop('ferris', 10, 13, -2, { land: 4, k: 1.5 }).coins(2, 7).go(20, { turn: 70, rail: 'lr', dz: -2 }).go(4);
    nook(b, -2, 2.3, 1);
    end(b, tower(8, 5));
  } },
  { id: 'toy2', world: 11, theme: 'toy', name: 'Hammer Alley', em: '🔨', about: 'Wait for the swing!', tip: 'Watch the hammers, then go!', make(b) {
    b.coins(7, 5).go(16).put('hammer', 2, 0, { P: 3.4 }).go(9).put('hammer', 2, 0, { P: 3.4, ph: 0.3 }).coins(3.6, 3).go(10).check(0).coins(2, 8).go(18, { turn: 70, rail: 'l' });
    b.put('hammer', 4, 0, { P: 3, skin: 'ball' }).put('hammer', 8.5, 0, { P: 3, ph: 0.2, skin: 'ball' }).put('hammer', 13, 0, { P: 3, ph: 0.4, skin: 'ball' }).coins(2, 8, { gap: 1.8 }).go(17);
    nook(b, -9, -2.3, -1);
    b.check(0.5).put('bumper', 4, -1.3).put('bumper', 8, 1.3).put('bumper', 12, -1.3).put('bumper', 16, 1.3).coins(2.5, 9, { wave: 1.5 }).go(20, { dz: -3 });
    b.go(16, { turn: -80, rail: 'r' }).put('jaws', 4, 0).put('jaws', 9, 0, { ph: 0.45 }).coins(1.5, 7).go(13).check(-1.5);
    jump(b, 6).go(9).coins(-7, 4);
    detour(b, 1, 1, (q) => q.put('hammer', 4, 0, { P: 2.6, H: 4.2 }).gem(8.5, 0).go(10));
    b.put('hammer', 7, 0, { P: 2.8, skin: 'ball' }).put('hammer', 12, 0, { P: 2.8, ph: 0.5, skin: 'ball' }).put('hammer', 17, 0, { P: 2.8, skin: 'ball' }).coins(4, 9, { gap: 1.7 }).go(27);
    b.gem(-12.5, 2.05).go(12, { turn: 40 });
    end(b, [...brickWall(6, 4), ...shiftAll(brickWall(5, 3), 0, 2.4)]);
  } },
  { id: 'toy3', world: 11, theme: 'toy', mood: 'dawn', name: 'Toy Train', em: '🚂', about: 'Look both ways', tip: 'Mind the train!', make(b) {
    b.coins(7, 6).go(15).put('train', 4, 0, { P: 6 }).go(12).coins(-5, 4).go(16, { turn: -55, rail: 'r' }).check(0);
    b.put('windmill', 6, 0).coins(1, 3).coins(9, 4).go(16);
    ferry(b, 9).go(9).check(-6).put('train', 5, 0, { P: 5, side: -1 }).go(10).coins(-3, 3).gem(1.2, -2, 0.9).go(6);
    b.go(24, { turn: 150, dz: 4, rail: 'lr' }).coins(-22, 12, { gap: 1.7 }).check(1).go(6);
    detour(b, -2, -1, (q) => q.go(4).gap(3, -0.7).go(5).gem(-2.5, 0));
    b.put('slider', 5, 0, { P: 3 }).put('slider', 10, 0, { P: 3, ph: 0.5 }).put('slider', 15, 0, { P: 3 }).coins(2.5, 7, { gap: 2 }).go(22);
    ferry(b, 5, { to: [3, 6, 0] }).go(7, { w: 4 }).check(-4);
    b.put('train', 3, 0, { P: 5.5 }).put('train', 8.5, 0, { P: 5.5, side: -1, ph: 0.4 }).go(13).coins(-6.5, 3).coins(1, 8, { x: -1.2, x2: 1.2 }).go(18, { turn: -90, w: 5, rail: 'l' });
    b.put('windmill', 5, 0, { rate: -70 }).go(11).coins(-3, 3).gem(-3.6, 1.9).go(3);
    jump(b, 6).go(8);
    end(b, shiftAll(pyramid(4), 0, 0.5));
  } },
  { id: 'toy4', world: 11, theme: 'toy', name: 'Loop the Loop', em: '🎢', about: 'Round and round and upside down', tip: 'Hold on tight! The loop does the driving.', make(b) {
    b.coins(6, 6).go(16).go(12, { dz: -3 }).go(5, { surf: 'boost' }).coins(2, 14, { gap: 1.9, h: 0.6 }).go(28, { loop: 1, shift: 6, surf: 'magnet', rail: 'lr', w: 4 }).go(8, { w: 5 }).check(-2);
    b.go(20, { turn: 80, bank: 24, rail: 'lr' }).coins(-18, 9, { gap: 1.9 }).go(14, { turn: -40, dz: 3 }).put('bumper', 4, 0).put('bumper', 8, -1.4).put('bumper', 8, 1.4).gem(6.2, 0).go(13);
    jump(b, 7, { n: 7 }).go(9).check(-6).go(18, { kind: 'pipe', turn: 50, dz: -3 }).coins(-17, 10, { gap: 1.6 }).gem(-9, 2.1, 2.2).go(6);
    b.go(4, { surf: 'boost' }).coins(1, 16, { gap: 1.7, h: 0.6 }).go(28, { loop: 1, shift: -5.5, surf: 'magnet', rail: 'lr', w: 4 }).go(5).go(4, { surf: 'boost' }).coins(1, 16, { gap: 1.7, h: 0.6 }).go(28, { loop: 1, shift: -5.5, surf: 'magnet', rail: 'lr', w: 4 }).go(8, { w: 5 }).check(-2);
    detour(b, 0, 1, (q) => q.go(6, { dz: 1.4 }).gem(0, 0).go(6, { dz: -1.4 }));
    b.put('spinner', 9, 0, { rate: 70, len: 2.2 }).coins(3, 3).go(26).coins(-13, 7);
    b.go(38, { turn: -330, dz: -9, rail: 'lr', bank: -12 }).coins(-36, 18, { gap: 1.9 }).go(5);
    end(b, tower(9, 7), { w: 7 });
  } },
  { id: 'toy5', world: 11, theme: 'toy', mood: 'dusk', name: 'Domino Run', em: '🁢', about: 'Knock one, and they all fall', tip: 'Bump the first domino!', make(b) {
    b.coins(6, 5).go(14).put('dominoes', 0, 0, { n: 6 }).coins(2, 6, { gap: 2 }).gap(13.9).go(8).check(-5);
    b.put('button', 3, -1.4, { id: 'a' }).put('door', 10, 0, { on: 'a' }).go(16).coins(-4, 3).go(14, { turn: 70, rail: 'l' });
    b.put('tilt', 3.3, 0).gap(6.6).go(5).put('tilt', 3.3, 0, { side: true, hx: 2.2 }).gap(6.6).go(8).check(-5).coins(-4, 3);
    nook(b, -2.5, 2.3, 1);
    b.put('dominoes', 0, 0, { n: 8, each: 2.2 }).coins(2, 8, { gap: 2 }).gap(17.7).go(7);
    b.put('spring', 0, 0, { to: 13, up: 5, coins: 6, gem: 0.6 }).go(1.6).gap(9, 3).go(9).check(-4);
    b.put('button', 2.5, 1.4, { id: 'b' }).put('bridge', 8, 0, { on: 'b', len: 7 }).go(8).gap(7).go(6).go(16, { turn: -90, rail: 'r' }).coins(-14, 7);
    b.check(0.5).go(5).put('dominoes', 0, 0, { n: 5, each: 2.4 }).gap(12).go(4);
    detour(b, 0, -1, (q) => q.put('bricks', 4, 0, { list: brickWall(2, 2) }).gem(8, 0).go(10));
    b.put('slider', 6, 0).put('pusher', 13, 0).put('pusher', 18, 0, { side: -1, ph: 0.5 }).coins(3, 8, { gap: 2.2 }).go(24);
    end(b, [0, 1, 2].flatMap((j) => shiftAll(brickWall(5 - j, 4 - j), 0, j * 1.9)));
  } },
  { id: 'toy6', world: 11, theme: 'toy', mood: 'night', name: 'Toy Box Tumble', em: '🎁', about: 'Everything at once!', make(b) {
    b.coins(6, 6).go(14).put('stomper', 4, 0).put('stomper', 10, 0, { ph: 0.5 }).go(15).coins(-8.5, 3).check(0).go(14, { turn: 50, rail: 'l' });
    b.put('swing', 5, 0).gap(10).go(7).put('swing', 3.3, 0, { ph: 0.4, across: true, hy: 3 }).gap(6.6).go(7).check(-4);
    b.put('tiles', 0, 0, { n: 6 }).coins(1.4, 6, { gap: 2.5 }).gap(15.4).go(6);
    nook(b, -2.5, -2.3, -1);
    b.go(20, { turn: -100, dz: -4, rail: 'lr' }).coins(-18, 9).check(0.5).put('hammer', 5, 0).put('spinner', 11, 0, { len: 2.3, rate: 85 }).put('hammer', 17, 0, { ph: 0.5, skin: 'ball' }).go(22).coins(-14.5, 3).coins(-3, 3).gem(-11, 1.9);
    b.go(3).put('cannon', 0, 0, { to: 34, coins: 9 }).go(1.5).gap(30, 4).go(12, { w: 7 }).check(-3).coins(-6, 4);
    b.go(6, { w: 5 }).go(5, { surf: 'boost' }).coins(1, 14, { gap: 1.9, h: 0.6 }).go(28, { loop: 1, shift: 6, surf: 'magnet', rail: 'lr', w: 4 }).go(8, { w: 5 }).check(-2);
    b.put('windmill', 5, 0).go(12).gem(-3.4, 0, 0.9).go(14, { turn: 60 }).put('jaws', 4, 0).put('jaws', 9, 0, { ph: 0.5 }).go(13).coins(-6.5, 2);
    jump(b, 6).go(8);
    end(b, tower(11, 9, { r: 2.1 }), { w: 8, more: 12 });
  } },

  /* ==================== 🍭 Sweet Hills ==================== */
  { id: 'sweet1', world: 12, theme: 'sweet', name: 'Sprinkle Slide', em: '🍬', about: 'Swoosh down the slides', make(b) {
    b.coins(6, 5).go(14).go(26, { kind: 'pipe', dz: -5, turn: 70 }).coins(-25, 14, { wave: 1.7, gap: 1.7 }).go(8).check(-3);
    b.put('bumper', 3, -1.3).put('bumper', 7, 1.3).put('bumper', 11, -1.3).coins(1.5, 7, { wave: 1.4 }).go(15);
    b.go(24, { kind: 'pipe', dz: -3, turn: -80 }).coins(-23, 13, { wave: -1.9, gap: 1.7 }).gem(-10, 2.3).go(7).check(-3);
    jump(b, 6).go(8).go(20, { dz: 4, turn: 40, rail: 'lr' }).coins(-18, 9).go(4);
    detour(b, -3, -1, (q) => q.go(4).put('bumper', 2, 0, { r: 0.5 }).go(4).gem(2, 0).go(4));
    b.put('spinner', 7, 0, { arms: 3, rate: 60, len: 2.3 }).go(20).coins(-9, 5).check(-1).go(40, { kind: 'pipe', dz: -10, turn: 330 }).coins(-38, 20, { gap: 1.85, wave: 2 }).gem(-19, 2.3).go(6).check(-3);
    b.prop('icecream', 4, -7, -2, { land: 2.6, k: 1.6 }).put('hammer', 4, 0, { skin: 'lolly' }).put('hammer', 9, 0, { skin: 'lolly', ph: 0.4 }).go(13).coins(-6.5, 3);
    end(b, tower(8, 6));
  } },
  { id: 'sweet2', world: 12, theme: 'sweet', name: 'Jelly Hop', em: '🍮', about: 'Boing, boing, boing', tip: 'Drop onto the jelly, and bounce!', make(b) {
    b.coins(6, 5).go(14).put('hammer', 3, 0, { skin: 'lolly', P: 3.2 }).put('hammer', 8.5, 0, { skin: 'lolly', P: 3.2, ph: 0.3 }).coins(1, 7).go(12).check(0).go(3);
    b.gap(2.6, -1.8).disc(2.5, { surf: 'bounce' }).gap(1, -0.2).disc(2.5, { surf: 'bounce' }).gap(1, -0.2).disc(2.5, { surf: 'bounce' }).coins(-17, 9, { gap: 2, h: 1.4 }).gap(1.6, -0.8).go(9).check(-5);
    b.go(18, { turn: 80, rail: 'l' }).coins(-16, 8).put('spinner', 4.6, 0, { arms: 3, rate: 50 }).coins(4.6, 8, { ring: 3 }).disc(4.6).go(2.5).put('spinner', 4.6, 0, { arms: 3, rate: -60 }).coins(4.6, 8, { ring: 3 }).disc(4.6).go(5).check(-3);
    nook(b, -1.5, -2.3, -1);
    b.go(3).gap(2.6, -2).go(7, { surf: 'bounce', turn: 0 }).gap(1.4, -0.3).go(7, { surf: 'bounce' }).gap(1.4, -0.3).go(7, { surf: 'bounce' }).coins(-22, 10, { gap: 2.2, h: 1.6 }).gem(-3.5, 0, 2).gap(1.6, -0.8).go(10).check(-6);
    b.go(20, { turn: -110, dz: 3, rail: 'r' }).coins(-18, 9).go(4).put('hammer', 4, 0, { skin: 'lolly' }).put('spinner', 10, 0, { arms: 2, len: 2.3, rate: 80 }).put('hammer', 16, 0, { skin: 'lolly', ph: 0.5 }).go(20).coins(-13.5, 3).coins(-7.3, 3);
    b.put('spring', 0, 0, { to: 14, up: 6, coins: 7, gem: 0.55 }).go(1.6).gap(10, 2).go(9);
    end(b, shiftAll(pyramid(4), 0, 0.5));
  } },
  { id: 'sweet3', world: 12, theme: 'sweet', mood: 'dawn', name: 'Donut Dash', em: '🍩', about: 'Dodge the rolling donuts', tip: 'Donuts are rolling down the hill! Keep to the side.', make(b) {
    b.coins(6, 4).go(14).put('boulders', 0, 0, { run: 27, wheel: true, skin: 'donut', lanes: [-1, 1], P: 2.6, v: 5.5 }).coins(3, 6, { x: -1.5, gap: 1.7 }).coins(15, 6, { x: 1.5, gap: 1.7 }).go(28, { dz: 4 }).check(1).go(6);
    b.go(22, { turn: 100, rail: 'lr' }).coins(-20, 10).go(4);
    ferry(b, 8).go(6).check(-4).put('boulders', 0, 0, { run: 34, wheel: true, skin: 'donut', lanes: [0, -1, 1, 0], P: 1.9, v: 6 }).coins(4, 6, { x: 1.7 }).coins(16, 6, { x: -1.7 }).go(16, { turn: -40, dz: 2 });
    nook(b, 1, 2.3, 1);
    b.go(20, { turn: 40, dz: 3 }).check(1).go(5);
    b.go(24, { kind: 'pipe', dz: -6, turn: -90 }).coins(-22, 12, { wave: 1.8, gap: 1.8 }).gem(-8, -2.3).go(6).check(-3);
    jump(b, 6).go(8).put('boulders', 0, 0, { run: 30, wheel: true, skin: 'donut', lanes: [-1, 0, 1], P: 1.7, v: 6.5 }).coins(3, 7, { x: 0, gap: 1.8 }).go(31).check(0.5).go(4);
    b.put('mover', 1.7, 0, { to: [0, 7, 0] }).gem(5, 2.4, 0.9).gap(10.6).go(8);
    b.go(18, { turn: 80, dz: -2 }).coins(-16, 8);
    end(b, [...pins(5), ...shiftAll(pins(5), 0, 6)], { w: 7.5, at: 5, more: 14 });
  } },
  { id: 'sweet4', world: 12, theme: 'sweet', name: 'Chocolate River', em: '🍫', about: 'Sticky, wobbly and yummy', make(b) {
    b.coins(6, 4).go(14).go(9, { surf: 'sticky' }).coins(-8, 5).go(6).put('log', 3.2, 0, { rate: 35, r: 1.5, len: 6.2 }).coins(1, 4).gap(6.4).go(6).check(-3);
    b.put('tiles', 0, 0, { n: 7 }).coins(1.4, 7, { gap: 2.5 }).gap(18).go(6).go(16, { turn: -70, rail: 'r' }).coins(-14, 7).check(0.5).go(4);
    b.put('log', 3.2, 0, { rate: 45, r: 1.5, len: 6.2 }).gap(6.4).go(4).put('log', 3.2, 0, { rate: -45, r: 1.5, len: 6.2 }).gap(6.4).go(7).check(-4);
    detour(b, -4, 1, (q) => q.put('tiles', 0, 0, { n: 4, hx: 1.2 }).gap(10.4).gem(1, 0).go(2));
    b.put('slider', 4, 0, { P: 3 }).go(10).coins(-3.5, 2).go(6);
    b.go(30, { surf: 'sticky', turn: 90, dz: -5, w: 4 }).coins(-27, 13, { gap: 2 }).go(6, { w: 5 }).check(-3).put('tiles', 0, 0, { n: 5, off: 0 }).gap(12.9).go(5).put('log', 1, 0, { across: true, rate: 60, r: 2.2 }).gap(2).go(2.4).put('log', 1, 0, { across: true, rate: 60, r: 2.2 }).gap(2).go(2.4).put('log', 1, 0, { across: true, rate: 60, r: 2.2 }).gap(2).go(6).check(-3).gem(-7.2, 2);
    b.go(20, { turn: -80, dz: 3, rail: 'l' }).coins(-18, 9).go(3);
    b.put('tilt', 3.3, 0).gap(6.6).go(3).put('tilt', 3.3, 0, { side: true, hx: 2.2 }).coins(1, 4).gap(6.6).go(7).gem(-2, -2.05);
    end(b, [...brickWall(6, 5), ...shiftAll(brickWall(6, 3), 0, 2)]);
  } },
  { id: 'sweet5', world: 12, theme: 'sweet', mood: 'dusk', name: 'Bubble Pipes', em: '🫧', about: 'Whoosh through the tubes', make(b) {
    b.coins(6, 4).go(14).go(34, { kind: 'tube', turn: 200, dz: -8 }).coins(-31, 14, { gap: 2.1, h: 1.1 }).go(8).check(-4);
    b.put('hoop', 7.5, 0, { h: 1.3 }).put('boost', 1.7, 0).go(5).go(4, { pitch: 22 }).gap(6, -0.4).go(8).coins(-5, 3).put('spinner', 4, 0, { len: 2.3 }).go(9);
    detour(b, 1, -1, (q) => q.go(12, { kind: 'tube', dz: 2, speed: 11 }).go(3).gem(0, 0).go(8, { dz: -2 }));
    b.put('jaws', 6, 0).put('jaws', 12, 0, { ph: 0.4 }).put('jaws', 18, 0, { ph: 0.8 }).go(31).coins(-16, 8).check(0).go(2);
    b.put('cannon', 0, 0, { to: 32, coins: 8, gem: 0.5 }).go(1.5).gap(27, 6).go(12, { w: 6.5 }).check(-5).go(6, { w: 5 });
    b.go(46, { kind: 'tube', turn: -300, dz: -12, speed: 17 }).coins(-43, 18, { gap: 2.2, h: 1.1 }).go(9).check(-5);
    b.put('fan', 3.5, 0, { hx: 2.4, hy: 3.4, hz: 7 }).coins(1.5, 4, { gap: 1.3, h: 2.6 }).gap(7, 3).go(9).put('hammer', 4, 0, { skin: 'lolly' }).put('hammer', 9, 0, { skin: 'lolly', ph: 0.5 }).go(13).coins(-6.6, 3).gem(-11, 2.05);
    b.go(14, { turn: 50 });
    end(b, tower(10, 7, { r: 1.9 }), { w: 7 });
  } },
  { id: 'sweet6', world: 12, theme: 'sweet', name: 'Cake Tower', em: '🎂', about: 'Climb the giant cake', make(b) {
    b.coins(5, 4).go(12).prop('cake', 1, 8.2, -1.6, { k: 2.8 });
    b.go(52, { turn: 370, dz: 9, w: 4, bank: 4, rail: 'l', ease: 0.08 }).coins(-49, 22, { gap: 2.1 }).put('slider', -34, 0, { span: 1, hx: 0.7 }).put('bumper', -20, 0.3).check(0.5).go(20, { w: 5 }).put('jaws', -13, 0).put('jaws', -7, 0, { ph: 0.5 }).coins(-16, 7, { gap: 2.1 }).gem(-3, -2);
    b.prop('cake', 1, 8.1, -1.6, { k: 2.7 }).go(46, { turn: 330, dz: 8, w: 4, bank: 4, rail: 'l', ease: 0.08 }).put('bumper', -30, -0.6).put('slider', -16, 0, { span: 1, hx: 0.7 }).coins(-43, 19, { gap: 2.1 }).go(6, { w: 5 }).check(-3);
    b.put('hammer', 3, 0, { skin: 'lolly' }).put('hammer', 8, 0, { skin: 'lolly', ph: 0.35 }).go(12).put('spinner', 4.6, 0, { arms: 3, rate: 60 }).coins(4.6, 8, { ring: 3 }).disc(4.6).go(5).check(-3);
    b.gap(2.6, -1.8).disc(2.5, { surf: 'bounce' }).gap(1, -0.2).disc(2.5, { surf: 'bounce' }).gem(-2.5, 0, 2.6).gap(1.6, -0.8).go(8).check(-5);
    b.go(60, { kind: 'pipe', turn: -500, dz: -19 }).coins(-57, 28, { gap: 2, wave: 2 }).gem(-22, 2.3).go(8).check(-4);
    jump(b, 7, { n: 7 }).go(9);
    end(b, [0, 1, 2, 3].flatMap((j) => tower(12 - j * 3, 2, { r: 2.4 - j * 0.6 }).map((q) => ({ ...q, z: q.z + j * 1.68, c: ['#ffe0b8', '#ff8fc4', '#fff3dc', '#8a5638'][j] }))), { w: 8, more: 12 });
  } },

  /* ==================== 🏔️ Snowy Peaks ==================== */
  { id: 'snow1', world: 13, theme: 'snow', name: 'Slip and Slide', em: '⛸️', about: 'The ice is slippery!', tip: 'Ice is slippery. Turn early!', make(b) {
    b.coins(6, 5).go(14).go(18, { surf: 'ice', rail: 'lr', turn: 45 }).coins(-16, 8).go(18, { surf: 'ice', rail: 'lr', turn: -60 }).coins(-16, 8, { wave: 1.4 }).go(6).check(-3);
    b.go(22, { surf: 'ice', w: 6 }).put('wall', -17, -1.5, { hx: 1.3 }).put('wall', -11, 1.5, { hx: 1.3 }).put('wall', -5, -1.5, { hx: 1.3 }).coins(-20, 10, { wave: -1.7, gap: 2 }).gem(-9, 2.5).go(6, { w: 5 }).check(-3);
    b.put('spinner', 5, 0, { rate: 45 }).coins(5, 8, { ring: 3.4 }).disc(5, { surf: 'ice' }).go(6);
    detour(b, -4, 1, (q) => q.go(12, { surf: 'ice', rail: 'lr' }).gem(-6, 0));
    b.go(18, { dz: -2 }).coins(-15, 6, { gap: 2 }).check(0);
    b.go(24, { surf: 'ice', turn: 110, dz: -4, bank: 18, rail: 'l' }).coins(-22, 11).go(6);
    jump(b, 6).go(9).check(-5).go(20, { surf: 'ice', w: 4 }).coins(-18, 9).put('slider', -10, 0, { span: 1.1, hx: 0.7, P: 4 }).gem(-3.5, -1.6).go(5, { w: 5 });
    end(b, tower(8, 6));
  } },
  { id: 'snow2', world: 13, theme: 'snow', name: 'Snowball Alley', em: '☃️', about: 'Look out, snowballs!', tip: 'Hide behind the walls!', make(b) {
    const fort = (x, at) => b.put('wall', at, x, { hx: 1, hz: 0.55, hy: 0.5 });
    b.coins(6, 4).go(14);
    fort(-1.5, 8); fort(1.5, 16);
    b.put('boulders', 0, 0, { run: 27, skin: 'snow', lanes: [-1, 1, 0], P: 2.2, v: 6 }).coins(2, 6, { x: -1.5, x2: 1.5, gap: 2 }).go(28, { dz: 3 }).check(1).go(5);
    b.go(18, { turn: -80, rail: 'r' }).coins(-16, 8).go(3);
    ferry(b, 7, { P: 5 }).go(6).check(-4);
    fort(1.5, 9); fort(-1.5, 17); fort(1.5, 25);
    b.put('boulders', 0, 0, { run: 36, skin: 'snow', lanes: [1, -1, 0, 1, 0, -1], P: 1.5, v: 6.5 }).coins(3, 7, { x: 1.5, x2: -1.5, gap: 2 }).gem(26.5, 1.6).go(18, { dz: 2, turn: 30 }).go(19, { dz: 3, turn: -30 }).check(1).go(5);
    b.go(28, { kind: 'pipe', dz: -8, turn: 150 }).coins(-26, 14, { gap: 1.8, wave: 1.9 }).go(6).check(-3);
    nook(b, -2, -2.3, -1);
    b.go(6, { w: 3.6 }).put('hammer', 4, 0, { skin: 'ball' }).put('hammer', 10, 0, { skin: 'ball', ph: 0.5 }).go(14).coins(-9, 3).go(4, { w: 5 }).check(-1);
    b.put('boulders', 0, 0, { run: 30, skin: 'snow', lanes: [0], P: 2.4, v: 8, r: 1.35 }).coins(3, 6, { x: -1.9, gap: 1.8 }).coins(17, 6, { x: 1.9, gap: 1.8 }).gem(22, -2.05).go(31, { surf: 'ice', dz: 2 }).go(5);
    end(b, [...pins(4), ...shiftAll(pyramid(3), 0, 6)], { w: 7, at: 5, more: 14 });
  } },
  { id: 'snow3', world: 13, theme: 'snow', mood: 'dusk', name: 'The Big Snowball', em: '🌨️', about: 'Run! It is right behind you!', tip: 'Go, go, go!', make(b) {
    b.coins(5, 5).go(13).put('chaser', 2, 0, { run: 78, v: 6.4, lead: 11 }).go(20, { dz: -3 }).coins(-14, 7).go(20, { turn: 60 }).put('wall', -14, -1.3).put('wall', -7, 1.3).coins(-12, 6, { x: 1, x2: -1 }).go(20, { turn: -70, dz: -2 }).coins(-18, 9).go(20).put('bumper', -15, 0).put('bumper', -9, -1.4).put('bumper', -9, 1.4).coins(-6, 4);
    jump(b, 6).go(8).check(-6);
    b.put('button', 3, 0, { id: 'a' }).put('door', 9, 0, { on: 'a' }).go(12).gem(-1.2, 2).put('chaser', 1, 0, { run: 86, v: 6.8, lead: 11, r: 2.3 }).go(22, { surf: 'ice', turn: 45, dz: -2 }).coins(-18, 8, { gap: 2 }).put('tiles', 0, 0, { n: 5 }).gap(12.8).go(16, { turn: -60 }).coins(-14, 7);
    detour(b, 0, -1, (q) => q.go(9).gem(-3, 0));
    b.put('wall', 7, 0, { hx: 1.2 }).put('wall', 14, 0.9, { hx: 1.6 }).go(30).coins(-12, 6);
    jump(b, 7, { n: 7 }).go(9).check(-6).go(12, { kind: 'wire' }).coins(-10, 6).go(6).gem(-2, -2);
    b.go(18, { turn: 90, rail: 'l' }).coins(-16, 8);
    end(b, shiftAll(pyramid(5), 0, 1), { w: 8, more: 12 });
  } },
  { id: 'snow4', world: 13, theme: 'snow', name: 'Ski Jump', em: '🎿', about: 'Fly through the hoops', make(b) {
    const ski = (gap, dz, o = {}) => { b.go(14, { dz: -5, w: 5 }).coins(-12, 6).put('boost', 1.5, 0, { hx: 1.6 }).go(4).go(5, { pitch: 24 }).coins(1, 5, { gap: (gap - 2) / 4, h: 1.1, arc: gap * 0.17 }).put('hoop', gap * 0.55, 0, { h: 1.9, r: 1.6 }); if (o.gem) b.gem(gap * 0.55, 0, 2.6); return b.gap(gap, dz).go(o.after || 12, { w: 6.5 }); };
    b.coins(6, 4).go(13);
    ski(8, -1.5).check(-7).go(4, { w: 5 });
    b.put('wall', 4, -1.4, { hx: 0.35, hy: 0.35, hz: 0.9, c: '#ff5a5a' }).put('wall', 9, 1.4, { hx: 0.35, hy: 0.35, hz: 0.9, c: '#3f7fd0' }).put('wall', 14, -1.4, { hx: 0.35, hy: 0.35, hz: 0.9, c: '#ff5a5a' }).put('wall', 19, 1.4, { hx: 0.35, hy: 0.35, hz: 0.9, c: '#3f7fd0' }).coins(2, 10, { wave: 1.5, gap: 2 }).go(24, { turn: 50, dz: -4, surf: 'ice' }).go(4).check(-1);
    ski(9, -1.5, { gem: 1 }).check(-7).go(4, { w: 5 });
    b.go(24, { turn: 170, dz: -5, bank: 20, rail: 'l' }).coins(-22, 11).go(4).check(-1);
    detour(b, 0, 1, (q) => q.go(5, { pitch: -14 }).go(5, { pitch: 14 }).gem(0, 0, 1.6).gap(3, -0.3).go(6));
    b.put('hammer', 8, 0, { skin: 'ball' }).put('hammer', 16, 0, { skin: 'ball', ph: 0.5 }).go(29).coins(-12, 6).check(0).go(3);
    ski(10, -2, { after: 14 }).check(-8).gem(-1.5, 2.8).go(4, { w: 5 }).go(16, { turn: -60, surf: 'ice', rail: 'r' }).coins(-14, 7);
    end(b, tower(9, 8), { w: 7.5 });
  } },
  { id: 'snow5', world: 13, theme: 'snow', mood: 'night', name: 'Frozen Lake', em: '🧊', about: 'Hop across the ice', make(b) {
    b.coins(6, 4).go(13).put('turn', 3.2, 0, { r: 3, rate: 35 }).gap(6.4).put('turn', 3.2, 0, { r: 3, rate: -45 }).gap(6.4).go(7).check(-4).coins(-4, 3);
    b.put('tiles', 0, 0, { n: 6, wait: 0.5 }).coins(1.4, 6, { gap: 2.5 }).gap(15.4).go(5).go(14, { kind: 'wire', turn: 40 }).coins(-12, 7).go(6).check(-3);
    b.put('mover', 1.7, 0, { to: [0, 5, 0], P: 5 }).gap(8.5).put('turn', 3.2, 0, { r: 3, rate: 50 }).coins(3.2, 6, { ring: 2 }).gap(6.4).put('mover', 1.7, 0, { to: [0, 5, 0], P: 5, ph: 0.5 }).gap(8.5).go(7).check(-4);
    nook(b, -2, 2.3, 1);
    b.go(20, { surf: 'ice', turn: -90, w: 3.6 }).coins(-18, 9).go(5, { w: 5 }).put('swing', 5, 0).gap(10).go(5).put('swing', 3.3, 0, { across: true, hy: 3, ph: 0.25 }).gap(6.6).go(6).check(-3).gem(-9.3, 3, 0.7);
    b.go(16, { kind: 'wire', turn: -50, dz: 2 }).coins(-14, 8).go(5).put('tilt', 3.3, 0).gap(6.6).put('tilt', 3.3, 0, { side: true, hx: 2 }).gap(6.6).go(7).check(-4);
    detour(b, -4, -1, (q) => q.go(12, { kind: 'wire' }).gem(-5, 0));
    b.put('spinner', 8, 0, { len: 2.2 }).go(20).coins(-8, 4);
    jump(b, 6).go(8);
    end(b, [...brickWall(7, 5), ...shiftAll(brickWall(5, 6), 0, 2.2)], { w: 8 });
  } },
  { id: 'snow6', world: 13, theme: 'snow', name: 'Avalanche', em: '⛰️', about: 'All the way down the mountain', make(b) {
    b.coins(5, 4).go(12).put('chaser', 1, 0, { run: 60, v: 6.8, lead: 11 }).go(26, { dz: -7, turn: 40 }).coins(-23, 11, { gap: 2 }).go(20, { surf: 'ice', turn: -60, dz: -2 }).coins(-18, 9).go(6);
    jump(b, 7, { n: 7 }).go(8).check(-6).go(5, { surf: 'boost' }).coins(1, 14, { gap: 1.9, h: 0.6 }).go(28, { loop: 1, shift: 6, surf: 'magnet', rail: 'lr', w: 4 }).go(7, { w: 5 }).check(-2);
    b.put('boulders', 0, 0, { run: 30, skin: 'snow', lanes: [-1, 1], P: 1.8, v: 7 }).coins(3, 7, { x: 0, gap: 2 }).go(31, { dz: 4 }).check(0.5).go(4).gem(-2, 2);
    b.go(44, { kind: 'pipe', dz: -13, turn: 260 }).coins(-42, 21, { gap: 2, wave: 2 }).gem(-20, -2.3).go(7).check(-4);
    b.put('tiles', 0, 0, { n: 5, wait: 0.5 }).gap(12.8).go(5).put('stomper', 4, 0).put('stomper', 9, 0, { ph: 0.33 }).put('stomper', 14, 0, { ph: 0.66 }).go(18).coins(-11.5, 3).check(-1);
    b.put('chaser', 1, 0, { run: 58, v: 7.2, lead: 11 }).go(22, { turn: 80, dz: -3 }).coins(-19, 9).go(20, { turn: -80, dz: -3, surf: 'ice' }).coins(-18, 9).gem(-7, 2.1).go(6);
    jump(b, 8, { n: 8 }).go(10);
    end(b, [...tower(10, 7, { r: 2 }), ...shiftAll(brickWall(7, 3), 0, 4)], { w: 8.5, more: 13 });
  } },

  /* ==================== 🤖 Robot Works ==================== */
  { id: 'bots1', world: 14, theme: 'bots', name: 'Conveyor Street', em: '📦', about: 'The floor is moving!', make(b) {
    b.coins(6, 4).go(13).go(12, { surf: 'belt', v: 6 }).coins(-11, 6).go(5).go(12, { surf: 'belt', v: -4 }).coins(-11, 6).go(6).check(-3);
    b.go(10, { surf: 'belt', vx: 3 }).go(3).go(10, { surf: 'belt', vx: -3 }).coins(-22, 11, { gap: 2 }).go(5).check(-2).go(16, { turn: 75, rail: 'l' }).coins(-14, 7);
    b.put('pusher', 5, 0).put('pusher', 11, 0, { side: -1, ph: 0.4 }).go(18, { surf: 'belt', v: 3 }).coins(-15, 5, { gap: 1.2 }).go(5).check(-2).gem(-3.5, 2);
    b.go(14, { surf: 'belt', v: 7, w: 4 }).coins(-12, 6);
    jump(b, 5.5, { boost: false, run: 1.5, w: 5 }).go(8).check(-6);
    detour(b, 0, -1, (q) => q.go(12, { surf: 'belt', v: -5 }).gem(-1, 0));
    b.put('slider', 6, 0, { c: '#ff6a3d' }).put('slider', 12, 0, { ph: 0.5 }).go(30, { dz: 3 }).coins(-15, 7).check(0).go(18, { surf: 'belt', v: -3, turn: -80, rail: 'r' }).coins(-16, 8).go(4);
    b.put('stomper', 5, 0).go(11, { surf: 'belt', v: 4 }).put('stomper', 5, 0, { ph: 0.4 }).go(10, { surf: 'belt', v: -3 }).gem(-1, -2.05).go(5);
    end(b, [...brickWall(6, 5), ...shiftAll(brickWall(6, 4), 0, 2)], { w: 7 });
  } },
  { id: 'bots2', world: 14, theme: 'bots', name: 'Stomp Street', em: '🦶', about: 'Do not get squashed', tip: 'Wait until it goes up, then zoom!', make(b) {
    b.coins(6, 4).go(13).put('stomper', 4, 0, { P: 3.4 }).go(9).put('stomper', 4, 0, { P: 3.4, ph: 0.5 }).go(10).coins(-14, 7).check(0);
    b.put('stomper', 4, -1.25, { w: 1.2, x: 1, P: 2.6 }).put('stomper', 4, 1.25, { w: 1.2, x: 1, P: 2.6, ph: 0.5 }).put('stomper', 9, -1.25, { w: 1.2, x: 1, P: 2.6, ph: 0.5 }).put('stomper', 9, 1.25, { w: 1.2, x: 1, P: 2.6 }).put('stomper', 14, -1.25, { w: 1.2, x: 1, P: 2.6 }).put('stomper', 14, 1.25, { w: 1.2, x: 1, P: 2.6, ph: 0.5 }).coins(3, 6, { x: -1.2, x2: 1.2, gap: 2.2 }).go(18).check(0).go(18, { turn: -85, rail: 'r' }).coins(-16, 8);
    b.put('jaws', 5, 0, { P: 3 }).put('stomper', 10, 0, { P: 3, ph: 0.3 }).put('jaws', 15, 0, { P: 3, ph: 0.6 }).go(19).coins(-11.7, 2).coins(-6.7, 2).gem(-12, 2.05).check(-1.5);
    ferry(b, 7, { P: 5.5 }).go(7).check(-5);
    detour(b, 0, 1, (q) => q.put('stomper', 5, 0, { P: 2.4, w: 1.1 }).go(10).gem(-1, 0));
    b.put('spinner', 8, 0, { len: 2.3, rate: 75 }).put('spinner', 16, 0, { len: 2.3, rate: -75 }).go(29).coins(-24, 11, { gap: 1.9 }).check(0);
    b.go(28, { turn: 170, dz: -5, rail: 'lr' }).coins(-26, 13).go(3).put('stomper', 4, 0, { P: 2.4 }).put('stomper', 8, 0, { P: 2.4, ph: 0.25 }).put('stomper', 12, 0, { P: 2.4, ph: 0.5 }).put('stomper', 16, 0, { P: 2.4, ph: 0.75 }).go(20).check(-1).gem(-3.5, -2.05);
    jump(b, 6).go(9);
    end(b, tower(9, 9), { w: 7.5 });
  } },
  { id: 'bots3', world: 14, theme: 'bots', mood: 'night', name: 'Gear Works', em: '⚙️', about: 'Round and round we go', make(b) {
    const gear = (rate, o = {}) => { b.put('turn', 3.3, o.x || 0, { r: 2.9, teeth: 14, rate }); if (o.ring) b.coins(3.3, 6, { ring: 2, x: o.x || 0 }); return b.gap(6.6, o.dz || 0); };
    b.coins(6, 4).go(13); gear(40, { ring: 1 }); gear(-40); b.go(6).check(-4);
    gear(55, { x: 0.8 }); gear(-55, { x: -0.8, ring: 1 }); gear(55, { x: 0.8 }); b.go(7).check(-5).coins(-4, 3);
    b.go(16, { turn: 70, rail: 'l' }).coins(-14, 7).put('button', 2, 1.4, { id: 'a' }).put('door', 8, 0, { on: 'a' }).go(12).gem(-10, -2).check(-1);
    b.put('mover', 1.7, 0, { to: [0, 5, 0], P: 5 }).gap(8.5); gear(60, { ring: 1 }); b.put('mover', 1.7, 0, { to: [0, 5, 0], P: 5, ph: 0.4 }).gap(8.5).go(7).check(-5);
    b.put('spinner', 4.6, 0, { rate: 70, arms: 3 }).disc(4.6).go(4).go(20, { turn: -120, dz: 3, rail: 'lr' }).coins(-18, 9).go(4).check(-2);
    gear(-65); gear(65); gear(-65, { ring: 1 }); gear(65); b.gem(-16.5, 0, 1).go(8).check(-6);
    detour(b, -2, 1, (q) => q.put('turn', 2.5, 0, { r: 2.2, teeth: 10, rate: 80 }).gap(5).go(3).gem(-1, 0).go(3));
    b.put('slider', 6, 0, { P: 2.8 }).put('slider', 12, 0, { P: 2.8, ph: 0.5 }).go(25).coins(-16, 8);
    end(b, [...tower(8, 5), ...shiftAll(tower(8, 5), 0, 4.6)], { w: 7.5, more: 13 });
  } },
  { id: 'bots4', world: 14, theme: 'bots', name: 'Doors and Lifts', em: '🗝️', about: 'Find the key!', tip: 'The gate is locked. Find the key!', make(b) {
    b.coins(6, 4).go(13).put('button', 3, 0, { id: 'a' }).put('door', 9, 0, { on: 'a' }).go(12).check(0);
    lift(b, 4).go(7).check(-5).coins(-4, 3);
    detour(b, 0, 1, (q) => q.go(8).put('key', -3, 0, { id: 'k1' }).go(2)); b.go(27).coins(-20, 7, { x: -1 }).put('door', 3, 0, { on: 'k1', key: 1 }).go(7).check(-2);
    b.go(16, { turn: -90, rail: 'r' }).coins(-14, 7).put('button', 3, -1.4, { id: 'b' }).put('bridge', 7, 0, { on: 'b', len: 6 }).go(7).gap(6).go(6).check(-4);
    lift(b, 5).go(5).gem(-1, 2).put('slider', 4, 0).go(9).check(0);
    b.put('key', 12, 1.6, { id: 'k2' }).put('hammer', 6, 0).put('hammer', 12, 0, { ph: 0.4, skin: 'ball' }).put('door', 19, 0, { on: 'k2', key: 1 }).go(22).coins(-18, 5).check(-1);
    nook(b, -8, -2.3, -1);
    b.go(5).put('spring', 0, 0, { to: 13, up: 6, coins: 6 }).go(1.6).gap(9, 4).go(9).check(-5);
    b.go(34, { kind: 'tube', turn: 150, dz: -10 }).coins(-31, 13, { gap: 2.2, h: 1.1 }).go(8).check(-4);
    b.put('button', 3, 1.4, { id: 'c' }).put('jaws', 7, 0).put('button', 11, -1.4, { id: 'd' }).put('door', 15, 0, { on: 'c' }).put('door', 17, 0, { on: 'd', c: '#2fb5b0' }).go(22).coins(-18, 3).gem(-3, 2.05);
    jump(b, 6).go(8);
    end(b, [...pyramid(4), ...shiftAll(brickWall(6, 3), 0, 4)], { w: 7.5, more: 13 });
  } },
  { id: 'bots5', world: 14, theme: 'bots', name: 'Rail Riders', em: '🛤️', about: 'Balance on the rails', make(b) {
    b.coins(6, 4).go(13).go(14, { kind: 'wire' }).coins(-13, 8, { gap: 1.7 }).go(6).check(-3).go(18, { kind: 'wire', turn: 60, dz: -2 }).coins(-16, 9).go(6).check(-3);
    b.put('train', 4, 0, { P: 5.5 }).go(9).coins(-4.8, 3).go(5, { surf: 'boost' }).coins(1, 14, { gap: 1.9, h: 0.6 }).go(28, { loop: 1, shift: 6, surf: 'magnet', rail: 'lr', w: 4 }).go(7, { w: 5 }).check(-3);
    b.go(18, { kind: 'wire', turn: -70, dz: -4 }).coins(-16, 9).gap(2.2, -0.9).go(16, { kind: 'wire', dz: -3 }).coins(-14, 7).go(6).check(-3).gem(-1, 2);
    detour(b, -2, -1, (q) => q.go(12, { kind: 'wire', dz: 1.5 }).gem(-6, 0).go(6, { dz: -1.5 }));
    b.put('train', 10, 0, { P: 5, side: -1 }).put('train', 20, 0, { P: 5, ph: 0.5 }).go(30).coins(-22, 5).coins(-11, 4).check(0);
    b.go(24, { roll: 360, surf: 'magnet', w: 4, rail: 'lr' }).coins(-22, 11).go(6, { w: 5 }).check(-3).go(22, { kind: 'wire', turn: 100, dz: 2 }).coins(-20, 11).go(5);
    b.put('hammer', 4, 0, { skin: 'ball' }).go(9).gem(-1.5, -2).go(12, { surf: 'belt', v: 6 });
    jump(b, 5.5, { boost: false, run: 1.5 }).go(9);
    end(b, [...brickWall(6, 6), ...shiftAll(pins(4), 0, 3)], { w: 7.5, more: 13 });
  } },
  { id: 'bots6', world: 14, theme: 'bots', mood: 'dusk', name: 'Mega Machine', em: '🦾', about: 'The biggest machine of all', make(b) {
    b.coins(6, 4).go(13).put('stomper', 4, 0).put('pusher', 9, 0).put('stomper', 14, 0, { ph: 0.5 }).go(18, { surf: 'belt', v: 2 }).coins(-15.5, 7, { gap: 2.2 }).go(5).check(-2);
    b.put('turn', 3.3, 0, { r: 2.9, teeth: 14, rate: 60 }).gap(6.6).put('turn', 3.3, 0, { r: 2.9, teeth: 14, rate: -60 }).gap(6.6).go(5).check(-3).go(20, { turn: 90, dz: 3, rail: 'lr' }).coins(-18, 9).go(4);
    b.put('train', 4, 0, { P: 5 }).put('jaws', 10, 0).put('train', 16, 0, { P: 5, side: -1, ph: 0.5 }).go(20).coins(-13, 3).check(-1).gem(-7, 2.05);
    b.put('cannon', 1, 0, { to: 34, coins: 9, gem: 0.45 }).go(2.5).gap(28, 6).go(13, { w: 7 }).check(-5).go(5, { w: 5 });
    b.go(5, { surf: 'boost' }).coins(1, 14, { gap: 1.9, h: 0.6 }).go(28, { loop: 1, shift: -6, surf: 'magnet', rail: 'lr', w: 4 }).go(3).go(20, { roll: -360, surf: 'magnet', w: 4, rail: 'lr' }).coins(-18, 9).go(7, { w: 5 }).check(-3);
    b.put('hammer', 3, 0).put('spinner', 9, 0, { len: 2.3, rate: 90 }).put('hammer', 15, 0, { ph: 0.5, skin: 'ball' }).put('stomper', 20, 0).go(24).coins(-22, 3).check(-1);
    detour(b, 0, -1, (q) => q.go(14, { kind: 'wire' }).gem(-7, 0));
    b.put('boulders', 0, 0, { run: 32, wheel: true, skin: 'rock', lanes: [-1, 1, 0], P: 1.9, v: 6.5 }).go(33).coins(-29, 8, { x: 1.6, x2: -1.6, gap: 2.4 }).check(0.5).go(4);
    jump(b, 8, { n: 8 }).go(10);
    end(b, [0, 1, 2].flatMap((j) => shiftAll(tower(9 - j, 9 - j * 2, { r: 1.7 }), (j - 1) * 0.6, j * 4.4)), { w: 9, more: 18 });
  } },

  /* ==================== 🚀 Star Station ==================== */
  { id: 'space1', world: 15, theme: 'space', name: 'Moon Hops', em: '🌙', about: 'Everything floats up here', tip: 'You jump much further on the moon!', make(b) {
    const hop = (gap, dz, r = 2.8, o = {}) => b.gap(gap, dz).disc(r, o);
    b.coins(6, 5).go(14); hop(3.5, -1); hop(3.5, -1, 3); hop(3.5, -1.2, 2.6); b.coins(-22, 10, { gap: 2.2, h: 1.1 }).gap(3, -0.8).go(9).check(-6);
    jump(b, 9, { n: 8 }).go(9).check(-6).go(18, { turn: 80, rail: 'l' }).coins(-16, 8);
    b.gap(3, -1.5).disc(2.6, { surf: 'bounce' }).gap(3.5, 0).disc(2.6, { surf: 'bounce' }).gap(3.5, 0).disc(2.6, { surf: 'bounce' }).gem(-2.6, 0, 3.4).gap(3, -0.6).go(10).check(-6);
    b.put('spinner', 5, 0, { arms: 2, rate: 60 }).coins(5, 8, { ring: 3.4 }).disc(5).go(5);
    detour(b, -3, 1, (q) => q.go(4).gap(3, -0.8).go(5).gem(-2.5, 0));
    b.go(24, { dz: 2 }).coins(-18, 8).check(0);
    jump(b, 12, { n: 10, dz: -1, gem: 7 }).go(12).check(-8).go(20, { turn: -110, dz: 2, rail: 'r' }).coins(-18, 9).go(4);
    hop(4, -1.4); hop(4, -1.4); b.gap(3, -0.8).go(9);
    end(b, tower(8, 7), { w: 7.5 });
  } },
  { id: 'space2', world: 15, theme: 'space', name: 'Upside Down', em: '🙃', about: 'Stick to the ceiling', tip: 'The purple road is a magnet. You cannot fall off the ceiling!', make(b) {
    b.coins(6, 5).go(14).go(18, { roll: 180, surf: 'magnet' }).coins(-16, 8).go(30, { surf: 'magnet' }).put('bumper', -24, 0).put('bumper', -17, 1.4).put('bumper', -17, -1.4).put('slider', -9, 0).coins(-28, 13, { wave: 1.4, gap: 2 }).go(18, { roll: 180, surf: 'magnet' }).go(8).check(-5);
    jump(b, 9, { n: 8 }).go(9).check(-6).go(16, { roll: -180, surf: 'magnet' }).go(24, { surf: 'magnet', turn: 70 }).coins(-22, 11).gem(-8, -2).put('spinner', 7, 0, { len: 2.3 }).go(14, { surf: 'magnet' });
    b.go(16, { roll: 180, surf: 'magnet' }).go(8).check(-5).coins(-4, 3);
    detour(b, -1, 1, (q) => q.go(12).gem(-5, 0));
    b.put('hammer', 8, 0).put('hammer', 15, 0, { ph: 0.4 }).go(28).coins(-25, 12, { gap: 2 }).check(0);
    b.go(22, { roll: 90, surf: 'magnet' }).go(20, { surf: 'magnet' }).coins(-18, 9).put('wall', -14, -1.4).put('wall', -7, 1.4).gem(-2, 2).go(20, { roll: -90, surf: 'magnet' }).go(8).check(-5);
    jump(b, 11, { n: 9 }).go(10);
    end(b, shiftAll(pyramid(4), 0, 0.5), { w: 7.5 });
  } },
  { id: 'space3', world: 15, theme: 'space', name: 'Comet Coaster', em: '☄️', about: 'Loops and corkscrews', make(b) {
    b.coins(6, 4).go(13).go(4, { surf: 'boost' }).coins(1, 15, { gap: 1.9, h: 0.6 }).go(30, { loop: 1, shift: 6, surf: 'magnet', w: 4, rail: 'lr' }).go(6).go(26, { roll: 360, surf: 'magnet', w: 4, rail: 'lr' }).coins(-24, 12).go(8, { w: 5 }).check(-5);
    b.go(26, { turn: 150, bank: 30, dz: -6, rail: 'lr' }).coins(-24, 12).go(4).put('bumper', 4, 0).put('bumper', 8, -1.4).put('bumper', 8, 1.4).go(12).gem(-4, 0).check(-1);
    jump(b, 12, { n: 10, dz: -1.5 }).go(12).check(-8);
    b.go(4, { surf: 'boost' }).coins(1, 15, { gap: 1.9, h: 0.6 }).go(30, { loop: 1, shift: -6, surf: 'magnet', w: 4, rail: 'lr' }).go(4).go(4, { surf: 'boost' }).coins(1, 15, { gap: 1.9, h: 0.6 }).go(30, { loop: 1, shift: -6, surf: 'magnet', w: 4, rail: 'lr' }).go(8, { w: 5 }).check(-5);
    detour(b, 0, 1, (q) => q.go(18, { roll: 360, surf: 'magnet' }).go(1).gem(0, 0));
    b.put('spinner', 9, 0, { len: 2.3, rate: 80 }).put('spinner', 18, 0, { len: 2.3, rate: -80 }).go(36).coins(-31, 14, { gap: 2 }).check(0);
    b.go(44, { turn: 400, dz: 12, bank: 14, rail: 'lr' }).coins(-42, 20, { gap: 2.1 }).go(5).gem(-1, 2).go(3);
    b.put('cannon', 0, 0, { to: 40, coins: 10, T: 2.6 }).go(1.5).gap(36, -4).go(14, { w: 8 }).check(-8).go(8, { w: 5 });
    end(b, tower(10, 9, { r: 2 }), { w: 8 });
  } },
  { id: 'space4', world: 15, theme: 'space', name: 'Up in the Air', em: '🛸', about: 'Ride the wind', make(b) {
    const float = (len, up, o = {}) => b.put('fan', len / 2, 0, { hx: 2.4, hy: len / 2 - 0.2, hz: up + 4 }).coins(1, 4, { gap: (len - 2) / 3, h: 2.4 }).gap(len, up, o);
    b.coins(6, 4).go(14); float(7, 3); b.go(8).check(-5); float(8, 4); b.go(5); float(8, 4); b.go(8).check(-5);
    b.go(18, { turn: -80, rail: 'r' }).coins(-16, 8).put('fan', 5, 0, { hx: 2.5, hy: 2, hz: 3, push: [11, 0, 0], P: 3 }).put('fan', 12, 0, { hx: 2.5, hy: 2, hz: 3, push: [-11, 0, 0], P: 3, ph: 0.5 }).go(17).coins(-14, 7).check(-1).gem(-8.5, 2.1);
    ferry(b, 8).go(7).check(-5); detour(b, -1, -1, (q) => q.put('fan', 3, 0, { hx: 1.2, hy: 2.8, hz: 7 }).gap(6, 2.5).go(5).gem(-2, 0).go(4, { dz: -2.5 }));
    b.go(24).coins(-21, 10, { gap: 2 }).put('jaws', -12, 0).check(0);
    b.put('spring', 0, 0, { to: 16, up: 7, coins: 7, gem: 0.5 }).go(1.6).gap(11, 5).go(9).check(-5).put('spring', 0, 0, { to: 16, up: 6, coins: 7 }).go(1.6).gap(11, 3).go(9).check(-5);
    b.go(40, { kind: 'pipe', turn: 260, dz: -14 }).coins(-37, 18, { gap: 2.1, wave: 2 }).go(7).check(-4);
    float(9, 5); b.go(8); jump(b, 10, { n: 9 }).go(10);
    end(b, [...brickWall(6, 7), ...shiftAll(brickWall(6, 5), 0, 2.4)], { w: 8 });
  } },
  { id: 'space5', world: 15, theme: 'space', name: 'Rocket Launch', em: '🚀', about: 'Three, two, one, blast off!', make(b) {
    b.coins(6, 4).go(14).prop('rocket', -3, 8, -3, { land: 2.5, k: 2 }).put('cannon', 0, 0, { to: 40, coins: 10, T: 2.4 }).go(1.5).gap(36, 6).go(13, { w: 7 }).check(-7).go(5, { w: 5 });
    b.put('hoop', 13, 0, { h: 2.6, r: 1.8 }); jump(b, 12, { n: 10 }).go(10).check(-7).go(20, { turn: 100, rail: 'l' }).coins(-18, 9).go(3);
    b.put('turn', 3.3, 0, { r: 3, rate: 50 }).coins(3.3, 6, { ring: 2 }).gap(6.6).put('mover', 1.7, 0, { to: [0, 6, 2], P: 5 }).gap(9.5, 2).go(7).check(-5);
    nook(b, -2, 2.3, 1);
    b.go(30, { kind: 'tube', turn: -160, dz: 6, speed: 16 }).coins(-27, 12, { gap: 2.2, h: 1.1 }).go(8).check(-5).put('hammer', 5, 0, { skin: 'ball' }).put('stomper', 11, 0).go(15).coins(-7, 2).gem(-13, -2.05);
    b.put('cannon', 1, 0, { to: 46, coins: 12, T: 2.8, gem: 0.5 }).go(2.5).gap(40, -3).go(14, { w: 8 }).check(-8).go(5, { w: 5 });
    b.go(20, { roll: 360, surf: 'magnet', w: 4, rail: 'lr' }).coins(-18, 9).go(8, { w: 5 });
    end(b, [...tower(9, 8), ...shiftAll(pins(4), 0, 4)], { w: 8, more: 14 });
  } },
  { id: 'space6', world: 15, theme: 'space', name: 'Galaxy Run', em: '🌌', about: 'The longest road in the sky', make(b) {
    b.coins(6, 4).go(13).gap(3.5, -1).disc(2.8).gap(3.5, -1).disc(2.8).coins(-15, 7, { gap: 2.2, h: 1.1 }).gap(3, -0.8).go(8).check(-5).go(16, { roll: 180, surf: 'magnet' }).go(26, { surf: 'magnet' }).put('hammer', -20, 0).put('hammer', -12, 0, { ph: 0.5 }).coins(-24, 12, { gap: 1.9 }).go(16, { roll: 180, surf: 'magnet' }).go(7).check(-4);
    b.put('boulders', 0, 0, { run: 30, skin: 'rock', lanes: [-1, 1, 0], P: 2, v: 6 }).coins(3, 7, { x: 1.6, x2: -1.6, gap: 3.4 }).go(31, { dz: 3 }).check(0.5).go(4).gem(-2, -2);
    b.go(4, { surf: 'boost' }).coins(1, 15, { gap: 1.9, h: 0.6 }).go(30, { loop: 1, shift: 6, surf: 'magnet', w: 4, rail: 'lr' }).go(8, { w: 5 }).check(-5);
    jump(b, 13, { n: 11, dz: -1 }).go(12).check(-8);
    detour(b, 0, -1, (q) => q.gap(3.5, -0.8).disc(1.8).gap(3, -0.7).go(4).gem(-2, 0));
    b.put('spinner', 9, 0, { len: 2.3, rate: 85 }).put('jaws', 17, 0).go(28).coins(-23, 10, { gap: 2 }).check(0).go(2);
    b.put('cannon', 0, 0, { to: 42, coins: 11, T: 2.5 }).go(1.5).gap(37, 8).go(14, { w: 8 }).check(-8).go(5, { w: 5 }).go(36, { kind: 'tube', turn: 220, dz: -9, speed: 17 }).coins(-33, 14, { gap: 2.2, h: 1.1 }).go(8).check(-5);
    b.go(18, { kind: 'wire', turn: -60 }).coins(-16, 9).go(6).check(-3).put('tiles', 0, 0, { n: 5, wait: 0.5 }).gap(12.8).go(6).gem(-1, 2.05).check(-3);
    b.go(42, { roll: 720, surf: 'magnet', w: 4, rail: 'lr' }).coins(-40, 19, { gap: 2.1 }).go(8, { w: 5 });
    end(b, [0, 1, 2].flatMap((j) => shiftAll(pyramid(4), 0, j * 5)), { w: 9, more: 20 });
  } },

  /* ==================== 🦕 Dino Valley ==================== */
  { id: 'dino1', world: 16, theme: 'dino', name: 'One, Two, Three', em: '🔢', about: 'Roll over the numbers', tip: 'Roll over the numbers!', make(b) {
    b.look({ rail: 'lr' }).coins(5, 4).go(12); for (let i = 1; i <= 5; i++) b.put('number', i * 4.6 - 1, 0, { n: i });
    b.go(26).prop('longneck', -10, 10, -2.5, { land: 4, k: 1.6 }).prop('threehorn', -18, -10, -2.5, { land: 3.5, k: 1.4 }).go(18, { turn: 60 }).coins(-16, 8).check(0.5).go(5).put('bricks', 5, 0, { list: brickWall(4, 1).map((q, i) => ({ ...q, n: i + 1 })) }).go(12);
    b.go(22, { turn: -90, dz: 2 }).coins(-20, 10).check(1).gem(-9, 1.6); for (let i = 6; i <= 10; i++) b.put('number', (i - 5) * 4.6, (i % 2 ? 0.8 : -0.8), { n: i });
    b.go(28).gem(-1, -1.6).go(16, { kind: 'pipe', turn: 40, dz: -3 }).coins(-15, 8, { wave: 1.2 }).go(6).gem(-1, 0, 0.9);
    end(b, eggs(pins(4)), { w: 6.5, at: 6 });
  } },
  { id: 'dino2', world: 16, theme: 'dino', name: 'Block Smash', em: '🧱', about: 'Smash and count to ten', tip: 'Smash the blocks!', make(b) {
    const wall = (from, w, x = 0) => brickWall(w, 1).map((q, i) => ({ ...q, x: q.x + x, n: from + i }));
    b.look({ rail: 'lr' }).coins(5, 4).go(13).put('bricks', 0, 0, { list: wall(1, 1) }).go(8).put('bricks', 0, 0, { list: wall(1, 2) }).go(8).put('bricks', 0, 0, { list: wall(1, 3) }).go(8).check(0).go(18, { turn: -70 }).coins(-16, 8).gem(-8, -1.7);
    b.go(5).put('bricks', 4, 0, { list: pyramid(3) }).go(12).check(0).go(20, { turn: 80, dz: 3 }).coins(-18, 9).go(4).put('boost', 1.5, 0).go(6).put('bricks', 6, 0, { list: tower(7, 5) }).go(16).gem(-1, 1.6).check(-2);
    b.go(24, { kind: 'pipe', dz: -5, turn: -60 }).coins(-22, 12, { wave: 1.5 }).go(6).put('bricks', 4, 0, { list: pins(3) }).go(14).gem(-5, -1.7);
    end(b, [...wall(1, 5), ...wall(6, 5).map((q) => ({ ...q, z: 0.9 }))], { w: 6.5 });
  } },
  { id: 'dino3', world: 16, theme: 'dino', name: 'The Long Slide', em: '🛝', about: 'Wheeee!', make(b) {
    b.look({ rail: 'lr' }).coins(5, 5).go(14).go(36, { kind: 'tube', turn: 220, dz: -9, speed: 11 }).coins(-33, 15, { gap: 2.1, h: 1.1 }).go(10).check(-6);
    b.go(34, { kind: 'pipe', turn: -160, dz: -8 }).coins(-32, 16, { wave: 1.6, gap: 2 }).gem(-12, 1.9).go(9).check(-5).put('number', 2, 0, { n: 1 }).put('number', 6.5, 0, { n: 2 }).put('number', 11, 0, { n: 3 }).go(16);
    b.go(44, { kind: 'tube', turn: -320, dz: -12, speed: 13 }).coins(-41, 19, { gap: 2.1, h: 1.1 }).gem(-20, 0, 1.2).go(10).check(-6).go(26, { kind: 'pipe', turn: 90, dz: -5 }).coins(-24, 12, { wave: 1.6, gap: 2 }).go(8).gem(-2, -1.6);
    end(b, tower(8, 5));
  } },
  { id: 'dino4', world: 16, theme: 'dino', mood: 'dusk', name: 'Volcano Hop', em: '🌋', about: 'Boing over the volcanoes', tip: 'Roll onto the big round button, and boing!', make(b) {
    b.look({ rail: 'lr' }).coins(5, 4).go(13).put('spring', 0, 0, { to: 14, up: 5, coins: 6 }).go(1.6).prop('volcano', 5, 0, -9, { k: 1.5, land: 4 }).gap(9, 1).go(11).check(-7).go(16, { turn: 60 }).coins(-14, 7).go(3);
    b.put('spring', 0, 0, { to: 15, up: 6, coins: 7, gem: 0.5 }).go(1.6).prop('volcano', 5, 0, -9, { k: 1.6, land: 4.5 }).gap(10, 2).go(11).check(-7).put('number', 2, 0, { n: 4 }).put('number', 6.5, 0, { n: 5 }).put('number', 11, 0, { n: 6 }).go(15).go(16, { turn: -80 }).coins(-14, 7).gem(-7, -1.7).go(3);
    b.put('cannon', 0, 0, { to: 30, coins: 9 }).go(1.5).prop('volcano', 13, 0, -11, { k: 2.2, land: 6 }).gap(24, 3).go(14, { w: 6.5 }).check(-8).go(5, { w: 5 });
    b.put('slider', 5, 0, { P: 5 }).go(12).coins(-4, 3).gem(-2, 1.7);
    end(b, eggs(pins(4)), { w: 6.5, at: 6 });
  } },
  { id: 'dino5', world: 16, theme: 'dino', name: 'Which Number?', em: '❓', about: 'Go through the right gate', make(b) {
    const ask = (opts, ok, seed) => b.go(5, { w: 8.4 }).put('choice', 7, 0, { opts, ok }).go(11, { w: 8.4 }).go(5, { w: 5 }).check(-4);
    b.look({ rail: 'lr' }).coins(5, 4).go(12); ask([1, 2, 3], 1); b.go(16, { turn: 50 }).coins(-14, 7); ask([5, 3, 4], 0); b.go(16, { turn: -60, dz: 2 }).coins(-14, 7).gem(-7, 1.7); ask([2, 6, 4], 1); b.go(18, { kind: 'pipe', dz: -3 }).coins(-16, 8, { wave: 1.4 }).go(4);
    ask([7, 9, 8], 2); b.go(14, { turn: 60 }).coins(-12, 6).gem(-6, -1.7); ask([6, 9, 7], 1); b.go(14, { turn: -50 }).coins(-12, 6); ask([10, 8, 5], 0); b.go(6).gem(-2, 0);
    end(b, brickWall(5, 2).map((q, i) => ({ ...q, n: i + 1 })));
  } },
  { id: 'dino6', world: 16, theme: 'dino', mood: 'dawn', name: 'Dino Parade', em: '🦖', about: 'Topple, tip and tumble', make(b) {
    b.look({ rail: 'lr' }).coins(5, 4).go(13).put('dominoes', 0, 0, { n: 5 }).gap(11.6).go(8).check(-5).coins(-4, 3).prop('longneck', 4, 11, -2, { land: 4.5, k: 1.8 }).prop('plateback', 10, -10, -2, { land: 4, k: 1.6 }).go(18, { turn: 60 }).coins(-16, 8).go(3);
    b.put('tilt', 3.3, 0, { max: 10 }).gap(6.6).go(8).check(-5).put('mover', 1.7, 0, { to: [0, 7, 0], P: 7, hx: 2.2, hy: 1.7 }).gap(10.5).go(8).check(-5).gem(-2, 1.7);
    b.put('dominoes', 0, 0, { n: 10, each: 2.2 }).coins(2, 8, { gap: 2.4 }).gap(22.1).go(8).check(-5).go(24, { kind: 'pipe', turn: -120, dz: -4 }).coins(-22, 11, { wave: 1.6, gap: 2 }).gem(-12, -1.9).go(6);
    b.put('turn', 3.6, 0, { r: 3.4, rate: 25 }).gap(7.2).go(6).check(-3).put('hammer', 6, 0, { P: 5, skin: 'ball' }).go(14).coins(-12, 6).gem(-1, -1.7);
    end(b, [...pyramid(3), ...shiftAll(eggs(pins(3)), 0, 3.4)], { w: 6.5 });
  } },
];
for (const l of LEVELS3) { l.medals = TIMES[l.id] || null; l.d3 = true; }
export const level3 = (id) => LEVELS3.find((l) => l.id === id);
