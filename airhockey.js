/*
 * airhockey.js — 🏒 Air hockey together: one table, and every iPad is an end of it.
 *
 * You see your own half, up to a rainbow curtain in the middle; your friend stands behind it. Hit the puck through the curtain and
 * it comes out on your friend's iPad (mirrored, as if you were facing each other). Let it into your goal and whoever sent it scores.
 * First to 5 wins. With three or more players the puck goes on round the circle. Alone, the curtain is a wall, for practice.
 * Everybody plays with their own speed, helper, paddle and puck (as chosen in hockey.js), so a small one can play against a big one.
 *
 * The puck is only ever on one iPad, so Firebase hears about it only when it crosses over or someone scores: a few writes a minute,
 * not a stream of moves.
 *
 * Live record `airhockey` (one per group, see ROOM_GAMES in games.js):
 *   { id, players: [ids], score: { id: n }, winner, puck: { id, owner, seq, x, vx, vy, from, serve, goal, at } }
 * On the wire x is 0..1 across the receiver's end, and vx, vy are in halves of the table a second (HALF).
 */
import { Arena } from './hockey-play.js';
import { SPEEDS } from './hockey-sim.js';
import { RIVALS } from './hockey-tables.js';
import { SURPRISES } from './hockey-things.js';
import { kitOf } from './hockey-kit.js';
import { PUCK, clamp } from './hockey-math.js';

