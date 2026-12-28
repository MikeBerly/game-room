/*
 * rescue3-machines.js — what the helper works in Rescue Team: bridges, gates, lifts, ferries, fires to put out, number
 * locks... and the friends who wait for help. The rules only: how they look is in rescue3-looks.js, and how a mission is
 * laid out in rescue3-build.js.
 *
 * Each kind takes (o, f, kit) like the things of Roll Along (roll3-things.js), and gives a thing with, besides its bodies:
 *   tick(run, dt, ev)   moves it along; always, not only when the ball is near
 *   m                   what the helper can do with it:
 *     id, kind, look, color     two machines with one id share a button
 *     keys(run)                 its buttons: [{ k: key, n: number on it, left: taps to go, on }]
 *     press(run, key)           one press; gives what there is to say: { say, no: it was wrong }
 *     hold(run, way)            for the robot that rolls: how far along the road it can go now (null: it's open)
 *     need(run, way)            for the robot that helps, and for hints: the key to press now (null: nothing)
 *
 * What the helper asked for is one number for each button, in run.D[slot]: how often it was pressed (or which floor). So
 * two iPads only share those numbers, and each moves its own machines. Nothing here is timed, a bridge never drops while
 * the ball is on it, and nothing leaves with the ball half on: it is nudged on or off first.
 */
import { R, clamp, smooth } from './roll3-road.js';
import { G } from './roll3-sim.js';
import { setPose, fixed } from './roll3-things.js';
import { DECKS, RIDES, GATES, ITEMS, FETCH, GREEN, RED, moved, barrier, signpost, tower, pad, sideRails, shelf, station } from './rescue3-looks.js';

const TALL = 1.7; // half as high as the walls nobody sees, so no ball hops off
const toward = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
/** Where something is, seen from a place on the road: x to the right, y forward, z up. */
const Q = { x: 0, y: 0, z: 0 };
export function inF(b, f) {
  const dx = b.x - f.x, dy = b.y - f.y, dz = b.z - f.z;
  Q.x = dx * f.rx + dy * f.ry + dz * f.rz; Q.y = dx * f.tx + dy * f.ty + dz * f.tz; Q.z = dx * f.nx + dy * f.ny + dz * f.nz;
  return Q;
}
/** How far down the ground or the water is, from a place on the road. */
const deep = (k, f) => Math.max(0.5, k.water != null ? f.z - k.water : k.deep || 2);
const push = (b, f, v) => { b.vx += f.tx * v; b.vy += f.ty * v; b.vz += f.tz * v; };
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const word = (n) => NUM[n] || String(n);
const Up = (w) => w[0].toUpperCase() + w.slice(1);

/**
 * A barrier across the end of the road: down and red while there's nothing to roll on to, up and green when there is. It
 * never comes down on the ball.
 */
function stopper(k, f, { w, open, color, em, side = 1, bare = false, sign = true }) {
  const g = k.slot();
  const under = (run) => { const q = inF(run.ball, f); return Math.abs(q.x) < w + 0.6 && Math.abs(q.y) < 0.74 && q.z > -1 && q.z < 3; };
  const up = (run) => run.D[g];
  return {
    tick(run, dt) { const D = run.D, to = open(run) || (D[g] > 0.5 && under(run)) ? 1 : 0; if (D[g] !== to) D[g] = toward(D[g], to, dt * 2.8); },
    bodies: [
      { pose: fixed(f), still: true, shapes: [{ k: 'box', hx: w + 0.3, hy: 0.1, hz: TALL, z: TALL - 0.1 }], look: [], off: (run) => run.D[g] > 0.6, bounce: 0.15 },
      ...(bare ? [] : barrier(f, { w, up, side, color, em, sign, light: (run) => (run.D[g] > 0.6 ? GREEN : RED) })),
    ],
  };
}
/** Low rails you can see, with a wall on top that you can't. */
const walls = (hx, hy, z = 0) => [-1, 1].map((s) => ({ k: 'box', x: s * (hx + 0.1), z: z + TALL - 0.1, hx: 0.1, hy, hz: TALL }));

const toggleWords = (say, on) => { const w = say[on ? 0 : 1]; return Array.isArray(w) ? w[Math.floor(Math.random() * w.length)] : w; };

/** How long a ride waits for the ball to roll off, when it gets there. */
const STAY = 1.8;

