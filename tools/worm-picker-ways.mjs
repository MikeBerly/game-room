/*
 * worm-picker-ways.mjs — chooses the puzzles in genius-ways.js from what worm-finder.mjs found: Tangles and the daily and name
 * puzzles for worms that go both ways, and Think Ahead, the gentle start of forward only.
 *
 *   node tools/worm-picker-ways.mjs folder-with-the-finds            choose, and write genius-ways.js
 *   node tools/worm-picker-ways.mjs folder-with-the-finds measure 0 4   only measure them (slow): part 0 of 4; run the parts side by side
 *                                                                    first, what they find is kept in the folder (tried-*.txt)
 * Files: ahead-*.jsonl are for Think Ahead, letterb-*.jsonl for the names, everything else goes both ways. Boards from
 * genius-levels.js that are still a puzzle when worms go both ways fill up the days (and letters, if need be).
 *
 * The yardstick is `tries`: how often a casual player (worms-rate.js), without foresight and who doesn't notice when there's no
 * way left, starts over before a puzzle works out. For comparison: Wiggly Worms' Traffic Jam takes 1 to 13 for the first nine levels (easy for a
 * four-year-old) and typically 25 after that; the first level of Hard takes 19, and most of that group 20 to 100.
 */
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fromText } from '../worms-rules.js';
import { rate, dice } from '../worms-rate.js';
import { solve } from '../worms-solve.js';
import { DAYS, GROUPS, LETTERS as FORWARD } from '../genius-levels.js';

