/*
 * hockey-numbers.js — 🔢 number shoot: a voice asks for a number, and you hit the puck at the sign that has it. The table slopes a
 * little, so the puck always comes back. Nobody plays against you, a wrong sign is only named, and after two wrong ones the right
 * sign glows. Three stars for no more than one wrong.
 *
 *   NUMBERS             the levels: { id, name, em, look, kind, from, to, signs, n (how many questions), ... }
 *   ask(lv, k, rnd)     question number k: { show (on the card), say, yes (said when it's right), answer, signs: [rows of numbers] }
 *   numberShoot(box)    the game itself, for hockey.js
 */
import { RIVALS } from './hockey-tables.js';
import { clamp } from './hockey-math.js';

const L = (id, name, em, kind, o) => ({ id, name, em, kind, signs: 4, n: 6, ...o });
export const NUMBERS = [
  L('find3', 'Find 1 to 3', '3️⃣', 'find', { from: 1, to: 3, signs: 3, seen: true }),
  L('find5', 'Find 1 to 5', '5️⃣', 'find', { from: 1, to: 5, seen: true }),
  L('order5', 'Count to 5', '🐾', 'order', { list: [1, 2, 3, 4, 5] }),
  L('dots5', 'How many?', '🍓', 'count', { from: 1, to: 5 }),
  L('find10', 'Find 1 to 10', '🔟', 'find', { from: 1, to: 10, signs: 5, n: 8 }),
  L('back5', 'Blast off!', '🚀', 'order', { list: [5, 4, 3, 2, 1], rocket: true }),
  L('next10', 'What comes next?', '👉', 'next', { from: 1, to: 10, n: 7 }),
  L('order10', 'Count to 10', '👣', 'order', { list: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }),
  L('dots10', 'Count more', '🍪', 'count', { from: 4, to: 10, n: 7 }),
  L('plus1', 'One more', '➕', 'plus1', { from: 2, to: 10, n: 7 }),
  L('find20', 'Find 10 to 20', '🔎', 'find', { from: 10, to: 20, signs: 5, n: 8 }),
  L('add5', 'Little sums', '🧮', 'add', { from: 2, to: 5, n: 7 }),
  L('gap', 'Missing number', '🕳️', 'gap', { from: 1, to: 12, n: 7 }),
  L('take5', 'Take away', '➖', 'take', { from: 0, to: 5, n: 7 }),
  L('back10', 'Big blast off!', '🛸', 'order', { list: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], rocket: true }),
  L('add10', 'Bigger sums', '💯', 'add', { from: 5, to: 10, n: 8 }),
  L('twos', 'Count in twos', '👯', 'order', { list: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20] }),
  L('high', 'How high?', '🗼', 'high', { n: 999 }),
];
/** For "How high?": how far for one, two and three stars. */
export const HIGH = [10, 20, 40];
const THINGS_TO_COUNT = [['🍓', 'strawberries'], ['🐞', 'ladybugs'], ['🍪', 'cookies'], ['🐟', 'fish'], ['⭐', 'stars'], ['🚗', 'cars'], ['🦕', 'dinosaurs'], ['🎈', 'balloons'], ['🐣', 'chicks'], ['🍎', 'apples']];

const shuffle = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** The right number and others near it. */
function around(n, many, lo, hi, rnd, far = 3) {
  const pool = [];
  for (let d = 1; pool.length < Math.max(many + 1, far * 2) && d < 40; d++) for (const v of [n - d, n + d]) if (v >= lo && v <= hi) pool.push(v);
  return shuffle([n, ...shuffle(pool.slice(0, Math.max(many - 1, far * 2)), rnd).slice(0, many - 1)], rnd);
}
const rows = (list, rnd) => (list.length > 5 ? [shuffle(list.slice(0, 5), rnd), shuffle(list.slice(5), rnd)] : [shuffle(list, rnd)]);

