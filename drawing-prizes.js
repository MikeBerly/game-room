/*
 * drawing-prizes.js — the awards in 🖼️ Everybody draws (drawing.js).
 *
 *   awards({ id: marks }, word, seed) → { id: { em, title, why } }   what the game gives: it says what is really in the picture ("Most
 *        googly-eyed snail", "4 eyes and lots of purple"). Everybody gets a different one, for what stands out most beside the others'
 *   GIFTS, giftsFor(seed)   what the children give each other: [emoji, title], six to choose from, different ones each time
 */
import { dice, mix, wordOf } from './drawing-words.js';

const COLORS = { '#1f2937': 'black', '#ef4444': 'red', '#f97316': 'orange', '#facc15': 'yellow', '#22c55e': 'green', '#3b82f6': 'blue', '#a855f7': 'purple', '#ec4899': 'pink', '#8b5a2b': 'brown', rainbow: 'rainbow' };
const WHITE = '#ffffff', listed = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '');
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const STAMPS = { // stamp: [emoji, title, how it's counted]
  eye: ['👀', 'Most googly-eyed', 'eye'], smile: ['😄', 'Smiliest', 'smile'], teeth: ['😬', 'Toothiest', 'toothy grin'], nose: ['🔴', 'Best-nosed', 'red nose'], moustache: ['🥸', 'Fanciest', 'moustache'],
  bow: ['🎀', 'Best-dressed', 'bow'], spots: ['🟣', 'Spottiest', 'bunch', 'bunches'], heart: ['❤️', 'Most lovable', 'heart'], star: ['⭐', 'Most star-studded', 'star'], flower: ['🌸', 'Most flowery', 'flower'],
};

