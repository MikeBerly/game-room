// Roll Along's 3D roads are fair to a small, slow or wobbly hand: side roads lead back to the main road, jumps are cleared
// however softly or crookedly the ball is pushed, there's time to look after starting again, and nothing drops or traps a
// ball that's in the right place. (Each of these went wrong once.)
import { test } from 'node:test';
import assert from 'node:assert';
import { LEVELS3 } from '../roll3-levels.js';
import { buildLevel, jump, clouds, recall, ferry, lift, flames, rafts } from '../roll3-build.js';
import { themeOf } from '../roll3-themes.js';
import { newRun, step } from '../roll3-sim.js';
import { PIECES, pieceRoad } from '../roll3-pieces.js';
import { play } from './roll3-child.mjs';

const track = (def) => buildLevel(def, themeOf(def)), LEVELS = LEVELS3.map((def) => ({ def, T: track(def) }));
/** A little road: 14 m, whatever lay(b) puts there, and 12 m more. */
const road = (lay, theme = 'toy') => track({ id: 'try', world: 11, theme, make: (b) => { b.go(14); lay(b); b.go(12).finish(-2).go(6); } });
/** Puts the ball somewhere, at rest. */
function put(run, s, { x = 0, road: n = 0, h = 0.55 } = {}) {
  const r = run.track.roads[n], f = r.at(s, x, h);
  Object.assign(run.ball, { x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, on: true });
  Object.assign(run, { road: n, i: r.index(s), dir: [f.tx, f.ty, f.tz], up: [f.nx, f.ny, f.nz], nearT: 0 });
  return run;
}
/** Pushes for up to `sec` seconds; push is [right, forward] or a function of the run. True if it got there without a fall. */
function roll(run, push, sec, there = (r) => r.state === 'won') {
  const was = run.falls;
  for (let i = 0; i < sec * 120; i++) {
    step(run, ...(typeof push === 'function' ? push(run) : push));
    if (run.falls > was) return false;
    if (there(run)) return true;
  }
  return false;
}
const keepTo = (x, k = 1) => (r) => [Math.max(-1, Math.min(1, (x - r.x) * 0.6)) * k, k];

test('a side road leads back to the main road, level with it and with road to spare', () => {
  let n = 0;
  for (const { def, T } of LEVELS) T.roads.forEach((r, i) => {
    if (!i || r.s < 6) return; // (the short ones are ledges for a gem: the ball goes back the way it came)
    const what = `${def.id}, side road ${i}`;
    let at = null;
    for (let s = r.s - 4; s <= r.s; s += 0.5) { // a step up of a few centimetres is enough to stop a ball that's pushed softly
      const e = r.at(s), near = T.main.P.reduce((a, p) => (Math.hypot(p.x - e.x, p.y - e.y) + Math.abs(p.z - e.z) * 2 < Math.hypot(a.x - e.x, a.y - e.y) + Math.abs(a.z - e.z) * 2 ? p : a));
      assert.ok(Math.abs(near.z - e.z - 0.02) < 0.02, `${what}: the main road is ${(near.z - e.z).toFixed(2)} m above it, ${(r.s - s).toFixed(1)} m before its end`);
      at = near;
    }
    const next = T.main.segs.find((g) => g.s1 > at.s && !['flat', 'pipe'].includes(g.kind)), left = (next ? next.s0 : T.main.s) - at.s;
    assert.ok(left >= 6, `${what}: only ${left.toFixed(1)} m of road after it`);
    for (const push of [0.4, 0.7, 1]) assert.ok(roll(put(newRun(T), r.s - 6.5, { road: i }), (q) => (q.road ? keepTo(0, push)(q) : [0, 0]), 12, (q) => q.road === 0 && q.ball.on), `${what}: doesn't get to the main road when pushed at ${push}`);
    n++;
  });
  assert.ok(n > 15);
});

