/*
 * hop.js — Fruit Hop: a side-on runner. The runner goes on their own; tap to jump over the fruit
 * (tap again in the air to jump higher), grab coins, and see how far you can go.
 * Three hearts a run: bumping into a fruit costs one (and the runner says "OW!").
 * Original characters (Pip, Captain Kiwi, Sprout, Bea, Rocky), a fruit basket to pick which
 * fruit show up, and a record-your-own "Ow!".
 *
 * The run itself (newRun / step / botPress) has no drawing in it, so it can be tested on its own.
 */

import { getAudio, freshAudio, audioMode } from './sound.js';

/* ---------- the run ---------- */
export const G = 42, JV = 14.5, DJ = 12.5; // gravity, jump, second jump (units: metres, seconds)
export const HW = 0.28, PH = 1.05; // half the runner's width, and their height, for bumping
export const MODES = {
  easy: { id: 'easy', name: 'Easy', em: '🙂', v0: 5.5, vmax: 9, ramp: 0.004, T: 1.35, slack: 0.5 },
  fast: { id: 'fast', name: 'Fast', em: '😎', v0: 7, vmax: 12.5, ramp: 0.005, T: 1.05, slack: 0.35 },
};
export const ZONE_LEN = 250;
export const ZONES = [
  { name: 'Orchard', em: '🍎', kinds: { still: 3, pair: 2 }, sky: ['#7cc8ff', '#e6f7ff'], hill: '#a6de85', hill2: '#86cc66', top: '#5cbf4a', soil: '#9a6b3f', decor: 'tree' },
  { name: 'Beach', em: '🏖️', kinds: { still: 3, pair: 2, roll: 2 }, sky: ['#5fbfff', '#fff1c9'], hill: '#6cc6ee', hill2: '#3fa1d6', top: '#f4d68c', soil: '#d9b066', decor: 'palm' },
  { name: 'Jungle', em: '🌴', kinds: { still: 2, pair: 2, roll: 2, tall: 2 }, sky: ['#78d2a4', '#e4ffe9'], hill: '#4fae68', hill2: '#2f8a4a', top: '#46a83c', soil: '#6b4a2a', decor: 'bush' },
  { name: 'Snowy Hills', em: '❄️', kinds: { still: 2, pair: 2, roll: 1, tall: 2, bounce: 2 }, sky: ['#9fc0ff', '#f2f6ff'], hill: '#eef3ff', hill2: '#d3e0fa', top: '#ffffff', soil: '#9fb3d9', decor: 'pine' },
  { name: 'Night Market', em: '🌙', kinds: { still: 2, pair: 2, roll: 2, tall: 2, bounce: 2 }, sky: ['#1d2a5c', '#6a4a9f'], hill: '#343c85', hill2: '#272d68', top: '#6170d0', soil: '#2b2f6b', decor: 'lamp', night: true },
];
export const zoneAt = (x) => Math.max(0, Math.floor(x / ZONE_LEN));
export const zoneOf = (i) => ZONES[i % ZONES.length];

function rand(run) {
  // mulberry32, kept as a number on the run so a run can be copied
  let t = (run.s = (run.s + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function pick(run, weights) {
  const list = Object.entries(weights);
  let r = rand(run) * list.reduce((n, [, w]) => n + w, 0);
  for (const [k, w] of list) if ((r -= w) < 0) return k;
  return list[0][0];
}

export function newRun(modeId = 'easy', seed = 1, nFruit = 6) {
  return {
    mode: MODES[modeId] || MODES.easy, s: seed | 0, nFruit: Math.max(1, nFruit),
    x: 0, y: 0, vy: 0, air: false, jumps: 0, buf: 0, hearts: 3, inv: 0,
    berries: 0, t: 0, over: false, obs: [], items: [], nextX: 14, zone: 0, lastHeart: 0,
  };
}
export const speedAt = (run, x) => Math.min(run.mode.vmax, run.mode.v0 + Math.max(0, x) * run.mode.ramp);
export const bounceY = (o, t) => o.r + o.amp * Math.abs(Math.sin(Math.PI * (t / o.per + o.ph)));

function spawn(run) {
  const m = run.mode;
  let x = run.nextX;
  const v = speedAt(run, x), z = zoneOf(zoneAt(x));
  const kind = pick(run, z.kinds);
  const fr = () => Math.floor(rand(run) * run.nFruit);
  let after = v * m.T + 1.5 + rand(run) * v * m.slack, ob;
  if (kind === 'pair') { ob = { k: 'pair', x, w: 1.8, h: 0.9, f: [fr(), fr()] }; after += 0.5; }
  else if (kind === 'tall') { ob = { k: 'tall', x, w: 0.9, h: 2.0, f: [fr(), fr()] }; after += v * 0.35; }
  else if (kind === 'roll') { x += 33 / (v + 3); ob = { k: 'roll', x, r: 0.48, w: 0.96, vx: 0, rot: 0, f: [fr()] }; }
  else if (kind === 'bounce') { ob = { k: 'bounce', x, r: 0.42, w: 0.84, amp: 1.0, per: 0.8, ph: rand(run), f: [fr()] }; after += 0.5; }
  else ob = { k: 'still', x, w: 0.9, h: 0.9, f: [fr()] };
  run.obs.push(ob);
  const cx = x + ob.w / 2;
  // coins: an arc over the fruit, or a row on the ground in a long gap
  if (kind !== 'tall' && kind !== 'roll' && rand(run) < 0.45)
    for (const [dx, y] of [[-1.1, 1.6], [0, 2.1], [1.1, 1.6]]) run.items.push({ k: 'berry', x: cx + dx, y });
  if (after > 7 && rand(run) < 0.5)
    for (let i = 0; i < 3; i++) run.items.push({ k: 'berry', x: x + ob.w + after / 2 - 0.9 + i * 0.9, y: 0.55 });
  else if (after > 6 && x - run.lastHeart > 380 && rand(run) < 0.6) {
    run.items.push({ k: 'heart', x: x + ob.w + after / 2, y: 1.9 });
    run.lastHeart = x;
  }
  run.nextX = x + ob.w + after;
}

function jump(run, ev) {
  run.vy = JV; run.air = true; run.jumps = 1;
  ev('jump');
}

/** Moves the run on by dt seconds. press: the player tapped. ev(name, thing) hears what happened. */
export function step(run, dt, press, ev = () => {}) {
  if (run.over) return;
  run.t += dt;
  if (press) {
    if (!run.air) jump(run, ev);
    else if (run.jumps < 2) { run.vy = DJ; run.jumps = 2; ev('double'); }
    else run.buf = 0.15; // tapped just before landing: jump as soon as we land
  }
  run.buf -= dt;
  run.x += speedAt(run, run.x) * dt;
  if (run.air) {
    run.vy -= G * dt;
    run.y += run.vy * dt;
    if (run.y <= 0) {
      run.y = 0; run.vy = 0; run.air = false; run.jumps = 0;
      ev('land');
      if (run.buf > 0) { run.buf = 0; jump(run, ev); }
    }
  }
  run.inv = Math.max(0, run.inv - dt);
  while (run.nextX < run.x + 26) spawn(run);

  const px0 = run.x - HW, px1 = run.x + HW, py0 = run.y, py1 = run.y + PH;
  for (const o of run.obs) {
    if (o.k === 'roll') {
      if (o.x - run.x < 11) o.vx = -3; // starts rolling as it comes on screen
      o.x += o.vx * dt;
      o.rot += (o.vx * dt) / o.r;
    }
    if (o.hit || o.x > px1 + 0.5 || o.x + o.w < px0 - 0.5) continue;
    let hit;
    if (o.k === 'roll' || o.k === 'bounce') {
      const cx = o.x + o.r, cy = o.k === 'bounce' ? bounceY(o, run.t) : o.r, rr = o.r * 0.85;
      const nx = Math.max(px0, Math.min(cx, px1)), ny = Math.max(py0, Math.min(cy, py1));
      hit = (nx - cx) ** 2 + (ny - cy) ** 2 < rr * rr;
    } else {
      const sh = 0.12; // a little forgiving at the edges
      hit = px1 > o.x + sh && px0 < o.x + o.w - sh && py0 < o.h - sh;
    }
    if (hit && run.inv <= 0) {
      o.hit = true;
      run.hearts--;
      run.inv = 1.3;
      ev('hit', o);
      if (run.hearts <= 0) { run.over = true; ev('over'); return; }
    }
  }
  for (const it of run.items) {
    if (it.got || Math.abs(it.x - run.x) > HW + 0.35 || it.y < py0 - 0.35 || it.y > py1 + 0.35) continue;
    it.got = true;
    if (it.k === 'heart') {
      if (run.hearts < 3) { run.hearts++; ev('heart', it); } else { run.berries += 5; ev('bonus', it); }
    } else { run.berries++; ev('berry', it); }
  }
  if (run.obs.length > 30) run.obs = run.obs.filter((o) => o.x + o.w > run.x - 14);
  if (run.items.length > 40) run.items = run.items.filter((it) => it.x > run.x - 14);
  const z = zoneAt(run.x);
  if (z !== run.zone) { run.zone = z; ev('zone', z); }
}

/* ---------- a robot player (the menu's demo run, and for testing that every run can be cleared) ---------- */
const DT = 1 / 60;
const copy = (run) => ({ ...run, obs: run.obs.map((o) => ({ ...o })), items: [], plan: null });
function clear(run, jumpNow, dj, limit) {
  const c = copy(run);
  c.hearts = 99; c.inv = 0;
  let bad = false, n = 0, landed = -1;
  const ev = (e) => { if (e === 'hit') bad = true; };
  while (!bad && n < 200) {
    step(c, DT, (jumpNow && n === 0) || n === dj, ev);
    n++;
    if (limit) { if (n >= limit) break; }
    else if (n > 3 && !c.air) { if (landed < 0) landed = n; if (n - landed > 6) break; }
  }
  return !bad;
}
const PLANS = [-1, 8, 12, 16, 20, 25, 30];
/** Should the robot tap now? Jumps at the last moment that still works. */
export function botPress(run) {
  if (run.plan) {
    run.plan.n++;
    if (run.plan.n === run.plan.dj) return true;
    if (!run.air && run.plan.n > 3) run.plan = null;
    return false;
  }
  if (run.air) return false;
  if (clear(run, false, -1, 60)) return false;
  const next = copy(run);
  let bad = false;
  step(next, DT, false, (e) => { if (e === 'hit') bad = true; });
  if (!bad && !next.air && PLANS.some((dj) => clear(next, true, dj))) return false; // can still wait
  const dj = PLANS.find((d) => clear(run, true, d));
  run.plan = { n: 0, dj: dj ?? -1 };
  return true;
}

/* ---------- things to unlock with coins ---------- */
export const FRUITS = [
  { em: '🍎', name: 'Apple' }, { em: '🍊', name: 'Orange' }, { em: '🍉', name: 'Watermelon' },
  { em: '🍍', name: 'Pineapple' }, { em: '🥥', name: 'Coconut' }, { em: '🍌', name: 'Banana' },
  { em: '🍋', name: 'Lemon', need: 30 }, { em: '🍑', name: 'Peach', need: 60 }, { em: '🍒', name: 'Cherries', need: 100 },
  { em: '🥝', name: 'Kiwi fruit', need: 150 }, { em: '🥭', name: 'Mango', need: 210 }, { em: '🫐', name: 'Blueberries', need: 280 },
  { em: '🥑', name: 'Avocado', need: 360 }, { em: '🍐', name: 'Pear', need: 450 }, { em: '🍅', name: 'Tomato', need: 550 },
];
export const RUNNERS = [
  { id: 'me', name: 'Me!', about: 'My character', pitch: 1.1 },
  { id: 'pip', name: 'Pip', about: 'Orchard kid', pitch: 1 },
  { id: 'kiwi', name: 'Captain Kiwi', about: 'Flying goggles', pitch: 1.25, need: 40 },
  { id: 'sprout', name: 'Sprout', about: 'A walking acorn', pitch: 1.12, need: 120 },
  { id: 'bea', name: 'Bea', about: 'Bee knight', pitch: 1.4, need: 220 },
  { id: 'rocky', name: 'Rocky', about: 'Spin-jumping raccoon', pitch: 0.85, need: 330 },
];
const JUICE = { '🍎': '#e5302b', '🍊': '#ff9a1f', '🍉': '#ff4d6d', '🍍': '#ffd23f', '🥥': '#f3ece0', '🍌': '#ffe14d', '🍋': '#fff05a', '🍑': '#ffb48a', '🍒': '#d1123f', '🥝': '#8bc34a', '🥭': '#ffb020', '🫐': '#4a5bd1', '🥑': '#9ccc65', '🍐': '#c5e063', '🍅': '#ff3b2f' };

/* ---------- drawing the runners (feet at 0,0, about 130 tall, facing right) ---------- */
function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
function circ(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); }
function ell(g, x, y, rx, ry, rot, fill) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fillStyle = fill; g.fill(); }
function star(g, x, y, r, fill) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath(); g.fillStyle = fill; g.fill();
}
function eyes(g, x, y, gap, hurt, col = '#1d2142') {
  if (hurt) {
    g.strokeStyle = col; g.lineWidth = 2.6; g.lineCap = 'round';
    for (const ex of [x, x + gap]) { g.beginPath(); g.moveTo(ex - 3.5, y - 3.5); g.lineTo(ex + 3.5, y + 3.5); g.moveTo(ex + 3.5, y - 3.5); g.lineTo(ex - 3.5, y + 3.5); g.stroke(); }
    return;
  }
  for (const ex of [x, x + gap]) { circ(g, ex, y, 4, col); circ(g, ex + 1.3, y - 1.6, 1.4, '#fff'); }
}
function mouth(g, x, y, hurt, w = 6) {
  if (hurt) { ell(g, x, y + 1, 3.6, 4.6, 0, '#7a2a2a'); return; }
  g.strokeStyle = '#7a2a2a'; g.lineWidth = 2.6; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y - 3, w, 0.35, Math.PI - 0.35); g.stroke();
}
const swing = (o, k = 0.8) => (o.air ? 0 : Math.sin(o.ph) * k);
const bobOf = (o) => (o.air ? 0 : Math.abs(Math.cos(o.ph)) * 3);

