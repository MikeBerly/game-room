/*
 * rescue-tracks.js — the tracks for Rescue Team (rescue.js). They're made like Roll Along's (roll-tracks.js), but the
 * bridges, gates and lifts have no buttons on the road: the helper works them. `ctl` lists what the helper can press,
 * and `gems` are the friends to rescue. In a route, sw: [id, on] is what the helper should do there (for the test).
 */
import { chain, CHUNKS, rect, at } from './roll-tracks.js';

const P = (x, y, o = {}) => ({ x: +x.toFixed(2), y: +y.toFixed(2), ...o });
const box = (x1, x2, y, h) => rect(Math.min(x1, x2), y, Math.abs(x2 - x1), h);
const ctl = (id, kind, x, y) => ({ id, kind, x, y });
const cross = (r, id, o = {}) => ({ r, z: -3, az: 3, sw: id, p: 0.9, ...o }); // a bridge that rises out of the clouds

Object.assign(CHUNKS, {
  hbridge(x, y, o, c) {
    const id = 's' + c.sw, L = o.len || 6;
    return {
      pieces: [rect(x - 2, y, 4, 4), rect(x - 2.5, y + 4 + L, 5, 3)], movers: [cross([x - 1.6, y + 4, 3.2, L], id)], sw: 1,
      ctl: [ctl(id, 'bridge', x, y + 4)], stars: [[x, y + 4 + L / 2]],
      route: [P(x, y + 2.8, { s: 0.5, sw: [id, true], wait: { lift: c.mover, at: 'end' } }), P(x, y + 7 + L)], exit: [x, y + 7 + L],
    };
  },
  // a gate across the road; pressing its button sinks it into the ground
  hgate(x, y, o, c) {
    const id = 's' + c.sw;
    return {
      pieces: [rect(x - 1.8, y, 3.6, 5), rect(x - 1.8, y + 6, 3.6, 5)], movers: [{ r: [x - 1.8, y + 5, 3.6, 1], az: 1.7, sw: id, p: 0.6, flip: true, solid: true }], sw: 1,
      ctl: [ctl(id, 'gate', x, y + 5)], stars: [[x, y + 8.5]],
      route: [P(x, y + 3, { s: 0.5, sw: [id, true], wait: { lift: c.mover, at: 'start' } }), P(x, y + 11)], exit: [x, y + 11],
    };
  },
  hlift(x, y, o, c) {
    const id = 's' + c.sw, h = o.h ?? 2.5;
    return {
      pieces: [rect(x - 2, y, 4, 3), at(rect(x - 2.5, y + 7, 5, 4), h)], movers: [{ r: [x - 2, y + 3, 4, 4], az: h, sw: id, p: 1.6, solid: true }], sw: 1,
      ctl: [ctl(id, 'lift', x, y + 5)], stars: [[x, y + 9, h]], dz: h,
      route: [P(x, y + 1.8, { s: 0.5, sw: [id, false], wait: { lift: c.mover, at: 'start' } }), P(x, y + 5, { s: 0.45, sw: [id, true], wait: { lift: c.mover, at: 'end' } }), P(x, y + 11)],
      exit: [x, y + 11],
    };
  },
  hferry(x, y, o, c) {
    const id = 's' + c.sw, dx = (o.dx || 6) * (o.dir || 1), h = o.h || 0, m = c.mover;
    return {
      pieces: [rect(x - 2, y, 4, 3), at(rect(x + dx - 2.5, y + 7, 5, 4), h)], movers: [{ r: [x - 2, y + 3, 4, 4], ax: dx, az: h, sw: id, p: 2.2, solid: true }], sw: 1,
      ctl: [ctl(id, 'ferry', x + dx / 2, y + 5)], stars: [[x + dx, y + 9, h]], dz: h,
      route: [P(x, y + 1.8, { s: 0.5, sw: [id, false], wait: { lift: m, at: 'start' } }), P(x, y + 5, { s: 0.45, on: m, sw: [id, true], wait: { lift: m, at: 'end' } }), P(x + dx, y + 11)],
      exit: [x + dx, y + 11],
    };
  },
  // two bridges on one button: when one is up the other is down
  hswap(x, y, o, c) {
    const id = 's' + c.sw, m = c.mover;
    return {
      pieces: [rect(x - 2, y, 4, 4), rect(x - 2.2, y + 8, 4.4, 4), rect(x - 2.5, y + 16, 5, 3)], sw: 1,
      movers: [cross([x - 1.6, y + 4, 3.2, 4], id), cross([x - 1.6, y + 12, 3.2, 4], id, { flip: true })],
      ctl: [ctl(id, 'swap', x, y + 8)], stars: [[x, y + 10]],
      route: [P(x, y + 2.8, { s: 0.5, sw: [id, true], wait: { lift: m, at: 'end' } }), P(x, y + 10, { s: 0.5, r: 0.5, sw: [id, true] }), P(x, y + 10, { s: 0.5, sw: [id, false], wait: { lift: m + 1, at: 'end' } }), P(x, y + 19)],
      exit: [x, y + 19],
    };
  },
  // a friend on a little island at the side: the helper makes the bridge
  hside(x, y, o, c) {
    const id = 's' + c.sw, s = o.side || 1, X = (a) => x + s * a, m = c.mover;
    return {
      pieces: [rect(x - 1.8, y, 3.6, 4), rect(x - 1.8, y + 4, 3.6, 3), rect(x - 1.8, y + 7, 3.6, 5), box(X(6), X(10), y + 3.5, 4)],
      movers: [cross([Math.min(X(1.8), X(6)), y + 4, 4.2, 3], id)], sw: 1, ctl: [ctl(id, 'bridge', X(4), y + 5.5)], gems: [[X(8.2), y + 5.5]], stars: [[x, y + 10]],
      route: [P(x, y + 5.5, { s: 0.6, sw: [id, true], wait: { lift: m, at: 'end' } }), P(X(8.2), y + 5.5, { s: 0.6 }), P(x, y + 5.5, { s: 0.6 }), P(x, y + 12)], exit: [x, y + 12],
    };
  },
  // a friend up on a high ledge: the helper sends the lift up and brings it down again
  hledge(x, y, o, c) {
    const id = 's' + c.sw, s = o.side || 1, h = o.h ?? 2.2, X = (a) => x + s * a, m = c.mover;
    return {
      pieces: [rect(x - 1.8, y, 3.6, 4), rect(x - 1.8, y + 4, 3.6, 4), rect(x - 1.8, y + 8, 3.6, 4), at(box(X(5.8), X(9.8), y + 4, 4), h)],
      movers: [{ r: [Math.min(X(1.8), X(5.8)), y + 4, 4, 4], az: h, sw: id, p: 1.6, solid: true }], sw: 1, ctl: [ctl(id, 'lift', X(3.8), y + 6)], gems: [[X(8), y + 6, h]], stars: [[x, y + 10]],
      route: [P(x, y + 6, { s: 0.6, sw: [id, false], wait: { lift: m, at: 'start' } }), P(X(3.8), y + 6, { s: 0.45, sw: [id, true], wait: { lift: m, at: 'end' } }), P(X(8), y + 6, { s: 0.5 }),
        P(X(3.8), y + 6, { s: 0.45, sw: [id, false], wait: { lift: m, at: 'start' } }), P(x, y + 6, { s: 0.6 }), P(x, y + 12)], exit: [x, y + 12],
    };
  },
});