test('a jump is cleared however softly or crookedly the ball is pushed', () => {
  const PUSHES = [[0.4, 0], [1, 0], [0.8, 0.35], [0.8, -0.6]];
  const jumps = (T, from, edge, land, what) => {
    for (const [push, aside] of PUSHES) assert.ok(roll(put(newRun(T), from), (r) => { const a = r.s > edge - 7 ? aside : 0; return a ? [Math.sin(a) * push, Math.cos(a) * push] : keepTo(0, push)(r); }, 20, (r) => r.s > land && r.ball.on), `${what}, pushed at ${push}, ${aside} aside`);
  };
  let n = 0;
  for (const { def, T } of LEVELS) for (const pad of T.things.filter((t) => t.kind === 'boost' && !t.road)) {
    const gap = T.main.segs.find((g) => g.kind === 'gap' && g.s0 > pad.s && g.s0 - pad.s < 14);
    if (!gap || T.things.some((t) => t.s > pad.s && t.s < gap.s1 && t.kind !== 'hoop' && t.kind !== 'flag')) continue;
    jumps(T, pad.s - 2.5, gap.s0, gap.s1, `${def.id}, the jump of ${(gap.s1 - gap.s0).toFixed(1)} m at ${gap.s0.toFixed(0)}`);
    n++;
  }
  assert.ok(n > 15, `${n} jumps`);
  // and the longest any level should have
  for (const [theme, gap] of [['toy', 9], ['space', 14]]) { const T = road((b) => jump(b, gap).go(4), theme), edge = T.main.segs.find((g) => g.kind === 'gap').s0; jumps(T, 8, edge, edge + gap, `${theme}, ${gap} m`); }
});

test('nothing hits the ball right after a checkpoint', () => {
  const hits = ['hammer', 'spinner', 'stomper', 'jaws', 'pusher', 'swing', 'bumper', 'vent', 'rain'];
  for (const { def, T } of LEVELS) for (const c of T.checks) for (const t of T.things) {
    if (!t.road && hits.includes(t.kind) && t.s > c.s) assert.ok(t.s - c.s > 4.9, `${def.id}: ${t.kind} ${(t.s - c.s).toFixed(1)} m after the checkpoint at ${c.s.toFixed(0)}`);
  }
});

test('clouds come and go, but the one the ball is on waits', () => {
  const T = road((b) => clouds(b, 4), 'dream'), th = T.things.find((t) => t.kind === 'blink'), first = 1.6;
  const run = newRun(T);
  let there = false;
  for (let i = 0; i < 120 * 12 && !there; i++) { step(run, 0, 0); there = !th.bodies[0].off(run); }
  put(run, th.s + first);
  let others = 0;
  for (let i = 0; i < 120 * 12; i++) { step(run, 0, 0); others += th.bodies[1].off(run) ? 1 : 0; }
  assert.equal(run.falls, 0);
  assert.equal(run.on, th, 'still on it after twelve seconds');
  assert.ok(others > 120, 'the next one has come and gone meanwhile');
});

test('memory tiles: what they found stays, and a real one holds the ball a little past its edge', () => {
  const T = road((b) => recall(b, [1, 1, 0, 0]), 'dream'), th = T.things.find((t) => t.kind === 'memory'), real = th.bodies.filter((b) => b.good), run = newRun(T);
  const lit = (b) => !!run.D[b.slot], half = real[0].shapes[0].hx;
  assert.ok(roll(put(run, th.s + 1, { x: real[0].x }), [0, 0], 0.5, () => lit(real[0])), 'found the first');
  // out over the edge by a finger's width: it holds, and the false one beside it hasn't been touched
  const wrong = th.bodies.find((b) => !b.good && Math.abs(b.y - real[0].y) < 0.01 && b.x > real[0].x);
  put(run, th.s + 1, { x: real[0].x + half - 0.05 });
  for (let i = 0; i < 90; i++) step(run, 0, 0);
  assert.ok(run.falls === 0 && run.on === th && !lit(wrong));
  put(run, th.s + 1, { x: wrong.x + 0.3 });
  for (let i = 0; i < 120 * 4 && !run.falls; i++) step(run, 0, 0);
  for (let i = 0; i < 120 * 3; i++) step(run, 0, 0);
  assert.equal(run.falls, 1, 'a false one drops the ball');
  assert.ok(lit(real[0]) && lit(wrong), 'after the fall both are still known');
});

