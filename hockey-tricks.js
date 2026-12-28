/*
 * hockey-tricks.js — 🎯 trick shots: pull back and let go, like a slingshot. One shot to get the puck into the goal, round corners,
 * off the sides, through magic doors; and three stars to pick up on the way. As many tries as you like, and every try starts with
 * the table exactly as it was, so the same pull always does the same thing.
 *
 *   TRICKS          [{ id, name, look, things, puck: [x, y], goal: [half, middle], stars: [[x, y] x 3], sol: [degrees, power], line }]
 *                   sol: a shot that gets all three stars (tests/hockey-tricks.test.mjs plays every one of them; found by a
 *                   robot that tried them all). line: how many seconds of the way you can see before you let go
 *   fly(q, a, pw)   plays one shot without a screen: { goal, stars, t, path, banks }
 *   trickShots(box) the game itself, for hockey.js
 */
import { Sim } from './hockey-sim.js';
import { STEP, clamp } from './hockey-math.js';
import { TRICKS } from './hockey-puzzles.js';
import { RIVALS } from './hockey-tables.js';
export { TRICKS };

export const MOST = 6.5; // seconds a shot may take
/** Everything a Sim needs for this puzzle. */
export const tableOf = (q) => ({ table: { solo: true, drag: 0.2, ...q.table, things: [...q.things, ['gems', { at: q.stars || [] }]] }, seats: [{ side: 2, none: true, goal: q.goal?.[0] ?? 1.7 }], speed: 'fast', to: 1, seed: 7 });
/** The puck on its place, and the goal where it belongs. */
export function ready(sim, q) {
  sim.wait = 0;
  for (const t of sim.things) t.step?.(sim, 0); // (walls and doors are put up in their first step)
  sim.players[0].goal.c = -(q.goal?.[1] || 0); // (their right is our left)
  return sim.puck(q.puck[0], q.puck[1]);
}
/** Lets go: a in degrees (0 is straight away from you, 90 to the right), pw from 0 to 1. */
export function letGo(sim, p, a, pw) {
  const v = sim.max * clamp(pw, 0.15, 1), r = (a * Math.PI) / 180;
  p.vx = Math.sin(r) * v; p.vy = Math.cos(r) * v; p.last = 0; p.touched = sim.t;
  sim.state = 'play';
}
export const snapA = (a) => Math.round(a * 2) / 2, snapP = (p) => Math.round(p * 20) / 20;
/** One shot, without a screen. */
export function fly(q, a, pw, { secs = MOST, every = 6 } = {}) {
  const sim = new Sim(tableOf(q)), p = ready(sim, q), path = [[p.x, p.y]], out = { goal: false, stars: 0, t: 0, path, banks: 0, did: {}, at: [] };
  letGo(sim, p, a, pw);
  let slow = 0;
  const hear = (name, d) => { out.did[name] = (out.did[name] || 0) + 1; if (name === 'gem') { out.stars++; out.at.push(sim.t); } else if (name === 'goal') out.goal = true; else if (name === 'rail') out.banks++; else if (name === 'portal') path.push(null); };
  for (let n = 1; n * STEP <= secs && !out.goal; n++) {
    sim.step(hear);
    if (n % every === 0) path.push([p.x, p.y]);
    slow = Math.hypot(p.vx, p.vy) < 0.5 ? slow + STEP : 0;
    if (slow > 0.4) break;
  }
  out.t = sim.t;
  return out;
}
/** The first part of the way: a point every so often, for `far` units. */
export function wayOf(q, a, pw, far, every = 0.62) {
  const sim = new Sim(tableOf(q)), p = ready(sim, q), dots = [];
  letGo(sim, p, a, pw);
  let gone = 0, next = every * 1.6, jump = false, done = false;
  const hear = (name) => { if (name === 'portal') jump = true; else if (name === 'goal') done = true; };
  for (let n = 0; n < MOST / STEP && gone < far && !done; n++) {
    const x = p.x, y = p.y;
    sim.step(hear);
    if (jump) jump = false; else gone += Math.hypot(p.x - x, p.y - y);
    if (gone >= next) { dots.push([p.x, p.y]); next += every; }
    if (Math.hypot(p.vx, p.vy) < 0.5) break;
  }
  return dots;
}

