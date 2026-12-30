/*
 * wobble3-duo.js — the Wobble Bridge for two.
 *
 *   cross   the same 40 bridges with two characters on them: each looks after one side, sends the animals from there and walks on
 *           that half. The weights are for both
 *   pile    taking turns piling them up; nobody walks. How many can you do together?
 *
 * On one iPad (the left half of the screen is for whoever sits there), or on two.
 *
 * Shared record `wobblepair` (in the room of the two): { here: { kid: time }, left: who is on the left, way, lv: which bridge,
 *    run, startAt, seed,
 *    s: { kid: { run, x, e: ['7:send:3', …], pk, ack } }   crossing: where they want to walk, the last things they did, and from the
 *                        one on the left (who decides) now and then how everything is (Bridge.pack as text), with how much of the
 *                        other's doings is in it
 *    mv: { run, l: '0@1 2@-1 …' } }                        piling: who landed where, in order; one message for each
 * Crossing writes at most every GAP seconds, and only while something is going on; piling once for every animal.
 */
import { Crossing } from './wobble3-cross.js';
import { PileView } from './wobble3-pile.js';
import { Heap } from './wobble3-heap.js';
import { LEVELS, PLACES, levelById, bitsOf } from './wobble3-levels.js';
import { groupFor } from './wobble3-solve.js';

const REC = 'wobblepair', OLD = 20 * 60e3, HERE = 2 * 3600e3, GAP = 1, KEEP = 10, pick = (l) => l[Math.floor(Math.random() * l.length)];
const YES = ['You did it together!', 'Hooray for both of you!', 'What a team!'];