export function ask(lv, k, rnd = Math.random, before = null) {
  const pickN = (lo, hi) => { let n; do n = lo + Math.floor(rnd() * (hi - lo + 1)); while (n === before && hi > lo); return n; };
  if (lv.kind === 'order') {
    const n = lv.list[k], done = lv.list.slice(0, k);
    return { answer: n, signs: k ? null : rows(lv.list, rnd), show: `${done.slice(-4).map((v) => `<i>${v}</i>`).join('')}<b>?</b>`, say: k ? '' : lv.list[1] < lv.list[0] ? `Count down from ${n}! Hit the ${n} first.` : lv.list[1] - lv.list[0] > 1 ? 'Count in twos! Hit the 2 first.' : 'Count with me! Hit the 1 first.', yes: `${n}!`, find: `Now the ${n}.` };
  }
  if (lv.kind === 'high') { const n = k + 1; return { answer: n, signs: [around(n, 4, 1, 120, rnd, 3)], show: `${[n - 3, n - 2, n - 1].filter((v) => v > 0).map((v) => `<i>${v}</i>`).join('')}<b>?</b>`, say: k ? '' : 'How high can you count? Hit the 1!', yes: `${n}!`, find: `Find the ${n}.` }; }
  if (lv.kind === 'find') { const n = pickN(lv.from, lv.to); return { answer: n, signs: [around(n, lv.signs, lv.from, lv.to, rnd, 4)], show: lv.seen ? `<b>${n}</b>` : '<b class="ear">👂</b>', later: `<b>${n}</b>`, say: `Find the ${n}!`, yes: `Yes, ${n}!`, find: `Find the ${n}.` }; }
  if (lv.kind === 'count') { const n = pickN(lv.from, lv.to), [em, word] = THINGS_TO_COUNT[Math.floor(rnd() * THINGS_TO_COUNT.length)]; return { answer: n, signs: [around(n, lv.signs, Math.max(1, lv.from - 2), lv.to + 1, rnd, 2)], show: `<span class="n${n > 5 ? 10 : 5}">${em.repeat(1) && Array.from({ length: n }, () => `<u>${em}</u>`).join('')}</span>`, say: `How many ${word}?`, yes: n === 1 ? 'Yes, 1!' : `Yes, ${n} ${word}!`, find: `Count the ${word}.` }; }
  if (lv.kind === 'next') { const n = pickN(lv.from + 2, lv.to); return { answer: n, signs: [around(n, lv.signs, 1, lv.to + 1, rnd, 2)], show: `<i>${n - 2}</i><i>${n - 1}</i><b>?</b>`, say: `${n - 2}, ${n - 1}. What comes next?`, yes: `${n - 2}, ${n - 1}, ${n}!`, find: `${n - 2}, ${n - 1}, and then?` }; }
  if (lv.kind === 'plus1') { const n = pickN(lv.from, lv.to); return { answer: n, signs: [around(n, lv.signs, 1, lv.to + 1, rnd, 2)], show: `<i>${n - 1}</i><em>+</em><i>1</i><b>?</b>`, say: `What is one more than ${n - 1}?`, yes: `Yes, ${n}!`, find: `One more than ${n - 1}.` }; }
  if (lv.kind === 'gap') { const n = pickN(lv.from + 1, lv.to - 1); return { answer: n, signs: [around(n, lv.signs, 1, lv.to, rnd, 2).filter((v) => v !== n - 1 && v !== n + 1).concat([n + 2, n - 2 > 0 ? n - 2 : n + 3, n + 4]).filter((v, i, a) => a.indexOf(v) === i).slice(0, lv.signs)].map((r) => shuffle(r.includes(n) ? r : [n, ...r.slice(1)], rnd)), show: `<i>${n - 1}</i><b>?</b><i>${n + 1}</i>`, say: `Which number goes between ${n - 1} and ${n + 1}?`, yes: `${n - 1}, ${n}, ${n + 1}!`, find: `Between ${n - 1} and ${n + 1}.` }; }
  if (lv.kind === 'add') { const n = pickN(lv.from, lv.to), a = 1 + Math.floor(rnd() * (n - 1)), b = n - a; return { answer: n, signs: [around(n, lv.signs, 1, lv.to + 2, rnd, 2)], show: `<i>${a}<s>${'•'.repeat(a)}</s></i><em>+</em><i>${b}<s>${'•'.repeat(b)}</s></i><b>?</b>`, say: `What is ${a} plus ${b}?`, yes: `Yes, ${a} plus ${b} is ${n}!`, find: `${a} plus ${b}.` }; }
  let a, b, n; // take away
  do { a = 2 + Math.floor(rnd() * (lv.to - 1)); b = 1 + Math.floor(rnd() * Math.min(a, 3)); n = a - b; } while (n === before);
  return { answer: n, signs: [around(n, lv.signs, 0, lv.to, rnd, 2)], show: `<i>${a}<s>${'•'.repeat(a)}</s></i><em>−</em><i>${b}<s>${'•'.repeat(b)}</s></i><b>?</b>`, say: `What is ${a} take away ${b}?`, yes: `Yes, ${a} take away ${b} is ${n}!`, find: `${a} take away ${b}.` };
}
export const starsFor = (wrong) => (wrong <= 1 ? 3 : wrong <= 4 ? 2 : 1);
/** Every number that may be on a sign in this level (their pictures are made before it starts). */
export const picsOf = (lv) => Array.from({ length: (lv.kind === 'high' ? 60 : Math.max(lv.to || 0, ...(lv.list || [0])) + 5) + 1 }, (_, i) => `n${i}`);

