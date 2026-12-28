/*
 * rescue3.js — 🚒 Rescue Team: its screens, the big buttons, what is said, and the saving. One rolls the ball to the
 * friends who need help; the other presses the buttons that open the way. Nothing is timed and nobody can fall off.
 *
 *   missions   24, three friends in each (rescue3-missions.js), all open from the start; and surprise rescues, made up
 *   jobs       both (roll and press: alone, or two children round one iPad), press (Beep the robot rolls) or roll (Beep
 *              presses). With two iPads one rolls and the others press: rescue3-duo.js
 *   park       everybody who was rescued lives in the friends' park (rescue3-park.js)
 *   horns      one more to choose from for every few friends (rescue3-sound.js)
 *
 * The picture: rescue3-stage.js. What the buttons do: rescue3-machines.js. What is said: rescue3-words.js.
 *
 * Saved (device, backed up by progress.js): rescue.{playerId} = { [missionId]: 1 + friends, [missionId_0 to _2]: 1 for each
 *   friend who is home }; only on this device: rescue3.{playerId} = { job, horn, tab, up, seen, sharp }. The ball, its trail
 *   and how a finger rolls it are Roll Along's: roll.{playerId}.
 */
import { RescueStage } from './rescue3-stage.js';
import { WORLDS, MISSIONS, missionById, levelOf, surprise } from './rescue3-missions.js';
import { EVERYONE, PARK } from './rescue3-park.js';
import { HORNS } from './rescue3-sound.js';
import { TUNE_NAMES, tuneOf } from './roll3-sound.js';
import { Roller, Helper } from './rescue3-robot.js';
import { askFor, nameOf, pleaseFor, word, NUMBERS } from './rescue3-words.js';
import { FRIENDS } from './rescue3-friends.js';
import { steering, WAYS } from './roll-steer.js';
import { duoPlay } from './rescue3-duo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (l) => l[Math.floor(Math.random() * l.length)], Up = (w) => w[0].toUpperCase() + w.slice(1);
export const PACE = 0.74, QUICK = 1.12; // how fast the ball may roll, and for a moment after Zoom
const DIGIT = new Map(NUMBERS.map((w, i) => [Up(w) + '!', i]));
const COUNT = { spots1: 1, spots2: 2, spots3: 3, spots4: 4, spots7: 7, spots10: 10, starfish: 5, ant: 6, octopus: 8 }; // friends with something to count
const JOBS = {
  both: { name: 'Roll and press', say: 'You roll the ball, and you press the buttons!' },
  press: { name: 'I press', say: 'Beep the robot rolls the ball. You press the buttons!' },
  roll: { name: 'I roll', say: 'You roll the ball! Beep the robot presses the buttons.' },
};

/* ---------- who is home ---------- */
const byName = new Map(EVERYONE.map((q) => [q.name, q]));
/** Everybody a player has brought home, as keys ('rt-kittens_0'). (The first Rescue Team only counted them.) */
export function homeOf(saved = {}) {
  const home = new Set();
  for (const m of MISSIONS) {
    const n = Math.min(3, (saved[m.id] || 1) - 1), own = [0, 1, 2].filter((i) => saved[`${m.id}_${i}`]);
    for (const i of [...own, ...[0, 1, 2].filter((j) => !own.includes(j))].slice(0, Math.max(n, own.length))) home.add(`${m.id}_${i}`);
  }
  return home;
}

