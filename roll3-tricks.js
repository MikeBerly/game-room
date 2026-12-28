/*
 * roll3-tricks.js — things on the 3D roads of Roll Along that take some thinking: tiles to remember, clouds that come
 * and go, paint that mixes, mazes, and wings to fly with. They follow the same rules as the things in roll3-things.js.
 *
 *   memory  a floor of tiles over nothing: only some of them hold, and those light up in turn before you roll on.
 *           way: which column to leave each row by, nearest row first. What they have found stays found after a fall
 *   blink   clouds in a row that come and go, first the odd ones, then the even ones; the one the ball is on stays
 *   paint   a puddle (c: red, yellow or blue) that colours the ball; two of them mix, a third one starts again (so an
 *           orange ball that rolls through yellow once more is yellow)
 *   gate    opens for a ball of one colour only (want: 'green'; hint: shows how to mix it; ask: from how far it's said)
 *   maze    hedges on a wide piece of road, as text: '#' is a hedge, the top row is the far side (see layMaze)
 *   wings   the ball puts them on and flies along the next stretches of kind 'air' (see fly in roll3-build.js)
 *   pop     a balloon to pop
 * With the helper on every tile holds, the clouds stay, gates open for anybody and the way through a maze is shown.
 */
import { R, clamp, lerp, smooth } from './roll3-road.js';
import { MAT, setPose, fixed, lean, nod, spinUp, frac, shade, box, cyl, ball, cone, ring } from './roll3-things.js';

const ALONG_X = { turn: [1, Math.PI / 2] }, ALONG_Y = { turn: [0, Math.PI / 2] }, TAU = Math.PI * 2;
export const HUES = ['#ff5f5f', '#ff9a3c', '#ffd93c', '#4fd46a', '#3fa7ff', '#8a6bff', '#ff6bd0'];

/* ---------- paint ---------- */
const BIT = { red: 1, yellow: 2, blue: 4, orange: 3, green: 6, purple: 5 };
/** What the ball's paint is called, and its colour: by number (run.paint) or by name. */
export const PAINTS = { 1: ['red', '#ff4040'], 2: ['yellow', '#ffd21f'], 4: ['blue', '#2f7dff'], 3: ['orange', '#ff8a14'], 6: ['green', '#2fc255'], 5: ['purple', '#a044ff'] };
for (const [name, n] of Object.entries(BIT)) PAINTS[name] = PAINTS[n];
export const paintBit = (name) => BIT[name];
/** The ball is `was` and rolls through `bit`: two colours mix; with two already on it, it starts again. */
export const mixPaint = (was, bit) => (was === 3 || was === 5 || was === 6 ? bit : was | bit);

/** Where the ball is, seen from f: to the side, forward and up. */
const P = { x: 0, y: 0, h: 0 };
function from(f, b) {
  const dx = b.x - f.x, dy = b.y - f.y, dz = b.z - f.z;
  P.x = dx * f.rx + dy * f.ry + dz * f.rz; P.y = dx * f.tx + dy * f.ty + dz * f.tz; P.h = dx * f.nx + dy * f.ny + dz * f.nz;
  return P;
}

const SPARE = 0.22; // how far past its edge a real memory tile still holds the ball

