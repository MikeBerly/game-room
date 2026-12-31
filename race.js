/*
 * race.js — Fish race: each kid's own betta races the sibling's (Play together) or a robot fish (Play menu).
 *
 *   🌊 Swim course   steer up and down: food pellets and stars speed you up, jellyfish slow you down
 *                     (never stop you). Both iPads get the same course from a shared seed.
 *   🫧 Bubble rhythm  tap when the shrinking bubble ring lines up with the circle: perfect = big push.
 *                     About timing, not tapping fast, so little hands have a fair chance.
 *
 * Whoever is behind gets a small catch-up boost, so races stay close. At the finish: a podium with a
 * gold medal for the winner and silver for second.
 *
 * Together: one live record `race` { id, mode, seed, players, startAt, prog: { kidId: { p, y } }, finish: { kidId: ms } }.
 * Each iPad runs its own fish and shares its progress a few times a second.
 */
import { betta, fishFor } from './fish.js';

const LENGTH = { swim: 1400, rhythm: 1500 }; // track length in "units" (about 35–40 s)
const COUNTDOWN = 3500;
const ROBOT_FISH = { look: 'white', name: 'Robo-fish' };

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function course(seed) {
  const r = seeded(seed);
  const things = [];
  for (let x = 160; x < LENGTH.swim - 60; x += 38 + r() * 40) {
    const roll = r();
    things.push({ x, y: 0.12 + r() * 0.76, kind: roll < 0.5 ? 'pellet' : roll < 0.62 ? 'star' : 'jelly' });
  }
  return things;
}
// A fish picture for the canvas, made once per look.
const fishImages = {};
function fishImage(look) {
  if (fishImages[look]) return fishImages[look];
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-70 -40 100 80">${betta(look, 'race-' + look)}</svg>`);
  return (fishImages[look] = img);
}