test('a ferry or a lift that waits for the ball brings it over, even if they never stop pushing', () => {
  for (const [name, lay] of [['ferry', (b) => ferry(b, 7, { ride: true })], ['lift', (b) => lift(b, 4)]]) {
    const T = road(lay);
    for (const push of [0.35, 0.7, 1]) for (const x of [-0.8, 0, 0.8]) assert.ok(roll(newRun(T), keepTo(x, push), 40), `${name}, pushed at ${push}, ${x} aside`);
  }
});

test('a see-saw lets the ball over from wherever it stopped', () => {
  const T = road((b) => b.put('tilt', 3.3, 0).gap(6.6)), at = T.things.find((t) => t.kind === 'tilt').s;
  for (const push of [0.4, 1]) for (const stop of [-2.5, -1, 0, 1, 2.5, 3.5]) {
    let rest = 0;
    assert.ok(roll(newRun(T), (r) => { const wait = r.s > at + stop && rest < 200; rest += wait ? 1 : 0; return [Math.max(-1, Math.min(1, -r.x)) * push, wait ? 0 : push]; }, 40), `stopped at ${stop}, then pushed at ${push}`);
  }
});

test('an almost four-year-old gets through Dino Valley: slow to react, a wobbly finger, looking away now and then', () => {
  for (const { def, T } of LEVELS.filter((l) => l.def.theme === 'dino')) { // (the helper is always on there)
    const r = play(T, 'four', { help: true, seed: 77 });
    assert.ok(r.won && r.falls.length < 3, `${def.id}: ${r.won ? 'done' : `not done (${r.where})`}, ${r.falls.length} falls`);
  }
});

test('an almost six-year-old gets over the holes in the Forever Road, in space too, where things fall slowly', () => {
  for (const p of PIECES.filter((q) => q.g === 3)) for (const theme of ['toy', 'space']) {
    const T = track(pieceRoad({ id: 'try', theme, list: [[p.id, 1]], k: 0.5, pile: null })), runs = [11, 12].map((seed) => play(T, 'six', { seed, limit: 60, most: 9 }));
    const falls = runs.reduce((n, r) => n + r.falls.length, 0) / 2;
    assert.ok(runs.every((r) => r.won) && falls < 2.4, `${p.name} (${theme}): ${falls.toFixed(1)} falls each time`); // (there are three hearts)
  }
});

/* Dragon Mountain (roll3-fire.js) */
const MOUNTAIN = LEVELS.filter(({ def }) => def.theme === 'dragon');
/** What a thing does in `sec` seconds, every 1/60 s: each body that hurts or shows, as [t, body, hurts, how big it shows]. */
const watch = (T, th, sec) => { const run = newRun(T), out = []; for (let t = 0; t < sec; t += 1 / 60) { run.clock = t; th.bodies.forEach((b, i) => out.push([t, i, !!b.kick && !b.off?.(run), b.hide ? b.hide(run) : 1])); } return out; };

