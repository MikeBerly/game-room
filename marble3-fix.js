/*
 * marble3-fix.js — Fix it! For the ones who love numbers: a machine with one piece missing, and three pieces to choose from. A
 * tap is enough: the piece flies into the gap and a marble tries it. The wrong ones miss, kindly. Then you choose a number, and
 * that many marbles roll through, with their numbers on them, and are counted aloud.
 *
 * The machines: marble3-fixes.js (a robot has shown that ten marbles get through each of them, and that the wrong pieces miss).
 */
import { MACHINES } from './marble3-fixes.js';
import { parse, parseHand } from './marble3-text.js';
import { KINDS, sizeOf } from './marble3-sim.js';
import { FRAME } from './marble3-stage.js';
import { NAMES } from './marble3-play.js';

export const FIXES = MACHINES.map(([place, on, ...holes], i) => ({ id: `fix${i + 1}`, n: i, place, on, holes: holes.map((h) => { const [p, ...wrong] = h.split(' '); return { p, wrong }; }) }));
export const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const pick = (l) => l[Math.floor(Math.random() * l.length)], shuffle = (l) => l.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
const GAP = 1.3; // seconds from one marble to the next

/** A machine with one piece out of it: { items, gone, offers: [{ k, r, right }, …] }. */
export function broken(f, h = pick(f.holes)) {
  const all = parse(f.on), [p] = parse(h.p), items = all.filter((q) => !(q.k === p.k && q.x === p.x && q.y === p.y)), z = sizeOf(p);
  const wrong = shuffle(h.wrong).slice(0, 2).map((w) => { const [, k, r] = /^([a-z]+)(\d?)$/.exec(w), s = KINDS[k]; return { k, r: +(r || 0), x: p.x, y: p.y + z.h - s.h }; });
  return { items, gone: p, offers: shuffle([{ ...p, right: true }, ...wrong]) };
}

