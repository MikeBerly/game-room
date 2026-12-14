/*
 * airhockey.js — 🏒 Air hockey together, on a split table: each iPad is its own end of the rink.
 *
 * Your iPad shows your goal (at the bottom) and your paddle. Hit the puck off the top of your screen and
 * it slides onto your friend's screen (mirrored, as if you were facing each other). Let it into your goal
 * and whoever sent it scores. First to 5 wins. With three or more players, the puck goes on round the
 * circle. Alone, the top is a wall, for practice.
 *
 * The puck is only ever on one screen, so Firebase hears about it only when it crosses between screens
 * or someone scores: a few writes a minute, not a stream of moves.
 *
 * Live record `airhockey` (one per group, see ROOM_GAMES in games.js):
 *   { id, players: [ids], score: { id: n }, winner, puck: { id, owner, seq, x, vx, vy, from, serve, at } }
 * Positions on the wire: x is 0..1 across the receiver's screen; vx, vy in screen heights a second.
 */

const WIN = 5;
const R = 0.036; // puck radius, in screen heights
const P = 0.075; // paddle radius
const GOAL_W = 0.5; // the goal mouth, in screen heights (centred)
const ZONE = [0.5, 1 - P]; // how far up the paddle can go (your half of your screen)
const MAX = 1.6; // fastest puck, screen heights a second
const MIN_PASS = 0.5; // a puck leaving your screen arrives at least this fast
const DROP_MS = 450; // the puck appears at the top of the next screen after this long

