/*
 * soccer.js — ⚽ Soccer shootout together. Players take turns: one shoots, the next one is in goal.
 *
 * Shooter: a marker sweeps across the goal (tap to aim; it goes a little past the posts, so corners are a
 * risk), then a power bar goes up and down (tap to stop). More power is faster and higher; the top of the
 * bar sends it over the crossbar.
 * Goalie: sees the shooter from the goal (left and right flipped, as if facing them). Once the ball is
 * kicked (not before), swipe to dive, a longer swipe dives further, or tap where to go. A harder shot
 * gives less time.
 * 5 shots each, then sudden death. Alone, you play against the robot 🤖.
 *
 * The goalie's iPad decides each save, so a slow connection can't change it. Firebase hears about each
 * shot twice (the kick, then the result): a whole shootout is a few dozen reads.
 *
 * Live record `shootout` (one per group, see ROOM_GAMES in games.js):
 *   { id, players: [ids], level: 'easy'|'hard', n (shots taken), log: [{ by, outcome }], winner,
 *     shot: { n, by, keeper, aim, power, at }, result: { n, outcome, tx, ty, ts, at } }
 * Goal coordinates: x is -1..1 from post to post (the shooter's left to right), y is 0..GH up from the grass.
 */

const SHOTS = 5;
const GH = 0.66; // the goal's height, in half goal widths
const OVER = 0.93; // more power than this: over the crossbar
const RUN = 700; // the run-up, before the kick, ms
const SHOW = 2300; // how long the outcome shows, ms
const K0 = { x: 0, y: 0.28 }; // where the goalie stands
const BALL = 0.06; // the ball's radius, in goal units
const CPU = 'cpu';
const LEVELS = {
  easy: { slow: 1.8, fast: 1.0, reach: 0.25, speed: 2.8, aimPeriod: 2.8, powerPeriod: 1.8 },
  hard: { slow: 1.35, fast: 0.8, reach: 0.2, speed: 2.3, aimPeriod: 2.1, powerPeriod: 1.3 },
};

const lv = (level) => LEVELS[level] || LEVELS.easy;
const flightT = (power, level) => lv(level).slow - lv(level).fast * Math.min(1, power);
const heightOf = (power) => 0.06 + (Math.min(power, OVER) / OVER) * 0.56;
const tri = (t, period) => {
  const p = (t / period) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2; // 0..1..0
};

// Where the goalie is, t seconds after the kick, if they dived to (tx, ty) at ts.
function keeperAt(plan, t, level) {
  if (!plan || t <= plan.ts) return { ...K0 };
  const dx = plan.tx - K0.x;
  const dy = plan.ty - K0.y;
  const d = Math.hypot(dx, dy);
  if (!d) return { ...K0 };
  const m = Math.min(d, lv(level).speed * (t - plan.ts));
  return { x: K0.x + (dx / d) * m, y: K0.y + (dy / d) * m };
}

function outcomeOf(shot, plan, level) {
  if (shot.power > OVER) return 'over';
  const ax = Math.abs(shot.aim);
  if (ax > 1.03) return 'wide';
  if (ax > 0.97) return 'post';
  const T = flightT(shot.power, level);
  const k = keeperAt(plan, T, level);
  return Math.hypot(shot.aim - k.x, heightOf(shot.power) - k.y) < lv(level).reach + BALL ? 'save' : 'goal';
}

// The robot goalie: guesses the right side more often than not, and reacts a bit late.
function robotPlan(shot, level) {
  const right = Math.random() < (level === 'hard' ? 0.62 : 0.5);
  const side = right ? Math.sign(shot.aim || 1) : Math.random() < 0.5 ? -1 : 1;
  const x = right ? shot.aim + (Math.random() - 0.5) * 0.5 : side * (0.3 + Math.random() * 0.6);
  return {
    tx: Math.max(-1.05, Math.min(1.05, x)),
    ty: Math.max(0.15, Math.min(GH, heightOf(shot.power) + (Math.random() - 0.5) * 0.3)),
    ts: 0.25 + Math.random() * 0.25,
  };
}