const [, , folder, mode, part = 0, parts = 1] = process.argv, WEEKS = 10, log2 = Math.log2;
const kept = new Map(readdirSync(folder).filter((f) => f.startsWith('tried-')).flatMap((f) => readFileSync(`${folder}/${f}`, 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t')).map(([k, v]) => [k, JSON.parse(v)])));
const kindOf = (lv) => [lv.holes.some((o) => o.lid) && 'lid', lv.tunnels.length && 'tunnel', lv.gate && 'gate'].filter(Boolean).join('+') || 'plain';
const wanted = new Map();
const add = (name, code, for_, run = code) => wanted.has(`${for_} ${code}`) || wanted.set(`${for_} ${code}`, { name, code, for: for_, run }); // run: which climb it came from
/** How hard it is, or null if it's no good for this. */
function measure({ name, code, for: for_ }) {
  const lv = fromText(code), both = for_ !== 'ahead';
  if (for_.startsWith('old') && !((solve(lv, { twoWay: true, cap: 30000 })?.parks || 0) >= 2)) return null;
  const s = rate(lv, { twoWay: both, blind: true, foresight: false, cap: 58000, tries: 1500, seed: 21 });
  if (!s || s.stuck || s.plan[0].home || !s.parks) return null;
  return { name, code, for: for_, kind: kindOf(lv), par: s.moves, parks: s.parks, tries: s.tries, t: log2(s.tries), feel: +s.feel.toFixed(2), dead: s.dead, worms: lv.worms.length, room: lv.floor.filter(Boolean).length };
}
for (const f of readdirSync(folder).filter((f) => /^[a-z]+-.*\.jsonl$/.test(f)))
  for (const line of readFileSync(`${folder}/${f}`, 'utf8').trim().split('\n').filter(Boolean)) {
    const l = JSON.parse(line);
    add(l.name, l.code, f.startsWith('ahead') ? 'ahead' : f.startsWith('letterb') ? 'letter' : 'both', l.run);
  }
for (const [name, , code] of [...DAYS.flat(), ...GROUPS.flatMap((g) => g.levels)]) add(name, code, 'old');
for (const [ch, list] of Object.entries(FORWARD)) for (const [, code] of list) add(ch, code, 'oldletter');
let at_ = 0;
for (const [k, l] of wanted) {
  if (kept.has(k) || at_++ % parts !== +part) continue;
  kept.set(k, measure(l));
  appendFileSync(`${folder}/tried-${part}.txt`, `${k}\t${JSON.stringify(kept.get(k))}\n`);
}
if (mode === 'measure') process.exit(0);
const all = [...wanted].flatMap(([k, { run }]) => (kept.get(k) && (kept.get(k).for === 'ahead' || !kept.get(k).dead) ? [{ ...kept.get(k), run }] : [])), used = new Set(); // used: runs. Both ways has to mean nobody can get stuck: no position without a way (swirls and gates can make one)

/** Fills the places (each { t, parks, kind }) as well as can be, with few shapes twice. */
function fill(places, pool, { dead = 0 } = {}) {
  const free = pool.filter((l) => !used.has(l.run)), r = dice(17), fits = places.map((p) => free.filter((l) => p.kind(l)));
  fits.forEach((f, i) => { if (f.length < 1) throw new Error(`nothing for place ${i + 1}`); });
  const off = (l, p) => Math.abs(l.t - p.t) + Math.abs(l.parks - p.parks) * 0.3 + dead * l.dead;
  const cost = (list) => {
    let sum = 0;
    const names = {};
    list.forEach((l, i) => {
      sum += off(l, places[i]);
      if (list.findIndex((x) => x.run === l.run) !== i) sum += 50;
      names[l.name] = (names[l.name] || 0) + 1;
      if (i && list[i - 1].name === l.name) sum += 0.8;
      if (i && l.t < list[i - 1].t - 0.5 && !places[i].dip) sum += (list[i - 1].t - l.t) * 0.6;
    });
    return sum + Object.values(names).reduce((a, n) => a + (n - 1) * 0.35, 0);
  };
  let best = null;
  for (let go = 0; go < 5; go++) {
    let list = places.map((_, i) => fits[i][Math.floor(r() * fits[i].length)]), c = cost(list);
    for (let k = 0; k < 30000; k++) {
      const i = Math.floor(r() * places.length), next = list.map((l, j) => (j === i ? fits[i][Math.floor(r() * fits[i].length)] : l)), d = cost(next);
      if (d <= c + Math.max(0, 0.6 - k / 30000) * r()) (list = next), (c = d);
    }
    if (!best || c < best.c) best = { list, c };
  }
  best.list.forEach((l) => used.add(l.run));
  return best.list;
}
const line = (from, to, n) => (i) => from + ((to - from) * i) / (n - 1);

// Tangles: two warm-ups, then on from where Traffic Jam gets tricky, up to past its last level. Lids, swirls and gates come in one
// at a time; each starts easy again, and ends higher than the one before.
const AIM = [1.3, 3.5, 8, 9, 11, 14, 18, 24, /* lids */ 7, 16, 26, 36, 50, /* swirls */ 7, 13, 24, 60, 110, /* gates, and lids with them */ 5, 9, 32, 105, 145, 180];
const pp = line(2, 9, 24), of = (...k) => (l) => k.includes(l.kind), NEW = [8, 13, 18];
const KIND = (i) => (i < 8 ? of('plain') : i < 13 ? of('lid') : i < 18 ? of('tunnel') : i < 20 ? of('gate') : of('lid+gate', 'tunnel+gate'));
const tangles = fill(AIM.map((t, i) => ({ t: log2(t), parks: NEW.includes(i) ? 3 : pp(i), kind: KIND(i), dip: NEW.includes(i) })), all.filter((l) => l.for === 'both'));
// Think Ahead: the same line from 3 tries to where Hard starts, with few ways to get stuck.
const at = line(log2(2.5), log2(20), 12), ap = line(1, 3.6, 12);
const ahead = fill(Array.from({ length: 12 }, (_, i) => ({ t: at(i), parks: ap(i), kind: (l) => l.dead < 0.25 + i * 0.03 && l.worms < (i > 2 ? 5 : 4) })), all.filter((l) => l.for === 'ahead'), { dead: 1.2 });
// Letters: two for each, the first one the easier.
const LETTERS = {};
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  const own = all.filter((l) => l.for === 'letter' && l.name === ch), mine = [...own, ...(own.length < 2 ? all.filter((l) => l.for === 'oldletter' && l.name === ch) : [])].sort((a, b) => a.t - b.t);
  if (mine.length < 2) { console.log(`only ${mine.length} for ${ch}`); if (!mine.length) continue; }
  const near = (t, not) => (mine.some((l) => l.run !== not?.run) ? mine.filter((l) => l.run !== not?.run) : mine.filter((l) => l !== not)).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0], a = near(log2(5)), b = near(log2(22), a) || a;
  LETTERS[ch] = [a, b].sort((x, y) => x.t - y.t);
}
// The days: what's left, one from each climb, in seven bands from Monday to Sunday, never the same shape two weeks running.
const left = [], day = (i) => log2(4) + ((log2(130) - log2(4)) * i) / (WEEKS * 7 - 1), rest = all.filter((l) => (l.for === 'both' || l.for === 'old') && l.parks >= 2 && l.tries >= 2.5 && l.tries <= 180);
const places = Array.from({ length: WEEKS * 7 }, (_, i) => day(i)), order = places.map((_, i) => i).sort((a, b) => ((a * 37) % 71) - ((b * 37) % 71));
for (const i of order) {
  const l = rest.filter((x) => !used.has(x.run)).sort((a, b) => Math.abs(a.t - places[i]) - Math.abs(b.t - places[i]))[0];
  if (l) left.push(l), used.add(l.run);
}
left.sort((a, b) => a.t - b.t);
const weeks = Math.floor(left.length / 7), chosen = left.slice(0, weeks * 7);
const days = Array.from({ length: 7 }, (_, d) => {
  const band = chosen.slice(d * weeks, (d + 1) * weeks), out = [];
  while (band.length) {
    const seen = (l) => [...out.slice(-4)].reverse().findIndex((o) => o.name === l.name || (o.kind === l.kind && l.kind !== 'plain'));
    out.push(band.splice(band.map((l, i) => [seen(l) < 0 ? 99 : seen(l), -i]).reduce((b, x, i, a) => (x[0] > a[b][0] ? i : b), 0), 1)[0]);
  }
  return out;
});

const row = (l) => [l.name, l.par, l.code, +l.tries.toFixed(1)], list = (rows, pad) => rows.map((r) => `${pad}${JSON.stringify(r)},`).join('\n');
const groups = [
  { name: 'Tangles', em: '🧶', look: 'mint', both: true, about: 'Pull worms by their head or their tail. Nobody can get stuck, but it gets really tricky!', levels: tangles },
  { name: 'Think Ahead', em: '👀', look: 'sky', about: 'Now worms only go forward. Look ahead before you move!', levels: ahead },
];
writeFileSync(
  new URL('../genius-ways.js', import.meta.url),
  `// Worm Genius's gentler puzzles: [name, fewest moves, the board (worms-rules.js reads it), tries]. Written by
// tools/worm-picker-ways.mjs from what tools/worm-finder.mjs found; tries is how often a casual player starts over before it
// works out. \`both\`: worms can be pulled by either end.
export const EASIER = [
${groups.map(({ levels, ...g }) => `  {\n    ${Object.entries(g).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')},\n    levels: [\n${list(levels.map(row), '      ')}\n    ],\n  },`).join('\n')}
];
// A both-ways puzzle for every day: Monday to Sunday, one for each week in turn.
export const DAYS_BOTH = [
${days.map((d) => `  [\n${list(d.map(row), '    ')}\n  ],`).join('\n')}
];
// Two both-ways ones for each letter: [fewest moves, board, tries].
export const LETTERS_BOTH = {
${Object.entries(LETTERS).map(([ch, l]) => `  ${ch}: [\n${list(l.map((x) => row(x).slice(1)), '    ')}\n  ],`).join('\n')}
};
`
);
const show = (l) => `${l.name}/${l.kind} tries ${l.tries.toFixed(1)} parks ${l.parks} worms ${l.worms}${l.dead > 0.02 ? ` dead ${l.dead.toFixed(2)}` : ''}`;
console.log('finds', Object.entries(all.reduce((a, l) => ((a[`${l.for} ${l.for === 'both' ? l.kind : ''}`] = (a[`${l.for} ${l.for === 'both' ? l.kind : ''}`] || 0) + 1), a), {})).map((x) => x.join(': ')).join(', '));
for (const g of groups) console.log(`${g.name}\n  ` + g.levels.map((l, i) => `${i + 1} ${show(l)}`).join('\n  '));
console.log('days', weeks, 'weeks', days.map((d) => `${Math.min(...d.map((l) => l.tries)).toFixed(0)}–${Math.max(...d.map((l) => l.tries)).toFixed(0)} tries, ${Math.min(...d.map((l) => l.parks))}–${Math.max(...d.map((l) => l.parks))} parks`).join(' | '));
console.log('letters', Object.entries(LETTERS).map(([ch, l]) => `${ch} ${l.map((x) => x.tries.toFixed(0)).join('/')}`).join(' '));
