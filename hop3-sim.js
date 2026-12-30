/*
 * hop3-sim.js — the rules of Fruit Hop: running, hopping, squashing. No drawing and no sound here, so robots can play it.
 *
 * Everything along the road is measured in beats of the music (heights are in metres). A hop takes one beat, the fruit lie
 * on the beats, and whoever lands on one bounces off and comes down on the next beat. So a road can be played slowly or
 * fast, and it always fits the tune. How far a beat is and how long it takes: course.D (metres) and course.T (seconds).
 *
 *   const run = newRun(course, { way: 'easy', hearts: 3 })      course: see hop3-road.js
 *   step(run, seconds, tapped, ev)                              ev(name, thing) hears what happens
 *   autoTap(run)                                                would the helper tap now?
 *
 * The one finger: tap to hop, tap again in the air to hop once more, tap just as you land on something to bounce much
 * higher. A tap needn't be exact: a hop that would nearly land on a fruit is stretched or shortened so that it does
 * (way.w: by how many beats), and one that would come down on something spiky or in the water ends just past it
 * (way.avoid). With help every tap is a good one, and who doesn't tap hops all the same.
 *
 * On Easy one tap too many spoils nothing (way.wise): in the air it is only a somersault, unless one more hop is really
 * better there (over the next thorns, up to a golden apple), and one that comes too early for a good hop is kept until it
 * fits (way.early: at most so many beats). While somebody learns when to hop (way.kind, see hop3-coach.js) there are no big
 * bounces either.
 */
import { fruitById } from './hop3-fruit.js';

export const UP = 2, G = 16; // a hop goes 2 metres up and takes one beat (G: metres per beat, per beat)
export const HW = 0.26, PH = 1.15; // half the runner's width, and their height
export const SEA = -1.3; // the water
export const BALL = 0.86, HIGH = 2.05, LOW = 0.3; // a balloon with a number: how big; how high the two of a pair hang
const PASS = 0.2; // this far behind something spiky the feet come down, so that the heels don't catch on it (in beats)
export const SUPER = 0.2; // tapping this many beats round a landing makes it a big bounce
export const WAYS = {
  help: { id: 'help', T: 0.78, D: 2.9, w: 0.62, avoid: 0.7, late: 0.3, soft: 0.8, help: true },
  easy: { id: 'easy', T: 0.68, D: 3.15, w: 0.33, avoid: 0.32, late: 0.16, soft: 0.6, wise: true, early: 0.35 },
  fast: { id: 'fast', T: 0.56, D: 3.75, w: 0.2, avoid: 0.1, late: 0.08, soft: 0.5 },
};
/**
 * What a runner can do that the others can't (hop3-runners.js says who has which):
 *   glide   a tap in the air: sails on, a long way     stomp   runs and hops right through what is spiky
 *   spring  hops and bounces much higher               swim    falls into the water, and jumps out again like a dolphin
 *   swing   finds a vine over every hole               magnet  coins, hearts and golden apples come flying
 *   shell   rolls up at the first bump: it doesn't hurt (and again after AGAIN beats)
 */
export const POWERS = ['glide', 'stomp', 'spring', 'swim', 'swing', 'magnet', 'shell'];
export const AGAIN = 16;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };

/* ---------- the road ---------- */
/** The piece of ground at a beat, or null over a hole. */
export function floorAt(c, b, i = 0) { const F = c.floor; for (let k = Math.max(0, i); k < F.length && F[k].a <= b; k++) if (b < F[k].b) return F[k]; return null; }
export const zOf = (f, b) => (f.z0 === f.z1 ? f.z0 : lerp(f.z0, f.z1, clamp((b - f.a) / (f.b - f.a), 0, 1)));
/** How high a platform is just now (some go up and down with the music). */
export const topZ = (t, b) => (t.amp ? t.z + t.amp * Math.sin(((b - t.b0) / t.per) * Math.PI * 2) : t.z);
/** Where a thing is at a beat: [along the road, in beats; how high its underside is]. */
export function placeOf(c, th, b) {
  if (th.how === 'roll') { const x = th.b + 0.5 * clamp(th.b - b, -4, 6), f = floorAt(c, x); return [x, f ? zOf(f, x) : th.z]; } // (it comes to meet you, on its beat)
  if (th.how === 'hop') return [th.b, th.z + 0.9 * Math.abs(Math.sin(Math.PI * (b - th.b)))];
  if (th.how === 'fall') return [th.b, th.z + 6.4 * (1 - clamp((b - th.b + 2.6) / 0.7, 0, 1) ** 2)];
  if (th.how === 'bob') return [th.b, th.z + 0.05 * Math.sin(b * 2.1 + th.b)];
  return [th.b, th.z];
}
export const sizeOf = (th) => (th.k === 'fruit' ? fruitById[th.f] : th.k === 'spike' ? { r: 0.42, h: 1.2 * (th.tall || 1) } : th.k === 'tramp' ? { r: 0.62, h: 0.34 } : th.k === 'ball' ? { r: 0.42, h: BALL } : { r: 0.3, h: 0.6 });
/** How high you stand when you land on it. */
const topOf = (th) => th.z + sizeOf(th).h - 0.06;
export const flightOf = (th) => (th.k === 'tramp' ? 2 : fruitById[th.f]?.n || 1);