const WIN = 5;
const HALF = 8; // how long half a table is
const WIDE = 5; // half of how wide it is
const MAX = 1.6; // the fastest a puck arrives (halves a second)
const MIN_PASS = 0.5; // and the slowest
const DROP_MS = 450; // it comes out of the curtain this long after we hear of it
const POP = ['surprises', { kinds: ['big', 'wall'], mid: -3, first: 6, every: 9 }];
/** What is on each half; both iPads work it out from the game's id. */
const HALVES = [
  [], [POP],
  [['bumper', { x: 2.7, y: -2.6, r: 0.62 }], ['bumper', { x: -2.7, y: -2.6, r: 0.62 }], POP],
  [['jelly', { side: 1, y: -3.4, half: 1.8 }], ['jelly', { side: 3, y: -3.4, half: 1.8 }], POP],
  [['boost', { x: 3, y: -2.6, dy: 1 }], ['boost', { x: -3, y: -2.6, dy: 1 }], POP],
  [['spinner', { x: 0, y: -2.2, len: 1.2, look: 'star' }], POP],
];
const mix = (id) => [...String(id || 'x')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export function airHockeyGames(k, { frame, partnersOf }) {
  const { app, live, esc, uid, kidById, say, later, every, listen, onCleanup, device, hero = null, getAudio = () => null, won = () => {} } = k;

  function hockey(kid) {
    const { fail: failed, here } = frame(
      kid,
      '🏒 Air hockey',
      `<div class="ah-wrap hk3">
        <div class="hk3-pad"></div>
        <div class="ah-friends"></div>
        <div class="hk3-hud"><button class="roll-round hk3-stop" data-ah-out aria-label="Smaller">✕</button><div class="hk3-score"></div></div>
        <div class="hk3-shout" aria-live="polite"></div>
        <div class="ah-over"></div>
      </div>`
    );
    const box = app.querySelector('.ah-wrap'), $ = (c) => box.querySelector(c), NAME = 'airhockey';
    const own = device.get(`hockey.${kid.id}`) || {}, speed = SPEEDS[own.speed] ? own.speed : 'slow', help = speed !== 'zoom' && (own.help ?? speed === 'slow');
    const full = (on) => box.classList.toggle('on', on);
    const fail = (e) => (full(false), failed(e)); // (what went wrong is written above the table)
    let ac = null, st = null, rec = {}, incoming = null, lastSeq = null, saidGoal = null, saidWin = null, built = null, raf = 0, last = performance.now(), nudge = 0, heard = false;

    const fresh = (id) => id === kid.id || (here()[id] && Date.now() - here()[id] < k.PRESENCE_MS) || k.forced();
    const circle = () => (rec.players || []).filter((id) => kidById(id));
    const playing = () => !!rec.id && !rec.winner && circle().includes(kid.id);
    function nextAfter(id) {
      const ps = circle();
      if (!ps.includes(id)) return kid.id;
      for (let i = 1; i <= ps.length; i++) {
        const n = ps[(ps.indexOf(id) + i) % ps.length];
        if (fresh(n)) return n;
      }
      return kid.id;
    }
    const pk = () => rec.puck || null;
    const lost = () => { const p = pk(); return !!p && p.owner !== kid.id && !fresh(p.owner) && Date.now() - (p.at || 0) > 5000; }; // whoever has the puck is gone

    /* ---------- the table ---------- */
    /** The same table on every iPad: which world, and what is on it, comes from the game's id. */
    function table() {
      const id = rec.id || 'practice', others = circle().filter((i) => i !== kid.id).map(kidById);
      if (built === `${id}/${others.map((o) => o.id)}`) return;
      built = `${id}/${others.map((o) => o.id)}`;
      const n = mix(id), R = RIVALS[n % 8];
      st ||= new Arena(box, { audio: () => ac, calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
      const friend = others[0]?.color, foe = friend && friend !== kid.color ? friend : '#ff7a3d';
      st.start({ look: R.look, table: { solo: true, wakes: true, things: [['curtain', {}], ...HALVES[Math.floor(n / 8) % HALVES.length]] }, seats: [{ side: 0, help }, { side: 2, none: true }], speed, to: 99, kits: [kitOf(kid, own.kit, hero), { color: foe }], puck: own.kit?.puck || 'classic', party: own.kit?.party || 'confetti', emblem: R.em, half: true, still: true, fans: false, first: 0 });
      empty();
    }
    const curtain = () => st.sim.things.find((t) => t.kind === 'curtain');
    const empty = () => { const s = st.sim; s.pucks = []; s.state = 'play'; s.wait = 0; incoming = null; };
    /** The puck drops in front of you: hit it to start. */
    const serve = (wait = 0.7) => { empty(); st.sim.state = 'serve'; st.sim.wait = wait; };

    /* ---------- who is there ---------- */
    let row = '';
    function friends() {
      const list = circle().filter((id) => id !== kid.id).map(kidById).filter(Boolean), owner = pk()?.owner, next = playing() ? nextAfter(kid.id) : null, key = list.map((o) => `${o.id}${fresh(o.id)}${owner === o.id}${next === o.id}${hero?.of(o.id)?.at || ''}`).join();
      if (key === row) return;
      row = key;
      $('.ah-friends').innerHTML = list.map((o) => `<div class="ah-friend${fresh(o.id) ? '' : ' away'}${owner === o.id ? ' has' : ''}" data-id="${o.id}" style="--kid:${o.color}"><canvas width="260" height="260"></canvas><b>${owner === o.id ? '🏒 ' : next === o.id && list.length > 1 ? '⬆️ ' : ''}${esc(o.name)}</b></div>`).join('');
      list.forEach((o) => {
        const draw = () => {
          const g = box.querySelector(`.ah-friend[data-id="${o.id}"] canvas`)?.getContext('2d'), h = hero?.of(o.id);
          if (!g) return;
          g.clearRect(0, 0, 260, 260);
          if (!h || h.kind === 'emoji') { g.font = '200px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.avatar || '🙂', 130, 146); }
          else hero.draw(g, o.id, 130, h.kind === 'person' ? 384 : 256, h.kind === 'person' ? 376 : 250);
        };
        draw(); hero?.ready(o.id)?.then(draw);
      });
    }
    const jump = (id) => box.querySelector(`.ah-friend[data-id="${id}"]`)?.animate?.([{ translate: '0 0' }, { translate: '0 -34px' }, { translate: '0 0' }, { translate: '0 -20px' }, { translate: '0 0' }], { duration: 900, easing: 'ease-in-out' });
    function head() {
      const ps = (circle().length ? circle() : [kid.id]).map(kidById).filter(Boolean), owner = pk()?.owner;
      const html = [...ps.filter((p) => p.id !== kid.id), kid].map((p) => { const n = rec.score?.[p.id] || 0; return `<div class="hk3-one${p.id === kid.id ? ' me' : ''}${p.id === owner && playing() ? ' has' : ''}" style="--kid:${p.color}"><span class="hk3-av">${esc(p.avatar || '🙂')}</span><b>${n}</b><span class="hk3-dots">${Array.from({ length: WIN }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></div>`; }).join('');
      if (html !== head.was) $('.hk3-score').innerHTML = head.was = html;
      friends();
    }
    /** The start button, and who won. */
    function overlay() {
      const o = $('.ah-over'), gone = playing() && lost();
      let html = '';
      if (rec.winner) {
        const w = kidById(rec.winner), me = rec.winner === kid.id;
        html = `<div class="roll-panel ah-card"><h2>${me ? 'You win! 🏆' : `${esc(w?.avatar || '')} ${esc(w?.name || 'Someone')} wins! 🏆`}</h2><div class="hk3-tally">${circle().map(kidById).filter(Boolean).map((p) => `<div style="--kid:${p.color}"><span class="hk3-av">${esc(p.avatar || '🙂')}</span><b>${rec.score?.[p.id] || 0}</b></div>`).join('')}</div><button class="roll-big hk3-go" data-ah-start>▶ Play again</button></div>`;
      } else if (!playing() || gone) {
        const others = partnersOf(kid, here());
        html = `<div class="roll-panel ah-card">${gone ? '<h2>The puck got lost!</h2>' : ''}<button class="roll-big hk3-go" data-ah-start>${gone ? '🏒 Get the puck' : '▶ Start'}</button><p class="roll-sub">${others.length ? `With ${esc(others.map((p) => `${p.avatar} ${p.name}`).join(' and '))}. Hit the puck through the rainbow curtain! First to ${WIN} wins.` : 'Practice on your own: the curtain is a wall. Friends can join on their iPads.'}</p></div>`;
      }
      if (html !== overlay.was) o.innerHTML = overlay.was = html;
      o.hidden = !html;
    }
    let shouted = 0;
    function shout(html, cls = '', ms = 1200) {
      const el = $('.hk3-shout');
      el.className = 'hk3-shout'; void el.offsetWidth;
      el.innerHTML = html; el.className = `hk3-shout on ${cls}`;
      clearTimeout(shouted); shouted = setTimeout(() => { el.className = 'hk3-shout'; }, ms);
    }

    /* ---------- the game ---------- */
    function start() {
      const p = pk();
      try { ac = getAudio(); } catch {}
      if (playing() && !lost()) return full(true);
      if (playing()) { // take the puck back and carry on with the same score
        const np = { id: p.id, owner: kid.id, seq: (p.seq || 0) + 1, serve: true, goal: '', from: '', at: Date.now() };
        lastSeq = np.seq;
        rec = { ...rec, puck: np };
        live.update(NAME, { puck: np }).catch(fail);
      } else {
        const players = [kid.id, ...partnersOf(kid, here()).map((o) => o.id)], seq = (p?.seq || 0) + 1;
        lastSeq = seq;
        rec = { id: uid(), players, score: {}, winner: null, puck: { id: uid(), owner: kid.id, seq, serve: true, goal: '', from: '', at: Date.now() } };
        live.reset(NAME, rec).catch(fail);
        say(players.length > 1 ? 'Go! Hit the puck through the rainbow!' : 'Practice! Go!');
      }
      table();
      serve();
      full(true);
      head();
      overlay();
    }
    /** The puck went through the curtain: it is on the next one's iPad now. */
    function passOn(q) {
      const p = pk() || {}, to = nextAfter(kid.id), np = {
        id: p.id || uid(), owner: to, seq: (p.seq || lastSeq || 0) + 1,
        x: Number((1 - (clamp(q.x, -WIDE, WIDE) + WIDE) / (WIDE * 2)).toFixed(3)), vx: Number((-q.vx / HALF).toFixed(3)), vy: Number(Math.max(MIN_PASS, Math.abs(q.vy) / HALF).toFixed(3)),
        from: kid.id, serve: false, goal: '', at: Date.now(),
      };
      lastSeq = null;
      rec = { ...rec, puck: np };
      live.update(NAME, { puck: np }).catch(fail);
      head();
    }
    function goalAgainstMe() {
      const p = pk() || {}, scorer = p.from && p.from !== kid.id && circle().includes(p.from) ? p.from : null, score = { ...(rec.score || {}) };
      if (scorer) score[scorer] = (score[scorer] || 0) + 1;
      const winner = scorer && score[scorer] >= WIN ? scorer : null, w = kidById(scorer);
      const np = { id: p.id, owner: kid.id, seq: (p.seq || 0) + 1, serve: true, goal: scorer || '', from: '', at: Date.now() };
      lastSeq = np.seq;
      rec = { ...rec, score, winner, puck: np };
      live.update(NAME, { score, winner, puck: np }).catch(fail);
      if (scorer) jump(scorer);
      if (winner) { empty(); saidWin = rec.id; say(`${w?.name || 'They'} wins!`); later(() => rec.winner && st.play('lose'), 700); }
      else { shout(scorer ? `<span>${esc(w?.avatar || '🙂')}</span><b>${score[scorer]}</b>` : '<small>Oops!</small>', 'foe', 1000); say(scorer ? `Goal for ${w?.name || 'them'}! Your turn.` : 'Oops! Once more.'); } // (the next puck drops by itself)
      head();
      overlay();
    }
    function ev(name, d) {
      if (name === 'over') passOn(d.p);
      else if (name === 'goal') goalAgainstMe();
      else if (name === 'gift') { shout(`<span>${SURPRISES[d.kind].em}</span><small>${SURPRISES[d.kind].name}</small>`, 'gift', 900); say(SURPRISES[d.kind].name); }
    }

    function loop(now) {
      if (!box.isConnected) return;
      const ms = now - last, dt = Math.min(0.05, ms / 1000);
      last = now;
      if (st?.sim) {
        if (incoming && Date.now() >= incoming.until) { // here it comes
          const q = incoming, C = curtain();
          empty();
          st.sim.puck(clamp(q.x * WIDE * 2 - WIDE, -WIDE + PUCK + 0.05, WIDE - PUCK - 0.05), C.y - 0.02, { vx: q.vx * HALF, vy: -q.vy * HALF });
          C.lit = st.sim.t; C.x = st.sim.pucks[0].x;
          st.play('zwip');
        }
        curtain().shut = nextAfter(kid.id) === kid.id;
        st.frame(dt, ms, ev);
        const [W, H] = st.size(), F = $('.ah-friends'), n = F.childElementCount, up = (z) => (st.flat ? st.spot(0, 0.3 + z * 0.6) : st.spot(0, 0.2, z)), [x, y] = up(2.5), top = Math.max(4, up(st.head)[1]);
        F.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
        F.style.setProperty('--s', `${clamp(Math.min(y - top - 18, (W - 40) / (n || 1) - 18), 40, 300).toFixed(0)}px`); // (18: the name underneath)
        box.classList.toggle('tall', H > W);
      }
      raf = requestAnimationFrame(loop);
    }

    onCleanup(
      live.watch(
        NAME,
        (r) => {
          const before = rec, was = before.puck, first = !heard;
          heard = true;
          rec = r || {};
          const p = rec.puck;
          if (!st || rec.id !== before.id) { built = null; table(); if (playing() && !first) full(true); } // (a friend has started)
          if (p && p.owner === kid.id && p.seq !== lastSeq && playing()) {
            lastSeq = p.seq;
            if (p.serve) serve(0.4);
            else if (typeof p.x === 'number') { // the puck is coming: an arrow on the curtain shows where
              empty();
              incoming = { x: p.x, vx: p.vx || 0, vy: clamp(p.vy || MIN_PASS, MIN_PASS, MAX), until: Date.now() + DROP_MS };
              st.fx.ring(clamp(p.x * WIDE * 2 - WIDE, -4.5, 4.5), -0.1, '#ffffff', { r0: 1.8, r1: 0.5, life: 0.45, fat: true });
            }
          }
          if (!p || p.owner !== kid.id || !playing()) empty();
          // what happened on the other iPad
          if (p?.serve && p.goal && p.owner !== kid.id && saidGoal !== `${p.id}/${p.seq}`) {
            saidGoal = `${p.id}/${p.seq}`;
            if (p.goal === kid.id && was) {
              const n = rec.score?.[kid.id] || 0;
              st.play('goal', rec.winner ? 1.2 : 1); st.bump(0.7);
              st.fx.party(own.kit?.party || 'confetti', { x: 0, y: 0.1, nx: 0, ny: -1 }, { k: rec.winner ? 1.5 : 1, w: 3, boom: () => st.play('pop', 0, 0.03) });
              if (!rec.winner) { shout(`<small>Goal!</small><b>${n}</b>`, 'me'); say(`Goal! You scored! ${n === WIN - 1 ? 'One more to win!' : ''}`); }
            }
          }
          if (rec.winner && saidWin !== rec.id) {
            saidWin = rec.id;
            if (rec.winner === kid.id) { won(); st.end?.(true); st.go('home', 0); later(() => st.play('win'), 400); say('You win!'); }
            else say(`${kidById(rec.winner)?.name || 'They'} wins!`);
          }
          head();
          overlay();
        },
        fail
      )
    );
    if (!st) { table(); head(); overlay(); }
    st.touch($('.hk3-pad'));
    onCleanup(() => { cancelAnimationFrame(raf); clearTimeout(shouted); st?.stop(); st = null; });
    const vis = () => { last = performance.now(); if (document.hidden) st?.hush(); };
    document.addEventListener('visibilitychange', vis);
    onCleanup(() => document.removeEventListener('visibilitychange', vis));
    every(() => {
      head(); overlay();
      if (playing() && pk()?.owner !== kid.id && !lost() && ++nudge % 8 === 4) say('Guard your goal!');
    }, 2000);
    raf = requestAnimationFrame(loop);
    later(() => !playing() && say('Air hockey! Hit the puck through the rainbow, and guard your goal!'), 200);
    listen((e) => {
      if (e.target.closest('[data-ah-start]')) start();
      else if (e.target.closest('[data-ah-out]')) full(false);
      else if (playing() && !lost() && !box.classList.contains('on') && e.target.closest('.ah-wrap')) full(true);
    });
    box.hockey = { get st() { return st; }, get rec() { return rec; } }; // (for the tests)
  }

  return { hockey };
}
