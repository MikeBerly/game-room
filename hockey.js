/*
 * hockey.js — 🏒 Air hockey: its first screen, the matches you play alone, the things you can earn, and the saving.
 *
 *   matches     eight to play against, three tables each (hockey-tables.js). Three stars a table: win, do its special thing,
 *               let in no more than two. Winning on Zoom gives a crown. Everything is open from the start.
 *   streak      how many matches can you win in a row? With a family board
 *   quick       one game against whoever you like, on any table (hockey-quick.js)
 *   numbers     number shoot (hockey-numbers.js)          tricks   trick shots (hockey-tricks.js)
 *   around      two to four people round one iPad (hockey-around.js)
 *
 * The match itself is moved and drawn by hockey-play.js (hockey-flat.js draws it on a device without 3D).
 *
 * Saved (device): hockey.{playerId} = { seats, speed: 'slow' | 'fast' | 'zoom', help, stars: { bear1: 1 win + 2 special + 4 few }, crowns: { bear1: 1 },
 *   kit: { puck, paddle, party }, ease: { slow, fast } (how kind the others are to this player), streak: { slow, fast, zoom },
 *   num: { level: stars }, trick: { id: stars }, table, tab,
 *   quick, wins, losses, ribbons: hockey-quick.js }. Shared record `hockeystreak`: { [playerId]: { slow, fast, zoom } }.
 */
import { Arena } from './hockey-play.js';
import { SPEEDS } from './hockey-sim.js';
import { SURPRISES } from './hockey-things.js';
import { RIVALS, MATCHES, LET_IN, matchById, rivalById, seatsFor, tuneOf } from './hockey-tables.js';
import { KITS, kitById, newKits, nextKit, kitOf as paddleOf } from './hockey-kit.js';
import { numberShoot, NUMBERS } from './hockey-numbers.js';
import { trickShots, TRICKS } from './hockey-tricks.js';
import { aroundIt } from './hockey-around.js';
import { quickMatch } from './hockey-quick.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (l) => l[Math.floor(Math.random() * l.length)];
const PLACE = ['🥇', '🥈', '🥉'];
const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
export const starsOf = (s) => ['stars', 'num', 'trick'].reduce((a, k) => a + Object.values(s?.[k] || {}).reduce((q, v) => q + (k === 'stars' ? bits(v) : v), 0), Object.keys(s?.crowns || {}).length);

/* ---------- colours ---------- */
const hue = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), m = Math.max(r, g, b), d = m - Math.min(r, g, b); return !d ? -1 : (m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; };
/** A colour for the other one that nobody can mix up with yours. */
export function otherColor(mine, list = ['#ff7a3d', '#3f8cff', '#8b5cf6', '#22b573']) {
  const far = (a, b) => { const x = hue(a), y = hue(b); if (x < 0 || y < 0) return 180; const d = Math.abs(x - y) % 360; return Math.min(d, 360 - d); };
  return list.find((c) => far(c, mine) > 55) || list.reduce((a, c) => (far(c, mine) > far(a, mine) ? c : a), list[0]);
}

