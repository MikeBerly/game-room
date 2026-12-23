/*
 * wobble.js — 🌉 Wobble Bridge: keep a wobbly plank level so your character doesn't fall in.
 *
 * The plank sits on one post. It tips towards the heavier side, and the further it leans the faster it
 * tips, so it always needs looking after. To balance it:
 *   - drag things from the tray (🧺 📦 🎃 🪨 🍉 🎈) onto the plank: further from the middle pushes harder,
 *     and a balloon 🎈 lifts its side up instead of pushing it down,
 *   - or walk your character left and right with the arrow buttons.
 * Three worlds of 8 levels, each adding new things:
 *   🌊 Pond: the crane drops things on, seagulls land on the ends, wind, rolling fruit, jumping fish.
 *   🐊 Crocodile River: balloons (they pop after a while), crocodiles that snap at the low end,
 *      an icy plank where everything slides.
 *   🌋 Volcano: the post slides back and forth, fireballs to dodge, and delivery levels (carry 🎁 from one
 *      end to the 🚩 at the other).
 * Tip too far and you fall in: 3 hearts a level. Last until the time runs out (or deliver all the presents)
 * to finish; more hearts left = more stars. Stars unlock hats and plank styles. "Endless" goes on until
 * your hearts run out.
 *
 * Your character can be your player emoji, your Dress up look (or anything in your wardrobe), or a monster
 * from the Monster Zoo. Played on this iPad only; the only thing read from Firebase is the Monster Zoo,
 * once, while you're choosing a character.
 * Saved with device (store.js): wobble.{kidId}  { stars: { level: 1-3 }, best: seconds, hero, scene, hat, plank }
 *
 * Positions along the plank (u) go from 0 (left end) to 1 (right end); f is where the post is.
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
  balloon: { em: '🎈', m: -1.4, name: 'balloon', floats: true },
  bird: { em: '🐦', m: 1.5, name: 'seagull' },
};
const SCENES = {
  pond: { em: '🌊', name: 'Pond', sky: '#bae6fd', water: '#38bdf8', deco: '🐟', fall: 'Splash!' },
  croc: { em: '🐊', name: 'Crocodiles', sky: '#d9f99d', water: '#4d7c0f', deco: '🐊', fall: 'Splash! Swim away from the crocodiles!' },
  lava: { em: '🌋', name: 'Lava', sky: '#fed7aa', water: '#ea580c', deco: '🔥', fall: 'Ouch, hot hot hot!' },
};
const WORLDS = [
  { em: '🌊', name: 'Pond', scene: 'pond' },
  { em: '🐊', name: 'Crocodile River', scene: 'croc' },
  { em: '🌋', name: 'Volcano', scene: 'lava' },
];
const BASIC = ['basket', 'box', 'pumpkin'];
const ROLL = ['melon', 'ball'];
// Each level: how long to last, how unsteady the plank is, and what can happen (seconds between each).
//   balloons: balloons come in the tray · croc: crocodile snaps · ice: everything slides
//   slide: [how far, seconds] the post moves · fire: fireballs · deliver: presents to carry across (no timer)
const LEVELS = [
  // 🌊 World 1: Pond
  { name: 'Calm pond', em: '😊', time: 25, U: 0.5, drop: [7, 10], pool: BASIC },
  { name: 'Seagulls', em: '🐦', time: 30, U: 0.55, drop: [7, 10], pool: BASIC, birds: [8, 12] },
  { name: 'Rolling fruit', em: '🍉', time: 30, U: 0.6, drop: [6, 9], pool: [...BASIC, ...ROLL], birds: [10, 14] },
  { name: 'Windy day', em: '💨', time: 35, U: 0.6, drop: [6, 9], pool: [...BASIC, 'rock', 'melon'], birds: [10, 14], wind: [8, 12, 0.9] },
  { name: 'Crooked bridge', em: '📐', time: 35, U: 0.65, drop: [6, 9], pool: [...BASIC, 'rock'], birds: [9, 13], off: -0.1 },
  { name: 'Jumping fish', em: '🐟', time: 40, U: 0.65, drop: [5, 8], pool: [...BASIC, 'rock', 'melon'], birds: [10, 14], fish: [7, 10] },
  { name: 'Busy bridge', em: '🎪', time: 40, U: 0.7, drop: [4, 7], pool: [...BASIC, 'rock', ...ROLL], birds: [8, 11], wind: [9, 13, 1], fish: [8, 12] },
  { name: 'Big storm', em: '⛈️', time: 40, U: 0.75, drop: [4, 6], pool: ['box', 'pumpkin', 'rock', ...ROLL], birds: [8, 11], wind: [7, 10, 1.1], fish: [7, 10], off: 0.06 },
  // 🐊 World 2: Crocodile River
  { name: 'Balloons', em: '🎈', time: 30, U: 0.55, drop: [5, 8], pool: [...BASIC, 'rock'], balloons: true },
  { name: 'Crocodile snap', em: '🐊', time: 30, U: 0.6, drop: [6, 9], pool: BASIC, croc: [7, 10] },
  { name: 'Icy plank', em: '🧊', time: 30, U: 0.55, drop: [7, 10], pool: BASIC, ice: true },
  { name: 'Balloon party', em: '🥳', time: 35, U: 0.6, drop: [5, 8], pool: [...BASIC, 'rock', ...ROLL], balloons: true, birds: [8, 12] },
  { name: 'Snappy and windy', em: '🌬️', time: 35, U: 0.65, drop: [6, 9], pool: [...BASIC, 'rock'], croc: [7, 10], wind: [9, 13, 0.9] },
  { name: 'Slippery fruit', em: '⛸️', time: 35, U: 0.6, drop: [6, 9], pool: [...BASIC, ...ROLL], ice: true, birds: [9, 13] },
  { name: 'Busy river', em: '🛶', time: 40, U: 0.7, drop: [5, 8], pool: [...BASIC, 'rock', 'melon'], balloons: true, croc: [8, 11], fish: [8, 12] },
  { name: 'River storm', em: '🌧️', time: 40, U: 0.75, drop: [4, 7], pool: [...BASIC, 'rock', ...ROLL], balloons: true, croc: [8, 11], ice: true, wind: [9, 13, 1] },
  // 🌋 World 3: Volcano
  { name: 'Moving post', em: '🛤️', time: 30, U: 0.5, drop: [6, 9], pool: BASIC, slide: [0.08, 10] },
  { name: 'Fireballs', em: '☄️', time: 30, U: 0.6, drop: [6, 9], pool: BASIC, fire: [5, 8] },
  { name: 'Special delivery', em: '🎁', U: 0.45, drop: [8, 11], pool: BASIC, deliver: 5 },
  { name: 'Hot and windy', em: '🔥', time: 35, U: 0.65, drop: [6, 9], pool: [...BASIC, 'rock'], fire: [6, 9], wind: [9, 13, 0.9], balloons: true },
  { name: 'Delivery dash', em: '🏃', U: 0.6, drop: [6, 9], pool: [...BASIC, ...ROLL], deliver: 7, birds: [9, 13], balloons: true },
  { name: 'Ice in the volcano', em: '🧊', time: 35, U: 0.6, drop: [6, 9], pool: BASIC, ice: true, fire: [6, 9] },
  { name: 'Everything!', em: '🎢', time: 40, U: 0.7, drop: [5, 8], pool: [...BASIC, 'rock', ...ROLL], slide: [0.1, 8], fire: [6, 9], birds: [9, 12], balloons: true },
  { name: 'Volcano finale', em: '🌋', U: 0.65, drop: [6, 9], pool: [...BASIC, 'rock', 'melon'], deliver: 8, slide: [0.08, 10], fire: [7, 10], balloons: true },
];
const PER_WORLD = 8;
const MAX_STARS = LEVELS.length * 3;
// Endless gets harder every 15 seconds, through these levels (no delivery levels).
const RAMP = [0, 1, 2, 3, 8, 9, 6, 10, 12, 16, 17, 13, 19, 21, 22];
const HATS = [
  ['', '🚫', 0],
  ['🎩', '🎩', 3],
  ['🧢', '🧢', 9],
  ['👒', '👒', 15],
  ['🎀', '🎀', 21],
  ['👑', '👑', 30],
  ['🎓', '🎓', 40],
  ['⛑️', '⛑️', 50],
  ['🌟', '🌟', 66],
];
const PLANKS = [
  ['wood', '🪵', 'Wood', 0],
  ['rainbow', '🌈', 'Rainbow', 12],
  ['candy', '🍭', 'Candy', 24],
  ['gold', '✨', 'Gold', 45],
];
const HEARTS = 3;
const FALL_AT = 0.4; // radians (about 23°)
const PERSON = 3; // your character's weight
const PRESENT = 1.5; // a present's weight, while you carry it (you walk slower, too)
const PLANK = 3; // the plank's own weight (matters when the post isn't in the middle)
const WALK = 0.45; // plank lengths a second
const MIN_U = 0.04, MAX_U = 0.96;
const between = ([a, b]) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function wobbleGame(k) {
  const { app, esc, say, chime, celebrate, device, live, onCleanup, soloShell } = k;

  return function wobble(kid) {
    const KEY = `wobble.${kid.id}`;
    const saved = () => ({ stars: {}, ...(device.get(KEY) || {}) });
    const save = (ch) => device.set(KEY, { ...saved(), ...ch });
    const starCount = (s) => Object.values(s.stars || {}).reduce((a, b) => a + b, 0);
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
    let customOpen = false; // hats, planks and places are tucked away until asked for
    function menu() {
      cancelAnimationFrame(raf);
      const s = saved();
      const hero = s.hero || { kind: 'emoji' };
      const scene = SCENES[s.scene] ? s.scene : 'auto';
      const stars = starCount(s);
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
      const todo = LEVELS.findIndex((_, i) => !s.stars[i]); // the next level they haven't finished
      const upNext = todo < 0 ? LEVELS.length - 1 : todo;
      const lvButton = (l, i) =>
        `<button class="wb-lv" data-lv="${i}" ${opened(i) ? '' : 'disabled'}><span class="fun-emoji">${opened(i) ? l.em : '🔒'}</span><b>${i + 1}. ${l.name}</b><small>${
          '⭐'.repeat(s.stars[i] || 0) || (opened(i) ? (l.deliver ? `Deliver ${l.deliver} 🎁` : `${l.time} seconds`) : '')
        }</small></button>`;
      const worldStars = (w) => LEVELS.slice(w * PER_WORLD, (w + 1) * PER_WORLD).reduce((a, _, j) => a + (s.stars[w * PER_WORLD + j] || 0), 0);
      app.innerHTML = soloShell(
        kid,
        TITLE,
`<p class="dg-say">Keep the bridge level! Drag things onto the plank, or walk with ⬅️ ➡️.</p>
        <div class="start-row">
          <button class="big-play" data-lv="${upNext}"><span class="wb-pick-art">${heroSVG(hero)}</span><span><b>▶️ Play</b><small>${LEVELS[upNext].em} ${upNext + 1}. ${LEVELS[upNext].name}</small></span></button>
          <button class="btn ghost" data-custom>🎩 ${customOpen ? 'Close' : 'Change my look'}</button>
        </div>
        ${customOpen ? `<div class="panel-soft">
        <h3>Who's on the bridge?</h3>
        <div class="wb-heroes">${choices
          .map((c, i) => `<button class="wb-pick${sameHero(c, hero) ? ' on' : ''}" data-hero="${i}"><span class="wb-pick-art">${heroSVG(c)}</span>${c.label ? `<small>${esc(c.label)}</small>` : ''}</button>`)
          .join('')}</div>
        ${d.me || d.wardrobe?.length ? '' : `<p class="dg-say small">Make yourself in 👗 Dress up, or a monster in 👾 Monster Maker, and they'll show up here!</p>`}
        <h3>Hats and planks <small class="wb-total">⭐ ${stars} of ${MAX_STARS}</small></h3>
        <div class="wb-unlocks">${HATS.map(([id, em, need]) =>
          stars >= need
            ? `<button class="wb-unlock${(s.hat || '') === id ? ' on' : ''}" data-hat="${id}" aria-label="${id ? 'Hat' : 'No hat'}">${em}</button>`
            : `<span class="wb-unlock locked">${em}<small>🔒${need}⭐</small></span>`
        ).join('')}</div>
        <div class="wb-unlocks">${PLANKS.map(([id, em, name, need]) =>
          stars >= need
            ? `<button class="wb-unlock wide${(s.plank || 'wood') === id ? ' on' : ''}" data-plank="${id}">${em}<small>${name}</small></button>`
            : `<span class="wb-unlock wide locked">${em}<small>🔒${need}⭐</small></span>`
        ).join('')}</div>
        <h3>Where?</h3>
        <div class="row">
          <button class="btn${scene === 'auto' ? '' : ' ghost'} small" data-scene="auto">🗺️ Each world's own</button>
          ${Object.entries(SCENES)
            .map(([id, sc]) => `<button class="btn${id === scene ? '' : ' ghost'} small" data-scene="${id}">${sc.em} ${sc.name}</button>`)
            .join('')}</div></div>` : ''}
        ${WORLDS.map((w, wi) => {
          const first = wi * PER_WORLD;
          const open = opened(first);
          return `<h2 class="fun-h">${w.em} World ${wi + 1}: ${w.name} <small class="wb-total">⭐ ${worldStars(wi)} of ${PER_WORLD * 3}</small></h2>
            ${open ? '' : `<p class="dg-say small">🔒 Finish level ${first} to open ${w.name}!</p>`}
            <div class="wb-levels">${LEVELS.slice(first, first + PER_WORLD).map((l, j) => lvButton(l, first + j)).join('')}</div>`;
        }).join('')}
        <h2 class="fun-h">♾️ Endless</h2>
        <div class="wb-levels"><button class="wb-lv" data-lv="endless" ${opened(3) ? '' : 'disabled'}><span class="fun-emoji">${opened(3) ? '♾️' : '🔒'}</span><b>Endless</b><small>${
          s.best ? `Best: ${s.best} s` : opened(3) ? 'How long can you last?' : 'Finish level 3'
        }</small></button></div>`
      );
      const box = app.querySelector('.start-row').parentElement;
      box.onclick = (e) => {
        if (e.target.closest('[data-custom]')) {
          customOpen = !customOpen;
          chime([587.33]);
          return menu();
        }
        const h = e.target.closest('[data-hero]');
        if (h) {
          const c = choices[Number(h.dataset.hero)];
          save({ hero: { kind: c.kind, look: c.look } });
          chime([659.25]);
          return menu();
        }
        const hat = e.target.closest('[data-hat]');
        if (hat) {
          save({ hat: hat.dataset.hat });
          chime([783.99]);
          return menu();
        }
        const pl = e.target.closest('[data-plank]');
        if (pl) {
          save({ plank: pl.dataset.plank });
          chime([587.33]);
          return menu();
        }
        const sc = e.target.closest('[data-scene]');
        if (sc) {
          save({ scene: sc.dataset.scene });
          return menu();
        }
        const lv = e.target.closest('[data-lv]');
        if (lv && !lv.disabled) play(lv.dataset.lv === 'endless' ? 'endless' : Number(lv.dataset.lv));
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
          if (first && Object.keys(zoo).length && app.querySelector('.start-row')) menu();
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
      const endless = lv === 'endless';
      const s = saved();
      const world = endless ? 0 : Math.floor(lv / PER_WORLD);
      const scene = SCENES[s.scene] || SCENES[WORLDS[world].scene];
      const hero = s.hero || { kind: 'emoji' };
      let L = endless ? LEVELS[RAMP[0]] : LEVELS[lv];
      const delivering = !endless && !!L.deliver;
      const postAt = (t) => clamp(0.5 + (L.off || 0) + (L.slide ? L.slide[0] * Math.sin((2 * Math.PI * t) / L.slide[1]) : 0), 0.3, 0.7);

      app.innerHTML = soloShell(
        kid,
        TITLE,
        `<div class="wb-hud"><span class="wb-hearts" data-hearts></span><div class="wb-meter"><i data-needle></i></div><span class="wb-time" data-time></span></div>
        <div class="wb-scene" style="--sky:${scene.sky};--water:${scene.water}">
          <div class="wb-cloud">☁️</div><div class="wb-cloud two">☁️</div>
          <div class="wb-water">${Array.from({ length: 5 }, (_, i) => `<span style="left:${8 + i * 21}%;animation-delay:${-i * 0.7}s">${scene.deco}</span>`).join('')}</div>
          <div class="wb-post"></div>
          <div class="wb-plank">
            <div class="wb-board plank-${esc(s.plank || 'wood')}"></div>
            <div class="wb-hero kind-${hero.kind || 'emoji'}" data-hero>${heroSVG(hero)}${s.hat ? `<span class="wb-hat">${esc(s.hat)}</span>` : ''}<span class="wb-carry" data-carry hidden>🎁</span></div>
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
      const boardEl = $('.wb-board');
      const heroEl = $('[data-hero]');
      const carryEl = $('[data-carry]');
      const fx = $('[data-fx]');
      const trayEl = $('[data-tray]');
      const over = $('[data-over]');

      const g = { drift: 0, th: 0, w: 0, u: 0.5, walk: 0, wind: 0, windT: 0, hearts: HEARTS, t: 0, freeze: 1.2, done: false, falling: 0, f: postAt(0), delivered: 0 };
      let things = []; // { kind, u, v, fall, life, el }
      let tray = [];
      let gift = null; // { u, carried, el } and the 🚩 it goes to
      let flag = null;
      const next = {};
      const KINDS = ['drop', 'tray', 'birds', 'wind', 'fish', 'croc', 'fire'];
      const plan = () => {
        next.drop = between(L.drop);
        next.tray = 0.5;
        for (const key of ['birds', 'wind', 'fish', 'croc', 'fire']) next[key] = L[key] ? between(L[key]) : Infinity;
      };
      plan();
      const pos = (u) => `${u * 100}%`;
      const placePlank = () => {
        plankEl.style.left = `calc(50% - ${g.f * 84}%)`;
        plankEl.style.transformOrigin = `${g.f * 100}% 50%`;
        boardEl.classList.toggle('ice', !!L.ice);
      };

      function addThing(kind, u, falling = 0.7, life = 0) {
        const el = document.createElement('div');
        const th = THINGS[kind];
        el.className = `wb-thing${kind === 'bird' ? ' bird' : ''}${th.rolls ? ' rolls' : ''}${th.floats ? ' floats' : ''}`;
        el.textContent = th.em;
        plankEl.appendChild(el);
        const t = { kind, u: clamp(u, MIN_U, MAX_U), v: 0, fall: falling, life: life || (th.floats ? between([8, 11]) : 0), el };
        things.push(t);
        return t;
      }
      function removeThing(t, how) {
        things = things.filter((o) => o !== t);
        if (how === 'fly' || how === 'pop') {
          if (how === 'pop') {
            t.el.textContent = '💥';
            chime([1046.5]);
          }
          t.el.classList.add(how === 'pop' ? 'popped' : 'fly');
          after(() => t.el.remove(), 700);
        } else if (how === 'drop') {
          t.el.classList.add('drop');
          after(() => t.el.remove(), 600);
        } else t.el.remove();
      }
      const knockNear = (u, r) => things.filter((t) => t.fall <= 0 && Math.abs(t.u - u) < r).forEach((t) => removeThing(t, 'drop'));
      function paintTray() {
        trayEl.innerHTML = Array.from({ length: 3 }, (_, i) => {
          const th = THINGS[tray[i]];
          return th
            ? `<button class="wb-slot${picked === i ? ' on' : ''}" data-slot="${i}"><span>${th.em}</span><small>${th.m < 0 ? '⬆️ lifts' : '●'.repeat(Math.round(th.m * 2))}</small></button>`
            : `<span class="wb-slot empty"></span>`;
        }).join('');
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
      const fxOnPlank = (cls, text, u, ms) => {
        const el = document.createElement('div');
        el.className = cls;
        el.textContent = text;
        el.style.left = pos(u);
        plankEl.appendChild(el);
        after(() => el.remove(), ms);
        return el;
      };

      /* 🎁 delivery: a present at one end, a 🚩 at the other */
      function newGift(atLeft) {
        gift?.el.remove();
        flag?.remove();
        const u = atLeft ? 0.06 : 0.94;
        const el = document.createElement('div');
        el.className = 'wb-thing gift';
        el.textContent = '🎁';
        el.style.left = pos(u);
        plankEl.appendChild(el);
        gift = { u, carried: false, el, to: atLeft ? 0.94 : 0.06 };
        flag = document.createElement('div');
        flag.className = 'wb-flag';
        flag.textContent = '🚩';
        flag.style.left = pos(gift.to);
        plankEl.appendChild(flag);
        carryEl.hidden = true;
      }
      if (delivering) newGift(true);

      /* placing things: drag from the tray, or tap a tray thing and then tap the bridge */
      let picked = -1;
      let drag = null;
      function plankU(cx, cy) {
        const r = sceneEl.getBoundingClientRect();
        const P = r.width * 0.84;
        const px = r.left + r.width / 2;
        const py = r.top + r.height * 0.58;
        return ((cx - px) * Math.cos(g.th) + (cy - py) * Math.sin(g.th)) / P + g.f;
      }
      function place(i, cx, cy) {
        const kind = tray[i];
        if (!kind) return;
        tray.splice(i, 1);
        picked = -1;
        const t = addThing(kind, plankU(cx, cy), 0.25);
        chime([440 + Math.abs(THINGS[kind].m) * 60]);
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
      trayEl.addEventListener('pointercancel', () => {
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
        for (const key of ['birds', 'wind', 'fish', 'croc', 'fire']) if (next[key] === Infinity && L[key]) next[key] = between(L[key]); // endless: new things start happening
        for (const key of KINDS) next[key] -= dt;
        if (next.tray <= 0) {
          next.tray = 3.2;
          if (tray.length < 3) {
            const pool = L.balloons ? [...L.pool, 'balloon', 'balloon'] : L.pool;
            // never three balloons waiting
            let kind = pool[Math.floor(Math.random() * pool.length)];
            if (kind === 'balloon' && tray.filter((x) => x === 'balloon').length >= 2) kind = L.pool[0];
            tray.push(kind);
            paintTray();
          }
        }
        if (next.drop <= 0) {
          next.drop = between(L.drop);
          const kind = L.pool[Math.floor(Math.random() * L.pool.length)];
          addThing(kind, MIN_U + Math.random() * (MAX_U - MIN_U));
          banner(`🏗️ A ${THINGS[kind].name}!`, 1000);
        }
        if (next.birds <= 0) {
          next.birds = between(L.birds);
          const side = Math.random() < 0.5 ? -1 : 1;
          addThing('bird', side < 0 ? MIN_U + 0.02 : MAX_U - 0.02, 0.9, 5 + Math.random() * 2);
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
          const list = things.filter((t) => t.kind !== 'bird' && !THINGS[t.kind].floats && t.fall <= 0);
          const t = list[Math.floor(Math.random() * list.length)];
          if (t) {
            fxOnPlank('wb-fish', '🐟', t.u, 900);
            after(() => things.includes(t) && removeThing(t, 'drop'), 350);
            say('A fish knocked it off!');
          }
        }
        if (next.croc <= 0) {
          // 🐊 snaps at whichever end is lower, a moment after it pops up
          next.croc = between(L.croc);
          const right = Math.abs(g.th) > 0.03 ? g.th > 0 : Math.random() < 0.5;
          const end = right ? MAX_U : MIN_U;
          const c = document.createElement('div');
          c.className = `wb-croc ${right ? 'right' : 'left'}`;
          c.textContent = '🐊';
          fx.appendChild(c);
          after(() => c.remove(), 1900);
          banner(right ? 'Snap! ➡️ 🐊' : '🐊 ⬅️ Snap!', 1100);
          say('Crocodile!');
          after(() => {
            if (g.done || g.falling) return;
            c.classList.add('snap');
            chime([196, 147]);
            knockNear(end, 0.16);
            if (Math.abs(g.u - end) < 0.13) fallIn('🐊 Chomp! Stay away from the crocodile!');
          }, 1100);
        }
        if (next.fire <= 0) {
          // ☄️ a target shows where the fireball will land; get out of the way!
          next.fire = between(L.fire);
          const u = clamp(Math.random() < 0.5 ? g.u + (Math.random() - 0.5) * 0.2 : MIN_U + Math.random() * (MAX_U - MIN_U), 0.08, 0.92);
          fxOnPlank('wb-target', '🎯', u, 1400);
          after(() => !g.done && !g.falling && fxOnPlank('wb-fireball', '☄️', u, 600), 900);
          after(() => {
            if (g.done || g.falling) return;
            fxOnPlank('wb-boom', '💥', u, 600);
            chime([220, 165]);
            knockNear(u, 0.08);
            if (Math.abs(g.u - u) < 0.08) fallIn('Ouch! A fireball!');
          }, 1400);
        }
      }

      /* the wobble */
      function step(dt) {
        g.f = postAt(g.t);
        if (g.windT > 0 && (g.windT -= dt) <= 0) g.wind = 0;
        // on ice your feet slide downhill too
        g.u = clamp(g.u + g.walk * WALK * (gift?.carried ? 0.75 : 1) * dt + (L.ice ? Math.sin(g.th) * 0.35 * dt : 0), MIN_U, MAX_U);
        // a gentle, ever-changing wobble, so the bridge is never quite still
        g.drift += (Math.random() - 0.5) * 1.2 * dt - g.drift * 0.4 * dt;
        const carrying = gift?.carried ? PRESENT : 0;
        let torque = (PERSON + carrying) * (g.u - g.f) + PLANK * (0.5 - g.f) + g.wind + g.drift;
        for (const t of [...things]) {
          if (t.fall > 0) {
            t.fall -= dt;
            continue;
          }
          const th = THINGS[t.kind];
          if (t.life && (t.life -= dt) <= 0) {
            removeThing(t, th.floats ? 'pop' : 'fly');
            continue;
          }
          // round things roll downhill; boxes slide only when it's really steep (or on ice); balloons stay put
          if (th.rolls) t.v += Math.sin(g.th) * 2.2 * dt;
          else if (!th.floats && t.kind !== 'bird' && (L.ice || Math.abs(g.th) > 0.24)) t.v += Math.sin(g.th) * (L.ice ? 1.3 : 0.9) * dt;
          t.v *= th.rolls || L.ice ? 0.995 : 0.9;
          t.u += t.v * dt;
          if (t.u < -0.02 || t.u > 1.02) {
            removeThing(t, 'drop');
            chime([300, 200]);
            continue;
          }
          torque += th.m * (t.u - g.f);
        }
        // It tips towards the heavier side, and the more it leans the faster it goes.
        const a = 0.3 * torque * Math.cos(g.th) + L.U * Math.sin(g.th) - 1.6 * g.w;
        g.w += a * dt;
        g.th += g.w * dt;
        if (gift) {
          if (!gift.carried && Math.abs(g.u - gift.u) < 0.1) {
            gift.carried = true;
            gift.el.hidden = true;
            carryEl.hidden = false;
            chime([659.25, 783.99]);
            say('Got it! Take it to the flag!');
          } else if (gift.carried && Math.abs(g.u - gift.to) < 0.1) {
            g.delivered++;
            chime([523.25, 659.25, 783.99, 1046.5]);
            fxOnPlank('wb-boom', '🎉', gift.to, 900);
            if (g.delivered >= L.deliver) return finish(true);
            say(`Delivered! ${L.deliver - g.delivered} to go.`);
            newGift(gift.to < 0.5);
          }
        }
      }
      function draw() {
        placePlank();
        plankEl.style.transform = `rotate(${g.th}rad)`;
        heroEl.style.left = pos(g.u);
        heroEl.style.transform = `translateX(-50%) rotate(${-g.th * 0.6}rad)${g.walk ? ` scaleX(${g.walk})` : ''}`;
        for (const t of things) {
          t.el.style.left = pos(t.u);
          t.el.style.setProperty('--drop', `${Math.max(0, t.fall) * -320}px`);
          t.el.style.setProperty('--spin', `${t.u * 900}deg`);
        }
        const lean = Math.min(1, Math.abs(g.th) / FALL_AT);
        const needle = $('[data-needle]');
        needle.style.left = `${50 + (g.th / FALL_AT) * 50}%`;
        needle.style.background = lean < 0.5 ? '#22c55e' : lean < 0.8 ? '#f59e0b' : '#ef4444';
        $('[data-time]').textContent = endless ? `⏱️ ${Math.floor(g.t)} s` : delivering ? `🎁 ${g.delivered}/${L.deliver}` : `⏱️ ${Math.max(0, Math.ceil(L.time - g.t))} s`;
      }

      function fallIn(why) {
        if (g.falling || g.done) return;
        g.falling = 1;
        g.walk = 0;
        g.hearts--;
        hearts();
        heroEl.classList.add('falling');
        const sp = document.createElement('div');
        sp.className = 'wb-splash';
        sp.textContent = scene.deco === '🔥' ? '🔥💥🔥' : '💦💦💦';
        fx.appendChild(sp);
        after(() => sp.remove(), 1400);
        chime([523.25, 392, 261.63]);
        const line = why || scene.fall;
        if (g.hearts <= 0) {
          say(line);
          return after(() => finish(false), 1400);
        }
        say(`${line} ${g.hearts} ${g.hearts === 1 ? 'heart' : 'hearts'} left.`);
        after(() => {
          // back on a fresh, level bridge
          things.forEach((t) => t.el.remove());
          things = [];
          Object.assign(g, { drift: 0, th: 0, w: 0, u: 0.5, wind: 0, windT: 0, falling: 0, freeze: 1.2 });
          heroEl.classList.remove('falling');
          if (delivering) newGift(gift ? gift.to > 0.5 : true);
          plan();
          banner('Ready… go!', 1100);
        }, 1600);
      }

      function finish(win) {
        if (g.done) return;
        g.done = true;
        g.walk = 0;
        const st = saved();
        const before = starCount(st);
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
        // anything new to wear?
        const now = starCount(saved());
        const unlocked = [...HATS.filter(([, , n]) => n > before && n <= now).map(([, em]) => em), ...PLANKS.filter(([, , , n]) => n > before && n <= now).map(([, em, name]) => `${em} ${name} plank`)];
        if (unlocked.length) line += `<br>🎁 New: ${unlocked.join(', ')}! Pick it in the menu.`;
        say(endless ? line.replace(/🏅|<br>.*/g, '') : win ? `You made it!${unlocked.length ? ' And you unlocked something new!' : ''}` : 'Out of hearts! Try again?');
        over.hidden = false;
        const more = !endless && win && lv + 1 < LEVELS.length;
        const newWorld = more && (lv + 1) % PER_WORLD === 0;
        over.innerHTML = `<div class="hk-win"><div class="fun-star">${win || endless ? '🎉' : '💦'}</div><h2>${endless ? 'Endless' : win ? `Level ${lv + 1} done!` : 'Splash!'}</h2><p>${line}</p>
          ${newWorld ? `<p>${WORLDS[(lv + 1) / PER_WORLD].em} ${WORLDS[(lv + 1) / PER_WORLD].name} is open!</p>` : ''}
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
            if (endless) L = LEVELS[RAMP[Math.min(RAMP.length - 1, Math.floor(g.t / 15))]];
            happen(dt);
            step(dt);
            if (g.done) return draw();
            if (Math.abs(g.th) > FALL_AT) {
              g.th = Math.sign(g.th) * FALL_AT;
              fallIn();
            } else if (!endless && !delivering && g.t >= L.time) finish(true);
          }
        }
        if (g.falling) g.th += (Math.sign(g.th) * 0.7 - g.th) * Math.min(1, dt * 6);
        draw();
        raf = requestAnimationFrame(frame);
      }
      paintTray();
      draw();
      const goal = endless ? 'How long can you last?' : delivering ? `Carry ${L.deliver} presents to the flag!` : `Last ${L.time} seconds!`;
      banner(endless ? goal : `${L.em} ${L.name}: ${goal}`, 1800);
      say(endless ? 'Endless! How long can you last?' : `${L.name}! ${goal}`);
      raf = requestAnimationFrame(frame);
    }

    menu();
  };
}
