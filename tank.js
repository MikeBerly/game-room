/*
 * tank.js — "My fish tank": a gentle virtual pet game with the kid's own betta (Play menu).
 *
 *   Decorate: drag houses, plants, sea friends and stickers into the tank; tap one to resize or remove it.
 *   Care, in real time, like the real fish:
 *     🍽️ Feed        daily; 2–3 pellets is plenty (more sinks to the gravel and dirties the water)
 *     🧽 Glass       algae builds up over a few days; scrub it off
 *     🪣 Water       a partial water change every week (scoop out, add conditioner, pour in)
 *     🌀 Filter      rinse it every couple of weeks
 *     🌡️ Warm        bettas like 25–28 °C; turn the heater into the green zone
 *     💡 Lights      the fish sleeps when the lights are off
 *     🎾 Play        the fish follows your finger; a quick look in the mirror makes it flare
 *   The fish never gets sick or dies: needs fill up slowly and go straight back down when cared for.
 *   A happy, well-looked-after fish builds a bubble nest.
 *
 * Each kid's tank is saved on their iPad and in the shared live record `tank-{kidId}`, so it shows the same
 * on every device. Nothing here touches real stickers.
 */
import { betta, fishFor } from './fish.js';

const HOUR = 3600e3;
const DAY = 24 * HOUR;
// How long until each need is full (it fills evenly in between).
const NEEDS = [
  ['food', '🍽️', 'Food', DAY],
  ['glass', '🧽', 'Glass', 4 * DAY],
  ['water', '🪣', 'Water', 7 * DAY],
  ['filter', '🌀', 'Filter', 14 * DAY],
  ['warm', '🌡️', 'Warm', 5 * DAY],
];
const W = { x0: 14, x1: 386, y0: 34, y1: 258 }; // the water

