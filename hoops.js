/*
 * hoops.js — 🏀 Hoops: shoot baskets, alone or together.
 *
 * A shot: a 🎯 swings left and right across the hoop (tap to aim), then a power bar fills up and down (tap to
 * stop). Power is distance: the green band on the bar is just right for this spot. Too soft falls short or
 * hits the front of the rim; too hard hits the back of the rim or the backboard (which sometimes banks in).
 * Close spots need a soft shot and the far ones a strong one. Easy has slower meters and a wider band.
 *
 * Two ways to play:
 *   🌍 Around the World: 5 spots, from right under the hoop out to the 3-point line. Make it to move on.
 *      Alone: finish in as few shots as you can. Together: take turns, one shot each; first around wins.
 *   ⏱️ 60-second race: as many baskets as you can, from a new spot after each shot.
 *      Alone: beat your best. Together: everyone shoots at once on their own iPad, scores at the top.
 *
 * The shooter's iPad decides each shot and saves it whole (with what happened), so every iPad shows the same.
 * Firebase: Around the World saves once per shot; the race saves a score at most every 2 seconds.
 *
 * Live record `hoops` (one per group, see ROOM_GAMES in games.js):
 *   world: { id, mode: 'world', level, players, n, pos: {id: spot}, shots: {id: count}, shot, winner, startedAt }
 *     shot: { n, by, spot, aim, power, outcome, at }
 *   race:  { id, mode: 'race', level, players, scores: {id: n}, final: {id: true}, startedAt }
 * Hoop coordinates: x and y are in rim half-widths from the middle of the rim (y goes down).
 */

const SPOTS = [
  { d: 0, ang: -62, name: 'right under the hoop' },
  { d: 0.25, ang: -32, name: 'a little further' },
  { d: 0.5, ang: 0, name: 'the free throw line' },
  { d: 0.75, ang: 32, name: 'a long shot' },
  { d: 1, ang: 62, name: 'the 3-point line' },
];
const RACE_MS = 60000;
const COUNT_MS = 3000;
const SEND_MS = 2000; // the race saves a score at most this often
const SHOW = 1500; // how long the result shows after the ball lands, ms
const LEVELS = {
  easy: { aimPeriod: 2.8, powerPeriod: 2.2, band: 0.2, swish: 0.6, rim: 1.05, edge: 1.4, luck: 1 },
  hard: { aimPeriod: 1.9, powerPeriod: 1.4, band: 0.11, swish: 0.42, rim: 0.9, edge: 1.22, luck: 0.75 },
};
const lv = (level) => LEVELS[level] || LEVELS.easy;
const sweet = (d) => 0.3 + 0.45 * d; // the middle of the green band
const NEAR = 0.14; // just outside the band: hits the rim
const MADE = new Set(['swish', 'in', 'bank']);
const flightT = (d) => 1.0 + 0.3 * d;
const tri = (t, period) => {
  const p = (((t / period) % 1) + 1) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2; // 0..1..0
};

/** What a shot does. `rnd` is 0..1 (luck, for the ones that roll around the rim). */
export function outcomeOf(aim, power, spot, level, rnd) {
  const L = lv(level);
  const ax = Math.abs(aim);
  const pe = power - sweet(SPOTS[spot]?.d ?? 0);
  const hw = L.band / 2;
  if (ax > L.edge) return 'wide';
  if (pe < -hw - NEAR) return 'short';
  if (ax > L.rim) return rnd < 0.2 * L.luck ? 'in' : 'rimout'; // off the side of the rim
  if (Math.abs(pe) <= hw) return ax <= L.swish ? 'swish' : rnd < 0.55 * L.luck ? 'in' : 'rimout';
  if (pe < 0) return rnd < 0.3 * L.luck ? 'in' : 'rimout'; // front of the rim
  if (pe <= hw + NEAR) return rnd < 0.4 * L.luck ? 'in' : 'rimout'; // back of the rim
  return rnd < (ax <= L.swish ? 0.45 : 0.2) * L.luck ? 'bank' : 'boardout'; // the backboard
}

const LINES = {
  swish: ['SWISH! 🏀', '#16a34a', 'Swish!'],
  in: ['It rolls in! 🏀', '#16a34a', 'In it goes!'],
  bank: ['Bank shot! 🏀', '#16a34a', 'Bank shot!'],
  rimout: ['Off the rim!', '#dc2626', 'Off the rim!'],
  boardout: ['Too hard!', '#dc2626', 'Too hard! Off the backboard.'],
  short: ['Too short!', '#dc2626', 'Too short!'],
  wide: ['Missed!', '#dc2626', 'Missed!'],
};

