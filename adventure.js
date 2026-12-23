/*
 * adventure.js — 🗺️ My adventure: a path through six lands, with eight stops in each. Every stop offers three games
 * (one to move, one to puzzle, one with numbers or letters); finishing a round of the one picked opens a surprise
 * there and the player's character walks on. The end of a land brings a friend who comes along from then on.
 * After the last land the path starts again, with different games at its stops.
 *
 * The games say when a round is finished with won() (games.js knows whose screen it is). Nothing here can be lost,
 * and it has nothing to do with real stickers.
 *
 * Saved (device): adventure.{playerId} = { n: stops finished, doing: { game, at } while a stop's game is being played,
 * shown: the stops already celebrated on the map }. Only n is backed up (progress.js).
 */
export const STOPS = 8;
export const LANDS = [
  { id: 'meadow', em: '🌼', name: 'Sunny Meadow', sky: ['#8fd6ff', '#e6f8ff'], hills: ['#b7e59a', '#8fd16f', '#74bf55'], decor: '🌳🌷🐄🌻🏡🦋', pal: ['🐰', 'Clover the bunny'],
    finds: [['🌻', 'a sunflower'], ['🐞', 'a ladybug'], ['🍯', 'a pot of honey'], ['🪁', 'a kite'], ['🐣', 'a baby chick'], ['🍓', 'a strawberry'], ['🦋', 'a butterfly'], ['🧺', 'a picnic basket']] },
  { id: 'woods', em: '🌲', name: 'Whispering Woods', sky: ['#a8dcc4', '#f1fbe6'], hills: ['#8cc084', '#5f9f62', '#457f4d'], decor: '🌲🌳🍄🦉🌲🪵', pal: ['🦊', 'Rusty the fox'],
    finds: [['🍄', 'a mushroom'], ['🌰', 'a chestnut'], ['🪶', 'a feather'], ['🦔', 'a hedgehog'], ['🏕️', 'a camp'], ['🔦', 'a flashlight'], ['🐿️', 'a chipmunk'], ['🍁', 'a red leaf']] },
  { id: 'bay', em: '🏖️', name: 'Splash Bay', sky: ['#7fd3f7', '#fff3d6'], hills: ['#5cc4e6', '#ffe6a3', '#f7d07c'], decor: '🌴⛱️⛵🌴🐚🌊', pal: ['🦀', 'Clicky the crab'],
    finds: [['🐚', 'a shell'], ['🏐', 'a beach ball'], ['🐢', 'a turtle'], ['🍦', 'an ice cream'], ['🪣', 'a bucket'], ['🐬', 'a dolphin'], ['🕶️', 'sunglasses'], ['⚓', 'an anchor']] },
  { id: 'dino', em: '🦕', name: 'Dino Valley', sky: ['#ffc39a', '#fff0d9'], hills: ['#d8a070', '#b9c46a', '#93a84c'], decor: '🌋🌴🌿🪨🌴🌵', pal: ['🦕', 'Dot the dinosaur'],
    finds: [['🦴', 'a bone'], ['🥚', 'a dinosaur egg'], ['🌋', 'a volcano'], ['🐾', 'some footprints'], ['🦖', 'a T. rex'], ['🪨', 'a magic rock'], ['🥥', 'a coconut'], ['💎', 'a gem']] },
  { id: 'snow', em: '🏔️', name: 'Snowy Peaks', sky: ['#a9c8f5', '#f3f8ff'], hills: ['#d5e4f7', '#eaf3fd', '#ffffff'], decor: '🏔️🌲⛄🌲🛖❄️', pal: ['🐧', 'Waddle the penguin'],
    finds: [['⛄', 'a snowman'], ['🧤', 'warm mittens'], ['🛷', 'a sled'], ['☕', 'hot chocolate'], ['⛸️', 'ice skates'], ['🦭', 'a seal'], ['🧣', 'a scarf'], ['❄️', 'a snowflake']] },
  { id: 'space', em: '🚀', name: 'Starry Space', sky: ['#1d1a4b', '#5a3f94'], hills: ['#6c55a8', '#8b72c4', '#a690d8'], decor: '🪐⭐🛸🌙✨☄️', pal: ['👽', 'Zip the alien'], dark: true,
    finds: [['🌟', 'a glowing star'], ['🪐', 'a planet'], ['🛸', 'a flying saucer'], ['🌙', 'the moon'], ['☄️', 'a comet'], ['🔭', 'a telescope'], ['🤖', 'a robot'], ['🚀', 'a rocket']] },
];
// What a stop can offer: one from each list. The lists' lengths share no factor, so the threes keep changing.
export const OFFERS = [
  ['roll', 'fruithop', 'marble', 'wobble', 'rescue'],
  ['paths', 'ispy', 'memory', 'pipes', 'fishhunt', 'spot'],
  ['count', 'letter', 'pop', 'words', 'next', 'sound', 'fill', 'spell', 'more', 'read', 'add'],
];
const LONG = 3 * 3600e3; // a stop's game counts if it's finished within this long