/* ---------- a run ---------- */
/** lag: runs so many beats behind the others (two side by side don't hide each other that way). */
export function newRun(course, { way = 'easy', hearts = null, wants = null, lag = 0, power = null } = {}) {
  course.need?.(24);
  const f = floorAt(course, 0);
  return {
    course, way: typeof way === 'object' ? way : WAYS[way] || WAYS.easy, wants, power, // wants(fruit id): 1 if the glass needs it, -1 if they mustn't squash it
    b: -lag, lag, t: 0, y: f ? zOf(f, 0) : 0, vy: 0, on: true, top: null, jumps: 0, arc: null, state: 'play',
    hearts, safe: 0, buf: 0, left: 0, chain: 0, best: 0, squashed: 0, bumps: 0, coins: 0, gold: 0, bubble: null, ride: null, vine: null,
    gone: new Set(), i: 0, fi: 0, gi: 0, tapped: -9, lastSquash: null, lastHeart: 0, shell: -AGAIN, glide: false,
  };
}
/** Metres run so far. */
export const metres = (run) => run.course.X(run.b);

/** A leap from here that comes down at height y1 after n beats, with its highest point at p. */
export function leap(run, n, y1, p, y0 = run.y) {
  p = Math.max(p, y0 + 0.05, y1 + 0.25);
  const g = ((Math.sqrt(2 * (p - y0)) + Math.sqrt(2 * (p - y1))) / n) ** 2;
  return { b0: run.b, y0, vy: Math.sqrt(2 * g * (p - y0)), g };
}
const yOn = (a, b) => { const t = b - a.b0; return a.y0 + a.vy * t - (a.g / 2) * t * t; };
const vOn = (a, b) => a.vy - a.g * (b - a.b0);
/** When a leap comes down to height z (in beats from its start), or null if it never gets there. */
const downTo = (a, z) => { const q = a.vy * a.vy + 2 * a.g * (a.y0 - z); return q < 0 ? null : (a.vy + Math.sqrt(q)) / a.g; };

/** Where a leap would come down if nothing were in the way: { b, on: 'floor' | 'top' | 'hole' } */
export function landing(run, a) {
  const c = run.course;
  let b = a.b0 + a.vy / a.g, y = yOn(a, b);
  for (let i = 0; i < 120; i++) {
    const nb = b + 0.03, ny = yOn(a, nb);
    for (const t of c.tops) { if (t.a > nb + 0.1) break; if (nb < t.a - 0.04 || nb > t.b + 0.04) continue; const z = topZ(t, nb); if (y >= z - 0.02 && ny <= z) return { b: nb, on: 'top', top: t }; }
    const f = floorAt(c, nb, run.fi - 2);
    if (f && ny <= zOf(f, nb) && y > zOf(f, nb) - 0.5) return { b: nb, on: 'floor' }; // (not: into the bank from below)
    if (ny < SEA) return { b: nb, on: 'hole' };
    b = nb; y = ny;
  }
  return { b, on: 'hole' };
}
const alive = (run, th) => !run.gone.has(th.id);
const half = (run, th) => (sizeOf(th).r * 0.86 + HW) / run.course.D(run.b);
const likes = (run, th) => (th.k !== 'fruit' ? 0 : run.wants ? run.wants(th.f, th.n) : 0);

/**
 * Bends a leap a little so that it ends well: on a fruit, on a platform, or past something spiky or a hole.
 * a: how it would go by itself.
 */
