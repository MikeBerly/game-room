// Pretend children play air hockey: slow to react, a wobbly hand, going for the puck and forgetting the goal. They show whether
// a table is as hard as it was meant to be. (`ease` in hockey-tables.js was set with these.)
//   node tests/hockey-kids.mjs slow two,four 10            every table ten times each, on Slow
//   node tests/hockey-kids.mjs fast six,grown 20 bear1     only this one
// For each: how often they won, the goals, how long a match was, and how often they earned the special star.
import assert from 'node:assert';
import { Sim } from '../hockey-sim.js';
import { MATCHES, seatsFor, tuneOf } from '../hockey-tables.js';
import { inside } from '../hockey-math.js';

/** A very little one: goes straight for the puck, a bit late, and leaves the goal wide open. */
const Z = {};
function chase(sim, p) {
  const b = p.brain, t = sim.t;
  b.seen ||= []; b.v = 9; b.acc = 60;
  if (t < (b.tick || 0)) return;
  b.tick = t + 1 / 30;
  const q = sim.pucks.filter((k) => !(k.air > 0.1)).reduce((a, k) => (!a || k.y < a.y ? k : a), null);
  b.seen.push(q ? { t, x: q.x, y: q.y } : { t, x: 0, y: -4 });
  while (b.seen.length > 1 && b.seen[1].t <= t - 0.38) b.seen.shift();
  if (t > (b.next || 0)) { b.next = t + 0.5 + sim.rnd() * 0.7; b.ox = (sim.rnd() - 0.5) * 2; b.oy = -sim.rnd() - 0.2; b.push = sim.rnd() < 0.6; }
  const s = b.seen[0], near = s.y < 0.2;
  inside(p.zone, near ? s.x + b.ox : Math.sin(t * 0.7) * 2 + b.ox, near ? s.y + (b.push ? 0.8 : b.oy) : -4.5 + b.oy, Z);
  p.tx = Z.x; p.ty = Z.y;
}
/** The others play like the robots (what the numbers mean: hockey-robots.js), only later and less exactly. */
export const KIDS = {
  two: { child: true, think: chase },
  four: { child: true, react: 0.45, v: 8, acc: 50, power: 9, miss: 1.7, aim: 0.55, bank: 0, out: 2.8, rest: 1.1, smart: 0 },
  six: { child: true, react: 0.32, v: 15, acc: 100, power: 14, miss: 1, aim: 0.32, bank: 0.05, out: 2.5, rest: 0.6, smart: 0.3 },
  grown: { child: true, react: 0.23, v: 25, acc: 220, power: 23, miss: 0.6, aim: 0.16, bank: 0.15, out: 2.2, rest: 0.35, smart: 0.7 },
};
/** One whole match. `each` looks at the table after every step. */
export function match(m, speed, kid, seed, { help = speed === 'slow', most = 600, each = null } = {}) {
  const seats = seatsFor(m, { help });
  seats[0].robot = KIDS[kid];
  const sim = new Sim({ table: m.table, seats, speed, to: m.to || 5, seed, first: 0, tune: tuneOf(m, speed) }), heard = {};
  while (sim.state !== 'over' && sim.t < most) {
    sim.step((name) => { heard[name] = (heard[name] || 0) + 1; });
    each?.(sim);
  }
  const [deed, n] = m.star, done = deed === 'rally' ? Math.max(sim.best, sim.rally) : sim.deeds[deed] || 0;
  return { over: sim.state === 'over', won: sim.winner === 0, t: sim.t, me: sim.score[0], foe: sim.score[1], star: done >= n, heard, sim };
}

/** Plays every table `n` times. No puck may ever leave it. */
export function season(speed, kid, n, seed) {
  const lost = (sim) => { for (const p of sim.pucks) assert.ok(Math.abs(p.x) < 5.05 && Math.abs(p.y) < 8.7, `a puck at ${p.x}, ${p.y}`); };
  return MATCHES.map((m) => {
    const R = Array.from({ length: n }, (_, i) => match(m, speed, kid, seed + i * 37, { each: lost }));
    assert.ok(R.every((r) => r.over), `${m.id} on ${speed}: a match that doesn't end`);
    return { id: m.id, won: R.filter((r) => r.won).length / n, star: R.filter((r) => r.star).length, t: R.reduce((a, r) => a + r.t, 0) / n, R };
  });
}
/** How many they won, of all tables together; and which ones are bad. */
export const all = (S) => S.reduce((a, s) => a + s.won, 0) / S.length;
export const say = (S, bad) => S.filter(bad).map((s) => `${s.id} ${Math.round(s.won * 100)}%`).join(', ');

if (process.argv[1]?.endsWith('hockey-kids.mjs')) {
  const [, , speed = 'fast', kids = 'four,six,grown', N = '10', ...ids] = process.argv;
  for (const m of MATCHES.filter((q) => !ids.length || ids.includes(q.id))) {
    const out = kids.split(',').map((kid) => {
      const R = Array.from({ length: +N }, (_, i) => match(m, speed, kid, 11 + i * 37)), avg = (f) => R.reduce((a, r) => a + f(r), 0) / R.length;
      return `${kid}: won ${String(Math.round(avg((r) => +r.won) * 100)).padStart(3)}%, ${avg((r) => r.me).toFixed(1)}-${avg((r) => r.foe).toFixed(1)}, ${String(Math.round(avg((r) => r.t))).padStart(3)} s, star ${String(Math.round(avg((r) => +r.star) * 100)).padStart(3)}%${R.every((r) => r.over) ? '' : ' NOT FINISHED'}`;
    });
    console.log(m.id.padEnd(9), out.join(' | '));
  }
}
