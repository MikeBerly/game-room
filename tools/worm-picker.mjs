/*
 * worm-picker.mjs — chooses Worm Genius's levels from what worm-finder.mjs found, and writes genius-levels.js.
 *
 *   node tools/worm-picker.mjs folder-with-the-finds
 *
 * Every find has a `feel`: how many moves someone without a plan needs on average, as a power of two (each step up is
 * twice as many). The groups climb along a line of feels, with a different shape each time where possible, the first
 * one of a group simple enough to learn its new idea, and a very long worm in the last one (the boss).
 * To change how hard the game is, change the lines in PLAN and run this again: crowns belong to the puzzles themselves
 * (genius.js, idOf), so nobody loses any.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fromText } from '../worms-rules.js';
import { dice } from '../worms-rate.js';

const folder = process.argv[2], WEEKS = +(process.argv[3] || 40);
const finds = new Map();
for (const f of readdirSync(folder).filter((f) => f.endsWith('.jsonl')))
  for (const line of readFileSync(`${folder}/${f}`, 'utf8').trim().split('\n').filter(Boolean)) {
    const l = JSON.parse(line), lv = fromText(l.code);
    finds.set(l.code, {
      ...l, letter: f.startsWith('letter'), lid: lv.holes.filter((o) => o.lid).length, tunnel: lv.tunnels.length, gate: +!!lv.gate,
      long: Math.max(...lv.worms.map((v) => v.cells.length)), size: lv.w * lv.h,
    });
  }
const all = [...finds.values()].filter((l) => l.parks >= 2 && l.par <= 18);
const letters = all.filter((l) => l.letter), pool = all.filter((l) => !l.letter), used = new Set();
const take = (l) => (used.add(l.code), l);

/*
 * Picks `many` levels of a kind that climb from `from` to `to`. The first one teaches the idea and the last one is the
 * boss, with a giant worm and plenty of moves if there is one. The ones between are swapped about until they're as close to the line as
 * can be, with few shapes twice and more to think ahead as they go on (`deep`: detours at the start and at the end);
 * `odd` says which ones don't belong at a place, and how much.
 */
function climb({ kind, many, from, to, boss, first, deep, odd = () => 0 }) {
  const free = () => pool.filter((l) => !used.has(l.code) && kind(l)), nearest = (list, off) => list.sort((a, b) => off(a) - off(b))[0];
  const start = nearest(free().filter(first), (l) => Math.abs(l.feel - from));
  const end = nearest(free().filter((l) => l !== start && l.feel >= to), (l) => Math.abs(l.feel - boss) + Math.max(0, 8 - l.long) * 1.2 + Math.max(0, 8 - l.par) * 0.4 + odd(l, many - 1));
  if (!start || !end) throw new Error('no first one, or no boss');
  const rest = free().filter((l) => l !== start && l !== end && l.feel >= start.feel && l.feel <= end.feel), want = (i) => from + ((to - from) * i) / (many - 2);
  if (rest.length < many - 2) throw new Error(`only ${rest.length} to choose from`);
  const cost = (mid) => {
    const all = [start, ...mid, end], names = {};
    let sum = 0;
    all.forEach((l, i) => {
      names[l.name] = (names[l.name] || 0) + 1;
      if (i && i < many - 1) sum += Math.abs(l.feel - want(i)) + Math.max(0, deep[0] + ((deep[1] - deep[0]) * i) / (many - 2) - l.parks) * 0.3 + odd(l, i) + (what(l) === what(all[i - 1]) && what(l).length > 4 ? 0.15 : 0);
      if (i && l.name === all[i - 1].name) sum += 1;
    });
    return sum + Object.values(names).reduce((a, n) => a + (n - 1) * 0.45, 0);
  };
  const r = dice(11), sorted = (m) => [...m].sort((a, b) => a.feel - b.feel);
  let best = null;
  for (let go = 0; go < 6; go++) {
    let mid = sorted([...rest].sort((a, b) => a.code.length * r() - b.code.length * r()).slice(0, many - 2)), c = cost(mid);
    for (let t = 0; t < 14000; t++) {
      const swap = rest[Math.floor(r() * rest.length)];
      if (mid.includes(swap)) continue;
      const next = sorted(mid.map((l, i) => (i === t % mid.length ? swap : l))), d = cost(next);
      if (d <= c + Math.max(0, 0.25 - t / 30000) * r()) (mid = next), (c = d);
    }
    if (!best || c < best.c) best = { mid, c };
  }
  return [start, ...best.mid, end].map(take);
}
const what = (l) => ['lid', 'tunnel', 'gate'].filter((x) => l[x]).join('+') || 'none', only = (k) => (l) => what(l) === k;
const PLAN = [
  { name: 'Hard', em: '🌱', look: 'meadow', about: 'Worms only go forward. Think before you move!', kind: only('none'), many: 16, from: 5.6, to: 8.6, boss: 9.5, deep: [2, 5], first: (l) => l.par <= 8 },
  { name: 'Harder', em: '🔐', look: 'sand', about: 'A lid opens when that many worms are home.', kind: only('lid'), many: 16, from: 6.4, to: 9.6, boss: 10.7, deep: [2, 6], first: (l) => l.lid === 1 && l.par <= 8 },
  { name: 'Expert', em: '🌀', look: 'violet', about: 'Go in one swirl, come out of the other.', kind: only('tunnel'), many: 16, from: 7, to: 10.6, boss: 12.2, deep: [3, 6], first: (l) => l.par <= 9 },
  {
    name: 'Genius', em: '🧠', look: 'night', about: 'Gates, lids and tunnels, all mixed up.', many: 16, from: 8, to: 12.2, boss: 13, deep: [2, 7], first: (l) => what(l) === 'gate' && l.par <= 8,
    kind: (l) => l.gate || what(l) === 'lid+tunnel',
    // Gates on their own at the start, then in every mix.
    odd: (l, i) => (i < 3 ? (what(l) === 'gate' ? 0 : 5) : what(l) === 'gate' ? 0.6 : 0),
  },
  // For whoever finds even those easy. (17 and up means the casual player never got there at all.)
  { name: 'Impossible?', em: '🔥', look: 'lava', about: 'Even grown-ups get stuck on these. Can you do one?', kind: (l) => l.par >= 8, many: 12, from: 13.5, to: 17.1, boss: 17.45, deep: [6, 11], first: (l) => l.feel >= 13.2 && l.par >= 8 },
];
const row = (l) => [l.name, l.par, l.code, l.feel];
const groups = PLAN.map((g) => ({ name: g.name, em: g.em, look: g.look, about: g.about, levels: climb(g) }));