export function hoopsGames(k, { frame, partnersOf, soloLive }) {
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup, device } = k;
  const BEST = 'hoops';
  const bestOf = (kidId) => (device?.get(BEST) || {})[kidId] || {};
  function saveBest(kidId, key, value, better) {
    const all = device?.get(BEST) || {};
    const mine = (all[kidId] ||= {});
    if (mine[key] != null && !better(value, mine[key])) return false;
    mine[key] = value;
    device?.set(BEST, all);
    return true;
  }

  function hoops(kid, solo = false) {
    const { fail, here } = frame(
      kid,
      '🏀 Hoops',
      `<div class="pong-head hp-head"></div>
      <div class="pong-wrap hp-wrap">
        <canvas class="pong-canvas"></canvas>
        <div class="pong-over"></div>
      </div>`,
      solo
    );
    const L = solo ? soloLive : live;
    const NAME = solo ? `hoops.${kid.id}` : 'hoops';
    const canvas = app.querySelector('.pong-canvas');
    const c2 = canvas.getContext('2d');
    let rec = {};
    let phase = ''; // 'aim' | 'power' while I'm shooting
    let phaseAt = 0;
    let aim = 0;
    let play = null; // the shot on screen: { shot, at (ms, this clock), T, end }
    let raceSpot = 0; // the race: my spot now
    let race = null; // the race on this iPad: { id, start, end, mine, sentAt, timer, finalSent, doneAt }
    let saidTurn = null;
    let saidEnd = null;
    let raf = 0;
    let loaded = false; // the record has been read once
    let worldBest = null; // the Around the World just finished alone was a new best
    // Two (or more) players on this iPad, passing it back and forth (from the Play menu only).
    const couchKids = solo ? k.couch?.(kid) || [] : [];
    const mates = new Set(); // who else is playing on this iPad

    const fresh = (id) => id === kid.id || (here()[id] && Date.now() - here()[id] < k.PRESENCE_MS) || k.forced?.();
    const players = () => (rec.players || []).filter((id) => kidById(id));
    const level = () => rec.level || 'easy';
    const inGame = () => !!rec.id && players().includes(kid.id);
    const worldOn = () => inGame() && rec.mode === 'world' && !rec.winner;
    const shooterOf = (n) => players()[n % players().length];
    const busy = () => play && Date.now() < play.end;
    const raceOn = () => race && race.id === rec.id && Date.now() < race.end;
    // A player whose shots are taken on this iPad: just me, or (on one iPad) everyone in the game.
    const local = (id) => id === kid.id || (solo && players().includes(id));
    const couch = () => solo && players().length > 1;
    // Who's shooting now on this iPad.
    const shooter = () => (rec.mode === 'race' ? race?.who || kid.id : solo ? shooterOf(rec.n || 0) : kid.id);
    const mySpot = () => (rec.mode === 'race' ? raceSpot : rec.pos?.[shooter()] || 0);

    // Around the World: where each player is, not giving away the shot still flying on this screen.
    function posOf(id) {
      if (play && !play.said && play.shot.by === id && rec.mode === 'world') return play.shot.spot;
      return rec.pos?.[id] || 0;
    }
    function shotsOf(id) {
      const s = rec.shots?.[id] || 0;
      return play && !play.said && !play.shot.race && play.shot.by === id ? s - 1 : s;
    }
    function scoreOf(id) {
      if (race && race.id === rec.id && id === (race.who || kid.id) && !race.saved) return race.mine;
      return rec.scores?.[id] || 0;
    }

    function head() {
      const box = app.querySelector('.hp-head');
      if (!box) return;
      const ps = inGame() ? players() : [kid.id];
      if (rec.mode === 'race' && inGame()) {
        const left = race && race.id === rec.id ? Math.max(0, Math.ceil((race.end - Math.max(Date.now(), race.start)) / 1000)) : 0;
        box.innerHTML =
          ps
            .map((id) => {
              const p = kidById(id);
              return `<span class="mem-score${couch() && raceOn() && race.who === id ? ' on' : ''}${fresh(id) || local(id) ? '' : ' away'}" style="--kid:${p.color}">${esc(p.avatar)} ${esc(p.name)} <b>${scoreOf(id)}</b></span>`;
            })
            .join('') + `<span class="mem-turn">⏱️ ${left}</span>`;
        return;
      }
      const on = worldOn() && !busy() ? shooterOf(rec.n || 0) : null;
      box.innerHTML =
        ps
          .map((id) => {
            const p = kidById(id);
            const at = inGame() && rec.mode === 'world' ? posOf(id) : 0;
            const dots = SPOTS.map((_, i) => (i < at ? '🟢' : i === at ? '🏀' : '⚪')).join('');
            return `<span class="mem-score${id === on ? ' on' : ''}${fresh(id) || local(id) ? '' : ' away'}" style="--kid:${p.color}">${esc(p.avatar)} ${esc(p.name)} <small class="ss-dots">${at >= SPOTS.length ? '🏆' : dots}</small> <small>${inGame() && rec.mode === 'world' ? `${shotsOf(id)} shots` : ''}</small></span>`;
          })
          .join('') + (inGame() && rec.mode === 'world' ? `<span class="mem-turn">🌍 Around the World</span>` : '');
    }

    function menuHTML() {
      const b = bestOf(kid.id);
      const others = solo ? [] : partnersOf(kid, here());
      const bestWorld = (lvl) => (b[`world.${lvl}`] ? ` · best ${b[`world.${lvl}`]} shots` : '');
      const bestRace = (lvl) => (b[`race.${lvl}`] != null ? ` · best ${b[`race.${lvl}`]}` : '');
      const bestLine = (f) => (f('easy') || f('hard') ? `<small class="hp-best">🏅 ${[f('easy') && `Easy${f('easy')}`, f('hard') && `Hard${f('hard')}`].filter(Boolean).join('   ')}</small>` : '');
      const who = couchKids.length
        ? `<div class="vs-pick"><span class="vs-label">Who's playing?</span><span class="vs-btn on" style="--kid:${esc(kid.color)}">${esc(kid.avatar)} ${esc(kid.name)}</span>${couchKids
            .map((p) => `<button class="vs-btn${mates.has(p.id) ? ' on' : ''}" data-hp-mate="${esc(p.id)}" style="--kid:${esc(p.color)}">${mates.has(p.id) ? '✔️' : '➕'} ${esc(p.avatar)} ${esc(p.name)}</button>`)
            .join('')}</div>${mates.size ? '<p class="hint">Pass the iPad! Around the World: one shot each. The race: 60 seconds each.</p>' : ''}`
        : '';
      return `${who}<div class="hp-modes">
          <div class="hp-mode"><b>🌍 Around the World</b><small>Make a basket to move to the next spot. 5 spots.</small>
            <div class="ss-levels"><button class="btn go big-btn" data-hp="world:easy">Easy</button><button class="btn big-btn" data-hp="world:hard">🔥 Hard</button></div>
            ${solo && !mates.size ? bestLine(bestWorld) : ''}</div>
          <div class="hp-mode"><b>⏱️ 60-second race</b><small>As many baskets as you can in one minute.</small>
            <div class="ss-levels"><button class="btn go big-btn" data-hp="race:easy">Easy</button><button class="btn big-btn" data-hp="race:hard">🔥 Hard</button></div>
            ${solo && !mates.size ? bestLine(bestRace) : ''}</div>
        </div>
        ${
          solo
            ? ''
            : `<p class="hint">${
                others.length
                  ? `Playing with ${esc(others.map((o) => `${o.avatar} ${o.name}`).join(' and '))}!`
                  : 'Nobody else is here yet: you can play on your own, or ask a friend to join.'
              }</p>`
        }`;
    }

    function overlay() {
      const box = app.querySelector('.pong-over');
      if (!box) return;
      if (busy() || raceOn()) return void (box.hidden = true);
      // Around the World is over
      if (rec.mode === 'world' && rec.winner && inGame()) {
        const w = kidById(rec.winner);
        const n = rec.shots?.[rec.winner] || 0;
        const msg =
          players().length === 1
            ? `🏆 Around the World in ${n} shots!${worldBest === rec.id ? ' A new best! 🎉' : ''}`
            : `🏆 ${esc(w?.avatar || '')} ${esc(w?.name || 'Someone')} made it around the world!`;
        box.innerHTML = `<div class="pong-pick"><p>${msg}</p><p class="hint">Play again:</p>${menuHTML()}</div>`;
        return void (box.hidden = false);
      }
      // the race is over
      if (rec.mode === 'race' && race && race.id === rec.id) {
        const ps = players();
        const waiting = ps.some((id) => id !== kid.id && !rec.final?.[id] && fresh(id)) && Date.now() - race.end < 6000;
        let msg;
        if (couch() && race.next) {
          const nx = kidById(race.next);
          box.innerHTML = `<div class="pong-pick"><p>⏱️ Time! ${esc(kidById(race.who)?.avatar || '')} ${esc(kidById(race.who)?.name || '')} made ${race.mine}.</p>
            <p class="hint">Pass the iPad to ${esc(nx?.name || '')}!</p><button class="btn go big-btn" data-hp-next>▶️ ${esc(nx?.avatar || '')} ${esc(nx?.name || '')}'s turn</button></div>`;
          return void (box.hidden = false);
        }
        if (ps.length === 1) msg = `⏱️ Time! ${race.mine} basket${race.mine === 1 ? '' : 's'}!${race.newBest ? ' A new best! 🎉' : ''}`;
        else if (waiting) msg = '⏱️ Time! Adding up the scores…';
        else {
          const best = Math.max(...ps.map(scoreOf));
          const top = ps.filter((id) => scoreOf(id) === best);
          msg = top.length > 1 ? `🤝 A tie! ${best} each!` : `🏆 ${esc(kidById(top[0]).avatar)} ${esc(kidById(top[0]).name)} wins with ${best}!`;
          msg += `</p><p class="hint">${ps.map((id) => `${esc(kidById(id).avatar)} ${scoreOf(id)}`).join(' – ')}`;
        }
        box.innerHTML = `<div class="pong-pick"><p>${msg}</p>${waiting ? '' : `<p class="hint">Play again:</p>${menuHTML()}`}</div>`;
        return void (box.hidden = false);
      }
      // Around the World, playing: someone left in the middle
      if (worldOn()) {
        const s = shooterOf(rec.n || 0);
        const lastAt = Math.max(rec.shot?.at || 0, rec.startedAt || 0);
        if (!local(s) && !fresh(s) && Date.now() - lastAt > 12000) {
          box.innerHTML = `<div class="pong-pick"><p>${esc(kidById(s)?.name || 'Your friend')} left the game.</p>${menuHTML()}</div>`;
          return void (box.hidden = false);
        }
        return void (box.hidden = true);
      }
      box.innerHTML = `<div class="pong-pick">${menuHTML()}</div>`;
      box.hidden = false;
    }

    function start(mode, lvl) {
      const others = solo ? couchKids.filter((p) => mates.has(p.id)).map((p) => p.id) : partnersOf(kid, here()).map((o) => o.id);
      const ps = [kid.id, ...others];
      const base = { id: uid(), mode, level: lvl === 'hard' ? 'hard' : 'easy', players: ps, startedAt: Date.now() };
      rec =
        mode === 'race'
          ? { ...base, scores: Object.fromEntries(ps.map((id) => [id, 0])), final: {} }
          : { ...base, n: 0, pos: Object.fromEntries(ps.map((id) => [id, 0])), shots: Object.fromEntries(ps.map((id) => [id, 0])), shot: null, winner: null };
      play = null;
      phase = '';
      race = null;
      L.reset(NAME, rec).catch(fail);
      if (mode === 'race') beginRace(kid.id);
      else say(ps.length > 1 ? 'Around the World! Take turns. Make a basket to move on.' : 'Around the World! Make a basket to move to the next spot.');
      head();
      overlay();
    }

    function beginRace(who = kid.id) {
      const now = Date.now();
      race = { id: rec.id, key: `${rec.id}/${who}`, who, start: now + COUNT_MS, end: now + COUNT_MS + RACE_MS, mine: 0, sentAt: 0, timer: null, finalSent: false };
      raceSpot = Math.floor(Math.random() * SPOTS.length);
      phase = '';
      say(couch() ? `${kidById(who)?.name}, get ready! 3, 2, 1…` : 'Get ready! 3, 2, 1…');
    }

    // The race: save my score, at most every couple of seconds.
    function sendScore(final) {
      if (!race || race.id !== rec.id || solo) return;
      const go = () => {
        race.timer = null;
        race.sentAt = Date.now();
        const fields = { scores: { [kid.id]: race.mine } };
        if (race.finalSent) fields.final = { [kid.id]: true };
        L.update(NAME, fields).catch(fail);
      };
      if (final) {
        race.finalSent = true;
        clearTimeout(race.timer);
        return go();
      }
      if (race.timer) return;
      race.timer = setTimeout(go, Math.max(0, SEND_MS - (Date.now() - race.sentAt)));
    }

    // What happens next, when nothing is flying.
    function nextTurn() {
      if (busy() || phase) return;
      if (rec.mode === 'race') {
        if (raceOn() && Date.now() >= race.start) (phase = 'aim'), (phaseAt = performance.now());
        return;
      }
      if (!worldOn()) return;
      const n = rec.n || 0;
      if (!local(shooterOf(n))) return; // watching: another iPad shoots
      phase = 'aim';
      phaseAt = performance.now();
      if (saidTurn !== `${rec.id}/${n}`) {
        saidTurn = `${rec.id}/${n}`;
        const spot = rec.pos?.[shooterOf(n)] || 0;
        if (couch()) say(`${kidById(shooterOf(n))?.name}'s shot, from ${SPOTS[spot].name}!`);
        else if (players().length > 1) say(`Your shot, from ${SPOTS[spot].name}!`);
        else if (n === 0 || MADE.has(rec.shot?.outcome)) later(() => say(`Spot ${spot + 1}: ${SPOTS[spot].name}.`), 900);
      }
    }

    const aimNow = () => -1.6 + 3.2 * tri((performance.now() - phaseAt) / 1000, lv(level()).aimPeriod);
    const powerNow = () => tri((performance.now() - phaseAt) / 1000, lv(level()).powerPeriod) * 0.999 + 0.001;

    function show(shot) {
      const T = flightT(SPOTS[shot.spot].d);
      play = { shot, at: Date.now(), T, end: Date.now() + (T + afterT(shot.outcome)) * 1000 + SHOW, said: false };
      chime([520]);
    }

    function tap() {
      if (phase === 'aim') {
        aim = aimNow();
        phase = 'power';
        phaseAt = performance.now();
        chime([600]);
        return;
      }
      if (phase !== 'power') return;
      const power = powerNow();
      phase = '';
      const spot = mySpot();
      const outcome = outcomeOf(aim, power, spot, level(), Math.random());
      const made = MADE.has(outcome);
      if (rec.mode === 'race') {
        if (!raceOn()) return;
        show({ n: 0, by: race.who || kid.id, spot, aim: Number(aim.toFixed(3)), power: Number(power.toFixed(3)), outcome, at: Date.now(), race: true });
        return;
      }
      const n = rec.n || 0;
      const by = solo ? shooterOf(n) : kid.id;
      const shot = { n, by, spot, aim: Number(aim.toFixed(3)), power: Number(power.toFixed(3)), outcome, at: Date.now() };
      const pos = { ...(rec.pos || {}), [by]: spot + (made ? 1 : 0) };
      const shots = { ...(rec.shots || {}), [by]: (rec.shots?.[by] || 0) + 1 };
      const winner = pos[by] >= SPOTS.length ? by : null;
      rec = { ...rec, shot, n: n + 1, pos, shots, winner };
      L.update(NAME, { shot, n: n + 1, pos, shots, winner }).catch(fail);
      show(shot);
    }

    // The ball lands: count it, say it.
    function landed() {
      const s = play.shot;
      const made = MADE.has(s.outcome);
      if (made) chime([659.25, 880, 1046.5]);
      else chime([220, 180]);
      const mine = local(s.by);
      const who = kidById(s.by);
      if (s.race) {
        if (made) {
          race.mine += 1;
          sendScore(false);
        }
        raceSpot = (raceSpot + 1 + Math.floor(Math.random() * (SPOTS.length - 1))) % SPOTS.length;
        say(LINES[s.outcome][2]);
      } else if (couch()) say(`${who?.name}: ${LINES[s.outcome][2]}`);
      else if (mine || players().length === 1) say(LINES[s.outcome][2] + (made && s.spot + 1 < SPOTS.length ? ' Next spot!' : ''));
      else say(made ? `${who?.name || 'They'} scored!` : `${who?.name || 'They'} missed.`);
      head();
    }

    function finishWorld() {
      if (saidEnd === rec.id) return;
      saidEnd = rec.id;
      if (players().length === 1) {
        const n = rec.shots?.[kid.id] || 0;
        const isBest = saveBest(kid.id, `world.${level()}`, n, (a, b) => a < b);
        celebrate?.();
        say(`You made it around the world in ${n} shots!${isBest ? ' A new best!' : ''}`);
        if (isBest) worldBest = rec.id;
      } else if (couch()) {
        celebrate?.();
        say(`${kidById(rec.winner)?.name} made it around the world! ${kidById(rec.winner)?.name} wins!`);
      } else if (rec.winner === kid.id) {
        celebrate?.();
        say('You made it around the world! You win!');
      } else say(`${kidById(rec.winner)?.name || 'They'} made it around the world!`);
      overlay();
    }

    function finishRace() {
      if (saidEnd === race.key) return;
      saidEnd = race.key;
      if (couch()) {
        // One iPad: save this player's score, then it's the next player's 60 seconds.
        const ps = players();
        rec = { ...rec, scores: { ...(rec.scores || {}), [race.who]: race.mine } };
        race.saved = true;
        L.update(NAME, { scores: { [race.who]: race.mine } }).catch(fail);
        race.next = ps[ps.indexOf(race.who) + 1] || null;
        race.allDone = !race.next;
        say(`Time! ${kidById(race.who)?.name} made ${race.mine}.${race.next ? ` Pass the iPad to ${kidById(race.next)?.name}!` : ''}`);
        head();
        overlay();
        return;
      }
      sendScore(true);
      if (players().length === 1) {
        race.newBest = race.mine > 0 && saveBest(kid.id, `race.${level()}`, race.mine, (a, b) => a > b);
        if (race.newBest) celebrate?.();
        say(`Time! You made ${race.mine} basket${race.mine === 1 ? '' : 's'}!${race.newBest ? ' A new best!' : ''}`);
      } else say('Time!');
      head();
      overlay();
    }
    let saidRaceWinner = null;
    function raceWinner() {
      if (!race || race.id !== rec.id || saidRaceWinner === race.id || players().length < 2 || Date.now() < race.end) return;
      if (couch() && !race.allDone) return; // one iPad: not everyone has had their 60 seconds yet
      const waiting = players().some((id) => id !== kid.id && !rec.final?.[id] && fresh(id)) && Date.now() - race.end < 6000;
      if (waiting) return;
      saidRaceWinner = race.id;
      const best = Math.max(...players().map(scoreOf));
      const top = players().filter((id) => scoreOf(id) === best);
      if (top.length > 1) say(`It's a tie! ${best} each!`);
      else if (top[0] === kid.id && !couch()) (celebrate?.(), say(`You win with ${best}!`));
      else if (couch()) (celebrate?.(), say(`${kidById(top[0]).name} wins with ${best}!`));
      else say(`${kidById(top[0]).name} wins with ${best}!`);
      overlay();
    }

    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    }

    // ----- the ball's path -----
    // Where the ball first gets to, in hoop coordinates.
    function target(s) {
      const a = s.aim;
      switch (s.outcome) {
        case 'swish':
          return { x: a * 0.3, y: -0.05 };
        case 'short':
          return { x: a, y: 1.4 };
        case 'bank':
        case 'boardout':
          return { x: a * 0.6, y: -1.35 };
        case 'wide':
          return { x: a * 1.15, y: 0 };
        default:
          return { x: Math.max(-1.1, Math.min(1.1, a)) * 0.8, y: -0.15 };
      }
    }
    function afterT(outcome) {
      return { swish: 0.7, in: 1.4, bank: 1.1, rimout: 0.9, boardout: 0.9, short: 0.5, wide: 0.6 }[outcome] || 0.8;
    }
    // After it gets there: { x, y, behind (inside the hoop: drawn behind the front of the rim), net (how much the net swings) }
    function after(s, t) {
      const p = target(s);
      const side = Math.sign(s.aim) || 1;
      switch (s.outcome) {
        case 'swish':
          return { x: p.x, y: p.y + t * 3.6, behind: true, net: Math.max(0, 1 - t * 1.5) };
        case 'in': {
          if (t < 0.75) {
            const th = Math.atan2(0, p.x) + t * 15;
            return { x: Math.cos(th) * 0.62, y: -0.12 + Math.sin(th) * 0.18 - Math.abs(Math.sin(t * 9)) * 0.25, behind: Math.sin(th) < 0 };
          }
          return { x: 0, y: (t - 0.75) * 3.4, behind: true, net: Math.max(0, 1 - (t - 0.75) * 1.6) };
        }
        case 'bank': {
          if (t < 0.35) return { x: p.x * (1 - t / 0.35), y: p.y + (t / 0.35) * 1.3, behind: false };
          return { x: 0, y: (t - 0.35) * 3.4, behind: true, net: Math.max(0, 1 - (t - 0.35) * 1.6) };
        }
        case 'rimout':
          return { x: p.x + side * t * 2.4, y: p.y - 1.6 * t + 4.5 * t * t, behind: false };
        case 'boardout':
          return { x: p.x + side * t * 1.2, y: p.y - 0.4 * t + 6 * t * t, behind: false };
        default:
          return { x: p.x + side * t * 0.3, y: p.y + t * 4, behind: false };
      }
    }

    // ----- drawing -----
    function geom(w, h, spot) {
      const d = SPOTS[spot]?.d ?? 0;
      const R = Math.min(w * 0.11, h * 0.13) * (1 - 0.38 * d);
      return { cx: w / 2 + Math.sin((SPOTS[spot].ang * Math.PI) / 180) * w * 0.05 * (0.4 + d), rimY: h * 0.3 + d * h * 0.02, R, floor: h * 0.56, ball0: { x: w / 2, y: h * 0.86 }, r0: h * 0.07, d };
    }

    function court(c, w, h, g, spot) {
      const wall = c.createLinearGradient(0, 0, 0, g.floor);
      wall.addColorStop(0, '#bfdbfe');
      wall.addColorStop(1, '#e0f2fe');
      c.fillStyle = wall;
      c.fillRect(0, 0, w, g.floor);
      const wood = c.createLinearGradient(0, g.floor, 0, h);
      wood.addColorStop(0, '#f5c27a');
      wood.addColorStop(1, '#d48d3b');
      c.fillStyle = wood;
      c.fillRect(0, g.floor, w, h - g.floor);
      c.strokeStyle = 'rgba(120, 60, 10, 0.18)';
      c.lineWidth = 2;
      for (let i = 1; i < 9; i++) {
        const y = g.floor + ((h - g.floor) * i * i) / 81;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }
      // the painted key, in perspective, and the 3-point arc
      const keyW = g.R * 2.6;
      const near = h * 0.98;
      c.fillStyle = 'rgba(234, 88, 12, 0.35)';
      c.beginPath();
      c.moveTo(g.cx - keyW, g.floor + 4);
      c.lineTo(g.cx + keyW, g.floor + 4);
      c.lineTo(w / 2 + keyW * (1.2 + g.d * 1.6), near - (1 - g.d) * h * 0.25);
      c.lineTo(w / 2 - keyW * (1.2 + g.d * 1.6), near - (1 - g.d) * h * 0.25);
      c.closePath();
      c.fill();
      c.strokeStyle = 'white';
      c.lineWidth = 4;
      c.stroke();
      c.beginPath();
      c.ellipse(g.cx, g.floor + 4, w * 0.48, (h - g.floor) * (0.55 + g.d * 0.4), 0, 0, Math.PI);
      c.stroke();
    }

    function hoop(c, g, back, net) {
      const { cx, rimY, R } = g;
      if (back) {
        // pole, backboard, the back of the rim
        c.fillStyle = '#64748b';
        c.fillRect(cx - R * 0.12, rimY - R * 0.2, R * 0.24, g.floor - rimY + R * 0.2);
        c.fillStyle = 'rgba(255,255,255,0.92)';
        c.strokeStyle = '#334155';
        c.lineWidth = Math.max(3, R * 0.06);
        c.fillRect(cx - R * 1.9, rimY - R * 2.1, R * 3.8, R * 2.45);
        c.strokeRect(cx - R * 1.9, rimY - R * 2.1, R * 3.8, R * 2.45);
        c.strokeStyle = '#ea580c';
        c.strokeRect(cx - R * 0.7, rimY - R * 1.05, R * 1.4, R * 1.0);
        c.strokeStyle = '#c2410c';
        c.lineWidth = Math.max(4, R * 0.1);
        c.beginPath();
        c.ellipse(cx, rimY, R, R * 0.26, 0, Math.PI, Math.PI * 2);
        c.stroke();
        return;
      }
      // the net (swings when a ball goes through), then the front of the rim
      const sw = net || 0;
      c.strokeStyle = 'rgba(255,255,255,0.95)';
      c.lineWidth = Math.max(2, R * 0.04);
      const bottom = rimY + R * (1.25 + 0.35 * sw);
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const x0 = cx - R + 2 * R * u;
        const x1 = cx - R * 0.6 + 1.2 * R * u + Math.sin(u * 6 + sw * 8) * R * 0.08 * sw;
        c.beginPath();
        c.moveTo(x0, rimY + Math.sin(Math.PI * u) * R * 0.26);
        c.lineTo(x1, bottom);
        c.stroke();
      }
      for (let j = 1; j <= 3; j++) {
        const y = rimY + ((bottom - rimY) * j) / 4;
        const half = R * (1 - 0.4 * (j / 4));
        c.beginPath();
        c.moveTo(cx - half, y);
        c.lineTo(cx + half, y);
        c.stroke();
      }
      c.strokeStyle = '#ea580c';
      c.lineWidth = Math.max(4, R * 0.1);
      c.beginPath();
      c.ellipse(cx, rimY, R, R * 0.26, 0, 0, Math.PI);
      c.stroke();
    }

    function ball(c, x, y, r) {
      c.font = `${Math.round(r * 2)}px system-ui`;
      c.fillText('🏀', x, y);
    }

    function miniMap(c, w, h, spot) {
      const s = Math.min(w, h) * 0.09;
      const x0 = w * 0.03 + s;
      const y0 = h * 0.03;
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath();
      c.ellipse(x0, y0, s * 1.15, s * 1.25, 0, 0, Math.PI);
      c.fill();
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 2;
      c.stroke();
      c.font = `${Math.round(s * 0.35)}px system-ui`;
      c.fillText('🏀', x0, y0 + s * 0.12);
      SPOTS.forEach((sp, i) => {
        const a = (sp.ang * Math.PI) / 180;
        const r = s * (0.35 + 0.7 * sp.d);
        const x = x0 + Math.sin(a) * r;
        const y = y0 + Math.cos(a) * r;
        const done = rec.mode === 'world' && inGame() && i < posOf(solo ? shooterOf(rec.n || 0) : kid.id);
        c.fillStyle = i === spot ? '#f97316' : done ? '#22c55e' : '#cbd5e1';
        c.beginPath();
        c.arc(x, y, s * (i === spot ? 0.17 : 0.12), 0, Math.PI * 2);
        c.fill();
      });
    }

    function topLine(c, w, h, text) {
      c.font = `800 ${Math.round(h * 0.045)}px system-ui`;
      c.lineWidth = h * 0.01;
      c.strokeStyle = 'white';
      c.strokeText(text, w / 2, h * 0.07);
      c.fillStyle = '#0f172a';
      c.fillText(text, w / 2, h * 0.07);
    }
    function banner(c, w, h, text, color, at) {
      c.font = `900 ${Math.round(h * 0.085)}px system-ui`;
      c.lineWidth = h * 0.012;
      c.strokeStyle = 'white';
      c.strokeText(text, w / 2, h * at);
      c.fillStyle = color;
      c.fillText(text, w / 2, h * at);
    }

    function draw(now) {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return;
      const c = c2;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const p = busy() ? play : null;
      const spot = p ? p.shot.spot : inGame() ? (rec.mode === 'world' && worldOn() ? posOf(shooterOf(rec.n || 0)) : mySpot()) : 0;
      const g = geom(w, h, Math.min(spot, SPOTS.length - 1));
      court(c, w, h, g, spot);
      const X = (x) => g.cx + x * g.R;
      const Y = (y) => g.rimY + y * g.R;
      const br = g.R * 0.42;
      let bx = g.ball0.x;
      let by = g.ball0.y;
      let r = g.r0;
      let behind = false;
      let net = 0;
      let t = 0;
      if (p) {
        t = (now - p.at) / 1000;
        const tg = target(p.shot);
        if (t < p.T) {
          const u = t / p.T;
          bx = g.ball0.x + (X(tg.x) - g.ball0.x) * u;
          by = g.ball0.y + (Y(tg.y) - g.ball0.y) * u - Math.sin(Math.PI * u) * h * (0.16 + 0.06 * g.d);
          r = g.r0 + (br - g.r0) * Math.min(1, u * 1.3);
        } else {
          const a = after(p.shot, t - p.T);
          bx = X(a.x);
          by = Math.min(Y(a.y), g.floor + (h - g.floor) * 0.2);
          r = br;
          behind = a.behind;
          net = a.net || 0;
        }
      }
      hoop(c, g, true);
      if (behind) ball(c, bx, by, r);
      hoop(c, g, false, net);
      if (!behind) ball(c, bx, by, r);
      miniMap(c, w, h, spot);

      // aiming and power
      if (phase === 'aim' || phase === 'power') {
        const a = phase === 'aim' ? aimNow() : aim;
        c.strokeStyle = '#facc15';
        c.lineWidth = 4;
        c.setLineDash([10, 8]);
        c.beginPath();
        c.moveTo(g.ball0.x, g.ball0.y - g.r0);
        c.quadraticCurveTo((g.ball0.x + X(a)) / 2, g.rimY - h * 0.25, X(a), Y(-0.3));
        c.stroke();
        c.setLineDash([]);
        c.font = `${Math.round(g.R * 0.7)}px system-ui`;
        c.fillText('🎯', X(a), Y(-0.6));
        if (phase === 'power') {
          const pw = powerNow();
          const Lv = lv(level());
          const bw = w * 0.055;
          const bh = h * 0.55;
          const x0 = w * 0.9;
          const y0 = h * 0.3;
          const sw = sweet(SPOTS[mySpot()].d);
          c.fillStyle = 'rgba(255,255,255,0.85)';
          c.fillRect(x0, y0, bw, bh);
          c.fillStyle = '#fde68a';
          c.fillRect(x0, y0 + bh * (1 - sw - Lv.band / 2 - NEAR), bw, bh * (Lv.band + 2 * NEAR));
          c.fillStyle = '#22c55e';
          c.fillRect(x0, y0 + bh * (1 - sw - Lv.band / 2), bw, bh * Lv.band);
          c.fillStyle = '#0f172a';
          c.fillRect(x0 - bw * 0.25, y0 + bh * (1 - pw) - 3, bw * 1.5, 6);
          c.strokeStyle = '#0f172a';
          c.lineWidth = 3;
          c.strokeRect(x0, y0, bw, bh);
          c.font = `800 ${Math.round(h * 0.03)}px system-ui`;
          c.fillText('Power', x0 + bw / 2, y0 - h * 0.03);
        }
        const sh = couch() ? kidById(shooter()) : null;
        topLine(c, w, h, `${sh ? `${sh.avatar} ${sh.name}: ` : ''}${phase === 'aim' ? '🏀 Tap to aim 🎯' : 'Tap when it’s in the green 💪'}`);
      } else if (rec.mode === 'race' && race && race.id === rec.id && now < race.start) {
        banner(c, w, h, String(Math.ceil((race.start - now) / 1000)), '#ea580c', 0.62);
      } else if (rec.mode === 'race' && race && race.id === rec.id && now - race.start < 800 && now < race.end) {
        banner(c, w, h, 'Go! 🏀', '#16a34a', 0.62);
      } else if (!p && worldOn() && !local(shooterOf(rec.n || 0))) {
        const s = kidById(shooterOf(rec.n || 0));
        topLine(c, w, h, `${s?.avatar || ''} ${s?.name || 'Your friend'} is shooting…`);
      } else if (p && !local(p.shot.by) && t < p.T) {
        const s = kidById(p.shot.by);
        topLine(c, w, h, `${s?.avatar || ''} ${s?.name || ''} shoots!`);
      }
      if (p && t >= p.T + 0.25) {
        const [text, color] = LINES[p.shot.outcome];
        banner(c, w, h, text, color, 0.68);
      }
    }

    function loop(now) {
      const t = Date.now();
      if (play && !play.said && t >= play.at + (play.T + Math.min(0.5, afterT(play.shot.outcome))) * 1000) {
        play.said = true;
        landed();
      }
      if (race && race.id === rec.id && t >= race.end && saidEnd !== race.key && !busy()) {
        phase = '';
        finishRace();
      }
      if (race && race.id === rec.id && t >= race.end) {
        if (phase) phase = '';
        raceWinner();
      }
      if (!busy()) nextTurn();
      if (rec.mode === 'world' && rec.winner && inGame() && !busy() && saidEnd !== rec.id) finishWorld();
      draw(t);
      raf = requestAnimationFrame(loop);
    }

    onCleanup(
      L.watch(
        NAME,
        (r) => {
          const before = rec;
          rec = r || {};
          if (rec.id !== before.id) {
            phase = '';
            play = null;
            // a race someone just started (or, on opening the game, one that started moments ago)
            if (!solo && rec.mode === 'race' && players().includes(kid.id) && (!race || race.id !== rec.id) && (loaded || Date.now() - (rec.startedAt || 0) < 20000)) beginRace();
          }
          // someone else's Around the World shot: show it here too
          const s = rec.shot;
          // (only shots that arrive while watching: not an old one found on opening the game)
          if (!solo && loaded && rec.mode === 'world' && s && s.by !== kid.id && players().includes(kid.id) && s.n === (rec.n || 0) - 1 && !(before.id === rec.id && before.shot?.n === s.n)) show(s);
          loaded = true;
          head();
          overlay();
        },
        fail
      )
    );

    canvas.addEventListener('pointerdown', tap);
    window.addEventListener('resize', resize);
    onCleanup(() => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      if (race?.timer) clearTimeout(race.timer);
    });
    every(() => (head(), overlay()), 1000);
    resize();
    raf = requestAnimationFrame(loop);
    head();
    overlay();
    later(() => say('Hoops! Pick a game.'), 200);
    listen((e) => {
      const m = e.target.closest('[data-hp-mate]');
      if (m) {
        const id = m.dataset.hpMate;
        mates.has(id) ? mates.delete(id) : mates.add(id);
        chime([mates.has(id) ? 659.25 : 440]);
        return overlay();
      }
      if (e.target.closest('[data-hp-next]') && race?.next) return beginRace(race.next), overlay();
      const b = e.target.closest('[data-hp]');
      if (!b) return;
      const [mode, lvl] = b.dataset.hp.split(':');
      start(mode, lvl);
    });
  }

  return { hoops: (kid) => hoops(kid, false), soloHoops: (kid) => hoops(kid, true) };
}