function aim(run, a) {
  const c = run.course, { w, avoid } = run.way, n0 = a.b0;
  let best = null, num = false, reach = avoid;
  const offer = (b, z, d, cost) => { const n = b - n0; if (n > 0.16 && Math.abs(d) <= w && (!best || cost < best.cost)) best = { n, z, cost }; };
  for (let i = run.i; i < c.things.length && c.things[i].b < n0 + 4.2; i++) {
    const th = c.things[i];
    if ((th.k !== 'fruit' && th.k !== 'tramp') || !alive(run, th) || fruitById[th.f]?.spiky || (th.how === 'fall' && n0 < th.b - 2.4)) continue;
    const like = likes(run, th);
    if (like < 0) continue;
    const z = topOf(th), t = downTo(a, z) ?? a.vy / a.g + 0.1, d = th.b - n0 - t;
    offer(th.b, z, d, Math.abs(d) - (like > 0 ? 0.2 : 0) - (like > 0 && th.n && !num ? 0.45 : 0)); // (numbers: the first one first)
    if (like > 0 && th.n && Math.abs(d) <= w && th.b - n0 > 0.16) num = true;
  }
  const L = landing(run, a);
  if (!best && L.on !== 'top') for (const t of c.tops) { // onto a platform that it would only just miss
    if (t.a > n0 + 3) break;
    if (t.b < n0 + 0.3) continue;
    const b = Math.max(t.a + 0.16, n0 + 0.3), z = topZ(t, b), s = downTo(a, z);
    if (b > t.b - 0.1 || z < a.y0 - 0.4 || z < (floorAt(c, b, run.fi - 2) ? 0.5 : -9)) continue;
    offer(b, z, b - n0 - (s ?? a.vy / a.g), 0.5 + Math.abs(b - n0 - (s ?? 1)));
  }
  if (!best) {
    const off = (b, z, d) => { if (Math.abs(d) <= reach && b - n0 > 0.2) best = { n: b - n0, z }; };
    const bad = (b) => c.things.find((th) => th.b > b - 1 && th.b < b + 1 && alive(run, th) && (th.k === 'spike' || fruitById[th.f]?.spiky || likes(run, th) < 0) && b - th.b > -half(run, th) - 0.05 && b - th.b < half(run, th) + PASS);
    const spot = (b) => { const f = floorAt(c, b, run.fi - 2); return f && zOf(f, b); };
    if (L.on === 'hole') {
      const next = c.floor.find((f) => f.a > n0 + 0.3 && f.a > L.b - 1.2), was = [...c.floor].reverse().find((f) => f.b < L.b + 0.2 && f.b > n0 + 0.2);
      let here = null;
      for (let k = Math.max(0, run.fi - 2); k < c.floor.length && c.floor[k].a < n0; k++) here = c.floor[k];
      if (next && here && next.a - here.b > 1.5 && next.a - here.b < 3.2 && run.jumps < 2 && !run.way.help) reach = Math.min(reach, 0.3); // (a wide stream is for two hops: nobody gets over it with one)
      if (next) off(next.a + 0.14, zOf(next, next.a + 0.14), next.a + 0.14 - L.b);
      if (!best && was) off(was.b - 0.12, zOf(was, was.b - 0.12), L.b - was.b + 0.12);
    } else {
      const th = bad(L.b);
      if (th) { const m = half(run, th) + PASS, z = spot(th.b + m); if (z != null) off(th.b + m, z, th.b + m - L.b); }
    }
  }
  if (!best) return a;
  const y0 = a.y0, p0 = y0 + (a.vy * a.vy) / (2 * a.g), t = downTo(a, best.z) ?? a.vy / a.g, k = clamp(best.n / Math.max(0.2, t), 0.5, 1.7);
  return leap(run, best.n, best.z, y0 + (p0 - y0) * k);
}
const go = (run, a) => { run.glide = false; run.arc = a; run.on = false; run.top = null; run.vy = a.vy; };
const free = (y0, up, g = G) => ({ y0, vy: Math.sqrt(2 * g * up), g }); // (b0: put in by launch)
const launch = (run, up, g) => go(run, aim(run, { b0: run.b, ...free(run.y, up, g) }));

function hop(run, ev) {
  run.jumps = 1; run.buf = 0;
  const q = nextPair(run); // (up to a balloon: so that the highest point of the hop is there)
  if (q) go(run, leap(run, 2 * (q.b - run.b), run.y, run.y + UP)); else if (run.power === 'spring') launch(run, 2.9, G * 1.45); else launch(run, UP);
  ev('hop');
}
function again(run, ev) {
  run.jumps = 2; run.buf = 0;
  if (run.power === 'glide') { launch(run, 1.05, 5); run.glide = true; return ev('glide'); }
  launch(run, run.power === 'spring' ? 2 : 1.35); ev('double');
}
/** The pair of balloons that a hop from here would take the upper one of. */
export const nextPair = (run) => run.course.things.find((th, i) => i >= run.i && th.k === 'ball' && alive(run, th) && th.b - run.b > 0.2 && th.b - run.b < 0.95);
/** Off a fruit or a trampoline: n beats in the air. */
function bounce(run, n, ev, th, much = false) {
  const y0 = run.y, up = (n <= 1 ? 1.75 : n <= 2 ? 3.3 : 4.7) + (run.power === 'spring' ? 0.8 : 0);
  run.jumps = 1; run.buf = 0;
  go(run, aim(run, leap(run, n, y0, y0 + up)));
  ev(much ? 'super' : 'bounce', th);
}

