/*
 * wobble3-play.js — Get everybody across: 40 bridges in eight places. You choose who goes and when; your own character walks
 * where the finger is and does the fine balancing. The bridge comes to rest like a real scale; only a big difference makes it
 * creak, and it takes three seconds of creaking until it tips. Then everybody falls in, swims back, and it goes on from there.
 *
 * Stars: everybody across · nobody got wet · the star over the bridge. The crown: all three, and it never creaked.
 * After AUTO splashes on a bridge the help comes by itself, and stays until everybody is across (for the little ones, who don't
 * think of tapping the light bulb). It shows groups with room for mistakes, and with every further splash the bridge gets a bit stronger.
 * If somebody very heavy is left over alone, so that nothing works any more, it gets just strong enough (for everybody).
 *
 * The expert bridges (wobble3-expert.js): nobody shows their dots until they have been on the bridge once; every trip needs a
 * ticket; it holds only two seconds. Without tickets it starts again, and what they know by then stays. The third star is for as few
 * trips as possible. The light bulb shows the dots first, then who goes together; after
 * three times without tickets the dots are there from the start.
 */
import { Crossing } from './wobble3-cross.js';
import { easier, groupFor, groupOf, strongFor } from './wobble3-solve.js';
import { LEVELS, PLACES } from './wobble3-levels.js';
import { EXPERT, expertById } from './wobble3-expert.js';
import { FOLK, spotX } from './wobble3-sim.js';

const pick = (l) => l[Math.floor(Math.random() * l.length)], YES = ['You did it!', 'Hooray!', 'Well done!', 'Super!', 'Everybody is across!'], WET = ['Splash!', 'Whoops!', 'Oh no! Splash!', 'Everybody in the water!'];
const cap = (s) => s[0].toUpperCase() + s.slice(1), WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const AUTO = 3; // after so many splashes the help comes by itself
/** The first time something new is there. */
const NEW = { hang: 'Weights! Drag them onto the hooks.', lift: 'Balloons! Drag them onto the hooks. They pull up.' };