export function raceGames(k, { frame, partnerOf, partnersOf, othersNames, soloLive }) {
  const { app, live, esc, uid, kidById, say, chime, celebrate, later, every, listen, onCleanup } = k;
  const fishOf = (id) => {
    if (id === 'robot') return ROBOT_FISH;
    const kk = kidById(id);
    const f = kk ? fishFor(kk, k.kids().indexOf(kk)) : ROBOT_FISH;
    return { look: f.look, name: (f.name || '').trim() || `${kk?.name || 'My'}'s fish` };
  };

  function race(kid, solo) {
    const L = solo ? soloLive : live;
    const NAME = solo ? `race-${kid.id}` : 'race';
    const { fail, here } = frame(
      kid,
      solo ? '🐟 Fish race' : '🐟 Fish race, together',
      `<div class="race-top"></div><div class="race-stage"></div><div class="race-controls"></div>`,
      solo
    );
    let rec = {};
    let game = null; // the race this iPad is running: { id, things, p, y, targetY, slowUntil, boostUntil, done }
    let raf = 0;
    let sendAt = 0;
    let lastT = 0;
    let robot = null; // solo: { p, y }
    let spoken = null;
    let shown = null;
    // Everyone else in the race (one lane each); `opp()` is whoever is furthest ahead of the rest.
    const opps = () => (rec.players || []).filter((p) => p !== kid.id);
    const posOf = (id) => (id === 'robot' ? robot : rec.prog?.[id]) || { p: 0, y: 0.5 };
    const opp = () => opps().reduce((a, b) => (posOf(b).p > posOf(a).p ? b : a), opps()[0]);
    const raceOver = () => rec.id && Object.keys(rec.finish || {}).length >= (rec.players || []).length;

    function start(mode) {
      let players;
      if (solo) players = [kid.id, 'robot'];
      else {
        if (rec.id && !raceOver() && !rec.players?.includes(kid.id) && k.inUse(rec.players || [], kid.id)) return say('Wait for this race to finish, then you can join!');
        const ps = partnersOf(kid, here());
        if (!ps.length) {
          const names = othersNames(kid);
          const box = app.querySelector('.together-status');
          if (box)
            box.innerHTML = `<p class="backup-status">👋 Ask ${esc(names)} to open the fish race too, then tap again. To race the robot, try 🐟 Fish race in the Play menu.
              <button class="btn ghost small" data-force>They're here: start anyway</button></p>`;
          return say(`Ask ${names} to open the fish race too!`);
        }
        players = [kid.id, ...ps.map((o) => o.id)];
      }
      const r = { id: uid(), mode, seed: Math.floor(Math.random() * 1e9), players, startAt: Date.now() + COUNTDOWN, prog: {}, finish: {} };
      rec = r;
      changed();
      L.reset(NAME, r).catch(fail);
    }

    /* ----- the picture ----- */
    function setup() {
      const stage = app.querySelector('.race-stage');
      const controls = app.querySelector('.race-controls');
      if (!stage) return;
      if (!rec.id || !rec.players?.includes(kid.id)) {
        cancelAnimationFrame(raf);
        game = null;
        const racing = !solo && rec.id && !raceOver() ? (rec.players || []).map((id) => fishOf(id).name) : null;
        app.querySelector('.race-top').innerHTML = racing
          ? `<p class="mem-turn watching">👀 ${esc(racing.join(', '))} are racing. You can join the next race!</p>`
          : `<p class="mem-turn">Pick a race!</p>`;
        stage.innerHTML = `<div class="fun-tiles big race-modes">
            <button class="fun-tile" data-mode="swim"><span class="fun-emoji">🌊</span><span>Swim course</span></button>
            <button class="fun-tile" data-mode="rhythm"><span class="fun-emoji">🫧</span><span>Bubble rhythm</span></button>
          </div>`;
        controls.innerHTML = '';
        return;
      }
      if (game?.id === rec.id) return;
      cancelAnimationFrame(raf);
      game = { id: rec.id, mode: rec.mode, things: rec.mode === 'swim' ? course(rec.seed) : [], p: 0, y: 0.5, targetY: 0.5, slowUntil: 0, boostUntil: 0, done: false, taps: [] };
      robot = rec.players.includes('robot') ? { p: 0, y: 0.5, next: 0 } : null;
      spoken = null;
      shown = null;
      stage.innerHTML = `<canvas class="race-canvas"></canvas><div class="race-count"></div>`;
      controls.innerHTML =
        rec.mode === 'rhythm'
          ? `<button class="rhythm-pad" data-pulse aria-label="Tap in time"><svg viewBox="0 0 200 200"><circle class="rhythm-target" cx="100" cy="100" r="54"/><circle class="rhythm-ring" cx="100" cy="100" r="90"/><text x="100" y="108" text-anchor="middle" class="rhythm-word">TAP!</text></svg></button>`
          : `<p class="hint center">Slide your finger up and down on the water to steer.</p>`;
      const canvas = stage.querySelector('canvas');
      const steer = (e) => {
        const r = canvas.getBoundingClientRect();
        game.targetY = Math.max(0.08, Math.min(0.92, (e.clientY - r.top) / r.height));
      };
      canvas.addEventListener('pointerdown', steer);
      canvas.addEventListener('pointermove', steer);
      lastT = performance.now();
      raf = requestAnimationFrame(loop);
    }
    onCleanup(() => cancelAnimationFrame(raf));

    function speed(myP, otherP) {
      const base = game.mode === 'swim' ? 38 : 10;
      const t = performance.now();
      let v = base;
      if (game.mode === 'swim') {
        if (t < game.slowUntil) v *= 0.5;
        if (t < game.boostUntil) v *= 1.6;
      }
      // Catch-up: whoever is behind swims a little faster.
      if (otherP - myP > 60) v *= 1.15;
      return v;
    }
    function loop(now) {
      if (shown === rec.id) return; // the podium is up
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const started = Date.now() >= rec.startAt;
      const total = LENGTH[game.mode];
      const other = posOf(opp());
      // Countdown.
      const left = Math.ceil((rec.startAt - Date.now()) / 1000);
      const countBox = app.querySelector('.race-count');
      if (countBox) countBox.textContent = !started ? String(Math.max(1, left)) : Date.now() - rec.startAt < 700 ? 'GO!' : '';
      const word = started ? 'Go!' : left <= 3 ? String(left) : null;
      if (word && spoken !== `${rec.id}/${word}`) {
        spoken = `${rec.id}/${word}`;
        say(word);
        chime(word === 'Go!' ? [783.99, 1046.5] : [523.25]);
      }
      if (started && !game.done) {
        game.p += speed(game.p, other.p) * dt;
        if (game.mode === 'swim') {
          game.y += (game.targetY - game.y) * Math.min(1, dt * 6);
          for (const th of game.things) {
            if (th.hit || Math.abs(th.x - game.p) > 16 || Math.abs(th.y - game.y) > 0.11) continue;
            th.hit = true;
            if (th.kind === 'pellet') ((game.boostUntil = performance.now() + 900), chime([880]));
            else if (th.kind === 'star') ((game.p += 45), (game.boostUntil = performance.now() + 1400), chime([1046, 1318]));
            else ((game.slowUntil = performance.now() + 1100), chime([220]));
          }
        }
        if (game.p >= total) {
          game.p = total;
          game.done = true;
          const ms = Date.now() - rec.startAt;
          rec.finish = { ...rec.finish, [kid.id]: ms };
          L.update(NAME, { finish: { [kid.id]: ms }, prog: { [kid.id]: { p: total, y: game.y } } }).catch(fail);
          say(Object.keys(rec.finish).length === 1 ? 'Finished!' : 'Finished!');
        }
      }
      // Share progress a few times a second; once finished, keep re-sending the finish time so it can't get lost.
      if (started && !solo && Date.now() - sendAt > 250) {
        sendAt = Date.now();
        const mine = rec.finish?.[kid.id];
        L.update(NAME, { prog: { [kid.id]: { p: Math.round(game.p), y: Math.round(game.y * 100) / 100 } }, ...(mine != null ? { finish: { [kid.id]: mine } } : {}) }).catch(fail);
      }
      // The robot fish.
      if (robot && started && !rec.finish?.robot) {
        const target = game.mode === 'swim' ? 36 : 44;
        let v = target * (0.85 + 0.25 * Math.sin(now / 1700));
        if (game.p - robot.p > 80) v *= 1.2; // keeps it a race
        if (robot.p - game.p > 80) v *= 0.8;
        robot.p = Math.min(total, robot.p + v * dt);
        robot.y = 0.5 + 0.3 * Math.sin(now / 900);
        if (robot.p >= total) rec.finish = { ...rec.finish, robot: Date.now() - rec.startAt };
      }
      // If the other iPad goes quiet, don't wait for ever: end 12 seconds after the first finish.
      const fins = Object.values(rec.finish || {});
      if (fins.length && fins.length < rec.players.length && Date.now() - rec.startAt - Math.min(...fins) > 12000) {
        for (const p of rec.players) if (!(p in rec.finish)) rec.finish[p] = Date.now() - rec.startAt + 1;
      }
      draw(other);
      top(other);
      if (Object.keys(rec.finish || {}).length >= rec.players.length) return ceremony();
      raf = requestAnimationFrame(loop);
    }
    function top(other) {
      const box = app.querySelector('.race-top');
      if (!box) return;
      const total = LENGTH[game.mode];
      const lane = (id, p) => {
        const f = fishOf(id);
        return `<div class="race-lane"><span class="race-name">${esc(f.name)}</span><div class="race-track"><span class="race-dot" style="left:${((Math.min(p, total) / total) * 100).toFixed(1)}%">🐟</span><span class="race-flag">🏁</span></div></div>`;
      };
      box.innerHTML = lane(kid.id, game.p) + opps().map((id) => lane(id, posOf(id).p)).join('');
    }
    function draw(other) {
      const canvas = app.querySelector('.race-canvas');
      if (!canvas) return;
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(r.width * dpr)) {
        canvas.width = Math.round(r.width * dpr);
        canvas.height = Math.round(r.height * dpr);
      }
      const c = canvas.getContext('2d');
      const W = canvas.width;
      const H = canvas.height;
      const total = LENGTH[game.mode];
      const grad = c.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#7dd3fc');
      grad.addColorStop(1, '#0369a1');
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);
      const scale = W / 600; // pixels per unit; 600 units across the screen
      const viewX = (x) => (x - game.p + 120) * scale;
      // gravel and bubbles drifting by
      c.fillStyle = '#fcd34d';
      c.fillRect(0, H * 0.94, W, H * 0.06);
      c.fillStyle = 'rgba(255,255,255,.35)';
      for (let i = 0; i < 14; i++) {
        const x = (((i * 97 - game.p * 0.6) % 600) + 600) % 600;
        c.beginPath();
        c.arc(x * scale, ((i * 53) % 90) / 100 * H, 4 * scale, 0, 7);
        c.fill();
      }
      // finish line
      const fx = viewX(total);
      if (fx < W + 40) {
        for (let i = 0; i < 12; i++) {
          c.fillStyle = i % 2 ? '#fff' : '#111827';
          c.fillRect(fx, (i / 12) * H, 14 * scale, H / 12);
        }
      }
      // course things
      c.font = `${Math.round(26 * scale)}px system-ui`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (const th of game.things) {
        const x = viewX(th.x);
        if (th.hit || x < -40 || x > W + 40) continue;
        if (th.kind === 'pellet') {
          c.fillStyle = '#92400e';
          c.beginPath();
          c.ellipse(x, th.y * H, 7 * scale, 5 * scale, 0, 0, 7);
          c.fill();
        } else c.fillText(th.kind === 'star' ? '⭐' : '🪼', x, th.y * H);
      }
      // fish: the other one (a bit see-through), then mine
      const fishW = 90 * scale;
      const drawFish = (id, p, y, alpha) => {
        const img = fishImage(fishOf(id).look);
        if (!img.complete) return;
        c.globalAlpha = alpha;
        c.drawImage(img, viewX(p) - fishW * 0.7, y * H - fishW * 0.4, fishW, fishW * 0.8);
        c.globalAlpha = 1;
      };
      opps().forEach((id, i, all) => {
        const o = posOf(id);
        const oy = game.mode === 'rhythm' ? (all.length > 1 ? 0.15 + (0.3 * i) / (all.length - 1) : 0.3) : o.y ?? 0.5;
        drawFish(id, o.p, oy, 0.6);
      });
      drawFish(kid.id, game.p, game.mode === 'rhythm' ? 0.7 : game.y, 1);
      if (game.mode === 'swim' && performance.now() < game.slowUntil) c.fillText('🌀', viewX(game.p), game.y * H - 30 * scale);
    }

    /* ----- bubble rhythm: tap when the ring meets the circle ----- */
    const PERIOD = 1100;
    every(() => {
      if (game?.mode !== 'rhythm') return;
      const ring = app.querySelector('.rhythm-ring');
      if (!ring) return;
      const phase = ((Date.now() - rec.startAt) % PERIOD + PERIOD) % PERIOD / PERIOD;
      ring.setAttribute('r', (90 - 70 * phase).toFixed(1));
    }, 30);
    function pulse() {
      if (!game || game.mode !== 'rhythm' || game.done || Date.now() < rec.startAt) return;
      const phase = ((Date.now() - rec.startAt) % PERIOD) / PERIOD;
      const r = 90 - 70 * phase;
      const off = Math.abs(r - 54);
      const other = posOf(opp());
      const behind = other.p - game.p > 60 ? 1.2 : 1;
      const pad = app.querySelector('.rhythm-pad');
      let word;
      if (off < 7) ((game.p += 62 * behind), (word = 'Perfect!'), chime([1046, 1318]));
      else if (off < 15) ((game.p += 36 * behind), (word = 'Good!'), chime([784]));
      else ((game.p += 10), (word = 'Keep going!'), chime([392]));
      if (pad) {
        pad.querySelector('.rhythm-word').textContent = word;
        pad.classList.remove('hit');
        void pad.getBoundingClientRect();
        pad.classList.add('hit');
      }
    }

    /* ----- the podium ----- */
    function ceremony() {
      if (shown === rec.id) return;
      shown = rec.id;
      // One last time, so the other iPad has our finish too.
      if (!solo && rec.finish?.[kid.id] != null) later(() => L.update(NAME, { finish: { [kid.id]: rec.finish[kid.id] } }).catch(() => {}), 400);
      cancelAnimationFrame(raf);
      const order = [...rec.players].sort((a, b) => (rec.finish[a] ?? 1e12) - (rec.finish[b] ?? 1e12));
      const tie = Math.abs((rec.finish[order[0]] ?? 0) - (rec.finish[order[1]] ?? 0)) < 150;
      const [first, second, third] = order.map(fishOf);
      const fishSVG = (f, i) => `<svg viewBox="-70 -40 100 80" class="podium-fish">${betta(f.look, `pod-${i}-${rec.id.slice(0, 4)}`)}</svg>`;
      app.querySelector('.race-top').innerHTML = `<p class="mem-turn">${tie ? "🤝 It's a tie! Two gold medals!" : `🏆 ${esc(first.name)} wins!`}</p>`;
      app.querySelector('.race-stage').innerHTML = `<div class="podium">
        <div class="podium-spot second"><div class="medal">${tie ? '🥇' : '🥈'}</div>${fishSVG(second, 2)}<div class="podium-block">${tie ? '1' : '2'}</div><b>${esc(second.name)}</b></div>
        <div class="podium-spot first"><div class="medal">🥇</div>${fishSVG(first, 1)}<div class="podium-block">1</div><b>${esc(first.name)}</b></div>
        ${third ? `<div class="podium-spot third"><div class="medal">🥉</div>${fishSVG(third, 3)}<div class="podium-block">3</div><b>${esc(third.name)}</b></div>` : ''}
      </div>${order.length > 3 ? `<p class="hint center">${order.slice(3).map((id, i) => `${i + 4}. ${esc(fishOf(id).name)}`).join(' · ')}</p>` : ''}`;
      app.querySelector('.race-controls').innerHTML = `<div class="row"><button class="btn big-btn" data-again>🔁 Race again</button><button class="btn ghost" data-menu>🏁 Pick a race</button></div>`;
      celebrate('🥇', 40);
      chime([523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]);
      say(
        (tie ? `It's a tie! Gold medals for ${first.name} and ${second.name}!` : `Gold medal for ${first.name}! Silver medal for ${second.name}!`) +
          (third ? ` Bronze medal for ${third.name}!` : '') +
          ' Great racing!'
      );
    }

    function changed() {
      if (rec.id && rec.players?.includes(kid.id) && Object.keys(rec.finish || {}).length >= rec.players.length) {
        if (!game || game.id !== rec.id) setup(); // just opened a race that's already over
        return ceremony();
      }
      setup();
    }
    onCleanup(L.watch(NAME, (r) => {
      const fresh = r || {};
      const newRace = fresh.id !== rec.id;
      rec = newRace ? fresh : { ...fresh, finish: { ...rec.finish, ...(fresh.finish || {}) } };
      if (newRace) changed();
      else if (Object.keys(rec.finish || {}).length >= (rec.players || []).length && rec.id) ceremony();
    }, (err) => (fail(err), changed())));
    changed();
    later(() => say(solo ? 'Fish race! Race the robot fish!' : 'Fish race! Pick a race.'), 200);
    listen((e) => {
      const m = e.target.closest('[data-mode]');
      if (m) return start(m.dataset.mode);
      if (e.target.closest('[data-pulse]')) return pulse();
      if (e.target.closest('[data-again]')) return start(rec.mode || 'swim');
      if (e.target.closest('[data-menu]')) {
        rec = {};
        game = null;
        L.reset(NAME, {}).catch(fail);
        return setup();
      }
    });
  }

  return { race: (kid) => race(kid, false), soloRace: (kid) => race(kid, true) };
}