export const TRICKS = {
  memory(o, f, k) {
    const { cols = 3, size = 1.9, way = [1, 1, 0, 0, 1], each = 0.4 } = o, th = 0.2, rows = way.length, t0 = k.slot(), order = new Map();
    way.forEach((c, r) => { const a = r ? way[r - 1] : c, d = Math.sign(c - a); for (let q = a; ; q += d) { order.set(`${q},${r}`, order.size); if (q === c) break; } });
    const n = order.size, cycle = n * each + 1.5, half = size / 2 - 0.045, W = (cols * size) / 2;
    const bodies = [], slots = [t0];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const at = order.get(`${c},${r}`), good = at != null, s0 = k.slot(), x = (c - (cols - 1) / 2) * size, y = (r + 0.5) * size, hue = HUES[(at || 0) % 7];
      slots.push(s0);
      bodies.push({
        slot: s0, good, at, x, y, still: good, surf: 'mover', shapes: [{ k: 'box', hx: half + (good ? SPARE : 0), hy: half + (good ? SPARE : 0), hz: th }],
        ...(good ? {} : { off: (run) => !run.help, hide: (run) => (run.D[s0] && !run.help ? clamp(1.2 - (run.clock - run.D[s0]), 0, 1) : 1) }),
        pose: good ? fixed(f, x, y, -th) : (t, run, q) => { const d = run.D[s0] && !run.help ? t - run.D[s0] : 0; setPose(q, f, x, y, -th - 9 * d * d); return d ? nod(lean(q, d * 2.4), d * 1.7) : q; },
        lit: good ? (run) => {
          if (run.help || run.D[s0]) return hue;
          const u = run.D[t0] ? (run.clock - run.D[t0] - 0.5) % cycle : -1;
          return u > at * each && u < at * each + each * 1.6 ? hue : 0;
        } : null,
        look: [box(0, 0, 0, half, half, th, (r + c) % 2 ? '#c9bcf5' : '#b3a4ee', { mat: MAT.gloss, glow: true })],
      });
    }
    return {
      reach: rows * size + 2, mid: [0, (rows * size) / 2, 0], slots, bodies, memory: true,
      /** Which tile is lit just now while the way is shown (-1: none). */
      note: (t, run) => { const u = run.D[t0] && !run.help ? (t - run.D[t0] - 0.5) % cycle : -1; return u < 0 || u >= n * each ? -1 : Math.floor(u / each); },
      step(run, dt, ev) {
        const { x, y, h } = from(f, run.ball);
        // shows the way while the ball is on the road before it, and no longer
        if (y < 0.25 && y > -13 && run.road === f.road.n && Math.abs(h) < 3) { if (!run.D[t0]) { run.D[t0] = run.clock; ev('watch', this); } } else run.D[t0] = 0;
        if (y < 0 || y > rows * size || Math.abs(x) > W || h < 0.1 || h > R + 0.3) return;
        const w = bodies[Math.min(rows - 1, Math.floor(y / size)) * cols + Math.min(cols - 1, Math.floor((x + W) / size))];
        if (run.D[w.slot] || (run.help && !w.good)) return;
        if (!w.good && bodies.some((q) => q.good && Math.max(Math.abs(x - q.x), Math.abs(y - q.y)) < half + SPARE)) return; // only just over the edge of a real one
        run.D[w.slot] = run.clock;
        ev(w.good ? 'tile' : 'fake', w.at);
      },
      // (after a fall the tiles they found stay lit, and the ones that weren't real stay away: every try gets them further)
      reset(run) { run.D[t0] = 0; },
    };
  },

  blink(o, f, k) {
    const { n = 4, hx = 1.7, hy = 1.5, gap = 0.5, each = 3.8, on = 0.64, ph = 0, xs = [] } = o, C = k.pal, th = 0.24, step = hy * 2 + gap, slots = Array.from({ length: n + 1 }, () => k.slot());
    // how much of cloud i there is at t: it pops up, stays, shivers, and is gone
    const there = (t, i) => { const w = frac(t / each + ph + (i % 2) / 2), left = (on - w) * each; return left <= 0 ? 0 : Math.min(1, (w * each) / 0.16, left / 0.16) * (left < 0.6 ? 0.9 + 0.07 * Math.sin(t * 45) : 1); };
    const since = (run, i) => (run.D[slots[i]] ? run.clock - run.D[slots[i]] : 9); // how long ago the ball was on it
    return {
      reach: n * step + 2, mid: [0, (n * step) / 2, 0], sound: 'tick', beat: each / 2, blink: true, slots,
      bodies: Array.from({ length: n }, (_, i) => ({
        i, pose: fixed(f, xs[i] || 0, hy + 0.1 + i * step, -th), still: true, surf: 'mover', shapes: [{ k: 'box', hx, hy, hz: th }],
        off: (run) => !run.help && there(run.clock, i) < 0.6 && since(run, i) > 0.3, hide: (run) => (run.help ? 1 : Math.max(there(run.clock, i), clamp((0.5 - since(run, i)) / 0.2, 0, 1))),
        look: [box(0, 0, 0, hx, hy, th, i % 2 ? C.post : C.hot, { mat: MAT.gloss }), box(0, 0, th + 0.004, hx - 0.28, hy - 0.28, 0.012, '#ffffff'),
          ...[[-0.7, -0.6, 0.62], [0.7, -0.6, 0.62], [0, -0.75, 0.7], [-0.75, 0.55, 0.6], [0.75, 0.55, 0.6], [0, 0.7, 0.68]].map(([x, y, r]) => ball(x * hx, y * hy, -0.3, [r * 1.15, r, r * 0.62], '#ffffff', { mat: MAT.cloud }))],
      })),
      step(run, dt, ev) {
        const { x, y, h } = from(f, run.ball), i = Math.floor((y - 0.1 + gap / 2) / step);
        if (y > -7 && y < 0 && Math.abs(h) < 3 && !run.D[slots[n]]) { run.D[slots[n]] = 1; ev('clouds', this); }
        if (i >= 0 && i < n && h > 0.1 && h < R + 0.3 && Math.abs(x - (xs[i] || 0)) < hx + 0.3) run.D[slots[i]] = run.clock;
      },
    };
  },

  paint(o, f, k) {
    const { c = 'red', r = 0.8 } = o, bit = BIT[c], col = PAINTS[c][1], s0 = k.slot(), blob = (a, d, q) => cyl(Math.sin(a) * d, Math.cos(a) * d, 0.012, q, 0.014, col, { mat: MAT.gloss });
    return {
      reach: r + 1.8, slots: [s0], paint: bit, bodies: [],
      deco: [cyl(0, 0, 0.014, r, 0.016, col, { mat: MAT.gloss }), ...[[0.4, 0.92, 0.3], [1.5, 0.9, 0.36], [2.7, 0.95, 0.28], [3.9, 0.9, 0.34], [5.2, 0.94, 0.3]].map(([a, d, q]) => blob(a + f.s, r * d, r * q)), ball(r * 0.35, r * 0.3, 0.03, [0.16, 0.16, 0.08], shade(col, 1.25), { mat: MAT.gloss }), ball(-r * 0.4, -r * 0.1, 0.03, [0.11, 0.11, 0.06], shade(col, 1.25), { mat: MAT.gloss })],
      step(run, dt, ev) {
        const { x, y, h } = from(f, run.ball), d = Math.hypot(x, y);
        if (d > r + 1.2) run.D[s0] = 0; // (well away from it, so that wobbling at its edge doesn't paint twice)
        if (d > r || run.D[s0] || !run.ball.on || Math.abs(h) > 1.1) return;
        run.D[s0] = 1;
        const now = mixPaint(run.paint, bit);
        if (now !== run.paint) { run.paint = now; ev('paint', now); }
      },
    };
  },
  gate(o, f, k) {
    const { hint = false, hx = f.hw, ask = 17, redo = 13 } = o, want = BIT[o.want], col = PAINTS[want][1], s0 = k.slot(), said = k.slot(), C = k.pal, hz = 1.25, parts = [1, 2, 4].filter((q) => want & q);
    const top = hint && parts.length > 1
      ? [ball(-0.85, 0, 3.75, 0.5, PAINTS[parts[0]][1], { mat: MAT.gloss }), ball(0.85, 0, 3.75, 0.5, PAINTS[parts[1]][1], { mat: MAT.gloss }), box(0, 0, 3.75, 0.24, 0.08, 0.075, '#ffffff'), box(0, 0, 3.75, 0.075, 0.08, 0.24, '#ffffff')]
      : [ball(0, 0, 3.75, 0.56, col, { mat: MAT.gloss })];
    const drip = (x, l) => [cyl(x, -0.3, hz - l * 0.5, 0.17, l * 0.5, col, { mat: MAT.gloss }), ball(x, -0.3, hz - l, 0.17, col, { mat: MAT.gloss })];
    return {
      reach: hx + 2.5, slots: [s0, said], gate: want, open: s0, ask, hint, // (ask: see ask in roll3-play.js)
      bodies: [{ pose: (t, run, q) => setPose(q, f, 0, 0, hz - (run.D[s0] ? smooth((t - run.D[s0]) / 0.5) : 0) * (hz * 2 + 0.12)), shapes: [{ k: 'box', hx, hy: 0.28, hz }], bounce: 0.3, look: [box(0, 0, 0, hx, 0.28, hz, '#ffffff', { mat: MAT.gloss }), box(0, -0.05, hz * 0.45, hx, 0.27, hz * 0.55, col, { mat: MAT.gloss }), ...[-0.82, -0.5, -0.2, 0.12, 0.42, 0.78].flatMap((x, i) => drip(x * hx, [1.5, 1.9, 1.35, 1.75, 1.45, 1.85][i]))] }],
      deco: [...[-1, 1].map((s) => cyl(s * (hx + 0.38), 0, 1.35, 0.26, 1.7, C.post, { mat: MAT.gloss })), box(0, 0, 3.05, hx + 0.66, 0.26, 0.24, '#ffffff', { mat: MAT.gloss }), ...top],
      step(run, dt, ev) {
        if (run.D[s0]) return;
        const { x, y, h } = from(f, run.ball);
        if (y > -4 && y < 1 && Math.abs(x) < hx + 0.6 && Math.abs(h) < 4 && run.paint === want) { run.D[s0] = run.clock; ev('open', want); }
      },
      hit(run, c, vn, ev) {
        if (run.D[s0] || vn > -0.3) return;
        const ago = run.D[said] ? run.clock - run.D[said] : 99;
        if (run.help) { run.D[s0] = run.clock; ev('open', want); }
        else if (ago > 3) { // the wrong paint: says so, and if they're still here after that, back they go to where the paint is
          run.D[said] = ago < 12 ? 0 : run.clock;
          if (ago < 12) run.redo = Math.max(1, f.s - redo); else ev('notyet', { want, got: run.paint });
        }
      },
      reset(run, s) { if (f.s > s) run.D[s0] = run.D[said] = 0; },
    };
  },

  maze(o, f, k) {
    const { rows, wide = MAZE.wide, thin = MAZE.thin, hz = 0.42 } = o, H = rows.length, W = rows[0].length, t0 = k.slot(), C = k.pal;
    const size = (i) => (i % 2 ? wide : thin), start = (n) => { const q = [0]; for (let i = 0; i < n; i++) q.push(q[i] + size(i)); return q; }, X = start(W), Y = start(H), half = X[W] / 2;
    const free = (c, r) => c >= 0 && r >= 0 && c < W && r < H && rows[H - 1 - r][c] !== '#', mx = (c) => (X[c] + X[c + 1]) / 2 - half, my = (r) => (Y[r] + Y[r + 1]) / 2;
    // hedges: as long as they can be, along or across
    const shapes = [], done = new Set();
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      if (free(c, r) || done.has(c + r * W)) continue;
      let a = c, b = r;
      while (a + 1 < W && !free(a + 1, r) && !done.has(a + 1 + r * W)) a++;
      if (a === c) while (b + 1 < H && !free(c, b + 1) && !done.has(c + (b + 1) * W)) b++;
      for (let i = c; i <= a; i++) for (let j = r; j <= b; j++) done.add(i + j * W);
      shapes.push({ k: 'box', x: (X[c] + X[a + 1]) / 2 - half, y: (Y[r] + Y[b + 1]) / 2, z: hz, hx: (X[a + 1] - X[c]) / 2, hy: (Y[b + 1] - Y[r]) / 2, hz });
    }
    // how far it is from everywhere to the way out, and to the key if there is one
    const near4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], gapTo = (c, r, i, j) => Math.abs(mx(c) - mx(i)) + Math.abs(my(r) - my(j)), at = (q) => q[0] + q[1] * W;
    const flood = (from) => {
      const D = new Array(W * H).fill(1e9), todo = from.slice();
      for (const q of from) D[at(q)] = 0;
      while (todo.length) { const [c, r] = todo.shift(); for (const [i, j] of near4) if (free(c + i, r + j)) { const e = D[c + r * W] + gapTo(c, r, c + i, r + j), q = c + i + (r + j) * W; if (e < D[q] - 1e-6) { D[q] = e; todo.push([c + i, r + j]); } } }
      return D;
    };
    const all = Array.from({ length: W * H }, (_, i) => [i % W, Math.floor(i / W)]), door = all.find(([c, r]) => r === 0 && free(c, 0)), keyAt = all.find(([c, r]) => rows[H - 1 - r][c] === 'k'), s1 = keyAt ? k.flag(o.key) : -1;
    const out = flood(all.filter(([c, r]) => r === H - 1 && free(c, r))), toKey = keyAt && flood([keyAt]), rest = keyAt ? out[at(keyAt)] : 0, whole = keyAt ? toKey[at(door)] + rest : out[at(door)];
    const walk = (D, q) => { const w = []; for (let i = 0; i < 400 && D[at(q)] > 0; i++) { w.push(q); q = near4.map(([a, b]) => [q[0] + a, q[1] + b]).filter(([c, r]) => free(c, r)).sort((a, b) => D[at(a)] - D[at(b)])[0]; } return w; };
    const spots = (w, when) => w.filter(([c, r]) => c % 2 && r % 2).map(([c, r], i, q) => ({ c, r, i, n: Math.min(6, q.length), when })), path = keyAt ? [...spots(walk(toKey, door), 0), ...spots(walk(out, keyAt), 1)] : spots(walk(out, door), 0);
    const cellOf = (Q, v) => { let i = 0; while (i + 1 < Q.length - 1 && Q[i + 1] <= v) i++; return i; };
    const leaf = [shade(C.hedge || '#57c26a', 1), shade(C.hedge || '#57c26a', 0.9)];
    return {
      reach: Math.hypot(half, Y[H]) + 1, mid: [0, Y[H] / 2, 0], slots: [t0], shapes, maze: true, deep: Y[H], half,
      bodies: [
        { pose: fixed(f), still: true, bounce: 0.15, shapes, look: shapes.flatMap((s, i) => [box(s.x, s.y, s.z, s.hx, s.hy, s.hz, leaf[i % 2], { mat: MAT.soft }), box(s.x, s.y, s.z * 2 - 0.05, s.hx + 0.05, s.hy + 0.05, 0.1, shade(leaf[i % 2], 1.13), { mat: MAT.soft })]) },
        ...path.map(({ c, r, i, n, when }) => ({ pose: fixed(f, mx(c), my(r), 0.02), still: true, shapes: [], hide: (run) => ((run.help || (run.D[t0] && run.clock - run.D[t0] > 40)) && when === (keyAt && run.D[s1] ? 1 : 0) ? 1 : 0), lit: (run) => (frac(run.clock * 0.7 - i / n) < 0.3 ? '#ffd23f' : 0), look: [cyl(0, 0, 0, 0.3, 0.02, '#ffffff', { mat: MAT.gloss, glow: true })] })),
      ],
      /** How far through the maze the ball is, as if it were a straight road (null: it isn't in here). */
      along(run) {
        const { x, y, h } = from(f, run.ball);
        if (y < 0 || y > Y[H] || Math.abs(x) > half || Math.abs(h) > 3) return null;
        const c = cellOf(X, x + half), r = cellOf(Y, y);
        const got = keyAt && run.D[s1], D = keyAt && !got ? toKey : out, more = keyAt && !got ? rest : 0;
        let d = 1e9;
        for (const [i, j] of [[0, 0], ...near4]) if (free(c + i, r + j) && (free(c, r) || (!i && !j))) d = Math.min(d, D[c + i + (r + j) * W] + more + Math.hypot(x - mx(c + i), y - my(r + j)));
        return d > 1e8 ? null : f.s + Y[H] * (1 - Math.min(1, d / whole));
      },
      step(run, dt, ev) { const { y } = from(f, run.ball); if (y > 0.5 && y < Y[H] && run.road === f.road.n) { if (!run.D[t0]) { run.D[t0] = run.clock; ev('maze', this); } } else run.D[t0] = 0; },
    };
  },

  wings(o, f, k) {
    const { v = 11.5, W = 4, V = 2.3 } = o, road = f.road, i = road.segs.findIndex((s) => s.kind === 'air' && s.s0 > f.s - 1.5), air = { s0: road.segs[i].s0, s1: road.segs[i].s1 }, s0 = k.slot();
    for (let j = i + 1; road.segs[j]?.kind === 'air'; j++) air.s1 = road.segs[j].s1; // (more than one stretch of air: one flight)
    const wing = (s) => [[1.25, 1.95, '#ffffff'], [1.02, 1.55, '#fff0b8'], [0.76, 1.18, '#ffd84a']].map(([l, z, c], i) => ball(s * (1.75 + l * 0.8), i * 0.05, z, [l, 0.1, 0.24], c, { mat: MAT.gloss, turn: [1, s * -0.42] }));
    let hoops = null; // (the rings along this flight: all of them is a perfect flight)
    return {
      reach: 4, slots: [s0], air, v, W, V, wings: true,
      bodies: [{ pose: (t, run, q) => setPose(q, f, 0, 0, Math.sin(t * 2.2) * 0.05), shapes: [], look: [ring(0, 0, 1.35, 1.7, '#ffd84a', { mat: MAT.gloss, ...ALONG_Y, s: [1.7, 1.7, 0.95] }), ...wing(-1), ...wing(1)] }],
      step(run, dt, ev) {
        if (run.mode !== 'roll' || run.road !== road.n || run.s < air.s0 - 0.5 || run.s > air.s0 + 3 || run.h < -1 || run.h > 4) return;
        const b = run.ball, g = road.at(run.s);
        hoops ||= run.track.things.filter((t) => t.kind === 'hoop' && !t.o.gate && t.road === road.n && t.s > air.s0 && t.s < air.s1).sort((p, q) => p.s - q.s);
        this.aim = hoops.map((t) => ({ s: t.s, x: t.o.x ?? t.x ?? 0, h: (t.o.h || 1) - 1 }));
        run.mode = 'glide'; run.ride = this;
        Object.assign(run, { gs: run.s, gx: run.x, gh: 0, gv: clamp(b.vx * g.tx + b.vy * g.ty + b.vz * g.tz, 4, 15), gvx: 0, gvh: 0 });
        ev('wings', this);
      },
      landed(run, ev) {
        if (hoops?.length > 2 && hoops.every((t) => run.D[t.slots[0]])) { run.bonus = (run.bonus || 0) + 15; ev('perfect', hoops.length); }
      },
    };
  },
  pop(o, f, k) {
    const s0 = k.slot(), c = o.c || HUES[Math.floor(Math.abs(f.s * 3 + f.x)) % 7];
    return {
      reach: 2, slots: [s0], inAir: true,
      bodies: [{ pose: (t, run, q) => setPose(q, f, Math.sin(t * 1.1 + f.s) * 0.14, 0, Math.sin(t * 1.7 + f.s) * 0.18), shapes: [], hide: (run) => (run.D[s0] ? clamp(1 - (run.clock - run.D[s0]) * 9, 0, 1) : 1), look: [ball(0, 0, 0, [0.64, 0.64, 0.76], c, { mat: MAT.gloss }), cone(0, 0, -0.8, 0.13, 0.1, c, { mat: MAT.gloss }), cyl(0, 0, -1.5, 0.018, 0.65, '#ffffff')] }],
      step(run, dt, ev) {
        const b = run.ball;
        if (run.D[s0] || (b.x - f.x) ** 2 + (b.y - f.y) ** 2 + (b.z - f.z) ** 2 > 1.5) return;
        run.D[s0] = run.clock;
        run.bonus = (run.bonus || 0) + 2;
        ev('pop', { x: f.x, y: f.y, z: f.z, c });
      },
    };
  },
};

