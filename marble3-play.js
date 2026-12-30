/*
 * marble3-play.js — a puzzle of the Marble Run: pieces are dragged from the shelf onto the board, then the marbles go. The way
 * they took stays on the board. Help comes in small steps from the friend beside the board (marble3-help.js).
 *
 * Done: every bucket has what it wants. The stars count when they are all reached in one go; the crown is for doing it with as
 * few pieces as possible. Also used for the puzzles that somebody in the family made (marble3-build.js): start(level, { … }).
 */
import { LEVELS3, setup } from './marble3-levels.js';
import { Helper } from './marble3-help.js';
import { PLACES3 } from './marble3-land.js';
import { sizeOf } from './marble3-sim.js';

const pick = (l) => l[Math.floor(Math.random() * l.length)];
/** What a new piece does, the first time they get one. */
export const TIPS = {
  ramp: 'Drag a ramp onto the board. Tap it to turn it round!', long: 'A long ramp! Tap a piece to turn it round.', slide: 'The slide makes the marble fast.', curve: 'The curve catches the marble and sends it to the side.',
  belt: 'The belt carries the marble along.', jelly: 'A marble falls through jelly of its own colour!', loop: 'Round the loop! It must come in fast. A curve helps.', tramp: 'Boing! The arrow shows where the marble jumps.',
  bell: 'Ding! The bell makes it hop.', button: 'The button opens the trapdoor.', rocket: 'The rocket shoots the marble where it points.', seesaw: 'One marble sits down. The next one throws it up!',
  fan: 'The fan blows the marble along.', lift: 'The lift carries the marble up.', magnet: 'The magnet catches the marble and drops it straight down.', door: 'In at this door, and out at the other!', exit: 'Here the marble comes out.',
  funnel: 'The funnel catches the marble.', flip: 'The switch: one goes left, the next one goes right!', twin: 'One marble goes in, and two come out!', pot: 'The paint pot gives the marble a new colour.', trap: 'The trapdoor stays shut until something opens it.',
  domino: 'The dominoes fall over and open the trapdoor!',
};
const YES = ['Yes!', 'You did it!', 'Hooray!', 'Well done!', 'Super!'], NEAR = ['So close!', 'Ooh, so close!', 'Nearly!'], NOPE = ['Not yet!', 'Hmm! What if you move a piece?', 'Look at the dots!', 'Try something else!'];
const HUES = { r: 'red', b: 'blue', g: 'green', y: 'yellow', v: 'purple', o: 'orange' };