function pip(g, o) {
  const a = swing(o), bob = bobOf(o);
  const la = o.air ? [0.5, -0.9] : [-a, a], aa = o.air ? [-2.7, -2.3] : [a * 0.9, -a * 0.9];
  const leg = (ang, back) => {
    g.save(); g.translate(0, -38 - bob); g.rotate(ang);
    g.fillStyle = back ? '#2f5bb8' : '#3b6fd8'; rr(g, -7, 0, 14, 30, 6); g.fill();
    ell(g, 5, 32, 12, 7, 0, back ? '#55361b' : '#6b4524');
    g.restore();
  };
  const arm = (ang, front) => {
    g.save(); g.translate(0, -74 - bob); g.rotate(ang);
    g.fillStyle = front ? '#ffd23f' : '#e3b52a'; rr(g, -6, -2, 12, 15, 5); g.fill();
    g.fillStyle = front ? '#f7c8a0' : '#e2ae86'; rr(g, -5, 10, 10, 18, 5); g.fill();
    g.restore();
  };
  arm(aa[0], false); leg(la[0], true);
  g.save(); g.translate(0, -bob);
  g.fillStyle = '#ffd23f'; rr(g, -19, -82, 38, 40, 12); g.fill();
  g.fillStyle = '#3b6fd8'; rr(g, -18, -60, 36, 24, 8); g.fill();
  g.fillRect(-14, -74, 28, 16); g.fillRect(-13, -83, 6, 11); g.fillRect(7, -83, 6, 11);
  circ(g, -8, -68, 2.6, '#ffd23f'); circ(g, 8, -68, 2.6, '#ffd23f');
  ell(g, -13, -101, 10, 13, 0, '#7a4a22');
  circ(g, 3, -100, 23, '#f7c8a0');
  circ(g, -5, -98, 6, '#e8b48a');
  eyes(g, 11, -103, 10, o.hurt);
  circ(g, 21, -93, 5, '#ff9aa266');
  mouth(g, 16, -90, o.hurt);
  ell(g, 2, -116, 34, 7, -0.05, '#e2b955');
  g.beginPath(); g.moveTo(-16, -116); g.quadraticCurveTo(-15, -141, 3, -141); g.quadraticCurveTo(20, -141, 20, -116); g.closePath();
  g.fillStyle = '#f2d27a'; g.fill();
  g.fillStyle = '#e5533d'; g.fillRect(-16, -124, 36, 6);
  g.restore();
  leg(la[1], false); arm(aa[1], true);
}

function kiwi(g, o) {
  const a = swing(o, 0.9), bob = bobOf(o);
  const la = o.air ? [0.7, -0.7] : [-a, a];
  const leg = (ang, back) => {
    g.save(); g.translate(0, -24 - bob); g.rotate(ang);
    g.strokeStyle = back ? '#cf8530' : '#e89a3c'; g.lineWidth = 4.5; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 22); g.lineTo(10, 24); g.moveTo(0, 22); g.lineTo(-6, 25); g.stroke();
    g.restore();
  };
  leg(la[0], true);
  g.save(); g.translate(0, -bob);
  const fl = Math.sin(o.t * 14) * 5;
  g.fillStyle = '#e5533d';
  g.beginPath(); g.moveTo(10, -80); g.quadraticCurveTo(-24, -86 + fl, -50, -80 + fl * 1.6); g.lineTo(-46, -70 + fl * 1.6); g.quadraticCurveTo(-22, -74 + fl, 8, -68); g.fill();
  ell(g, 0, -50, 40, 33, 0, '#8a5a3b');
  g.strokeStyle = '#6e4429'; g.lineWidth = 2; g.lineCap = 'round';
  for (const [x, y] of [[-22, -60], [-8, -38], [-28, -42], [4, -64], [-12, -70], [10, -44]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 3); g.stroke(); }
  ell(g, 26, -76, 21, 20, 0, '#8a5a3b');
  ell(g, 16, -62, 15, 6, -0.4, '#e5533d');
  g.fillStyle = '#e8c28a';
  g.beginPath(); g.moveTo(42, -80); g.quadraticCurveTo(66, -74, 84, -62); g.quadraticCurveTo(64, -66, 42, -70); g.fill();
  g.strokeStyle = '#5b6170'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(8, -90); g.lineTo(30, -86); g.stroke();
  circ(g, 36, -84, 11, '#5b6170'); circ(g, 36, -84, 7.5, '#bfe6ff');
  if (o.hurt) eyes(g, 36, -84, 0, true); else { circ(g, 37, -83, 3.2, '#1d2142'); circ(g, 38.5, -85, 1.2, '#fff'); }
  ell(g, -6, -54, 17, 10, o.air ? -0.8 + Math.sin(o.t * 30) * 0.5 : 0.35, '#6e4429');
  g.restore();
  leg(la[1], false);
}

