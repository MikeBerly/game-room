/*
 * garden.js — 🌷 Our garden: one garden shared by everyone in the Game Club. Plant seeds, water them,
 * watch them grow over the day, pick fruit and vegetables, and decorate. Flowers bring visitors
 * (butterflies, bees, birds, a hedgehog…). Everything you plant has your name on it.
 *
 * Growing: a plant goes seed → sprout → bud → grown. Each step needs some time AND a watering, and a
 * plant only counts one watering an hour, so the garden grows by everyone checking on it over the day.
 * Grown plants never die. Fruit and vegetables can be picked (into your basket); fruit trees grow more.
 *
 * One shared record (store.live), `garden`:
 *   { plots: { 'col-row': { t: item, by: playerId, at, w: waterings, wa: last watered } | null },
 *     log: [{ by, what, em, at }] (the last few things that happened), basket: { [playerId]: n } }
 * Written once per action (plant, water, pick, decorate); read only while the garden is open.
 */

const COLS = 8, ROWS = 6;
const HOUR = 3600e3;
// kind: flower | veg (pick it) | tree (grows fruit again) | deco (placed as is)
export const ITEMS = [
  { id: 'tulip', em: '🌷', name: 'tulip', kind: 'flower', step: 1.5 },
  { id: 'sunflower', em: '🌻', name: 'sunflower', kind: 'flower', step: 2 },
  { id: 'rose', em: '🌹', name: 'rose', kind: 'flower', step: 2 },
  { id: 'daisy', em: '🌼', name: 'daisy', kind: 'flower', step: 1 },
  { id: 'hyacinth', em: '🪻', name: 'hyacinth', kind: 'flower', step: 1.5 },
  { id: 'blossom', em: '🌸', name: 'cherry blossom', kind: 'flower', step: 2.5 },
  { id: 'carrot', em: '🥕', name: 'carrot', kind: 'veg', step: 2 },
  { id: 'strawberry', em: '🍓', name: 'strawberry', kind: 'veg', step: 2 },
  { id: 'tomato', em: '🍅', name: 'tomato', kind: 'veg', step: 2.5 },
  { id: 'corn', em: '🌽', name: 'corn', kind: 'veg', step: 3 },
  { id: 'pumpkin', em: '🎃', name: 'pumpkin', kind: 'veg', step: 4 },
  { id: 'watermelon', em: '🍉', name: 'watermelon', kind: 'veg', step: 4 },
  { id: 'tree', em: '🌳', name: 'tree', kind: 'tree', step: 6 },
  { id: 'apple', em: '🍎', name: 'apple tree', kind: 'tree', step: 6, fruit: '🍎' },
  { id: 'orange', em: '🍊', name: 'orange tree', kind: 'tree', step: 6, fruit: '🍊' },
  { id: 'pine', em: '🌲', name: 'pine tree', kind: 'tree', step: 5 },
  { id: 'rock', em: '🪨', name: 'rock', kind: 'deco' },
  { id: 'fountain', em: '⛲', name: 'fountain', kind: 'deco' },
  { id: 'bench', em: '🪑', name: 'bench', kind: 'deco' },
  { id: 'house', em: '🏡', name: 'little house', kind: 'deco' },
  { id: 'mushroom', em: '🍄', name: 'mushroom', kind: 'deco' },
  { id: 'lamp', em: '🏮', name: 'lantern', kind: 'deco' },
  { id: 'gnome', em: '🧙', name: 'garden wizard', kind: 'deco' },
  { id: 'nest', em: '🪺', name: 'nest', kind: 'deco' },
  { id: 'snowman', em: '⛄', name: 'snowman', kind: 'deco' },
  { id: 'flamingo', em: '🦩', name: 'flamingo', kind: 'deco' },
];
const item = (id) => ITEMS.find((i) => i.id === id);
const STAGE_EM = ['🟤', '🌱', '🌿'];
const STAGE_NAME = ['seed', 'sprout', 'bud', 'grown'];
const FRUIT_MS = 4 * HOUR; // a fruit tree grows fruit again this long after picking
const LOG_MAX = 8;

