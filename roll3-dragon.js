/*
 * roll3-dragon.js — Dragon Mountain, the hardest 3D world of Roll Along: six long levels of good timing and a steady
 * hand, over a sea of lava (Dream Sky is the one for thinking). What is only here is in roll3-fire.js: fire, fireballs
 * and rafts; and a baby dragon plays tag (chaser in roll3-things.js). Hard, but never far from the last checkpoint.
 * Laid like the levels in roll3-levels.js.
 */
import { jump, end, detour, nook, recall, clouds, fly, flames, rafts } from './roll3-build.js';
import { brickWall, pyramid, tower, pins, shiftAll } from './roll3-things.js';

/** The baby dragon comes after the ball for `run` of road. */
const tag = (b, run, v = 6.6, o = {}) => b.put('chaser', 2, 0, { run, v, lead: 12, r: 1.9, skin: 'dragon', ...o });
/** A ridge: narrow, with nothing at the sides, from one side to the other. */
const ridge = (b, turns, { len = 9, w = 2.1, dz = 0 } = {}) => { for (const t of turns) b.go(len, { w, turn: t, dz, bank: 0, rail: '' }).coins(-len + 1.5, 3, { gap: 2.4 }); return b; };
/** A castle to smash: towers at the corners and a wall between. */
const keep = (h = 7) => [...shiftAll(tower(6, h, { r: 1 }), -3, 0.4), ...shiftAll(tower(6, h, { r: 1 }), 3, 0.4), ...shiftAll(brickWall(3, 5), 0, 0.6)];