function sprout(g, o) {
  const a = swing(o, 0.9), bob = bobOf(o);
  const la = o.air ? [0.6, -0.8] : [-a, a];
  const leg = (ang, back) => {
    g.save(); g.translate(0, -18 - bob); g.rotate(ang);
    const c = back ? '#43290f' : '#5a3a1a';
    g.strokeStyle = c; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 13); g.stroke();
    ell(g, 4, 16, 8, 5, 0, c);
    g.restore();
  };
  const arm = (ang, back) => {
    g.save(); g.translate(back ? -18 : 18, -48 - bob); g.rotate(ang);
    g.strokeStyle = back ? '#43290f' : '#5a3a1a'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 16); g.stroke();
    g.restore();
  };
  arm(o.air ? -2.6 : a, true); leg(la[0], true);
  g.save(); g.translate(0, -bob);
  g.fillStyle = '#b8783a'; g.beginPath(); g.moveTo(-7, -17); g.lineTo(0, -6); g.lineTo(7, -17); g.fill();
  ell(g, 0, -46, 30, 33, 0, '#c8894a');
  ell(g, 11, -54, 7, 12, 0.3, '#dca06a');
  g.save();
  g.beginPath(); g.ellipse(0, -72, 36, 21, 0, Math.PI, 0); g.quadraticCurveTo(0, -60, -36, -72); g.closePath();
  g.fillStyle = '#7a4a1f'; g.fill(); g.clip();
  g.strokeStyle = '#5e3814'; g.lineWidth = 2;
  for (let i = -50; i < 50; i += 9) { g.beginPath(); g.moveTo(i, -96); g.lineTo(i + 24, -60); g.moveTo(i + 24, -96); g.lineTo(i, -60); g.stroke(); }
  g.restore();
  g.fillStyle = '#5e3814'; rr(g, -3, -101, 6, 10, 3); g.fill();
  g.save(); g.translate(3, -99); g.rotate(-0.6 + Math.sin(o.t * 8) * 0.25);
  ell(g, 13, 0, 14, 6, 0, '#5cbf4a');
  g.strokeStyle = '#3f9a33'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(1, 0); g.lineTo(24, 0); g.stroke();
  g.restore();
  eyes(g, 6, -48, 12, o.hurt);
  circ(g, 22, -40, 4.5, '#ff9aa266');
  mouth(g, 12, -37, o.hurt, 5);
  g.restore();
  leg(la[1], false); arm(o.air ? -2.4 : -a, false);
}

function bea(g, o) {
  const a = swing(o, 0.9), bob = bobOf(o);
  const la = o.air ? [0.6, -0.7] : [-a, a];
  const leg = (ang) => {
    g.save(); g.translate(0, -22 - bob); g.rotate(ang);
    g.strokeStyle = '#1d2142'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 20); g.lineTo(7, 22); g.stroke();
    g.restore();
  };
  leg(la[0]);
  g.save(); g.translate(0, -bob);
  const fl = Math.sin(o.t * 40) * 0.25;
  g.globalAlpha = 0.75;
  ell(g, -12, -84, 12, 23, -0.5 + fl, '#d6eeff'); ell(g, 0, -86, 10, 19, -0.15 + fl, '#eef9ff');
  g.globalAlpha = 1;
  g.fillStyle = '#1d2142'; g.beginPath(); g.moveTo(-29, -52); g.lineTo(-43, -46); g.lineTo(-29, -40); g.fill();
  g.save();
  g.beginPath(); g.ellipse(0, -46, 32, 28, 0, 0, 7); g.fillStyle = '#ffcf33'; g.fill(); g.clip();
  g.fillStyle = '#1d2142'; g.fillRect(-21, -80, 9, 70); g.fillRect(-4, -80, 9, 70);
  g.restore();
  circ(g, 22, -78, 18, '#ffcf33');
  eyes(g, 24, -78, 9, o.hurt);
  mouth(g, 29, -69, o.hurt, 4.5);
  g.beginPath(); g.arc(22, -82, 20, Math.PI + 0.05, -0.05); g.closePath();
  g.fillStyle = '#c9d3e3'; g.fill(); g.strokeStyle = '#8e9ab0'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#e5533d';
  g.beginPath(); g.moveTo(20, -101); g.quadraticCurveTo(8, -124 + fl * 8, -10, -114 + fl * 8); g.quadraticCurveTo(6, -110, 22, -99); g.fill();
  g.save(); g.translate(24, -42 + (o.air ? -6 : Math.sin(o.ph) * 2));
  circ(g, 0, 0, 15, '#3b6fd8'); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 13.5, 0, 7); g.stroke();
  star(g, 0, 0, 7.5, '#ffd23f');
  g.restore();
  g.restore();
  leg(la[1]);
}

function rocky(g, o) {
  const a = swing(o, 0.9), bob = bobOf(o);
  const la = o.air ? [0.6, -0.7] : [-a, a];
  const leg = (ang, back) => {
    g.save(); g.translate(0, -22 - bob); g.rotate(ang);
    g.fillStyle = back ? '#3a3f47' : '#4b515a'; rr(g, -6, 0, 12, 22, 6); g.fill();
    g.restore();
  };
  g.save(); g.translate(-22, -40 - bob); g.rotate(-0.65 + (o.air ? 0 : Math.sin(o.ph) * 0.15));
  g.beginPath(); g.ellipse(-24, 0, 27, 11, 0, 0, 7); g.fillStyle = '#8b939d'; g.fill(); g.clip();
  g.fillStyle = '#3a3f47'; for (const x of [-40, -26, -12]) g.fillRect(x, -12, 6, 24);
  g.restore();
  leg(la[0], true);
  g.save(); g.translate(0, -bob);
  ell(g, 0, -46, 28, 28, 0, '#9aa3ad');
  ell(g, 9, -42, 15, 18, 0, '#dfe2e6');
  g.fillStyle = '#9aa3ad';
  g.beginPath(); g.moveTo(0, -96); g.lineTo(4, -116); g.lineTo(16, -102); g.fill();
  g.beginPath(); g.moveTo(20, -103); g.lineTo(30, -116); g.lineTo(35, -96); g.fill();
  g.fillStyle = '#f2a7b5';
  g.beginPath(); g.moveTo(4, -100); g.lineTo(6, -110); g.lineTo(12, -102); g.fill();
  circ(g, 17, -82, 23, '#9aa3ad');
  ell(g, 24, -85, 19, 8, 0.08, '#3a3f47');
  if (o.hurt) eyes(g, 19, -85, 12, true, '#fff');
  else for (const ex of [19, 31]) { circ(g, ex, -85, 4.2, '#fff'); circ(g, ex + 0.8, -85, 2.4, '#1d2142'); }
  ell(g, 35, -73, 11, 7.5, 0, '#eef0f3');
  circ(g, 45, -76, 4.2, '#1d2142');
  mouth(g, 37, -67, o.hurt, 4);
  g.restore();
  leg(la[1], false);
}

// the player's own character (hero.js): it hops along, rocking from side to side
let drawMe = null;
const me = (g, o) => drawMe?.(g, 0, -Math.abs(Math.sin(o.ph || 0)) * (o.air ? 0 : 9), 128, o.air ? 0.12 : Math.sin(o.ph || 0) * 0.13);
const DRAW = { me, pip, kiwi, sprout, bea, rocky };
const HEAD = { me: [3, -118], pip: [3, -128], kiwi: [28, -100], sprout: [3, -104], bea: [20, -108], rocky: [17, -112] };
/** Draws a runner with their feet at (x, y), `size` pixels tall. */
export function drawRunner(g, id, x, y, size, o) {
  g.save();
  g.translate(x, y);
  const k = size / 130;
  g.scale(k * (o.sx || 1), k * (o.sy || 1));
  if (o.lie) { g.translate(-20, 0); g.rotate(-o.lie * Math.PI / 2); }
  if (o.spin) { g.translate(0, -55); g.rotate(o.spin); g.translate(0, 55); }
  (DRAW[id] || pip)(g, o);
  g.restore();
}
function drawThumb(cv, id) {
  const g = cv.getContext('2d'), d = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth || 64, h = cv.clientHeight || 64;
  cv.width = w * d; cv.height = h * d;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  drawRunner(g, id, w * 0.44, h * 0.94, h * 0.8, { ph: 0.6, t: 0.3 });
}

