/*
 * hop3-draw.js — the picture of Fruit Hop: the ground (built piece by piece as they run), everything on the road, and the
 * runners. It draws what the stage (hop3-stage.js) says; the rules are in hop3-sim.js.
 *
 *   const d = new HopDraw(canvas)
 *   d.world(road, seed)          another road
 *   d.build(x, ms)               makes the ground round x ready, for so many milliseconds (all of it: ms = Infinity)
 *   d.pics([...])                the pictures it needs: 'n12' (a number), '🍎', or { name, size, draw(g, s) }
 *   d.frame(st, cam)             one picture; st is the stage
 */
import { Draw } from './roll3-draw.js';
import { MAT, setPose, lean, nod } from './roll3-things.js';
import { NEAR, FAR, Plan, THEMES, nearPiece, farPiece, stall, orb, rod, box } from './hop3-land.js';
import { FRUIT, SPIKES, SEASPIKE, GOLD, COIN, HEART, TRAMP, FLOATER, PUFF, TABLE, STRAW, RIDE, topParts, drawVine, layersOf, glassOver, blend, wee, TAU } from './hop3-looks.js';
import { drawRunner } from './hop3-runners.js';
import { drawFriend, stand } from './rescue3-friends.js';
import { placeOf, topZ, floorAt, zOf, SEA, SEAT, BALL } from './hop3-sim.js';
import { fruitById } from './hop3-fruit.js';

const { gloss: G, soft: S, glow: GL, metal: MT, wood: W } = MAT, THIN = 21, BUBBLE = 24;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
const FACE = Math.PI + 0.42; // the fruit look at you, and a bit at whoever comes running
export const RUN = Math.PI / 2 + 0.5; // the runners look where they go, and a bit at you
const LIFTED = new Float64Array(12);
const BALLOON = ['#ff5f7a', '#ff9a3c', '#ffc53a', '#4fc46a', '#3fa7ff', '#a06bff'];

/** The rocket of the countdown: where it stands beside the counter, and what it is made of. (Its flame burns when it goes.) */
export const ROCKET = { x: 3.6, y: 0.5 };
const ROCKETPARTS = [
  { m: 'ball', p: [0, 0, 1.75], s: [0.72, 0.72, 1.5], c: '#ffffff', mat: G }, { m: 'cone', p: [0, 0, 3.12], s: [0.5, 0.5, 0.55], c: '#ff4b5f', mat: G }, orb(0, 0, 3.66, 0.1, '#ffd23f', G),
  { m: 'hoop', p: [0, 0, 0.98], s: [0.69, 0.69, 0.13], c: '#3fa7ff', mat: G }, { m: 'hoop', p: [0, 0, 2.62], s: [0.6, 0.6, 0.09], c: '#3fa7ff', mat: G },
  ...[-1, 1].flatMap((e) => [{ m: 'spike', p: [e * 0.62, 0.05, 0.7], s: [0.24, 0.3, 0.86], c: '#ff4b5f', mat: G, turn: [1, -e * 0.3] }]), { m: 'spike', p: [0, -0.52, 0.62], s: [0.17, 0.22, 0.74], c: '#ff4b5f', mat: G },
  { m: 'cyl', p: [0, -0.6, 1.98], s: [0.52, 0.52, 0.1], c: '#ffd23f', mat: G, turn: [0, Math.PI / 2] }, { m: 'cyl', p: [0, -0.66, 1.98], s: [0.43, 0.43, 0.08], c: '#1d2c5c', mat: G, turn: [0, Math.PI / 2] }, rod(0, 0, 0.3, 0.34, 0.16, '#8a90a4', MT),
];

export class HopDraw extends Draw {
  constructor(cv) { super(cv); this.P = new Float64Array(12); this.A = new Float64Array(12); this.later = []; this.cells = []; this.sets = new Map(); this.jobs = []; this.pics([]); }

