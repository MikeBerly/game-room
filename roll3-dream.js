/*
 * roll3-dream.js — Dream Sky, the seventh 3D world of Roll Along: six long levels that take some thinking as well as
 * steering (see roll3-tricks.js). The road is a xylophone: the ball plays a tune on it as it rolls (tune: see
 * roll3-sound.js). Laid like the levels in roll3-levels.js.
 */
import { jump, end, detour, nook, recall, clouds, colours, maze, fly } from './roll3-build.js';
import { brickWall, pyramid, tower, pins, shiftAll } from './roll3-things.js';

/** A castle to smash: two towers with a wall between them. */
const castle = (h = 7) => [...shiftAll(tower(6, h, { r: 1 }), -2.9, 0.4), ...shiftAll(tower(6, h, { r: 1 }), 2.9, 0.4), ...shiftAll(brickWall(3, 4), 0, 0.6)];
const arch = (b, ahead, k = 1.35) => b.prop('rainbow', ahead, 0, 0, { k });

export const DREAM = [
  { id: 'dream1', world: 19, theme: 'dream', tune: 'twinkle', name: 'Music Road', em: '🎵', about: 'Your ball plays the song', tip: 'Listen! Your ball plays the music!', make(b) {
    b.coins(6, 5).go(16); arch(b, 0); b.go(24, { turn: 70, rail: 'l' }).coins(-22, 11, { gap: 2, wave: 1.2 }).go(10).check(-6);
    clouds(b, 4, { each: 4.6 }).coins(-12.6, 4, { gap: 3.5, h: 1 }).go(8).check(-6);
    b.put('bumper', 2, 0).put('bumper', 6, -1.4).put('bumper', 6, 1.4).put('bumper', 10, 0).go(13, { rail: 'lr' });
    recall(b.go(5).check(-3), [1, 1, 2, 2, 1]).go(8).check(-6); nook(b, -4, 2.3, 1);
    jump(b, 9, { n: 8 }).go(10).check(-7).go(26, { turn: -130, dz: 3, rail: 'lr' }).coins(-24, 12).go(4).check(-2);
    b.put('spring', 0, 0, { to: 13, up: 5, coins: 6 }).go(1.6).gap(9, 3).go(11).check(-7).put('spring', 0, 0, { to: 13, up: 6, coins: 6, gem: 0.55 }).go(1.6).gap(9, 3).go(10).check(-6);
    b.put('windmill', 5, 0).put('spinner', 13, 0, { len: 2.3, rate: 70 }).go(18).coins(-15, 6, { gap: 2.4 }).check(-1);
    clouds(b, 6, { xs: [0, -1.3, 0, 1.3, 0, -1.3], each: 4.2 }).gem(-6.9, 1.3, 1.1).go(8).check(-6);
    b.go(34, { kind: 'pipe', turn: 100, dz: -5 }).coins(-32, 15, { wave: 1.3, gap: 2 }).go(6, { w: 5 }).check(-3);
    b.go(4, { surf: 'boost' }).coins(1, 15, { gap: 1.9, h: 0.6 }).go(30, { loop: 1, shift: 6, surf: 'magnet', w: 4, rail: 'lr' }).go(8, { w: 5 });
    end(b, pyramid(4), { w: 7.5 });
  } },

  { id: 'dream2', world: 19, theme: 'dream', tune: 'row', name: 'Paint Splash', em: '🎨', about: 'Mix colours to open the gates', tip: 'Roll through the paint to open the gates!', make(b) {
    b.coins(6, 4).go(13);
    colours(b, 'blue', [['red', 'blue']]).check(-2.4).go(20, { turn: 80, rail: 'l' }).coins(-18, 9).check(0);
    colours(b, 'orange', [['red', 'blue', 'yellow'], ['blue', 'yellow', 'red']], { hint: true }).check(-2.4);
    b.put('hammer', 4, 0, { P: 3.2 }).put('hammer', 12, 0, { P: 3.2, ph: 0.5, skin: 'lolly' }).go(18).coins(-16, 7, { gap: 2.2 }).gem(-10, 2.05).go(22, { turn: -100, dz: 3, rail: 'r' }).coins(-20, 10).go(3).check(-1);
    // red first, and then the road with the right colour (its puddle covers all of the road: nobody rolls past it)
    b.put('paint', 4, 0, { c: 'red', r: 1.1 }).go(14);
    detour(b, 0, -1, (q) => q.go(5, { rail: 'lr' }).put('paint', 0, 0, { c: 'yellow', r: 1.5 }).go(5, { rail: 'lr' }).gem(-1.5, 0), { w: 3 });
    detour(b, 0, 1, (q) => q.go(5, { rail: 'lr' }).put('paint', 0, 0, { c: 'blue', r: 1.5 }).go(5, { rail: 'lr' }), { w: 3 });
    b.go(30).put('paint', -18, 0, { c: 'yellow', r: 1.1 }).coins(-12, 5, { gap: 1.8 }).put('gate', 3, 0, { want: 'purple', ask: 42, redo: 47 }).go(8, { rail: 'lr' }).check(-2.4);
    jump(b, 9, { n: 8 }).go(10).check(-7).go(18, { turn: 70, rail: 'l' }).coins(-16, 8).go(3).check(-1);
    // one pick for every gate: a third colour starts again
    colours(b, 'yellow', [['red', 'yellow', 'blue']]); colours(b, 'green', [['yellow', 'red', 'blue']], { ask: 16 }); colours(b, 'red', [['blue', 'yellow', 'red']], { ask: 16 }); colours(b, 'purple', [['blue', 'red', 'yellow']], { ask: 16 }).check(-2.4);
    b.go(20, { turn: -80, rail: 'r' }).coins(-18, 9).put('stomper', 5, 0).put('stomper', 11, 0, { ph: 0.5 }).go(15).check(-1);
    b.put('slider', 6, 0); colours(b, 'green', [['blue', 'red', 'yellow'], ['red', 'yellow', 'blue']]).go(8); nook(b, -4, -2.3, -1);
    end(b, brickWall(7, 6), { w: 7.5 });
  } },

  { id: 'dream3', world: 19, theme: 'dream', tune: 'joy', name: 'Cloud Wings', em: '☁️', about: 'Fly through the rings', tip: 'Roll into the wings and fly!', make(b) {
    b.coins(6, 4).go(14);
    fly(b, [[50, { dz: 4 }]], [[12], [21, 1.8, 0.5], [30, -1.8, 1], [40]]).check(-8);
    b.put('windmill', 4, 0).put('hammer', 11, 0).go(16).coins(-14, 6, { gap: 2.2 }).check(-1);
    clouds(b, 5, { xs: [0, 1.3, 0, -1.3, 0], each: 4.2 }).coins(-16, 5, { gap: 3.5, h: 1 }).go(9).check(-6);
    fly(b, [[34, { turn: 90, dz: 6 }], [40, { turn: 70, dz: 8 }], [30, { turn: -80, dz: -4 }]], [[13], [23, 2], [33, 2.6, 1, 'pop'], [42, -2, 1], [52, -2.6, 0, 'pop'], [61, 0, 1.4], [70, 3, 1.6, 'gem'], [80, 1.6, 0], [92]]).check(-8);
    b.put('fan', 6, 0).go(12).coins(-9, 4).put('turn', 3.3, 0, { r: 3, rate: 55 }).gap(6.6).go(5).check(-3);
    b.put('log', 3.2, 0, { rate: 40, r: 1.5, len: 6.2 }).gap(6.4).go(4).put('log', 3.2, 0, { rate: -40, r: 1.5, len: 6.2 }).gap(6.4).go(9).check(-7); nook(b, -3, -2.3, -1);
    jump(b, 9, { n: 8 }).go(10).check(-7);
    fly(b, [[24, { dz: 3 }], [96, { turn: 420, dz: -26 }], [16, {}]], [[14], [26, 0, 1], [38, 2.4], [48, -2.2, 0.6], [58, 2.6, 0, 'pop'], [68, 2, 1], [78, -2.4, -0.4], [88, -3, 1.2, 'gem'], [98, 1.8], [109, -1, 0.8, 'pop'], [120]]).check(-8);
    b.go(18, { turn: 60, rail: 'l' }).coins(-16, 8);
    end(b, [...tower(8, 6), ...shiftAll(pins(4), 0, 4)], { w: 7.5, more: 14 });
  } },

  { id: 'dream4', world: 19, theme: 'dream', mood: 'night', tune: 'king', name: 'Moonlight Maze', em: '🌙', about: 'Find the key, find the way', tip: 'Find your way through the maze!', make(b) {
    b.coins(6, 4).go(13).check(-1);
    maze(b, ['#####.#', '#.....#', '#.###.#', '#ooo#.#', '#.#.#.#', '#g#.#.#', '###.###']).check(-5);
    b.go(18, { turn: 80, rail: 'l' }).coins(-16, 8).put('spinner', 6, 0, { len: 2.3, rate: 80 }).put('jaws', 13, 0).go(18).check(-1);
    maze(b, ['#######.#', '#.....#.#', '#.###.#.#', '#.#.....#', '#.#####.#', '#...#...#', '#.#.#.###', '#o#.#..k#', '###.#####'], { id: 'm1' }).check(-5);
    b.put('tiles', 0, 0, { n: 5 }).gap(12.8).go(7).check(-5).go(24, { turn: -110, dz: 4, rail: 'r' }).coins(-22, 11);
    jump(b, 9, { n: 8 }).go(10).check(-7);
    b.put('boulders', 0, 0, { run: 28, skin: 'rock', lanes: [-1, 1, 0], P: 2, v: 6 }).coins(3, 7, { x: 1.6, x2: -1.6, gap: 3.4 }).go(29).check(0.5).go(4).gem(-2, -2);
    maze(b, ['#.#########', '#.#.......#', '#.#.#.###.#', '#...#...#.#', '#.#####.###', '#...#o#...#', '###.#.###.#', '#k#.....#.#', '#.###.###.#', '#.....#g..#', '#######.###'], { id: 'm2' }).check(-5);
    b.go(20, { turn: 70, dz: -3, rail: 'l' }).coins(-18, 9);
    end(b, castle(6), { w: 9.5 });
  } },

  { id: 'dream5', world: 19, theme: 'dream', mood: 'dawn', tune: 'elise', name: 'Remember the Way', em: '💡', about: 'Watch the lights, then go', tip: 'Watch which tiles light up. The others are not real!', make(b) {
    b.coins(6, 6).go(19);
    recall(b, [1, 1, 0, 0, 1]).go(8).check(-6).go(16, { turn: 60, rail: 'l' }).coins(-14, 7).go(5).check(-3);
    recall(b, [0, 1, 1, 2, 2, 1, 1]).go(8).check(-6);
    b.put('pusher', 3, 0).put('pusher', 9, 0, { side: -1, ph: 0.5 }).go(13).coins(-11, 4, { gap: 2.4 }).check(-1).go(24, { turn: -120, dz: 3, rail: 'r' }).coins(-22, 11).go(4).check(-2);
    recall(b, [3, 3, 2, 1, 1, 0, 0, 1], { cols: 4, size: 2.2, each: 0.36 }).go(8).check(-6); nook(b, -4, 2.3, 1);
    jump(b, 9, { n: 8, gem: 5 }).go(10).check(-7);
    clouds(b, 7, { xs: [0, 1.3, 0, -1.3, 0, 1.3, 0], each: 3.8 }).go(8).check(-6);
    b.put('choice', 9, 0, { opts: [4, 5, 6], ok: 1, sum: [2, 3], gap: 2 }).go(13, { w: 6 }).go(5, { w: 5 }).coins(-15, 4).check(-1);
    recall(b, [2, 2, 3, 3, 1, 1, 0, 0, 1], { cols: 4, each: 0.34 }).go(8).check(-6);
    b.go(28, { kind: 'pipe', turn: 90, dz: -4 }).coins(-26, 12, { wave: 1.3, gap: 2 }).gem(-3, -1.4).go(6, { w: 5 }).check(-3);
    b.put('choice', 9, 0, { opts: [9, 7, 8], ok: 2, sum: [4, 4], gap: 2 }).go(13, { w: 6 }).go(4, { w: 5 });
    end(b, [...pyramid(3), ...shiftAll(brickWall(7, 3), 0, 3)], { w: 8 });
  } },

  { id: 'dream6', world: 19, theme: 'dream', mood: 'dusk', tune: 'cancan', name: 'Dream Castle', em: '🏰', about: 'All the tricks, one big road', make(b) {
    b.coins(6, 4).go(13);
    fly(b, [[44, { turn: 60, dz: 8 }]], [[12], [21, -1.8, 0.6], [30, 1.8, 1], [38]]).check(-8);
    b.put('turn', 3.3, 0, { r: 2.9, teeth: 14, rate: 60 }).gap(6.6).go(5).check(-3);
    colours(b, 'green', [['red', 'blue', 'yellow'], ['yellow', 'red', 'blue']]).check(-2.4).go(20, { turn: -90, dz: 2, rail: 'r' }).coins(-18, 9).check(0);
    b.put('hammer', 6.5, 0).put('spinner', 13, 0, { len: 2.3, rate: 80 }).put('hammer', 19.5, 0, { ph: 0.5, skin: 'ball' }).go(24, { w: 6 }).coins(-20, 7, { gap: 2.6 }).check(-1); nook(b, -4, 2.3, 1);
    maze(b, ['#######.#', '#.......#', '#.#####.#', '#.....#g#', '#.###.###', '#.#k#...#', '#.#.###.#', '#...#...#', '#####.###'], { id: 'c1' }).check(-5);
    b.put('cannon', 0, 0, { to: 38, coins: 10 }).go(1.5).gap(33, 7).go(13, { w: 8 }).check(-6).go(5, { w: 5 });
    recall(b, [2, 1, 1, 0, 0, 2, 2, 1], { size: 2.2, each: 0.34 }).go(8).check(-6);
    b.go(4, { surf: 'boost' }).coins(1, 15, { gap: 1.9, h: 0.6 }).go(30, { loop: 1, shift: -6, surf: 'magnet', w: 4, rail: 'lr' }).go(6).go(24, { roll: 360, surf: 'magnet', w: 4, rail: 'lr' }).coins(-22, 11).go(8, { w: 5 }).check(-5);
    clouds(b, 6, { xs: [0, -1.3, 1.3, -1.3, 1.3, 0], hx: 1.6, each: 3.8 }).go(8).check(-6);
    b.put('choice', 9, 0, { opts: [7, 10, 8], ok: 1, sum: [5, 5], gap: 2 }).go(13, { w: 6 }).go(5, { w: 5 }).check(-2);
    b.put('paint', 5, 0, { c: 'blue', r: 1.1 }).put('stomper', 9, 0).put('paint', 13, 0, { c: 'red', r: 1.1 }).put('gate', 19, 0, { want: 'purple', ask: 26, redo: 20 }).go(23).coins(-20, 3, { x: 1.6 }).check(-2);
    fly(b, [[30, { turn: -80, dz: 6 }], [70, { turn: -320, dz: 14 }], [26, { turn: 60, dz: -4 }]], [[14], [24, 2, 0.6], [34, -2, 0, 'pop'], [44, -2.2, 1], [55, 2.4, 0], [66, 3, 1.6, 'gem'], [77, 0, 1.2], [88, -2.4, 0, 'pop'], [98, 1.6, 0.8], [110]]).check(-8);
    b.prop('castle', 8, 15, -3, { land: 5.5, k: 2.6 }).prop('castle', 14, -16, -3, { land: 5.5, k: 2.6 });
    end(b, [...castle(8), ...shiftAll(castle(6), 0, 4.6)], { w: 9.5, more: 18 });
  } },
];
