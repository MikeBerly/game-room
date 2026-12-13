/*
 * hockey.js — 🏒 Air hockey on one iPad, for up to four players.
 *
 * Lay the iPad flat: a square table with a goal in the middle of each side. Each side is a player
 * (moving their paddle with a finger), the robot, or a plain wall. Everyone starts with 3 lives;
 * a goal let in costs one, and a side that's out turns into a wall. The last one left wins.
 * Played on this iPad only: nothing is sent to Firebase.
 *
 * Coordinates: the table is the unit square, x right, y down. Sides: 0 bottom, 1 right, 2 top, 3 left.
 * Each side also has its own "local" view: u along the side, d out from its wall towards the middle.
 */

const R = 0.034; // puck radius
const P = 0.062; // paddle radius
const GAP = [0.3, 0.7]; // where the goal is along each side
const CORNER = 0.16; // corner bumpers
const TILT = 0.27; // the corners slope gently back towards the middle, so the puck can't get stuck there
const ZONE_U = [0.22, 0.78]; // how far a paddle can go along its side…
const ZONE_D = [P, 0.26]; // …and out from its wall
const LIVES = 3;
const SPEEDS = {
  slow: { id: 'slow', em: '🐢', name: 'Slow', max: 1.05, serve: 0.42, bot: 0.55, wobble: 0.26, think: 380 },
  fast: { id: 'fast', em: '🐇', name: 'Fast', max: 1.6, serve: 0.6, bot: 0.95, wobble: 0.16, think: 240 },
};
const ROBOT = { name: 'Robot', avatar: '🤖', color: '#64748b' };
const SIDE_NAMES = ['bottom', 'right', 'top', 'left'];

export const toLocal = (s, x, y) => [{ u: x, d: 1 - y }, { u: 1 - y, d: 1 - x }, { u: 1 - x, d: y }, { u: y, d: x }][s];
export const toWorld = (s, u, d) => [{ x: u, y: 1 - d }, { x: 1 - d, y: 1 - u }, { x: 1 - u, y: d }, { x: d, y: u }][s];
const velLocal = (s, vx, vy) => [{ u: vx, d: -vy }, { u: -vy, d: -vx }, { u: -vx, d: vy }, { u: vy, d: vx }][s];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inGap = (t) => t > GAP[0] && t < GAP[1];