  /* ---------- small pictures: numbers, faces, my own character ---------- */
  pics(list) {
    const have = new Set(this.cells.map((c) => c.name)), more = list.map((q) => (typeof q === 'string' ? { name: q, size: 96 } : q)).filter((q) => q.name && (!have.has(q.name) || q.again));
    if (!more.length && this.sheet) return;
    this.cells = [...this.cells.filter((c) => !more.some((q) => q.name === c.name)), ...more];
    const size = 1024, cv = (this.sheet ||= document.createElement('canvas')), g = cv.getContext('2d'), at = {};
    cv.width = cv.height = size;
    let x = 0, y = 0, row = 0;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const c of [...this.cells].sort((a, b) => b.size - a.size)) {
      if (x + c.size > size) { x = 0; y += row + 2; row = 0; }
      if (y + c.size > size) break;
      row = Math.max(row, c.size);
      at[c.name] = [x / size, y / size, c.size / size];
      g.save(); g.beginPath(); g.rect(x, y, c.size, c.size); g.clip(); g.translate(x, y);
      const s = c.size;
      if (c.draw) c.draw(g, s);
      else if (/^n\d/.test(c.name)) { // a number on a round white plate
        const t = c.name.slice(1);
        g.fillStyle = '#1d2142'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.49, 0, 7); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.43, 0, 7); g.fill();
        g.font = `900 ${s * (t.length > 3 ? 0.33 : t.length > 2 ? 0.42 : t.length > 1 ? 0.56 : 0.7)}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`;
        g.fillStyle = '#1d2142'; g.fillText(t, s / 2, s * 0.54);
      } else { g.font = `${s * 0.78}px system-ui, sans-serif`; g.fillText(c.name, s / 2, s * 0.55); }
      g.restore();
      x += c.size + 2;
    }
    this.picAt = at;
    this.paint(this.picTex, cv);
  }

  /* ---------- the ground ---------- */
  world(road, seed = 1) {
    for (const s of this.sets.values()) for (const p of s.values()) this.drop(p);
    this.sets.clear();
    this.jobs.length = 0;
    this.road = road; this.seed = seed; this.plan = new Plan(road);
  }
  /** The road is another one from x on: what was built there goes, and is built again. */
  redo(x) {
    const late = (key) => key[0] === 'n' && (+key.slice(1) + 1) * NEAR > x - 1;
    this.plan = new Plan(this.road);
    this.jobs = this.jobs.filter((j) => !late(j.key));
    for (const s of this.sets.values()) for (const [key, q] of s) if (late(key)) { if (!q.wait) this.drop(q); s.delete(key); }
  }
  drop(p) { const g = this.g; for (const m of [p.land, p.wet]) if (m) { g.deleteVertexArray(m.vao); g.deleteBuffer(m.vb); g.deleteBuffer(m.ib); } }
  /** The places that can be seen from x: one, or two when there is a gate near. */
  placesAt(x) {
    const R = this.road, l = R.places, X = (b) => R.X(b), i = l.findIndex((p) => X(p.a) <= x && x < X(p.b)), now = l[Math.max(0, i)], next = l[Math.max(0, i) + 1], was = l[Math.max(0, i) - 1];
    return { now, next: next && X(next.a) < x + 75 ? next : null, was: was && X(now.a) > x - 14 ? was : null };
  }
  /** Which pieces should be there: [kind, i, how much it matters (0: it is in the picture)] */
  wanted(x) {
    const l = [];
    for (let i = Math.floor((x - 13) / NEAR); i <= Math.floor((x + 44) / NEAR); i++) l.push(['n', i, Math.max(0, i * NEAR - x - 20)]);
    for (let i = Math.floor((x - 26) / FAR); i <= Math.floor((x + 120) / FAR); i++) l.push(['f', i, Math.max(0, i * FAR - x - 60) + 1]);
    return l;
  }
  build(x, ms = 3) {
    const R = this.road, end = performance.now() + ms, { now, next, was } = this.placesAt(x), want = this.wanted(x);
    this.plan.read();
    for (const [p, far] of [[now, 0], [was, 0], [next, 30]]) {
      if (!p) continue;
      let set = this.sets.get(p);
      if (!set) this.sets.set(p, (set = new Map()));
      for (const [kind, i, later] of want) {
        const key = kind + i;
        if (set.has(key) || (kind === 'n' && R.end == null && (i + 1) * NEAR + 4 > R.X(R.at - 1.5))) continue; // (not laid yet)
        const T = THEMES[p.id] || THEMES.orchard, job = { it: (kind === 'n' ? nearPiece : farPiece)(this.plan, T, i, this.seed + p.id.length * 31), key, set, later: later + far, x: i * (kind === 'n' ? NEAR : FAR) };
        set.set(key, { wait: true });
        this.jobs.push(job);
      }
    }
    if (this.jobs.length) {
      for (const j of this.jobs) j.now = Math.max(0, j.later - (x - (j.x0 ??= x)));
      this.jobs.sort((a, b) => a.now - b.now);
    }
    while (this.jobs.length && (performance.now() < end)) {
      const j = this.jobs[0], q = j.it.next();
      if (!q.done) continue;
      this.jobs.shift();
      const P = q.value;
      if (j.set.get(j.key)?.wait) j.set.set(j.key, { x: j.x, land: P.idx.length ? this.mesh(P.land, P.idx) : null, n: P.idx.length, wet: P.wetIdx.length ? this.mesh(P.wet, P.wetIdx) : null, m: P.wetIdx.length, alive: P.alive });
    }
    // what is far behind isn't needed any more
    for (const [p, set] of this.sets) {
      if (p !== now && p !== next && p !== was) { for (const q of set.values()) this.drop(q); this.sets.delete(p); this.jobs = this.jobs.filter((j) => j.set !== set); continue; }
      for (const [key, q] of set) if (!q.wait && q.x + (key[0] === 'n' ? NEAR : FAR) < x - 60) { this.drop(q); set.delete(key); }
    }
    return this.jobs.length;
  }

  /* ---------- one picture ---------- */
  frame(st, cam) {
    const R = this.road, x = R.X(st.b), { now, next } = this.placesAt(x);
    this.fov = cam.fov;
    if (!next) return this.pass(st, cam, now, null, null);
    // a gate to another world: right of it, that world is there already
    this.from(cam);
    const gx = R.X(next.a), s = this.spot(gx, 0, 1)[0] / this.size[0];
    if (s >= 1) return this.pass(st, cam, now, null, gx);
    this.pass(st, cam, now, [0, clamp(s, 0, 1)], gx);
    if (s < 1) this.pass(st, cam, next, [clamp(s, 0, 1), 1], gx);
    return true;
  }
  pass(st, cam, place, clip, gate) {
    const R = this.road, T = THEMES[place.id] || THEMES.orchard, set = this.sets.get(place), x = R.X(st.b), solid = [], glass = [], shade = [], t = st.t, E = cam.eye;
    this.from(cam);
    this.later.length = 0;
    if (set) for (const [key, q] of set) {
      if (q.wait) continue;
      if (q.land) { solid.push([q.land, 0, q.n]); if (key[0] === 'n') shade.push([q.land, 0, q.n]); }
      if (q.wet) solid.push([q.wet, 0, q.m]);
      for (const a of q.alive) { const far = Math.hypot(a.x - E[0], a.y - E[1]); if (far > 120) continue; for (const m of a.moves) { m.pose(t + a.ph, this.A, a.f, a.k); for (const e of m.look) this.add(this.A, e, a.k); } }
    }
    this.things(st, place, x);
    st.more?.(this, place);
    st.scene?.draw(this, st);
    for (const r of st.runners) this.runner(st, r);
    this.fx(st);
    const bits = gate != null ? [...st.bits, ...this.curtain(gate, t)] : st.bits;
    this.show(T, cam, { t, mid: [x + st.lead * 0.6, 1.5, 0.5], half: st.wide ? 17 : 13.5, shade, solid, bits, clip, thin: () => this.thin(st) });
    return true;
  }
  stand(x, y, z, a = Math.PI) { return stand(this.P, x, y, z, a); }
  model(parts, k = 1, glow = 0) { for (const q of parts) this.add(this.P, q, k, null, q.hot || glow); }

  /* ---------- everything on the road ---------- */
  things(st, place, x) {
    const R = this.road, b = st.b, X = (v) => R.X(v), t = st.t, P = this.P, x0 = x - 12 - st.back, x1 = x + st.wideX, sky = place.id === 'clouds', gone = st.gone;
    // platforms
    for (let i = this.near(R.tops, X, x0); i < R.tops.length; i++) {
      const q = R.tops[i];
      if (X(q.a) > x1) break;
      const long = X(q.b) - X(q.a);
      this.stand((X(q.a) + X(q.b)) / 2, 0, topZ(q, b), Math.PI);
      this.model(topParts(place.id, long, !!q.amp));
    }
    for (let i = this.nearB(R.things, X, x0); i < R.things.length; i++) {
      const th = R.things[i], far = X(th.b);
      if (far > x1 + 8) break;
      const hit = gone(th);
      if (hit === true) continue;
      if (th.k === 'ball') { this.numball(st, th, far, th.z, t); continue; }
      const [at, z] = placeOf(R, th, b), wx = X(at), wet = th.z < -0.5;
      if (th.k === 'coin') { const a = t * 2.8 + th.b * 1.7; this.stand(wx, 0, z + 0.3 + Math.sin(t * 2.4 + th.b * 2) * 0.05, a); this.model(COIN, 1, 0.16); continue; }
      if (th.k === 'heart') { const k = 1.15 + Math.sin(t * 6) * 0.07; this.stand(wx, 0, z + 0.36 + Math.sin(t * 2.2) * 0.07, Math.PI + Math.sin(t * 1.8) * 0.5); this.model(HEART, k, 0.28); continue; }
      if (th.k === 'gold') {
        this.stand(wx, 0, z + 0.02 + Math.sin(t * 2.2) * 0.09, FACE + Math.sin(t * 1.3) * 0.35); this.model(GOLD, 0.8, 0.22);
        for (let j = 0; j < 5; j++) { const a = t * 1.7 + j * 1.257, k = 0.075 + 0.03 * Math.sin(t * 7 + j * 2); this.put('star', wx + Math.sin(a) * 0.62, Math.cos(a) * 0.4, z + 0.42 + Math.sin(a * 2 + j) * 0.3, k, 0, 0, 0, k, 0, 0, 0, k, '#fff3a0', GL, 0.6); }
        continue;
      }
      if (wet) this.stand(wx, 0, z + 0.2, Math.PI);
      if (th.k === 'tramp') { if (wet) this.model(sky ? PUFF : FLOATER); const q = st.press?.get(th.id), u = q == null ? 0 : Math.max(0, 1 - (t - q) * 2.4) * Math.cos((t - q) * 16); this.stand(wx, 0, z + (wet ? 0.05 : 0), Math.PI); this.model(TRAMP(clamp(u, -0.5, 1))); continue; }
      if (th.k === 'spike') { this.stand(wx, 0, z, FACE); const k = 1 + Math.sin(t * 3 + th.b) * 0.02; this.model(wet && !sky ? SEASPIKE : SPIKES[place.id] || SPIKES.orchard, k); if (wet && !sky) this.foam(wx, t, th.b, 0.5); continue; }
      this.fruit(st, th, wx, z, wet, sky, t, b);
    }
    if (st.coach) this.mats(st, x0, x1);
    if (this.road.pairs?.length) this.jump(st, x0, x1);
    this.rides(st, place, x0, x1);
    this.beside(st, place, x0, x1);
    if (st.home) this.counter(st);
    const h = st.guest;
    if (h && h.x < x1 && h.x > x0) { this.stand(h.x, h.y || 0, h.z || 0, h.look ?? Math.PI); drawFriend(this, h.who, P, h.k || 1, { t, wave: h.wave || 0, dance: h.dance || 0, jump: h.jump || 0, solid: true }); }
  }
  near(list, X, x) { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (X(list[m].b) < x) lo = m + 1; else hi = m; } return lo; }
  nearB(list, X, x) { return this.near(list, X, x); }
  foam(x, t, ph, r) { const k = r * (1.1 + Math.sin(t * 2 + ph) * 0.08); this.put('hoop', x, 0, SEA + 0.02, k, 0, 0, 0, k * 0.8, 0, 0, 0, 0.06, '#ffffff', S, 0.15); }
  fruit(st, th, x, z, wet, sky, t, b) {
    const P = this.P, f = fruitById[th.f], parts = FRUIT[th.f];
    let a = FACE + Math.sin(t * 1.1 + th.id) * 0.12, tall = 1 + Math.sin(t * 4.4 + th.id * 1.3) * 0.022, roll = 0;
    if (th.from) { // somebody throws it: it comes flying in, and bounces once
      const u = (t - th.t0) / th.dur;
      if (u < 1) {
        const [x0, y0, z0] = th.from, q = clamp(u, 0, 1);
        this.stand(lerp(x0, x, q), lerp(y0, 0, q), lerp(z0, z, q) + 4 * 1.9 * q * (1 - q), FACE); lean(P, u * 9); this.model(parts);
        this.put('blob', x, 0, z + 0.03, 0.5 * q, 0, 0, 0, 0.4 * q, 0, 0, 0, 0.012, '#4a4458', S);
        return;
      }
      const v = (t - th.t0 - th.dur) * 3.2;
      if (v < 1) { z += 4 * 0.42 * v * (1 - v); tall = 1 - 0.2 * Math.exp(-v * 7); }
    }
    const up = st.spring?.get(th.id);
    if (up != null) { const u = (t - up) / 0.26; if (u < 1) tall = u < 0.22 ? lerp(1, 0.2, u / 0.22) : 1 - 0.8 * Math.exp(-(u - 0.22) * 6) * Math.cos((u - 0.22) * 8); } // (squashed by the one in front)
    if (th.how === 'roll') roll = -(x - this.road.X(th.b)) / f.r;
    else if (th.how === 'hop') { const q = Math.abs(Math.sin(Math.PI * (b - th.b))); tall = 0.84 + 0.28 * Math.min(1, q * 2.2); }
    else if (th.how === 'fall') { // its shadow comes first
      const u = clamp((b - th.b + 3.4) / 1.5, 0, 1), k = 0.52 * smooth(u);
      if (b < th.b - 1.85 && u > 0) { this.put('blob', x, 0, th.z + 0.03, k, 0, 0, 0, k * 0.8, 0, 0, 0, 0.012, '#4a4458', S); return this.leaves(x, th.z, u, t); }
      if (b < th.b - 2.6) return;
      const v = clamp((b - th.b + 1.9) * 6, 0, 1); tall = v < 1 ? 1.12 : 1 - Math.exp(-(b - th.b + 1.75) * 7) * 0.22;
    }
    if (wet) { if (sky) { this.stand(x, 0, z + 0.06, Math.PI); this.model(PUFF); } else this.foam(x, t, th.b, f.r + 0.12); }
    this.stand(x, 0, z, a);
    if (roll) { const c = f.h / 2; this.stand(x, 0, z + c, Math.PI); lean(P, -roll); for (let i = 0; i < 3; i++) P[i] -= P[9 + i] * c; }
    if (th.how === 'air') { P[2] += Math.sin(t * 2.3 + th.id) * 0.06; }
    for (let i = 0; i < 3; i++) { P[9 + i] *= tall; P[3 + i] *= 2 - tall; P[6 + i] *= 2 - tall; }
    const want = st.wants?.(th), glow = want > 0 ? 0.1 + 0.07 * Math.sin(t * 5) : 0;
    this.model(parts, 1, glow);
    if (th.how === 'air') { this.put('orb', x, 0.05, z + f.h + 0.62, 0.34, 0, 0, 0, 0.34, 0, 0, 0, 0.4, '#8fd8ff', G, 0.1); this.put('peg', x, 0.05, z + f.h + 0.14, 0.01, 0, 0, 0, 0.01, 0, 0, 0, 0.12, '#ffffff', G); } // (in the air it hangs on a little balloon)
    if (th.n) { this.stand(x - 0.05, -0.2, z + f.h + 0.36 * (st.numK || 1) + Math.sin(t * 2 + th.id) * 0.03, Math.PI); this.add(P, { m: 'pic', p: [0, 0, 0], s: [0.34, 1, 0.34], c: '#ffffff', pic: `n${th.n}`, mat: MAT.pic }, st.numK || 1, null, 0.55); }
    if (want < 0) { const k = 0.2; this.put('ring', x + 0.3, -0.42, z + f.h + 0.05, k, 0, 0, 0, 0, k, 0, k * 0.7, 0, '#ff2f3f', G, 0.35); this.stand(x + 0.3, -0.42, z + f.h + 0.05, Math.PI); this.add(P, box(0, 0, 0, 0.19, 0.03, 0.035, '#ff2f3f', G, [1, 0.8]), 1, null, 0.35); } // (hands off this one)
  }
  /** A balloon with a number: one of a pair. */
  numball(st, th, x, z, t) {
    const c = BALLOON[th.hue % 6], r = BALL / 2, near = clamp(1 - (th.b - st.b) / 3, 0, 1), sway = Math.sin(t * 1.7 + th.id) * 0.05, q = z + r + Math.sin(t * 2.2 + th.id) * 0.04, k = 1 + near * 0.1 + near * 0.04 * Math.sin(t * 6);
    this.stand(x + sway, 0, q, Math.PI);
    this.model([orb(0, 0, 0, [r * k * 1.12, r * k * 0.95, r * k * 1.16], c, G), { m: 'cone', p: [0, 0, -r * 1.22], s: [0.1, 0.1, 0.09], c, mat: G }, wee(-0.17, -0.34, 0.26, [0.07, 0.04, 0.09], '#ffffff', GL)], 1, 0.07);
    const low = z - (z > 1.5 ? 2.05 : 0.3), h = q - r * 1.25 - low - 0.1; // (tied to a little weight)
    if (h > 0.05) this.put('peg', x + sway * 0.5, 0, low + 0.12 + h / 2, 0.014, 0, 0, 0, 0.014, 0, 0, 0, h / 2, '#ffffff', G);
    if (z > 1.5) this.put('orb', x, 0.35, low + 0.07, 0.15, 0, 0, 0, 0.15, 0, 0, 0, 0.09, c, G);
    this.stand(x + sway, -r * 1.04 * k, q + 0.02, Math.PI);
    this.add(this.P, { m: 'pic', p: [0, 0, 0], s: [0.42, 1, 0.42], c: '#ffffff', pic: `n${th.n}`, mat: MAT.pic }, k, null, 0.55);
  }
  /** The place to jump from, before two balloons: blue, and its arrows point up. It says nothing about which one is right. */
  jump(st, x0, x1) {
    const R = this.road, t = st.t, q = R.pairs.find((p) => p.b > st.b + 0.1);
    if (!q || q.gone) return;
    const xa = R.X(q.b - 1.55), xb = R.X(q.b - 0.42), mid = (xa + xb) / 2, long = (xb - xa) / 2, f = floorAt(R, q.b - 0.9), z = (f ? zOf(f, q.b - 0.9) : 0) + 0.06, near = clamp(1 - (q.b - st.b - 1.8) / 3, 0, 1), beat = near * (0.5 + 0.5 * Math.sin(t * 5));
    if (xb < x0 || xa > x1) return;
    this.put('box', mid, 0, z, long, 0, 0, 0, 0.98, 0, 0, 0, 0.035, '#ffffff', G, 0.1);
    this.put('box', mid, 0, z + 0.02, long - 0.09, 0, 0, 0, 0.89, 0, 0, 0, 0.035, '#3fa7ff', G, 0.2 + beat * 0.2);
    for (let i = 0; i < 2; i++) for (const e of [-1, 1]) this.put('box', mid + (i - 0.5) * long * 0.9, e * 0.2, z + 0.045, 0.24, e * -0.2, 0, 0.05, e * 0.06, 0, 0, 0, 0.022, '#ffffff', G, 0.3 + beat * 0.3);
    const x = R.X(q.b), up = q.up ? 1 : 0; // (dots from the mat up to the high one)
    for (let i = 1; i < 7; i++) { const u = (i + ((t * (up ? 5 : 1.6)) % 1)) / 7; this.put('blob', lerp(xb - 0.3, x - 0.5, u), -0.1, z + 0.5 + Math.sin(u * Math.PI / 2) * 1.75, 0.075, 0, 0, 0, 0.075, 0, 0, 0, 0.075, '#7fd0ff', GL, 0.35 + near * 0.3); }
  }
  /** Where to hop (hop3-coach.js): a mat, and dots all the way to where you come down. */
  mats(st, x0, x1) {
    const { mark, last, waiting } = st.coach, R = this.road, t = st.t, run = st.runners[0]?.run;
    if (!run) return;
    const show = (m, hit) => {
      const u = hit != null ? clamp(hit / 0.45, 0, 1) : 0, on = clamp((st.coach.t - m.born) * 4, 0, 1) * (1 - u), xa = R.X(m.from), xb = R.X(m.end), mid = (xa + xb) / 2, long = (xb - xa) / 2;
      if (on <= 0.02 || xb < x0 || xa > x1) return;
      const two = m.taps === 2 || m.second, c = hit != null ? '#4fe07a' : waiting ? '#ff5fa2' : two ? '#b06bff' : '#ffd23f', beat = waiting ? 0.5 + 0.5 * Math.sin(st.coach.t * 9) : 0;
      if (!m.at.on) { const k = 0.62 + beat * 0.14 + u * 0.5; this.put('ring', R.X(m.at.b), 0, m.at.y + 0.6, k * 0.35, 0, 0, 0, 0, k, 0, k, 0, c, G, 0.4); this.dot(R.X(m.at.b), -0.05, m.at.y + 0.6, 0.2 * k, 1); } else {
        const g = floorAt(R, m.at.b), ta = run.ride?.k === 'board' ? SEA + 0.12 : null, za = ta ?? (g && Math.abs(zOf(g, m.at.b) - m.at.y) < 0.4 ? zOf(g, m.from) : m.at.y), zb = ta ?? (g && Math.abs(zOf(g, m.at.b) - m.at.y) < 0.4 ? zOf(g, m.end) : m.at.y), z = (za + zb) / 2 + 0.06 + beat * 0.05, s = (zb - za) / 2, wide = 0.98 + u * 0.3 + beat * 0.05;
        this.put('box', mid, 0, z, long, 0, s, 0, wide, 0, 0, 0, 0.035, '#ffffff', G, 0.1);
        this.put('box', mid, 0, z + 0.02, long - 0.09, 0, s, 0, wide - 0.09, 0, 0, 0, 0.035, c, G, 0.22 + beat * 0.3);
        const dots = two ? [-1, 1] : [0];
        for (const e of dots) this.put('cyl', mid + e * long * 0.42, 0, z + 0.075 + s * e * 0.42, 0.27, 0, 0, 0, 0.27, 0, 0, 0, 0.03, '#ffffff', G, 0.5);
        if (!m.taps) for (let i = 0; i < 3; i++) { const q = -0.6 + i * 0.6, v = clamp(((t * 1.6 + 1 - i * 0.33) % 1) * 2, 0, 1) * 0.5; for (const e of [-1, 1]) this.put('box', mid + q * long * 0.8 - 0.09, e * 0.24, z + 0.045 + s * q * 0.8, 0.2, e * -0.24, 0, 0.05, e * 0.05, 0, 0, 0, 0.022, '#ffffff', G, 0.25 + v * 0.5); } // (arrows)
      }
      // two taps: the ring in the air where the second one belongs
      if (m.taps === 2 && hit == null) { const k = 0.66 + 0.07 * Math.sin(t * 6); this.put('ring', R.X(m.then.b), 0, m.then.y + 0.6, k * 0.35, 0, 0, 0, 0, k, 0, k, 0, '#b06bff', G, 0.45 * on); this.dot(R.X(m.then.b), -0.05, m.then.y + 0.6, 0.15, on); }
      // the way there
      const p = m.path, n = Math.floor(p.length / 2);
      for (let i = 0; i < n; i++) { const [b, y] = p[Math.min(p.length - 1, Math.floor(((i + ((t * 2.2) % 1)) / n) * p.length))], k = (0.075 + 0.035 * Math.sin((i / n) * Math.PI)) * on; if (hit == null || b > run.b + 0.05) this.put('blob', R.X(b), -0.05, y + 0.35, k, 0, 0, 0, k, 0, 0, 0, k, i % 2 ? '#ffffff' : c, GL, 0.5); }
      if (m.to?.th && hit == null) { const k = 0.62 + 0.06 * Math.sin(t * 6); this.put('hoop', R.X(m.to.b), 0, m.to.y + 0.05, k, 0, 0, 0, k * 0.8, 0, 0, 0, 0.07, c, GL, 0.45); }
    };
    if (last && st.coach.t - last.hit < 0.45) show(last, st.coach.t - last.hit);
    if (mark) show(mark, null);
    if (mark && waiting) { const x = R.X(mark.end) - 0.2, y = mark.at.on ? mark.at.y : mark.at.y - 0.2; this.stand(x, -0.9, y + 0.62 + Math.abs(Math.sin(st.coach.t * 6)) * 0.22, Math.PI); this.add(this.P, { m: 'pic', p: [0, 0, 0], s: [0.5, 1, 0.5], c: '#ffffff', pic: '👇', mat: MAT.pic }, 1, null, 0.6); }
  }
  /** One tap: a white dot that looks at you. */
  dot(x, y, z, r, on = 1) { this.put('orb', x, y, z, r * on, 0, 0, 0, 0.05, 0, 0, 0, r * on, '#ffffff', G, 0.5); }
  leaves(x, z, u, t) { for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1, q = (u + i * 0.33) % 1; this.put('blob', x + Math.sin(a) * 0.4, 0.1, z + 5.6 - q * 5.2, 0.13, 0, 0, 0, 0.06, 0, 0, 0, 0.03, '#7bd86a', G); } }

  /* ---------- what you ride on ---------- */
  rides(st, place, x0, x1) {
    const R = this.road, X = (b) => R.X(b), t = st.t, b = st.b;
    for (const r of R.rides) {
      if (X(r.b) < x0 - 6 || X(r.a) > x1) continue;
      if (r.k === 'cart') this.rails(r, x0, x1);
      for (const q of st.runners) {
        if (q.run.ride === r || q.run.vine?.r === r) continue; // (drawn with whoever is on it)
        const before = b < r.a + 0.02, z0 = r.z - 2.7, at = before ? X(r.a) + (r.k === 'dino' ? 0.25 : 0.1) : X(r.b), y = q.y;
        if (r.k === 'vine') { this.vine(before ? X(r.a) + 0.1 : X(r.b) + Math.sin(Math.max(0, b - r.b) * 1.8) * 1.6 * Math.exp(-(b - r.b) * 0.4) - 0.6, y, r, before ? Math.sin(t * 1.6) * 0.16 : 0); continue; }
        const u = Math.max(0, b - r.b);
        if (r.k === 'fly') { const f = floorAt(R, r.a), z = before ? (f ? zOf(f, r.a) : 0) - 0.35 : r.z - 1.2 + u * 1.7; if (z < 14) { this.stand(at + (before ? 0 : u * 0.8), y, z, RUN); RIDE.fly(this, this.P, { t }); if (before) this.model([{ m: 'cyl', p: [0, 0, 0.42], s: [0.2, 0.2, 0.09], c: '#ff6b8a', mat: G }]); } continue; }
        const slow = (1 - Math.exp(-u * 1.6)) * (r.k === 'dino' ? 1.6 : 1.1), x = at + slow, f = r.k === 'board' ? null : floorAt(R, (before ? r.a : r.b) + slow / R.D0), z = r.k === 'board' ? SEA : f ? zOf(f, (before ? r.a : r.b) + slow / R.D0) : z0;
        this.stand(x, y, z + (before && r.k === 'dino' ? Math.abs(Math.sin(t * 5)) * 0.08 : 0), RUN - 0.12);
        RIDE[r.k](this, this.P, { t, go: slow, air: 0 });
      }
    }
  }
  vine(x, y, r, sway) { drawVine(this, [x + sway * 1.2, y, r.z - 1.15], [x + 2.2 + sway, y + 0.3, r.z + 7]); }
  rails(r, x0, x1) {
    const R = this.road, a = R.X(r.a) - 1.2, e = R.X(r.b) + 2.6;
    for (const f of R.floor) {
      const p = Math.max(a, x0 - 4, R.X(f.a)), q = Math.min(e, x1 + 4, R.X(f.b));
      if (q - p < 0.3) continue;
      const m = (p + q) / 2, z = zOf(f, m / R.D0) + 0.06, n = Math.ceil((q - p) / 0.75);
      for (const y of [-0.4, 0.4]) this.put('box', m, y, z + 0.03, (q - p) / 2, 0, 0, 0, 0.035, 0, 0, 0, 0.035, '#c7ccda', MT);
      for (let i = 0; i < n; i++) this.put('box', p + ((i + 0.5) * (q - p)) / n, 0, z - 0.02, 0.09, 0, 0, 0, 0.62, 0, 0, 0, 0.03, '#8a5a35', W);
    }
  }

  /* ---------- beside the road ---------- */
  beside(st, place, x0, x1) {
    const R = this.road, X = (b) => R.X(b), t = st.t, P = this.P;
    // gates
    for (const p of R.places.slice(1)) { const x = X(p.a); if (x > x0 && x < x1) this.gate(x, p, t); }
    // a stone every hundred metres
    if (st.stones) for (let m = Math.max(1, Math.ceil(x0 / 100)); m * 100 < x1; m++) {
      const b = (m * 100) / R.D0, f = floorAt(R, b), z = f ? zOf(f, b) : SEA;
      this.stand(m * 100, 1.95, z, Math.PI);
      this.model([rod(0, 0.05, 0.5, 0.07, 0.6, '#a8713f', W), box(0, 0, 1.25, 0.66, 0.06, 0.4, '#d9a463', W)]);
      this.add(P, { m: 'pic', p: [0, -0.09, 1.25], s: [0.38, 1, 0.38], c: '#ffffff', pic: `n${m * 100}`, mat: MAT.pic }, 1, null, 0.5);
    }
    // how far everybody came
    for (const q of st.flags || []) {
      if (q.x < x0 || q.x > x1) continue;
      const b = q.x / R.D0, f = floorAt(R, b), z = f ? zOf(f, b) : SEA, up = q.up || 0, w = q.won ? t * 9 : t * 3;
      this.stand(q.x, 1.62, z, Math.PI);
      this.model([rod(0, 0, 1.7 + up / 2, 0.045, 1.7 + up / 2, '#ffffff', G), orb(0, 0, 3.45 + up, 0.09, '#ffd23f', G)]);
      for (let i = 0; i < 6; i++) this.put('box', q.x + 0.13 + i * 0.2, 1.62 + Math.sin(w - i * 0.9) * 0.03 * i, z + 2.95 + up + Math.sin(w * 0.7 - i) * 0.012 * i, 0.105, 0, 0, 0, 0.02, 0, 0, 0, 0.42, q.c, S, 0.15);
      this.stand(q.x + 0.63, 1.55, z + 2.95 + up, Math.PI);
      this.add(P, { m: 'pic', p: [0, 0, 0], s: [0.37, 1, 0.37], c: '#ffffff', pic: q.pic, mat: MAT.pic }, 1, null, 0.5);
    }
  }
  gate(x, p, t) {
    const c = ['#ff5f7a', '#ffd23f', '#4fd46a', '#3fa7ff', '#a06bff'];
    for (const y of [-1.75, 1.75]) for (let i = 0; i < 9; i++) this.put('ball', x, y, 0.2 + i * 0.44, 0.24, 0, 0, 0, 0.24, 0, 0, 0, 0.24, c[i % 5], G, 0.12);
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; this.put('ball', x, Math.cos(a) * 1.75, 4.1 + Math.sin(a) * 1.1, 0.24, 0, 0, 0, 0.24, 0, 0, 0, 0.24, c[(i + 4) % 5], G, 0.12); }
    this.stand(x, -1.75, 4.75 + Math.sin(t * 2) * 0.05, Math.PI + 0.25);
    this.model([{ m: 'cyl', p: [0, 0, 0], s: [0.66, 0.66, 0.09], c: '#ffffff', mat: G, turn: [0, Math.PI / 2] }, { m: 'cyl', p: [0, 0.03, 0], s: [0.76, 0.76, 0.07], c: '#ffb43f', mat: G, turn: [0, Math.PI / 2] }]);
    this.add(this.P, { m: 'pic', p: [0, -0.12, 0], s: [0.5, 1, 0.5], c: '#ffffff', pic: p.em || '⭐', mat: MAT.pic }, 1, null, 0.6);
  }
  /** The light in a gate, between two worlds. */
  curtain(x, t) {
    const l = [];
    for (let i = 0; i < 46; i++) { const z = -3.4 + ((i * 0.31 + t * (0.7 + (i % 5) * 0.16)) % 14); l.push({ x: x + Math.sin(i * 7.3 + t * 2) * 0.1, y: Math.cos(i * 5.1) * 1.2, z, s: 0.16 + (i % 4) * 0.07, c: ['#ffffff', '#fff3a0', '#ffd0f0', '#c8f0ff'][i % 4], a: 0.75, r: t + i, k: i % 3 ? 0 : 3 }); }
    return l;
  }

  /* ---------- home: the counter, the glass, and whoever waits for it ---------- */
  counter(st) {
    const h = st.home, t = st.t, P = this.P, x = h.x, z = h.z;
    if (Math.abs(x - this.road.X(st.b)) > 46) return;
    this.stand(x + 1.7, 2.75, z, Math.PI);
    this.model(h.parts ||= stall(() => 0.5, h.c, false, h.fruits));
    this.stand(x, 0.12, z, Math.PI);
    this.model(TABLE);
    this.stand(x, 0.12 + (h.shake || 0) * Math.sin(t * 40) * 0.02, z + 0.84 + (h.hop || 0), Math.PI);
    if (h.shake) lean(P, Math.sin(t * 34) * 0.05 * h.shake);
    if (h.lean) lean(P, -h.lean);
    if (!h.gone) { layersOf(this, P, h.layers, { mix: h.mix || 0, into: h.into, t }); if (h.straw) { const k = (1 - smooth(h.straw)) * 2.2; P[2] += k; this.model(STRAW); P[2] -= k; } }
    h.P ||= new Float64Array(12); h.P.set(P);
    if (h.rocket) {
      const up = h.up || 0, X = x + ROCKET.x, b = h.board || 0, j = h.smoke && !up ? Math.sin(t * 50) * 0.02 : 0;
      this.stand(X + j, ROCKET.y, z + up, Math.PI); this.model(ROCKETPARTS, 1, 0.06);
      if (up) for (let i = 0; i < 3; i++) { const k = 1 + Math.sin(t * 40 + i) * 0.15; this.put('orb', X, ROCKET.y, z + up - 0.25 - i * 0.28, (0.34 - i * 0.08) * k, 0, 0, 0, (0.34 - i * 0.08) * k, 0, 0, 0, 0.4 * k, ['#fff3a0', '#ffb43f', '#ff6b3f'][i], GL, 0.8); }
      if (b >= 1) { this.stand(X + j, ROCKET.y - 0.6, z + up + 1.46, Math.PI); drawFriend(this, h.who, P, 0.56, { t, wave: 1, solid: true }); return; } // (looking out of the window)
      if (b > 0) { this.stand(lerp(x + 1.45, X, b), lerp(0.05, ROCKET.y - 0.6, b), z + Math.sin(b * Math.PI) * 1.5 + b * 1.1, Math.PI + 0.3); drawFriend(this, h.who, P, lerp(1, 0.56, b), { t, wave: 1, solid: true }); return; }
    }
    this.stand(x + 1.45, h.y ?? 0.05, z, h.look ?? Math.PI + 0.75);
    drawFriend(this, h.who, P, h.k || 1, { t, wave: h.wave || 0, dance: h.dance || 0, jump: h.jump || 0, solid: true });
  }

  /* ---------- the runners ---------- */
  runner(st, r) {
    const run = r.run, R = this.road, t = st.t, x = R.X(run.b), y = r.y, z = run.y, P = this.P;
    if (r.hide) return;
    const ride = run.ride, v = clamp(run.vy / 8, -1, 1), sea = run.bubble;
    if (ride) {
      this.stand(x + (ride.k === 'cart' ? 0.05 : 0), y, ride.k === 'fly' ? z - 0.12 : run.low, ride.k === 'dino' ? RUN - 0.12 : RUN - 0.05);
      if (ride.k === 'cart' || ride.k === 'sled') nod(P, run.on ? 0 : v * 0.25);
      LIFTED.set(P);
      RIDE[ride.k](this, LIFTED, { t, go: x, air: run.on ? 0 : 1 });
    }
    if (run.vine) { const q = run.vine.r, m = (R.X(q.a) + R.X(q.b)) / 2; drawVine(this, [x + 0.18, y, z + 1.3 * r.k], [m + (x - m) * 0.25, y + 0.3, q.z + 7]); }
    if (run.safe > 0 && !run.bubble && !st.calm && Math.floor(t * 11) % 2 && run.state === 'play' && r.blink) return; // (hurt a moment ago)
    this.stand(x, y, z, r.turn ?? RUN);
    if (sea) lean(P, Math.sin(t * 2.4) * 0.2);
    const sit = ride?.k === 'cart' ? 0.35 : (ride && ride.k !== 'fly' && ride.k !== 'board') || (run.state === 'over' && run.on) ? 1 : 0, onAir = !run.on && !ride && !run.vine && !sea;
    drawRunner(this, r.id, P, { t: t + r.i * 0.7, step: run.b * 4 + (r.jog || 0), still: st.still || run.state === 'over' || (run.state === 'won' && run.home > 0.9) ? 1 : 0, air: onAir ? 1 : 0, up: v, sit, hold: ride?.k === 'fly' || run.vine ? 1 : 0, wave: r.wave || (sea || run.glide ? 1 : 0), dance: r.dance || 0, dizzy: r.dizzy || 0, flip: r.flip || 0, flat: r.flat || 0, k: r.k, pic: r.pic });
    if (run.glide) for (const e of [-1, 1]) { const a = 0.35 + Math.sin(t * 7) * 0.12; this.put('orb', x - 0.12, y + e * 0.62, z + 0.95 * r.k + a * 0.3, 0.3, 0, 0, 0, 0.5, e * a * 0.4, 0, -a * 0.02, 0.05, '#ffffff', G, 0.2); } // (wings of air)
    if (run.power === 'shell' && r.shell > 0) { const k = 0.72 * (1 + (1 - r.shell) * 0.25); this.put('ring', x, y, z + 0.7 * r.k, k, 0, 0, 0, 0, k, 0, k, 0, '#7be0ff', GL, 0.5 * r.shell); this.put('hoop', x, y, z + 0.7 * r.k, k, 0, 0, 0, k, 0, 0, 0, 0.14, '#ffffff', GL, 0.4 * r.shell); }
    if (run.safe > 0 && r.blink) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; this.put('star', x + Math.sin(a) * 0.42, y + Math.cos(a) * 0.32, z + 1.62 * r.k, 0.1, 0, 0, 0, 0.1, 0, 0, 0, 0.1, '#ffd23f', GL, 0.4); }
  }

  /* ---------- juice ---------- */
  fx(st) {
    const P = this.P, t = st.t;
    for (const q of st.puddles) { const k = q.k * smooth((t - q.t) * 9) * smooth((q.end - t) * 1.2); if (k > 0.02) { this.put('orb', q.x, q.y, q.z + 0.025, k * 1.1, 0, 0, 0, k * 0.66, 0, 0, 0, 0.02, q.c, G, 0.05); for (let i = 0; i < 4; i++) { const a = q.t * 9 + i * 1.7, r = k * (1.15 + 0.2 * Math.sin(i * 3 + q.t)); this.put('blob', q.x + Math.sin(a) * r, q.y + Math.cos(a) * r * 0.62, q.z + 0.025, k * 0.17, 0, 0, 0, k * 0.12, 0, 0, 0, 0.018, q.c, G, 0.05); } } }
    for (const q of st.flat) { // squashed: flat as a pancake for a moment
      const u = (t - q.t) / 0.3, tall = u < 0.25 ? lerp(1, 0.16, u / 0.25) : 0.16 + 0.06 * Math.sin(u * 14) * (1 - u), wide = 1 + (1 - tall) * 0.55, k = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
      this.stand(q.x, q.y, q.z, FACE);
      for (let i = 0; i < 3; i++) { P[9 + i] *= tall * k; P[3 + i] *= wide * k; P[6 + i] *= wide * k; }
      this.model(q.parts);
    }
    for (const q of st.pulls) { const u = smooth((t - q.t) / 0.28), r = st.runners[q.i]; if (!r) continue; const x = lerp(q.x, this.road.X(r.run.b), u), z = lerp(q.z, r.run.y + 0.7, u) + Math.sin(u * Math.PI) * 0.35; this.stand(x, -0.15 * Math.sin(u * Math.PI), z, t * 9); this.model(q.parts, 1 - u * 0.45, 0.3); }
    for (const q of st.drops) { const s = q.s * clamp((q.end - t) * 5, 0, 1); if (q.parts) { const c = Math.cos(q.a), e = Math.sin(q.a); for (let i = 0; i < 12; i++) P[i] = [q.x, q.y, q.z, c, 0, e, 0, 1, 0, -e, 0, c][i]; this.model(q.parts, s); } else this.put('blob', q.x, q.y, q.z, s, 0, 0, 0, s, 0, 0, 0, s * (1 + Math.min(0.8, Math.abs(q.vz) * 0.07)), q.c, G, 0.1); }
  }

  /* ---------- what you can see through ---------- */
  thin(st) {
    for (const r of st.runners) {
      const run = r.run, x = this.road.X(run.b);
      if (r.hide) continue;
      if (r.id === 'me') { const f = run.top ? null : floorAt(this.road, run.b), z = run.top ? topZ(run.top, run.b) : f ? zOf(f, run.b) : null; if (z != null && run.y > z - 0.1 && !run.ride) { const k = 0.42 * clamp(1.15 - (run.y - z) * 0.16, 0.35, 1); this.put('blob', x + 0.05, r.y + 0.08, z + 0.03, k, 0, 0, 0, k * 0.55, 0, 0, 0, 0.012, '#2a2440', THIN); } }
      if (run.bubble || r.float) { const k = 1.02 * r.k * smooth((run.bubble ? run.b - run.bubble.b0 : 1) * 4); this.put('ball', x, r.y, run.y + 0.72 * r.k, k * 1.02, 0, 0, 0, k * 1.02, 0, 0, 0, k, '#dff4ff', BUBBLE); }
    }
    for (const q of this.later) this.add(q.pose, q.q, 1, null, q.glow);
    st.moreThin?.(this);
    st.scene?.thin(this, st);
    const h = st.home;
    if (h?.P && !h.gone) glassOver(this, h.P);
  }
}
export { blend, wee, TAU };