// Letters: two of each, the first one the easier.
const LETTERS = {};
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  const mine = letters.filter((l) => l.name === ch).sort((a, b) => a.feel - b.feel);
  if (mine.length < 2) throw new Error(`only ${mine.length} for ${ch}`);
  const mid = (want) => mine.filter((l) => !used.has(l.code)).sort((a, b) => Math.abs(a.feel - want) - Math.abs(b.feel - want))[0];
  LETTERS[ch] = [take(mid(6.6)), take(mid(7.6))].sort((a, b) => a.feel - b.feel).map((l) => [l.par, l.code, l.feel]);
}

// A puzzle a day: what's left, in seven bands from Monday to Sunday, each in an order that doesn't repeat a shape too soon.
const left = pool.filter((l) => !used.has(l.code) && l.feel >= 6 && l.feel <= 13).sort((a, b) => a.feel - b.feel);
const weeks = Math.min(WEEKS, Math.floor(left.length / 7)), skip = Math.floor((left.length - weeks * 7) / 2);
const days = Array.from({ length: 7 }, (_, d) => {
  const band = left.slice(skip + d * weeks, skip + (d + 1) * weeks), out = [];
  while (band.length) {
    const seen = (l) => [...out.slice(-6)].reverse().findIndex((o) => o.name === l.name || o.kind === l.kind);
    out.push(band.splice(band.map((l, i) => [seen(l) < 0 ? 99 : seen(l), -i]).reduce((b, x, i, a) => (x[0] > a[b][0] ? i : b), 0), 1)[0]);
  }
  return out;
});

const list = (rows, pad) => rows.map((r) => `${pad}${JSON.stringify(r)},`).join('\n');
writeFileSync(
  new URL('../genius-levels.js', import.meta.url),
  `// Worm Genius's puzzles: [name, fewest moves, the board (worms-rules.js reads it), feel]. Written by tools/worm-picker.mjs
// from what tools/worm-finder.mjs found; feel is how hard it is (each step up is twice as many tries without a plan).
export const GROUPS = [
${groups.map(({ levels, ...g }) => `  {\n    ${Object.entries(g).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')},\n    levels: [\n${list(levels.map(row), '      ')}\n    ],\n  },`).join('\n')}
];
// A puzzle for every day: Monday to Sunday, one for each week in turn.
export const DAYS = [
${days.map((d) => `  [\n${list(d.map(row), '    ')}\n  ],`).join('\n')}
];
// Two for each letter: [fewest moves, board, feel].
export const LETTERS = {
${Object.entries(LETTERS).map(([ch, l]) => `  ${ch}: [\n${list(l, '    ')}\n  ],`).join('\n')}
};
`
);
for (const g of groups) console.log(g.name.padEnd(7), g.levels.map((l) => `${l.name} ${l.feel}/${l.par}/${l.parks}`).join(', '));
console.log('days', days.map((d) => `${d[0].feel ?? ''}…${Math.max(...d.map((l) => l.feel))}`).join(' | '), 'weeks', weeks);
