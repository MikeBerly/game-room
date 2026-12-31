/*
 * hockey-tables.js — who you can play air hockey against, and their tables. Everyone has three rounds; each round puts more
 * on the table. What the things do is in hockey-things.js, how a style plays in hockey-robots.js, how it all looks in
 * hockey-draw.js and hockey-folk.js.
 *
 *   RIVALS   [{ id, name, em, look, style, hello, rounds: [{ name, em, table: { things, ... }, star: [deed, how many, words], to?, twin? }] }]
 *            look: which world the table stands in. ease: how kind they are on this table, found with thousands of matches
 *            of a pretend six-year-old, so it gets harder evenly (tests/hockey-kids.mjs). star: the special star of a round, something to do while you play
 *   deeds: hatch, bumper, train, tail, jelly, spin, break, flop, planet, warp, moon, boost, pop (hits); goal, bank (off a rail),
 *          through (a magic door), gold, hot, lava, row (two in a row) (goals); rally (hits without a goal)
 */
const mirror = (kind, o) => [[kind, o], [kind, { ...o, x: -o.x, y: -o.y }]]; // the same for both players
const POP = ['surprises', {}];

export const RIVALS = [
  {
    id: 'bear', name: 'Bruno', em: '🐻', look: 'toy', hello: "Hi! I'm Bruno. Let's play!",
    style: { react: 0.34, v: 9, acc: 50, power: 10, miss: 1, aim: 0.3, bank: 0, out: 2.4, rest: 1, smart: 0.2 },
    rounds: [
      { name: 'First game', em: '🏒', ease: 0.45, table: { things: [] }, star: ['row', 1, 'Two goals in a row'] },
      { name: 'Bouncy drums', em: '🥁', ease: 0.9, table: { things: [...mirror('bumper', { x: 2.5, y: 0, r: 0.85 }), POP] }, star: ['bumper', 8, 'Hit the drums 8 times'] },
      { name: 'Toy train', em: '🚂', ease: 0.15, table: { things: [['train', {}], POP] }, star: ['train', 3, 'Hit the train 3 times'] },
    ],
  },
  {
    id: 'dino', name: 'Stomp', em: '🦕', look: 'dino', hello: "I'm Stomp! I hit really hard!",
    style: { R: 1.15, react: 0.32, v: 9, acc: 42, power: 14, miss: 0.9, aim: 0.3, bank: 0.05, out: 2.6, rest: 1.05, smart: 0.3 },
    rounds: [
      { name: 'Hatch the eggs', em: '🥚', ease: 0.45, table: { things: [['eggs', { at: [[0, 0], [2.7, 1.7], [-2.7, -1.7], [-2.7, 1.7], [2.7, -1.7]] }]] }, star: ['hatch', 5, 'Hatch 5 eggs'] },
      { name: 'Swishy tails', em: '🦖', ease: 0.75, table: { things: [['tail', { side: 3 }], ['tail', { side: 1, ph: 0.5 }], POP] }, star: ['bank', 1, 'Score off the side'] },
      { name: 'Volcano', em: '🌋', ease: 0.6, table: { things: [['volcano', {}], POP] }, star: ['lava', 1, 'Score with a lava puck'] },
    ],
  },
  {
    id: 'jelly', name: 'Wobbles', em: '🍓', look: 'sweet', hello: "I'm Wobbles! Boing, boing!",
    style: { react: 0.29, v: 11, acc: 70, power: 12, miss: 0.85, aim: 0.25, bank: 0.5, out: 2.2, rest: 0.75, smart: 0.3 },
    rounds: [
      { name: 'Jelly sides', em: '🍮', ease: 0.4, table: { things: [['jelly', { side: 1, half: 2.4 }], ['jelly', { side: 3, half: 2.4 }], ['syrup', { r: 1.35 }], POP] }, star: ['jelly', 6, 'Bounce off the jelly 6 times'] },
      { name: 'Lollipops', em: '🍭', ease: 0.9, table: { things: [['spinner', { x: 2.55, y: 0 }], ['spinner', { x: -2.55, y: 0 }], POP] }, star: ['row', 1, 'Two goals in a row'] },
      { name: 'Candy wall', em: '🍬', ease: 0.45, table: { things: [['wall', {}], POP] }, star: ['break', 8, 'Break 8 candies'] },
    ],
  },
  {
    id: 'penguin', name: 'Pip', em: '🐧', look: 'snow', hello: "I'm Pip! Watch me slide!",
    style: { R: 0.95, react: 0.25, v: 15, acc: 45, power: 12, miss: 0.75, aim: 0.24, bank: 0.15, out: 2.1, rest: 0.6, smart: 0.4 },
    rounds: [
      { name: 'Ice blocks', em: '🧊', ease: 0.1, table: { things: [['blocks', { side: 0 }], ['blocks', { side: 2 }], POP] }, star: ['break', 4, 'Break 4 ice blocks'] },
      { name: 'Penguin parade', em: '🐧', ease: 0.65, table: { things: [['parade', { y: 1.15 }], ['parade', { y: -1.15, dir: -1 }], POP] }, star: ['flop', 4, 'Make 4 penguins slide'] },
      { name: 'Snowstorm', em: '🌨️', ease: -0.2, table: { things: [['wind', {}], ['blocks', { side: 0, hp: 1 }], ['blocks', { side: 2, hp: 1 }], ['parade', { n: 2, gap: 6 }], POP] }, star: ['bank', 2, 'Score off the side twice'] },
    ],
  },
  {
    id: 'robot', name: 'Beep', em: '🤖', look: 'bots', hello: 'Beep! I never miss. Almost never.',
    style: { react: 0.23, v: 12, acc: 110, power: 13, miss: 0.55, aim: 0.1, bank: 0.1, out: 2, rest: 0.6, smart: 0.4 },
    rounds: [
      { name: 'Moving floors', em: '⚙️', ease: 0.4, table: { things: [['belt', { x: -3.5, y: 0, hx: 0.95, hy: 4, dy: 1 }], ['belt', { x: 3.5, y: 0, hx: 0.95, hy: 4, dy: -1 }], ['bumper', { x: 0, y: 0, r: 0.8, look: 'gear' }], POP] }, star: ['row', 1, 'Two goals in a row'] },
      { name: 'Doors', em: '🚪', ease: 0.8, table: { things: [['gates', {}], POP] }, star: ['bank', 1, 'Score off the side'] },
      { name: 'Runaway goals', em: '🥅', ease: 0.35, table: { things: [['goals', {}], ...mirror('bumper', { x: 2.6, y: 0, r: 0.75, look: 'gear' }), POP] }, star: ['bumper', 10, 'Hit the gears 10 times'] },
    ],
  },
  {
    id: 'alien', name: 'Zib', em: '👾', look: 'space', hello: 'Zib zab! Welcome to space!',
    style: { react: 0.2, v: 14, acc: 100, power: 14, miss: 0.55, aim: 0.18, bank: 0.3, out: 2.1, rest: 0.45, smart: 0.6 },
    rounds: [
      { name: 'Around the planet', em: '🪐', ease: 0.75, table: { things: [['planet', {}], POP], drag: 0.03 }, star: ['planet', 6, 'Hit the planet 6 times'] },
      { name: 'Magic doors', em: '🌀', ease: 0.6, table: { things: [['portals', { a: [-3.2, -2.6], b: [3.2, 2.6] }], ['portals', { a: [3.2, -2.6], b: [-3.2, 2.6], c: ['#ff6bd6', '#5dea7a'] }], POP], drag: 0.03 }, star: ['through', 1, 'Score through a magic door'] },
      { name: 'Four arms', em: '👐', ease: 0.55, twin: true, table: { things: [['moons', { R: 1.9, n: 3 }], POP], drag: 0.03 }, star: ['moon', 6, 'Hit the moons 6 times'] },
    ],
  },
  {
    id: 'unicorn', name: 'Nova', em: '🦄', look: 'dream', hello: "I'm Nova. Can you keep up?",
    style: { react: 0.18, v: 16, acc: 120, power: 15, miss: 0.5, aim: 0.14, bank: 0.35, out: 2.1, rest: 0.4, smart: 0.8 },
    rounds: [
      { name: 'Rainbow arrows', em: '🌈', ease: 0.65, table: { things: [...mirror('boost', { x: 2.9, y: -1.6, dy: 1 }).map(([k, o], i) => [k, { ...o, dy: i ? -1 : 1 }]), ['bumper', { x: 0, y: 0, r: 0.75, look: 'star' }], POP] }, star: ['boost', 4, 'Ride the arrows 4 times'] },
      { name: 'Peekaboo clouds', em: '☁️', ease: 0.35, table: { things: [['clouds', {}], ['bumper', { x: 0, y: 0, r: 0.7, look: 'star', go: { ax: 2.6, ay: 0, P: 8 } }], POP] }, star: ['row', 2, 'Two goals in a row, twice'] },
      { name: 'Bubble party', em: '🫧', ease: 0.35, table: { things: [['spinner', { x: 0, y: 0, len: 1.5, n: 2, v: 1.3, look: 'star' }], ['surprises', { every: 3.2, first: 2 }]] }, star: ['pop', 5, 'Pop 5 bubbles'] },
    ],
  },
  {
    id: 'dragon', name: 'Blaze', em: '🐲', look: 'castle', hello: 'I am Blaze, the champion! Nobody beats me!',
    style: { react: 0.15, v: 19, acc: 150, power: 17, miss: 0.4, aim: 0.11, bank: 0.3, out: 2.1, rest: 0.32, smart: 1 },
    rounds: [
      { name: 'Hot puck', em: '🔥', ease: 0.7, table: { things: [POP], heat: 1.6 }, star: ['rally', 12, '12 hits without a goal'] },
      { name: 'Castle tricks', em: '🏰', ease: -0.2, table: { things: [['spinner', { x: 0, y: 0, len: 1.6, v: 1.5, look: 'sword' }], ['jelly', { side: 1, half: 1.8 }], ['jelly', { side: 3, half: 1.8 }], ['portals', { a: [-3.3, -3], b: [3.3, 3] }], ['portals', { a: [3.3, -3], b: [-3.3, 3], c: ['#ff6bd6', '#5dea7a'] }], POP] }, star: ['through', 1, 'Score through a magic door'] },
      {
        name: 'The grand final', em: '🏆', ease: 0.5, to: 7, star: ['bank', 2, 'Score off the side twice'],
        table: {
          things: [['volcano', { first: 9 }], POP], heat: 1.35,
          phases: [
            [0, [['volcano', { first: 9 }], POP], 'Volcano!'],
            [3, [['train', {}], ['jelly', { side: 1, y: 3.4, half: 1.6 }], ['jelly', { side: 3, y: -3.4, half: 1.6 }], POP], 'Train!'],
            [6, [['goals', {}], ['moons', { R: 1.9, n: 3, look: 'fire' }], POP], 'Runaway goals!'],
            [9, [['wall', { look: 'stone' }], ['wind', {}], ['surprises', { every: 4, first: 1 }]], 'Break the wall!'],
          ],
        },
      },
    ],
  },
];
export const rivalById = (id) => RIVALS.find((r) => r.id === id) || RIVALS[0];
/** Every match in order: 'bear1' ... 'dragon3'. */
export const MATCHES = RIVALS.flatMap((r) => r.rounds.map((q, i) => ({ id: r.id + (i + 1), rival: r, round: i, ...q })));
export const matchById = (id) => MATCHES.find((m) => m.id === id) || MATCHES[0];
/** How kind the robots are: this table's number, and what suits this player (their tune). */
export const tuneOf = (m, speed, own = 0) => (m.ease || 0) * (speed === 'zoom' ? 0.5 : 1) + (speed === 'zoom' ? 0 : own);
/** Who sits where when you play a match alone. */
export function seatsFor(m, { help = false } = {}) {
  const st = m.rival.style, two = { ...st, R: (st.R || 1) * 0.86, react: st.react * 1.2, rest: st.rest * 1.4 };
  return [{ side: 0, help }, { side: 2, robot: m.twin ? two : st }, ...(m.twin ? [{ side: 2, robot: two, mate: true }] : [])];
}
/** How hard everybody is when you pick them by name (Quick match, and 2 to 4 players): one to four peppers. */
export const PEPPERS = { bear: 1, dino: 1, jelly: 2, penguin: 2, robot: 3, alien: 3, unicorn: 4, dragon: 4 };
/** How good that is, on each speed (levelAt in hockey-robots.js). Set with pretend children, so that each one is harder than the
 *  one before, on every speed: node tests/hockey-ladder.mjs */
export const STRONG = {
  slow: { bear: -0.44, dino: -0.44, jelly: 0.05, penguin: 0.77, robot: 0.67, alien: 1.07, unicorn: 1.34, dragon: 1.68 },
  fast: { bear: -1.65, dino: -1.06, jelly: -0.7, penguin: -0.3, robot: -0.14, alien: 0.28, unicorn: 0.72, dragon: 1.05 },
  zoom: { bear: -0.59, dino: 0.28, jelly: 0.4, penguin: 0.75, robot: 0.85, alien: 1.35, unicorn: 1.95, dragon: 3 },
};
export const asStrong = (id, speed) => ({ ...rivalById(id).style, at: STRONG[speed][rivalById(id).id] });
export const LET_IN = 2; // the third star: let in no more than this many