const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
/** The three games at a stop: each player's path has its own order. */
export const gamesAt = (kidId, stop) => OFFERS.map((list, i) => list[((hash(kidId) >>> (i * 4)) + stop) % list.length]);
export const whereIs = (n) => ({ land: Math.floor(n / STOPS) % LANDS.length, stop: n % STOPS });
/** The saved record after a round of `game` is finished, or null if that wasn't the stop's game. */
export function afterWin(saved, game, now = Date.now()) {
  const d = saved?.doing;
  if (!d || d.game !== game || now - d.at > LONG) return null;
  return { ...saved, n: (saved.n || 0) + 1, doing: null };
}

/* ---------- the path ---------- */
export const W = 1000, H = 580;
const SHAPES = [
  [[60, 480], [190, 505], [330, 455], [420, 345], [560, 315], [690, 385], [815, 450], [925, 370], [850, 245]],
  [[60, 390], [165, 480], [310, 505], [440, 435], [470, 310], [600, 255], [725, 325], [800, 450], [930, 400]],
];
/** A land's points: where you come in, then its eight stops. */
export const pointsOf = (land) => SHAPES[land % 2];
// A smooth line through the points: STEPS places between each two.
const STEPS = 16;
export function lineOf(pts) {
  const out = [], at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++)
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  return [...out, pts.at(-1)];
}
const DECOR = [[185, 285], [290, 345], [560, 475], [700, 215], [395, 215], [915, 525]];

