// How hard is everybody when you pick them by name (Quick match)? Pretend children (hockey-kids.mjs) play each of the eight on every
// table. (STRONG in hockey-tables.js was set with this.)
//   node tests/hockey-ladder.mjs slow four,six 3          three matches on every table against each one
import { Sim } from '../hockey-sim.js';
import { RIVALS, asStrong } from '../hockey-tables.js';
import { PLACES } from '../hockey-around.js';
import { KIDS } from './hockey-kids.mjs';

/** One quick match. */
export function quick(id, place, speed, kid, seed, to = 5) {
  const sim = new Sim({ table: { things: place.things, drag: place.drag }, seats: [{ side: 0, robot: KIDS[kid] }, { side: 2, robot: asStrong(id, speed) }], speed, to, seed, even: true });
  while (sim.state !== 'over' && sim.t < 900) sim.step();
  return sim;
}
/** n matches on each table: how often the child won, their share of the goals, how long a match was. */
export function against(id, speed, kid, n = 1, places = PLACES, to = 5) {
  let won = 0, a = 0, b = 0, t = 0, longest = 0, all = 0;
  for (const p of places) for (let i = 0; i < n; i++) { const s = quick(id, p, speed, kid, 17 + i * 41, to); all++; won += s.winner === 0; a += s.score[0]; b += s.score[1]; t += s.t; longest = Math.max(longest, s.t); if (s.state !== 'over') throw new Error(`${id} on ${p.id}, ${speed}: a match that doesn't end`); }
  return { won: won / all, share: a / (a + b), t: t / all, longest };
}

if (process.argv[1]?.endsWith('hockey-ladder.mjs')) {
  const [, , speed = 'slow', kids = 'four,six', n = '3', who = ''] = process.argv;
  for (const kid of kids.split(',')) console.log(`${speed} ${kid}: ` + RIVALS.filter((r) => !who || who.split(',').includes(r.id)).map((r) => { const q = against(r.id, speed, kid, +n); return `${r.name} ${Math.round(q.won * 100)}% ${q.share.toFixed(2)} ${Math.round(q.t)}s`; }).join(' | '));
}
