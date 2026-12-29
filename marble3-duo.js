/*
 * marble3-duo.js — the Marble Run for two: each builds one half of a machine, and both marbles have to get home.
 *
 *   on one iPad    a board of 16 squares: the left half and the left shelf are for whoever sits there, the right ones for the other
 *   on two iPads   24 squares, and every iPad shows 12 of them, right up to the edge where the other one goes on. Lying side by
 *                  side, the marbles roll off one iPad and onto the other (each iPad only plays the sounds of its own half)
 *
 * For each player: 1 one piece, and where it goes can be seen; 2 two pieces; 3 all of them.
 *
 * Shared record `marblepair` (in the room of the two): { here: { kid: time }, lv: { kid: 1 | 2 | 3 }, left: who has the left half,
 *    run, startAt, m: which machine, turn: the other way round, pv: the levels it was started with,
 *    p: { kid: { run, on, left } }      what each has put down (marble3-text.js), and how many are still on the shelf
 *    go: { run, n, by, on } }           off they go: with exactly these pieces, on both iPads
 * Written when something was put down (at most once in GAP seconds), on Go and on the next machine; never while the marbles roll.
 */
import { PAIRS, WIDES } from './marble3-pairs.js';
import { parse, write } from './marble3-text.js';
import { sizeOf, turned } from './marble3-sim.js';
import { PLACES3 } from './marble3-land.js';
import { HUE } from './marble3-looks.js';
import { NAMES } from './marble3-play.js';

const REC = 'marblepair', OLD = 20 * 60e3, HERE = 2 * 3600e3, GAP = 1.1, pick = (l) => l[Math.floor(Math.random() * l.length)];
const same = (a, b) => a.k === b.k && a.x === b.x && a.y === b.y && (a.r || 0) === (b.r || 0), key = (p) => `${p.k} ${p.x} ${p.y}`;
export const LEVELS = [{ n: 1, em: '🐣', name: '1 piece' }, { n: 2, em: '🙂', name: '2 pieces' }, { n: 3, em: '🤓', name: 'All of them' }];

/** One machine for two: { place, fixed, give, best: [[…], […]] } from its row in marble3-pairs.js. lv: how hard for the left and the right one. */
export function halves(row, w, { lv = [2, 2], turn = false } = {}) {
  let [place, on, l, r] = row, all = parse(on), out = [parse(l), parse(r)];
  if (turn) { all = turned(all, w); out = [turned(out[1], w), turned(out[0], w)]; }
  const best = out.map((list, i) => list.slice(0, lv[i] === 1 ? 1 : lv[i] === 2 ? 2 : 9)), gone = new Set(best.flat().map(key));
  return { place, w, all, best, fixed: all.filter((p) => !gone.has(key(p))), give: best.flatMap((list, i) => list.map((p) => ({ k: p.k, ...(p.c ? { c: p.c } : {}), zone: i, r: lv[i] === 1 ? p.r || 0 : 0 }))) };
}