function tap(run, ev) {
  run.tapped = run.b;
  const r = run.ride;
  if (r) {
    if (r.k === 'fly') { run.vy = 3.7; ev('flap'); }
    else if (run.on) { run.jumps = 1; run.on = false; run.arc = leap(run, r.k === 'dino' ? 1.3 : 1.15, run.low, run.low + (r.k === 'dino' ? 1.4 : 1.9), run.low); ev('hop'); }
    else run.buf = 0.22;
    return;
  }
  if (run.vine || run.bubble) { run.buf = 0.5; ev('flip'); return; }
  if (run.on || run.b - run.left < run.way.late) { run.left = -9; return ground(run, ev); }
  // off a fruit a moment ago: that was meant to be a big bounce
  if (run.lastSquash && run.b - run.lastSquash.b < SUPER && run.jumps < 2 && !run.way.help && !run.way.kind) {
    const { th, n } = run.lastSquash, big = (q, e) => { q.lastSquash = null; q.jumps = 1; bounce(q, n + 1, e, th, true); };
    return run.way.wise && ahead(run, big) < ahead(run) ? ev('flip') : big(run, ev);
  }
  if (run.way.help) { // every tap is a good one: a somersault, unless one more hop is needed
    if (lost(run)) return again(run, ev);
    return ev('flip');
  }
  if (run.way.wise && run.jumps < 2) { // a second hop only where it helps; otherwise the tap costs nothing, and the second hop is still there
    if (ahead(run, again) >= ahead(run) + (run.power === 'glide' ? 0 : BETTER)) return again(run, ev); // (who can glide does it wherever nothing is lost)
    if (whenDown(run) > 0.24) return ev('flip');
    run.buf = 0.24;
    return undefined;
  }
  const soon = whenDown(run);
  if (run.jumps < 2 && soon > SUPER) return again(run, ev);
  run.buf = 0.24; // tapped just before landing: hop as soon as we're down
  if (run.jumps < 2) run.jumps = 2;
}
/** How many beats until the runner lands on something. */
function whenDown(run) {
  const a = run.arc;
  if (!a || vOn(a, run.b) > 0) return 9;
  let soon = landing(run, a).b - run.b;
  for (let i = run.i; i < run.course.things.length && run.course.things[i].b < run.b + 1; i++) { const th = run.course.things[i]; if ((th.k === 'fruit' || th.k === 'tramp') && alive(run, th) && th.b > run.b - 0.3) { const t = downTo(a, topOf(th)); if (t != null && Math.abs(a.b0 + t - th.b) < half(run, th)) soon = Math.min(soon, a.b0 + t - run.b); } }
  return soon;
}
/** Would they come down in the water, or on something spiky? */
function lost(run) {
  const c = run.course, a = run.arc, L = a && landing(run, a);
  if (!a) return false;
  for (let i = run.i; i < c.things.length && c.things[i].b < L.b + 0.3; i++) {
    const th = c.things[i];
    if (!alive(run, th) || (th.k !== 'fruit' && th.k !== 'tramp' && th.k !== 'spike') || th.b < run.b - 0.1) continue;
    const t = downTo(a, topOf(th)), at = t == null ? null : a.b0 + t;
    if (at != null && Math.abs(at - th.b) < half(run, th) + 0.02) return (run.power !== 'stomp' && (th.k === 'spike' || !!fruitById[th.f]?.spiky)) || likes(run, th) < 0;
  }
  return L.on === 'hole' && run.power !== 'swim';
}

/* ---------- what if? (for way.wise) ---------- */
const BETTER = 4, still = new WeakMap();
/** The road as it lies there now: a pretend run mustn't make it longer. */
export function lying(c) { if (!still.has(c)) still.set(c, Object.create(c, { need: { value: null } })); return still.get(c); }
/** A pretend run from here, in which every tap does just what it does. */
export const pretend = (run) => ({ ...run, course: lying(run.course), gone: new Set(run.gone), way: run.way.wise ? { ...run.way, wise: false, early: 0 } : run.way, buf: 0, later: null, safe: 0 });
/**
 * How good it is to do this now (nothing, if there is no act): what they get until they come down somewhere, and whether they
 * run into something before anybody could hop again. wait: only after so many beats.
 */
function ahead(run, act = null, wait = 0) {
  const c = pretend(run), dt = 0.05 * c.course.T(c.b), gold = c.gold, coins = c.coins;
  let v = 0, down = null, hurt = false, t = 0;
  const ev = (n, th) => {
    if (n === 'bump' || n === 'fall') hurt = true;
    else if (n === 'squash') { const l = likes(c, th); v += l < 0 ? -60 : l > 0 ? 10 : 1; if (t >= wait) down ??= c.b; } else if (n === 'ball') v += th.ok ? 20 : -20; else if (n === 'heart') v += 12;
    else if ((n === 'land' || n === 'tramp' || n === 'clunk' || n === 'vine') && t >= wait) down ??= c.b;
  };
  for (; t < wait - 0.01 && !hurt; t += 0.05) step(c, dt, false, ev);
  if (wait && !c.on) return -100; // (over the edge by then)
  if (!hurt) act?.(c, ev);
  while (!hurt && c.state === 'play' && c.b < run.b + 5 && (down == null || c.b < down + 0.6)) step(c, dt, false, ev);
  return v + (c.gold - gold) * 25 + (c.coins - coins) * 0.4 - (hurt ? 100 : 0);
}
/** A tap on the ground: a hop, or, when it is too early for a good one, a hop in a moment. */
function ground(run, ev) {
  const early = run.way.early || 0;
  if (!early || run.ride || nextPair(run)) return hop(run, ev);
  const now = ahead(run, hop);
  if (now >= 0) return hop(run, ev);
  for (let d = 0.1; d <= early + 0.01; d += 0.1) if (ahead(run, hop, d) >= 0) { run.later = run.b + d; run.buf = 0; return ev('ready'); }
  return hop(run, ev);
}

