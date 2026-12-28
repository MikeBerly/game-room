// What worms may do (worms-rules.js), and the solver (worms-solve.js) checked against a plain brute-force search.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulesOf, fromText, toText, problem, turned, around } from '../worms-rules.js';
import { solve } from '../worms-solve.js';
import { rng } from '../puzzles.js';

test('a puzzle written as text comes back the same', () => {
  const text = '.o.../xx.../.....~0cu,3el~02,331~4a~b8', lv = fromText(text);
  assert.deepEqual({ w: lv.w, h: lv.h, rocks: lv.rocks, tunnels: lv.tunnels, gate: lv.gate }, { w: 5, h: 3, rocks: [1], tunnels: [[4, 10]], gate: { button: 11, door: 8 } });
  assert.deepEqual(lv.worms, [{ color: 0, cells: [12, 7] }, { color: 3, cells: [14, 13] }]);
  assert.deepEqual(lv.holes, [{ color: 0, cell: 2, lid: 0 }, { color: 3, cell: 3, lid: 1 }]);
  assert.equal(toText(lv), text);
});
test('worms go forward only, unless they may be pulled by the tail', () => {
  const lv = fromText('...../.....~07rr~04~~'); // head on 7, body to the right
  const one = rulesOf(lv), two = rulesOf(lv, { twoWay: true }), now = one.start();
  assert.deepEqual(now, [[7, 8, 9]]);
  assert.deepEqual(one.ways(now, 0), [['head', 2], ['head', 6]]);
  assert.equal(one.step(now, 0, 'tail', 4), null);
  assert.deepEqual(two.step(now, 0, 'tail', 4), { cells: null, home: true });
  assert.deepEqual(one.step(now, 0, 'head', 6), { cells: [6, 7, 8] });
  assert.equal(one.step(now, 0, 'head', 8), null, 'not into its own body');
  assert.deepEqual(rulesOf(fromText('../..~00rdl~~~')).step([[0, 1, 3, 2]], 0, 'head', 2), { cells: [2, 0, 1, 3] }, 'but its own tail moves out of the way');
});
test('a lid opens when enough worms are home, and a hole is in the way until its worm is', () => {
  assert.equal(problem(fromText('...../.....~01l,17l~02,12~~')), 'on top of each other');
  const lv = fromText('...../.....~01l,17l~021,15~~'), R = rulesOf(lv), s = R.start(); // red's hole (2) has a lid, blue's is 5
  assert.equal(problem(lv), '');
  assert.equal(R.step(s, 0, 'head', 2), null, 'red waits for the lid');
  assert.equal(R.lidLeft(s, lv.holes[0]), 1);
  assert.equal(R.step([[6, 7], [1, 0]], 0, 'head', 5), null, 'not into the wrong hole');
  assert.deepEqual(R.step([s[0], null], 0, 'head', 2), { cells: null, home: true });
  assert.deepEqual(R.step([[6, 7], null], 0, 'head', 5), { cells: [5, 6] }, 'an empty hole is just ground');
});
test('a tunnel carries the head straight through, if the other mouth is clear', () => {
  const lv = fromText('....../......~01l,1ar~05,1b~28~'); // mouths on 2 and 8
  const R = rulesOf(lv);
  assert.deepEqual(R.step([[1, 0], [10, 11]], 0, 'head', 2), { cells: [8, 2], hop: 8 });
  assert.equal(R.step([[1, 0], [8, 9]], 0, 'head', 2), null, 'someone is lying on the other mouth');
});
test('a gate lets a worm in only while the button is pressed, by itself if it is long enough', () => {
  const lv = fromText('....../......~02l,16r~05,1b~~93'); // button on 9, door on 3
  const R = rulesOf(lv);
  assert.equal(R.step([[2, 1], [6, 7]], 0, 'head', 3), null);
  assert.deepEqual(R.step([[2, 1], [9, 10]], 0, 'head', 3), { cells: [3, 2] });
  assert.equal(R.open([[2, 1], [9, 10]]), true);
  assert.deepEqual(R.step([[2, 8, 9], [6, 7]], 0, 'head', 3), { cells: [3, 2, 8] });
});