export function rescue3Game(k) {
  const { app, say: speak, esc, device, onCleanup, soloShell, live = null, getAudio = () => null, others = () => [], won = () => {}, hero = null, backHref = () => '#' } = k;

  return function rescue(kid, { party = false } = {}) {
    const KEY = `rescue.${kid.id}`, KEY3 = `rescue3.${kid.id}`, ROLL = `roll.${kid.id}`;
    const got = () => device.get(KEY) || {};
    const set = { job: 'both', horn: 'neenaw', up: 6, ...(device.get(KEY3) || {}) };
    if (!JOBS[set.job]) set.job = 'both';
    const keep = (more = {}) => { Object.assign(set, more); device.set(KEY3, { ...(device.get(KEY3) || {}), ...set }); };
    const roll = () => device.get(ROLL) || {};
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let home = homeOf(got());

    app.innerHTML = soloShell(kid, '🚒 Rescue Team', `<div class="roll rt3">
      <canvas class="roll-canvas" data-r="cv"></canvas>
      <div class="rt3-hud hidden" data-r="hud">
        <button class="roll-round rt3-stop" data-r="stop" aria-label="Pause">☰</button>
        <div class="rt3-who" data-r="who"></div>
        <button class="rt3-horn" data-r="horn" aria-label="Horn"></button>
      </div>
      <div class="rt3-alarm" data-r="alarm"></div>
      <div class="rt3-left" data-r="left"></div>
      <div class="rt3-bar" data-r="bar"></div>
      <div class="hk3-shout rt3-shout" data-r="shout" aria-live="polite"></div>
      <div class="roll-screen" data-r="menuScreen">
        <div class="roll-panel r3-panel rt3-panel">
          <a class="roll-round roll-back" href="${backHref(kid, party)}" aria-label="Back">‹</a>
          <h2>Rescue Team</h2>
          <button class="rt3-total" data-r="total"></button>
          <div class="rt3-top"><div class="rt3-jobs" data-r="jobs"></div><button class="roll-go" data-r="go"></button></div>
          <div class="rt3-tabs" data-r="tabs"></div>
          <div class="r3-cards rt3-cards" data-r="cards"></div>
          <div class="rt3-more" data-r="more"></div>
        </div>
      </div>
      <div class="roll-screen hidden" data-r="hornScreen"><div class="roll-panel r3-panel rt3-hornpanel"><button class="roll-round roll-back" data-do="menu" aria-label="Done">‹</button><h2>My horn</h2><div class="rt3-horns" data-r="horns"></div><div class="roll-row"><button class="roll-big" data-do="menu">Done ✓</button></div></div></div>
      <div class="roll-screen hidden rt3-low" data-r="endScreen"><div class="roll-panel rt3-end" data-r="end"></div></div>
      <div class="roll-screen hidden" data-r="stopScreen"><div class="roll-panel hk3-stopped" data-r="stopped"></div></div>
    </div>`);
    const root = app.querySelector('.rt3'), $ = (n) => root.querySelector(`[data-r="${n}"]`), show = (n, on) => $(n).classList.toggle('hidden', !on);
    const cv = $('cv'), ctx = cv.getContext('2d');

    let ac = null, st = null, state = 'menu', cur = null, raf = 0, last = performance.now(), timers = [], T = 0, W = 0, H = 0;
    const audio = () => { try { ac = getAudio(); } catch {} };
    const later = (fn, ms) => { const t = setTimeout(() => { timers = timers.filter((q) => q !== t); if (root.isConnected) fn(); }, ms); timers.push(t); return t; };
    const quiet = () => { timers.forEach(clearTimeout); timers = []; };
    /** Says something. until: about when it has been said, so that nothing less important cuts it off. */
    let until = 0;
    const say = (t) => { if (!t) return; speak(t); until = T + 0.5 + t.length * 0.062; };
    function stage() { if (!st) st = new RescueStage(root, { audio: () => ac, calm, sharp: set.sharp ?? roll().sharp3 ?? 0 }); return st; }

    /* ---------- little pictures ---------- */
    const facePos = (i) => `background-position:${(i % 15) * (100 / 14)}% ${Math.floor(i / 15) * 25}%`;
    const face = (name, cls = '') => `<span class="rt3-face ${cls}" style="${facePos(name === 'beep' ? 72 : name === 'beep!' ? 73 : byName.has(name) ? EVERYONE.indexOf(byName.get(name)) : 0)}"></span>`;
    const picPos = (i) => `background-position:${(i % 4) * (100 / 3)}% ${Math.floor(i / 4) * (100 / 6)}%`;
    const picOf = (m) => (m.surprise ? 24 : m.park ? 25 : Math.max(0, MISSIONS.indexOf(m)));
    const me = (p = kid) => `<span class="rt3-me" style="--kid:${esc(p.color || '#ff7a3d')}">${hero?.svg?.(p.id) || esc(p.avatar || '🙂')}</span>`;
    const sheet = new Image(); sheet.src = './rescue3-friends.webp'; // (for the arrows)

    /* ---------- two iPads ---------- */
    const duo = party && live ? duoPlay({
      kid, others, live, esc, say, me, root: () => root, st: () => st, picks: () => roll(), find: (id = '') => { const [, seed, up] = /^surprise-(\d+)-(\d+)$/.exec(id) || []; return seed ? surprise(+seed, { up: +up }) : missionById(id); },
      begin: (m, o) => begin(m, o), toMenu: () => toMenu(true), menu: () => state === 'menu' && renderMenu(),
      press: (id, key) => press(id, key, 'them'), ev: (n, d) => { st.hear(n, d); ev(n, d); }, zoom: () => zoom(true), honk: (id) => st?.run && st.honk(id),
    }) : null;
    const rolls = () => (cur?.park ? 'me' : duo ? (duo.driving() ? 'me' : 'them') : set.job === 'press' ? 'beep' : 'me');
    const presses = () => (cur?.park ? 'none' : duo ? (duo.driving() && duo.helped() ? 'them' : 'me') : set.job === 'roll' ? 'beep' : 'me');

    /* ---------- the first screen ---------- */
    let tab = WORLDS.some((w) => w.id === set.tab) ? set.tab : 'town';
    const mine = (m) => m.friends.filter((_, i) => home.has(`${m.id}_${i}`)).length;
    /** The next mission with somebody still to rescue, from the place they are looking at on. */
    function upNext(from = WORLDS.find((w) => w.id === tab).missions[0]) {
      const at = MISSIONS.indexOf(from), order = [...MISSIONS.slice(at), ...MISSIONS.slice(0, at)];
      return order.find((m) => mine(m) < 3) || order[0];
    }
    function renderMenu() {
      const w = WORLDS.find((q) => q.id === tab), m = upNext(), n = home.size, next = Object.values(HORNS).find((h) => h.need > n);
      $('total').innerHTML = `🏡 ${n} / ${EVERYONE.length}`;
      $('total').setAttribute('aria-label', `${n} of ${EVERYONE.length} friends are home. Go to the friends' park`);
      const pair = (a, b) => `<span class="rt3-pair"><i class="rt3-does ball">${a}</i><i class="rt3-does push">${b}</i></span>`;
      $('jobs').innerHTML = duo ? duo.jobs() : Object.entries(JOBS).map(([id, j]) => `<button class="rt3-job" data-job="${id}" aria-pressed="${set.job === id}">${pair(id === 'press' ? face('beep') : me(), id === 'roll' ? face('beep!') : me())}<b>${j.name}</b></button>`).join('');
      $('go').innerHTML = `<span class="rt3-pic rt3-gopic" style="${picPos(picOf(m))}"></span><span><b>▶ Play</b><small>${esc(m.name)}</small></span>`;
      $('tabs').innerHTML = WORLDS.map((q) => { const h = q.missions.reduce((a, x) => a + mine(x), 0); return `<button class="rt3-tab" style="--c:${q.color}" data-tab="${q.id}" aria-pressed="${q.id === tab}"><span>${q.icon}</span><b>${esc(q.name)}</b><small>${h === 9 ? '✅' : `${h}/9`}</small></button>`; }).join('');
      $('cards').innerHTML = w.missions.map((q) => `<button class="r3-card rt3-card${mine(q) === 3 ? ' all' : ''}" data-m="${q.id}"><span class="r3-pic rt3-pic" style="${picPos(picOf(q))}"></span><span class="r3-name">${esc(q.name)}</span><span class="rt3-faces">${q.friends.map(([f], i) => face(f, home.has(`${q.id}_${i}`) ? '' : 'lost')).join('')}</span></button>`).join('');
      $('more').innerHTML = `<button class="rt3-wide" data-r="gift"><span class="rt3-pic" style="${picPos(24)}"></span><span><b>🎁 Surprise!</b><small>A new rescue every time</small></span></button>`
        + (duo ? '' : `<button class="rt3-wide" data-r="park"><span class="rt3-pic" style="${picPos(25)}"></span><span><b>🏡 Friends' park</b><small>${n ? `${n} ${n === 1 ? 'friend lives' : 'friends live'} there` : 'Who will live there?'}</small></span></button>`)
        + `<button class="rt3-wide rt3-hornbtn" data-r="horns1"><span class="rt3-em">${HORNS[set.horn]?.icon || '🚨'}</span><span><b>My horn</b><small>${next ? `A new one in ${next.need - n}` : 'You have them all!'}</small></span></button>`;
    }
    let behindT = 0;
    /** The mission they'd play next, seen from the air behind the menu. */
    function behind() {
      if (state !== 'menu' || !root.isConnected) return;
      try { stage().preview(levelOf(upNext()), {}); } catch (e) { console.warn('Rescue Team', e); }
    }
    const soonBehind = () => { clearTimeout(behindT); behindT = setTimeout(behind, 80); };
    function toMenu(told = false) {
      quiet(); shout('');
      if (duo && !told) duo.leave();
      state = 'menu'; cur = null; music = null;
      for (const n of ['hud', 'endScreen', 'stopScreen', 'hornScreen']) show(n, false);
      $('bar').innerHTML = $('left').innerHTML = ''; shown = '';
      $('alarm').classList.remove('on');
      st?.hush();
      show('menuScreen', true);
      renderMenu(); soonBehind();
    }

    /* ---------- playing ---------- */
    let robot = new Roller(), helper = new Helper(), asked = new Map(), waitT = 0, askT = 0, zoomAt = -9, shown = '', counted = 0, pressed = new Map(), closed = false, alarmT = 0, idleAt = -9;
    const steer = steering(cv, { way: () => roll().steer || 'point', ball: () => (st?.run ? st.finger() : { x: W / 2, y: H / 2, r: 30 }), on: () => (state === 'play' || state === 'won') && rolls() === 'me', touched: () => audio() });
    /** m: a mission, a surprise (made by surprise()) or the park. */
    function begin(m, o = {}) {
      quiet(); audio();
      cur = m;
      const r = roll(), def = m.surprise ? m : m.park ? { ...PARK, home: (key) => home.has(key) } : levelOf(m), run = stage().start(def, { ball: o.ball || r.ball || '#ff6b4a', trail: o.trail ?? r.trail ?? '' });
      run.pace = PACE; run.duo = !!duo;
      robot = new Roller(); helper = new Helper({ wait: 1.1, gap: 0.6, far: 8 });
      asked = new Map(); pressed = new Map(); waitT = askT = counted = 0; zoomAt = idleAt = -9; shown = ''; closed = false; music = null; until = 0;
      st.rider = rolls() === 'beep' ? 'beep' : null;
      state = 'play';
      for (const n of ['menuScreen', 'endScreen', 'stopScreen', 'hornScreen']) show(n, false);
      show('hud', true);
      root.classList.toggle('rt3-press', rolls() !== 'me');
      root.classList.toggle('rt3-park', !!m.park);
      $('horn').textContent = HORNS[set.horn]?.icon || '🚨';
      $('left').innerHTML = m.park ? '<button class="rt3-side" data-r="tune" aria-label="Music">🎵</button>' : rolls() === 'me' ? '' : '<button class="rt3-side" data-r="zoom" aria-label="Zoom">⚡<b>Zoom</b></button>';
      $('bar').innerHTML = '';
      paintWho();
      if (m.park) return openPark();
      st.snd.play('horn', set.horn);
      $('alarm').innerHTML = `<span>🚨</span><b>${esc(m.call)}</b>`;
      $('alarm').classList.add('on');
      alarmT = T;
      const first = !set.seen && !duo;
      if (first) keep({ seen: 1 });
      say(o.say || `${m.call}${first ? ` ${{ me: 'Roll the ball with your finger!', beep: JOBS.press.say, them: '' }[rolls()]}` : ''}`);
    }
    function paintWho(pop = -1) {
      if (cur.park) { const n = st.folk.size, all = home.size; $('who').innerHTML = `<b class="rt3-line">${n ? `🎵 ${n}<small> / ${all}</small>` : `🏡 ${all}`}</b>`; return; }
      $('who').innerHTML = cur.friends.map(([f], i) => face(f, `${st.folk.all[i].state === 'wait' ? 'lost' : 'got'}${i === pop ? ' pop' : ''}`)).join('');
    }
    let shouted = 0;
    /** Big words in the middle. */
    function shout(html, cls = '', ms = 1100) {
      const el = $('shout');
      el.classList.remove('on');
      if (!html) return;
      el.className = `hk3-shout rt3-shout ${cls}`;
      el.innerHTML = html;
      void el.offsetWidth;
      el.classList.add('on');
      shouted = T + ms / 1000;
    }

    /* ---------- the big buttons ---------- */
    /** What has to be pressed for the ball to go on: { c, key, away }, or null. */
    function needNow(run) {
      const team = st.track.team;
      for (const c of team.near(run, 9)) { const key = team.need(run, c); if (key != null) return { c, key, away: (c.m.kind === 'ride' || c.m.kind === 'floors') && !c.t.on(run) }; }
      return null;
    }
    const buttons = (c, run, hot) => {
      const keys = c.m.keys(run);
      return keys.map((q) => {
        const n = keys.length > 1 || c.m.kind === 'lock', left = q.left != null && q.n > 1 ? q.left : null;
        return `<button class="rt3-key${n ? ' num' : ''}${q.on ? ' on' : ''}${(hot === q.k && c.m.kind !== 'lock') || q.hot ? ' hot' : ''}${left != null && q.n > 5 ? ' lots' : ''}" data-id="${c.m.id}" data-key="${q.k}" aria-label="${esc(n ? word(q.n) : nameOf(c.m))}">${n ? `<b>${q.n}</b>` : `<span>${c.m.em}</span>`}${left != null ? `<i class="rt3-dots">${Array.from({ length: q.n }, (_, i) => `<u class="${i < q.n - left ? 'on' : ''}"></u>`).join('')}</i>` : ''}</button>`;
      }).join('');
    };
    function paintBar(run, need) {
      const who = presses();
      let html = '';
      if (who !== 'none' && run.state === 'play') {
        const list = st.track.team.near(run, 15).filter((c) => c.m.keys(run).length).slice(0, 2), hot = need && waitT > 1.3 && who === 'me' ? need : null;
        html = list.map((c, i) => `<div class="rt3-m${i ? ' then' : ''}${c.m.kind === 'floors' ? ' tower' : ''}${c.m.kind === 'lock' ? ' lock' : ''}" style="--c:${c.m.color}"><b class="rt3-word">${esc(nameOf(c.m))}</b><div class="rt3-keys">${buttons(c, run, hot?.c === c ? hot.key : null)}</div></div>`).join('');
        if (who === 'beep' && html) html += `<div class="rt3-beep">${face('beep!')}</div>`;
        else if (who === 'them' && html) html += `<div class="rt3-beep">${duo.helpers()}</div>`;
      }
      if (html === shown) return;
      shown = html;
      $('bar').innerHTML = html;
      $('bar').classList.toggle('idle', who === 'them');
    }
    /** Presses a button: from a finger, from Beep, or from the other iPad (by). */
    function press(id, key, by = 'me') {
      const run = st?.run, c = state === 'play' && run?.state === 'play' && st.track.team.list.find((q) => q.m.id === id);
      if (!c) return;
      if (by === 'me' && presses() === 'them') return say(`${duo.helperName()} presses the buttons!`);
      const q = c.m.keys(run).find((e) => e.k === key), was = pressed.get(id) ?? -9;
      if (!q) return;
      if (by === 'me' && q.on != null && T - was < 0.55) return; // (two quick taps are one)
      pressed.set(id, T);
      st.snd.play('push');
      const o = st.track.team.press(run, c, key) || {}, el = root.querySelector(`.rt3-key[data-id="${id}"][data-key="${key}"]`);
      waitT = 0; askT = T;
      if (o.say && by !== 'them' && !(o.idle && T - idleAt < 2.5)) say(o.say); // (on the way: a toot now and then)
      if (o.idle) idleAt = T;
      if (DIGIT.has(o.say)) shout(`<b>${DIGIT.get(o.say)}</b>`, 'num', 700);
      if (o.no) st.snd.play('uhoh');
      paintBar(run, null);
      const now = root.querySelector(`.rt3-key[data-id="${id}"][data-key="${key}"]`) || el;
      now?.classList.add('down');
      if (by === 'beep') now?.classList.add('robot');
      setTimeout(() => now?.classList.remove('down', 'robot'), 170);
      if (by !== 'them') duo?.pressed();
    }
    $('bar').addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.rt3-key');
      if (!b) return;
      e.preventDefault();
      audio();
      press(b.dataset.id, Number(b.dataset.key));
    });

    /* ---------- what is said while they play ---------- */
    function prompts(run, need, dt) {
      const b = run.ball, v = Math.hypot(b.vx - b.sx, b.vy - b.sy), who = presses();
      if (!need || v > 1.2) { waitT = Math.max(0, waitT - dt * 3); if (!need) return; } else waitT += dt;
      st.idle = 0; // (no hand that shows how to roll, when there's something to press)
      if (who === 'beep' || who === 'them' || T < until || run.state !== 'play') return;
      const { c, key, away } = need, id = `${c.m.id}:${c.m.kind === 'lock' ? '' : key}${away ? 'a' : ''}`, first = !asked.has(id);
      if (first ? v < 5 || c.at - run.s < 5 : waitT > 5 && T - askT > 8) { asked.set(id, T); askT = T; say(askFor(c.m, key, { away })); }
    }
    function ev(name, d) {
      if (cur.park) return parkEv(name, d);
      if (name === 'friend') found(d);
      else if (name === 'finish') { arrived(); duo?.won(); }
    }
    function found(t) {
      const [name, words] = t.who, n = st.folk.all.filter((q) => q.state !== 'wait').length, many = COUNT[name];
      paintWho(t.friend);
      shout(`${face(name)}<b>${n}</b>`, 'num rt3-found', 1700);
      say(`${FRIENDS[name].say} You rescued ${words}! ${many > 1 ? `Count them! ${NUMBERS.slice(1, many + 1).join(', ')}!` : `${Up(word(n))}!`}`);
    }
    /** Home: save it, and let everybody out of their bubbles. */
    let before = 0, fresh = [];
    function arrived() {
      state = 'won';
      $('bar').innerHTML = $('left').innerHTML = ''; shown = '';
      $('alarm').classList.remove('on');
      const own = got(), all = st.folk.all;
      before = home.size;
      all.forEach((q, i) => { if (q.state === 'wait') return; const e = byName.get(q.name); if (e) own[e.key] = 1; if (!cur.surprise) own[`${cur.id}_${i}`] = 1; });
      if (!cur.surprise) own[cur.id] = Math.max(own[cur.id] || 0, 1 + all.filter((q) => q.state !== 'wait').length);
      else keep({ up: Math.min(10, set.up + 1) });
      device.set(KEY, own);
      const now = homeOf(own);
      fresh = [...now].filter((key) => !home.has(key));
      home = now;
      won();
    }
    function partyTime(run) {
      const n = st.folk.all.filter((q) => q.state === 'home').length, all = st.folk.all.filter((q) => q.state !== 'wait').length;
      if (n > counted) { counted = n; shout(`<b>${n}</b>`, 'num', 640); speak(word(n)); }
      const t = run.clock - st.wonAt;
      if (counted === all && !closed && t > 0.6 + all * 0.75 + 0.9) { closed = true; say(all === 3 ? 'Hooray! Everybody is home!' : 'Hooray! Home safe!'); }
      if (closed && state === 'won' && t > 0.6 + all * 0.75 + 2.3) endCard();
    }
    function endCard() {
      state = 'over';
      const all = st.folk.all, lost = all.filter((q) => q.state === 'wait').length, next = cur.surprise ? null : upNext(MISSIONS[(MISSIONS.indexOf(cur) + 1) % MISSIONS.length]), horn = Object.entries(HORNS).filter(([, h]) => h.need > before && h.need <= home.size).pop();
      const go = `<button class="roll-big rt3-next" data-do="next"><span class="rt3-pic" style="${picPos(next ? picOf(next) : 24)}"></span><span>${next ? `Next<small>${esc(next.name)}</small>` : 'Another<small>surprise!</small>'}</span></button>`, again = `<button class="roll-big ghost" data-do="again">↺ Again</button>`;
      $('end').innerHTML = `<h2>${lost ? 'Home safe!' : 'Everybody is home!'}</h2>
        ${lost ? `<div class="rt3-faces">${all.map((q) => face(q.name, q.state === 'wait' ? 'lost' : '')).join('')}</div>` : ''}
        ${duo ? duo.swapped() : ''}
        <div class="roll-row">${lost ? again + go : go + again}${horn ? `<button class="roll-big rt3-gift" data-horn="${horn[0]}"><span>${horn[1].icon}</span>New horn!</button>` : ''}<button class="roll-big ghost" data-do="menu" aria-label="Menu">☰</button></div>`;
      show('hud', false); show('endScreen', true);
      if (home.size === EVERYONE.length && fresh.length) say(`You rescued everybody! All ${EVERYONE.length} friends are home!`);
      else if (horn) say(`A new horn! ${horn[1].name}!`);
      else if (lost) say(`Somebody still needs help. Try again?`);
    }
    function next() {
      if (cur?.surprise) return play(newSurprise());
      play(upNext(MISSIONS[(MISSIONS.indexOf(cur) + 1) % MISSIONS.length]));
    }
    const newSurprise = () => surprise(1 + Math.floor(Math.random() * 99999), { up: set.up });
    /** Starts a mission: here, or on both iPads. */
    const play = (m) => { if (!m.surprise && !m.park) keep({ tab: (tab = m.world.id) }); return duo && !m.park ? duo.choose(m) : begin(m); };

    /* ---------- the friends' park ---------- */
    let music = null, tuneN = 0;
    function openPark() {
      say(home.size ? "Welcome to the friends' park! Roll to your friends, and they will follow you!" : 'Nobody lives here yet. Rescue some friends!');
    }
    function parkEv(name, d) {
      if (name === 'join') { st.snd.play('note', (d.n - 1) % 8); d.q && (st.folk.all[d.i].hop = 0.9); paintWho(); shout(`<b>${d.n}</b>`, 'num', 620); say(`${FRIENDS[d.q.name].say} ${d.n}!`); st.glitter([...d.q.spot, 1], 14, ['#ff6fa8', '#ffd23f', '#ffffff', '#8fe3ff']); }
      else if (name === 'tile') { st.snd.play('note', d - 1); shout(`<b>${d}</b>`, 'num', 620); say(`${Up(word(d))}!`); }
      else if (name === 'ten') { later(() => { say('Ten! You found all the numbers!'); st.snd.play('tada'); st.fireworks(); }, 500); }
      else if (name === 'all') { later(() => { say(`Everybody is in the parade! ${d} friends!`); st.folk.cheer = st.run.clock; st.snd.play('home'); st.fireworks(); if (!music) tune(); }, 1300); }
    }
    function tune() { if (music) { music = null; return; } music = { bars: tuneOf(['row', 'twinkle', 'joy', 'cancan', 'king'].filter((n) => TUNE_NAMES.includes(n))[tuneN++ % 5]), i: 0, t: 0 }; }
    function band(dt) {
      st.folk.dance += ((music ? 1 : 0) - st.folk.dance) * Math.min(1, dt * 4);
      if (!music) return;
      for (music.t += dt; music.t > 0.19; music.t -= 0.19) st.snd.play('bar', music.bars[music.i++ % music.bars.length]);
    }
    let down = null;
    cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(); down = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now(), id: e.pointerId }; });
    cv.addEventListener('pointerup', (e) => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, d = down;
      if (!d || d.id !== e.pointerId || Math.hypot(x - d.x, y - d.y) > 14 || performance.now() - d.t > 450 || state !== 'play') return;
      if (cur?.park) return poke(st.folk.at(x, y));
      for (const q of st.folk.all) { const [px, py, w] = st.point(q.at[0], q.at[1], q.at[2] + q.tall * q.k * 0.5); if (w > 1 && Math.hypot(px - x, py - y) < Math.max(44, (520 / w) * q.tall * q.k * 0.6)) { q.hop = 1; st.snd.play('plop'); if (T > until - 0.4) say(FRIENDS[q.name].say); return; } }
    });
    function poke(q) {
      if (!q) return;
      q.hop = 1.1;
      st.snd.play('plop');
      if (home.has(q.key)) return say(`${FRIENDS[q.name].say}`);
      const m = q.mission;
      say(`Somebody is still lost! ${m.name}. Shall we go and look?`);
      $('end').innerHTML = `<h2>Who is that?</h2><div class="rt3-faces">${face(q.name, 'lost')}</div><p class="roll-sub">Still lost: ${esc(m.name)}</p><div class="roll-row"><button class="roll-big rt3-next" data-m="${m.id}"><span class="rt3-pic" style="${picPos(picOf(m))}"></span><span>Go!<small>${esc(m.name)}</small></span></button><button class="roll-big ghost" data-do="stay">Not now</button></div>`;
      state = 'pause'; st.hush(); show('endScreen', true);
    }

    /* ---------- the horns ---------- */
    function renderHorns() {
      const n = home.size;
      $('horns').innerHTML = Object.entries(HORNS).map(([id, h]) => (h.need <= n ? `<button data-horn="${id}" aria-pressed="${id === set.horn}"><span>${h.icon}</span><small>${esc(h.name)}</small></button>` : `<button class="locked" data-needs="${h.need}" aria-label="${h.need} friends"><span>${h.icon}</span><small>🏡 ${h.need}</small></button>`)).join('');
    }

    /* ---------- buttons ---------- */
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      const q = b.dataset;
      audio();
      if (duo?.click(b)) return;
      if (q.job) { keep({ job: q.job }); renderMenu(); return say(JOBS[q.job].say); }
      if (q.tab) { tab = q.tab; keep({ tab }); renderMenu(); soonBehind(); return say(WORLDS.find((w) => w.id === tab).name); }
      if (q.m) return play(missionById(q.m));
      if (q.needs) { const n = q.needs - home.size; return say(`${n} more ${n === 1 ? 'friend' : 'friends'} for this horn!`); }
      if (q.horn) { keep({ horn: q.horn }); stage().snd.play('horn', q.horn); if (b.closest('[data-r="horns"]')) renderHorns(); else b.classList.add('on'); return; }
      if (q.way) { device.set(ROLL, { ...roll(), steer: q.way }); renderStop(); return say(WAYS.find((w) => w.id === q.way).say); }
      if (q.do === 'on' || q.do === 'stay') { show('stopScreen', false); show('endScreen', false); state = 'play'; last = performance.now(); return; }
      if (q.do === 'again') return duo ? duo.choose(cur) : begin(cur);
      if (q.do === 'next') return next();
      if (q.do === 'menu') { const own = !$('hornScreen').classList.contains('hidden'); if (own) { show('hornScreen', false); show('menuScreen', true); return renderMenu(); } return toMenu(); }
      const r = q.r;
      if (r === 'go') play(upNext());
      else if (r === 'gift') play(newSurprise());
      else if (r === 'park' || r === 'total') { if (!duo) play(PARK); }
      else if (r === 'horns1') { renderHorns(); show('menuScreen', false); show('hornScreen', true); }
      else if (r === 'horn') { st.honk(set.horn); duo?.honk(set.horn); }
      else if (r === 'tune') tune();
      else if (r === 'zoom') zoom();
      else if (r === 'stop') pause();
    });
    /** The ball goes faster for a moment. */
    function zoom(told = false) {
      const run = st.run;
      if (run.state !== 'play' || run.clock - zoomAt < 3.2) return;
      zoomAt = run.clock;
      st.snd.play('boost'); st.stars(16);
      if (!told) { say(pick(['Zoom!', 'Whoosh!', 'Fast, fast, fast!'])); duo?.zoom(); }
    }
    function renderStop() {
      const way = roll().steer || 'point';
      $('stopped').innerHTML = `<h2>Pause</h2><div class="roll-row"><button class="roll-big hk3-go" data-do="on">▶ Keep going</button>${cur.park ? '' : '<button class="roll-big ghost" data-do="again">↺ Start again</button>'}<button class="roll-big ghost" data-do="menu">☰ Menu</button></div>${rolls() === 'me' ? `<div class="rt3-ways">${WAYS.map((w) => `<button data-way="${w.id}" aria-pressed="${w.id === way}"><span>${w.em}</span>${w.name}</button>`).join('')}</div>` : ''}`;
    }
    function pause() { if (state !== 'play') return; duo?.rest(); state = 'pause'; st.hush(); renderStop(); show('stopScreen', true); }

    /* ---------- every picture ---------- */
    const STILL = { x: 0, y: 0 };
    function step(dt, ms) {
      const run = st.run, who = rolls();
      run.pace = run.clock - zoomAt < 1.8 ? QUICK : PACE;
      robot.fast = run.clock - zoomAt < 1.8;
      let go = STILL;
      if (who === 'me') go = steer.read(); else if (who === 'beep') go = robot.steer(run);
      st.move(dt, go, ev); // (on the iPad of a helper an unseen hand moves the ball: Follower in rescue3-duo.js)
      if (cur?.park) { band(dt); return; }
      if (alarmT != null && T - alarmT > 5.2) { alarmT = null; $('alarm').classList.remove('on'); }
      if (state === 'play') {
        const need = needNow(run);
        if (presses() === 'beep') { const c = helper.tick(run, dt); if (c) press(c.c.m.id, c.key, 'beep'); }
        prompts(run, need, dt);
        paintBar(run, need);
        st.waits = who === 'beep' && !!need && robot.waiting; // (Beep turns round and waves)
        duo?.tick(dt, go, need);
      } else if (state === 'won') partyTime(run);
      if (st.pace(ms)) keep({ sharp: st.sharp });
    }
    function size() {
      const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight, k2 = Math.min(window.devicePixelRatio || 1, 2);
      if (w === W && h === H && cv.width === Math.round(w * k2)) return;
      W = w; H = h; cv.width = Math.round(W * k2); cv.height = Math.round(H * k2); ctx.setTransform(k2, 0, 0, k2, 0, 0);
    }
    /** A speech bubble: its tip is at x, y. */
    function bubble(x, y, text, s = 1) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.font = '800 21px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(text).width + 28, h = 38, r = 19;
      ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#0004'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
      ctx.beginPath(); ctx.moveTo(-w / 2 + r, -h - 10); ctx.arcTo(w / 2, -h - 10, w / 2, -10, r); ctx.arcTo(w / 2, -10, 9, -10, r); ctx.lineTo(9, -10); ctx.lineTo(0, 0); ctx.lineTo(-7, -10); ctx.arcTo(-w / 2, -10, -w / 2, -h - 10, r); ctx.arcTo(-w / 2, -h - 10, w / 2, -h - 10, r); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.fillStyle = '#1d2142'; ctx.fillText(text, 0, -h / 2 - 9);
      ctx.restore();
    }
    /** Somebody who is out of the picture: their face at its edge, and an arrow. */
    function pointer(q, x, y, w) {
      const cx = W / 2, cy = H / 2, dx = (w > 0 ? 1 : -1) * (x - cx), dy = (w > 0 ? 1 : -1) * (y - cy), m = 58, k2 = Math.min((W / 2 - m) / Math.max(1, Math.abs(dx)), (H / 2 - (dy < 0 ? 150 : 84)) / Math.max(1, Math.abs(dy))), X = cx + dx * k2, Y = cy + dy * k2, a = Math.atan2(dy, dx), i = EVERYONE.indexOf(byName.get(q.name)), s = 1 + Math.sin(T * 5) * 0.05;
      ctx.save(); ctx.translate(X, Y); ctx.scale(s, s);
      ctx.shadowColor = '#0005'; ctx.shadowBlur = 8; ctx.fillStyle = '#ffffff';
      ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(47, 0); ctx.lineTo(24, -17); ctx.lineTo(24, 17); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); ctx.fill(); ctx.shadowColor = 'transparent';
      const c = sheet.naturalWidth / 15; if (c > 1) ctx.drawImage(sheet, (i % 15) * c, Math.floor(i / 15) * c, c, c, -26, -26, 52, 52);
      ctx.restore();
    }
    function over(dt) {
      const run = st.run, b = run.ball, who = rolls(), id = who === 'them' ? duo.driver().id : kid.id, sp = clamp(Math.hypot(b.vx, b.vy) / 6, 0, 1), side = clamp((b.vx * run.dir[1] - b.vy * run.dir[0]) / 6, -1, 1);
      if (who !== 'me') st.idle = 0;
      st.over(ctx, W, H, { dt, way: roll().steer || 'point', top: who === 'beep' ? null : (x, y, r, tilt) => hero?.draw?.(ctx, id, x, y - Math.abs(Math.sin(run.clock * 9)) * r * 0.012 * sp, r * 2.5, tilt + side * 0.035) });
      if (cur?.park) return who === 'me' && steer.draw(ctx);
      if (state === 'play' && run.state === 'play') {
        for (const q of st.folk.all) if (q.state === 'wait' && q.far < 27) {
          const top = q.at[2] + q.tall * q.k + (q.hop > 0 ? 0.3 : 0), [x, y, w] = st.point(q.at[0], q.at[1], top + 0.25), s = clamp(15 / Math.max(6, w), 0.62, 1.25);
          if (w > 0.5 && x > 10 && x < W - 10 && y > 40 && y < H - 20) { if ((run.clock + q.n * 1.4) % 4.2 < 2.7) bubble(clamp(x, 46, W - 46), Math.max(y, 120), 'Help!', s); } else if (q.far < 22) pointer(q, x, y, w);
        }
        if (who === 'beep' && st.waits) { const n = needNow(run), [x, y, w] = st.point(b.x, b.y, b.z + 1.95); if (n && w > 0.5) bubble(x, y, `${pleaseFor(n.c.m, n.key)}`, 1.15); }
      }
      if (who === 'me' && state !== 'over') steer.draw(ctx);
    }
    function frame(now) {
      if (!root.isConnected) return;
      const ms = now - last, dt = Math.min(0.05, ms / 1000);
      last = now;
      raf = requestAnimationFrame(frame);
      size();
      if (!st?.run) return;
      if (state !== 'pause') { T += dt; if (shouted && T > shouted) { shouted = 0; $('shout').classList.remove('on'); } if (state !== 'menu') step(dt, ms); }
      if (!st?.run) return;
      ctx.clearRect(0, 0, W, H);
      st.draw(state === 'pause' ? 0 : dt);
      if (state !== 'menu') over(dt);
    }
    const vis = () => { last = performance.now(); if (document.hidden) { st?.hush(); if (duo) duo.rest(); else pause(); } };
    document.addEventListener('visibilitychange', vis);
    onCleanup(() => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); quiet(); clearTimeout(behindT); duo?.stop(); steer.stop?.(); st?.stop(); st = null; });
    root.rescue = { get st() { return st; }, get state() { return state; }, get cur() { return cur; }, get need() { return st?.run && cur && !cur.park ? needNow(st.run) : null; }, press, begin, duo, steer }; // (for the tests)

    renderMenu();
    soonBehind();
    if (!set.hi) { keep({ hi: 1 }); later(() => state === 'menu' && say('The new Rescue Team! Tap Play to start.'), 600); }
    raf = requestAnimationFrame(frame);
  };
}