/* ---------- what goes wrong ---------- */
function bump(run, th, ev) {
  if (run.safe > 0) return;
  if (th) run.gone.add(th.id);
  if (run.way.help) { run.jumps = 1; go(run, aim(run, leap(run, 1, run.y, run.y + 1.5))); ev('double'); return; } // (with the helper nothing hurts: a somersault over it at the last moment)
  if (run.power === 'shell' && run.b - run.shell >= AGAIN) { run.shell = run.b; run.jumps = 1; run.safe = 0.8; go(run, aim(run, leap(run, 1, run.y, run.y + 1.6))); ev('shell', th); return; }
  run.bumps++;
  run.chain = 0;
  run.safe = 2.4;
  run.lastSquash = null;
  if (run.hearts != null) run.hearts--;
  if (run.on && !run.ride) go(run, leap(run, 0.8, run.y, run.y + 0.7));
  run.jumps = 1;
  ev('bump', th);
  if (run.hearts === 0) { run.state = 'over'; ev('over'); }
}
/** Into the water, or down a hole: a bubble brings them to the next piece of ground. (With the helper they jump out again, like a dolphin.) */
function fell(run, ev) {
  const c = run.course, next = c.floor.find((f) => f.a > run.b - 0.2 && f.b - f.a > 0.8) || { a: run.b + 1 };
  if (run.way.help || run.power === 'swim') { const z = next.z0 || 0; run.y = SEA; run.jumps = 1; run.lastSquash = null; go(run, leap(run, clamp(next.a + 0.4 - run.b, 0.7, 4), z, z + 1.6)); ev('dip'); return; }
  if (run.safe <= 0) { run.bumps++; if (run.hearts != null) run.hearts--; }
  run.chain = 0;
  ev('fall');
  if (run.hearts === 0) { run.state = 'over'; ev('over'); return; }
  run.bubble = { b0: run.b, y0: run.y, b1: Math.max(run.b + 1.6, next.a + 0.5), y1: (next.z0 || 0) + 1.7 };
  run.arc = null; run.lastSquash = null;
}

