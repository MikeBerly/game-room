/*
 * hockey-quick.js — ⚡ Quick match: one game against whoever you like, on any table, as fast and as long as you like. No stars and
 * nothing special to do: just who wins. Nobody goes easier on you here (in the other matches they do, after you lose), so the peppers
 * always mean the same (STRONG in hockey-tables.js), and beating somebody counts.
 *
 *   quickMatch(box)   the choosing, the game and its end, for hockey.js
 *
 * Saved: hockey.{playerId}.quick = { foe, place, speed, to, help }, what was chosen last (stays on this iPad);
 *   .wins and .losses = { bear: 3 }; .ribbons = { bear: 1 beaten on Slow + 2 on Fast + 4 on Zoom }
 */
import { RIVALS, PEPPERS, rivalById, asStrong } from './hockey-tables.js';
import { SPEEDS } from './hockey-sim.js';
import { PLACES } from './hockey-around.js';

export const LENGTHS = [[3, 'Short'], [5, 'Normal'], [10, 'Long']];
export const HOW_HARD = ['Easy', 'Medium', 'Hard', 'Very hard'];
export const peppers = (id) => '🌶️'.repeat(PEPPERS[id]);
const BIT = { slow: 1, fast: 2, zoom: 4 };
/** The ribbon for somebody you have beaten shows the fastest speed you did it on. */
export const ribbonOf = (n) => (n & 4 ? 'zoom' : n & 2 ? 'fast' : n & 1 ? 'slow' : null);