export function duoMode(G) {
  const { $, book, saved, esc, kid, live } = G;
  const GUEST = { id: 'guest', name: 'Guest', avatar: '😀', color: '#22a06b' }, people = () => [...G.family(), GUEST];
  let st = null, b = null, Q = null, state = 'off', net = false, seat = [kid, GUEST], side = 0, tries = 0, base = [], came = false, wave = 0, told = 0, ghosts = [], asked = 0, said = 0;
  // two iPads
  const all = G.party ? [kid, ...G.others()].slice(0, 2).sort((x, y) => (x.id < y.id ? -1 : 1)) : [], mate = all.find((p) => p.id !== kid.id) || null;
  let rec = {}, run = null, goN = 0, sentAt = -9, dirty = false, lastOn = '', off = null, starting = false, T = 0;
  const send = (f) => live?.update(REC, f)?.catch?.((e) => console.warn('Marble Run', e)), slow = () => live?.pace?.() === 'slow';

  const lvOf = (p) => (G.party ? rec.lv?.[p.id] : 0) || saved.lv?.[p.id] || 2;
  const setLv = (p, n) => { saved.lv = { ...(saved.lv || {}), [p.id]: n }; book.keep(); if (G.party) { rec = { ...rec, lv: { ...(rec.lv || {}), [p.id]: n } }; send({ lv: { [p.id]: n } }); } };
  const partner = () => people().find((p) => p.id === saved.mate) || people()[0];
  const seats = () => { if (G.party) { const l = all.find((p) => p.id === rec.left) || all[0]; return [l, all.find((p) => p !== l) || GUEST]; } const l = [kid, partner()]; return saved.swap ? l.reverse() : l; };
  const here = () => !!mate && Date.now() - (rec.here?.[mate.id] || 0) < HERE;

  /* ---------- who plays, and how hard for each ---------- */
  function choose() {
    const s = seats(), nr = (saved.nth || 0) % PAIRS.length, row = G.party ? null : PAIRS[nr], P = row && PLACES3.find((q) => q.id === row[0]);
    const card = (p, i) => `<div class="mb3-who" style="--kid:${esc(p.color || '#ff7a3d')}"><button class="mb3-face" data-p="${G.party || p.id === kid.id ? 'say' : 'mate'}:${i}" aria-label="${esc(p.name)}">${G.me(p)}<b>${esc(p.name)}</b>${G.party || p.id === kid.id ? (G.party && p.id !== kid.id ? `<small>${here() ? '✅ here' : '💤 not here yet'}</small>` : '') : '<small>↻ somebody else</small>'}</button>
      <div class="mb3-lv">${LEVELS.map((l) => `<button data-p="lv:${i}:${l.n}" aria-pressed="${lvOf(p) === l.n}"><span>${l.em}</span>${l.name}</button>`).join('')}</div></div>`;
    return `<h2>Together</h2><p class="roll-sub mb3-rule">${G.party ? 'Put the iPads side by side: the marbles roll from one to the other!' : 'Each of you builds one half. Both marbles have to get home!'}</p>
      <div class="mb3-two">${card(s[0], 0)}<button class="roll-round mb3-swap" data-p="swap" aria-label="Change places">⇄</button>${card(s[1], 1)}</div>
      <button class="roll-big mb3-start" data-p="play">▶ ${G.party && !here() ? 'Start' : 'Play'}${P ? `<small>${P.em} ${esc(P.name)}</small>` : ''}</button>${book.pairs ? `<p class="mb3-line">🤝 ${book.pairs} built together</p>` : ''}${!G.party && G.twoHref ? `<a class="mb3-link" href="${G.twoHref}">Two iPads? Put them side by side ›</a>` : ''}`;
  }
  function open() { $('list').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button>${choose()}`; G.open('listScreen'); }
  /** The first screen of two iPads. */
  function lobby() { join(); $('menu').innerHTML = `<a class="roll-round roll-back" href="${G.back()}" aria-label="Back">‹</a>${choose()}`; }
  const again = () => (G.party ? G.repaint() : open());

  /* ---------- a machine ---------- */
  function start(o = {}) {
    net = !!o.net; starting = false; seat = seats(); side = net ? Math.max(0, seat.findIndex((p) => p.id === kid.id)) : 0;
    const nr = net ? rec.m || 0 : (o.nr ?? saved.nth) || 0, rows = net ? WIDES : PAIRS;
    Q = halves(rows[nr % rows.length], net ? 24 : 16, { lv: net && rec.pv ? rec.pv : seat.map(lvOf), turn: net ? !!rec.turn : nr % 2 === 1 });
    Q.id = `${net ? 'w' : 'p'}${nr % rows.length}`; Q.nr = nr;
    st = G.stage(); b = G.bench(); state = 'edit'; tries = 0; came = false; asked = 0; dirty = net; lastOn = ''; goN = net && rec.go?.run === run ? rec.go.n : 0; sentAt = -9; said = 0;
    HUE.q = seat[0].color || '#ff7a3d'; HUE.w = seat[1].color || '#22a06b';
    st.pics([...seat.map((p, i) => ({ name: `m${'qw'[i]}`, size: 128, again: true, draw: (g, z) => { g.fillStyle = '#ffffffe0'; g.beginPath(); g.arc(z / 2, z / 2, z * 0.47, 0, 7); g.fill(); g.font = `${z * 0.66}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.avatar || '🙂', z / 2, z * 0.54); } })), 'n2']);
    G.root.classList.add('pair'); G.root.classList.toggle('net', net); G.root.classList.toggle('right', net && side === 1);
    const up = innerWidth < innerHeight * 1.08, low = innerHeight < 480;
    st.scene({ place: Q.place, w: Q.w, h: 8, items: Q.fixed, send: 'qw', gap: 1.5, friend: net ? undefined : null,
      room: net ? { see: [side * 12, side * 12 + 12], join: side ? 'left' : 'right' } : up ? { head: 74, x0: 14, x1: 14, mid: 26 } : { side: low ? 60 : 12, x0: low ? 70 : 92, x1: low ? 70 : 92, mid: low ? 130 : 168 } });
    st.more = lines; b.live = false; b.turnable = true;
    base = Q.fixed; b.set({ fixed: base, give: Q.give.filter((g) => !net || g.zone === side).map((g) => (net ? { ...g, zone: 0 } : g)), zones: net ? [[side * 12, side * 12 + 12]] : [[0, 8], [8, 16]] });
    ghosts = Q.best.flatMap((l, i) => (lvs(i) === 1 && (!net || i === side) ? l.map((p) => ({ ...p })) : [])); show();
    if (net) { const mine = rec.p?.[kid.id]; if (mine?.run === run && mine.on) mineAre(parse(mine.on)); theirs(); }
    paint();
    const [l, r] = seat, a = `${l.name} builds here, and ${r.name} builds there!`;
    const comes = Q.fixed.some((p) => p.k === 'start' && mineIs(p));
    G.tells(net ? (comes ? `The marbles roll over to ${mate.name}’s iPad!` : `The marbles come from ${mate.name}’s iPad!`) : Q.nr > 1 ? pick(['The next machine!', 'What is missing here?', 'Go, team!']) : a, 4);
  }
  const lvs = (i) => (net && rec.pv ? rec.pv[i] : lvOf(seat[i]));
  /** The line between the halves, in the colours of the two. */
  function lines(d) {
    if (!net) for (let y = 0.3; y < 8; y += 0.38) { d.dot({ x: 7.93, y, r: 0.055, c: HUE.q }); d.dot({ x: 8.07, y: y + 0.12, r: 0.055, c: HUE.w }); }
  }
  /** The places that can be seen, as long as nothing is there. */
  function show() { st.ghosts = ghosts.filter((g) => !b.items.some((p) => same(p, g))); }
  const left = (i) => b.give.filter((g) => (net ? i === side : g.zone === i)).reduce((n, g) => n + g.left, 0);
  const leftOf = (i) => (net && i !== side ? (rec.p?.[seat[i].id]?.run === run ? rec.p[seat[i].id].left ?? 1 : null) : left(i));
  function paint() {
    const run = state === 'run' || state === 'soon', n = [0, 1].map(leftOf), ready = n.every((v) => v === 0);
    G.hud({ go: run ? '<span>■</span>' : '<span>▶</span>', goClass: `${run ? 'stop' : ready ? 'ready' : ''}`, help: net && !run, undo: false, quick: false, side: false, plate: net ? false : `🤝 ${esc(PLACES3.find((p) => p.id === Q.place).name)}` });
    $('over').innerHTML = [0, 1].filter((i) => !net || i !== side).map((i) => `<div class="mb3-seat ${i ? 'r' : 'l'}${n[i] === 0 ? ' ok' : ''}" style="--kid:${esc(seat[i].color || '#ff7a3d')}">${G.me(seat[i])}<b>${n[i] == null ? '…' : n[i] === 0 ? '✓' : n[i]}</b></div>`).join('');
  }

  /* ---------- the marbles go ---------- */
  function go() {
    if (state === 'run' || state === 'soon') return halt();
    if (state !== 'edit') return undefined;
    if (st.hands.length) { G.aside('Wait, there comes one more piece!'); return undefined; }
    b.letGo();
    if (net) { goN++; const on = write([...b.fixed.filter((p) => !base.includes(p)), ...b.mine]); dirty = false; lastOn = write(b.mine); send({ go: { run, n: goN, by: kid.id, on }, p: { [kid.id]: { run, on: lastOn, left: left(side) } } }); }
    if (net && here()) { state = 'soon'; wave = 0.5; G.shout('<b>Ready…</b>', '', 700); paint(); } else roll();
    return undefined;
  }
  function roll() { state = 'run'; came = false; G.bubble(''); st.ghosts = []; st.go(ev); if (net) st.plan.won = false; G.play('snap'); paint(); }
  function halt() { const was = state; state = 'edit'; if (was === 'run') st.halt(); if (net) theirs(); show(); paint(); return undefined; }
  function ev(name, p, m) {
    if (name === 'cup') { const n = st.m.marbles.filter((q) => q.state === 'cup').length, who = seat['qw'.indexOf(m.c)]; if (who && n < 2) G.aside(`${who.name}’s marble is home!`); } else if (name === 'won') { state = 'won'; b.open = false; G.hud({ go: false, help: false }); G.shout('<b>Together!</b>', 'gold mb3-yes', 1500); G.say(pick(['You did it together!', 'Hooray for both of you!', 'What a team!'])); } else if (name === 'over') { if (state === 'won') st.after(0.6, card); else if (state === 'run') st.after(0.5, miss); }
  }
  function miss() {
    if (state !== 'run') return;
    const home = st.m.marbles.filter((q) => q.state === 'cup').length, last = st.m.marbles.filter((q) => q.state !== 'cup').map((q) => q.x), i = last.length && last[0] >= Q.w / 2 ? 1 : 0;
    state = 'edit'; tries++; st.halt(); st.mood('oh');
    if (!net && tries % 3 === 0 && !hint(i)) hint(1 - i);
    if (net) theirs(); // (it may have changed meanwhile)
    show(); paint();
    if (net && i !== side) G.tells(`It fell down over at ${seat[i].name}’s!`, 3); else if (home) G.tells('One marble is home! And the other one?', 3); else if (net) G.tells(tries % 3 === 0 ? 'Nearly! Tap me, I can help!' : pick(['It fell down here!', 'Not yet! Move a piece.']), 3); else G.tells(`${pick(['Not yet!', 'Nearly!'])} ${seat[i].name}, can you catch it?`, 3);
  }
  /** Shows where one more piece of that half goes. */
  function hint(i) { const l = Q.best[i], p = l.find((q) => !b.items.some((o) => same(o, q)) && !ghosts.some((g) => same(g, q))); if (p) ghosts.push({ ...p }); return p; }
  function ask() {
    if (state !== 'edit') return;
    const wrong = Q.best[side].filter((q) => !b.items.some((o) => same(o, q)));
    if (!wrong.length) { G.tells(leftOf(1 - side) === 0 ? 'Your half looks good. Press Go!' : `Your half looks good! Help ${seat[1 - side].name}.`, 3); return; }
    const p = hint(side) || wrong[0]; show(); b.glow(p); G.tells(`The ${NAMES[p.k] || 'piece'} goes here!`, 3);
  }
  function card() {
    if (state !== 'won') return;
    state = 'end';
    const news = book.mended(Q.id, 'two'), rows = net ? WIDES : PAIRS, nx = PLACES3.find((p) => p.id === rows[(Q.nr + 1) % rows.length][0]);
    if (!net) { saved.nth = Q.nr + 1; book.keep(); }
    $('end').innerHTML = `<div class="mb3-won mb3-both">${G.me(seat[0])}<i class="on">🤝</i>${G.me(seat[1])}</div><h2>You did it together!</h2><p class="mb3-line">🤝 ${book.pairs} built together</p>${G.news(news)}
      <div class="roll-row"><button class="roll-big mb3-give" data-p="next">▶ Next<small>${nx.em} ${esc(nx.name)}</small></button><button class="roll-big ghost" data-do="menu" aria-label="Menu">☰</button></div>`;
    G.show('hud', false); $('over').innerHTML = ''; G.open('endScreen'); G.play('best'); G.won();
    if (news.length) st.after(1.4, () => G.say(`A new marble: ${news[news.length - 1].name}!`));
  }

  /* ---------- two iPads ---------- */
  function join() {
    if (off || !live || !mate) return;
    const stop = live.watch(REC, heard, (e) => console.warn('Marble Run', e)); off = () => { off = null; stop?.(); };
    send({ here: { [kid.id]: Date.now() }, lv: { [kid.id]: lvOf(kid) } });
  }
  /** A new machine for both. */
  function begin(m) {
    const s = seats();
    live.reset(REC, { here: { ...(rec.here || {}), [kid.id]: Date.now() }, lv: Object.fromEntries(s.map((p) => [p.id, lvOf(p)])), left: s[0].id, run: `${Date.now().toString(36)}${kid.id}`, startAt: Date.now(), m, turn: m % 2 === 1, pv: s.map(lvOf), p: {}, go: { n: 0 } })?.catch?.((e) => console.warn('Marble Run', e));
  }
  function heard(r) {
    const was = rec;
    rec = r || {};
    if (rec.run && rec.run !== run && Date.now() - (rec.startAt || 0) < OLD) { run = rec.run; starting = true; G.enter('two', { net: true }); return; }
    if (!rec.run && run) { run = null; if (state !== 'off') { G.home(); G.say(`${mate.name} is at the menu.`); } return; }
    if (!run || state === 'off') { if (JSON.stringify([was.here, was.lv, was.left]) !== JSON.stringify([rec.here, rec.lv, rec.left])) G.repaint(); return; }
    if (rec.go?.run === run && rec.go.n > goN) { goN = rec.go.n; if (rec.go.by !== kid.id && state !== 'won' && state !== 'end') { if (state === 'run') st.halt(); state = 'edit'; exactly(parse(rec.go.on || '')); roll(); return; } }
    if (state === 'edit') { theirs(); paint(); }
  }
  const mineIs = (p) => (p.x + sizeOf(p).w / 2 < 12 ? 0 : 1) === side;
  function mineAre(list) { b.back(); for (const p of list) b.take({ ...p, zone: 0 }); st.lay(b.items); b.arrange(); show(); }
  /** What lies on the other iPad: it belongs to the machine here, too. */
  function theirs() { const q = rec.p?.[mate?.id], list = q?.run === run && q.on ? parse(q.on) : [], now = write(b.fixed.filter((p) => !base.includes(p))); if (now === write(list) || st.running) return; b.fixed = [...base, ...list]; b.changed(null); show(); }
  function exactly(list) { const mine = list.filter(mineIs), other = list.filter((p) => !mineIs(p)); b.letGo(); b.fixed = [...base, ...other]; if (write(mine) !== write(b.mine)) mineAre(mine); else st.lay(b.items); }

  /* ---------- buttons ---------- */
  function click(el, q) {
    if (q.r === 'go') return go(), true;
    if (q.r === 'help') return ask(), true;
    const [verb, i, n] = (q.p || '').split(':');
    if (!verb) return false;
    const s = seats();
    if (verb === 'lv') { setLv(s[i], +n); again(); G.say(LEVELS[n - 1].name === '1 piece' ? `One piece for ${s[i].name}. I show where it goes!` : `${LEVELS[n - 1].name} for ${s[i].name}!`); } else if (verb === 'swap') { if (G.party) { rec = { ...rec, left: s[1].id }; send({ left: s[1].id }); } else { saved.swap = !saved.swap; book.keep(); } again(); G.play('turn'); } else if (verb === 'mate') { const l = people(), now = l.indexOf(partner()); saved.mate = l[(now + 1) % l.length].id; book.keep(); again(); G.say(`${partner().name}!`); } else if (verb === 'say') G.say(s[i].name); else if (verb === 'play') { if (G.party) begin((saved.far || 0) % WIDES.length); else G.enter('two', {}); } else if (verb === 'next') { if (net) { saved.far = (Q.nr + 1) % WIDES.length; book.keep(); begin(Q.nr + 1); } else G.enter('two', { nr: Q.nr + 1 }); }
    return true;
  }

  return {
    open, lobby, start, click, live: G.party, title: () => 'Together', again: null,
    get state() { return state; }, get Q() { return Q; }, get seat() { return seat; }, get rec() { return rec; }, get side() { return side; }, get ghosts() { return ghosts; }, get run() { return run; }, roll, // (for the tests)
    stop() {
      if (state === 'off') return;
      state = 'off'; G.root.classList.remove('pair', 'net', 'right'); $('over').innerHTML = '';
      if (st) { st.more = null; st.ghosts = []; }
      if (net && !starting && run) { run = null; if (rec.run) { rec = { ...rec, run: null }; send({ run: null }); } }
    },
    tick(dt) {
      T = performance.now() / 1000;
      for (const m of st.marbles) m.num = m.c;
      if (state === 'soon' && (wave -= dt) <= 0) roll();
      if (net && state === 'edit' && !said && leftOf(1 - side) === 0 && G.aside(`${mate.name}’s half is ready!`)) said = 1; // (as soon as nothing else is being said)
      if (state === 'run' && net && !came) { const x0 = 12, m = st.m.marbles.find((q) => (q.state === 'air' || q.state === 'ride') && Math.abs(q.x - x0) < 2.4 && (side ? q.x < x0 : q.x > x0) && !st.m.parts.some((p) => p.k === 'start' && mineIs(p))); if (m) { came = true; G.play('whoosh'); G.tells('Here it comes!', 1.6); } }
      if (net && dirty && state === 'edit' && !b.held.size && T - told > 0.7 && T - sentAt > (slow() ? 3 : GAP)) { const on = write(b.mine); dirty = false; if (on !== lastOn || !rec.p?.[kid.id]) { lastOn = on; sentAt = T; send({ p: { [kid.id]: { run, on, left: left(side) } } }); } }
    },
    bench(name) {
      if (name === 'stop?') return false;
      if (name === 'pick') { G.bubble(''); show(); } else if (['put', 'off', 'turn', 'back'].includes(name)) { dirty = net; told = T; b.glow(null); show(); paint(); }
      return undefined;
    },
    key(e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(); } },
    quit() { off?.(); if (G.party && live) send({ here: { [kid.id]: 0 }, ...(run ? { run: null } : {}) }); },
    asked: () => asked,
  };
}