/* ---------- a moment ---------- */
/** Moves the run on by dt seconds. */
export function step(run, dt, press = false, ev = () => {}) {
  if (run.state === 'over') return;
  const c = run.course;
  if (run.state === 'won') { // the last bit, up to the counter
    run.t += dt; run.home += dt;
    run.b = c.end + (1.15 - run.lag) * (1 - Math.exp(-2.4 * run.home));
    const f = floorAt(c, run.b, run.fi - 1);
    if (run.arc) { run.y = yOn({ ...run.arc, b0: 0 }, (run.arc.at += dt / c.T(run.b))); if (f && run.y <= zOf(f, run.b)) { run.arc = null; run.on = true; ev('land'); } }
    if (!run.arc && f) run.y = zOf(f, run.b);
    return;
  }
  if (press) tap(run, ev);
  const was = run.b, db = dt / c.T(run.b);
  run.t += dt;
  run.b += db;
  c.need?.(run.b + 24);
  if (Math.floor(run.b) !== Math.floor(was)) ev('beat', Math.floor(run.b));
  run.safe = Math.max(0, run.safe - db);
  run.buf -= db;
  if (run.later != null && (!run.on || run.b >= run.later)) { const was = run.on; run.later = null; if (was) hop(run, ev); }
  while (run.fi < c.floor.length && c.floor[run.fi].b <= run.b) run.fi++;
  while (run.i < c.things.length && c.things[run.i].b < run.b - 1.5) run.i++;
  while (run.gi < run.i && c.things[run.gi].b < run.b - 4) run.gone.delete(c.things[run.gi++].id); // (out of the picture)
  if (run.way.help && !press && autoTap(run)) { ev('self'); tap(run, ev); }

  if (run.bubble) {
    const q = run.bubble, u = clamp((run.b - q.b0) / (q.b1 - q.b0), 0, 1);
    run.y = lerp(q.y0, q.y1, smooth(u * 1.6)) + Math.sin(u * Math.PI * 3) * 0.08;
    if (u >= 1) { run.bubble = null; run.safe = 1.4; run.jumps = 1; go(run, leap(run, 0.5, q.y1 - 1.7, run.y + 0.05)); ev('pop'); }
    touchAir(run, ev);
    return finish(run, ev);
  }
  if (run.vine) return swing(run, ev), finish(run, ev);
  if (run.ride) { riding(run, db, ev); return finish(run, ev); }
  const R = c.rides.find((r) => r.a > was - 0.001 && r.a <= run.b);
  if (R) { mount(run, R, ev); return finish(run, ev); }

  const f = floorAt(c, run.b, run.fi - 1);
  let py = run.y;
  if (run.on) {
    if (run.top) {
      if (run.b > run.top.b + 0.05) off(run, ev); else run.y = topZ(run.top, run.b);
    } else if (f) run.y = zOf(f, run.b);
    else off(run, ev);
  } else {
    run.y = yOn(run.arc, run.b);
    run.vy = vOn(run.arc, run.b);
  }
  touch(run, ev, py);
  if (run.state === 'over' || run.on || !run.arc || run.bubble) return finish(run, ev);
  if (run.vy < 0) {
    for (const t of c.tops) {
      if (t.a > run.b + 0.3) break;
      if (run.b < t.a - 0.06 || run.b > t.b + 0.06) continue;
      const z = topZ(t, run.b);
      if (py >= z - 0.12 && run.y <= z) { run.y = z; run.top = t; down(run, ev); return finish(run, ev); }
    }
    if (f) { const z = zOf(f, run.b); if (run.y <= z && (py > z - 0.5 || run.y > z - 0.5)) { run.y = z; down(run, ev); return finish(run, ev); } }
  }
  if (run.y < SEA - 0.1) fell(run, ev);
  finish(run, ev);
}
/** Over the edge: falling, but a tap that comes a moment too late still counts. */
function off(run, ev) {
  const c = run.course;
  if (run.power === 'swing' && !run.top && !run.way.help) { // a vine over every hole
    const next = c.floor.find((f) => f.a > run.b - 0.1 && f.b - f.a > 0.3);
    if (next && next.a - run.b < 6) { run.vine = { r: { k: 'vine', a: run.b, b: next.a + 0.05, z: run.y + 2.7, own: true }, y0: run.y }; run.on = false; run.top = run.arc = null; run.buf = 0; ev('vine', run.vine.r); return; }
  }
  run.left = run.b; run.on = false; run.top = null; run.jumps = 1; run.arc = { b0: run.b, y0: run.y, vy: 0, g: G }; ev('edge');
}
function down(run, ev) {
  run.on = true; run.glide = false; run.arc = null; run.vy = 0; run.jumps = 0; run.lastSquash = null;
  if (run.chain) { ev('unchain', run.chain); run.chain = 0; }
  ev('land');
  if (run.buf > 0) ground(run, ev);
}
function finish(run, ev) {
  const c = run.course;
  if (run.state === 'play' && c.end != null && run.b >= c.end) {
    run.state = 'won'; run.home = 0; run.ride = run.vine = run.bubble = null;
    if (run.arc) run.arc = { y0: run.y, vy: vOn(run.arc, run.b), g: G, at: 0 };
    ev('finish');
  }
}