test('fire: it always glows before it burns, and there is time to roll through', () => {
  let n = 0;
  for (const { def, T } of MOUNTAIN) for (const th of T.things.filter((q) => q.kind === 'vent')) {
    n++;
    const w = watch(T, th, 12), hurts = w.filter((q) => q[1] === 0).map((q) => q[2]), glow = w.filter((q) => q[1] === 1).map((q) => q[3]);
    let calm = 0, longest = 0;
    hurts.forEach((h, i) => { calm = h ? 0 : calm + 1; longest = Math.max(longest, calm); if (h && !hurts[i - 1] && i > 30) assert.ok(Math.max(...glow.slice(i - 24, i)) > 0.6, `${def.id}: no warning at ${th.s.toFixed(0)}`); });
    assert.ok(longest > 1.3 * 60, `${def.id}: fire at ${th.s.toFixed(0)} only stops for ${(longest / 60).toFixed(1)} s`);
    const run = newRun(T); run.help = true;
    for (let t = 0; t < 5; t += 0.1) { run.clock = t; assert.ok(th.bodies[0].off(run), 'with the helper it never hurts'); }
  }
  assert.ok(n > 40);
});

test('fireballs: a ring shows where each one lands, at least a second before', () => {
  let n = 0;
  for (const { def, T } of MOUNTAIN) for (const th of T.things.filter((q) => q.kind === 'rain')) {
    n++;
    const run = newRun(T), q = new Array(12).fill(0), seen = [];
    for (let i = 0; i < th.bodies.length; i += 2) {
      const [fire, ring] = [th.bodies[i], th.bodies[i + 1]];
      let since = null, at = null, was = false;
      for (let t = 0; t < 14; t += 1 / 60) {
        run.clock = t;
        const shows = ring.hide(run) > 0, p = [...ring.pose(t, run, q)].slice(0, 3);
        if (shows && (!at || Math.hypot(p[0] - at[0], p[1] - at[1]) > 0.1)) { since = t; at = p; }
        if (!shows) { if (was && at) { const f = fire.pose(t, run, q); assert.ok(Math.hypot(f[0] - at[0], f[1] - at[1]) < 0.3, `${def.id}: it lands beside its ring`); if (since > 0.1) assert.ok(t - since > 1, `${def.id}: the ring only shows for ${(t - since).toFixed(1)} s`); seen.push(i); } at = null; }
        was = shows;
      }
    }
    assert.ok(seen.length > 8);
  }
  assert.ok(n >= 5);
});

test('rafts: whoever waits on one is carried along, and with the next one beside it rolls across', () => {
  const T = road((b) => rafts(b, 3, { P: 5 }), 'dragon'), th = T.things.find((q) => q.kind === 'rafts'), run = put(newRun(T), th.s + 1.6);
  run.clock = 0;
  for (let i = 0; i < 120 * 12; i++) { step(run, 0, 0); assert.ok(!run.falls, 'it keeps the ball'); }
  for (const { def, T: L } of MOUNTAIN) for (const r of L.things.filter((q) => q.kind === 'rafts')) { // (side by side, all of them and the road, at some moment: a little more than the ball is wide)
    const q = new Array(12).fill(0), z = newRun(L), pose = (i, t) => { z.clock = t; return [...r.bodies[i].pose(t, z, q)]; }, across = (i, t) => { const p = pose(i, t), f = L.main.at(r.s); return (p[0] - f.x) * f.rx + (p[1] - f.y) * f.ry; };
    r.bodies.forEach((_, i) => { let best = 9; for (let t = 0; t < 12; t += 0.05) best = Math.min(best, i ? Math.abs(across(i, t) - across(i - 1, t)) : Math.abs(across(0, t))); assert.ok(best < 1.6, `${def.id}: raft ${i} never comes near the one before`); });
  }
});

test('flames() lights the same letters together, and a and b in turn', () => {
  const T = road((b) => flames(b, ['ab', 'b.'], { P: 3 }), 'dragon'), v = T.things.filter((q) => q.kind === 'vent'), run = newRun(T), on = (t) => { run.clock = t; return v.map((q) => !q.bodies[0].off(run)); };
  assert.equal(v.length, 3);
  let both = 0;
  for (let t = 0; t < 9; t += 0.05) { const [a, b, c] = on(t); assert.equal(b, c); if (a && b) both++; }
  assert.equal(both, 0);
});