/** What there is to say about a picture. */
export function look(marks, H = 750) {
  const m = marks.filter((x) => x.p?.length > 1), lines = m.filter((x) => !x.f && !x.s && x.c !== WHITE), stamps = {}, ink = {};
  let far = 0, x0 = 1000, x1 = 0, y0 = H, y1 = 0;
  for (const x of m) if (x.s) stamps[x.s] = (stamps[x.s] || 0) + 1;
  for (const x of lines) {
    let d = 0;
    for (let i = 2; i < x.p.length; i += 2) d += Math.hypot(x.p[i] - x.p[i - 2], x.p[i + 1] - x.p[i - 1]);
    far += d;
    ink[x.c] = (ink[x.c] || 0) + d * x.w + 400;
    for (let i = 0; i < x.p.length; i += 2) { x0 = Math.min(x0, x.p[i]); x1 = Math.max(x1, x.p[i]); y0 = Math.min(y0, x.p[i + 1]); y1 = Math.max(y1, x.p[i + 1]); }
  }
  const fills = m.filter((x) => x.f && x.c !== WHITE);
  for (const x of fills) ink[x.c] = (ink[x.c] || 0) + 60000;
  const colors = Object.entries(ink).filter(([c]) => COLORS[c]).sort((a, b) => b[1] - a[1]).map(([c]) => COLORS[c]);
  return { stamps, colors, fills: fills.length, count: lines.filter((x) => !x.j).length, meters: Math.round(far / 5000), size: lines.length ? ((x1 - x0) * (y1 - y0)) / (1000 * H) : 0, empty: !m.length };
}
const main = (q) => q.colors.filter((c) => c !== 'black').slice(0, 2);
// each: how much of it there is, and what to say then (only offered when it's really there)
function bids(q, thing) {
  const out = [], c = main(q), add = (kind, worth, em, title, why) => out.push({ kind, worth, em, title, why });
  const color = c.length ? `lots of ${listed(c)}` : '';
  for (const [s, n] of Object.entries(q.stamps)) { const [em, title, one, many] = STAMPS[s] || []; if (em) add(s, n * 1.2 + 1, em, s === 'moustache' ? `Fanciest ${thing}` : `${title} ${thing}`, `${s === 'spots' ? some(n, one, many) + ' of spots' : some(n, one, many)}${color ? ` and ${color}` : ''}`); }
  if (q.colors.includes('rainbow')) add('rainbow', 3.4, '🌈', `Most magical ${thing}`, `painted with the rainbow${c.filter((x) => x !== 'rainbow').length ? ` and ${listed(c.filter((x) => x !== 'rainbow'))}` : ''}`);
  if (q.colors.length >= 4) add('colors', q.colors.length * 0.9, '🎨', `Most colorful ${thing}`, `${q.colors.length} different colors`);
  if (q.fills) add('fills', 1.6 + q.fills * 0.5, '🪣', `Best colored-in ${thing}`, color || 'all colored in');
  if (q.size > 0.55) add('big', 2 + q.size * 1.5, '🐘', `Biggest ${thing} ever`, `it fills the whole page${color ? `, with ${color}` : ''}`);
  if (q.size && q.size < 0.1) add('tiny', 3, '🐜', `Tiniest, cutest ${thing}`, 'you almost need a magnifying glass');
  if (q.count >= 14) add('detail', 1 + q.count / 12, '🔍', `Most detailed ${thing}`, `made of ${q.count} different lines`);
  if (q.count === 1 && !q.fills) add('one', 3, '✒️', 'One-line wonder', `a whole ${thing} in a single line`);
  if (q.meters >= 2) add('far', 1 + q.meters / 4, '🖍️', `Busiest crayon`, `${q.meters} meters of drawing on one ${thing}`);
  if (q.colors.length === 1 && q.count > 1) add('mono', 2.2, q.colors[0] === 'black' ? '🖤' : '🎯', q.colors[0] === 'black' ? `Boldest ${thing}` : `Most ${q.colors[0]} ${thing}`, `drawn all in ${q.colors[0]}`);
  add('plain', 0.5, '🌟', `Most original ${thing}`, color || (q.count ? `made of ${some(q.count, 'line')}` : 'nobody else has one like it'));
  return out;
}
/** pics: { id: marks }. Each child's best claim, compared with the others' claims of the same kind. */
export function awards(pics, word, seed) {
  const thing = wordOf(word)[0], ids = Object.keys(pics).sort(), out = {}, used = new Set(), all = [];
  const of = Object.fromEntries(ids.map((id) => { const q = look(pics[id]); return [id, q.empty ? [] : bids(q, thing)]; }));
  for (const id of ids) for (const b of of[id]) { const rest = Math.max(0, ...ids.filter((o) => o !== id).map((o) => of[o].find((x) => x.kind === b.kind)?.worth || 0)); if (b.worth >= rest) all.push([b.worth - rest * 0.7, id, b]); } // ("most" has to be true)
  const r = dice(`${seed}/award`);
  for (const [, id, b] of all.map((x) => [x[0] + r() * 0.4, x[1], x[2]]).sort((a, b) => b[0] - a[0])) if (!out[id] && !used.has(b.kind)) { out[id] = b; used.add(b.kind); }
  const spare = mix([['🚀', 'Out of this world'], ['👏', 'Wow! What a picture'], ['🥰', 'Made with love'], ['✨', 'One of a kind']], r);
  for (const id of ids) if (!out[id]) { const q = look(pics[id]), [em, title] = spare.pop() || ['🌟', 'Superstar artist']; out[id] = q.empty ? { em: '🫥', title: `Invisible ${thing}`, why: 'can you see it?' } : { em, title, why: main(q).length ? `lots of ${listed(main(q))}` : `made of ${some(q.count, 'line')}` }; }
  return Object.fromEntries(Object.entries(out).map(([id, { em, title, why }]) => [id, { em, title, why }]));
}

export const GIFTS = [['😂', 'Funniest'], ['😍', 'Most beautiful'], ['💡', 'Cleverest idea'], ['🎨', 'Best colors'], ['🤗', 'I want to hug it'], ['😱', 'Scariest'], ['🏆', 'Looks so real'], ['🤪', 'Silliest'], ['🖼️', 'Put it on the fridge'], ['🦸', 'Super artist'], ['✨', 'Most magical'], ['🧐', 'So many details']];
export const giftsFor = (seed) => mix([...GIFTS.keys()], dice(`${seed}/gifts`)).slice(0, 6);