/* ---------- the game ---------- */
const COIN = '<i class="hop-coin"></i>';
export function hopGame(k) {
  const { app, say, onCleanup, soloShell, playHref, live, device, others = () => [], esc = (s) => String(s), hero = null } = k;

  return function hop(kid) {
    /* ---------- saved on this iPad (through store.js), backed up to Firebase ---------- */
    const KEY = `hop.${kid.id}`;
    // (berries = coins: the name stayed so saved progress carries over)
    drawMe = hero && ((g, ...at) => hero.draw(g, kid.id, ...at));
    // { best: {easy, fast}, berries, far, runs, runner, basket: [emoji], ow: 'cartoon'|'mine', owData, mode, mute, picked }
    const saved = Object.assign({ best: {}, berries: 0, far: 0, runs: 0, runner: 'pip', ow: 'cartoon', owData: null, mode: 'easy', mute: false }, device.get(KEY) || {});
    if (saved.picked == null) saved.picked = saved.runs > 0;
    const isOpen = (it) => !it.need || saved.berries >= it.need;
    const fixPicks = () => {
      // the first time a player with a character comes here, they run as themselves (unless they'd chosen a special runner)
      if (hero && !saved.metMe && hero.of(kid.id).kind !== 'emoji') { if (saved.runner === 'pip') saved.runner = 'me'; saved.metMe = true; }
      if (!isOpen(RUNNERS.find((r) => r.id === saved.runner) || { need: 1e9 })) saved.runner = 'pip';
      saved.basket = (saved.basket || []).filter((em) => FRUITS.some((f) => f.em === em && isOpen(f)));
      if (saved.basket.length < 2) saved.basket = FRUITS.filter((f) => !f.need).map((f) => f.em);
      if (saved.ow === 'mine' && !saved.owData) saved.ow = 'cartoon';
    };
    fixPicks();
    const keep = () => {
      if (!device.set(KEY, saved)) { const d = saved.owData; saved.owData = null; device.set(KEY, saved); saved.owData = d; }
    };

    const BK = `hop-${kid.id}`;
    let heard = false, pending = false;
    const pack = () => ({ best: saved.best, berries: saved.berries, far: saved.far, runs: saved.runs, owData: saved.owData || null,
      picks: { runner: saved.runner, basket: saved.basket, ow: saved.ow }, at: Date.now() });
    function absorb(rec) {
      let changed = false, missing = false;
      for (const m of Object.keys(MODES)) {
        const b = rec.best?.[m];
        if (typeof b === 'number' && !(saved.best[m] >= b)) { saved.best[m] = b; changed = true; }
        if ((saved.best[m] || 0) > (rec.best?.[m] || 0)) missing = true;
      }
      for (const f of ['berries', 'far', 'runs']) {
        if ((rec[f] || 0) > saved[f]) { saved[f] = rec[f]; changed = true; }
        if (saved[f] > (rec[f] || 0)) missing = true;
      }
      if (rec.owData && !saved.owData) { saved.owData = rec.owData; changed = true; }
      if (saved.owData && saved.owData !== rec.owData) missing = true;
      if (rec.picks && !saved.picked) {
        Object.assign(saved, { runner: rec.picks.runner || 'pip', basket: rec.picks.basket || saved.basket, ow: rec.picks.ow || 'cartoon' });
        saved.picked = true; changed = true;
      }
      fixPicks();
      return { changed, missing };
    }
    function backup() {
      if (!live?.shared) return;
      if (!heard) { pending = true; return; }
      live.reset(BK, pack()).catch(() => {});
    }
    const sibs = {};
    if (live?.shared) {
      const stop = live.watch(BK, (rec) => {
        heard = true;
        const { changed, missing } = absorb(rec || {});
        if (changed) { keep(); owBuf = null; if (state === 'menu') renderMenu(); }
        if (missing || pending) { pending = false; backup(); }
      }, () => {});
      onCleanup(() => stop?.());
      for (const o of others(kid)) {
        const s = live.watch(`hop-${o.id}`, (rec) => {
          sibs[o.id] = { name: o.name, best: rec?.best || {} };
          if (state === 'menu') renderMenu();
        }, () => {});
        onCleanup(() => s?.());
      }
    }

    app.innerHTML = soloShell(kid, '🍎 Fruit Hop', `
      <div class="roll hop">
        <canvas class="roll-canvas"></canvas>
        <div class="roll-hud hidden">
          <a class="roll-round" href="${playHref(kid)}" aria-label="Back to Play">‹</a>
          <div class="roll-pill" data-r="dist">📏 0 m</div>
          <div class="roll-pill hop-hearts" data-r="hearts"></div>
          <div class="roll-pill" data-r="berries"><i class="hop-coin"></i> 0</div>
          <div class="roll-grow"></div>
          <button class="roll-round" data-r="mute" aria-label="Sound on or off">🔊</button>
          <button class="roll-round" data-r="menu" aria-label="Stop and go to the menu">☰</button>
        </div>
        <div class="roll-hint hidden" data-r="hint"></div>
        <div class="roll-screen" data-r="menuScreen"><div class="roll-panel">
          <a class="roll-round roll-back" href="${playHref(kid)}" aria-label="Back to Play">‹</a>
          <h2>🍎 Fruit Hop</h2>
          <p class="roll-sub">Tap to jump over the fruit. Tap again in the air to jump higher!</p>
          <div class="roll-points" data-r="points"></div>
          <button class="roll-mine" data-r="mine"></button>
          <div class="roll-levels" data-r="modes"></div>
          <div class="hop-bests" data-r="bests"></div>
          <div class="roll-row"><button class="roll-big" data-r="go">▶ Run!</button></div>
          <p class="roll-sub roll-note" data-r="next"></p>
        </div></div>
        <div class="roll-screen hidden" data-r="dressScreen"><div class="roll-panel">
          <button class="roll-round roll-back" data-r="dressBack" aria-label="Back">‹</button>
          <h2>🎨 My Runner</h2>
          <div class="hop-runners" data-r="runners"></div>
          <div class="roll-label">🧺 Fruit basket <small>tap the fruit you want to jump over</small></div>
          <div class="roll-opts" data-r="fruits"></div>
          <div class="roll-label">🔊 Ow! sound</div>
          <div data-r="ow"></div>
          <div class="roll-row"><button class="roll-big" data-r="dressDone">Done</button></div>
        </div></div>
        <div class="roll-screen hidden" data-r="overScreen"><div class="roll-panel">
          <div class="roll-result" data-r="overDist"></div>
          <div data-r="overBest"></div>
          <div class="roll-starsline" data-r="overBerries"></div>
          <div class="roll-targets" data-r="overZone"></div>
          <div data-r="overUnlock"></div>
          <div class="roll-row"><button class="roll-big" data-r="again">↺ Run again</button><button class="roll-big ghost" data-r="toMenu">☰ Menu</button></div>
        </div></div>
      </div>`);
    const root = app.querySelector('.hop');
    const $ = (n) => root.querySelector(`[data-r="${n}"]`);
    const hud = root.querySelector('.roll-hud'), hintEl = $('hint');
    const show = (el, on) => el.classList.toggle('hidden', !on);

    /* ---------- sound ---------- */
    const REC_MS = 4000, OW_MAX = 3.5, OW_LEVEL = 0.28, OW_BOOST = 18;
    let ac = null, owBuf = null, owLoading = null;
    const audio = () => {
      try {
        ac = getAudio();
      } catch {}
    };
    function tone(f, d = 0.12, type = 'sine', v = 0.14, to = 0, at = 0) {
      if (!ac || saved.mute) return;
      try {
        const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, t);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
        g.gain.setValueAtTime(v, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + d);
        o.connect(g).connect(ac.destination);
        o.start(t); o.stop(t + d + 0.05);
      } catch {}
    }
    let noise = null;
    function splatSound() {
      if (!ac || saved.mute) return;
      try {
        if (!noise) {
          noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
          const d = noise.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
        }
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0.5;
        s.connect(f).connect(g).connect(ac.destination); s.start();
      } catch {}
    }
    function cartoonOw(p) {
      // a sawtooth "voice" through two moving vowel filters: "aah" sliding to "ooo" makes "ow"
      const t = ac.currentTime, d = 0.5;
      const o = ac.createOscillator(), out = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(300 * p, t);
      o.frequency.linearRampToValueAtTime(430 * p, t + 0.07);
      o.frequency.exponentialRampToValueAtTime(220 * p, t + d);
      vib.frequency.value = 7; vg.gain.value = 10 * p; vib.connect(vg).connect(o.frequency);
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.9, t + 0.03);
      out.gain.setValueAtTime(0.9, t + d * 0.55);
      out.gain.exponentialRampToValueAtTime(0.001, t + d);
      for (const [f0, f1, gain, q] of [[820, 340, 1, 7], [1250, 680, 0.55, 8], [2600, 2350, 0.12, 6]]) {
        const bp = ac.createBiquadFilter(), g = ac.createGain();
        bp.type = 'bandpass'; bp.Q.value = q;
        bp.frequency.setValueAtTime(f0 * p ** 0.3, t);
        bp.frequency.setValueAtTime(f0 * p ** 0.3, t + 0.08);
        bp.frequency.exponentialRampToValueAtTime(f1 * p ** 0.3, t + d * 0.85);
        g.gain.value = gain;
        o.connect(bp).connect(g).connect(out);
      }
      out.connect(ac.destination);
      o.start(t); vib.start(t); o.stop(t + d + 0.05); vib.stop(t + d + 0.05);
    }
    async function decode(dataUrl) {
      audio();
      const ab = await (await fetch(dataUrl)).arrayBuffer();
      const buf = await new Promise((res, rej) => ac.decodeAudioData(ab, res, rej));
      // trim the quiet bits at either end
      const ch = buf.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]));
      const th = peak * 0.08;
      let a = 0, b = ch.length - 1;
      while (a < b && Math.abs(ch[a]) < th) a++;
      while (b > a && Math.abs(ch[b]) < th) b--;
      // how loud the shout is overall (not just its loudest instant), to set the playback volume
      let sum = 0;
      for (let i = a; i <= b; i++) sum += ch[i] * ch[i];
      const rms = Math.sqrt(sum / Math.max(1, b - a + 1));
      const sr = buf.sampleRate;
      return { buf, peak, rms, start: Math.max(0, a / sr - 0.04), len: Math.min(OW_MAX, (b - a) / sr + 0.2) };
    }
    function loadOw() {
      if (owBuf || owLoading || !saved.owData) return owLoading;
      owLoading = decode(saved.owData).then((r) => { owBuf = r; }).catch(() => {}).finally(() => { owLoading = null; });
      return owLoading;
    }
    // a gentle limiter: anything louder than full volume gets rounded off instead of crackling
    let clipCurve = null;
    function softClip() {
      // the curve covers -2..2 (the half gain squeezes the input into the shaper's -1..1): straight
      // up to 0.7, then a soft bend that never passes 0.98
      if (!clipCurve) {
        clipCurve = new Float32Array(2048);
        for (let i = 0; i < 2048; i++) {
          const x = ((i / 2047) * 2 - 1) * 2, m = Math.abs(x);
          clipCurve[i] = Math.sign(x) * (m < 0.7 ? m : 0.7 + 0.28 * Math.tanh((m - 0.7) / 0.28));
        }
      }
      const half = ac.createGain(), w = ac.createWaveShaper();
      half.gain.value = 0.5; w.curve = clipCurve; w.oversample = '2x';
      half.connect(w);
      return { connect: (n) => w.connect(n), input: half };
    }
    function ow(force) {
      if (!ac || (saved.mute && !force)) return;
      try {
        if (saved.ow === 'mine' && owBuf) {
          // Turn a quiet recording up to a good loud level, with a compressor so loud bits don't crackle.
          const s = ac.createBufferSource(), g = ac.createGain(), c = ac.createDynamicsCompressor(), out = ac.createGain();
          s.buffer = owBuf.buf;
          const rms = owBuf.rms || owBuf.peak / 4;
          g.gain.value = Math.min(OW_BOOST, Math.max(1, OW_LEVEL / Math.max(rms, 0.004)));
          c.threshold.value = -20; c.knee.value = 8; c.ratio.value = 8; c.attack.value = 0.003; c.release.value = 0.25;
          out.gain.value = 1.6;
          s.connect(g).connect(c).connect(out);
          const lim = softClip(); out.connect(lim.input); lim.connect(ac.destination);
          s.start(0, owBuf.start, owBuf.len);
        } else cartoonOw(RUNNERS.find((r) => r.id === saved.runner)?.pitch || 1);
      } catch {}
    }
    const sfx = {
      jump: () => tone(330, 0.18, 'sine', 0.13, 660),
      double: () => tone(520, 0.2, 'triangle', 0.11, 1100),
      land: () => tone(130, 0.07, 'sine', 0.08, 90),
      berry: () => { tone(988, 0.07, 'square', 0.05); tone(1319, 0.16, 'square', 0.05, 0, 0.07); },
      heart: () => [659, 880, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.11, 0, i * 0.08)),
      zone: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, 0, i * 0.09)),
      best: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.18, 'square', 0.05, 0, i * 0.08)),
      over: () => [523, 440, 349, 262].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, 0, 0.5 + i * 0.16)),
    };
    onCleanup(() => audioMode('playback'));

    /* ---------- recording your own "Ow!" ---------- */
    // Up to REC_MS of recording (tap the red button to stop sooner); the timer starts once the microphone is
    // actually listening. Playback is trimmed to the shout itself, at most OW_MAX seconds.
    let recording = false, stopRec = null, recLeft = 0;
    async function record() {
      if (recording) { stopRec?.(); return; }
      audio();
      const note = (t) => { const n = root.querySelector('[data-recnote]'); if (n) n.textContent = t; };
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { note("This iPad can't record here, sorry!"); return; }
      let stream;
      audioMode('play-and-record');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
      } catch {
        audioMode('playback');
        note('The iPad needs to say yes to the microphone. Ask a grown-up to allow it, then try again.');
        return;
      }
      recording = true;
      renderOw();
      const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t));
      let mr;
      try { mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined); } catch { mr = new MediaRecorder(stream); }
      const parts = [];
      mr.ondataavailable = (e) => { if (e.data?.size) parts.push(e.data); };
      const done = new Promise((r) => { mr.onstop = r; });
      const started = new Promise((r) => { mr.onstart = r; setTimeout(r, 800); });
      mr.start();
      await started;
      await new Promise((r) => {
        recLeft = Math.round(REC_MS / 1000);
        const btn = () => root.querySelector('[data-rec]');
        const paint = () => { const b = btn(); if (b) b.textContent = `🔴 Say OW! now… ${recLeft} · tap when done`; };
        paint();
        const iv = setInterval(() => { recLeft--; paint(); }, 1000);
        const to = setTimeout(finish, REC_MS);
        function finish() { clearInterval(iv); clearTimeout(to); stopRec = null; r(); }
        stopRec = finish;
      });
      try { mr.stop(); } catch {}
      await done;
      stream.getTracks().forEach((t) => t.stop());
      recording = false;
      // back to full-volume speaker sound: a fresh audio player in "playback" mode
      audioMode('playback');
      ac = await freshAudio();
      const blob = new Blob(parts, { type: mr.mimeType || type || 'audio/mp4' });
      const url = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r(null); f.readAsDataURL(blob); });
      let got = null;
      if (url && url.length < 600000) { try { got = await decode(url); } catch {} }
      if (!got || got.peak < 0.02) {
        renderOw();
        note("I couldn't hear an Ow! Try again, nice and loud.");
        return;
      }
      saved.owData = url; saved.ow = 'mine'; owBuf = got;
      keep(); backup();
      renderOw();
      note('Great Ow! 🎉 That plays when you bump a fruit.');
      setTimeout(() => ow(true), 250);
    }

    /* ---------- canvas ---------- */
    const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
    let W = 0, H = 0, S = 60, GY = 0, PX = 0;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = root.clientWidth || innerWidth; H = root.clientHeight || innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      S = Math.min(H / 9.5, W / 13);
      GY = Math.round(H * 0.74);
      PX = W * 0.28;
    }
    addEventListener('resize', resize);
    onCleanup(() => removeEventListener('resize', resize));
    resize();
    const sprites = new Map();
    function sprite(em) {
      let c = sprites.get(em);
      if (!c) {
        c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d');
        g.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(em, 64, 70);
        sprites.set(em, c);
      }
      return c;
    }
    const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

    /* ---------- state ---------- */
    let state = 'menu', run = null, demo = false, pressed = false, clock = 0;
    let parts = [], banner = null, bgFrom = null, bgT = 1, hurtT = 0, overT = 0, jt = 0, lt = 0, passedBest = false;
    let ph = 0, spin = 0, hintShown = false;
    const basketNow = () => saved.basket.slice();
    let fruitList = basketNow();

    function newGame(isDemo) {
      demo = isDemo;
      fruitList = basketNow();
      run = newRun(isDemo ? 'easy' : saved.mode, (Math.random() * 1e9) | 0, fruitList.length);
      parts = []; banner = null; bgFrom = null; bgT = 1; hurtT = 0; overT = 0; passedBest = false; spin = 0;
    }
    function startRun() {
      audio();
      if (saved.ow === 'mine') loadOw();
      newGame(false);
      state = 'ready';
      for (const n of ['menuScreen', 'dressScreen', 'overScreen']) show($(n), false);
      show(hud, true);
      updateHud();
      hintEl.textContent = '👆 Tap to start! Then tap to jump.';
      show(hintEl, true); hintEl.style.opacity = 1; hintShown = true;
      if (!saved.runs) say('Tap to start running. Then tap to jump over the fruit!');
    }
    function toMenu() {
      state = 'menu';
      for (const n of ['dressScreen', 'overScreen']) show($(n), false);
      show(hud, false); show(hintEl, false);
      newGame(true);
      renderMenu();
      show($('menuScreen'), true);
    }

    /* ---------- events from the run ---------- */
    const W2S = (x, y) => [PX + (x - run.x) * S, GY - y * S];
    function burst(x, y, col, n = 12, sp = 5) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v + 2, life: 0.6 + Math.random() * 0.4, col, r: 0.06 + Math.random() * 0.07 });
      }
    }
    function onEvent(e, o) {
      if (demo) return;
      if (e === 'jump') { sfx.jump(); jt = 0.14; }
      else if (e === 'double') { sfx.double(); jt = 0.14; burst(run.x, run.y, '#ffffff', 6, 3); }
      else if (e === 'land') { sfx.land(); lt = 0.12; burst(run.x - 0.2, 0.05, '#ffffffaa', 5, 2); }
      else if (e === 'berry') { sfx.berry(); burst(o.x, o.y, '#ffd23f', 8, 3); }
      else if (e === 'heart' || e === 'bonus') { sfx.heart(); burst(o.x, o.y, '#ff6fa5', 12, 4); }
      else if (e === 'hit') {
        ow(); splatSound(); hurtT = 0.9;
        const em = fruitList[o.f[0]] || '🍎';
        burst(o.x + (o.w || 0.9) / 2, 0.5, JUICE[em] || '#ff4d6d', 18, 6);
      } else if (e === 'zone') {
        const z = zoneOf(o);
        sfx.zone();
        bgFrom = run.zone - 1; bgT = 0;
        banner = { text: `${z.em} ${z.name}!`, t: 0 };
        if (o > saved.far) { saved.far = o; say(`${z.name}!`); }
      } else if (e === 'over') { overT = 0; sfx.over(); }
    }

    /* ---------- drawing ---------- */
    function drawSky(z, cam) {
      const Z = zoneOf(z);
      const g = ctx.createLinearGradient(0, 0, 0, GY);
      g.addColorStop(0, Z.sky[0]); g.addColorStop(1, Z.sky[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, GY + 2);
      if (Z.night) {
        for (let i = 0; i < 60; i++) {
          const x = hash(i) * W, y = hash(i + 99) * GY * 0.7, tw = 0.5 + 0.5 * Math.sin(clock * 2 + i);
          ctx.globalAlpha *= 0.4 + 0.6 * tw; circ(ctx, x, y, 1 + hash(i + 7) * 1.5, '#fff'); ctx.globalAlpha /= 0.4 + 0.6 * tw;
        }
        circ(ctx, W * 0.8, H * 0.16, S * 0.6, '#fff6d6');
        circ(ctx, W * 0.8 + S * 0.22, H * 0.16 - S * 0.12, S * 0.5, Z.sky[0]);
      } else {
        circ(ctx, W * 0.82, H * 0.15, S * 0.95, '#fff7b066');
        circ(ctx, W * 0.82, H * 0.15, S * 0.62, '#fff3a0');
        for (let i = 0; i < 4; i++) {
          const span = W + 300, x = (((hash(i + 3) * span - cam * S * 0.06 - clock * 12) % span) + span) % span - 150, y = H * (0.08 + hash(i + 11) * 0.22), c = S * (0.5 + hash(i) * 0.4);
          ctx.fillStyle = '#ffffffd8';
          for (const [dx, dy, r] of [[0, 0, 1], [0.9, 0.2, 0.75], [-0.9, 0.25, 0.7], [0.4, -0.45, 0.7]]) { ctx.beginPath(); ctx.arc(x + dx * c, y + dy * c, r * c, 0, 7); ctx.fill(); }
        }
      }
      const hills = (col, par, base, a1, a2, f1, f2) => {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, GY + 2);
        for (let sx = 0; sx <= W + 12; sx += 12) {
          const wx = sx / S + cam * par;
          ctx.lineTo(sx, GY - S * (base + a1 * Math.sin(wx * f1) + a2 * Math.sin(wx * f2 + 1.3)));
        }
        ctx.lineTo(W, GY + 2); ctx.fill();
      };
      if (Z.decor === 'palm') {
        ctx.fillStyle = Z.hill; ctx.fillRect(0, GY - S * 1.3, W, S * 1.4);
        ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) { const y = GY - S * (1.15 - i * 0.14), off = ((cam * S * 0.15 + clock * 20 * (i % 2 ? 1 : -1)) % 60 + 60) % 60; ctx.beginPath(); for (let x = -off; x < W; x += 60) { ctx.moveTo(x, y); ctx.lineTo(x + 22, y); } ctx.stroke(); }
      } else hills(Z.hill, 0.1, 2.3, 0.8, 0.4, 0.35, 0.9);
      hills(Z.hill2, 0.25, Z.decor === 'palm' ? 0.35 : 1.0, 0.35, 0.22, 0.7, 1.9);
      // things along the way
      const par = 0.5, gap = 5.5, base = cam * par, from = Math.floor((base - PX / S - 3) / gap), to = Math.ceil((base + (W - PX) / S + 3) / gap);
      for (let i = from; i <= to; i++) {
        if (hash(i) < 0.35) continue;
        const sx = PX + (i * gap + hash(i + 50) * 2 - base) * S, k = 0.8 + hash(i + 9) * 0.5;
        decor(Z, sx, GY, S * k, i);
      }
      if (Z.decor === 'pine') {
        ctx.fillStyle = '#ffffffd0';
        for (let i = 0; i < 40; i++) { const x = ((hash(i) * W + clock * 15 * (0.5 + hash(i + 3)) - cam * S * 0.2) % W + W) % W, y = ((hash(i + 5) * H + clock * 40 * (0.5 + hash(i + 8))) % GY); circ(ctx, x, y, 1.5 + hash(i + 2) * 2, '#ffffffd0'); }
      }
    }
    function decor(Z, x, y, s, i) {
      const c = ctx;
      if (Z.decor === 'tree') {
        c.fillStyle = '#8a5a34'; c.fillRect(x - s * 0.09, y - s * 1.3, s * 0.18, s * 1.3);
        for (const [dx, dy, r] of [[0, -1.6, 0.6], [-0.45, -1.3, 0.45], [0.45, -1.3, 0.45]]) circ(c, x + dx * s, y + dy * s, r * s, '#4fae44');
        for (let j = 0; j < 4; j++) circ(c, x + (hash(i * 4 + j) - 0.5) * s, y - s * (1.2 + hash(i * 7 + j) * 0.6), s * 0.08, '#e5302b');
      } else if (Z.decor === 'palm') {
        c.strokeStyle = '#a0703f'; c.lineWidth = s * 0.16; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 0.3, y - s * 1, x + s * 0.15, y - s * 2); c.stroke();
        for (let j = 0; j < 5; j++) { const a = -Math.PI / 2 + (j - 2) * 0.65; ell(c, x + s * 0.15 + Math.cos(a) * s * 0.5, y - s * 2 + Math.sin(a) * s * 0.3 + s * 0.15, s * 0.55, s * 0.13, a, '#3fae4f'); }
        circ(c, x + s * 0.1, y - s * 1.9, s * 0.1, '#7a4a22'); circ(c, x + s * 0.25, y - s * 1.88, s * 0.1, '#7a4a22');
      } else if (Z.decor === 'bush') {
        for (const [dx, dy, r, col] of [[-0.5, -0.4, 0.5, '#2f8a3e'], [0.4, -0.45, 0.55, '#2f8a3e'], [0, -0.75, 0.6, '#3a9c48']]) circ(c, x + dx * s, y + dy * s, r * s, col);
        circ(c, x + s * 0.2, y - s * 0.9, s * 0.1, '#ff5fa2');
      } else if (Z.decor === 'pine') {
        c.fillStyle = '#6b4a2a'; c.fillRect(x - s * 0.08, y - s * 0.4, s * 0.16, s * 0.4);
        for (let j = 0; j < 3; j++) {
          const by = y - s * (0.3 + j * 0.55), w = s * (0.75 - j * 0.18);
          c.fillStyle = '#2e7d5b'; c.beginPath(); c.moveTo(x - w, by); c.lineTo(x, by - s * 0.8); c.lineTo(x + w, by); c.fill();
          c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x - w * 0.35, by - s * 0.52); c.lineTo(x, by - s * 0.8); c.lineTo(x + w * 0.35, by - s * 0.52); c.fill();
        }
      } else if (Z.decor === 'lamp') {
        c.fillStyle = '#1b1f4a'; c.fillRect(x - s * 0.05, y - s * 1.8, s * 0.1, s * 1.8);
        const glow = c.createRadialGradient(x, y - s * 1.85, 0, x, y - s * 1.85, s * 0.9);
        glow.addColorStop(0, '#ffe8a0cc'); glow.addColorStop(1, '#ffe8a000');
        c.fillStyle = glow; c.fillRect(x - s, y - s * 2.8, s * 2, s * 2);
        circ(c, x, y - s * 1.85, s * 0.18, ['#ffd23f', '#ff8fb1', '#8fe3ff'][i % 3]);
      }
    }
    function drawGround() {
      const xa = run.x - PX / S, xb = run.x + (W - PX) / S;
      for (let z = zoneAt(xa); z <= zoneAt(xb); z++) {
        const Z = zoneOf(z), a = z === zoneAt(xa) ? xa : z * ZONE_LEN, b = Math.min(xb, (z + 1) * ZONE_LEN);
        const sa = PX + (a - run.x) * S, sb = PX + (b - run.x) * S + 1;
        ctx.fillStyle = Z.soil; ctx.fillRect(sa, GY, sb - sa, H - GY);
        ctx.fillStyle = Z.top; ctx.fillRect(sa, GY, sb - sa, S * 0.3);
        ctx.fillStyle = '#00000014';
        for (let i = Math.floor(a / 1.3); i < b / 1.3; i++) {
          const sx = PX + (i * 1.3 - run.x) * S, sy = GY + S * (0.6 + hash(i) * 1.2);
          ctx.beginPath(); ctx.ellipse(sx, sy, S * 0.14, S * 0.08, 0, 0, 7); ctx.fill();
        }
        ctx.fillStyle = Z.top;
        for (let i = Math.floor(a / 0.5); i < b / 0.5; i++) { const sx = PX + (i * 0.5 - run.x) * S; ctx.beginPath(); ctx.arc(sx, GY + S * 0.3, S * 0.14, 0, Math.PI); ctx.fill(); }
        if (z > 0 && a === z * ZONE_LEN) {
          // a signpost where a new place starts
          const sx = sa;
          ctx.fillStyle = '#8a5a34'; ctx.fillRect(sx - S * 0.06, GY - S * 1.5, S * 0.12, S * 1.5);
          ctx.fillStyle = '#c98f55'; rr(ctx, sx - S * 0.8, GY - S * 2.1, S * 1.6, S * 0.7, S * 0.12); ctx.fill();
          ctx.fillStyle = '#3b2a10'; ctx.font = `800 ${Math.round(S * 0.32)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(`${Z.em} ${z * ZONE_LEN}m`, sx, GY - S * 1.75);
        }
      }
    }
    function drawFlag(x, label, col) {
      const [sx] = W2S(x, 0);
      if (sx < -50 || sx > W + 150) return;
      ctx.fillStyle = '#ffffffcc'; ctx.fillRect(sx - 2, GY - S * 2.6, 4, S * 2.6);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(sx + 2, GY - S * 2.6); ctx.lineTo(sx + S * 0.9, GY - S * 2.35); ctx.lineTo(sx + 2, GY - S * 2.1); ctx.fill();
      ctx.font = `800 ${Math.round(S * 0.28)}px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff'; ctx.strokeText(label, sx + 6, GY - S * 2.65); ctx.fillStyle = '#1d2142'; ctx.fillText(label, sx + 6, GY - S * 2.65);
    }
    function drawFruit(em, cx, cy, size, rot = 0, squash = 1) {
      ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(rot); ctx.scale(1, squash);
      const k = size * 1.28;
      ctx.drawImage(sprite(em), -k / 2, -k / 2, k, k);
      ctx.restore();
    }
    function shadow(x, w, k = 1) {
      const [sx] = W2S(x, 0);
      ctx.fillStyle = `rgba(0,0,0,${0.16 * k})`; ctx.beginPath(); ctx.ellipse(sx, GY + 2, w * S * 0.5 * k, S * 0.09, 0, 0, 7); ctx.fill();
    }
    function drawObs(o) {
      const em = (i) => fruitList[o.f[i] ?? o.f[0]] || '🍎';
      if (o.hit) {
        const [sx] = W2S(o.x + o.w / 2, 0);
        ctx.fillStyle = (JUICE[em(0)] || '#ff4d6d') + '99'; ctx.beginPath(); ctx.ellipse(sx, GY + 3, o.w * S * 0.75, S * 0.12, 0, 0, 7); ctx.fill();
        drawFruit(em(0), sx, GY - S * 0.12, S * 0.85, 0, 0.35);
        return;
      }
      if (o.k === 'still' || o.k === 'pair' || o.k === 'tall') {
        shadow(o.x + o.w / 2, o.w);
        const n = o.k === 'pair' ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const [sx, sy] = W2S(o.x + 0.45 + i * 0.9, 0.45);
          drawFruit(em(i), sx, sy, S * 0.9);
        }
        if (o.k === 'tall') { const [sx, sy] = W2S(o.x + 0.45, 1.45); drawFruit(em(1), sx, sy, S * 0.9); }
      } else if (o.k === 'roll') {
        shadow(o.x + o.r, o.w);
        const [sx, sy] = W2S(o.x + o.r, o.r);
        drawFruit(em(0), sx, sy, S * o.r * 2, o.rot);
        if (o.vx) { ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx + S * (0.6 + i * 0.15), sy - S * 0.2 + i * S * 0.2); ctx.lineTo(sx + S * (0.95 + i * 0.15), sy - S * 0.2 + i * S * 0.2); ctx.stroke(); } }
      } else if (o.k === 'bounce') {
        const y = bounceY(o, run.t);
        shadow(o.x + o.r, o.w, 1 - (y - o.r) / 2);
        const [sx, sy] = W2S(o.x + o.r, y), low = y - o.r < 0.08;
        drawFruit(em(0), sx, sy + (low ? S * 0.05 : 0), S * o.r * 2, 0, low ? 0.8 : 1);
      }
    }
    function drawItems() {
      for (const it of run.items) {
        if (it.got) continue;
        const [sx, sy] = W2S(it.x, it.y + Math.sin(clock * 4 + it.x) * 0.08);
        if (sx < -40 || sx > W + 40) continue;
        if (it.k === 'heart') drawFruit('❤️', sx, sy, S * 0.7);
        else drawCoin(sx, sy, S * 0.24, clock * 3 + it.x);
      }
    }
    function drawCoin(x, y, r, a) {
      const w = Math.max(0.15, Math.abs(Math.cos(a)));
      ctx.save(); ctx.translate(x, y); ctx.scale(w, 1);
      circ(ctx, 0, 0, r, '#c98a0b');
      circ(ctx, -r * 0.06, -r * 0.04, r * 0.86, '#ffd23f');
      circ(ctx, -r * 0.06, -r * 0.04, r * 0.58, '#f5b915');
      ctx.fillStyle = '#fff6c4'; rr(ctx, -r * 0.16, -r * 0.42, r * 0.2, r * 0.76, r * 0.1); ctx.fill();
      ctx.restore();
    }
    function drawPlayer() {
      const id = saved.runner;
      const air = run.air && !run.over, hurt = hurtT > 0 || run.over;
      let sx = 1, sy = 1;
      if (jt > 0) { sx = 0.88; sy = 1.12; } else if (lt > 0) { sx = 1.12; sy = 0.86; }
      const [x, y] = W2S(run.x, run.y);
      shadow(run.x, 0.7, Math.max(0.3, 1 - run.y / 3));
      const flash = run.inv > 0 && !run.over && Math.floor(clock * 12) % 2 === 0;
      ctx.globalAlpha = flash ? 0.45 : 1;
      drawRunner(ctx, id, x, y, S * 1.45, { ph, t: clock, air, hurt, sx, sy, spin: id === 'rocky' && air ? spin : 0, lie: run.over ? Math.min(1, overT * 3) : 0 });
      ctx.globalAlpha = 1;
      if (hurt) {
        const [hx, hy] = HEAD[id] || HEAD.pip, k = (S * 1.45) / 130;
        const cx = x + hx * k, cy = y + hy * k;
        if (!run.over) for (let i = 0; i < 3; i++) { const a = clock * 6 + (i * Math.PI * 2) / 3; star(ctx, cx + Math.cos(a) * S * 0.35, cy + Math.sin(a) * S * 0.1, S * 0.11, '#ffd23f'); }
        // "OW!" bubble
        const bx = run.over ? x + S * 0.2 : cx + S * 0.55, by = (run.over ? y - S * 1.4 : cy - S * 0.45);
        ctx.fillStyle = '#fff'; rr(ctx, bx - S * 0.5, by - S * 0.3, S * 1.0, S * 0.56, S * 0.2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx - S * 0.25, by + S * 0.2); ctx.lineTo(bx - S * 0.45, by + S * 0.45); ctx.lineTo(bx - S * 0.05, by + S * 0.24); ctx.fill();
        ctx.fillStyle = '#e5302b'; ctx.font = `900 ${Math.round(S * 0.36)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('OW!', bx, by - S * 0.02);
      }
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (bgFrom != null && bgT < 1) {
        drawSky(bgFrom, run.x);
        ctx.globalAlpha = bgT; drawSky(run.zone, run.x); ctx.globalAlpha = 1;
      } else drawSky(run.zone, run.x);
      drawGround();
      if (!demo) {
        const me = saved.best[run.mode.id];
        if (me) drawFlag(me, '⭐ My best', '#ffd23f');
        for (const s of Object.values(sibs)) if (s.best?.[run.mode.id]) drawFlag(s.best[run.mode.id], `🏁 ${s.name}`, '#ff6b4a');
      }
      for (const o of run.obs) drawObs(o);
      drawItems();
      drawPlayer();
      for (const p of parts) { const [x, y] = W2S(p.x, p.y); ctx.globalAlpha = Math.min(1, p.life * 2); circ(ctx, x, y, p.r * S, p.col); }
      ctx.globalAlpha = 1;
      if (banner && banner.t < 2.2) {
        const a = Math.min(1, banner.t * 4, (2.2 - banner.t) * 2);
        ctx.globalAlpha = a;
        const fs = Math.round(Math.min(W / 12, S * 0.8));
        ctx.font = `900 ${fs}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = fs * 0.18; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1d2142'; ctx.strokeText(banner.text, W / 2, H * 0.3 - (1 - a) * 20);
        ctx.fillStyle = '#fff'; ctx.fillText(banner.text, W / 2, H * 0.3 - (1 - a) * 20);
        ctx.globalAlpha = 1;
      }
    }

    /* ---------- screens ---------- */
    const hearts = (n) => '❤️'.repeat(Math.max(0, n)) + '🤍'.repeat(Math.max(0, 3 - n));
    function updateHud() {
      $('dist').textContent = `📏 ${Math.floor(run.x)} m`;
      $('hearts').textContent = hearts(run.hearts);
      $('berries').innerHTML = `${COIN} ${run.berries}`;
      $('mute').textContent = saved.mute ? '🔇' : '🔊';
    }
    const runnerOf = (id) => RUNNERS.find((r) => r.id === id) || RUNNERS[1];
    function nextUnlock() {
      return [...RUNNERS, ...FRUITS].filter((it) => it.need && saved.berries < it.need).sort((a, b) => a.need - b.need)[0];
    }
    function renderMenu() {
      $('points').innerHTML = `${COIN} <b>${saved.berries}</b> <span>coins</span> · 🗺️ <b>${zoneOf(saved.far).em}</b> <span>${esc(zoneOf(saved.far).name)}</span>`;
      const r = runnerOf(saved.runner);
      $('mine').innerHTML = `<canvas class="hop-thumb"></canvas><span><b>🎨 ${esc(r.name)}</b><small>${saved.basket.join('')} · ${saved.ow === 'mine' ? '🎤 My Ow!' : 'Runners, fruit & Ow!'}</small></span>`;
      drawThumb($('mine').querySelector('canvas'), r.id);
      if (r.id === 'me') hero?.ready(kid.id).then(() => { const c = $('mine')?.querySelector('canvas'); if (c && saved.runner === 'me') drawThumb(c, 'me'); });
      $('modes').innerHTML = Object.values(MODES).map((m) => `<button class="roll-level" aria-pressed="${saved.mode === m.id}" data-mode="${m.id}">${m.em} ${m.name}</button>`).join('');
      const mine = saved.best[saved.mode];
      const sib = Object.values(sibs).filter((s) => s.best?.[saved.mode]).map((s) => `${esc(s.name)} ${s.best[saved.mode]} m`);
      $('bests').innerHTML = (mine ? `<span>⭐ My best: <b>${mine} m</b></span>` : '<span>Run as far as you can!</span>') + (sib.length ? `<span class="hop-sib">🏁 ${sib.join(' · ')}</span>` : '');
      const nu = nextUnlock();
      $('next').innerHTML = nu ? `Next: ${nu.em || '🎨'} ${esc(nu.name)} at ${COIN} ${nu.need}` : 'You unlocked everything! 🎉';
    }
    function renderOw() {
      const el = $('ow');
      if (!el) return;
      el.innerHTML = `
        <div class="roll-levels">
          <button class="roll-level" aria-pressed="${saved.ow === 'cartoon'}" data-ow="cartoon">🤖 Cartoon Ow</button>
          <button class="roll-level" aria-pressed="${saved.ow === 'mine'}" data-ow="mine" ${saved.owData ? '' : 'disabled'}>🎤 My Ow</button>
        </div>
        <div class="roll-row">
          <button class="roll-big ${recording ? 'hop-rec' : 'ghost'}" data-rec>${recording ? `🔴 Say OW! now… ${recLeft || ''}` : saved.owData ? '🎤 Record again' : '🎤 Record my Ow!'}</button>
          <button class="roll-big ghost" data-hear>▶ Listen</button>
        </div>
        <p class="roll-sub roll-note" data-recnote>${recording ? 'Shout it close to the iPad! Tap the red button when you’re done.' : `Tap record, then shout "OW!" into the iPad. You have ${Math.round(REC_MS / 1000)} seconds.`}</p>`;
    }
    function renderDress() {
      $('runners').innerHTML = RUNNERS.map((r) => isOpen(r)
        ? `<button class="hop-runner" aria-pressed="${saved.runner === r.id}" data-runner="${r.id}"><canvas class="hop-thumb"></canvas><b>${esc(r.name)}</b><small>${esc(r.about)}</small></button>`
        : `<button class="hop-runner locked" data-lock="${r.id}"><span class="hop-locked-thumb"><canvas class="hop-thumb"></canvas><i>🔒</i></span><b>${esc(r.name)}</b><small>${COIN} ${r.need}</small></button>`).join('');
      root.querySelectorAll('[data-runner], [data-lock]').forEach((b) => drawThumb(b.querySelector('canvas'), b.dataset.runner || b.dataset.lock));
      hero?.ready(kid.id).then(() => { const c = root.querySelector('[data-runner="me"] canvas'); if (c) drawThumb(c, 'me'); });
      $('fruits').innerHTML = FRUITS.map((f) => isOpen(f)
        ? `<button class="roll-opt" aria-label="${f.name}" aria-pressed="${saved.basket.includes(f.em)}" data-fruit="${f.em}">${f.em}</button>`
        : `<button class="roll-opt locked" aria-label="${f.name}, locked" data-flock="${f.em}"><span class="hop-faded">${f.em}</span><small>${COIN}${f.need}</small></button>`).join('');
      renderOw();
    }

    /* ---------- buttons ---------- */
    $('go').onclick = startRun;
    $('again').onclick = startRun;
    $('toMenu').onclick = () => { audio(); toMenu(); };
    $('menu').onclick = () => { audio(); toMenu(); };
    $('mute').onclick = () => { saved.mute = !saved.mute; keep(); updateHud(); };
    $('modes').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      saved.mode = b.dataset.mode; keep(); renderMenu();
    });
    $('mine').onclick = () => { audio(); loadOw(); state = 'dress'; show($('menuScreen'), false); renderDress(); show($('dressScreen'), true); };
    const closeDress = () => { keep(); backup(); toMenu(); };
    $('dressBack').onclick = closeDress;
    $('dressDone').onclick = closeDress;
    $('dressScreen').addEventListener('click', (e) => {
      audio();
      const t = e.target;
      const rn = t.closest('[data-runner]');
      if (rn) { saved.runner = rn.dataset.runner; saved.picked = true; keep(); renderDress(); say(runnerOf(saved.runner).name); return; }
      const lock = t.closest('[data-lock]');
      if (lock) { const r = runnerOf(lock.dataset.lock); say(`Get ${r.need - saved.berries} more coins to unlock ${r.name}!`); return; }
      const fr = t.closest('[data-fruit]');
      if (fr) {
        const em = fr.dataset.fruit, on = saved.basket.includes(em);
        if (on && saved.basket.length <= 2) { say('Keep at least two fruit in the basket!'); return; }
        saved.basket = on ? saved.basket.filter((x) => x !== em) : [...saved.basket, em];
        saved.picked = true; keep(); renderDress();
        return;
      }
      const fl = t.closest('[data-flock]');
      if (fl) { const f = FRUITS.find((x) => x.em === fl.dataset.flock); say(`Get ${f.need - saved.berries} more coins to unlock the ${f.name}!`); return; }
      const o = t.closest('[data-ow]');
      if (o && !o.disabled) { saved.ow = o.dataset.ow; saved.picked = true; keep(); renderOw(); if (saved.ow === 'mine') loadOw()?.then(() => ow(true)) ?? ow(true); else ow(true); return; }
      if (t.closest('[data-rec]')) { record(); return; }
      if (t.closest('[data-hear]')) { if (saved.ow === 'mine') (loadOw() || Promise.resolve()).then(() => ow(true)); else ow(true); }
    });

    /* ---------- input: tap anywhere to jump ---------- */
    function tap() {
      if (state === 'ready') { state = 'play'; hintEl.textContent = '👆 Tap to jump · tap again in the air to jump higher!'; return; }
      if (state === 'play') { pressed = true; if (hintShown && run.x > 25) { hintShown = false; hintEl.style.opacity = 0; } }
    }
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); tap(); });
    const kd = (e) => { if ((e.key === ' ' || e.key === 'ArrowUp') && (state === 'play' || state === 'ready')) { e.preventDefault(); audio(); if (!e.repeat) tap(); } };
    addEventListener('keydown', kd);
    onCleanup(() => removeEventListener('keydown', kd));

    function gameOver() {
      state = 'over';
      const dist = Math.floor(run.x), mode = run.mode.id, old = saved.best[mode];
      const isBest = !old || dist > old;
      if (isBest) saved.best[mode] = dist;
      k.report?.(kid, 'hop', dist); // this week's challenge
      if (dist >= 20) k.won?.();
      const before = saved.berries;
      saved.berries += run.berries;
      saved.runs++;
      const unlocked = [...RUNNERS, ...FRUITS].filter((it) => it.need && before < it.need && saved.berries >= it.need);
      for (const f of unlocked) if (f.em && !saved.basket.includes(f.em)) saved.basket.push(f.em); // new fruit go straight in the basket
      keep(); backup();
      $('overDist').textContent = `📏 ${dist} m`;
      $('overBest').innerHTML = isBest && old ? '<span class="roll-newbest">🏆 New best!</span>' : old ? `<span class="roll-sub">⭐ My best: ${saved.best[mode]} m</span>` : '';
      $('overBerries').innerHTML = `${COIN} +${run.berries} coins`;
      const sib = Object.values(sibs).filter((s) => s.best?.[mode]).map((s) => `🏁 ${esc(s.name)}: ${s.best[mode]} m`);
      $('overZone').innerHTML = `You reached ${zoneOf(run.zone).em} ${zoneOf(run.zone).name}` + (sib.length ? `<br>${sib.join(' · ')}` : '');
      $('overUnlock').innerHTML = unlocked.map((u) => `<div class="roll-unlock">🎁 New: ${u.em || '🎨'} ${esc(u.name)}!</div>`).join('');
      let line = isBest && old ? `New best! ${dist} metres!` : `You ran ${dist} metres!`;
      if (unlocked.length) line += ` You unlocked ${unlocked.map((u) => u.name).join(' and ')}!`;
      setTimeout(() => {
        if (state !== 'over' || !root.isConnected) return;
        show(hud, false); show(hintEl, false); show($('overScreen'), true);
        say(line);
      }, 1500);
    }

    /* ---------- loop ---------- */
    let last = performance.now(), raf = 0;
    function frame(now) {
      if (!root.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      if (run && (state === 'play' || (demo && state !== 'ready'))) {
        const n = 2;
        for (let i = 0; i < n; i++) {
          let p = false;
          if (demo) p = botPress(run);
          else if (i === 0 && pressed) { p = true; pressed = false; }
          step(run, dt / n, p, onEvent);
        }
        ph += dt * speedAt(run, run.x) * 2.1;
        if (run.air) spin = Math.min(Math.PI * 2, spin + dt * 11); else spin = 0;
        if (demo && run.over) newGame(true);
        if (!demo) {
          updateHud();
          const me = saved.best[run.mode.id];
          if (me && !passedBest && run.x > me) { passedBest = true; sfx.best(); banner = { text: '⭐ New best!', t: 0 }; }
          if (run.over) gameOver();
        }
      } else if (run && state === 'over') {
        overT += dt;
        run.x += Math.max(0, 4 - overT * 8) * dt;
      }
      jt = Math.max(0, jt - dt); lt = Math.max(0, lt - dt); hurtT = Math.max(0, hurtT - dt);
      if (bgT < 1) bgT = Math.min(1, bgT + dt / 1.2);
      if (banner) banner.t += dt;
      for (const p of parts) { p.vy -= 18 * dt; p.x += p.vx * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.life -= dt; }
      parts = parts.filter((p) => p.life > 0);
      if (run) draw();
      raf = requestAnimationFrame(frame);
    }
    const vis = () => { last = performance.now(); };
    document.addEventListener('visibilitychange', vis);
    onCleanup(() => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); });

    newGame(true);
    renderMenu();
    raf = requestAnimationFrame(frame);
  };
}