export function numberShoot(box) {
  const { $, esc, say, shout, kid, saved, keep, later } = box;
  let lv = null, st = null, Q = null, k = 0, wrong = 0, miss = 0, armed = false, over = false, asked = 0, hearts = 3;
  const at = (q = lv) => NUMBERS.indexOf(q);
  const next = () => NUMBERS.find((q) => !saved.num[q.id]) || NUMBERS.find((q) => saved.num[q.id] < 3) || NUMBERS.at(-1);
  function menu() {
    const go = next();
    return `<div class="hk3-nums">${NUMBERS.map((q, i) => `<button class="hk3-num${q === go ? ' go' : ''}" data-num="${q.id}"><span>${q.em}</span><b>${esc(q.name)}</b><small>${[0, 1, 2].map((n) => `<i class="${(saved.num[q.id] || 0) > n ? '' : 'roll-dim'}">⭐</i>`).join('')}${q.id === 'high' && saved.high ? ` ${saved.high}` : ''}</small></button>`).join('')}</div>`;
  }
  function begin(q) {
    lv = q; k = wrong = miss = 0; hearts = 3; over = false; armed = false; Q = null;
    saved.tab = 'num'; keep();
    const R = RIVALS[at() % RIVALS.length];
    st = box.st();
    box.play({ ev, frame, again: () => begin(q), stop() {}, answer: () => (over ? null : Q?.answer) });
    st.d.pics(picsOf(lv));
    st.start({ look: R.look, table: { solo: true, shut: true, quick: 1.3, things: [['signs', {}]] }, seats: [{ side: 0, help: true, R: 1.05 }], speed: 'slow', to: 99, kits: [box.kitOf(kid)], puck: saved.kit.puck, party: saved.kit.party, who: R.id, emblem: R.em, cheer: true, still: true });
    st.sim.players[0].guard = null; // (nothing to guard here)
    question(0.5);
  }
  const board = () => st.sim.things[0];
  /** The next question: said, shown on the card, and its signs put up. */
  function question(wait = 0, first = '') {
    const was = Q?.answer;
    Q = ask(lv, k, Math.random, was);
    miss = 0; armed = false;
    if (Q.signs) later(() => { if (lv && !over && st?.sim) board().show(st.sim, Q.signs.map((r) => r.map((n) => `n${n}`)), { sway: at() > 9 && lv.kind !== 'order' ? 0.0 : 0 }); }, wait * 1000);
    card();
    const words = [first, Q.say || (first ? '' : Q.find)].filter(Boolean).join(' ');
    if (words) say(words);
    asked = st.t;
  }
  function card(hint = miss > 0) {
    const all = lv.kind === 'high' ? '' : `<span class="hk3-dots">${Array.from({ length: lv.list?.length || lv.n }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</span>`;
    $('score').innerHTML = `<button class="hk3-ask" data-ask aria-label="Say it again"><span class="hk3-q">${(hint && Q.later) || Q.show}</span>${all}${lv.kind === 'high' ? `<small>${'❤️'.repeat(hearts)}</small>` : '<small>🔊</small>'}</button>`;
  }
  /** Leans a hit towards the sign it was nearest to; when it's hard, towards the right one. */
  function lean(p) {
    if (p.vy < 1.5) return;
    const list = board().list.filter((b) => b.on && !b.behind), dir = Math.atan2(p.vx, p.vy), to = (b) => Math.atan2(b.x - p.x, b.y - 0.8 - p.y) - dir, right = list.find((b) => b.pic === `n${Q.answer}`);
    if (!list.length) return;
    const b = miss > 1 && right && Math.abs(to(right)) < 0.8 ? right : list.reduce((a, c) => (Math.abs(to(c)) < Math.abs(to(a)) ? c : a)), off = to(b);
    if (Math.abs(off) > 0.8) return;
    const turn = clamp(off * (b === right && miss > 1 ? 1 : 0.7), -0.8, 0.8), v = Math.max(Math.hypot(p.vx, p.vy), st.sim.base * 0.72), a = dir + turn;
    p.vx = Math.sin(a) * v; p.vy = Math.cos(a) * v;
  }
  function ev(name, d) {
    if (over || !Q) return;
    if (name === 'hit' && !d.q.robot) { armed = true; lean(d.p); }
    else if (name === 'sign') {
      if (!armed || d.v < 1.2) return; // (only one sign for every hit)
      armed = false;
      const n = +d.b.pic.slice(1);
      if (n === Q.answer) return yes(d.b);
      wrong++; miss++;
      d.b.no = st.sim.t;
      st.play('wrong');
      if (lv.kind === 'high' && --hearts <= 0) { say(`That's ${n}. You counted to ${k}!`); return finish(); }
      const R = board().list.find((b) => b.on && b.pic === `n${Q.answer}`);
      if (miss > 1 && R) R.glow = 1;
      card(true);
      say(`That's ${n}. ${Q.find}`);
    }
  }
  function yes(b) {
    const said = Q.yes;
    b.glow = 0;
    board().drop(b);
    st.play('right'); st.hooray();
    st.fx.party(saved.kit.party === 'snow' ? 'stars' : saved.kit.party || 'confetti', { x: b.x, y: b.y, nx: 0, ny: -1 }, { k: 0.5, w: 0.9, boom: () => st.play('pop', 0, 0.03) });
    k++;
    shout(`<b>${Q.answer}</b>`, 'num', 800);
    if (k >= (lv.list?.length || lv.n)) { card(false); say(said); return finish(); }
    if (lv.kind !== 'order') board().list.forEach((q) => board().drop(q));
    question(0.45, said);
    card(false);
  }
  /** Nobody has done anything for a while: ask again. */
  function frame() {
    if (over || !Q || !st?.sim) return;
    if ((st.busy ?? -9) > asked) asked = Math.max(asked, st.busy - 6);
    if (st.t - asked > 14) { asked = st.t; say(Q.say || Q.find); const R = board().list.find((b) => b.on && b.pic === `n${Q.answer}`); if (R) R.glow = 1; }
  }
  function finish() {
    over = true;
    const q = lv, high = q.kind === 'high', n = high ? HIGH.filter((m) => k >= m).length : starsFor(wrong), was = box.total(), old = saved.num[q.id] || 0, rec = high && k > (saved.high || 0), nx = NUMBERS[(at(q) + 1) % NUMBERS.length];
    saved.num[q.id] = Math.max(old, n);
    if (rec) saved.high = k;
    keep();
    box.won();
    const gifts = box.newKits(was, box.total());
    if (q.rocket) later(() => { shout('<span>🚀</span>', 'rocket', 2300); st.play('erupt'); say('Blast off!'); }, 900);
    later(() => { if (box.mode()?.ev === ev) { st.end(true); st.play('win'); } }, q.rocket ? 2500 : 900);
    later(() => {
      if (box.mode()?.ev !== ev) return;
      box.endCard(`<h2>${high ? `You counted to ${k}! ${rec ? '🏆' : '🎉'}` : 'You did it! 🎉'}</h2><div class="hk3-big3">${[0, 1, 2].map((i) => `<i class="${i < n ? `on${i >= old ? ' new' : ''}` : ''}">⭐</i>`).join('')}</div>
        <div class="roll-targets">${high ? (n < 3 ? `Count to ${HIGH[n]} for the next star` : 'Wow!') : wrong ? `${wrong} ${wrong === 1 ? 'mix-up' : 'mix-ups'}` : 'Every one right!'}</div>${box.giftHtml(gifts)}
        <div class="roll-row"><button class="roll-big ${n < 3 ? '' : 'ghost'}" data-do="again">↺ Again</button><button class="roll-big r3-next bare" data-do="next"><span>Next ➜<small>${nx.em} ${esc(nx.name)}</small></span></button><button class="roll-big ghost" data-do="menu">☰</button></div>`,
      { again: () => begin(q), next: () => begin(nx) });
      box.popStars(Math.max(0, n - old));
      say(high ? `You counted to ${k}!${rec ? ' That is your best ever!' : ''}` : `${wrong ? 'You did it!' : 'Every one right!'} ${n} ${n === 1 ? 'star' : 'stars'}!${gifts.length ? ` And something new: ${gifts[0].name}!` : ''}`);
    }, q.rocket ? 4100 : 2500);
  }
  return {
    menu, next,
    start: (id) => begin(NUMBERS.find((q) => q.id === id) || next()),
    click(b) {
      if (b.dataset.num) { begin(NUMBERS.find((q) => q.id === b.dataset.num)); return true; }
      if ('ask' in b.dataset) { if (Q && !over) say(Q.say || Q.find); return true; }
      return false;
    },
  };
}
