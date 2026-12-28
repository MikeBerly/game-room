/*
 * rescue3-park.js — the friends' park of Rescue Team: a big square where everybody who was rescued lives, in eight groups,
 * one for each place. The ball rolls about freely (forward is always the same way), and a friend it touches joins the
 * parade behind it. Whoever is still lost stands there as a shape with a question mark. Down the middle are ten numbers to
 * roll over.
 *
 *   EVERYONE            all 72 friends in order: { key: 'rt-kittens_0', name, words, mission, world, i, spot: [x, y] }
 *   PARK                the level, for RescueStage: st.start({ ...PARK, home: (key) => true if they were rescued })
 *   st.folk             a Crowd: at(x, y) (who is under a finger), join(i), rest() (everybody back to their place), dance
 *   ev('join', { q, n })  ev('all')  ev('tile', 3)  ev('ten')      heard through st.move()
 */
import { WORLDS } from './rescue3-missions.js';
import { PLACES } from './rescue3-places.js';
import { MACHINES } from './rescue3-machines.js';
import { MAT, cyl, pic, fixed } from './roll3-things.js';
import { RAIL_W, clamp, lerp } from './roll3-road.js';
import { drawFriend, stand, tallOf } from './rescue3-friends.js';
import { sign } from './rescue3-looks.js';

const G = MAT.gloss, LONG = 47, WIDE = 21, TAU = Math.PI * 2, RAINBOW = ['#ff5f5f', '#ff9a3c', '#ffd23f', '#5fd068', '#2fc7b0', '#3fb8ff', '#6a7bff', '#a06bff', '#ff6fc0', '#ff5f9e'];
const turnBy = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
/** The middle of a group, from the start of the square: x to the right, y ahead. */
const middle = (w) => [(w % 2 ? 1 : -1) * 6, 9.5 + Math.floor(w / 2) * 9.4];
export const EVERYONE = WORLDS.flatMap((world, w) => world.missions.flatMap((m, j) => m.friends.map(([name, words], i) => {
  const [x, y] = middle(w), a = ((j * 3 + i + 0.5) / 9) * TAU;
  return { key: `${m.id}_${i}`, name, words, mission: m, world, i, spot: [x + Math.sin(a) * 2.75, y - Math.cos(a) * 2.75] };
})));
export const TILES = Array.from({ length: 10 }, (_, i) => [0, 6 + i * 3.7]);

/* ---------- the rules ---------- */
class ParkTeam {
  constructor(track) { this.track = track; this.friends = []; this.list = []; this.things = track.things.filter((t) => t.tick); this.sides = []; this.home = EVERYONE.map((q) => track.def.home?.(q.key) ?? true); this.line = []; this.trail = []; this.lit = new Uint8Array(10); this.doneAt = -9; }
  near() { return []; }
  need() { return null; }
  aim(run) { run.dir[0] = 0; run.dir[1] = 1; run.dir[2] = 0; }
  tick(run, dt, ev) {
    for (const t of this.things) t.tick(run, dt, ev);
    const b = run.ball, T = this.trail;
    if (!T.length) for (let i = 0; i < 16; i++) T.push([b.x, b.y - (i - 1) * 0.25]);
    if (Math.hypot(b.x - T[0][0], b.y - T[0][1]) > 0.25) { T.unshift([b.x, b.y]); if (T.length > 420) T.pop(); }
    for (let i = 0; i < EVERYONE.length; i++) if (this.home[i] && !this.line.includes(i)) { const [x, y] = EVERYONE[i].spot; if ((x - b.x) ** 2 + (y - b.y) ** 2 < 1.45) this.join(i, ev); }
    // the numbers in the middle
    if (this.doneAt > 0 && run.clock - this.doneAt > 5) { this.lit.fill(0); this.doneAt = -9; }
    if (this.doneAt < 0) TILES.forEach(([x, y], i) => { if (!this.lit[i] && (x - b.x) ** 2 + (y - b.y) ** 2 < 0.8) { this.lit[i] = 1; ev('tile', i + 1); if (this.lit.every(Boolean)) { this.doneAt = run.clock; ev('ten'); } } });
  }
  join(i, ev) {
    if (!this.home[i] || this.line.includes(i)) return;
    this.line.push(i);
    ev('join', { q: EVERYONE[i], i, n: this.line.length });
    if (this.line.length === this.home.filter(Boolean).length && this.line.length > 2) ev('all', this.line.length);
  }
  /** Where the parade's nth friend walks: [x, y, which way]. */
  place(n) {
    const T = this.trail, d = (1.5 + n * 1.02) / 0.25, i = Math.min(T.length - 2, Math.floor(d)), u = clamp(d - i, 0, 1), p = T[i], q = T[i + 1];
    return [lerp(p[0], q[0], u), lerp(p[1], q[1], u), Math.atan2(p[0] - q[0], p[1] - q[1])];
  }
}