const LINES = {
  goal: ['GOAL! ⚽', '#16a34a'],
  save: ['SAVED! 🧤', '#2563eb'],
  over: ['Over the bar!', '#dc2626'],
  wide: ['Wide!', '#dc2626'],
  post: ['Off the post! 💥', '#dc2626'],
};

export function soccerGames(k, { frame, partnersOf }) {
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup } = k;

  function shootout(kid) {
    const { fail, here } = frame(
      kid,
      '⚽ Soccer shootout',
      `<div class="pong-head ss-head"></div>
      <div class="pong-wrap ss-wrap">
        <canvas class="pong-canvas"></canvas>
        <div class="pong-over"></div>
      </div>`
    );
    const canvas = app.querySelector('.pong-canvas');
    const c2 = canvas.getContext('2d');
    const NAME = 'shootout';
    let rec = {};
    let play = null; // the shot being shown: { n, shot, kickAt, T, plan, outcome, mode, replayAt, endAt }
    let aimAt = 0; // when the aiming (or power) sweep started
    let phase = ''; // 'aim' | 'power' while I'm shooting
    let aim = 0;
    let touch = null; // where the goalie's finger went down
    let robotAt = 0;
    let saidWin = null;
    let saidTurn = null;
    let raf = 0;

    const ROBOT = { id: CPU, name: 'Robot', avatar: '🤖', color: '#64748b' };
    const who = (id) => (id === CPU ? ROBOT : kidById(id));
    const fresh = (id) => id === kid.id || id === CPU || (here()[id] && Date.now() - here()[id] < k.PRESENCE_MS) || k.forced();
    const players = () => (rec.players || []).filter((id) => who(id));
    const playing = () => !!rec.id && !rec.winner && players().includes(kid.id);
    const shooterOf = (n) => players()[n % players().length];
    const keeperOf = (n) => players()[(n + 1) % players().length];
    const busy = () => play && Date.now() < (play.endAt || Infinity);
    const level = () => rec.level || 'easy';

    function tally() {
      const t = {};
      for (const id of players()) t[id] = { goals: 0, shots: [] };
      // don't give away a shot that's still being replayed on this screen
      const hide = play && play.mode === 'remote' && (!play.replayAt || Date.now() < play.replayAt + play.T * 1000) ? play.n : Infinity;
      for (const e of (rec.log || []).slice(0, hide)) if (t[e.by]) t[e.by].shots.push(e.outcome), (t[e.by].goals += e.outcome === 'goal' ? 1 : 0);
      return t;
    }

    function winnerOf(log) {
      const ps = players();
      const t = {};
      for (const id of ps) t[id] = { goals: 0, taken: 0 };
      for (const e of log) if (t[e.by]) (t[e.by].taken += 1), (t[e.by].goals += e.outcome === 'goal' ? 1 : 0);
      if (log.length < SHOTS * ps.length) {
        // nobody can catch the leader any more
        for (const p of ps) {
          if (ps.every((q) => q === p || t[p].goals > t[q].goals + (SHOTS - t[q].taken))) return p;
        }
        return null;
      }
      if (log.length % ps.length) return null; // finish the round
      const best = Math.max(...ps.map((p) => t[p].goals));
      const top = ps.filter((p) => t[p].goals === best);
      return top.length === 1 ? top[0] : null;
    }

    function head() {
      const box = app.querySelector('.ss-head');
      if (!box) return;
      const ps = players().length ? players() : [kid.id];
      const t = tally();
      const n = rec.n || 0;
      const sudden = ps.length && n >= SHOTS * ps.length;
      const on = playing() ? shooterOf(n) : null;
      box.innerHTML =
        ps
          .map((id) => {
            const p = who(id);
            const s = t[id]?.shots || [];
            const dots = s.map((o) => (o === 'goal' ? '⚽' : '✖️')).join('') + (sudden ? '' : '⚪'.repeat(Math.max(0, SHOTS - s.length)));
            return `<span class="mem-score${id === on ? ' on' : ''}${fresh(id) ? '' : ' away'}" style="--kid:${p.color}">${esc(p.avatar)} ${esc(p.name)} <b>${t[id]?.goals || 0}</b> <small class="ss-dots">${dots}</small></span>`;
          })
          .join('') + `<span class="mem-turn">${sudden ? 'Sudden death! ⚡' : `${SHOTS} shots each`}</span>`;
    }

    function overlay() {
      const box = app.querySelector('.pong-over');
      if (!box) return;
      const shooter = playing() ? shooterOf(rec.n || 0) : null;
      const lastAt = Math.max(rec.result?.at || 0, rec.shot?.at || 0, rec.startedAt || 0);
      const gone = shooter && shooter !== kid.id && !fresh(shooter) && !busy() && Date.now() - lastAt > 10000;
      const levelBtns = `<div class="ss-levels">
          <button class="btn go big-btn" data-ss-start="easy">⚽ Easy</button>
          <button class="btn big-btn" data-ss-start="hard">🔥 Hard</button></div>`;
      if (rec.winner && !busy()) {
        const w = who(rec.winner);
        const t = tally();
        box.innerHTML = `<div class="pong-pick"><p>🏆 ${esc(w?.avatar || '')} ${esc(w?.name || 'Someone')} wins!</p>
          <p class="hint">${players().map((id) => `${esc(who(id).avatar)} ${t[id].goals}`).join(' – ')}</p>
          <p class="hint">Play again:</p>${levelBtns}</div>`;
        box.hidden = false;
      } else if ((!playing() && !rec.winner) || gone) {
        const others = partnersOf(kid, here());
        box.innerHTML = `<div class="pong-pick">
          ${gone ? `<p>${esc(who(shooter)?.name || 'Your friend')} left the game.</p>` : ''}
          ${levelBtns}
          <p class="hint">${
            others.length
              ? `Shootout with ${esc(others.map((o) => `${o.avatar} ${o.name}`).join(' and '))}! Take turns shooting and saving. ${SHOTS} shots each.`
              : `Shootout against the robot 🤖! Friends can join on their iPads. ${SHOTS} shots each.`
          }</p></div>`;
        box.hidden = false;
      } else box.hidden = true;
    }

    function start(lvl) {
      const others = partnersOf(kid, here()).map((o) => o.id);
      rec = {
        id: uid(),
        players: [kid.id, ...(others.length ? others : [CPU])],
        level: lvl === 'hard' ? 'hard' : 'easy',
        n: 0,
        log: [],
        winner: null,
        shot: null,
        result: null,
        startedAt: Date.now(),
      };
      play = null;
      phase = '';
      live.reset(NAME, rec).catch(fail);
      head();
      overlay();
      nextTurn();
    }

    // What to do now that nothing is being shown: aim, wait, or let the robot shoot.
    function nextTurn() {
      if (!playing() || busy()) return;
      const n = rec.n || 0;
      if (rec.shot?.n === n) return; // a shot is on its way
      const s = shooterOf(n);
      if (s === kid.id) {
        if (!phase) {
          phase = 'aim';
          aimAt = performance.now();
          if (saidTurn !== `${rec.id}/${n}`) (saidTurn = `${rec.id}/${n}`), say('Your shot! Tap to aim.');
        }
      } else if (s === CPU && keeperOf(n) === kid.id) {
        if (!robotAt) robotAt = Date.now() + 1300;
        else if (Date.now() >= robotAt) {
          robotAt = 0;
          shoot({ n, by: CPU, keeper: kid.id, aim: Number((Math.random() * 2.1 - 1.05).toFixed(3)), power: Number((0.3 + Math.random() * 0.67).toFixed(3)), at: Date.now() });
        }
      } else if (keeperOf(n) === kid.id && saidTurn !== `${rec.id}/${n}`) {
        saidTurn = `${rec.id}/${n}`;
        say(`You're in goal! ${who(s)?.name || 'They'} is shooting.`);
      }
    }

    function begin(shot, mode, plan) {
      const T = flightT(shot.power, level());
      play = { n: shot.n, shot, kickAt: Date.now() + RUN, T, plan: plan || null, outcome: plan ? outcomeOf(shot, plan, level()) : null, mode, replayAt: 0, endAt: 0 };
      if (mode === 'live') play.endAt = play.kickAt + T * 1000 + SHOW;
      later(() => chime([520]), RUN);
    }

    // A shot (mine, or the robot's at me) goes out.
    function shoot(shot) {
      const keeper = shot.keeper;
      rec = { ...rec, shot };
      live.update(NAME, { shot }).catch(fail);
      if (keeper === kid.id) begin(shot, 'live', null); // the robot shot at me: I'm in goal
      else if (keeper === CPU || !fresh(keeper)) {
        // no goalie on the other end: the robot goes in goal, and this iPad decides
        const plan = robotPlan(shot, level());
        begin(shot, 'live', plan);
        later(() => resolve(), RUN + play.T * 1000);
      } else begin(shot, 'remote', null);
    }

    // The ball reached the goal on the goalie's iPad (or the robot's): decide, and tell everyone.
    function resolve() {
      if (!play || rec.result?.n === play.n || (rec.n || 0) !== play.n) return;
      const plan = play.plan;
      const outcome = outcomeOf(play.shot, plan, level());
      play.outcome = outcome;
      play.endAt = play.kickAt + play.T * 1000 + SHOW;
      const result = { n: play.n, outcome, tx: plan?.tx ?? K0.x, ty: plan?.ty ?? K0.y, ts: plan?.ts ?? 99, at: Date.now() };
      const log = [...(rec.log || []), { by: play.shot.by, outcome }];
      const winner = winnerOf(log);
      rec = { ...rec, result, log, n: play.n + 1, winner };
      live.update(NAME, { result, log, n: play.n + 1, winner }).catch(fail);
      react(outcome, play.shot.by);
      head();
    }

    function react(outcome, by) {
      if (outcome === 'goal') chime([659.25, 880, 1046.5]);
      else if (outcome === 'save') chime([300, 250]);
      else chime([220, 180]);
      const mine = by === kid.id;
      const line =
        outcome === 'goal' ? (mine ? 'Goal! You scored!' : `Goal for ${who(by)?.name || 'them'}!`) : outcome === 'save' ? (mine ? 'Saved!' : 'Great save!') : LINES[outcome][0].replace(/[^\w! ]/g, '').trim();
      say(line);
    }

    // Pointer: aim, power, or the goalie's dive.
    function tap(e) {
      const r = canvas.getBoundingClientRect();
      if (phase === 'aim') {
        aim = aimNow();
        phase = 'power';
        aimAt = performance.now();
        chime([600]);
        return;
      }
      if (phase === 'power') {
        const power = powerNow();
        phase = '';
        const n = rec.n || 0;
        shoot({ n, by: kid.id, keeper: keeperOf(n), aim: Number(aim.toFixed(3)), power: Number(power.toFixed(3)), at: Date.now() });
        return;
      }
      if (keeping()) touch = { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId };
    }
    const keeping = () => play && play.mode === 'live' && play.shot.keeper === kid.id && !play.plan && !play.outcome;
    function dive(e, end) {
      if (!touch || !keeping() || Date.now() < play.kickAt) return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const dx = x - touch.x;
      const dy = y - touch.y;
      const g = keeperGeom(r.width, r.height);
      const half = g.gw / 2;
      let tx;
      let ty;
      if (Math.hypot(dx, dy) > 24) {
        tx = K0.x - (dx / half) * 2; // the goalie's screen is flipped
        ty = K0.y - (dy / half) * 2;
      } else if (end) {
        tx = -(x - g.cx) / half; // a tap: go there
        ty = (g.gy - y) / half;
      } else return;
      play.plan = { tx: Math.max(-1.05, Math.min(1.05, tx)), ty: Math.max(0.15, Math.min(GH, ty)), ts: Number(((Date.now() - play.kickAt) / 1000).toFixed(3)) };
      touch = null;
      chime([440]);
    }

    const aimNow = () => -1.2 + 2.4 * tri((performance.now() - aimAt) / 1000, lv(level()).aimPeriod);
    const powerNow = () => tri((performance.now() - aimAt) / 1000 + lv(level()).powerPeriod / 2, lv(level()).powerPeriod) * 0.999 + 0.001;

    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    }

    // ----- drawing -----
    // Shooter's view: behind the ball, looking at the goal.
    function shooterGeom(w, h) {
      const gw = Math.min(w * 0.62, h * 1.25);
      return { cx: w / 2, gw, gy: h * 0.18 + (gw / 2) * GH, spotY: h * 0.86 };
    }
    // Goalie's view: in the goal, looking out at the shooter (left and right flipped).
    function keeperGeom(w, h) {
      const gw = Math.min(w * 0.92, h * 1.9);
      return { cx: w / 2, gw, gy: h * 0.95, spotY: h * 0.5 };
    }

    // The ball, `u` of the way from the spot to the goal (past 1: after it gets there).
    function ballAt(p, u) {
      const s = p.shot;
      const bx = s.aim;
      const by = s.power > OVER ? heightOf(OVER) + (s.power - OVER) * 12 : heightOf(s.power);
      if (u <= 1 || !p.outcome) return { x: bx * Math.min(u, 1), y: by * Math.min(u, 1) + Math.sin(Math.PI * Math.min(u, 1)) * 0.08 * s.power, d: Math.min(u, 1) };
      const a = Math.min(1, (u - 1) * 2.5);
      if (p.outcome === 'save') {
        const kp = keeperAt(p.plan, p.T, level());
        const vx = bx - kp.x || 0.3;
        const vy = by - kp.y;
        const m = Math.hypot(vx, vy) || 1;
        return { x: bx + (vx / m) * 0.7 * a, y: Math.max(0.02, by + (vy / m) * 0.4 * a), d: 1 - 0.2 * a };
      }
      if (p.outcome === 'post') return { x: bx - Math.sign(bx) * 0.5 * a, y: by, d: 1 - 0.25 * a };
      if (p.outcome === 'goal') return { x: bx, y: Math.max(0.03, by - 0.1 * a), d: 1 + 0.08 * a };
      return { x: bx * (1 + 0.3 * a), y: by + (p.outcome === 'over' ? 0.4 * a : 0), d: 1 + 0.1 * a };
    }

    // Seconds since the kick, as shown on this screen (and whether the goalie's dive is known yet).
    function clock(now) {
      const p = play;
      if (p.mode === 'live') return { t: (now - p.kickAt) / 1000, known: true };
      // remote: fly most of the way, hold until the goalie's iPad says what happened, then replay it
      if (!p.replayAt) {
        const t = (now - p.kickAt) / 1000;
        if (t >= p.T * 0.85 && p.outcome) {
          p.replayAt = now + 300;
          p.endAt = p.replayAt + p.T * 1000 + SHOW;
        }
        return { t: Math.min(t, p.T * 0.85), known: false, hold: t >= p.T * 0.85 };
      }
      return { t: (now - p.replayAt) / 1000, known: true, replay: true };
    }

    function grass(c, w, h, top) {
      const g = c.createLinearGradient(0, top, 0, h);
      g.addColorStop(0, '#4ade80');
      g.addColorStop(1, '#15803d');
      c.fillStyle = '#bae6fd';
      c.fillRect(0, 0, w, top);
      c.fillStyle = g;
      c.fillRect(0, top, w, h - top);
      c.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 8; i += 2) c.fillRect(0, top + ((h - top) * i) / 8, w, (h - top) / 8);
    }

    function person(c, x, y, r, p, alpha = 1) {
      c.globalAlpha = alpha;
      c.fillStyle = p?.color || '#64748b';
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath();
      c.arc(x, y, r * 0.66, 0, Math.PI * 2);
      c.fill();
      c.font = `${Math.round(r * 0.95)}px system-ui`;
      c.fillText(p?.avatar || '', x, y + 1);
      c.globalAlpha = 1;
    }

    function banner(c, w, h, text, color, sub, at) {
      c.font = `900 ${Math.round(h * 0.085)}px system-ui`;
      c.lineWidth = h * 0.012;
      c.strokeStyle = 'white';
      c.strokeText(text, w / 2, h * at);
      c.fillStyle = color;
      c.fillText(text, w / 2, h * at);
      if (sub) {
        c.font = `800 ${Math.round(h * 0.04)}px system-ui`;
        c.strokeText(sub, w / 2, h * (at + 0.1));
        c.fillStyle = '#0f172a';
        c.fillText(sub, w / 2, h * (at + 0.1));
      }
    }

    function topLine(c, w, h, text) {
      c.font = `800 ${Math.round(h * 0.045)}px system-ui`;
      c.lineWidth = h * 0.01;
      c.strokeStyle = 'white';
      c.strokeText(text, w / 2, h * 0.07);
      c.fillStyle = '#0f172a';
      c.fillText(text, w / 2, h * 0.07);
    }

    function draw(now) {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return;
      const c = c2;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const n = rec.n || 0;
      const p = busy() ? play : null;
      // whose eyes: the goalie of the shot being shown (or of the next one) sees it from the goal
      const keeperId = p ? p.shot.keeper : playing() ? keeperOf(n) : null;
      const shooterId = p ? p.shot.by : playing() ? shooterOf(n) : kid.id;
      const fromGoal = keeperId === kid.id;
      const g = fromGoal ? keeperGeom(w, h) : shooterGeom(w, h);
      const half = g.gw / 2;
      const X = (x) => (fromGoal ? g.cx - x * half : g.cx + x * half);
      const Y = (y) => g.gy - y * half;
      let ck = null;
      if (p) ck = clock(now);
      const t = ck ? ck.t : 0;
      const kp = p && ck.known ? keeperAt(p.plan, Math.min(t, p.T), level()) : { ...K0 };
      const keeperP = who(keeperId) || ROBOT;
      const shooterP = who(shooterId) || ROBOT;

      if (!fromGoal) {
        grass(c, w, h, Y(GH) - h * 0.04);
        // net
        c.strokeStyle = 'rgba(255,255,255,0.5)';
        c.lineWidth = 1.5;
        for (let x = -1; x <= 1.001; x += 0.1) (c.beginPath(), c.moveTo(X(x), Y(0)), c.lineTo(X(x), Y(GH)), c.stroke());
        for (let y = 0; y <= GH; y += 0.1) (c.beginPath(), c.moveTo(X(-1), Y(y)), c.lineTo(X(1), Y(y)), c.stroke());
        const shake = p && p.outcome === 'goal' && t > p.T ? Math.sin(now / 40) * 3 : 0;
        c.strokeStyle = 'white';
        c.lineWidth = Math.max(6, half * 0.05);
        c.beginPath();
        c.moveTo(X(-1), Y(0));
        c.lineTo(X(-1), Y(GH) + shake);
        c.lineTo(X(1), Y(GH) + shake);
        c.lineTo(X(1), Y(0));
        c.stroke();
        // penalty spot and the goalie
        c.fillStyle = 'white';
        c.beginPath();
        c.ellipse(g.cx, g.spotY + h * 0.03, h * 0.025, h * 0.01, 0, 0, Math.PI * 2);
        c.fill();
        person(c, X(kp.x), Y(kp.y), lv(level()).reach * half * 0.85, keeperP);
        c.font = `${Math.round(half * 0.12)}px system-ui`;
        c.fillText('🧤', X(kp.x) - half * 0.2, Y(kp.y) - half * 0.08);
        c.fillText('🧤', X(kp.x) + half * 0.2, Y(kp.y) - half * 0.08);
        // the ball
        let b = { x: 0, y: 0, d: 0 };
        if (p) b = ballAt(p, Math.max(0, t) / p.T);
        const bx = g.cx + (X(b.x) - g.cx) * b.d;
        const by = g.spotY + (Y(b.y) - g.spotY) * Math.min(1, b.d) - (b.d > 1 ? (b.d - 1) * h * 0.2 : 0);
        const br = h * 0.06 * (1 - 0.55 * Math.min(1.2, b.d));
        c.font = `${Math.round(br * 2)}px system-ui`;
        c.fillText('⚽', bx, by);
        // the shooter behind the ball, before the kick
        if (!p || t < 0.15) person(c, g.cx - h * 0.1 + (p ? Math.min(1, (now - (p.kickAt - RUN)) / RUN) * h * 0.06 : 0), g.spotY + h * 0.02, h * 0.05, shooterP, 0.95);
        // aiming
        if (phase === 'aim' || phase === 'power') {
          const a = phase === 'aim' ? aimNow() : aim;
          c.strokeStyle = '#facc15';
          c.lineWidth = 4;
          c.setLineDash([10, 8]);
          c.beginPath();
          c.moveTo(g.cx, g.spotY);
          c.lineTo(X(a), Y(GH * 0.45));
          c.stroke();
          c.setLineDash([]);
          c.font = `${Math.round(half * 0.16)}px system-ui`;
          c.fillText('🎯', X(a), Y(GH * 0.45));
          if (phase === 'power') {
            const pw = powerNow();
            const bw = w * 0.05;
            const bh = h * 0.5;
            const x0 = w * 0.9;
            const y0 = h * 0.3;
            c.fillStyle = 'rgba(255,255,255,0.8)';
            c.fillRect(x0, y0, bw, bh);
            c.fillStyle = '#fecaca';
            c.fillRect(x0, y0, bw, bh * (1 - OVER));
            c.fillStyle = pw > OVER ? '#dc2626' : pw > 0.7 ? '#f97316' : '#22c55e';
            c.fillRect(x0, y0 + bh * (1 - pw), bw, bh * pw);
            c.strokeStyle = '#0f172a';
            c.lineWidth = 3;
            c.strokeRect(x0, y0, bw, bh);
            c.font = `800 ${Math.round(h * 0.03)}px system-ui`;
            c.fillStyle = '#0f172a';
            c.fillText('Power', x0 + bw / 2, y0 - h * 0.03);
          }
          topLine(c, w, h, phase === 'aim' ? '⚽ Your shot! Tap to aim 🎯' : 'Tap to pick the power 💪');
        }
      } else {
        // from the goal, looking out
        grass(c, w, h, g.spotY - h * 0.08);
        person(c, g.cx + h * 0.04, g.spotY - h * 0.035, h * 0.03, shooterP, 0.95);
        let b = { x: 0, y: 0, d: 0 };
        if (p) b = ballAt(p, Math.max(0, t) / p.T);
        const bx = g.cx + (X(b.x) - g.cx) * Math.min(1.3, b.d);
        const by = g.spotY + (Y(b.y) - g.spotY) * Math.min(1.3, b.d);
        const br = h * (0.012 + 0.05 * Math.min(1.3, b.d));
        // the goalie (a little see-through, so the ball shows)
        person(c, X(kp.x), Y(kp.y), lv(level()).reach * half * 0.85, keeperP, 0.85);
        c.font = `${Math.round(half * 0.1)}px system-ui`;
        c.fillText('🧤', X(kp.x) - half * 0.19, Y(kp.y) - half * 0.07);
        c.fillText('🧤', X(kp.x) + half * 0.19, Y(kp.y) - half * 0.07);
        c.font = `${Math.round(br * 2)}px system-ui`;
        c.fillText('⚽', bx, by);
        // the posts and crossbar, close up
        c.strokeStyle = 'white';
        c.lineWidth = Math.max(10, half * 0.05);
        c.beginPath();
        c.moveTo(X(-1), h);
        c.lineTo(X(-1), Y(GH));
        c.lineTo(X(1), Y(GH));
        c.lineTo(X(1), h);
        c.stroke();
        if (p && p.mode === 'live' && !p.outcome) topLine(c, w, h, t < 0 ? '🧤 Get ready… wait for the kick!' : p.plan ? '🧤 Dive!' : '🧤 Swipe to dive! (or tap)');
        else if (!p && playing()) topLine(c, w, h, `🧤 You're in goal! ${shooterP.avatar} ${shooterP.name} is shooting…`);
      }
      if (p && !fromGoal && p.shot.by !== kid.id && t < 0) topLine(c, w, h, `${shooterP.avatar} ${shooterP.name} shoots at ${keeperP.avatar} ${keeperP.name}…`);
      if (p && ck.replay && t < p.T) topLine(c, w, h, '📺 Replay');
      if (p && ck.hold && !ck.known) topLine(c, w, h, '⏳ …');
      if (!p && playing() && !phase && shooterId !== kid.id && keeperId !== kid.id)
        topLine(c, w, h, `${shooterP.avatar} ${shooterP.name} is shooting at ${keeperP.avatar} ${keeperP.name}`);
      if (p && p.outcome && ck.known && t >= p.T) {
        const [text, color] = LINES[p.outcome];
        const winner = rec.winner && p.n === (rec.n || 0) - 1 ? who(rec.winner) : null;
        banner(c, w, h, text, color, winner ? `🏆 ${winner.avatar} ${winner.name} wins!` : '', fromGoal ? 0.17 : 0.68);
      }
    }

    let lastOutcomeSaid = null;
    function loop(now) {
      const t = Date.now();
      if (play && play.mode === 'live' && !play.outcome && play.shot.keeper === kid.id && t >= play.kickAt + play.T * 1000) resolve();
      // the goalie never answered: the robot decides instead
      if (play && play.mode === 'remote' && !play.outcome && play.shot.by === kid.id && t > play.kickAt + play.T * 1000 + 8000 && rec.result?.n !== play.n) {
        play.plan = robotPlan(play.shot, level());
        play.mode = 'live';
        resolve();
      }
      // a remote shot's replay ends: say what happened
      if (play && play.mode === 'remote' && play.replayAt && lastOutcomeSaid !== `${rec.id}/${play.n}` && t >= play.replayAt + play.T * 1000) {
        lastOutcomeSaid = `${rec.id}/${play.n}`;
        react(play.outcome, play.shot.by);
        head();
      }
      if (!busy()) nextTurn();
      if (rec.winner && saidWin !== rec.id && !busy()) {
        saidWin = rec.id;
        if (rec.winner === kid.id) {
          celebrate?.();
          say('You win the shootout!');
        } else say(`${who(rec.winner)?.name || 'They'} wins!`);
        overlay();
      }
      draw(t);
      raf = requestAnimationFrame(loop);
    }

    onCleanup(
      live.watch(
        NAME,
        (r) => {
          const before = rec;
          rec = r || {};
          if (rec.id !== before.id) {
            play = null;
            phase = '';
            robotAt = 0;
          }
          const s = rec.shot;
          if (s && s.n === (rec.n || 0) && (!play || play.n !== s.n) && s.by !== kid.id && players().includes(kid.id)) {
            // someone shot: I'm in goal, or watching
            begin(s, s.keeper === kid.id ? 'live' : 'remote', null);
          }
          const res = rec.result;
          if (res && play && res.n === play.n && !play.outcome) {
            play.plan = { tx: res.tx, ty: res.ty, ts: res.ts };
            play.outcome = res.outcome;
          }
          head();
          overlay();
        },
        fail
      )
    );

    canvas.addEventListener('pointerdown', tap);
    canvas.addEventListener('pointermove', (e) => dive(e, false));
    canvas.addEventListener('pointerup', (e) => dive(e, true));
    window.addEventListener('resize', resize);
    onCleanup(() => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    });
    every(() => (head(), overlay()), 2000);
    resize();
    raf = requestAnimationFrame(loop);
    head();
    overlay();
    later(() => say('Soccer shootout! Take turns shooting and saving.'), 200);
    listen((e) => {
      const b = e.target.closest('[data-ss-start]');
      if (b) start(b.dataset.ssStart);
    });
  }

  return { shootout };
}