export const MACHINES = {
  /* ---------- something to roll over: it comes with one press, or piece by piece ---------- */
  bridge(o, f, k) {
    const { len: L, n = 1, id, flip = false, look = n > 1 ? 'plank' : 'draw', color, em = DECKS[look].em } = o, T = o.T || (n > 1 ? 0.55 : DECKS[look].T || 1.4), w = Math.min(f.hw - 0.3, 2.1);
    const taps = k.flag(id), P = k.slot(), far = moved(f, 0, L, 0);
    const want = (run) => (n > 1 ? Math.min(n, run.D[taps]) : (run.D[taps] % 2 === 1) !== flip ? 1 : 0), ready = (run) => run.D[P] > n - 0.02, u = (run) => run.D[P];
    const over = (run) => { const b = run.ball, v = (b.vx * f.tx + b.vy * f.ty + b.vz * f.tz) * 0.3, q = inF(b, f); return Math.abs(q.x) < w + 1 && q.y > -0.9 - Math.max(0, v) && q.y < L + 0.9 - Math.min(0, v) && Math.abs(q.z) < 3; }; // (or about to be)
    const ends = [stopper(k, f, { w: f.hw - 0.3, open: ready, color, em }), stopper(k, moved(f, 0, L, 0, Math.PI), { w: f.hw - 0.3, open: ready, color, em, sign: false })];
    const art = DECKS[look].make({ f, L, w, n, u, color, C: k.pal, far, down: deep(k, f) });
    const t = {
      reach: L / 2 + 5, mid: [0, L / 2, 0], slots: [taps, P], len: L,
      begin(run) { run.D[P] = want(run); },
      bodies: [
        { pose: fixed(f, 0, L / 2, 0), still: true, surf: 'normal', off: (run) => !ready(run), shapes: [{ k: 'box', hx: w, hy: L / 2 + 0.04, hz: 0.2, z: -0.2 }, ...walls(w, L / 2 + 0.2)], look: [] },
        ...art.bodies, ...ends.flatMap((e) => e.bodies),
      ],
      deco: art.deco || [], fx: art.fx,
      tick(run, dt, ev) {
        const D = run.D, to = want(run), was = D[P];
        if (was !== to && !(to < was && ready(run) && over(run))) {
          if (Number.isInteger(was)) ev('machine', { t, what: 'go', i: was });
          D[P] = toward(was, to, dt / T);
          if (Math.floor(D[P]) > Math.floor(was) || (D[P] === to && to < was)) ev('machine', { t, what: D[P] >= n ? 'ready' : D[P] ? 'step' : 'back', i: Math.floor(D[P]) });
        }
        for (const e of ends) e.tick(run, dt);
      },
      m: {
        id, kind: 'bridge', look, color, em, n,
        keys: (run) => [n > 1 ? { k: 0, left: Math.max(0, n - run.D[taps]), count: Math.min(n, run.D[taps]), n } : { k: 0, on: want(run) === 1 }],
        press(run) {
          if (n > 1) { if (run.D[taps] >= n) return { say: DECKS[look].full || 'It is ready!' }; run.D[taps]++; const c = run.D[taps]; return { say: c === n ? `${Up(word(n))}! ${DECKS[look].done || 'All done!'}` : `${Up(word(c))}!`, last: c === n }; }
          run.D[taps]++;
          return { say: toggleWords(DECKS[look].say, want(run)) };
        },
        hold: (run, way) => (ready(run) ? null : way > 0 ? t.s - 1.25 : t.s + L + 1.25),
        need: (run) => (want(run) < n ? 0 : null),
        open: ready,
      },
    };
    return t;
  },

  /* ---------- something to ride on: ferries, lifts, a helicopter, a rocket with a countdown ---------- */
  ride(o, f, k) {
    const { id, look = 'raft', color, to = [0, 7, 0], hx = 1.65, hy = 1.75, count = 1, arc = 0, bow = 0, em = RIDES[look].em } = o, T = o.T || 1.2 + Math.hypot(...to) * 0.2, y0 = hy + 0.06, L = to[1] + y0 * 2;
    const taps = k.flag(id), P = k.slot(), P0 = k.slot(), Q = k.slot(), out = [0, 0, 0];
    const at = (p) => { const u = smooth(p), b = Math.sin(Math.PI * u); out[0] = to[0] * u + bow * b; out[1] = y0 + to[1] * u; out[2] = to[2] * u + arc * b; return out; };
    const want = (run) => Math.floor(run.D[taps] / count) % 2, u = (run) => run.D[P];
    const local = (run) => { const q = inF(run.ball, f), c = at(run.D[P]); q.x -= c[0]; q.y -= c[1]; q.z -= c[2]; return q; };
    const on = (run) => { const q = local(run); return Math.abs(q.x) < hx + 0.3 && Math.abs(q.y) < hy + 0.25 && q.z > -0.4 && q.z < 2.6; };
    // half on, half off: 1 more on than off, -1 more off than on, 0 clear of the edge; 2: it will be on in a moment
    const edge = (run) => {
      const p = run.D[P], b = run.ball;
      if (p > 0 && p < 1) return 0;
      const q = local(run), e = p === 0 ? q.y + hy : hy - q.y, v = (b.vx * f.tx + b.vy * f.ty) * (p === 0 ? 1 : -1);
      if (Math.abs(q.x) > hx + 0.6 || q.z < -1 || q.z > 2.6 || e > 0.6 || e < -0.9 - Math.max(0, v) * 0.4) return 0; // (0.9: as far as its barrier stays up for the ball)
      return e > 0 ? 1 : e > -0.9 ? -1 : 2;
    };
    const pose = (z = 0) => (t, run, q, before) => { const c = at(run.D[before ? P0 : P]); return setPose(q, f, c[0], c[1], c[2] + z); };
    const ends = [stopper(k, f, { w: f.hw - 0.3, open: (run) => run.D[P] === 0, color, em }), stopper(k, moved(f, to[0], L, to[2], Math.PI), { w: f.hw - 0.3, open: (run) => run.D[P] === 1, color, em, sign: false })];
    const art = RIDES[look].make({ f, hx, hy, L, to, arc, bow, count, color, C: k.pal, u, pose, at, y0, down: deep(k, f), busy: (run) => run.D[P] !== want(run) });
    const t = {
      reach: Math.hypot(...to) / 2 + 6 + arc, mid: [to[0] / 2 + bow / 2, L / 2, to[2] / 2 + arc / 2], slots: [taps, P, P0, Q], len: L,
      bodies: [
        { pose: pose(), surf: 'mover', shapes: [{ k: 'box', hx, hy, hz: 0.2, z: -0.2 }, ...walls(hx, hy)], look: art.deck },
        { pose: pose(), surf: 'mover', shapes: [{ k: 'box', y: -hy - 0.08, hx, hy: 0.08, hz: TALL, z: TALL - 0.1 }], look: [], off: (run) => run.D[P] === 0 },
        { pose: pose(), surf: 'mover', shapes: [{ k: 'box', y: hy + 0.08, hx, hy: 0.08, hz: TALL, z: TALL - 0.1 }], look: [], off: (run) => run.D[P] === 1 },
        ...(art.bodies || []), ...ends.flatMap((e) => e.bodies),
      ],
      deco: art.deco || [], fx: art.fx,
      tick(run, dt, ev) {
        const D = run.D, to1 = want(run);
        D[P0] = D[P];
        if (D[P] !== to1) {
          const e = edge(run);
          if (e) { if (e < 2) push(run.ball, f, (D[P] === 0 ? 1 : -1) * e * 8 * dt); } else {
            if (D[P] === 0 || D[P] === 1) ev('machine', { t, what: 'go', i: to1 });
            D[P] = toward(D[P], to1, dt / T);
            if (D[P] === to1) { if (on(run)) D[Q] = run.clock + STAY; ev('machine', { t, what: 'there', i: to1 }); }
          }
        }
        for (const q of ends) q.tick(run, dt);
      },
      on, u,
      m: {
        id, kind: 'ride', look, color, em, count,
        keys: (run) => [count > 1 ? { k: 0, left: count - (run.D[taps] % count), n: count } : { k: 0, on: want(run) === 1 }],
        press(run) {
          // with the ball on it, it always gets there first, and stays a moment (or somebody who keeps on tapping never lets it off)
          if (on(run) ? run.D[P] !== want(run) || run.clock < run.D[Q] : count > 1 && run.D[P] !== want(run)) return { say: RIDES[look].wait || 'Wheee!', idle: true };
          if (count > 1) {
            run.D[taps]++;
            const left = count - (run.D[taps] % count);
            return left === count ? { say: RIDES[look].say[0], last: true } : { say: `${Up(word(left))}!` };
          }
          run.D[taps]++;
          return { say: toggleWords(RIDES[look].say, want(run)) };
        },
        hold(run, way) {
          const D = run.D, end = way > 0 ? 1 : 0;
          if (on(run)) return D[P] === end && want(run) === end ? null : t.s + at(D[P])[1];
          const past = way > 0 ? run.s > t.s + L - 0.8 : run.s < t.s + 0.8;
          if (past) return null;
          return D[P] === 1 - end && want(run) === 1 - end ? t.s + at(D[P])[1] : way > 0 ? t.s - 1.25 : t.s + L + 1.25;
        },
        need(run, way) {
          const end = way > 0 ? 1 : 0, q = local(run), mid = Math.abs(q.x) < hx - 0.35 && Math.abs(q.y) < hy - 0.42; // (0.5 is up against its end)
          if (on(run)) return want(run) !== end && (mid || run.D[P] !== 1 - end) ? 0 : null;
          return want(run) === end ? 0 : null;
        },
        open: (run, way) => run.D[P] === (way > 0 ? 0 : 1),
      },
    };
    return t;
  },

  /* ---------- a lift with a number for every floor ---------- */
  floors(o, f, k) {
    const { id, color, n = 3, high = 2.7, exit = n - 1, ledges = [], hx = 1.7, hy = 1.75, em = '🛗', look } = o, y0 = hy + 0.06, L = y0 * 2, taps = k.flag(id), P = k.slot(), P0 = k.slot(), Q = k.slot();
    const want = (run) => run.D[taps], u = (run) => run.D[P], aim = (run) => (run.clock < run.D[Q] ? run.D[P] : want(run)), still = (run) => run.D[P] === aim(run); // (Q: until when it stays at this floor)
    const pose = (z = 0) => (t, run, q, before) => setPose(q, f, 0, y0, run.D[before ? P0 : P] * high + z);
    const local = (run) => { const q = inF(run.ball, f); q.y -= y0; q.z -= run.D[P] * high; return q; };
    const on = (run) => { const q = local(run); return Math.abs(q.x) < hx + 0.25 && Math.abs(q.y) < hy + 0.25 && q.z > -0.4 && q.z < 2.4; };
    // the ways off: [floor, which way]
    const doors = [{ floor: 0, x: 0, y: -1 }, { floor: exit, x: 0, y: 1 }, ...ledges.map((q) => ({ floor: q.floor, x: q.side, y: 0 }))];
    const crossing = (run) => { // half on, half off: which way to nudge it (0: it will be on in a moment)
      if (!still(run) && !Number.isInteger(run.D[P])) return null;
      const q = local(run), b = run.ball;
      if (q.z < -1 || q.z > 2.6) return null;
      for (const d of doors) if (Math.abs(run.D[P] - d.floor) < 0.01) { const a = d.x ? q.x * d.x - hx : q.y * d.y - hy, c = d.x ? q.y : q.x; const v = d.x ? (b.vx * f.rx + b.vy * f.ry) * -d.x : (b.vx * f.tx + b.vy * f.ty) * -d.y; if (a > -0.6 && a < 0.95 + Math.max(0, v) * 0.4 && Math.abs(c) < 2) return { d, v: a > 0.95 ? 0 : a > 0 ? 1 : -1 }; }
      return null;
    };
    const ends = doors.map((d) => stopper(k, d.y ? (d.y < 0 ? f : moved(f, 0, L, exit * high, Math.PI)) : moved(f, d.x * (hx + 0.1), y0, d.floor * high, (-d.x * Math.PI) / 2), { w: d.y ? f.hw - 0.3 : 1.4, open: (run) => run.D[P] === d.floor && still(run), color, em, bare: !!d.x, sign: d.y < 0 }));
    const art = tower({ f, hx, hy, y0, n, high, color, C: k.pal, u, pose, doors, look, down: deep(k, f) });
    const t = {
      reach: hx + n * high + 4, mid: [0, y0, (n * high) / 2], slots: [taps, P, P0, Q], len: L, floorAt: (i) => i * high, ledges, exit, still,
      bodies: [
        { pose: pose(), surf: 'mover', shapes: [{ k: 'box', hx, hy, hz: 0.2, z: -0.2 }], look: art.deck },
        ...[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => {
          const at = doors.filter((d) => d.x === x && d.y === y).map((d) => d.floor);
          return { pose: pose(), surf: 'mover', shapes: [{ k: 'box', x: x * (hx + 0.08), y: y * (hy + 0.08), hx: x ? 0.08 : hx, hy: y ? 0.08 : hy, hz: TALL, z: TALL - 0.1 }], look: [], off: (run) => still(run) && at.includes(run.D[P]) };
        }),
        ...art.bodies, ...ends.flatMap((e) => e.bodies),
      ],
      deco: art.deco, fx: art.fx,
      tick(run, dt, ev) {
        const D = run.D, to = aim(run), was = D[P];
        D[P0] = was;
        if (was !== to) {
          const c = crossing(run);
          if (c) { const b = run.ball, v = c.v * 8 * dt; if (c.d.x) { b.vx += f.rx * c.d.x * v; b.vy += f.ry * c.d.x * v; } else push(b, f, c.d.y * v); } else {
            if (Number.isInteger(was)) ev('machine', { t, what: 'go', i: to });
            D[P] = was + clamp((to - was) * 3, -0.95, 0.95) * dt;
            if (Math.abs(to - D[P]) < 0.012) D[P] = to;
            if (Math.round(D[P]) !== Math.round(was) && D[P] !== to) ev('machine', { t, what: 'step', i: Math.round(D[P]) });
            if (D[P] === to) { if (on(run)) D[Q] = run.clock + STAY; ev('machine', { t, what: 'there', i: to }); }
          }
        }
        for (const e of ends) e.tick(run, dt);
      },
      on, u,
      m: {
        id, kind: 'floors', look: 'floors', color, em, n,
        keys: (run) => Array.from({ length: n }, (_, i) => ({ k: i, n: i + 1, on: want(run) === i })),
        press(run, key) { if (want(run) === key) return { say: `Floor ${word(key + 1)}!` }; const up = key > run.D[P]; run.D[taps] = key; return { say: `Floor ${word(key + 1)}! ${up ? 'Going up!' : 'Going down!'}` }; },
        /** goal: the floor where the ball has to get off. */
        hold(run, way, goal = way > 0 ? exit : 0) {
          if (on(run)) return still(run) && run.D[P] === goal ? null : t.s + y0;
          if (way > 0 ? run.s > t.s + L - 0.8 : run.s < t.s + 0.8) return null;
          const from = way > 0 ? 0 : exit;
          return still(run) && run.D[P] === from ? t.s + y0 : way > 0 ? t.s - 1.25 : t.s + L + 1.25;
        },
        need(run, way, goal = way > 0 ? exit : 0, from = way > 0 ? 0 : exit) {
          const q = local(run), mid = Math.abs(q.x) < hx - 0.42 && Math.abs(q.y) < hy - 0.42, to = on(run) ? goal : from;
          return want(run) !== to && (!on(run) || mid || !still(run)) ? to : null;
        },
        open: (run, way) => still(run) && run.D[P] === (way > 0 ? 0 : exit),
      },
    };
    return t;
  },

  /* ---------- a gate across the road ---------- */
  gate(o, f, k) {
    const { id, look = 'castle', color, em = GATES[look].em, T = 0.9 } = o, taps = k.flag(id), P = k.slot(), w = f.hw, u = (run) => run.D[P];
    const want = (run) => run.D[taps] % 2, ready = (run) => run.D[P] > 0.75;
    const under = (run) => { const q = inF(run.ball, f); return Math.abs(q.x) < w + 0.5 && Math.abs(q.y) < 1.15 && q.z > -1 && q.z < 3; };
    const art = GATES[look].make({ f, w, u, color, em, C: k.pal, light: (run) => (ready(run) ? GREEN : RED) });
    const t = {
      reach: w + 5, slots: [taps, P], len: 0.5,
      bodies: [{ pose: fixed(f), still: true, shapes: [{ k: 'box', hx: w, hy: 0.28, hz: TALL + 0.3, z: TALL }], look: [], off: ready, bounce: 0.2 }, ...art.bodies],
      deco: art.deco || [], fx: art.fx,
      tick(run, dt, ev) {
        const D = run.D, to = want(run), was = D[P];
        if (was === to || (to < was && under(run))) return;
        if (Number.isInteger(was)) ev('machine', { t, what: 'go', i: to });
        D[P] = toward(was, to, dt / T);
        if (D[P] === to) ev('machine', { t, what: to ? 'ready' : 'back', i: to });
      },
      m: {
        id, kind: 'gate', look, color, em,
        keys: (run) => [{ k: 0, on: want(run) === 1 }],
        press(run) { run.D[taps]++; return { say: toggleWords(GATES[look].say, want(run)) }; },
        hold: (run, way) => (ready(run) && want(run) ? null : way > 0 ? t.s - 1.5 : t.s + 1.5),
        need: (run) => (want(run) ? null : 0),
        open: ready,
      },
    };
    return t;
  },

  /* ---------- a few things in the way, each gone with a press: fires, rocks, snow, hay, ducks ---------- */
  clear(o, f, k) {
    const { id, what = 'fire', n = 3, color = ITEMS[what].color, em = ITEMS[what].em, side = 1, T = ITEMS[what].T || 0.8 } = o, taps = k.flag(id), P = k.slot(), u = (run) => run.D[P];
    const rows = Math.ceil(n / 3), deep = rows * 1.7, wide = f.hw > 2 ? 1.45 : 1.05;
    const spots = Array.from({ length: n }, (_, i) => { const r = Math.floor(i / 3), c = i % 3, m = Math.min(3, n - r * 3); return [(c - (m - 1) / 2) * wide * (m === 2 ? 1.25 : 1), 0.8 + r * 1.7]; });
    const ready = (run) => run.D[P] > n - 0.02;
    const art = ITEMS[what].make({ f, n, spots, u, side, deep, color, em, C: k.pal, hw: f.hw, id });
    const t = {
      reach: deep + 7, mid: [0, deep / 2, 0], slots: [taps, P], len: deep, room: [[side * (f.hw + 2), -2.2, 2.6], [side * (f.hw + 1.9), deep / 2 + 0.6, 2.4], [-side * (f.hw + 1.9), deep / 2 + 0.6, 2.4]],
      bodies: [{ pose: fixed(f, 0, -0.1), still: true, shapes: [{ k: 'box', hx: f.hw, hy: 0.12, hz: TALL, z: TALL - 0.1 }], look: [], off: ready, bounce: 0.15 }, ...art.bodies],
      deco: art.deco || [], fx: art.fx,
      tick(run, dt, ev) {
        const D = run.D, to = Math.min(n, D[taps]), was = D[P];
        if (was >= to) return;
        if (Number.isInteger(was)) ev('machine', { t, what: 'go', i: was });
        D[P] = toward(was, to, dt / T);
        if (Math.floor(D[P]) > Math.floor(was)) ev('machine', { t, what: D[P] >= n ? 'ready' : 'step', i: Math.floor(D[P]) });
      },
      m: {
        id, kind: 'clear', look: what, color, em, n,
        keys: (run) => [{ k: 0, left: Math.max(0, n - run.D[taps]), n }],
        press(run) {
          if (run.D[taps] >= n) return { say: ITEMS[what].full || 'All gone!' };
          run.D[taps]++;
          const left = n - run.D[taps];
          return left ? { say: `${Up(word(left))} left!` } : { say: ITEMS[what].done, last: true };
        },
        hold: (run, way) => (ready(run) ? null : way > 0 ? t.s - 1.5 : t.s + deep + 1),
        need: (run) => (run.D[taps] < n ? 0 : null),
        open: ready,
      },
    };
    return t;
  },

  /* ---------- a gate that asks how many there are ---------- */
  lock(o, f, k) {
    const { id, n = 3, what = 'duck', color, em = '🔢' } = o, taps = k.flag(id), P = k.slot(), miss = k.slot(), told = k.slot(), w = f.hw, u = (run) => run.D[P], ready = (run) => run.D[P] > 0.75;
    const opts = o.keys || [n - 1, n, n + 1];
    // (after a wrong one they hop in turn, to be counted together)
    const hop = (run, i) => { const a = run.D[told] ? run.clock - run.D[told] - 1.1 - i * 0.62 : 9; return a > 0 && a < 0.5 ? Math.sin((a / 0.5) * Math.PI) : 0; };
    const art = shelf({ f, n, what, w, u, hop, color, em, C: k.pal, light: (run) => (ready(run) ? GREEN : RED) });
    const t = {
      reach: w + 5, slots: [taps, P, miss, told], len: 0.5, count: n, what,
      bodies: [{ pose: fixed(f), still: true, shapes: [{ k: 'box', hx: w, hy: 0.28, hz: TALL + 0.3, z: TALL }], look: [], off: ready, bounce: 0.2 }, ...art.bodies],
      deco: art.deco || [], fx: art.fx,
      tick(run, dt, ev) {
        const D = run.D, was = D[P];
        if (!D[taps] || was === 1) { if (D[told]) { const i = Math.floor((run.clock - D[told] - 1.1) / 0.62 + 1e-6), j = Math.floor((run.clock - dt - D[told] - 1.1) / 0.62 + 1e-6); if (i !== j && i >= 0 && i < n && !D[taps]) ev('machine', { t, what: 'count', i: i + 1 }); } return; }
        if (!was) ev('machine', { t, what: 'go', i: 1 });
        D[P] = toward(was, 1, dt / 1);
        if (D[P] === 1) ev('machine', { t, what: 'ready', i: 1 });
      },
      m: {
        id, kind: 'lock', look: what, color, em, n, opts,
        keys: (run) => (run.D[taps] ? [] : opts.map((v) => ({ k: v, n: v, hot: run.D[miss] > 0 && v === n }))),
        press(run, key) {
          if (run.D[taps]) return { say: 'It is open!' };
          if (key === n) { run.D[taps] = 1; return { say: `Yes! ${Up(word(n))}!`, last: true }; }
          run.D[miss]++; run.D[told] = run.clock;
          return { say: `Let's count them!`, no: true };
        },
        hold: (run, way) => (ready(run) ? null : way > 0 ? t.s - 1.5 : t.s + 1.5),
        need: (run) => (run.D[taps] ? null : n),
        open: ready,
      },
    };
    return t;
  },

  /* ---------- a friend high up or far off: a machine brings them down to the road (there's a barrier until they're with you) ---------- */
  fetch(o, f, k) {
    const { id, look = 'ladder', n = FETCH[look].n || 1, side = 1, color = FETCH[look].color, em = FETCH[look].em, T = FETCH[look].T || 0.6 } = o, taps = k.flag(id), P = k.slot(), S = k.slot(), u = (run) => run.D[P];
    const art = FETCH[look].make({ f, n, side, u, slid: (run) => run.D[S], color, em, C: k.pal, hw: f.hw, down: deep(k, f) });
    const gate = stopper(k, moved(f, 0, 2.6), { w: f.hw - 0.3, open: (run) => !t.who || t.who.got(run), color, em, side: -side, sign: false });
    const t = {
      who: null, // the friend (Team sets it)
      reach: 14, mid: [side * 4, 0, 2], slots: [taps, P, S], len: 0, room: look === 'dig' ? [] : [[side * (f.hw + (look === 'heli' ? 6 : look === 'neck' ? 5 : 3.4)), look === 'heli' ? 1 : 0.4, look === 'heli' ? 5.6 : 4.3]],
      bodies: [...art.bodies, ...gate.bodies], deco: art.deco || [], fx: art.fx,
      /** Where the friend is: [x, y, z, turn] beside the road. */
      friendAt: (run) => art.where(run.D[P] / n, run.D[S]), here: (run) => run.D[S] > 0.97,
      tick(run, dt, ev) {
        const D = run.D, to = Math.min(n, D[taps]), was = D[P];
        gate.tick(run, dt);
        if (was < to) {
          if (Number.isInteger(was)) ev('machine', { t, what: 'go', i: was });
          D[P] = toward(was, to, dt / T);
          if (Math.floor(D[P]) > Math.floor(was)) ev('machine', { t, what: D[P] >= n ? 'ready' : 'step', i: Math.floor(D[P]) });
        } else if (was >= n && D[S] < 1) { if (!D[S]) ev('machine', { t, what: 'slide', i: 0 }); D[S] = Math.min(1, D[S] + dt / (FETCH[look].slide || 1.2)); }
      },
      m: {
        id, kind: 'fetch', look, color, em, n,
        keys: (run) => (run.D[taps] >= n ? [] : [n > 1 ? { k: 0, left: n - run.D[taps], count: run.D[taps], n } : { k: 0, on: false }]),
        press(run) { if (run.D[taps] >= n) return { say: 'Here they come!' }; run.D[taps]++; const c = run.D[taps]; return { say: c === n ? FETCH[look].done : `${Up(word(c))}!`, last: c === n }; },
        hold: () => null, need: (run) => (run.D[taps] < n ? 0 : null), open: () => true,
      },
    };
    return t;
  },

  /* ---------- boing: the helper sends the ball flying ---------- */
  boing(o, f, k) {
    const { id, to = 11, dz = 0, count = 3, color, em = '🚀', look = 'boing', high = 3.4 } = o, taps = k.flag(id), done = k.slot(), sq = k.slot(), goal = moved(f, 0, to, dz + R), g = G * (k.g || 1);
    const on = (run) => { const q = inF(run.ball, f); return Math.hypot(q.x, q.y) < 0.95 && q.z > 0 && q.z < 1.4; };
    const close = (run) => { const q = inF(run.ball, f); return Math.abs(q.x) < f.hw && q.y > -3.2 && q.y < 1.4 && Math.abs(q.z) < 2; }; // (on two iPads: it was on it a moment ago)
    const art = pad({ f, color, em, C: k.pal, press: (run) => (run.D[sq] ? Math.max(0, 1 - (run.clock - run.D[sq]) * 2.5) : 0), count });
    const gate = stopper(k, moved(f, 0, 1.5), { w: f.hw - 0.3, open: () => false, color, em, bare: true });
    const t = {
      reach: to / 2 + 5, mid: [0, to / 2, 0], slots: [taps, done, sq], len: to,
      bodies: [...art.bodies, ...gate.bodies], deco: art.deco,
      tick(run, dt, ev) {
        gate.tick(run, dt);
        const D = run.D, c = Math.floor(D[taps] / count);
        if (c <= D[done]) return;
        D[done] = c; D[sq] = run.clock;
        ev('machine', { t, what: 'boing', i: 0 });
        if (run.mode === 'roll' && (on(run) || (run.duo && close(run)))) t.launch(run);
      },
      /** Up it goes, and down on the other side. */
      launch(run) {
        const b = run.ball, h = dz + high, vz = Math.sqrt(2 * g * h), T = vz / g + Math.sqrt((2 * high) / g);
        run.mode = 'fly'; run.fly = T; run.ride = t; b.on = false;
        b.vx = (goal.x - b.x) / T; b.vy = (goal.y - b.y) / T; b.vz = (goal.z - b.z) / T + (g * T) / 2;
      },
      m: {
        id, kind: 'boing', look, color, em, count,
        keys: (run) => [{ k: 0, left: count - (run.D[taps] % count), n: count }],
        press(run) { run.D[taps]++; const left = count - (run.D[taps] % count); return left === count ? { say: on(run) ? ['Boing!', 'Wheee!'][Math.floor(Math.random() * 2)] : 'Boing! Roll onto it first!', last: true } : { say: `${Up(word(left))}!` }; },
        hold: (run, way) => (way < 0 || run.s > t.s + 1.4 ? null : t.s),
        need: (run) => (on(run) ? 0 : null),
        open: () => true,
      },
    };
    return t;
  },

  /* ---------- a fence round a round island, open where roads come in (degrees, clockwise from ahead) ---------- */
  rim(o, f, k) {
    const { r, doors = [180], wide = 1.75, look } = o, n = Math.max(12, Math.round(r * 5)), half = Math.asin(Math.min(1, wide / r)), Z = [];
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; if (doors.every((d) => Math.abs(((((a - (d * Math.PI) / 180) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > half + Math.PI / n - 0.02)) Z.push(a); }
    const l = r * Math.sin(Math.PI / n) + 0.04, spun = (a) => { const q = moved(f, Math.sin(a) * r, Math.cos(a) * r, 0, a); return fixed(q); };
    return {
      reach: r + 1, bodies: Z.map((a) => ({ pose: spun(a), still: true, bounce: 0.15, shapes: [{ k: 'box', hx: l, hy: 0.12, hz: TALL, z: TALL - 0.1 }], look: [] })),
      deco: Z.flatMap((a) => sideRails({ a, r, l, C: k.pal, look })),
    };
  },
  /** The end of the road behind the start, so nobody rolls off backwards. */
  back(o, f, k) { return { reach: f.hw + 1, bodies: [{ pose: fixed(f), still: true, bounce: 0.2, shapes: [{ k: 'box', hx: f.hw, hy: 0.15, hz: TALL, z: TALL - 0.1 }], look: [] }], deco: signpost(f, k.pal) }; },

  /** The rescue station, at the end of its yard. Its doors go up when everyone is home. */
  station(o, f, k) {
    const P = k.slot(), art = station({ f, hw: f.hw, C: k.pal, u: (run) => run.D[P], floor: k.water == null && k.deep == null });
    return { reach: 26, mid: [0, 0, 2], room: [[0, 5, 9.5], [-9, -6, 4], [9, -6, 4]], slots: [P], bodies: art.bodies, deco: art.deco, fx: art.fx, tick(run, dt) { if (run.state === 'won' && run.D[P] < 1) run.D[P] = Math.min(1, run.D[P] + dt / 1.1); } };
  },

  /* ---------- someone who needs help ---------- */
  friend(o, f, k) {
    const got = k.slot(), P = [0, 0, 0];
    const t = {
      friend: o.n, who: o.who, slots: [got], reach: 3, bodies: [], len: 0, by: null, // by: the machine that brings them
      /** Where they wait, in the world; and which way they look (an angle, clockwise from forward). */
      where(run) {
        const q = t.by ? t.by.friendAt(run) : [0, 0, 0, 0], g = t.by ? t.by.f : f;
        P[0] = g.x + g.rx * q[0] + g.tx * q[1] + g.nx * q[2]; P[1] = g.y + g.ry * q[0] + g.ty * q[1] + g.ny * q[2]; P[2] = g.z + g.rz * q[0] + g.tz * q[1] + g.nz * q[2];
        return P;
      },
      got: (run) => run.D[got] > 0, since: (run) => run.clock - run.D[got], take(run) { if (!run.D[got]) run.D[got] = Math.max(0.01, run.clock); },
      tick(run, dt, ev) {
        if (run.D[got] || run.watch || (t.by && !t.by.here(run))) return; // (watch: another iPad says who was found, rescue3-duo.js)
        const b = run.ball, p = t.where(run), d = (b.x - p[0]) ** 2 + (b.y - p[1]) ** 2;
        // (one who was brought to the road hops after you, when you have rolled on already)
        if (!run.wait && (t.by ? b.on && d < 18 * 18 : d < 1.55 * 1.55 && Math.abs(b.z - p[2] - R) < 1.7)) { t.take(run); ev('friend', t); }
      },
    };
    return t;
  },
};
export { R, moved };