export function puzzleMode(G) {
  const { $, book, saved, esc } = G;
  let L = null, D = null, st = null, b = null, help = null, state = 'off', tries = 0, seen = {}, opts = {}, touched = 0, nudged = false, thinking = false, result = null, wait = 0, coach = 0;

  const allStars = () => (opts.own ? false : book.starsOf(L.id) < 3);
  function start(level, o = {}) {
    L = level; opts = o; D = level.items ? level : setup(level); st = G.stage(); b = G.bench();
    state = 'edit'; tries = 0; seen = {}; touched = G.T; nudged = false; thinking = false; result = null;
    st.marble(G.marbleOf(G.kid));
    st.pics(['n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', '×2']);
    st.scene({ place: L.place, w: L.w || 12, h: L.h || 8, items: D.fixed, send: L.send, gap: L.gap, stars: L.stars || [], more: null });
    st.more = area;
    b.live = !!saved.see; b.set({ fixed: D.fixed, give: D.give, mine: o.mine || [] });
    help = new Helper(st, b, { ...L, best: D.best || [] });
    paint();
    // a word about it, and about a piece they haven't had before
    const fresh = [...new Set(D.give.map((g) => g.k))].find((k) => TIPS[k] && !(saved.met || {})[k]), tip = L.tip || (fresh && TIPS[fresh]);
    if (fresh) { saved.met = { ...(saved.met || {}), [fresh]: 1 }; book.keep(); b.glow(D.give.find((g) => g.k === fresh)); }
    coach = book.solved ? 0 : 1;
    G.say(`${L.name}! ${tip || (tries || book.done(L.id) ? '' : aim())}`); if (tip || coach) G.bubble(tip || aim(), 5);
  }
  const aim = () => { const c = [...new Set(D.fixed.filter((p) => p.k === 'cup' && p.c).map((p) => p.c))]; return c.length > 1 ? 'Every marble has its own bucket!' : D.fixed.filter((p) => p.k === 'cup').length > 1 ? 'Every bucket wants marbles!' : 'Get the marble into the bucket!'; };
  function area(d) { const a = st.area; if (a) d.frameOf(a, a, '#ffd23f', 0.07 + 0.03 * Math.sin(st.t * 5), 0.3); }
  /** The buttons and the name. */
  function paint() {
    const run = state === 'run', no = L.no ? `<b>${L.no}</b>` : '';
    G.hud({ go: run ? '<span>■</span> Stop' : '<span>▶</span> Go!', goClass: run ? 'stop' : b?.mine.length ? 'ready' : '', help: !run, undo: !run && b?.mine.length > 0, quick: run && (st.plan?.t || 0) > 5.5, side: false, plate: `${no}${esc(L.name)}${L.crown && !opts.own && book.done(L.id) ? ` <i class="${book.crown(L.id) ? 'on' : ''}">👑 ${L.crown}</i>` : ''}` });
    $('quick').classList.toggle('on', st.speed > 1);
  }

  /* ---------- the marbles go ---------- */
  function go() {
    if (state === 'run') return halt();
    if (state !== 'edit') return undefined;
    b.letGo(); help.clear(); thinking = false; G.bubble('');
    seen = { spit: null, hold: null, near: 9 }; state = 'run'; result = null; wait = 0; coach = 0;
    st.speed = 1; st.go(ev); G.play('snap'); paint();
    return undefined;
  }
  function halt() { if (state !== 'run') return; state = 'edit'; st.halt(); touched = G.T; paint(); }
  function ev(name, p, m, v) {
    if (name === 'spit') seen.spit = p.c && p.c !== m.c ? 'colour' : 'full';
    else if (name === 'hold') seen.hold = p.k;
    else if (name === 'slow') seen.slow = true;
    else if (name === 'cup') seen.spit = null;
    else if (name === 'won') { state = 'won'; b.open = false; G.hud({ quick: false, go: false, undo: false, help: false }); st.speed = 1; G.shout(`<b>${pick(YES)}</b>`, 'gold mb3-yes', 1300); G.say(pick(YES)); }
    else if (name === 'over') { if (state === 'won') st.after(0.55, card); else if (state === 'run') { result = why(); st.after(0.55, miss); } }
    opts.ev?.(name, p, m, v);
  }
  /** Why it didn't work, in a few words. */
  function why() {
    const cups = st.parts.filter((p) => p.k === 'cup' && p.n < p.want);
    for (const m of st.m.marbles) if (m.state === 'out') for (const c of cups) if (!c.c || c.c === m.c) seen.near = Math.min(seen.near, Math.hypot(m.x - c.x - 1, (m.y - c.y - 0.5) * 0.7));
    if (seen.spit === 'colour') { const c = cups[0]?.c; return c && HUES[c] ? `Wrong bucket! ${HUES[c][0].toUpperCase()}${HUES[c].slice(1)} goes to ${HUES[c]}.` : 'That was the wrong bucket!'; }
    if (seen.spit === 'full') return 'That bucket is full already!';
    const held = st.m.marbles.find((m) => m.state === 'hold');
    if (held?.on?.k === 'trap') return 'The trapdoor is still shut!';
    if (held?.on?.k === 'seesaw') return 'It needs another marble on the other end!';
    if (seen.slow) return 'Too slow for the loop!';
    if (seen.near < 1.9) return pick(NEAR);
    if (cups.length > 1 && st.parts.some((p) => p.k === 'cup' && p.n >= p.want)) return 'One bucket is still empty!';
    return pick(NOPE);
  }
  function miss() {
    if (state !== 'run') return;
    state = 'edit'; tries++; touched = G.T; st.halt(); st.mood('oh'); paint();
    if (tries === 3 || (tries > 3 && tries % 4 === 0)) { G.tells(`${result} Tap me, I can help!`); st.mood('hello'); wave(); } else G.tells(result || pick(NOPE), 2.4);
  }
  const wave = () => { const el = $('help'); el.classList.remove('waving'); void el.offsetWidth; el.classList.add('waving'); };

  /* ---------- it worked ---------- */
  function card() {
    if (state !== 'won') return;
    state = 'end';
    const n = st.stars.filter((s) => s.got).length, of = st.stars.length, used = b.mine.length, crown = !!L.crown && used <= L.crown;
    if (opts.done) return void opts.done({ stars: n, used, items: b.items, mine: b.mine.slice() });
    const r = book.win(L.id, n, crown), next = LEVELS3[(L.n + 1) % LEVELS3.length], bits = book.starsOf(L.id), left = !book.crown(L.id);
    const line = r.fresh & 16 ? '👑 As few pieces as can be!' : bits < 3 ? (n < 3 ? 'Can the marble get all three stars in one go?' : '') : left ? `👑 Can you do it with only ${L.crown} piece${L.crown > 1 ? 's' : ''}?` : 'You got everything here!';
    $('end').innerHTML = `<h2>${esc(L.name)}</h2><div class="mb3-won">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}" style="--d:${0.15 + i * 0.32}s">⭐</i>`).join('')}${L.crown ? `<i class="crown ${crown ? 'on' : ''}" style="--d:${0.25 + n * 0.32}s">👑</i>` : ''}</div>
      ${line ? `<p class="mb3-line">${line}</p>` : ''}${G.news(r.marbles)}
      <div class="roll-row"><button class="roll-big mb3-nextb" data-do="next">${G.pic(next.n)}<span>Next<small>${esc(next.name)}</small></span></button><button class="roll-big ghost" data-do="retry">↺ Again</button><button class="roll-big ghost" data-do="menu" aria-label="Menu">☰</button></div>`;
    G.show('hud', false); G.open('endScreen');
    for (let i = 0; i < n; i++) st.after(0.15 + i * 0.32, () => G.play('star', i));
    if (crown && r.fresh & 16) st.after(0.4 + n * 0.32, () => { G.play('crown'); G.say('A crown! As few pieces as can be!'); });
    else st.after(0.5 + n * 0.32, () => G.say(r.marbles.length ? `A new marble: ${r.marbles[r.marbles.length - 1].name}!` : n === 3 ? 'All three stars!' : line.replace(/^👑 /, '')));
    G.won();
    return undefined;
  }
  function retry() { const l = L, o = opts, mine = b.mine.map((p) => ({ ...p })); G.enter('play', l, { ...o, mine }); }

  /* ---------- help ---------- */
  function ask() {
    if (state !== 'edit') return;
    touched = G.T;
    if (thinking) return;
    tells(help.ask(allStars() && book.done(L.id) && (L.stars || []).length > 0));
  }
  function tells(r) {
    if (!r) return;
    thinking = r.step === 'think'; st.mood(thinking ? 'watch' : 'hello');
    const n = r.p && (NAMES[r.p.k] || 'piece');
    if (thinking) G.tells('Let me think…', 9); else if (r.step === 'go') G.tells('It’s ready! Press Go!'); else if (r.step === 'off') G.tells('This one is in the way!');
    else if (r.step === 'piece') G.tells(`Try the ${n} next!`); else if (r.step === 'area') G.tells(`Put the ${n} somewhere in here!`); else G.tells('Right here!');
  }

  return {
    start, L: () => L, go, ask, halt,
    get state() { return state; }, get help() { return help; }, get tries() { return tries; },
    stop() { state = 'off'; thinking = false; if (st) { st.more = null; st.area = null; st.ghosts = []; } },
    title: () => L?.name, place: () => {},
    again() { state = 'edit'; st.halt(); b.open = true; b.back(); help.clear(); st.dots = []; paint(); },
    sets: (toggle) => toggle('see', '👀', 'See the way', !!saved.see),
    set(id) { if (id === 'see') { saved.see = !saved.see; book.keep(); b.live = saved.see; if (saved.see) b.way(); else st.dots = []; } },
    tick() {
      if (state === 'edit' && thinking) { const r = help.tick(); if (r) tells(r); }
      if (state === 'edit' && !nudged && G.T - touched > 26) { nudged = true; st.mood('hello'); wave(); G.tells('Tap me if you want help!'); }
    },
    /** What the finger does. */
    bench(name, p) {
      touched = G.T;
      if (name === 'stop?') { if (state === 'run') { halt(); return true; } return state === 'edit'; }
      if (name === 'pick') { help.clear(); thinking = false; G.bubble(''); } else if (name === 'put' || name === 'off' || name === 'back' || name === 'turn') { help.clear(); thinking = false; paint(); }
      if (name === 'fixed' && p) { const w = p.k === 'cup' ? 'The marble has to get in here!' : p.k === 'start' ? 'Here come the marbles!' : TIPS[p.k] && !['ramp', 'long'].includes(p.k) ? TIPS[p.k] : 'This one stays where it is!'; G.bubble(w, 3); G.aside(w); }
      if (coach && name === 'put') { coach = 2; G.tells('Now press Go!', 3); }
      opts.bench?.(name, p);
      return undefined;
    },
    click(el, q) {
      if (q.r === 'go') return go(), true;
      if (q.r === 'help') return ask(), true;
      if (q.r === 'undo') return b.back(), st.dots = [], paint(), true;
      if (q.r === 'quick') { st.speed = st.speed > 1 ? 1 : 2.6; el.classList.toggle('on', st.speed > 1); return true; }
      if (q.do === 'next') return G.enter('play', LEVELS3[(L.n + 1) % LEVELS3.length]), true;
      if (q.do === 'retry') return retry(), true;
      return opts.click?.(el, q) || false;
    },
    key(e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(); } },
  };
}
export const NAMES = { ramp: 'ramp', long: 'long ramp', slide: 'slide', curve: 'curve', belt: 'belt', jelly: 'jelly ramp', loop: 'loop', tramp: 'trampoline', bell: 'bell', button: 'button', rocket: 'rocket', seesaw: 'see-saw', fan: 'fan', lift: 'lift', magnet: 'magnet', door: 'magic door', exit: 'way out', funnel: 'funnel', flip: 'switch', twin: 'doubler', pot: 'paint pot', trap: 'trapdoor', domino: 'dominoes', wall: 'bricks', cup: 'bucket', start: 'start' };
export const placeName = (id) => PLACES3.find((p) => p.id === id)?.name || '';
export { sizeOf };