/* ---------- mazes ---------- */
export const MAZE = { wide: 2.3, thin: 0.6 };
/** How big a maze is: [across, along]. */
export const mazeSize = (rows, { wide = MAZE.wide, thin = MAZE.thin } = {}) => [rows[0].length, rows.length].map((n) => ((n - 1) / 2) * wide + ((n + 1) / 2) * thin);
/** Where the middle of place i of n is, from the start of the maze. */
export const mazeAt = (i, { wide = MAZE.wide, thin = MAZE.thin } = {}) => Math.floor(i / 2) * (wide + thin) + (i % 2 ? thin + wide / 2 : thin / 2);
/**
 * A new maze of cols by rows, as text (see maze above; k: a key, g: a gem, o: a coin). r gives random numbers. The way
 * out is as far from the way in as it can be, and the key is as far out of the way as it can be.
 */
export function growMaze(r, cols, rows, { key = false } = {}) {
  const W = cols * 2 + 1, H = rows * 2 + 1, g = Array.from({ length: H }, () => Array(W).fill('#')), DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const start = [Math.floor(r() * cols), 0], todo = [start];
  g[1][start[0] * 2 + 1] = '.';
  while (todo.length) {
    const [c, q] = todo.at(-1), ways = DIR.filter(([i, j]) => g[(q + j) * 2 + 1]?.[(c + i) * 2 + 1] === '#');
    if (!ways.length) { todo.pop(); continue; }
    const [i, j] = ways[Math.floor(r() * ways.length)];
    g[q * 2 + 1 + j][c * 2 + 1 + i] = g[(q + j) * 2 + 1][(c + i) * 2 + 1] = '.';
    todo.push([c + i, q + j]);
  }
  const far = (from) => { const D = new Map(from.map((q) => [String(q), 0])), list = from.slice(); while (list.length) { const [c, q] = list.shift(); for (const [i, j] of DIR) if (g[q * 2 + 1 + j]?.[c * 2 + 1 + i] === '.' && g[(q + j) * 2 + 1] && !D.has(String([c + i, q + j]))) { D.set(String([c + i, q + j]), D.get(String([c, q])) + 1); list.push([c + i, q + j]); } } return D; };
  const D = far([start]), ends = Array.from({ length: cols }, (_, c) => [c, rows - 1]).sort((a, b) => D.get(String(b)) - D.get(String(a))), end = ends[0];
  g[0][start[0] * 2 + 1] = g[H - 1][end[0] * 2 + 1] = '.';
  if (key) {
    const way = [end];
    while (String(way.at(-1)) !== String(start)) { const [c, q] = way.at(-1), n = D.get(String([c, q])); way.push(DIR.map(([i, j]) => [c + i, q + j]).find(([a, b], i) => g[q * 2 + 1 + DIR[i][1]]?.[c * 2 + 1 + DIR[i][0]] === '.' && D.get(String([a, b])) === n - 1)); }
    const off = [...far(way)].sort((a, b) => b[1] - a[1])[0];
    if (off[1] > 0) { const [c, q] = off[0].split(',').map(Number); g[q * 2 + 1][c * 2 + 1] = 'k'; }
  }
  return g.reverse().map((l) => l.join(''));
}