/* ---------- touching things ---------- */
/** One is squashed: by the feet, or by what they ride on (by). */
function squash(run, th, ev, by = null) {
  run.gone.add(th.id);
  run.squashed++;
  run.chain++;
  run.best = Math.max(run.best, run.chain);
  ev('squash', th, by);
  // ten in a row without touching the ground: a heart back (or coins, when they have them all)
  if (run.hearts != null && run.chain % 10 === 0) { const less = run.hearts < 3; if (less) run.hearts++; else run.coins += 10; ev('ten', run.chain, less); }
}
function touch(run, ev, py) {
  const c = run.course, D = c.D(run.b);
  for (let i = run.i; i < c.things.length; i++) {
    const th = c.things[i];
    if (th.b > run.b + 1.2) break;
    if (!alive(run, th)) continue;
    const [x, z] = placeOf(c, th, run.b), dx = Math.abs(x - run.b) * D, s = sizeOf(th);
    if (grab(run, th, dx, z, ev)) continue;
    if (th.k === 'ball') { if (dx < 0.36 + HW && z + BALL > run.y + 0.1 && z < run.y + PH - 0.1) { for (const q of c.things) if (q.pair === th.pair) run.gone.add(q.id); ev('ball', th); } continue; }
    if ((th.k !== 'fruit' && th.k !== 'spike' && th.k !== 'tramp') || dx > s.r * 0.86 + HW) continue;
    const top = z + s.h - 0.06;
    if (run.y > top || run.y + PH < z + 0.12) continue;
    if (th.k === 'tramp') { if (run.y < z - 0.3 || run.vy > 0.5) continue; run.y = top; hit(run, th, ev); ev('tramp', th); return; }
    const nice = th.k === 'fruit' && !s.spiky, above = !run.on && (run.vy < 0 ? py > top - run.way.soft : run.y > top - 0.5);
    if (nice && ((above && run.vy < 0) || run.way.help)) {
      run.y = Math.max(run.y, top);
      squash(run, th, ev);
      hit(run, th, ev);
      return;
    }
    if (run.power === 'stomp' && !nice) { run.gone.add(th.id); ev('crunch', th); if (!run.on && run.vy < 0) { run.y = Math.max(run.y, top); hit(run, th, ev); } return; }
    if (above && run.vy >= 0) continue; // just brushing past on the way up
    if (nice || run.vy >= 0 || run.on || py < top) { if (dx > s.r * 0.86 + HW - 0.05) continue; }
    bump(run, th, ev);
    return;
  }
}
/** Lands on it, and off again. */
function hit(run, th, ev) {
  const n = flightOf(th), wish = run.buf > 0 && !run.way.help && !run.way.kind, up = (k) => (q, e) => { q.top = null; bounce(q, k, e, th, k > n); };
  const much = wish && !(run.way.wise && ahead(run, up(n + 1)) < ahead(run, up(n)));
  run.top = null;
  bounce(run, much ? n + 1 : n, ev, th, much);
  run.lastSquash = much ? null : { th, n, b: run.b };
}
/** Coins, hearts and golden apples. */
function grab(run, th, dx, z, ev) {
  if (th.k !== 'coin' && th.k !== 'heart' && th.k !== 'gold') return false;
  const pull = run.power === 'magnet', m = pull ? (th.k === 'gold' ? 1.9 : 1.5) : run.way.help ? 0.45 : th.k === 'gold' ? 0.3 : 0.12;
  if (pull && Math.max(0, z - run.y - PH) + Math.max(0, run.y - z - 0.6) + dx > m + 0.9) return true;
  if (dx > 0.3 + HW + m || z + 0.6 < run.y - m || z > run.y + PH + m) return true;
  run.gone.add(th.id);
  if (th.k === 'coin') run.coins++;
  else if (th.k === 'gold') run.gold++;
  else if (run.hearts != null && run.hearts < 3) run.hearts++; else { run.coins += 5; ev('bonus', th); return true; }
  ev(th.k, th);
  return true;
}
function touchAir(run, ev) { const c = run.course, D = c.D(run.b); for (let i = run.i; i < c.things.length && c.things[i].b < run.b + 0.5; i++) { const th = c.things[i]; if (alive(run, th)) grab(run, th, Math.abs(th.b - run.b) * D, th.z, ev); } }

