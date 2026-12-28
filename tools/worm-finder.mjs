/*
 * worm-finder.mjs — finds Worm Genius levels: starts from a random board and keeps changing it a little, holding on
 * to the changes that make it harder for someone who moves worms without a plan, until it's as hard as asked for.
 * Then it takes away everything that isn't needed. Run it for a while, then choose with worm-picker.mjs.
 *
 *   node tools/worm-finder.mjs out.jsonl seconds seed 'spec as JSON'
 *   spec: { shapes: [names] | letters: 'ABC', kind: 'plain' | 'lid' | 'tunnel' | 'gate' | 'mix', feel: [low, high], par: most moves, least: fewest moves,
 *           giant: true (with a worm of 8 squares or more) }
 */
import { appendFileSync } from 'node:fs';
import { rate as rateAny, dice } from '../worms-rate.js';
import { toText, fromText, problem } from '../worms-rules.js';
import { boardMaker } from '../worms-make.js';
import { SHAPES, LETTERS } from '../worms-shapes.js';

/** How hard a level feels (worms-rate.js), or null if it can't be solved or is too much to look at. */
export function rate(lv, options) {
  const s = rateAny(lv, options);
  return !s || s.stuck ? null : { par: s.moves, parks: s.parks, looked: s.looked, dead: +s.dead.toFixed(2), feel: +s.feel.toFixed(2), first: s.first, plan: s.plan };
}

/* ---------- making and changing boards (worms-make.js), and keeping the good ones ---------- */
const LEVEL_COLORS = [0, 1, 3, 2, 5, 4, 6, 7];
function maker(r, spec) {
  const pick = (a) => a[Math.floor(r() * a.length)], kind = spec.kind || 'plain', wants = (k) => kind === k || (kind === 'mix' && (spec.mix || ['lid', 'tunnel']).includes(k));
  const make = boardMaker(r, { count: spec.count, len: spec.len, giant: spec.giant, lid: wants('lid'), tunnel: wants('tunnel'), gate: wants('gate') });
  return {
    ...make,
    start() {
      const name = pick(spec.names), lv = make.start(fromText(`${spec.boards[name]}~~~~`));
      return lv && { ...lv, name };
    },
  };
}
const without = (lv, i) => ({ ...lv, worms: lv.worms.filter((_, j) => j !== i), holes: lv.holes.filter((o) => o.color !== lv.worms[i].color).map((o) => ({ ...o, lid: Math.min(o.lid, lv.worms.length - 2) })) });

/** Does everything on the board matter? The special thing must make it harder (or possible) than without it. */
function earns(lv, s, spec) {
  if (lv.holes.some((o) => o.lid)) {
    const open = rate({ ...lv, holes: lv.holes.map((o) => ({ ...o, lid: 0 })) }, { tries: 60 });
    if (open && open.par >= s.par) return false;
  }
  for (const what of ['tunnels', 'gate']) {
    if (what === 'tunnels' ? !lv.tunnels.length : !lv.gate) continue;
    // the mouths, or the door, walled up: it should be impossible, or take longer
    const shut = what === 'tunnels' ? lv.tunnels.flat() : [lv.gate.door];
    const floor = lv.floor.map((f, c) => f && !shut.includes(c));
    const walled = rate({ ...lv, floor, tunnels: what === 'tunnels' ? [] : lv.tunnels, gate: what === 'gate' ? null : lv.gate }, { tries: 60 });
    if (walled && walled.par <= s.par) return false;
  }
  if (lv.gate) {
    // and if the door were always open, it should be easier
    const open = rate({ ...lv, gate: null }, { tries: 60 });
    if (open && open.par >= s.par) return false;
  }
  return true;
}

if (process.argv[1]?.endsWith('worm-finder.mjs') && process.argv[2]) {
  const [, , out, secs, seed, text] = process.argv, spec = JSON.parse(text), r = dice(+seed * 7919 + 13);
  spec.boards = spec.letters ? LETTERS : SHAPES;
  spec.names = spec.letters ? [...spec.letters] : spec.shapes || Object.keys(SHAPES);
  const M = maker(r, spec), [low, high] = spec.feel || [5, 9], t0 = Date.now(), over = () => Date.now() - t0 > secs * 1000;
  const score = (lv) => {
    if (problem(lv) || (spec.giant && lv.worms.every((v) => v.cells.length < 8))) return null; // a giant stays a giant
    const s = rate(lv, { cap: spec.cap || 7000 });
    if (!s) return null;
    s.score = s.feel - Math.max(0, s.par - (spec.par || 14)) * 0.8;
    return s;
  };
  let runs = 0, kept = 0;
  while (!over()) {
    const want = low + r() * (high - low);
    let lv = M.start(), s = lv && score(lv);
    if (!s) continue;
    runs++;
    let stale = 0;
    const lim = Date.now() + (spec.each || 9) * 1000;
    while (s.score < want && stale < 420 && Date.now() < lim && !over()) {
      stale++;
      const b = M.change(lv), t = b && score(b);
      if (!t || t.score < s.score - 0.04 * r()) continue;
      if (t.score > s.score + 0.02) stale = 0;
      lv = b;
      s = t;
    }
    if (s.score < Math.min(want, low + 0.5)) continue;
    // Take away any worm that isn't needed.
    for (let i = lv.worms.length - 1; i >= 0 && lv.worms.length > 3; i--) {
      const b = without(lv, i), t = score(b);
      if (t && t.score >= s.score - 0.35) (lv = b), (s = t), (i = lv.worms.length);
    }
    for (const o of lv.holes) {
      if (!o.lid) continue;
      const was = o.lid;
      o.lid = 0;
      const t = score(lv);
      if (t && t.score >= s.score - 0.2) s = t;
      else o.lid = was;
    }
    if (!earns(lv, s, spec)) continue;
    // colors in the order that's easiest to tell apart, shuffled
    const cs = LEVEL_COLORS.slice(0, Math.max(6, lv.worms.length)).sort(() => r() - 0.5), of = new Map(lv.worms.map((v, i) => [v.color, cs[i]]));
    lv.worms.forEach((v) => (v.color = of.get(v.color)));
    lv.holes = lv.holes.filter((o) => of.has(o.color)).map((o) => ({ ...o, color: of.get(o.color) }));
    const fin = rate(lv, { cap: spec.cap || 7000, tries: 900, seed: 99 });
    if (!fin || fin.feel < low - 0.4) continue;
    // Nobody should be able to just go home at the start, and it should take a few moves with some choice in them.
    if (fin.plan[0].home || fin.par < (spec.least || (lv.gate ? 4 : 5)) || fin.looked < 60 || fin.first < 3) continue;
    kept++;
    const { plan, ...rest } = fin;
    appendFileSync(out, JSON.stringify({ name: lv.name, kind: spec.kind || 'plain', ...rest, worms: lv.worms.length, free: M.free(lv).length, code: toText(lv) }) + '\n');
  }
  console.log(JSON.stringify({ kind: spec.kind, feel: spec.feel, seed: +seed, runs, kept }));
}
