/*
 * hockey-puzzles.js — the tables of the trick shots (hockey-tricks.js), four in each world. What the things do: hockey-things.js.
 *   puck: where it starts. goal: [half of it, how far to the right]. stars: the three to pick up. sol: a shot that gets them all:
 *   [degrees, power] (0 is straight on, 90 to the right). After changing a table, find a new one: tests/hockey-tricks.test.mjs.
 */
const bar = (ax, ay, bx, by, c) => ['bar', { ax, ay, bx, by, ...(c ? { c } : {}) }];
const drum = (x, y, r = 0.85, o) => ['bumper', { x, y, r, ...o }];
const P = [0, -4.6];
export const TRICKS = [
  // Bruno's toy room
  { id: 't1', name: 'Straight on', look: 'toy', puck: P, goal: [1.9, 0], things: [], stars: [[0.1, -1.5], [0.2, 1.5], [0.4, 6.3]], sol: [2, 1] },
  { id: 't2', name: 'Corner to corner', look: 'toy', puck: [-3.2, -4.8], goal: [1.7, -1.6], things: [bar(-3.4, 1.6, -0.6, 1.6, '#3f8cff')], stars: [[-1.6, -3.5], [1.5, -0.9], [2.8, 3.4]], sol: [49, 1] },
  { id: 't3', name: 'Off the side', look: 'toy', puck: P, goal: [1.8, 0], things: [bar(-2.6, 1.6, 2.6, 1.6, '#ff5b5b')], stars: [[1.1, -3], [2.6, -0.6], [2.9, 5.2]], sol: [33.5, 0.7] },
  { id: 't4', name: 'Drum roll', look: 'toy', puck: P, goal: [1.8, 0], things: [bar(-1.7, 4.4, 1.7, 4.4, '#ff5b5b'), drum(-3.3, 1.8, 0.95), drum(3.3, 1.8, 0.95)], stars: [[-3.8, -2.3], [0.4, 1.5], [2.8, 5.8]], sol: [-59, 0.8] },
  // Stomp's valley
  { id: 'd1', name: 'Between the eggs', look: 'dino', puck: [1.8, -5], goal: [1.7, 1.2], things: [['eggs', { at: [[-1.2, -1], [2.6, -0.2], [0.6, 2.6], [-3.3, 2.2], [3.6, 3.2], [2.2, 5.2]] }]], stars: [[3.5, -2.4], [3.6, 1], [1, 4.5]], sol: [33, 1] },
  { id: 'd2', name: 'Zigzag', look: 'dino', puck: [-2.4, -5], goal: [1.7, 0], things: [bar(-5, -0.4, 1.4, -0.4, '#57b84a'), bar(5, 3.2, -1.4, 3.2, '#ff8a3d')], stars: [[0.8, -2.3], [4.2, 1.2], [-2.7, 5.7]], sol: [50, 1] },
  { id: 'd3', name: 'Round the volcano', look: 'dino', puck: P, goal: [1.6, 0], things: [['volcano', { x: 0, y: 0.8, first: 999 }], bar(-3.1, 4.2, -1.3, 4.2, '#57b84a'), bar(3.1, 4.2, 1.3, 4.2, '#57b84a')], stars: [[0.9, -2.7], [2.6, 0.9], [2.4, 5.4]], sol: [25.5, 1] },
  { id: 'd4', name: 'Swishing tail', look: 'dino', puck: [2.6, -5], goal: [1.6, -1.5], things: [['tail', { side: 3, y: 1.4, len: 4.6 }], bar(5, 1.4, 2.6, 1.4, '#ff8a3d'), ['eggs', { at: [[1.6, 4.4]] }]], stars: [[0.1, -3.6], [0.5, 2], [3.5, 5.2]], sol: [-61.5, 0.7] },
  // Wobbles' sweet shop
  { id: 's1', name: 'Boing!', look: 'sweet', puck: P, goal: [1.6, 0], things: [['jelly', { side: 1, y: 0, half: 2.2 }], ['jelly', { side: 3, y: 0, half: 2.2 }], bar(-2.9, 2.4, 2.9, 2.4, '#ff5fa2')], stars: [[-1.1, -3], [-3.2, 4], [-1.2, 6.6]], sol: [-34.5, 0.9] },
  { id: 's2', name: 'Knock knock', look: 'sweet', puck: [-1.25, -3.6], goal: [1.8, 0], things: [['wall', { y: 2, n: 4, again: 99 }]], stars: [[-1.2, -0.5], [-1.2, -5.6], [-1.2, 3.1]], sol: [0, 1] },
  { id: 's3', name: 'Sticky puddle', look: 'sweet', puck: [-1.2, -4.8], goal: [1.7, 0], things: [['syrup', { x: 0, y: 1, r: 2.2, k: 3 }], bar(-1.3, 4.5, 1.3, 4.5, '#ff5fa2')], stars: [[2.1, -0.4], [3.3, 4.8], [1.9, 6.9]], sol: [38.5, 0.9] },
  { id: 's4', name: 'Lollipop', look: 'sweet', puck: P, goal: [1.6, 0], things: [['spinner', { x: 0, y: 0.8, len: 2, v: 1.4 }], bar(-1, 5, 1, 5, '#5fc3ff')], stars: [[-1.1, -2.8], [-2.6, -0.2], [-2.9, 6.4]], sol: [-31.5, 1] },
  // Pip's ice
  { id: 'n1', name: 'Break the ice', look: 'snow', puck: [-2.8, -4.4], goal: [1.7, 0], things: [['blocks', { side: 2, n: 1, hp: 1, again: 99 }], drum(1.4, 4.4, 0.8, { c: '#4fb8ff' }), drum(-3, 1.4, 0.7, { c: '#4fb8ff' })], stars: [[-0.7, 2.4], [-0.2, 4.2], [1.1, 5.9]], sol: [16.5, 1] },
  { id: 'n2', name: 'Penguin crossing', look: 'snow', puck: P, goal: [1.6, 0], things: [['parade', { y: 0, n: 4, gap: 2.7 }], ['parade', { y: 3.4, n: 4, gap: 2.7, dir: -1 }]], stars: [[3.3, -0.7], [-2.2, 3.3], [-4.2, 5.3]], sol: [57, 1] },
  { id: 'n3', name: 'Windy corner', look: 'snow', puck: [-3, -5], goal: [1.6, -0.5], things: [['wind', { a: 9, P: 20 }], bar(-2.6, 0, -0.4, 2.2, '#4fb8ff'), bar(1.8, 2.6, 5, 2.6, '#4fb8ff')], stars: [[-3.9, -3.3], [-1.7, 3.5], [1.9, 6.8]], sol: [-29.5, 0.8] },
  { id: 'n4', name: 'Ice corner', look: 'snow', puck: [3, -5], goal: [1.5, 1.8], things: [bar(-1.2, -1.2, 5, -1.2, '#4fb8ff'), bar(-5, 2.6, 1.4, 2.6, '#bfe6ff'), ['parade', { y: 4.6, n: 2, gap: 5 }]], stars: [[-3.6, -6.1], [-2.7, -1.8], [4.2, 4.2]], sol: [-30, 1] },
  // Beep's workshop
  { id: 'b1', name: 'Moving floors', look: 'bots', puck: [-3, -5], goal: [1.5, -1.8], things: [['belt', { x: 0, y: -0.4, hx: 4.6, hy: 1, dx: 1, dy: 0, v: 9 }], ['belt', { x: 0, y: 3, hx: 4.6, hy: 1, dx: -1, dy: 0, v: 9 }], bar(-1, 1.3, 1.4, 1.3, '#ffb43f')], stars: [[2, -5.5], [-2.3, 1.6], [-4.2, 5.9]], sol: [26, 1] },
  { id: 'b2', name: 'Open doors', look: 'bots', puck: P, goal: [1.6, 0], things: [['gates', { y: 0.2, n: 5, P: 3.2 }], bar(-1.5, 3.6, 1.5, 3.6, '#ffb43f')], stars: [[-2.6, -1.4], [-2.6, 3.9], [-0.6, 6.8]], sol: [-38.5, 1] },
  { id: 'b3', name: 'Runaway goal', look: 'bots', puck: P, goal: [1.4, 0], things: [['goals', { A: 2.1, P: 4 }], drum(-1.7, 1.6, 0.75, { look: 'gear' }), drum(1.7, 1.6, 0.75, { look: 'gear' })], stars: [[-0.9, -2.9], [-4.2, 3.6], [-3.4, 7]], sol: [-28.5, 0.8] },
  { id: 'b4', name: 'Pinball', look: 'bots', puck: [3.6, -5.4], goal: [1.5, 1.5], things: [drum(0, -0.8, 0.9, { look: 'gear' }), drum(-2.8, 1.4, 0.9, { look: 'gear' }), drum(2.8, 1.4, 0.9, { look: 'gear' }), bar(3.2, 4.6, 5, 2.8, '#ffb43f'), bar(-3.4, 5, -1.4, 5, '#ffb43f')], stars: [[4.2, -3.6], [1, 1.1], [-1.3, 3.4]], sol: [37.5, 0.8] },
  // Zib's space
  { id: 'a1', name: 'Round the planet', look: 'space', puck: [-1.6, -5], goal: [1.5, 0], things: [['planet', { x: 0, y: 1.6, r: 1.1, g: 60, far: 5.2 }], bar(-4, 4.6, -1.8, 4.6, '#5dea7a')], stars: [[-0.2, -3.4], [3.7, 1.2], [2.2, 5.9]], sol: [42, 1] },
  { id: 'a2', name: 'Magic door', look: 'space', puck: P, goal: [1.5, 0], things: [bar(-5, 1, 5, 1, '#8a5cff'), ['portals', { a: [-3, -1.4], b: [3, 3.6] }]], stars: [[-1.8, -3.5], [4.2, 4.8], [2.4, 6.7]], sol: [-58.5, 1] },
  { id: 'a3', name: 'Two doors', look: 'space', puck: [2.4, -5.2], goal: [1.5, -1.6], things: [bar(-5, -0.8, 5, -0.8, '#8a5cff'), bar(-5, 3.4, 5, 3.4, '#5dea7a'), ['portals', { a: [-3, -2.8], b: [2.8, 1.3] }], ['portals', { a: [-3, 1.3], b: [-2.6, 5.4], c: ['#ff6bd6', '#5dea7a'] }]], stars: [[4.1, -3.8], [1.7, -2.4], [-4.1, 6.2]], sol: [63.5, 1] },
  { id: 'a4', name: 'Moon dance', look: 'space', puck: P, goal: [1.4, 0], things: [['moons', { x: 0, y: 1.4, R: 2.4, n: 4, P: 5 }], ['planet', { x: 0, y: 1.4, r: 0.8, g: 24, far: 4 }]], stars: [[-1.2, -2.9], [-4.1, 1.2], [-1.9, 6.4]], sol: [-36.5, 1] },
  // Nova's sky
  { id: 'u1', name: 'Rainbow arrow', look: 'dream', puck: [3, -5], goal: [1.5, -2], things: [bar(-1.6, 0.6, 5, 0.6, '#ff8fd0'), ['boost', { x: -3.4, y: -1, dx: 0, dy: 1 }], bar(-1.4, 4, 0.6, 4, '#8fd0ff')], stars: [[0.8, -3.4], [-2.5, -6.9], [-2.5, 3.4]], sol: [34, 0.9] },
  { id: 'u2', name: 'Arrow road', look: 'dream', puck: [-3.4, -5.6], goal: [1.5, 2], things: [bar(-5, -1.8, 1.8, -1.8, '#ff8fd0'), ['boost', { x: 3.5, y: -3.4, dx: 0, dy: 1, hx: 1, hy: 1 }], ['boost', { x: 3.5, y: 2.4, dx: -1, dy: 0, hx: 1, hy: 1 }], bar(5, 4.8, 0, 4.8, '#8fd0ff')], stars: [[-2.2, -3.8], [-1.3, -6.7], [3.6, -4.5]], sol: [15.5, 1] },
  { id: 'u3', name: 'Star pinball', look: 'dream', puck: P, goal: [1.5, 0], things: [drum(0, 0.6, 1, { look: 'star' }), drum(-3.2, 3.6, 0.8, { look: 'star' }), drum(3.2, 3.6, 0.8, { look: 'star' }), bar(-1, 4.8, 1, 4.8, '#8fd0ff')], stars: [[1.7, -3.4], [2.6, 0.3], [-2, 4.7]], sol: [54, 1] },
  { id: 'u4', name: 'Up in the clouds', look: 'dream', puck: [0, -5.4], goal: [1.4, -1.6], things: [['clouds', { n: 2, v: 0 }], bar(-2.2, -1.4, 2.2, -1.4, '#ff8fd0'), bar(-5, 1.6, -1.4, 1.6, '#8fd0ff'), bar(0.8, 4.4, 3.2, 4.4, '#ffd23f')], stars: [[2.1, -6.2], [4.2, 0.1], [1.3, 0.4]], sol: [16, 1] },
  // Blaze's castle
  { id: 'c1', name: 'Sword gate', look: 'castle', puck: P, goal: [1.4, 0], things: [['spinner', { x: 0, y: 0.6, len: 1.9, v: 2.2, look: 'sword' }], bar(-5, 0.6, -2.7, 0.6, '#ff8a3d'), bar(5, 0.6, 2.7, 0.6, '#ff8a3d'), bar(-1.1, 5, 1.1, 5, '#ffc93c')], stars: [[0.5, -2.6], [1, -0.6], [2.1, 6.5]], sol: [15, 1] },
  { id: 'c2', name: 'Through the wall', look: 'castle', puck: [0, -4.6], goal: [1.6, 1.5], things: [['wall', { y: 1.2, n: 5, look: 'stone', again: 99 }], drum(3.2, -3.4, 0.8, { c: '#ff8a3d' }), ['jelly', { side: 1, y: 4, half: 1.8, c: '#ff5a3a' }]], stars: [[1.2, -2.9], [4.2, 3.3], [2.6, 5.2]], sol: [34.5, 1] },
  { id: 'c3', name: 'Mirror, mirror', look: 'castle', puck: [-3.4, -5.4], goal: [1.6, -1.8], things: [bar(2.2, -6.6, 4.4, -4.4, '#5fd8ff'), bar(4.4, 0.8, 2.2, 3, '#5fd8ff'), bar(-1, 0.8, -3.2, 3, '#5fd8ff'), bar(-5, -2.6, 1, -2.6, '#ff8a3d'), bar(0.6, 5, 5, 5, '#ff8a3d')], stars: [[2.7, -1], [0.5, 2], [-1.7, 5]], sol: [92, 1] },
  { id: 'c4', name: 'The master shot', look: 'castle', puck: P, goal: [1.3, 0], things: [bar(-5, 1.4, 5, 1.4, '#ffc93c'), ['portals', { a: [3.4, -1], b: [-3.4, 3.4] }], ['spinner', { x: 0, y: -1.6, len: 1.4, v: 1.8, look: 'sword' }], drum(1.6, 4.4, 0.7, { look: 'star' }), ['jelly', { side: 3, y: -2.6, half: 1.6 }]], stars: [[0.5, -6.5], [1.8, -4.2], [-1.4, 6]], sol: [-13.5, 1] },
];