export const DRAGON = [
  { id: 'dragon1', world: 20, theme: 'dragon', name: 'Fire Steps', em: '🔥', about: 'Roll when the fire goes out', tip: 'Wait until the fire goes out, then roll!', make(b) {
    b.coins(6, 4).go(12);
    flames(b, ['aaa', 'bbb'], { P: 3.4, gap: 4.4 }).coins(-4.4, 2).go(18, { turn: 70, w: 3.6 }).coins(-16, 8).go(4, { w: 5 }).check(-3);
    flames(b, ['a.b', 'b.a', 'a.b', 'b.a'], { before: 4.5 }).coins(-14, 7, { gap: 2 }).check(-1);
    jump(b, 8, { n: 7 }).go(9).check(-6).go(3);
    ridge(b, [35, -50, 40]).go(7, { w: 5 }).check(-4);
    flames(b, ['aba', 'bab', 'aba'], { before: 4, P: 2.8 }); nook(b, -1.4, 2.3, 1);
    b.go(20, { turn: -90, dz: 3, rail: 'r' }).coins(-18, 9).check(0).put('hammer', 7, 0, { P: 2.8 }).put('vent', 10.6, 0, { P: 2.8, ph: 0.2 }).put('hammer', 14.2, 0, { P: 2.8, ph: 0.5 }).go(18).coins(-9, 2).check(0);
    detour(b, 1, -1, (q) => q.put('vent', 3, 0, { P: 2.6 }).put('vent', 7, 0, { P: 2.6, ph: 0.5 }).gem(10, 0).go(12), { w: 2.6 });
    b.go(8).put('spinner', 4, 0, { rate: 75 }).go(8).go(24).coins(-22, 10).check(-1);
    flames(b, ['aaa', 'ccc', 'bbb', 'ddd'], { P: 3.2, gap: 3.8 }).coins(-15, 1, { h: 1 }).gem(-8.7, 0).check(-0.5);
    b.go(24, { turn: 120, dz: -4, rail: 'l' }).coins(-22, 11);
    jump(b, 9, { n: 8 }).go(8);
    end(b, tower(9, 7), { w: 7.5 });
  } },

  { id: 'dragon2', world: 20, theme: 'dragon', mood: 'night', name: 'Lava Rafts', em: '🛶', about: 'Drift across the lava', tip: 'Wait until the raft is right in front of you!', make(b) {
    b.coins(6, 4).go(14);
    rafts(b, 2, { P: 6, hx: 1.7 }).go(8).check(-5.5).go(16, { turn: -60, rail: 'r' }).coins(-14, 7).go(3).check(-1.5);
    rafts(b, 3, { P: 5.4 }).go(9).check(-6.5);
    b.put('tiles', 0, 0, { n: 6, hx: 1.6, wait: 0.5 }).coins(1.4, 6, { gap: 2.5 }).gap(15.4).go(7).check(-5);
    b.go(18, { turn: 80, dz: 3, w: 3.4, rail: 'l' }).coins(-16, 8).go(3, { w: 5 }); nook(b, -1.5, 2.3, 1);
    b.check(0).put('vent', 6, -1.65, { ph: 0 }).put('vent', 6, 0, { ph: 0.33, quiet: true }).put('vent', 6, 1.65, { ph: 0.66, quiet: true }).go(10);
    rafts(b, 3, { P: 5, apart: 0.25 }).go(9).check(-6.5);
    jump(b, 9, { n: 8, gem: 5 }).go(10).check(-7);
    b.put('log', 3.2, 0, { rate: 46, r: 1.4, len: 6.2 }).gap(6.4).go(4).put('turn', 3.1, 0, { r: 2.8, rate: 70 }).gap(6.2).go(4).put('log', 3.2, 0, { rate: -46, r: 1.4, len: 6.2 }).gap(6.4).go(8).check(-5.5);
    b.go(22, { turn: -110, dz: -3, rail: 'r' }).coins(-20, 10).go(4).check(-2.5);
    rafts(b, 4, { P: 4.8, sway: 1.9 }).go(9).check(-6.5).gem(0, 1.9).go(3);
    flames(b, ['a.a', '.b.', 'a.a', '.b.'], { before: 3, P: 2.6 }).coins(-14, 4, { gap: 3.6, x: 0 });
    end(b, [...pyramid(4), ...shiftAll(brickWall(6, 2), 0, 3.4)], { w: 7.5 });
  } },

  { id: 'dragon3', world: 20, theme: 'dragon', mood: 'dusk', name: 'Dragon Tag', em: '🐲', about: 'Can it catch you?', tip: "Don't let the baby dragon catch you!", make(b) {
    b.coins(6, 4).go(13).prop('dragon', 17, -8, -1, { land: 3.2, k: 1.9 }); tag(b, 82, 7.4);
    b.go(20).coins(-16, 7, { wave: 1.3 }).go(20, { turn: 65 }).put('wall', -13, -1.4).put('wall', -6, 1.4).coins(-12, 6, { x: 1, x2: -1 }).go(20, { turn: -75, dz: -3, w: 3 }).coins(-18, 9).put('bumper', 6, 0).put('bumper', 11, -1.5).put('bumper', 11, 1.5).go(18, { w: 5 }).go(8).check(1);
    b.go(8); nook(b, -2.5, -2.3, -1);
    flames(b, ['aaa', 'bbb', 'aaa'], { before: 3, P: 3, gap: 4 }).go(4).check(-1);
    tag(b, 92, 7.9);
    b.go(14, { w: 2.5 }).coins(-11, 6).go(22, { turn: 130, dz: 3, bank: 4 }).coins(-20, 10).go(5, { w: 5 }); jump(b, 7, { n: 7 });
    b.go(10).put('wall', -2, -1.3, { hx: 1.1 }).put('wall', 3, 1.3, { hx: 1.1 }).go(8).go(20, { turn: -80, dz: -3, w: 2.5, bank: -4 }).coins(-18, 9).go(8, { w: 5 }).check(0);
    b.go(6); detour(b, 0, 1, (q) => q.go(5, { w: 1.9 }).go(6, { w: 1.9 }).gem(-2, 0));
    b.put('hammer', 7, 0, { P: 2.6, skin: 'ball' }).put('hammer', 13, 0, { P: 2.6, ph: 0.35, skin: 'ball' }).go(30).coins(-27, 6, { gap: 3 }).check(-3);
    tag(b, 96, 8.2);
    b.go(12).coins(-8, 5).put('tiles', 0, 0, { n: 5 }).gap(12.8).go(8).go(24, { surf: 'ice', turn: -120, dz: -5, bank: 16, rail: 'lr' }).coins(-22, 11).go(6); b.gem(-2, 1.9);
    jump(b, 8, { n: 7 }).go(9).put('bumper', 3, -1.3).put('bumper', 7, 1.3).go(11).coins(-9, 5, { x: 1, x2: -1 }).go(8).check(1).go(4);
    end(b, keep(6), { w: 9.5 });
  } },

  { id: 'dragon4', world: 20, theme: 'dragon', name: 'Fireball Rain', em: '☄️', about: 'Look where they land!', tip: 'Stay away from the red rings!', make(b) {
    b.coins(6, 4).go(13).check(-1).go(4, { w: 6 }).put('rain', 1, 0, { run: 22, n: 8, P: 4 }).go(24, { w: 6 }).coins(-22, 10, { wave: 1.6, gap: 2.2 }).go(5, { w: 5 }).check(-2);
    b.go(18, { turn: 80, rail: 'l' }).coins(-16, 8).go(3);
    ridge(b, [-40, 55, -40], { w: 2.1 }).go(6, { w: 5 }).check(-3);
    b.go(4).put('rain', 0, 0, { run: 24, n: 10, P: 3.8 }).put('spinner', 12, 0, { rate: 55, len: 2.1 }).go(25).coins(-23, 3).coins(-7, 3).check(-0.5);
    jump(b, 9, { n: 8 }).go(10).check(-7).go(22, { turn: -100, dz: 4, rail: 'r' }).coins(-20, 10); nook(b, -1.5, -2.3, -1);
    b.go(4).check(-2); clouds(b, 4, { xs: [0, 1.2, 0, -1.2], each: 4 }).go(9).check(-6.5);
    b.go(3, { w: 6 }).put('rain', 0, 0, { run: 26, n: 12, P: 3.8 }).put('wall', 6, -1.9, { hx: 0.9 }).put('wall', 13, 1.9, { hx: 0.9 }).put('wall', 20, -1.9, { hx: 0.9 }).go(27, { w: 6 }).coins(-23, 5, { gap: 1.8, x: 1 }).gem(-8, 2.2).go(4, { w: 5 }).check(-1.5);
    b.go(26, { kind: 'pipe', turn: 110, dz: -4 }).coins(-24, 11, { wave: 1.3, gap: 2 }).go(6).check(-3);
    rafts(b, 2, { P: 5.4 }).go(8).check(-5.5).go(2);
    detour(b, 0, 1, (q) => q.put('rain', 0, 0, { run: 11, n: 4, P: 3.4, lanes: 1 }).go(11).gem(-1, 0), { w: 2.6 });
    b.put('rain', 2, 0, { run: 26, n: 10, P: 3.6 }).go(31).coins(-28, 12).check(-1);
    flames(b, ['aba', 'bab'], { before: 6, P: 2.8 });
    end(b, [...tower(8, 7), ...shiftAll(pins(4), 0, 3.6)], { w: 7.5, more: 14 });
  } },

  { id: 'dragon5', world: 20, theme: 'dragon', mood: 'dawn', name: 'Crystal Ridge', em: '💎', about: 'Steady! No rails up here', tip: 'Slow and steady!', make(b) {
    b.coins(6, 4).go(12).check(0);
    ridge(b, [45, -60, 60, -45], { w: 2 }).go(6, { w: 5 }).check(-3);
    b.go(12, { kind: 'wire' }).coins(-10, 5).go(6).check(-3);
    ridge(b, [50, -50], { w: 1.8, dz: 1 }).put('vent', -14, 0, { P: 3, r: 0.55 }).go(7, { w: 5 }).check(-4); nook(b, -2, 2.3, 1);
    b.go(4, { surf: 'boost' }).go(26, { roll: 360, surf: 'magnet', w: 4, rail: 'lr' }).coins(-24, 12).go(7, { w: 5 }).check(-4);
    jump(b, 8, { n: 7 }).go(9).check(-6);
    b.go(3, { w: 1.9 }).put('pusher', 4, 0, { P: 3, go: 2.2 }).put('pusher', 9.5, 0, { side: -1, ph: 0.5, P: 3, go: 2.2 }).go(14, { w: 1.9 }).coins(-12, 3, { gap: 5 }).go(6, { w: 5 }).check(-3);
    b.go(24, { turn: -140, dz: 4, w: 2.4, bank: 0 }).coins(-22, 11).go(6, { w: 5 }).check(-3);
    b.put('tilt', 3.3, 0, { side: true, hx: 1.7 }).gap(6.6).go(3, { w: 3.6 }).put('swing', 3.3, 0, { ph: 0.4, across: true, hy: 3 }).gap(6.6).go(8, { w: 5 }).check(-5); b.gem(0, 1.9);
    b.go(12, { kind: 'wire' }).coins(-10, 5).go(5, { w: 2.6 }).go(20, { turn: 60, w: 2.2, bank: 0 }).coins(-17, 8).go(7, { w: 5 }).check(-4);
    ridge(b, [-50, 50, -50, 50], { w: 2 }); b.gem(-18, 0).go(7, { w: 5 }).check(-4);
    b.go(4, { surf: 'boost' }).coins(1, 15, { gap: 1.9, h: 0.6 }).go(30, { loop: 1, shift: 6, surf: 'magnet', w: 3.6, rail: 'lr' }).go(8, { w: 5 });
    end(b, pyramid(5), { w: 8 });
  } },

  { id: 'dragon6', world: 20, theme: 'dragon', mood: 'night', name: "Dragon's Castle", em: '🏰', about: 'Everything, and the baby dragon too', tip: 'The very last road. Good luck!', make(b) {
    b.coins(6, 4).go(13);
    flames(b, ['aaa', 'ccc', 'bbb'], { before: 4, P: 3, gap: 3.8 }).check(-0.5).go(20, { turn: 90, dz: 3, rail: 'l' }).coins(-18, 9).go(3).check(-1.5);
    rafts(b, 3, { P: 5, apart: 0.25 }).go(9).check(-6.5); nook(b, -3, -2.3, -1);
    b.go(2, { w: 6 }).put('rain', 1, 0, { run: 24, n: 10, P: 3.6 }).put('hammer', 13, 0, { P: 3 }).go(26, { w: 6 }).coins(-24, 10, { wave: -1.5, gap: 2.2 }).go(5, { w: 5 }).check(-2);
    ridge(b, [50, -60, 50], { w: 1.9 }).go(6, { w: 5 }).check(-3);
    fly(b, [[30, { turn: -80, dz: 5 }], [56, { turn: -200, dz: 12 }], [26, { turn: 50, dz: -3 }]], [[13], [23, 2, 0.6], [33, -2, 0, 'pop'], [43, -2.2, 1], [54, 2.4, 0], [64, 3, 1.5, 'gem'], [75, 0, 1], [86, -2, 0, 'pop'], [98]]).check(-8);
    b.put('windmill', 4, 0, { rate: 65 }).put('vent', 11, -1.65, { P: 2.6 }).put('vent', 11, 0, { P: 2.6, ph: 0.5, quiet: true }).put('vent', 11, 1.65, { P: 2.6, quiet: true }).go(16).coins(-3, 2).check(-1);
    tag(b, 100, 6.9);
    b.go(16).coins(-12, 6).go(22, { turn: 110, dz: -3, rail: 'l' }).coins(-20, 10).put('tiles', 0, 0, { n: 5 }).gap(12.8).go(8); jump(b, 8, { n: 7 }).go(10).put('bumper', 2, 0).put('wall', 7, -1.5).go(10).go(18, { turn: -70, rail: 'r' }).coins(-16, 8).go(6).check(0);
    b.go(5); recall(b, [1, 1, 2, 2, 1, 0, 0], { size: 2.2, each: 0.34 }).go(8).check(-5.5);
    rafts(b, 2, { P: 4.8 }).go(5).put('turn', 3.1, 0, { r: 2.8, rate: -75, teeth: 12 }).gap(6.2).go(8).check(-5.5);
    b.go(4, { surf: 'boost' }).coins(1, 15, { gap: 1.9, h: 0.6 }).go(30, { loop: 1, shift: -6, surf: 'magnet', w: 4, rail: 'lr' }).go(8, { w: 5 }).check(-5);
    detour(b, -2, 1, (q) => q.go(4, { w: 1.9 }).put('vent', 2, 0, { P: 2.8, r: 0.5 }).go(8, { w: 1.9 }).gem(-1, 0), { w: 2.2 });
    b.put('stomper', 8, 0, { P: 3 }).put('stomper', 16, 0, { P: 3, ph: 0.5 }).go(36).coins(-33, 3).coins(-15, 7).check(-3);
    flames(b, ['aba', 'bab', 'aba', 'bab'], { before: 5, P: 2.6 });
    b.prop('castle', 10, 15, -3, { land: 5.5, k: 2.6 }).prop('castle', 16, -16, -3, { land: 5.5, k: 2.6 }).prop('dragon', 4, 9, -1.5, { land: 3.5, k: 1.7 });
    end(b, [...keep(8), ...shiftAll(keep(6), 0, 4.6)], { w: 9.5, more: 18 });
  } },
];