/* ---------- rides: a dinosaur, a mine cart, a sled, a surfboard, a bunch of balloons, and vines to swing on ---------- */
/** How high you sit on them. */
export const SEAT = { dino: 1.95, cart: 0.5, sled: 0.3, board: 0.22, fly: 0 };
const WET = { a: -1e9, b: 1e9, z0: SEA, z1: SEA };
function mount(run, r, ev) {
  if (r.k === 'vine') { run.vine = { r, y0: run.y }; run.arc = null; run.on = false; run.buf = 0; ev('vine', r); return; }
  Object.assign(run, { ride: r, on: r.k !== 'fly', top: null, arc: null, vy: r.k === 'fly' ? 2.6 : 0, jumps: 0, buf: 0, from: run.y, low: r.k === 'fly' ? run.y : r.k === 'board' ? SEA : r.z - 2.7 });
  ev('mount', r);
}
function riding(run, db, ev) {
  const c = run.course, r = run.ride, D = c.D(run.b), seat = SEAT[r.k], f = r.k === 'board' ? WET : floorAt(c, run.b, run.fi - 1);
  if (r.k === 'fly') {
    if (run.way.help && run.b - run.tapped > 1.2) { const th = c.things.slice(run.i).find((q) => q.k === 'fruit' && q.b > run.b + 0.1 && alive(run, q)); if (th && th.b < run.b + 2.4) run.vy += (clamp((th.z - 0.3 - run.low) * 3, -3, 3) - run.vy) * Math.min(1, db * 5) + 5 * db; }
    run.vy -= 5 * db;
    run.low += run.vy * db;
    if (run.low < 1) { run.low = 1; run.vy = Math.max(0, run.vy); }
    if (run.low > 5.1) { run.low = 5.1; run.vy = Math.min(0, run.vy); }
  } else if (run.on) {
    if (f) run.low = zOf(f, run.b); else { run.on = false; run.left = run.b; run.arc = { b0: run.b, y0: run.low, vy: 0, g: G }; }
  } else {
    run.low = yOn(run.arc, run.b); run.vy = vOn(run.arc, run.b);
    if (f && run.vy < 0 && run.low <= zOf(f, run.b)) { run.low = zOf(f, run.b); run.on = true; run.arc = null; run.vy = 0; run.jumps = 0; ev('clunk', r); if (run.buf > 0) tap(run, ev); } else if (run.way.help && run.vy < 0 && !f && r.k !== 'board' && run.low < r.z - 2.6) { run.arc = leap(run, 1.15, run.low, run.low + 1.4, run.low); ev('hop'); } else if (run.low < SEA - 0.1) { run.ride = null; run.y = run.low; return fell(run, ev); }
  }
  const u = (run.b - r.a) / 0.45; // (climbing on takes a moment)
  run.y = u < 1 ? lerp(run.from, run.low + seat, smooth(u)) + Math.sin(Math.PI * u) * 0.45 : run.low + seat;
  const low = run.low, long = r.k === 'dino' ? 1.35 : r.k === 'fly' ? 0.3 : 0.75;
  for (let i = run.i; i < c.things.length && c.things[i].b < run.b + 1.2; i++) {
    const th = c.things[i];
    if (!alive(run, th)) continue;
    const [x, z] = placeOf(c, th, run.b), dx = (x - run.b) * D, s = sizeOf(th);
    if (grab(run, th, Math.max(0, Math.abs(dx) - (r.k === 'fly' ? 0.2 : long - 0.4)), z, ev)) continue;
    const bad = th.k === 'spike' || s.spiky, reach = bad && r.k !== 'dino' ? long * 0.45 : long; // (what is spiky is let off lightly)
    if (dx > reach + s.r * 0.7 || dx < -reach - s.r * 0.3 || low > z + s.h - (bad ? 0.25 : 0.1) || run.y + PH < z) continue;
    if (th.k === 'fruit' && (!s.spiky || r.k === 'dino')) squash(run, th, ev, r.k);
    else if (th.k === 'spike' || th.k === 'fruit') { if (r.k === 'dino' || run.way.help) { run.gone.add(th.id); ev('crunch', th); } else bump(run, th, ev); }
  }
  if (run.b >= r.b && run.state === 'play') {
    run.ride = null; run.jumps = 1;
    const z = r.k === 'board' ? 0 : f ? zOf(f, run.b) : 0;
    go(run, r.k === 'fly' ? { b0: run.b, y0: run.y, vy: 0, g: G * 0.6 } : aim(run, leap(run, r.k === 'dino' ? 1.6 : 1, z, run.y + (r.k === 'dino' ? 1.3 : r.k === 'board' ? 2.3 : 1.6))));
    ev('off', r);
  }
}
/** Swinging across. Let go at the end, or by a tap in the last bit: then they fly further. */
function swing(run, ev) {
  const { r, y0 } = run.vine, u = clamp((run.b - r.a) / (r.b - r.a), 0, 1), low = r.z - 0.9 * Math.sin(u * Math.PI);
  run.y = lerp(y0, low, smooth(u * 4)) + (u > 0.6 ? (u - 0.6) * 1.2 : 0);
  touchAir(run, ev);
  const far = run.buf > 0 && u > (run.power === 'swing' ? 0.4 : 0.55);
  if (u < 1 && !far) return;
  run.vine = null; run.jumps = 1;
  const n = far ? (run.power === 'swing' ? 3 : 2) : 1;
  go(run, aim(run, leap(run, n, r.z - 1.4 - (r.own ? 1.3 : 0), run.y + (far ? (run.power === 'swing' ? 3.4 : 2.6) : 0.9))));
  run.buf = 0;
  ev('letgo', { r, far });
}

/* ---------- the helper: hops when you don't ---------- */
/** Would the helper tap now? As late as it can, so that whoever wants to tap is first. */
export function autoTap(run) {
  const c = run.course, b = run.b;
  if (run.state !== 'play' || run.bubble || run.vine) return false;
  if (run.ride) {
    if (!run.on || run.ride.k === 'fly') return false;
    const f = floorAt(c, b, run.fi - 1), k = run.ride.k;
    if (k !== 'board' && f && f.b - b < 0.2 && !floorAt(c, f.b + 0.02, run.fi - 1)) return true;
    return k !== 'dino' && c.things.some((th) => (th.k === 'spike' || fruitById[th.f]?.spiky) && th.b > b && th.b - b < 0.56 && alive(run, th));
  }
  if (run.on) {
    const q = nextPair(run);
    if (q && q.b - b < 0.5) { const ok = c.things.find((th) => th.pair === q.pair && th.ok); return !!ok && ok.z > run.y + 1.5; }
    for (let i = run.i; i < c.things.length && c.things[i].b < b + 0.6; i++) {
      const th = c.things[i];
      if (!alive(run, th) || th.b < b + 0.05 || (th.k !== 'fruit' && th.k !== 'spike') || th.z + 0.12 > run.y + PH || th.z + 0.6 < run.y) continue; // (not what is on a platform over their head)
      const bad = th.k === 'spike' || fruitById[th.f].spiky || likes(run, th) < 0;
      if (th.b - b < (bad ? 0.52 : 0.4)) return true;
    }
    const f = run.top || floorAt(c, b, run.fi - 1), z = f && (run.top ? topZ(f, f.b) : f.z1);
    if (f && f.b - b < 0.1) { const g = floorAt(c, f.b + 0.02, run.fi - 1); if (!g || (!run.top && zOf(g, f.b) < z - 3)) return true; }
    return false;
  }
  return (run.jumps < 2 || run.way.help) && run.vy < 0 && whenDown(run) < 0.45 && lost(run); // (the helper always has one more hop)
}