const track = (id, name, em, friends, [top, top2, side, tint], list) => ({ id: 'rt-' + id, world: 0, medals: [0, 0], name, em, friends, top, top2, side, tint, ...chain(list) });
export const RESCUES = [
  track('kittens', 'Kitten Corner', '🐱', [['🐱', 'a kitten'], ['🐈', 'a cat'], ['🐯', 'a tiger cub']], ['#ffb3d1', '#ffc4dc', '#d46b98', '#ffe4ef'],
    [['hbridge'], ['hside'], ['hgate'], ['hside', { side: -1 }], ['hbridge', { len: 8 }], ['hside'], ['straight', { len: 4 }]]),
  track('puppies', 'Puppy Park', '🐶', [['🐶', 'a puppy'], ['🐩', 'a poodle'], ['🦊', 'a fox']], ['#8fd16a', '#a1da80', '#5a9a3c', '#e8f7dd'],
    [['hgate'], ['hside', { side: -1 }], ['sbend'], ['hlift'], ['hside'], ['hbridge'], ['hgate'], ['hside', { side: -1 }], ['drop', { h: 2.5 }]]),
  track('chicks', 'Chick Hill', '🐥', [['🐥', 'a chick'], ['🐔', 'a hen'], ['🦆', 'a duck']], ['#ffd166', '#ffdb85', '#c99a2e', '#fff3d1'],
    [['hledge'], ['hbridge'], ['hlift'], ['hledge', { side: -1 }], ['hgate'], ['zigzag'], ['hlift'], ['hside'], ['ski', { h: 4 }]]),
  track('pond', 'Froggy Pond', '🐸', [['🐸', 'a frog'], ['🐢', 'a turtle'], ['🐟', 'a fish']], ['#5ed0a0', '#79dcb3', '#2f9a6e', '#dcf7ea'],
    [['hferry'], ['hside'], ['hbridge'], ['hferry', { dir: -1 }], ['hledge'], ['hgate'], ['sbend', { dir: -1 }], ['hside', { side: -1 }], ['hferry', { dx: 7 }]]),
  track('farm', 'Muddy Farm', '🐷', [['🐷', 'a piglet'], ['🐮', 'a calf'], ['🐑', 'a lamb']], ['#e0a96d', '#e8b984', '#a8713a', '#f9ebdb'],
    [['mud'], ['hswap'], ['hside'], ['hgate'], ['hgate'], ['hledge', { side: -1 }], ['hswap'], ['bumpers', { v: 0 }], ['hside', { side: -1 }], ['hbridge', { len: 9 }]]),
  track('jungle', 'Jungle Jumble', '🐵', [['🐵', 'a monkey'], ['🦜', 'a parrot'], ['🐨', 'a koala']], ['#4fd1c5', '#6ee0d5', '#2a9d93', '#dcf7f4'],
    [['hlift'], ['hswap'], ['hledge'], ['hferry', { h: 2 }], ['hside', { side: -1 }], ['spring', { gap: 4 }], ['hgate'], ['hlift'], ['hledge', { side: -1 }], ['stairs', { n: 5, d: 0.6 }]]),
  track('snow', 'Snowy Slope', '🐧', [['🐧', 'a penguin'], ['🦭', 'a seal'], ['🐰', 'a bunny']], ['#d8f1ff', '#c6e9ff', '#8cbedc', '#eef8ff'],
    [['hlift', { h: 3 }], ['ice'], ['hside'], ['hswap'], ['hferry', { dir: -1, h: 2 }], ['hledge'], ['hgate'], ['ski', { h: 3, len: 12 }], ['hside', { side: -1 }], ['hferry']]),
  track('space', 'Space Station', '👽', [['👽', 'an alien'], ['🤖', 'a robot'], ['🦄', 'a unicorn']], ['#b8a1ff', '#c7b5ff', '#7d63d1', '#ece6ff'],
    [['hferry', { h: 2 }], ['hswap'], ['hledge'], ['hlift', { h: 3 }], ['portal', { dx: 3 }], ['hgate'], ['hledge', { side: -1, h: 3 }], ['hswap'], ['hferry', { dir: -1, h: 2 }], ['spring', { gap: 4 }], ['hside'], ['hbridge'], ['hgate'], ['ski', { h: 4 }]]),
];
