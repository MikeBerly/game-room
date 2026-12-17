/*
 * wobble.js — 🌉 Wobble Bridge: keep a wobbly plank level so your character doesn't fall in.
 *
 * The plank sits on one post over a pond (or a crocodile river, or lava). It tips towards the heavier side,
 * and the further it leans the faster it tips, so it always needs looking after. To balance it:
 *   - drag things from the tray (🧺 📦 🎃 🪨 🍉) onto the plank: further from the middle pushes harder,
 *   - or walk your character left and right with the arrow buttons.
 * Things happen to make it harder: the crane drops things on, seagulls land on the ends, wind blows,
 * round fruit rolls, and fish jump up and knock things off. Tip too far and you fall in: 3 hearts a level.
 * Last until the time runs out to finish a level (more hearts left = more stars). "Endless" goes on until
 * your hearts run out.
 *
 * Your character can be your player emoji, your Dress up look (or anything in your wardrobe), or a monster
 * from the Monster Zoo. Played on this iPad only; the only thing read from Firebase is the Monster Zoo,
 * once, while you're choosing a character.
 * Saved with device (store.js): wobble.{kidId}  { stars: { level: 1-3 }, best: seconds, hero, scene }
 */
import { personSVG } from './dressup.js';
import { monsterSVG } from './monsters.js';

const THINGS = {
  basket: { em: '🧺', m: 1, name: 'basket' },
  box: { em: '📦', m: 1.5, name: 'box' },
  pumpkin: { em: '🎃', m: 2, name: 'pumpkin' },
  rock: { em: '🪨', m: 2.5, name: 'rock' },
  melon: { em: '🍉', m: 2, name: 'watermelon', rolls: true },
  ball: { em: '⚽', m: 1, name: 'ball', rolls: true },
  bird: { em: '🐦', m: 1.5, name: 'seagull' },
};
const SCENES = {
  pond: { em: '🌊', name: 'Pond', sky: '#bae6fd', water: '#38bdf8', deco: '🐟', fall: 'Splash!' },
  croc: { em: '🐊', name: 'Crocodiles', sky: '#d9f99d', water: '#4d7c0f', deco: '🐊', fall: 'Splash! Swim away from the crocodiles!' },
  lava: { em: '🌋', name: 'Lava', sky: '#fed7aa', water: '#ea580c', deco: '🔥', fall: 'Ouch, hot hot hot!' },
};
// Each level: how long to last, how unsteady the plank is, what can happen (seconds between each).
const LEVELS = [
  { name: 'Calm pond', em: '😊', time: 25, U: 0.5, drop: [7, 10], pool: ['basket', 'box', 'pumpkin'] },
  { name: 'Seagulls', em: '🐦', time: 30, U: 0.55, drop: [7, 10], pool: ['basket', 'box', 'pumpkin'], birds: [8, 12] },
  { name: 'Rolling fruit', em: '🍉', time: 30, U: 0.6, drop: [6, 9], pool: ['basket', 'box', 'pumpkin', 'melon', 'ball'], birds: [10, 14] },
  { name: 'Windy day', em: '💨', time: 35, U: 0.6, drop: [6, 9], pool: ['basket', 'box', 'pumpkin', 'rock', 'melon'], birds: [10, 14], wind: [8, 12, 0.9] },
  { name: 'Crooked bridge', em: '📐', time: 35, U: 0.65, drop: [6, 9], pool: ['basket', 'box', 'pumpkin', 'rock'], birds: [9, 13], off: -0.1 },
  { name: 'Jumping fish', em: '🐟', time: 40, U: 0.65, drop: [5, 8], pool: ['basket', 'box', 'pumpkin', 'rock', 'melon'], birds: [10, 14], fish: [7, 10] },
  { name: 'Busy bridge', em: '🎪', time: 40, U: 0.7, drop: [4, 7], pool: ['basket', 'box', 'pumpkin', 'rock', 'melon', 'ball'], birds: [8, 11], wind: [9, 13, 1], fish: [8, 12] },
  { name: 'Big storm', em: '⛈️', time: 40, U: 0.75, drop: [4, 6], pool: ['box', 'pumpkin', 'rock', 'melon', 'ball'], birds: [8, 11], wind: [7, 10, 1.1], fish: [7, 10], off: 0.06 },
];
const ENDLESS = LEVELS.length; // the last button: no time limit
const HEARTS = 3;
const FALL_AT = 0.4; // radians (about 23°)
const PERSON = 3; // your character's weight
const PLANK = 3; // the plank's own weight (matters when the post isn't in the middle)
const WALK = 0.45; // plank lengths a second
const between = ([a, b]) => a + Math.random() * (b - a);