export function adventureGame(k) {
  const { app, esc, say, chime, celebrate, device, listen, onCleanup, soloShell, hero, games, href } = k;
  return function map(kid) {
    const KEY = `adventure.${kid.id}`;
    const get = () => ({ n: 0, ...(device.get(KEY) || {}) });
    const save = (v) => device.set(KEY, { ...get(), ...v });
    let view, busy = false, gone = false;
    onCleanup(() => (gone = true));
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const spot = ([x, y]) => `left:${(x / W) * 100}%;top:${(y / H) * 100}%`;
    const $ = (q) => app.querySelector(q);

    // `at`: how many of this land's stops are finished in the picture (the walk starts from one fewer)
    function paint(n, landNo, at) {
      const land = LANDS[landNo], pts = pointsOf(landNo), line = lineOf(pts), here = Math.floor(n / STOPS);
      const reached = (i) => here >= LANDS.length || i <= here;
      const d = (l) => 'M' + l.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
      const pals = LANDS.slice(0, Math.min(here, LANDS.length)).map((l) => l.pal[0]);
      const mine = landNo === whereIs(n).land && at != null;
      app.innerHTML = soloShell(kid, '🗺️ My adventure', `<div class="adv">
        <div class="adv-lands">${LANDS.map((l, i) => `<button class="adv-land${i === landNo ? ' on' : ''}${reached(i) ? '' : ' locked'}" data-land="${i}" aria-label="${l.name}">${reached(i) ? l.em : '🔒'}</button>`).join('')}</div>
        <div class="adv-scene${land.dark ? ' dark' : ''}">
          <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
            <defs><linearGradient id="adv-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${land.sky[0]}"/><stop offset="1" stop-color="${land.sky[1]}"/></linearGradient></defs>
            <rect width="${W}" height="${H}" fill="url(#adv-sky)"/>
            <path d="M0 230Q160 130 340 215T680 190T1000 210V580H0Z" fill="${land.hills[0]}"/>
            <path d="M0 300Q220 215 460 280T1000 265V580H0Z" fill="${land.hills[1]}"/>
            <path d="M0 420Q260 350 520 415T1000 395V580H0Z" fill="${land.hills[2]}"/>
            <path d="${d(line)}" fill="none" stroke="#00000022" stroke-width="46" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 7)"/>
            <path d="${d(line)}" fill="none" stroke="#fff4d8" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="${d(line)}" fill="none" stroke="#e2c48d" stroke-width="5" stroke-dasharray="4 18" stroke-linecap="round"/>
          </svg>
          <b class="adv-name">${land.em} ${land.name}</b>
          ${[...new Intl.Segmenter().segment(land.decor)].map(({ segment }, i) => `<span class="adv-decor" style="${spot(DECOR[i])}">${segment}</span>`).join('')}
          ${pts.slice(1).map((p, i) => {
            const done = i < at, next = mine && i === at;
            return `<button class="adv-stop${done ? ' done' : ''}${next ? ' next' : ''}" style="${spot(p)}" data-stop="${i}" aria-label="Stop ${i + 1}">${done ? land.finds[i][0] : i === STOPS - 1 && !done ? '🎁' : i + 1}</button>`;
          }).join('')}
          ${mine ? `<div class="adv-hero${at ? '' : ' start'}" style="${spot(pts[at])}">${pals.map((p, i) => `<i style="--i:${i}">${p}</i>`).join('')}<span>${hero.svg(kid.id)}</span></div>` : ''}
          <div class="adv-card" hidden></div>
        </div>
        <div class="row adv-foot">${mine ? `<button class="btn go big" data-go>▶️ Stop ${at + 1}</button>` : `<button class="btn go big" data-land="${whereIs(n).land}">➜ Back to my place</button>`}
          <span class="adv-pals">${pals.length ? `With you: ${pals.join(' ')}` : 'A friend is waiting at the end of the path!'}</span></div>
      </div>`);
    }
    function show(landNo) {
      const { n } = get(), at = whereIs(n);
      view = landNo;
      paint(n, landNo, landNo === at.land ? at.stop : STOPS);
    }
    function card(html) {
      const c = $('.adv-card');
      if (!c) return;
      c.innerHTML = html;
      c.hidden = false;
    }
    function choose() {
      const { n } = get(), ids = gamesAt(kid.id, n);
      card(`<h2>Pick a game!</h2><div class="adv-picks">${ids.map((id) => `<button class="fun-tile" data-play="${id}"><span class="fun-emoji">${games[id].emoji}</span><span>${games[id].name}</span></button>`).join('')}</div><button class="btn ghost" data-close>Not now</button>`);
      say(`Pick a game: ${ids.map((id) => games[id].name).join(', or ')}.`);
    }

    // Back from a finished round: walk to the stop and open what's there.
    async function arrive(n) {
      busy = true;
      const { land, stop } = whereIs(n - 1), L = LANDS[land], pts = pointsOf(land), line = lineOf(pts);
      view = land;
      paint(n - 1, land, stop);
      save({ shown: n });
      const el = $('.adv-hero'), foot = $('.adv-foot');
      foot.style.visibility = 'hidden';
      await wait(500);
      el?.classList.remove('start');
      el?.classList.add('walk');
      const from = performance.now(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1700;
      await new Promise((ok) => {
        const step = (now) => {
          if (gone) return ok();
          const t = Math.min(1, Math.max(0, now - from) / ms), [x, y] = line[Math.round((stop + t) * STEPS)];
          el.style.left = `${(x / W) * 100}%`;
          el.style.top = `${(y / H) * 100}%`;
          t < 1 ? requestAnimationFrame(step) : ok();
        };
        requestAnimationFrame(step);
      });
      if (gone) return;
      el.classList.remove('walk');
      const [em, name] = L.finds[stop], last = stop === STOPS - 1, b = app.querySelectorAll('.adv-stop')[stop];
      b.textContent = em;
      b.classList.remove('next');
      b.classList.add('done', 'pop');
      celebrate(em, last ? 40 : 18);
      chime(last ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [659.25, 880, 1046.5]);
      await wait(last ? 900 : 600);
      if (gone) return;
      const nextLand = LANDS[whereIs(n).land], newPal = last && n <= STOPS * LANDS.length;
      card(`<div class="adv-find">${newPal ? L.pal[0] : em}</div><h2>${newPal ? `${L.pal[1]} is coming with you!` : `You found ${name}!`}</h2>
        ${last ? `<p>You finished ${L.name}! Next: ${nextLand.em} ${nextLand.name}</p>` : ''}
        <div class="row"><button class="btn go big" data-on>${last ? `${nextLand.em} Let's go!` : 'Keep going ➜'}</button></div>`);
      say(last ? `You found ${name}, and you finished ${L.name}!${newPal ? ` ${L.pal[1]} is coming with you!` : ''} Next is ${nextLand.name}.` : `You found ${name}!`);
      busy = false;
    }

    listen((e) => {
      if (busy) return;
      const q = (s) => e.target.closest(s);
      const play = q('[data-play]');
      if (play) {
        save({ doing: { game: play.dataset.play, at: Date.now() } });
        location.hash = href(kid, `game/${play.dataset.play}`);
        return;
      }
      if (q('[data-close]')) return void ($('.adv-card').hidden = true);
      if (q('[data-on]')) {
        const { n } = get();
        show(whereIs(n).land);
        if (whereIs(n).stop) return choose();
        chime([523.25, 783.99]);
        return say(`Welcome to ${LANDS[view].name}!`);
      }
      const l = q('[data-land]');
      if (l) {
        const i = Number(l.dataset.land);
        if (l.classList.contains('locked')) return say(`${LANDS[i].name}. Not yet! Keep walking.`);
        show(i);
        return say(LANDS[i].name);
      }
      if (q('[data-go]')) return choose();
      const s = q('[data-stop]');
      if (!s) return;
      if (s.classList.contains('next')) return choose();
      if (!s.classList.contains('done')) return say(`Stop ${Number(s.dataset.stop) + 1}. Not yet!`);
      s.classList.remove('pop');
      void s.offsetWidth;
      s.classList.add('pop');
      const name = LANDS[view].finds[s.dataset.stop][1];
      say(name[0].toUpperCase() + name.slice(1) + '!');
    });

    const { n, shown } = get();
    if (shown != null && n > shown) arrive(n);
    else {
      if (shown !== n) save({ shown: n });
      show(whereIs(n).land);
      say(n ? `Your adventure! You're in ${LANDS[view].name}.` : `Your adventure starts here, ${kid.name}! Tap stop one.`);
    }
  };
}