/* ---------- the friends ---------- */
export class Crowd {
  constructor(st) {
    this.st = st;
    this.team = st.track.team;
    this.all = EVERYONE.map((q, i) => ({ ...q, n: i, tall: tallOf(q.name), at: [q.spot[0], q.spot[1], 0], a: null, hop: 0, wave: 0, dance: 0, k: 1, P: new Float64Array(12) }));
    this.dance = 0; // everybody dances: the music is on
    this.cheer = -9;
  }
  get size() { return this.team.line.length; }
  rest() { this.team.line = []; }
  update(dt) {
    const st = this.st, run = st.run, b = run.ball, line = this.team.line, v = Math.hypot(b.vx, b.vy);
    for (const q of this.all) {
      const n = line.indexOf(q.n), home = this.team.home[q.n];
      q.hop = Math.max(0, q.hop - dt * 1.6);
      if (n >= 0) {
        const [x, y, a] = this.team.place(n), far = Math.hypot(x - q.at[0], y - q.at[1]), go = Math.min(far, dt * (4 + far * 5)), u = far > 0.001 ? go / far : 0, ox = q.at[0], oy = q.at[1];
        q.at[0] += (x - ox) * u; q.at[1] += (y - oy) * u;
        const want = far > 0.35 ? Math.atan2(x - ox, y - oy) : a;
        q.a = (q.a ?? want) + clamp(turnBy(want - (q.a ?? want)), -9 * dt, 9 * dt);
        q.k += (0.84 - q.k) * Math.min(1, dt * 4);
        const walk = clamp(Math.hypot(q.at[0] - ox, q.at[1] - oy) / Math.max(dt, 0.001) / 3, 0, 1); // they skip along
        q.dance += (Math.max(walk * 0.75, this.dance, run.clock - this.cheer < 5 ? 1 : 0) - q.dance) * Math.min(1, dt * 6);
        q.wave += ((v < 0.4 ? 0.8 : 0) - q.wave) * Math.min(1, dt * 3);
        q.at[2] = 0;
      } else {
        const [x, y] = q.spot, far = Math.hypot(x - q.at[0], y - q.at[1]), u = far > 0.001 ? Math.min(1, (dt * (3 + far * 3)) / far) : 0;
        q.at[0] += (x - q.at[0]) * u; q.at[1] += (y - q.at[1]) * u;
        const d = Math.hypot(b.x - x, b.y - y), want = d < 9 && home ? Math.atan2(b.x - x, b.y - y) : Math.PI + clamp(-x * 0.05, -0.5, 0.5);
        q.a = (q.a ?? want) + clamp(turnBy(want - (q.a ?? want)), -4 * dt, 4 * dt);
        q.k += (1 - q.k) * Math.min(1, dt * 4);
        q.wave += ((home && d < 4.5 ? 1 : 0) - q.wave) * Math.min(1, dt * 4);
        q.dance += ((home ? this.dance : 0) - q.dance) * Math.min(1, dt * 5);
      }
    }
  }
  draw(d) {
    const st = this.st, t = st.run.clock, E = st.cam.eye, D = st.cam.d || [0, 1, 0];
    for (const q of this.all) {
      const dx = q.at[0] - E[0], dy = q.at[1] - E[1], along = dx * D[0] + dy * D[1], far = Math.hypot(dx, dy);
      if (along < -1.5 || far > 48) continue; // (behind you, or too far off to see)
      const home = this.team.home[q.n];
      stand(q.P, q.at[0], q.at[1], q.at[2], q.a || 0);
      drawFriend(d, q.name, q.P, q.k * (home ? 1 : 0.94), { t: t + q.n * 1.7, wave: q.wave, dance: q.dance, jump: q.hop > 0 ? Math.abs(Math.sin(q.hop * 7)) * 0.9 : 0, dark: home ? null : '#8d93c8', lite: far > 15 });
      if (!home && far < 24) { stand(q.P, q.at[0], q.at[1], q.tall + 0.42 + Math.sin(t * 2 + q.n) * 0.07, Math.PI); d.add(q.P, ASK, 1); }
    }
  }
  bubbles() {}
  /** Who is at a place in the picture (x, y in its own units), or null. */
  at(x, y, unit = 60) {
    let best = null, d = unit * 0.95;
    for (const q of this.all) { const p = this.st.point(q.at[0], q.at[1], q.at[2] + q.tall * q.k * 0.5); if (!(p[2] > 1)) continue; const e = Math.hypot(p[0] - x, p[1] - y) - (420 / p[2]) * 0.35; if (e < d) { d = e; best = q; } }
    return best;
  }
}
const ASK = pic(0, 0, 0, 0.36, 0.36, '=?'); // over the heads of those who are still lost