export function hockeyGame(k) {
  const { app, say, esc, kids, device, onCleanup, soloShell, live = null, getAudio = () => null, others = () => [], won = () => {}, hero = null, playHref = () => '#', togetherHref = () => null } = k;

  return function hockey(kid) {
    const KEY = `hockey.${kid.id}`;
    const saved = { stars: {}, crowns: {}, kit: {}, ease: {}, streak: {}, num: {}, trick: {}, ...(device.get(KEY) || {}) };
    if (!SPEEDS[saved.speed]) saved.speed = 'slow';
    const keep = () => device.set(KEY, { ...(device.get(KEY) || {}), ...saved });
    const total = () => starsOf(saved);
    const helpOn = () => saved.speed !== 'zoom' && (saved.help ?? saved.speed === 'slow');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    app.innerHTML = soloShell(kid, '🏒 Air hockey', `<div class="roll hk3">
      <div class="hk3-pad" data-r="pad"></div>
      <div class="hk3-hud hidden" data-r="hud">
        <button class="roll-round hk3-stop" data-r="stop" aria-label="Pause">☰</button>
        <div class="hk3-score" data-r="score"></div>
        <div class="hk3-side" data-r="side"></div>
      </div>
      <div class="hk3-shout" data-r="shout" aria-live="polite"></div>
      <div class="hk3-hand hidden" data-r="hand">👆</div>
      <button class="hk3-skip hidden" data-r="skip">⏭</button>
      <div class="hk3-more" data-r="more"></div>
      <div class="roll-screen" data-r="menuScreen">
        <div class="roll-panel r3-panel hk3-panel">
          <a class="roll-round roll-back" href="${playHref(kid)}" aria-label="Back">‹</a>
          <h2>Air Hockey</h2>
          <div class="hk3-total" data-r="total"></div>
          <div class="hk3-top">
            <button class="roll-mine" data-r="mine"></button>
            <div class="hk3-gos"><button class="roll-go" data-r="go"></button><button class="roll-go hk3-quickgo" data-r="quickgo"></button></div>
            <div class="hk3-how"><div class="hk3-speeds" data-r="speeds" role="group" aria-label="How fast"></div><button class="hk3-help" data-r="help"></button></div>
          </div>
          <div class="hk3-tabs" data-r="tabs"></div>
          <div data-r="body"></div>
        </div>
      </div>
      <div class="roll-screen hidden" data-r="quickScreen">
        <div class="roll-panel r3-panel hk3-panel">
          <button class="roll-round roll-back" data-r="quickBack" aria-label="Back">‹</button>
          <h2>Quick match</h2>
          <div data-r="quick"></div>
        </div>
      </div>
      <div class="roll-screen hidden" data-r="kitScreen">
        <div class="roll-panel r3-panel">
          <button class="roll-round roll-back" data-r="kitBack" aria-label="Done">‹</button>
          <h2>My things</h2>
          <div data-r="kit"></div>
          <div class="roll-row"><button class="roll-big" data-r="kitDone">Done ✓</button></div>
        </div>
      </div>
      <div class="roll-screen hidden" data-r="endScreen"><div class="roll-panel" data-r="end"></div></div>
      <div class="roll-screen hidden" data-r="stopScreen"><div class="roll-panel hk3-stopped"><h2>Pause</h2>
        <div class="roll-row"><button class="roll-big hk3-go" data-do="on">▶ Keep playing</button><button class="roll-big ghost" data-do="again">↺ Start again</button><button class="roll-big ghost" data-do="menu">☰ Menu</button></div></div></div>
    </div>`);
    const root = app.querySelector('.hk3'), $ = (n) => root.querySelector(`[data-r="${n}"]`), show = (n, on) => $(n).classList.toggle('hidden', !on);
    const put = (el, t) => { if (el && el.textContent !== String(t)) el.textContent = t; };

    let ac = null;
    const audio = () => { try { ac = getAudio(); } catch {} };
    let st = null, state = 'menu', mode = null, raf = 0, last = performance.now(), timers = [];
    const later = (fn, ms) => { const t = setTimeout(() => { timers = timers.filter((q) => q !== t); if (root.isConnected) fn(); }, ms); timers.push(t); return t; };
    const quiet = () => { timers.forEach(clearTimeout); timers = []; };
    /** The table on the screen, made the first time it's needed. */
    function stage() {
      if (!st) { st = new Arena(root, { audio: () => ac, calm }); st.touch($('pad')); }
      return st;
    }

    /* ---------- what a player plays with ---------- */
    const kitOf = (p) => paddleOf(p, p.id === kid.id ? saved.kit : device.get(`hockey.${p.id}`)?.kit, hero);
    const face = (id) => `<span class="hk3-face hk3-${id}"></span>`;

    /* ---------- the first screen ---------- */
    const MODES = [['around', '👥', '2 to 4 players', 'Round one iPad'], ['streak', '🔥', 'Streak', ''], ['num', '🔢', 'Numbers', ''], ['trick', '🎯', 'Trick shots', '']];
    let tab = RIVALS.some((r) => r.id === saved.tab) || MODES.some(([id]) => id === saved.tab) ? saved.tab : 'bear';
    const sumOf = (list, from) => list.reduce((a, q) => a + (from[q.id] || 0), 0);
    const starRow = (n, crown) => `<span class="roll-finds">${[1, 2, 4].map((b) => `<i class="${n & b ? '' : 'roll-dim'}">⭐</i>`).join('')}${crown ? '<i>👑</i>' : ''}</span>`;
    /** The next match worth playing: one not won yet, from the one they are looking at on; then one with stars left. */
    function upNext() {
      const at = MATCHES.findIndex((m) => m.rival.id === tab), order = [...MATCHES.slice(at), ...MATCHES.slice(0, at)];
      return order.find((m) => !(saved.stars[m.id] & 1)) || order.find((m) => bits(saved.stars[m.id] || 0) < 3) || (saved.speed === 'zoom' && order.find((m) => !saved.crowns[m.id])) || order[0];
    }
    function renderMenu() {
      const s = SPEEDS[saved.speed], on = helpOn(), next = nextKit(total()), m = upNext(), R = rivalById(tab), isR = RIVALS.some((r) => r.id === tab);
      $('total').innerHTML = `⭐ ${total()}`;
      const G = isR ? { em: face(m.rival.id), go: '▶ Play', name: `${m.rival.name} · ${m.name}` } : tab === 'streak' ? { em: '🔥', go: '▶ Start', name: 'How many can you win?' } : tab === 'num' ? { em: '🔢', go: '▶ Play', name: numbers.next().name } : tab === 'trick' ? { em: '🎯', go: '▶ Play', name: tricks.next().name } : { em: '👥', go: '▶ Play', name: around.words() };
      $('go').innerHTML = `<span>${G.em}</span><span><b>${G.go}</b><small>${esc(G.name)}</small></span>`;
      $('quickgo').innerHTML = `<span>⚡</span><span><b>Quick match</b><small>${esc(saved.wins && Object.keys({ ...saved.wins, ...saved.losses }).length ? quick.words() : 'Pick who you play!')}</small></span>`;
      $('go').disabled = tab === 'around' && !around.ready();
      $('mine').innerHTML = `${pics(['puck', saved.kit.puck], ['paddle', saved.kit.paddle])}<span><b>My things</b><small>${next ? `${KINDS[next.kind].one} in ${next.at - total()} ⭐` : 'You have them all!'}</small></span>`;
      $('speeds').innerHTML = Object.values(SPEEDS).map((q) => `<button data-speed="${q.id}" aria-pressed="${q.id === s.id}"><span>${q.em}</span>${q.name}</button>`).join('');
      $('help').innerHTML = `<span>🦆</span><span>${on ? 'Helper is on' : 'Helper is off'}</span>`;
      $('help').setAttribute('aria-pressed', on);
      $('help').classList.toggle('hk3-gone', saved.speed === 'zoom' || tab === 'num' || tab === 'trick' || tab === 'around');
      $('speeds').classList.toggle('hk3-gone', tab === 'num' || tab === 'trick');
      $('tabs').innerHTML = RIVALS.map((r) => { const n = r.rounds.reduce((a, _, i) => a + bits(saved.stars[r.id + (i + 1)] || 0), 0), c = r.rounds.every((_, i) => saved.crowns[r.id + (i + 1)]); return `<button class="hk3-tab" aria-pressed="${r.id === tab}" data-tab="${r.id}">${face(r.id)}<b>${r.name}</b><small>${c ? '👑' : n === 9 ? '✅' : `⭐ ${n}/9`}</small></button>`; }).join('')
        + MODES.map(([id, em, name, small]) => `<button class="hk3-tab hk3-mode" aria-pressed="${id === tab}" data-tab="${id}"><span>${em}</span><b>${name}</b><small>${id === 'streak' ? (saved.streak[s.id] ? `Best ${saved.streak[s.id]}` : 'New') : id === 'num' ? `⭐ ${sumOf(NUMBERS, saved.num)}/${NUMBERS.length * 3}` : id === 'trick' ? `⭐ ${sumOf(TRICKS, saved.trick)}/${TRICKS.length * 3}` : small}</small></button>`).join('');
      if (isR) {
        $('body').innerHTML = `<div class="r3-cards">${R.rounds.map((q, i) => {
          const id = R.id + (i + 1), n = saved.stars[id] || 0;
          return `<button class="r3-card hk3-card" data-m="${id}" aria-label="${esc(R.name)}: ${esc(q.name)}"><span class="r3-pic hk3-table" style="${tablePic(id)}">${saved.crowns[id] ? '<em>👑</em>' : ''}</span>
            <span class="r3-name"><b>${i + 1}</b> ${esc(q.name)}</span>${starRow(n)}<span class="hk3-deed">${q.em} ${esc(q.star[2])}</span></button>`;
        }).join('')}</div>`;
      } else if (tab === 'streak') $('body').innerHTML = streakBody();
      else if (tab === 'num') $('body').innerHTML = numbers.menu();
      else if (tab === 'trick') $('body').innerHTML = tricks.menu();
      else $('body').innerHTML = around.menu();
    }
    const quickOpen = () => !$('quickScreen').classList.contains('hidden');
    /** Behind the first screen: two robots play on the table they are looking at. */
    function behind() {
      if (state !== 'menu') return;
      try { stage(); } catch (e) { return console.warn('No 3D here', e); }
      const Q = quickOpen() ? quick.scene() : null, r = Q?.r || RIVALS.find((q) => q.id === tab) || RIVALS[(new Date().getDate() + tab.length) % 8], m = matchById(r.id + (1 + (new Date().getHours() % 3))), foe = otherColor(kid.color || '#8b5cf6');
      st.start({ look: Q?.look || r.look, table: (Q || m).table, seats: [{ side: 0, robot: { react: 0.2, v: 14, acc: 90, power: 10, miss: 0.6 } }, { side: 2, robot: r.style }], speed: 'fast', to: 99, tune: 0, kits: [kitOf(kid), { color: foe }], puck: saved.kit.puck, who: r.id, emblem: r.em, fans: false });
      st.preview();
    }
    let behindT = 0;
    const soonBehind = () => { clearTimeout(behindT); behindT = setTimeout(() => root.isConnected && behind(), 80); }; // (the screen first: building a table takes a moment)
    function toMenu() {
      const back = !!mode?.quick; // (from a quick match: back to choosing the next one)
      quiet();
      mode?.stop?.();
      mode = null; state = 'menu';
      for (const n of ['hud', 'endScreen', 'stopScreen', 'kitScreen', 'hand', 'skip']) show(n, false);
      $('more').innerHTML = ''; $('shout').className = 'hk3-shout';
      toScreen(back);
    }
    /** The first screen, or where a quick match is chosen. */
    function toScreen(q) {
      (q ? quick.render : renderMenu)();
      show('menuScreen', !q); show('quickScreen', q);
      soonBehind();
    }

    /* ---------- playing ---------- */
    /** Everything out of the way: a match begins. m: { ev(name, data), frame(dt), again(), stop() } */
    function play(m, hud = true) {
      quiet();
      mode?.stop?.();
      mode = m; state = 'play';
      for (const n of ['menuScreen', 'quickScreen', 'endScreen', 'stopScreen', 'kitScreen', 'skip', 'hand']) show(n, false);
      $('more').innerHTML = ''; $('side').innerHTML = ''; $('score').innerHTML = '';
      show('hud', hud);
      idle = 0;
    }
    let idle = 0, stood = 0;
    /** Nobody has moved the paddle yet: a hand shows how. */
    function hint(dt) {
      const p = st?.sim?.players[0], busy = st && st.t - (st.busy ?? -99) < 0.3;
      idle = busy || !p || p.robot || state !== 'play' || st.mode !== 'home' || mode?.nohint ? 0 : idle + dt;
      const on = idle > (st?.busy == null || st.busy < st.t - 20 ? 1.6 : 9);
      show('hand', on);
      if (on) { const [x, y] = st.spot(p.x + Math.sin(st.t * 2.6) * 1.5, p.y - 0.35, 0.4); $('hand').style.transform = `translate(${x - 22}px, ${y - 6}px)`; }
    }
    /** Big words in the middle for a moment. */
    let shouted = 0;
    function shout(html, cls = '', ms = 1100) {
      const el = $('shout');
      el.className = 'hk3-shout';
      void el.offsetWidth; // (so the same words can jump up again)
      el.innerHTML = html; el.className = `hk3-shout on ${cls}`;
      clearTimeout(shouted);
      shouted = setTimeout(() => { el.className = 'hk3-shout'; }, ms);
    }
    const dots = (n, to) => Array.from({ length: to }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
    /** The score: them above, you below, with a dot for every goal it takes to win. */
    function scoreCard(foe, to, color) {
      const [a, b] = [st.sim.score[0], st.sim.score[1] || 0];
      $('score').innerHTML = `<div class="hk3-one foe" style="--kid:${color}">${foe}<b>${b}</b><span class="hk3-dots${to > 5 ? ' many' : ''}">${dots(b, to)}</span></div><div class="hk3-one me" style="--kid:${kid.color || '#8b5cf6'}"><span class="hk3-av">${esc(kid.avatar || '🙂')}</span><b>${a}</b><span class="hk3-dots${to > 5 ? ' many' : ''}">${dots(a, to)}</span></div>`;
    }
    const popScore = (who) => $('score').querySelector(who === 0 ? '.me' : '.foe')?.animate?.([{ transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });

    /** One match against somebody. then(result) comes after the replay and the party: { won, score, bits, m } */
    function match(m, { to = m.to || 5, tune, speed = saved.speed, help = helpOn(), long = true, tag = '', first, then, seats = null, quick: isQuick = false }) {
      stage();
      const foe = otherColor(kid.color || '#8b5cf6', m.rival.colors), R = m.rival;
      let done = false, got = false, gifts = [];
      const [deed, need, words] = m.star;
      const side = () => {
        const n = Math.min(need, st.sim.deeds[deed] || 0), t = st.sim.t;
        const pills = gifts.filter((g) => g.till > t).map((g) => `<span class="hk3-gift" style="--left:${Math.round(((g.till - t) / g.all) * 100)}%">${SURPRISES[g.kind].em}</span>`).join('');
        const html = `${tag}${then.deed === false ? '' : `<div class="hk3-want${got ? ' got' : ''}"><span>${got ? '⭐' : m.em}</span><b>${got ? 'Yes!' : `${n}/${need}`}</b><small>${esc(words)}</small></div>`}${pills}`;
        if (html !== side.was) $('side').innerHTML = side.was = html;
      };
      const start = () => {
        done = got = false; gifts = []; side.was = '';
        play({ again: () => { long = false; start(); }, ev, frame: () => { if (state === 'play') side(); }, stop() {}, quick: isQuick });
        st.start({ look: m.look || R.look, table: m.table, seats: seats || seatsFor(m, { help }), even: isQuick, speed, to, tune, first, kits: [kitOf(kid), { color: foe }, { color: foe }], puck: saved.kit.puck, party: saved.kit.party, who: R.id, emblem: R.em });
        scoreCard(face(R.id), to, foe);
        st.intro(long);
        show('skip', st.mode === 'folk');
        say(long ? `${isQuick ? `${m.name}. ` : ''}${R.hello}${then.deed === false ? '' : ` ${m.name}. For an extra star: ${words.toLowerCase()}.`}` : pick(['Ready?', 'Here we go!', `${R.name} is ready!`]));
      };
      function ev(name, d) {
        if (name === 'goal') {
          const S = st.sim, me = d.by?.i === 0, a = S.score[0], b = S.score[1] || 0;
          scoreCard(face(R.id), to, foe); popScore(me ? 0 : 1);
          if (d.done) return over(S.winner === 0);
          if (me) { shout(`<small>${d.n > 1 ? 'Double goal!' : d.p.hot > S.t ? 'Fire goal!' : d.p.through ? 'Magic goal!' : d.p.banks ? 'Bank shot!' : 'Goal!'}</small><b>${a}</b>`, 'me'); say(`${d.n > 1 ? 'Double goal! ' : 'Goal! '}${a}!${a === to - 1 ? ' One more to win!' : ''}`); }
          else if (d.by) { shout(`${face(R.id)}<b>${b}</b>`, 'foe', 900); say(b === to - 1 && a < b ? `Watch out! ${R.name} needs one more.` : d.oops ? 'Oops!' : pick([`${R.name} scores.`, `One for ${R.name}.`, 'Nearly had it!'])); }
        } else if (name === 'gift') {
          const G = SURPRISES[d.kind], mine = d.q.i === 0, all = { big: 11, wall: 14, fire: 20, ice: 2.6, wide: 12 }[d.kind];
          if (all && mine) { gifts = gifts.filter((g) => g.kind !== d.kind); gifts.push({ kind: d.kind, till: st.sim.t + all, all }); }
          if (mine) { shout(`<span>${G.em}</span><small>${d.kind === 'gold' ? 'Golden puck!' : G.name}</small>`, 'gift'); say(G.name); }
        } else if (name === 'fire') gifts = gifts.filter((g) => g.kind !== 'fire');
        else if (name === 'late') { shout('<small>Bigger goals!</small>', 'gift', 1500); say('The goals are getting bigger!'); }
        else if (name === 'phase') { shout(`<small>${esc(d.name)}</small>`, 'gift', 1500); say(d.name); }
        if (!got && !done && then.deed !== false && (st.sim.deeds[deed] || 0) >= need) { got = true; st.play('star', 1); shout('<span>⭐</span>', 'gift', 900); if (name !== 'goal') say('You got the extra star!'); }
      }
      function over(w) {
        done = true; state = 'over';
        got ||= (st.sim.deeds[deed] || 0) >= need;
        const S = st.sim, out = { m, won: w, score: [S.score[0], S.score[1] || 0], let: S.players[0].let, bits: (w ? 1 : 0) | (got ? 2 : 0) | (w && S.players[0].let <= LET_IN ? 4 : 0) };
        shout(w ? '<small>You win!</small><b>🏆</b>' : `${face(R.id)}<small>${R.name} wins</small>`, w ? 'me' : 'foe', 1500);
        say(w ? pick(['You win!', 'Yes! You did it!', 'You win! Hooray!']) : pick(['So close!', `${R.name} wins this one.`]));
        const end = () => { show('skip', false); if (!st.sim || mode?.ev !== ev) return; st.end(w); show('hud', false); st.play(w ? 'win' : 'lose'); later(() => then(out), w ? 1500 : 1300); };
        later(() => {
          if (mode?.ev !== ev) return;
          if (!w || calm) return end();
          show('hud', false); show('skip', true);
          shout('<small>⏪ Watch again!</small>', 'gift', 1400);
          st.replay(1.7, end);
        }, w ? 1250 : 1100);
      }
      start();
    }

    /* ---------- matches ---------- */
    const mineEase = () => saved.ease[saved.speed] || 0;
    /** They get a little kinder when this player loses, and a little better when it was easy. */
    function tuneTo({ won: w, score: [a, b] }) {
      if (saved.speed === 'zoom') return;
      saved.ease[saved.speed] = clamp(mineEase() + (w ? (a - b >= 3 ? -0.1 : 0) : 0.12), -0.5, 0.8);
    }
    let lost = 0;
    function startMatch(id, long = true) {
      const m = matchById(id);
      tab = saved.tab = m.rival.id; keep();
      match(m, { tune: tuneOf(m, saved.speed, mineEase()), long, then: (r) => endMatch(r) });
    }
    function endMatch(r) {
      const { m } = r, was = total(), old = saved.stars[m.id] || 0, crown = r.won && saved.speed === 'zoom', newCrown = crown && !saved.crowns[m.id];
      saved.stars[m.id] = old | r.bits;
      if (crown) saved.crowns[m.id] = 1;
      tuneTo(r); keep();
      lost = r.won ? 0 : lost + 1;
      if (r.won) won();
      const fresh = r.bits & ~old, gifts = newKits(was, total()), next = MATCHES[(MATCHES.indexOf(m) + 1) % MATCHES.length], all = m.rival.rounds.every((_, i) => saved.stars[m.rival.id + (i + 1)] & 1) && (fresh & 1);
      const words = ['You win', m.star[2], `Let in ${LET_IN} or fewer`];
      const lessHard = !r.won && lost > 1 && saved.speed !== 'slow' ? '<button class="roll-big ghost" data-do="slower">🐢 Slower</button>' : !r.won && lost > 1 && !helpOn() ? '<button class="roll-big ghost" data-do="helper">🦆 Helper on</button>' : '';
      endCard(`<h2>${r.won ? (all ? `You beat ${esc(m.rival.name)}! 🏆` : 'You win! 🎉') : `${esc(m.rival.name)} wins`}</h2>
        <div class="hk3-final"><span class="hk3-av">${esc(kid.avatar || '🙂')}</span><b>${r.score[0]}</b><i>:</i><b>${r.score[1]}</b>${face(m.rival.id)}</div>
        <ul class="hk3-stars">${[1, 2, 4].map((b, i) => `<li class="${(saved.stars[m.id] & b) ? 'on' : ''}${fresh & b ? ' new' : ''}"><span>⭐</span>${esc(words[i])}</li>`).join('')}${crown ? `<li class="on${newCrown ? ' new' : ''}"><span>👑</span>Won on Zoom</li>` : ''}</ul>
        ${giftHtml(gifts)}
        <div class="roll-row">${lessHard}<button class="roll-big ${r.won ? 'ghost' : ''}" data-do="again">↺ Again</button>
          <button class="roll-big ${r.won ? 'r3-next' : 'ghost'}" data-do="next">${r.won ? `<span class="r3-pic" style="${tablePic(next.id)}"></span><span>Next ➜<small>${esc(next.rival.name)} · ${esc(next.name)}</small></span>` : 'Next ➜'}</button><button class="roll-big ghost" data-do="menu">☰</button></div>`,
      { next: () => startMatch(next.id, next.rival !== m.rival), again: () => startMatch(m.id, false), slower: () => { saved.speed = saved.speed === 'zoom' ? 'fast' : 'slow'; startMatch(m.id, false); }, helper: () => { saved.help = true; startMatch(m.id, false); } });
      const n = bits(fresh) + (newCrown ? 1 : 0);
      popStars(n);
      say(`${r.won ? `You win, ${r.score[0]} to ${r.score[1]}!` : `${pick(['Good try!', 'Good game!', 'Nice playing!'])}`}${n ? ` ${n} new ${n > 1 ? 'stars' : 'star'}!` : ''}${newCrown ? ' And a crown!' : ''}${gifts.length ? ` You got something new: ${gifts.map((g) => g.name).join(' and ')}!` : ''}`);
    }
    /** What new stars have brought: put it on right away. */
    const giftHtml = (gifts) => (gifts.length ? `<div class="hk3-new">${gifts.slice(-3).map((g) => `<button data-wear="${g.kind}:${g.id}">${g.kind === 'party' ? `<span class="hk3-em">${g.em}</span>` : `<span class="hk3-kit" style="${kitPic(g.kind, g.id)}"></span>`}<span><b>New! ${esc(g.name)}</b><small>Tap to use it</small></span></button>`).join('')}</div>` : (() => { const q = nextKit(total()); return q ? `<div class="hk3-soon"><span>${KINDS[q.kind].one}</span><i><u style="width:${Math.round(100 * progress(q))}%"></u></i><b>${q.at - total()} ⭐</b></div>` : ''; })());
    const progress = (q) => { const below = Object.values(KITS).flat().map((x) => x.at).filter((n) => n <= total()), from = Math.max(0, ...below); return clamp((total() - from) / (q.at - from || 1), 0.04, 1); };
    const popStars = (n) => { for (let i = 0; i < n; i++) later(() => st?.play('star', Math.min(2, i), 0), 350 + i * 330); };
    let endDo = {};
    function endCard(html, actions) {
      endDo = actions; state = 'over';
      $('end').innerHTML = html;
      show('hud', false); show('endScreen', true);
      $('end').querySelectorAll('.new').forEach((el, i) => el.style.setProperty('--d', `${0.25 + i * 0.33}s`));
    }

    /* ---------- the winning streak ---------- */
    let board = {}, stopBoard = null;
    if (live?.shared) stopBoard = live.watch('hockeystreak', (r) => { board = r || {}; if (state === 'menu' && tab === 'streak') renderMenu(); }, () => {});
    onCleanup(() => stopBoard?.());
    const streakRows = (speed) => [kid, ...others(kid)].map((p) => ({ p, n: Math.max(p.id === kid.id ? saved.streak[speed] || 0 : device.get(`hockey.${p.id}`)?.streak?.[speed] || 0, +board[p.id]?.[speed] || 0) })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n);
    const rowsHtml = (rows) => (rows.length ? `<ol class="r3-rows">${rows.slice(0, 5).map((r, i) => `<li${r.p.id === kid.id ? ' class="me"' : ''}><span>${PLACE[i] || i + 1}</span><span>${esc(r.p.avatar || '')} ${r.p.id === kid.id ? 'You' : esc(r.p.name)}</span><b>🔥 ${r.n}</b></li>`).join('')}</ol>` : '<p class="roll-sub">Nobody yet. Be the first!</p>');
    const streakBody = () => { const s = SPEEDS[saved.speed]; return `<div class="hk3-two"><div class="hk3-about"><div class="hk3-bigem">🔥</div><p>Win a match, then the next, then the next! Each one is first to 3 goals, and each one is a bit harder.</p><p>How far can you go?</p></div><div class="r3-board"><b>${s.em} Best on ${s.name}</b>${rowsHtml(streakRows(s.id))}</div></div>`; };
    function startStreak() {
      tab = saved.tab = 'streak'; keep();
      let n = 0, before = '';
      const speed = saved.speed, best = saved.streak[speed] || 0;
      const one = () => {
        const near = MATCHES.filter((q) => q.rival.id !== before && Math.abs(RIVALS.indexOf(q.rival) - Math.min(7, n * 0.9)) < 2.2 && q.id !== 'dragon3'), m = pick(near);
        before = m.rival.id;
        const then = (r) => (r.won ? up(r) : stop(r));
        then.deed = false;
        match(m, { to: 3, speed, tune: clamp((speed === 'zoom' ? 0.3 : 0.75) + (m.ease || 0) * 0.4 - n * 0.13, -1, 1), long: n === 0, tag: `<div class="hk3-want hk3-hot"><span>🔥</span><b>${n}</b><small>in a row</small></div>`, then });
        if (n) say(`${n} in a row! Next: ${m.rival.name}!`);
      };
      const up = () => {
        n++; won();
        if (n > (saved.streak[speed] || 0)) { saved.streak[speed] = n; keep(); live?.shared && live.update('hockeystreak', { [kid.id]: { [speed]: n } }).catch(() => {}); }
        shout(`<span>🔥</span><b>${n}</b>`, 'me', 1500);
        st.play('crown');
        later(one, 1600);
      };
      const stop = () => {
        const rec = n > best, rows = streakRows(speed), ahead = rows.filter((r) => r.n > n && r.p.id !== kid.id).at(-1);
        endCard(`<h2>${rec && best ? 'Your best streak ever! 🏆' : n ? 'What a streak! 🔥' : 'Good try!'}</h2><div class="r3-count"><span>🔥</span><b>${n}</b><small>${n === 1 ? 'win' : 'wins'} in a row</small></div>${rowsHtml(rows)}
          ${ahead ? `<div class="roll-targets">${ahead.n - n + 1} more to pass ${esc(ahead.p.avatar || '')} ${esc(ahead.p.name)}</div>` : ''}<div class="roll-row"><button class="roll-big" data-do="again">↺ Again</button><button class="roll-big ghost" data-do="menu">☰</button></div>`, { again: startStreak });
        say(n ? `${n} ${n === 1 ? 'win' : 'wins'} in a row!${rec && best ? ' Your best ever!' : ''}` : 'Good try! Once more?');
      };
      one();
    }

    /* ---------- my things ---------- */
    const KINDS = { puck: { one: '🏒 A new puck', name: 'My puck' }, paddle: { one: '🔘 A new paddle', name: 'My paddle' }, party: { one: '🎉 A new goal party', name: 'When I score' } };
    const kitPic = (kind, id) => { const i = Math.max(0, KITS[kind].findIndex((q) => q.id === (id || 'classic'))) + (kind === 'paddle' ? 14 : 0); return `background-image:url(./hockey-kit.webp);background-position:${(i % 7) * (100 / 6)}% ${Math.floor(i / 7) * (100 / 3)}%`; };
    const pics = (...list) => `<span class="hk3-pics">${list.map(([kind, id]) => `<span class="hk3-kit" style="${kitPic(kind, id)}"></span>`).join('')}</span>`;
    const tablePic = (id) => { const i = Math.max(0, MATCHES.findIndex((m) => m.id === id)); return `background-image:url(./hockey-tables.webp);background-size:400% auto;background-position:${(i % 4) * (100 / 3)}% ${Math.floor(i / 4) * 20}%`; };
    function renderKit() {
      const n = total();
      $('kit').innerHTML = Object.entries(KINDS).map(([kind, K]) => `<div class="roll-label">${K.name}</div><div class="hk3-kits">${KITS[kind].map((q) => {
        const open = q.at <= n, on = (saved.kit[kind] || KITS[kind][0].id) === q.id;
        return `<button data-${open ? 'wear' : 'need'}="${kind}:${q.id}" aria-pressed="${on}" class="${open ? '' : 'locked'}" aria-label="${esc(q.name)}${open ? '' : `, ${q.at} stars`}">${kind === 'party' ? `<span class="hk3-em">${q.em}</span>` : `<span class="hk3-kit" style="${kitPic(kind, q.id)}"></span>`}<small>${open ? esc(q.name) : `⭐ ${q.at}`}</small></button>`;
      }).join('')}</div>`).join('');
    }
    function wear(kind, id) {
      saved.kit[kind] = id; saved.kit.at = Date.now(); keep(); st?.play('swap'); // (when: so the other iPads show the last one too)
      say(kitById(kind, id).name);
    }

    /* ---------- the other games on the table ---------- */
    const box = { root, $, show, esc, say, shout, kid, kids, saved, keep, st: stage, later, play, endCard, giftHtml, popStars, kitOf, face, total, won, toMenu, renderMenu, otherColor, starRow, audio, device, newKits, calm, mode: () => mode };
    const numbers = numberShoot(box), tricks = trickShots(box), around = aroundIt(box), quick = quickMatch({ ...box, tablePic, match, soonBehind });

    /* ---------- buttons ---------- */
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      audio();
      const q = b.dataset;
      if (q.tab) { tab = saved.tab = q.tab; keep(); renderMenu(); soonBehind(); const r = RIVALS.find((x) => x.id === tab); say(r ? r.name : { around: 'Play together, round one iPad!', streak: 'How many can you win in a row?', num: 'Number shoot!', trick: 'Trick shots!' }[tab]); return; }
      if (q.speed) { saved.speed = q.speed; keep(); renderMenu(); say(SPEEDS[q.speed].name); return; }
      if (q.m) return startMatch(q.m);
      if (q.wear) { const [kind, id] = q.wear.split(':'); wear(kind, id); if (b.closest('[data-r="kit"]')) renderKit(); else { b.classList.add('on'); b.querySelector('small').textContent = 'You have it on!'; } return; }
      if (q.need) { const [kind, id] = q.need.split(':'), n = kitById(kind, id).at - total(); return say(`${n} more ${n === 1 ? 'star' : 'stars'} for this one!`); }
      if (q.do) {
        if (b.closest('[data-r="stopScreen"]')) {
          if (q.do === 'on') { show('stopScreen', false); state = 'play'; last = performance.now(); return; }
          show('stopScreen', false);
          return q.do === 'again' ? mode.again() : toMenu();
        }
        if (q.do === 'menu') return toMenu();
        return endDo[q.do]?.();
      }
      if (quick.click(b) || numbers.click(b) || tricks.click(b) || around.click(b)) return;
      const r = q.r;
      if (r === 'go') { if (RIVALS.some((x) => x.id === tab)) startMatch(upNext().id); else if (tab === 'streak') startStreak(); else if (tab === 'num') numbers.start(); else if (tab === 'trick') tricks.start(); else around.start(); }
      else if (r === 'help') { saved.help = !helpOn(); keep(); renderMenu(); say(saved.help ? 'Helper on! A duck guards your goal.' : 'Helper off.'); }
      else if (r === 'quickgo') { toScreen(true); say('Quick match! Who do you want to play?'); }
      else if (r === 'quickBack') toScreen(false);
      else if (r === 'mine') { renderKit(); show('menuScreen', false); show('kitScreen', true); }
      else if (r === 'kitBack' || r === 'kitDone') { show('kitScreen', false); renderMenu(); show('menuScreen', true); soonBehind(); }
      else if (r === 'stop') pause();
      else if (r === 'skip') { st.skip(); show('skip', false); }
    });
    function pause() { if (state !== 'play') return; state = 'pause'; st.hush(); show('hand', false); show('stopScreen', true); }

    /* ---------- every picture ---------- */
    function frame(now) {
      if (!root.isConnected) return;
      const ms = now - last, dt = Math.min(0.05, ms / 1000);
      last = now;
      if (st?.sim && state !== 'pause') {
        st.frame(dt, ms, (name, d) => mode?.ev?.(name, d));
        mode?.frame?.(dt);
        if (state === 'play' && st.mode !== 'folk' && !st.re) { if (!$('skip').classList.contains('hidden')) show('skip', false); }
        hint(dt);
      } else if (++stood % 20 === 0) st?.show();
      raf = requestAnimationFrame(frame);
    }
    const vis = () => { last = performance.now(); if (document.hidden) { st?.hush(); pause(); } };
    document.addEventListener('visibilitychange', vis);
    onCleanup(() => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); quiet(); clearTimeout(behindT); clearTimeout(shouted); mode?.stop?.(); st?.stop(); st = null; });
    root.hockey = { get st() { return st; }, get state() { return state; }, get mode() { return mode; } }; // (for the tests)

    hero?.ready(kid.id).then(() => { if (state === 'menu' && root.isConnected) soonBehind(); });
    renderMenu();
    soonBehind();
    if (!saved.seen) { saved.seen = 1; keep(); later(() => state === 'menu' && say('New air hockey! Tap Play to start.'), 500); }
    raf = requestAnimationFrame(frame);
  };
}
