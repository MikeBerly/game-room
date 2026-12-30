/*
 * wobble3-number.js — Number bridge, for the ones who love numbers: crates with numbers on them stand on the bridge, and it leans
 * to where there is more. Tap a number, and that crate flies up; when both sides are the same, the bridge is level, and that many
 * ducks waddle across and are counted aloud. Too much is not wrong: it leans the other way, and a tap takes the crate off again.
 *
 * It grows with the child: STEPS, one after the other; three good ones in a row go up a step, two muddled ones go down.
 * Nothing has to be read, everything is said.
 */
import { TOP } from './wobble3-stage.js';
import { tower, BLOCK, clamp, lerp, smooth } from './wobble3-looks.js';
import { PLACES } from './wobble3-levels.js';

export const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const pick = (l) => l[Math.floor(Math.random() * l.length)], shuffle = (l) => l.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const HUE = { 1: '#ff5b5b', 2: '#ff9a3c', 3: '#ffc928', 4: '#4fc95f', 5: '#2fb7a8', 6: '#3fa7ff', 7: '#6f7bff', 8: '#a45cff', 9: '#ff5fa2', 10: '#e0524f' };

/** l: what stands on the left; r: what stands on the right already; miss: how many numbers are missing; cards: what there is. */
export const STEPS = [
  { name: 'The same number, to 3', make: () => { const a = int(1, 3); return { l: [a], r: [], miss: 1, cards: [1, 2, 3] }; } },
  { name: 'The same number, to 5', make: () => { const a = int(2, 5); return { l: [a], r: [], miss: 1, cards: near(a, 3, 5) }; } },
  { name: 'One is there: how many more?', make: () => { const a = int(3, 5), b = int(1, a - 1); return { l: [a], r: [b], miss: 1, cards: near(a - b, 3, 5) }; } },
  { name: 'Two crates on the left', make: () => { const a = int(1, 3), b = int(1, 3); return { l: [a, b], r: [], miss: 1, cards: near(a + b, 4, 7) }; } },
  { name: 'To 10', make: () => { const a = int(6, 10), b = int(2, a - 2); return { l: [a], r: [b], miss: 1, cards: near(a - b, 4, 9) }; } },
  { name: 'Two are missing', make: () => { const a = int(5, 9), x = int(1, a - 1), y = a - x; return x === y ? STEPS[5].make() : { l: [a], r: [], miss: 2, cards: shuffle([...new Set([x, y, ...near(x, 4, 8)])].slice(0, 4)).sort((p, q) => p - q) }; } },
  { name: 'Both sides', make: () => { const a = int(3, 6), b = int(2, 6), c = int(Math.max(1, a + b - 10), Math.min(9, a + b - 1)); return { l: [a, b], r: [c], miss: 1, cards: near(a + b - c, 4, 10) }; } },
  { name: 'Take one away', make: () => { const l = [int(1, 4), int(2, 5), int(3, 6)], off = pick([0, 1, 2]), s = l.reduce((p, q) => p + q, 0) - l[off]; return s > 10 || new Set(l).size < 3 ? STEPS[7].make() : { l, r: [s], miss: 0, off, cards: [] }; } },
];
/** n numbers with a in them, from 1 to max, in order. */
function near(a, n, max) { const s = new Set([a]); for (let i = 0; s.size < Math.min(n, max) && i < 90; i++) s.add(clamp(a + int(-3, 3), 1, max)); return [...s].sort((p, q) => p - q); }
export const sum = (l) => l.reduce((a, b) => a + b, 0);
/** Where the crates of one side stand, from the middle outwards. */
export const PLACE = [2.4, 3.75, 1.05];
/** How far it leans when one side has so many more. */
export const tilt = (d) => Math.sign(d) * (0.045 + 0.17 * (1 - Math.exp(-Math.abs(d) / 3.4)));