/* ---------- the place ---------- */
/** Walls round the square that nobody sees. */
function walls(track) {
  for (const seg of track.main.segs) for (const k of [-1, 1]) for (let i = seg.i0; i < seg.i1; i++) {
    const at = (p, h) => [p.x + p.rx * k * (p.hw - RAIL_W), p.y + p.ry * k * (p.hw - RAIL_W), p.z + h], p = track.main.P[i], q = track.main.P[i + 1];
    track.solid.quad(at(p, 0.2), at(q, 0.2), at(q, 3.6), at(p, 3.6), seg);
  }
}
const KINDS = {
  back: MACHINES.back, station: MACHINES.station,
  /** The rugs of the eight groups, with a sign in the middle; and the ten numbers. */
  square(o, f) {
    const deco = [], signs = [];
    WORLDS.forEach((w, i) => {
      const [x, y] = middle(i);
      deco.push(cyl(x, y, 0.008, 3.75, 0.008, '#ffffff', { mat: G }), cyl(x, y, 0.016, 3.55, 0.01, w.color, { mat: MAT.soft }), cyl(x, y, 0.024, 1.75, 0.01, '#ffffff', { mat: MAT.soft }), cyl(x, y, 0.032, 1.6, 0.01, w.color, { mat: MAT.soft }));
      deco.push(cyl(x, y, 1.3, 0.1, 1.3, '#f4f6fb', { mat: G }), cyl(x, y, 0.1, 0.42, 0.1, '#5b6b95', { mat: G }));
      signs.push({ pose: fixed(f), still: true, shapes: [], look: sign(x, y - 0.12, 2.9, w.color, w.icon, 0.85) });
    });
    const tiles = TILES.map(([x, y], i) => ({ pose: fixed(f), still: true, shapes: [], look: [cyl(x, y, 0.02, 1.02, 0.02, '#ffffff', { mat: G }), cyl(x, y, 0.036, 0.9, 0.02, '#d6dcf0', { mat: G, glow: true }), pic(x, y, 0.066, 0.62, 0.62, `n${i + 1}`, { flat: true })], lit: (run) => (run.track.team?.lit[i] ? RAINBOW[i] : null) }));
    return { reach: 60, bodies: [...tiles, ...signs], deco };
  },
};
const place = {
  ...PLACES.town, id: 'park', pics: ['=?'], fog: 0.0075,
  sky: { top: '#3f9bff', mid: '#fff0f6', low: '#a8dcff' },
  road: { style: 9, a: '#fff1d6', b: '#f6dcb4', side: '#d8b98a', under: '#b99a70', rail: '#ffffff', railtop: '#ffffff', edge: '#ffd9e8' },
  row: null, kerb: ['lamppost', 'flower', 'bench', 'flower'], near: ['flower', 'bush', 'flower', 'flower'], mid: ['tree', 'appletree', 'swingset', 'candytree', 'fountain', 'tree', 'balloon'].filter((k) => k !== 'balloon'), big: ['tree', 'home', 'appletree', 'tree', 'flats'], sky3: ['balloon', 'cloud3', 'balloon'], skyStep: 7,
};
export const PARK = {
  id: 'rt-park', name: "Friends' park", place, park: true, seed: 4242, kinds: KINDS, solid: walls, ready: (track) => { track.team = new ParkTeam(track); }, crowd: (st) => new Crowd(st),
  make(b) {
    b.road.w = WIDE;
    b.put('back', 0.2, 0, { hw: WIDE / 2 }).put('square', 0, 0).go(LONG, { rail: 'lr', bank: 0, w: WIDE }).put('back', -0.3, 0, { hw: WIDE / 2 }).put('station', 0, 0, { hw: 5 }).finish(900);
  },
};