export function wobbleGame(k) {
  const { app, esc, say, chime, celebrate, device, live, onCleanup, soloShell } = k;

  return function wobble(kid) {
    const KEY = `wobble.${kid.id}`;
    const saved = () => device.get(KEY) || { stars: {} };
    const save = (ch) => device.set(KEY, { ...saved(), ...ch });
    const TITLE = '🌉 Wobble Bridge';
    let raf = 0;
    onCleanup(() => cancelAnimationFrame(raf));
    const timers = [];
    onCleanup(() => timers.forEach(clearTimeout));
    const after = (fn, ms) => timers.push(setTimeout(fn, ms));

    /* ---------- your character ---------- */
    const dress = () => device.get(`dressup.${kid.id}`) || {};
    function heroSVG(hero) {
      if (hero?.kind === 'person') return personSVG({ ...hero.look, bg: 'none' }).replace('viewBox="0 0 300 400"', 'viewBox="55 10 190 372" preserveAspectRatio="xMidYMax meet"');
      if (hero?.kind === 'monster') return monsterSVG(hero.look, 'idle').replace('viewBox="-10 -20 220 250"', 'viewBox="-10 -20 220 236" preserveAspectRatio="xMidYMax meet"');
      return `<span class="wb-emoji">${esc(kid.avatar || '🙂')}</span>`;
    }
    const sameHero = (a, b) => JSON.stringify(a || { kind: 'emoji' }) === JSON.stringify(b || { kind: 'emoji' });

    /* ---------- the menu ---------- */
    let zoo = null;
    function menu() {
      const s = saved();
      const hero = s.hero || { kind: 'emoji' };
      const scene = SCENES[s.scene] ? s.scene : 'pond';
      const d = dress();
      const choices = [{ kind: 'emoji' }];
      if (d.me) choices.push({ kind: 'person', look: d.me, label: 'Me!' });
      (d.wardrobe || []).forEach((w) => choices.push({ kind: 'person', look: w }));
      const mine = (m) => (m.by || []).includes(kid.id);
      Object.values(zoo || {})
        .filter((m) => m && m.p)
        .sort((a, b) => mine(b) - mine(a) || (b.at || 0) - (a.at || 0))
        .slice(0, 16)
        .forEach((m) => choices.push({ kind: 'monster', look: m.p, label: m.n }));
      const opened = (i) => i === 0 || (s.stars[i - 1] || 0) > 0;
      app.innerHTML = soloShell(
        kid,
        TITLE,
        `<p class="dg-say">Keep the bridge level so you don't fall in! Drag things onto the plank, or walk with ⬅️ ➡️.</p>
        <h2 class="fun-h">Who's on the bridge?</h2>
        <div class="wb-heroes">${choices
          .map((c, i) => `<button class="wb-pick${sameHero(c, hero) ? ' on' : ''}" data-hero="${i}"><span class="wb-pick-art">${heroSVG(c)}</span>${c.label ? `<small>${esc(c.label)}</small>` : ''}</button>`)
          .join('')}</div>
        ${d.me || d.wardrobe?.length ? '' : `<p class="dg-say small">Make yourself in 👗 Dress up, or a monster in 👾 Monster Maker, and they'll show up here!</p>`}
        <h2 class="fun-h">Where?</h2>
        <div class="row">${Object.entries(SCENES)
          .map(([id, sc]) => `<button class="btn${id === scene ? '' : ' ghost'} small" data-scene="${id}">${sc.em} ${sc.name}</button>`)
          .join('')}</div>
        <h2 class="fun-h">Levels</h2>
        <div class="wb-levels">${LEVELS.map(
          (l, i) => `<button class="wb-lv" data-lv="${i}" ${opened(i) ? '' : 'disabled'}><span class="fun-emoji">${opened(i) ? l.em : '🔒'}</span><b>${i + 1}. ${l.name}</b><small>${'⭐'.repeat(s.stars[i] || 0) || (opened(i) ? `${l.time} seconds` : '')}</small></button>`
        ).join('')}
          <button class="wb-lv" data-lv="${ENDLESS}" ${opened(3) ? '' : 'disabled'}><span class="fun-emoji">${opened(3) ? '♾️' : '🔒'}</span><b>Endless</b><small>${s.best ? `Best: ${s.best} s` : opened(3) ? 'How long can you last?' : 'Finish level 3'}</small></button>
        </div>`
      );
      const box = app.querySelector('.wb-heroes').parentElement;
      box.onclick = (e) => {
        const h = e.target.closest('[data-hero]');
        if (h) {
          const c = choices[Number(h.dataset.hero)];
          save({ hero: { kind: c.kind, look: c.look } });
          chime([659.25]);
          return menu();
        }
        const sc = e.target.closest('[data-scene]');
        if (sc) {
          save({ scene: sc.dataset.scene });
          return menu();
        }
        const lv = e.target.closest('[data-lv]');
        if (lv && !lv.disabled) play(Number(lv.dataset.lv));
      };
    }
    // The Monster Zoo is shared in the Game Club: read it once (then stop listening).
    if (live) {
      let stop = null;
      let first = true;
      stop = live.watch(
        'monsterzoo',
        (r) => {
          zoo = r || {};
          if (first && Object.keys(zoo).length && app.querySelector('.wb-heroes')) menu();
          first = false;
          if (stop) stop(), (stop = () => {});
        },
        () => {}
      );
      onCleanup(() => stop?.());
    }

    /* ---------- the game ---------- */
    function play(lv) {
      cancelAnimationFrame(raf);
      const endless = lv === ENDLESS;
      const s = saved();
      const scene = SCENES[s.scene] || SCENES.pond;
      const hero = s.hero || { kind: 'emoji' };
      let L = LEVELS[endless ? 0 : lv];
      const f = 0.5 + (L.off || 0); // where the post is along the plank (0..1)

      app.innerHTML = soloShell(
        kid,
        TITLE,
        `<div class="wb-hud"><span class="wb-hearts" data-hearts></span><div class="wb-meter"><i data-needle></i></div><span class="wb-time" data-time></span></div>
        <div class="wb-scene" style="--sky:${scene.sky};--water:${scene.water}">
          <div class="wb-cloud">☁️</div><div class="wb-cloud two">☁️</div>
          <div class="wb-water">${Array.from({ length: 5 }, (_, i) => `<span style="left:${8 + i * 21}%;animation-delay:${-i * 0.7}s">${scene.deco}</span>`).join('')}</div>
          <div class="wb-post"></div>
          <div class="wb-plank" style="left:calc(50% - ${f * 84}%);transform-origin:${f * 100}% 50%">
            <div class="wb-board"></div>
            <div class="wb-hero" data-hero>${heroSVG(hero)}</div>
          </div>
          <div class="wb-fx" data-fx></div>
          <div class="wb-over" data-over hidden></div>
        </div>
        <div class="wb-controls">
          <button class="wb-walk" data-walk="-1" aria-label="Walk left">⬅️</button>
          <div class="wb-tray" data-tray></div>
          <button class="wb-walk" data-walk="1" aria-label="Walk right">➡️</button>
        </div>
        <div class="row"><button class="btn ghost small" data-stop>⏹️ Stop</button></div>`
      );
      const $ = (sel) => app.querySelector(sel);
      const sceneEl = $('.wb-scene');
      const plankEl = $('.wb-plank');
      const heroEl = $('[data-hero]');
      const fx = $('[data-fx]');
      const trayEl = $('[data-tray]');
      const over = $('[data-over]');

      const g = { drift: 0, th: 0, w: 0, x: 0, walk: 0, wind: 0, windT: 0, hearts: HEARTS, t: 0, freeze: 1.2, done: false, falling: 0 };
      let things = []; // { kind, x, v, fall, life, el }
      let tray = [];
      const next = {};
      const plan = () => {
        next.drop = between(L.drop);
        next.tray = 0.5;
        next.birds = L.birds ? between(L.birds) : Infinity;
        next.wind = L.wind ? between(L.wind) : Infinity;
        next.fish = L.fish ? between(L.fish) : Infinity;
      };
      plan();
      const minX = -f + 0.04, maxX = 1 - f - 0.04;
      const pos = (x) => `${(x + f) * 100}%`;

      function addThing(kind, x, falling = 0.7, life = 0) {
        const el = document.createElement('div');
        el.className = `wb-thing${kind === 'bird' ? ' bird' : ''}${THINGS[kind].rolls ? ' rolls' : ''}`;
        el.textContent = THINGS[kind].em;
        plankEl.appendChild(el);
        const t = { kind, x: Math.max(minX, Math.min(maxX, x)), v: 0, fall: falling, life, el };
        things.push(t);
        return t;
      }
      function removeThing(t, how) {
        things = things.filter((o) => o !== t);
        if (how === 'fly') {
          t.el.classList.add('fly');
          after(() => t.el.remove(), 700);
        } else if (how === 'drop') {
          t.el.classList.add('drop');
          after(() => t.el.remove(), 600);
        } else t.el.remove();
      }
      function paintTray() {
        trayEl.innerHTML = Array.from({ length: 3 }, (_, i) =>
          tray[i] ? `<button class="wb-slot${picked === i ? ' on' : ''}" data-slot="${i}"><span>${THINGS[tray[i]].em}</span><small>${'●'.repeat(Math.round(THINGS[tray[i]].m * 2))}</small></button>` : `<span class="wb-slot empty"></span>`
        ).join('');
      }
      const hearts = () => ($('[data-hearts]').textContent = '❤️'.repeat(g.hearts) + '🤍'.repeat(HEARTS - g.hearts));
      hearts();
      const banner = (text, ms = 1400) => {
        const b = document.createElement('div');
        b.className = 'wb-banner';
        b.textContent = text;
        fx.appendChild(b);
        after(() => b.remove(), ms);
      };

      /* placing things: drag from the tray, or tap a tray thing and then tap the bridge */
      let picked = -1;
      let drag = null;
      function plankX(cx, cy) {
        const r = sceneEl.getBoundingClientRect();
        const P = r.width * 0.84;
        const px = r.left + r.width / 2;
        const py = r.top + r.height * 0.58;
        return ((cx - px) * Math.cos(g.th) + (cy - py) * Math.sin(g.th)) / P;
      }
      function place(i, cx, cy) {
        const kind = tray[i];
        if (!kind) return;
        tray.splice(i, 1);
        picked = -1;
        const t = addThing(kind, plankX(cx, cy), 0.25);
        chime([440 + THINGS[kind].m * 60]);
        paintTray();
        return t;
      }
      trayEl.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('[data-slot]');
        if (!b || g.done) return;
        e.preventDefault();
        const i = Number(b.dataset.slot);
        const ghost = document.createElement('div');
        ghost.className = 'wb-ghost';
        ghost.textContent = THINGS[tray[i]].em;
        document.body.appendChild(ghost);
        drag = { i, ghost, x0: e.clientX, y0: e.clientY, moved: false };
        moveGhost(e);
        try {
          trayEl.setPointerCapture(e.pointerId);
        } catch {}
      });
      const moveGhost = (e) => {
        if (!drag) return;
        drag.ghost.style.left = `${e.clientX}px`;
        drag.ghost.style.top = `${e.clientY}px`;
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 12) drag.moved = true;
      };
      trayEl.addEventListener('pointermove', moveGhost);
      const endDrag = (e) => {
        if (!drag) return;
        const d = drag;
        drag = null;
        d.ghost.remove();
        const r = sceneEl.getBoundingClientRect();
        const inScene = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
        if (d.moved && inScene && !g.falling) place(d.i, e.clientX, e.clientY);
        else if (!d.moved) {
          picked = picked === d.i ? -1 : d.i;
          if (picked >= 0) say(`Tap the bridge to put the ${THINGS[tray[picked]].name} there.`);
          paintTray();
        }
      };
      trayEl.addEventListener('pointerup', endDrag);
      trayEl.addEventListener('pointercancel', (e) => {
        if (drag) drag.ghost.remove();
        drag = null;
      });
      onCleanup(() => drag?.ghost.remove());
      sceneEl.addEventListener('pointerdown', (e) => {
        if (picked >= 0 && !g.done && !g.falling) place(picked, e.clientX, e.clientY);
      });

      /* walking: hold an arrow */
      app.querySelectorAll('[data-walk]').forEach((b) => {
        const dir = Number(b.dataset.walk);
        const start = (e) => {
          e.preventDefault();
          g.walk = dir;
          b.classList.add('on');
        };
        const stop = () => {
          if (g.walk === dir) g.walk = 0;
          b.classList.remove('on');
        };
        b.addEventListener('pointerdown', start);
        b.addEventListener('pointerup', stop);
        b.addEventListener('pointerleave', stop);
        b.addEventListener('pointercancel', stop);
      });
      const keys = (e) => {
        if (e.key === 'ArrowLeft') g.walk = e.type === 'keydown' ? -1 : 0;
        if (e.key === 'ArrowRight') g.walk = e.type === 'keydown' ? 1 : 0;
      };
      window.addEventListener('keydown', keys);
      window.addEventListener('keyup', keys);
      onCleanup(() => {
        window.removeEventListener('keydown', keys);
        window.removeEventListener('keyup', keys);
      });
      $('[data-stop]').onclick = () => menu();

      /* things that happen */
      function happen(dt) {
        for (const key of ['birds', 'wind', 'fish']) if (next[key] === Infinity && L[key]) next[key] = between(L[key]); // endless: new things start happening
        for (const key of ['drop', 'tray', 'birds', 'wind', 'fish']) next[key] -= dt;
        if (next.tray <= 0) {
          next.tray = 3.2;
          if (tray.length < 3) {
            tray.push(L.pool[Math.floor(Math.random() * L.pool.length)]);
            paintTray();
          }
        }
        if (next.drop <= 0) {
          next.drop = between(L.drop);
          const kind = L.pool[Math.floor(Math.random() * L.pool.length)];
          addThing(kind, minX + Math.random() * (maxX - minX));
          banner(`🏗️ A ${THINGS[kind].name}!`, 1000);
        }
        if (next.birds <= 0) {
          next.birds = between(L.birds);
          const side = Math.random() < 0.5 ? -1 : 1;
          addThing('bird', side < 0 ? minX + 0.02 : maxX - 0.02, 0.9, 5 + Math.random() * 2);
          banner(side < 0 ? '🐦 ⬅️ A seagull!' : 'A seagull! ➡️ 🐦', 1200);
          say('A seagull!');
        }
        if (next.wind <= 0) {
          next.wind = between(L.wind);
          g.wind = (Math.random() < 0.5 ? -1 : 1) * L.wind[2];
          g.windT = 3;
          const w = document.createElement('div');
          w.className = `wb-wind ${g.wind > 0 ? 'right' : 'left'}`;
          w.textContent = '💨 💨 💨';
          fx.appendChild(w);
          after(() => w.remove(), 3000);
          say('Windy!');
        }
        if (next.fish <= 0) {
          next.fish = between(L.fish);
          const list = things.filter((t) => t.kind !== 'bird' && t.fall <= 0);
          const t = list[Math.floor(Math.random() * list.length)];
          if (t) {
            const fish = document.createElement('div');
            fish.className = 'wb-fish';
            fish.textContent = '🐟';
            fish.style.left = pos(t.x);
            plankEl.appendChild(fish);
            after(() => fish.remove(), 900);
            after(() => things.includes(t) && removeThing(t, 'drop'), 350);
            say('A fish knocked it off!');
          }
        }
      }

      /* the wobble */
      function step(dt) {
        if (g.windT > 0 && (g.windT -= dt) <= 0) g.wind = 0;
        g.x = Math.max(minX, Math.min(maxX, g.x + g.walk * WALK * dt));
        // a gentle, ever-changing wobble, so the bridge is never quite still
        g.drift += (Math.random() - 0.5) * 1.2 * dt - g.drift * 0.4 * dt;
        let torque = PERSON * g.x + PLANK * (0.5 - f) + g.wind + g.drift;
        for (const t of [...things]) {
          if (t.fall > 0) {
            t.fall -= dt;
            continue;
          }
          const th = THINGS[t.kind];
          if (t.life && (t.life -= dt) <= 0) {
            removeThing(t, 'fly');
            continue;
          }
          // round things roll downhill; boxes slide only when it's really steep
          if (th.rolls) t.v += Math.sin(g.th) * 2.2 * dt;
          else if (Math.abs(g.th) > 0.24) t.v += Math.sin(g.th) * 0.9 * dt;
          t.v *= th.rolls ? 0.995 : 0.9;
          t.x += t.v * dt;
          if (t.x < -f - 0.02 || t.x > 1 - f + 0.02) {
            removeThing(t, 'drop');
            chime([300, 200]);
            continue;
          }
          torque += th.m * t.x;
        }
        // It tips towards the heavier side, and the more it leans the faster it goes.
        const a = 0.3 * torque * Math.cos(g.th) + L.U * Math.sin(g.th) - 1.6 * g.w;
        g.w += a * dt;
        g.th += g.w * dt;
      }
      function draw() {
        plankEl.style.transform = `rotate(${g.th}rad)`;
        heroEl.style.left = pos(g.x);
        heroEl.style.transform = `translateX(-50%) rotate(${-g.th * 0.6}rad)${g.walk ? ` scaleX(${g.walk})` : ''}`;
        for (const t of things) {
          t.el.style.left = pos(t.x);
          t.el.style.setProperty('--drop', `${Math.max(0, t.fall) * -320}px`);
          t.el.style.setProperty('--spin', `${t.x * 900}deg`);
        }
        const lean = Math.min(1, Math.abs(g.th) / FALL_AT);
        const needle = $('[data-needle]');
        needle.style.left = `${50 + (g.th / FALL_AT) * 50}%`;
        needle.style.background = lean < 0.5 ? '#22c55e' : lean < 0.8 ? '#f59e0b' : '#ef4444';
        $('[data-time]').textContent = endless ? `⏱️ ${Math.floor(g.t)} s` : `⏱️ ${Math.max(0, Math.ceil(L.time - g.t))} s`;
      }

      function fallIn() {
        g.falling = 1;
        g.hearts--;
        hearts();
        heroEl.classList.add('falling');
        const sp = document.createElement('div');
        sp.className = 'wb-splash';
        sp.textContent = scene.deco === '🔥' ? '🔥💥🔥' : '💦💦💦';
        fx.appendChild(sp);
        after(() => sp.remove(), 1400);
        chime([523.25, 392, 261.63]);
        if (g.hearts <= 0) {
          say(scene.fall);
          return after(() => finish(false), 1400);
        }
        say(`${scene.fall} ${g.hearts} ${g.hearts === 1 ? 'heart' : 'hearts'} left.`);
        after(() => {
          // back on a fresh, level bridge
          things.forEach((t) => t.el.remove());
          things = [];
          Object.assign(g, { drift: 0, th: 0, w: 0, x: 0, wind: 0, windT: 0, falling: 0, freeze: 1.2 });
          heroEl.classList.remove('falling');
          plan();
          banner('Ready… go!', 1100);
        }, 1600);
      }

      function finish(win) {
        g.done = true;
        const st = saved();
        let line;
        if (endless) {
          const secs = Math.floor(g.t);
          const best = Math.max(st.best || 0, secs);
          save({ best });
          line = `You lasted ${secs} seconds!${secs >= best && secs > 0 ? ' 🏅 Your best ever!' : ` Best: ${best} s`}`;
          celebrate('🌉', 20);
        } else if (win) {
          save({ stars: { ...st.stars, [lv]: Math.max(st.stars[lv] || 0, g.hearts) } });
          line = `${'⭐'.repeat(g.hearts)}${g.hearts === HEARTS ? ' Not a single splash!' : ''}`;
          celebrate('⭐', 26);
          chime();
        } else line = 'Oh no, out of hearts! Try again?';
        say(endless ? line.replace(/🏅/, '') : win ? 'You made it!' : 'Out of hearts! Try again?');
        over.hidden = false;
        const more = !endless && win && lv + 1 < LEVELS.length;
        over.innerHTML = `<div class="hk-win"><div class="fun-star">${win || endless ? '🎉' : '💦'}</div><h2>${endless ? 'Endless' : win ? `Level ${lv + 1} done!` : 'Splash!'}</h2><p>${line}</p>
          <div class="row">${more ? `<button class="btn go" data-next>▶️ Next level</button>` : ''}<button class="btn${more ? ' ghost' : ' go'}" data-again>🔁 Play again</button><button class="btn ghost" data-menu>🌉 Levels</button></div></div>`;
        over.querySelector('[data-next]')?.addEventListener('click', () => play(lv + 1));
        over.querySelector('[data-again]').onclick = () => play(lv);
        over.querySelector('[data-menu]').onclick = () => menu();
      }

      let last = performance.now();
      function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!g.done && !g.falling) {
          if (g.freeze > 0) g.freeze -= dt;
          else {
            g.t += dt;
            if (endless) L = LEVELS[Math.min(LEVELS.length - 1, Math.floor(g.t / 20))];
            happen(dt);
            step(dt);
            if (Math.abs(g.th) > FALL_AT) {
              g.th = Math.sign(g.th) * FALL_AT;
              fallIn();
            } else if (!endless && g.t >= L.time) finish(true);
          }
        }
        if (g.falling) g.th += (Math.sign(g.th) * 0.7 - g.th) * Math.min(1, dt * 6);
        draw();
        raf = requestAnimationFrame(frame);
      }
      paintTray();
      draw();
      banner(endless ? 'How long can you last?' : `${L.em} ${L.name}: last ${L.time} seconds!`, 1600);
      say(endless ? 'Endless! How long can you last?' : `${L.name}! Keep the bridge level for ${L.time} seconds.`);
      raf = requestAnimationFrame(frame);
    }

    menu();
  };
}