export function duoMode(G) {
  const { $, book, saved, esc, kid, live } = G;
  const GUEST = { id: 'guest', name: 'Guest', avatar: '😀', color: '#22a06b' }, people = () => [...G.family(), GUEST];
  let c = null, v = null, h = null, L = null, way = 'cross', state = 'off', net = false, seat = [kid, GUEST], side = 0, told = {}, splashes = 0, last = 0, nudged = 0;
  // two iPads
  const all = G.party ? [kid, ...G.others()].slice(0, 2).sort((x, y) => (x.id < y.id ? -1 : 1)) : [], mate = all.find((p) => p.id !== kid.id) || null;
  let rec = {}, run = null, off = null, starting = false, T = 0, sentAt = -9, dirty = false, urgent = false, mine = [], seq = 0, seen = 0, acked = 0, packAt = -9, lastPk = '', heardAt = 0, moves = [], myX = 0, sentX = 0, evAt = -9;
  const send = (f) => live?.update(REC, f)?.catch?.((e) => console.warn('Wobble Bridge', e)), slow = () => live?.pace?.() === 'slow';

  const partner = () => people().find((p) => p.id === saved.mate) || people()[0];
  const seats = () => { if (G.party) { const l = all.find((p) => p.id === rec.left) || all[0]; return [l, all.find((p) => p !== l) || GUEST]; } const l = [kid, partner()]; return saved.swap ? l.reverse() : l; };
  const here = () => !!mate && Date.now() - (rec.here?.[mate.id] || 0) < HERE;
  const chosen = () => levelById[saved.pairAt] || LEVELS.find((l) => !saved.two[l.id]) || LEVELS[0];
  const bestOf = () => { const p = G.party ? mate : partner(); return saved.duo?.[p?.id] || 0; };

  /* ---------- who plays, and what ---------- */
  function choose() {
    const s = seats(), l = chosen(), P = PLACES.find((p) => p.id === l.place);
    const card = (p, i) => `<div class="mb3-who" style="--kid:${esc(p.color || '#ff7a3d')}"><button class="mb3-face" data-p="${G.party || p.id === kid.id ? 'say' : 'mate'}:${i}" aria-label="${esc(p.name)}">${G.me(p)}<b>${esc(p.name)}</b>${G.party || p.id === kid.id ? (G.party && p.id !== kid.id ? `<small>${here() ? '✅ here' : '💤 not here yet'}</small>` : '') : '<small>↻ somebody else</small>'}</button></div>`;
    return `<h2>Together</h2><p class="roll-sub mb3-rule">Each of you looks after one side of the bridge!</p>
      <div class="mb3-two">${card(s[0], 0)}<button class="roll-round mb3-swap" data-p="swap" aria-label="Change places">⇄</button>${card(s[1], 1)}</div>
      <div class="wb3-pick"><div class="wb3-one2"><div class="wb3-turn"><button class="roll-round" data-p="step:-1" aria-label="The bridge before">‹</button><button class="wb3-lvl" data-p="cross">${G.pic(l.n)}<span class="wb3-bits">${bitsOf(l).join('')}</span></button><button class="roll-round" data-p="step:1" aria-label="The next bridge">›</button></div><button class="roll-big mb3-start" data-p="cross">▶ ${esc(l.name)}<small>${P.em} ${esc(P.name)} ${l.no}${saved.two[l.id] ? ' ✅' : ''}</small></button></div>
      <div class="wb3-one2"><button class="wb3-lvl" data-p="pile">${G.pic(40)}</button><button class="roll-big mb3-start wb3-pilego" data-p="pile">▶ Take turns piling<small>${bestOf() ? `Your best together: ${bestOf()}` : 'How many can you do?'}</small></button></div></div>
      ${book.pairs ? `<p class="mb3-line">🤝 ${book.pairs} crossed together</p>` : ''}${!G.party && G.twoHref ? `<a class="mb3-link" href="${G.twoHref}">Each with your own iPad ›</a>` : ''}`;
  }
  function open() { $('list').innerHTML = `<button class="roll-round roll-back" data-do="menu" aria-label="Back">‹</button>${choose()}`; G.open('listScreen'); }
  /** The first screen of two iPads. */
  function lobby() { join(); $('menu').innerHTML = `<a class="roll-round roll-back" href="${G.back()}" aria-label="Back">‹</a>${choose()}`; }
  const again = () => (G.party ? G.repaint() : open());

  /* ---------- it starts ---------- */
  function start(o = {}) {
    T = performance.now() / 1000; net = !!o.net; starting = false; seat = seats(); side = net ? Math.max(0, seat.findIndex((p) => p.id === kid.id)) : 0;
    way = net ? rec.way || 'cross' : o.way || 'cross'; told = {}; splashes = 0; state = 'on'; last = G.T; nudged = 0; c = v = h = null;
    mine = []; seq = seen = acked = 0; dirty = urgent = false; sentAt = packAt = evAt = -9; lastPk = ''; heardAt = T; moves = [];
    G.root.classList.add('pair'); G.root.classList.toggle('net', net); G.root.classList.toggle('heap', way === 'pile');
    if (way === 'pile') {
      const seed = net ? rec.seed : o.seed ?? Math.floor(Math.random() * 1e9);
      h = new Heap({ seed, way: 'wait', turns: true }); v = new PileView(G, h, { place: PLACES[seed % PLACES.length].id, figures: seat.map((p, i) => figureOf(p, i)), ev: piled, may: (what) => what !== 'walk' && (!net || turn() === side) && !h.b.creaking });
      G.hud({ help: false, side: '<div class="wb3-num" data-r="num"><b>0</b></div>' }); seatsOn();
      G.tells(`${seat[turn()].name} starts!`, 3);
      if (net) follow();
      return;
    }
    L = levelById[net ? rec.lv : o.level] || chosen();
    c = new Crossing(G, L, { players: seat.map((p) => p), ev, may, did }); c.net = net;
    seat.forEach((p, i) => Object.assign(c.me(i), figureOf(p, i)));
    c.b.stay = net && side !== 0; myX = sentX = c.b.me[side].to;
    G.hud({ help: true, side: `<div class="wb3-count"><span>🐾</span><b>0/${c.b.folk.length}</b></div>` }); seatsOn();
    G.tells(net ? `You are on the ${side ? 'right' : 'left'}, ${mate.name} is on the ${side ? 'left' : 'right'}!` : `${seat[0].name} on the left, ${seat[1].name} on the right!`, 4);
    if (net && rec.s?.[mate.id]?.run === run) theirs(rec.s[mate.id]);
  }
  /** (never two who look the same) */
  const figureOf = (p, i) => { const f = G.figure(p); return i && f.who !== 'me' && f.who === G.figure(seat[0]).who ? { ...f, who: f.who === 'bea' ? 'pip' : 'bea' } : f; };
  const turn = () => (h.drops + (h.first || 0)) % 2;
  /** Who sits where; in the pile: whose turn it is. */
  function seatsOn() { $('over').innerHTML = [0, 1].map((i) => `<div class="mb3-seat ${i ? 'r' : 'l'}${h && turn() === i ? ' now' : ''}" style="--kid:${esc(seat[i].color || '#ff7a3d')}">${G.me(seat[i])}</div>`).join(''); }

  /* ---------- crossing ---------- */
  /** On two iPads everybody only touches their own side (and the weights). */
  function may(what, x) { if (state !== 'on') return false; if (!net) return true; if (what === 'send' || what === 'halt') { const ok = (x.side === 'l' ? 0 : 1) === side; if (!ok && !told.side) { told.side = 1; G.tells(`${mate.name} looks after that side!`, 2.6); } return ok; } if (what === 'walk') return x === side; return true; }
  function did(what, x) {
    last = G.T; if (what === 'send') c.glow();
    if (!net) return;
    if (what === 'walk') { myX = c.b.me[side].to; if (Math.abs(myX - sentX) > 0.25) dirty = true; return; }
    tell(what === 'hang' ? `hang:${x.id}:${x.at ?? 0}` : what === 'shoo' ? 'shoo' : `${what}:${x.id}`);
  }
  const tell = (e) => { mine = [...mine, `${++seq}:${e}`].slice(-KEEP); dirty = urgent = true; evAt = T; };
  function ev(name, x) {
    if (name === 'creak') { if (!told.creak) { told.creak = 1; G.tells(c.b.rest() > 0 ? `${seat[1].name}, come to the middle!` : `${seat[0].name}, come to the middle!`, 2.4); } }
    else if (name === 'phew' && x > 1.2) G.shout('<b>Phew!</b>', 'wb3-at', 900);
    else if (name === 'breath' && !told.wind) { told.wind = 1; G.tells(`Here comes the wind, over ${seat[x > 0 ? 1 : 0].name}!`, 2.6); }
    else if (name === 'perch' && !told.gull) { told.gull = 1; G.tells('A seagull! Tap it!', 3); }
    else if (name === 'splash') { splashes++; c.glow(); G.shout('<b>Splash!</b>', 'wb3-at', 1500); G.say(pick(['Splash!', 'Whoops!', 'Everybody in the water!'])); packAt = -9; }
    else if (name === 'again') G.tells(L.tip, 5);
    else if (name === 'won') { packAt = -9; dirty = urgent = net; win(); }
  }
  function win() {
    state = 'won'; G.hud({ help: false }); G.meter(false); G.shout('<b>Together!</b>', 'gold mb3-yes', 1500); G.say(pick(YES));
    G.st.after(1.8, () => {
      if (state !== 'won') return;
      state = 'end';
      const got = c.b.stars, news = book.pair(L.id), nx = LEVELS[(L.n + 1) % LEVELS.length]; saved.pairAt = nx.id; book.keep();
      card(`<h2>${pick(YES)}</h2><div class="mb3-won">${got.map((q, i) => `<i class="${q ? 'on' : ''}" style="--d:${0.15 + i * 0.3}s">⭐</i>`).join('')}</div>`, news, `<button class="roll-big mb3-nextb" data-p="cross">${G.pic(nx.n)}<span>Next<small>${esc(nx.name)}</small></span></button>`);
    });
  }
  function card(head, news, next) {
    $('end').innerHTML = `<div class="mb3-both wb3-both">${G.me(seat[0])}<i>🤝</i>${G.me(seat[1])}</div>${head}${G.news(news)}<div class="roll-row">${next}<button class="roll-big ghost" data-do="menu" aria-label="Menu">☰</button></div>`;
    G.show('hud', false); $('over').innerHTML = ''; G.open('endScreen'); G.play('best'); G.won();
    if (news?.length) G.st.after(1.4, () => G.say(`Something new: ${news.at(-1).name}!`));
  }
  function ask() {
    if (state !== 'on' || !c || c.b.wetT > 0) return;
    const { b } = c;
    if (b.on.length || b.queue.length || b.creaking) { const q = b.rest(); G.tells(Math.abs(q) < 0.06 ? 'Good! Stay like that.' : `Too heavy on ${seat[q > 0 ? 1 : 0].name}’s side!`, 2.8); return; }
    G.play('hint');
    setTimeout(() => { if (state !== 'on') return; const g = groupFor(b) || groupFor(b, { creak: true, look: 90 }); if (!g) return void G.tells(L.tip, 4.5); c.glow(g.who.map((w) => w.id), Object.fromEntries(b.hung.map((q) => [q.id, g.hang[q.id] ?? null]))); G.tells(b.hung.some((q) => (q.at ?? null) !== (g.hang[q.id] ?? null)) ? 'First the weights, then these!' : g.who.length > 1 ? 'These go together!' : 'This one goes next!', 3.6); }, 30);
  }

  /* ---------- piling, in turns ---------- */
  function piled(name, x, i) {
    if (name === 'drop') { moves.push(`${x.id}@${i}`); if (net && !v.theirs) { send({ mv: { run, l: moves.join(' ') } }); } G.st.after(0.01, seatsOn); }
    else if (name === 'land') { const el = $('num'); if (el) { el.innerHTML = `<b>${h.n}</b>`; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } if (h.n % 10 === 0) { G.shout(`<b>${h.n}!</b>`, 'gold wb3-at', 1300); G.say(`${h.n}!`); G.st.party(40); G.play('cheer', 0.8); } }
    else if (name === 'come') { seatsOn(); if (h.n > 0 && h.n < 5) G.tells(net && turn() === side ? 'Your turn!' : `${seat[turn()].name}’s turn!`, 2); else if (h.n) G.play('tap'); }
    else if (name === 'row') { G.shout('<b>A full row!</b>', 'wb3-at', 1300); G.say('A full row! They go home.'); }
    else if (name === 'creak') G.tells('Oh no, oh no, oh no!', 2.4);
    else if (name === 'splash') {
      state = 'over'; G.bubble(''); const lastOne = seat[(turn() + 1) % 2]; G.shout('<b>Splash!</b>', 'wb3-at', 1700); G.say('Splash!');
      G.st.after(2.6, () => {
        if (state !== 'over') return;
        state = 'end'; const p = G.party ? mate : seat.find((q) => q.id !== kid.id) || GUEST, was = saved.duo?.[p.id] || 0, best = h.n > was;
        if (best) { saved.duo = { ...(saved.duo || {}), [p.id]: h.n }; book.keep(); }
        card(`<div class="mb3-dist ${best ? 'best' : ''}"><b>${h.n}</b> together!</div><div class="mb3-facts"><span>${best && was ? `New best! Before: <b>${was}</b>` : best ? 'Your first pile!' : `Your best: <b>${was}</b>`}</span><span>${esc(lastOne.name)} put the last one on</span></div>`, [], '<button class="roll-big mb3-green" data-p="pile">▶ Again</button>');
        G.say(`${h.n} together!`);
      });
    }
  }
  /** What the other one has put down meanwhile. */
  function follow() {
    if (!h || state !== 'on' || rec.mv?.run !== run || !rec.mv.l) return;
    const l = rec.mv.l.split(' ');
    if (l.length <= moves.length || !h.now) return;
    const [id, i] = l[moves.length].split('@').map(Number), k = h.list.findIndex((a) => a.id === id);
    v.theirs = true; if (k > 0) h.swap(k); if (k >= 0) { v.bring(); h.drop(i); } v.theirs = false;
  }

  /* ---------- two iPads ---------- */
  function join() {
    if (off || !live || !mate) return;
    const stop = live.watch(REC, heard, (e) => console.warn('Wobble Bridge', e)); off = () => { off = null; stop?.(); };
    send({ here: { [kid.id]: Date.now() } });
  }
  /** Something new for both. */
  function begin(what, lv) {
    const s = seats();
    live.reset(REC, { here: { ...(rec.here || {}), [kid.id]: Date.now() }, left: s[0].id, run: `${Date.now().toString(36)}${kid.id}`, startAt: Date.now(), way: what, lv, seed: Math.floor(Math.random() * 1e9), s: {}, mv: {} })?.catch?.((e) => console.warn('Wobble Bridge', e));
  }
  function heard(r) {
    const was = rec;
    rec = r || {};
    if (rec.run && rec.run !== run && Date.now() - (rec.startAt || 0) < OLD) { run = rec.run; starting = true; G.enter('two', { net: true }); return; }
    if (!rec.run && run) { run = null; if (state !== 'off') { G.home(); G.say(`${mate.name} is at the menu.`); } return; }
    if (!run || state === 'off') { if (JSON.stringify([was.here, was.left]) !== JSON.stringify([rec.here, rec.left])) G.repaint(); return; }
    const q = rec.s?.[mate.id];
    if (c && q?.run === run) theirs(q);
  }
  /** What the other iPad says: what they did, where they walk, and (from the left one) how everything is. */
  function theirs(q) {
    if (!c || (state !== 'on' && state !== 'won')) return;
    heardAt = T;
    const { b } = c, o = 1 - side;
    for (const e of q.e || []) {
      const [n, what, id, i] = e.split(':'), f = b.folk[+id];
      if (+n <= seen) continue;
      seen = +n;
      if (what === 'send') b.send(+id); else if (what === 'unsend') b.unsend(+id); else if (what === 'halt') { if (f) b.halt(+id); } else if (what === 'shoo') b.shoo(); else if (what === 'hang') { const a = b.hung[+id]; if (a && ![...c.fingers.values()].some((F) => F.h === a)) b.hang(+id, +i || null); }
      packAt = Math.min(packAt, T - GAP);
    }
    if (typeof q.x === 'number') b.walk(q.x, o);
    if (side === 1 && q.pk && q.pk !== lastPk) {
      lastPk = q.pk; b.stay = true;
      if ((q.ack || 0) >= seq || T - evAt > 3) { try { b.unpack(JSON.parse(q.pk), { mine: 1 }); const ev0 = b.ev; for (let i = 0; i < 12 && !b.over && !(b.wetT > 0); i++) b.step(); b.ev = ev0; } catch (e) { console.warn('Wobble Bridge', e); } }
    }
  }
  function post() {
    if (!net || !c || state === 'off') return;
    const { b } = c, busy = b.on.length || b.queue.length || b.creaking || b.wetT > 0 || Math.abs(b.w) > 0.01, gap = slow() ? 2.2 : GAP;
    const due = side === 0 && T - packAt > (busy ? gap : 6) && !(b.wetT > 0 && b.wetT < 1.2);
    if (!(due || dirty) || T - sentAt < (urgent ? 0.35 : gap)) return;
    sentAt = T; dirty = urgent = false; sentX = myX;
    const q = { run, x: Math.round(myX * 100) / 100, e: mine, ack: seen };
    if (side === 0) { packAt = T; q.pk = JSON.stringify(b.pack()); }
    send({ s: { [kid.id]: q } });
  }

  /* ---------- buttons ---------- */
  function click(el, q) {
    if (q.r === 'help') return ask(), true;
    const [verb, i] = (q.p || '').split(':');
    if (!verb) return false;
    const s = seats();
    if (verb === 'swap') { if (G.party) { rec = { ...rec, left: s[1].id }; send({ left: s[1].id }); } else { saved.swap = !saved.swap; book.keep(); } again(); G.audio(); } else if (verb === 'mate') { const l = people(), now = l.indexOf(partner()); saved.mate = l[(now + 1) % l.length].id; book.keep(); again(); G.say(`${partner().name}!`); } else if (verb === 'say') G.say(s[i].name); else if (verb === 'step') { const l = LEVELS[(chosen().n + +i + LEVELS.length) % LEVELS.length]; saved.pairAt = l.id; book.keep(); again(); G.say(l.name); } else if (verb === 'cross' || verb === 'pile') {
      if (G.party) begin(verb, chosen().id); else G.enter('two', { way: verb, level: chosen().id });
    }
    return true;
  }

  return {
    open, lobby, start, click, live: G.party, title: () => (way === 'pile' ? 'Take turns' : L?.name || 'Together'), running: () => state === 'on',
    again: G.party ? null : () => G.enter('two', { way, level: L?.id }),
    get state() { return state; }, get c() { return c; }, get heap() { return h; }, get view() { return v; }, get seat() { return seat; }, get rec() { return rec; }, get side() { return side; }, get run() { return run; }, get turn() { return h ? turn() : null; }, // (for the tests)
    stop() {
      if (state === 'off') return;
      state = 'off'; G.root.classList.remove('pair', 'net', 'heap'); $('over').innerHTML = ''; G.meter(false); c = v = h = null;
      if (net && !starting && run) { run = null; if (rec.run) { rec = { ...rec, run: null }; send({ run: null }); } }
    },
    tick(dt) {
      T = performance.now() / 1000;
      if (c) {
        if (net && side === 1 && c.b.stay && T - heardAt > 9) c.b.stay = false; // (nothing from the other iPad for a while: then this one decides)
        c.tick(dt); post();
        if (state === 'on') { if (c.b.on.length || c.b.queue.length) last = G.T; if (G.T - last > 16 && nudged < 3) { nudged++; last = G.T; G.wave(); G.tells('Who goes next? Tap somebody!', 3.4); } }
      } else if (v) { v.tick(dt); if (net) follow(); }
    },
    down(id, x, y) { if (state !== 'on') return; if (c) c.down(id, x, y); else v?.down(id, x, y); }, move(id, x, y) { (c || v)?.move(id, x, y); }, up(id, lost) { (c || v)?.up(id, lost); },
    quit() { off?.(); if (G.party && live) send({ here: { [kid.id]: 0 }, ...(run ? { run: null } : {}) }); },
  };
}
