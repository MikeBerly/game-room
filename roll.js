/*
 * roll.js — Roll Along (Play menu): roll a ball along a track in the sky without rolling off. Worlds of tracks
 * (roll-tracks.js), Surprise tracks made fresh each time, and a Track of the Day that is the same for everyone.
 * Each player picks how their finger rolls the ball (roll-steer.js), and can switch on 🛟 the helper: the ball can't
 * roll off the edge, goes a little slower, and tiles don't fall or blink away. A track finished with the helper
 * counts as done, but only times without it are kept as best times.
 *
 * Track things: stars, checkpoints, speed pads, moving islands, ice, mud, moving belts, crumbling tiles,
 * keys that build bridges, springs that jump gaps, bumpers, magic doors, buttons that switch bridges,
 * blinking tiles, wind and spinning platforms, (World 4) hills, stairs, drops and ramp jumps, (World 5) lifts and
 * rising bridges, and (World 6) twisty climbing roads and sliding bridges. Worlds 5 and 6 hide 3 gems and a secret
 * present on each track; gems open each world's bonus track.
 *
 * The 3D worlds (roll3-*.js) come first in the menu: Toy Town, Sweet Hills, Snowy Peaks, Robot Works, Star Station and,
 * for little ones, Dino Valley (the helper is always on, no times). The older flat worlds are under 🟠 Classic. In 3D
 * there are coins to find, on the road and from knocking blocks over; they buy balls in My Ball. A device that can't
 * draw them (no WebGL 2) only gets the flat worlds.
 *
 * Each kid's best times, medals, star badges, ghost runs and ball choices are saved on this iPad, and
 * (when sync is on) backed up to Firebase so they come back if the iPad's storage is ever cleared.
 *
 * Race my friends: a new best time also shares that run as a ghost (one save), so friends can race it on
 * their own iPads whenever they like. 👻 picks whose ghosts to race. Each track shows a little record board.
 *
 * Roll together (Play together → Roll Along): everyone rolls the same track at the same time on their own
 * device, as a 🏁 race or a ⭐ team star hunt (a star one player grabs is gone for everyone; in 3D: a 🪙 coin hunt, where
 * everybody's coins add up). On a flat track or on any level of the 3D worlds. See "Roll together".
 *
 * The rules of the game (buildTrack / newRun / stepRun) are separate from the drawing, so the same code
 * can be run without a screen to check that every track can be finished.
 */

import { getAudio } from './sound.js';
import { WAYS, wayById, steering } from './roll-steer.js';
import { TRACKS, WORLDS, TOGETHER_TRACKS, rect, surprise, dailyTrack, dayKey, LEVELS, SWITCH_COLORS } from './roll-tracks.js';
import { LEVELS3, WORLDS3 } from './roll3-levels.js';
import { foreverRoad, layout } from './roll3-pieces.js';
import { cupRaces, firstPace, headStarts, heartsLeft, learn, racePoints, standings } from './roll-party.js';
import { Maker, newRoad, madeRoad, card, LOOKS } from './roll3-maker.js';
import { COIN_BALLS, coinBall, ballPic, ballTint } from './roll3-balls.js';
import { Stage, canPlay3 } from './roll3-play.js';
import { PAINTS } from './roll3-tricks.js';
import { RACES, racer, along } from './roll3-race.js';
export { TRACKS, WORLDS, surprise, dailyTrack };

/* ---------- things to unlock ---------- */
// need: how many of something unlocks it. by: 'pts' medal points, 'stars' ⭐ badges (all stars on a track),
// 'dice' Surprise or Today tracks finished.
const COLORS = ['#ff6b4a', '#ff5fa2', '#ffc93c', '#3fa7ff', '#8a5cff', '#2ec27e'];
export const STYLES = [
  { id: 'rainbow', name: 'Rainbow', em: '🌈', need: 4, by: 'pts', bg: 'conic-gradient(#ff5f5f,#ffc93c,#2ec27e,#3fa7ff,#8a5cff,#ff5f5f)' },
  { id: 'smiley', name: 'Smiley', em: '🙂', need: 8, by: 'pts', bg: '#ffd23f' },
  { id: 'planet', name: 'Planet', em: '🪐', need: 14, by: 'pts', bg: '#3f8cff' },
  { id: 'galaxy', name: 'Galaxy', em: '🌌', need: 20, by: 'pts', bg: '#2a1f5e' },
  { id: 'disco', name: 'Disco', em: '🪩', need: 28, by: 'pts', bg: '#b8c0cc' },
  { id: 'fire', name: 'Fire', em: '🔥', need: 36, by: 'pts', bg: '#ff7a1a' },
  { id: 'gold', name: 'Gold', em: '🥇', need: 48, by: 'pts', bg: '#f5b915' },
  { id: 'crystal', name: 'Crystal', em: '💎', need: 3, by: 'gems', bg: '#7fd8ff' },
  { id: 'treasure', name: 'Treasure', em: '🪙', need: 3, by: 'chests', bg: '#e8a91c' },
  { id: 'ruby', name: 'Ruby', em: '❤️', need: 15, by: 'gems', bg: '#e0245e' },
  { id: 'moon', name: 'Moon', em: '🌙', need: 30, by: 'gems', bg: '#c9cfe0' },
];
export const HATS = [
  { id: '', name: 'No hat', em: '🚫' },
  { id: 'cap', name: 'Cap', em: '🧢', need: 1, by: 'stars' },
  { id: 'bow', name: 'Bow', em: '🎀', need: 3, by: 'stars' },
  { id: 'sun', name: 'Sun hat', em: '👒', need: 5, by: 'stars' },
  { id: 'top', name: 'Top hat', em: '🎩', need: 8, by: 'stars' },
  { id: 'grad', name: 'Smart hat', em: '🎓', need: 12, by: 'stars' },
  { id: 'crown', name: 'Crown', em: '👑', need: 16, by: 'stars' },
  { id: 'para', name: 'Parachute', em: '🪂', need: 20, by: 'stars' },
  { id: 'pirate', name: 'Pirate flag', em: '🏴‍☠️', need: 1, by: 'chests' },
  { id: 'flower', name: 'Flower', em: '🌸', need: 9, by: 'gems' },
  { id: 'gemcrown', name: 'Gem crown', em: '💍', need: 6, by: 'chests' },
  { id: 'rocket', name: 'Rocket', em: '🚀', need: 24, by: 'gems' },
];
export const TRAILS = [
  { id: '', name: 'No trail', em: '🚫' },
  { id: 'sparkle', name: 'Sparkles', em: '✨', need: 10, by: 'pts' },
  { id: 'bubbles', name: 'Bubbles', em: '🫧', need: 18, by: 'pts' },
  { id: 'hearts', name: 'Hearts', em: '💖', need: 24, by: 'pts' },
  { id: 'rainbow', name: 'Rainbow', em: '🌈', need: 32, by: 'pts' },
  { id: 'comet', name: 'Comet', em: '☄️', need: 44, by: 'pts' },
  { id: 'snow', name: 'Snowflakes', em: '❄️', need: 60, by: 'pts' },
  { id: 'coins', name: 'Coins', em: '🪙', need: 2, by: 'chests' },
  { id: 'gems', name: 'Gems', em: '💎', need: 6, by: 'gems' },
  { id: 'notes', name: 'Music', em: '🎵', need: 20, by: 'gems' },
  { id: 'flowers', name: 'Flowers', em: '🌼', need: 10, by: 'chests' },
];
export const SKIES = [
  { id: '', name: 'Sunny sky', em: '☀️', top: '#5fb8ff', mid: '#cdeeff', low: '#8ec9f2', cloud: '#ffffff' },
  { id: 'candy', name: 'Candy', em: '🍭', need: 1, by: 'dice', top: '#ff9ccf', mid: '#ffe3f1', low: '#ffc1e0', cloud: '#fff4fb' },
  { id: 'ocean', name: 'Ocean', em: '🐠', need: 3, by: 'dice', top: '#0b6fa8', mid: '#5fd0d8', low: '#1d8fb5', cloud: '#bff3ff', bubbles: true },
  { id: 'sunset', name: 'Sunset', em: '🌅', need: 6, by: 'dice', top: '#5a3d8a', mid: '#ffb36b', low: '#ff7a7a', cloud: '#ffd9c2' },
  { id: 'night', name: 'Night', em: '🌙', need: 10, by: 'dice', top: '#0d1640', mid: '#3a4f8f', low: '#1b2a5e', cloud: '#8fa0d8', stars: true },
  { id: 'space', name: 'Space', em: '🪐', need: 15, by: 'dice', top: '#05030f', mid: '#2a1450', low: '#0b0620', cloud: '#5b3fa0', stars: true, planets: true },
];
const BY = { pts: '🏅', stars: '⭐', dice: '🎲', gems: '💎', chests: '🎁' };
const BY_WORDS = { pts: 'medal points', stars: 'star badges', dice: 'surprise tracks finished', gems: 'gems', chests: 'secret presents' };

/* ---------- tuning ---------- */
const R = 0.5; // ball radius
const BOOST = 14; // speed-pad speed
const DRAG_FULL = 70; // px of drag for full push
const T = 1.4; // track thickness
const G = 28; // gravity
const JUMP = 9; // how fast a spring throws the ball up
const BOUNCE = 4.5; // how hard bumpers push
// Hills (World 4): how hard slopes pull, how much they change top speed, and how small a step the ball rolls up.
const SLOPE = 12, SLOPE_TOP = 12, STEP = 0.3;
const PITCH = 0.38, cP = Math.cos(PITCH), sP = Math.sin(PITCH);
// How each surface feels: push strength, slowing while pushing / not pushing, grip when turning, top speed.
const SURF = {
  normal: { acc: 15, kp: 0.9, ki: 4, grip: 3.5, max: 8 },
  ice: { acc: 8, kp: 0.3, ki: 0.5, grip: 0.6, max: 7 },
  mud: { acc: 15, kp: 3.2, ki: 7, grip: 3.5, max: 3.2 },
};