export function hockeyGame(k) {
  const { app, say, chime, celebrate, esc, kids, device, onCleanup, soloShell } = k;

  return function hockey(kid) {
    const KEY = `hockey.${kid.id}`;
    // seats: [{ type: 'kid' | 'robot' | 'wall', id? }] for bottom, right, top, left
    const saved = device.get(KEY) || {};
    let seats = saved.seats || [{ type: 'kid', id: kid.id }, { type: 'wall' }, { type: 'robot' }, { type: 'wall' }];
    let speed = SPEEDS[saved.speed] ? saved.speed : 'slow';
    const save = () => device.set(KEY, { seats, speed });
    const seatPerson = (seat) => (seat.type === 'kid' ? kids().find((p) => p.id === seat.id) || null : seat.type === 'robot' ? ROBOT : null);
    // A kid who's gone from the player list becomes a wall.
    seats = seats.map((s) => (s.type === 'kid' && !seatPerson(s) ? { type: 'wall' } : s));

    let raf = 0;
    onCleanup(() => cancelAnimationFrame(raf));

    /* ---------- choosing who sits where ---------- */
    function setup() {
      cancelAnimationFrame(raf);
      const options = () => [...kids().map((p) => ({ type: 'kid', id: p.id })), { type: 'robot' }, { type: 'wall' }];
      const label = (seat) => {
        const p = seatPerson(seat);
        return `<span class="hk-in">${p ? `<span class="hk-av">${esc(p.avatar)}</span><b>${esc(p.name)}</b>` : `<span class="hk-av">🧱</span><b>Wall</b>`}</span>`;
      };
      const players = seats.filter((s) => s.type !== 'wall').length;
      app.innerHTML = soloShell(
        kid,
        '🏒 Air hockey',
        `<p class="dg-say">Lay the iPad flat and sit around it! Tap a side to change who plays there.</p>
        <div class="hk-setup">
          ${seats
            .map((s, i) => `<button class="hk-seat hk-${SIDE_NAMES[i]}" data-seat="${i}" style="--kid:${seatPerson(s)?.color || '#cbd5e1'}">${label(s)}</button>`)
            .join('')}
          <div class="hk-mini"><span>🏒</span></div>
        </div>
        <div class="row">${Object.values(SPEEDS)
          .map((sp) => `<button class="btn${speed === sp.id ? '' : ' ghost'}" data-speed="${sp.id}">${sp.em} ${sp.name}</button>`)
          .join('')}</div>
        <div class="row"><button class="btn go big" data-hkgo ${players < 2 ? 'disabled' : ''}>▶️ Play!</button></div>
        <p class="dg-say small">${players < 2 ? 'You need at least two players (the robot counts!).' : `Everyone has ${LIVES} lives. Let in a goal and you lose one. Last one left wins!`}</p>`
      );
      app.querySelector('.hk-setup').onclick = (e) => {
        const b = e.target.closest('[data-seat]');
        if (!b) return;
        const i = Number(b.dataset.seat);
        const list = options();
        const same = (a, c) => a.type === c.type && a.id === c.id;
        let at = list.findIndex((o) => same(o, seats[i]));
        // Next option, skipping kids already sitting at another side.
        for (let n = 0; n < list.length; n++) {
          at = (at + 1) % list.length;
          const o = list[at];
          if (o.type !== 'kid' || !seats.some((s, j) => j !== i && same(s, o))) break;
        }
        seats = seats.map((s, j) => (j === i ? list[at] : s));
        save();
        chime([523.25 + i * 90]);
        setup();
      };
      app.querySelectorAll('[data-speed]').forEach((b) => {
        b.onclick = () => {
          speed = b.dataset.speed;
          save();
          setup();
        };
      });
      app.querySelector('[data-hkgo]').onclick = () => play();
    }

    /* ---------- the game ---------- */
    function play() {
      const sp = SPEEDS[speed];
      app.innerHTML = soloShell(
        kid,
        '🏒 Air hockey',
        `<div class="hk-wrap"><canvas class="hk-table"></canvas><div class="hk-over" hidden></div></div>
        <div class="row"><button class="btn ghost" data-hkstop>⏹️ Stop</button></div>`
      );
      const cv = app.querySelector('.hk-table');
      const over = app.querySelector('.hk-over');
      const g = cv.getContext('2d');
      const st = seats.map((s, i) => {
        const home = toWorld(i, 0.5, ZONE_D[0] + 0.03);
        return { ...s, side: i, person: seatPerson(s), lives: s.type === 'wall' ? 0 : LIVES, out: s.type === 'wall', x: home.x, y: home.y, px: home.x, py: home.y, tx: home.x, ty: home.y, vx: 0, vy: 0, finger: null, flash: 0 };
      });
      const puck = { x: 0.5, y: 0.5, vx: 0, vy: 0 };
      let serveAt = performance.now() + 1200;
      let serveTo = null;
      let finished = false;
      let slowFor = 0;
      let lastHit = 0;
      const alive = () => st.filter((s) => !s.out);
      const open = (i) => !st[i].out;

      function serve() {
        const list = alive();
        const s = serveTo != null && !st[serveTo].out ? st[serveTo] : list[Math.floor(Math.random() * list.length)];
        const aim = toWorld(s.side, 0.35 + Math.random() * 0.3, 0.2);
        const dx = aim.x - 0.5;
        const dy = aim.y - 0.5;
        const len = Math.hypot(dx, dy) || 1;
        Object.assign(puck, { x: 0.5, y: 0.5, vx: (dx / len) * sp.serve, vy: (dy / len) * sp.serve });
        serveAt = 0;
      }
      function goal(i) {
        const s = st[i];
        s.lives--;
        s.flash = 1;
        chime([392, 311.13, 246.94]);
        const name = s.person?.name || 'Someone';
        if (s.lives <= 0) {
          s.out = true;
          say(`${name} is out!`);
        } else say(`Goal! ${name} has ${s.lives} ${s.lives === 1 ? 'life' : 'lives'} left.`);
        Object.assign(puck, { x: 0.5, y: 0.5, vx: 0, vy: 0 });
        const left = alive();
        if (left.length <= 1) return win(left[0]);
        serveTo = i;
        serveAt = performance.now() + 1300;
      }
      function win(s) {
        finished = true;
        const p = s?.person;
        celebrate(p?.avatar || '🏆', 30);
        chime();
        say(p ? (s.type === 'robot' ? 'The robot wins!' : `${p.name} wins!`) : 'Game over!');
        over.hidden = false;
        over.innerHTML = `<div class="hk-win"><div class="fun-star">🏆</div><h2>${p ? `${esc(p.avatar)} ${esc(p.name)} wins!` : 'Game over!'}</h2>
          <div class="row"><button class="btn go" data-hkagain>🔁 Play again</button><button class="btn ghost" data-hkseats>👥 Change players</button></div></div>`;
        over.querySelector('[data-hkagain]').onclick = () => play();
        over.querySelector('[data-hkseats]').onclick = () => setup();
      }

      /* fingers: each touch moves the paddle of the nearest player's side */
      const pos = (e) => {
        const r = cv.getBoundingClientRect();
        const f = layout.field / layout.css;
        return { x: ((e.clientX - r.left) / r.width - layout.border / layout.css) / f, y: ((e.clientY - r.top) / r.height - layout.border / layout.css) / f };
      };
      const fingerSeat = (id) => st.find((s) => s.finger === id);
      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const p = pos(e);
        const humans = st.filter((s) => s.type === 'kid' && !s.out);
        if (!humans.length) return;
        const near = humans.sort((a, b) => toLocal(a.side, p.x, p.y).d - toLocal(b.side, p.x, p.y).d)[0];
        near.finger = e.pointerId;
        try {
          cv.setPointerCapture(e.pointerId);
        } catch {}
        aimAt(near, p);
      });
      cv.addEventListener('pointermove', (e) => {
        const s = fingerSeat(e.pointerId);
        if (s) aimAt(s, pos(e));
      });
      const up = (e) => {
        const s = fingerSeat(e.pointerId);
        if (s) s.finger = null;
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
      function aimAt(s, p) {
        const l = toLocal(s.side, p.x, p.y);
        const w = toWorld(s.side, clamp(l.u, ZONE_U[0], ZONE_U[1]), clamp(l.d, ZONE_D[0], ZONE_D[1]));
        s.tx = w.x;
        s.ty = w.y;
      }

      /* the robot: guard the goal, and hit the puck when it's close */
      function robotAim(s, now) {
        // The robot only looks every so often (its reaction time), so a quick shot can get past it.
        if (s.thinkAt && now < s.thinkAt) return;
        s.thinkAt = now + sp.think * (0.7 + Math.random() * 0.6);
        const l = toLocal(s.side, puck.x, puck.y);
        const v = velLocal(s.side, puck.vx, puck.vy);
        // Robots aren't perfect: where they think the puck is wobbles a little (more on Slow).
        if (!s.wobbleAt || now > s.wobbleAt) {
          s.wobbleAt = now + 600 + Math.random() * 600;
          s.wobble = (Math.random() - 0.5) * sp.wobble;
          const others = alive().filter((o) => o !== s);
          s.aim = others[Math.floor(Math.random() * others.length)]?.side;
        }
        let u = 0.5 + s.wobble * 0.5;
        let d = ZONE_D[0] + 0.02;
        // Pressing on a slow puck for a while (pinning it somewhere)? Back off for a moment.
        const touching = Math.hypot(puck.x - s.x, puck.y - s.y) < R + P + 0.01 && Math.hypot(puck.vx, puck.vy) < 0.25;
        s.pinned = touching ? (s.pinned || now) : 0;
        if (s.pinned && now - s.pinned > 700) s.backOff = now + 700;
        const reachable = l.u > ZONE_U[0] - 0.03 && l.u < ZONE_U[1] + 0.03;
        if (s.backOff > now) {
          aimAt(s, toWorld(s.side, 0.5, ZONE_D[0]));
          return;
        }
        if (reachable && l.d < ZONE_D[1] + 0.05 && (v.d > -0.15 || l.d < 0.16)) {
          // in reach: come at it from the far side of where it should go (someone else's goal)
          const goalAt = s.aim != null ? toWorld(s.aim, 0.5, 0) : { x: 0.5, y: 0.5 };
          const gl = toLocal(s.side, goalAt.x, goalAt.y);
          const du = gl.u - l.u;
          const dd = gl.d - l.d;
          const len = Math.hypot(du, dd) || 1;
          u = l.u - (du / len) * 0.03 + s.wobble * 0.3;
          d = l.d - (dd / len) * 0.03;
        } else if (v.d < 0) {
          // coming this way: get in front of it
          const t = (l.d - 0.1) / -v.d;
          u = l.u + v.u * t + s.wobble;
          while (u < 0 || u > 1) u = u < 0 ? -u : 2 - u;
          d = ZONE_D[0] + 0.03;
        }
        aimAt(s, toWorld(s.side, u, d));
      }

      /* physics, in small steps */
      function step(dt) {
        for (const s of st) {
          if (s.out) continue;
          if (s.type === 'robot') robotAim(s, performance.now());
          const max = (s.type === 'robot' ? sp.bot : 6) * dt;
          const dx = s.tx - s.x;
          const dy = s.ty - s.y;
          const dist = Math.hypot(dx, dy);
          s.px = s.x;
          s.py = s.y;
          if (dist > max) {
            s.x += (dx / dist) * max;
            s.y += (dy / dist) * max;
          } else {
            s.x = s.tx;
            s.y = s.ty;
          }
          s.vx = (s.x - s.px) / dt;
          s.vy = (s.y - s.py) / dt;
        }
        if (serveAt) return;
        // the sloped corners (out of every paddle's reach)
        const nearX = puck.x < TILT ? 1 : puck.x > 1 - TILT ? -1 : 0;
        const nearY = puck.y < TILT ? 1 : puck.y > 1 - TILT ? -1 : 0;
        if (nearX && nearY) {
          puck.vx += nearX * 0.9 * dt;
          puck.vy += nearY * 0.9 * dt;
        }
        puck.vx *= 1 - 0.12 * dt;
        puck.vy *= 1 - 0.12 * dt;
        puck.x += puck.vx * dt;
        puck.y += puck.vy * dt;
        // paddles
        for (const s of st) {
          if (s.out) continue;
          const dx = puck.x - s.x;
          const dy = puck.y - s.y;
          const dist = Math.hypot(dx, dy);
          if (dist >= R + P || dist === 0) continue;
          const nx = dx / dist;
          const ny = dy / dist;
          puck.x = s.x + nx * (R + P);
          puck.y = s.y + ny * (R + P);
          const rel = (puck.vx - s.vx) * nx + (puck.vy - s.vy) * ny;
          if (rel < 0) {
            puck.vx -= 1.85 * rel * nx;
            puck.vy -= 1.85 * rel * ny;
            // a tiny random turn on every hit, so it never settles into the same bounce
            const a = (Math.random() - 0.5) * 0.18;
            const [cx, sx] = [Math.cos(a), Math.sin(a)];
            [puck.vx, puck.vy] = [puck.vx * cx - puck.vy * sx, puck.vx * sx + puck.vy * cx];
            const now = performance.now();
            if (now - lastHit > 90) {
              lastHit = now;
              chime([700 + Math.random() * 200]);
            }
          }
        }
        // speed limit
        const sp2 = Math.hypot(puck.vx, puck.vy);
        if (sp2 > sp.max) {
          puck.vx *= sp.max / sp2;
          puck.vy *= sp.max / sp2;
        }
        // walls, with a goal in each player's side
        const bounce = (axis, sign, at) => {
          puck[axis] = at;
          const v = axis === 'x' ? 'vx' : 'vy';
          puck[v] = sign * Math.abs(puck[v]) * 0.92;
        };
        if (puck.y > 1 - R) {
          if (open(0) && inGap(puck.x)) puck.y > 1 + R && goal(0);
          else bounce('y', -1, 1 - R);
        }
        if (puck.y < R) {
          if (open(2) && inGap(puck.x)) puck.y < -R && goal(2);
          else bounce('y', 1, R);
        }
        if (puck.x > 1 - R) {
          if (open(1) && inGap(puck.y)) puck.x > 1 + R && goal(1);
          else bounce('x', -1, 1 - R);
        }
        if (puck.x < R) {
          if (open(3) && inGap(puck.y)) puck.x < -R && goal(3);
          else bounce('x', 1, R);
        }
        // in a goal mouth, keep it from sliding sideways under the wall
        const mouth = (t) => clamp(t, GAP[0] + R * 0.5, GAP[1] - R * 0.5);
        if ((puck.y > 1 - R && open(0)) || (puck.y < R && open(2))) puck.x = mouth(puck.x);
        if ((puck.x > 1 - R && open(1)) || (puck.x < R && open(3))) puck.y = mouth(puck.y);
        // corner bumpers
        for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const nx = cx ? -1 : 1;
          const ny = cy ? -1 : 1;
          const d = ((cx ? 1 - puck.x : puck.x) + (cy ? 1 - puck.y : puck.y) - CORNER) / Math.SQRT2 - R;
          if (d >= 0) continue;
          const n = [nx / Math.SQRT2, ny / Math.SQRT2];
          puck.x -= n[0] * d;
          puck.y -= n[1] * d;
          const vn = puck.vx * n[0] + puck.vy * n[1];
          if (vn < 0) {
            puck.vx -= 2 * vn * n[0];
            puck.vy -= 2 * vn * n[1];
          }
        }
        // stuck somewhere nobody can reach: give it a little push
        slowFor = Math.hypot(puck.vx, puck.vy) < 0.04 ? slowFor + dt : 0;
        if (slowFor > 3) {
          slowFor = 0;
          const a = Math.random() * Math.PI * 2;
          puck.vx = Math.cos(a) * sp.serve * 0.6;
          puck.vy = Math.sin(a) * sp.serve * 0.6;
        }
      }

      /* drawing */
      const layout = { css: 0, border: 0, field: 0, dpr: 1 };
      function size() {
        const wrap = app.querySelector('.hk-wrap');
        if (!wrap) return;
        const top = wrap.getBoundingClientRect().top;
        const css = Math.floor(Math.max(240, Math.min(wrap.clientWidth, innerHeight - top - 90)));
        layout.css = css;
        layout.border = css * 0.06;
        layout.field = css - layout.border * 2;
        layout.dpr = devicePixelRatio || 1;
        cv.style.width = cv.style.height = `${css}px`;
        cv.width = cv.height = Math.round(css * layout.dpr);
      }
      size();
      addEventListener('resize', size);
      onCleanup(() => removeEventListener('resize', size));

      function draw() {
        const { css, border: B, field: F, dpr } = layout;
        const X = (x) => B + x * F;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, css, css);
        // rim
        g.fillStyle = '#334155';
        g.beginPath();
        g.roundRect(0, 0, css, css, B * 1.4);
        g.fill();
        // ice
        g.fillStyle = '#eef8ff';
        g.beginPath();
        const c = CORNER * F;
        g.moveTo(X(0) + c, X(0));
        g.lineTo(X(1) - c, X(0));
        g.lineTo(X(1), X(0) + c);
        g.lineTo(X(1), X(1) - c);
        g.lineTo(X(1) - c, X(1));
        g.lineTo(X(0) + c, X(1));
        g.lineTo(X(0), X(1) - c);
        g.lineTo(X(0), X(0) + c);
        g.closePath();
        g.fill();
        // middle lines
        g.strokeStyle = '#bfdbfe';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(X(0.5), X(0.5), F * 0.12, 0, Math.PI * 2);
        g.stroke();
        g.beginPath();
        g.arc(X(0.5), X(0.5), F * 0.015, 0, Math.PI * 2);
        g.fillStyle = '#bfdbfe';
        g.fill();
        // each side: its zone, its goal, its lives and its name, turned to face that player
        for (const s of st) {
          const col = s.out ? '#94a3b8' : s.person?.color || '#94a3b8';
          g.save();
          g.translate(X(0.5), X(0.5));
          g.rotate([0, -Math.PI / 2, Math.PI, Math.PI / 2][s.side]);
          // now "down" is towards this side's wall; the wall is at +F/2
          if (!s.out) {
            g.fillStyle = col + '14';
            g.fillRect(-F / 2 + ZONE_U[0] * F - P * F, F / 2 - ZONE_D[1] * F - P * F, (ZONE_U[1] - ZONE_U[0] + 2 * P) * F, (ZONE_D[1] + P) * F);
            const gl = (GAP[1] - GAP[0]) * F;
            g.fillStyle = s.flash > 0 ? '#facc15' : '#0f172a';
            g.fillRect(-gl / 2, F / 2, gl, B * 0.7);
            g.fillStyle = col;
            g.fillRect(-gl / 2 - 6, F / 2, 6, B);
            g.fillRect(gl / 2, F / 2, 6, B);
          } else {
            g.fillStyle = '#64748b';
            g.fillRect(-F / 2 + c, F / 2, F - 2 * c, B * 0.45);
          }
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          if (s.person) {
            g.font = `${Math.round(B * 0.62)}px system-ui, sans-serif`;
            g.fillStyle = s.out ? '#cbd5e1' : '#fff';
            g.fillText(`${s.person.avatar} ${s.person.name}`, -F * 0.3, F / 2 + B * 0.52);
            g.fillText(s.out ? 'out' : '❤️'.repeat(Math.max(0, s.lives)), F * 0.3, F / 2 + B * 0.52);
          }
          g.restore();
        }
        // paddles
        for (const s of st) {
          if (s.out) continue;
          const col = s.person?.color || '#64748b';
          g.beginPath();
          g.arc(X(s.x), X(s.y), P * F, 0, Math.PI * 2);
          g.fillStyle = col;
          g.fill();
          g.lineWidth = 4;
          g.strokeStyle = '#0f172a55';
          g.stroke();
          g.beginPath();
          g.arc(X(s.x), X(s.y), P * F * 0.55, 0, Math.PI * 2);
          g.fillStyle = '#ffffff66';
          g.fill();
          g.save();
          g.translate(X(s.x), X(s.y));
          g.rotate([0, -Math.PI / 2, Math.PI, Math.PI / 2][s.side]);
          g.font = `${Math.round(P * F * 0.9)}px system-ui, sans-serif`;
          g.fillStyle = '#000';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(s.person?.avatar || '', 0, 2);
          g.restore();
        }
        // puck
        if (!serveAt || Math.floor(performance.now() / 200) % 2) {
          g.beginPath();
          g.arc(X(puck.x), X(puck.y), R * F, 0, Math.PI * 2);
          g.fillStyle = '#111827';
          g.fill();
          g.beginPath();
          g.arc(X(puck.x), X(puck.y), R * F * 0.55, 0, Math.PI * 2);
          g.strokeStyle = '#f472b6';
          g.lineWidth = 3;
          g.stroke();
        }
      }

      let last = performance.now();
      function frame(now) {
        if (!app.contains(cv)) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!finished) {
          if (serveAt && now >= serveAt) serve();
          const n = 4;
          for (let i = 0; i < n && !finished; i++) step(dt / n);
        }
        for (const s of st) s.flash = Math.max(0, s.flash - dt * 1.5);
        draw();
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      app.querySelector('[data-hkstop]').onclick = () => setup();
      say('Ready? Go!');
    }

    setup();
  };
}
