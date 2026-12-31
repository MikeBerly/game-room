/*
 * hockey-around.js — 👥 air hockey for two to four people round one iPad that lies flat. You look straight down on the table, it
 * fills the screen, and everybody guards the goal in front of them. Two play to five goals; three or four have three lives each,
 * and the last one left wins, or the kids play together against the others (.team). A side can also be one of the eight
 * characters (as good as their peppers say: hockey-tables.js), or nobody.
 *
 *   PLACES           the tables: things for two at the far ends, all(sides) for everybody else (nothing at the sides then)
 *   aroundIt(box)    the choosing and the game, for hockey.js
 *
 * Saved: hockey.{playerId}.seats = who sits at the bottom, right, top and left of the screen:
 *   { type: 'kid', id, help } | { type: 'robot', who: 'bear' } | { type: 'wall' }; .place, the table;
 *   and .team: false = everybody for themselves, also when kids meet a character.
 */
import { MATCHES, RIVALS, PEPPERS, rivalById, asStrong } from './hockey-tables.js';
import { SURPRISES } from './hockey-things.js';
import { fromSide, clamp } from './hockey-math.js';

const POP = ['surprises', {}];
const from = (id, name, all) => { const m = MATCHES.find((q) => q.id === id); return { id, em: m.em, name: name || m.name, look: m.rival.look, things: m.table.things, drag: m.table.drag, all }; };
export const PLACES = [
  { id: 'plain', em: '🏒', name: 'Plain', look: 'toy', things: [], all: () => [] },
  from('bear2', 'Drums', () => [['bumper', { x: 0, y: 0, r: 1 }], POP]),
  from('dino1', 'Eggs', () => [['eggs', { at: [[0, 0], [0, 2.6], [0, -2.6], [1.8, 1.3], [-1.8, -1.3]] }]]),
  from('dino3', 'Volcano', () => [['volcano', {}], POP]),
  from('jelly2', 'Lollipops', () => [['spinner', { x: 0, y: 0, len: 1.5 }], POP]),
  from('penguin1', 'Ice blocks', (sides) => [...sides.map((side) => ['blocks', { side }]), POP]),
  from('alien1', 'Planet', () => [['planet', {}], POP]),
  from('alien2', 'Magic doors', () => [['portals', { a: [-3, -4.7], b: [3, 4.7] }], ['portals', { a: [3, -4.7], b: [-3, 4.7], c: ['#ff6bd6', '#5dea7a'] }], POP]),
  from('unicorn2', 'Clouds', () => [['clouds', {}], ['bumper', { x: 0, y: 0, r: 0.7, look: 'star' }], POP]),
  from('unicorn3', 'Bubble party', () => [['spinner', { x: 0, y: 0, len: 1.4, n: 2, v: 1.3, look: 'star' }], ['surprises', { every: 3.2, first: 2 }]]),
  from('bear3', 'Toy train'), from('dino2', 'Tails'), from('jelly3', 'Candy wall'), from('penguin2', 'Penguins'), from('robot2', 'Doors'),
];
export const LIVES = 3, TO = 5;
/** Which side of the table is at the bottom, right, top and left of the screen. (On a wide screen the table lies down.) */
export const sidesFor = (wide) => (wide ? [3, 0, 1, 2] : [0, 1, 2, 3]);
/** How long the table is, so that it fills this screen. */
export const longFor = (W, H) => clamp((5.8 * Math.max(W, H)) / Math.min(W, H) - 0.8, 6.6, 8.6);
/** The table for these sides: two at the far ends have the whole of it, anything else has something in the middle. */
export function tableFor(place, sides) {
  const ends = sides.length === 2 && sides.includes(0) && sides.includes(2), P = place.all || ends ? place : PLACES[0];
  return { look: P.look, ends, table: { things: ends ? P.things : P.all(sides), drag: P.drag, quick: ends ? 1 : 0.82 } };
}