export function airHockeyGames(k, { frame, partnersOf }) {
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup } = k;

  function hockey(kid) {
    const { fail, here } = frame(
      kid,
      '🏒 Air hockey',
      `<div class="pong-head ah-head"></div>
      <div class="pong-wrap ah-wrap">
        <canvas class="pong-canvas"></canvas>
        <div class="pong-over"></div>
      </div>`
    );
    const canvas = app.querySelector('.pong-canvas');
    const c2 = canvas.getContext('2d');
    const NAME = 'airhockey';
    let rec = {};
    let puck = null; // { x, y, vx, vy } while it's on this screen (x in screen heights: 0..A)
    let incoming = null; // { x, vx, vy, until }
    let lastSeq = null;
    let A = 1; // width / height of the canvas
    const pad = { x: 0.5, y: 0.85, vx: 0, vy: 0, tx: 0.5, ty: 0.85 };
    let raf = 0;
    let lastHit = 0;
    let saidGoal = null;
    let saidWin = null;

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

    function head() {
      const box = app.querySelector('.ah-head');
      if (!box) return;
      const ps = circle().length ? circle() : [kid.id];
      const owner = pk()?.owner;
      box.innerHTML =
        ps
          .map(kidById)
          .filter(Boolean)
          .map(
            (p) =>
              `<span class="mem-score${p.id === owner ? ' on' : ''}${fresh(p.id) ? '' : ' away'}" style="--kid:${p.color}">${esc(p.avatar)} ${esc(p.name)} <b>${rec.score?.[p.id] || 0}</b></span>`
          )
          .join('') + `<span class="mem-turn">First to ${WIN} 🏆</span>`;
    }

    function overlay() {
      const box = app.querySelector('.pong-over');
      if (!box) return;
      const p = pk();
      const ownerGone = p && p.owner !== kid.id && !fresh(p.owner) && Date.now() - (p.at || 0) > 5000;
      if (rec.winner) {
        const w = kidById(rec.winner);
        box.innerHTML = `<div class="pong-pick"><p>🏆 ${esc(w?.avatar || '')} ${esc(w?.name || 'Someone')} wins!</p>
          <button class="btn go big-btn" data-ah-start>▶️ Play again</button></div>`;
        box.hidden = false;
      } else if (!playing() || ownerGone) {
        const others = partnersOf(kid, here());
        box.innerHTML = `<div class="pong-pick">
          ${ownerGone ? `<p>The puck got lost!</p>` : ''}
          <button class="btn go big-btn" data-ah-start>${ownerGone ? '🏒 Get the puck' : '▶️ Start'}</button>
          <p class="hint">${
            others.length
              ? `Playing with ${esc(others.map((o) => `${o.avatar} ${o.name}`).join(' and '))}. Hit the puck up off your screen to send it to them. First to ${WIN} goals wins!`
              : 'Practice on your own: the top is a wall. Friends can join on their iPads.'
          }</p></div>`;
        box.hidden = false;
      } else box.hidden = true;
    }

    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      A = r.height ? r.width / r.height : 1;
    }

    // The puck waits in front of you: hit it to serve.
    const servePuck = () => ({ x: A / 2, y: 0.6, vx: 0, vy: 0 });

    function start() {
      const p = pk();
      const ownerGone = p && p.owner !== kid.id && !fresh(p.owner) && Date.now() - (p.at || 0) > 5000;
      if (playing() && !ownerGone) return;
      if (ownerGone && playing()) {
        // take the puck back and carry on with the same score
        const np = { id: p.id, owner: kid.id, seq: (p.seq || 0) + 1, serve: true, goal: '', from: '', at: Date.now() };
        lastSeq = np.seq;
        puck = servePuck();
        rec = { ...rec, puck: np };
        live.update(NAME, { puck: np }).catch(fail);
      } else {
        const players = [kid.id, ...partnersOf(kid, here()).map((o) => o.id)];
        const seq = (p?.seq || 0) + 1;
        lastSeq = seq;
        incoming = null;
        puck = servePuck();
        rec = { id: uid(), players, score: {}, winner: null, puck: { id: uid(), owner: kid.id, seq, serve: true, goal: '', from: '', at: Date.now() } };
        live.reset(NAME, rec).catch(fail);
        say(players.length > 1 ? 'Go! Hit the puck to your friend!' : 'Practice! Go!');
      }
      head();
      overlay();
    }

    // The puck left the top of this screen: on to the next player, mirrored as if facing each other.
    function passOn() {
      const p = pk() || {};
      const to = nextAfter(kid.id);
      if (to === kid.id) {
        // nobody else is here: bounce off the top
        puck.y = R;
        puck.vy = Math.abs(puck.vy);
        return;
      }
      const speed = Math.max(MIN_PASS, Math.abs(puck.vy));
      const np = {
        id: p.id || uid(),
        owner: to,
        seq: (p.seq || lastSeq || 0) + 1,
        x: Number((1 - puck.x / A).toFixed(3)),
        vx: Number((-puck.vx).toFixed(3)),
        vy: Number(speed.toFixed(3)),
        from: kid.id,
        serve: false,
        goal: '',
        at: Date.now(),
      };
      lastSeq = null;
      puck = null;
      rec = { ...rec, puck: np };
      live.update(NAME, { puck: np }).catch(fail);
      head();
    }

    function goalAgainstMe() {
      const p = pk() || {};
      const scorer = p.from && p.from !== kid.id && circle().includes(p.from) ? p.from : null;
      puck = null;
      const score = { ...(rec.score || {}) };
      if (scorer) score[scorer] = (score[scorer] || 0) + 1;
      const winner = scorer && score[scorer] >= WIN ? scorer : null;
      const np = { id: p.id, owner: kid.id, seq: (p.seq || 0) + 1, serve: true, goal: scorer || '', from: '', at: Date.now() };
      lastSeq = np.seq;
      rec = { ...rec, score, winner, puck: np };
      live.update(NAME, { score, winner, puck: np }).catch(fail);
      chime([300, 200]);
      if (winner) {
        const w = kidById(winner);
        say(`${w?.name || 'They'} wins!`);
        saidWin = rec.id;
      } else {
        say(scorer ? `Goal for ${kidById(scorer)?.name || 'them'}! Your serve.` : 'Oops! Serve again.');
        later(() => {
          if (playing() && pk()?.owner === kid.id && !puck) puck = servePuck();
        }, 900);
      }
      head();
      overlay();
    }

    function step(dt) {
      // the paddle follows the finger (its speed counts when it hits the puck)
      const nx = Math.max(P, Math.min(A - P, pad.tx));
      const ny = Math.max(ZONE[0], Math.min(ZONE[1], pad.ty));
      pad.vx = dt ? (nx - pad.x) / dt : 0;
      pad.vy = dt ? (ny - pad.y) / dt : 0;
      const sp = Math.hypot(pad.vx, pad.vy);
      if (sp > 5) (pad.vx *= 5 / sp), (pad.vy *= 5 / sp);
      pad.x = nx;
      pad.y = ny;
      if (!puck) return;
      const N = 4; // small steps, so a fast puck can't jump through the paddle
      for (let i = 0; i < N && puck; i++) {
        const h = dt / N;
        puck.vx *= 1 - 0.08 * h;
        puck.vy *= 1 - 0.08 * h;
        puck.x += puck.vx * h;
        puck.y += puck.vy * h;
        // side walls
        if (puck.x < R) (puck.x = R), (puck.vx = Math.abs(puck.vx) * 0.92);
        if (puck.x > A - R) (puck.x = A - R), (puck.vx = -Math.abs(puck.vx) * 0.92);
        // the bottom wall, except the goal mouth
        const inMouth = Math.abs(puck.x - A / 2) < GOAL_W / 2;
        if (puck.y > 1 - R && !inMouth && puck.vy > 0) (puck.y = 1 - R), (puck.vy = -Math.abs(puck.vy) * 0.92);
        // the paddle
        const dx = puck.x - pad.x;
        const dy = puck.y - pad.y;
        const dist = Math.hypot(dx, dy);
        if (dist < R + P && dist > 0) {
          const ux = dx / dist;
          const uy = dy / dist;
          puck.x = pad.x + ux * (R + P);
          puck.y = pad.y + uy * (R + P);
          const rel = (puck.vx - pad.vx) * ux + (puck.vy - pad.vy) * uy;
          if (rel < 0) {
            puck.vx -= 1.85 * rel * ux;
            puck.vy -= 1.85 * rel * uy;
            const now = performance.now();
            if (now - lastHit > 90) {
              lastHit = now;
              chime([700 + Math.random() * 200]);
            }
          }
        }
        const s = Math.hypot(puck.vx, puck.vy);
        if (s > MAX) (puck.vx *= MAX / s), (puck.vy *= MAX / s);
        if (puck.y > 1 + R) return goalAgainstMe();
        if (puck.y < -R && puck.vy < 0) return passOn();
      }
    }

    function draw() {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return;
      const c = c2;
      const u = h; // one screen height, in pixels
      c.clearRect(0, 0, w, h);
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#e0f2fe');
      g.addColorStop(1, '#f8fafc');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      // the middle line at the top: the puck goes over it to the next screen
      c.strokeStyle = '#f87171';
      c.lineWidth = Math.max(4, h * 0.008);
      c.setLineDash([h * 0.04, h * 0.03]);
      c.beginPath();
      c.moveTo(0, c.lineWidth);
      c.lineTo(w, c.lineWidth);
      c.stroke();
      c.setLineDash([]);
      // the goal: a gap in the bottom wall, with a crease
      const gx0 = w / 2 - (GOAL_W / 2) * u;
      const gx1 = w / 2 + (GOAL_W / 2) * u;
      c.strokeStyle = '#93c5fd';
      c.lineWidth = Math.max(3, h * 0.006);
      c.beginPath();
      c.arc(w / 2, h, (gx1 - gx0) / 2 + h * 0.05, Math.PI, 0);
      c.stroke();
      c.fillStyle = '#334155';
      c.fillRect(gx0, h - h * 0.018, gx1 - gx0, h * 0.018);
      c.fillStyle = kid.color;
      c.fillRect(0, h - h * 0.018, gx0, h * 0.018);
      c.fillRect(gx1, h - h * 0.018, w - gx1, h * 0.018);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      // who's at the other end
      const nx = playing() ? nextAfter(kid.id) : kid.id;
      if (nx !== kid.id) {
        c.font = `700 ${Math.round(h * 0.034)}px system-ui`;
        c.fillStyle = '#dc2626';
        c.fillText(`⬆️ to ${kidById(nx)?.avatar || ''} ${kidById(nx)?.name || ''}`, w / 2, h * 0.055);
      }
      // the paddle
      c.fillStyle = kid.color;
      c.shadowColor = 'rgba(0,0,0,0.25)';
      c.shadowBlur = P * u * 0.4;
      c.beginPath();
      c.arc(pad.x * u, pad.y * u, P * u, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath();
      c.arc(pad.x * u, pad.y * u, P * u * 0.62, 0, Math.PI * 2);
      c.fill();
      c.font = `${Math.round(P * u * 0.95)}px system-ui`;
      c.fillText(kid.avatar || '', pad.x * u, pad.y * u + 1);
      // the puck
      if (puck) {
        c.fillStyle = '#111827';
        c.beginPath();
        c.arc(puck.x * u, puck.y * u, R * u, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#facc15';
        c.lineWidth = R * u * 0.22;
        c.beginPath();
        c.arc(puck.x * u, puck.y * u, R * u * 0.6, 0, Math.PI * 2);
        c.stroke();
      } else if (incoming) {
        const wob = Math.sin(performance.now() / 90) * h * 0.01;
        c.font = `${Math.round(R * u * 1.8)}px system-ui`;
        c.fillText('⬇️', incoming.x * A * u, h * 0.1 + wob);
      } else if (playing()) {
        const p = pk();
        if (p && p.owner !== kid.id) {
          const o = kidById(p.owner);
          c.font = `800 ${Math.round(h * 0.055)}px system-ui`;
          c.fillStyle = '#0369a1';
          c.fillText(`🏒 The puck is with ${o?.avatar || ''} ${o?.name || ''}`, w / 2, h * 0.36);
          c.font = `700 ${Math.round(h * 0.04)}px system-ui`;
          c.fillText('Guard your goal!', w / 2, h * 0.44);
        }
      }
    }

    let last = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (incoming && Date.now() >= incoming.until) {
        puck = { x: incoming.x * A, y: -R + 0.001, vx: incoming.vx, vy: incoming.vy };
        incoming = null;
      }
      step(dt);
      draw();
      raf = requestAnimationFrame(loop);
    }

    onCleanup(
      live.watch(
        NAME,
        (r) => {
          const before = rec;
          rec = r || {};
          const p = rec.puck;
          if (rec.id !== before.id) {
            // a new game: forget the old puck
            puck = null;
            incoming = null;
          }
          if (p && p.owner === kid.id && p.seq !== lastSeq && playing()) {
            lastSeq = p.seq;
            if (p.serve) {
              puck = servePuck();
            } else if (typeof p.x === 'number') {
              // the puck is coming to me: it slides in from the top after a moment
              incoming = { x: p.x, vx: p.vx || 0, vy: Math.max(MIN_PASS, Math.min(MAX, p.vy || MIN_PASS)), until: Date.now() + DROP_MS };
              chime([880]);
            }
          }
          if (!p || p.owner !== kid.id || !playing()) {
            puck = null;
            incoming = null;
          }
          // what happened on the other screen
          if (p?.serve && p.goal && p.owner !== kid.id && saidGoal !== `${p.id}/${p.seq}`) {
            saidGoal = `${p.id}/${p.seq}`;
            if (p.goal === kid.id) {
              chime([659.25, 880, 1046.5]);
              if (!rec.winner) say('Goal! You scored!');
            }
          }
          if (rec.winner && saidWin !== rec.id) {
            saidWin = rec.id;
            if (rec.winner === kid.id) {
              celebrate?.();
              say('You win!');
            } else say(`${kidById(rec.winner)?.name || 'They'} wins!`);
          }
          head();
          overlay();
        },
        fail
      )
    );

    const move = (e) => {
      const r = canvas.getBoundingClientRect();
      if (!r.height) return;
      pad.tx = (e.clientX - r.left) / r.height;
      pad.ty = (e.clientY - r.top) / r.height;
    };
    canvas.addEventListener('pointerdown', move);
    canvas.addEventListener('pointermove', move);
    window.addEventListener('resize', resize);
    onCleanup(() => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    });
    every(() => (head(), overlay()), 2000);
    resize();
    pad.x = pad.tx = A / 2;
    raf = requestAnimationFrame(loop);
    head();
    overlay();
    later(() => say('Air hockey! Hit the puck up to your friend, and guard your goal!'), 200);
    listen((e) => {
      if (e.target.closest('[data-ah-start]')) start();
    });
  }

  return { hockey };
}