export function fixMode(G) {
  const { $, book, saved } = G;
  let st = null, b = null, F = null, Q = null, state = 'off', fly = null, count = 0, want = 0, misses = 0, asked = 0, laid = null, off = [], find = 0, found = false, met = 0, nudges = 0;

  const nextOf = () => { const from = saved.fixAt || 0, l = [...FIXES.slice(from), ...FIXES.slice(0, from)]; return l.find((f) => !saved.fix[f.id]) || FIXES[from % FIXES.length]; };
  function start(f = nextOf()) {
    F = f; Q = broken(f); st = G.stage(); b = G.bench(); b.open = false;
    state = 'choose'; count = 0; misses = 0; nudges = 0; asked = G.T; laid = null; off = []; fly = null; find = 0;
    st.marble(G.marbleOf(G.kid)); st.pics([{ name: 'gap', size: 128, draw: (g, z) => { g.fillStyle = '#ffb31f'; g.beginPath(); g.arc(z / 2, z / 2, z * 0.48, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `900 ${z * 0.74}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`; g.fillText('?', z / 2, z * 0.54); } }, ...Array.from({ length: 10 }, (_, i) => `n${i + 1}`), ...Array.from({ length: 10 }, (_, i) => `m${i + 1}`)]);
    st.scene({ place: f.place, items: Q.items, send: 'p', gap: GAP, room: innerWidth < innerHeight * 1.08 ? null : { foot: Math.min(212, innerHeight * 0.235), side: 40, x0: 130, x1: 40 } });
    st.more = draw; shelf();
    G.hud({ go: false, help: true, undo: false, quick: false, plate: `<b>${f.n + 1}</b>Fix it!` });
    numbers(false);
    G.tells(pick(['Oh no, a piece is missing! Which one fits?', 'Can you fix it? Which piece is missing?', 'There’s a gap! Which piece goes there?']), 5);
  }
  /** The three pieces, each on a card of its own. */
  function shelf() {
    b.give = Q.offers.map((p, i) => ({ key: `f${i}`, i, p: { k: p.k, r: p.r || 0 }, n: 1, left: off.includes(i) || laid === i ? 0 : 1, up: 0 }));
    if (state === 'number' || state === 'roll') b.give = [];
    st.arrange = shelf3; shelf3();
  }
  function shelf3() {
    b.arrange();
    const t = st.tray; if (!t) return;
    const V = st.view, s = V.f / (V.D - 0.62), n = 3, a = st.up ? 20 : 130, e = V.W - (st.up ? 20 : 40), w = (e - a) / n, X = (sx) => V.ex + ((sx - V.W / 2) / s) * t.K;
    t.list.forEach((q) => { const i = q.g.i, K = KINDS[q.p.k], m = a + w * (i + 0.5), k = Math.min(1.7, (w - 50) / (K.w * s), (V.foot - FRAME * V.px - 44) / (K.h * s)); Object.assign(q, { x: X(m), k, card: true, c: '#fffaf0', box: [m - w / 2, V.bottom + FRAME * V.px - 6, m + w / 2, V.H] }); });
  }
  /** The gap: a dotted line round it, and a question mark. */
  function draw(d) {
    if (state === 'choose' && !fly) { const k = 0.5 + 0.5 * Math.sin(st.t * 4); d.frameOf(Q.gone, sizeOf(Q.gone), '#ffd23f', 0.06 + 0.03 * k, 0.3); const s = sizeOf(Q.gone), P = d.at(Q.gone.x + s.w / 2, Q.gone.y + s.h / 2, 0.45), z = Math.min(0.7, Math.min(s.h, s.w) * 0.42) * (1 + 0.1 * k); d.add(P, { m: 'pic', p: [0, 0, 0], s: [z, 1, z], c: '#ffffff', pic: 'gap', mat: 11 }, 1, null, 0.7); }
    if (fly) { const u = Math.min(1, fly.t / 0.45), e = u * u * (3 - 2 * u), x = fly.x + (fly.p.x - fly.x) * e, y = fly.y + (fly.p.y - fly.y) * e - Math.sin(u * Math.PI) * 1.2; st.hands = [{ p: fly.p, x, y, k: 1, at: null, tx: x, ty: y }]; }
  }
  function choose(i) {
    if (state !== 'choose' || fly || off.includes(i)) return;
    const o = Q.offers[i], q = st.tray.list.find((g) => g.g.i === i), [x, y] = q ? st.board((q.box[0] + q.box[2]) / 2, (q.box[1] + q.box[3]) / 2, -0.8) : [6, 9], s = sizeOf(o);
    laid = i; fly = { p: { ...o }, x: x - s.w / 2, y: y - s.h / 2, t: 0, i }; G.play('pick'); G.bubble(''); shelf();
    if (G.free) G.aside(`The ${NAMES[o.k]}!`);
  }
  function arrived() {
    const o = Q.offers[fly.i], p = { k: o.k, x: o.x, y: o.y, ...(o.r ? { r: o.r } : {}) };
    fly = null; st.hands = []; state = 'try'; Q.now = p;
    st.lay([...Q.items, p]); st.land(p); G.play('snap'); met = 0;
    st.after(0.35, () => { if (state !== 'try') return; st.go(ev); });
  }
  function ev(name, p, m) {
    if (state === 'try') {
      if (p?.it === Q.now && !met) met = st.clock || 0.01;
      if (name === 'over') { const ok = st.m.won, now = Q.now; met = 99; st.after(ok ? 0.5 : 0.4, () => { if (Q.now === now) (ok ? right : wrong)(); }); }
      return;
    }
    if (state !== 'roll') return;
    if (name === 'cup') { count = p.n; const n = count; G.shout(`<b>${n}</b>`, 'gold mb3-num', 900); G.play('num', n); G.say(NUMBERS[n]); }
    if (name === 'over') st.after(0.9, counted);
  }
  function wrong() {
    if (state !== 'try') return;
    misses++; state = 'choose'; asked = G.T; off.push(laid); laid = null;
    st.halt(); st.dots = []; st.lay(Q.items); shelf(); G.play('back'); st.mood('oh');
    G.tells(pick(['Hmm, the marble went the wrong way! Try another one.', 'Not that one! Try another.', 'That was funny! Which one now?']), 3.5);
    if (off.length > 1) hint();
  }
  const hint = () => { const i = Q.offers.findIndex((o) => o.right); for (const q of st.tray?.list || []) q.glow = q.g.i === i; };
  function right() {
    if (state !== 'try') return;
    laid = null; state = 'number'; shelf();
    Q.fresh = !saved.fix[F.id]; Q.marbles = book.mended(F.id); saved.fixAt = (F.n + 1) % FIXES.length; book.keep();
    st.halt(); st.dots = []; st.mood('dance'); G.play('best'); st.confetti(6, 3, 50, 0, -5);
    G.shout('<b>Fixed!</b>', 'gold', 1300); G.tells('You fixed it! How many marbles?', 4);
    numbers(true); G.won();
  }
  /** One to ten, to choose how many marbles roll. */
  function numbers(on) {
    $('over').innerHTML = on ? `<div class="mb3-nums">${Array.from({ length: 10 }, (_, i) => `<button data-num="${i + 1}">${i + 1}</button>`).join('')}<button class="mb3-nx" data-fix="next" aria-label="Next">▶</button></div>` : '';
  }
  function roll(n) {
    if (state !== 'number') return;
    want = n; count = 0; state = 'roll'; numbers(false); G.bubble(''); found = n === find;
    if (found) { G.play('best'); G.say(`Yes, ${NUMBERS[n]}!`); st.hearts(2, 8, 8); } else G.say(`${NUMBERS[n]} marble${n > 1 ? 's' : ''}!`);
    st.send = 'p'.repeat(n); st.gap = GAP; st.lay(st.items); st.go(ev); number();
  }
  /** Each marble has its number on it; the bucket shows how many there are. */
  const number = () => { for (const m of st.marbles) m.num = m.n + 1; };
  function counted() {
    if (state !== 'roll') return;
    state = 'number'; st.mood('dance'); G.play('cheer'); st.confetti(6, 3, 60, 0, -5); G.shout(`<b>${count}</b>`, 'gold mb3-num', 1500); G.say(`${NUMBERS[count]} marble${count > 1 ? 's' : ''}!`);
    // the next number is for them to find; any other one is fine too
    let n = count; while (n === count || n === find) n = 1 + Math.floor(Math.random() * 10);
    find = n;
    st.after(1.5, () => { if (state !== 'number') return; st.halt(); st.dots = []; st.mood('idle'); numbers(true); G.tells(`Can you find the ${find}?`, 6); });
    if (Q.marbles?.length) { const m = Q.marbles.pop(); Q.marbles = null; st.after(4.2, () => G.say(`And you have a new marble: ${m.name}!`)); }
  }
  return {
    start, choose, roll, get state() { return state; }, get Q() { return Q; }, get F() { return F; }, get count() { return count; },
    title: () => 'Fix it!', again: () => G.enter('fix', F), stop() { state = 'off'; if (st) { st.more = null; st.hands = []; st.arrange = () => b.arrange(); } $('over').innerHTML = ''; },
    tick(dt) {
      if (fly && (fly.t += dt) > 0.47) arrived();
      // (the wrong piece: a moment to see where it goes, then the next try)
      if (state === 'try' && st.running && st.plan && !st.plan.won && met < 99 && st.clock > (met ? met + 2.6 : 9)) wrong();
      if (state === 'roll') number();
      if (state === 'roll' || state === 'number') for (const p of st.parts) if (p.k === 'cup') p.count = p.n; // (it counts along)
      if (state === 'choose' && !fly && G.T - asked > 14) { asked = G.T; if (misses || nudges++) { hint(); G.tells('Try this one!', 3); } else { st.mood('hello'); G.tells('Which one fits into the gap? Tap it!', 3.5); } }
    },
    frame(dt) { b.frame(dt); if (fly || state !== 'choose') st.busy = true; },
    /** Anywhere on the shelf counts for the piece above it. */
    bench() {}, tapAt(x, y) { const q = st?.tray?.list.find((g) => !g.gone && x >= g.box[0] && x <= g.box[2] && y >= g.box[1]); if (q) choose(q.g.i); },
    click(el, q) {
      if (q.num) { roll(+q.num); return true; }
      if (q.fix === 'next') { G.enter('fix', FIXES[(F.n + 1) % FIXES.length]); return true; }
      if (q.r === 'help') { if (state === 'choose') { asked = G.T; hint(); G.tells('Try this one!', 3); } else if (state === 'number') { G.tells(find ? `Can you find the ${find}?` : 'Tap a number!', 3); $('over').querySelector(`[data-num="${find}"]`)?.classList.add('look'); } return true; }
      return false;
    },
  };
}
export { parseHand };