const and = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const TURN = [0, -90, 180, 90]; // how a word is turned for whoever sits there on the screen
const hue = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), m = Math.max(r, g, b), d = m - Math.min(r, g, b); return !d ? -1 : (m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; };
const far = (a, b) => { const x = hue(a), y = hue(b); if (x < 0 || y < 0) return x === y ? 0 : 90; const d = Math.abs(x - y); return Math.min(d, 360 - d); };
/** Everybody's colour, but never two that look the same. */
export function colorsFor(list) {
  const out = [];
  for (const c of list) {
    const ok = (k) => out.every((o) => far(o, k) > 32);
    out.push(c && ok(c) ? c : ['#ff7a3d', '#3f8cff', '#22b573', '#8b5cf6', '#f0b400', '#ec4899'].reduce((a, k) => { const n = Math.min(400, ...out.map((o) => far(o, k)), ...list.filter((q) => q && q !== c).map((q) => far(q, k))); return n > a[0] ? [n, k] : a; }, [-1, '#ff7a3d'])[1]);
  }
  return out;
}

export function aroundIt(box) {
  const { root, $, esc, say, kid, kids, saved, keep, later, face } = box;
  const kidById = (id) => kids().find((k) => k.id === id);
  const wide = () => root.clientWidth > root.clientHeight;
  let tally = {}, tags = null, picking = null;

  /* ---------- who sits where ---------- */
  function seats() {
    let s = Array.isArray(saved.seats) && saved.seats.length === 4 ? saved.seats.map((q) => (q?.type === 'kid' ? (kidById(q.id) ? { ...q } : { type: 'wall' }) : q?.type === 'robot' ? { type: 'robot', who: q.who } : { type: 'wall' })) : null;
    if (!s) { // two at the far ends, where there is most room
      s = [0, 1, 2, 3].map(() => ({ type: 'wall' }));
      const [a, b] = wide() ? [1, 3] : [0, 2], other = kids().find((k) => k.id !== kid.id);
      s[a] = { type: 'kid', id: kid.id }; s[b] = other ? { type: 'kid', id: other.id } : { type: 'robot' };
    }
    // (nobody sits twice; and who the robot of before is)
    const there = new Set();
    for (const q of s) if (q.type === 'robot') { if (!RIVALS.some((r) => r.id === q.who) || there.has(q.who)) q.who = ['bear', ...RIVALS.map((r) => r.id)].find((id) => !there.has(id) && !s.some((o) => o !== q && o.who === id)); there.add(q.who); }
    return s;
  }
  const who = (q) => (q.type === 'kid' ? kidById(q.id) : q.type === 'robot' ? { id: `bot:${q.who}`, bot: q.who, name: rivalById(q.who).name, avatar: rivalById(q.who).em, color: '#94a3b8' } : null);
  const taken = (s = seats()) => s.map((q, i) => (q.type === 'wall' ? -1 : i)).filter((i) => i >= 0);
  const ready = () => { const s = seats(); return taken(s).length > 1 && s.some((q) => q.type === 'kid'); };
  /** Kids against somebody: do they play together? */
  const mixed = (s = seats()) => taken(s).length > 2 && s.filter((q) => q.type === 'kid').length > 1 && s.some((q) => q.type === 'robot');
  const teams = (s = seats()) => mixed(s) && saved.team !== false;
  /** Who sits here from now on. (Somebody who sat somewhere else moves.) */
  function sit(i, v) {
    const s = seats(), [type, id] = v.split(':');
    s.forEach((q, j) => { if (j !== i && ((type === 'kid' && q.type === 'kid' && q.id === id) || (type === 'bot' && q.who === id))) s[j] = { type: 'wall' }; });
    s[i] = type === 'kid' ? { type: 'kid', id, ...(s[i].id === id && s[i].help ? { help: true } : {}) } : type === 'bot' ? { type: 'robot', who: id } : { type: 'wall' };
    saved.seats = s; tally = {}; picking = null; keep();
    say(who(s[i])?.name || 'Nobody');
  }
  /** The list to choose from when a side was tapped. */
  function picker(s) {
    const q = s[picking], away = (o) => s.some((x, j) => j !== picking && o(x));
    return `<div class="hk3-pick"><p class="roll-sub">Who plays here?</p>
      <div class="hk3-chips">${kids().map((k) => `<button data-sit="kid:${esc(k.id)}" aria-pressed="${q.id === k.id}" class="${away((x) => x.id === k.id) ? 'away' : ''}"><span>${esc(k.avatar || '🙂')}</span>${esc(k.name)}</button>`).join('')}<button data-sit="wall" aria-pressed="${q.type === 'wall'}"><span>🚫</span>Nobody</button></div>
      <div class="hk3-tabs hk3-foes">${RIVALS.map((r) => `<button class="hk3-tab" data-sit="bot:${r.id}" aria-pressed="${q.who === r.id}">${face(r.id)}<b>${r.name}</b><span class="hk3-pep">${'🌶️'.repeat(PEPPERS[r.id])}</span></button>`).join('')}</div></div>`;
  }
  const placeNow = (sides) => { const ok = PLACES.filter((p) => p.all || tableFor(p, sides).ends); return { ok, place: ok.find((p) => p.id === saved.place) || null }; };
  const sidesNow = (s = seats()) => taken(s).map((i) => sidesFor(wide())[i]);

  function menu() {
    const s = seats(), { ok, place } = placeNow(sidesNow(s)), n = taken(s).length;
    return `<div class="hk3-round">
      <div class="hk3-ring${wide() ? ' wide' : ''}"><div class="hk3-mid"><span>${(place || { em: saved.place === 'any' ? '🎲' : '🏒' }).em}</span></div>${s.map((q, i) => { const p = who(q); return `<div class="hk3-seat hk3-at${i}${p ? '' : ' none'}" style="--kid:${p?.color || '#cbd5e1'}"><button data-seat="${i}" aria-label="${p ? esc(p.name) : 'Nobody'}: tap to change" aria-pressed="${picking === i}">${p?.bot ? face(p.bot) : `<span class="hk3-av">${p ? esc(p.avatar || '🙂') : '➕'}</span>`}<b>${p ? esc(p.name) : ''}</b></button>${q.type === 'kid' ? `<button class="hk3-duck" data-duck="${i}" aria-pressed="${!!q.help}" aria-label="Helper for ${esc(p.name)}">🦆</button>` : ''}</div>`; }).join('')}</div>
      ${picking != null ? picker(s) : `<div class="hk3-places"><p class="roll-sub">${n < 2 ? 'Tap the sides: who plays?' : n > 2 ? teams(s) ? `${LIVES} lives each. Get ${esc(s.filter((q) => q.type === 'robot').map((q) => who(q).name).join(' and '))} out together!` : `${LIVES} lives each. The last one left wins!` : `First to ${TO} goals wins!`} 🦆 guards a goal.</p>
        ${mixed(s) ? `<div class="hk3-speeds hk3-team" role="group" aria-label="Who with whom"><button data-team="1" aria-pressed="${teams(s)}"><span>🤝</span>Kids together</button><button data-team="0" aria-pressed="${!teams(s)}"><span>🙋</span>Everybody alone</button></div>` : ''}
        <div class="hk3-chips">${ok.map((p) => `<button data-place="${p.id}" aria-pressed="${p === place}"><span>${p.em}</span>${esc(p.name)}</button>`).join('')}<button data-place="any" aria-pressed="${!place}"><span>🎲</span>Any</button></div></div>`}</div>`;
  }
  const words = () => { const s = seats(), names = taken(s).map((i) => who(s[i]).name); return ready() ? (names.length > 2 ? `${names.length} players` : names.join(' and ')) : 'Tap the sides: who plays?'; };

  /* ---------- the game ---------- */
  function start() {
    if (!ready()) return say('Tap the sides to choose who plays!');
    const s = seats(), lying = wide(), map = sidesFor(lying), at = taken(s), sides = at.map((i) => map[i]), { ok, place } = placeNow(sides), P = place || ok[Math.floor(Math.random() * ok.length)], T = tableFor(P, sides);
    picking = null; saved.seats = s; saved.tab = 'around'; saved.place ??= 'any'; keep();
    const people = at.map((i) => who(s[i])), colors = colorsFor(people.map((p) => (p.bot ? null : p.color))), many = at.length > 2, team = teams(s), us = people.filter((p) => !p.bot);
    const st = box.st(), first = Math.floor(Math.random() * at.length);
    let over = false;
    box.play({ ev, frame, again: start, stop, nohint: true });
    root.classList.add('hk3-flat');
    st.start({
      look: T.look, table: T.table, w: 5, h: longFor(root.clientWidth, root.clientHeight), above: true, fill: true, fans: false, still: true, first,
      seats: at.map((i, n) => ({ side: sides[n], robot: s[i].type === 'robot' ? asStrong(s[i].who, saved.speed) : undefined, help: !!s[i].help })),
      speed: saved.speed, to: TO, lives: many ? LIVES : 0, teams: team, even: true,
      kits: people.map((p, n) => (p.bot ? { paddle: 'classic', pic: p.avatar, color: colors[n] } : { ...box.kitOf(p), color: colors[n] })),
      puck: saved.kit.puck, party: saved.kit.party, emblem: P.em,
    });
    st.sim.wait = 2;
    tags = document.createElement('div');
    tags.className = 'hk3-tags';
    tags.innerHTML = people.map((p, n) => `<div class="hk3-tag who" data-n="${n}"><i>${esc(p.avatar || '🙂')}</i></div><div class="hk3-tag sum" data-n="${n}"></div><div class="hk3-cry" data-n="${n}"></div>`).join('');
    root.insertBefore(tags, $('hud'));
    let shape = '';
    /** Every name and number sits on the rail beside its goal, turned to whoever plays there. */
    function lay() {
      if (shape === `${st.shape}|${st.o.turn}`) return;
      shape = `${st.shape}|${st.o.turn}`;
      const { w, h } = st.sim, seat = (side) => sidesFor(!!st.o.turn).indexOf(side), unit = Math.hypot(...[0, 1].map((k) => st.spot(1, 0)[k] - st.spot(0, 0)[k]));
      tags.style.setProperty('--u', `${unit}px`);
      st.sim.players.forEach((p, n) => {
        const a = TURN[seat(p.side)], g = p.goal.g0 + 0.95;
        for (const [cls, u, d] of [['.who', -g, -0.31], ['.sum', g, -0.31], ['.hk3-cry', 0, (p.side % 2 ? w : h) * 0.56]]) {
          const q = fromSide(p.side, u, d, w, h), [x, y] = st.spot(q.x, q.y);
          tags.querySelector(`${cls}[data-n="${n}"]`).style.setProperty('--at', `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${a}deg)`);
        }
      });
    }
    const sums = () => st.sim.players.forEach((p, n) => { const el = tags.querySelector(`.sum[data-n="${n}"]`), t = many ? (p.out ? '💤' : '❤️'.repeat(st.sim.left[n])) : String(st.sim.score[n]); if (el.textContent !== t) { el.textContent = t; el.animate?.([{ scale: 1.6 }, { scale: 1 }], { duration: 400, easing: 'ease-out' }); } });
    /** Words for one player, turned to them. */
    function cry(n, html, ms = 1200) {
      const el = tags?.querySelector(`.hk3-cry[data-n="${n}"]`);
      if (!el) return;
      el.classList.remove('on'); void el.offsetWidth;
      el.innerHTML = html; el.classList.add('on');
      clearTimeout(el.off); el.off = setTimeout(() => el.classList.remove('on'), ms);
    }
    function ev(name, d) {
      if (over) return;
      if (name === 'goal') {
        sums();
        const o = d.own.i, b = d.by?.i, me = people[o], by = people[b];
        if (d.done) return finish();
        if (many) { cry(o, me && d.own.out ? '<small>Out!</small><b>💤</b>' : `<small>Oh no!</small><b>${'❤️'.repeat(st.sim.left[o])}</b>`); if (by && b !== o) cry(b, '<small>Goal!</small>'); say(d.own.out ? `${me.name} is out!` : `${me.name} has ${st.sim.left[o]} ${st.sim.left[o] === 1 ? 'life' : 'lives'} left.`); }
        else if (by) { cry(b, `<small>${d.n > 1 ? 'Double goal!' : 'Goal!'}</small><b>${st.sim.score[b]}</b>`); say(`Goal for ${by.name}!${st.sim.score[b] === TO - 1 ? ' One more to win!' : ''}`); }
      } else if (name === 'gift') cry(d.q.i, `<b>${SURPRISES[d.kind].em}</b>`, 900);
      else if (name === 'late') say('The goals are getting bigger!');
    }
    function finish() {
      over = true;
      const w = st.sim.winner, p = people[w], all = team && p && !p.bot, best = all ? us : p ? [p] : [];
      const name = and(best.map((q) => q.name)), wins = best.length > 1 ? 'win' : 'wins';
      for (const q of best) tally[q.id] = (tally[q.id] || 0) + 1;
      if (best.some((q) => q.id === kid.id)) box.won();
      people.forEach((q, n) => (best.includes(q) ? cry(n, '<small>You win!</small><b>🏆</b>', 4200) : !q.bot && cry(n, '<small>Good game!</small>', 3200)));
      say(p ? `${name} ${wins}!` : 'Good game!');
      const own = st.sim.players[w], c = own ? fromSide(own.side, 0, 2, st.sim.w, st.sim.h) : { x: 0, y: 0 };
      for (let i = 0; i < 3; i++) later(() => st.fx.party(saved.kit.party || 'confetti', { x: c.x, y: c.y, nx: 0, ny: 0.4 }, { k: 1, w: 2.6, boom: () => st.play('pop', 0, 0.03) }), 300 + i * 700);
      later(() => { if (box.mode()?.ev === ev) st.play('win'); }, 500);
      later(() => {
        if (box.mode()?.ev !== ev) return;
        box.endCard(`<h2>${p ? `${esc(best.map((q) => q.avatar || '').join(''))} ${esc(name)} ${wins}! 🏆` : 'Good game!'}</h2><div class="hk3-tally">${people.map((q) => `<div style="--kid:${q.color}">${q.bot ? face(q.bot) : `<span class="hk3-av">${esc(q.avatar || '🙂')}</span>`}<b>${tally[q.id] || 0}</b></div>`).join('')}</div><p class="roll-sub">Games won</p>
          <div class="roll-row"><button class="roll-big" data-do="again">↺ Once more</button><button class="roll-big ghost" data-do="menu">👥 Change players</button></div>`, { again: start });
      }, 3300);
    }
    function frame() { if (tags) lay(); }
    function stop() { tags?.remove(); tags = null; root.classList.remove('hk3-flat'); }
    sums();
    cry(first, '<small>You start!</small><b>🏒</b>', 1700);
    say(team ? `${and(us.map((p) => p.name))} together! Get ${and(people.filter((p) => p.bot).map((p) => p.name))} out!` : many ? `Everybody guards their own goal. ${people[first].name} starts!` : `${people.map((p) => p.name).join(' and ')}! ${people[first].name} starts!`);
  }

  return {
    menu, words, ready, start,
    click(b) {
      const q = b.dataset;
      if (q.seat) { picking = picking === +q.seat ? null : +q.seat; box.renderMenu(); if (picking != null) say('Who plays here?'); return true; }
      if (q.sit) { sit(picking, q.sit); box.renderMenu(); return true; }
      if (q.team) { saved.team = q.team === '1'; keep(); box.renderMenu(); say(saved.team ? 'The kids play together!' : 'Everybody for themselves!'); return true; }
      if (q.duck) { const s = seats(), i = +q.duck; s[i].help = !s[i].help; saved.seats = s; keep(); box.renderMenu(); say(s[i].help ? `A duck guards ${who(s[i]).name}'s goal.` : 'No duck.'); return true; }
      if (q.place) { saved.place = q.place; keep(); box.renderMenu(); say(q.place === 'any' ? 'Any table!' : PLACES.find((p) => p.id === q.place).name); return true; }
      return false;
    },
  };
}