// How grown a plant is: 0 seed, 1 sprout, 2 bud, 3 grown. Needs both time and waterings.
export function stageOf(p, now = Date.now()) {
  const it = item(p?.t);
  if (!it) return 0;
  if (it.kind === 'deco') return 3;
  const byTime = Math.floor((now - (p.at || now)) / (it.step * HOUR));
  return Math.max(0, Math.min(3, byTime, p.w || 0));
}
// Thirsty: not fully grown, and not watered in the last hour (so a watering would count).
export const thirsty = (p, now = Date.now()) => stageOf(p, now) < 3 && item(p?.t)?.kind !== 'deco' && now - (p.wa || 0) >= HOUR;
// A grown fruit tree has fruit to pick once FRUIT_MS has passed since it was last picked.
const hasFruit = (p, now = Date.now()) => item(p?.t)?.fruit && stageOf(p, now) === 3 && now - (p.picked || 0) >= FRUIT_MS;

export function gardenGame(k) {
  const { app, live, esc, say, chime, celebrate, later, every, listen, onCleanup, kidById, hero, kids } = k;

  return function garden(kid, shell) {
    app.innerHTML = shell(
      kid,
      '🌷 Our garden',
      `<div class="gd-top"></div>
      <div class="gd-tools"></div>
      <div class="gd-picker"></div>
      <div class="gd-wrap"><div class="gd-grid"></div><div class="gd-visitors"></div><div class="gd-folk"></div></div>
      <div class="gd-log"></div>`
    );
    let rec = {};
    let tool = 'look'; // look | plant | water | pick | deco | dig
    let seed = 'tulip';
    let deco = 'rock';
    const who = (id) => kidById(id) || { name: 'Someone', avatar: '🙂', color: '#999' };
    const name = (p) => (p.id === kid.id ? 'You' : p.name);
    const stop = live.watch('garden', (r) => ((rec = r || {}), paint()), () => paint());
    onCleanup(stop);
    // Everyone's characters visit; mine hops to whatever I tap.
    const folk = app.querySelector('.gd-folk');
    folk.innerHTML = [kid, ...kids().filter((p) => p.id !== kid.id && hero.of(p.id).kind !== 'emoji').slice(0, 4)]
      .map((p, i) => `<span class="gd-hero${i ? '' : ' me'}" style="left:${i ? 97 - i * 11 : 7}%;top:100%"><i>${hero.svg(p.id)}</i></span>`).join('');
    function walkTo(plot) {
      const el = folk.querySelector('.me');
      el.style.left = `${((plot.offsetLeft + plot.offsetWidth * 0.5) / folk.offsetWidth) * 100}%`;
      el.style.top = `${((plot.offsetTop + plot.offsetHeight * 1.12) / folk.offsetHeight) * 100}%`;
      el.classList.remove('hopping');
      void el.offsetWidth;
      el.classList.add('hopping');
    }
    every(paint, 30000); // plants grow while you watch

    const TOOLS = [
      ['look', '👆', 'Look'],
      ['plant', '🌱', 'Plant'],
      ['water', '💧', 'Water'],
      ['pick', '🧺', 'Pick'],
      ['deco', '🪑', 'Decorate'],
      ['dig', '🧹', 'Tidy up'],
    ];
    const TOOL_SAY = {
      look: 'Tap a plant to see who planted it.',
      plant: 'Pick a seed, then tap an empty spot.',
      water: 'Tap a thirsty plant to water it.',
      pick: 'Tap something ripe to pick it.',
      deco: 'Pick a decoration, then tap an empty spot.',
      dig: 'Tap something you made to take it away.',
    };

    function counts(now = Date.now()) {
      const plots = Object.values(rec.plots || {}).filter(Boolean);
      const grown = plots.filter((p) => item(p.t)?.kind === 'flower' && stageOf(p, now) === 3).length;
      const water = plots.some((p) => p.t === 'fountain');
      const trees = plots.filter((p) => item(p.t)?.kind === 'tree' && stageOf(p, now) === 3).length;
      return { grown, water, trees, thirsty: plots.filter((p) => thirsty(p, now)).length, total: plots.length };
    }
    // Visitors come when the garden is nice enough.
    function visitors(c) {
      const v = [];
      if (c.grown >= 1) v.push('🦋');
      if (c.grown >= 3) v.push('🐝');
      if (c.grown >= 5) v.push('🦋');
      if (c.trees >= 1) v.push('🐦');
      if (c.grown >= 8) v.push('🐞');
      if (c.water) v.push('🦆');
      if (c.grown >= 12) v.push('🦔');
      if (c.grown >= 16) v.push('🐇');
      if (c.trees >= 3) v.push('🐿️');
      return v;
    }

    function paint() {
      const grid = app.querySelector('.gd-grid');
      if (!grid) return;
      const now = Date.now();
      const c = counts(now);
      const basket = rec.basket || {};
      app.querySelector('.gd-top').innerHTML = `<span class="mem-score" style="--kid:${kid.color}">🧺 <b>${basket[kid.id] || 0}</b></span>
        <span class="mem-turn">🌸 ${c.grown} flower${c.grown === 1 ? '' : 's'} grown${c.thirsty ? ` · 💧 ${c.thirsty} thirsty` : ''}</span>`;
      const cells = [];
      for (let r = 0; r < ROWS; r++)
        for (let col = 0; col < COLS; col++) {
          const key = `${col}-${r}`;
          const p = rec.plots?.[key];
          const it = p && item(p.t);
          if (!it) {
            cells.push(`<button class="gd-plot empty" data-plot="${key}"></button>`);
            continue;
          }
          const st = stageOf(p, now);
          const em = it.kind === 'deco' || st === 3 ? it.em : STAGE_EM[st];
          const fruit = hasFruit(p, now) ? `<i class="gd-fruit">${it.fruit}</i>` : '';
          const ripe = (it.kind === 'veg' && st === 3) || hasFruit(p, now);
          cells.push(`<button class="gd-plot${it.kind === 'tree' && st === 3 ? ' tree' : ''}${thirsty(p, now) ? ' thirsty' : ''}${ripe ? ' ripe' : ''}" data-plot="${key}" style="--kid:${who(p.by).color}">
            <span class="gd-em">${em}</span>${fruit}${thirsty(p, now) ? '<i class="gd-drop">💧</i>' : ''}</button>`);
        }
      grid.innerHTML = cells.join('');
      app.querySelector('.gd-visitors').innerHTML = visitors(c).map((v, i) => `<span class="gd-visitor v${i % 5}" style="--i:${i}">${v}</span>`).join('');
      app.querySelector('.gd-tools').innerHTML = TOOLS.map(([id, em, label]) => `<button class="gd-tool${tool === id ? ' on' : ''}" data-tool="${id}"><span>${em}</span>${label}</button>`).join('');
      const picker = app.querySelector('.gd-picker');
      if (tool === 'plant')
        picker.innerHTML = ITEMS.filter((i) => i.kind !== 'deco')
          .map((i) => `<button class="gd-seed${seed === i.id ? ' on' : ''}" data-seed="${i.id}" title="${esc(i.name)}">${i.em}</button>`)
          .join('');
      else if (tool === 'deco')
        picker.innerHTML = ITEMS.filter((i) => i.kind === 'deco')
          .map((i) => `<button class="gd-seed${deco === i.id ? ' on' : ''}" data-deco="${i.id}" title="${esc(i.name)}">${i.em}</button>`)
          .join('');
      else picker.innerHTML = `<p class="dg-say small">${esc(TOOL_SAY[tool])}</p>`;
      const ago = (t) => {
        const m = Math.round((now - t) / 60000);
        return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 24 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
      };
      app.querySelector('.gd-log').innerHTML = (rec.log || [])
        .slice()
        .reverse()
        .map((l) => `<div class="gd-line"><span>${esc(who(l.by).avatar)}</span> ${esc(name(who(l.by)))} ${esc(l.what)} ${esc(l.em || '')} <small>${ago(l.at)}</small></div>`)
        .join('');
    }

    function log(what, em) {
      const l = [...(rec.log || []), { by: kid.id, what, em, at: Date.now() }].slice(-LOG_MAX);
      return l;
    }
    function save(change) {
      rec = merge(rec, change);
      paint();
      live.update('garden', change).catch(() => {});
    }
    const merge = (a, b) => {
      const out = { ...a };
      for (const [key, v] of Object.entries(b)) out[key] = v && typeof v === 'object' && !Array.isArray(v) && a[key] && typeof a[key] === 'object' ? merge(a[key], v) : v;
      return out;
    };

    function tap(key) {
      const p = rec.plots?.[key];
      const it = p && item(p.t);
      const now = Date.now();
      if (!it) {
        if (tool === 'plant' || tool === 'deco') {
          const t = tool === 'plant' ? seed : deco;
          const ni = item(t);
          const plot = { t, by: kid.id, at: now, w: ni.kind === 'deco' ? 0 : 1, wa: now };
          chime([523.25, 659.25]);
          say(ni.kind === 'deco' ? `A ${ni.name}!` : `You planted a ${ni.name}! Come back later and water it.`);
          return save({ plots: { [key]: plot }, log: log(ni.kind === 'deco' ? 'put a' : 'planted a', `${ni.em}`) });
        }
        return say(tool === 'look' ? 'An empty spot. Tap 🌱 Plant to grow something here!' : 'Nothing here.');
      }
      const st = stageOf(p, now);
      const planter = who(p.by);
      if (tool === 'water') {
        if (it.kind === 'deco') return say("That doesn't need water!");
        if (st === 3) return say(`The ${it.name} is all grown!`);
        if (!thirsty(p, now)) return say(`The ${it.name} isn't thirsty yet. Come back in a little while!`);
        chime([880, 1046.5]);
        const w = (p.w || 0) + 1;
        const next = Math.min(3, Math.floor((now - p.at) / (it.step * HOUR)), w);
        say(next > st ? `Splash! The ${it.name} grew!` : `Splash! The ${it.name} is drinking. It will grow soon.`);
        return save({ plots: { [key]: { ...p, w, wa: now } }, log: log('watered a', it.em) });
      }
      if (tool === 'pick') {
        if (it.kind === 'veg' && st === 3) {
          celebrate(it.em, 10);
          chime([659.25, 783.99, 1046.5]);
          say(`You picked a ${it.name}!`);
          return save({ plots: { [key]: null }, basket: { [kid.id]: ((rec.basket || {})[kid.id] || 0) + 1 }, log: log('picked a', it.em) });
        }
        if (hasFruit(p, now)) {
          celebrate(it.fruit, 10);
          chime([659.25, 783.99, 1046.5]);
          say(`You picked fruit from the ${it.name}! More will grow.`);
          return save({ plots: { [key]: { ...p, picked: now } }, basket: { [kid.id]: ((rec.basket || {})[kid.id] || 0) + 1 }, log: log('picked', it.fruit) });
        }
        return say(it.kind === 'flower' ? 'Flowers stay in the garden for everyone to see!' : `The ${it.name} isn't ready to pick yet.`);
      }
      if (tool === 'dig') {
        if (p.by !== kid.id) return say(`${planter.name} made that. You can only tidy up your own things.`);
        chime([392, 330]);
        say(`The ${it.name} is gone.`);
        return save({ plots: { [key]: null } });
      }
      // look
      const ready = it.kind === 'deco' ? '' : st === 3 ? (it.kind === 'veg' || hasFruit(p, now) ? ' It is ready to pick!' : ' It is all grown!') : thirsty(p, now) ? ' It is thirsty!' : ` It is a ${STAGE_NAME[st]}.`;
      say(`${planter.id === kid.id ? 'You' : planter.name} ${it.kind === 'deco' ? 'put' : 'planted'} this ${it.name}.${ready}`);
    }

    later(() => say(counts().thirsty ? 'Our garden! Some plants are thirsty.' : 'Our garden!'), 250);
    listen((e) => {
      const t = e.target.closest('[data-tool]');
      if (t) {
        tool = t.dataset.tool;
        paint();
        return say(TOOL_SAY[tool]);
      }
      const sd = e.target.closest('[data-seed]');
      if (sd) {
        seed = sd.dataset.seed;
        paint();
        return say(item(seed).name);
      }
      const dc = e.target.closest('[data-deco]');
      if (dc) {
        deco = dc.dataset.deco;
        paint();
        return say(item(deco).name);
      }
      const pl = e.target.closest('[data-plot]');
      if (pl) walkTo(pl);
      if (pl) tap(pl.dataset.plot);
    });
  };
}