// Decorations: drawn pieces (houses, plants) and emoji stickers.
const DRAWN = {
  pineapple: (s) => `<g transform="scale(${s})">
      <path d="M-8,-62 l-8,-20 l11,10 l3,-18 l5,18 l10,-12 l-5,20 Z" fill="#65a30d"/>
      <ellipse cx="0" cy="-30" rx="26" ry="33" fill="#f6b73c"/>
      <path d="M-20,-46 L18,-10 M-8,-62 L23,-30 M-23,-26 L5,0 M18,-49 L-18,-10 M5,-62 L-23,-30 M23,-28 L-3,0" stroke="#c9851d" stroke-width="2"/>
      <circle cx="-6" cy="-36" r="8" fill="#64748b" stroke="#475569" stroke-width="3"/><path d="M5,0 v-16 a8,8 0 0 1 16,0 v16 Z" fill="#64748b"/></g>`,
  shark: (s) => `<g transform="scale(${s})">
      <path d="M-40,0 C-40,-40 -12,-58 22,-54 C40,-52 48,-32 40,0 Z" fill="#94a3b8"/>
      <path d="M-26,0 C-26,-26 -8,-40 12,-38 C26,-36 30,-22 26,0 Z" fill="#b91c1c"/>
      <path d="M-24,-16 l5,8 l5,-9 l5,9 l5,-10 l5,10 l5,-10 l5,9 l5,-8" fill="#fff"/>
      <path d="M-25,-4 l5,-7 l5,7 l5,-7 l5,7 l5,-7 l5,7 l5,-7 l5,7" fill="#fff"/>
      <circle cx="30" cy="-36" r="3" fill="#111827"/><path d="M-12,-52 l12,-16 l7,16" fill="#94a3b8"/></g>`,
  castle: (s) => `<g transform="scale(${s})" fill="#a8a29e">
      <rect x="-30" y="-46" width="60" height="46"/><rect x="-38" y="-64" width="18" height="64"/><rect x="20" y="-64" width="18" height="64"/>
      <path d="M-38,-64 h5 v-7 h4 v7 h5 v-7 h4 v7"/><path d="M20,-64 h5 v-7 h4 v7 h5 v-7 h4 v7"/><path d="M-9,0 v-18 a9,9 0 0 1 18,0 v18 Z" fill="#57534e"/></g>`,
  chest: (s) => `<g transform="scale(${s})">
      <rect x="-20" y="-20" width="40" height="20" rx="3" fill="#92400e"/><path d="M-20,-20 a20,12 0 0 1 40,0 Z" fill="#b45309"/>
      <rect x="-4" y="-18" width="8" height="9" fill="#facc15"/><circle cx="-10" cy="-25" r="3" fill="#fde047"/><circle cx="8" cy="-27" r="2.5" fill="#fde047"/></g>`,
  rock: (s) => `<g transform="scale(${s})"><path d="M-34,0 C-36,-22 -14,-34 4,-30 C24,-34 38,-18 34,0 Z" fill="#78716c"/><path d="M-10,0 C-10,-14 10,-14 10,0 Z" fill="#44403c"/></g>`,
  greenplant: (s) => `<g transform="scale(${s})" class="sway">${[0, 1, 2, 3, 4].map((i) => `<path d="M0,0 q${-10 + i * 5},-${36 + i * 9} ${-5 + i * 4},-${60 + i * 12}" stroke="#22c55e" stroke-width="6" fill="none" stroke-linecap="round"/>`).join('')}</g>`,
  pinkplant: (s) => `<g transform="scale(${s})" class="sway">${[0, 1, 2, 3].map((i) => `<path d="M0,0 q${-8 + i * 5},-${26 + i * 7} ${-3 + i * 4},-${40 + i * 10}" stroke="#ec4899" stroke-width="7" fill="none" stroke-linecap="round"/>`).join('')}</g>`,
};
const SHELF = [
  ['🏠', 'Houses', ['d:pineapple', 'd:castle', 'd:shark', 'd:chest', 'd:rock', '🏰', '🛖', '⛵']],
  ['🌿', 'Plants', ['d:greenplant', 'd:pinkplant', '🌿', '🪸', '🌱', '🍄', '🌷', '🌵']],
  ['🐚', 'Sea friends', ['⭐', '🦀', '🐙', '🐌', '🐿️', '🧽', '🪼', '🐚', '🦑', '🐢', '🦞', '🐡', '🦭', '🧜']],
  ['✨', 'Stickers', ['🦖', '🦕', '🚗', '🚀', '🌈', '🏆', '⚽', '🦈', '💎', '👑', '🎈', '🐉', '🤖', '🦄', '🍦', '🎸', '🌟', '❤️']],
];
const DRAWN_NAMES = { pineapple: 'Pineapple house', castle: 'Castle', shark: 'Shark', chest: 'Treasure chest', rock: 'Rock cave', greenplant: 'Green plant', pinkplant: 'Pink plant' };

const LOCAL = (kidId) => `stickerBoard.tank.${kidId}`;
const now = () => Date.now();
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function startingTank(kid, fish) {
  const t = now();
  const signature = { pineapple: 'd:pineapple', shark: 'd:shark', castle: 'd:castle' }[fish.decor];
  const items = [
    { id: 'a', e: 'd:greenplant', x: 60, y: 258, s: 1 },
    { id: 'b', e: 'd:pinkplant', x: 340, y: 258, s: 1 },
    ...(signature ? [{ id: 'c', e: signature, x: 150, y: 258, s: 1 }] : []),
    { id: 'd', e: 'd:chest', x: 270, y: 258, s: 1 },
  ];
  return { updatedAt: t, items, fedAt: t - 10 * HOUR, pellets: [], glassAt: t, waterAt: t, filterAt: t, warmAt: t, lightsOff: false, playedAt: 0, mess: 0 };
}