export function quickMatch(box) {
  const { $, esc, say, saved, keep, face, tablePic, match, endCard, kid } = box;
  for (const k of ['wins', 'losses', 'ribbons']) saved[k] ||= {};
  const Q = (saved.quick = { foe: 'bear', place: 'plain', speed: saved.speed, to: 5, help: false, ...(saved.quick || {}) });
  if (!RIVALS.some((r) => r.id === Q.foe)) Q.foe = 'bear';
  if (Q.place !== 'any' && !PLACES.some((p) => p.id === Q.place)) Q.place = 'plain';
  if (!SPEEDS[Q.speed]) Q.speed = 'slow';
  if (!LENGTHS.some(([n]) => n === Q.to)) Q.to = 5;
  let last = '', lost = 0;
  const foe = () => rivalById(Q.foe), placeNow = () => PLACES.find((p) => p.id === Q.place) || null;
  const played = (id) => (saved.wins[id] || 0) + (saved.losses[id] || 0);
  const ribbon = (id) => { const s = ribbonOf(saved.ribbons[id] || 0); return s ? `<em class="hk3-rib" aria-label="Beaten on ${SPEEDS[s].name}">${SPEEDS[s].em}</em>` : ''; };
  const words = () => `${foe().name} · ${placeNow()?.name || 'Any table'}`;

  /* ---------- choosing ---------- */
  function render() {
    const R = foe(), P = placeNow(), n = played(R.id);
    $('quick').innerHTML = `<div class="hk3-tabs hk3-foes">${RIVALS.map((r) => `<button class="hk3-tab" data-q="foe:${r.id}" aria-pressed="${r === R}" aria-label="${esc(r.name)}, ${HOW_HARD[PEPPERS[r.id] - 1]}">${ribbon(r.id)}${face(r.id)}<b>${r.name}</b><span class="hk3-pep">${peppers(r.id)}</span></button>`).join('')}</div>
      <div class="hk3-grounds">${PLACES.map((p) => `<button data-q="place:${p.id}" aria-pressed="${p === P}"><span class="r3-pic hk3-table" style="${tablePic(p.id === 'plain' ? 'bear1' : p.id)}"></span><b>${p.em} ${esc(p.name)}</b></button>`).join('')}<button data-q="place:any" aria-pressed="${!P}"><span class="r3-pic hk3-dice">🎲</span><b>Any</b></button></div>
      <div class="hk3-opts"><div class="hk3-speeds" role="group" aria-label="How fast">${Object.values(SPEEDS).map((s) => `<button data-q="speed:${s.id}" aria-pressed="${s.id === Q.speed}"><span>${s.em}</span>${s.name}</button>`).join('')}</div>
        <div class="hk3-speeds hk3-long" role="group" aria-label="Goals to win">${LENGTHS.map(([k]) => `<button data-q="to:${k}" aria-pressed="${k === Q.to}"><span>${k}</span>goals</button>`).join('')}</div>
        <button class="hk3-help" data-q="help:1" aria-pressed="${!!Q.help}"><span>🦆</span><span>Helper is ${Q.help ? 'on' : 'off'}</span></button></div>
      <div class="hk3-qrow"><button class="roll-go hk3-qgo" data-q="go:1"><span>${face(R.id)}</span><span><b>▶ Play</b><small>${n ? `You ${saved.wins[R.id] || 0}, ${esc(R.name)} ${saved.losses[R.id] || 0}` : `${esc(R.name)}: first to ${Q.to}`}</small></span></button></div>`;
  }
  function click(b) {
    if (!b.dataset.q) return false;
    const [what, v] = b.dataset.q.split(':');
    if (what === 'go') { start(); return true; }
    Q[what] = what === 'to' ? +v : what === 'help' ? !Q.help : v;
    if (what === 'foe') lost = 0;
    keep(); render();
    if (what === 'foe' || what === 'place') box.soonBehind();
    say(what === 'foe' ? `${foe().name}. ${HOW_HARD[PEPPERS[v] - 1]}.` : what === 'place' ? (v === 'any' ? 'Any table!' : placeNow().name) : what === 'speed' ? SPEEDS[v].name : what === 'to' ? `First to ${v} goals wins.` : Q.help ? 'Helper on! A duck guards your goal.' : 'Helper off.');
    return true;
  }

  /* ---------- the game ---------- */
  const seats = () => [{ side: 0, help: !!Q.help }, { side: 2, robot: asStrong(Q.foe, Q.speed) }];
  /** The table behind the choosing: this one, with this one. */
  const scene = () => { const R = foe(), p = placeNow() || PLACES[0]; return { r: R, look: p.look, table: { things: p.things, drag: p.drag } }; };
  function start(long = true) {
    const R = foe(), others = PLACES.filter((p) => p.id !== last), p = placeNow() || others[Math.floor(Math.random() * others.length)];
    last = p.id; keep();
    const then = (r) => end(r, p);
    then.deed = false;
    match({ id: 'quick', rival: R, name: p.name, em: p.em, look: p.look, table: { things: p.things, drag: p.drag }, star: [null, Infinity, ''] }, { to: Q.to, tune: 0, speed: Q.speed, help: Q.help, long, then, seats: seats(), quick: true });
  }
  function end(r, p) {
    const R = r.m.rival, at = RIVALS.indexOf(R), old = saved.ribbons[R.id] || 0;
    saved[r.won ? 'wins' : 'losses'][R.id] = (saved[r.won ? 'wins' : 'losses'][R.id] || 0) + 1;
    if (r.won) { saved.ribbons[R.id] = old | BIT[Q.speed]; box.won(); }
    keep();
    lost = r.won ? 0 : lost + 1;
    const fresh = r.won && !(old & BIT[Q.speed]) && BIT[Q.speed] > old, next = r.won ? RIVALS[at + 1] : lost > 1 ? RIVALS[at - 1] : null, S = SPEEDS[Q.speed];
    const champ = r.won && !next;
    endCard(`<h2>${r.won ? (champ ? `You beat ${esc(R.name)}, the champion! 🏆` : 'You win! 🎉') : `${esc(R.name)} wins`}</h2>
      <div class="hk3-final"><span class="hk3-av">${esc(kid.avatar || '🙂')}</span><b>${r.score[0]}</b><i>:</i><b>${r.score[1]}</b>${face(R.id)}</div>
      ${fresh ? `<div class="hk3-gotrib new"><em class="hk3-rib">${S.em}</em><b>${esc(R.name)}'s ribbon!</b><small>Beaten on ${S.name}</small></div>` : ''}
      <p class="roll-sub hk3-sofar">All games: you <b>${saved.wins[R.id] || 0}</b>, ${esc(R.name)} <b>${saved.losses[R.id] || 0}</b></p>
      <div class="roll-row"><button class="roll-big ${next && r.won ? 'ghost' : ''}" data-do="again">↺ Again</button>
        ${next ? `<button class="roll-big ${r.won ? '' : 'ghost'} hk3-nextfoe" data-do="next">${face(next.id)}<span>${esc(next.name)} ➜<small>${peppers(next.id)}</small></span></button>` : ''}<button class="roll-big ghost" data-do="menu">⚡ Change</button></div>`,
    { again: () => start(false), next: () => { Q.foe = next.id; lost = 0; start(); } });
    if (fresh) box.popStars(1);
    say(`${r.won ? `You beat ${R.name}, ${r.score[0]} to ${r.score[1]}!${fresh ? ' You got a ribbon!' : ''}${next ? ` Next: ${next.name}!` : ''}` : `${['Good try!', 'Good game!', 'So close!'][r.score[0] === Q.to - 1 ? 2 : lost % 2]}${next ? ` Or play ${next.name} for a bit?` : ''}`}`);
  }

  return { render, click, start, words, scene, foe };
}
