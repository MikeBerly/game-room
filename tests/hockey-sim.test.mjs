// Air hockey's rules (hockey-sim.js), without a screen: a puck is never lost or stuck, a goal counts for the right player, a quick
// finger can't push the puck through anything, and the same game always goes the same way.
import { test } from 'node:test';
import assert from 'node:assert';
import { Sim, SPEEDS, LATE } from '../hockey-sim.js';
import { THINGS } from '../hockey-things.js';
import { RIVALS, MATCHES, seatsFor } from '../hockey-tables.js';
import { STEP, fromSide, toSide } from '../hockey-math.js';
import { KIDS } from './hockey-kids.mjs';

const people = (...sides) => sides.map((side) => ({ side }));
/** A table with the puck where you want it. */
function table(o, x, y, vx = 0, vy = 0) {
  const sim = new Sim({ seats: people(0, 2), ...o });
  sim.wait = 0; sim.state = 'play';
  return { sim, p: x == null ? null : sim.puck(x, y, { vx, vy }) };
}
function run(sim, secs, each) {
  const heard = [];
  for (let i = 0; i < secs / STEP; i++) { sim.step((name, d) => heard.push([name, d])); if (each?.(heard) === true) break; }
  return heard;
}
const names = (heard) => heard.map((h) => h[0]);

test('a goal counts for whoever is on the other side, and the next puck is for the one who let it in', () => {
  for (const [vy, own, foe] of [[-9, 0, 1], [9, 1, 0]]) {
    const { sim } = table({}, 0, 3 * Math.sign(vy), 0, vy);
    sim.aim(own, 4, fromSide(own ? 2 : 0, 0, 1).y); // (out of the way)
    const heard = run(sim, 1.5, (h) => h.at(-1)?.[0] === 'goal');
    assert.equal(names(heard).at(-1), 'goal');
    assert.equal(sim.score[foe], 1); assert.equal(sim.score[own], 0);
    const serve = run(sim, 4, (h) => h.at(-1)?.[0] === 'serve').at(-1);
    assert.equal(serve[1].q.i, own);
    assert.ok(Math.sign(serve[1].y) === Math.sign(vy), 'the new puck is on their half');
  }
});

test('the last goal ends the game', () => {
  const { sim } = table({ to: 1 }, 0, 4, 0, 9);
  sim.aim(1, 4, 7);
  run(sim, 3, () => sim.state === 'over');
  assert.equal(sim.state, 'over'); assert.equal(sim.winner, 0);
  assert.ok(sim.t < 1.5, 'at once');
});

test('three or four round the table: whoever has let in too many is out, their side is closed, and the last one wins', () => {
  for (const sides of [[0, 1, 2], [0, 1, 2, 3]]) {
    const sim = new Sim({ seats: people(...sides), lives: 2, h: 6.6 }), out = [];
    sim.wait = 0; sim.state = 'play';
    for (const side of sides.slice(1)) for (let n = 0; n < 2; n++) {
      sim.pucks = [];
      const q = sim.players.find((k) => k.side === side), a = fromSide(side, 0, 2.6, 5, 6.6), b = fromSide(side, 0, 0, 5, 6.6), l = Math.hypot(a.x - b.x, a.y - b.y), e = fromSide(side, 3.4, 1.2, 5, 6.6);
      q.x = q.tx = e.x; q.y = q.ty = e.y;
      sim.wait = 0; sim.state = 'play';
      sim.puck(a.x, a.y, { vx: ((b.x - a.x) / l) * 9, vy: ((b.y - a.y) / l) * 9 });
      out.push(...run(sim, 1, (h) => h.at(-1)?.[0] === 'goal').filter((h) => h[0] === 'out').map((h) => h[1].q?.side ?? h[1].own?.side));
      if (n) assert.ok(q.out, `side ${side} is out after two`);
    }
    assert.equal(sim.players[sim.winner].side, 0);
    assert.equal(sim.state, 'over');
  }
});

test('however fast a finger goes, the paddle stays in its own half and the puck is never pushed through a rail or a paddle', () => {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const speed of Object.keys(SPEEDS)) for (let game = 0; game < 12; game++) {
    const { sim } = table({ speed, to: 99 }, rnd() * 6 - 3, -4);
    let x = 0, y = -5;
    run(sim, 25, () => {
      if (rnd() < 0.06) { const p = sim.pucks[0]; [x, y] = rnd() < 0.7 && p ? [p.x + rnd() - 0.5, p.y + rnd() - 0.5] : [rnd() * 14 - 7, rnd() * 20 - 10]; }
      sim.aim(0, x, y); sim.aim(1, -x, 6);
      const a = sim.players[0]; // (it gives way by a hair when the puck is squeezed against a rail)
      assert.ok(a.y <= 0 - a.R + 0.1 && a.y >= -8 + a.R - 0.1 && Math.abs(a.x) <= 5 - a.R + 0.1, `paddle at ${a.x}, ${a.y}`);
      for (const p of sim.pucks) {
        const inGoal = Math.abs(p.y) > 7.5 && Math.abs(p.x) < 2.4;
        assert.ok(Math.abs(p.x) <= 5 - p.r + 1e-6 && (inGoal || Math.abs(p.y) <= 8 - p.r + 1e-6), `puck at ${p.x}, ${p.y}`);
      }
    });
  }
});