/* ---------- the solver ---------- */
function brute(lv, twoWay) {
  const R = rulesOf(lv, { twoWay }), key = (s) => s.map((c) => (c ? c.join('.') : '-')).join('|');
  let line = [R.start()];
  const seen = new Set([key(line[0])]);
  for (let d = 0; line.length; d++) {
    const next = [];
    for (const s of line) {
      if (s.every((c) => !c)) return d;
      for (let i = 0; i < s.length; i++) {
        const at = [s], here = new Set([key(s)]);
        for (const x of at)
          for (const [end, c] of R.ways(x, i)) {
            const r = R.step(x, i, end, c), y = x.map((v, j) => (j === i ? r.cells : v)), k = key(y);
            if (here.has(k)) continue;
            here.add(k);
            if (!r.home) at.push(y);
            if (!seen.has(k)) seen.add(k), next.push(y);
            if (seen.size > 5000) return null;
          }
      }
    }
    line = next;
  }
  return 'stuck';
}
function random(r, { lids, tunnel, gate }) {
  const w = 3 + Math.floor(r() * 3), h = 3 + Math.floor(r() * 2), n = 2 + Math.floor(r() * 2);
  const lv = { w, h, floor: Array.from({ length: w * h }, () => r() > 0.08), rocks: [], worms: [], holes: [], tunnels: [], gate: null };
  const left = new Set(lv.floor.flatMap((f, c) => (f ? [c] : []))), take = (from = [...left]) => {
    const c = from[Math.floor(r() * from.length)];
    left.delete(c);
    return c;
  };
  for (let k = 0; k < n; k++) lv.holes.push({ color: k, cell: take(), lid: lids && r() < 0.5 ? 1 + Math.floor(r() * (n - 1)) : 0 });
  if (tunnel) lv.tunnels.push([take(), take()]);
  if (gate) lv.gate = { door: take(), button: [...left][Math.floor(r() * left.size)] };
  for (let k = 0; k < n; k++) {
    const cells = [take()], long = 2 + Math.floor(r() * 4);
    while (cells.length < long) {
      const o = around(cells.at(-1), w, h).filter((c) => left.has(c));
      if (!o.length) break;
      cells.push(take(o));
    }
    lv.worms.push({ color: k, cells });
  }
  return [...lv.holes.map((o) => o.cell), ...lv.tunnels.flat(), ...lv.worms.flatMap((v) => v.cells), ...(gate ? [lv.gate.door, lv.gate.button] : [])].includes(undefined) || problem(lv) ? null : lv;
}
for (const [name, kind] of Object.entries({ plain: {}, lids: { lids: true }, tunnels: { tunnel: true }, gates: { gate: true }, everything: { lids: true, tunnel: true, gate: true } }))
  test(`the solver finds the fewest moves on random boards: ${name}`, () => {
    const r = rng(name.length * 977);
    let solved = 0, stuck = 0;
    for (let tries = 0; tries < 400 && solved < 9; tries++) {
      const lv = random(r, kind);
      if (!lv) continue;
      const twoWay = tries % 3 === 0, b = brute(lv, twoWay), s = solve(lv, { twoWay, cap: 40000 });
      if (b === null || !s) continue;
      if (b === 'stuck') {
        assert.ok(s.stuck, toText(lv));
        stuck++;
        continue;
      }
      assert.equal(s.moves, b, toText(lv));
      solved++;
      const R = rulesOf(lv, { twoWay });
      let now = R.start();
      for (const p of s.plan)
        for (const [end, c] of p.way) {
          const step = R.step(now, p.worm, end, c);
          assert.ok(step, `a move that isn't allowed: ${toText(lv)}`);
          now = now.map((x, j) => (j === p.worm ? step.cells : x));
        }
      assert.ok(now.every((c) => !c));
      const t = turned(lv, 1 + (tries % 7));
      assert.equal(problem(t), '');
      assert.equal(solve(t, { twoWay, cap: 40000 }).moves, b, 'turned round it takes just as many');
    }
    assert.ok(solved >= 5, `only ${solved} solved`);
  });