export function numberMode(G) {
  const { $, book } = G;
  let st = null, q = null, state = 'off', crates = [], th = 0, w = 0, tries = 0, good = 0, muddle = 0, duck = null, asked = 0, last = -1, place = 'garden', n = 0, glow = -1, flying = 0;

  const side = (s) => crates.filter((c) => c.s === s && !c.gone), total = (s) => sum(side(s).map((c) => c.n)), diff = () => total(1) - total(-1);
  function start() {
    st = G.stage(); n = 0; good = muddle = 0; last = -1;
    const cells = Array.from({ length: 10 }, (_, i) => ({ name: `N${i + 1}`, size: 128, draw(g, z) { g.fillStyle = '#fff'; g.beginPath(); g.arc(z / 2, z / 2, z * 0.47, 0, 7); g.fill(); g.fillStyle = '#1d2142'; g.font = `900 ${z * (i === 9 ? 0.6 : 0.76)}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, z / 2, z * 0.545); } }));
    st.pics(cells); next();
  }
  function next() {
    const k = clamp(book.step, 0, STEPS.length - 1); let was = JSON.stringify(q && [q.l, q.r]);
    for (let i = 0; i < 12; i++) { q = STEPS[k].make(); if (JSON.stringify([q.l, q.r]) !== was) break; }
    q.k = k; state = 'choose'; tries = 0; duck = null; asked = G.T; glow = -1; flying = 0;
    const p = PLACES[Math.floor(n / 3) % PLACES.length].id; n++;
    place = p; st.scene({ place, plank: book.plank, tune: 'number' }); st.room = { wide: 7.3, tall: 4.8, lz: st.view?.up ? 0.4 : -0.05 }; st.layout(); st.paint = draw;
    st.actor('me', { ...G.figure(G.kid), m: 0, k: 0.95 }).ride(0, -0.62);
    crates = []; q.l.forEach((m, i) => crates.push(crate(m, -1, i, false))); q.r.forEach((m, i) => crates.push(crate(m, 1, i, false)));
    th = tilt(diff()) * 0.4; w = 0;
    for (let i = 0; i < Math.min(10, q.miss ? sum(q.l) : sum(q.r)); i++) { const a = st.actor(`d${i}`, { who: 'chick', m: 1, k: 0.62 }); a.set(-5.85 - (i % 3) * 0.62, -1.5 + Math.floor(i / 3) * 0.72, TOP); a.face = Math.PI - 0.6; a.yaw = a.face; }
    G.meter(true); G.hud({ help: false, side: `<div class="wb3-count"><span>🐤</span><b>${book.numbers}</b></div>` }); cards(); ask();
  }
  const crate = (m, s, i, mine) => ({ n: m, s, i, mine, x: s * PLACE[i], up: 0, fly: null, gone: false, press: 0 });
  /** Says what stands where. */
  function ask() {
    const L = q.l.map((v) => WORDS[v]).join(' and '), R = q.r.map((v) => WORDS[v]).join(' and ');
    if (!q.miss) G.tells(`It is too heavy here! Which one has to go?`, 5);
    else if (q.miss > 1) G.tells(`${cap(L)} on this side. Two crates have to go on the other side!`, 6);
    else if (!q.r.length) G.tells(q.l.length > 1 ? `${cap(L)} on this side. How many is that?` : `${cap(L)} on this side. Which number makes it level?`, 6);
    else G.tells(`${cap(L)} here, and ${R} there. How many more?`, 6);
  }
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  /** The numbers to choose from. */
  function cards() {
    $('over').innerHTML = q.cards.length ? `<div class="wb3-cardrow">${q.cards.map((c) => `<button data-n="${c}" style="--c:${HUE[c]}" aria-label="${c}"><b>${c}</b><span>${Array.from({ length: c }, () => '<i></i>').join('')}</span></button>`).join('')}</div>` : '';
  }
  const mine = () => crates.filter((c) => c.mine && !c.gone);
  function put(v, el) {
    if (state !== 'choose') return;
    asked = G.T; glow = -1;
    if (mine().length >= q.miss) { // (the last one makes room)
      const o = mine().at(-1); o.gone = true; G.play('back');
    }
    const used = side(1).map((c) => c.i), i = [0, 1, 2].find((j) => !used.includes(j)), c = crate(v, 1, i, true);
    const r = el?.getBoundingClientRect(), h = G.root.getBoundingClientRect(), [x, z] = r ? st.at(r.left + r.width / 2 - h.left, r.top - h.top, -0.4) : [5, -5];
    c.fly = { t: 0, x, z }; crates.push(c); G.play('pick'); G.say(cap(WORDS[v])); flying++; if (glow < 0) hint();
    st.after(0.55, () => { c.fly = null; flying--; if (state !== 'choose') return; G.play('land', Math.min(5, v)); st.shake = Math.max(st.shake, 0.12 + v * 0.03); c.press = 1; const p = st.pos(c.x, 0); st.dust(p[0], -0.4, p[2], 4); st.after(0.85, check); });
  }
  function off(c) {
    if (state !== 'choose' || c.fly) return;
    asked = G.T;
    if (!q.miss) { if (c.s > 0) { c.press = 1; G.play('no'); return; } c.gone = true; G.play('unhook'); G.say(`${cap(WORDS[c.n])} away!`); c.back = st.t; st.after(1, check); return; }
    if (!c.mine) { c.press = 1; G.play('tap'); G.say(cap(WORDS[c.n])); return; }
    c.gone = true; G.play('back');
  }
  function check() {
    if (state !== 'choose' || flying) return;
    const d = diff();
    if (!q.miss) { if (d === 0) return level(); if (side(-1).length < q.l.length) { tries++; muddle++; const c = crates.find((o) => o.gone && o.s < 0); G.tells(d < 0 ? 'Still too heavy! Put it back, and try another one.' : 'Now it is too light! Put it back, and try another one.', 3.6); G.play('no'); st.after(1.5, () => { if (c && state === 'choose') { c.gone = false; c.press = 1; G.play('land', 2); if (tries > 1) glow = q.off; } }); } return; }
    if (d === 0) return level();
    if (mine().length < q.miss) { if (d < 0 && q.miss > 1) { G.tells('And one more!', 2.4); return; } if (d < 0) return; }
    tries++; const more = Math.abs(d);
    G.play('no');
    G.tells(d > 0 ? (more === 1 ? 'Ooh, one too many! Try another number.' : 'Too many! It leans over here. Try a smaller number.') : more === 1 ? 'Nearly! One more. Try the next number.' : 'Not enough yet! Try a bigger number.', 4);
    if (tries >= 2) { glow = sum(q.l) - sum(q.r) - (q.miss > 1 ? mine()[0]?.n || 0 : 0); hint(); }
  }
  /** After two tries the right card nods. */
  function hint() { for (const b of $('over').querySelectorAll('[data-n]')) b.classList.toggle('glow', +b.dataset.n === glow); }

  /* ---------- level: the ducks go across ---------- */
  function level() {
    state = 'level'; const N = total(1);
    G.play('level'); G.shout('<b>Level!</b>', 'gold wb3-at', 1300);
    if (tries === 0) { good++; muddle = 0; } else { good = 0; if (tries > 2) muddle += 2; else muddle++; }
    const L = side(-1).map((c) => WORDS[c.n]), R = side(1).map((c) => WORDS[c.n]), T = L.length > 1 && R.length > 1 ? `${L.join(' and ')} is as much as ${R.join(' and ')}!` : L.length === 1 && R.length === 1 ? `${L[0]} and ${R[0]} are the same!` : L.length === 1 ? `${R.join(' and ')} make ${L[0]}!` : `${L.join(' and ')} make ${R[0]}!`;
    G.tells(cap(T), 3.4);
    $('over').innerHTML = ''; st.actor('me').dance = 1;
    st.after(2.6, () => { if (state !== 'level') return; state = 'ducks'; st.actor('me').dance = 0; duck = { n: Math.min(10, N), at: 0, t: 0 }; $('over').innerHTML = '<div class="wb3-big" data-r="big"></div>'; });
  }
  function ducks(dt) {
    const was = duck.t; duck.t += dt;
    for (let i = 0; i < duck.n; i++) {
      const a = st.actor(`d${i}`), u = duck.t - i * 0.95;
      if (u < 0) continue;
      const x = -5.4 + u * 2.3;
      if (x < -5) { a.walk(-5, -1.0, TOP); if (a.u == null && u > 0.4) a.ride(-5, -1.0); } else if (x < 5.1) a.ride(x, -1.0, Math.abs(Math.sin(u * 9)) * 0.05);
      else if (!a.done) { a.done = 1; a.leap(5.85 + (i % 3) * 0.66, -1.5 + Math.floor(i / 3) * 0.72, TOP, { dur: 0.45, high: 0.5, then: (o) => { o.face = Math.PI + 0.6; o.dance = 1; } }); }
      if (was - i * 0.95 < 2.15 && u >= 2.15) { G.play('num', i + 1); G.say(WORDS[i + 1]); const el = $('big'); if (el) { el.textContent = i + 1; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } }
    }
    if (duck.t > duck.n * 0.95 + 4) done();
  }
  function done() {
    state = 'done'; duck = null; $('over').innerHTML = '';
    let step = book.step; const up = good >= 3 && step < STEPS.length - 1, down = muddle >= 3 && step > 0;
    if (up) { step++; good = 0; } else if (down) { step--; muddle = 0; good = 0; }
    const news = book.number(step); G.won();
    st.party(70); G.play('cheer', 1); G.shout(`<b>${pick(['Hooray!', 'Super!', 'Well done!'])}</b>`, 'gold wb3-at', 1500);
    if (news.length) { G.say(`Something new: ${news.at(-1).name}!`); G.bubble(`${news.at(-1).em} ${news.at(-1).name}!`, 3); }
    st.after(news.length ? 3 : 1.9, () => state === 'done' && next());
  }

  /* ---------- every picture ---------- */
  function tick(dt) {
    if (state === 'off') return;
    const d = diff() - sum(crates.filter((c) => c.fly).map((c) => c.n)), aim = state === 'choose' && d ? tilt(d) : 0; // (a crate in the air weighs nothing yet)
    w += (17 * (aim - th) - 3.4 * w) * dt; th += w * dt; st.th = th;
    for (const c of crates) { if (c.fly) c.fly.t += dt; c.press = Math.max(0, c.press - dt * 2.4); c.k = c.gone ? Math.max(0, (c.k ?? 1) - dt * 4) : Math.min(1, (c.k ?? 1) + dt * 4); }
    const el = G.level, x = clamp(-th / 0.3, -1, 1).toFixed(3); if (el && el.dataset.x !== x) { el.dataset.x = x; el.style.setProperty('--x', x); el.classList.remove('bad'); }
    const m = st.actor('me'); if (m.u == null) m.ride(0, -0.62); m.wave = state === 'level' ? 1 : 0;
    if (state === 'ducks') ducks(dt);
    if (state === 'choose' && G.T - asked > 15 && G.free) { asked = G.T; if (last !== q) { last = q; ask(); } else { glow = q.miss ? sum(q.l) - sum(q.r) - sum(mine().map((c) => c.n)) : glow; if (glow > 0) hint(); G.tells(q.miss ? 'Tap a number!' : 'Tap a crate on this side!', 3); } }
  }
  function draw(d) {
    for (const c of crates) {
      if (!c.k) continue;
      const H = c.n * BLOCK, k = c.k ?? 1; let P;
      if (c.fly) { const u = smooth(c.fly.t / 0.55), [x, , z] = st.pos(c.x, 0.02, 0); P = st.pose(lerp(c.fly.x, x, u), lerp(-2.4, 0, u), lerp(c.fly.z, z, u) + Math.sin(u * Math.PI) * 2.4, st.th * u, lerp(0.7, 1, u)); } else P = st.tilted(c.x, 0.02 + (c.gone ? (1 - k) * 2 : 0), 0.05, st.th, k * (1 - c.press * 0.06));
      const own = !q.miss && c.s < 0 && glow === c.i;
      d.model(P, tower(c.n, HUE[c.n]), k, (own ? 0.2 + 0.15 * Math.sin(st.t * 7) : 0) + c.press * 0.15);
      // its number, on top
      const at = c.fly ? [P[0], P[1], P[2]] : st.pos(c.x, 0.02, -0.3), up = H * k + 0.52, s = c.fly ? 0 : Math.sin(st.th);
      st.label(d, `N${c.n}`, at[0] + s * up, at[1] - 0.45, at[2] + up, 0.98 * k);
    }
  }
  return {
    start, stop() { state = 'off'; G.meter(false); crates = []; }, tick, title: () => 'Number bridge', again() { G.enter('number'); }, running: () => state !== 'off',
    get q() { return q; }, get state() { return state; }, get crates() { return crates; }, get th() { return th; }, step: (k) => { book.step = k; next(); },
    sets: (toggle) => `<div class="wb3-steps">${STEPS.map((s, i) => toggle(`step${i}`, `${i + 1}`, ['1 to 3', '1 to 5', '… and?', '2 + 1', 'to 10', '? + ?', '2 = 2', 'away'][i], i === book.step)).join('')}</div>`,
    set(id) { if (id.startsWith('step')) { book.step = +id.slice(4); good = muddle = 0; next(); } },
    down(id, px, py) { if (state !== 'choose') { if (state === 'ducks') G.play('tap'); return; } let best = null; for (const c of crates) { if (c.gone) continue; const [x, , z] = st.pos(c.x, 0); for (let h = 0.2; h < c.n * BLOCK + 0.9; h += 0.4) { const [a, b] = st.spot(x + Math.sin(st.th) * h, -0.4, z + h), e = Math.hypot(a - px, b - py); if (e < 0.72 * st.unit && (!best || e < best.e)) best = { e, c }; } } if (best) off(best.c); },
    click(el, o) { if (o.n) { put(+o.n, el); return true; } return false; },
    key(e, on) { if (on && !e.repeat && q?.cards.includes(+e.key)) put(+e.key, $('over').querySelector(`[data-n="${e.key}"]`)); },
  };
}