test('even a soft push sends the puck over to the other side', () => {
  for (const speed of ['slow', 'fast', 'zoom']) for (const aside of [0, 0.25, -0.3]) {
    const { sim, p } = table({ speed }, aside, -4.2);
    sim.players[0].x = sim.players[0].tx = 0; sim.players[0].y = sim.players[0].ty = -6.4;
    sim.aim(1, 4, 7);
    let y = -6.4;
    run(sim, 6, () => { y = Math.min(-4.6, y + 1.6 * STEP); sim.aim(0, 0, y); return p.y > 1; });
    assert.ok(p.y > 1, `${speed}, ${aside}: it got to ${p.y.toFixed(1)}`);
  }
});

test('a puck that lies where nobody can get it comes back into play', () => {
  for (const [x, y] of [[0, 0], [4.5, 0.02], [-4.5, 0], [4.4, 7.4], [-4.4, -7.4]]) {
    const { sim } = table({}, x, y);
    let last = 0;
    run(sim, 12, () => { const p = sim.pucks[0]; if (p && Math.hypot(p.x - x, p.y - y) > 1.2) last = sim.t; return last > 0; });
    assert.ok(last > 0, `it stayed at ${x}, ${y}`);
  }
});

test('a puck that is stuck between a paddle, a rail and something else jumps out', () => {
  const { sim, p } = table({ table: { things: [['bumper', { x: 3.6, y: 0.6, r: 0.8, kick: 9 }]] } }, 4.5, -0.6);
  let hops = 0, far = 0;
  run(sim, 8, (h) => { sim.aim(0, 4.1, -1.3); if (h.at(-1)?.[0] === 'hop') hops++; far = Math.max(far, Math.hypot(p.x - 4.5, p.y + 0.6)); return far > 2; });
  assert.ok(far > 2, 'it got away');
});

test('the helper’s friend keeps slow pucks out, and it is not there without the helper', () => {
  const goals = (help) => {
    let n = 0;
    for (let i = 0; i < 40; i++) {
      const { sim } = table({ seats: [{ side: 0, help }, { side: 2 }], speed: 'slow', seed: i + 1 }, (i % 9) - 4, 2, ((i * 7) % 11) - 5, -6);
      sim.aim(0, 4, -1);
      n += names(run(sim, 5, (h) => h.at(-1)?.[0] === 'goal')).includes('goal');
    }
    return n;
  };
  const alone = goals(false), helped = goals(true);
  assert.ok(alone >= 8, `${alone} went in without it`);
  assert.ok(helped <= alone * 0.55, `${helped} instead of ${alone}`);
});

test('late in a match both goals grow, so that it comes to an end', () => {
  const { sim } = table({}, 0, 0);
  const g = sim.players.map((p) => p.goal.g);
  sim.t = LATE - 0.1;
  assert.ok(names(run(sim, 0.5)).includes('late'));
  run(sim, 60);
  sim.players.forEach((p, i) => assert.ok(p.goal.g > g[i] * 1.35 && p.goal.g < 5 - 1.2, `${g[i]} became ${p.goal.g}`));
});

test('the same game goes the same way every time, on every iPad', () => {
  for (const m of [MATCHES[0], MATCHES[12], MATCHES.at(-1)]) {
    const play = () => { const seats = seatsFor(m); seats[0].robot = KIDS.six; const sim = new Sim({ table: m.table, seats, seed: 42 }); let sum = 0; run(sim, 40, () => { for (const p of sim.pucks) sum += p.x + p.y * 3; }); return [sum, ...sim.score]; };
    assert.deepEqual(play(), play());
  }
});

test('every table is made of things that exist, and every special star can be earned there', () => {
  const kinds = (t) => [...(t.things || []), ...(t.phases || []).flatMap((f) => f[1])].map(([kind]) => kind);
  const NEEDS = { bumper: 'bumper', train: 'train', hatch: 'eggs', tail: 'tail', jelly: 'jelly', spin: 'spinner', planet: 'planet', moon: 'moons', boost: 'boost', pop: 'surprises', through: 'portals', gift: 'surprises' };
  assert.equal(RIVALS.length, 8); assert.equal(MATCHES.length, 24);
  assert.equal(new Set(MATCHES.map((m) => m.id)).size, 24);
  for (const m of MATCHES) {
    const on = kinds(m.table), [deed, n, words] = m.star;
    for (const k of on) assert.ok(THINGS[k], `${m.id}: ${k}`);
    assert.ok(n > 0 && words, m.id);
    if (NEEDS[deed]) assert.ok(on.includes(NEEDS[deed]), `${m.id}: "${words}" without a ${NEEDS[deed]}`);
  }
});

test('every table, for every side, sees itself as the near one', () => {
  for (let side = 0; side < 4; side++) for (const [u, d] of [[0, 0], [2, 1], [-3, 4]]) {
    const q = fromSide(side, u, d, 5, 6.6), b = toSide(side, q.x, q.y, 5, 6.6);
    assert.ok(Math.abs(b.u - u) < 1e-9 && Math.abs(b.d - d) < 1e-9);
  }
});