const SEE = [15, 13, 11.5, 10, 9, 8.5, 8, 7.5]; // how much of the way you can see, in each world

export function trickShots(box) {
  const { $, show, esc, say, shout, kid, saved, keep, later } = box;
  let q = null, st = null, aim = null, from = null, flying = false, tries = 0, got = 0, scored = 0, slow = 0, dots = [], last = [], trail = [], tip = 0, page = null, still = 0;
  const at = (t = q) => TRICKS.indexOf(t), world = (t = q) => Math.floor(at(t) / 4);
  const next = () => TRICKS.find((t) => saved.trick[t.id] == null) || TRICKS.find((t) => saved.trick[t.id] < 3) || TRICKS[0];
  const byId = (id) => TRICKS.find((t) => t.id === id) || TRICKS[0];

  /* ---------- the menu ---------- */
  const seen = new Map();
  let draw2 = null; // (the small pictures: hockey-flat.js)
  function picture(t) {
    if (!seen.has(t.id) && draw2) { const sim = new Sim(tableOf(t)); ready(sim, t); sim.pucks = []; seen.set(t.id, draw2.thumb(sim, t.look, { px: 12, more: (g) => draw2.drawPlain(g, ...t.puck) })); }
    return seen.get(t.id) || '';
  }
  function menu() {
    if (!draw2) import('./hockey-flat.js').then((m) => { draw2 = m; if (saved.tab === 'trick') box.renderMenu(); });
    page ??= world(next());
    const sum = (i) => TRICKS.slice(i * 4, i * 4 + 4).reduce((a, t) => a + (saved.trick[t.id] || 0), 0);
    return `<div class="hk3-worlds">${RIVALS.map((r, i) => `<button data-world="${i}" aria-pressed="${i === page}" aria-label="${esc(r.name)}">${box.face(r.id)}<small>${sum(i) === 12 ? '✅' : `⭐ ${sum(i)}/12`}</small></button>`).join('')}</div>
      <div class="hk3-tricks">${TRICKS.slice(page * 4, page * 4 + 4).map((t) => `<button class="r3-card hk3-trick" data-trick="${t.id}"><img alt="" src="${picture(t)}"><span class="r3-name"><b>${at(t) + 1}</b> ${esc(t.name)}</span><span class="roll-finds">${[0, 1, 2].map((i) => `<i class="${(saved.trick[t.id] || 0) > i ? '' : 'roll-dim'}">⭐</i>`).join('')}</span></button>`).join('')}</div>`;
  }

  /* ---------- one table ---------- */
  function begin(t, hello = true) {
    q = t; tries = tip = 0; last = []; page = world();
    saved.tab = 'trick'; keep();
    const R = RIVALS[page];
    st = box.st();
    box.play({ ev, frame, again: () => begin(q, false), stop() {}, nohint: true });
    st.start({ look: q.look, ...tableOf(q), kits: [{ color: kid.color || '#8b5cf6' }], puck: saved.kit.puck, party: saved.kit.party, who: R.id, emblem: R.em, cheer: true, still: true, pull, tick: () => (flying ? undefined : false), more: draw });
    reset();
    still = 0;
    if (hello) say(at() ? q.name : 'Pull back, and let go! Can you get all the stars in one shot?');
  }
  function reset() {
    st.fresh(); ready(st.sim, q);
    flying = false; aim = from = null; got = scored = slow = 0; dots = []; trail = [];
    hud();
  }
  function hud() {
    $('score').innerHTML = `<div class="hk3-want hk3-shots"><span>🎯</span><b>${at() + 1}</b><small>${esc(q.name)}</small></div><div class="hk3-gems">${[0, 1, 2].map((i) => `<i class="${i < got ? 'on' : ''}">⭐</i>`).join('')}</div>`;
    $('more').innerHTML = tries >= 3 && !flying && tip < 2 ? `<button class="hk3-tip" data-tip>💡<small>${tip ? 'Show me more' : 'Show me more of the way'}</small></button>` : '';
  }
  /** Fingers: pull back from anywhere, let go to shoot. */
  function pull(what, px, py) {
    still = 0;
    if (flying) { if (what !== 'down' || scored || st.sim.t < 0.5) return; miss(true); } // (a tap while it is on its way: try again)
    if (what === 'down') { from = [px, py]; return; }
    if (!from) return;
    if (what === 'cancel') { from = aim = null; dots = []; rest(); return; }
    const [x, y] = q.puck, o = st.spot(x, y), sx = Math.abs(st.spot(x + 1, y)[0] - o[0]) || 30, sy = Math.abs(st.spot(x, y + 1)[1] - o[1]) || 30;
    const dx = (from[0] - px) / sx, dy = (py - from[1]) / sy, L = Math.hypot(dx, dy), was = aim;
    aim = L < 0.35 ? null : { a: snapA((Math.atan2(dx, dy) * 180) / Math.PI), p: snapP(clamp(L / 3.2, 0.3, 1)) };
    if (aim && (was?.a !== aim.a || was?.p !== aim.p)) {
      dots = wayOf(q, aim.a, aim.p, tip > 1 ? 99 : SEE[world()] * (tip ? 2 : 1));
      if (was?.p !== aim.p) st.play('pull', aim.p, 0.06);
    }
    if (!aim) dots = [];
    rest();
    if (what === 'up') { from = null; if (aim) shoot(); }
  }
  /** While you pull, the puck comes along a little. */
  function rest() {
    const p = st.sim.pucks[0], r = aim ? (aim.a * Math.PI) / 180 : 0, k = aim ? aim.p * 1.5 : 0;
    if (p) { p.x = q.puck[0] - Math.sin(r) * k; p.y = q.puck[1] - Math.cos(r) * k; }
  }
  function shoot() {
    const p = st.sim.pucks[0], { a, p: pw } = aim;
    p.x = q.puck[0]; p.y = q.puck[1];
    letGo(st.sim, p, a, pw);
    flying = true; aim = null; dots = []; last = []; trail = [];
    st.play('sling', pw);
    show('hand', false);
    $('more').innerHTML = '';
  }
  function ev(name, d) {
    if (name === 'gem') { got++; hud(); }
    else if (name === 'goal') { scored = st.t; shout(`<small>${got === 3 ? 'Perfect shot!' : 'It’s in!'}</small><b>${'⭐'.repeat(got) || '🎯'}</b>`, 'me', 1300); say(got === 3 ? 'Perfect shot!' : 'It’s in!'); }
  }
  function frame(dt) {
    if (!q || !st?.sim) return;
    if (!flying) { // nobody touches: a hand shows how to pull
      still += dt;
      const on = !from && still > (tries ? 14 : at() < 2 ? 1.2 : 6);
      show('hand', on);
      if (on) { const u = (st.t * 0.55) % 1, [x, y] = st.spot(q.puck[0], q.puck[1] - 3.1 * Math.min(1, u * 1.5), 0.3); $('hand').style.transform = `translate(${x - 22}px, ${y - 6}px)`; $('hand').style.opacity = u > 0.85 ? 0 : 1; }
      return;
    }
    const p = st.sim.pucks[0];
    if (scored) { if (st.t > scored + 1.15) finish(); return; }
    if (p && (!trail.length || Math.hypot(p.x - trail.at(-1)[0], p.y - trail.at(-1)[1]) > 0.5) && trail.length < 90) trail.push([p.x, p.y]);
    slow = p && Math.hypot(p.vx, p.vy) < 2.2 ? slow + dt : 0;
    if (!p || slow > 0.6 || st.sim.t > MOST) return miss();
    if (st.sim.t > 1.6 && !$('more').firstChild) $('more').innerHTML = '<button class="hk3-tip" data-back aria-label="Try again">↺</button>';
  }
  /** Not in: the table goes back to how it was, and your last way stays there as small dots. */
  function miss(quick = false) {
    const close = got === 3, way = trail;
    tries++;
    st.play('back');
    reset();
    last = way;
    if (close) say('So close! All the stars, now the goal!');
    else if (tries === 2 && !quick) say('The little dots show your last shot.');
    else if (tries === 5) say('Tap the light bulb to see more.');
  }
  function finish() {
    const t = q, n = got, was = box.total(), old = saved.trick[t.id], fresh = Math.max(0, n - (old || 0)), nx = TRICKS[(at(t) + 1) % TRICKS.length];
    flying = false; q = null;
    saved.trick[t.id] = Math.max(old || 0, n); keep();
    box.won();
    st.end(true); st.play('win');
    const gifts = box.newKits(was, box.total());
    later(() => {
      box.endCard(`<h2>${n === 3 ? 'Perfect shot! 🎯' : 'You did it! 🎉'}</h2><div class="hk3-big3">${[0, 1, 2].map((i) => `<i class="${i < n ? `on${i >= (old || 0) ? ' new' : ''}` : ''}">⭐</i>`).join('')}</div>
        <div class="roll-targets">${tries ? `${tries + 1} tries` : 'First try!'}${n < 3 ? ' · Can you get all 3 stars in one shot?' : ''}</div>${box.giftHtml(gifts)}
        <div class="roll-row"><button class="roll-big ${n < 3 ? '' : 'ghost'}" data-do="again">↺ Again</button><button class="roll-big r3-next bare" data-do="next"><span>Next ➜<small>${esc(nx.name)}</small></span></button><button class="roll-big ghost" data-do="menu">☰</button></div>`,
      { again: () => begin(t, false), next: () => begin(nx) });
      box.popStars(fresh);
      say(`${n === 3 ? 'Perfect! All three stars!' : `${n || 'No'} ${n === 1 ? 'star' : 'stars'}. Can you get all three?`}${gifts.length ? ` And something new: ${gifts[0].name}!` : ''}`);
    }, 1300);
  }

  /* ---------- drawn on the table ---------- */
  function draw(d) {
    if (!q || !st?.sim) return;
    const [x, y] = q.puck, p = st.sim.pucks[0], c = kid.color || '#8b5cf6', posts = [[x - 0.95, y + 0.25], [x + 0.95, y + 0.25]], dark = !!d.L?.glow;
    if (d.flat) {
      const g = d.g2, dot = ([a, b], r, col) => { g.fillStyle = col; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); };
      for (const k of last) dot(k, 0.07, dark ? '#ffffff88' : '#1d214255');
      dots.forEach((k, i) => dot(k, 0.17 - 0.09 * (i / dots.length), dark ? '#ffffff' : c));
      return;
    }
    const spot = ([a, b], r, col, glow) => d.add(d.at(a, b, 0.035), { m: 'cyl', p: [0, 0, 0], s: [r, r, 0.02], c: col, mat: 1 }, 1, null, glow);
    for (const k of last) spot(k, 0.075, dark ? '#b9c2ff' : '#8f98b8', 0.1);
    dots.forEach((k, i) => spot(k, 0.18 - 0.1 * (i / dots.length), dark ? '#ffffff' : c, 0.4));
    if (flying) return;
    for (const [a, b] of posts) { d.add(d.at(a, b, 0), { m: 'cyl', p: [0, 0, 0.22], s: [0.13, 0.13, 0.22], c, mat: 1 }); d.add(d.at(a, b, 0.48), { m: 'orb', p: [0, 0, 0], s: [0.17, 0.17, 0.17], c: '#ffffff', mat: 1 }); }
    if (p) for (const [a, b] of posts) { const ex = p.x + (a < x ? -0.3 : 0.3), ey = p.y - 0.3, l = Math.hypot(ex - a, ey - b); d.add(d.at((a + ex) / 2, (b + ey) / 2, 0.3, Math.atan2(ey - b, ex - a)), { m: 'cyl', p: [0, 0, 0], s: [0.055, 0.055, l / 2], c: '#ff5b6e', mat: 1, turn: [1, Math.PI / 2] }); }
  }

  return {
    menu, next,
    start: (id) => begin(id ? byId(id) : next()),
    click(b) {
      if (b.dataset.trick) { begin(byId(b.dataset.trick)); return true; }
      if (b.dataset.world) { page = +b.dataset.world; box.renderMenu(); say(RIVALS[page].name); return true; }
      if ('back' in b.dataset) { if (flying && !scored) miss(true); return true; }
      if ('tip' in b.dataset) { tip++; hud(); say(tip > 1 ? 'Now you can see the whole way!' : 'Now you can see more of the way.'); return true; }
      return false;
    },
  };
}