export function tankGame(k) {
  const { app, live, esc, uid, say, chime, celebrate, later, every, onCleanup } = k;

  return function tank(kid) {
    const fish = fishFor(kid, k.kids().indexOf(kid));
    const fishName = (fish.name || '').trim() || 'your fish';
    let state;
    try {
      state = JSON.parse(localStorage.getItem(LOCAL(kid.id)) || 'null');
    } catch {}
    const fresh = !state?.items;
    if (fresh) state = startingTank(kid, fish);
    let mode = 'home'; // home, feed, glass, water, filter, warm, play, decorate
    let step = 0; // progress within an activity
    let selected = null; // decorate: the chosen item id
    let shelfTab = 0;
    let algae = []; // glass: spots still to scrub
    let follow = null; // play: where the finger is
    let flareUntil = 0;
    const key = uid().slice(0, 6);

    /* ----- saving: this iPad and the shared record ----- */
    function save() {
      state.updatedAt = now();
      try {
        localStorage.setItem(LOCAL(kid.id), JSON.stringify(state));
      } catch {}
      live?.reset(`tank-${kid.id}`, state).catch(() => {});
    }
    if (live)
      onCleanup(
        live.watch(`tank-${kid.id}`, (r) => {
          if (r?.items && (r.updatedAt || 0) > (state.updatedAt || 0)) {
            state = r;
            draw();
          }
        }, () => {})
      );

    /* ----- needs (0 = all good, 1 = needs you) ----- */
    const need = (id) => {
      const t = now();
      if (id === 'food') return clamp01((t - state.fedAt) / DAY);
      if (id === 'glass') return clamp01((t - state.glassAt) / (4 * DAY));
      if (id === 'water') return clamp01((t - state.waterAt) / (7 * DAY) + (state.mess || 0) * 0.25);
      if (id === 'filter') return clamp01((t - state.filterAt) / (14 * DAY));
      if (id === 'warm') return clamp01((t - state.warmAt) / (5 * DAY));
      return 0;
    };
    const temp = () => Math.round((26.5 - 4.5 * need('warm')) * 2) / 2;
    const happiness = () => {
      const avg = NEEDS.reduce((s, [id]) => s + need(id), 0) / NEEDS.length;
      const played = now() - (state.playedAt || 0) < DAY ? 0.1 : 0;
      return clamp01(1 - avg * 1.3 + played);
    };
    function summary() {
      const top = NEEDS.map(([id, , label]) => [id, label, need(id)]).sort((a, b) => b[2] - a[2])[0];
      if (state.lightsOff) return `${fishName} is sleeping. Shh! 💤`;
      if (top[2] < 0.5) return happiness() > 0.85 ? `${fishName} is so happy! Look, a bubble nest!` : `${fishName} is happy!`;
      return {
        food: `${fishName} is hungry!`,
        glass: 'The glass is getting green with algae.',
        water: 'The water needs changing.',
        filter: 'The filter needs a rinse.',
        warm: `Brr! The water is getting cold for ${fishName}.`,
      }[top[0]];
    }

    /* ----- drawing ----- */
    function itemSVG(it) {
      const [kind, name] = it.e.startsWith('d:') ? ['d', it.e.slice(2)] : ['e', it.e];
      const sel = it.id === selected ? ' sel' : '';
      if (kind === 'd') return `<g class="deco${sel}" data-item="${it.id}" transform="translate(${it.x} ${it.y})">${DRAWN[name]?.(it.s) || ''}<rect x="${-36 * it.s}" y="${-70 * it.s}" width="${72 * it.s}" height="${70 * it.s}" fill="transparent"/></g>`;
      const size = 34 * it.s;
      return `<g class="deco${sel}" data-item="${it.id}"><text x="${it.x}" y="${it.y - size / 2}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${it.e}</text><circle cx="${it.x}" cy="${it.y - size / 2}" r="${size * 0.6}" fill="transparent"/></g>`;
    }
    function sceneSVG() {
      const water = need('water');
      const filter = need('filter');
      const glass = need('glass');
      const night = state.lightsOff;
      const sizeGrow = 0.75 + 0.35 * clamp01((now() - Date.parse(fish.since || now())) / (42 * DAY));
      const asleep = night;
      const flare = now() < flareUntil;
      const hungry = need('food') > 0.6;
      const midY = hungry ? W.y0 + 40 : (W.y0 + W.y1) / 2 - 10;
      const swim = follow
        ? `style="transform:translate(${follow.x}px,${follow.y}px);transition:transform .6s ease-out" class="fish-swim feeding"`
        : asleep
          ? `style="transform:translate(200px,${W.y1 - 40}px)" class="fish-swim feeding sleeping"`
          : `class="fish-swim${happiness() > 0.85 ? ' happy' : ''}" style="--x0:${W.x0 + 70}px;--x1:${W.x1 - 60}px;--y:${midY}px;--y2:${midY + 18}px"`;
      const bubbles = Math.round(6 * (1 - filter));
      const spots = algae.length ? algae : glass > 0.15 ? algaeSpots(glass) : [];
      const pellets = (state.pellets || []).map((p) => `<ellipse cx="${p.x}" cy="${p.y}" rx="3.5" ry="2.5" fill="#92400e"/>`).join('');
      const nest = happiness() > 0.85 && !night ? `<g class="nest">${Array.from({ length: 16 }, (_, i) => `<circle cx="${70 + (i % 8) * 8 + (i > 7 ? 4 : 0)}" cy="${W.y0 + 4 + (i > 7 ? 5 : 0)}" r="${3 + (i % 3)}" fill="#fff" opacity=".85" stroke="#cbd5e1" stroke-width=".6"/>`).join('')}</g>` : '';
      return `<svg class="tank-svg${night ? ' night' : ''}" viewBox="0 0 400 300" data-tank>
        <defs><linearGradient id="w-${key}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${mixWater('#bae6fd', water)}"/><stop offset="1" stop-color="${mixWater('#7dd3fc', water)}"/></linearGradient>
          <clipPath id="c-${key}"><rect x="${W.x0}" y="${W.y0 - 6}" width="${W.x1 - W.x0}" height="${290 - W.y0}" rx="6"/></clipPath></defs>
        <rect x="${W.x0}" y="${W.y0 - 6}" width="${W.x1 - W.x0}" height="${290 - W.y0}" fill="url(#w-${key})" rx="6"/>
        <g clip-path="url(#c-${key})">
          ${gravelSVG()}
          ${state.items.map(itemSVG).join('')}
          <g class="filter-box"><rect x="${W.x1 - 34}" y="${W.y0 - 6}" width="22" height="70" rx="4" fill="${filter > 0.6 ? '#78716c' : '#475569'}"/>
            ${Array.from({ length: bubbles }, (_, i) => `<circle class="fish-bubble" cx="${W.x1 - 23}" cy="${W.y0 + 64}" r="${2 + (i % 2)}" style="--rise:-60px;animation-delay:${i * 0.4}s"/>`).join('')}</g>
          ${pellets}
          <g ${swim}><g class="fish-flip"><g class="fish-wig${flare ? ' flare' : ''}"><g transform="scale(${sizeGrow.toFixed(3)})">${betta(fish.look, `t-${key}`)}</g></g></g></g>
          ${nest}
          ${asleep ? `<text x="230" y="${W.y1 - 70}" font-size="22" class="zzz">💤</text>` : ''}
          ${spots.map((s, i) => `<circle class="algae" data-spot="${i}" cx="${s.x}" cy="${s.y}" r="${s.r}" fill="#4d7c0f" opacity="${0.18 + glass * 0.3}"/>`).join('')}
          ${mode === 'play' && now() < flareUntil ? `<rect x="${W.x1 - 70}" y="${W.y0 + 40}" width="40" height="110" rx="8" fill="#e2e8f0" stroke="#94a3b8" stroke-width="3"/>` : ''}
        </g>
        <rect x="${W.x0 - 6}" y="12" width="${W.x1 - W.x0 + 12}" height="18" rx="6" fill="#1f2937"/>
        <rect x="${W.x0 - 6}" y="286" width="${W.x1 - W.x0 + 12}" height="12" rx="4" fill="#1f2937"/>
        <text x="200" y="22" class="fish-label" style="font-size:11px">🐟 ${esc(fishName)}</text>
        ${night ? `<rect x="${W.x0}" y="${W.y0 - 6}" width="${W.x1 - W.x0}" height="${290 - W.y0}" fill="#0f172a" opacity=".55" rx="6" pointer-events="none"/>` : ''}
      </svg>`;
    }
    const gravelCache = {};
    function gravelSVG() {
      if (gravelCache.svg) return gravelCache.svg;
      const colors = ['#f472b6', '#60a5fa', '#facc15', '#4ade80', '#fb923c', '#a78bfa', '#f87171'];
      let seed = 3;
      const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      let out = '';
      for (let y = W.y1 + 2; y < 290; y += 5) for (let x = W.x0; x < W.x1; x += 5.5) out += `<ellipse cx="${(x + r() * 3).toFixed(1)}" cy="${(y + r() * 2).toFixed(1)}" rx="2.8" ry="2.2" fill="${colors[Math.floor(r() * 7)]}"/>`;
      return (gravelCache.svg = out);
    }
    function algaeSpots(level) {
      let seed = 11;
      const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      return Array.from({ length: Math.round(4 + level * 10) }, () => ({ x: W.x0 + 20 + r() * (W.x1 - W.x0 - 40), y: W.y0 + 10 + r() * (W.y1 - W.y0 - 30), r: 14 + r() * 16 }));
    }
    const mixWater = (hex, dirt) => {
      // clear blue → cloudy green-grey as the water needs changing
      const n = parseInt(hex.slice(1), 16);
      const target = [168, 180, 140];
      const c = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (target[i] - v) * dirt * 0.75));
      return `rgb(${c.join(',')})`;
    };

    function meters() {
      return `<div class="tank-meters">${NEEDS.map(([id, emoji, label]) => {
        const v = 1 - need(id);
        return `<div class="meter${v < 0.4 ? ' low' : ''}"><span>${emoji}</span><i style="--v:${v.toFixed(2)}"></i><small>${label}</small></div>`;
      }).join('')}<div class="meter heart"><span>❤️</span><i style="--v:${happiness().toFixed(2)}"></i><small>Happy</small></div></div>`;
    }
    const ACT = [
      ['feed', '🍽️', 'Feed'],
      ['glass', '🧽', 'Clean glass'],
      ['water', '🪣', 'Change water'],
      ['filter', '🌀', 'Rinse filter'],
      ['warm', '🌡️', 'Heater'],
      ['lights', '💡', 'Lights'],
      ['play', '🎾', 'Play'],
      ['decorate', '🎨', 'Decorate'],
    ];
    function panel() {
      if (mode === 'home')
        return `<div class="tank-acts">${ACT.map(([id, e, label]) => `<button class="tank-act${id !== 'lights' && id !== 'play' && id !== 'decorate' && need(id === 'feed' ? 'food' : id) > 0.6 ? ' due' : ''}" data-act="${id}"><span>${e}</span>${label}</button>`).join('')}</div>`;
      const done = `<button class="btn ghost" data-act="home">✅ Done</button>`;
      if (mode === 'feed') return `<p class="tank-tip">Tap the water to drop a pellet. 2 or 3 is plenty: a betta's tummy is about the size of its eye!</p><div class="row">${done}</div>`;
      if (mode === 'glass') return `<p class="tank-tip">Rub the green algae off the glass with your finger! 🧽</p><div class="row">${done}</div>`;
      if (mode === 'water') {
        const steps = [
          ['🪣 Scoop out some old water', 'Tap the bucket 3 times', 'scoop'],
          ['💧 Add water conditioner', 'It makes tap water safe for fish', 'drop'],
          ['🚿 Pour in fresh water', 'Tap the jug 3 times', 'pour'],
        ];
        const s = steps[Math.min(2, Math.floor(step / 3))];
        return `<p class="tank-tip"><b>${s[0]}</b><br>${s[1]}</p><div class="row"><button class="btn big-btn" data-water>${s[2] === 'scoop' ? '🪣' : s[2] === 'drop' ? '💧' : '🫗'} ${s[2] === 'scoop' ? `Scoop (${3 - (step % 3)})` : s[2] === 'drop' ? 'Add a drop' : `Pour (${3 - (step % 3)})`}</button></div>`;
      }
      if (mode === 'filter')
        return `<p class="tank-tip"><b>Rinse the filter sponge</b> in old tank water, not tap water. That keeps the good germs that clean the water!</p>
          <div class="row"><button class="btn big-btn" data-rinse>🧽 Rinse (${Math.max(0, 5 - step)})</button></div>`;
      if (mode === 'warm') {
        const t = state.dial ?? temp();
        const ok = t >= 25 && t <= 28;
        return `<div class="thermo"><div class="thermo-bar"><i style="--t:${((t - 20) / 12).toFixed(2)}"></i><span class="zone"></span></div><b class="${ok ? 'ok' : 'off'}">${t.toFixed(1)}°C</b></div>
          <p class="tank-tip">Bettas like warm water: 25 to 28 °C (the green part).</p>
          <div class="row"><button class="btn big-btn" data-dial="-0.5">❄️ Cooler</button><button class="btn big-btn" data-dial="0.5">🔥 Warmer</button>${ok ? `<button class="btn go big-btn" data-warmok>✅ Just right</button>` : ''}</div>`;
      }
      if (mode === 'play') return `<p class="tank-tip">Move your finger in the water and ${esc(fishName)} will follow it! Or show a mirror for a second.</p><div class="row"><button class="btn big-btn" data-mirror>🪞 Mirror</button>${done}</div>`;
      if (mode === 'decorate') {
        const sel = state.items.find((it) => it.id === selected);
        return `${sel ? `<div class="row deco-tools"><b>${esc(sel.e.startsWith('d:') ? DRAWN_NAMES[sel.e.slice(2)] : sel.e)}</b><button class="btn small ghost" data-size="-1">➖ Smaller</button><button class="btn small ghost" data-size="1">➕ Bigger</button><button class="btn small danger" data-remove>🗑️ Remove</button></div>` : '<p class="tank-tip">Tap something below to add it, then drag it around the tank. Tap a decoration to change its size or remove it.</p>'}
          <div class="shelf-tabs">${SHELF.map(([e, label], i) => `<button class="btn small${i === shelfTab ? '' : ' ghost'}" data-tab="${i}">${e} ${label}</button>`).join('')}</div>
          <div class="shelf">${SHELF[shelfTab][2].map((e) => `<button class="shelf-item" data-add="${e}">${e.startsWith('d:') ? `<svg viewBox="-45 -85 90 90">${DRAWN[e.slice(2)](1)}</svg>` : e}</button>`).join('')}</div>
          <div class="row">${done}</div>`;
      }
      return '';
    }
    function draw() {
      const box = app.querySelector('.tank-page');
      if (!box) return;
      box.querySelector('.tank-say').textContent = summary();
      box.querySelector('.tank-meter-box').innerHTML = meters();
      box.querySelector('.tank-scene').innerHTML = sceneSVG();
      box.querySelector('.tank-panel').innerHTML = panel();
    }

    app.innerHTML = k.soloShell(kid, `🐠 ${esc(fishName)}'s tank`, `<div class="tank-page">
      <p class="tank-say mem-turn"></p>
      <div class="tank-meter-box"></div>
      <div class="tank-scene"></div>
      <div class="tank-panel"></div>
    </div>`);
    draw();
    if (fresh) later(save, 1500); // a brand-new tank (unless the shared one arrives first)
    later(() => say(summary()), 300);
    every(() => mode === 'home' && draw(), 30000); // needs creep up in real time

    /* ----- interactions ----- */
    const svgPoint = (e) => {
      const svg = app.querySelector('[data-tank]');
      const m = svg?.getScreenCTM();
      if (!m) return null;
      return new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    };
    const inWater = (p) => p && p.x > W.x0 && p.x < W.x1 && p.y > W.y0 - 6 && p.y < W.y1;
    function feed(p) {
      if (need('food') > 0.12) {
        // Each pellet fills about 40% of a day's hunger; two or three and the fish is full.
        state.fedAt = Math.min(now(), Math.max(state.fedAt, now() - DAY) + 0.4 * DAY);
        chime([660, 990]);
        follow = { x: p.x - 20, y: Math.max(W.y0 + 20, p.y) };
        later(() => ((follow = null), draw()), 1800);
        say(need('food') <= 0.12 ? `Yum! ${fishName} is full now. Great job!` : `Yum! ${fishName} ate it!`);
      } else {
        // Too much: it sinks and dirties the water, like in a real tank.
        state.pellets = [...(state.pellets || []), { x: Math.round(p.x), y: W.y1 - 3 }].slice(-8);
        state.mess = Math.min(4, (state.mess || 0) + 0.5);
        chime([300]);
        say(`${fishName} is too full! Extra food sinks and makes the water dirty.`);
      }
      save();
      draw();
    }
    let dragging = null;
    app.addEventListener('pointerdown', onDown);
    app.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    onCleanup(() => {
      app.removeEventListener('pointerdown', onDown);
      app.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    });
    function onDown(e) {
      if (!e.target.closest('[data-tank]')) return;
      const p = svgPoint(e);
      if (mode === 'feed' && inWater(p)) return feed(p);
      if (mode === 'decorate') {
        const g = e.target.closest('[data-item]');
        if (g) {
          selected = g.dataset.item;
          const it = state.items.find((x) => x.id === selected);
          dragging = { it, dx: it.x - p.x, dy: it.y - p.y, moved: false };
          e.preventDefault();
          draw();
        } else if (selected) {
          selected = null;
          draw();
        }
        return;
      }
      if (mode === 'glass' || mode === 'play') onMove(e);
    }
    function onMove(e) {
      if (!e.target.closest?.('[data-tank]') && !dragging) return;
      const p = svgPoint(e);
      if (!p) return;
      if (dragging) {
        dragging.it.x = Math.round(Math.max(W.x0 + 10, Math.min(W.x1 - 10, p.x + dragging.dx)));
        dragging.it.y = Math.round(Math.max(W.y0 + 30, Math.min(W.y1 + 8, p.y + dragging.dy)));
        dragging.moved = true;
        const g = app.querySelector(`[data-item="${dragging.it.id}"]`);
        if (g) g.outerHTML = itemSVG(dragging.it);
        return;
      }
      if (mode === 'glass' && (e.buttons || e.type === 'pointerdown' || e.pointerType === 'touch')) {
        const before = algae.length;
        algae = algae.filter((s) => Math.hypot(s.x - p.x, s.y - p.y) > s.r + 10);
        if (algae.length !== before) {
          chime([1200]);
          if (!algae.length) {
            state.glassAt = now();
            save();
            celebrate('✨', 16);
            say('Sparkly clean glass!');
            mode = 'home';
          }
          draw();
        }
        return;
      }
      if (mode === 'play' && inWater(p)) {
        follow = { x: p.x - 20, y: p.y };
        const swim = app.querySelector('.fish-swim');
        if (swim) {
          swim.classList.add('feeding');
          swim.style.transform = `translate(${follow.x}px,${follow.y}px)`;
          swim.style.transition = 'transform .6s ease-out';
        }
        if (now() - (state.playedAt || 0) > 60000) {
          state.playedAt = now();
          save();
        }
      }
    }
    function onUp() {
      if (dragging) {
        dragging = null;
        save();
      }
    }

    listen((e) => {
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        if (a === 'lights') {
          state.lightsOff = !state.lightsOff;
          save();
          say(state.lightsOff ? `Goodnight, ${fishName}! Fish need sleep too.` : `Good morning, ${fishName}!`);
          chime(state.lightsOff ? [523, 392] : [392, 523]);
          return draw();
        }
        mode = a;
        step = 0;
        follow = null;
        selected = null;
        if (a === 'glass') {
          algae = algaeSpots(Math.max(0.3, need('glass')));
          say('Rub the algae off the glass!');
        }
        if (a === 'feed') say(`Tap the water to feed ${fishName}. Just 2 or 3 pellets!`);
        if (a === 'water') say('Time for a water change! First, scoop out some old water.');
        if (a === 'filter') say('Rinse the filter sponge in old tank water.');
        if (a === 'warm') {
          state.dial = temp();
          say(`It's ${state.dial} degrees. Bettas like 25 to 28.`);
        }
        if (a === 'play') say(`Move your finger in the water and ${fishName} will follow!`);
        if (a === 'decorate') say('Decorate your tank!');
        if (a === 'home') {
          algae = [];
          state.dial = undefined;
          later(() => say(summary()), 200);
        }
        return draw();
      }
      if (e.target.closest('[data-water]')) {
        step++;
        chime([400 + step * 50]);
        if (step === 3) say('Now add a drop of water conditioner.');
        if (step === 4) {
          step = 6;
          say('Now pour in fresh water!');
        }
        if (step >= 9) {
          Object.assign(state, { waterAt: now(), mess: 0, pellets: [] });
          save();
          celebrate('💧', 18);
          say(`Fresh clean water! ${fishName} loves it!`);
          mode = 'home';
        }
        return draw();
      }
      if (e.target.closest('[data-rinse]')) {
        step++;
        chime([500 + step * 60]);
        if (step >= 5) {
          state.filterAt = now();
          save();
          celebrate('🌀', 16);
          say('The filter is clean! Look at all the bubbles!');
          mode = 'home';
        }
        return draw();
      }
      const dial = e.target.closest('[data-dial]');
      if (dial) {
        state.dial = Math.max(20, Math.min(32, (state.dial ?? temp()) + Number(dial.dataset.dial)));
        chime([state.dial * 20]);
        if (state.dial > 30) say('Too hot! Turn it down a little.');
        return draw();
      }
      if (e.target.closest('[data-warmok]')) {
        state.warmAt = now();
        state.dial = undefined;
        save();
        say(`Just right! ${fishName} is nice and warm.`);
        celebrate('🌡️', 12);
        mode = 'home';
        return draw();
      }
      if (e.target.closest('[data-mirror]')) {
        flareUntil = now() + 2500;
        state.playedAt = now();
        save();
        say(`Whoa! ${fishName} puffed up! Bettas do that when they see another fish. Just a little, though: it can stress them out.`);
        draw();
        return later(draw, 2600);
      }
      const tab = e.target.closest('[data-tab]');
      if (tab) return ((shelfTab = Number(tab.dataset.tab)), draw());
      const add = e.target.closest('[data-add]');
      if (add) {
        const it = { id: uid().slice(0, 8), e: add.dataset.add, x: 160 + Math.round(Math.random() * 80), y: add.dataset.add.startsWith('d:') ? W.y1 + 4 : 150, s: 1 };
        state.items = [...state.items, it].slice(-40);
        selected = it.id;
        chime([700, 900]);
        save();
        return draw();
      }
      const size = e.target.closest('[data-size]');
      if (size && selected) {
        const it = state.items.find((x) => x.id === selected);
        if (it) it.s = Math.max(0.5, Math.min(2, Math.round((it.s + Number(size.dataset.size) * 0.2) * 10) / 10));
        save();
        return draw();
      }
      if (e.target.closest('[data-remove]') && selected) {
        state.items = state.items.filter((x) => x.id !== selected);
        selected = null;
        save();
        return draw();
      }
    });
    function listen(fn) {
      app.addEventListener('click', fn);
      onCleanup(() => app.removeEventListener('click', fn));
    }
  };
}