/* ---------- the rules (no drawing) ---------- */
function inPoly(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function ccw(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a < 0 ? [...pts].reverse() : pts;
}
const asPiece = (p) => (Array.isArray(p) ? rect(...p) : p);
// How high a piece's surface is at (x, y): flat pieces have z (0 when not set); ramps have a slope hz = [a, gx, gy].
// Lifts (World 5) add how far they have risen right now (oz).
const zOf = (p, x, y) => (p.hz ? p.hz[0] + p.hz[1] * x + p.hz[2] * y : p.z || 0) + (p.oz || 0);
const ease = (u) => u * u * (3 - 2 * u);
// Where a lift that runs on its own is (0 bottom .. 1 top): it waits, rises, waits at the top, comes back.
function liftU(clock, m) {
  const f = (((clock / m.p + (m.ph || 0)) % 1) + 1) % 1;
  return f < 0.3 ? 0 : f < 0.5 ? ease((f - 0.3) / 0.2) : f < 0.8 ? 1 : 1 - ease((f - 0.8) / 0.2);
}
export { liftU };
// A piece's own corner -> where it is now (moving islands slide, platforms spin), and back.
function wpt(p, q) {
  if (p.spin) {
    const c = Math.cos(p.ang), s = Math.sin(p.ang), dx = q[0] - p.c[0], dy = q[1] - p.c[1];
    return [p.c[0] + dx * c - dy * s, p.c[1] + dx * s + dy * c];
  }
  return [q[0] + p.ox, q[1] + p.oy];
}
function lpt(p, x, y) {
  if (p.spin) {
    const c = Math.cos(-p.ang), s = Math.sin(-p.ang), dx = x - p.c[0], dy = y - p.c[1];
    return [p.c[0] + dx * c - dy * s, p.c[1] + dx * s + dy * c];
  }
  return [x - p.ox, y - p.oy];
}
const blinkLeft = (run, p) => {
  // seconds until a blinking tile switches (positive: it's on now; negative: it's off now)
  const [per, ph, on] = p.blink, f = (((run.clock / per + ph) % 1) + 1) % 1;
  return f < on ? (on - f) * per : -(1 - f) * per;
};
function isSolid(run, p) {
  if (run.help && (p.blink || p.kind === 'crumble')) return true;
  if (p.gone != null) return false;
  if (p.gate && !run.keys.has(p.gate)) return false;
  if (p.sw && !!run.sw[p.sw.id] !== p.sw.on) return false;
  if (p.blink && blinkLeft(run, p) < 0) return false;
  if (p.m?.sw && !p.m.solid && p.u < 0.97) return false; // a bridge still rising up from below
  return true;
}

/** Turns a track's description into pieces ready to play. */
export function buildTrack(def) {
  const pieces = [];
  for (const raw of def.pieces) {
    const p = asPiece(raw);
    pieces.push({ ...p, pts: ccw(p.pts) });
  }
  for (const m of def.movers || []) {
    const base = m.pts ? { pts: m.pts } : rect(...m.r);
    pieces.push({ ...base, pts: ccw(base.pts), m, ...(m.z ? { z: m.z } : {}) });
  }
  for (const p of pieces) {
    const xs = p.pts.map((q) => q[0]), ys = p.pts.map((q) => q[1]);
    p.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    p.ox = 0; p.oy = 0; p.oz = 0; p.dx = 0; p.dy = 0; p.dz = 0; p.ang = 0; p.u = 0;
  }
  // Only draw a side wall where the edge isn't joined to another piece that's always there.
  const still = pieces.filter((p) => !p.m && !p.spin && !p.gate && !p.sw && !p.blink && p.kind !== 'crumble');
  for (const p of pieces) {
    p.sides = [];
    for (let i = 0; i < p.pts.length; i++) {
      const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
      const open = p.m || p.spin || [0.2, 0.5, 0.8].some((t) => {
        const x = a[0] + (b[0] - a[0]) * t + nx * 0.06, y = a[1] + (b[1] - a[1]) * t + ny * 0.06;
        return !still.some((q) => q !== p && inPoly(q.pts, x, y) && Math.abs(zOf(q, x, y) - zOf(p, x, y)) < 0.05);
      });
      if (open) p.sides.push(i);
    }
  }
  const boosts = (def.boosts || []).map((b) => (Array.isArray(b) ? { ...rect(...b), dir: [0, 1] } : b));
  // Tracks with hills: the height of the (still) ground anywhere, for drawing things on it.
  const hilly = pieces.some((p) => p.z || p.hz || p.m?.az);
  const statics = pieces.filter((p) => !p.m);
  const gz = !hilly ? () => 0 : (x, y) => {
    let best = null;
    for (const p of statics) {
      if ([[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].some(([a, b]) => inPoly(p.pts, x + a, y + b))) {
        const z = zOf(p, x, y);
        if (best === null || z > best) best = z;
      }
    }
    if (best !== null) return best;
    let near = null, nd = Infinity; // over a gap: use the closest piece
    for (const p of statics) {
      const b = p.box, dx = Math.max(b[0] - x, 0, x - b[2]), dy = Math.max(b[1] - y, 0, y - b[3]), d = dx * dx + dy * dy;
      if (d < nd) { nd = d; near = p; }
    }
    return near ? zOf(near, Math.max(near.box[0], Math.min(x, near.box[2])), Math.max(near.box[1], Math.min(y, near.box[3]))) : 0;
  };
  return {
    def, pieces, boosts, hilly, gz,
    starZ: def.stars.map((st) => st[2] ?? gz(st[0], st[1])),
    gemZ: (def.gems || []).map((st) => st[2] ?? gz(st[0], st[1])),
    chestZ: def.chest ? def.chest[2] ?? gz(def.chest[0], def.chest[1]) : 0,
    movers: pieces.filter((p) => p.m),
    spinners: pieces.filter((p) => p.spin),
    crumbles: pieces.filter((p) => p.kind === 'crumble'),
    springs: (def.springs || []).map((s) => ({ ...s })),
    bumpers: (def.bumpers || []).map((s) => ({ ...s })),
    portals: (def.portals || []).map((s) => ({ ...s })),
    buttons: (def.buttons || []).map((s) => ({ ...s })),
    winds: def.winds || [],
    last: pieces[def.pieces.length - 1],
  };
}

export function newRun(track) {
  const c = track.def.checks[0];
  const run = {
    track, clock: 0, time: 0, started: false, state: 'play', checkAt: 0, boostT: 0, zapT: 0, falls: 0,
    got: track.def.stars.map(() => false), gems: (track.def.gems || []).map(() => false), chest: false, keys: new Set(), keyAt: {}, sw: {}, swAt: {},
    ball: { x: c[0], y: c[1], z: R, vx: 0, vy: 0, vz: 0, falling: false, air: false, fallT: 0, pop: 1, mx: 0, my: 0, gz: 0, gvz: 0 },
  };
  if (track.hilly) { const z = track.gz(c[0], c[1]); run.ball.z = z + R; run.ball.gz = z; }
  for (const p of track.crumbles) { p.touch = null; p.gone = null; }
  for (const p of track.spinners) p.ang = 0;
  for (const q of track.buttons) q.down = false;
  for (const p of track.movers) { p.u = p.m.flip ? 1 : 0; p.oz = p.m.flip ? p.m.az : 0; p.ox = 0; p.oy = 0; p.offAt = 0; }
  return run;
}
function respawn(run) {
  const c = run.track.def.checks[run.checkAt];
  const z = run.track.gz(c[0], c[1]);
  Object.assign(run.ball, { x: c[0], y: c[1], z: z + R, gz: z, gvz: 0, vx: 0, vy: 0, vz: 0, falling: false, air: false, fallT: 0, pop: 0 });
  run.boostT = 0;
  run.sw = { ...run.swAt };
  for (const p of run.track.crumbles) { p.touch = null; p.gone = null; }
  for (const q of run.track.buttons) q.down = false;
  for (const p of run.track.movers) if (p.m.sw) p.u = !!run.sw[p.m.sw] !== !!p.m.flip ? 1 : 0; else if (p.m.ride) p.u = 0;
}
/** The piece under (x, y), or null. On hilly tracks: the highest one whose surface is no more than a small step
 *  above `top`, and run.sz is set to its height there. */
export function supportAt(run, x, y, top = Infinity) {
  const e = 0.05, hilly = run.track.hilly;
  let best = null, bz = -Infinity;
  for (const p of run.track.pieces) {
    if (!isSolid(run, p)) continue;
    const [lx, ly] = lpt(p, x, y), b = p.box;
    if (lx < b[0] - e || lx > b[2] + e || ly < b[1] - e || ly > b[3] + e) continue;
    if (inPoly(p.pts, lx, ly) || inPoly(p.pts, lx + e, ly) || inPoly(p.pts, lx - e, ly) || inPoly(p.pts, lx, ly + e) || inPoly(p.pts, lx, ly - e)) {
      if (!hilly) { run.sz = 0; return p; }
      const z = zOf(p, x, y);
      if (z <= top + STEP && z > bz) { best = p; bz = z; }
    }
  }
  run.sz = bz;
  return best;
}
/** The helper: if there's nothing under the ball any more, slide along the edge instead. True if it had to. */
function stayOn(run, x0, y0) {
  const b = run.ball, on = (x, y) => supportAt(run, x, y, run.track.hilly ? b.gz : undefined);
  if (on(b.x, b.y)) return false;
  if (on(b.x, y0)) { b.y = y0; b.vy = 0; }
  else if (on(x0, b.y)) { b.x = x0; b.vx = 0; }
  else { b.x = x0; b.y = y0; b.vx = b.vy = 0; }
  b.mx = b.x - x0;
  b.my = b.y - y0;
  return true;
}
function collect(run, ev) {
  const def = run.track.def, b = run.ball;
  def.stars.forEach((s, i) => {
    const h = b.z - run.track.starZ[i];
    if (!run.got[i] && Math.hypot(s[0] - b.x, s[1] - b.y) < 1.0 && h < 2.6 && h > -1.2) { run.got[i] = true; ev('star'); }
  });
  (def.gems || []).forEach((s, i) => {
    const h = b.z - run.track.gemZ[i];
    if (!run.gems[i] && Math.hypot(s[0] - b.x, s[1] - b.y) < 1.1 && h < 2.6 && h > -1.2) { run.gems[i] = true; ev('gem'); }
  });
  if (def.chest && !run.chest) {
    const s = def.chest, h = b.z - run.track.chestZ;
    if (Math.hypot(s[0] - b.x, s[1] - b.y) < 1.3 && h < 2.6 && h > -1.2) { run.chest = true; ev('chest'); }
  }
  for (const kk of def.keys || []) {
    if (!run.keys.has(kk.id) && Math.hypot(kk.x - b.x, kk.y - b.y) < 1.1) { run.keys.add(kk.id); run.keyAt[kk.id] = run.clock; ev('key'); }
  }
}

/**
 * One small step of the game. ev(name) is told about stars, falls, keys and so on.
 * run.help: the helper is on. run.free: keep rolling when nobody pushes (swiping). run.brake: slow right down.
 */
export function stepRun(run, ix, iy, dt, ev = () => {}) {
  const { track } = run, def = track.def, b = run.ball;
  run.clock += dt;
  // what the ball is riding on, before things move, so it moves with them
  const ride = !b.falling && !b.air ? supportAt(run, b.x, b.y, b.gz) : null;
  const rideAt = ride && (ride.m || ride.spin) ? lpt(ride, b.x, b.y) : null;
  for (const p of track.movers) {
    const m = p.m;
    let s;
    if (m.sw) {
      // a bridge that rises when its button is pressed (and sinks when pressed again)
      const want = !!run.sw[m.sw] !== !!m.flip ? 1 : 0; // (flip: up until it's pressed)
      p.u += Math.max(-dt / m.p, Math.min(dt / m.p, want - p.u));
      s = ease(p.u);
    } else if (m.ride) {
      // a lift that goes up while you ride it, and comes back down a moment after you get off
      if (ride === p) p.offAt = run.clock;
      const want = ride === p ? 1 : run.clock - p.offAt > 1.2 ? 0 : p.u;
      p.u += Math.max(-dt / m.p, Math.min(dt / m.p, want - p.u));
      s = ease(p.u);
    } else s = m.lift ? liftU(run.clock, m) : Math.sin((2 * Math.PI * run.clock) / m.p + (m.ph || 0));
    const nx = (m.ax || 0) * s, ny = (m.ay || 0) * s, nz = (m.az || 0) * s;
    p.dx = nx - p.ox; p.dy = ny - p.oy; p.dz = nz - p.oz; p.ox = nx; p.oy = ny; p.oz = nz;
  }
  for (const p of track.spinners) p.ang += p.spin * dt;
  if (rideAt) [b.x, b.y] = wpt(ride, rideAt);
  if (ride?.m && ride.dz) { b.z += ride.dz; b.gz += ride.dz; }
  for (const p of track.crumbles) if (!run.help && p.touch != null && p.gone == null && run.clock - p.touch > 0.65) { p.gone = run.clock; ev('crumble'); }
  if (run.state !== 'play' && run.state !== 'won') return;
  if (run.started && run.state === 'play') run.time += dt;
  b.pop = Math.min(1, b.pop + dt * 4);
  b.mx = b.my = 0;
  run.zapT -= dt;

  if (b.falling) {
    b.vz -= G * dt;
    b.z += b.vz * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    b.vx *= 0.985; b.vy *= 0.985;
    b.fallT += dt;
    if (b.fallT > 1.0) { respawn(run); ev('respawn'); }
    return;
  }
  const x0 = b.x, y0 = b.y; // (with the helper, the ball never goes from here to nowhere)
  for (const w of track.winds) if (inPoly(w.pts, b.x, b.y)) { b.x += w.push[0] * dt; b.y += w.push[1] * dt; }
  if (run.state !== 'play') ix = iy = 0;
  if (ix || iy) run.started = true;

  if (b.air) {
    // flying after a spring: a little steering, then land (or miss)
    b.vz -= G * dt;
    b.z += b.vz * dt;
    if (!run.help || !b.jumped) { b.vx += ix * 4 * dt; b.vy += iy * 4 * dt; }
    b.mx = b.vx * dt; b.my = b.vy * dt;
    b.x += b.mx; b.y += b.my;
    if (run.help && !b.jumped) stayOn(run, x0, y0);
    collect(run, ev);
    if (b.vz < 0) {
      const bottom = b.z - R, s = supportAt(run, b.x, b.y, bottom - b.vz * dt + 0.05 - STEP); // anything it fell past this step
      if (s && bottom <= run.sz) {
        b.z = run.sz + R; b.gz = run.sz; b.vz = 0; b.air = false;
        b.gvz = s.hz ? b.vx * s.hz[1] + b.vy * s.hz[2] : 0;
        const sp = Math.hypot(b.vx, b.vy);
        if (b.jumped && sp > 7) { b.vx *= 7 / sp; b.vy *= 7 / sp; }
        if (b.jumped || bottom < b.gz - 0.4) ev('land');
      } else if (!s && bottom < Math.min(b.gz, b.jumped ? b.landZ : b.gz) - 0.35) {
        b.air = false; b.falling = true; b.fallT = 0; run.falls++;
        ev('fall');
      }
    }
    return;
  }

  const under = supportAt(run, b.x, b.y, b.gz);
  const slope = track.hilly && under?.hz ? under.hz : null;
  if (under) {
    if (under.push) { b.x += under.push[0] * dt; b.y += under.push[1] * dt; }
    if (under.kind === 'crumble' && under.touch == null && !run.help) { under.touch = run.clock; ev('crack'); }
  }
  const S = SURF[under?.kind] || SURF.normal;
  const pushing = ix || iy;
  b.vx += ix * S.acc * dt;
  b.vy += iy * S.acc * dt;
  if (slope) { b.vx -= SLOPE * slope[1] * dt; b.vy -= SLOPE * slope[2] * dt; } // downhill pulls, uphill holds back
  const k = run.brake ? Math.max(5, S.ki) : pushing ? S.kp : run.free ? Math.min(0.35, S.ki) : S.ki;
  b.vx -= b.vx * k * dt;
  b.vy -= b.vy * k * dt;
  if (pushing) {
    // grip: sideways sliding fades, so the ball turns the way the finger points
    const m = Math.hypot(ix, iy), ux = ix / m, uy = iy / m, along = b.vx * ux + b.vy * uy;
    const g = Math.min(1, S.grip * dt);
    b.vx -= (b.vx - along * ux) * g;
    b.vy -= (b.vy - along * uy) * g;
  }
  for (const q of track.boosts) {
    if (inPoly(q.pts, b.x, b.y)) {
      if (run.boostT <= 0) ev('boost');
      run.boostT = 0.8;
      const along = b.vx * q.dir[0] + b.vy * q.dir[1];
      if (along < BOOST) { b.vx += (BOOST - along) * q.dir[0]; b.vy += (BOOST - along) * q.dir[1]; }
    }
  }
  run.boostT -= dt;
  for (const s of track.springs) {
    if (inPoly(s.pts, b.x, b.y)) {
      // jump: up, and forward just far enough to land on the other side (which may be higher or lower)
      const z0 = b.gz, zl = s.land ?? z0;
      const sp = s.dist / ((JUMP + Math.sqrt(JUMP * JUMP + 2 * G * (z0 - zl))) / G);
      b.air = true; b.jumped = true; b.landZ = zl; b.vz = JUMP; b.z = z0 + R + 0.01;
      b.vx = s.dir[0] * sp; b.vy = s.dir[1] * sp;
      s.hit = run.clock;
      ev('spring');
      return;
    }
  }
  const sp = Math.hypot(b.vx, b.vy);
  let top = (run.boostT > 0 ? BOOST : S.max) * (run.help ? 0.75 : 1);
  if (slope && sp > 0.1) top = Math.max(2.5, top - (SLOPE_TOP * (b.vx * slope[1] + b.vy * slope[2])) / sp); // faster downhill
  if (sp > top) {
    const f = 1 - Math.min(1, (run.boostT > 0 ? 1 : 3) * dt) * (1 - top / sp);
    b.vx *= f; b.vy *= f;
  }
  b.mx = b.vx * dt; b.my = b.vy * dt;
  b.x += b.mx; b.y += b.my;

  for (const q of track.bumpers) {
    const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy), min = q.r + R;
    if (d < min && d > 1e-6) {
      const nx = dx / d, ny = dy / d;
      b.x = q.x + nx * min; b.y = q.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
      const out = b.vx * nx + b.vy * ny;
      if (out < BOUNCE) { b.vx += (BOUNCE - out) * nx; b.vy += (BOUNCE - out) * ny; }
      if (!(run.clock - q.hit < 0.15)) ev('bump');
      q.hit = run.clock;
    }
  }
  for (const q of track.portals) {
    if (run.zapT <= 0 && Math.hypot(q.x - b.x, q.y - b.y) < 0.9) {
      const s2 = Math.max(3, Math.hypot(b.vx, b.vy));
      b.x = q.to[0]; b.y = q.to[1];
      b.vx = q.dir[0] * s2; b.vy = q.dir[1] * s2;
      run.zapT = 0.5; q.hit = run.clock;
      b.pop = 0.3;
      if (track.hilly) { b.gz = track.gz(b.x, b.y); b.z = b.gz + R; b.gvz = 0; }
      ev('zap');
      break;
    }
  }

  if (run.help && stayOn(run, x0, y0) && run.clock - (run.edgeAt ?? -9) > 0.5) { run.edgeAt = run.clock; ev('edge'); }
  if (track.hilly) {
    const s = supportAt(run, b.x, b.y, b.gz);
    if (!s && supportAt(run, b.x, b.y)) {
      // something taller in the way: bump back off it
      b.x -= b.mx; b.y -= b.my; b.vx *= -0.3; b.vy *= -0.3;
    } else {
      // keep rolling on the ground, or fly off the top of a slope or over an edge
      const fly = b.z - R + b.gvz * dt - (G * dt * dt) / 2;
      if (!s || fly > run.sz + 0.03) {
        b.air = true; b.jumped = false; b.vz = b.gvz;
        return;
      }
      b.z = run.sz + R; b.gz = run.sz;
      b.gvz = s.hz ? b.vx * s.hz[1] + b.vy * s.hz[2] : 0;
    }
  } else if (!supportAt(run, b.x, b.y)) {
    b.falling = true; b.vz = 0; b.fallT = 0; run.falls++;
    ev('fall');
    return;
  }
  for (const q of track.buttons) {
    const d = Math.hypot(q.x - b.x, q.y - b.y);
    if (d < 0.9 && !q.down) { q.down = true; run.sw[q.id] = !run.sw[q.id]; q.hit = run.clock; ev('click'); }
    else if (d > 1.4) q.down = false;
  }
  collect(run, ev);
  def.checks.forEach((c, i) => {
    if (i > run.checkAt && Math.hypot(c[0] - b.x, c[1] - b.y) < 2.2) { run.checkAt = i; run.swAt = { ...run.sw }; ev('check'); }
  });
  if (run.state === 'play' && b.y >= def.finish && inPoly(track.last.pts, b.x, b.y)) { run.state = 'won'; ev('finish'); }
}

export const medalFor = (def, t) => (t == null || !def.medals?.[0] ? 0 : t <= def.medals[0] ? 3 : t <= def.medals[1] ? 2 : 1);
const MEDAL = ['', '🥉', '🥈', '🥇'];

/**
 * A player can start Roll Along over (⚙️ Settings, Edit: that puts the time in their `rollFresh`). Scores from before it don't
 * count any more, on any device: here they go, and the same in the backups, boards and ghosts (`fresh`, `f`: what they belong to).
 * Roads they built and how they like to steer stay.
 */
export function startOver(saved, fresh) {
  if (!fresh || (saved.fresh || 0) >= fresh) return saved;
  const { steer, help, world, seen3, roads, ghostPick } = saved;
  return { ...JSON.parse(JSON.stringify({ steer, help, world, seen3, roads, ghostPick, picked: saved.picked || Object.keys(saved.best || {}).length > 0 || undefined })), fresh }; // (picked: a new iPad still gets their ball from the backup)
}
/** Does what was saved (fresh: f) belong to player p's scores of now? */
const counts4 = (p, f) => (f || 0) >= (p?.rollFresh || 0);

/* ---------- the game on screen ---------- */
export function rollGame(k) {
  const { app, say, onCleanup, soloShell, playHref, live, others = () => [], esc = (s) => String(s), togetherHref = () => null, hero = null } = k;

  // opts.party: open "Roll together" (opts.backHref: where ‹ goes)
  return function roll(kid, opts = {}) {
    const backHref = opts.backHref || playHref(kid);
    const RS = opts.rescue; // Rescue Team (rescue.js) rolls its own tracks on this screen
    const KEY = `stickerBoard.roll.${kid.id}`;
    const load = () => {
      try {
        return JSON.parse(localStorage.getItem(KEY) || '{}');
      } catch {
        return {};
      }
    };
    // { best: {trackId: seconds}, ghost: {trackId: [x,y,z,...]}, allStars: {trackId: true}, dice: n,
    //   daily: {date, best}, ball, hat, trail, sky, world, level, ghostOn, picked,
    //   steer: how the finger rolls the ball, help: the helper is on, done: {trackId: 1} finished, maybe with the helper,
    //   coins: every coin ever found (3D worlds), bought: [coin balls]; what's left to spend is coins less their prices,
    //   roads: [{ id, name, theme, mood, k, pile, list, at }] the ones they built ({ id, at, gone: true } once thrown away),
    //   made: { [level id]: seconds } best times on built roads that are shared,
    //   champ: { [level id]: 1 } 3D levels where they beat the champion ball (after gold),
    //   far: { date, d, n, s, all } the Forever Road: today's furthest (d), which stretch and where on it, and the best ever }
    const saved = startOver(load(), kid.rollFresh);
    saved.best = saved.best || {};
    saved.ghost = saved.ghost || {};
    saved.allStars = saved.allStars || {};
    saved.dice = saved.dice || 0;
    saved.gems = saved.gems || {}; // { trackId: [index of each gem found] }
    saved.chests = saved.chests || {}; // { trackId: true }
    saved.done = saved.done || {};
    saved.coins = saved.coins || 0;
    saved.bought = saved.bought || [];
    saved.roads = saved.roads || [];
    saved.made = saved.made || {};
    saved.champ = saved.champ || {};
    // an iPad already in use keeps its own choices (only a fresh iPad takes them from the backup)
    if (saved.picked == null) saved.picked = !!saved.ball || Object.keys(saved.best).length > 0;
    const OLD_ORDER = ['sunny', 'zigzag', 'islands']; // best times were saved by position before there were more tracks
    for (const [i, id] of OLD_ORDER.entries()) if (saved.best[i] != null) { saved.best[id] ??= saved.best[i]; delete saved.best[i]; }
    const keep = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(saved));
      } catch {
        // Too full: drop the saved ghost runs (best times matter more) and try once more.
        try { saved.ghost = {}; localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
      }
    };
    if (saved.fresh && load().fresh !== saved.fresh) keep(); // (just started over)
    const FAR = { n: 17, em: '🌈', name: 'Forever Road' }, MINE = { n: 18, em: '🛠️', name: 'My Roads' }; // (they have their own tabs among the worlds)
    const worldOf3 = (def) => [...WORLDS3, FAR, MINE].find((w) => w.n === def.world);
    // In Dino Valley getting to the end is gold: nobody is timed there.
    const medalOf = (t) => (t.d3 && worldOf3(t).safe ? (saved.done[t.id] ? 3 : 0) : medalFor(t, saved.best[t.id]));
    const EVERY = [...TRACKS, ...LEVELS3];
    const points = () => EVERY.reduce((n, t) => n + medalOf(t), 0);
    const gemsOn = (id) => saved.gems[id]?.length || 0;
    const gemCount = (list = EVERY) => list.reduce((n, t) => n + gemsOn(t.id), 0);
    // (a 3D level with all its gems found counts as a star badge)
    const counts = () => ({ pts: points(), stars: Object.keys(saved.allStars).length + LEVELS3.filter((l) => gemsOn(l.id) >= 3).length, dice: saved.dice, gems: gemCount(), chests: Object.keys(saved.chests).length });
    const purse = () => Math.max(0, saved.coins - saved.bought.reduce((n, id) => n + (coinBall(id)?.price || 0), 0));
    // A bonus track opens once enough gems have been found in its world.
    const worldGems = (n) => gemCount(TRACKS.filter((t) => t.world === n));
    const trackOpen = (def) => !def.bonus || worldGems(def.world) >= def.need;
    const isOpen = (item) => !item.need || counts()[item.by] >= item.need;
    const styleOpen = (id) => id.startsWith('#') || (coinBall(id) ? saved.bought.includes(id) : isOpen(STYLES.find((s) => s.id === id) || { need: 999, by: 'pts' }));
    if (!saved.ball || !styleOpen(saved.ball)) saved.ball = COLORS[0];
    for (const [key, list] of [['hat', HATS], ['trail', TRAILS], ['sky', SKIES]]) {
      const it = list.find((x) => x.id === saved[key]);
      if (!it || !isOpen(it)) saved[key] = '';
    }
    let can3 = !RS && canPlay3();
    const new3 = can3 && !opts.party && !saved.seen3; // the first time since the 3D worlds came: open on them
    let world = can3 ? (new3 ? (saved.help ? 16 : 11) : saved.world ?? 11) : saved.world > 10 ? 1 : saved.world ?? 1; // 0 surprise, 1 to 10 flat, 11 and up 3D
    let state = 'menu';

    /* ---------- backup to Firebase (only adds: best times only ever get better) ---------- */
    const BK = `roll-${kid.id}`;
    let heard = false, pending = false;
    const pack = () => ({
      best: saved.best, allStars: saved.allStars, dice: saved.dice, daily: saved.daily || null, gems: saved.gems, chests: saved.chests, done: saved.done, coins: saved.coins, bought: saved.bought, far: saved.far || null, roads: saved.roads, made: saved.made, champ: saved.champ, fresh: saved.fresh || 0, pace: saved.pace || 0, team: saved.team || 0, cups: saved.cups || 0,
      picks: { ball: saved.ball, hat: saved.hat, trail: saved.trail, sky: saved.sky, steer: saved.steer || '', help: !!saved.help }, at: Date.now(),
    });
    function absorb(rec) {
      let changed = false, missing = false;
      const best = rec.best || {}, stars = rec.allStars || {};
      for (const [id, t] of Object.entries(best)) if (typeof t === 'number' && (saved.best[id] == null || t < saved.best[id])) { saved.best[id] = t; changed = true; }
      for (const id of Object.keys(stars)) if (!saved.allStars[id]) { saved.allStars[id] = true; changed = true; }
      if ((rec.dice || 0) > saved.dice) { saved.dice = rec.dice; changed = true; }
      for (const [id, list] of Object.entries(rec.gems || {})) {
        if (!Array.isArray(list)) continue;
        for (const g of list) if (typeof g === 'number' && !(saved.gems[id] || []).includes(g)) { (saved.gems[id] ||= []).push(g); changed = true; }
      }
      for (const id of Object.keys(rec.chests || {})) if (!saved.chests[id]) { saved.chests[id] = true; changed = true; }
      for (const id of Object.keys(rec.done || {})) if (!saved.done[id]) { saved.done[id] = 1; changed = true; }
      for (const id of Object.keys(rec.champ || {})) if (!saved.champ[id]) { saved.champ[id] = 1; changed = true; }
      if ((rec.coins || 0) > saved.coins) { saved.coins = rec.coins; changed = true; }
      for (const q of ['team', 'cups']) if ((rec[q] || 0) > (saved[q] || 0)) { saved[q] = rec[q]; changed = true; }
      if (rec.pace && !saved.pace) { saved.pace = rec.pace; changed = true; }
      for (const id of Array.isArray(rec.bought) ? rec.bought : []) if (coinBall(id) && !saved.bought.includes(id)) { saved.bought.push(id); changed = true; }
      const d = rec.daily;
      if (d?.date && (!saved.daily || d.date > saved.daily.date || (d.date === saved.daily.date && d.best < saved.daily.best))) { saved.daily = d; changed = true; }
      for (const q of Array.isArray(rec.roads) ? rec.roads : []) { // of each road, the newest version
        const i = saved.roads.findIndex((o) => o.id === q.id);
        if (i >= 0 && saved.roads[i].at >= q.at) continue;
        if (i >= 0) saved.roads[i] = q; else saved.roads.push(q);
        changed = true;
      }
      for (const [id, t] of Object.entries(rec.made || {})) if (!(saved.made[id] <= t)) { saved.made[id] = t; changed = true; }
      const f = rec.far, mineF = saved.far;
      if (f?.date) {
        const later = !mineF || f.date > mineF.date || (f.date === mineF.date && f.d > mineF.d), all = Math.max(f.all || 0, mineF?.all || 0);
        if (later || all > (mineF.all || 0)) { saved.far = { ...(later ? f : mineF), all }; changed = true; }
      }
      if (rec.picks && !saved.picked) {
        // a fresh iPad: bring back the ball they had picked
        Object.assign(saved, { ball: rec.picks.ball || saved.ball, hat: rec.picks.hat || '', trail: rec.picks.trail || '', sky: rec.picks.sky || '' });
        if (rec.picks.steer && !saved.steer) Object.assign(saved, { steer: rec.picks.steer, help: !!rec.picks.help });
        saved.picked = true;
        changed = true;
      }
      // does the backup lack anything this iPad has?
      for (const [id, t] of Object.entries(saved.best)) if (!(best[id] <= t)) missing = true;
      for (const id of Object.keys(saved.allStars)) if (!stars[id]) missing = true;
      if (saved.dice > (rec.dice || 0)) missing = true;
      for (const [id, list] of Object.entries(saved.gems)) if (list.some((g) => !(rec.gems?.[id] || []).includes(g))) missing = true;
      for (const id of Object.keys(saved.chests)) if (!rec.chests?.[id]) missing = true;
      for (const id of Object.keys(saved.done)) if (!rec.done?.[id]) missing = true;
      for (const id of Object.keys(saved.champ)) if (!rec.champ?.[id]) missing = true;
      if ((saved.team || 0) > (rec.team || 0) || (saved.cups || 0) > (rec.cups || 0)) missing = true;
      if (saved.coins > (rec.coins || 0) || saved.bought.some((id) => !(rec.bought || []).includes(id))) missing = true;
      if (saved.daily && (saved.daily.date !== d?.date || saved.daily.best !== d?.best)) missing = true;
      if (saved.roads.some((q) => !((rec.roads || []).find((o) => o.id === q.id)?.at >= q.at)) || Object.entries(saved.made).some(([id, t]) => !(rec.made?.[id] <= t))) missing = true;
      if (saved.far && (saved.far.date !== f?.date || saved.far.d !== f.d || saved.far.all !== f.all)) missing = true;
      return { changed, missing };
    }
    function backup() {
      if (!live?.shared) return;
      if (!heard) { pending = true; return; } // wait until we've heard the backup, so we never write over it
      live.reset(BK, pack()).catch(() => {});
    }
    if (live?.shared) {
      const stop = live.watch(BK, (rec) => {
        if ((rec?.fresh || 0) > (saved.fresh || 0)) return; // (they've started over on another device, and this one hasn't heard: keep out of it)
        heard = true;
        const { changed, missing } = absorb((rec?.fresh || 0) < (saved.fresh || 0) ? {} : rec || {});
        if (changed) { keep(); if (state === 'menu') renderMenu(); }
        if (missing || pending) { pending = false; backup(); }
      }, () => {});
      onCleanup(() => stop?.());
    }
    // Friends' best times (from their backups), for the record boards.
    const sibs = {};
    if (live?.shared && !RS) {
      for (const o of others(kid)) {
        const stop = live.watch(`roll-${o.id}`, (all) => {
          const rec = counts4(o, all?.fresh) ? all : null;
          sibs[o.id] = { name: o.name, daily: rec?.daily, best: rec?.best || {}, far: rec?.far };
          if (state === 'menu') renderMenu();
        }, () => {});
        onCleanup(() => stop?.());
      }
    }
    // Built roads that are shared: `rollroads` { [road id]: { by, name, theme, mood, k, pile, list, at } }
    let shelf3 = {};
    if (live?.shared && can3) {
      const stop = live.watch('rollroads', (rec) => { shelf3 = rec || {}; if (state === 'menu' && world === MINE.n) renderMenu(); }, () => {});
      onCleanup(() => stop?.());
    }
    const onShelf = (id) => Object.values(shelf3).some((r) => r?.list?.length && madeRoad(r).id === id);
    const theirRoads = () => Object.entries(shelf3).filter(([, r]) => r?.list?.length && r.by !== kid.id && personOf(r.by)).map(([id, r]) => ({ ...r, id })).sort((x, y) => y.at - x.at).slice(0, 12);
    const myRoads = () => saved.roads.filter((r) => !r.gone && r.list?.length).sort((x, y) => y.at - x.at);
    // Everyone's best time on a track (or 'daily': today's track), fastest first: [{ p, t }]
    function board(id) {
      const today = dayKey();
      const timeOf = (rec) => (id === 'daily' ? (rec?.date === today ? rec.best : null) : rec);
      const rows = [];
      const mine = id === 'daily' ? timeOf(saved.daily) : saved.best[id];
      if (typeof mine === 'number') rows.push({ p: kid, t: mine });
      for (const o of others(kid)) {
        const t = id === 'daily' ? timeOf(sibs[o.id]?.daily) : sibs[o.id]?.best?.[id];
        if (typeof t === 'number') rows.push({ p: o, t });
      }
      return rows.sort((a, b) => a.t - b.t);
    }
    const PLACE = ['🥇', '🥈', '🥉'];
    const boardLine = (id) => {
      const rows = board(id);
      if (!rows.some((r) => r.p.id !== kid.id)) return '';
      return `<small class="roll-sibs">${rows.slice(0, 3).map((r, i) => `${PLACE[i]} ${esc(r.p.avatar || '')} ${r.p.id === kid.id ? 'You' : esc(r.p.name)} ${fmt(r.t)}`).join(' · ')}</small>`;
    };

    /* ---------- ghosts to race: your own best run, and your friends' ---------- */
    // Each track has one shared record, `rollghost-{trackId}` (Track of the Day: `rollghost-day-{date}`):
    // { [playerId]: { t: seconds, g: [x, y, z, …] every 0.15 s, ball, hat } }. Written only when someone
    // sets a new best time, and watched only while that track is open.
    if (saved.ghostPick == null) saved.ghostPick = saved.ghostOn === false ? 'off' : 'all';
    let shared = {}, sharedKey = null, stopShared = null, ghosts = [];
    const ghostKey = () => (pt.on ? null : mode === 'track' || (mode === 'd3' && !worldOf3(track.def).safe && (!track.def.made || onShelf(track.def.id))) ? track?.def.id : mode === 'daily' ? `day-${dayKey()}` : null);
    const personOf = (id) => (id === 'medal' ? rival?.p : [kid, ...others(kid)].find((x) => x.id === id));
    // On a 3D level they've finished before, a ball to race for the next medal (roll3-race.js): { id: 'medal', which, t, g, p, way, off }
    let rival = null, rivalMark = null; // (and where it is on the bar at the top)
    /** Which one: silver, then gold, then the champion ball; -1 when that one is beaten too. */
    const rivalFor = (def) => { const m = medalFor(def, saved.best[def.id]); return m < 2 ? 0 : m === 2 ? 1 : saved.champ[def.id] ? -1 : 2; };
    /** Brings it to the start (or gives up after a moment: nobody waits for it). */
    function bringRival(def) {
      const which = rivalFor(def), r = RACES[which], mine = run;
      rival = null;
      if (!r || helped || worldOf3(def).safe || !atStart.done) return Promise.resolve();
      return Promise.race([new Promise((ok) => setTimeout(ok, 700)), racer(def, which).then((q) => {
        if (!q || run !== mine || run.time > 1) return; // (they're off already)
        const b = run.ball, f = st.track.main.P[0]; // (off: from its own start to a place beside theirs)
        rival = { id: 'medal', which, ...q, p: { id: 'medal', name: `the ${r.name}`, avatar: r.em }, way: along(st.track.main, q.g), off: [b.x + f.rx * 1.3 - q.g[0] / 10, b.y + f.ry * 1.3 - q.g[1] / 10, b.z + f.rz * 1.3 - q.g[2] / 10] };
        refreshGhosts();
      }).catch(() => {})]);
    }
    // Every ghost there is on this track, fastest first: [{ id, t, g, p, ball, hat }]
    function ghostsHere() {
      const key = ghostKey();
      if (!key) return [];
      const list = [];
      const own = saved.ghost[key], end = mode === 'd3' && st?.track.main.at(st.track.finish);
      // (when a road has changed since, that run ends somewhere else: it would roll through the air)
      const fits = (g) => g?.length > 5 && (!end || Math.hypot(g[g.length - 3] / 10 - end.x, g[g.length - 2] / 10 - end.y, g[g.length - 1] / 10 - end.z) < 6);
      const ownT = mode === 'daily' ? (saved.daily?.date === dayKey() ? saved.daily.best : null) : saved.best[key] ?? saved.made[key];
      if (fits(own)) list.push({ id: kid.id, t: ownT, g: own, p: kid });
      for (const [id, v] of Object.entries(shared)) {
        if (id === kid.id && list.length) continue;
        const p = personOf(id);
        if (!p || !counts4(p, v?.f) || !Array.isArray(v?.g) || !fits(v.g)) continue;
        list.push({ id, t: v.t, g: v.g, p, ball: v.ball, hat: v.hat || '' });
      }
      if (rival && mode === 'd3') list.push(rival);
      return list.sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9));
    }
    // 👻 goes round: everyone's ghosts → each one on its own → no ghost
    const ghostChoices = () => {
      const ids = ghostsHere().map((g) => g.id);
      return ids.length > 1 ? ['all', ...ids, 'off'] : ids.length ? ['all', 'off'] : [];
    };
    function refreshGhosts() {
      const all = ghostsHere();
      let pick = saved.ghostPick;
      if (pick !== 'all' && pick !== 'off' && !all.some((g) => g.id === pick)) pick = 'all';
      ghosts = pick === 'off' ? [] : pick === 'all' ? all : all.filter((g) => g.id === pick);
      const btn = $('ghostBtn');
      if (!btn) return;
      show(btn, all.length > 0 && !pt.on);
      const one = pick !== 'all' && pick !== 'off' ? personOf(pick) : null;
      btn.textContent = one ? one.avatar : '👻';
      btn.style.opacity = pick === 'off' ? 0.45 : 1;
      btn.setAttribute('aria-label', 'Pick which ghosts to race');
    }
    function watchGhosts() {
      const key = ghostKey();
      if (key === sharedKey) return refreshGhosts();
      stopShared?.();
      stopShared = null;
      shared = {};
      sharedKey = key;
      if (key && live?.shared) {
        stopShared = live.watch(`rollghost-${key}`, (r) => {
          if (sharedKey !== key) return;
          shared = r || {};
          refreshGhosts();
        }, () => {});
      }
      refreshGhosts();
    }
    onCleanup(() => stopShared?.());
    function shareGhost(key, time, g) {
      if (!live?.shared || !key) return;
      live.update(`rollghost-${key}`, { [kid.id]: { t: time, g, ball: saved.ball, hat: saved.hat || '', ...(saved.fresh ? { f: saved.fresh } : {}) } }).catch(() => {});
    }
    const ghostWords = () => {
      const otherGhosts = ghosts.filter((g) => g.id !== kid.id);
      if (!otherGhosts.length) return ghosts.length ? 'Race your ghost!' : '';
      const names = otherGhosts.map((g) => g.p.name);
      return `Race ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}${ghosts.length > otherGhosts.length ? ' and your ghost' : ''}!`;
    };

    app.innerHTML = soloShell(
      kid,
      '🟠 Roll Along',
      `<div class="roll">
        <canvas class="roll-canvas" data-r="flat"></canvas>
        <div class="roll-hud hidden">
          <a class="roll-round" href="${backHref}" aria-label="Back">‹</a>
          <div class="roll-pill" data-r="time">⏱ 0:00.0</div>
          <div class="roll-pill" data-r="stars">⭐ 0/0</div>
          <div class="roll-pill roll-keys hidden" data-r="keys"></div>
          <div class="roll-pill hidden" data-r="gems"></div>
          <div class="roll-grow"><div class="r3-way hidden" data-r="way3"><i></i><b>🏁</b></div></div>
          <button class="roll-round" data-r="ghostBtn" aria-label="Race your best run">👻</button>
          <button class="roll-round" data-r="restart" aria-label="Start this track again">↺</button>
          <button class="roll-round" data-r="menu" aria-label="Pick a track">☰</button>
        </div>
        <div class="roll-hint hidden"></div>
        <div class="r3-ask hidden" data-r="ask3"></div>
        <div class="r3-tag hidden" data-r="tag3"><span></span><i></i><b></b></div>
        <button class="roll-big roll-helpme hidden" data-r="helpMe">🛟 Help me</button>
        <div class="roll-race hidden" data-r="race"></div>
        <div class="roll-count hidden" data-r="count"></div>
        <div class="roll-save hidden" data-r="rescue"></div>
        <div class="roll-screen hidden" data-r="lobbyScreen">
          <div class="roll-panel">
            <a class="roll-round roll-back" href="${backHref}" aria-label="Back">‹</a>
            <h2>🤝 Roll together</h2>
            <div data-r="lobby"></div>
          </div>
        </div>
        <div class="roll-screen hidden" data-r="partyEnd">
          <div class="roll-panel"><div data-r="partyRes"></div></div>
        </div>
        <div class="roll-screen" data-r="menuScreen">
          <div class="roll-panel" data-r="menuPanel">
            <a class="roll-round roll-back" href="${backHref}" aria-label="Back">‹</a>
            <h2>Roll Along</h2>
            <button class="roll-go" data-r="go"></button>
            <div class="roll-side"><button class="roll-mine" data-r="mine"></button><button class="roll-mine roll-steerbtn" data-r="steer"></button>
            ${togetherHref(kid) ? `<a class="roll-together-link" href="${togetherHref(kid)}">🤝 Roll with friends </a>` : ''}</div>
            <div class="roll-worlds" data-r="worlds"></div>
            <div data-r="tracks"></div>
          </div>
        </div>
        <div class="roll-screen hidden" data-r="dressScreen">
          <div class="roll-panel">
            <button class="roll-round roll-back" data-r="dressBack" aria-label="Done">‹</button>
            <h2>My Ball</h2>
            <div data-r="dress"></div>
            <div class="roll-row"><button class="roll-big" data-r="dressDone">Done ✓</button></div>
          </div>
        </div>
        <div class="roll-screen hidden" data-r="steerScreen">
          <div class="roll-panel">
            <h2>How do you want to roll?</h2>
            <div class="roll-ways" data-r="ways"></div>
            <button class="roll-help" data-r="help"></button>
            <div class="roll-row"><button class="roll-big" data-r="steerDone"></button></div>
          </div>
        </div>
        <div class="roll-screen hidden" data-r="win3Screen">
          <div class="roll-panel" data-r="win3"></div>
        </div>
        <div class="roll-screen hidden" data-r="winScreen">
          <div class="roll-panel">
            <h2>You made it! 🎉</h2>
            <div class="roll-result" data-r="winTime"></div>
            <div class="roll-starsline" data-r="winStars"></div>
            <div class="roll-targets" data-r="winTargets"></div>
            <div data-r="winBest"></div>
            <div data-r="winUnlock"></div>
            <div class="roll-row">
              <button class="roll-big ghost" data-r="again">↺ Again</button>
              <button class="roll-big" data-r="next">Next track ➜</button>
              <button class="roll-big ghost" data-r="toMenu">Tracks</button>
            </div>
          </div>
        </div>
      </div>`
    );
    const root = app.querySelector('.roll');
    const $ = (n) => root.querySelector(`[data-r="${n}"]`);
    const hud = root.querySelector('.roll-hud'), hintEl = root.querySelector('.roll-hint');
    const show = (el, on) => el.classList.toggle('hidden', !on);

    /* ---------- sound ---------- */
    let ac = null;
    const audio = () => {
      try {
        ac = getAudio();
      } catch {}
    };
    function tone(f, d = 0.12, type = 'sine', v = 0.14, to = 0, at = 0) {
      if (!ac) return;
      try {
        const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, t);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
        g.gain.setValueAtTime(v, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + d);
        o.connect(g).connect(ac.destination);
        o.start(t);
        o.stop(t + d + 0.05);
      } catch {}
    }
    const sfx = {
      star: () => { tone(988, 0.09, 'triangle'); tone(1480, 0.14, 'triangle', 0.12, 0, 0.07); },
      fall: () => tone(520, 0.6, 'sine', 0.16, 120),
      check: () => { tone(660, 0.1, 'triangle'); tone(880, 0.16, 'triangle', 0.12, 0, 0.08); },
      boost: () => tone(300, 0.35, 'sawtooth', 0.05, 900),
      win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, 0, i * 0.12)),
      respawn: () => tone(400, 0.12, 'sine', 0.1, 800),
      edge: () => tone(300, 0.1, 'sine', 0.07, 420),
      crack: () => tone(180, 0.08, 'square', 0.04, 120),
      key: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.15, 'triangle', 0.12, 0, i * 0.07)),
      spring: () => tone(220, 0.35, 'sine', 0.18, 880),
      land: () => tone(140, 0.12, 'sine', 0.14, 90),
      bump: () => tone(660, 0.12, 'square', 0.06, 990),
      zap: () => { tone(1200, 0.3, 'sine', 0.1, 300); tone(400, 0.3, 'triangle', 0.08, 1600, 0.05); },
      click: () => { tone(900, 0.06, 'square', 0.06); tone(1300, 0.1, 'triangle', 0.1, 0, 0.06); },
      gem: () => [1319, 1568, 1976, 2637].forEach((f, i) => tone(f, 0.18, 'triangle', 0.11, 0, i * 0.06)),
      chest: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.13, 0, i * 0.08)),
    };

    /* ---------- canvas & camera ---------- */
    const cv = $('flat'), ctx = cv.getContext('2d');
    let W = 0, H = 0, F = 0, CY = 0, purseAt = null;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = root.clientWidth || innerWidth;
      H = root.clientHeight || innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      F = Math.min(H * 0.95, W * 1.25);
      CY = H * 0.4;
      purseAt = null;
    }
    addEventListener('resize', resize);
    onCleanup(() => removeEventListener('resize', resize));
    resize();

    const cam = { x: 0, y: -7.5, z: 5 };
    function toCam(x, y, z) {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      return [dx, dy * sP + dz * cP, dy * cP - dz * sP];
    }
    const scr = (p) => [W / 2 + (p[0] * F) / p[2], CY - (p[1] * F) / p[2]];
    function clipNear(pts) {
      const N = 0.3, out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], ai = a[2] >= N, bi = b[2] >= N;
        if (ai) out.push(a);
        if (ai !== bi) {
          const t = (N - a[2]) / (b[2] - a[2]);
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]);
        }
      }
      return out;
    }
    function poly(pts, fill, stroke) {
      const c = clipNear(pts.map((p) => toCam(p[0], p[1], p[2])));
      if (c.length < 3) return;
      ctx.beginPath();
      c.forEach((p, i) => {
        const s = scr(p);
        i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]);
      });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]); }
    }
    // Keep the part of a flat polygon between two lines y = lo and y = hi.
    function clipY(pts, lo, hi) {
      const cut = (list, keep, yv) => {
        const out = [];
        for (let i = 0; i < list.length; i++) {
          const a = list[i], b = list[(i + 1) % list.length], ai = keep(a[1]), bi = keep(b[1]);
          if (ai) out.push(a);
          if (ai !== bi) { const t = (yv - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, yv]); }
        }
        return out;
      };
      return cut(cut(pts, (y) => y >= lo, lo), (y) => y <= hi, hi);
    }
    function shade(hex, a) {
      const n = parseInt(hex.slice(1, 7), 16);
      const f = (v) => Math.round(Math.min(255, v * a)).toString(16).padStart(2, '0');
      return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
    }
    const gz = (x, y) => (track ? track.gz(x, y) : 0);
    const circle = (x, y, r, z, n = 16) => Array.from({ length: n }, (_, j) => [x + Math.cos((j / n) * Math.PI * 2) * r, y + Math.sin((j / n) * Math.PI * 2) * r, z]);

    /* ---------- game state ---------- */
    let track = null, run = null, ti = 0, hintShown = false, mode = 'track'; // mode: track | surprise | daily | party | rescue | d3
    let st = null, three = false; // the 3D stage, and whether it is what's on the screen
    let surpriseLevel = saved.level || 2;
    let spots = [], trail = [], confetti = [], rec = [], recT = 0, trailT = 0;
    let menuClock = 0;
    const steer = steering(cv, {
      way: () => wayById(saved.steer).id,
      on: () => state === 'play',
      touched: () => audio(),
      ball() {
        if (three) return st.finger();
        const c = run && toCam(run.ball.x, run.ball.y, run.ball.z);
        if (!c || c[2] < 0.5) return null;
        const [x, y] = scr(c);
        return { x, y, r: (R * F) / c[2] };
      },
    });
    onCleanup(() => steer.stop());

    function fib(n) {
      const out = [];
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996;
        out.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
      return out;
    }
    const spotCount = () => ({ galaxy: 14, disco: 16, planet: 5, smiley: 1 }[saved.ball] || 6);

    function begin(def) {
      bank();
      track = null;
      use3(false);
      track = buildTrack(def);
      run = newRun(track);
      run.help = !!saved.help && !pt.on;
      helped = run.help;
      stumbles = 0;
      spots = fib(spotCount());
      trail = []; confetti = []; rec = []; recT = 0;
      cam.x = run.ball.x;
      cam.y = run.ball.y - 7.5;
      cam.z = 5 + run.ball.gz;
      state = 'play';
      for (const n of ['menuScreen', 'winScreen', 'win3Screen', 'dressScreen', 'steerScreen', 'helpMe', 'way3', 'ask3', 'tag3']) show($(n), false);
      show(hud, true);
      show($('time'), true);
      watchGhosts();
      show($('keys'), !!(def.keys || []).length);
      show($('gems'), !!def.gems);
      showHint();
      steer.clear();
      updateHud();
    }
    function showHint() {
      hintEl.textContent = { point: '👉 Put your finger where you want the ball to go', swipe: '👋 Swipe to push the ball along', stick: '👆 Put your finger down and slide it the way you want to roll' }[wayById(saved.steer).id];
      show(hintEl, true);
      hintEl.style.opacity = 1;
      hintShown = true;
    }
    // a little burst of sparkles from the ball (finding a gem or the present)
    function sparkle(col) {
      const b = run.ball, c = toCam(b.x, b.y, b.z);
      if (c[2] < 0.5) return;
      const [sx, sy] = scr(c), cols = [col, '#ffffff', '#ffd23f'];
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 220;
        confetti.push({ x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, g: 700, a: Math.random() * 6, va: (Math.random() - 0.5) * 10, col: cols[i % 3] });
      }
    }
    let atStart = null; // what had been found before this run (to show what's new, and what it unlocks)
    let helped = false, stumbles = 0; // was the helper on at any time in this run; falls since the last checkpoint
    function startTrack(i) {
      if (!trackOpen(TRACKS[i])) return;
      if (!saved.steer) return askSteer(() => startTrack(i)); // the first time: pick how to roll
      ti = i;
      mode = 'track';
      const def = TRACKS[i];
      atStart = { counts: counts(), gems: [...(saved.gems[def.id] || [])], chest: !!saved.chests[def.id] };
      begin(def);
      if (def.id === 'sunny' && !saved.best.sunny) say(wayById(saved.steer).say);
      else if (def.tip && !saved.best[def.id]) say(`${def.name}. ${def.tip}`);
      else say(ghosts.length ? `${def.name}. ${ghostWords()}` : def.name);
    }
    let surpriseDef = null;
    function startSurprise(again) {
      mode = 'surprise';
      if (!again || !surpriseDef) surpriseDef = surprise(Math.floor(Math.random() * 1e9), surpriseLevel);
      begin(surpriseDef);
      say(again ? surpriseDef.name : `Surprise! ${surpriseDef.name}`);
    }
    function startDaily() {
      mode = 'daily';
      begin(dailyTrack());
      say(ghosts.length ? `Today's track! ${ghostWords()}` : "Today's track!");
    }
    const onEvent = (name) => {
      sfx[name]?.();
      if (name === 'check') stumbles = 0;
      if (name === 'fall' && !pt.on && ++stumbles === 3) { show($('helpMe'), true); say('Do you want some help?'); }
      if (RS) {
        if (name === 'finish') { state = 'won'; steer.clear(); sfx.win(); }
        return RS.event(name, run);
      }
      if (name === 'star' && pt.on) partyStar();
      if (name === 'star' || name === 'key' || name === 'gem' || name === 'chest') updateHud();
      if (name === 'key') say('The bridge is ready!');
      if ((name === 'gem' || name === 'chest') && mode === 'track') {
        const id = track.def.id;
        run.gems.forEach((g, i) => { if (g && !(saved.gems[id] || []).includes(i)) (saved.gems[id] ||= []).push(i); });
        if (run.chest) saved.chests[id] = true;
        keep();
        backup();
      }
      if (name === 'gem') {
        const n = run.gems.filter(Boolean).length;
        say(n === run.gems.length ? `You found all ${n} gems!` : `A gem! ${n} of ${run.gems.length}.`);
        sparkle('#7fd8ff');
      }
      if (name === 'chest') { say('A secret present! Wow!'); sparkle('#ffd23f'); }
      if (name === 'finish') win();
    };


    /* ---------- the 3D worlds ---------- */
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let l3 = 0, banked = 0, wonFor = 0, hitFor = 0, won3 = false, peekT = 0;
    /** The 3D stage, made the first time it's needed (null if this device can't after all). */
    function stage() {
      if (!st && can3) {
        try { st = new Stage(root, { audio: () => ac, calm, sharp: saved.sharp3 || 0 }); } catch (e) { console.warn('No 3D here', e); can3 = false; if (world > 10) world = 1; }
      }
      return st;
    }
    onCleanup(() => { clearTimeout(peekT); if (bank()) backup(); st?.stop(); st = null; });
    function use3(on) {
      three = on && !!st;
      st?.cv.classList.toggle('hidden', !three);
      if (three) return;
      st?.hush();
      if (track?.d3) { track = buildTrack(TRACKS.find((t) => t.world === world) || TRACKS[0]); run = newRun(track); mode = 'track'; } // (behind the menu)
    }
    const SAMPLE = { theme: 'dream', mood: '', k: 0.5, pile: 'pyramid', list: ['loop<', 'spinner', 'wiggle', 'jump'] };
    /** Behind the menu: glides along the level they'd play next. */
    function peek() {
      if (world < 11) return use3(false);
      if (!stage()) return renderMenu();
      const id = world === FAR.n ? `forever-${dayKey()}-0` : world === MINE.n ? 'mine' : LEVELS3[upNext3()].id;
      if (!st.fly || st.fly.near || id === 'mine' || st.def?.id !== id) st.preview(world === FAR.n ? foreverRoad(dayKey(), 0) : world === MINE.n ? madeRoad(myRoads()[0] || SAMPLE) : LEVELS3[upNext3()]);
      use3(true);
    }
    const coins3 = () => (run && track?.d3 ? run.nCoins + (run.bonus || 0) + run.smashed : 0);
    /** The coins from this run go in the purse, even if the level isn't finished. Tells whether there was anything new. */
    function bank() {
      const further = keepFar(), n = coins3() - banked;
      if (n > 0) { saved.coins += n; banked += n; keep(); }
      return further || n > 0;
    }
    function start3(i) {
      if (!saved.steer) return askSteer(() => start3(i)); // the first time: pick how to roll
      if (!stage()) return toMenu();
      const def = LEVELS3[i], safe = !!worldOf3(def).safe;
      if (bank()) backup();
      l3 = i;
      atStart = { counts: counts(), gems: [...(saved.gems[def.id] || [])], done: !!saved.done[def.id] };
      begin3('d3', def, !!saved.help || safe);
      helped = !!saved.help && !safe;
      show($('time'), !safe);
      showHint();
      steer.clear();
      if (def.tip && !saved.done[def.id]) return say(`${def.name}. ${def.tip}`);
      const mine = run;
      bringRival(def).then(() => { if (run === mine && state === 'play') say(ghosts.length && !safe ? `${def.name}. ${ghostWords()}` : def.name); });
    }
    /** Everything ready to roll on this level. */
    function begin3(m, def, help) {
      bank();
      clearTimeout(peekT);
      mode = m;
      track = { def, d3: true };
      run = st.start(def, { ball: saved.ball, trail: saved.trail, help });
      banked = 0; rival = null;
      stumbles = 0; wonFor = hitFor = 0; won3 = false; purseAt = null; told3 = new Set();
      trail = []; confetti = []; rec = []; recT = 0;
      state = 'play';
      use3(true);
      for (const n of ['menuScreen', 'winScreen', 'win3Screen', 'dressScreen', 'steerScreen', 'helpMe', 'ask3', 'tag3', 'keys']) show($(n), false);
      show(hud, true);
      show($('time'), true);
      show($('gems'), true);
      const T = st.track, at = (q) => ((q / T.finish) * 100).toFixed(1);
      $('way3').innerHTML = `<i></i>${T.checks.slice(1).map((c) => `<u style="left:${at(c.s)}%"></u>`).join('')}${T.things.filter((t) => t.kind === 'flag').map((t) => `<em style="left:${at(t.s)}%">${esc(personOf(t.o.id)?.avatar || '🚩')}</em>`).join('')}<em class="r3-rival hidden"></em><b>${m === 'forever' ? '🌈' : '🏁'}</b>`;
      rivalMark = $('way3').querySelector('.r3-rival');
      show($('way3'), true);
      watchGhosts();
      updateHud();
    }

    /* ---------- roads they build themselves (roll3-maker.js) ---------- */
    let maker = null, built = null; // built: { road, mine } the one they're rolling on
    function openMaker(road) {
      if (!stage()) return toMenu();
      if (bank()) backup();
      clearTimeout(peekT);
      state = 'making';
      for (const n of ['menuScreen', 'win3Screen', 'helpMe', 'ask3', 'tag3']) show($(n), false);
      show(hud, false); show(hintEl, false);
      use3(true);
      maker ||= new Maker(root, {
        stage: () => st, say, esc, canShare: !!live?.shared,
        save(r) { saved.roads = [...saved.roads.filter((o) => o.id !== r.id), { ...r }]; keep(); },
        ride: (r) => rideRoad(r, true),
        share(r, on) {
          const { id, name, theme, mood, k: hard, pile, list } = r;
          live.update('rollroads', { [id]: on ? { by: kid.id, name, theme, mood, k: hard, pile, list, at: Date.now() } : null }).catch(() => {});
          say(on ? `${name} is on the shelf for everyone!` : 'Taken off the shelf.');
        },
        bin(r) {
          saved.roads = [...saved.roads.filter((o) => o.id !== r.id), { id: r.id, at: Date.now(), gone: true }];
          keep();
          if (shelf3[r.id]?.by === kid.id) live.update('rollroads', { [r.id]: null }).catch(() => {});
          roadsMenu();
        },
        done: roadsMenu,
      });
      maker.open(road, { shared: shelf3[road.id]?.by === kid.id && madeRoad(shelf3[road.id]).id === madeRoad(road).id });
    }
    function roadsMenu() {
      backup();
      state = 'menu';
      world = saved.world = MINE.n;
      keep();
      renderMenu();
      show($('menuScreen'), true);
      peek();
    }
    function buildNew() {
      const list = myRoads();
      if (list.length >= 12) return say('You have 12 roads! Throw one away to build a new one.');
      const r = newRoad('');
      buildName(r);
      openMaker(r);
    }
    function rideRoad(road, mine) {
      if (!saved.steer) return askSteer(() => rideRoad(road, mine));
      if (!stage()) return toMenu();
      maker?.hide();
      if (mine) backup();
      built = { road, mine };
      const def = madeRoad(road);
      def.world = MINE.n;
      atStart = null;
      begin3('d3', def, !!saved.help);
      helped = !!saved.help;
      show($('gems'), false);
      showHint();
      steer.clear();
      say(`${mine ? road.name : `${road.name}, by ${personOf(road.by)?.name || 'a friend'}`}! ${ghosts.length ? ghostWords() : 'Here we go!'}`);
    }
    function winMade() {
      const { road, mine } = built, time = Math.round(run.time * 10) / 10, total = coins3(), key = ghostKey(), old = key ? saved.made[key] : null, isBest = !!key && !helped && (old == null || time < old);
      bank();
      if (isBest) {
        saved.made[key] = time;
        rec.push(Math.round(run.ball.x * 10), Math.round(run.ball.y * 10), Math.round(run.ball.z * 10));
        saved.ghost[key] = rec;
        shareGhost(key, time, rec);
        const now = new Set([...myRoads(), ...Object.values(shelf3)].filter((r) => r?.list).map((r) => madeRoad(r).id)); // (forget the runs on roads that are gone)
        for (const id of Object.keys(saved.ghost)) if (id.startsWith('made-') && !now.has(id)) delete saved.ghost[id];
      }
      keep();
      backup();
      const rows = key ? ghostsHere().filter((g) => g.t != null) : [], beat = isBest ? rows.filter((r) => r.id !== kid.id && time < r.t && (old == null || old >= r.t)).map((r) => r.p.name) : [];
      $('win3').innerHTML = `<h2>${mine ? 'Your road works! 🎉' : 'You made it! 🎉'}</h2>
        <div class="r3-count"><span>🪙</span><b data-r="tally">0</b></div>
        <div class="r3-time">${helped ? '🛟' : '⏱'} ${fmt(time)}${isBest && old != null ? ' <span class="roll-newbest">🏆 New best!</span>' : ''}</div>
        ${rows.length > 1 ? `<ol class="r3-rows">${rows.slice(0, 5).map((r, i) => `<li${r.id === kid.id ? ' class="me"' : ''}><span>${PLACE[i] || i + 1}</span><span>${esc(r.p.avatar || '')} ${r.id === kid.id ? 'You' : esc(r.p.name)}</span><b>${fmt(r.t)}</b></li>`).join('')}</ol>` : ''}
        <div class="roll-row"><button class="roll-big" data-do="again">↺ Again</button><button class="roll-big ghost" data-do="edit">${mine ? '🛠️ Change it' : '🧩 Make my own'}</button><button class="roll-big ghost" data-do="menu">☰</button></div>`;
      show(hud, false);
      show($('win3Screen'), true);
      countUp($('tally'), total);
      say(`${mine ? 'Your road works!' : 'You made it!'} ${total} coins!${beat.length ? ` You beat ${beat.join(' and ')}!` : isBest && old != null ? ' New best time!' : ''}`);
    }
    /** Somebody else's road, to change as they like. */
    const copyRoad = (r) => { const { theme, mood, k: hard, pile, list } = r, n = newRoad(''); buildName(n); return { ...n, theme, mood: mood || '', k: hard, pile, list: [...list] }; };
    const buildName = (r) => { r.name = `Road ${1 + Math.max(0, ...saved.roads.map((q) => +(/^Road (\d+)$/.exec(q.name || '')?.[1] || 0)))}`; };

    /* ---------- the Forever Road: how far can you get, on a road that's new every day? ---------- */
    // Stretch after stretch, each another world. A fall costs a heart, a new world gives one back. The same road for
    // everybody, with a flag where each friend got to today. With the helper on nothing is lost, and nothing counts.
    let far = null; // { day, n: which stretch, base: how far the ones before came to, max: how far on this one, hearts, coins, help, out, was }
    const farNow = () => far.base + Math.max(0, Math.round(far.max - 2.5));
    /** Everyone's furthest today (or ever), furthest first: [{ p, d, n, s }] */
    function farBoard(ever = false) {
      const today = dayKey(), rows = [[kid, saved.far], ...others(kid).map((o) => [o, sibs[o.id]?.far])];
      return rows.map(([p, f]) => (ever ? { p, d: f?.all || 0 } : { p, d: f?.date === today ? f.d : 0, n: f?.n, s: f?.s })).filter((r) => r.d > 0).sort((a, b) => b.d - a.d);
    }
    function startForever() {
      if (!saved.steer) return askSteer(startForever);
      if (!stage()) return toMenu();
      if (bank()) backup();
      const day = dayKey();
      far = { day, n: 0, base: 0, max: 0, hearts: 3, coins: 0, help: !!saved.help, out: 0, in: 0, was: saved.far?.date === day ? saved.far.d : 0, wasAll: saved.far?.all || 0, past: new Set() };
      stretch();
      showHint();
      steer.clear();
      say(far.help ? 'The Forever Road! How far can you roll?' : 'The Forever Road! You have three hearts. How far can you roll?');
    }
    function stretch() {
      const def = foreverRoad(far.day, far.n, far.team ? [] : farBoard().filter((r) => r.n === far.n && r.d > far.base).map((r) => ({ s: r.s, id: r.p.id, color: r.p.color || '#ff6b4a' })));
      def.world = FAR.n;
      begin3('forever', def, far.help);
      helped = far.help;
      far.max = far.out = 0;
      far.past.clear();
    }
    /** Remembers how far this run came, if it's further than before today. */
    function keepFar() {
      if (mode !== 'forever' || !far || far.help || far.team) return false;
      const d = farNow(), f = saved.far;
      if (d < 1 || (f?.date === far.day && f.d >= d)) return false;
      saved.far = { date: far.day, d, n: far.n, s: Math.round(far.max * 10) / 10, all: Math.max(f?.all || 0, d) };
      keep();
      return true;
    }
    function farFrame(dt) {
      if (state === 'play' && run.road === 0 && run.mode !== 'fly' && run.s > far.max && !run.wait) far.max = run.s;
      for (const t of st.track.things) if (t.kind === 'flag' && far.max > t.s && !far.past.has(t)) {
        far.past.add(t);
        const mine = t.o.id === kid.id, p = personOf(t.o.id);
        for (const sd of [-1, 1]) st.party(t.f, sd * t.f.hw, 2.4, 26, -sd);
        st.snd.play('check');
        if (!far.help) say(mine ? 'You beat your record!' : `You passed ${p?.name || 'a friend'}!`);
      }
      far.in = Math.max(0, far.in - dt * 2.6);
      if (far.team) teamFrame(dt);
      else if (state === 'won' && far.hearts > 0) { // through the rainbow ring: white, and then the next world
        far.out += dt;
        if (far.out > 0.5) {
          far.base += Math.round(st.track.finish - 2.5);
          far.max = 0;
          far.coins += coins3() + 10;
          saved.coins += 10;
          far.n++;
          const back = far.hearts < 3 && !far.help;
          if (back) far.hearts++;
          stretch();
          st.dash();
          far.in = 1.3;
          say(`${track.def.name}!${back ? ' You got a heart back!' : ''}`);
        }
      }
      st.fade = Math.max(far.in, smooth3(far.out / 0.45));
    }
    const smooth3 = (u) => { const q = Math.min(1, Math.max(0, u)); return q * q * (3 - 2 * q); };
    /** The last heart is gone. */
    function overForever() {
      state = 'won'; won3 = true;
      steer.clear();
      const d = farNow(), was = far.was, ever = far.wasAll, all = coins3() + far.coins, extra = Math.floor(d / 10);
      const ahead = farBoard().filter((r) => r.p.id !== kid.id), beat = ahead.filter((r) => d > r.d && was <= r.d).map((r) => r.p.name);
      const best = d > was;
      keepFar();
      bank();
      saved.coins += extra;
      keep();
      backup();
      k.won?.();
      const rows = farBoard(), next = rows.filter((r) => r.d > d).at(-1);
      $('win3').innerHTML = `<h2>${best && ever && d > ever ? 'Your best ever! 🏆' : best && was ? 'Further than before! 🎉' : 'What a ride! 🌈'}</h2>
        <div class="r3-count r3-metres"><span>🛣️</span><b data-r="tally">0</b><i>m</i></div>
        <div class="roll-targets">${far.n ? `${far.n + 1} worlds · ` : ''}🪙 ${all} + ${extra} for going so far</div>
        ${farRowsHtml(rows)}
        ${next ? `<div class="roll-targets">${next.d - d} m more to catch ${next.p.id === kid.id ? 'your best' : `${esc(next.p.avatar || '')} ${esc(next.p.name)}`}</div>` : ''}
        <div class="roll-row"><button class="roll-big" data-do="again">↺ Again</button><button class="roll-big ghost" data-do="menu">☰</button></div>`;
      show(hud, false); show(hintEl, false);
      show($('win3Screen'), true);
      countUp($('tally'), d);
      say(`You rolled ${d} metres! ${best && ever && d > ever ? 'Your best ever! ' : ''}${beat.length ? `You went further than ${beat.length > 1 ? `${beat.slice(0, -1).join(', ')} and ${beat.at(-1)}` : beat[0]}! ` : ''}`);
    }
    const farRowsHtml = (rows, none = '') => (rows.length ? `<ol class="r3-rows">${rows.slice(0, 5).map((r, i) => `<li${r.p.id === kid.id ? ' class="me"' : ''}><span>${PLACE[i] || i + 1}</span><span>${esc(r.p.avatar || '')} ${r.p.id === kid.id ? 'You' : esc(r.p.name)}</span><b>${r.d} m</b></li>`).join('')}</ol>` : none);

    /* The tricks of Dream Sky (roll3-tricks.js): what to look for, said once each time through a level, and shown. */
    let told3 = new Set();
    const recipe = (want) => { const [a, b] = [1, 2, 4].filter((q) => want & q).map((q) => PAINTS[q][0]); return b ? `${a} and ${b} make ${PAINTS[want][0]}` : ''; };
    const sumWords = ([a, b]) => `${WORDS[a] || a} plus ${WORDS[b] || b}`;
    const once3 = (key, words) => { if (!told3.has(key)) { told3.add(key); say(words); } };
    /** Something is after the ball, out of sight behind it: how close it is. */
    function tagged() {
      const el = $('tag3'), th = run.state === 'play' && !run.wait && run.track.things.find((t) => t.chase && t.chase(run.clock, run) > 0 && t.chase(run.clock, run) < t.chaseEnd && run.s < t.chaseEnd + 3);
      if (th) {
        const gap = Math.max(0, Math.min(1, (run.s - th.chase(run.clock, run) - 2) / 14));
        if (el.classList.contains('hidden')) { el.firstChild.textContent = th.face; el.lastChild.textContent = kid.avatar || '🙂'; }
        el.firstChild.style.left = `${Math.round((1 - gap) * 74)}%`;
        el.classList.toggle('near', gap < 0.3);
        show(hintEl, false);
      }
      show(el, !!th);
    }
    const askFor = (html, words) => { $('ask3').innerHTML = html; $('ask3').classList.toggle('r3-words', !!words); show($('ask3'), true); };
    function tricks3(name, d) {
      const Up = (w) => w[0].toUpperCase() + w.slice(1);
      if (name === 'watch') { if (run.help) return true; askFor('👀 <b>Watch</b> the tiles', true); once3('watch', told3.has('tiles') ? 'Watch the tiles!' : 'Watch which tiles light up, then roll the same way!'); }
      else if (name === 'tile' || name === 'fake') { show($('ask3'), false); if (name === 'tile') told3.delete('watch'); told3.add('tiles'); }
      else if (name === 'gate') { const [word, c] = PAINTS[d.want], mix = recipe(d.want); askFor(`Make it <b>${word}</b> <i style="background:${c}"></i>`, true); say(`${word === 'orange' ? 'An' : 'A'} ${word} gate! ${!mix ? `Roll through ${word} paint.` : d.hint ? `${Up(mix)}.` : `Which two colours make ${word}?`}`); }
      else if (name === 'paint') say(`${Up(PAINTS[d][0])}!`);
      else if (name === 'open') show($('ask3'), false);
      else if (name === 'notyet') { const mix = recipe(d.want); say(mix ? `${Up(mix)}. Go back and mix them!` : `This gate wants ${PAINTS[d.want][0]}. Go back ${d.got ? `and roll through ${PAINTS[d.want][0]} again` : `through the ${PAINTS[d.want][0]} paint`}!`); }
      else if (name === 'redo') say("Let's try that again!");
      else if (name === 'maze') once3('maze', 'Find the way through!');
      else if (name === 'clouds') { if (!run.help) once3('clouds', 'The clouds come and go. The one you are on waits for you!'); }
      else if (name === 'flames') { if (!run.help) once3('flames', 'Fire! Wait until it goes out, then roll!'); }
      else if (name === 'rain') { if (!run.help) once3('rain', 'Fireballs! Stay away from the red rings!'); }
      else if (name === 'rafts') { if (!run.help) once3('rafts', 'Wait until the raft is right in front of you!'); }
      else if (name === 'wings') { show($('ask3'), false); once3('wings', 'You can fly! Steer through the rings!'); }
      else if (name === 'perfect') say('Every ring! Perfect!');
      else return false;
      return true;
    }

    const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
    function event3(name, d) {
      if (name === 'fall') show($('ask3'), false);
      if (mode === 'forever' && (name === 'fall' || name === 'respawn')) {
        if (far.team) { if (name === 'fall') bubble(); else if (far.bub) run.float = true; return; } // (the bubble floats at the checkpoint)
        if (name === 'fall' && !far.help) { far.hearts--; $('gems').animate?.([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300 }); }
        if (name === 'respawn' && far.hearts < 1) overForever();
        return;
      }
      if (name === 'check') stumbles = 0;
      else if (name === 'fall') { if (!run.help && ++stumbles === 3) { show($('helpMe'), true); say('Do you want some help?'); } } else if (name === 'gem') {
        const id = track.def.id, n = run.gems.filter(Boolean).length;
        run.gems.forEach((g, i) => { if (g && !(saved.gems[id] || []).includes(i)) (saved.gems[id] ||= []).push(i); });
        keep();
        backup();
        say(n === 3 ? 'You found all 3 gems!' : `A gem! ${n} of 3.`);
      } else if (name === 'key') say('You found the key!');
      else if (name === 'chase') { say(d === 'dragon' ? (told3.has('dragon') ? 'Here comes the baby dragon! Roll!' : 'The baby dragon wants to play tag! Roll!') : 'Run!'); told3.add(d); }
      else if (name === 'num') say(WORDS[d] || String(d));
      else if (name === 'ask') {
        askFor(d.sum ? `<b>${d.sum[0]} + ${d.sum[1]}</b>` : `Find <b>${d.want}</b>`);
        say(d.sum ? `What is ${sumWords(d.sum)}?` : `Find the number ${WORDS[d.want] || d.want}!`);
      } else if (tricks3(name, d)) return;
      else if (name === 'right') { show($('ask3'), false); say(`Yes! ${WORDS[d.n] || d.n}!`); } else if (name === 'wrong') say(d.sum ? `That's ${WORDS[d.got] || d.got}. It's a bit ${d.got < d.want ? 'more' : 'less'}!` : `That's ${WORDS[d.got] || d.got}. Find ${WORDS[d.want] || d.want}!`);
      else if (name === 'finish') {
        state = 'won';
        if (mode !== 'forever') steer.clear(); // (there, the finger keeps steering into the next world)
        show($('helpMe'), false); show($('ask3'), false); show($('tag3'), false); show(hintEl, false);
        if (mode !== 'forever') k.won?.();
        if (pt.on && mode !== 'forever') partyHome(Math.round(run.time * 10) / 10);
      }
    }
    /** Saves what a finished 3D level brought: the time, the medal, the gems and the coins. */
    function tally3() {
      const def = track.def, safe = !!worldOf3(def).safe, time = Math.round(run.time * 10) / 10, first = !saved.done[def.id], had = atStart;
      let medal = 0, isBest = false, old = null;
      saved.done[def.id] = 1;
      if (!safe && !helped) {
        old = saved.best[def.id];
        isBest = old == null || time < old;
        if (isBest) {
          saved.best[def.id] = time;
          rec.push(Math.round(run.ball.x * 10), Math.round(run.ball.y * 10), Math.round(run.ball.z * 10));
          saved.ghost[def.id] = rec;
          shareGhost(def.id, time, rec);
        }
        medal = medalFor(def, time);
      }
      learnPace(time, def);
      const list = LEVELS3.filter((l) => l.world === def.world), wDone = first && list.every((l) => saved.done[l.id]), w = worldOf3(def);
      const beat = rival && !helped && time <= rival.t ? rival.which : -1, champ = beat === 2 && !saved.champ[def.id];
      if (champ) saved.champ[def.id] = 1;
      const newGems = run.gems.filter((g, i) => g && !had.gems.includes(i)).length, extra = newGems * 10 + (wDone ? 100 : 0) + (champ ? 50 : 0), total = coins3() + extra;
      bank();
      saved.coins += extra;
      keep();
      backup();
      const B = safe || helped ? { html: '', say: '' } : boardWords(def.id, time, old);
      const after = counts(), unlocked = [...STYLES, ...HATS, ...TRAILS, ...SKIES].filter((it) => it.need && had.counts[it.by] < it.need && after[it.by] >= it.need);
      return { def, safe, time, had, medal, isBest, old, wDone, w, beat, champ, total, B, unlocked };
    }
    // Over the line, through the blocks: now the coins are counted, and what was new is shown.
    function win3() {
      if (track.def.made) return winMade();
      const { def, safe, time, had, medal, isBest, old, wDone, w, beat, champ, total, B, unlocked } = tally3();
      const buys = COIN_BALLS.filter((b) => !saved.bought.includes(b.id) && b.price <= purse()), next = LEVELS3[next3(l3)];
      const gems = [0, 1, 2].map((g) => { const isNew = run.gems[g] && !had.gems.includes(g), ever = (saved.gems[def.id] || []).includes(g); return `<span class="roll-find${ever ? '' : ' roll-dim'}${isNew ? ' roll-new' : ''}">💎${isNew ? '<b>+10</b>' : ''}</span>`; }).join('');
      const race = safe || helped ? null : RACES[rivalFor(def)]; // the ball to race next time
      const goal = !race ? '' : race === RACES[2] ? `Can you beat the ${race.name}? ${race.em}` : `Beat the ${race.name} for a medal: ${race.em} ${fmt(def.medals[race === RACES[1] ? 0 : 1])}`;
      $('win3').innerHTML = `<h2>${wDone ? `${w.em} You finished ${esc(w.name)}! 🏆` : 'You made it! 🎉'}</h2>
        <div class="r3-count"><span>🪙</span><b data-r="tally">0</b>${wDone ? '<small>+100 for the whole world!</small>' : ''}${champ ? '<small>+50 for beating the champion!</small>' : ''}</div>
        ${beat >= 0 ? `<div class="r3-beat">${RACES[beat].em} You beat the ${RACES[beat].name}!</div>` : ''}
        <div class="roll-finds big">${gems}</div>
        ${safe ? '' : `<div class="r3-time">${helped ? '🛟' : MEDAL[medal]} ${fmt(time)}${isBest && old != null ? ' <span class="roll-newbest">🏆 New best!</span>' : old != null && !isBest ? ` <small>Best ${fmt(saved.best[def.id])}</small>` : ''}</div>`}
        ${goal ? `<div class="roll-targets">${goal}</div>` : helped ? '<div class="roll-targets">Switch the helper off to go for a medal</div>' : ''}
        ${B.html}
        ${unlocked.map((u) => `<div class="roll-unlock">🎁 New unlocked: ${u.em} ${u.name}!</div>`).join('')}
        ${buys.length ? `<button class="r3-newball" data-do="shop">${buys.slice(-3).map((b) => `<img src="${ballPic(b.id, 96)}" alt="">`).join('')}<span><b>New ball!</b><small>You have 🪙 ${purse()}</small></span></button>` : ''}
        <div class="roll-row"><button class="roll-big ghost" data-do="again">↺ ${race ? `Race ${race.em}` : 'Again'}</button>
          <button class="roll-big r3-next" data-do="next"><span class="r3-pic" style="${pic3(next)}"></span><span>Next ➜<small>${esc(next.name)}</small></span></button>
          <button class="roll-big ghost" data-do="menu">☰</button></div>`;
      show(hud, false);
      show($('win3Screen'), true);
      countUp($('tally'), total);
      const words = ['', 'Bronze medal!', 'Silver medal!', 'Gold medal!'][medal];
      say(`${wDone ? `Wow! You finished ${w.name}!` : 'You made it!'} ${beat >= 0 ? `You beat the ${RACES[beat].name}!` : isBest && old != null ? 'New best time!' : words} ${total} coins!${B.say}${unlocked.length ? ` You unlocked ${unlocked.map((u) => u.name).join(' and ')}!` : ''}`);
    }
    function countUp(el, n) {
      const t0 = performance.now(), D = Math.min(1300, 350 + n * 14);
      let was = 0, ticks = 0;
      const go = () => {
        if (!el.isConnected) return;
        const u = Math.min(1, (performance.now() - t0) / D), v = Math.round(n * (1 - (1 - u) ** 2));
        if (v !== was) { el.textContent = v; was = v; if (ticks++ % 3 === 0) st?.snd.play('count', Math.round(u * 24)); }
        if (u < 1) requestAnimationFrame(go);
      };
      go();
    }
    $('win3').addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (!b) return;
      audio();
      if (b.dataset.do === 'again') again();
      else if (b.dataset.do === 'edit') openMaker(built.mine ? built.road : copyRoad(built.road));
      else if (b.dataset.do === 'next') start3(next3(l3));
      else { toMenu(); if (b.dataset.do === 'shop') openDress(); }
    });
    // After the last level of a world comes the next world (Dino Valley goes round and round: the rest are harder).
    function next3(i) {
      const w = LEVELS3[i].world;
      if (LEVELS3[i + 1]?.world === w) return i + 1;
      return worldOf3(LEVELS3[i]).safe ? LEVELS3.findIndex((l) => l.world === w) : (i + 1) % LEVELS3.length;
    }
    /** The big Play button: the next level they haven't finished, starting from the world they're looking at. */
    function upNext3() {
      const w = WORLDS3.find((q) => q.n === world) || WORLDS3[0], at = LEVELS3.findIndex((l) => l.world === w.n);
      const todo = (l) => !saved.done[l.id], here = LEVELS3.findIndex((l) => l.world === w.n && todo(l));
      if (here >= 0 || w.safe) return here >= 0 ? here : at;
      const later = LEVELS3.findIndex((l) => todo(l) && !worldOf3(l).safe);
      return later >= 0 ? later : at;
    }
    /** Each world has one picture with its six levels on it. */
    const pic3 = (l) => { const n = +l.id.slice(-1) - 1; return `background-image:url(./roll3-${l.theme}.webp);background-position:${(n % 3) * 50}% ${n < 3 ? 0 : 100}%`; };
    function frame3(dt, ms) {
      if (state === 'play' || state === 'won') {
        const go = steer.read();
        if ((go.x || go.y || go.push) && hintShown) { hintShown = false; hintEl.style.opacity = 0; }
        st.move(dt, go, event3);
        if (run.started && state === 'play') { // record this run, for racing it next time
          recT += dt;
          while (recT >= 0.15 && rec.length < 6000) { recT -= 0.15; rec.push(Math.round(run.ball.x * 10), Math.round(run.ball.y * 10), Math.round(run.ball.z * 10)); }
        }
        if (mode === 'forever') farFrame(dt);
        else if (state === 'won' && !won3) {
          wonFor += dt;
          if (st.hitAt != null) hitFor += dt;
          if (hitFor > 2 || wonFor > 4.2) { won3 = true; pt.on ? partyOver() : win3(); }
        }
      }
      if (pt.on) partyTick();
      if (!run || !three) return; // (that was the end of it)
      ctx.clearRect(0, 0, W, H);
      const mates = pt.on && !st.fly ? matesNow() : [];
      const racing = run && state === 'play' ? ghosts.filter((g) => run.started || g === rival).map((g) => ({ g, p: ghostAt(g.g, run.time) })).filter((q) => q.p) : [];
      const waits = racing.find((q) => q.g === rival)?.p; // (the ball to race waits beside theirs at the start)
      if (waits && run.time < 1.2) ['x', 'y', 'z'].forEach((c, i) => { waits[c] += rival.off[i] * (1 - run.time / 1.2); });
      st.draw(dt, { mates, ghosts: racing.map(({ g, p }) => ({ ...p, color: g === rival ? RACES[g.which].color : g.id === kid.id ? '#ffffff' : ballTint(g.ball || COLORS[1]) })) });
      for (const { g, p } of racing) if (g.id !== kid.id) {
        const [x, y, w] = st.spot(p.x, p.y, p.z + R * 2.4);
        if (w > 0.5 && w < 60) nameTag(x, y, Math.max(13, Math.min(22, st.d.scale(w) * 0.9)) * (g === rival ? 1.4 : 1), g === rival ? g.p.avatar : `👻 ${g.p.avatar} ${g.p.name}`, 0.75);
      }
      if (st.fly) return;
      for (const m of mates) drawMate(m);
      if (far?.bub && mode === 'forever') { const b = run.ball, [x, y, w] = st.spot(b.x, b.y, b.z); if (w > 0.5) { ctx.font = `${Math.round(st.d.scale(w) * R * 4)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🫧', x, y); } }
      if (mode === 'forever') for (const t of st.track.things) if (t.kind === 'flag' && t.s > run.s - 4 && t.s < run.s + 60) { // whose flag is it?
        const [x, y, w] = st.spot(t.f.x, t.f.y, t.f.z + 3.6), p = personOf(t.o.id);
        if (w > 0.5 && p) nameTag(x, y, Math.max(12, Math.min(26, st.d.scale(w) * 0.8)), `🚩 ${p.avatar || ''} ${p.id === kid.id ? 'Your best' : p.name}`, 0.95);
      }
      purseAt ||= (() => { const r = $('stars').getBoundingClientRect(), q = root.getBoundingClientRect(); return r.width ? { x: r.left - q.left + 24, y: r.top - q.top + r.height / 2 } : null; })();
      st.over(ctx, W, H, { dt, purse: purseAt, way: wayById(saved.steer).id, top: onTop, landed: () => $('stars').animate?.([{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 170 }) });
      if (state !== 'play') return;
      steer.draw(ctx);
      updateHud();
      if (st.pace(ms)) { saved.sharp3 = st.sharp; keep(); }
    }
    // the character or the hat, standing on the ball (tilt: which way is up)
    function onTop(x, y, r, tilt) {
      const b = run.ball, sp = Math.hypot(b.vx, b.vy), d = run.dir, u = run.up, side = b.vx * (d[1] * u[2] - d[2] * u[1]) + b.vy * (d[2] * u[0] - d[0] * u[2]) + b.vz * (d[0] * u[1] - d[1] * u[0]);
      if (riding(kid.id)) return hero.draw(ctx, kid.id, x, y - Math.abs(Math.sin(run.clock * 9)) * r * 0.012 * sp, r * 2.5, tilt + side * 0.035 + Math.sin(run.clock * 7) * 0.006 * sp);
      topOf(null, saved.hat, x, y, r, tilt);
    }
    function topOf(id, on, x, y, r, tilt) {
      if (id && riding(id)) return hero.draw(ctx, id, x, y, r * 2.5, tilt);
      const hat = HATS.find((h) => h.id && h.id === on);
      if (!hat) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.font = `${Math.round(r * 1.6)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(hat.em, 0, r * 0.36);
      ctx.restore();
    }

    /* ---------- drawing ---------- */
    const sky = () => SKIES.find((s) => s.id === saved.sky) || SKIES[0];
    function drawSky() {
      const hz = CY - Math.tan(PITCH) * F, S = sky();
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, S.top);
      g.addColorStop(Math.max(0.01, Math.min(0.9, hz / H)), S.mid);
      g.addColorStop(1, S.low);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      const clock = run ? run.clock : menuClock;
      if (S.stars) {
        for (let i = 0; i < 70; i++) {
          const x = (((i * 137.5 - cam.x * 2) % W) + W) % W, y = (i * 89.3) % (H * 0.95);
          ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * Math.abs(Math.sin(clock * 1.5 + i))})`;
          ctx.fillRect(x, y, i % 5 ? 2 : 3, i % 5 ? 2 : 3);
        }
      }
      if (S.planets) {
        ctx.fillStyle = '#ffb36b';
        ctx.beginPath(); ctx.arc(W * 0.82 - cam.x, hz - 70, 36, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ffe0b8'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(W * 0.82 - cam.x, hz - 70, 60, 14, -0.3, 0, 7); ctx.stroke();
        ctx.fillStyle = '#7fd0ff';
        ctx.beginPath(); ctx.arc(W * 0.15 - cam.x * 0.5, hz - 140, 16, 0, 7); ctx.fill();
      }
      ctx.fillStyle = S.cloud + 'cc';
      for (let i = 0; i < 6; i++) {
        const cx = (((i * 260 + clock * 8 - cam.x * 3) % (W + 300)) + W + 300) % (W + 300) - 150;
        const cy = hz - 24 - (i % 3) * 22, s = 0.8 + (i % 2) * 0.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 46 * s, 16 * s, 0, 0, 7);
        ctx.ellipse(cx + 30 * s, cy - 8 * s, 30 * s, 16 * s, 0, 0, 7);
        ctx.ellipse(cx - 28 * s, cy - 4 * s, 26 * s, 13 * s, 0, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = S.cloud + '55';
      const span = H - hz + 120;
      for (let i = 0; i < 8; i++) {
        const cx = (((i * 190 - cam.x * 6 + clock * 5) % (W + 260)) + W + 260) % (W + 260) - 130;
        const cy = (((i * 137 - cam.y * 14) % span) + span) % span + hz + 10;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 70, 18, 0, 0, 7);
        ctx.fill();
      }
      if (S.bubbles) {
        ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
          const x = (((i * 173 - cam.x * 4) % W) + W) % W, y = H - ((clock * 30 + i * 97) % (H + 40));
          ctx.beginPath(); ctx.arc(x + Math.sin(clock + i) * 8, y, 4 + (i % 4) * 2, 0, 7); ctx.stroke();
        }
      }
    }

    const LOOK = {
      ice: ['#e6f7ff', '#d2efff', '#9fcde8'],
      mud: ['#8b5a2b', '#7d5026', '#5a3a1c'],
      conv: ['#5b6378', '#535a6e', '#3b4152'],
      crumble: ['#e8c08c', '#dcb37e', '#a8794a'],
      gate: ['#c98d4b', '#bb7f40', '#8a5a2b'],
      mover: ['#ffd66b', '#ffe08f', '#c9a24a'],
      blink: ['#fff59e', '#fff176', '#c9b84a'],
      spin: ['#ff8fb1', '#ffffff', '#c45a7c'],
    };
    const swColor = (id) => SWITCH_COLORS[(+String(id).replace(/\D/g, '') || 0) % SWITCH_COLORS.length];
    function lookOf(p) {
      if (p.sw) { const c = swColor(p.sw.id); return [c, shade(c, 1.12), shade(c, 0.7)]; }
      if (p.m?.sw && RS) { const c = swColor(p.m.sw); return [c, shade(c, 1.12), shade(c, 0.7)]; }
      if (p.m) return LOOK.mover;
      if (p.spin) return LOOK.spin;
      if (p.blink) return LOOK.blink;
      return LOOK[p.gate ? 'gate' : p.kind] || [track.def.top, track.def.top2, track.def.side];
    }
    // How high a piece is drawn right now (null: not drawn; 'ghost': a dotted outline of a bridge that isn't there).
    function pieceZ(p) {
      if (p.gone != null) { const t = run.clock - p.gone; return t > 1.2 ? null : -(t * t) * 9; }
      if (p.gate) {
        if (!run.keys.has(p.gate)) return 'ghost';
        const t = run.clock - run.keyAt[p.gate];
        return t < 0.6 ? -2 * (1 - t / 0.6) ** 2 : 0;
      }
      if (p.sw && !isSolid(run, p)) return 'ghost';
      if (p.blink && !run.help && blinkLeft(run, p) < 0) return 'ghost';
      return 0;
    }
    function drawPieceSides(p, z, shake) {
      const L = lookOf(p), side = L[2], dark = shade(side, 0.82), n = p.pts.length;
      for (const i of p.sides) {
        const [ax0, ay] = wpt(p, p.pts[i]), [bx0, by] = wpt(p, p.pts[(i + 1) % n]);
        const ax = ax0 + shake, bx = bx0 + shake, Lg = Math.hypot(bx - ax, by - ay) || 1;
        const nx = (by - ay) / Lg, ny = -(bx - ax) / Lg;
        if ((cam.x - ax) * nx + (cam.y - ay) * ny <= 0) continue;
        const za = z + zOf(p, ax0, ay), zb = z + zOf(p, bx0, by);
        poly([[ax, ay, za], [bx, by, zb], [bx, by, zb - T], [ax, ay, za - T]], ny < -0.6 ? side : dark);
      }
    }
    function drawPieceTop(p, z, shake, near, far) {
      const pts = p.pts.map((q) => { const w = wpt(p, q); return [w[0] + shake, w[1]]; });
      const ramp = p.hz;
      if (!ramp) z += (p.z || 0) + (p.oz || 0);
      let [c1, c2] = lookOf(p);
      if (ramp) { const k = 1 + Math.max(-0.3, Math.min(0.25, ramp[2] * 0.8)); c1 = shade(c1, k); c2 = shade(c2, k); } // climbs lighter, drops darker
      const clock = run.clock;
      if (p.blink && !run.help && blinkLeft(run, p) < 0.7 && Math.floor(clock * 8) % 2) {
        poly(pts.map((q) => [q[0], q[1], z]), '#ffffffaa');
        return;
      }
      if (p.spin) {
        const c = p.c;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          poly([[c[0], c[1], z], [a[0], a[1], z], [b[0], b[1], z]], Math.floor(i / 3) % 2 ? c1 : c2);
        }
        poly(circle(c[0], c[1], 0.9, z + 0.01, 12), '#ffd23f');
        return;
      }
      if (p.m || p.sw) {
        const rising = p.m?.sw && p.u < 0.97;
        if (rising) ctx.globalAlpha = 0.35 + 0.5 * p.u;
        poly(pts.map((q) => [q[0], q[1], z]), c1);
        ctx.globalAlpha = 1;
        if (p.m?.ride) {
          // an arrow: roll on to go up
          const b = p.box, cx = (b[0] + b[2]) / 2 + p.ox, cy = (b[1] + b[3]) / 2 + p.oy, zz = z + 0.01, lit = p.u > 0.01 && p.u < 0.99 && Math.floor(clock * 6) % 2;
          poly([[cx - 1, cy - 0.2, zz], [cx, cy + 1.1, zz], [cx + 1, cy - 0.2, zz], [cx + 0.4, cy - 0.2, zz], [cx + 0.4, cy - 1.1, zz], [cx - 0.4, cy - 1.1, zz], [cx - 0.4, cy - 0.2, zz]], lit ? '#ff8a3d' : '#ffffff');
        } else if (p.m?.lift || p.m?.sw) {
          const b = p.box, cx = (b[0] + b[2]) / 2 + p.ox, cy = (b[1] + b[3]) / 2 + p.oy;
          poly(circle(cx, cy, 0.7, z + 0.01, 14), '#ffffffcc');
        }
        return;
      }
      const y0 = Math.max(Math.min(...pts.map((q) => q[1])), near - 1), y1 = Math.min(Math.max(...pts.map((q) => q[1])), far);
      for (let yy = Math.floor(y0 / 2) * 2; yy < y1; yy += 2) {
        const part = clipY(pts, yy, yy + 2);
        if (part.length >= 3) poly(part.map((q) => [q[0], q[1], ramp ? z + zOf(p, q[0], q[1]) : z]), Math.floor(yy / 2) % 2 ? c1 : c2);
      }
      if (p.kind === 'conv') {
        // moving arrows show which way the belt pushes
        const [px, py] = p.push, L = Math.hypot(px, py), ux = px / L, uy = py / L, b = p.box;
        const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, len = Math.abs(ux) > 0.5 ? b[2] - b[0] : b[3] - b[1];
        const wide = Math.abs(ux) > 0.5 ? b[3] - b[1] : b[2] - b[0];
        for (let s = -len / 2 + ((clock * L * 0.6) % 1.6); s < len / 2 - 0.5; s += 1.6) {
          const ax = cx + ux * s, ay = cy + uy * s, w = Math.min(1.2, wide * 0.3);
          const P = (f, sd) => [ax + ux * f - uy * sd, ay + uy * f + ux * sd, z + 0.01];
          poly([P(0, -w), P(0.5, 0), P(0, w), P(0.25, w), P(0.75, 0), P(0.25, -w)], '#ffd23f');
        }
      } else if (p.kind === 'ice') {
        const b = p.box;
        for (let j = 0; j < 3; j++) {
          const gx = b[0] + ((j * 0.37 + 0.2) % 1) * (b[2] - b[0]), gy = b[1] + ((j * 0.61 + 0.15) % 1) * (b[3] - b[1]);
          if (inPoly(p.pts, gx, gy)) poly([[gx - 0.5, gy - 0.1, z + 0.01], [gx + 0.5, gy + 0.1, z + 0.01], [gx + 0.4, gy + 0.25, z + 0.01]], '#ffffffcc');
        }
      } else if (p.kind === 'crumble') {
        const b = p.box, cx = (b[0] + b[2]) / 2 + shake, cy = (b[1] + b[3]) / 2;
        poly([[cx - 0.5, cy - 0.4, z + 0.01], [cx + 0.05, cy + 0.05, z + 0.01], [cx + 0.45, cy - 0.2, z + 0.01], [cx + 0.05, cy + 0.15, z + 0.01]], '#a8794a');
      } else if (p.kind === 'mud') {
        const b = p.box;
        for (let j = 0; j < 3; j++) {
          const gx = b[0] + ((j * 0.43 + 0.3) % 1) * (b[2] - b[0]), gy = b[1] + ((j * 0.29 + 0.3) % 1) * (b[3] - b[1]);
          const pts2 = [];
          for (let a = 0; a < 8; a++) pts2.push([gx + Math.cos(a * 0.785) * 0.35, gy + Math.sin(a * 0.785) * 0.25, z + 0.01]);
          if (inPoly(p.pts, gx, gy)) poly(pts2, '#5a3a1c');
        }
      }
    }
    // The helper's edges: a bright line where the ball can't go over. It lights up when the ball touches it.
    function drawSafeEdges(p) {
      const n = p.pts.length, lit = run.clock - (run.edgeAt ?? -9) < 0.25;
      ctx.globalAlpha = lit ? 1 : 0.8;
      for (const i of p.sides) {
        const a = wpt(p, p.pts[i]), b = wpt(p, p.pts[(i + 1) % n]), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 0.17;
        const nx = (-(b[1] - a[1]) / L) * w, ny = ((b[0] - a[0]) / L) * w, z = (q) => zOf(p, q[0], q[1]) + 0.02;
        const za = z(p.pts[i]), zb = z(p.pts[(i + 1) % n]);
        poly([[a[0], a[1], za], [b[0], b[1], zb], [b[0] + nx, b[1] + ny, zb], [a[0] + nx, a[1] + ny, za]], lit ? '#ffd23f' : '#ffffff');
      }
      ctx.globalAlpha = 1;
    }
    // Where a lift is going: a dotted outline at the other end of its trip.
    function drawLiftEnd(p) {
      const m = p.m, base = p.z || 0;
      if (!m.az && !(m.lift && (m.ax || m.ay))) return;
      const atTop = p.u > 0.5 || (m.lift && liftU(run.clock, m) > 0.5);
      const ex = atTop ? 0 : m.ax || 0, ey = atTop ? 0 : m.ay || 0, ez = base + (atTop ? 0 : m.az || 0);
      if (Math.abs(ez - (base + p.oz)) + Math.abs(ex - p.ox) + Math.abs(ey - p.oy) < 0.3) return;
      poly(p.pts.map((q) => [q[0] + ex, q[1] + ey, ez]), '#ffffff18', '#ffffffaa');
    }
    function drawGhostPiece(p) {
      const c = p.sw ? swColor(p.sw.id) : '#ffffff';
      poly(p.pts.map((q) => { const w = wpt(p, q); return [w[0], w[1], zOf(p, q[0], q[1])]; }), c + '2e', c + 'cc');
    }
    const flat = (pts, z, fill) => poly(pts.map((q) => [q[0], q[1], z + gz(q[0], q[1])]), fill);
    function drawSpring(s) {
      const xs = s.pts.map((v) => v[0]), ys = s.pts.map((v) => v[1]);
      if (s.lip) {
        // the top of a jump ramp: yellow and white with arrows
        flat(s.pts, 0.012, '#ffd23f');
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, y0 = Math.min(...ys), y1 = Math.max(...ys), lit = run.clock - (s.hit ?? -9) < 0.3;
        for (let j = 0; j < 2; j++) {
          const y = y0 + 0.15 + j * ((y1 - y0) / 2), h = (y1 - y0) / 2 - 0.3, w = Math.min(1.1, (Math.max(...xs) - Math.min(...xs)) * 0.3);
          flat([[cx - w, y], [cx, y + h * 0.6], [cx + w, y], [cx + w, y + h * 0.4], [cx, y + h], [cx - w, y + h * 0.4]], 0.02, lit ? '#ff6b4a' : '#ffffff');
        }
        return;
      }
      const up = (run.clock - (s.hit ?? -9) < 0.25 ? 0.35 : 0.04) + gz((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2);
      flat(s.pts, 0.01, '#2e9e4f');
      const x0 = Math.min(...xs) + 0.25, x1 = Math.max(...xs) - 0.25, y0 = Math.min(...ys) + 0.2, y1 = Math.max(...ys) - 0.2;
      poly([[x0, y0, up], [x1, y0, up], [x1, y1, up], [x0, y1, up]], '#7ee081');
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      poly([[cx - 0.7, cy - 0.3, up + 0.01], [cx, cy + 0.4, up + 0.01], [cx + 0.7, cy - 0.3, up + 0.01], [cx + 0.7, cy, up + 0.01], [cx, cy + 0.7, up + 0.01], [cx - 0.7, cy, up + 0.01]], '#ffffff');
    }
    function drawBumper(q) {
      const hit = run.clock - (q.hit ?? -9), r = q.r * (hit < 0.2 ? 1.25 - hit : 1), g0 = gz(q.x, q.y), h = 0.9 + g0, n = 14;
      const ring = circle(q.x, q.y, r, g0, n);
      for (let i = 0; i < n; i++) {
        const a = ring[i], b = ring[(i + 1) % n], nx = Math.cos(((i + 0.5) / n) * Math.PI * 2), ny = Math.sin(((i + 0.5) / n) * Math.PI * 2);
        if ((cam.x - a[0]) * nx + (cam.y - a[1]) * ny <= 0) continue;
        poly([[a[0], a[1], g0], [b[0], b[1], g0], [b[0], b[1], h], [a[0], a[1], h]], i % 2 ? '#e0307a' : '#c4246a');
      }
      poly(circle(q.x, q.y, r, h, n), hit < 0.2 ? '#fff3a0' : '#ff7ab8');
      poly(circle(q.x, q.y, r * 0.5, h + 0.01, n), '#ffffff');
    }
    function drawPortal(q) {
      const t = run.clock;
      for (let j = 0; j < 3; j++) {
        const rr = 0.95 - j * 0.28, n = 18, pts = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const w = rr * (1 + 0.12 * Math.sin(a * 3 + t * 6 * (j % 2 ? -1 : 1)));
          pts.push([q.x + Math.cos(a) * w, q.y + Math.sin(a) * w, gz(q.x, q.y) + 0.02 + j * 0.01]);
        }
        poly(pts, ['#5b2bd6', '#9d6bff', '#e3d4ff'][j]);
      }
      // where it comes out
      const g1 = gz(q.to[0], q.to[1]);
      poly(circle(q.to[0], q.to[1], 0.9, g1 + 0.02, 16), '#9d6bff88');
      poly(circle(q.to[0], q.to[1], 0.55, g1 + 0.03, 16), '#e3d4ff88');
    }
    function drawButton(q) {
      const c = swColor(q.id), on = !!run.sw[q.id], g0 = gz(q.x, q.y), z = (on ? 0.03 : 0.14) + g0;
      poly(circle(q.x, q.y, 0.85, g0 + 0.02, 16), '#ffffffcc');
      poly(circle(q.x, q.y, 0.65, z, 16), on ? shade(c, 0.75) : c);
    }
    function drawWind(w) {
      const xs = w.pts.map((v) => v[0]), ys = w.pts.map((v) => v[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const [px, py] = w.push, L = Math.hypot(px, py), ux = px / L, uy = py / L, span = x1 - x0;
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 9; i++) {
        const y = y0 + ((i * 0.618) % 1) * (y1 - y0), off = (((run.clock * 6 + i * 2.3) % span) + span) % span;
        const x = ux > 0 ? x0 + off : x1 - off, len = 1.4, wz = 0.5 + gz(x, y);
        poly([[x, y, wz], [x + ux * len, y + uy * len, wz], [x + ux * len, y + uy * len + 0.18, wz], [x, y + 0.18, wz]], '#ffffff');
        poly([[x + ux * len, y + uy * len - 0.12, wz], [x + ux * (len + 0.45), y + uy * len + 0.09, wz], [x + ux * len, y + uy * len + 0.3, wz]], '#ffffff');
      }
      ctx.globalAlpha = 1;
    }

    /* ---------- the ball ---------- */
    const ballImgs = {};
    const ballImg = (id) => (ballImgs[id] ||= Object.assign(new Image(), { src: ballPic(id, 128) }));
    function ballBase(style) {
      if (style.startsWith('#')) return style;
      const s = STYLES.find((q) => q.id === style);
      return s?.bg.startsWith('#') ? s.bg : '#ff5f5f';
    }
    // My character rides on the ball: on unless switched off in My Ball (a plain player picture is off to start with).
    const riding = (id) => !!hero && (id === kid.id ? saved.rider ?? hero.of(id).kind !== 'emoji' : hero.of(id).kind !== 'emoji');
    function drawBall(x, y, z, o = {}) {
      const c = toCam(x, y, z);
      if (c[2] < 0.5) return;
      const [sx, sy] = scr(c), rp = ((R * F) / c[2]) * (o.pop ?? 1) ** 0.8;
      if (rp < 0.5) return;
      if (o.shadow && run && supportAt(run, x, y, z - R + 0.05 - STEP)) {
        const g0 = run.sz, [gx, gy] = scr(toCam(x, y, g0 + 0.01)), h = Math.max(0, z - R - g0), f = 1 / (1 + h * 0.5);
        ctx.fillStyle = `rgba(0,0,0,${0.22 * f})`;
        ctx.beginPath();
        ctx.ellipse(gx, gy, rp * 0.95 * f, rp * 0.35 * f, 0, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = o.alpha ?? 1;
      const style = o.style || saved.ball;
      if (o.ghost) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(sx, sy, rp, 0, 7); ctx.fill();
        ctx.globalAlpha = (o.alpha ?? 1) * 0.9;
        ctx.fillStyle = '#5b6080';
        ctx.beginPath(); ctx.arc(sx - rp * 0.3, sy - rp * 0.1, rp * 0.13, 0, 7); ctx.arc(sx + rp * 0.3, sy - rp * 0.1, rp * 0.13, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        return;
      }
      const base = ballBase(style);
      if (coinBall(style)) { // bought with coins: its picture, turning as it rolls
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(style === saved.ball && !o.style ? Math.atan2(spots[0][2], spots[0][0]) * 0.6 : 0);
        ctx.drawImage(ballImg(style), -rp, -rp, rp * 2, rp * 2);
        ctx.restore();
      } else if (style === 'rainbow' && ctx.createConicGradient) {
        const a = Math.atan2(spots[0][1], spots[0][0]) + Math.atan2(spots[1][2], spots[1][1]);
        const g = ctx.createConicGradient(a, sx, sy);
        ['#ff5f5f', '#ffc93c', '#2ec27e', '#3fa7ff', '#8a5cff', '#ff5f5f'].forEach((col, i) => g.addColorStop(i / 5, col));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, sy, rp, 0, 7); ctx.fill();
        const sh = ctx.createRadialGradient(sx - rp * 0.35, sy - rp * 0.4, rp * 0.1, sx, sy, rp);
        sh.addColorStop(0, '#ffffffaa'); sh.addColorStop(0.4, '#ffffff00'); sh.addColorStop(1, '#00000055');
        ctx.fillStyle = sh;
        ctx.beginPath(); ctx.arc(sx, sy, rp, 0, 7); ctx.fill();
      } else {
        const gr = ctx.createRadialGradient(sx - rp * 0.35, sy - rp * 0.4, rp * 0.1, sx, sy, rp);
        gr.addColorStop(0, style === 'galaxy' ? '#6a58b8' : '#ffffff');
        gr.addColorStop(0.18, base);
        gr.addColorStop(1, shade(base, 0.55));
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(sx, sy, rp, 0, 7); ctx.fill();
      }
      // markings that roll with the ball
      const tc = [cam.x - x, cam.y - y, cam.z - z], tl = Math.hypot(...tc), clock = run ? run.clock : menuClock;
      if (!coinBall(style)) spots.forEach((v, i) => {
        const f = (v[0] * tc[0] + v[1] * tc[1] + v[2] * tc[2]) / tl;
        if (f <= 0.05) return;
        const [px, py] = scr(toCam(x + v[0] * R * 0.92, y + v[1] * R * 0.92, z + v[2] * R * 0.92));
        const s = rp * Math.sqrt(f);
        if (style === 'smiley') {
          if (f < 0.25) return;
          ctx.fillStyle = '#3b2a00';
          ctx.beginPath(); ctx.arc(px - s * 0.28, py - s * 0.15, s * 0.1, 0, 7); ctx.arc(px + s * 0.28, py - s * 0.15, s * 0.1, 0, 7); ctx.fill();
          ctx.strokeStyle = '#3b2a00'; ctx.lineWidth = Math.max(1.5, s * 0.08); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(px, py + s * 0.02, s * 0.32, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        } else if (style === 'planet') {
          ctx.fillStyle = `rgba(46,194,126,${0.5 + 0.5 * f})`;
          ctx.beginPath(); ctx.ellipse(px, py, s * 0.38, s * 0.26, i, 0, 7); ctx.fill();
        } else if (style === 'galaxy') {
          ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * f})`;
          const r2 = s * (i % 3 ? 0.07 : 0.12);
          ctx.beginPath(); ctx.moveTo(px, py - r2 * 2); ctx.lineTo(px + r2 * 0.6, py); ctx.lineTo(px, py + r2 * 2); ctx.lineTo(px - r2 * 0.6, py); ctx.fill();
          ctx.beginPath(); ctx.moveTo(px - r2 * 2, py); ctx.lineTo(px, py + r2 * 0.6); ctx.lineTo(px + r2 * 2, py); ctx.lineTo(px, py - r2 * 0.6); ctx.fill();
        } else if (style === 'disco') {
          const cols = ['#ffffff', '#ff9de2', '#9de8ff', '#fff3a0'];
          ctx.fillStyle = cols[(i + Math.floor(clock * 6)) % 4];
          const q = s * 0.17;
          ctx.fillRect(px - q, py - q, q * 2, q * 2);
        } else if (style === 'fire') {
          ctx.fillStyle = `rgba(255,230,120,${0.4 + 0.6 * f})`;
          ctx.beginPath(); ctx.arc(px, py, s * 0.2, 0, 7); ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.6 * f})`;
          ctx.beginPath(); ctx.arc(px, py, s * 0.24, 0, 7); ctx.fill();
        }
      });
      if (style === 'planet') {
        ctx.strokeStyle = '#ffd28acc'; ctx.lineWidth = rp * 0.16;
        ctx.beginPath(); ctx.ellipse(sx, sy, rp * 1.55, rp * 0.4, -0.25, 0, 7); ctx.stroke();
      }
      ctx.fillStyle = '#ffffff88';
      ctx.beginPath(); ctx.ellipse(sx - rp * 0.38, sy - rp * 0.45, rp * 0.22, rp * 0.13, -0.6, 0, 7); ctx.fill();
      // the hat stays on top while the ball rolls underneath
      const rider = 'rider' in o ? o.rider : kid.id;
      if (rider && riding(rider)) {
        // the player's character balances on top, leaning into the turns
        const me = rider === kid.id && run?.ball, sp = me ? Math.hypot(run.ball.vx, run.ball.vy) : 3;
        hero.draw(ctx, rider, sx, sy - rp * 0.86 - Math.abs(Math.sin(clock * 9)) * rp * 0.03 * sp, rp * 2.5, (me ? run.ball.vx * 0.045 : 0) + Math.sin(clock * 7) * 0.012 * sp);
      }
      const hat = !(rider && riding(rider)) && HATS.find((h) => h.id && h.id === ('hat' in o ? o.hat : saved.hat));
      if (hat) {
        ctx.font = `${Math.round(rp * 1.6)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(hat.em, sx, sy - rp * 0.5);
      }
      ctx.globalAlpha = 1;
    }
    function drawStar(x, y, i, z0 = 0.75) {
      const c = toCam(x, y, z0 + Math.sin(run.clock * 3 + i) * 0.12);
      if (c[2] < 0.6) return;
      const [sx, sy] = scr(c), r = (0.42 * F) / c[2], turn = Math.cos(run.clock * 2.5 + i);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(Math.max(0.25, Math.abs(turn)), 1);
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const a = -Math.PI / 2 + (j * Math.PI) / 5, rr = j % 2 ? r * 0.45 : r;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.strokeStyle = '#e09a00';
      ctx.stroke();
      ctx.restore();
    }
    function drawKey(x, y, i) {
      const c = toCam(x, y, gz(x, y) + 0.9 + Math.sin(run.clock * 3 + i) * 0.15);
      if (c[2] < 0.6) return;
      const [sx, sy] = scr(c), s = (1.1 * F) / c[2];
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(run.clock * 2 + i) * 0.3);
      ctx.font = `${Math.round(s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔑', 0, 0);
      ctx.restore();
    }
    // A gem or secret present: bobbing, with a soft glow so it can be spotted from far away.
    function drawEmoji(em, x, y, z, size, i, still) {
      const c = toCam(x, y, z + Math.sin(run.clock * 3 + i) * 0.15);
      if (c[2] < 0.6) return;
      const [sx, sy] = scr(c), s = (size * F) / c[2];
      ctx.save();
      ctx.translate(sx, sy);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.9);
      glow.addColorStop(0, em === '💎' ? '#bff3ffcc' : '#fff3a0cc');
      glow.addColorStop(1, '#ffffff00');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, 7); ctx.fill();
      if (!still) ctx.scale(Math.max(0.35, Math.abs(Math.cos(run.clock * 2 + i))), 1);
      ctx.font = `${Math.round(s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(em, 0, 0);
      ctx.restore();
    }
    const ring = (x, y, rad, fill) => poly(circle(x, y, rad, gz(x, y) + 0.01), fill);
    function ghostAt(ghost, t) {
      if (!ghost) return null;
      const f = t / 0.15, i = Math.floor(f) * 3;
      if (i + 5 >= ghost.length) return { x: ghost[ghost.length - 3] / 10, y: ghost[ghost.length - 2] / 10, z: ghost[ghost.length - 1] / 10 };
      const u = f - Math.floor(f), L = (k) => (ghost[i + k] * (1 - u) + ghost[i + 3 + k] * u) / 10;
      return { x: L(0), y: L(1), z: L(2) };
    }
    // trails behind the ball
    function addTrail(dt) {
      const b = run.ball, kind = saved.ball === 'fire' ? 'fire' : saved.trail;
      if (!kind || b.falling || Math.hypot(b.vx, b.vy) < 1) return;
      trailT -= dt;
      if (trailT > 0) return;
      trailT = { fire: 0, comet: 0, rainbow: 0.02, sparkle: 0.05, bubbles: 0.09, hearts: 0.12, snow: 0.1 }[kind] ?? 0.05;
      trail.push({ x: b.x + (Math.random() - 0.5) * 0.3, y: b.y + (Math.random() - 0.5) * 0.3, z: b.z + (Math.random() - 0.3) * 0.3, t: run.clock, kind, n: trail.length });
    }
    function drawTrail() {
      const life = { fire: 0.45, comet: 0.6, rainbow: 0.7, sparkle: 0.8, bubbles: 1.2, hearts: 1.0, snow: 1.2 };
      const rb = ['#ff5f5f', '#ffc93c', '#2ec27e', '#3fa7ff', '#8a5cff'];
      for (const t of trail) {
        const age = run.clock - t.t, L = life[t.kind] || 0.6, f = 1 - age / L;
        if (f <= 0) continue;
        const rise = t.kind === 'bubbles' ? age * 1.2 : t.kind === 'hearts' ? age * 0.8 : t.kind === 'snow' ? -age * 0.5 : 0;
        const c = toCam(t.x, t.y, t.z + rise);
        if (c[2] < 0.5) continue;
        const [sx, sy] = scr(c), u = (R * F) / c[2];
        if (t.kind === 'fire' || t.kind === 'comet') {
          ctx.fillStyle = t.kind === 'comet' ? `rgba(140,200,255,${0.55 * f})` : `rgba(255,${(120 + 100 * f) | 0},40,${0.5 * f})`;
          ctx.beginPath(); ctx.arc(sx, sy, u * (0.3 + 0.6 * f), 0, 7); ctx.fill();
        } else if (t.kind === 'rainbow') {
          ctx.fillStyle = rb[t.n % 5] + Math.round(f * 200).toString(16).padStart(2, '0');
          ctx.beginPath(); ctx.arc(sx, sy, u * 0.45, 0, 7); ctx.fill();
        } else if (t.kind === 'sparkle') {
          ctx.fillStyle = `rgba(255,240,150,${f})`;
          const r2 = u * 0.25 * (0.5 + f);
          ctx.beginPath(); ctx.moveTo(sx, sy - r2 * 2); ctx.lineTo(sx + r2 * 0.5, sy); ctx.lineTo(sx, sy + r2 * 2); ctx.lineTo(sx - r2 * 0.5, sy); ctx.fill();
          ctx.beginPath(); ctx.moveTo(sx - r2 * 2, sy); ctx.lineTo(sx, sy + r2 * 0.5); ctx.lineTo(sx + r2 * 2, sy); ctx.lineTo(sx, sy - r2 * 0.5); ctx.fill();
        } else if (t.kind === 'bubbles') {
          ctx.strokeStyle = `rgba(255,255,255,${0.9 * f})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(sx, sy, u * 0.3, 0, 7); ctx.stroke();
        } else if (t.kind === 'hearts' || t.kind === 'snow') {
          ctx.globalAlpha = f;
          ctx.font = `${Math.round(u * (t.kind === 'snow' ? 0.6 : 0.8))}px system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(t.kind === 'snow' ? '❄️' : '💖', sx, sy);
          ctx.globalAlpha = 1;
        }
      }
    }

    function draw() {
      drawSky();
      if (!track) return;
      const def = track.def, b = run.ball, near = cam.y + 0.3, far = cam.y + 90;
      const yr = (p) => (p.spin ? [p.box[1], p.box[3]] : [p.box[1] + p.oy, p.box[3] + p.oy]);
      const vis = track.pieces.filter((p) => { const [a, c] = yr(p); return c > near - 2 && a < far; }).sort((p, q) => yr(q)[0] - yr(p)[0]);
      if (b.falling) drawBall(b.x, b.y, b.z, { alpha: Math.max(0, 1 - b.fallT), pop: b.pop });
      const zs = new Map();
      for (const p of vis) {
        const z = pieceZ(p);
        const shake = p.touch != null && p.gone == null ? Math.sin(run.clock * 60) * 0.06 : 0;
        zs.set(p, [z, shake]);
      }
      // falling tiles first (they're below everything)
      for (const p of vis) {
        const [z] = zs.get(p);
        if (p.gone != null && z != null) { ctx.globalAlpha = Math.max(0, 1 - (run.clock - p.gone) / 1.2); drawPieceSides(p, z, 0); drawPieceTop(p, z, 0, near, far); ctx.globalAlpha = 1; }
      }
      if (track.hilly) {
        // pieces at different heights: each one whole, far to near
        for (const p of vis) {
          const [z, shake] = zs.get(p);
          if (z === 'ghost') { drawGhostPiece(p); continue; }
          if (z === null || p.gone != null) continue;
          if (p.m) drawLiftEnd(p);
          drawPieceSides(p, z, shake);
          drawPieceTop(p, z, shake, near, far);
        }
      } else {
        for (const p of vis) {
          const [z, shake] = zs.get(p);
          if (z === null || z === 'ghost' || p.gone != null) continue;
          drawPieceSides(p, z, shake);
        }
        for (const p of vis) {
          const [z, shake] = zs.get(p);
          if (z === 'ghost') { drawGhostPiece(p); continue; }
          if (z === null || p.gone != null) continue;
          drawPieceTop(p, z, shake, near, far);
        }
      }
      if (run.help) for (const p of vis) if (!p.spin && zs.get(p)[0] === 0) drawSafeEdges(p);
      for (const q of track.boosts) {
        flat(q.pts, 0.01, def.pad || '#ff8a3d');
        const xs = q.pts.map((v) => v[0]), ys = q.pts.map((v) => v[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, y0 = Math.min(...ys), y1 = Math.max(...ys);
        for (let j = 0; j < 3; j++) {
          const y = y0 + 0.3 + j * 0.9 + ((run.clock * 2) % 0.9);
          if (y + 0.6 > y1) continue;
          flat([[cx - 0.9, y], [cx, y + 0.6], [cx + 0.9, y], [cx + 0.9, y + 0.25], [cx, y + 0.85], [cx - 0.9, y + 0.25]], 0.02, '#fff3c4');
        }
      }
      for (const s of track.springs) drawSpring(s);
      for (const q of track.portals) drawPortal(q);
      for (const q of track.buttons) drawButton(q);
      def.checks.forEach((c, i) => {
        if (!i) return;
        const hit = i <= run.checkAt;
        ring(c[0], c[1], 1.0, hit ? '#ffffffcc' : '#ffffff55');
        ring(c[0], c[1], 0.55, hit ? '#2ec27e' : '#ffffff88');
      });
      const fb = track.last.box, sz = 0.5;
      for (let r = 0; r < 2; r++)
        for (let x = fb[0], j = 0; x < fb[2] - 0.01; x += sz, j++) {
          const cell = clipY(track.last.pts, def.finish + r * sz, def.finish + (r + 1) * sz).map((q) => [Math.max(x, Math.min(x + sz, q[0])), q[1]]);
          if (cell.length >= 3) flat(cell, 0.01, (j + r) % 2 ? '#222' : '#fff');
        }
      for (const w of track.winds) drawWind(w);
      drawTrail();
      // bumpers, stars, keys, the ghost and the ball, far to near
      const things = [];
      for (const q of track.bumpers) things.push({ y: q.y, draw: () => drawBumper(q) });
      const air = new Set((def.air || []).map((a) => a.join()));
      def.stars.forEach((s, i) => { if (!run.got[i]) things.push({ y: s[1], draw: () => drawStar(s[0], s[1], i, track.starZ[i] + (air.has(s.join()) ? 1.6 : 0.75)) }); });
      (def.keys || []).forEach((kk, i) => { if (!run.keys.has(kk.id)) things.push({ y: kk.y, draw: () => drawKey(kk.x, kk.y, i) }); });
      if (RS) things.push(...RS.things(run, drawEmoji));
      else (def.gems || []).forEach((g, i) => { if (!run.gems[i]) things.push({ y: g[1], draw: () => drawEmoji('💎', g[0], g[1], track.gemZ[i] + 0.9, 1.1, i) }); });
      if (def.chest && !run.chest) things.push({ y: def.chest[1], draw: () => drawEmoji('🎁', def.chest[0], def.chest[1], track.chestZ + 0.8, 1.5, 7, true) });
      if (run.started && state === 'play' && !pt.on) for (const gh of ghosts) {
        const gp = ghostAt(gh.g, run.time);
        if (!gp) continue;
        const low = gp.z < gz(gp.x, gp.y);
        if (gh.id === kid.id) things.push({ y: gp.y, draw: () => drawBall(gp.x, gp.y, gp.z, { ghost: true, rider: null, alpha: low ? 0.15 : 0.45 }) });
        else things.push({ y: gp.y, draw: () => { drawBall(gp.x, gp.y, gp.z, { style: gh.ball, hat: gh.hat, rider: null, alpha: low ? 0.15 : 0.42 }); drawLabel(gp, gh.p, low ? 0.25 : 0.75, '👻 '); } });
      }
      if (pt.on && pt.phase !== 'lobby') for (const id of Object.keys(pt.samples)) {
        const q = otherAt(id);
        if (q) things.push({ y: q.y, draw: () => drawOther(id, q) });
      }
      if (!b.falling) things.push({ y: b.y, draw: () => drawBall(b.x, b.y, b.z, { shadow: true, pop: b.pop, ...(RS?.driver ? { rider: RS.driver() } : {}) }) });
      things.sort((p, q) => q.y - p.y);
      for (const t of things) t.draw();
      if (state === 'play') steer.draw(ctx);
      for (const c of confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.a);
        ctx.fillStyle = c.col;
        ctx.fillRect(-5, -3, 10, 6);
        ctx.restore();
      }
    }
    function follow(dt) {
      const b = run.ball;
      const tx = b.falling ? cam.x : b.x, ty = (b.falling ? cam.y + 7.5 : b.y) - 7.5;
      const f = 1 - Math.exp(-dt * 4);
      cam.x += (tx - cam.x) * f;
      cam.y += (ty - cam.y) * f;
      if (!b.falling) cam.z += (5 + b.gz - cam.z) * (1 - Math.exp(-dt * 3));
    }
    function rotateSpots(dx, dy) {
      const d = Math.hypot(dx, dy);
      if (d < 1e-6) return;
      const ax = [-dy / d, dx / d, 0], a = d / R, c = Math.cos(a), s = Math.sin(a);
      spots = spots.map((v) => {
        const kv = ax[0] * v[0] + ax[1] * v[1];
        const cr = [ax[1] * v[2], -ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]];
        const r = [0, 1, 2].map((i) => v[i] * c + cr[i] * s + ax[i] * kv * (1 - c));
        const n = Math.hypot(r[0], r[1], r[2]);
        return r.map((q) => q / n);
      });
    }

    // A swipe: some speed the way the finger went, and less of what isn't going that way.
    function pushBall([px, py]) {
      const b = run.ball, d = Math.hypot(px, py), c = b.air || b.falling ? 0.2 : 1, m = Math.min(d, 2.5) * c;
      if (d < 0.01) return;
      const ux = px / d, uy = py / d, along = b.vx * ux + b.vy * uy, keepSide = Math.exp(-m * 0.22);
      b.vx = along * ux + (b.vx - along * ux) * keepSide + ux * m;
      b.vy = along * uy + (b.vy - along * uy) * keepSide + uy * m;
      run.started = true;
    }

    /* ---------- how to roll ---------- */
    let afterSteer = null; // what to do once they've picked (the first time: start the track they tapped)
    const SCENE = `<span class="rw-road"></span><span class="rw-ball"></span><span class="rw-ring"></span><span class="rw-hand">👆</span>`;
    function renderSteer() {
      const w = wayById(saved.steer).id;
      $('ways').innerHTML = WAYS.map((q) => `<button class="roll-way" data-way="${q.id}" aria-pressed="${q.id === w}"><span class="rw-scene rw-${q.id}">${SCENE}</span><b>${q.name}</b><small>${q.about}</small></button>`).join('');
      $('help').setAttribute('aria-pressed', !!saved.help);
      $('help').innerHTML = `<span class="rh-em">🛟</span><span><b>Helper</b><small>The ball can't fall off the edge</small></span><span class="rh-switch"><i></i></span>`;
      $('steerDone').textContent = afterSteer ? "▶ Let's roll!" : 'Done ✓';
    }
    function askSteer(then) {
      afterSteer = then || null;
      const first = !saved.steer;
      renderSteer();
      show($('menuScreen'), false);
      show($('steerScreen'), true);
      if (first) say('How do you want to roll? Point, swipe, or stick?');
    }
    $('steer').onclick = () => { audio(); askSteer(); };
    $('ways').addEventListener('click', (e) => {
      const b = e.target.closest('[data-way]');
      if (!b) return;
      audio();
      saved.steer = b.dataset.way;
      keep();
      sfx.click();
      renderSteer();
      say(wayById(saved.steer).say);
    });
    $('help').onclick = () => {
      audio();
      saved.help = !saved.help;
      keep();
      sfx.click();
      renderSteer();
      say(saved.help ? "Helper on! The ball can't fall off." : 'Helper off. Watch the edges!');
    };
    $('steerDone').onclick = () => {
      saved.steer ||= WAYS[0].id;
      keep();
      backup();
      show($('steerScreen'), false);
      const then = afterSteer;
      afterSteer = null;
      if (then) return then();
      renderMenu();
      show($('menuScreen'), true);
    };
    $('helpMe').onclick = () => {
      audio();
      run.help = helped = true;
      show($('helpMe'), false);
      sfx.key();
      say("Helper on! You can't fall off now.");
    };

    /* ---------- screens ---------- */
    const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
    const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    function updateHud() {
      if (RS) return RS.hud($, run);
      if (three) {
        const ever = mode === 'forever';
        put($('time'), ever ? `🛣️ ${far.team ? teamFar() : farNow()} m` : '⏱ ' + fmt(run.time));
        put($('stars'), `🪙 ${coins3() + (ever ? far.coins : 0)}`);
        put($('gems'), ever ? (far.team ? `❤️ ×${Math.max(0, teamHearts())}` : far.help ? '🛟' : '❤️'.repeat(Math.max(0, far.hearts)) + '🤍'.repeat(3 - Math.max(0, far.hearts))) : `💎 ${run.gems.filter(Boolean).length}/3`);
        tagged();
        if (run.road === 0) $('way3').firstChild.style.width = `${(Math.min(1, run.s / st.track.finish) * 100).toFixed(1)}%`;
        if (rival && ghosts.includes(rival)) {
          const f = Math.min(run.time / 0.6, rival.way.length - 1), i = Math.floor(f), at = rival.way[i] + ((rival.way[i + 1] ?? st.track.finish) - rival.way[i]) * (f - i);
          put(rivalMark, rival.p.avatar);
          rivalMark.style.left = `${(Math.min(1, at / st.track.finish) * 100).toFixed(1)}%`;
        }
        if (rivalMark) show(rivalMark, !!rival && ghosts.includes(rival));
        return;
      }
      $('time').textContent = '⏱ ' + fmt(run.time);
      $('stars').textContent = `⭐ ${run.got.filter(Boolean).length}/${run.got.length}`;
      const ks = track.def.keys || [];
      if (ks.length) $('keys').textContent = `🔑 ${run.keys.size}/${ks.length}`;
      if (track.def.gems) $('gems').textContent = `💎 ${run.gems.filter(Boolean).length}/${run.gems.length}${track.def.chest ? (run.chest ? ' 🎁' : '') : ''}`;
    }
    const need = (it) => `${BY[it.by]}${it.need}`;
    // The big Play button: the next track they haven't finished, starting from the world they were last in.
    function upNext() {
      const todo = (list) => list.find((i) => trackOpen(TRACKS[i]) && saved.best[TRACKS[i].id] == null && !saved.done[TRACKS[i].id]);
      const all = TRACKS.map((_, i) => i), here = all.filter((i) => TRACKS[i].world === (world || 1));
      return todo(here) ?? todo(all) ?? here[0];
    }
    function renderMenu() {
      const in3 = world > 10 && can3;
      if (!in3 && world > 10) world = 1;
      $('menuPanel').classList.toggle('r3-panel', in3);
      const up = in3 ? (world === FAR.n ? FAR : world === MINE.n ? { em: '🛠️', name: 'Your own road', go: 'Build!' } : LEVELS3[upNext3()]) : TRACKS[upNext()];
      $('go').innerHTML = `<span>${up.em}</span><span><b>${up.go || '▶ Play'}</b><small>${up.name}</small></span>`;
      const hat = HATS.find((h) => h.id && h.id === saved.hat);
      const sk = SKIES.find((s) => s.id && s.id === saved.sky);
      const tr = TRAILS.find((s) => s.id && s.id === saved.trail);
      $('mine').innerHTML = `<span class="roll-mine-ball" style="background-image:url(${ballPic(saved.ball, 96)})">${hat ? `<i>${hat.em}</i>` : ''}</span><span><b>🎨 My Ball</b><small>${in3 || saved.coins ? `🪙 ${purse()}` : [tr?.em, sk?.em].filter(Boolean).join(' ') || 'Balls, hats, trails & skies'}</small></span>`;
      const way = wayById(saved.steer);
      $('steer').innerHTML = `<span class="roll-way-em">${way.em}</span><span><b>🎮 ${way.name}</b><small>${saved.help ? '🛟 Helper is on' : 'How to roll'}</small></span>`;
      $('worlds').classList.toggle('r3-tabs', in3);
      if (in3) return renderMenu3();
      $('worlds').innerHTML = (can3 ? '<button class="roll-world r3-back" data-w="11">🧸 3D worlds</button>' : '') + WORLDS.map((w) => {
        const list = TRACKS.filter((t) => t.world === w.n && !t.bonus), got = list.reduce((n, t) => n + medalFor(t, saved.best[t.id]), 0);
        const gems = list.reduce((n, t) => n + (t.gems?.length || 0), 0);
        const tally = gems ? `💎 ${worldGems(w.n)}/${gems}` : `🏅 ${got}/${list.length * 3}`;
        return `<button class="roll-world" aria-pressed="${w.n === world}" data-w="${w.n}">${w.em} ${w.name} <small>${tally}</small></button>`;
      }).join('') + `<button class="roll-world" aria-pressed="${world === 0}" data-w="0">🎲 Surprise</button>`;
      if (world === 0) {
        const today = dayKey(), mine = saved.daily?.date === today ? saved.daily.best : null;
        const sib = board('daily').filter((r) => r.p.id !== kid.id).map((r) => `${esc(r.p.name)} ${fmt(r.t)}`);
        $('tracks').innerHTML = `
          <button class="roll-track roll-daily" data-daily="1">
            <span class="roll-em" style="background:#fff0c2">📅</span>
            <span><b>Track of the Day</b><small>A new track every day, the same for everyone</small>
              ${sib.length ? `<small class="roll-sibs">🏁 ${sib.join(' · ')}</small>` : ''}</span>
            <span class="roll-best">${mine != null ? `Today: ${fmt(mine)}` : ''}</span>
          </button>
          <div class="roll-label">🎲 Make a surprise track</div>
          <div class="roll-levels">${LEVELS.map((l) => `<button class="roll-level" aria-pressed="${l.n === surpriseLevel}" data-level="${l.n}">${l.em} ${l.name}</button>`).join('')}</div>
          <div class="roll-row"><button class="roll-big" data-go="1">🎲 Surprise me!</button></div>
          <p class="roll-sub roll-note">Finish surprise tracks to unlock new skies.</p>`;
      } else {
        const timeBit = (t) => (!saved.best[t.id] && saved.done[t.id] ? '<span class="roll-medal">🛟</span>✓' : saved.best[t.id] ? `<span class="roll-medal">${saved.allStars[t.id] ? '⭐' : ''}${MEDAL[medalFor(t, saved.best[t.id])]}</span>${fmt(saved.best[t.id])}` : '');
        // tracks with gems lead with what's been found: 💎💎💎 and 🎁 (faded until found), the time below
        const finds = (t) => `<span class="roll-finds">${t.gems.map((_, g) => `<i class="${(saved.gems[t.id] || []).includes(g) ? '' : 'roll-dim'}">💎</i>`).join('')}${t.chest ? `<i class="${saved.chests[t.id] ? '' : 'roll-dim'}">🎁</i>` : ''}</span>`;
        $('tracks').innerHTML = `<div class="roll-tracks">${TRACKS.map((t, i) => {
          if (t.world !== world) return '';
          if (!trackOpen(t)) {
            const left = t.need - worldGems(t.world);
            return `<button class="roll-track roll-locked" data-lock-track="${i}">
              <span class="roll-em" style="background:#e9e9f2">🔒</span>
              <span><b>Secret track</b><small>Find ${left} more 💎 in ${WORLDS.find((w) => w.n === t.world)?.name} to open it</small></span>
              <span class="roll-best">💎 ${worldGems(t.world)}/${t.need}</span></button>`;
          }
          return `<button class="roll-track" data-t="${i}">
          <span class="roll-em" style="background:${t.tint}">${t.em}</span>
          <span><b>${t.name}</b><small>${t.about}</small>${boardLine(t.id)}</span>
          <span class="roll-best">${t.gems ? `${finds(t)}<small>${timeBit(t)}</small>` : timeBit(t)}</span></button>`;
        }).join('')}</div>`;
      }
    }
    function renderMenu3() {
      $('worlds').innerHTML = WORLDS3.map((w) => {
        const list = LEVELS3.filter((l) => l.world === w.n), n = list.filter((l) => saved.done[l.id]).length;
        return `<button class="r3-tab" aria-pressed="${w.n === world}" data-w="${w.n}"><span>${w.em}</span><b>${esc(w.name)}</b><small>${n === 6 ? '✅' : `${n}/6`} 💎${gemCount(list)}</small></button>`;
      }).join('') + `<button class="r3-tab" aria-pressed="${world === FAR.n}" data-w="${FAR.n}"><span>${FAR.em}</span><b>Forever</b><small>${saved.far?.date === dayKey() ? `${saved.far.d} m` : 'New today'}</small></button>` + `<button class="r3-tab" aria-pressed="${world === MINE.n}" data-w="${MINE.n}"><span>${MINE.em}</span><b>${MINE.name}</b><small>${myRoads().length ? `${myRoads().length} built` : 'Build one!'}</small></button>` + '<button class="r3-tab r3-old" data-w="1"><span>🟠</span><b>Classic</b><small>More tracks</small></button>';
      if (world === MINE.n) {
        const pic = (r) => { const n = [...r.id].reduce((q, c) => (q * 31 + c.charCodeAt(0)) % 997, 3); return r.theme === 'dream' ? `background-image:url(./roll3-more.webp);background-size:200% auto;background-position:${(n % 2) * 100}% 0` : `background-image:url(./roll3-${r.theme}.webp);background-position:${(n % 3) * 50}% ${n % 2 ? 0 : 100}%`; };
        const one = (r, own) => `<div class="r3-card r3-road"><button class="r3-pic" data-ride="${r.id}" style="${pic(r)}" aria-label="Roll on ${esc(r.name)}">${own ? (shelf3[r.id]?.by === kid.id ? '<u>🎁</u>' : '') : `<u>${esc(personOf(r.by)?.avatar || '')} ${esc(personOf(r.by)?.name || '')}</u>`}<em>▶️</em></button>
          <span class="r3-name">${LOOKS.find((l) => l[0] === r.theme)?.[1] || ''} ${esc(r.name)}</span><span class="r3-bits">${card(r)}</span><button class="r3-edit" data-edit="${r.id}">${own ? '✏️ Change' : '🧩 Make my own'}</button></div>`;
        const theirs = theirRoads();
        $('tracks').innerHTML = `<div class="r3-cards"><button class="r3-card r3-new" data-new="1"><span class="r3-pic r3-minepic"></span><span class="r3-name">🛠️ Build a road</span><span class="r3-rules">Join up jumps, loops and spinners, then roll on it!</span></button>${myRoads().map((r) => one(r, true)).join('')}</div>
          ${theirs.length ? `<div class="roll-label">Friends' roads</div><div class="r3-cards">${theirs.map((r) => one(r, false)).join('')}</div>` : ''}`;
        return;
      }
      if (world === FAR.n) {
        const none = '<p class="roll-sub">Nobody yet. Be the first!</p>';
        $('tracks').innerHTML = `<div class="r3-far"><button class="r3-card" data-far="1" aria-label="Forever Road"><span class="r3-pic r3-farpic"></span><span class="r3-name">How far can you roll today?</span>
            <span class="r3-rules">A new road every day. ❤️❤️❤️ A fall costs a heart, a new world gives one back.</span></button>
          <div class="r3-board"><b>Today</b>${farRowsHtml(farBoard(), none)}</div>
          <div class="r3-board"><b>Best ever</b>${farRowsHtml(farBoard(true), none)}</div></div>`;
        return;
      }
      const w = WORLDS3.find((q) => q.n === world);
      $('tracks').innerHTML = `${w.about ? `<p class="roll-sub r3-about">${w.about}</p>` : ''}<div class="r3-cards">${LEVELS3.map((l, i) => {
        if (l.world !== world) return '';
        const m = medalOf(l), rows = w.safe ? [] : board(l.id), top = rows.some((r) => r.p.id !== kid.id) ? rows[0] : null;
        return `<button class="r3-card" data-3="${i}" aria-label="${esc(l.name)}"><span class="r3-pic" style="${pic3(l)}">${m || saved.done[l.id] ? `<em>${saved.champ[l.id] ? '🏆' : m ? MEDAL[m] : '✅'}</em>` : ''}${top ? `<u>👑 ${esc(top.p.avatar)}</u>` : ''}</span>
          <span class="r3-name"><b>${l.id.slice(-1)}</b> ${esc(l.name)}</span><span class="roll-finds">${[0, 1, 2].map((g) => `<i class="${(saved.gems[l.id] || []).includes(g) ? '' : 'roll-dim'}">💎</i>`).join('')}</span></button>`;
      }).join('')}</div>`;
      if (!saved.seen3) { saved.seen3 = true; keep(); }
    }

    /* ---------- My Ball ---------- */
    let offer = null; // the coin ball they're looking at
    function renderShop() {
      const money = purse(), b = coinBall(offer);
      return `<div class="roll-label">Coin balls <small>🪙 ${money} to spend · find coins in the 3D worlds</small></div>
        <div class="roll-opts r3-balls r3-shop">${COIN_BALLS.map((q) => { const own = saved.bought.includes(q.id); return `<button class="roll-opt r3-ball${own ? '' : q.price <= money ? ' can' : ' cannot'}${q.id === offer ? ' on' : ''}" style="background-image:url(${ballPic(q.id, 96)})" aria-label="${q.name}${own ? '' : `, ${q.price} coins`}" ${own ? `aria-pressed="${saved.ball === q.id}" data-k="ball" data-v="${q.id}"` : `data-offer="${q.id}"`}>${own ? '' : `<small>${q.price}</small>`}</button>`; }).join('')}</div>
        ${b ? `<div class="r3-offer"><img src="${ballPic(b.id, 192)}" alt=""><span><b>${b.name}</b>${b.price <= money ? `<button class="roll-big" data-buy="${b.id}">Get it! 🪙 ${b.price}</button>` : `<small>${b.price - money} more 🪙 to go</small>`}</span></div>` : ''}`;
    }
    function renderDress() {
      const c = counts();
      const item = (key, it, inner, bg = '') => {
        const open = isOpen(it), on = saved[key] === it.id;
        return open
          ? `<button class="roll-opt" style="${bg}" aria-label="${it.name}" aria-pressed="${on}" data-k="${key}" data-v="${it.id}">${inner}</button>`
          : `<button class="roll-opt locked" aria-label="${it.name}, locked" data-lock="${key}:${it.id}"><span>🔒</span><small>${need(it)}</small></button>`;
      };
      const face = (id) => `background-image:url(${ballPic(id, 96)})`;
      $('dress').innerHTML = `${can3 || saved.coins ? renderShop() : ''}
        <div class="roll-label">Ball <small>🏅 ${c.pts} · 💎 ${c.gems} · 🎁 ${c.chests}</small></div>
        <div class="roll-opts r3-balls">${COLORS.map((col) => `<button class="roll-opt r3-ball" style="${face(col)}" aria-label="Ball colour" aria-pressed="${saved.ball === col}" data-k="ball" data-v="${col}"></button>`).join('')}
          ${STYLES.map((s) => (isOpen(s) ? item('ball', s, '', face(s.id)).replace('class="roll-opt"', 'class="roll-opt r3-ball"') : `<button class="roll-opt r3-ball" style="${face(s.id)}" aria-label="${s.name}, locked" data-lock="ball:${s.id}"><small>${need(s)}</small></button>`)).join('')}</div>
        ${hero ? `<div class="roll-label">On top <small>your character, or a hat</small></div>
        <div class="roll-opts"><button class="roll-opt roll-rider" aria-label="My character" aria-pressed="${riding(kid.id)}" data-rider="1">${hero.svg(kid.id)}</button><button class="roll-opt" aria-label="Nobody" aria-pressed="${!riding(kid.id)}" data-rider="0"><span>🚫</span></button></div>` : ''}
        <div class="roll-label">Hat <small>⭐ ${c.stars} · 💎 ${c.gems} · 🎁 ${c.chests}</small></div>
        <div class="roll-opts">${HATS.map((h) => item('hat', h, `<span>${h.em}</span>`)).join('')}</div>
        <div class="roll-label">Trail <small>🏅 ${c.pts} · 💎 ${c.gems} · 🎁 ${c.chests}</small></div>
        <div class="roll-opts">${TRAILS.map((h) => item('trail', h, `<span>${h.em}</span>`)).join('')}</div>
        <div class="roll-label">Sky <small>🎲 ${c.dice} · finish surprise tracks</small></div>
        <div class="roll-opts">${SKIES.map((h) => item('sky', h, `<span>${h.em}</span>`, `background:linear-gradient(${h.top},${h.mid})`)).join('')}</div>`;
    }
    const LISTS = { ball: STYLES, hat: HATS, trail: TRAILS, sky: SKIES };
    $('dress').addEventListener('click', (e) => {
      audio();
      const rd = e.target.closest('[data-rider]');
      if (rd) { saved.rider = rd.dataset.rider === '1'; keep(); renderDress(); say(saved.rider ? 'Hop on!' : 'Just the ball.'); return; }
      const look = e.target.closest('[data-offer]'), buy = e.target.closest('[data-buy]');
      if (look) {
        const q = coinBall((offer = look.dataset.offer)), left = q.price - purse();
        renderDress();
        say(left > 0 ? `${q.name}. ${left} more coins to go!` : `${q.name}, for ${q.price} coins?`);
        return;
      }
      if (buy) {
        const q = coinBall(buy.dataset.buy);
        if (saved.bought.includes(q.id) || q.price > purse()) return;
        saved.bought.push(q.id);
        saved.ball = q.id;
        saved.picked = true;
        offer = null;
        spots = fib(spotCount());
        keep();
        backup();
        if (st) st.snd.play('buy'); else sfx.key();
        renderDress();
        return say(`${q.name}! It's yours!`);
      }
      const lock = e.target.closest('[data-lock]');
      if (lock) {
        const [key, id] = lock.dataset.lock.split(':'), it = LISTS[key].find((q) => q.id === id);
        const left = it.need - counts()[it.by];
        say(`Get ${left} more ${BY_WORDS[it.by]} to unlock ${it.name}!`);
        return;
      }
      const b = e.target.closest('[data-k]');
      if (!b) return;
      saved[b.dataset.k] = b.dataset.v;
      saved.picked = true;
      if (b.dataset.k === 'ball') spots = fib(spotCount());
      keep();
      backup();
      sfx.respawn();
      const it = LISTS[b.dataset.k].find((q) => q.id === b.dataset.v);
      if (it?.need || coinBall(b.dataset.v)) say(`${(it || coinBall(b.dataset.v)).name}!`);
      if (b.dataset.k === 'ball') offer = null;
      renderDress();
    });
    function openDress() { renderDress(); show($('menuScreen'), false); show($('dressScreen'), true); }
    $('mine').onclick = () => { audio(); openDress(); };
    const closeDress = () => { show($('dressScreen'), false); renderMenu(); show($('menuScreen'), true); };
    $('dressBack').onclick = closeDress;
    $('dressDone').onclick = closeDress;
    $('worlds').addEventListener('click', (e) => {
      const b = e.target.closest('[data-w]');
      if (!b) return;
      world = saved.world = +b.dataset.w;
      keep();
      audio();
      renderMenu();
      if (world > 10) say(worldOf3({ world })?.name);
      clearTimeout(peekT);
      peekT = setTimeout(() => state === 'menu' && peek(), 60); // (the menu first: building a level takes a moment)
    });
    $('go').onclick = () => { audio(); if (world === FAR.n) startForever(); else if (world === MINE.n) buildNew(); else if (world > 10) start3(upNext3()); else startTrack(upNext()); };
    $('tracks').addEventListener('click', (e) => {
      audio();
      const b = e.target.closest('[data-t]'), c = e.target.closest('[data-3]');
      if (b) return startTrack(+b.dataset.t);
      if (c) return start3(+c.dataset[3]);
      if (e.target.closest('[data-far]')) return startForever();
      if (e.target.closest('[data-new]')) return buildNew();
      const rd = e.target.closest('[data-ride]'), ed = e.target.closest('[data-edit]');
      if (rd || ed) {
        const id = rd?.dataset.ride || ed.dataset.edit, own = myRoads().find((r) => r.id === id), road = own || theirRoads().find((r) => r.id === id);
        if (!road) return;
        return rd ? rideRoad(road, !!own) : openMaker(own || copyRoad(road));
      }
      const lk = e.target.closest('[data-lock-track]');
      if (lk) {
        const t = TRACKS[+lk.dataset.lockTrack], left = t.need - worldGems(t.world);
        return say(`A secret track! Find ${left} more ${left === 1 ? 'gem' : 'gems'} in ${WORLDS.find((w) => w.n === t.world)?.name} to open it.`);
      }
      if (e.target.closest('[data-daily]')) return startDaily();
      const lv = e.target.closest('[data-level]');
      if (lv) { surpriseLevel = saved.level = +lv.dataset.level; keep(); renderMenu(); return; }
      if (e.target.closest('[data-go]')) startSurprise(false);
    });
    function toMenu() {
      if (bank()) backup();
      state = 'menu';
      for (const n of ['winScreen', 'win3Screen', 'dressScreen', 'helpMe', 'ask3', 'tag3']) show($(n), false);
      show(hud, false); show(hintEl, false);
      const d3 = mode === 'd3' || mode === 'forever';
      world = mode === 'track' || d3 ? track?.def.world || world : 0;
      if (d3) { saved.world = world; keep(); }
      renderMenu();
      show($('menuScreen'), true);
      if (d3) peek();
    }
    $('menu').onclick = RS ? () => { show(hud, false); show(hintEl, false); RS.toMenu(); } : toMenu;
    $('toMenu').onclick = toMenu;
    const again = () => { audio(); mode === 'forever' ? startForever() : mode === 'd3' ? (track.def.made ? rideRoad(built.road, built.mine) : start3(l3)) : mode === 'track' ? startTrack(ti) : mode === 'daily' ? startDaily() : startSurprise(true); };
    $('restart').onclick = again;
    $('again').onclick = again;
    const nextTrack = (i) => { let j = (i + 1) % TRACKS.length; while (!trackOpen(TRACKS[j])) j = (j + 1) % TRACKS.length; return j; };
    $('next').onclick = () => { audio(); mode === 'track' ? startTrack(nextTrack(ti)) : startSurprise(false); };
    $('ghostBtn').onclick = () => {
      const list = ghostChoices();
      if (!list.length) return;
      const at = list.indexOf(saved.ghostPick);
      saved.ghostPick = list[(at + 1) % list.length];
      keep();
      refreshGhosts();
      const one = personOf(saved.ghostPick);
      say(saved.ghostPick === 'off' ? 'No ghosts' : saved.ghostPick === 'all' ? (list.length > 2 ? 'Everyone’s ghosts' : 'Ghost on') : one?.id === kid.id ? 'Your ghost' : one && one === rival?.p ? `Just ${one.name}` : `${one?.name}'s ghost`);
    };

    // The end of a track with gems: which gems and present this run found (and which are new), and what's left.
    function foundWords(def) {
      const id = def.id, had = atStart || { gems: [], chest: false }, all = saved.gems[id] || [];
      const cells = def.gems.map((_, g) => {
        const now = run.gems[g], isNew = now && !had.gems.includes(g), ever = all.includes(g);
        return `<span class="roll-find${ever ? '' : ' roll-dim'}${isNew ? ' roll-new' : ''}">💎${isNew ? '<b>New!</b>' : ''}</span>`;
      });
      if (def.chest) {
        const isNew = run.chest && !had.chest;
        cells.push(`<span class="roll-find${saved.chests[id] ? '' : ' roll-dim'}${isNew ? ' roll-new' : ''}">🎁${isNew ? '<b>New!</b>' : ''}</span>`);
      }
      const gotNow = run.gems.filter(Boolean).length, newGems = def.gems.filter((_, g) => run.gems[g] && !had.gems.includes(g)).length;
      const left = def.gems.length - all.length, chestLeft = def.chest && !saved.chests[id];
      const bits = [];
      if (gotNow) bits.push(`You found ${gotNow === def.gems.length ? `all ${gotNow} gems` : `${gotNow} ${gotNow === 1 ? 'gem' : 'gems'}`}${newGems && newGems < gotNow ? ` (${newGems} new)` : ''}`);
      if (run.chest) bits.push(had.chest ? 'the secret present' : 'the secret present!');
      const say = bits.length ? bits.join(' and ') + (bits.length && !bits.at(-1).endsWith('!') ? '!' : '') : 'Can you find the hidden gems?';
      const hint = left || chestLeft
        ? `<div>Still hidden here: ${left ? `${left} 💎` : ''}${left && chestLeft ? ' and ' : ''}${chestLeft ? 'the 🎁' : ''}. Look off the path!</div>`
        : '<div class="roll-unlock">🌟 You found everything on this track!</div>';
      return { html: `<div class="roll-finds big">${cells.join('')}</div>`, say, hint };
    }
    // Where this run puts you among your friends, and whose time you just beat.
    function boardWords(id, time, old) {
      const rows = board(id), beat = rows.filter((r) => r.p.id !== kid.id && time < r.t && (old == null || old >= r.t)).map((r) => r.p.name);
      const line = beat.length ? ` You beat ${beat.length > 1 ? `${beat.slice(0, -1).join(', ')} and ${beat.at(-1)}` : beat[0]}'s time!` : '';
      if (!rows.some((r) => r.p.id !== kid.id)) return { html: '', say: line };
      const at = rows.findIndex((r) => r.p.id === kid.id), top = rows[0];
      return { say: line, html: `<div class="roll-board">${at === 0 ? '👑 Fastest of everyone!' : `${PLACE[at] || `#${at + 1}`} place · ${esc(top.p.avatar || '')} ${esc(top.p.name)}: ${fmt(top.t)}`}</div>` };
    }
    function win() {
      state = 'won';
      steer.clear();
      const def = track.def, time = Math.round(run.time * 10) / 10;
      const n = run.got.filter(Boolean).length, all = n === run.got.length;
      const before = mode === 'track' && atStart ? atStart.counts : counts();
      if (mode !== 'party') k.won?.();
      let medal = 0, isBest = false, old = null, newBadge = false, words = '';
      if (mode === 'track' && helped) {
        saved.done[def.id] = 1;
        if (all && !saved.allStars[def.id]) { saved.allStars[def.id] = true; newBadge = true; }
      } else if (mode === 'track') {
        saved.done[def.id] = 1;
        old = saved.best[def.id];
        isBest = old == null || time < old;
        if (isBest) {
          saved.best[def.id] = time;
          rec.push(Math.round(run.ball.x * 10), Math.round(run.ball.y * 10), Math.round(run.ball.z * 10));
          saved.ghost[def.id] = rec;
          shareGhost(def.id, time, rec);
        }
        if (all && !saved.allStars[def.id]) { saved.allStars[def.id] = true; newBadge = true; }
        medal = medalFor(def, time);
        k.report?.(kid, 'roll', time, def.id); // this week's challenge
        words = ['', 'Bronze medal!', 'Silver medal!', 'Gold medal!'][medal];
      } else if (mode !== 'party') {
        saved.dice++;
        if (mode === 'daily' && !helped) {
          const today = dayKey();
          old = saved.daily?.date === today ? saved.daily.best : null;
          isBest = old == null || time < old;
          if (isBest) {
            saved.daily = { date: today, best: time };
            rec.push(Math.round(run.ball.x * 10), Math.round(run.ball.y * 10), Math.round(run.ball.z * 10));
            for (const key of Object.keys(saved.ghost)) if (key.startsWith('day-')) delete saved.ghost[key];
            saved.ghost[`day-${today}`] = rec;
            shareGhost(`day-${today}`, time, rec);
          }
        }
      }
      keep();
      backup();
      // The record board: where this run puts you, and whose time you just beat.
      const { html: boardHTML, say: beatWords } = !helped && (mode === 'track' || mode === 'daily') ? boardWords(mode === 'daily' ? 'daily' : def.id, time, old) : { html: '', say: '' };
      const after = counts();
      const unlocked = [...STYLES, ...HATS, ...TRAILS, ...SKIES].filter((it) => it.need && before[it.by] < it.need && after[it.by] >= it.need);
      sfx.win();
      const cols = ['#ff6b4a', '#ffd23f', '#3fa7ff', '#2ec27e', '#ff5fa2', '#8a5cff'];
      for (let i = 0; i < 120; i++)
        confetti.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 80, vy: 120 + Math.random() * 160, a: Math.random() * 6, va: (Math.random() - 0.5) * 8, col: cols[i % 6] });
      if (pt.on) return partyFinish(time, n, unlocked, isBest && old != null);
      show($('helpMe'), false);
      $('winTime').textContent = helped ? '🛟 You did it!' : `${mode === 'track' ? MEDAL[medal] : mode === 'daily' ? '📅' : '🎲'} ${fmt(time)}`;
      $('winStars').textContent = `⭐ ${n} of ${run.got.length} stars`;
      const finds = mode === 'track' && def.gems ? foundWords(def) : null;
      if (finds) {
        // what she found comes first; the time and medal sit underneath
        $('winTime').innerHTML = finds.html;
        $('winStars').innerHTML = `⭐ ${n} of ${run.got.length} stars · ${helped ? '🛟' : `⏱ ${fmt(time)} ${MEDAL[medal]}`}`;
        $('winTargets').innerHTML = finds.hint;
      } else if (mode === 'track' && helped) {
        $('winTargets').innerHTML = '<div>Switch the helper off to go for a medal</div>' + (newBadge ? '<div class="roll-unlock">⭐ Star badge! You got every star.</div>' : '');
      } else if (mode === 'track') {
        $('winTargets').innerHTML = (medal === 3 ? 'Gold medal! 🌟' : `Next medal: ${medal === 2 ? '🥇' : '🥈'} under ${fmt(def.medals[medal === 2 ? 0 : 1])}`) +
          (newBadge ? '<div class="roll-unlock">⭐ Star badge! You got every star.</div>' : saved.allStars[def.id] ? '' : '<div>Get every ⭐ for a star badge</div>');
      } else {
        $('winTargets').textContent = mode === 'daily' ? "Today's track" : surpriseDef.name;
      }
      $('winBest').innerHTML = isBest && old != null ? '<span class="roll-newbest">🏆 New best time!</span>' : old != null && !helped ? `<span class="roll-sub">Best: ${fmt(mode === 'daily' ? saved.daily.best : saved.best[def.id])}</span>` : '';
      $('winBest').innerHTML += boardHTML;
      $('winUnlock').innerHTML = unlocked.map((s) => `<div class="roll-unlock">🎁 New unlocked: ${s.em} ${s.name}!</div>`).join('');
      $('next').textContent = mode === 'track' ? (ti === TRACKS.length - 1 ? 'First track ➜' : 'Next track ➜') : '🎲 New track';
      let line = finds ? `You made it! ${finds.say}` : mode === 'track' ? (isBest && old != null ? `${words} New best time!` : `You made it! ${words}`) : isBest && old != null ? 'New best time!' : 'You made it!';
      line += beatWords;
      if (newBadge) line += ' You got every star!';
      if (unlocked.length) line += ` You unlocked ${unlocked.map((s) => s.name).join(' and ')}!`;
      say(line);
      setTimeout(() => { if (state === 'won' && root.isConnected) { show(hud, false); show($('winScreen'), true); } }, 1100);
    }

    /* ---------- Roll together ---------- */
    // One shared live record, `rollparty`:
    //   { track: { k: 't' (Together track) | 'w' (World track) | 's' (surprise) | 'd' (a level of the 3D worlds) | 'm' (a road somebody built: road, as
    //     text), id | seed }, mode: 'race' | 'stars' | 'cup' | 'far',
    //     players: { kidId: { at, ready, ball, hat, lob, d3 } | null },   who is on the Roll together screen (lob: in the lobby, not in a race;
    //                                                                      d3: this device can roll the 3D levels)
    //     runId, startAt, racers: [kidId],                         the race being rolled (everyone starts at startAt)
    //     late: { kidId: 1 },                                      who joined in later
    //     fair, head: { kidId: s },                                a fair start: who waits how long, so that all get home at about the same time
    //     picks: { kidId: a track, as text }, cup: { races: [tracks, as text], n: which one, pts: { kidId } },    mode 'cup' (roll-party.js)
    //     far: { day, n: the stretch, base: m before it }, lost: { kidId: hearts }, bub: { kidId: number of this fall, or 0 }, save: { kidId: { by, s, c } },
    //                                                              mode 'far': the Forever Road as a team, see there
    //     pos: { kidId: { x, y, z, f, s } }, got: { starIndex: kidId }, done: { kidId: { t, n, h } } }
    // In 3D, pos is { p: [x, y, z, ...] in tenths every 0.15 s since the last time, e: ms since Go at the last of them, g: ms between two
    // messages, a: how far along (0 to 1), c: coins found, m: gems found (1, 2 and 4 added up), f, s }: everybody has all the coins to themselves, so nobody
    // rolls along an empty road behind the others, and the team's total is everybody's together (done: n is the coins, m the gems).
    // Each device runs its own ball and shares where it is about once a second. The other balls are drawn a
    // second or two behind, sliding between those spots, so they move smoothly with few updates (Firebase reads).
    // The balls never bump into each other. Someone counts as here while their updates keep arriving.
    // A race starts by itself once everybody who was picked is here and ready; two or more who are ready can also go without the others,
    // who can join in at any time. A race is over once nobody is rolling: whoever is back in the lobby, or hasn't moved for a while, isn't.
    const PN = 'rollparty', FRESH = 40000, COUNT = 4000, SEND_MS = 900, SHOW_LAG = 1100, PING_MS = 15000, SEND3 = 1400, IDLE = 45000;
    // Once today's allowance is running low (live.pace() in cloud.js), share where you are less often.
    const slow = () => live.pace?.() === 'slow';
    const pt = { on: !!opts.party && !!live, rec: {}, seen: {}, heardAt: {}, movedAt: {}, samples: {}, lastS: {}, looks: {}, way: {}, prog: {}, phase: 'lobby', heard: false, old: null, runId: null, seq: 0, sendAt: 0, drawAt: 0, finishedAt: 0, goAt: 0, lateBy: 0, pick: false, tab: 0, back: '', mine: new Set(), told: new Set() };
    const people = () => [kid, ...others(kid)];
    const person = (id) => people().find((p) => p.id === id);
    const r1 = (v) => Math.round(v * 10) / 10;
    const pmode = () => ({ stars: 'stars', far: 'far' })[pt.rec.mode] || 'race'; // (a cup is made of races)
    const is3 = (ref) => 'dmf'.includes(ref.k), cupOn = () => pt.rec.mode === 'cup', picked = (id) => { try { return JSON.parse(pt.rec.picks?.[id]) || null; } catch { return null; } };
    const has3 = (id) => (id === kid.id ? can3 : pt.rec.players?.[id]?.d3 === true);
    const tref = () => (pmode() === 'far' ? { k: 'f', id: pt.rec.far?.day || dayKey() } : (cupOn() && !pt.rec.cup && picked(kid.id)) || pt.rec.track || (here().every(has3) ? { k: 'd', id: LEVELS3[0].id } : { k: 't', id: TOGETHER_TRACKS[0].id }));
    let lastDef = {}; // (a road that was built, or the Forever Road: laid out once)
    function trackDef(ref) {
      if (ref.k === 'm' || ref.k === 'f') {
        const key = ref.road || ref.id;
        if (lastDef.key !== key) lastDef = { key, def: ref.k === 'f' ? Object.assign(foreverRoad(ref.id, 0), { world: FAR.n }) : Object.assign(madeRoad(JSON.parse(ref.road)), { world: MINE.n }) };
        return lastDef.def;
      }
      if (ref.k === 's') return surprise(ref.seed, ref.level || 2);
      if (ref.k === 'w') return TRACKS.find((t) => t.id === ref.id) || TRACKS[0];
      if (ref.k === 'd') return LEVELS3.find((l) => l.id === ref.id) || LEVELS3[0];
      return TOGETHER_TRACKS.find((t) => t.id === ref.id) || TOGETHER_TRACKS[0];
    }
    /** Only when something changed: a button that is drawn again under a finger loses its tap (and a list its place). */
    const drawn = new WeakMap(), fill = (el, html) => { if (drawn.get(el) !== html) { drawn.set(el, html); el.innerHTML = html; } };
    const fresh = (id) => id === kid.id || Date.now() - (pt.heardAt[id] || 0) < FRESH;
    // Judged on this device's own clock: a changed record from someone counts as hearing from them now.
    function noteHeard(rec) {
      const now = Date.now();
      const ids = new Set([...Object.keys(rec.players || {}), ...Object.keys(rec.pos || {})]);
      for (const id of ids) {
        const v = rec.players?.[id], at = rec.pos?.[id]?.s, sig = JSON.stringify([v?.at, v?.ready, v?.lob, at, rec.done?.[id]?.t]);
        if (pt.movedAt[id]?.s !== at || pt.movedAt[id]?.run !== rec.runId) pt.movedAt[id] = { s: at, run: rec.runId, at: now };
        if (v === null) { delete pt.heardAt[id]; pt.seen[id] = sig; continue; }
        if (pt.seen[id] === sig) continue;
        if (pt.seen[id] !== undefined || Math.abs(now - (v?.at || 0)) < FRESH) pt.heardAt[id] = now;
        pt.seen[id] = sig;
      }
    }
    const here = () => Object.keys(pt.rec.players || {}).filter((id) => pt.rec.players[id] && person(id) && fresh(id));
    const racers = () => [...new Set([...(pt.rec.racers || []), ...Object.keys(pt.rec.late || {})])].filter((id) => person(id));
    /** Is this one rolling right now? Not when they're home, gone, back in the lobby, or put the iPad down. */
    const rolling = (id) => !pt.rec.done?.[id] && fresh(id) && (id === kid.id ? pt.phase !== 'lobby' : pt.rec.players?.[id]?.lob !== true && Date.now() - Math.max(pt.movedAt[id]?.at || 0, (pt.rec.startAt || 0) + (pt.rec.head?.[id] || 0) * 1000) < IDLE);
    const raceGoing = () => !!pt.rec.startAt && Date.now() - pt.rec.startAt < 20 * 60000 && racers().some(rolling);
    const names = (ids) => { const n = ids.map((id) => person(id)?.name || 'someone'); return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0] || ''; };
    const send = (fields) => live.update(PN, fields).catch((e) => console.warn('Roll together', e));
    const meNow = () => ({ at: Date.now(), ball: saved.ball, hat: saved.hat || '', lob: pt.phase === 'lobby', d3: can3, pc: myPace() });

    /* How long everybody takes, for fair starts: learnt from every finish, here and when rolling alone. */
    const parOf = (def) => def.medals?.[0] || (def.made ? (def.par ||= layout(def)[0].P.at(-1).s / 5) : (def.finish || 100) / 5);
    const myPace = () => (saved.pace ||= firstPace(saved.best, (id) => parOf(LEVELS3.find((l) => l.id === id) || TRACKS.find((t) => t.id === id) || {})));
    function learnPace(time, def) { saved.pace = learn(saved.pace, time, parOf(def)); }
    const fairOn = () => pmode() === 'race' && pt.rec.fair !== false;
    const headsFor = (ids, ref) => headStarts(ids, Object.fromEntries(ids.map((id) => [id, id === kid.id ? myPace() : pt.rec.players?.[id]?.pc])), parOf(trackDef(ref)));

    function trackCard(ref, def, attrs) {
      const d3 = is3(ref), road = ref.k === 'm' ? JSON.parse(ref.road) : null;
      if (road) return `<button class="roll-track" ${attrs}><span class="roll-em r3-pic" style="${themePic(def)}"></span><span><b>${esc(road.name)}</b><small>🛠️ ${esc(person(road.by)?.name || kid.name)}</small></span><span class="roll-best r3-made">${card(road)}</span></button>`;
      return `<button class="roll-track" ${attrs}>
        ${d3 ? `<span class="roll-em r3-pic" style="${pic3(def)}"></span>` : `<span class="roll-em" style="background:${def.tint}">${def.em}</span>`}
        <span><b>${esc(def.name)}</b><small>${esc(d3 ? `${worldOf3(def).em} ${worldOf3(def).name}${def.about ? ` · ${def.about}` : ''}` : def.about || (ref.k === 's' ? 'A brand-new surprise track' : ''))}</small></span>
        <span class="roll-best">${d3 ? '3D' : `${def.stars.length} ⭐`}</span></button>`;
    }
    const themePic = (def) => `background-image:url(./roll3-${def.theme}.webp);background-position:0 0`;
    const packRoad = ({ id, by, name, theme, mood, k: hard, pile, list }) => ({ k: 'm', id, road: JSON.stringify({ id, by: by || kid.id, name, theme, mood: mood || '', k: hard, pile, list }) });
    function picker() {
      const enc = (ref) => `data-ref="${encodeURIComponent(JSON.stringify(ref))}"`;
      const card2 = (ref, def) => trackCard(ref, def, enc(ref));
      const w = can3 && WORLDS3.find((q) => q.n === pt.tab), now = tref();
      const tabs = can3 ? `<div class="r3-tabs roll-worlds roll-pick-tabs">${[...WORLDS3, { n: MINE.n, em: '🛠️', name: 'Our roads' }, { n: 0, em: '🟠', name: 'Classic' }].map((q) => `<button class="r3-tab" aria-pressed="${q.n === pt.tab}" data-ptab="${q.n}"><span>${q.em}</span><b>${esc(q.name)}</b></button>`).join('')}</div>` : '';
      if (can3 && pt.tab === MINE.n) {
        const roads = [...myRoads().map((r) => ({ ...r, by: kid.id })), ...theirRoads()].map(packRoad);
        return `${tabs}<div class="roll-pick"><p class="roll-sub r3-about">Roads you built. Yours are all here; somebody else's once they share it.</p>${roads.length ? `<div class="roll-tracks">${roads.map((ref) => card2(ref, trackDef(ref))).join('')}</div>` : '<p class="roll-sub">No roads yet. Build one in Roll Along: My Roads!</p>'}</div>`;
      }
      if (w) return `${tabs}<div class="roll-pick">${w.about ? `<p class="roll-sub r3-about">${esc(w.about)}</p>` : ''}<div class="r3-cards">${LEVELS3.filter((l) => l.world === w.n).map((l) => `<button class="r3-card${now.k === 'd' && now.id === l.id ? ' on' : ''}" ${enc({ k: 'd', id: l.id })}><span class="r3-pic" style="${pic3(l)}"></span><span class="r3-name"><b>${l.id.slice(-1)}</b> ${esc(l.name)}</span></button>`).join('')}</div></div>`;
      return `${tabs}<div class="roll-pick">
        <div class="roll-label">🤝 Together tracks <small>long ones, made for two or more</small></div>
        <div class="roll-tracks">${TOGETHER_TRACKS.map((t) => card2({ k: 't', id: t.id }, t)).join('')}</div>
        ${WORLDS.map((w) => `<div class="roll-label">${w.em} ${esc(w.name)}</div><div class="roll-tracks">${TRACKS.filter((t) => t.world === w.n && !t.bonus).map((t) => card2({ k: 'w', id: t.id }, t)).join('')}</div>`).join('')}
        <div class="roll-label">🎲 Surprise</div>
        <div class="roll-row">${LEVELS.map((l) => `<button class="roll-level" ${enc({ k: 's', seed: 0, level: l.n })}>${l.em} ${l.name}</button>`).join('')}</div>
      </div>`;
    }
    /** Behind the lobby: the 3D level that was picked, or the old sky. */
    function lobbyBack(ref) {
      const key = is3(ref) && can3 ? trackDef(ref).id : 'flat';
      if (!pt.heard || pt.back === key) return;
      pt.back = key;
      if (key === 'flat' || !stage()) return use3(false);
      st.preview(trackDef(ref));
      use3(true);
    }
    /** Who a race is waiting for: { h: here, away: picked but not here, slowOnes: here but not ready, no3: can't roll this one }. */
    function waitingFor() {
      const h = here(), rec = pt.rec;
      return { h, away: people().map((p) => p.id).filter((id) => !h.includes(id)), slowOnes: h.filter((id) => !rec.players[id]?.ready), no3: is3(tref()) || (cupOn() && !rec.cup && h.some((id) => picked(id) && is3(picked(id)))) ? h.filter((id) => !has3(id)) : [] };
    }
    const youName = (ids) => (ids.length === 1 && ids[0] === kid.id ? 'you' : names(ids));
    function renderLobby() {
      const rec = pt.rec, ref = tref(), def = trackDef(ref), d3 = is3(ref), m = rec.mode || 'race', cup = cupOn() ? rec.cup : null, mine = rec.players?.[kid.id], { h, away, slowOnes, no3 } = waitingFor(), going = raceGoing();
      lobbyBack(ref);
      const chips = [...h, ...away].map((id) => {
        const p = person(id), gone = away.includes(id), ready = !gone && rec.players[id]?.ready;
        return `<span class="roll-chip${ready ? ' on' : ''}${gone ? ' away' : ''}" style="--kid:${esc(p.color || '#8b5cf6')}">${esc(p.avatar)} ${esc(p.name)} <b>${gone ? '💤' : going && racers().includes(id) && rolling(id) ? '🏁' : ready ? '✅' : '⏳'}</b></span>`;
      }).join('');
      const canJoin = going && (!d3 || can3), ready3 = h.filter((id) => rec.players[id]?.ready && !no3.includes(id)), left = [...slowOnes, ...away];
      const status = going
        ? `${esc(names(racers().filter(rolling)))} ${racers().filter(rolling).length > 1 ? 'are' : 'is'} rolling right now. ${canJoin ? 'Join in!' : ''}`
        : no3.length
          ? no3.includes(kid.id) ? "This iPad can't show the 3D levels. Pick a Classic track." : `${esc(names(no3))} can't roll the 3D levels yet. Close the Game Room there and open it again, or pick a Classic track.`
          : h.length < 2
            ? `Waiting for ${others(kid).length ? esc(names(away)) : 'a friend'}…`
            : slowOnes.length
              ? slowOnes.length === h.length && !away.length ? 'Everybody tap Ready!' : `Waiting for ${esc(youName(slowOnes))} to tap Ready${away.length ? `, and for ${esc(names(away))} to come in` : ''}`
              : away.length ? `Waiting for ${esc(names(away))} to come in…` : 'Everyone is ready!';
      fill($('lobby'), `
        <div class="roll-chips">${chips}</div>
        <p class="roll-sub">${status}</p>
        ${cup ? cupLobby(cup) : `<div class="roll-levels roll-modes">${Object.entries(MODES2).map(([id, [em, name]]) => `<button class="roll-level" aria-pressed="${m === id}" data-pm="${id}">${id === 'stars' && !d3 ? '⭐ Star hunt' : `${em} ${name}`}</button>`).join('')}</div>
        <p class="roll-sub roll-note">${m === 'stars' && !d3 ? 'Find the stars as a team. A star one of you grabs is gone for everyone!' : MODES2[m]?.[2] || ''}</p>
        ${m === 'far' ? (saved.team ? `<p class="roll-sub">🛣️ Your best together: <b>${saved.team} m</b></p>` : '') : m === 'cup' ? cupPicks(h) : `${trackCard(ref, def, 'data-pick="1" aria-expanded="' + pt.pick + '"')}
        <p class="roll-sub roll-note">${pt.pick ? 'Pick a track for everyone:' : 'Tap the track to pick a different one'}</p>`}
        ${pt.pick && m !== 'far' ? picker() : ''}`}
        ${m === 'race' || m === 'cup' ? `<button class="roll-level roll-fair" aria-pressed="${fairOn()}" data-fair="1">⚖️ Fair start: ${fairOn() ? 'on' : 'off'}<small>${fairOn() ? fairWords(h, ref, m === 'cup' && !cup) : 'Everybody starts at the same time'}</small></button>` : ''}
        <div class="roll-row roll-stay">${going
    ? `<button class="roll-big" data-join="1" ${canJoin ? '' : 'disabled'}>🏃 Join in now!</button>`
    : `<button class="roll-big${mine?.ready ? ' ghost' : ''}" data-ready="1" ${no3.includes(kid.id) ? 'disabled' : ''}>${mine?.ready ? '✋ Not ready yet' : "👍 I'm ready!"}</button>
          ${mine?.ready && ready3.length > 1 && left.length ? `<button class="roll-big ghost" data-without="1">▶️ Start without ${esc(names(left))}</button>` : ''}`}</div>
        ${d3 && can3 && !worldOf3(def).safe ? `<button class="roll-level roll-mehelp" aria-pressed="${!!saved.help}" data-mehelp="1">🛟 Helper for me: ${saved.help ? 'on' : 'off'}</button>` : ''}`);
    }
    const MODES2 = {
      race: ['🏁', 'Race', 'Everyone rolls the same track. First to the finish wins!'], stars: ['🪙', 'Coin hunt', "Everybody's coins go in one big pile. How many can you find together?"],
      cup: ['🏆', 'Cup', 'Everybody picks a race. Points for each one, and a winner at the end!'], far: ['🌈', 'Forever Road', 'How far can you get as a team? You share the hearts. If somebody falls, tap to save them!'],
    };
    /** "Leo goes first, Ana 12 seconds later" */
    function fairWords(h, ref, any) {
      if (h.length < 2) return 'Whoever takes longer goes first';
      const q = headsFor(h, ref), l = [...h].sort((a, b) => q[a] - q[b]), first = l.filter((id) => !q[id]);
      if (first.length === h.length) return h.some((id) => !(id === kid.id ? myPace() : pt.rec.players?.[id]?.pc)) ? 'It learns how fast you are as you play' : 'You are all about as fast!';
      return any ? `${esc(names(first))} will go first` : `${esc(names(first))} first, ${l.filter((id) => q[id]).map((id) => `${esc(person(id).name)} ${q[id]} s later`).join(', ')}`;
    }
    const raceName = (ref) => (ref.k === 's' ? '🎲 Surprise' : `${ref.k === 'd' ? worldOf3(trackDef(ref)).em : trackDef(ref).em || '🛠️'} ${esc(ref.k === 'm' ? JSON.parse(ref.road).name : trackDef(ref).name)}`);
    function cupPicks(h) {
      const q = picked(kid.id);
      return `<div class="cup-picks">${h.map((id) => `<span style="--kid:${esc(person(id).color || '#8b5cf6')}">${esc(person(id).avatar)} ${picked(id) ? raceName(picked(id)) : '🎲 surprise'}</span>`).join('')}</div>
        ${q ? trackCard(q, trackDef(q), 'data-pick="1"') : `<button class="roll-track" data-pick="1"><span class="roll-em" style="background:#fff4c7">🏆</span><span><b>Pick your race</b><small>or leave it to luck</small></span><span class="roll-best">➜</span></button>`}
        ${pt.pick ? '<p class="roll-sub roll-note">Pick your race for the cup:</p>' : ''}`;
    }
    const scoresHtml = (pts, plus = {}) => `<div class="cup-scores">${standings(Object.keys(pts).filter(person), pts).map((q) => `<span style="--kid:${esc(person(q.id).color || '#8b5cf6')}">${esc(person(q.id).avatar)} <b>${q.pts}</b>${plus[q.id] ? `<i>+${plus[q.id]}</i>` : ''}</span>`).join('')}</div>`;
    const cupLobby = (cup) => `<h3 class="cup-head">🏆 Race ${cup.n + 1} of ${cup.races.length}</h3><ol class="cup-races">${cup.races.map((r, i) => `<li class="${i < cup.n ? 'past' : i === cup.n ? 'on' : ''}">${i < cup.n ? '✅ ' : ''}${raceName(JSON.parse(r))}</li>`).join('')}</ol>${scoresHtml(cup.pts || {})}<button class="roll-linkbtn" data-stopcup="1">Stop the cup</button>`;
    function goLobby() {
      pt.phase = 'lobby';
      state = 'menu';
      pt.samples = {}; pt.lastS = {}; pt.way = {}; pt.back = '';
      steer.clear();
      for (const n of ['menuScreen', 'winScreen', 'win3Screen', 'dressScreen', 'partyEnd', 'race', 'count', 'helpMe', 'ask3', 'rescue']) show($(n), false);
      show(hud, false); show(hintEl, false);
      show($('lobbyScreen'), true);
      renderLobby();
    }
    // Everyone who was picked is here and ready: the first of them (by id, so only one device does it) starts the race.
    function maybeStart() {
      if (pt.phase !== 'lobby' || raceGoing()) return;
      const { h, away, slowOnes, no3 } = waitingFor();
      if (h.length < 2 || away.length || slowOnes.length || no3.length || h.sort()[0] !== kid.id) return;
      startFor(h);
    }
    function startFor(ids) {
      const rec = pt.rec, all3 = ids.every(has3), luck = (q) => (q.k === 's' && !q.seed ? { ...q, seed: Math.floor(Math.random() * 1e9) + 1 } : q), players = {};
      const pool = all3 ? LEVELS3.filter((l) => !worldOf3(l).safe).map((l) => ({ k: 'd', id: l.id })) : TOGETHER_TRACKS.map((t) => ({ k: 't', id: t.id }));
      const cup = cupOn() ? rec.cup || { n: 0, pts: Object.fromEntries(ids.map((id) => [id, 0])), races: cupRaces(Object.fromEntries(ids.map((id) => [id, picked(id)])), ids, pool, Date.now()).map((q) => JSON.stringify(luck(q))) } : null;
      const ref = cup ? JSON.parse(cup.races[cup.n]) : luck(tref()), far1 = pmode() === 'far';
      for (const [id, v] of Object.entries(rec.players || {})) if (v) players[id] = { ...v, ready: false, lob: !ids.includes(id) };
      live.reset(PN, {
        track: far1 ? rec.track || null : ref, mode: rec.mode || 'race', fair: rec.fair !== false, picks: rec.picks || {}, players, runId: `${Date.now()}-${kid.id}`, startAt: Date.now() + COUNT, racers: [...ids].sort(), late: {}, pos: {}, got: {}, done: {},
        ...(cup ? { cup } : {}), ...(fairOn() ? { head: headsFor(ids, ref) } : {}), ...(far1 ? { far: { day: dayKey(), n: 0, base: 0 }, lost: {}, bub: {}, save: {} } : {}),
      }).catch((e) => console.warn(e));
    }
    /** Off we go, with everybody else or (late) after them. */
    function startRace(late = false) {
      const r = pt.rec, ref = tref(), def = trackDef(ref), d3 = is3(ref), now = Date.now(), team = pmode() === 'far', head = late ? 0 : r.head?.[kid.id] || 0;
      if (d3 && !stage()) { send({ players: { [kid.id]: { ...meNow(), ready: false } } }); return renderLobby(); }
      pt.runId = r.runId;
      pt.phase = 'count';
      pt.goAt = (late ? now + COUNT : Math.min(r.startAt, now + COUNT)) + head * 1000;
      pt.head = head; pt.passed = 0;
      pt.lateBy = late ? Math.max(0, pt.goAt - r.startAt) : 0;
      pt.samples = {}; pt.lastS = {}; pt.way = {}; pt.prog = {}; pt.mine = new Set(); pt.told = new Set(); pt.seq = r.pos?.[kid.id]?.s || 0; pt.sendAt = 0; pt.finishedAt = 0; pt.back = ''; pt.last = null; pt.rec3 = []; pt.recT = 0;
      if (late) send({ late: { [kid.id]: 1 }, players: { [kid.id]: { ...meNow(), ready: false } } });
      ghosts = [];
      if (team) {
        far = { team: true, day: r.far.day, n: r.far.n, base: r.far.base, max: 0, hearts: 9, coins: 0, help: !!saved.help, out: 0, in: 0, was: 0, wasAll: 0, past: new Set(), bub: 0, seq: 0, lost: 0, saves: 0, full: 0, seen: {}, top: 0 };
        stretch();
        pt.f0 = st.track.main.at(run.s);
        show($('way3'), false);
        helped = false;
        showHint();
        steer.clear();
      } else if (d3) {
        const safe = !!worldOf3(def).safe;
        l3 = LEVELS3.indexOf(def);
        atStart = { counts: counts(), gems: [...(saved.gems[def.id] || [])], done: !!saved.done[def.id] };
        begin3('d3', def, !!saved.help || safe);
        helped = !!saved.help && !safe;
        pt.total = st.track.coins.length;
        pt.f0 = st.track.main.at(run.s);
        showHint();
        steer.clear();
        show($('way3'), false);
      } else {
        if (ref.k === 'w' && pmode() === 'race') { ti = TRACKS.indexOf(def); mode = 'track'; } else mode = 'party';
        begin(def);
        pt.total = def.stars.length;
      }
      state = 'count';
      for (const id of racers()) if (id !== kid.id) meet(id);
      applyGot();
      for (const n of ['lobbyScreen', 'partyEnd', 'ghostBtn', 'restart', 'menu']) show($(n), false);
      show($('race'), true);
      $('race').innerHTML = '';
      fill($('count'), '');
      show($('count'), true);
      if (d3) $('gems').classList.toggle('hidden', !!def.made && !team);
      const ahead = racers().filter((id) => (r.head?.[id] || 0) < head);
      pt.ahead = head ? `🐢 ${esc(names(ahead))} ${ahead.length > 1 ? 'go' : 'goes'} first` : '';
      say(team ? `The Forever Road, together! You have ${teamHearts()} hearts. If somebody falls, tap to save them!` : head ? `${def.name}. ${names(ahead)} ${ahead.length > 1 ? 'go' : 'goes'} first. You go in ${head} seconds!` : late ? `${def.name}. Catch up!` : pmode() === 'race' ? `${def.name}. Get ready to race!` : `${def.name}. Find the ${d3 ? 'coins' : 'stars'} together!`);
    }
    /** Somebody else in this race: how their ball looks, and where it starts. */
    function meet(id) {
      const look = pt.rec.players?.[id] || {}, c = track.def.checks?.[0];
      pt.looks[id] = { ball: look.ball || COLORS[1], hat: look.hat || '' };
      if (track.d3) pt.way[id] = { pts: [], off: null, lag: SEND3 + 350 };
      else pt.samples[id] = [{ at: performance.now(), x: c[0], y: c[1], z: run.ball.z, f: 0 }];
    }

    /* The others on a 3D level: every message brings the way they went since the one before, and it is played back a moment later. */
    function heard3(id, q) {
      const w = pt.way[id], now = performance.now(), n = q.p.length / 3, off = now - q.e;
      w.off = w.off == null ? off : Math.min(w.off + 15, off); // (the quickest message tells best when they set off)
      w.lag = (q.g || SEND3) + 350;
      for (let i = 0; i < n; i++) {
        const t = q.e - (n - 1 - i) * 150;
        if (w.pts.length && t <= w.pts.at(-1).t) continue;
        w.pts.push({ t, x: q.p[i * 3] / 10, y: q.p[i * 3 + 1] / 10, z: q.p[i * 3 + 2] / 10, f: i === n - 1 ? q.f : 0 });
      }
      if (w.pts.length > 80) w.pts.splice(0, w.pts.length - 80);
    }
    /** Where the other balls are now: [{ id, x, y, z, color, near, f }] (near: so close to mine that it is drawn see-through). */
    function matesNow() {
      const out = [], b = run?.ball, f = pt.f0;
      if (!b || pt.phase === 'lobby') return out;
      Object.entries(pt.way).forEach(([id, w], n) => {
        let p = null, t = w.off == null ? -1 : performance.now() - w.off - w.lag;
        const P = w.pts;
        if (P.length) {
          let i = P.length - 1;
          while (i > 0 && P[i].t > t) i--;
          const a = P[i], c = P[i + 1], u = c ? Math.max(0, Math.min(1, (t - a.t) / Math.min(150, c.t - a.t))) : 0, far = c && Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z) > 5;
          p = c && !far ? { x: a.x + (c.x - a.x) * u, y: a.y + (c.y - a.y) * u, z: a.z + (c.z - a.z) * u, f: a.f } : { ...a };
        } else if (rolling(id) || pt.phase === 'count') p = { x: f.x + f.nx * R, y: f.y + f.ny * R, z: f.z + f.nz * R, f: 0 };
        if (!p) return;
        // (at the start they stand side by side)
        const k = Math.max(0, 1 - Math.max(0, t) / 1500) * (1 + (n >> 1)) * (n % 2 ? -1.15 : 1.15);
        p.x += f.rx * k; p.y += f.ry * k; p.z += f.rz * k;
        out.push({ id, ...p, color: ballTint(pt.looks[id]?.ball || COLORS[1]), near: Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) < R * 2 });
      });
      return out;
    }
    function drawMate(m) {
      if (pt.rec.bub?.[m.id] && mode === 'forever') { const [x, y, w] = st.spot(m.x, m.y, m.z); if (w > 0.5 && w < 60) { ctx.font = `${Math.round(st.d.scale(w) * R * 4)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🫧', x, y); } }
      const [x, y, w] = st.spot(m.x, m.y, m.z), p = person(m.id);
      if (!p || w < 0.5 || w > 60) return;
      const r = st.d.scale(w) * R, on = riding(m.id);
      ctx.globalAlpha = m.f ? 0.4 : m.near ? 0.55 : 1;
      if (r > 4) topOf(m.id, pt.looks[m.id]?.hat, x, y - r * 0.86, r, 0);
      ctx.globalAlpha = 1;
      nameTag(x, y - r * (on ? 3.7 : 2.6), Math.max(13, Math.min(22, r * 1.8)), `${p.avatar} ${p.name}`, m.f ? 0.4 : 0.92);
    }
    /** Star hunt: a star this device grabbed, for the others to hear of. */
    function partyStar() {
      if (pmode() !== 'stars' || pt.phase !== 'race') return;
      const got = {};
      run.got.forEach((g, i) => { if (g && !pt.mine.has(i) && !pt.rec.got?.[i]) { pt.mine.add(i); got[i] = kid.id; } });
      if (Object.keys(got).length) send({ got });
    }
    // Stars the others grabbed disappear here too.
    function applyGot() {
      if (pmode() !== 'stars' || !run || track.d3 || pt.phase === 'lobby') return;
      for (const [i, who] of Object.entries(pt.rec.got || {})) {
        if (run.got[i]) continue;
        run.got[i] = true;
        if (who !== kid.id && !pt.told.has(i)) { pt.told.add(i); tone(1320, 0.08, 'triangle', 0.06); }
      }
      updateHud();
    }
    /** Coin hunt: how many coins somebody has, and the gems the team has. */
    const gemBits = () => run.gems.reduce((n, g, i) => n + (g ? 1 << i : 0), 0);
    const coinsOf = (id) => (id === kid.id && track?.d3 ? run.nCoins : pt.rec.done?.[id]?.n ?? pt.rec.pos?.[id]?.c ?? 0);
    const teamCoins = () => racers().reduce((n, id) => n + coinsOf(id), 0);
    const teamGems = () => { const m = racers().reduce((n, id) => n | (id === kid.id && track?.d3 ? gemBits() : pt.rec.done?.[id]?.m ?? pt.rec.pos?.[id]?.m ?? 0), 0); return (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1); };
    function otherAt(id) {
      const S = pt.samples[id];
      if (!S?.length) return null;
      // Drawn a little behind, so there's always a next spot to slide to: further behind if their updates
      // come less often (a device that's sharing less often).
      const gap = S.length > 1 ? S.at(-1).at - S.at(-2).at : 0;
      const t = performance.now() - Math.max(SHOW_LAG, Math.min(3000, gap * 1.2));
      if (t <= S[0].at) return S[0];
      for (let i = S.length - 1; i >= 0; i--) {
        if (S[i].at <= t) {
          const a = S[i], b = S[i + 1];
          if (!b) return a;
          const u = (t - a.at) / (b.at - a.at || 1);
          return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u, f: b.f };
        }
      }
      return S.at(-1);
    }
    function drawOther(id, q) {
      const look = pt.looks[id] || {}, p = person(id);
      drawBall(q.x, q.y, q.z, { style: look.ball, hat: look.hat, rider: id, alpha: q.f ? 0.3 : 0.9 });
      drawLabel(q, p, q.f ? 0.4 : 0.92);
    }
    // A name tag floating above a ball: someone rolling with you, or a friend's ghost.
    function drawLabel(q, p, alpha, pre = '') {
      const c = toCam(q.x, q.y, q.z + R * 3.2);
      if (c[2] < 0.5 || !p) return;
      const [sx, sy] = scr(c);
      nameTag(sx, sy, Math.max(13, Math.min(22, (0.9 * F) / c[2])), `${pre}${p.avatar} ${p.name}`, alpha);
    }
    function nameTag(sx, sy, fs, label, alpha) {
      ctx.font = `800 ${Math.round(fs)}px system-ui, sans-serif`;
      const w = ctx.measureText(label).width + fs;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.roundRect?.(sx - w / 2, sy - fs * 1.4, w, fs * 1.5, fs * 0.75); ctx.fill();
      ctx.fillStyle = '#1d2142'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, sx, sy - fs * 0.65);
      ctx.globalAlpha = 1;
    }
    function drawRaceBar() {
      const d3 = track.d3, len = d3 ? st.track.finish : track.def.finish || 1;
      if (d3 && run.road === 0) pt.prog[kid.id] = run.s / len;
      const spot = (id) => (pt.rec.done?.[id] ? 1 : d3 ? pt.prog[id] || 0 : (id === kid.id ? run.ball.y : otherAt(id)?.y ?? 0) / len);
      const marks = racers().map((id) => {
        const p = person(id), at = Math.max(0, Math.min(1, spot(id)));
        return `<i style="left:${(at * 100).toFixed(1)}%;${id === kid.id ? 'z-index:2;font-size:30px' : ''}" title="${esc(p.name)}">${esc(p.avatar)}</i>`;
      }).join('');
      const team = pmode() !== 'stars' ? '' : d3 ? `<span class="roll-team">🪙 Team: ${teamCoins()} of ${pt.total * racers().length} · 💎 ${teamGems()} of 3</span>` : `<span class="roll-team">⭐ Team: ${run.got.filter(Boolean).length} of ${run.got.length}</span>`;
      fill($('race'), `<div class="roll-bar">${marks}<b>🏁</b></div>${team}`);
    }
    /** Tells the others where this ball is (and what it found), if it moved. */
    function share(now) {
      const b = run.ball, d3 = track.d3, every = d3 ? (slow() ? SEND3 * 2 : SEND3) : slow() ? 2000 : SEND_MS;
      if (now - pt.sendAt < every) return;
      const moved = !pt.last || Math.hypot(b.x - pt.last[0], b.y - pt.last[1], b.z - pt.last[2]) > 0.15;
      if (!moved) { pt.rec3 = pt.rec3.slice(-3); return; }
      pt.sendAt = now;
      pt.last = [b.x, b.y, b.z];
      const f = b.falling || run.wait > 0 || run.float ? 1 : 0;
      send({ pos: { [kid.id]: d3 ? { p: pt.rec3.length ? pt.rec3 : [b.x, b.y, b.z].map((v) => Math.round(v * 10)), e: Math.round(performance.now() - pt.t0), g: every, a: Math.round((run.s / st.track.finish) * 1000) / 1000, c: run.nCoins, m: gemBits(), f, s: ++pt.seq, ...(mode === 'forever' ? { n: far.n } : {}) } : { x: r1(b.x), y: r1(b.y), z: r1(b.z), f, s: ++pt.seq } } });
      if (d3) pt.rec3 = [];
    }
    let pastMs = 0;
    function partyTick() {
      if (pt.phase === 'lobby') return;
      const now = Date.now(), ms = Math.min(250, now - pastMs);
      pastMs = now;
      if (pt.phase === 'count') {
        const left = pt.goAt - now;
        fill($('count'), left > COUNT ? `<div class="roll-after"><small>${pt.ahead}</small>${Math.ceil(left / 1000)}</div>` : left > 0 ? String(Math.ceil(left / 1000)) : 'GO!');
        if (left <= 0) {
          pt.phase = 'race';
          pt.t0 = performance.now();
          show($('ask3'), false);
          state = 'play';
          run.started = true;
          sfx.boost();
          say('Go!');
          setTimeout(() => show($('count'), false), 700);
        }
      }
      if (pt.phase === 'race' && state === 'play') {
        pt.recT += ms;
        while (pt.recT >= 150) { pt.recT -= 150; if (track.d3) { pt.rec3.push(Math.round(run.ball.x * 10), Math.round(run.ball.y * 10), Math.round(run.ball.z * 10)); if (pt.rec3.length > 60) pt.rec3.splice(0, 3); } }
        share(now);
      }
      if (now - pt.drawAt > 250 && pt.phase !== 'done') { pt.drawAt = now; drawRaceBar(); }
      if (pt.phase === 'done' && now - pt.drawAt > 1000) { pt.drawAt = now; renderResults(); }
    }
    /** Over the line: the others hear it at once. */
    function partyHome(time) {
      const b = run.ball, spot = track.d3 ? { p: [...pt.rec3, ...[b.x, b.y, b.z].map((v) => Math.round(v * 10))], e: Math.round(performance.now() - pt.t0), g: SEND3, a: 1, c: run.nCoins, m: gemBits(), f: 0, s: ++pt.seq } : { x: r1(b.x), y: r1(b.y), z: r1(b.z), f: 0, s: ++pt.seq };
      pt.phase = 'done';
      pt.finishedAt = Date.now();
      pt.first = !Object.keys(pt.rec.done || {}).some((id) => id !== kid.id);
      send({
        done: { [kid.id]: { t: Math.round(time * 10 + pt.lateBy / 100) / 10, w: Math.round(time * 10 + pt.lateBy / 100) / 10 + (pt.head || 0), n: track.d3 ? run.nCoins : pt.mine.size, ...(track.d3 ? { m: gemBits() } : {}), ...(helped ? { h: 1 } : {}) } },
        pos: { [kid.id]: spot },
        players: { [kid.id]: { ...meNow(), ready: false } },
      });
    }
    function partyWords(unlocked, newBest) {
      let line = pmode() === 'race' ? (pt.first ? 'You finished first!' : 'You made it!') : 'You made it to the finish!';
      if (newBest) line += ' New best time!';
      if (unlocked.length) line += ` You unlocked ${unlocked.map((s) => s.name).join(' and ')}!`;
      say(line);
    }
    function showResults() {
      if (pt.phase !== 'done' || !root.isConnected) return;
      show(hud, false); show($('race'), false); show(hintEl, false);
      show($('partyEnd'), true);
      renderResults();
    }
    /** In 3D: through the blocks, and now everything is counted. */
    function partyOver() {
      if (pt.phase !== 'done') return;
      const T = track.def.made ? tallyMade() : tally3();
      partyWords(T.unlocked, T.isBest && T.old != null);
      pt.brought = `${T.medal ? `${MEDAL[T.medal]} ` : ''}🪙 +${T.total}`;
      showResults();
    }
    function tallyMade() { const total = coins3(); learnPace(run.time, track.def); bank(); keep(); backup(); return { unlocked: [], isBest: false, old: null, medal: 0, total }; }
    function partyFinish(time, n, unlocked, newBest) {
      learnPace(time, track.def); keep();
      partyHome(time);
      partyWords(unlocked, newBest);
      setTimeout(showResults, 1100);
    }
    function renderResults() {
      if (pmode() === 'far') return farResults();
      const r = pt.rec, list = racers(), done = r.done || {}, got = r.got || {};
      const finished = list.filter((id) => done[id]).sort((a, b) => (done[a].w ?? done[a].t) - (done[b].w ?? done[b].t));
      const still = list.filter((id) => !done[id]);
      const starsOf = (id) => (d3 ? coinsOf(id) : Object.values(got).filter((w) => w === id).length);
      const d3 = is3(tref()), total = pt.total * (d3 ? list.length : 1), team = d3 ? teamCoins() : Object.keys(got).length, em = d3 ? '🪙' : '⭐';
      const M = ['🥇', '🥈', '🥉'], won = racePoints(list, done, (id) => (d3 ? coinsOf(id) : done[id]?.n || 0)), cup = cupOn() ? r.cup : null;
      const row = (id, i) => {
        const p = person(id);
        return `<div class="roll-res-row" style="--kid:${esc(p.color || '#8b5cf6')}"><span class="roll-res-medal">${pmode() === 'race' ? M[i] || '🏅' : '🏁'}</span>
          <b>${esc(p.avatar)} ${esc(p.name)}</b><span>${done[id].h ? '🛟 ' : ''}${fmt(done[id].t)}${r.head?.[id] ? ` <small>🐢 +${r.head[id]}s</small>` : ''}</span>${cupOn() ? `<span class="cup-plus">+${won[id].pts}${won[id].star ? ' 🪙' : ''}</span>` : ''}${pmode() === 'stars' ? `<span>${em} ${starsOf(id)}</span>` : ''}</div>`;
      };
      const waitingRow = (id) => {
        const p = person(id);
        return `<div class="roll-res-row dim"><span class="roll-res-medal">${rolling(id) ? '🟠' : '👋'}</span><b>${esc(p.avatar)} ${esc(p.name)}</b><span>${rolling(id) ? 'still rolling…' : 'stopped'}</span>${pmode() === 'stars' ? `<span>${em} ${starsOf(id)}</span>` : ''}</div>`;
      };
      const head = pmode() === 'race'
        ? `<h2>${finished.length ? `🏆 ${esc(person(finished[0]).name)} wins!` : 'Race!'}</h2>`
        : `<h2>${team >= total ? (d3 ? '🌟 Every coin!' : '🌟 Every star!') : team >= (total * (d3 ? 0.5 : 2 / 3)) ? '🥈 Great teamwork!' : '🥉 Nice teamwork!'}</h2>
           <div class="roll-result">${em} ${team} of ${total}</div><p class="roll-sub">${d3 ? `coins found together · 💎 ${teamGems()} of 3` : 'stars found together'}</p>`;
      const allIn = !still.some(rolling);
      // never cut off someone still rolling (unless it's been ages: they may have wandered off)
      const canAgain = allIn || Date.now() - pt.finishedAt > 180000;
      const next = tref().k === 'd' && !cup ? LEVELS3[next3(LEVELS3.indexOf(trackDef(tref())))] : null;
      if (cup) {
        const last = cup.n >= cup.races.length - 1, pts = cupNow(), plus = Object.fromEntries(list.map((id) => [id, won[id].pts]));
        if (last && canAgain) return podium(pts);
        return fill($('partyRes'), `${head}
          <div class="roll-res">${finished.map(row).join('')}${still.map(waitingRow).join('')}</div>
          <p class="roll-sub">🏆 Race ${cup.n + 1} of ${cup.races.length}${Object.values(won).some((w) => w.star) ? ' · 🪙 one more point for the most coins' : ''}</p>${scoresHtml(pts, plus)}
          <div class="roll-row roll-stay"><button class="roll-big" data-again="${last ? 'wait' : 'cup'}" ${canAgain && !last ? '' : 'disabled'}>${canAgain ? `Next race ➜ <small>${raceName(JSON.parse(cup.races[cup.n + 1] || cup.races[0]))}</small>` : '⏳ Waiting for everyone…'}</button><a class="roll-big ghost" href="${backHref}">🚪 Leave</a></div>`);
      }
      fill($('partyRes'), `${head}
        ${d3 && pt.brought ? `<p class="roll-sub">For you: ${pt.brought}</p>` : ''}
        <div class="roll-res">${finished.map(row).join('')}${still.map(waitingRow).join('')}</div>
        <div class="roll-row roll-stay">
          <button class="roll-big${next && canAgain ? ' ghost' : ''}" data-again="1" ${canAgain ? '' : 'disabled'}>${canAgain ? '🔁 Play again' : '⏳ Waiting for everyone…'}</button>
          ${next && canAgain ? `<button class="roll-big r3-next" data-again="next"><span class="r3-pic" style="${pic3(next)}"></span><span>Next ➜<small>${esc(next.name)}</small></span></button>` : ''}
          <a class="roll-big ghost" href="${backHref}">🚪 Leave</a>
        </div>`);
    }

    /** Everybody's points, with the race that is being finished. */
    function cupNow() {
      const r = pt.rec, d3 = is3(tref()), w = racePoints(racers(), r.done || {}, (id) => (d3 ? coinsOf(id) : r.done?.[id]?.n || 0)), pts = { ...(r.cup?.pts || {}) };
      for (const id of racers()) pts[id] = (pts[id] || 0) + w[id].pts;
      return pts;
    }
    function podium(pts) {
      const all = standings(Object.keys(pts).filter(person), pts), top = all.filter((q) => q.place === 0), three = [all[1], all[0], all[2]].filter(Boolean);
      fill($('partyRes'), `<h2>🏆 ${esc(names(top.map((q) => q.id)))} ${top.length > 1 ? 'win' : 'wins'} the cup!</h2>
        <div class="cup-podium">${three.map((q) => `<div class="p${q.place}" style="--kid:${esc(person(q.id).color || '#8b5cf6')}"><span>${esc(person(q.id).avatar)}</span><b>${esc(person(q.id).name)}</b><i>${['🥇', '🥈', '🥉'][q.place] || '🏅'}<small>${q.pts}</small></i></div>`).join('')}</div>
        ${all.length > 3 ? scoresHtml(Object.fromEntries(all.slice(3).map((q) => [q.id, q.pts]))) : ''}
        <p class="roll-sub">🪙 +30 for everybody${top.length < all.length ? ', +20 for the winner' : ''}${saved.cups ? ` · You have won ${saved.cups} ${saved.cups > 1 ? 'cups' : 'cup'} 🏆` : ''}</p>
        <div class="roll-row roll-stay"><button class="roll-big" data-again="newcup">🏆 Another cup</button><a class="roll-big ghost" href="${backHref}">🚪 Leave</a></div>`);
      if (pt.paid === pt.runId || $('partyEnd').classList.contains('hidden')) return;
      pt.paid = pt.runId; // (once)
      const mine = top.some((q) => q.id === kid.id);
      saved.coins += 30 + (mine ? 20 : 0);
      if (mine) saved.cups = (saved.cups || 0) + 1;
      keep(); backup(); k.won?.();
      say(`${names(top.map((q) => q.id))} ${top.length > 1 ? 'win' : 'wins'} the cup! ${all.filter((q) => q.place).map((q) => `${person(q.id).name} has ${q.pts} points.`).join(' ')} Well done, everybody!`);
    }

    /* ---------- the Forever Road, as a team ---------- */
    // Everybody is in the same world: as soon as one rolls through the ring, all of them jump to the next one. The hearts are shared. Whoever falls
    // floats in a bubble for a moment: a tap on another iPad saves them (they come back where the one who saved them has got to, and it costs nothing),
    // and only if nobody does is a heart gone. A save takes a while to be ready again, so the bubbles don't last for ever.
    const BUBBLE = 8, SAVE_IN = 6, AGAIN = 12; // seconds: a bubble lasts; others can save it (less: a tap needs time to get here); until the next save
    const teamHearts = () => heartsLeft(racers().length, pt.rec.far?.n || 0, { ...pt.rec.lost, [kid.id]: Math.max(pt.rec.lost?.[kid.id] || 0, far?.lost || 0) });
    const reach = (id) => (id === kid.id ? far.max : pt.rec.pos?.[id]?.n === far.n ? (pt.prog[id] || 0) * st.track.finish : 0);
    function teamFar() { far.top = Math.max(far.top, far.base + Math.max(0, Math.round(Math.max(...racers().map(reach), far.max) - 2.5)), ...Object.values(pt.rec.done || {}).map((d) => d.d || 0)); return far.top; }
    const matesUp = () => racers().filter((id) => id !== kid.id && rolling(id) && !pt.rec.bub?.[id]);
    function bubble() {
      if (run.help || far.bub || pt.phase !== 'race') return;
      if (!matesUp().length) return heartGone(0.5);
      far.bub = ++far.seq; far.left = BUBBLE;
      send({ bub: { [kid.id]: far.bub } });
      say('Help! Who can save me?');
    }
    function heartGone(wait) {
      far.lost++; far.bub = 0;
      run.float = false; run.wait = wait;
      send({ lost: { [kid.id]: far.lost }, bub: { [kid.id]: 0 } });
      $('gems').animate?.([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300 });
    }
    /** To world n. */
    function hop(n, base, by) {
      const back = far.coins + coins3();
      Object.assign(far, { n, base, max: 0, bub: 0, coins: back + 10, seen: {} });
      saved.coins += 10;
      for (const id of Object.keys(pt.way)) { pt.way[id] = { pts: [], off: null, lag: SEND3 + 350 }; pt.prog[id] = 0; }
      stretch();
      show($('way3'), false);
      pt.t0 = performance.now(); pt.rec3 = []; pt.recT = 0; pt.sendAt = 0; pt.last = null; pt.f0 = st.track.main.at(run.s);
      send({ bub: { [kid.id]: 0 } });
      st.dash();
      far.in = 1.3;
      say(`${by && by !== kid.id ? `${person(by)?.name} found the ring! ` : ''}${track.def.name}! One more heart!`);
    }
    function teamFrame(dt) {
      if (pt.phase !== 'race') return;
      const r = pt.rec.far, now = performance.now();
      if (teamHearts() < 1) return overTeam();
      if (state === 'won' || r?.n > far.n) {
        far.out += dt;
        if (far.out > 0.5) {
          if (r?.n > far.n) return hop(r.n, r.base, r.by);
          const base = far.base + Math.round(st.track.finish - 2.5), n = far.n + 1;
          send({ far: { n, base, by: kid.id } });
          pt.rec.far = { ...r, n, base, by: kid.id };
          hop(n, base, kid.id);
        }
        return;
      }
      far.full = Math.max(0, far.full - dt);
      let html = '';
      if (far.bub) {
        far.left -= dt;
        const q = pt.rec.save?.[kid.id];
        if (q?.s === far.bub) {
          far.bub = 0;
          run.checkAt = Math.max(run.checkAt, Math.min(q.c || 0, st.track.checks.length - 1));
          run.float = false; run.wait = 0.01;
          say(`${person(q.by)?.name || 'A friend'} saved you!`);
          chime3();
        } else if (far.left <= 0) heartGone(0.01);
        else html = `<div class="roll-bub">🫧 <b>Help!</b> ${Math.ceil(far.left)}</div>`;
      } else for (const id of racers()) {
        const s = pt.rec.bub?.[id];
        if (id === kid.id || !s || pt.rec.save?.[id]?.s === s || pt.saved?.[id] === s) continue;
        const key = `${id}/${s}`;
        if (!far.seen[key]) { far.seen[key] = now; if (!far.full) say(`Save ${person(id)?.name}!`); }
        const left = SAVE_IN - (now - far.seen[key]) / 1000;
        if (left > 0) html += far.full > left ? `<div class="roll-bub dim">🫧 ${esc(person(id)?.avatar)} ready in ${Math.ceil(far.full)}</div>` : `<button class="roll-big" style="--kid:${esc(person(id)?.color || '#8b5cf6')}" data-save="${esc(id)}" ${far.full ? 'disabled' : ''}>🫧 Save ${esc(person(id)?.avatar)} ${esc(person(id)?.name)}! <b>${Math.ceil(left)}</b></button>`;
      }
      fill($('rescue'), html);
      show($('rescue'), !!html);
    }
    const chime3 = () => st.snd.play('check');
    $('rescue').addEventListener('pointerdown', (e) => {
      const id = e.target.closest('[data-save]')?.dataset.save, s = id && pt.rec.bub?.[id];
      if (!s || far?.full || far?.bub) return;
      e.preventDefault(); e.stopPropagation();
      (pt.saved ||= {})[id] = s;
      far.full = AGAIN; far.saves++;
      send({ save: { [id]: { by: kid.id, s, c: run.checkAt } }, bub: { [id]: 0 } });
      chime3();
      say(`You saved ${person(id)?.name}!`);
    });
    /** No hearts left: that's how far you got, together. */
    function overTeam() {
      state = 'won'; won3 = true;
      pt.phase = 'done'; pt.finishedAt = Date.now();
      steer.clear();
      const d = teamFar(), own = far.base + Math.max(0, Math.round(far.max - 2.5)), all = coins3() + far.coins, extra = Math.floor(d / 10), was = saved.team || 0;
      bank();
      saved.coins += extra;
      saved.team = Math.max(was, d);
      keep(); backup();
      Object.assign(far, { all, extra, was });
      send({ done: { [kid.id]: { t: Math.round(run.time), n: all, d: own, top: d, r: far.saves } }, players: { [kid.id]: { ...meNow(), ready: false } } });
      k.won?.();
      for (const n of ['rescue', 'race', 'ask3', 'helpMe']) show($(n), false);
      show(hud, false); show(hintEl, false);
      renderResults();
      show($('partyEnd'), true);
      say(`You rolled ${d} metres together! ${d > was && was ? 'Your best ever! ' : ''}`);
    }
    function farResults() {
      const r = pt.rec, done = r.done || {}, d = teamFar(), list = racers().filter((id) => done[id]).sort((a, b) => done[b].d - done[a].d), best = d > far.was;
      const most = Math.max(0, ...list.map((id) => done[id].r || 0));
      fill($('partyRes'), `<h2>${best && far.was ? 'Your best ever! 🏆' : 'What a team! 🌈'}</h2>
        <div class="roll-result">🛣️ ${d} m</div><p class="roll-sub">${r.far?.n ? `through ${r.far.n + 1} worlds · ` : ''}🪙 ${far.all} + ${far.extra} for you${best || !far.was ? '' : ` · best: ${far.was} m`}</p>
        <div class="roll-res">${list.map((id) => { const p = person(id); return `<div class="roll-res-row" style="--kid:${esc(p.color || '#8b5cf6')}"><span class="roll-res-medal">${most && done[id].r === most ? '🦸' : '🏁'}</span><b>${esc(p.avatar)} ${esc(p.name)}</b><span>${done[id].d} m</span><span>🫧 ${done[id].r || 0}</span></div>`; }).join('')}</div>
        ${most ? '<p class="roll-sub">🫧 how many friends you saved</p>' : ''}
        <div class="roll-row roll-stay"><button class="roll-big" data-again="1">🔁 Again</button><a class="roll-big ghost" href="${backHref}">🚪 Leave</a></div>`);
    }

    function onParty(rec) {
      pt.rec = rec || {};
      const r = pt.rec;
      if (!pt.heard) { pt.heard = true; pt.old = r.runId || null; } // (a race from before this one came in: only by joining)
      noteHeard(r);
      // the race was cleared (Play again) or replaced: back to the lobby
      if (pt.phase !== 'lobby' && r.runId !== pt.runId) {
        goLobby();
        if (r.players?.[kid.id]?.lob !== true && !r.racers?.includes(kid.id)) send({ players: { [kid.id]: { ...meNow(), ready: false } } });
      }
      // a new race with this player in it: go!
      if (r.runId && r.runId !== pt.runId && r.runId !== pt.old && pt.phase === 'lobby' && r.racers?.includes(kid.id)) return startRace();
      // the others' balls
      if (pt.phase !== 'lobby') for (const id of racers()) if (id !== kid.id && !(track.d3 ? pt.way : pt.samples)[id]) meet(id);
      if (pt.phase !== 'lobby') for (const [id, q] of Object.entries(r.pos || {})) {
        if (id === kid.id || !q || q.s === pt.lastS[id]) continue;
        if (track.d3) {
          if (!pt.way[id] || !Array.isArray(q.p) || (far?.team && mode === 'forever' && q.n !== far.n)) continue; // (still in another world)
          pt.lastS[id] = q.s;
          pt.prog[id] = q.a;
          heard3(id, q);
          continue;
        }
        if (!pt.samples[id]) continue;
        pt.lastS[id] = q.s;
        const S = pt.samples[id];
        S.push({ at: Math.max(performance.now(), (S.at(-1)?.at || 0) + 300), x: q.x, y: q.y, z: q.z, f: q.f });
        if (S.length > 8) S.splice(0, S.length - 8);
      }
      applyGot();
      if (pt.phase === 'lobby') { renderLobby(); maybeStart(); }
      if (pt.phase === 'done') renderResults();
    }

    if (pt.on) {
      $('lobby').addEventListener('click', (e) => {
        audio();
        const pm = e.target.closest('[data-pm]')?.dataset.pm;
        const ref = e.target.closest('[data-ref]')?.dataset.ref;
        const unready = () => Object.fromEntries(here().map((id) => [id, { ready: false }]));
        if (pm && pm !== (pt.rec.mode || 'race')) { pt.pick = false; send({ mode: pm, players: unready() }); say(pm === 'stars' && !is3(tref()) ? 'Star hunt!' : `${MODES2[pm][1]}! ${MODES2[pm][2]}`); return; }
        if (e.target.closest('[data-fair]')) { send({ fair: pt.rec.fair === false }); say(pt.rec.fair === false ? 'Fair start! Whoever takes longer goes first.' : 'Everybody starts at the same time.'); return; }
        if (e.target.closest('[data-stopcup]')) { live.reset(PN, { track: pt.rec.track || null, mode: 'cup', fair: pt.rec.fair !== false, picks: {}, players: Object.fromEntries(Object.entries(pt.rec.players || {}).filter(([, v]) => v).map(([id, v]) => [id, { ...v, ready: false, lob: true }])) }).catch((err) => console.warn(err)); return; }
        const tab = e.target.closest('[data-ptab]')?.dataset.ptab;
        if (tab != null) { pt.tab = +tab; sfx.click(); renderLobby(); return; }
        if (e.target.closest('[data-mehelp]')) { saved.help = !saved.help; keep(); say(saved.help ? "Helper on! You can't fall off." : 'Helper off!'); renderLobby(); return; }
        if (e.target.closest('[data-join]')) { if (raceGoing()) startRace(true); return; }
        if (e.target.closest('[data-without]')) { const { h, slowOnes, no3 } = waitingFor(), ids = h.filter((id) => !slowOnes.includes(id) && !no3.includes(id)); if (!raceGoing() && ids.length > 1) startFor(ids); return; }
        if (e.target.closest('[data-pick]')) { pt.pick = !pt.pick; pt.tab = is3(tref()) ? trackDef(tref()).world : 0; renderLobby(); return; }
        if (ref) {
          pt.pick = false;
          const t = JSON.parse(decodeURIComponent(ref));
          if (cupOn()) send({ picks: { [kid.id]: JSON.stringify(t) } }); else send({ track: t, players: unready() });
          say(t.k === 's' ? 'A surprise!' : trackDef(t).name);
          return;
        }
        if (e.target.closest('[data-ready]')) {
          const ready = !pt.rec.players?.[kid.id]?.ready;
          send({ players: { [kid.id]: { ...meNow(), ready } } });
          sfx.click();
          if (ready) say("Ready!");
        }
      });
      $('partyRes').addEventListener('click', (e) => {
        const go = e.target.closest('[data-again]')?.dataset.again;
        if (!go) return;
        audio();
        const keepOn = { fair: pt.rec.fair !== false, mode: pt.rec.mode || 'race' };
        if (go === 'cup' || go === 'newcup' || pmode() === 'far') {
          const ready = {}, cup = pt.rec.cup, n = (cup?.n || 0) + 1, on = go === 'cup' && cup.races[n];
          if (go === 'cup' && !on) return;
          for (const [id, v] of Object.entries(pt.rec.players || {})) if (v) ready[id] = { ...v, lob: true, ready: on ? fresh(id) : id === kid.id };
          live.reset(PN, { track: on ? JSON.parse(cup.races[n]) : pt.rec.track || null, ...keepOn, players: ready, ...(on ? { cup: { ...cup, n, pts: cupNow() }, picks: pt.rec.picks || {} } : {}) }).catch((err) => console.warn(err));
          return;
        }
        const players = {}, now = tref(), next = go === 'next' ? { k: 'd', id: LEVELS3[next3(LEVELS3.indexOf(trackDef(now)))].id } : now.k === 's' ? { ...now, seed: 0 } : now;
        for (const [id, v] of Object.entries(pt.rec.players || {})) if (v) players[id] = { ...v, ready: go !== 'next' && !!v.lob && !!v.ready, lob: true };
        players[kid.id] = { ...meNow(), ready: true, lob: true };
        live.reset(PN, { track: next, ...keepOn, players }).catch((err) => console.warn(err));
      });
      show($('menuScreen'), false);
      goLobby();
      send({ players: { [kid.id]: { ...meNow(), ready: false } } });
      let pingAt = Date.now();
      const ping = setInterval(() => {
        if (Date.now() - pingAt < (slow() ? 25000 : PING_MS) - 1000) return;
        pingAt = Date.now();
        send({ players: { [kid.id]: meNow() } }); // (without ready: a tap on it may still be on its way back)
      }, 5000);
      const tick = setInterval(() => { if (pt.phase === 'lobby') { renderLobby(); maybeStart(); } }, 2000);
      const stop = live.watch(PN, onParty, (e) => console.warn('Roll together', e));
      onCleanup(() => {
        clearInterval(ping); clearInterval(tick); stop?.();
        live.update(PN, { players: { [kid.id]: null } }).catch(() => {});
      });
    }

    /* ---------- loop ---------- */
    let last = performance.now(), raf = 0;
    function frame(now) {
      if (!root.isConnected) return;
      const ms = now - last, dt = Math.min(0.05, ms / 1000);
      last = now;
      menuClock += dt;
      if (three) {
        frame3(dt, ms);
        raf = requestAnimationFrame(frame);
        return;
      }
      if (run && (state === 'play' || state === 'won' || state === 'watch')) {
        const go = steer.read();
        RS?.tick(run);
        run.free = !!go.free;
        run.brake = !!go.brake;
        if (go.push && state === 'play') pushBall(go.push);
        for (let i = 0; i < 3; i++) {
          stepRun(run, go.x, go.y, dt / 3, onEvent);
          rotateSpots(run.ball.mx, run.ball.my);
        }
        if (go.x || go.y || go.push) { if (hintShown) { hintShown = false; hintEl.style.opacity = 0; } }
        // record this run, for racing it next time
        if (run.started && state === 'play') {
          recT += dt;
          while (recT >= 0.15 && rec.length < 6000) {
            recT -= 0.15;
            const b = run.ball;
            rec.push(Math.round(b.x * 10), Math.round(b.y * 10), Math.round(b.z * 10));
          }
        }
        addTrail(dt);
        trail = trail.filter((t) => run.clock - t.t < 1.3);
        follow(dt);
      }
      confetti = confetti.filter((c) => {
        c.vy += (c.g || 0) * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
        return c.y < H + 30;
      });
      if (state === 'play' || state === 'watch') updateHud();
      if (pt.on) partyTick();
      draw();
      raf = requestAnimationFrame(frame);
    }
    const vis = () => { last = performance.now(); if (document.hidden) { st?.hush(); if (bank()) backup(); } };
    document.addEventListener('visibilitychange', vis);
    onCleanup(() => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); });

    // a track behind the menu, just for looks
    track = buildTrack(RS ? RS.first : TRACKS.find((t) => t.world === (world || 1) || world > 10) || TRACKS[0]);
    run = newRun(track);
    spots = fib(spotCount());
    if (RS) {
      show($('menuScreen'), false);
      state = 'lobby';
      RS.mount({
        audio, sparkle, setState: (s) => { state = s; if (s === 'lobby') { show(hud, false); show(hintEl, false); } },
        // drives: this screen rolls the ball. Otherwise it watches (rescue.js puts the ball where it is).
        begin(def, drives) {
          mode = 'rescue';
          begin(def);
          for (const n of ['time', 'stars', 'restart', 'ghostBtn']) show($(n), false);
          show(hintEl, drives);
          if (!drives) { state = 'watch'; run.state = 'watch'; }
        },
      }, root);
    } else {
      if (new3) setTimeout(() => state === 'menu' && root.isConnected && say('Look! New 3D worlds!'), 500);
      renderMenu();
      if (state === 'menu' && world > 10) peek();
    }
    raf = requestAnimationFrame(frame);
  };
}