export function crossMode(G) {
  const { $, book, saved } = G;
  let L = null, c = null, state = 'off', opts = {}, last = 0, nudged = 0, told = {}, coach = null, plan = null, splashes = 0, busy = 0, auto = false, calm = 0;
  /** The list this bridge is from: the normal ones, or the expert ones. */
  const list = () => (L.tickets ? EXPERT : LEVELS), next = () => list()[(L.n + 1) % LEVELS.length];

  function start(level, o = {}) {
    L = level; opts = o; state = 'on'; last = G.T; nudged = 0; told = {}; plan = null; splashes = 0; busy = 0; auto = false; calm = 0;
    c = new Crossing(G, L, { ev, did, may, known: opts.known });
    $('bubble').classList.toggle('low', !!L.tickets);
    G.hud({ help: true, side: `<div class="wb3-count"><span>🐾</span><b>0/${c.b.folk.length}</b></div>${L.tickets ? `<div class="wb3-tickets" aria-label="${L.tickets} tickets">${'<i>🎫</i>'.repeat(L.tickets)}</div>` : ''}` });
    if (L.tickets) return expert();
    coach = book.solved || L.n ? null : { step: 0 };
    if (coach) c.arrows = false;
    const kind = ['hang', 'lift'].find((q) => L[q] && !(saved.met || {})[q]);
    if (kind) { saved.met = { ...(saved.met || {}), [kind]: 1 }; book.keep(); }
    G.say(`${L.name}! ${L.say}`); G.bubble(L.say, 6.5);
    if (coach) c.glow([0]);
    else if (kind) G.st.after(6.6, () => state === 'on' && c.b.hung.every((h) => h.at == null) && G.tells(NEW[kind], 4));
  }
  /** An expert bridge starts: what is different the first time, and only the name later. */
  function expert() {
    coach = null;
    const met = (k) => { if ((saved.met || {})[k]) return false; saved.met = { ...(saved.met || {}), [k]: 1 }; book.keep(); return true; }, n = WORDS[L.tickets];
    if (opts.tries >= 3) { told.dots = 1; c.know(c.b.folk); G.wave(); G.tells('Here are all the dots! And the light bulb shows who goes together.', 4); return; }
    if (opts.tries) { G.tells(opts.tries === 1 ? 'Once more! Now you know who is heavy.' : `Once more! ${cap(n)} tickets.`, 3); return; }
    const parcels = L.packs?.some((q) => q != null) && met('packs');
    const text = met('expert') ? `Expert! Nobody shows their dots. Every trip needs a ticket, and you have ${n}.` : parcels ? 'Everybody with a parcel has a secret: some are heavy, and some are empty!' : `${L.name}! ${cap(n)} tickets.`;
    G.tells(text, 1.6 + text.length * 0.07);
  }
  /** While the help is there by itself: whoever has no arrow yet only hops the first time they are tapped. */
  function may(what, f) {
    if (what !== 'send' || !auto || !plan?.who || f.st !== 'wait' || c.show.who?.includes(f.id) || told.not === f.id) return true;
    told.not = f.id; c.nope(f); G.tells(plan.who.some((w) => w.id === f.id) ? 'Not yet!' : 'The ones with the arrow go first!', 2.4); return false;
  }
  function did(what, x) {
    last = G.T; busy = 0; calm = G.T;
    if (what === 'send') {
      // (the others of the group that was shown keep their arrows)
      const f = x, rest = plan?.who?.some((w) => w.id === f.id) && plan.who.some((w) => c.b.folk[w.id].st === 'wait');
      if (!rest) { c.glow(null, null); plan = null; } else plan.at ??= G.T;
      if (L.tickets && c.b.trip?.shut && !told.gate) { told.gate = 1; G.tells('They wait until the bridge is empty.', 2.6); }
      if (!told[f.who] && !coach && !L.tickets && G.free) { told[f.who] = 1; G.aside(`${G.nameFor(f.who)}: ${WORDS[f.m]}`); }
      // (a round thing on a bridge that is level only stands there)
      if (f.roll) { const lean = c.b.rest() * f.dir; if (lean < 0.03) G.st.after(1.3, () => state === 'on' && f.st === 'on' && Math.abs(f.vx) < 0.6 && G.tells(`Lean the bridge to the ${f.dir > 0 ? 'right' : 'left'}, and it rolls!`, 3.6)); }
    }
    if (coach) teach(what, x);
  }
  /** The very first bridge: one thing after the other. */
  function teach(what) {
    if (coach.step === 0 && what === 'send') { coach.step = 1; c.glow([1]); G.tells('And the other lamb!', 3); if (c.b.folk[1].st !== 'wait') { coach.step = 2; } }
    if (coach.step === 1 && what === 'send' && c.b.folk.every((f) => f.st !== 'wait')) { coach.step = 2; c.glow(); G.st.after(1.4, () => { if (state !== 'on') return; c.arrows = true; G.tells('Now slide yourself along the bridge. Get the star!', 5); }); }
    if (coach.step === 2 && what === 'walk' && c.moved > 14) { coach.step = 3; c.arrows = false; }
  }
  function ev(name, x) {
    last = Math.max(last, G.T - 9);
    if (name === 'creak') { if (!told.creak || (splashes && G.free)) { told.creak = 1; G.tells(c.b.steep && Math.abs(c.b.me[0].x) > 4.5 ? 'Too heavy on one side!' : 'It creaks! Go to the other side!', 2.2); } busy++; }
    else if (name === 'phew' && x > 1.2) G.shout('<b>Phew!</b>', 'wb3-at', 900);
    else if (name === 'breath' && !told.wind) { told.wind = 1; G.tells(x > 0 ? 'Here comes the wind! Go left!' : 'Here comes the wind! Go right!', 2.6); }
    else if (name === 'perch' && !told.gull) { told.gull = 1; G.tells('A seagull! Tap it!', 3); }
    else if (name === 'back') { if (G.free) G.tells(`It rolled back! Lean the bridge to the ${x.dir > 0 ? 'right' : 'left'}.`, 3); }
    else if (name === 'tapLoad') G.tells(x.n < 0 ? 'Drag the balloon onto a hook. It pulls up!' : 'Drag the weight onto a hook!', 3);
    else if (name === 'ticket') { const el = $('side').querySelectorAll('.wb3-tickets i')[x - 1]; if (el) { el.className = 'used'; G.play('unhook'); if (x === L.tickets && c.b.left > 1 && L.tickets > 1) G.aside('The last ticket!'); } }
    else if (name === 'out') out();
    else if (name === 'splash') { splashes++; c.glow(); plan = null; G.shout(`<b>${pick(WET)}</b>`, 'wb3-at', 1500); G.say(pick(WET)); book.wets = (book.wets || 0) + 1; }
    else if (name === 'again') { calm = G.T; if (!L.tickets && splashes < AUTO && c.b.left <= 2) { const g = strongFor(c.b); if (g && stronger(g)) return; } if (L.tickets) { if (!c.b.out) G.tells(splashes === 1 ? 'Now you know their dots!' : 'Look which side goes down. That side is heavier!', 3.6); } else if (splashes >= AUTO) { if (!auto) { auto = true; G.tells('Look, I show you who goes together!', 2.6); calm = G.T + 1.6; } } else if (splashes === 1 || splashes % 2 === 0) { G.tells(L.tip, 5); } else G.tells('Tap the light bulb if you want help!', 4); G.wave(); }
    else if (name === 'won') win();
    opts.ev?.(name, x);
  }

  /** No ticket left, and somebody still waits: once more from the start. What they know by now stays. */
  function out() {
    state = 'out'; G.hud({ help: false }); G.bubble(''); G.shout('<b>Out of tickets!</b>', 'wb3-at', 2000); G.say('Out of tickets! Once more.'); G.play('no');
    const was = c; G.st.after(2.3, () => state === 'out' && c === was && again(1));
  }
  function again(more = 0) { G.enter('play', L, { ...opts, known: L.tickets && c ? [...c.known] : undefined, tries: L.tickets ? (opts.tries || 0) + more : 0 }); }

  /* ---------- everybody is across ---------- */
  function win() {
    state = 'won'; G.hud({ help: false }); G.bubble(''); G.meter(false);
    G.shout(`<b>${pick(YES)}</b>`, 'gold mb3-yes', 1500); G.say(pick(YES));
    G.st.after(1.75, card);
  }
  function card() {
    if (state !== 'won') return;
    state = 'end';
    const got = c.b.stars, crown = c.b.crown, n = got.filter(Boolean).length, r = book.win(L.id, got, crown), to = next(), all = book.starsOf(L.id) === 3;
    const line = r.fresh & 8 ? '👑 It never creaked!' : !got[1] ? 'Can you do it without a splash?' : !got[2] ? (L.tickets ? `Can you do it in only ${WORDS[L.best]} trips?` : 'Can you get the star over the bridge, too?') : all && !book.crown(L.id) ? '👑 Can you do it without a single creak?' : all ? 'You got everything here!' : '';
    const NAMES = ['Everybody across', 'Nobody got wet', L.tickets ? `Only ${L.best} trips` : 'The star'], harder = !L.tickets && all && !book.done(`${L.id}x`) ? expertById[`${L.id}x`] : null;
    $('end').innerHTML = `<h2>${L.tickets ? '😎 ' : ''}${G.esc(L.name)}</h2><div class="mb3-won wb3-won">${got.map((q, i) => `<span><i class="${q ? 'on' : ''}" style="--d:${0.15 + i * 0.32}s">⭐</i><small>${NAMES[i]}</small></span>`).join('')}<span><i class="crown ${crown ? 'on' : ''}" style="--d:${0.25 + n * 0.32}s">👑</i><small>No creak</small></span></div>
      ${line ? `<p class="mb3-line">${line}</p>` : ''}${G.news(r.news)}
      <div class="roll-row"><button class="roll-big mb3-nextb" data-do="next">${G.pic(to.n, to.tickets ? 'x' : '')}<span>Next<small>${G.esc(to.name)}</small></span></button>${harder ? `<button class="roll-big wb3-hard" data-level="${harder.id}">😎<span>Expert</span></button>` : ''}<button class="roll-big ghost" data-do="retry">↺ Again</button><button class="roll-big ghost" data-do="menu" aria-label="Menu">☰</button></div>`;
    G.show('hud', false); G.open('endScreen');
    let k = 0; got.forEach((q, i) => { if (q) { const at = k++; G.st.after(0.15 + i * 0.32, () => G.play('pop', at)); } });
    if (crown && r.fresh & 8) G.st.after(0.4 + n * 0.32, () => { G.play('crown'); G.say('A crown! It never creaked!'); });
    else G.st.after(0.5 + n * 0.32, () => G.say(r.news.length ? `Something new: ${r.news[r.news.length - 1].name}!` : n === 3 ? 'All three stars!' : line.replace(/^👑 /, '')));
    G.won();
  }

  /* ---------- help ---------- */
  /** Shows who goes next, and what should hang where. */
  function ask() {
    if (state !== 'on') return;
    last = G.T;
    const { b } = c;
    if (b.wetT > 0) return;
    if (b.creaking) { G.tells(b.rest() > 0 ? 'It is too heavy on the right!' : 'It is too heavy on the left!', 2.6); return; }
    if (b.on.length || b.queue.length) { const s = b.load() - b.me.reduce((a, m) => a + b.meM * (m.x - b.post()), 0); G.tells(b.on.some((f) => f.roll) ? 'Lean the bridge, and it rolls!' : s > 1 ? 'Go to the left side!' : s < -1 ? 'Go to the right side!' : 'Stay in the middle!', 2.6); return; }
    if (plan === 'think') return;
    plan = 'think'; G.play('hint');
    setTimeout(() => {
      if (state !== 'on' || plan !== 'think') return;
      if (L.tickets && !told.dots && b.folk.some((f) => f.st === 'wait' && !c.knows(f))) { told.dots = 1; plan = null; c.know(b.folk); G.tells('Here are all the dots! Who goes together?', 3.6); return; }
      if (auto) b.bears = Math.max(b.bears, easier(L, splashes));
      const g = L.tickets ? expertHelp(b) : strongFor(b, { sure: auto ? 0.8 : 1 }); plan = g || null; if (g) stronger(g);
      if (!g) { G.tells(L.tickets ? 'Start again, and I show you!' : L.tip, 4.5); return; }
      const hang = Object.fromEntries(b.hung.map((h) => [h.id, g.hang[h.id] ?? null])), moves = b.hung.filter((h) => (h.at ?? null) !== hang[h.id]), who = g.who.map((w) => w.id);
      c.glow(who.filter((id, i) => g.who[i].wait < 0.6), hang);
      if (moves.length) { const m = moves.find((h) => hang[h.id] != null); G.tells(m ? 'First hang this here!' : 'Take this one off first!', 3.4); } else tellWho(g);
    }, 30);
  }
  /** Who goes next so that the tickets are enough: worked out before (`trips`); if others have gone already, whoever can go now. */
  function expertHelp(b) {
    const waits = (i) => b.folk[i].st === 'wait', trips = L.trips.filter((t) => t.some(waits));
    if (trips.every((t) => t.every(waits))) for (const t of trips) { const g = groupOf(b, t) || groupOf(b, t, { creak: true }); if (g) return g; }
    return groupFor(b) || groupFor(b, { creak: true, look: 90 });
  }
  /** Nothing would work any more (somebody very heavy is left over alone): then the bridge gets just strong enough. */
  function stronger(g) { if (!(g.bears > c.b.bears + 0.01)) return false; c.b.bears = g.bears; G.aside('Now the bridge is a bit stronger!'); G.play('level'); return true; }
  function tellWho(g) {
    const F = g.who.map((w) => c.b.folk[w.id]), names = F.map((f) => (f.who === 'trex' ? 'the T. rex' : `the ${G.nameFor(f.who).toLowerCase()}`)), late = g.who.some((w) => w.wait > 1);
    G.tells(F.length === 1 ? `Send ${names[0]}!${F[0].roll ? ' And lean the bridge.' : ''}` : late ? 'These go one after the other. Tap when the arrow comes!' : 'These go together!', 3.6);
  }

  return {
    start, ask, L: () => L, get c() { return c; }, get state() { return state; }, get splashes() { return splashes; },
    stop() { state = 'off'; G.meter(false); c = null; },
    title: () => (L ? `${L.tickets ? '😎 ' : ''}${L.name}` : ''), again: () => again(),
    running: () => state === 'on',
    tick(dt) {
      if (!c) return;
      c.tick(dt);
      if (state !== 'on') return;
      const { b } = c;
      // the help stays until it is done
      if (plan?.who && c.show.hang && b.hung.every((h) => (h.at ?? null) === (c.show.hang[h.id] ?? null)) && !plan.said) { plan.said = 1; if (b.hung.length && G.free) tellWho(plan); }
      if (plan?.at != null && c.show.who) for (const w of plan.who) if (b.folk[w.id].st === 'wait' && !c.show.who.includes(w.id) && G.T - plan.at > w.wait - 0.35) { c.show.who.push(w.id); G.play('pick'); }
      if (coach?.step === 3) { coach = null; }
      if (auto && !plan && !b.on.length && !b.queue.length && !(b.wetT > 0) && !b.creaking && b.left && G.T - calm > 0.7) { ask(); calm = G.T + 2; }
      if (b.on.length) calm = Math.max(calm, G.T);
      if (b.on.length || b.queue.length) last = G.T;
      if (!nudged && G.T - last > 14) { nudged = 1; G.wave(); G.tells(coach ? 'Tap the lamb with the arrow!' : 'Who goes next? Tap somebody!', 3.4); last = G.T; } else if (nudged && nudged < 4 && G.T - last > 24) { nudged++; last = G.T; G.wave(); G.tells('Tap the light bulb if you want help!', 3.4); }
    },
    down: (id, x, y) => state === 'on' && c.down(id, x, y), move: (id, x, y) => c?.move(id, x, y), up: (id) => c?.up(id),
    /** With a keyboard: the arrows walk. */
    key(e, on) { if (!c || state !== 'on') return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); c.b.walk(on ? d * 5 : c.b.me[0].x); } },
    click(el, q) {
      if (q.r === 'help') return ask(), true;
      if (q.do === 'next') return G.enter('play', next()), true;
      if (q.do === 'retry') return again(), true;
      return false;
    },
  };
}
export const placeName = (id) => PLACES.find((p) => p.id === id)?.name || '';
export { FOLK, spotX };
