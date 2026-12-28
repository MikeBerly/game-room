// Pretend children for Rescue Team, without a picture: they roll the ball and press the buttons in all kinds of ways, on one iPad
// (play) or on two with a slow network between them (playTwo). Everybody has to get home whatever they do.
import assert from 'node:assert';
import { buildLevel } from '../roll3-build.js';
import { newRun, step, STEP } from '../roll3-sim.js';
import { Roller, Helper } from '../rescue3-robot.js';
import { Sender, Follower, Asks } from '../rescue3-duo.js';

/** Chance that comes out the same every time. */
export function dice(seed) { let v = (seed * 7919 + 101) % 2147483647 || 1; const r = () => ((v = (v * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 5; i++) r(); return r; }

/* ---------- who rolls ---------- */
/** robot: as Beep does; zoom: fast every now and then; ahead: just a finger ahead of the ball, all the time; wobbly and toddler:
 *  let go, drift to the sides, go back a bit. */
function hand(kind, rnd) {
  if (kind === 'ahead') return { steer: () => ({ x: 0, y: 0.85 }) };
  const robot = new Roller();
  if (kind === 'robot' || kind === 'zoom') return robot;
  const small = kind === 'toddler';
  let t = 0, mood = 'go', side = 0, push = 1;
  return {
    steer(run, dt) {
      const go = robot.steer(run);
      if ((t -= dt) <= 0) {
        const q = rnd();
        mood = q < 0.72 ? 'go' : q < 0.84 ? 'stop' : q < 0.95 ? 'drift' : 'back';
        t = mood === 'go' ? 1 + rnd() * 3 : 0.3 + rnd() * (small ? 2.4 : 1);
        side = (rnd() - 0.5) * (small ? 1.6 : 0.9);
        push = small ? 0.45 + rnd() * 0.55 : 0.7 + rnd() * 0.3;
      }
      if (mood === 'stop') return { x: 0, y: 0 };
      if (mood === 'back') return { x: side * 0.4, y: -0.5 };
      return go.brake ? go : { x: go.x * push + side * (mood === 'drift' ? 1 : 0.25), y: go.y * push };
    },
  };
}

/* ---------- who presses ---------- */
/** helper: what is needed, as Beep does; none: nobody; slow: takes their time; chaos: whatever they like, often the wrong thing. */
function presser(kind, rnd) {
  if (kind === 'helper') return new Helper({ wait: 1.1, gap: 0.6, far: 8 });
  if (kind === 'none') return { tick: () => null };
  let t = 1;
  return {
    tick(run, dt) {
      if ((t -= dt) > 0) return null;
      const team = run.track.team, near = team.near(run, 15).filter((c) => c.m.keys(run).length).slice(0, 2);
      t = kind === 'slow' ? 3 + rnd() * 6 : rnd() < 0.3 ? 0.15 + rnd() * 0.3 : 0.5 + rnd() * 2.2;
      if (!near.length) return null;
      const need = near.map((c) => ({ c, key: team.need(run, c) })).find((q) => q.key != null);
      if (need && rnd() < (kind === 'slow' ? 0.8 : 0.42)) return need;
      const c = near[Math.floor(rnd() * near.length)], keys = c.m.keys(run);
      return { c, key: keys[Math.floor(rnd() * keys.length)].k };
    },
  };
}
const gotOf = (run) => run.track.team.got(run).map(Number).join('');

/** One iPad: → { state, clock, falls, got: '111', at, said }. */
export function play(def, { rolls = 'robot', presses = 'helper', seed = 1, most = 500 } = {}) {
  const track = buildLevel(def, def.place), run = newRun(track), rnd = dice(seed), r = hand(rolls, rnd), h = presser(presses, dice(seed + 77)), said = [];
  let zoom = -9;
  while (run.state === 'play' && run.clock < most) {
    if (rolls === 'zoom' && run.clock - zoom > 3.2 && rnd() < 0.02) zoom = run.clock;
    const fast = run.clock - zoom < 1.8, go = r.steer(run, STEP * 4);
    run.pace = fast ? 1.12 : 0.74; r.fast = fast; run.brake = !!go.brake;
    for (let i = 0; i < 4; i++) step(run, go.x, go.y);
    const p = h.tick(run, STEP * 4);
    if (p) said.push([p.c.m, p.key, track.team.press(run, p.c, p.key)]);
  }
  return { state: run.state, clock: run.clock, falls: run.falls, got: gotOf(run), at: `road ${run.road}, ${run.s.toFixed(1)} of ${track.length.toFixed(0)}`, said };
}

/** Two iPads: A rolls, B sees it and presses. slow: a very slow network. → { a, b (as from play), sent, asked, off } */
export function playTwo(def, { rolls = 'toddler', presses = 'helper', slow = false, seed = 1, most = 600 } = {}) {
  const [A, B] = [0, 1].map(() => newRun(buildLevel(def, def.place))), rnd = dice(seed), r = hand(rolls, rnd), h = presser(presses, dice(seed + 77)), wires = [], rec = {}, late = { a: 0, b: 0 }, far = [], dt = STEP * 4;
  A.pace = B.pace = 0.74; A.duo = B.duo = true;
  let T = 0, sent = 0, asked = 0;
  const post = (from, f) => { late[from] = Math.max(late[from], T + (slow ? 0.5 + rnd() * 1.1 : 0.12 + rnd() * 0.3)); wires.push({ t: late[from], f }); }; // (they arrive one after the other)
  const sender = new Sender({ send: (f) => { sent++; const g = structuredClone(f); post('a', () => { Object.assign(rec, g); follower.hear(B, rec); }); } }), follower = new Follower(B), asksA = new Asks(A), asksB = new Asks(B);
  const pressA = (id, key) => { const c = A.track.team.list.find((q) => q.m.id === id); if (c) A.track.team.press(A, c, key); };
  while ((A.state === 'play' || B.state === 'play') && T < most) {
    T += dt;
    for (const w of wires.filter((q) => q.t <= T)) { wires.splice(wires.indexOf(w), 1); w.f(); }
    const go = r.steer(A, dt);
    A.brake = !!go.brake;
    for (let i = 0; i < 4; i++) {
      if (A.state === 'play') step(A, go.x, go.y, (n) => { if (n === 'finish') sender.write(A, { where: 0, along: A.s, aside: A.x, v: 4, to: 4 }, { got: gotOf(A), over: 1 }); });
      if (B.state === 'play') step(B, 0, 0);
    }
    if (A.state === 'play') sender.tick(A, dt, go, true);
    const p = B.state === 'play' && h.tick(B, dt);
    if (p) { B.track.team.press(B, p.c, p.key); asksB.pressed(); }
    const ask = asksB.tick(dt);
    if (ask) { asked++; post('b', () => asksA.hear(ask, pressA)); }
    if (A.mode === 'roll' && B.mode === 'roll' && A.state === 'play') far.push(Math.hypot(A.ball.x - B.ball.x, A.ball.y - B.ball.y));
  }
  const end = (q) => ({ state: q.state, falls: q.falls, got: gotOf(q), clock: q.clock, at: `road ${q.road}, ${q.s.toFixed(1)}` });
  return { a: end(A), b: end(B), sent: (sent / T) * 60, asked, off: far.sort((x, y) => x - y)[far.length >> 1] };
}

export const name = (def, o) => `${def.id} ${JSON.stringify(o)}`;
/** play(), and everybody has to be home without a fall. all: with all three friends. */
export function home(def, how, all) {
  const o = play(def, how), { said, ...r } = o;
  assert.ok(o.state === 'won' && !o.falls && (!all || o.got === '111'), name(def, { how, ...r }));
  return o;
}
